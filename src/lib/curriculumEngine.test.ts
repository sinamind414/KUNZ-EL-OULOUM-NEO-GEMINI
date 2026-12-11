// src/lib/curriculumEngine.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BAC_UNITS,
  BUG_HUNTERS,
  FLASHCARDS,
  QUIZ_QUESTIONS,
  createInitialCurriculumProgress,
  formatLastReviewedAr,
  formatSm2IntervalAr,
  getFilteredBugHunters,
  getFilteredFlashcards,
  getFilteredQuizQuestions,
  getSm2FlashcardsSummary,
  markBugSolved,
  recordQuizSprint,
  reviewFlashcardSm2,
  setFlashcardMastered,
  toggleLessonMastered,
} from './curriculumEngine';
import { JOUR_MS } from './sm2';
import { DRILL_MAP } from './methodoEngine';

test('BAC SVT 3AS curriculum integrity: 6 units, 18 flashcards, 18 quiz questions, 12 bug hunters', () => {
  assert.equal(BAC_UNITS.length, 6);
  assert.equal(FLASHCARDS.length, 18);
  assert.equal(QUIZ_QUESTIONS.length, 18);
  assert.equal(BUG_HUNTERS.length, 12);

  for (const unit of BAC_UNITS) {
    assert.ok(DRILL_MAP[unit.related_drill_id], `Missing drill ${unit.related_drill_id} for ${unit.id}`);
    assert.equal(unit.chain_steps.length, 3);
    assert.equal(unit.key_terms.length, 3);
    assert.equal(getFilteredFlashcards(unit.id).length, 3);
    assert.equal(getFilteredQuizQuestions(unit.id).length, 3);
    assert.equal(getFilteredBugHunters(unit.id).length, 2);
  }
});

test('Mixed BAC quiz sprint picks 1 balanced question from each of the 6 units', () => {
  const mixed = getFilteredQuizQuestions('all', 6);
  assert.equal(mixed.length, 6);
  const uniqueUnits = new Set(mixed.map((q) => q.unit_id));
  assert.equal(uniqueUnits.size, 6);
});

test('Curriculum mastery updates lessons, flashcards, bugs, and quiz best percentage cleanly', () => {
  let state = createInitialCurriculumProgress();

  state = toggleLessonMastered(state, 'u1');
  assert.deepEqual(state.completed_lessons, ['u1']);
  state = toggleLessonMastered(state, 'u1');
  assert.deepEqual(state.completed_lessons, []);

  state = setFlashcardMastered(state, 'fc_u1_1', true);
  assert.deepEqual(state.mastered_flashcards, ['fc_u1_1']);
  assert.ok(state.flashcard_reviews.fc_u1_1);
  assert.equal(state.flashcard_reviews.fc_u1_1.reps, 1);

  state = setFlashcardMastered(state, 'fc_u1_1', false);
  assert.deepEqual(state.mastered_flashcards, []);
  assert.equal(state.flashcard_reviews.fc_u1_1.reps, 0);
  assert.equal(state.flashcard_reviews.fc_u1_1.lapses, 1);

  state = markBugSolved(state, 'bug_u3_1');
  state = markBugSolved(state, 'bug_u3_1');
  assert.deepEqual(state.solved_bugs, ['bug_u3_1']);

  state = recordQuizSprint(state, 5, 6);
  assert.equal(state.quiz_runs, 1);
  assert.equal(state.quiz_best_pct, 83);

  state = recordQuizSprint(state, 3, 6);
  assert.equal(state.quiz_runs, 2);
  assert.equal(state.quiz_best_pct, 83);
});

test('SM-2 spaced repetition computes due, overdue, lapsed, and scheduled cards from last_reviewed_at', () => {
  const baseNow = Date.UTC(2026, 10, 20, 10, 0, 0);
  let state = createInitialCurriculumProgress();

  // Initially all 18 flashcards are new and due
  const initialSummary = getSm2FlashcardsSummary(state, 'all', baseNow);
  assert.equal(initialSummary.totalDueCount, 18);
  assert.equal(initialSummary.newCount, 18);
  assert.equal(initialSummary.overdueCount, 0);
  assert.equal(initialSummary.scheduledCount, 0);

  // Review fc_u1_1 as Good (q=4) -> interval 1 day -> scheduled, leaves due queue
  state = reviewFlashcardSm2(state, 'fc_u1_1', 4, baseNow);
  assert.equal(state.flashcard_reviews.fc_u1_1.last_reviewed_at, baseNow);
  assert.equal(state.flashcard_reviews.fc_u1_1.interval_days, 1);
  assert.equal(state.flashcard_reviews.fc_u1_1.reps, 1);

  // Review fc_u1_2 as Easy (q=5) -> longer interval (4 days under anki adjustment)
  state = reviewFlashcardSm2(state, 'fc_u1_2', 5, baseNow);
  assert.ok(state.flashcard_reviews.fc_u1_2.interval_days >= 4);

  // Review fc_u1_3 as Again (q=1) -> intra-session lapse, interval 0, still due today!
  state = reviewFlashcardSm2(state, 'fc_u1_3', 1, baseNow);
  assert.equal(state.flashcard_reviews.fc_u1_3.interval_days, 0);
  assert.equal(state.flashcard_reviews.fc_u1_3.lapses, 1);
  assert.equal(state.mastered_flashcards.includes('fc_u1_3'), false);

  // Check unit u1 summary immediately at baseNow
  const u1Now = getSm2FlashcardsSummary(state, 'u1', baseNow);
  assert.equal(u1Now.totalDueCount, 1);
  assert.equal(u1Now.dueTodayCount, 1);
  assert.equal(u1Now.scheduledCount, 2);
  assert.equal(u1Now.dueItems[0].card.id, 'fc_u1_3');
  assert.equal(u1Now.nextScheduledInDays, 1);

  // Advance clock by 3 days: fc_u1_1 (interval 1d) is now overdue by 2 days,
  // fc_u1_3 (lapsed) is due_today, fc_u1_2 (interval 4d) is still scheduled in 1 day.
  const threeDaysLater = baseNow + 3 * JOUR_MS;
  const u1Later = getSm2FlashcardsSummary(state, 'u1', threeDaysLater);
  assert.equal(u1Later.overdueCount, 1);
  assert.equal(u1Later.totalDueCount, 2);
  assert.equal(u1Later.scheduledCount, 1);
  // Overdue card must rank strictly ahead of due_today card
  assert.equal(u1Later.dueItems[0].card.id, 'fc_u1_1');
  assert.equal(u1Later.dueItems[0].status, 'overdue');
  assert.equal(u1Later.dueItems[0].overdueDays, 2);
  assert.equal(u1Later.dueItems[0].daysSinceLastReview, 3);
  assert.equal(u1Later.dueItems[1].card.id, 'fc_u1_3');

  // Re-review fc_u1_1 as Good (q=4) -> 2nd repetition jumps to 6 days!
  state = reviewFlashcardSm2(state, 'fc_u1_1', 4, threeDaysLater);
  assert.equal(state.flashcard_reviews.fc_u1_1.reps, 2);
  assert.equal(state.flashcard_reviews.fc_u1_1.interval_days, 6);

  // Formatting sanity checks
  assert.equal(formatSm2IntervalAr(0), 'الآن');
  assert.equal(formatSm2IntervalAr(1), 'يوم واحد');
  assert.equal(formatSm2IntervalAr(6), '6 أيام');
  assert.equal(formatLastReviewedAr(null, threeDaysLater), 'لم تُراجع بعد');
  assert.ok(formatLastReviewedAr(baseNow, threeDaysLater).includes('منذ 3 أيام'));
});
