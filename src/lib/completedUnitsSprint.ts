// src/lib/completedUnitsSprint.ts
// Pure engine for "اختبار سريع للوحدات المكتملة" (Completed Units Quick Sprint).
// Strictly scopes randomized QCM sprints to ONLY the official curriculum units
// whose lessons the student has explicitly marked as completed.
// This main-thread entry point supplies the default QCM bank; the worker-safe
// implementation lives in `completedUnitsSprintCore.ts`.

import { CAHIER_QCM, type CahierQcmItem } from './cahierCorpus';
import type { UnitId } from './curriculumEngine';
import type { DomainId, ProgramChapterId } from '../data/nationalProgramData';
import {
  buildCompletedUnitsSprintFromBank,
  getCompletedUnitsSummaryFromBank,
  type BuildCompletedUnitsSprintBaseOptions,
  type CompletedSprintPayload,
  type CompletedUnitMeta,
} from './completedUnitsSprintCore';

export {
  DEFAULT_SPRINT_QUESTION_COUNT,
  EXTRA_REVIEWED_STORAGE_KEY,
  getCompletedOfficialUnitIds,
  loadExtraReviewedChapters,
  type BuildCompletedUnitsSprintBaseOptions,
  type CompletedSprintPayload,
  type CompletedUnitMeta,
} from './completedUnitsSprintCore';

/** Returns summary metadata for completed units (without shuffling a full sprint). */
export function getCompletedUnitsSummary(
  completedLessons: ReadonlyArray<UnitId>,
  extraReviewedChapters: ReadonlyArray<ProgramChapterId> = [],
  allowedDomains: ReadonlyArray<DomainId> = ['d1', 'd2', 'd3'],
  qcmBank: ReadonlyArray<CahierQcmItem> = CAHIER_QCM,
): {
  completedUnitIds: number[];
  completedUnits: CompletedUnitMeta[];
  totalAvailableCount: number;
} {
  return getCompletedUnitsSummaryFromBank(
    completedLessons,
    extraReviewedChapters,
    allowedDomains,
    qcmBank,
  );
}

/**
 * Generates a randomized sprint drawn STRICTLY from units whose lessons are completed.
 * When multiple units are completed and `count >= completedUnitIds.length`, guarantees
 * balanced coverage (at least 1 random question per completed unit) before filling
 * the remaining slots randomly from the remaining completed-unit pool, then shuffles the final sprint.
 */
export function buildCompletedUnitsSprint(
  options: BuildCompletedUnitsSprintBaseOptions & { qcmBank?: ReadonlyArray<CahierQcmItem> },
): CompletedSprintPayload {
  const { qcmBank = CAHIER_QCM, ...baseOptions } = options;
  return buildCompletedUnitsSprintFromBank({ ...baseOptions, qcmBank });
}
