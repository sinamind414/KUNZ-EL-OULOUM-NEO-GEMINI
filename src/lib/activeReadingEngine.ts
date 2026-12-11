// src/lib/activeReadingEngine.ts
// Pure, offline-first engine for «القراءة المنهجية النشطة» (Active Reading & Keyword Underlining).
// Evaluates student keyword highlights across 4 semantic BAC SVT markers, provides progressive
// single-clue hints, generates a live-checked writing plan, and persists progress safely offline.

import { normalizeBacText } from './correctorDictionary';

export type HighlightCategory = 'context' | 'data' | 'verb' | 'constraint';

export type SegmentRole = HighlightCategory | 'neutral' | 'distractor';

export interface MarkerMeta {
  id: HighlightCategory;
  labelAr: string;
  shortLabelAr: string;
  descAr: string;
  symbol: string;
  underlineSampleAr: string;
}

export interface PromptSegment {
  id: string;
  text: string;
  role: SegmentRole;
  /** Concise pedagogical explanation («لماذا سطّرنا هذه الكلمة؟») */
  whyAr?: string;
  /** Optional link to the writing plan step unlocked by this keyword */
  planStepId?: string;
}

export interface DecodedPlanStep {
  id: string;
  order: number;
  titleAr: string;
  hintAr: string;
  linkedSegmentIds: readonly string[];
  /** Normalized Arabic patterns — matching any checks this step off live while writing */
  requiredAny: readonly string[];
  /** Optional requirement that the student draft includes at least one numeric value */
  requireNumbers?: boolean;
}

export interface DocumentComparisonRow {
  criterionAr: string;
  healthyAr: string;
  affectedAr: string;
}

export interface ActiveReadingExercise {
  id: string;
  linkedLabExerciseId?: string;
  caseGroupId?: string;
  partNumber?: 1 | 2 | 3;
  partLabelAr?: string;
  unitLabelAr: string;
  titleAr: string;
  contextSegments: readonly PromptSegment[];
  noteSegments?: readonly PromptSegment[];
  /** Optional compact reference table (e.g. healthy vs affected comparison or codon table) */
  documentTable?: {
    titleAr: string;
    col1Ar: string;
    col2Ar: string;
    col3Ar: string;
    rows: readonly DocumentComparisonRow[];
  };
  consigneSegments: readonly PromptSegment[];
  planSteps: readonly DecodedPlanStep[];
  starterTemplateAr?: string;
  modelAnswerAr?: string;
  gradingNoteAr?: string;
}

export type SegmentFeedbackStatus =
  | 'exact'
  | 'wrong_category'
  | 'missed'
  | 'distractor_clicked'
  | 'unmarked_neutral';

export interface SegmentEvaluationDetail {
  segmentId: string;
  text: string;
  status: SegmentFeedbackStatus;
  expected: SegmentRole;
  chosen?: HighlightCategory;
  assisted: boolean;
  whyAr?: string;
  planStepId?: string;
}

export interface ActiveReadingEvaluation {
  totalTargets: number;
  selectedCount: number;
  exactCount: number;
  wrongCategoryCount: number;
  missedCount: number;
  distractorCount: number;
  assistedCount: number;
  accuracyPct: number;
  tier: 'empty' | 'needs_review' | 'solid' | 'mastered';
  tierLabelAr: string;
  segmentDetails: Record<string, SegmentEvaluationDetail>;
  orderedHighlights: SegmentEvaluationDetail[];
  summaryAr: string;
}

export interface PlanStepLiveStatus {
  id: string;
  order: number;
  titleAr: string;
  hintAr: string;
  satisfied: boolean;
  linkedMatched: boolean;
}

export interface ActiveReadingStoredProgress {
  bestScores: Record<string, number>;
  skipHighlighting: boolean;
}

export const ACTIVE_READING_STORAGE_KEY = 'kunz_active_reading_v1';

export const HIGHLIGHT_MARKERS: readonly MarkerMeta[] = [
  {
    id: 'context',
    labelAr: 'السياق والمشكل',
    shortLabelAr: 'السياق',
    descAr: 'الظاهرة أو المرض أو المشكل العلمي المطروح في التمرين',
    symbol: '◆',
    underlineSampleAr: 'تسطير متقطّع',
  },
  {
    id: 'data',
    labelAr: 'المعطيات والمؤشرات',
    shortLabelAr: 'المعطيات',
    descAr: 'المعلومات العلمية، الجزيئات، والأرقام المفتاحية في النص أو الوثيقة',
    symbol: '●',
    underlineSampleAr: 'تسطير مستمر',
  },
  {
    id: 'verb',
    labelAr: 'الفعل الأدائي والمهمة',
    shortLabelAr: 'الفعل الأدائي',
    descAr: 'فعل التعليمة والمهام المركّبة الخفية (باستغلالك + اقترح / وضّح)',
    symbol: '▲',
    underlineSampleAr: 'تسطير مزدوج',
  },
  {
    id: 'constraint',
    labelAr: 'القيد / الملحوظة الفخ',
    shortLabelAr: 'القيد والملحوظة',
    descAr: 'الشروط الحاسمة (ملحوظة، المصادقة، مكتسباتك، دقة الصياغة)',
    symbol: '■',
    underlineSampleAr: 'إطار سفلي',
  },
] as const;

