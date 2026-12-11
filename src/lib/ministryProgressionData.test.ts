// src/lib/ministryProgressionData.test.ts
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PROGRAM_CHAPTERS } from '../data/nationalProgramData';
import {
  CHAPTER_MINISTRY_PROGRESSIONS,
  MINISTRY_FIVE_PILLARS,
  computeChapterInquiryMastery,
  getAllExcludedFromBacItems,
  getAnnualProgressionOverview,
  getChapterMinistryProgression,
} from '../data/ministryProgressionData';

describe('Official Ministry 3AS SVT Learning Progression (تدرج التعلمات)', () => {
  it('covers all 11 official chapters and totals exact chapter hours across 3 trimesters', () => {
    assert.equal(CHAPTER_MINISTRY_PROGRESSIONS.length, PROGRAM_CHAPTERS.length);
    assert.equal(MINISTRY_FIVE_PILLARS.length, 5);

    const overview = getAnnualProgressionOverview();
    assert.equal(overview.trimesters.length, 3);
    assert.equal(overview.trimesters[0].totalHours, 51);
    assert.equal(overview.trimesters[1].totalHours, 32);
    assert.equal(overview.trimesters[2].totalHours, 25);
    assert.equal(overview.totalOfficialHours, 108);

    for (const ch of PROGRAM_CHAPTERS) {
      const prog = getChapterMinistryProgression(ch.id);
      assert.ok(prog.diagnosticPrerequisitesAr.length >= 1, `Missing prerequisites for ${ch.id}`);
      assert.ok(prog.launchProblemAr.length >= 30, `Missing launch problem for ${ch.id}`);
      assert.ok(prog.inquirySequence.length >= 2, `Expected >=2 inquiry steps for ${ch.id}`);
      assert.ok(prog.syllabusScope.examinedCoreAr.length >= 1, `Missing examined core for ${ch.id}`);
      assert.ok(prog.syllabusScope.excludedFromBacAr.length >= 1, `Missing excluded items for ${ch.id}`);
      assert.ok(prog.finalCompetencyTaskAr.length >= 20, `Missing final competency task for ${ch.id}`);
    }
  });

  it('computes chapter inquiry mastery percentage accurately', () => {
    const u1 = getChapterMinistryProgression('u1');
    assert.deepEqual(computeChapterInquiryMastery('u1', []), {
      completedCount: 0,
      totalCount: u1.inquirySequence.length,
      percent: 0,
    });

    const firstId = u1.inquirySequence[0].id;
    const partial = computeChapterInquiryMastery('u1', [firstId, 'unrelated-step']);
    assert.equal(partial.completedCount, 1);
    assert.equal(partial.totalCount, u1.inquirySequence.length);
    assert.equal(partial.percent, Math.round((1 / u1.inquirySequence.length) * 100));

    const all = computeChapterInquiryMastery(
      'u1',
      u1.inquirySequence.map((s) => s.id),
    );
    assert.equal(all.percent, 100);
  });

  it('exposes official excluded-from-BAC notices including Inspector Page 6 examples', () => {
    const excluded = getAllExcludedFromBacItems();
    assert.equal(excluded.length, PROGRAM_CHAPTERS.length);
    const joined = excluded.map((e) => e.itemsAr.join(' ')).join(' ');
    assert.ok(joined.includes('نضج الـ ARNm'));
    assert.ok(joined.includes('المتمّم') || joined.includes('المتمم'));
    assert.ok(joined.includes('الأسيلوسكوب'));
  });

  it('contains no external site watermarks in user-facing text', () => {
    const raw = JSON.stringify({
      MINISTRY_FIVE_PILLARS,
      CHAPTER_MINISTRY_PROGRESSIONS,
    }).toLowerCase();
    for (const forbidden of ['eddirasa', 'dzexams', 'facebook.com', 'http://', 'https://']) {
      assert.equal(raw.includes(forbidden), false, `Unexpected watermark token: ${forbidden}`);
    }
  });
});
