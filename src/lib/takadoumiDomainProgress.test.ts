import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FLASHCARDS,
  createInitialCurriculumProgress,
} from './curriculumEngine';
import { computeDomainProgressReport } from './takadoumiDomainProgress';
import { createDefaultSubscriptionState } from './subscriptionEngine';

test('computes 3 domains and 11 chapters for 3as_sc baseline state', () => {
  const progress = createInitialCurriculumProgress();
  const report = computeDomainProgressReport({
    levelId: '3as_se',
    curriculumProgress: progress,
  });

  assert.equal(report.domains.length, 3);
  assert.equal(report.totalChaptersCount, 11);
  assert.equal(report.reviewedChaptersCount, 0);
  assert.equal(report.overallPct, 0);
  assert.equal(report.domains[0].domain.id, 'd1');
  assert.equal(report.domains[0].nextRecommendedChapterId, 'u1');
});

test('filters to 1 domain and 4 common-core chapters for 3as_math stream', () => {
  const progress = createInitialCurriculumProgress();
  const report = computeDomainProgressReport({
    levelId: '3as_math',
    curriculumProgress: progress,
  });

  assert.equal(report.domains.length, 1);
  assert.equal(report.domains[0].domain.id, 'd1');
  assert.equal(report.totalChaptersCount, 4);
  assert.deepEqual(
    report.domains[0].chapters.map((c) => c.chapter.id),
    ['u1', 'u2', 'u3', 'u4'],
  );
});

test('reflects reviewed lessons, mastered flashcards, and understanding ratings', () => {
  const u1Cards = FLASHCARDS.filter((fc) => fc.unit_id === 'u1').map(
    (fc) => fc.id,
  );
  const progress = {
    ...createInitialCurriculumProgress(),
    completed_lessons: ['u1' as const],
    mastered_flashcards: u1Cards,
    lesson_understanding_ratings: {
      u1: { rating: 5 as const, rated_at: 1700000000000 },
      'd2-photo': { rating: 4 as const, rated_at: 1700000000000 },
    },
  };

  const report = computeDomainProgressReport({
    levelId: '3as_se',
    curriculumProgress: progress,
    extraReviewedChapters: ['d2-photo'],
  });

  const d1 = report.domains.find((d) => d.domain.id === 'd1')!;
  const u1Row = d1.chapters.find((c) => c.chapter.id === 'u1')!;
  assert.equal(u1Row.reviewed, true);
  assert.equal(u1Row.progressPct, 100);
  assert.equal(d1.reviewedChaptersCount, 1);
  assert.equal(d1.nextRecommendedChapterId, 'u2');

  const d2 = report.domains.find((d) => d.domain.id === 'd2')!;
  const photoRow = d2.chapters.find((c) => c.chapter.id === 'd2-photo')!;
  assert.equal(photoRow.reviewed, true);
  assert.equal(photoRow.understandingRating, 4);
  // d2-photo links to unit u6 which has flashcards; 40 (reviewed) + 0 (flashcards) + 20 (4/5*25) = 60
  assert.equal(photoRow.progressPct, 60);
  assert.equal(report.reviewedChaptersCount, 2);
});

test('respects free tier lock status when subscriptionState is passed', () => {
  const progress = createInitialCurriculumProgress();
  const freeSub = createDefaultSubscriptionState();
  const report = computeDomainProgressReport({
    levelId: '3as_se',
    curriculumProgress: progress,
    subscriptionState: freeSub,
  });

  const d1 = report.domains[0];
  assert.equal(d1.chapters.find((c) => c.chapter.id === 'u1')?.unlocked, true);
  assert.equal(d1.chapters.find((c) => c.chapter.id === 'u4')?.unlocked, false);
});
