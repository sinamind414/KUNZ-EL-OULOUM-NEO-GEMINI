// src/lib/methodoGapAnalyzer.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialUserState, DRILL_MAP } from './methodoEngine';
import {
  analyzeMethodologicalGaps,
  appendKnowledgeSprintError,
  type KnowledgeSprintError,
} from './methodoGapAnalyzer';

test('appendKnowledgeSprintError clamps officialUnitId and caps stored history', () => {
  let list: KnowledgeSprintError[] = [];
  list = appendKnowledgeSprintError(list, {
    source: 'qcm',
    officialUnitId: 3,
    notionAr: 'الإنزيمات والموقع الفعّال',
    questionSnippetAr: 'ما هو دور المجموعات الكيميائية في الموقع الفعّال؟',
    recordedAt: 1000,
  });
  assert.equal(list.length, 1);
  assert.equal(list[0].officialUnitId, 3);
  assert.equal(list[0].source, 'qcm');

  list = appendKnowledgeSprintError(list, {
    source: 'bug_hunter',
    officialUnitId: 99,
    notionAr: 'الغوص',
    questionSnippetAr: 'خطأ علمي',
    recordedAt: 2000,
  });
  assert.equal(list[1].officialUnitId, 11);
});

test('analyzeMethodologicalGaps prioritizes recurring Knowledge Sprint errors with valid drills', () => {
  const state = createInitialUserState();
  const sprintErrors: KnowledgeSprintError[] = [
    {
      id: 'e1',
      source: 'qcm',
      officialUnitId: 3,
      notionAr: 'الإنزيمات',
      questionSnippetAr: 'تثبيط تنافسي',
      recordedAt: 1000,
    },
    {
      id: 'e2',
      source: 'qcm',
      officialUnitId: 3,
      notionAr: 'الإنزيمات',
      questionSnippetAr: 'تشبع المواقع الفعالة',
      recordedAt: 2000,
    },
    {
      id: 'e3',
      source: 'qcm',
      officialUnitId: 3,
      notionAr: 'الإنزيمات',
      questionSnippetAr: 'تأثير الـ pH على الإنزيم',
      recordedAt: 3000,
    },
    {
      id: 'e4',
      source: 'bug_hunter',
      officialUnitId: 5,
      notionAr: 'المشبك المثبط',
      questionSnippetAr: 'قنوات الكلور',
      recordedAt: 4000,
    },
  ];

  const report = analyzeMethodologicalGaps({
    methodoState: state,
    sprintErrors,
  });

  assert.equal(report.hasSprintSignals, true);
  assert.equal(report.totalSprintErrors, 4);
  assert.equal(report.topMissedUnits[0].unitId, 3);
  assert.equal(report.topMissedUnits[0].count, 3);
  assert.equal(report.recommendations.length, 3);

  // First recommendation must target Unit 3 (Enzymes -> d_04_bridge)
  assert.equal(report.recommendations[0].signalSource, 'sprint_error');
  assert.equal(report.recommendations[0].drill.drill_id, 'd_04_bridge');
  assert.equal(report.recommendations[0].errorCount, 3);

  // Second recommendation must target Unit 5 (Nervous -> d_u5_nerve)
  assert.equal(report.recommendations[1].drill.drill_id, 'd_u5_nerve');

  // Every recommended drill must exist in DRILL_MAP
  for (const rec of report.recommendations) {
    assert.ok(DRILL_MAP[rec.drill.drill_id], `Missing drill in DRILL_MAP: ${rec.drill.drill_id}`);
  }
});

test('analyzeMethodologicalGaps incorporates methodology trap history and radar fallback cleanly', () => {
  const state = createInitialUserState();
  state.frequent_traps_hit = [
    { trap_code: 'INTERPRET_IN_ANALYSE', count: 4 },
    { trap_code: 'NUMBERS_IN_CONCLUSION', count: 2 },
  ];

  const reportWithTraps = analyzeMethodologicalGaps({
    methodoState: state,
    sprintErrors: [],
  });
  assert.equal(reportWithTraps.hasSprintSignals, true);
  assert.equal(reportWithTraps.totalTrapHits, 6);
  assert.equal(reportWithTraps.recommendations[0].signalSource, 'trap_history');
  assert.equal(reportWithTraps.recommendations[0].drill.drill_id, 'd_08_doctor');

  // Pure empty state still returns 3 radar-based recommendations without crashing
  const cleanState = createInitialUserState();
  cleanState.radar_scores.chk_hypothesis = 15;
  const emptyReport = analyzeMethodologicalGaps({
    methodoState: cleanState,
    sprintErrors: [],
  });
  assert.equal(emptyReport.hasSprintSignals, false);
  assert.equal(emptyReport.recommendations.length, 3);
  assert.equal(emptyReport.recommendations[0].signalSource, 'radar_fallback');
  assert.equal(emptyReport.recommendations[0].checklist.id, 'chk_hypothesis');
});
