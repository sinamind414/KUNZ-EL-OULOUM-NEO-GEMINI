import test from 'node:test';
import assert from 'node:assert/strict';
import { PROGRAM_CHAPTERS, getProgramChapter } from '../data/nationalProgramData.ts';
import { buildConciseLessonSummary } from './lessonConciseSummary.ts';

test('buildConciseLessonSummary produces concise main headings & methodology summary for all 11 official chapters', () => {
  assert.equal(PROGRAM_CHAPTERS.length, 11);

  for (const chapter of PROGRAM_CHAPTERS) {
    const summary = buildConciseLessonSummary(chapter);

    assert.equal(summary.chapterId, chapter.id);
    assert.equal(summary.titleAr, chapter.titleAr);
    assert.ok(
      summary.mainHeadingsAr.length >= 3,
      `${chapter.id} should expose at least 3 main headings`,
    );

    for (const heading of summary.mainHeadingsAr) {
      assert.ok(heading.length > 0 && heading.length <= 80, `${chapter.id} heading too long: ${heading}`);
      assert.ok(!/^\d+\./.test(heading), `${chapter.id} heading should strip raw numbering prefix`);
    }

    assert.ok(
      summary.methodologySummary.examApproachAr.length >= 25 &&
        summary.methodologySummary.examApproachAr.length <= 165,
      `${chapter.id} examApproachAr should be concise and actionable`,
    );
    assert.ok(
      summary.methodologySummary.keywordsAr.length >= 3,
      `${chapter.id} should list core grader keywords`,
    );
    assert.ok(
      summary.methodologySummary.trapToAvoidAr.length > 15,
      `${chapter.id} should include a clear methodology trap`,
    );
  }
});

test('buildConciseLessonSummary strips redundant numeric prefixes and verbose trap labels', () => {
  const u1 = getProgramChapter('u1');
  const u1Summary = buildConciseLessonSummary(u1);
  assert.deepEqual(u1Summary.mainHeadingsAr, [
    'الاستنساخ (النواة)',
    'تنشيط الأحماض (الهيولى)',
    'الترجمة (الريبوزوم)',
  ]);
  assert.deepEqual(u1Summary.methodologySummary.keywordsAr, [
    'ARN بوليميراز',
    'متعدد الريبوزوم (البوليزوم)',
    'الرامزة المضادة (ARNt)',
  ]);

  const photo = getProgramChapter('d2-photo');
  const photoSummary = buildConciseLessonSummary(photo);
  assert.ok(
    !photoSummary.methodologySummary.trapToAvoidAr.startsWith('أكبر فخ في الباك:'),
    'should strip repetitive trap prefix for cleaner scan',
  );
});
