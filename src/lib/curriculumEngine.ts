// src/lib/curriculumEngine.ts
// Pure offline-first engine for the "الدروس" (Lessons) & "تعلّم" (Active Recall) pillars.

import curriculumRaw from '../data/bac_svt_genz.json' with { type: 'json' };
import {
  readEncryptedStorage,
  readEncryptedStorageAsync,
  writeEncryptedStorage,
} from './secureLocalStorage.ts';
import {
  JOUR_MS,
  SM2_EASE_DEFAUT,
  SM2_EASE_MIN,
  estDue,
  intervalleApres,
  joursAvantEcheance,
  prochainEtatSm2,
  type EtatSm2,
  type OptionsSm2,
  type QualiteSm2,
} from './sm2.ts';

export type UnitId = 'u1' | 'u2' | 'u3' | 'u4' | 'u5' | 'u6';
export type AppRubrique = 'lessons' | 'taalam' | 'manhadjiya' | 'takadoumi';
export type TaalamMode = 'flashcards' | 'quiz' | 'recall' | 'bugs';

export interface LessonUnit {
  id: UnitId;
  code: string;
  domain_ar: string;
  title_ar: string;
  short_ar: string;
  accent: 'teal' | 'blue' | 'amber' | 'violet' | 'rose' | 'emerald';
  related_drill_id: string;
  summary_darija: string;
  chain_steps: { title: string; detail: string }[];
  key_terms: { term: string; def: string }[];
  fatal_trap_ar: string;
}

export interface FlashcardItem {
  id: string;
  unit_id: UnitId;
  front_ar: string;
  back_official_ar: string;
  hook_darija: string;
}

export interface QuizQuestion {
  id: string;
  unit_id: UnitId;
  prompt_ar: string;
  options: string[];
  correct_index: number;
  explain_darija: string;
}

export interface BugHunterItem {
  id: string;
  unit_id: UnitId;
  wrong_statement_ar: string;
  options: string[];
  correct_index: number;
  coach_darija: string;
}

export interface FlashcardSm2Record {
  /** Timestamp (ms) of the last review for this card */
  last_reviewed_at: number;
  /** SM-2 Ease Factor (>= 1.3) */
  ease: number;
  /** Current SM-2 interval in days (0 = review again in same session) */
  interval_days: number;
  /** Next due timestamp in ms (last_reviewed_at + interval_days * JOUR_MS) */
  due_at: number;
  /** Consecutive successful repetitions (q >= 3) */
  reps: number;
  /** Number of failed recalls (q < 3) */
  lapses: number;
  /** Last SM-2 quality score recorded (0..5) */
  last_quality: QualiteSm2;
}

export type UnderstandingRatingValue = 1 | 2 | 3 | 4 | 5;

export interface LessonUnderstandingRating {
  /** Student self-assessed understanding score from 1 (weak) to 5 (mastered). */
  rating: UnderstandingRatingValue;
  /** Epoch timestamp (ms) when the rating was saved. */
  rated_at: number;
}

export interface SuggestedReviewLesson {
  chapterId: string;
  rating: UnderstandingRatingValue;
  ratedAt: number;
  priority: 'urgent' | 'recommended';
  reasonAr: string;
}

export interface CurriculumProgress {
  completed_lessons: UnitId[];
  mastered_flashcards: string[];
  flashcard_reviews: Record<string, FlashcardSm2Record>;
  lesson_understanding_ratings: Record<string, LessonUnderstandingRating>;
  solved_bugs: string[];
  quiz_best_pct: number;
  quiz_runs: number;
}

export type Sm2CardStatus = 'overdue' | 'due_today' | 'new' | 'scheduled';

export interface Sm2DueFlashcardItem {
  card: FlashcardItem;
  record: FlashcardSm2Record | null;
  status: Sm2CardStatus;
  isDue: boolean;
  dueAt: number;
  overdueDays: number;
  daysUntilDue: number;
  daysSinceLastReview: number | null;
  nextIntervals: {
    again: number;
    hard: number;
    good: number;
    easy: number;
  };
}

