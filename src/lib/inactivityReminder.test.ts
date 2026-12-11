// src/lib/inactivityReminder.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INACTIVITY_THRESHOLD_MS,
  REMINDER_COOLDOWN_MS,
  buildInactivityReminderMessage,
  getHoursInactive,
  isInactiveFor24Hours,
} from './inactivityReminder';

const HOUR = 60 * 60 * 1000;

test('isInactiveFor24Hours ignores first-time null state and recent activity under 24h', () => {
  const now = 1_760_000_000_000;
  assert.equal(isInactiveFor24Hours(null, now), false);
  assert.equal(
    isInactiveFor24Hours({ last_activity_at: now - 10 * HOUR, last_reminded_at: null }, now),
    false,
  );
  assert.equal(
    isInactiveFor24Hours(
      { last_activity_at: now - (INACTIVITY_THRESHOLD_MS - 1000), last_reminded_at: null },
      now,
    ),
    false,
  );
});

test('isInactiveFor24Hours triggers at >= 24h and respects the 12h cooldown after dismissal', () => {
  const now = 1_760_000_000_000;
  const inactiveState = {
    last_activity_at: now - 25 * HOUR,
    last_reminded_at: null,
  };
  assert.equal(isInactiveFor24Hours(inactiveState, now), true);

  // Recently reminded 2 hours ago -> should not spam again
  const inCooldown = {
    last_activity_at: now - 26 * HOUR,
    last_reminded_at: now - 2 * HOUR,
  };
  assert.equal(isInactiveFor24Hours(inCooldown, now), false);

  // Cooldown expired (>12h since reminder) -> remind again
  const afterCooldown = {
    last_activity_at: now - 40 * HOUR,
    last_reminded_at: now - (REMINDER_COOLDOWN_MS + 60_000),
  };
  assert.equal(isInactiveFor24Hours(afterCooldown, now), true);
});

test('buildInactivityReminderMessage formats motivating 3-minute Darija reminders for 24h and 48h+', () => {
  const now = 1_760_000_000_000;
  assert.equal(getHoursInactive(now - 27 * HOUR, now), 27);

  const msg24 = buildInactivityReminderMessage(26, 4, 'ليغو التحليل');
  assert.ok(msg24.includes('24 ساعة'));
  assert.ok(msg24.includes('3 دقايق'));
  assert.ok(msg24.includes('اليوم 4'));
  assert.ok(msg24.includes('ليغو التحليل'));

  const msg48 = buildInactivityReminderMessage(52, 7, 'بوس الأسبوع 1');
  assert.ok(msg48.includes('52 ساعة'));
  assert.ok(msg48.includes('3 دقايق'));
  assert.ok(msg48.includes('اليوم 7'));
});
