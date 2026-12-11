// src/lib/lessonSm2Schedule.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { JOUR_MS } from './sm2';
import {
  getLessonSm2Schedule,
  recordLessonSm2Review,
  removeLessonSm2Record,
  type LessonSm2Store,
} from './lessonSm2Schedule';
import { CAHIER_FLASHCARDS } from './cahierCorpus';

const BASE_NOW = new Date('2026-11-25T10:00:00Z').getTime();

test('freshly completed unit without stored record defaults to SM-2 rep 1 (+1 day / غداً)', () => {
  const sched = getLessonSm2Schedule('u1', { store: {}, now: BASE_NOW });
  assert.equal(sched.status, 'scheduled');
  assert.equal(sched.daysUntilDue, 1);
  assert.equal(sched.intervalDays, 1);
  assert.equal(sched.reps, 1);
  assert.equal(sched.shortLabelAr, 'غداً');
  assert.equal(sched.source, 'initial_sm2');
  // Next review if rated "good" (rep 2 in SM-2) is 6 days
  assert.equal(sched.nextIntervals.good, 6);
});

test('recording consecutive SM-2 lesson reviews advances intervals (1 -> 6 -> 15 days)', () => {
  let store: LessonSm2Store = {};

  // Rep 1 (completed lesson, q=4) -> +1 day
  store = recordLessonSm2Review(store, 'u1', 4, BASE_NOW);
  const afterRep1 = getLessonSm2Schedule('u1', { store, now: BASE_NOW });
  assert.equal(afterRep1.status, 'scheduled');
  assert.equal(afterRep1.intervalDays, 1);
  assert.equal(afterRep1.shortLabelAr, 'غداً');

  // Rep 2 (reviewed next day, q=4) -> +6 days
  const day1 = BASE_NOW + 1 * JOUR_MS;
  store = recordLessonSm2Review(store, 'u1', 4, day1);
  const afterRep2 = getLessonSm2Schedule('u1', { store, now: day1 });
  assert.equal(afterRep2.status, 'scheduled');
  assert.equal(afterRep2.intervalDays, 6);
  assert.equal(afterRep2.shortLabelAr, 'بعد 6 أيام');

  // Rep 3 (reviewed 6 days later, q=4) -> round(6 * 2.5) = 15 days
  const day7 = day1 + 6 * JOUR_MS;
  store = recordLessonSm2Review(store, 'u1', 4, day7);
  const afterRep3 = getLessonSm2Schedule('u1', { store, now: day7 });
  assert.equal(afterRep3.status, 'scheduled');
  assert.equal(afterRep3.intervalDays, 15);
  assert.equal(afterRep3.shortLabelAr, 'بعد 15 يوماً');
});

test('detects due_today and overdue states accurately', () => {
  const store = recordLessonSm2Review({}, 'u3', 4, BASE_NOW - 1 * JOUR_MS);
  // Exactly 1 day later -> due today
  const dueToday = getLessonSm2Schedule('u3', { store, now: BASE_NOW });
  assert.equal(dueToday.status, 'due_today');
  assert.equal(dueToday.shortLabelAr, 'اليوم!');

  // 3 days after due date -> overdue by 3 days
  const overdue = getLessonSm2Schedule('u3', {
    store,
    now: BASE_NOW + 3 * JOUR_MS,
  });
  assert.equal(overdue.status, 'overdue');
  assert.equal(overdue.overdueDays, 3);
  assert.equal(overdue.shortLabelAr, 'متأخر 3 أيام');
});

test('falls back to real unit flashcard SM-2 reviews when no explicit lesson SM-2 record exists', () => {
  const unit2Card = CAHIER_FLASHCARDS.find((c) => c.unitId === 2);
  assert.ok(unit2Card, 'Unit 2 must have at least one flashcard');

  const flashcardReviews = {
    [unit2Card.id]: {
      last_reviewed_at: BASE_NOW,
      ease: 2.5,
      interval_days: 6,
      due_at: BASE_NOW + 6 * JOUR_MS,
      reps: 2,
      lapses: 0,
      last_quality: 4 as const,
    },
  };

  const sched = getLessonSm2Schedule('u2', {
    store: {},
    flashcardReviews,
    now: BASE_NOW,
  });
  assert.equal(sched.source, 'flashcards_sm2');
  assert.equal(sched.daysUntilDue, 6);
  assert.equal(sched.shortLabelAr, 'بعد 6 أيام');
});

test('removeLessonSm2Record deletes only the target chapter', () => {
  let store = recordLessonSm2Review({}, 'u1', 4, BASE_NOW);
  store = recordLessonSm2Review(store, 'd2-photo', 5, BASE_NOW);
  const updated = removeLessonSm2Record(store, 'u1');
  assert.equal(updated.u1, undefined);
  assert.ok(updated['d2-photo']);
});
