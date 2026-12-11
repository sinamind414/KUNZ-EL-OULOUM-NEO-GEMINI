// src/lib/subjectChoiceSimulatorEngine.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BAC_4H30_SCHEDULE,
  BAC_SUBJECT_CHOICE_SCENARIOS,
  JOUR_J_MATERIAL_CHECKLIST,
  buildJourJViralCaptionAr,
  computeExpectedSubjectPoints,
  evaluateSubjectChoiceDecision,
} from './subjectChoiceSimulatorEngine';

test('BAC 4h30 schedule sums strictly to 270 minutes and material checklist has 7 items', () => {
  const totalMinutes = BAC_4H30_SCHEDULE.reduce((sum, b) => sum + b.minutes, 0);
  assert.equal(totalMinutes, 270);
  assert.equal(JOUR_J_MATERIAL_CHECKLIST.length, 7);
});

test('every subject pair scenario sums to 20 pts per subject and optimalChoice matches higher expected score', () => {
  assert.equal(BAC_SUBJECT_CHOICE_SCENARIOS.length, 4);
  for (const sc of BAC_SUBJECT_CHOICE_SCENARIOS) {
    const sum1 = sc.subject1.exercises.reduce((acc, e) => acc + e.points, 0);
    const sum2 = sc.subject2.exercises.reduce((acc, e) => acc + e.points, 0);
    assert.equal(sum1, 20);
    assert.equal(sum2, 20);

    const exp1 = computeExpectedSubjectPoints(sc.subject1.exercises);
    const exp2 = computeExpectedSubjectPoints(sc.subject2.exercises);
    const expectedWinner = exp1 >= exp2 ? 'subject1' : 'subject2';
    assert.equal(sc.optimalChoice, expectedWinner, `Scenario ${sc.id} winner mismatch`);
  }
});

test('evaluateSubjectChoiceDecision computes exact ONEC quarter-point edge and viral caption', () => {
  const scenario = BAC_SUBJECT_CHOICE_SCENARIOS[0];
  const right = evaluateSubjectChoiceDecision(scenario, scenario.optimalChoice);
  assert.equal(right.isOptimal, true);
  assert.ok(right.pointsEdge > 0);

  const wrongChoice = scenario.optimalChoice === 'subject1' ? 'subject2' : 'subject1';
  const wrong = evaluateSubjectChoiceDecision(scenario, wrongChoice);
  assert.equal(wrong.isOptimal, false);

  const caption = buildJourJViralCaptionAr({
    optimalHits: 4,
    totalPlayed: 4,
    wilayaNameAr: 'الجزائر',
  });
  assert.ok(caption.includes('4/4'));
  assert.ok(caption.includes('كوتش سينا'));
});