export const HIGHLIGHT_MARKER_MAP: Record<HighlightCategory, MarkerMeta> =
  HIGHLIGHT_MARKERS.reduce(
    (acc, item) => {
      acc[item.id] = item;
      return acc;
    },
    {} as Record<HighlightCategory, MarkerMeta>,
  );

export function isTargetCategory(role: SegmentRole): role is HighlightCategory {
  return (
    role === 'context' ||
    role === 'data' ||
    role === 'verb' ||
    role === 'constraint'
  );
}

/**
 * Returns every segment across context, optional note, and consigne in reading order.
 */
export function getAllExerciseSegments(
  exercise: ActiveReadingExercise,
): PromptSegment[] {
  return [
    ...exercise.contextSegments,
    ...(exercise.noteSegments ?? []),
    ...exercise.consigneSegments,
  ];
}

/**
 * Returns only interactive (clickable) segments — target keywords and realistic distractors.
 */
export function getTargetSegments(exercise: ActiveReadingExercise): PromptSegment[] {
  return getAllExerciseSegments(exercise).filter((seg) => isTargetCategory(seg.role));
}

/**
 * Evaluates a student's selected highlights against the annotated exercise rubric.
 * Pure, deterministic, zero side effects.
 */
export function evaluateActiveReading(
  exercise: ActiveReadingExercise,
  selections: Readonly<Record<string, HighlightCategory>>,
  assistedIds: ReadonlySet<string> = new Set<string>(),
): ActiveReadingEvaluation {
  const allSegments = getAllExerciseSegments(exercise);
  const targets = allSegments.filter((s) => isTargetCategory(s.role));
  const totalTargets = targets.length;

  const segmentDetails: Record<string, SegmentEvaluationDetail> = {};
  const orderedHighlights: SegmentEvaluationDetail[] = [];

  let selectedCount = 0;
  let exactCount = 0;
  let wrongCategoryCount = 0;
  let missedCount = 0;
  let distractorCount = 0;
  let assistedCount = 0;
  let earnedPoints = 0;

  for (const seg of allSegments) {
    const chosen = selections[seg.id];
    const assisted = assistedIds.has(seg.id);
    if (chosen) {
      selectedCount += 1;
    }

    if (isTargetCategory(seg.role)) {
      if (!chosen) {
        missedCount += 1;
        const detail: SegmentEvaluationDetail = {
          segmentId: seg.id,
          text: seg.text,
          status: 'missed',
          expected: seg.role,
          assisted: false,
          whyAr: seg.whyAr,
          planStepId: seg.planStepId,
        };
        segmentDetails[seg.id] = detail;
        orderedHighlights.push(detail);
      } else if (chosen === seg.role) {
        exactCount += 1;
        if (assisted) {
          assistedCount += 1;
          earnedPoints += 0.65;
        } else {
          earnedPoints += 1;
        }
        const detail: SegmentEvaluationDetail = {
          segmentId: seg.id,
          text: seg.text,
          status: 'exact',
          expected: seg.role,
          chosen,
          assisted,
          whyAr: seg.whyAr,
          planStepId: seg.planStepId,
        };
        segmentDetails[seg.id] = detail;
        orderedHighlights.push(detail);
      } else {
        wrongCategoryCount += 1;
        earnedPoints += 0.5;
        const detail: SegmentEvaluationDetail = {
          segmentId: seg.id,
          text: seg.text,
          status: 'wrong_category',
          expected: seg.role,
          chosen,
          assisted,
          whyAr: seg.whyAr,
          planStepId: seg.planStepId,
        };
        segmentDetails[seg.id] = detail;
        orderedHighlights.push(detail);
      }
    } else if (chosen) {
      distractorCount += 1;
      earnedPoints -= 0.25;
      const detail: SegmentEvaluationDetail = {
        segmentId: seg.id,
        text: seg.text,
        status: 'distractor_clicked',
        expected: seg.role,
        chosen,
        assisted: false,
        whyAr:
          seg.whyAr ??
          'هذه عبارة تمهيدية أو ثانوية لا تغيّر مسار الإجابة المنهجية؛ ركّز على المعطيات والأفعال الأدائية.',
      };
      segmentDetails[seg.id] = detail;
      orderedHighlights.push(detail);
    } else {
      segmentDetails[seg.id] = {
        segmentId: seg.id,
        text: seg.text,
        status: 'unmarked_neutral',
        expected: seg.role,
        assisted: false,
      };
    }
  }

  const accuracyPct =
    totalTargets === 0
      ? 100
      : Math.max(0, Math.min(100, Math.round((earnedPoints / totalTargets) * 100)));

  let tier: ActiveReadingEvaluation['tier'] = 'empty';
  let tierLabelAr = 'ابدأ بتسطير الكلمات المفتاحية';
  let summaryAr = 'اختر قلماً منهجياً ثم اضغط على العبارات الحاسمة داخل النص والتعليمة.';

  if (selectedCount > 0) {
    if (accuracyPct >= 85 && missedCount === 0 && distractorCount === 0) {
      tier = 'mastered';
      tierLabelAr = 'قراءة مصحّح باك ممتازة';
      summaryAr =
        'أحسنت! التقطت كل المؤشرات الحاسمة والمهام الخفية بدقة — يمكنك الآن الانتقال إلى التحرير وخطة الإجابة جاهزة أمامك.';
    } else if (accuracyPct >= 65) {
      tier = 'solid';
      tierLabelAr = 'قراءة منهجية جيّدة';
      summaryAr =
        missedCount > 0
          ? `التقطت أغلب المفاتيح (${exactCount + wrongCategoryCount}/${totalTargets})، راجع المؤشرات الفائتة (${missedCount}) قبل البدء في التحرير.`
          : `أحسنت في رصد المؤشرات، اضبط فقط تصنيف ${wrongCategoryCount} عبارة لتثبيت المنهجية.`;
    } else {
      tier = 'needs_review';
      tierLabelAr = 'تحتاج تدقيقاً قبل التحرير';
      summaryAr = `فاتك ${missedCount} مؤشراً مفتاحياً${distractorCount > 0 ? ` وسطّرت ${distractorCount} عبارة ثانوية` : ''}. اضغط على أي عبارة ملونة لفهم أثرها على العلامة.`;
    }
  }

  return {
    totalTargets,
    selectedCount,
    exactCount,
    wrongCategoryCount,
    missedCount,
    distractorCount,
    assistedCount,
    accuracyPct,
    tier,
    tierLabelAr,
    segmentDetails,
    orderedHighlights,
    summaryAr,
  };
}

