// src/lib/takadoumiDomainProgress.ts
// Pure calculation engine for per-domain & per-chapter progress inside TakadoumiView.
// Combines lesson completion, flashcard mastery, bug-hunter mastery, and 1-5 star ratings
// while respecting BAC stream filtering (3as_sc vs 3as_math) and subscription lock state.

import {
  BUG_HUNTERS,
  FLASHCARDS,
  getLessonUnderstandingRating,
  type CurriculumProgress,
} from './curriculumEngine';
import {
  NATIONAL_DOMAINS,
  getChaptersByDomain,
  type DomainId,
  type NationalDomain,
  type ProgramChapter,
  type ProgramChapterId,
} from '../data/nationalProgramData';
import { getAllowedChaptersForLevel } from './bacStreamAndMastery';
import {
  getAllowedDomainsForLevel,
  type StudentLevelId,
} from './guidedFlow';
import {
  isChapterUnlocked,
  type SubscriptionState,
} from './subscriptionEngine';

export interface ChapterProgressRow {
  chapter: ProgramChapter;
  unlocked: boolean;
  reviewed: boolean;
  understandingRating: number | null;
  masteredFlashcards: number;
  totalFlashcards: number;
  solvedBugs: number;
  totalBugs: number;
  progressPct: number;
}

export interface DomainProgressSummary {
  domain: NationalDomain;
  chapters: ChapterProgressRow[];
  reviewedChaptersCount: number;
  totalChaptersCount: number;
  masteredFlashcardsCount: number;
  totalFlashcardsCount: number;
  averageUnderstanding: number | null;
  progressPct: number;
  nextRecommendedChapterId: ProgramChapterId | null;
}

export interface OverallDomainProgressReport {
  domains: DomainProgressSummary[];
  overallPct: number;
  reviewedChaptersCount: number;
  totalChaptersCount: number;
  masteredFlashcardsCount: number;
  totalFlashcardsCount: number;
}

