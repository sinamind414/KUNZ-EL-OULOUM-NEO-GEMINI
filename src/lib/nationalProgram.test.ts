// src/lib/nationalProgram.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DOMAIN_MAP,
  NATIONAL_DOMAINS,
  OFFICIAL_BAC_EXAM_STRUCTURE,
  PROGRAM_CHAPTERS,
  getChaptersByDomain,
  getProgramChapter,
  getTotalProgramHours,
  getUnitExamBlueprints,
  isGeologyChapter,
} from '../data/nationalProgramData';
import { UNIT_MAP } from './curriculumEngine';

test('covers all 3 official Algerian 3AS SVT national domains and 3 trimesters', () => {
  assert.equal(NATIONAL_DOMAINS.length, 3);
  assert.deepEqual(
    NATIONAL_DOMAINS.map((d) => d.id),
    ['d1', 'd2', 'd3'],
  );
  assert.deepEqual(
    NATIONAL_DOMAINS.map((d) => d.trimesterAr),
    ['الفصل 1', 'الفصل 2', 'الفصل 3'],
  );
  // Official Ministry annual hourly budget: 50 + 32 + 25 = 107 hours
  assert.equal(DOMAIN_MAP.d1.hours, 50);
  assert.equal(DOMAIN_MAP.d2.hours, 32);
  assert.equal(DOMAIN_MAP.d3.hours, 25);
  assert.equal(getTotalProgramHours(), 107);
});

test('organizes all 11 official program chapters cleanly across the 3 domains', () => {
  assert.equal(PROGRAM_CHAPTERS.length, 11);
  assert.equal(getChaptersByDomain('d1').length, 5);
  assert.equal(getChaptersByDomain('d2').length, 3);
  assert.equal(getChaptersByDomain('d3').length, 3);

  // Domain 2 matches all 3 official textbook units while linking to u6 visuals
  const photo = getProgramChapter('d2-photo');
  const resp = getProgramChapter('d2-resp');
  const bilan = getProgramChapter('d2-bilan');
  assert.equal(photo.linkedUnitId, 'u6');
  assert.equal(photo.defaultSchemaSubMode, 'chloroplast');
  assert.equal(photo.defaultGraphSubMode, 'spectrum');
  assert.equal(resp.linkedUnitId, 'u6');
  assert.equal(resp.defaultSchemaSubMode, 'atp38');
  assert.equal(resp.defaultGraphSubMode, 'fermentation');
  assert.equal(bilan.linkedUnitId, 'u6');
  assert.equal(bilan.textbookPages, 'ص 225 – 231');
});

test('every program chapter has authentic official activities, learning objectives, and BAC trap', () => {
  for (const ch of PROGRAM_CHAPTERS) {
    assert.ok(ch.titleAr.length > 5, `${ch.id} missing title`);
    assert.ok(ch.textbookPages.includes('ص'), `${ch.id} missing textbook page citation`);
    assert.ok(ch.activities.length >= 1, `${ch.id} should have >=1 official activity`);
    assert.ok(ch.learningObjectivesAr.length >= 3, `${ch.id} should have >=3 learning objectives`);
    assert.equal(ch.chainSteps.length, 3, `${ch.id} should have 3 concise BAC steps`);
    assert.equal(ch.keyTerms.length, 3, `${ch.id} should have 3 grader keywords`);
    assert.ok(ch.fatalTrapAr.length > 15, `${ch.id} missing fatal trap`);
    if (ch.linkedUnitId) {
      assert.ok(UNIT_MAP[ch.linkedUnitId], `${ch.id} invalid linkedUnitId`);
    }
  }
});

test('official BAC exam structure totals exactly 20 points (5 + 7 + 8) and 100%', () => {
  const totalPts = OFFICIAL_BAC_EXAM_STRUCTURE.reduce((s, e) => s + e.points, 0);
  const totalPct = OFFICIAL_BAC_EXAM_STRUCTURE.reduce((s, e) => s + e.pct, 0);
  assert.equal(totalPts, 20);
  assert.equal(totalPct, 100);
  assert.deepEqual(
    OFFICIAL_BAC_EXAM_STRUCTURE.map((e) => e.points),
    [5, 7, 8],
  );

  for (const ch of PROGRAM_CHAPTERS) {
    const bp = getUnitExamBlueprints(ch.id);
    assert.equal(bp.length, 3);
    assert.ok(bp.every((item) => item.exampleForUnitAr.length > 15));
  }
});

test('identifies Domain 3 geology chapters accurately', () => {
  assert.equal(isGeologyChapter('d3-plates'), true);
  assert.equal(isGeologyChapter('d3-earth'), true);
  assert.equal(isGeologyChapter('d3-struct'), true);
  assert.equal(isGeologyChapter('u1'), false);
  assert.equal(isGeologyChapter('d2-photo'), false);
});
