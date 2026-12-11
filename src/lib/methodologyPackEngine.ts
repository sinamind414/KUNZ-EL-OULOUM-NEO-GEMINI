// src/lib/methodologyPackEngine.ts
// Pure module splitting BAC SVT Methodology content into small (< 1 MB) downloadable units
// designed for resumable HTTP `Range` chunked fetching over unstable Algerian 3G/4G networks.

import {
  DIAGNOSTIC_CASE_PKD_PARTS,
  LAB_ACTIVE_READING_EXERCISES,
} from '../data/activeReadingExercises.ts';
import { DOCUMENT_ANALYSIS_EXERCISES } from '../data/documentAnalysisExercises.ts';
import { DOCUMENT_PRACTICE_CONTEXTS } from '../data/documentPracticeContexts.ts';
import {
  CRITICAL_DISTINCTIONS,
  DOCUMENT_PROTOCOLS,
  EX1_POINT_SAVING_CRAFTS,
  EXAM_DAY_GOLDEN_RULES,
  EXPERIMENTAL_TECHNIQUES,
  FINAL_TEN_DAY_PLAN,
  HYPOTHESIS_AND_PROBLEM_RULES,
} from '../data/methodoMasteryVault.ts';
import {
  MIFTAH_VERSION,
  STEP_TEMPLATES,
  TRAINING_EXERCISES,
  UNIVERSAL_GRAMMAR_RULES,
  VERB_CARDS,
} from '../data/methodologyEngine.ts';
import {
  SILVER_BOOK_EXTRA_CASES,
  SILVER_METHODO_ACTIVE_EXERCISES,
} from '../data/silverMethodoExercises.ts';
import {
  SILVER_ACTION_VERBS,
  SILVER_COMPLEX_BLUEPRINTS,
  SILVER_GOLDEN_EXAM_RULES,
  SILVER_METHODOLOGY_BOOK_META,
  SILVER_METHODOLOGY_PILLARS,
  SILVER_SOLVED_TOPICS_3AS,
} from '../data/silverMethodologyGuideData.ts';

export const METHODOLOGY_PACK_SCHEMA_VERSION = 1;
export const METHODOLOGY_UNIT_MAX_BYTES = 1_048_576; // Strict < 1 MB per methodology unit
/** Default Range request chunk window (32 KB) so interrupted 3G downloads resume with minimal loss */
export const DEFAULT_RANGE_CHUNK_BYTES = 32 * 1024;

export type MethodologyUnitId =
  | 'methodo-core-verbs'
  | 'methodo-mastery-vault'
  | 'methodo-doc-analysis'
  | 'methodo-doc-contexts'
  | 'methodo-silver-drills';

export interface MethodologyUnitDescriptor {
  id: MethodologyUnitId;
  order: number;
  titleAr: string;
  subtitleAr: string;
  isFreeTier: boolean;
  itemCount: number;
  endpoint: string;
}

export interface MethodologyUnitPayload<TData = Record<string, unknown>> {
  schemaVersion: typeof METHODOLOGY_PACK_SCHEMA_VERSION;
  unitId: MethodologyUnitId;
  titleAr: string;
  isFreeTier: boolean;
  itemCount: number;
  data: TData;
}

export const METHODOLOGY_UNIT_IDS: readonly MethodologyUnitId[] = [
  'methodo-core-verbs',
  'methodo-mastery-vault',
  'methodo-doc-analysis',
  'methodo-doc-contexts',
  'methodo-silver-drills',
] as const;

export function isValidMethodologyUnitId(value: string): value is MethodologyUnitId {
  return (METHODOLOGY_UNIT_IDS as readonly string[]).includes(value);
}

