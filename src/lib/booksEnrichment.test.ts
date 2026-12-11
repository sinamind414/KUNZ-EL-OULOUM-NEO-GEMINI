// src/lib/booksEnrichment.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BAC_EXAM_GRID_SE,
  BAC_STREAMS_META,
  CANDIDATE_EXAM_CHECKLIST,
  FUNCTIONAL_SCHEMA_EIGHT_RULES,
  OFFICIAL_GUIDE_META,
  OFFICIAL_VERB_GUIDE,
  REASONING_LEVELS,
} from '../data/officialBacGuide2017';
import {
  MORAFIK_BONUS_QUIZ,
  SILVER_BAC_CASES,
  SILVER_BONUS_QUIZ,
  SILVER_COMPARISON_TABLES,
  SILVER_INHIBITORS_MATRIX,
  getSilverCasesForChapter,
  getSilverTablesForChapter,
} from '../data/silverSeriesEnrichment';
import { MORAFIK_META, MORAFIK_MOCK_SUBJECTS } from '../data/morafikBacSubjects';
import { PROGRAM_CHAPTERS } from '../data/nationalProgramData';

const VALID_CHAPTER_IDS = new Set(PROGRAM_CHAPTERS.map((c) => c.id));
const ALL_ELEVEN_CHAPTERS = [
  'u1',
  'u2',
  'u3',
  'u4',
  'u5',
  'd2-photo',
  'd2-resp',
  'd2-bilan',
  'd3-earth',
  'd3-plates',
  'd3-struct',
] as const;

test('Official BAC 2017 Guide: exam grid totals 20 pts (5 + 7 + 8) with 4 reasoning levels and 8 schema rules', () => {
  assert.equal(BAC_STREAMS_META.length, 2);
  assert.equal(BAC_EXAM_GRID_SE.length, 3);

  const totalPoints = BAC_EXAM_GRID_SE.reduce((sum, ex) => sum + ex.points, 0);
  assert.equal(totalPoints, 20);
  assert.deepEqual(
    BAC_EXAM_GRID_SE.map((e) => e.points),
    [5, 7, 8],
  );

  assert.equal(REASONING_LEVELS.length, 4);
  assert.deepEqual(
    REASONING_LEVELS.map((l) => l.level),
    [1, 2, 3, 4],
  );

  assert.equal(FUNCTIONAL_SCHEMA_EIGHT_RULES.length, 8);
  assert.ok(OFFICIAL_GUIDE_META.goldenStructuringRuleAr.includes('نقطتين'));
  assert.equal(CANDIDATE_EXAM_CHECKLIST.length, 5);
  assert.ok(OFFICIAL_VERB_GUIDE.length >= 15);
});

test('Silver Series & Morafik Comparison Tables & Inhibitors cover all 11 national program chapters', () => {
  assert.equal(SILVER_COMPARISON_TABLES.length, 11);
  for (const tbl of SILVER_COMPARISON_TABLES) {
    assert.ok(
      VALID_CHAPTER_IDS.has(tbl.chapterId),
      `Invalid chapterId ${tbl.chapterId} on table ${tbl.id}`,
    );
    assert.ok(tbl.columns.length >= 3);
    assert.ok(tbl.rows.length >= 4);
    for (const row of tbl.rows) {
      assert.equal(
        row.length,
        tbl.columns.length,
        `Column count mismatch in table ${tbl.id}`,
      );
    }
  }

  assert.ok(SILVER_INHIBITORS_MATRIX.length >= 16);
  for (const inh of SILVER_INHIBITORS_MATRIX) {
    assert.ok(VALID_CHAPTER_IDS.has(inh.chapterId));
  }

  for (const chId of ALL_ELEVEN_CHAPTERS) {
    assert.equal(
      getSilverTablesForChapter(chId).length,
      1,
      `Expected 1 comparison table for ${chId}`,
    );
  }
});

