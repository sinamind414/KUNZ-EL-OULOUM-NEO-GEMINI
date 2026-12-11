// src/lib/lessonUnderstanding.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialCurriculumProgress,
  getLessonUnderstandingRating,
  getSuggestedReviewLessons,
  getUnderstandingRatingLabelAr,
  rateLessonUnderstanding,
} from './curriculumEngine';

test('stores and updates 1-5 star lesson understanding ratings inside CurriculumProgress', () => {
  const initial = createInitialCurriculumProgress();
  assert.deepEqual(initial.lesson_understanding_ratings, {});
  assert.equal(getLessonUnderstandingRating(initial, 'u1'), null);

  const t1 = 1_700_000_000_000;
  const rated = rateLessonUnderstanding(initial, 'u1', 2, t1);
  assert.deepEqual(getLessonUnderstandingRating(rated, 'u1'), {
    rating: 2,
    rated_at: t1,
  });

  // Updating rating overwrites timestamp and score cleanly
  const t2 = t1 + 60_000;
  const updated = rateLessonUnderstanding(rated, 'u1', 5, t2);
  assert.deepEqual(getLessonUnderstandingRating(updated, 'u1'), {
    rating: 5,
    rated_at: t2,
  });
});

test('suggests lessons rated <= 3 sorted by lowest rating first then oldest timestamp, excluding 4-5 stars', () => {
  let progress = createInitialCurriculumProgress();
  progress = rateLessonUnderstanding(progress, 'u1', 3, 1_000);
  progress = rateLessonUnderstanding(progress, 'u2', 1, 3_000);
  progress = rateLessonUnderstanding(progress, 'u3', 2, 2_000);
  progress = rateLessonUnderstanding(progress, 'u4', 2, 1_500);
  progress = rateLessonUnderstanding(progress, 'u5', 5, 500);
  progress = rateLessonUnderstanding(progress, 'd2-photo', 4, 400);

  const suggested = getSuggestedReviewLessons(progress);
  assert.deepEqual(
    suggested.map((s) => ({ id: s.chapterId, rating: s.rating, priority: s.priority })),
    [
      { id: 'u2', rating: 1, priority: 'urgent' },
      { id: 'u4', rating: 2, priority: 'urgent' },
      { id: 'u3', rating: 2, priority: 'urgent' },
      { id: 'u1', rating: 3, priority: 'recommended' },
    ],
  );

  // Scoped strictly to unlocked/allowed chapters when allowedChapterIds is provided
  const freeOnly = getSuggestedReviewLessons(progress, {
    allowedChapterIds: ['u1', 'u2', 'u3'],
    maxItems: 2,
  });
  assert.deepEqual(
    freeOnly.map((s) => s.chapterId),
    ['u2', 'u3'],
  );
});

test('provides clear Arabic labels and review hints for every star level 1..5', () => {
  for (const score of [1, 2, 3, 4, 5] as const) {
    const meta = getUnderstandingRatingLabelAr(score);
    assert.ok(meta.labelAr.length > 4);
    assert.ok(meta.hintAr.length > 10);
  }
});
