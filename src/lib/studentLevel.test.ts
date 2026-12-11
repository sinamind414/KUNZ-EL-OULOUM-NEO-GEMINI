// src/lib/studentLevel.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { getStudentLevelInfo, STUDENT_LEVEL_TIERS } from './studentLevel';

test('defines exactly 5 ordered level tiers with exact Arabic labels and colors', () => {
  assert.equal(STUDENT_LEVEL_TIERS.length, 5);
  assert.deepEqual(
    STUDENT_LEVEL_TIERS.map((t) => ({
      level: t.level,
      labelAr: t.labelAr,
      minXp: t.minXp,
      maxXp: t.maxXp,
      color: t.color,
    })),
    [
      { level: 1, labelAr: 'مبتدئ', minXp: 0, maxXp: 199, color: '#64748B' },
      { level: 2, labelAr: 'مقبول', minXp: 200, maxXp: 599, color: '#B45309' },
      { level: 3, labelAr: 'جيّد', minXp: 600, maxXp: 1199, color: '#0E9F6E' },
      { level: 4, labelAr: 'جيّد جداً', minXp: 1200, maxXp: 2199, color: '#2563EB' },
      { level: 5, labelAr: 'ممتاز', minXp: 2200, maxXp: null, color: '#D97706' },
    ],
  );
});

test('computes Level 1 (مبتدئ) accurately at 0 and 199 XP', () => {
  const at0 = getStudentLevelInfo(0);
  assert.deepEqual(at0, {
    level: 1,
    maxLevel: 5,
    labelAr: 'مبتدئ',
    color: '#64748B',
    currentXp: 0,
    nextLevelXp: 200,
    remainingXp: 200,
    nextLabelAr: 'مقبول',
    progressPercent: 0,
  });

  const at199 = getStudentLevelInfo(199);
  assert.deepEqual(at199, {
    level: 1,
    maxLevel: 5,
    labelAr: 'مبتدئ',
    color: '#64748B',
    currentXp: 199,
    nextLevelXp: 200,
    remainingXp: 1,
    nextLabelAr: 'مقبول',
    progressPercent: 99,
  });
});

test('computes Level 2 (مقبول) at 200 XP and mid-tier progress', () => {
  const at200 = getStudentLevelInfo(200);
  assert.deepEqual(at200, {
    level: 2,
    maxLevel: 5,
    labelAr: 'مقبول',
    color: '#B45309',
    currentXp: 200,
    nextLevelXp: 600,
    remainingXp: 400,
    nextLabelAr: 'جيّد',
    progressPercent: 0,
  });

  const at400 = getStudentLevelInfo(400);
  assert.equal(at400.level, 2);
  assert.equal(at400.remainingXp, 200);
  assert.equal(at400.progressPercent, 50);
});

test('computes Level 3 (جيّد) at 600 XP', () => {
  const at600 = getStudentLevelInfo(600);
  assert.deepEqual(at600, {
    level: 3,
    maxLevel: 5,
    labelAr: 'جيّد',
    color: '#0E9F6E',
    currentXp: 600,
    nextLevelXp: 1200,
    remainingXp: 600,
    nextLabelAr: 'جيّد جداً',
    progressPercent: 0,
  });
});

test('computes Level 4 (جيّد جداً) at 1200 XP and 2199 XP', () => {
  const at1200 = getStudentLevelInfo(1200);
  assert.deepEqual(at1200, {
    level: 4,
    maxLevel: 5,
    labelAr: 'جيّد جداً',
    color: '#2563EB',
    currentXp: 1200,
    nextLevelXp: 2200,
    remainingXp: 1000,
    nextLabelAr: 'ممتاز',
    progressPercent: 0,
  });

  const at2199 = getStudentLevelInfo(2199);
  assert.equal(at2199.level, 4);
  assert.equal(at2199.labelAr, 'جيّد جداً');
  assert.equal(at2199.remainingXp, 1);
  assert.equal(at2199.nextLabelAr, 'ممتاز');
  assert.equal(at2199.progressPercent, 99);
});

test('computes Level 5 (ممتاز) at 2200 XP and 3500 XP with maxed progress', () => {
  const at2200 = getStudentLevelInfo(2200);
  assert.deepEqual(at2200, {
    level: 5,
    maxLevel: 5,
    labelAr: 'ممتاز',
    color: '#D97706',
    currentXp: 2200,
    nextLevelXp: null,
    remainingXp: 0,
    nextLabelAr: null,
    progressPercent: 100,
  });

  const at3500 = getStudentLevelInfo(3500);
  assert.deepEqual(at3500, {
    level: 5,
    maxLevel: 5,
    labelAr: 'ممتاز',
    color: '#D97706',
    currentXp: 3500,
    nextLevelXp: null,
    remainingXp: 0,
    nextLabelAr: null,
    progressPercent: 100,
  });
});

test('safely clamps negative, NaN, and fractional XP values', () => {
  assert.equal(getStudentLevelInfo(-50).currentXp, 0);
  assert.equal(getStudentLevelInfo(-50).level, 1);
  assert.equal(getStudentLevelInfo(Number.NaN).currentXp, 0);
  assert.equal(getStudentLevelInfo(Number.POSITIVE_INFINITY).currentXp, 0);
  assert.equal(getStudentLevelInfo(605.8).currentXp, 605);
  assert.equal(getStudentLevelInfo(605.8).level, 3);
});