export interface Sm2ReviewSummary {
  dueItems: Sm2DueFlashcardItem[];
  scheduledItems: Sm2DueFlashcardItem[];
  allItems: Sm2DueFlashcardItem[];
  overdueCount: number;
  dueTodayCount: number;
  newCount: number;
  totalDueCount: number;
  scheduledCount: number;
  nextScheduledInDays: number | null;
}

export const FLASHCARD_SM2_OPTIONS: OptionsSm2 = {
  apresEchec: 'intra-seance',
  ajustement: 'anki',
};

export const BAC_UNITS: LessonUnit[] = curriculumRaw.units as LessonUnit[];
export const UNIT_MAP: Record<UnitId, LessonUnit> = BAC_UNITS.reduce(
  (acc, u) => {
    acc[u.id] = u;
    return acc;
  },
  {} as Record<UnitId, LessonUnit>,
);

export const FLASHCARDS: FlashcardItem[] = curriculumRaw.flashcards as FlashcardItem[];
export const QUIZ_QUESTIONS: QuizQuestion[] = curriculumRaw.quiz_questions as QuizQuestion[];
export const BUG_HUNTERS: BugHunterItem[] = curriculumRaw.bug_hunters as BugHunterItem[];

export function createInitialCurriculumProgress(): CurriculumProgress {
  return {
    completed_lessons: [],
    mastered_flashcards: [],
    flashcard_reviews: {},
    lesson_understanding_ratings: {},
    solved_bugs: [],
    quiz_best_pct: 0,
    quiz_runs: 0,
  };
}

export function isValidUnderstandingRating(
  value: unknown,
): value is UnderstandingRatingValue {
  return value === 1 || value === 2 || value === 3 || value === 4 || value === 5;
}

export function getUnderstandingRatingLabelAr(
  rating: UnderstandingRatingValue,
): { labelAr: string; hintAr: string } {
  switch (rating) {
    case 1:
      return {
        labelAr: 'فهم ضعيف جداً',
        hintAr: 'سنقترح عليك مراجعة هذا الدرس بأولوية عاجلة لتداركه.',
      };
    case 2:
      return {
        labelAr: 'فهم جزئي يحتاج مراجعة',
        hintAr: 'سنضيف هذا الدرس تلقائياً إلى قائمة الدروس المقترحة للمراجعة.',
      };
    case 3:
      return {
        labelAr: 'فهم متوسط يحتاج تثبيتاً',
        hintAr: 'سنقترح عليك مراجعة سريعة لهذا الدرس مع تمارين لتثبيته.',
      };
    case 4:
      return {
        labelAr: 'فهم جيد جداً',
        hintAr: 'ممتاز! بقي القليل من التطبيق لتصل إلى الإتقان التام.',
      };
    case 5:
      return {
        labelAr: 'متقن تماماً وجاهز للباك',
        hintAr: 'أحسنت! هذا الدرس في الجيب ومضبوط للبكالوريا.',
      };
  }
}

export function rateLessonUnderstanding(
  progress: CurriculumProgress,
  chapterId: string,
  rating: UnderstandingRatingValue,
  now: number = Date.now(),
): CurriculumProgress {
  const cleanId = chapterId.trim();
  if (!cleanId || !isValidUnderstandingRating(rating)) return progress;
  return {
    ...progress,
    lesson_understanding_ratings: {
      ...(progress.lesson_understanding_ratings ?? {}),
      [cleanId]: {
        rating,
        rated_at: now,
      },
    },
  };
}

export function getLessonUnderstandingRating(
  progress: CurriculumProgress,
  chapterId: string,
): LessonUnderstandingRating | null {
  return progress.lesson_understanding_ratings?.[chapterId] ?? null;
}

/**
 * Returns lessons rated <= 3 stars sorted by lowest understanding first,
 * then oldest rating timestamp first, so the app suggests the highest-need
 * lessons for review.
 */
