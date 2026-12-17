// src/lib/completedUnitsSprintCore.ts
// Worker-safe core for "اختبار سريع للوحدات المكتملة" (Completed Units Quick Sprint).
// Imports only lightweight metadata; callers supply the QCM bank explicitly.

import { OFFICIAL_UNIT_MAP } from './cahierMeta';
import type { CahierQcmItem } from './cahierCorpus';
import type { UnitId } from './curriculumEngine';
import { CHAPTER_TO_OFFICIAL_UNIT_NUM, DOMAIN_OFFICIAL_UNIT_NUMS } from './programUnitMap';
import type { DomainId, ProgramChapterId } from '../data/nationalProgramData';
import { drawQcmBatch } from './qcmBatch';

export const EXTRA_REVIEWED_STORAGE_KEY = 'kunz_national_program_extra_reviewed_v1';

export const DEFAULT_SPRINT_QUESTION_COUNT = 10;

const LEGACY_UNIT_TO_OFFICIAL_NUM: Record<UnitId, number> = {
  u1: 1,
  u2: 2,
  u3: 3,
  u4: 4,
  u5: 5,
  u6: 6,
};

const VALID_EXTRA_CHAPTERS = new Set<ProgramChapterId>([
  'd2-photo',
  'd2-resp',
  'd2-bilan',
  'd3-plates',
  'd3-earth',
  'd3-struct',
]);

export interface CompletedUnitMeta {
  unitId: number;
  titre: string;
  shortLabelAr: string;
  availableQcmCount: number;
}

export interface CompletedSprintPayload {
  completedUnitIds: number[];
  completedUnits: CompletedUnitMeta[];
  totalAvailableCount: number;
  questions: CahierQcmItem[];
}

export interface BuildCompletedUnitsSprintBaseOptions {
  completedLessons: ReadonlyArray<UnitId>;
  extraReviewedChapters?: ReadonlyArray<ProgramChapterId>;
  allowedDomains?: ReadonlyArray<DomainId>;
  count?: number;
  seed?: number;
}

/** Safely loads extra reviewed Domain 2 & Domain 3 chapter IDs from localStorage. */
export function loadExtraReviewedChapters(): ProgramChapterId[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(EXTRA_REVIEWED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (id): id is ProgramChapterId =>
        typeof id === 'string' && VALID_EXTRA_CHAPTERS.has(id as ProgramChapterId),
    );
  } catch {
    return [];
  }
}

/**
 * Resolves the sorted, deduplicated list of official unit numbers (1..11)
 * that the student has marked as completed across Domain 1, 2, and 3,
 * strictly intersected with the student level's allowed domains.
 */
export function getCompletedOfficialUnitIds(
  completedLessons: ReadonlyArray<UnitId>,
  extraReviewedChapters: ReadonlyArray<ProgramChapterId> = [],
  allowedDomains: ReadonlyArray<DomainId> = ['d1', 'd2', 'd3'],
): number[] {
  const allowedNums = new Set<number>();
  for (const dom of allowedDomains) {
    for (const num of DOMAIN_OFFICIAL_UNIT_NUMS[dom] ?? []) {
      allowedNums.add(num);
    }
  }

  const completedSet = new Set<number>();
  const hasExplicitD2Extra = extraReviewedChapters.some(
    (ch) => ch === 'd2-photo' || ch === 'd2-resp' || ch === 'd2-bilan',
  );

  for (const legacyId of completedLessons) {
    // If specific Domain 2 chapters exist in extraReviewed, let those govern units 6/7/8 precisely
    if (legacyId === 'u6' && hasExplicitD2Extra) continue;
    const num = LEGACY_UNIT_TO_OFFICIAL_NUM[legacyId];
    if (typeof num === 'number' && allowedNums.has(num)) {
      completedSet.add(num);
    }
  }

  for (const chId of extraReviewedChapters) {
    const num = CHAPTER_TO_OFFICIAL_UNIT_NUM[chId];
    if (typeof num === 'number' && allowedNums.has(num)) {
      completedSet.add(num);
    }
  }

  return Array.from(completedSet).sort((a, b) => a - b);
}

