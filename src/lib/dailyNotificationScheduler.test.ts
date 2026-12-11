// src/lib/dailyNotificationScheduler.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createDefaultNotificationPref,
  evaluateSmartReminderStatus,
  formatOverdueDurationAr,
  snoozeDailyNotification,
} from './dailyNotificationScheduler';

test('formatOverdueDurationAr formats minutes and hours cleanly in Arabic', () => {
  assert.equal(formatOverdueDurationAr(0), 'حان الموعد الآن');
  assert.equal(formatOverdueDurationAr(1), 'دقيقة واحدة');
  assert.equal(formatOverdueDurationAr(2), 'دقيقتين');
  assert.equal(formatOverdueDurationAr(5), '5 دقائق');
  assert.equal(formatOverdueDurationAr(45), '45 دقيقة');
  assert.equal(formatOverdueDurationAr(60), 'ساعة');
  assert.equal(formatOverdueDurationAr(95), 'ساعة و 35 د');
  assert.equal(formatOverdueDurationAr(120), 'ساعتين');
  assert.equal(formatOverdueDurationAr(195), '3 ساعات و 15 د');
});

test('evaluateSmartReminderStatus returns disabled when reminder is off', () => {
  const pref = createDefaultNotificationPref();
  const status = evaluateSmartReminderStatus({
    pref,
    lastActiveDate: null,
    now: new Date(2026, 3, 10, 21, 0, 0),
  });
  assert.equal(status.state, 'disabled');
  assert.equal(status.isOverdue, false);
});

test('evaluateSmartReminderStatus returns upcoming before preferred time', () => {
  const pref = {
    ...createDefaultNotificationPref(),
    enabled: true,
    preferredTime: '19:30',
  };
  const status = evaluateSmartReminderStatus({
    pref,
    lastActiveDate: null,
    now: new Date(2026, 3, 10, 18, 0, 0),
  });
  assert.equal(status.state, 'upcoming');
  assert.equal(status.isOverdue, false);
  assert.equal(status.minutesUntilNext, 90);
});

test('evaluateSmartReminderStatus detects due_now, late, and very_late overdue states', () => {
  const pref = {
    ...createDefaultNotificationPref(),
    enabled: true,
    preferredTime: '19:30',
  };

  const dueNow = evaluateSmartReminderStatus({
    pref,
    lastActiveDate: null,
    now: new Date(2026, 3, 10, 19, 34, 0),
  });
  assert.equal(dueNow.state, 'overdue');
  assert.equal(dueNow.isOverdue, true);
  assert.equal(dueNow.overdueMinutes, 4);
  assert.equal(dueNow.urgency, 'due_now');

  const late = evaluateSmartReminderStatus({
    pref,
    lastActiveDate: null,
    streakDays: 5,
    now: new Date(2026, 3, 10, 20, 15, 0),
  });
  assert.equal(late.state, 'overdue');
  assert.equal(late.overdueMinutes, 45);
  assert.equal(late.urgency, 'late');
  assert.ok(late.headlineAr.includes('45 دقيقة'));
  assert.ok(late.subtextAr.includes('5 يوم'));

  const veryLate = evaluateSmartReminderStatus({
    pref,
    lastActiveDate: null,
    now: new Date(2026, 3, 10, 22, 0, 0),
  });
  assert.equal(veryLate.state, 'overdue');
  assert.equal(veryLate.overdueMinutes, 150);
  assert.equal(veryLate.urgency, 'very_late');
});

test('evaluateSmartReminderStatus never shows overdue if student already reviewed today or snoozed or on rest day', () => {
  const pref = {
    ...createDefaultNotificationPref(),
    enabled: true,
    preferredTime: '19:30',
    daysOfWeek: [0, 1, 2, 3, 4], // Sun..Thu only
  };

  // Already completed today (2026-04-09 is Thursday)
  const completed = evaluateSmartReminderStatus({
    pref,
    lastActiveDate: '2026-04-09',
    now: new Date(2026, 3, 9, 21, 0, 0),
  });
  assert.equal(completed.state, 'completed_today');
  assert.equal(completed.isOverdue, false);

  // Rest day (2026-04-10 is Friday, day=5)
  const restDay = evaluateSmartReminderStatus({
    pref,
    lastActiveDate: null,
    now: new Date(2026, 3, 10, 21, 0, 0),
  });
  assert.equal(restDay.state, 'not_scheduled_today');
  assert.equal(restDay.isOverdue, false);

  // Snoozed for 15 minutes
  const thursdayLate = new Date(2026, 3, 9, 20, 30, 0);
  const snoozedPref = snoozeDailyNotification(pref, 15, thursdayLate.getTime());
  const whileSnoozed = evaluateSmartReminderStatus({
    pref: snoozedPref,
    lastActiveDate: null,
    now: new Date(thursdayLate.getTime() + 5 * 60_000),
  });
  assert.equal(whileSnoozed.state, 'snoozed');
  assert.equal(whileSnoozed.isOverdue, false);

  // After snooze expires -> overdue returns
  const afterSnooze = evaluateSmartReminderStatus({
    pref: snoozedPref,
    lastActiveDate: null,
    now: new Date(thursdayLate.getTime() + 16 * 60_000),
  });
  assert.equal(afterSnooze.state, 'overdue');
  assert.equal(afterSnooze.isOverdue, true);
});

