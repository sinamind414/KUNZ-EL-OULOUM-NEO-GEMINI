// src/lib/lessonSm2Schedule.ts
// Pure SM-2 spaced repetition scheduler for completed lesson units (all 11 official units).
// Uses the single source of truth `prochainEtatSm2` from `./sm2` to compute and format
// each completed lesson's next recommended review date.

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
} from './sm2';
import {
  CHAPTER_TO_OFFICIAL_UNIT_NUM,
  type ProgramChapterId,
} from './programPhases';
import type { FlashcardSm2Record } from './curriculumEngine';
import { CAHIER_FLASHCARDS } from './cahierCorpus';

export const LESSON_SM2_STORAGE_KEY = 'kunz_lesson_sm2_v1';

export const LESSON_SM2_OPTIONS: OptionsSm2 = {
  apresEchec: 'lendemain',
  ajustement: 'anki',
};

export interface LessonSm2Record {
  last_reviewed_at: number;
  ease: number;
  interval_days: number;
  due_at: number;
  reps: number;
  lapses: number;
  last_quality: QualiteSm2;
}

export type LessonSm2Store = Partial<Record<ProgramChapterId, LessonSm2Record>>;

export type LessonSm2Urgency = 'overdue' | 'due_today' | 'scheduled';

export interface LessonSm2Schedule {
  chapterId: ProgramChapterId;
  status: LessonSm2Urgency;
  dueAt: number;
  daysUntilDue: number;
  overdueDays: number;
  intervalDays: number;
  reps: number;
  ease: number;
  source: 'lesson_sm2' | 'flashcards_sm2' | 'initial_sm2';
  /** Short compact label for the bell badge (e.g. "غداً", "بعد 6 أيام", "اليوم!", "متأخر يومان") */
  shortLabelAr: string;
  /** Formatted YYYY/MM/DD date string for exact review date display */
  formattedDateAr: string;
  /** Descriptive Arabic sentence for tooltip / popover */
  detailAr: string;
  /** Preview of next SM-2 intervals in days if student logs a review today */
  nextIntervals: {
    hard: number;
    good: number;
    easy: number;
  };
}

function recordToEtat(record: LessonSm2Record | undefined | null): EtatSm2 | null {
  if (!record) return null;
  const dueAt = record.last_reviewed_at + record.interval_days * JOUR_MS;
  return {
    ease: Math.max(SM2_EASE_MIN, record.ease),
    intervalDays: Math.max(0, record.interval_days),
    dueAt,
    reps: Math.max(0, record.reps),
    lapses: Math.max(0, record.lapses),
  };
}