function clampPct(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function computeChapterProgressPct(params: {
  reviewed: boolean;
  masteredFlashcards: number;
  totalFlashcards: number;
  solvedBugs: number;
  totalBugs: number;
  understandingRating: number | null;
}): number {
  const {
    reviewed,
    masteredFlashcards,
    totalFlashcards,
    solvedBugs,
    totalBugs,
    understandingRating,
  } = params;

  if (totalFlashcards > 0) {
    const lessonPart = reviewed ? 40 : 0;
    const flashcardPart = (masteredFlashcards / totalFlashcards) * 35;
    const bugOrRatingPart =
      understandingRating !== null
        ? (understandingRating / 5) * 25
        : totalBugs > 0
          ? (solvedBugs / totalBugs) * 25
          : 0;
    return clampPct(lessonPart + flashcardPart + bugOrRatingPart);
  }

  // Extended chapters without dedicated flashcard decks weigh:
  //   - Lesson reviewed: 65%
  //   - Self-rated understanding (1..5 stars): 35%
  const lessonPart = reviewed ? 65 : 0;
  const ratingPart =
    understandingRating !== null ? (understandingRating / 5) * 35 : 0;
  return clampPct(lessonPart + ratingPart);
}

export function computeDomainProgressReport(params: {
  levelId: StudentLevelId;
  curriculumProgress: CurriculumProgress;
  extraReviewedChapters?: readonly ProgramChapterId[];
  subscriptionState?: SubscriptionState;
}): OverallDomainProgressReport {
  const {
    levelId,
    curriculumProgress,
    extraReviewedChapters = [],
    subscriptionState,
  } = params;

  const allowedDomainIds: DomainId[] = getAllowedDomainsForLevel(levelId);
  const allowedChapterIds: ProgramChapterId[] =
    getAllowedChaptersForLevel(levelId);

  const allowedDomains = NATIONAL_DOMAINS.filter((dom) =>
    allowedDomainIds.includes(dom.id),
  );

  const domains: DomainProgressSummary[] = allowedDomains.map((domain) => {
    const chapters = getChaptersByDomain(domain.id).filter((ch) =>
      allowedChapterIds.includes(ch.id),
    );

    const rows: ChapterProgressRow[] = chapters.map((chapter) => {
      const unlocked =
        subscriptionState === undefined ||
        isChapterUnlocked(chapter.id, subscriptionState);

      const reviewed =
        chapter.domainId === 'd1' && chapter.linkedUnitId !== null
          ? curriculumProgress.completed_lessons.includes(chapter.linkedUnitId)
          : extraReviewedChapters.includes(chapter.id);

      const understanding = getLessonUnderstandingRating(
        curriculumProgress,
        chapter.id,
      );
      const understandingRating = understanding ? understanding.rating : null;

      const unitCards =
        chapter.linkedUnitId !== null
          ? FLASHCARDS.filter((fc) => fc.unit_id === chapter.linkedUnitId)
          : [];
      const masteredFlashcards = unitCards.filter((fc) =>
        curriculumProgress.mastered_flashcards.includes(fc.id),
      ).length;

      const unitBugs =
        chapter.linkedUnitId !== null
          ? BUG_HUNTERS.filter((b) => b.unit_id === chapter.linkedUnitId)
          : [];
      const solvedBugs = unitBugs.filter((b) =>
        curriculumProgress.solved_bugs.includes(b.id),
      ).length;

      const progressPct = computeChapterProgressPct({
        reviewed,
        masteredFlashcards,
        totalFlashcards: unitCards.length,
        solvedBugs,
        totalBugs: unitBugs.length,
        understandingRating,
      });

      return {
        chapter,
        unlocked,
        reviewed,
        understandingRating,
        masteredFlashcards,
        totalFlashcards: unitCards.length,
        solvedBugs,
        totalBugs: unitBugs.length,
        progressPct,
      };
    });

    const reviewedChaptersCount = rows.filter((r) => r.reviewed).length;
    const totalChaptersCount = rows.length;
    const masteredFlashcardsCount = rows.reduce(
      (sum, r) => sum + r.masteredFlashcards,
      0,
    );
    const totalFlashcardsCount = rows.reduce(
      (sum, r) => sum + r.totalFlashcards,
      0,
    );

    const ratedRows = rows.filter((r) => r.understandingRating !== null);
    const averageUnderstanding =
      ratedRows.length > 0
        ? Math.round(
            (ratedRows.reduce(
              (sum, r) => sum + (r.understandingRating ?? 0),
              0,
            ) /
              ratedRows.length) *
              10,
          ) / 10
        : null;

    const progressPct =
      rows.length > 0
        ? clampPct(
            rows.reduce((sum, r) => sum + r.progressPct, 0) / rows.length,
          )
        : 0;

    const unlockedRows = rows.filter((r) => r.unlocked);
    const sortedForRecommendation = [...unlockedRows].sort((a, b) => {
      if (a.reviewed !== b.reviewed) return a.reviewed ? 1 : -1;
      return a.progressPct - b.progressPct;
    });
    const nextRecommendedChapterId =
      sortedForRecommendation[0]?.chapter.id ?? rows[0]?.chapter.id ?? null;

    return {
      domain,
      chapters: rows,
      reviewedChaptersCount,
      totalChaptersCount,
      masteredFlashcardsCount,
      totalFlashcardsCount,
      averageUnderstanding,
      progressPct,
      nextRecommendedChapterId,
    };
  });

  const totalChaptersCount = domains.reduce(
    (sum, d) => sum + d.totalChaptersCount,
    0,
  );
  const reviewedChaptersCount = domains.reduce(
    (sum, d) => sum + d.reviewedChaptersCount,
    0,
  );
  const masteredFlashcardsCount = domains.reduce(
    (sum, d) => sum + d.masteredFlashcardsCount,
    0,
  );
  const totalFlashcardsCount = domains.reduce(
    (sum, d) => sum + d.totalFlashcardsCount,
    0,
  );

  const allChapterPcts = domains.flatMap((d) =>
    d.chapters.map((c) => c.progressPct),
  );
  const overallPct =
    allChapterPcts.length > 0
      ? clampPct(
          allChapterPcts.reduce((sum, v) => sum + v, 0) / allChapterPcts.length,
        )
      : 0;

  return {
    domains,
    overallPct,
    reviewedChaptersCount,
    totalChaptersCount,
    masteredFlashcardsCount,
    totalFlashcardsCount,
  };
}