test('computeSmartReminderRecommendation adapts reminder time from past activity pace', async () => {
  const {
    buildDailyReviewNotificationContent,
    computeSmartReminderRecommendation,
    getEffectiveNotificationTime,
    shouldTriggerDailyNotification,
  } = await import('./dailyNotificationScheduler');

  // 1. Cold start with no samples defaults to Algerian after-lycee slot
  const cold = computeSmartReminderRecommendation({
    samples: [],
    streakDays: 0,
    fallbackTime: '17:00',
  });
  assert.equal(cold.paceProfile, 'insufficient_data');
  assert.equal(cold.recommendedTime, '17:00');

  // 2. Strong evening rhythm around 20:00 -> nudges 15 min earlier at 19:45
  const eveningSamples = [
    { timestampMs: 1, hour: 19, minute: 55, weekday: 0 },
    { timestampMs: 2, hour: 20, minute: 0, weekday: 1 },
    { timestampMs: 3, hour: 20, minute: 5, weekday: 2 },
    { timestampMs: 4, hour: 20, minute: 0, weekday: 3 },
  ];
  const strong = computeSmartReminderRecommendation({
    samples: eveningSamples,
    streakDays: 6,
  });
  assert.equal(strong.paceProfile, 'high_rhythm');
  assert.equal(strong.recommendedTime, '19:45');
  assert.equal(strong.sampleCount, 4);

  // 3. Recovery rhythm (streak broken after prior sessions around 18:00) -> 30 min earlier at 17:30
  const recovery = computeSmartReminderRecommendation({
    samples: [
      { timestampMs: 1, hour: 18, minute: 0, weekday: 0 },
      { timestampMs: 2, hour: 18, minute: 0, weekday: 2 },
    ],
    streakDays: 0,
    completedDaysCount: 3,
  });
  assert.equal(recovery.paceProfile, 'recovery_rhythm');
  assert.equal(recovery.recommendedTime, '17:30');

  // 4. Effective notification time honors smartReminderEnabled toggle
  const smartPref = {
    ...createDefaultNotificationPref(),
    enabled: true,
    preferredTime: '21:00',
    smartReminderEnabled: true,
  };
  const effectiveSmart = getEffectiveNotificationTime(smartPref, strong);
  assert.equal(effectiveSmart, '19:45');
  assert.equal(
    shouldTriggerDailyNotification({
      pref: smartPref,
      lastActiveDate: null,
      now: new Date(2026, 3, 10, 19, 46, 0),
      effectiveTimeOverride: effectiveSmart,
    }),
    true,
  );

  // 5. Notification content explicitly references تحدّي الـ 15 دقيقة
  const content = buildDailyReviewNotificationContent({
    currentDay: 5,
    dayTitleAr: 'فكّك تعليمة الباك',
    streakDays: 4,
    isSmartMode: true,
  });
  assert.ok(content.title.includes('15 دقيقة'));
  assert.ok(content.body.includes('15 دقيقة'));
});

test('serializeActivityPaceSamples never false-triggers sensitivePaymentMasker PAN detector', async () => {
  const { ACTIVITY_PACE_STORAGE_KEY, serializeActivityPaceSamples } = await import(
    './dailyNotificationScheduler'
  );
  const { containsUnsafePaymentData } = await import('./sensitivePaymentMasker');

  // Test 20 consecutive realistic 2026 epoch timestamps (several pass Luhn as 13-digit ms)
  const samples = Array.from({ length: 20 }, (_, i) => ({
    timestampMs: 1796738820000 + i * 1000,
    hour: 20,
    minute: i % 60,
    weekday: i % 7,
    source: 'active_session_15m_done',
  }));
  const serialized = serializeActivityPaceSamples(samples);
  assert.equal(
    containsUnsafePaymentData(ACTIVITY_PACE_STORAGE_KEY, serialized),
    false,
  );
});