/** Returns summary metadata for completed units (without shuffling a full sprint). */
export function getCompletedUnitsSummaryFromBank(
  completedLessons: ReadonlyArray<UnitId>,
  extraReviewedChapters: ReadonlyArray<ProgramChapterId> = [],
  allowedDomains: ReadonlyArray<DomainId> = ['d1', 'd2', 'd3'],
  qcmBank: ReadonlyArray<CahierQcmItem> = [],
): {
  completedUnitIds: number[];
  completedUnits: CompletedUnitMeta[];
  totalAvailableCount: number;
} {
  const completedUnitIds = getCompletedOfficialUnitIds(
    completedLessons,
    extraReviewedChapters,
    allowedDomains,
  );
  const completedSet = new Set(completedUnitIds);
  const countsByUnit: Record<number, number> = {};
  let totalAvailableCount = 0;

  for (const q of qcmBank) {
    if (completedSet.has(q.unitId)) {
      countsByUnit[q.unitId] = (countsByUnit[q.unitId] ?? 0) + 1;
      totalAvailableCount += 1;
    }
  }

  const completedUnits: CompletedUnitMeta[] = completedUnitIds.map((unitId) => {
    const meta = OFFICIAL_UNIT_MAP[unitId];
    const titre = meta?.titre ?? `الوحدة ${unitId}`;
    return {
      unitId,
      titre,
      shortLabelAr: `و${unitId}`,
      availableQcmCount: countsByUnit[unitId] ?? 0,
    };
  });

  return {
    completedUnitIds,
    completedUnits,
    totalAvailableCount,
  };
}

/**
 * Generates a randomized sprint drawn STRICTLY from units whose lessons are completed.
 * When multiple units are completed and `count >= completedUnitIds.length`, guarantees
 * balanced coverage (at least 1 random question per completed unit) before filling
 * the remaining slots randomly from the remaining completed-unit pool, then shuffles the final sprint.
 */
export function buildCompletedUnitsSprintFromBank(
  options: BuildCompletedUnitsSprintBaseOptions & { qcmBank: ReadonlyArray<CahierQcmItem> },
): CompletedSprintPayload {
  const {
    completedLessons,
    extraReviewedChapters = [],
    allowedDomains = ['d1', 'd2', 'd3'],
    count = DEFAULT_SPRINT_QUESTION_COUNT,
    seed,
    qcmBank,
  } = options;

  const summary = getCompletedUnitsSummaryFromBank(
    completedLessons,
    extraReviewedChapters,
    allowedDomains,
    qcmBank,
  );

  if (summary.completedUnitIds.length === 0 || count <= 0) {
    return {
      ...summary,
      questions: [],
    };
  }

  const completedSet = new Set(summary.completedUnitIds);
  const eligiblePool = qcmBank.filter((q) => completedSet.has(q.unitId));

  if (eligiblePool.length <= count) {
    return {
      ...summary,
      questions: drawQcmBatch(eligiblePool, eligiblePool.length, seed),
    };
  }

  // Balanced random coverage across every completed unit when sprint size allows it
  if (summary.completedUnitIds.length > 1 && count >= summary.completedUnitIds.length) {
    const guaranteed: CahierQcmItem[] = [];
    const pickedIds = new Set<number>();

    summary.completedUnitIds.forEach((uid, idx) => {
      const unitQuestions = eligiblePool.filter((q) => q.unitId === uid);
      if (unitQuestions.length === 0) return;
      const unitSeed = typeof seed === 'number' ? seed + (idx + 1) * 97 : undefined;
      const [pick] = drawQcmBatch(unitQuestions, 1, unitSeed);
      if (pick) {
        guaranteed.push(pick);
        pickedIds.add(pick.id);
      }
    });

    const remainingPool = eligiblePool.filter((q) => !pickedIds.has(q.id));
    const remainingNeeded = Math.max(0, count - guaranteed.length);
    const fillSeed = typeof seed === 'number' ? seed + 7919 : undefined;
    const fillers = drawQcmBatch(remainingPool, remainingNeeded, fillSeed);

    const combined = [...guaranteed, ...fillers];
    const finalSeed = typeof seed === 'number' ? seed + 15485863 : undefined;
    return {
      ...summary,
      questions: drawQcmBatch(combined, combined.length, finalSeed),
    };
  }

  return {
    ...summary,
    questions: drawQcmBatch(eligiblePool, count, seed),
  };
}