/** Formats a timestamp as YYYY/MM/DD in local time. */
export function formatShortDateIso(timestampMs: number): string {
  const d = new Date(timestampMs);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}/${m}/${day}`;
}

/** Formats an Arabic relative days count ("يوم واحد", "يومان", "3 أيام", "15 يوماً"). */
export function formatArabicDaysCount(days: number): string {
  if (days <= 0) return 'اليوم';
  if (days === 1) return 'يوم واحد';
  if (days === 2) return 'يومان';
  if (days <= 10) return `${days} أيام`;
  return `${days} يوماً`;
}

/**
 * Derives an EtatSm2 from reviewed flashcards belonging to the given official unit
 * when no dedicated lesson SM-2 record exists yet.
 */
function deriveEtatFromUnitFlashcards(
  chapterId: ProgramChapterId,
  flashcardReviews: Record<string, FlashcardSm2Record> | undefined,
): EtatSm2 | null {
  if (!flashcardReviews) return null;
  const officialUnitNum = CHAPTER_TO_OFFICIAL_UNIT_NUM[chapterId];
  if (!officialUnitNum) return null;

  const unitCardIds = new Set(
    CAHIER_FLASHCARDS.filter((c) => c.unitId === officialUnitNum).map((c) => c.id),
  );

  let earliestDueRecord: FlashcardSm2Record | null = null;
  let earliestDueAt = Infinity;

  for (const [cardId, rec] of Object.entries(flashcardReviews)) {
    if (!unitCardIds.has(cardId)) continue;
    const dueAt = rec.last_reviewed_at + rec.interval_days * JOUR_MS;
    if (dueAt < earliestDueAt) {
      earliestDueAt = dueAt;
      earliestDueRecord = rec;
    }
  }

  if (!earliestDueRecord) return null;
  return {
    ease: Math.max(SM2_EASE_MIN, earliestDueRecord.ease),
    intervalDays: Math.max(1, earliestDueRecord.interval_days),
    dueAt: earliestDueAt,
    reps: Math.max(1, earliestDueRecord.reps),
    lapses: Math.max(0, earliestDueRecord.lapses),
  };
}

/**
 * Computes the SM-2 next review schedule for a completed lesson chapter.
 * Pure & deterministic when `now` is supplied.
 */
export function getLessonSm2Schedule(
  chapterId: ProgramChapterId,
  options: {
    store?: LessonSm2Store;
    flashcardReviews?: Record<string, FlashcardSm2Record>;
    now?: number;
  } = {},
): LessonSm2Schedule {
  const { store = {}, flashcardReviews, now = Date.now() } = options;

  const storedRecord = store[chapterId] ?? null;
  let etat = recordToEtat(storedRecord);
  let source: LessonSm2Schedule['source'] = 'lesson_sm2';

  if (!etat) {
    const fcEtat = deriveEtatFromUnitFlashcards(chapterId, flashcardReviews);
    if (fcEtat) {
      etat = fcEtat;
      source = 'flashcards_sm2';
    } else {
      // First completion baseline: 1st successful SM-2 repetition (q=4 -> +1 day)
      etat = prochainEtatSm2(null, 4, now, LESSON_SM2_OPTIONS);
      source = 'initial_sm2';
    }
  }

  const nextIntervals = {
    hard: intervalleApres(etat, 3, now, LESSON_SM2_OPTIONS),
    good: intervalleApres(etat, 4, now, LESSON_SM2_OPTIONS),
    easy: intervalleApres(etat, 5, now, LESSON_SM2_OPTIONS),
  };

  const formattedDateAr = formatShortDateIso(etat.dueAt);
  const dueNow = estDue(etat, now);

  if (dueNow) {
    const overdueDays = Math.max(0, Math.floor((now - etat.dueAt) / JOUR_MS));
    if (overdueDays >= 1) {
      const shortLabelAr =
        overdueDays === 1
          ? 'متأخر يوم'
          : overdueDays === 2
            ? 'متأخر يومان'
            : `متأخر ${overdueDays} أيام`;
      return {
        chapterId,
        status: 'overdue',
        dueAt: etat.dueAt,
        daysUntilDue: 0,
        overdueDays,
        intervalDays: etat.intervalDays,
        reps: etat.reps,
        ease: Number(etat.ease.toFixed(2)),
        source,
        shortLabelAr,
        formattedDateAr,
        detailAr: `حان وقت المراجعة! متأخرة منذ ${formatArabicDaysCount(overdueDays)} (${formattedDateAr})`,
        nextIntervals,
      };
    }

    return {
      chapterId,
      status: 'due_today',
      dueAt: etat.dueAt,
      daysUntilDue: 0,
      overdueDays: 0,
      intervalDays: etat.intervalDays,
      reps: etat.reps,
      ease: Number(etat.ease.toFixed(2)),
      source,
      shortLabelAr: 'اليوم!',
      formattedDateAr,
      detailAr: `موعد المراجعة المقترح اليوم (${formattedDateAr})`,
      nextIntervals,
    };
  }

  const daysUntilDue = Math.max(1, joursAvantEcheance(etat, now));
  const shortLabelAr =
    daysUntilDue === 1
      ? 'غداً'
      : daysUntilDue === 2
        ? 'بعد يومين'
        : daysUntilDue <= 10
          ? `بعد ${daysUntilDue} أيام`
          : `بعد ${daysUntilDue} يوماً`;

  return {
    chapterId,
    status: 'scheduled',
    dueAt: etat.dueAt,
    daysUntilDue,
    overdueDays: 0,
    intervalDays: etat.intervalDays,
    reps: etat.reps,
    ease: Number(etat.ease.toFixed(2)),
    source,
    shortLabelAr,
    formattedDateAr,
    detailAr: `المراجعة القادمة المقترحة: ${shortLabelAr} (${formattedDateAr})`,
    nextIntervals,
  };
}

/**
 * Records a lesson completion or SM-2 re-review rating (`q` in 0..5) and returns the updated store.
 */
export function recordLessonSm2Review(
  store: LessonSm2Store,
  chapterId: ProgramChapterId,
  quality: QualiteSm2 = 4,
  now: number = Date.now(),
): LessonSm2Store {
  const prevEtat = recordToEtat(store[chapterId] ?? null);
  const nextEtat = prochainEtatSm2(prevEtat, quality, now, LESSON_SM2_OPTIONS);

  const nextRecord: LessonSm2Record = {
    last_reviewed_at: now,
    ease: Number(nextEtat.ease.toFixed(2)),
    interval_days: nextEtat.intervalDays,
    due_at: now + nextEtat.intervalDays * JOUR_MS,
    reps: nextEtat.reps,
    lapses: nextEtat.lapses,
    last_quality: quality,
  };

  return {
    ...store,
    [chapterId]: nextRecord,
  };
}

/** Removes a chapter's SM-2 record (used when a student unmarks a lesson as completed). */
export function removeLessonSm2Record(
  store: LessonSm2Store,
  chapterId: ProgramChapterId,
): LessonSm2Store {
  if (!(chapterId in store)) return store;
  const copy = { ...store };
  delete copy[chapterId];
  return copy;
}

/** Loads persisted lesson SM-2 records from localStorage safely. */
export function loadLessonSm2Store(): LessonSm2Store {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(LESSON_SM2_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: LessonSm2Store = {};
    for (const [key, val] of Object.entries(parsed as Record<string, unknown>)) {
      if (!val || typeof val !== 'object') continue;
      const r = val as Partial<LessonSm2Record>;
      if (typeof r.last_reviewed_at !== 'number' || !Number.isFinite(r.last_reviewed_at)) {
        continue;
      }
      const intervalDays =
        typeof r.interval_days === 'number' && Number.isFinite(r.interval_days)
          ? Math.max(0, r.interval_days)
          : 1;
      const ease =
        typeof r.ease === 'number' && Number.isFinite(r.ease)
          ? Math.max(SM2_EASE_MIN, r.ease)
          : SM2_EASE_DEFAUT;
      const reps =
        typeof r.reps === 'number' && Number.isFinite(r.reps) ? Math.max(0, r.reps) : 1;
      const lapses =
        typeof r.lapses === 'number' && Number.isFinite(r.lapses)
          ? Math.max(0, r.lapses)
          : 0;
      const q = r.last_quality;
      const lastQuality: QualiteSm2 =
        q === 0 || q === 1 || q === 2 || q === 3 || q === 4 || q === 5 ? q : 4;

      out[key as ProgramChapterId] = {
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
  } catch {
    return {};
  }
}

/** Persists lesson SM-2 records to localStorage safely. */
export function saveLessonSm2Store(store: LessonSm2Store): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LESSON_SM2_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota or private mode issues
  }
}
