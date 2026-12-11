import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BAC_DIAGNOSTIC_QUESTIONS,
  DIAGNOSTIC_TARGET_SECONDS,
  buildDiagnostic7DayPlan,
  evaluateBacDiagnostic,
  formatDiagnosticSpeedSummary,
} from './bacDiagnosticEngine';

test('diagnostic bank has 4 well-formed questions with exactly 1 correct option each', () => {
  assert.equal(BAC_DIAGNOSTIC_QUESTIONS.length, 4);
  for (const q of BAC_DIAGNOSTIC_QUESTIONS) {
    const correctCount = q.options.filter((o) => o.isCorrect).length;
    assert.equal(correctCount, 1, `Question ${q.id} must have 1 correct option`);
  }
});

test('classic YouTube Chaouche/Ketfi trap: high knowledge + weak methodology -> youtube_trap profile', () => {
  const res = evaluateBacDiagnostic({
    diag_q1_knowledge: 'a', // right (knows 3'->5' / 5'->3')
    diag_q2_analysis_trap: 'a', // wrong (jumped straight to explanation!)
    diag_q3_problem_hunt: 'a', // wrong (picked intro context)
    diag_q4_deduction: 'a', // wrong (repeated observations)
  });
  assert.equal(res.profileId, 'youtube_trap');
  assert.equal(res.knowledgeScore20, 18);
  assert.equal(res.methodoScore20, 3);
  assert.ok(res.estimatedBac20 >= 7 && res.estimatedBac20 <= 9.5);
  assert.equal(res.priorityTarget, 'manhadjiya');
  assert.equal(res.radarSeed.chk_analyse, 20);
});

test('all-correct student gets bac_contender profile and high earned radar scores', () => {
  const res = evaluateBacDiagnostic({
    diag_q1_knowledge: 'a',
    diag_q2_analysis_trap: 'b',
    diag_q3_problem_hunt: 'c',
    diag_q4_deduction: 'b',
  });
  assert.equal(res.profileId, 'bac_contender');
  assert.equal(res.knowledgeScore20, 18);
  assert.equal(res.methodoScore20, 18);
  assert.equal(res.estimatedBac20, 18);
  assert.equal(res.radarSeed.chk_analyse, 75);
  assert.equal(res.radarSeed.chk_compare, 75);
  assert.equal(res.radarSeed.chk_complex_validate, 75);
});

test('good methodology but missed knowledge gets methodo_ready profile pointing to taalam', () => {
  const res = evaluateBacDiagnostic({
    diag_q1_knowledge: 'b', // wrong knowledge
    diag_q2_analysis_trap: 'b', // right
    diag_q3_problem_hunt: 'c', // right
    diag_q4_deduction: 'b', // right
  });
  assert.equal(res.profileId, 'methodo_ready');
  assert.equal(res.priorityTarget, 'taalam');
  assert.equal(res.knowledgeScore20, 2);
  assert.equal(res.methodoScore20, 18);
});

test('60-second sprint formatter and 7-day plan builder produce actionable output', () => {
  assert.equal(DIAGNOSTIC_TARGET_SECONDS, 60);
  const fast = formatDiagnosticSpeedSummary(42);
  assert.equal(fast.within60s, true);
  assert.ok(fast.labelAr.includes('42'));

  const slow = formatDiagnosticSpeedSummary(78);
  assert.equal(slow.within60s, false);

  const plan = buildDiagnostic7DayPlan({
    profileId: 'youtube_trap',
    weakestDimensionLabelAr: 'التحليل ≠ التفسير',
  });
  assert.equal(plan.length, 3);
  assert.ok(plan.some((step) => step.target === 'exp_lab'));
});
