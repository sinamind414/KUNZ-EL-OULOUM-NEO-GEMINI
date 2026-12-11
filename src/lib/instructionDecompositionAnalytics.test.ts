// src/lib/instructionDecompositionAnalytics.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  appendDecompositionSession,
  buildDecompositionAnalytics,
  computeDrillDecompositionScores,
  computeEvaluationDecompositionScores,
  deriveDecompositionFromRadarScores,
} from './instructionDecompositionAnalytics';
import {
  LAB_EVALUATOR_PRESETS,
  createInitialUserState,
  evaluateTwoLayerAnswer,
} from './methodoEngine';

test('deriveDecompositionFromRadarScores computes bounded 3-pillar decomposition metrics', () => {
  const baseline = createInitialUserState().radar_scores;
  const res = deriveDecompositionFromRadarScores(baseline);
  assert.ok(res.verbAnalysis >= 0 && res.verbAnalysis <= 100);
  assert.ok(res.dataExtraction >= 0 && res.dataExtraction <= 100);
  assert.ok(res.synthesisLinking >= 0 && res.synthesisLinking <= 100);

  const highScores = {
    chk_analyse: 90,
    chk_interpret: 85,
    chk_compare: 80,
    chk_hypothesis: 85,
    chk_complex_validate: 90,
    chk_scientific_text: 80,
    chk_schema: 88,
  };
  const highRes = deriveDecompositionFromRadarScores(highScores);
  assert.ok(highRes.verbAnalysis >= 84);
  assert.ok(highRes.dataExtraction >= 85);
  assert.ok(highRes.synthesisLinking >= 85);
});

test('computeEvaluationDecompositionScores distinguishes weak vs strong ManhadjiyaView answers', () => {
  const preset = LAB_EVALUATOR_PRESETS[0];
  const weakEval = evaluateTwoLayerAnswer(
    preset.sample_weak_ar,
    preset.checklist_id,
    preset.expected_entities,
  );
  const strongEval = evaluateTwoLayerAnswer(
    preset.sample_strong_ar,
    preset.checklist_id,
    preset.expected_entities,
  );

  const weakRes = computeEvaluationDecompositionScores(
    weakEval,
    preset.checklist_id,
  );
  const strongRes = computeEvaluationDecompositionScores(
    strongEval,
    preset.checklist_id,
  );

  assert.equal(weakRes.hadVerbError, true);
  assert.equal(strongRes.hadVerbError, false);
  assert.ok(strongRes.verbAnalysis > weakRes.verbAnalysis);
  assert.ok(strongRes.dataExtraction >= weakRes.dataExtraction);
  assert.ok(strongRes.synthesisLinking > weakRes.synthesisLinking);
});

test('buildDecompositionAnalytics merges radar history with ManhadjiyaView sessions chronologically', () => {
  const initialState = createInitialUserState();
  const { sessions: after1 } = appendDecompositionSession(
    [],
    {
      labelAr: 'تقييم التحليل · و1',
      source: 'grader',
      checklistId: 'chk_analyse',
      actionVerbAr: 'حلّل',
      verbAnalysis: 52,
      dataExtraction: 60,
      synthesisLinking: 48,
      hadVerbError: true,
    },
    new Date('2026-11-28T10:00:00.000Z'),
  );

  const { sessions: after2 } = appendDecompositionSession(
    after1,
    {
      labelAr: 'تقييم التفسير · و1',
      source: 'grader',
      checklistId: 'chk_interpret',
      actionVerbAr: 'فسّر',
      verbAnalysis: 82,
      dataExtraction: 86,
      synthesisLinking: 88,
      hadVerbError: false,
    },
    new Date('2026-11-29T10:00:00.000Z'),
  );

  const report = buildDecompositionAnalytics(
    initialState.radar_history,
    after2,
    'all',
    new Date('2026-11-30T10:00:00.000Z'),
  );

  assert.equal(report.points.length, 3);
  assert.equal(report.totalSessions, 2);
  assert.equal(report.pillars.length, 3);
  assert.ok(report.overallDelta > 0);
  assert.equal(report.points[2].verbAnalysis, 82);
  assert.equal(report.points[2].dataExtraction, 86);
  assert.equal(report.points[2].synthesisLinking, 88);
  assert.equal(report.strongestPillar.meta.id, 'synthesisLinking');
});

test('computeDrillDecompositionScores penalizes verbAnalysis when a fatal trap is hit', () => {
  const clean = computeDrillDecompositionScores({
    checklistId: 'chk_interpret',
    accuracy: 85,
  });
  const trapped = computeDrillDecompositionScores({
    checklistId: 'chk_interpret',
    accuracy: 50,
    trapCode: 'NO_MECHANISM_INTERPRET',
  });

  assert.equal(clean.hadVerbError, false);
  assert.equal(trapped.hadVerbError, true);
  assert.equal(clean.actionVerbAr, 'فسّر');
  assert.ok(clean.verbAnalysis > trapped.verbAnalysis);
});
