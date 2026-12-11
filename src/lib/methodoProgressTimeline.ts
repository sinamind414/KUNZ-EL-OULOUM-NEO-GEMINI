// src/lib/methodoProgressTimeline.ts
// Pure state machine for "مخطط التقدّم المنهجي" (Methodological Progress Timeline)
// inside ManhadjiyaView. Tracks completed scientific exercise stages
// (تفكيك التعليمات -> التحليل -> التفسير -> الاستنتاج) as luminous connected nodes.

import { analyzeStudentActionSequence } from './manhadjiyaProactiveNudges';

export type MethodoTimelineStageId =
  | 'decompose'
  | 'analyze'
  | 'interpret'
  | 'conclude';

export type MethodoTimelineStageStatus =
  | 'completed'
  | 'active'
  | 'warning'
  | 'pending';

export interface MethodoTimelineStage {
  id: MethodoTimelineStageId;
  order: 1 | 2 | 3 | 4;
  labelAr: string;
  shortLabelAr: string;
  cueAr: string;
  status: MethodoTimelineStageStatus;
  statusLabelAr: string;
}

export interface MethodoTimelineSnapshot {
  stages: MethodoTimelineStage[];
  completedCount: number;
  totalCount: 4;
  progressPct: number;
  railFillPct: number;
  nextRecommendedStageId: MethodoTimelineStageId | null;
  hasSequenceWarning: boolean;
  summaryAr: string;
}

export interface ComputeMethodoTimelineInput {
  /** Student's live written answer or analysis text (optional in Hub view) */
  answerText?: string;
  /** Whether instruction decomposition has been performed (tool 1, decompose mode, or draft) */
  hasDecomposed?: boolean;
  /** Explicit completion overrides (e.g., from Hub mastery/radar state) */
  hasAnalyzedExplicitly?: boolean;
  hasInterpretedExplicitly?: boolean;
  hasConcludedExplicitly?: boolean;
  /** Optional explicit focus stage hint from the active tool */
  preferredFocusStage?: MethodoTimelineStageId;
}

const CONCLUSION_SIGNALS = [
  'ومنه نستنتج',
  'نستنتج',
  'الاستنتاج',
  'نخلص إلى',
  'نخلص الى',
  'إذن',
  'اذن',
  'بالتالي',
  'وبالتالي',
  'خلاصة',
  'يتبين أن',
  'يتبين ان',
];

function hasConclusionSignal(text: string): boolean {
  const normalized = text.trim();
  if (normalized.length < 8) return false;
  return CONCLUSION_SIGNALS.some((marker) => normalized.includes(marker));
}

const STAGE_META: Record<
  MethodoTimelineStageId,
  { order: 1 | 2 | 3 | 4; labelAr: string; shortLabelAr: string; cueAr: string }
> = {
  decompose: {
    order: 1,
    labelAr: 'تفكيك التعليمات',
    shortLabelAr: 'تفكيك',
    cueAr: 'حدّد الفعل الإجرائي (حلّل، فسّر، استنتج)، السندات، والقيود قبل الكتابة.',
  },
  analyze: {
    order: 2,
    labelAr: 'التحليل العلمي',
    shortLabelAr: 'تحليل',
    cueAr: 'عرّف الوثيقة واستخرج القيم العددية واتجاه التغيّر (تزايد، تناقص، ثبات) بدقة.',
  },
  interpret: {
    order: 3,
    labelAr: 'التفسير السببي',
    shortLabelAr: 'تفسير',
    cueAr: 'اربط النتيجة بالآلية العلمية باستعمال أدوات الربط (يعود ذلك إلى، لأن، بسبب).',
  },
  conclude: {
    order: 4,
    labelAr: 'الاستنتاج العلمي',
    shortLabelAr: 'استنتاج',
    cueAr: 'اختم بحكم علمي جديد ومختصر يجيب مباشرة عن المشكل المطروح (ومنه نستنتج...).',
  },
};

const STAGE_ORDER: readonly MethodoTimelineStageId[] = [
  'decompose',
  'analyze',
  'interpret',
  'conclude',
];

