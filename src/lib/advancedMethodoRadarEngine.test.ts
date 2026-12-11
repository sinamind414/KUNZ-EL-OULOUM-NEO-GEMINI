// src/lib/advancedMethodoRadarEngine.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { CHECKLISTS, type ChecklistId, type RadarHistoryEntry } from './methodoEngine';
import {
  RADAR_BENCHMARK_PRESETS,
  SEVEN_BAC_ACTION_VERBS,
  buildCompactMiniRadarGeometry,
  buildHeptagonPolygonForLevel,
  computeAdvancedRadarAnalytics,
  computeBalanceIndex,
} from './advancedMethodoRadarEngine';

const SAMPLE_SCORES: Record<ChecklistId, number> = {
  chk_analyse: 72,
  chk_interpret: 64,
  chk_compare: 84,
  chk_hypothesis: 40,
  chk_complex_validate: 35,
  chk_scientific_text: 82,
  chk_schema: 58,
};

const SAMPLE_HISTORY: RadarHistoryEntry[] = [
  {
    id: 'baseline',
    date: '2026-10-01',
    label_ar: 'البداية',
    kind: 'baseline',
    scores: {
      chk_analyse: 40,
      chk_interpret: 40,
      chk_compare: 50,
      chk_hypothesis: 30,
      chk_complex_validate: 25,
      chk_scientific_text: 55,
      chk_schema: 40,
    },
    average: 40,
  },
];

test('SEVEN_BAC_ACTION_VERBS covers all 7 BAC checklists and weights sum strictly to 20.0 points', () => {
  assert.equal(CHECKLISTS.length, 7);
  let totalWeight = 0;
  for (const chk of CHECKLISTS) {
    const profile = SEVEN_BAC_ACTION_VERBS[chk.id];
    assert.ok(profile, `Missing action verb profile for ${chk.id}`);
    assert.ok(profile.verbLabelAr.length >= 3);
    assert.ok(profile.examWeightPoints > 0);
    totalWeight += profile.examWeightPoints;
  }
  assert.equal(Number(totalWeight.toFixed(2)), 20.0);
});

test('computeBalanceIndex returns 100% for uniform mastery and flags lopsided profiles', () => {
  const uniform = computeBalanceIndex([70, 70, 70, 70, 70, 70, 70]);
  assert.equal(uniform.balanceIndexPct, 100);
  assert.equal(uniform.balanceLabelAr, 'توازن ممتاز');

  const skewed = computeBalanceIndex([95, 92, 90, 15, 10, 20, 18]);
  assert.ok(skewed.balanceIndexPct < 55);
  assert.equal(skewed.balanceLabelAr, 'فجوة كبيرة بين الأفعال');
});

test('computeAdvancedRadarAnalytics prioritizes highest BAC point impact and updates across benchmarks', () => {
  const mastery80 = computeAdvancedRadarAnalytics(
    SAMPLE_SCORES,
    SAMPLE_HISTORY,
    'mastery_80',
  );
  assert.equal(mastery80.totalVerbsCount, 7);
  assert.equal(mastery80.meetsBenchmarkCount, 2); // chk_compare (84) & chk_scientific_text (82)
  assert.equal(mastery80.topPriorityVerb.checklist.id, 'chk_complex_validate');
  assert.equal(mastery80.strongestVerb.checklist.id, 'chk_compare');
  assert.equal(mastery80.familySummaries.length, 4);
  assert.ok(mastery80.estimatedMethodoBacScore > 0 && mastery80.estimatedMethodoBacScore <= 20);

  // Switching benchmark to pass_60 increases mastered count and lowers recoverable gap
  const pass60 = computeAdvancedRadarAnalytics(
    SAMPLE_SCORES,
    SAMPLE_HISTORY,
    'pass_60',
  );
  assert.equal(pass60.meetsBenchmarkCount, 4);
  assert.ok(pass60.totalRecoverableBacPoints < mastery80.totalRecoverableBacPoints);

  // Switching benchmark to excellence_90 tightens target
  const excellence90 = computeAdvancedRadarAnalytics(
    SAMPLE_SCORES,
    SAMPLE_HISTORY,
    'excellence_90',
  );
  assert.equal(excellence90.meetsBenchmarkCount, 0);
  assert.ok(excellence90.totalRecoverableBacPoints > mastery80.totalRecoverableBacPoints);
});

test('radar polygon builders emit 7 valid coordinate pairs for heptagons and mini radar', () => {
  for (const preset of RADAR_BENCHMARK_PRESETS) {
    const poly = buildHeptagonPolygonForLevel(preset.targetPct);
    assert.equal(poly.split(' ').length, 7);
  }

  const mini = buildCompactMiniRadarGeometry(SAMPLE_SCORES, 180, 80);
  assert.equal(mini.axes.length, 7);
  assert.equal(mini.ringPolygons.length, 3);
  assert.equal(mini.currentPolygon.split(' ').length, 7);
  assert.equal(mini.targetPolygon.split(' ').length, 7);
});
