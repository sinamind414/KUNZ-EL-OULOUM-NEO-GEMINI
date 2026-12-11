// src/lib/officialTextbook.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_TEXTBOOK_EXERCISES,
  OFFICIAL_TEXTBOOK_UNITS,
  TEXTBOOK_UNIT_MAP,
  getTextbookExercisesForChapter,
  getTextbookStats,
  getTextbookUnit,
  toggleSolvedTextbookExercise,
} from '../data/officialTextbookData';
import { PROGRAM_CHAPTERS } from '../data/nationalProgramData';

test('OFFICIAL_TEXTBOOK_UNITS aligns 1-to-1 with all 11 official national program chapters and numbered activities', () => {
  assert.equal(OFFICIAL_TEXTBOOK_UNITS.length, 11);
  assert.equal(OFFICIAL_TEXTBOOK_UNITS.length, PROGRAM_CHAPTERS.length);

  const unitNumbers = OFFICIAL_TEXTBOOK_UNITS.map((u) => u.unitNumber);
  assert.deepEqual(unitNumbers, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);

  for (const ch of PROGRAM_CHAPTERS) {
    const tbUnit = getTextbookUnit(ch.id);
    assert.ok(tbUnit, `Missing official textbook unit for ${ch.id}`);
    assert.equal(tbUnit.chapterId, ch.id);
    assert.equal(tbUnit.domainId, ch.domainId);
    assert.equal(
      tbUnit.activities.length,
      ch.activities.length,
      `Activity count mismatch between nationalProgramData and officialTextbookData for ${ch.id}`,
    );
    assert.deepEqual(
      tbUnit.activities.map((a) => a.num),
      ch.activities.map((a) => a.num),
      `Activity numbering mismatch for ${ch.id}`,
    );
    assert.ok(tbUnit.pagesAr.includes('ص'));
    assert.ok(tbUnit.openingProblemAr.length > 25);
    assert.ok(tbUnit.bilanPointsAr.length >= 2);
  }
});

test('every official textbook activity has unique ID, page citation, experiments, exploitation guide, and takeaway', () => {
  const seenActIds = new Set<string>();
  for (const unit of OFFICIAL_TEXTBOOK_UNITS) {
    assert.ok(unit.activities.length >= 1, `${unit.chapterId} has no activities`);
    for (const act of unit.activities) {
      assert.ok(!seenActIds.has(act.id), `Duplicate activity ID: ${act.id}`);
      seenActIds.add(act.id);
      assert.ok(act.pageRef.includes('ص'), `Missing page ref on ${act.id}`);
      assert.ok(act.titleAr.trim().length > 3, `Short title on ${act.id}`);
      assert.ok(act.documentsExperimentsAr.trim().length > 20, `Short documents on ${act.id}`);
      assert.ok(act.exploitationGuideAr.trim().length > 15, `Short exploitation guide on ${act.id}`);
      assert.ok(act.takeawayAr.trim().length > 15, `Short takeaway on ${act.id}`);
    }
  }
  const stats = getTextbookStats();
  assert.equal(stats.domainsCount, 3);
  assert.equal(stats.unitsCount, 11);
  assert.equal(stats.activitiesCount, seenActIds.size);
  assert.ok(stats.activitiesCount >= 54, `Expected >= 54 activities, got ${stats.activitiesCount}`);
});

test('all official textbook exercises and the 2 integration situations are complete, valid, and indexed', () => {
  const stats = getTextbookStats();
  assert.equal(ALL_TEXTBOOK_EXERCISES.length, stats.totalTasksCount);
  assert.equal(stats.integrationSituationsCount, 2);
  assert.ok(stats.exercisesCount >= 45, `Expected >= 45 exercises, got ${stats.exercisesCount}`);

  const seenExIds = new Set<string>();
  for (const ex of ALL_TEXTBOOK_EXERCISES) {
    assert.ok(!seenExIds.has(ex.id), `Duplicate exercise ID: ${ex.id}`);
    seenExIds.add(ex.id);
    assert.ok(TEXTBOOK_UNIT_MAP[ex.chapterId], `Invalid chapterId on ${ex.id}`);
    assert.ok(ex.pageRef.includes('ص'), `Missing pageRef on ${ex.id}`);
    assert.ok(ex.contextAr.trim().length > 20, `Short context on ${ex.id}`);
    assert.ok(ex.tasksAr.length >= 1, `Missing tasks on ${ex.id}`);
    assert.ok(ex.targetedSkillsAr.length >= 1, `Missing skills on ${ex.id}`);
    assert.ok(ex.modelAnswerAr.trim().length > 35, `Short model answer on ${ex.id}`);
    assert.ok(ex.keywordsAr.length >= 3, `Expected >= 3 keywords on ${ex.id}`);
  }

  // Every unit has official textbook exercises
  for (const ch of PROGRAM_CHAPTERS) {
    assert.ok(
      getTextbookExercisesForChapter(ch.id).length >= 2,
      `Expected >= 2 textbook exercises for ${ch.id}`,
    );
  }

  // Unit 4 contains both official integration situations (CCR5 & Mlle S)
  const u4Integrations = getTextbookExercisesForChapter('u4').filter(
    (e) => e.kind === 'integration',
  );
  assert.equal(u4Integrations.length, 2);
});

test('toggleSolvedTextbookExercise adds and removes IDs immutably', () => {
  const initial = ['tb-u1-ex1'];
  const added = toggleSolvedTextbookExercise(initial, 'tb-u1-ex2');
  assert.deepEqual(initial, ['tb-u1-ex1']);
  assert.deepEqual(added, ['tb-u1-ex1', 'tb-u1-ex2']);

  const removed = toggleSolvedTextbookExercise(added, 'tb-u1-ex1');
  assert.deepEqual(removed, ['tb-u1-ex2']);
});