export function getSuggestedReviewLessons(
  progress: CurriculumProgress,
  options?: {
    maxItems?: number;
    allowedChapterIds?: readonly string[];
  },
): SuggestedReviewLesson[] {
  const ratings = progress.lesson_understanding_ratings ?? {};
  const allowedSet = options?.allowedChapterIds
    ? new Set(options.allowedChapterIds)
    : null;
  const maxItems = options?.maxItems ?? 4;

  const items: SuggestedReviewLesson[] = [];
  for (const [chapterId, entry] of Object.entries(ratings)) {
    if (!entry || !isValidUnderstandingRating(entry.rating)) continue;
    if (entry.rating > 3) continue;
    if (allowedSet && !allowedSet.has(chapterId)) continue;

    const priority: 'urgent' | 'recommended' =
      entry.rating <= 2 ? 'urgent' : 'recommended';
    const reasonAr =
      entry.rating === 1
        ? 'قيّمت فهمك بـ 1/5 · مراجعة عاجلة'
        : entry.rating === 2
          ? 'قيّمت فهمك بـ 2/5 · يحتاج مراجعة'
          : 'قيّمت فهمك بـ 3/5 · لتثبيت الفهم';

    items.push({
      chapterId,
      rating: entry.rating,
      ratedAt: entry.rated_at,
      priority,
      reasonAr,
    });
  }

  items.sort((a, b) => {
    if (a.rating !== b.rating) return a.rating - b.rating;
    return a.ratedAt - b.ratedAt;
  });

  return items.slice(0, Math.max(0, maxItems));
}

export function toggleLessonMastered(
  progress: CurriculumProgress,
  unitId: UnitId,
): CurriculumProgress {
  const exists = progress.completed_lessons.includes(unitId);
  return {
    ...progress,
    completed_lessons: exists
      ? progress.completed_lessons.filter((id) => id !== unitId)
      : [...progress.completed_lessons, unitId],
  };
}

function recordToEtatSm2(record: FlashcardSm2Record | undefined | null): EtatSm2 | null {
  if (!record) return null;
  const computedDueAt = record.last_reviewed_at + record.interval_days * JOUR_MS;
  return {
    ease: Math.max(SM2_EASE_MIN, record.ease),
    intervalDays: Math.max(0, record.interval_days),
    dueAt: computedDueAt,
    reps: Math.max(0, record.reps),
    lapses: Math.max(0, record.lapses),
  };
}

/**
 * Updates SM-2 spaced repetition scheduling for a flashcard and keeps
 * `mastered_flashcards` synchronized (quality >= 3 marks mastered, < 3 unmarks).
 */
export function reviewFlashcardSm2(
  progress: CurriculumProgress,
  cardId: string,
  quality: QualiteSm2,
  now: number = Date.now(),
): CurriculumProgress {
  const existing = progress.flashcard_reviews?.[cardId] ?? null;
  const prevEtat = recordToEtatSm2(existing);
  const nextEtat = prochainEtatSm2(prevEtat, quality, now, FLASHCARD_SM2_OPTIONS);

  const nextRecord: FlashcardSm2Record = {
    last_reviewed_at: now,
    ease: Number(nextEtat.ease.toFixed(2)),
    interval_days: nextEtat.intervalDays,
    due_at: now + nextEtat.intervalDays * JOUR_MS,
    reps: nextEtat.reps,
    lapses: nextEtat.lapses,
    last_quality: quality,
  };

  const mastered = quality >= 3;
  const existsInMastered = progress.mastered_flashcards.includes(cardId);
  const nextMastered = mastered
    ? existsInMastered
      ? progress.mastered_flashcards
      : [...progress.mastered_flashcards, cardId]
    : existsInMastered
      ? progress.mastered_flashcards.filter((id) => id !== cardId)
      : progress.mastered_flashcards;

  return {
    ...progress,
    mastered_flashcards: nextMastered,
    flashcard_reviews: {
      ...(progress.flashcard_reviews ?? {}),
      [cardId]: nextRecord,
    },
  };
}

