// src/lib/radarStats.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { CHECKLISTS, type ChecklistId, type RadarHistoryEntry } from './methodoEngine';
import {
  BAC_MASTERY_TARGET,
  buildEvolutionChartGeometry,
  buildRadarSkillInsight,
  buildSpiderChartGeometry,
  computeNextRadarAxisId,
  filterHistoryByRange,
} from './radarStats';

const BASELINE_SCORES: Record<ChecklistId, number> = {
  chk_analyse: 35,
  chk_interpret: 30,
  chk_compare: 40,
  chk_hypothesis: 25,
  chk_complex_validate: 20,
  chk_scientific_text: 30,
  chk_schema: 25,
};

const CURRENT_SCORES: Record<ChecklistId, number> = {
  chk_analyse: 86,
  chk_interpret: 68,
  chk_compare: 74,
  chk_hypothesis: 52,
  chk_complex_validate: 44,
  chk_scientific_text: 81,
  chk_schema: 60,
};

const SAMPLE_HISTORY: RadarHistoryEntry[] = [
  {
    id: 'base',
    date: '2026-10-01',
    label_ar: 'نقطة البداية',
    kind: 'baseline',
    scores: BASELINE_SCORES,
    average: 29,
  },
  {
    id: 's1',
    date: '2026-10-20',
    label_ar: 'اليوم 5 · التحليل',
    kind: 'day',
    day_number: 5,
    scores: CURRENT_SCORES,
    average: 66,
  },
];

test('buildSpiderChartGeometry builds 7 axes, 4 rings, 80% BAC target polygon, and clamped scores', () => {
  const spider = buildSpiderChartGeometry(
    { ...CURRENT_SCORES, chk_analyse: 120, chk_schema: -10 },
    BASELINE_SCORES,
    220,
    120,
    195,
  );

  assert.equal(spider.axes.length, 7);
  assert.equal(spider.ringPolygons.length, 4);
  assert.equal(spider.ringTicks.length, 4);
  assert.equal(spider.currentPolygon.split(' ').length, 7);
  assert.equal(spider.baselinePolygon.split(' ').length, 7);
  assert.equal(spider.targetPolygon.split(' ').length, 7);

  const analyseAxis = spider.axes.find((a) => a.checklist.id === 'chk_analyse')!;
  const schemaAxis = spider.axes.find((a) => a.checklist.id === 'chk_schema')!;
  assert.equal(analyseAxis.currentScore, 100);
  assert.equal(analyseAxis.gapToTarget, 0);
  assert.equal(analyseAxis.tier.id, 'mastered');
  assert.equal(analyseAxis.textAnchor, 'middle');

  assert.equal(schemaAxis.currentScore, 0);
  assert.equal(schemaAxis.gapToTarget, BAC_MASTERY_TARGET);
  assert.equal(schemaAxis.tier.id, 'priority');
});

test('buildRadarSkillInsight computes rank, delta, BAC gap, strongest, and weakest accurately', () => {
  const top = buildRadarSkillInsight('chk_analyse', CURRENT_SCORES, SAMPLE_HISTORY);
  assert.equal(top.rank, 1);
  assert.equal(top.totalSkills, 7);
  assert.equal(top.current, 86);
  assert.equal(top.baseline, 35);
  assert.equal(top.delta, 51);
  assert.equal(top.gapToTarget, 0);
  assert.equal(top.isStrongest, true);
  assert.equal(top.isWeakest, false);
  assert.equal(top.tier.id, 'mastered');

  const bottom = buildRadarSkillInsight(
    'chk_complex_validate',
    CURRENT_SCORES,
    SAMPLE_HISTORY,
  );
  assert.equal(bottom.rank, 7);
  assert.equal(bottom.current, 44);
  assert.equal(bottom.delta, 24);
  assert.equal(bottom.gapToTarget, 36);
  assert.equal(bottom.isStrongest, false);
  assert.equal(bottom.isWeakest, true);
  assert.equal(bottom.tier.id, 'priority');
});

test('computeNextRadarAxisId cycles cleanly across all 7 methodological skills', () => {
  const first = CHECKLISTS[0].id;
  const second = CHECKLISTS[1].id;
  const last = CHECKLISTS[CHECKLISTS.length - 1].id;

  assert.equal(computeNextRadarAxisId(first, 'next'), second);
  assert.equal(computeNextRadarAxisId(last, 'next'), first);
  assert.equal(computeNextRadarAxisId(first, 'prev'), last);
});

test('filterHistoryByRange and buildEvolutionChartGeometry work consistently', () => {
  const filtered7d = filterHistoryByRange(SAMPLE_HISTORY, '7d', '2026-10-20');
  assert.equal(filtered7d.length, 1);
  assert.equal(filtered7d[0].id, 's1');

  const evo = buildEvolutionChartGeometry(SAMPLE_HISTORY, 'chk_interpret');
  assert.equal(evo.startValue, 30);
  assert.equal(evo.latestValue, 68);
  assert.equal(evo.delta, 38);
  assert.equal(evo.peakValue, 68);
});