export const METHODOLOGY_UNIT_DESCRIPTORS: ReadonlyArray<MethodologyUnitDescriptor> = [
  {
    id: 'methodo-core-verbs',
    order: 1,
    titleAr: 'الوحدة المنهجية 1 · أفعال الأداء ومفتاح التعليمات',
    subtitleAr: 'قواعد تفكيك التعليمة، بطاقات الأفعال الأدائية، وتمارين التأسيس',
    isFreeTier: true,
    itemCount: VERB_CARDS.length + TRAINING_EXERCISES.length,
    endpoint: '/api/packs/methodology/methodo-core-verbs',
  },
  {
    id: 'methodo-mastery-vault',
    order: 2,
    titleAr: 'الوحدة المنهجية 2 · خزينة البروتوكولات والتقنيات',
    subtitleAr: 'بروتوكولات استغلال الوثائق، التقنيات التجريبية، وقواعد يوم الباك',
    isFreeTier: true,
    itemCount:
      EX1_POINT_SAVING_CRAFTS.length +
      DOCUMENT_PROTOCOLS.length +
      CRITICAL_DISTINCTIONS.length +
      EXPERIMENTAL_TECHNIQUES.length,
    endpoint: '/api/packs/methodology/methodo-mastery-vault',
  },
  {
    id: 'methodo-doc-analysis',
    order: 3,
    titleAr: 'الوحدة المنهجية 3 · تحليل الوثائق والقراءة النشطة',
    subtitleAr: 'تمارين تحليل المنحنيات والجداول وحالات القراءة النشطة التفاعلية',
    isFreeTier: false,
    itemCount:
      DOCUMENT_ANALYSIS_EXERCISES.length +
      LAB_ACTIVE_READING_EXERCISES.length +
      DIAGNOSTIC_CASE_PKD_PARTS.length,
    endpoint: '/api/packs/methodology/methodo-doc-analysis',
  },
  {
    id: 'methodo-doc-contexts',
    order: 4,
    titleAr: 'الوحدة المنهجية 4 · سياقات ومواضيع تطبيقية للباك',
    subtitleAr: 'سياقات تمارين بكالوريا أصيلة لتدريب الربط والاستدلال العلمي',
    isFreeTier: false,
    itemCount: DOCUMENT_PRACTICE_CONTEXTS.length,
    endpoint: '/api/packs/methodology/methodo-doc-contexts',
  },
  {
    id: 'methodo-silver-drills',
    order: 5,
    titleAr: 'الوحدة المنهجية 5 · الدليل الفضي والتمارين المحلولة',
    subtitleAr: 'الأفعال المركّبة، الهياكل النموذجية، والمواضيع المحلولة للشعبة',
    isFreeTier: false,
    itemCount:
      SILVER_ACTION_VERBS.length +
      SILVER_COMPLEX_BLUEPRINTS.length +
      SILVER_SOLVED_TOPICS_3AS.length +
      SILVER_METHODO_ACTIVE_EXERCISES.length +
      SILVER_BOOK_EXTRA_CASES.length,
    endpoint: '/api/packs/methodology/methodo-silver-drills',
  },
] as const;

export function getMethodologyUnitDescriptor(
  unitId: MethodologyUnitId,
): MethodologyUnitDescriptor {
  const found = METHODOLOGY_UNIT_DESCRIPTORS.find((u) => u.id === unitId);
  if (!found) {
    throw new Error(`Unknown methodology unit id: ${unitId}`);
  }
  return found;
}

/**
 * Builds the focused (< 1 MB) payload for a single methodology unit.
 */