/**
 * Picks the next target segment not yet correctly highlighted so «تلميح» reveals
 * one clue at a time (prioritizing missed verbs/constraints, then data/context).
 */
export function pickNextHintSegment(
  exercise: ActiveReadingExercise,
  selections: Readonly<Record<string, HighlightCategory>>,
): PromptSegment | null {
  const priority: Record<HighlightCategory, number> = {
    verb: 0,
    constraint: 1,
    data: 2,
    context: 3,
  };

  const candidates = getTargetSegments(exercise)
    .filter((seg) => selections[seg.id] !== seg.role)
    .sort((a, b) => {
      const pa = isTargetCategory(a.role) ? priority[a.role] : 9;
      const pb = isTargetCategory(b.role) ? priority[b.role] : 9;
      return pa - pb;
    });

  return candidates[0] ?? null;
}

/**
 * Evaluates each writing plan step live against the student's Arabic draft text,
 * reusing Kunz's canonical Arabic normalizer (`normalizeBacText`).
 */
export function evaluatePlanStepsLive(
  planSteps: readonly DecodedPlanStep[],
  draftText: string,
  selections: Readonly<Record<string, HighlightCategory>> = {},
): PlanStepLiveStatus[] {
  const normalizedDraft = normalizeBacText(draftText);
  const hasDigit = /\d/.test(draftText);

  return [...planSteps]
    .sort((a, b) => a.order - b.order)
    .map((step) => {
      const matchedPattern =
        normalizedDraft.length > 0 &&
        step.requiredAny.some((pattern) =>
          normalizedDraft.includes(normalizeBacText(pattern)),
        );
      const numbersOk = !step.requireNumbers || hasDigit;
      const linkedMatched =
        step.linkedSegmentIds.length > 0 &&
        step.linkedSegmentIds.some((id) => Boolean(selections[id]));

      return {
        id: step.id,
        order: step.order,
        titleAr: step.titleAr,
        hintAr: step.hintAr,
        satisfied: matchedPattern && numbersOk,
        linkedMatched,
      };
    });
}

export function loadActiveReadingProgress(): ActiveReadingStoredProgress {
  const fallback: ActiveReadingStoredProgress = {
    bestScores: {},
    skipHighlighting: false,
  };
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(ACTIVE_READING_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return fallback;
    const rec = parsed as Record<string, unknown>;
    const cleanScores: Record<string, number> = {};
    if (rec.bestScores && typeof rec.bestScores === 'object') {
      for (const [k, v] of Object.entries(rec.bestScores as Record<string, unknown>)) {
        if (typeof v === 'number' && Number.isFinite(v)) {
          cleanScores[k] = Math.max(0, Math.min(100, Math.round(v)));
        }
      }
    }
    return {
      bestScores: cleanScores,
      skipHighlighting: rec.skipHighlighting === true,
    };
  } catch {
    return fallback;
  }
}

export function saveActiveReadingProgress(
  progress: ActiveReadingStoredProgress,
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      ACTIVE_READING_STORAGE_KEY,
      JSON.stringify(progress),
    );
  } catch {
    // Ignore storage quota / private mode errors
  }
}