test('Silver Series & Morafik Solved BAC Cases cover all 11 biology & geology chapters with valid points', () => {
  assert.ok(SILVER_BAC_CASES.length >= 21);
  const seenIds = new Set<string>();
  const expectedPoints: Record<1 | 2 | 3, 5 | 7 | 8> = { 1: 5, 2: 7, 3: 8 };

  for (const cs of SILVER_BAC_CASES) {
    assert.ok(!seenIds.has(cs.id), `Duplicate case ID: ${cs.id}`);
    seenIds.add(cs.id);
    assert.ok(VALID_CHAPTER_IDS.has(cs.chapterId));
    assert.equal(cs.points, expectedPoints[cs.exerciseType]);
    assert.ok(cs.instructionsAr.length >= 1);
    assert.ok(cs.keywordsAr.length >= 5);
    assert.ok(cs.modelAnswerAr.length > 60);
    assert.ok(cs.correctorTrapAr.length > 15);
  }

  for (const chId of ALL_ELEVEN_CHAPTERS) {
    assert.ok(
      getSilverCasesForChapter(chId).length >= 1,
      `Expected at least one solved BAC case for ${chId}`,
    );
  }
});

test('Silver Series & Official Guide 24 Bonus QCM items have valid options and bounds', () => {
  assert.equal(SILVER_BONUS_QUIZ.length, 24);
  const ids = new Set<string>();

  for (const q of SILVER_BONUS_QUIZ) {
    assert.ok(!ids.has(q.id), `Duplicate QCM id: ${q.id}`);
    ids.add(q.id);
    assert.equal(q.optionsAr.length, 4);
    assert.ok(q.correctIndex >= 0 && q.correctIndex < 4);
    assert.ok(q.questionAr.length > 15);
    assert.ok(q.explanationAr.length > 20);
  }
});

test('Morafik & Geology 12 Bonus QCM items have valid options, bounds, and chapters', () => {
  assert.equal(MORAFIK_BONUS_QUIZ.length, 12);
  const ids = new Set<string>();

  for (const q of MORAFIK_BONUS_QUIZ) {
    assert.ok(!ids.has(q.id), `Duplicate Morafik QCM id: ${q.id}`);
    ids.add(q.id);
    assert.ok(VALID_CHAPTER_IDS.has(q.chapterId as never) || q.chapterId === 'methodo');
    assert.equal(q.optionsAr.length, 4);
    assert.ok(q.correctIndex >= 0 && q.correctIndex < 4);
    assert.ok(q.questionAr.length > 15);
    assert.ok(q.explanationAr.length > 20);
  }
});

test('Morafik 6 Complete Mock BAC Subjects sum cleanly to 20/20 pts (5+7+8) with exact rubric totals', () => {
  assert.equal(MORAFIK_META.totalSubjects, 6);
  assert.equal(MORAFIK_META.pointsPerSubject, 20);
  assert.equal(MORAFIK_MOCK_SUBJECTS.length, 6);

  const seenSubjectIds = new Set<string>();
  const seenRubricIds = new Set<string>();

  for (const subj of MORAFIK_MOCK_SUBJECTS) {
    assert.ok(!seenSubjectIds.has(subj.id), `Duplicate subject id: ${subj.id}`);
    seenSubjectIds.add(subj.id);
    assert.equal(subj.exercises.length, 3);
    assert.deepEqual(
      subj.exercises.map((e) => e.points),
      [5, 7, 8],
    );

    const subjTotal = subj.exercises.reduce((sum, e) => sum + e.points, 0);
    assert.equal(subjTotal, 20);

    for (const ex of subj.exercises) {
      assert.ok(
        VALID_CHAPTER_IDS.has(ex.chapterId),
        `Invalid chapterId ${ex.chapterId} on ${subj.id}-e${ex.exerciseNumber}`,
      );
      assert.ok(ex.instructionsAr.length >= 2);
      assert.ok(ex.rubricItems.length >= 2);

      let rubricSum = 0;
      for (const item of ex.rubricItems) {
        assert.ok(!seenRubricIds.has(item.id), `Duplicate rubric item id: ${item.id}`);
        seenRubricIds.add(item.id);
        assert.ok(item.points > 0);
        rubricSum += item.points;
      }
      assert.ok(
        Math.abs(rubricSum - ex.points) < 1e-6,
        `Rubric sum mismatch on ${subj.id}-e${ex.exerciseNumber}: got ${rubricSum}, expected ${ex.points}`,
      );
    }
  }
});
