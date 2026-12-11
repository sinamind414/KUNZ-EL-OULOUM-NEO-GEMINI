// src/lib/weeklyReviewAnalytics.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLast7DaysReviewAnalytics } from './weeklyReviewAnalytics';
import { createInitialUserState } from './methodoEngine';
import type { CurriculumProgress } from './curriculumEngine';
import type { LessonSm2Store } from './lessonSm2Schedule';

function makeEmptyProgress(): CurriculumProgress {
  return {
    completed_lessons: [],
    mastered_flashcards: [],
    flashcard_reviews: {},
    solved_bugs: [],
    quiz_best_pct: 0,
    quiz_runs: 0,
    lesson_understanding_ratings: {},
  };
}

test('returns 7 ordered days ending on today with zero metrics for a fresh student', () => {
  const now = new Date(2026, 4, 20, 14, 0, 0); // 2026-05-20
  const state = createInitialUserState();
  const progress = makeEmptyProgress();

  const analytics = buildLast7DaysReviewAnalytics({
    methodoState: state,
    curriculumProgress: progress,
    lessonSm2Store: {},
    now,
  });

  assert.equal(analytics.days.length, 7);
  assert.equal(analytics.days[0].dateIso, '2026-05-14');
  assert.equal(analytics.days[6].dateIso, '2026-05-20');
  assert.equal(analytics.days[6].dayLabelAr, 'اليوم');
  assert.equal(analytics.summary.activeDaysCount, 0);
  assert.equal(analytics.summary.completedUnitsIn7Days, 0);
  assert.equal(analytics.summary.consistencyPct, 0);
});

test('accurately aggregates completed units vs active days across lesson SM-2, flashcards, and radar history', () => {
  const now = new Date(2026, 4, 20, 14, 0, 0); // 2026-05-20
  const tsMay15 = new Date(2026, 4, 15, 18, 0, 0).getTime();
  const tsMay17 = new Date(2026, 4, 17, 20, 0, 0).getTime();
  const tsMay19 = new Date(2026, 4, 19, 10, 0, 0).getTime();
  const tsMay20 = new Date(2026, 4, 20, 9, 0, 0).getTime();
  const tsOld = new Date(2026, 4, 1, 9, 0, 0).getTime(); // outside 7-day window

  const state = createInitialUserState();
  state.last_active_date = '2026-05-20';
  state.streak_days = 2; // May 19 & May 20
  state.radar_history.push({
    id: 'h-may17',
    date: '2026-05-17',
    label_ar: 'اليوم 1',
    kind: 'day',
    day_number: 1,
    scores: { ...state.radar_scores },
    average: 42,
  });

  const progress = makeEmptyProgress();
  progress.completed_lessons = ['u1', 'u2'];
  progress.flashcard_reviews = {
    fc1: {
      last_reviewed_at: tsMay19,
      ease: 2.5,
      interval_days: 1,
      due_at: tsMay20,
      reps: 1,
      lapses: 0,
      last_quality: 4,
    },
  };

  const lessonSm2Store: LessonSm2Store = {
    u1: {
      last_reviewed_at: tsMay15,
      ease: 2.5,
      interval_days: 1,
      due_at: tsMay17,
      reps: 1,
      lapses: 0,
      last_quality: 4,
    },
    u2: {
      last_reviewed_at: tsMay20,
      ease: 2.5,
      interval_days: 1,
      due_at: tsMay20 + 86400000,
      reps: 1,
      lapses: 0,
      last_quality: 5,
    },
    u3: {
      last_reviewed_at: tsOld, // older than 7 days -> should NOT count in 7d window
      ease: 2.5,
      interval_days: 6,
      due_at: tsMay20,
      reps: 2,
      lapses: 0,
      last_quality: 4,
    },
  };

  const analytics = buildLast7DaysReviewAnalytics({
    methodoState: state,
    curriculumProgress: progress,
    lessonSm2Store,
    now,
  });

  // Active days inside 7d window: May 15 (u1), May 17 (radar), May 19 (flashcard+streak), May 20 (u2+streak) = 4
  assert.equal(analytics.summary.activeDaysCount, 4);
  // Distinct completed units inside 7d window: u1 (May 15) + u2 (May 20) = 2 (u3 was May 1)
  assert.equal(analytics.summary.completedUnitsIn7Days, 2);
  assert.equal(analytics.summary.consistencyPct, Math.round((4 / 7) * 100));
  assert.equal(analytics.summary.avgUnitsPerActiveDay, 0.5);

  const may15 = analytics.days.find((d) => d.dateIso === '2026-05-15');
  const may17 = analytics.days.find((d) => d.dateIso === '2026-05-17');
  const may20 = analytics.days.find((d) => d.dateIso === '2026-05-20');

  assert.equal(may15?.unitsOnDay, 1);
  assert.equal(may15?.completedUnits, 1);
  assert.equal(may15?.activeDays, 1);

  assert.equal(may17?.isActiveDay, true);
  assert.equal(may17?.unitsOnDay, 0);
  assert.equal(may17?.completedUnits, 1);
  assert.equal(may17?.activeDays, 2);

  assert.equal(may20?.unitsOnDay, 1);
  assert.equal(may20?.completedUnits, 2);
  assert.equal(may20?.activeDays, 4);
});
