import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LAB_EXERCISES,
  LAB_PASS_THRESHOLD_20,
  LAB_SKILLS,
  PATH_21_TOTAL_DAYS,
  applyLabResultToMethodoState,
  computePath21LabLink,
  evaluateLabAnswer,
  getExercisesForSkill,
} from './methodologyLabEngine';
import { createInitialUserState } from './methodoEngine';

test('defines all 4 core methodology skills with 2 short scientific exercises each', () => {
  assert.equal(LAB_SKILLS.length, 4);
  const ids = LAB_SKILLS.map((s) => s.id);
  assert.deepEqual(ids, ['analyse', 'interpret', 'deduce', 'hypothesis']);

  for (const skill of LAB_SKILLS) {
    const list = getExercisesForSkill(skill.id);
    assert.ok(list.length >= 2, `Expected >=2 exercises for ${skill.id}`);
    for (const day of skill.path21Days) {
      assert.ok(day >= 1 && day <= PATH_21_TOTAL_DAYS);
    }
  }
});

test('handles empty input cleanly without passing or awarding score', () => {
  const ex = LAB_EXERCISES[0];
  const res = evaluateLabAnswer('   ', ex);
  assert.equal(res.isEmpty, true);
  assert.equal(res.totalScore20, 0);
  assert.equal(res.passedMilestone, false);
  assert.equal(res.tier, 'empty');
});

test('grades every exercise: strong model answer passes >= 16/20 with 0 traps, weak answer fails < 14/20', () => {
  for (const ex of LAB_EXERCISES) {
    const strong = evaluateLabAnswer(ex.sampleStrongAr, ex);
    const weak = evaluateLabAnswer(ex.sampleWeakAr, ex);

    assert.ok(
      strong.totalScore20 >= 16,
      `Expected strong answer for ${ex.id} to score >= 16/20, got ${strong.totalScore20}/20`,
    );
    assert.equal(
      strong.traps.length,
      0,
      `Expected strong answer for ${ex.id} to have 0 traps, got ${strong.traps.map((t) => t.code).join(',')}`,
    );
    assert.equal(strong.passedMilestone, true);

    assert.ok(
      weak.totalScore20 < LAB_PASS_THRESHOLD_20,
      `Expected weak answer for ${ex.id} to score < ${LAB_PASS_THRESHOLD_20}, got ${weak.totalScore20}/20`,
    );
    assert.equal(weak.passedMilestone, false);
  }
});

test('detects specific BAC traps: interpretation inside analyse, numbers inside deduce, certainty/incoherence in hypothesis', () => {
  const analyseEx = getExercisesForSkill('analyse')[0];
  const analyseWithTrap = evaluateLabAnswer(analyseEx.sampleWeakAr, analyseEx);
  assert.ok(analyseWithTrap.traps.some((t) => t.code === 'INTERPRET_IN_ANALYSE'));

  const deduceEx = getExercisesForSkill('deduce')[0];
  const deduceWithNumbers = evaluateLabAnswer(deduceEx.sampleWeakAr, deduceEx);
  assert.ok(deduceWithNumbers.traps.some((t) => t.code === 'NUMBERS_IN_DEDUCTION'));

  const hypoEx = getExercisesForSkill('hypothesis')[0];
  const hypoWithTraps = evaluateLabAnswer(hypoEx.sampleWeakAr, hypoEx);
  assert.ok(hypoWithTraps.traps.some((t) => t.code === 'CERTAINTY_IN_HYPOTHESIS'));
  assert.ok(hypoWithTraps.traps.some((t) => t.code === 'INCOHERENT_HYPOTHESIS'));

  // Item 1 unified doctrine: weak hesitant wording ('ربما') triggers WEAK_HYPOTHESIS_WORD
  const hesitantHypo = evaluateLabAnswer(
    'ربما يثبّط المضاد الحيوي نشاط إنزيم ARN بوليميراز فيتوقف الاستنساخ.',
    hypoEx,
  );
  assert.ok(hesitantHypo.traps.some((t) => t.code === 'WEAK_HYPOTHESIS_WORD'));

  // Item 1 unified doctrine: disguised interpretation ('وهذا يدل على') inside pure analysis triggers INTERPRET_IN_ANALYSE
  const disguisedAnalyse = evaluateLabAnswer(
    'يمثل المنحنى تغيّرات نسبة تركيب ARNm (%) بدلالة تركيز الريفامبيسين حيث نلاحظ انخفاضها من 100% إلى 0% وهذا يدل على تثبيط الإنزيم.',
    analyseEx,
  );
  assert.ok(disguisedAnalyse.traps.some((t) => t.code === 'INTERPRET_IN_ANALYSE'));
});

test('links lab results directly to 21-day path completion and radar mastery', () => {
  const initial = createInitialUserState('2026-11-27');
  const linkBefore = computePath21LabLink(initial, 'analyse');
  assert.equal(linkBefore.completedDays21, 0);
  assert.equal(linkBefore.recommendedDay.day, 1);

  // Failing attempt (< 14/20) should NOT mark the 21-day milestone complete
  const failOutcome = applyLabResultToMethodoState(
    initial,
    {
      exerciseId: 'lab_analyse_rifampicine',
      skillId: 'analyse',
      checklistId: 'chk_analyse',
      totalScore20: 8,
      passedMilestone: false,
      linkedDayNumber: 1,
      trapCode: 'INTERPRET_IN_ANALYSE',
    },
    '2026-11-27',
  );
  assert.equal(failOutcome.completedNewDay21, null);
  assert.equal(failOutcome.nextState.completed_days.includes(1), false);
  assert.equal(failOutcome.xpEarned, 10);

  // Passing attempt (>= 14/20) completes Day 1 in the 21-day path and advances progress
  const passOutcome = applyLabResultToMethodoState(
    failOutcome.nextState,
    {
      exerciseId: 'lab_analyse_rifampicine',
      skillId: 'analyse',
      checklistId: 'chk_analyse',
      totalScore20: 19,
      passedMilestone: true,
      linkedDayNumber: 1,
    },
    '2026-11-27',
  );
  assert.equal(passOutcome.completedNewDay21, 1);
  assert.equal(passOutcome.nextState.completed_days.includes(1), true);
  assert.equal(passOutcome.xpEarned, 35);

  const linkAfter = computePath21LabLink(passOutcome.nextState, 'analyse');
  assert.equal(linkAfter.completedDays21, 1);
  assert.equal(linkAfter.skillCompletedDays21, 1);
  assert.equal(linkAfter.recommendedDay.day, 14);
});