export function setFlashcardMastered(
  progress: CurriculumProgress,
  cardId: string,
  mastered: boolean,
  now: number = Date.now(),
): CurriculumProgress {
  return reviewFlashcardSm2(progress, cardId, mastered ? 4 : 1, now);
}

/**
 * Computes which flashcards are due for review according to SM-2 based on
 * `last_reviewed_at` and SM-2 interval stored in `curriculumProgress.flashcard_reviews`.
 */
export function getSm2FlashcardsSummary(
  progress: CurriculumProgress,
  unitFilter: UnitId | 'all' = 'all',
  now: number = Date.now(),
): Sm2ReviewSummary {
  const pool = getFilteredFlashcards(unitFilter);
  const reviews = progress.flashcard_reviews ?? {};

  const allItems: Sm2DueFlashcardItem[] = pool.map((card) => {
    const record = reviews[card.id] ?? null;
    const etat = recordToEtatSm2(record);

    const nextIntervals = {
      again: intervalleApres(etat, 1, now, FLASHCARD_SM2_OPTIONS),
      hard: intervalleApres(etat, 3, now, FLASHCARD_SM2_OPTIONS),
      good: intervalleApres(etat, 4, now, FLASHCARD_SM2_OPTIONS),
      easy: intervalleApres(etat, 5, now, FLASHCARD_SM2_OPTIONS),
    };

    if (!record || !etat) {
      return {
        card,
        record: null,
        status: 'new',
        isDue: true,
        dueAt: now,
        overdueDays: 0,
        daysUntilDue: 0,
        daysSinceLastReview: null,
        nextIntervals,
      };
    }

    const dueAt = record.last_reviewed_at + record.interval_days * JOUR_MS;
    const dueNow = estDue({ ...etat, dueAt }, now);
    const daysSinceLastReview = Math.max(0, Math.floor((now - record.last_reviewed_at) / JOUR_MS));

    if (dueNow) {
      const overdueDays = Math.max(0, Math.floor((now - dueAt) / JOUR_MS));
      const status: Sm2CardStatus =
        record.interval_days > 0 && overdueDays >= 1 ? 'overdue' : 'due_today';
      return {
        card,
        record,
        status,
        isDue: true,
        dueAt,
        overdueDays,
        daysUntilDue: 0,
        daysSinceLastReview,
        nextIntervals,
      };
    }

    const daysUntilDue = joursAvantEcheance({ ...etat, dueAt }, now);
    return {
      card,
      record,
      status: 'scheduled',
      isDue: false,
      dueAt,
      overdueDays: 0,
      daysUntilDue,
      daysSinceLastReview,
      nextIntervals,
    };
  });

  const statusRank: Record<Sm2CardStatus, number> = {
    overdue: 0,
    due_today: 1,
    new: 2,
    scheduled: 3,
  };

  const dueItems = allItems
    .filter((item) => item.isDue)
    .sort((a, b) => {
      if (statusRank[a.status] !== statusRank[b.status]) {
        return statusRank[a.status] - statusRank[b.status];
      }
      if (a.overdueDays !== b.overdueDays) {
        return b.overdueDays - a.overdueDays;
      }
      const easeA = a.record?.ease ?? SM2_EASE_DEFAUT;
      const easeB = b.record?.ease ?? SM2_EASE_DEFAUT;
      return easeA - easeB;
    });

  const scheduledItems = allItems
    .filter((item) => !item.isDue)
    .sort((a, b) => a.dueAt - b.dueAt);

  const overdueCount = dueItems.filter((i) => i.status === 'overdue').length;
  const dueTodayCount = dueItems.filter((i) => i.status === 'due_today').length;
  const newCount = dueItems.filter((i) => i.status === 'new').length;
  const nextScheduledInDays = scheduledItems.length > 0 ? scheduledItems[0].daysUntilDue : null;

  return {
    dueItems,
    scheduledItems,
    allItems,
    overdueCount,
    dueTodayCount,
    newCount,
    totalDueCount: dueItems.length,
    scheduledCount: scheduledItems.length,
    nextScheduledInDays,
  };
}

