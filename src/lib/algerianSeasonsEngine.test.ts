// src/lib/algerianSeasonsEngine.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALGERIAN_SEASONS,
  SPRINT_10_DAYS_PLAN,
  consumeWeeklyStreakShield,
  createWeeklyStreakShieldState,
  detectAlgerianSeasonForDate,
  getIsoWeekKey,
  normalizeWeeklyStreakShield,
  toggleStreakShieldArmed,
} from './algerianSeasonsEngine';

test('defines all 6 Algerian school calendar seasons and 10-day final sprint plan', () => {
  assert.equal(ALGERIAN_SEASONS.length, 6);
  assert.equal(SPRINT_10_DAYS_PLAN.length, 10);
  const orders = ALGERIAN_SEASONS.map((s) => s.order);
  assert.deepEqual(orders, [1, 2, 3, 4, 5, 6]);
  assert.equal(SPRINT_10_DAYS_PLAN[0].countdownLabelAr, 'J-10');
  assert.equal(SPRINT_10_DAYS_PLAN[9].countdownLabelAr, 'J-1');
});

test('detectAlgerianSeasonForDate maps Algerian calendar windows accurately', () => {
  assert.equal(detectAlgerianSeasonForDate(new Date('2026-10-20')).id, 'sprint_devoirs_t1');
  assert.equal(detectAlgerianSeasonForDate(new Date('2026-11-28')).id, 'commando_compos_t1');
  assert.equal(detectAlgerianSeasonForDate(new Date('2026-12-22')).id, 'camp_hiver');
  assert.equal(detectAlgerianSeasonForDate(new Date('2026-02-14')).id, 'sprint_t2_immuno_nerveux');
  assert.equal(detectAlgerianSeasonForDate(new Date('2026-05-05')).id, 'operation_bac_blanc');
  assert.equal(detectAlgerianSeasonForDate(new Date('2026-06-08')).id, 'sprint_final_10j');
});

test('weekly free streak shield protects once per week and replenishes next ISO week', () => {
  const week1Date = new Date('2026-05-04T12:00:00Z');
  const week2Date = new Date('2026-05-11T12:00:00Z');
  assert.notEqual(getIsoWeekKey(week1Date), getIsoWeekKey(week2Date));

  const initial = createWeeklyStreakShieldState(week1Date);
  assert.equal(initial.availableCount, 1);
  assert.equal(initial.armed, true);

  // Toggle disarm & re-arm
  const disarmed = toggleStreakShieldArmed(initial);
  assert.equal(disarmed.armed, false);
  const rearmed = toggleStreakShieldArmed(disarmed);
  assert.equal(rearmed.armed, true);

  // Consume once in week 1
  const firstUse = consumeWeeklyStreakShield(rearmed, '2026-05-05');
  assert.equal(firstUse.shielded, true);
  assert.equal(firstUse.nextState.availableCount, 0);
  assert.equal(firstUse.nextState.totalSavesCount, 1);

  // Cannot consume a second time in the same week
  const secondUse = consumeWeeklyStreakShield(firstUse.nextState, '2026-05-06');
  assert.equal(secondUse.shielded, false);

  // Next ISO week automatically replenishes 1 free shield while preserving save history
  const refreshed = normalizeWeeklyStreakShield(firstUse.nextState, week2Date);
  assert.equal(refreshed.availableCount, 1);
  assert.equal(refreshed.armed, true);
  assert.equal(refreshed.totalSavesCount, 1);
});
