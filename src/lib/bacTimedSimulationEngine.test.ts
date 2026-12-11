import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FULL_BAC_PHASES_SCEXP,
  FULL_BAC_TOTAL_SECONDS,
  PART3_ALERT_REMAINING_SECONDS,
  advanceTimedSimulationPhase,
  commitSubjectAndStartEx1,
  computeSimulationDebrief,
  createInitialTimedSimulation,
  evaluateTwoSubjectChoice,
  isPart3UrgentAlertActive,
  tickTimedSimulation,
} from './bacTimedSimulationEngine';

test('Full BAC 4h30 phases strictly match 30m choice + 45m Ex1 + 1h15 Ex2 + 2h00 Ex3 = 270m (4h30)', () => {
  assert.deepEqual(
    FULL_BAC_PHASES_SCEXP.map((p) => ({ id: p.id, min: p.durationMinutes, ex: p.linkedExerciseIdx })),
    [
      { id: 'choice_30m', min: 30, ex: null },
      { id: 'ex1_45m', min: 45, ex: 0 },
      { id: 'ex2_75m', min: 75, ex: 1 },
      { id: 'ex3_120m', min: 120, ex: 2 },
    ],
  );
  assert.equal(FULL_BAC_TOTAL_SECONDS, 270 * 60);
});

test('30-min choice protocol enforces full reading of both subjects and Ex3 -> Ex2 -> Ex1 priority weighting', () => {
  // Incomplete reading blocks commit readiness
  const incomplete = evaluateTwoSubjectChoice({
    readSubjectA: true,
    readSubjectB: false,
    ex3Vote: 'A',
    ex2Vote: 'A',
    ex1Vote: 'B',
  });
  assert.equal(incomplete.isCompleteForCommit, false);
  assert.ok(incomplete.missingRequirementsAr.some((m) => m.includes('الموضوع ب')));

  // Ex3 (8 pts) + Ex1 (5 pts) = 13 > Ex2 (7 pts) -> recommends A
  const full = evaluateTwoSubjectChoice({
    readSubjectA: true,
    readSubjectB: true,
    ex3Vote: 'A',
    ex2Vote: 'B',
    ex1Vote: 'A',
  });
  assert.equal(full.isCompleteForCommit, true);
  assert.equal(full.pointsA, 13);
  assert.equal(full.pointsB, 7);
  assert.equal(full.recommendedSide, 'A');

  // Ex3 (8 pts) alone beats Ex1 (5 pts)
  const ex3Dominance = evaluateTwoSubjectChoice({
    readSubjectA: true,
    readSubjectB: true,
    ex3Vote: 'B',
    ex2Vote: 'B',
    ex1Vote: 'A',
  });
  assert.equal(ex3Dominance.recommendedSide, 'B');
  assert.equal(ex3Dominance.pointsB, 15);
  assert.equal(ex3Dominance.pointsA, 5);
});

test('Full BAC workflow transitions strictly in optimal order (30m Choice -> 45m Ex1 -> 1h15 Ex2 -> 2h00 Ex3 -> Debrief) and fires Part III 25-min alert', () => {
  let sim = createInitialTimedSimulation('full_bac_4h30', {
    subjectAIdx: 0,
    subjectBIdx: 2,
    autoStart: true,
  });
  assert.equal(sim.phase, 'choice_30m');
  assert.equal(sim.phaseSecondsLeft, 30 * 60);

  // Tick 5 minutes during reading
  sim = tickTimedSimulation(sim, 300);
  assert.equal(sim.elapsedByPhase.choice_30m, 300);
  assert.equal(sim.phaseSecondsLeft, 25 * 60);

  // Commit Subject B (idx 2) -> MUST start writing on Ex1 (45m)
  sim = commitSubjectAndStartEx1(sim, 'B');
  assert.equal(sim.chosenSubjectIdx, 2);
  assert.equal(sim.phase, 'ex1_45m');
  assert.equal(sim.phaseSecondsLeft, 45 * 60);
  assert.equal(sim.running, true);

  // Advance Ex1 -> Ex2 (75m) -> Ex3 (120m)
  sim = tickTimedSimulation(sim, 1200);
  sim = advanceTimedSimulationPhase(sim);
  assert.equal(sim.phase, 'ex2_75m');
  assert.equal(sim.phaseSecondsLeft, 75 * 60);

  sim = advanceTimedSimulationPhase(sim);
  assert.equal(sim.phase, 'ex3_120m');
  assert.equal(sim.phaseSecondsLeft, 120 * 60);
  assert.equal(isPart3UrgentAlertActive(sim), false);

  // Tick down to exactly 25 min remaining -> Part III alert MUST activate
  sim = tickTimedSimulation(sim, 120 * 60 - PART3_ALERT_REMAINING_SECONDS);
  assert.equal(sim.phaseSecondsLeft, PART3_ALERT_REMAINING_SECONDS);
  assert.equal(isPart3UrgentAlertActive(sim), true);

  // Completing Part III clears the urgent alert
  sim = { ...sim, part3Completed: true };
  assert.equal(isPart3UrgentAlertActive(sim), false);

  // Advance to debrief
  sim = advanceTimedSimulationPhase(sim);
  assert.equal(sim.phase, 'debrief');
  assert.equal(sim.running, false);

  const debrief = computeSimulationDebrief(sim);
  assert.equal(debrief.totalBudgetSeconds, FULL_BAC_TOTAL_SECONDS);
  assert.equal(debrief.phases.length, 4);
  assert.equal(debrief.part3Completed, true);
});

test('Focused single-exercise sprints initialize exact official budget and finish directly into debrief', () => {
  const s1 = createInitialTimedSimulation('sprint_ex1_45m', { chosenSubjectIdx: 1 });
  assert.equal(s1.phase, 'ex1_45m');
  assert.equal(s1.phaseSecondsLeft, 45 * 60);
  assert.equal(advanceTimedSimulationPhase(s1).phase, 'debrief');

  const s2 = createInitialTimedSimulation('sprint_ex2_75m');
  assert.equal(s2.phase, 'ex2_75m');
  assert.equal(s2.phaseSecondsLeft, 75 * 60);

  const s3 = createInitialTimedSimulation('sprint_ex3_120m');
  assert.equal(s3.phase, 'ex3_120m');
  assert.equal(s3.phaseSecondsLeft, 120 * 60);
  const debriefWithoutPart3 = computeSimulationDebrief(advanceTimedSimulationPhase(s3));
  assert.ok(debriefWithoutPart3.strategyVerdictAr.includes('الجزء الثالث'));
});
