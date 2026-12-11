import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TOP_10_BAC_ESSAY_ERRORS,
  computeEssayErrorsAuditSummary,
  filterTopTenEssayErrors,
  toggleFlaggedEssayErrorId,
} from './topTenBacEssayErrors';

test('TOP_10_BAC_ESSAY_ERRORS contains 10 strictly ranked, well-formed BAC SVT essay errors', () => {
  assert.equal(TOP_10_BAC_ESSAY_ERRORS.length, 10);

  const ids = new Set<string>();
  TOP_10_BAC_ESSAY_ERRORS.forEach((item, index) => {
    assert.equal(item.rank, index + 1);
    assert.ok(!ids.has(item.id), `duplicate id ${item.id}`);
    ids.add(item.id);
    assert.ok(item.titleAr.length > 8);
    assert.ok(item.wrongExcerptAr.length > 10);
    assert.ok(item.modelFixAr.length > 15);
    assert.ok(item.onecRuleAr.length > 15);
    assert.ok(item.recurrencePct >= 40 && item.recurrencePct <= 95);
    assert.ok(item.avgPointLossNum >= 0.5 && item.avgPointLossNum <= 2.0);
  });
});

test('filterTopTenEssayErrors filters cleanly by category and sums to 10 across categories', () => {
  assert.equal(filterTopTenEssayErrors('all').length, 10);
  const sci = filterTopTenEssayErrors('scientific_text').length;
  const data = filterTopTenEssayErrors('data_analysis').length;
  const hyp = filterTopTenEssayErrors('reasoning_hypothesis').length;
  const syn = filterTopTenEssayErrors('synthesis_terminology').length;
  assert.ok(sci >= 1 && data >= 1 && hyp >= 1 && syn >= 1);
  assert.equal(sci + data + hyp + syn, 10);
});

test('computeEssayErrorsAuditSummary merges self-flagged errors and automatic trap detections', () => {
  const emptySummary = computeEssayErrorsAuditSummary({
    flaggedIds: [],
    frequentTrapsHit: [],
  });
  assert.equal(emptySummary.combinedRiskIds.length, 0);
  assert.equal(emptySummary.estimatedRecoverablePoints, 0);
  assert.equal(emptySummary.riskTier, 'low');

  const mixedSummary = computeEssayErrorsAuditSummary({
    flaggedIds: ['err_01_missing_problem_sci_text', 'err_05_unintegrated_complex_task'],
    frequentTrapsHit: [
      { trap_code: 'premature_interpretation', count: 3 },
      { trap_code: 'conditional_hypothesis', count: 2 },
    ],
  });
  assert.equal(mixedSummary.flaggedCount, 2);
  assert.ok(mixedSummary.autoDetectedIds.includes('err_02_analysis_vs_interpretation'));
  assert.ok(mixedSummary.autoDetectedIds.includes('err_03_doubtful_hypothesis_wording'));
  assert.equal(mixedSummary.combinedRiskIds.length, 4);
  assert.equal(mixedSummary.riskTier, 'high');
  assert.equal(mixedSummary.estimatedRecoverablePoints, 4.5);
  assert.equal(mixedSummary.priorityError.id, 'err_01_missing_problem_sci_text');
});

test('toggleFlaggedEssayErrorId adds and removes valid IDs deterministically', () => {
  const added = toggleFlaggedEssayErrorId([], 'err_02_analysis_vs_interpretation');
  assert.deepEqual(added, ['err_02_analysis_vs_interpretation']);
  const removed = toggleFlaggedEssayErrorId(added, 'err_02_analysis_vs_interpretation');
  assert.deepEqual(removed, []);
});
