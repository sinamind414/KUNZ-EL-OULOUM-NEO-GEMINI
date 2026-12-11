// src/lib/methodoPerformanceAnalytics.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  IDEAL_EXERCISE_DURATION_SEC,
  buildMethodoPerformanceAnalytics,
  classifyPaceStatus,
  formatDeltaFromIdealAr,
  formatDurationArabic,
  formatDurationClock,
} from './methodoPerformanceAnalytics';
import {
  createInitialUserState,
  hydrateUserState,
  recordDayCompletion,
  recordTargetedRadarBoost,
  type RadarHistoryEntry,
} from './methodoEngine';

test('formatDurationArabic and formatDurationClock render accurate Arabic & digital strings', () => {
  assert.equal(formatDurationArabic(180), '3د 00ث');
  assert.equal(formatDurationArabic(165), '2د 45ث');
  assert.equal(formatDurationArabic(48), '48ث');
  assert.equal(formatDurationClock(180), '03:00');
  assert.equal(formatDurationClock(75), '01:15');
});

test('classifyPaceStatus and formatDeltaFromIdealAr distinguish optimal, fast, slow, and empty states', () => {
  assert.equal(IDEAL_EXERCISE_DURATION_SEC, 180);
  assert.equal(classifyPaceStatus(null), 'no_data');
  assert.equal(classifyPaceStatus(0), 'no_data');
  assert.equal(classifyPaceStatus(95), 'fast');
  assert.equal(classifyPaceStatus(120), 'optimal');
  assert.equal(classifyPaceStatus(180), 'optimal');
  assert.equal(classifyPaceStatus(200), 'optimal');
  assert.equal(classifyPaceStatus(245), 'slow');

  assert.match(formatDeltaFromIdealAr(0), /مطابق/);
  assert.match(formatDeltaFromIdealAr(-20), /أسرع/);
  assert.match(formatDeltaFromIdealAr(35), /أبطأ/);
});

test('buildMethodoPerformanceAnalytics handles fresh baseline-only history cleanly', () => {
  const initial = createInitialUserState('2026-05-10');
  const result = buildMethodoPerformanceAnalytics(initial.radar_history);

  assert.equal(result.totalTimedCount, 0);
  assert.equal(result.averageDurationSec, null);
  assert.equal(result.deltaFromIdealSec, null);
  assert.equal(result.coaching.status, 'no_data');
  assert.equal(result.recentSessions.length, 0);
  assert.equal(result.gaugePercent, 50);
});

test('buildMethodoPerformanceAnalytics computes optimal, fast, and slow pacing accurately', () => {
  const scores = createInitialUserState('2026-05-10').radar_scores;

  const optimalHistory: RadarHistoryEntry[] = [
    { id: 'baseline', date: '2026-05-01', label_ar: 'البداية', kind: 'baseline', scores, average: 29 },
    { id: 'd1', date: '2026-05-02', label_ar: 'اليوم 1', kind: 'day', day_number: 1, scores, average: 35, duration_sec: 165 },
    { id: 'd2', date: '2026-05-03', label_ar: 'اليوم 2', kind: 'day', day_number: 2, scores, average: 42, duration_sec: 180 },
    { id: 'd3', date: '2026-05-04', label_ar: 'اليوم 3', kind: 'day', day_number: 3, scores, average: 48, duration_sec: 195 },
  ];
  const opt = buildMethodoPerformanceAnalytics(optimalHistory);
  assert.equal(opt.averageDurationSec, 180);
  assert.equal(opt.deltaFromIdealSec, 0);
  assert.equal(opt.fastestDurationSec, 165);
  assert.equal(opt.slowestDurationSec, 195);
  assert.equal(opt.withinIdealPercent, 100);
  assert.equal(opt.gaugePercent, 50);
  assert.equal(opt.coaching.status, 'optimal');
  assert.equal(opt.recentSessions.length, 3);

  const fastHistory: RadarHistoryEntry[] = [
    optimalHistory[0],
    { id: 'f1', date: '2026-05-02', label_ar: 'اليوم 1', kind: 'day', day_number: 1, scores, average: 35, duration_sec: 70 },
    { id: 'f2', date: '2026-05-03', label_ar: 'اليوم 2', kind: 'day', day_number: 2, scores, average: 40, duration_sec: 90 },
  ];
  const fast = buildMethodoPerformanceAnalytics(fastHistory);
  assert.equal(fast.averageDurationSec, 80);
  assert.equal(fast.deltaFromIdealSec, -100);
  assert.equal(fast.coaching.status, 'fast');

  const slowHistory: RadarHistoryEntry[] = [
    optimalHistory[0],
    { id: 's1', date: '2026-05-02', label_ar: 'اليوم 1', kind: 'day', day_number: 1, scores, average: 35, duration_sec: 250 },
    { id: 's2', date: '2026-05-03', label_ar: 'اليوم 2', kind: 'day', day_number: 2, scores, average: 42, duration_sec: 290 },
  ];
  const slow = buildMethodoPerformanceAnalytics(slowHistory);
  assert.equal(slow.averageDurationSec, 270);
  assert.equal(slow.deltaFromIdealSec, 90);
  assert.equal(slow.coaching.status, 'slow');
  assert.ok(slow.chartMaxMinutes >= 5);
});

test('methodoEngine records and hydrates duration_sec on day and targeted completions', () => {
  let state = createInitialUserState('2026-05-10');
  state = recordDayCompletion(state, 1, 0.9, '2026-05-10', undefined, 172);
  state = recordTargetedRadarBoost(state, 'chk_analyse', 0.85, '2026-05-10', undefined, 145);

  const dayEntry = state.radar_history.find((h) => h.kind === 'day');
  const targetedEntry = state.radar_history.find((h) => h.kind === 'targeted');
  assert.equal(dayEntry?.duration_sec, 172);
  assert.equal(targetedEntry?.duration_sec, 145);

  const rehydrated = hydrateUserState(JSON.parse(JSON.stringify(state)), '2026-05-10');
  const hydratedDay = rehydrated.radar_history.find((h) => h.kind === 'day');
  assert.equal(hydratedDay?.duration_sec, 172);
});
