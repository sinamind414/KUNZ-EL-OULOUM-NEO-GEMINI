import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_NIGHT_OWL_STATE,
  cycleNightOwlDimLevel,
  dismissNightOwlSuggestionToday,
  formatDimPercentLabelAr,
  getNightOwlSpotlightLabelAr,
  isLateNightHour,
  shouldShowNightOwlSuggestion,
  toggleNightOwl,
  toggleNightOwlWarmth,
} from './nightOwlFocus';

test('detects late-night study window accurately (22:00..04:59)', () => {
  assert.equal(isLateNightHour(22), true);
  assert.equal(isLateNightHour(23), true);
  assert.equal(isLateNightHour(0), true);
  assert.equal(isLateNightHour(3), true);
  assert.equal(isLateNightHour(4), true);

  assert.equal(isLateNightHour(5), false);
  assert.equal(isLateNightHour(12), false);
  assert.equal(isLateNightHour(21), false);
});

test('toggles Night Owl, warmth filter, and cycles dim presets cleanly', () => {
  const on = toggleNightOwl(DEFAULT_NIGHT_OWL_STATE);
  assert.equal(on.enabled, true);
  assert.equal(on.warmth, 'amber');
  assert.equal(on.dimLevel, 0.92);

  const oled = toggleNightOwlWarmth(on);
  assert.equal(oled.warmth, 'oled');
  assert.equal(toggleNightOwlWarmth(oled).warmth, 'amber');

  const d1 = cycleNightOwlDimLevel(on); // 0.92 -> 0.97
  assert.equal(d1.dimLevel, 0.97);
  assert.equal(formatDimPercentLabelAr(d1.dimLevel), 'تعتيم 97%');

  const d2 = cycleNightOwlDimLevel(d1); // 0.97 -> 0.86
  assert.equal(d2.dimLevel, 0.86);

  const d3 = cycleNightOwlDimLevel(d2); // 0.86 -> 0.92
  assert.equal(d3.dimLevel, 0.92);
});

test('respects late-night suggestion dismissal per calendar day', () => {
  const lateNight = new Date(2026, 4, 15, 23, 30, 0);
  const daytime = new Date(2026, 4, 15, 14, 0, 0);

  assert.equal(shouldShowNightOwlSuggestion(DEFAULT_NIGHT_OWL_STATE, daytime), false);
  assert.equal(shouldShowNightOwlSuggestion(DEFAULT_NIGHT_OWL_STATE, lateNight), true);

  const dismissed = dismissNightOwlSuggestionToday(DEFAULT_NIGHT_OWL_STATE, lateNight);
  assert.equal(shouldShowNightOwlSuggestion(dismissed, lateNight), false);

  const nextNight = new Date(2026, 4, 16, 23, 15, 0);
  assert.equal(shouldShowNightOwlSuggestion(dismissed, nextNight), true);

  const alreadyEnabled = toggleNightOwl(DEFAULT_NIGHT_OWL_STATE);
  assert.equal(shouldShowNightOwlSuggestion(alreadyEnabled, lateNight), false);
});

test('returns contextual Arabic spotlight labels for each active screen', () => {
  assert.equal(getNightOwlSpotlightLabelAr('lessons', 'workspace'), 'بطاقة الدرس النشطة');
  assert.equal(getNightOwlSpotlightLabelAr('taalam', 'workspace'), 'بطاقة التعلّم النشطة');
  assert.equal(getNightOwlSpotlightLabelAr('manhadjiya', 'workspace'), 'بطاقة المنهجية النشطة');
  assert.equal(getNightOwlSpotlightLabelAr('manhadjiya', 'rubrique'), 'مهمة اليوم المركّزة');
});