export function formatSm2IntervalAr(days: number): string {
  if (days <= 0) return 'الآن';
  if (days === 1) return 'يوم واحد';
  if (days === 2) return 'يومان';
  if (days <= 10) return `${days} أيام`;
  return `${days} يوماً`;
}

export function formatLastReviewedAr(
  lastReviewedAt: number | null | undefined,
  now: number = Date.now(),
): string {
  if (typeof lastReviewedAt !== 'number' || !Number.isFinite(lastReviewedAt)) {
    return 'لم تُراجع بعد';
  }
  const diffMs = Math.max(0, now - lastReviewedAt);
  const diffHours = Math.floor(diffMs / 3_600_000);
  const diffDays = Math.floor(diffMs / JOUR_MS);
  const d = new Date(lastReviewedAt);
  const dateTag = `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`;

  if (diffHours < 1) return `اليوم (${dateTag})`;
  if (diffDays === 0) return `منذ ${diffHours} سا (${dateTag})`;
  if (diffDays === 1) return `منذ يوم (${dateTag})`;
  if (diffDays === 2) return `منذ يومين (${dateTag})`;
  if (diffDays <= 10) return `منذ ${diffDays} أيام (${dateTag})`;
  return `منذ ${diffDays} يوماً (${dateTag})`;
}

export function markBugSolved(
  progress: CurriculumProgress,
  bugId: string,
): CurriculumProgress {
  if (progress.solved_bugs.includes(bugId)) return progress;
  return {
    ...progress,
    solved_bugs: [...progress.solved_bugs, bugId],
  };
}

export function recordQuizSprint(
  progress: CurriculumProgress,
  correctCount: number,
  totalCount: number,
): CurriculumProgress {
  const pct = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;
  return {
    ...progress,
    quiz_runs: progress.quiz_runs + 1,
    quiz_best_pct: Math.max(progress.quiz_best_pct, pct),
  };
}

export function getFilteredFlashcards(unitFilter: UnitId | 'all'): FlashcardItem[] {
  if (unitFilter === 'all') return FLASHCARDS;
  return FLASHCARDS.filter((c) => c.unit_id === unitFilter);
}

export function getFilteredQuizQuestions(
  unitFilter: UnitId | 'all',
  limit = 6,
): QuizQuestion[] {
  const pool =
    unitFilter === 'all'
      ? QUIZ_QUESTIONS
      : QUIZ_QUESTIONS.filter((q) => q.unit_id === unitFilter);
  if (unitFilter !== 'all') return pool;
  // Deterministic balanced mix across all 6 units when 'all' is selected
  const byUnit = BAC_UNITS.map((u) => pool.find((q) => q.unit_id === u.id)).filter(
    (q): q is QuizQuestion => Boolean(q),
  );
  return byUnit.slice(0, limit);
}

export function getFilteredBugHunters(unitFilter: UnitId | 'all'): BugHunterItem[] {
  if (unitFilter === 'all') return BUG_HUNTERS;
  return BUG_HUNTERS.filter((b) => b.unit_id === unitFilter);
}

const PROGRESS_STORAGE_KEY = 'kunz_genz_curriculum_v1';