export function buildMethodologyUnitPayload(
  unitId: MethodologyUnitId,
): MethodologyUnitPayload {
  const desc = getMethodologyUnitDescriptor(unitId);

  switch (unitId) {
    case 'methodo-core-verbs':
      return {
        schemaVersion: METHODOLOGY_PACK_SCHEMA_VERSION,
        unitId,
        titleAr: desc.titleAr,
        isFreeTier: desc.isFreeTier,
        itemCount: desc.itemCount,
        data: {
          miftahVersion: MIFTAH_VERSION,
          universalGrammarRules: UNIVERSAL_GRAMMAR_RULES,
          stepTemplates: STEP_TEMPLATES,
          verbCards: VERB_CARDS,
          trainingExercises: TRAINING_EXERCISES,
        },
      };

    case 'methodo-mastery-vault':
      return {
        schemaVersion: METHODOLOGY_PACK_SCHEMA_VERSION,
        unitId,
        titleAr: desc.titleAr,
        isFreeTier: desc.isFreeTier,
        itemCount: desc.itemCount,
        data: {
          ex1Crafts: EX1_POINT_SAVING_CRAFTS,
          documentProtocols: DOCUMENT_PROTOCOLS,
          criticalDistinctions: CRITICAL_DISTINCTIONS,
          hypothesisRules: HYPOTHESIS_AND_PROBLEM_RULES,
          experimentalTechniques: EXPERIMENTAL_TECHNIQUES,
          examDayGoldenRules: EXAM_DAY_GOLDEN_RULES,
          finalTenDayPlan: FINAL_TEN_DAY_PLAN,
        },
      };

    case 'methodo-doc-analysis':
      return {
        schemaVersion: METHODOLOGY_PACK_SCHEMA_VERSION,
        unitId,
        titleAr: desc.titleAr,
        isFreeTier: desc.isFreeTier,
        itemCount: desc.itemCount,
        data: {
          documentAnalysisExercises: DOCUMENT_ANALYSIS_EXERCISES,
          activeReadingExercises: LAB_ACTIVE_READING_EXERCISES,
          diagnosticCaseParts: DIAGNOSTIC_CASE_PKD_PARTS,
        },
      };

    case 'methodo-doc-contexts':
      return {
        schemaVersion: METHODOLOGY_PACK_SCHEMA_VERSION,
        unitId,
        titleAr: desc.titleAr,
        isFreeTier: desc.isFreeTier,
        itemCount: desc.itemCount,
        data: {
          documentPracticeContexts: DOCUMENT_PRACTICE_CONTEXTS,
        },
      };

    case 'methodo-silver-drills':
      return {
        schemaVersion: METHODOLOGY_PACK_SCHEMA_VERSION,
        unitId,
        titleAr: desc.titleAr,
        isFreeTier: desc.isFreeTier,
        itemCount: desc.itemCount,
        data: {
          bookMeta: SILVER_METHODOLOGY_BOOK_META,
          actionVerbs: SILVER_ACTION_VERBS,
          pillars: SILVER_METHODOLOGY_PILLARS,
          complexBlueprints: SILVER_COMPLEX_BLUEPRINTS,
          solvedTopics: SILVER_SOLVED_TOPICS_3AS,
          goldenExamRules: SILVER_GOLDEN_EXAM_RULES,
          activeExercises: SILVER_METHODO_ACTIVE_EXERCISES,
          extraCases: SILVER_BOOK_EXTRA_CASES,
        },
      };
  }
}

export function serializeMethodologyUnitPayload(unitId: MethodologyUnitId): string {
  return JSON.stringify(buildMethodologyUnitPayload(unitId));
}

/* ============================================================================
 * PROGRESSIVE HTTP `Range` CHUNK WINDOW HELPERS (RESUMABLE 3G DOWNLOAD)
 * ========================================================================== */

export interface RangeRequestWindow {
  start: number;
  end: number;
  rangeHeader: string;
}

/**
 * Computes the next HTTP `Range: bytes=start-end` request window from `receivedBytes`.
 * When `totalBytes` is known, clamps `end` to `totalBytes - 1`; when unknown (first probe),
 * requests the initial `chunkSizeBytes` window `[0, chunkSizeBytes - 1]`.
 */
export function computeNextRangeWindow(
  receivedBytes: number,
  totalBytes: number | null,
  chunkSizeBytes: number = DEFAULT_RANGE_CHUNK_BYTES,
): RangeRequestWindow | null {
  const safeOffset = Math.max(0, Math.floor(receivedBytes));
  const safeChunk = Math.max(4096, Math.floor(chunkSizeBytes));

  if (totalBytes !== null && totalBytes >= 0 && safeOffset >= totalBytes) {
    return null;
  }

  const rawEnd = safeOffset + safeChunk - 1;
  const end =
    totalBytes !== null && totalBytes > 0
      ? Math.min(rawEnd, totalBytes - 1)
      : rawEnd;

  return {
    start: safeOffset,
    end,
    rangeHeader: `bytes=${safeOffset}-${end}`,
  };
}

/**
 * Parses a server `Content-Range: bytes start-end/total` response header.
 */
export function parseContentRangeHeader(
  headerValue: string | null | undefined,
): { start: number; end: number; total: number } | null {
  if (!headerValue) return null;
  const match = /^bytes\s+(\d+)-(\d+)\/(\d+)$/i.exec(headerValue.trim());
  if (!match) return null;
  const start = Number.parseInt(match[1], 10);
  const end = Number.parseInt(match[2], 10);
  const total = Number.parseInt(match[3], 10);
  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    !Number.isFinite(total) ||
    end < start ||
    total <= 0
  ) {
    return null;
  }
  return { start, end, total };
}