export function computeMethodoProgressTimeline(
  input: ComputeMethodoTimelineInput,
): MethodoTimelineSnapshot {
  const answerText = input.answerText ?? '';
  const seq = analyzeStudentActionSequence({
    draftText: answerText,
    hasDecomposedConsigne: Boolean(input.hasDecomposed),
  });

  const stageStatusById = new Map(seq.stages.map((s) => [s.id, s.status]));
  const decomposeDone =
    Boolean(input.hasDecomposed) || stageStatusById.get('decompose') === 'done';
  const analyzeDone =
    Boolean(input.hasAnalyzedExplicitly) ||
    stageStatusById.get('analysis') === 'done';
  const interpretDetected =
    Boolean(input.hasInterpretedExplicitly) ||
    stageStatusById.get('interpretation') === 'done';
  const concludeDetected =
    Boolean(input.hasConcludedExplicitly) ||
    stageStatusById.get('conclusion') === 'done' ||
    hasConclusionSignal(answerText);

  // Detect premature jump to interpretation before completing prerequisite steps
  const prematureInterpretation =
    Boolean(seq.sequenceViolation) ||
    (interpretDetected && (!decomposeDone || !analyzeDone));

  const interpretDone = interpretDetected && !prematureInterpretation;
  const concludeDone = concludeDetected && analyzeDone;

  const doneMap: Record<MethodoTimelineStageId, boolean> = {
    decompose: decomposeDone,
    analyze: analyzeDone,
    interpret: interpretDone,
    conclude: concludeDone,
  };

  // Determine the next active stage (first incomplete stage, or preferredFocusStage if still incomplete)
  const firstIncomplete =
    STAGE_ORDER.find((id) => !doneMap[id]) ?? null;
  const activeStageId: MethodoTimelineStageId | null =
    input.preferredFocusStage && !doneMap[input.preferredFocusStage] && !prematureInterpretation
      ? input.preferredFocusStage
      : firstIncomplete;

  const stages: MethodoTimelineStage[] = STAGE_ORDER.map((id) => {
    const meta = STAGE_META[id];
    let status: MethodoTimelineStageStatus = 'pending';
    let statusLabelAr = 'قادمة';

    if (doneMap[id]) {
      status = 'completed';
      statusLabelAr = 'مكتملة';
    } else if (id === 'interpret' && prematureInterpretation) {
      status = 'warning';
      statusLabelAr = 'قبل التحليل!';
    } else if (id === activeStageId) {
      status = 'active';
      statusLabelAr = 'الخطوة الحالية';
    }

    return {
      id,
      order: meta.order,
      labelAr: meta.labelAr,
      shortLabelAr: meta.shortLabelAr,
      cueAr: meta.cueAr,
      status,
      statusLabelAr,
    };
  });

  const completedCount = stages.filter((s) => s.status === 'completed').length;
  const progressPct = Math.round((completedCount / 4) * 100);

  // Connecting rail spans 3 intervals between 4 nodes (0%, 33%, 67%, 100%)
  const railFillPct =
    completedCount <= 0
      ? 0
      : completedCount >= 4
        ? 100
        : Math.round(((completedCount - 0.5) / 3) * 100);

  let summaryAr: string;
  if (completedCount === 4) {
    summaryAr = 'مسار منهجي مكتمل 4/4 — تفكيك، تحليل، تفسير، واستنتاج مترابط.';
  } else if (prematureInterpretation) {
    summaryAr = !decomposeDone
      ? 'تنبيه المسار: بدأتَ بالتفسير قبل تفكيك التعليمات والتحليل.'
      : 'تنبيه المسار: بدأتَ بالتفسير قبل إتمام التحليل واستخراج القيم.';
  } else if (completedCount === 0) {
    summaryAr = 'ابدأ بتفكيك التعليمة ثم تدرّج عبر التحليل والتفسير نحو الاستنتاج.';
  } else {
    const nextMeta = activeStageId ? STAGE_META[activeStageId] : null;
    summaryAr = nextMeta
      ? `أنجزتَ ${completedCount}/4 مراحل — خطوتك التالية: ${nextMeta.labelAr}.`
      : `أنجزتَ ${completedCount}/4 مراحل منهجية.`;
  }

  return {
    stages,
    completedCount,
    totalCount: 4,
    progressPct,
    railFillPct,
    nextRecommendedStageId: activeStageId,
    hasSequenceWarning: prematureInterpretation,
    summaryAr,
  };
}