function sanitizeFlashcardReviews(
  raw: unknown,
): Record<string, FlashcardSm2Record> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, FlashcardSm2Record> = {};
  for (const [cardId, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!value || typeof value !== 'object') continue;
    const r = value as Partial<FlashcardSm2Record>;
    if (typeof r.last_reviewed_at !== 'number' || !Number.isFinite(r.last_reviewed_at)) continue;
    const intervalDays =
      typeof r.interval_days === 'number' && Number.isFinite(r.interval_days)
        ? Math.max(0, r.interval_days)
        : 0;
    const ease =
      typeof r.ease === 'number' && Number.isFinite(r.ease)
        ? Math.max(SM2_EASE_MIN, r.ease)
        : SM2_EASE_DEFAUT;
    const reps = typeof r.reps === 'number' && Number.isFinite(r.reps) ? Math.max(0, r.reps) : 0;
    const lapses =
      typeof r.lapses === 'number' && Number.isFinite(r.lapses) ? Math.max(0, r.lapses) : 0;
    const q = r.last_quality;
    const lastQuality: QualiteSm2 =
      q === 0 || q === 1 || q === 2 || q === 3 || q === 4 || q === 5 ? q : 3;

    out[cardId] = {
      last_reviewed_at: r.last_reviewed_at,
      ease,
      interval_days: intervalDays,
      due_at: r.last_reviewed_at + intervalDays * JOUR_MS,
      reps,
      lapses,
      last_quality: lastQuality,
    };
  }
  return out;
}

function sanitizeLessonUnderstandingRatings(
  raw: unknown,
): Record<string, LessonUnderstandingRating> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Record<string, LessonUnderstandingRating> = {};
  for (const [chapterId, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!val || typeof val !== 'object') continue;
    const rec = val as Partial<LessonUnderstandingRating>;
    if (!isValidUnderstandingRating(rec.rating)) continue;
    const ratedAt =
      typeof rec.rated_at === 'number' && Number.isFinite(rec.rated_at) && rec.rated_at > 0
        ? rec.rated_at
        : Date.now();
    out[chapterId] = {
      rating: rec.rating,
      rated_at: ratedAt,
    };
  }
  return out;
}

function hydrateCurriculumProgress(parsed: Partial<CurriculumProgress>): CurriculumProgress {
  return {
    completed_lessons: Array.isArray(parsed.completed_lessons)
      ? (parsed.completed_lessons as UnitId[])
      : [],
    mastered_flashcards: Array.isArray(parsed.mastered_flashcards)
      ? parsed.mastered_flashcards
      : [],
    flashcard_reviews: sanitizeFlashcardReviews(parsed.flashcard_reviews),
    lesson_understanding_ratings: sanitizeLessonUnderstandingRatings(
      parsed.lesson_understanding_ratings,
    ),
    solved_bugs: Array.isArray(parsed.solved_bugs) ? parsed.solved_bugs : [],
    quiz_best_pct: typeof parsed.quiz_best_pct === 'number' ? parsed.quiz_best_pct : 0,
    quiz_runs: typeof parsed.quiz_runs === 'number' ? parsed.quiz_runs : 0,
  };
}

export function loadCurriculumProgress(): CurriculumProgress {
  const fallback = createInitialCurriculumProgress();
  if (typeof window === 'undefined') return fallback;
  const result = readEncryptedStorage<Partial<CurriculumProgress>>(PROGRESS_STORAGE_KEY);
  if (!result.ok || !result.data || typeof result.data !== 'object') {
    return fallback;
  }
  return hydrateCurriculumProgress(result.data);
}

export async function loadCurriculumProgressAsync(): Promise<{
  found: boolean;
  progress: CurriculumProgress;
}> {
  const fallback = createInitialCurriculumProgress();
  if (typeof window === 'undefined') return { found: false, progress: fallback };
  const result = await readEncryptedStorageAsync<Partial<CurriculumProgress>>(PROGRESS_STORAGE_KEY);
  if (!result.ok || !result.data || typeof result.data !== 'object') {
    return { found: false, progress: fallback };
  }
  return { found: true, progress: hydrateCurriculumProgress(result.data) };
}

export function saveCurriculumProgress(progress: CurriculumProgress): void {
  if (typeof window === 'undefined') return;
  writeEncryptedStorage(PROGRESS_STORAGE_KEY, progress);
}
