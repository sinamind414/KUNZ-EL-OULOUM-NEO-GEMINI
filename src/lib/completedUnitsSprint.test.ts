// src/lib/completedUnitsSprint.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCompletedUnitsSprint,
  getCompletedOfficialUnitIds,
  getCompletedUnitsSummary,
} from './completedUnitsSprint';

test('returns empty sprint when no lessons have been completed', () => {
  const sprint = buildCompletedUnitsSprint({
    completedLessons: [],
    extraReviewedChapters: [],
    count: 10,
    seed: 42,
  });

  assert.deepEqual(sprint.completedUnitIds, []);
  assert.equal(sprint.totalAvailableCount, 0);
  assert.equal(sprint.questions.length, 0);
});

test('single completed unit draws strictly from that unit with zero leakage', () => {
  const sprint = buildCompletedUnitsSprint({
    completedLessons: ['u1'],
    extraReviewedChapters: [],
    count: 10,
    seed: 101,
  });

  assert.deepEqual(sprint.completedUnitIds, [1]);
  assert.equal(sprint.questions.length, 10);
  assert.ok(sprint.totalAvailableCount >= 10);

  const uniqueIds = new Set(sprint.questions.map((q) => q.id));
  assert.equal(uniqueIds.size, 10);
  assert.ok(
    sprint.questions.every((q) => q.unitId === 1),
    'Every sprint question must belong strictly to Unit 1',
  );
});

test('multiple completed units guarantee coverage across completed units and zero leakage from uncompleted units', () => {
  const sprint = buildCompletedUnitsSprint({
    completedLessons: ['u1', 'u3', 'u5'],
    extraReviewedChapters: [],
    count: 10,
    seed: 202,
  });

  assert.deepEqual(sprint.completedUnitIds, [1, 3, 5]);
  assert.equal(sprint.questions.length, 10);

  const representedUnits = new Set(sprint.questions.map((q) => q.unitId));
  assert.ok(representedUnits.has(1), 'Should include at least one Unit 1 question');
  assert.ok(representedUnits.has(3), 'Should include at least one Unit 3 question');
  assert.ok(representedUnits.has(5), 'Should include at least one Unit 5 question');

  for (const q of sprint.questions) {
    assert.ok(
      q.unitId === 1 || q.unitId === 3 || q.unitId === 5,
      `Unexpected leaked unitId=${q.unitId}`,
    );
  }
});

test('Domain 2 and Domain 3 extra reviewed chapters map precisely to official units 6..11', () => {
  const ids = getCompletedOfficialUnitIds(
    ['u2', 'u6'],
    ['d2-resp', 'd3-plates'],
    ['d1', 'd2', 'd3'],
  );

  // When explicit d2-resp is recorded, u6 generic flag must not leak Unit 6 (photosynthesis)
  assert.deepEqual(ids, [2, 7, 9]);

  const sprint = buildCompletedUnitsSprint({
    completedLessons: ['u2', 'u6'],
    extraReviewedChapters: ['d2-resp', 'd3-plates'],
    allowedDomains: ['d1', 'd2', 'd3'],
    count: 10,
    seed: 303,
  });

  assert.equal(sprint.questions.length, 10);
  assert.ok(
    sprint.questions.every((q) => q.unitId === 2 || q.unitId === 7 || q.unitId === 9),
    'Sprint must only contain questions from completed units 2, 7, and 9',
  );
});

test('respects student level allowedDomains restriction (e.g. Math track = Domain 1 only)', () => {
  const summary = getCompletedUnitsSummary(
    ['u1', 'u6'],
    ['d2-photo', 'd3-earth'],
    ['d1'],
  );

  assert.deepEqual(summary.completedUnitIds, [1]);
  assert.equal(summary.completedUnits.length, 1);
  assert.equal(summary.completedUnits[0].unitId, 1);
});

test('different random seeds generate distinct question draws/orders', () => {
  const drawA = buildCompletedUnitsSprint({
    completedLessons: ['u1', 'u2'],
    count: 10,
    seed: 1111,
  });
  const drawB = buildCompletedUnitsSprint({
    completedLessons: ['u1', 'u2'],
    count: 10,
    seed: 9999,
  });

  assert.notDeepEqual(
    drawA.questions.map((q) => q.id),
    drawB.questions.map((q) => q.id),
  );
});
