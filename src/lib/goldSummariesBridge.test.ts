import test from 'node:test';
import assert from 'node:assert/strict';
import { LESSON_GOLD_SUMMARIES } from '../data/lessonGoldSummaries';
import { getProgramChapter } from '../data/nationalProgramData';
import {
  GOLD_SUMMARY_CATALOG,
  getGoldSummariesForChapter,
  getGoldSummaryEditorialStatusAr,
  getGoldSummaryEntry,
  resolveGoldSummaryTarget,
  searchGoldSummaries,
} from './goldSummariesBridge';

test('GOLD_SUMMARY_CATALOG includes every single one of the 74 verbatim summaries with valid chapters', () => {
  const allSourceKeys = Object.keys(LESSON_GOLD_SUMMARIES);
  assert.equal(allSourceKeys.length, 74);
  assert.equal(GOLD_SUMMARY_CATALOG.length, 74);

  for (const key of allSourceKeys) {
    const entry = getGoldSummaryEntry(key);
    assert.ok(entry, `Missing catalog entry for ${key}`);
    assert.ok(entry.titleAr.trim().length > 4, `Empty title for ${key}`);
    const ch = getProgramChapter(entry.chapterId);
    assert.ok(ch, `Invalid chapterId ${entry.chapterId} for ${key}`);
    assert.equal(entry.domainId, ch.domainId);
    // Strict verbatim reference equality
    assert.equal(entry.summary, LESSON_GOLD_SUMMARIES[key]);
  }
});

test('getGoldSummariesForChapter returns linked summaries across all 3 domains', () => {
  assert.ok(getGoldSummariesForChapter('u1').length >= 5);
  assert.ok(getGoldSummariesForChapter('u4').length >= 10);
  assert.ok(getGoldSummariesForChapter('d2-photo').length >= 7);
  assert.ok(getGoldSummariesForChapter('d2-resp').length >= 4);
  assert.ok(getGoldSummariesForChapter('d2-bilan').length >= 1);
  assert.ok(getGoldSummariesForChapter('d3-plates').length >= 5);
  assert.ok(getGoldSummariesForChapter('d3-earth').length >= 3);
  assert.ok(getGoldSummariesForChapter('d3-struct').length >= 8);
});

test('searchGoldSummaries matches Arabic keywords and maps cleanly to target lessons', () => {
  const calvinHits = searchGoldSummaries('كالفن');
  assert.ok(calvinHits.some((e) => e.lessonId === 'd2-u6-l3-calvin'));
  const calvinTarget = resolveGoldSummaryTarget('d2-u6-l3-calvin');
  assert.deepEqual(calvinTarget, {
    domainId: 'd2',
    chapterId: 'd2-photo',
    goldSummaryId: 'd2-u6-l3-calvin',
  });

  const benioffHits = searchGoldSummaries('بنيوف');
  assert.ok(benioffHits.some((e) => e.lessonId === 'd3-u9-l2-benioff'));
  const benioffTarget = resolveGoldSummaryTarget('d3-u9-l2-benioff');
  assert.deepEqual(benioffTarget, {
    domainId: 'd3',
    chapterId: 'd3-plates',
    goldSummaryId: 'd3-u9-l2-benioff',
  });

  const domain2Only = searchGoldSummaries('', 'd2');
  assert.ok(domain2Only.length > 0);
  assert.ok(domain2Only.every((e) => e.domainId === 'd2'));
});

test('getGoldSummaryEditorialStatusAr preserves honest unreviewed Kunz status', () => {
  const sample = LESSON_GOLD_SUMMARIES['d1-u1-l1-expression-genique'];
  const status = getGoldSummaryEditorialStatusAr(sample);
  assert.equal(status.isReviewed, false);
  assert.ok(status.badgeAr.includes('Kunz'));
  assert.ok(status.detailAr.includes('لم يُراجَع'));
});
