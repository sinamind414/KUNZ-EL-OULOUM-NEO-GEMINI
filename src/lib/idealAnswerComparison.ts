// src/lib/idealAnswerComparison.ts
// Pure, offline-first Ideal Answer Structure & Contrast Comparison engine
// for IdealAnswerPanel inside MethodologyDraftPanel.
// Contrasts the student's analysis attempt (4-quadrant draft + active evaluation answer)
// against the official BAC SVT 20/20 model structure (steps, entities, and phrasing).

import {
  CHECKLIST_MAP,
  LAB_EVALUATOR_PRESETS,
  evaluateTwoLayerAnswer,
  type ChecklistId,
  type LabEvaluatorPreset,
  type MicroChecklist,
} from './methodoEngine';
import { normalizeBacText } from './correctorDictionary';
import {
  composeOrganizedAnalysisDraft,
  extractBucketEntries,
  getActiveConnectors,
  type MethodologyDraftState,
} from './methodologyDraftEngine';

export interface IdealStructureSection {
  id: 'verb_frame' | 'data_extraction' | 'synthesis_conclusion';
  titleAr: string;
  roleAr: string;
  idealTextAr: string;
  studentTextAr: string;
  status: 'matched' | 'partial' | 'missing';
  statusLabelAr: string;
}

export interface StepContrastItem {
  stepId: string;
  labelAr: string;
  hintAr: string;
  templateAr?: string;
  studentPassed: boolean;
  reasonAr: string;
}

export interface EntityContrastItem {
  labelAr: string;
  presentInAttempt: boolean;
  synonyms: string[];
}

export interface ModelContrastSegment {
  text: string;
  matched: boolean;
  entityLabelAr?: string;
}

export interface IdealAnswerComparisonReport {
  preset: LabEvaluatorPreset;
  checklist: MicroChecklist;
  hasAttempt: boolean;
  combinedAttemptText: string;
  overallMatchPct: number;
  methodologyMatchPct: number;
  scienceMatchPct: number;
  passedStepsCount: number;
  totalStepsCount: number;
  matchedEntitiesCount: number;
  totalEntitiesCount: number;
  stepContrasts: StepContrastItem[];
  entityContrasts: EntityContrastItem[];
  sectionContrasts: IdealStructureSection[];
  modelSegments: ModelContrastSegment[];
  missingEntitiesAr: string[];
  coachVerdictAr: string;
}

export function getPresetByIdOrDefault(presetId?: string): LabEvaluatorPreset {
  if (presetId) {
    const found = LAB_EVALUATOR_PRESETS.find((p) => p.id === presetId);
    if (found) return found;
  }
  return LAB_EVALUATOR_PRESETS[0];
}

/**
 * Splits a model Arabic paragraph into 3 clean pedagogical phases:
 * 1) Opening framing & action verb (تأطير الوثيقة والفعل الأدائي)
 * 2) Core evidence & scientific mechanism (استغلال المعطيات والربط العلمي)
 * 3) Final conclusion / validation judgment (الاستنتاج أو المصادقة النهائية)
 */
export function splitModelAnswerIntoPhases(modelText: string): {
  openingAr: string;
  bodyAr: string;
  conclusionAr: string;
} {
  const sentences = modelText
    .split(/(?<=[.؟!])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (sentences.length <= 1) {
    return {
      openingAr: modelText.trim(),
      bodyAr: modelText.trim(),
      conclusionAr: modelText.trim(),
    };
  }

  if (sentences.length === 2) {
    return {
      openingAr: sentences[0],
      bodyAr: sentences[0],
      conclusionAr: sentences[1],
    };
  }

  return {
    openingAr: sentences[0],
    bodyAr: sentences.slice(1, -1).join(' '),
    conclusionAr: sentences[sentences.length - 1],
  };
}

/**
 * Highlights key scientific concepts inside the model answer text based on
 * whether the student included them in their attempt (green = covered, amber = missing).
 */
export function buildModelContrastSegments(
  modelText: string,
  entityContrasts: readonly EntityContrastItem[],
): ModelContrastSegment[] {
  const spans: {
    start: number;
    end: number;
    matched: boolean;
    entityLabelAr: string;
  }[] = [];

  const lowerModel = modelText.toLowerCase();

  for (const entity of entityContrasts) {
    const sortedSynonyms = [...entity.synonyms]
      .filter((s) => s.trim().length >= 2)
      .sort((a, b) => b.length - a.length);

    for (const syn of sortedSynonyms) {
      const idx = lowerModel.indexOf(syn.toLowerCase());
      if (idx >= 0) {
        const end = idx + syn.length;
        const overlaps = spans.some((sp) => idx < sp.end && end > sp.start);
        if (!overlaps) {
          spans.push({
            start: idx,
            end,
            matched: entity.presentInAttempt,
            entityLabelAr: entity.labelAr,
          });
          break;
        }
      }
    }
  }

  if (spans.length === 0) {
    return [{ text: modelText, matched: false }];
  }

  spans.sort((a, b) => a.start - b.start);

  const segments: ModelContrastSegment[] = [];
  let cursor = 0;
  for (const sp of spans) {
    if (sp.start > cursor) {
      segments.push({
        text: modelText.slice(cursor, sp.start),
        matched: false,
      });
    }
    segments.push({
      text: modelText.slice(sp.start, sp.end),
      matched: sp.matched,
      entityLabelAr: sp.entityLabelAr,
    });
    cursor = sp.end;
  }
  if (cursor < modelText.length) {
    segments.push({
      text: modelText.slice(cursor),
      matched: false,
    });
  }

  return segments;
}

function summarizeStudentDraftText(
  draft: MethodologyDraftState,
  answerText?: string,
): {
  combined: string;
  verbExcerpt: string;
  dataExcerpt: string;
  conclusionExcerpt: string;
} {
  const verbs = extractBucketEntries(draft.verb);
  const data = extractBucketEntries(draft.data);
  const subjects = extractBucketEntries(draft.subject);
  const constraints = extractBucketEntries(draft.constraint);
  const conclusions = draft.conclusions.map((c) => c.text.trim()).filter(Boolean);
  const connectors = getActiveConnectors(draft);

  const composed = composeOrganizedAnalysisDraft(draft).trim();
  const cleanAnswer = (answerText ?? '').trim();

  const combined = [cleanAnswer, composed].filter(Boolean).join('\n').trim();

  const verbExcerpt =
    verbs.length > 0 || constraints.length > 0
      ? [
          verbs.length > 0 ? `الأفعال: ${verbs.join('، ')}` : '',
          constraints.length > 0 ? `القيود: ${constraints.join('، ')}` : '',
        ]
          .filter(Boolean)
          .join(' · ')
      : cleanAnswer
        ? splitModelAnswerIntoPhases(cleanAnswer).openingAr
        : '';

  const dataExcerpt =
    data.length > 0 || subjects.length > 0
      ? [
          subjects.length > 0 ? `السندات: ${subjects.join('، ')}` : '',
          data.length > 0 ? `المعطيات: ${data.join('، ')}` : '',
        ]
          .filter(Boolean)
          .join(' · ')
      : cleanAnswer
        ? splitModelAnswerIntoPhases(cleanAnswer).bodyAr
        : '';

  const concById = new Map(draft.conclusions.map((c) => [c.id, c.text.trim()]));
  const chainLines = connectors
    .map((c) => {
      const target = concById.get(c.conclusionId);
      return target ? `${c.dataText} ← ${target}` : null;
    })
    .filter((v): v is string => Boolean(v));

  const conclusionExcerpt =
    chainLines.length > 0
      ? chainLines.join('؛ ')
      : conclusions.length > 0
        ? conclusions.join('، ')
        : cleanAnswer
          ? splitModelAnswerIntoPhases(cleanAnswer).conclusionAr
          : '';

  return { combined, verbExcerpt, dataExcerpt, conclusionExcerpt };
}

/**
 * Compares the student's current draft and/or written evaluation answer against the
 * official BAC SVT ideal answer structure for the selected exercise.
 */
export function compareAttemptWithIdealAnswer(params: {
  preset: LabEvaluatorPreset;
  draft: MethodologyDraftState;
  answerText?: string;
}): IdealAnswerComparisonReport {
  const { preset, draft, answerText } = params;
  const checklist: MicroChecklist = CHECKLIST_MAP[preset.checklist_id as ChecklistId];

  const { combined, verbExcerpt, dataExcerpt, conclusionExcerpt } =
    summarizeStudentDraftText(draft, answerText);

  const hasAttempt = combined.length > 0;
  const normalizedAttempt = normalizeBacText(combined);

  const evaluation = evaluateTwoLayerAnswer(
    combined,
    preset.checklist_id,
    preset.expected_entities,
  );

  const stepContrasts: StepContrastItem[] = checklist.steps.map((step) => {
    const evalStep = evaluation.step_results.find((r) => r.step_id === step.step_id);
    return {
      stepId: step.step_id,
      labelAr: step.label_ar,
      hintAr: step.hint_ar ?? '',
      templateAr: step.template_ar,
      studentPassed: hasAttempt ? Boolean(evalStep?.passed) : false,
      reasonAr: evalStep?.reason_ar ?? 'لم تُستوفَ هذه الخطوة بعد.',
    };
  });

  const entityContrasts: EntityContrastItem[] = preset.expected_entities.map((ent) => {
    const present =
      hasAttempt &&
      ent.synonyms.some((syn) => normalizedAttempt.includes(normalizeBacText(syn)));
    return {
      labelAr: ent.label_ar,
      presentInAttempt: present,
      synonyms: ent.synonyms,
    };
  });

  const passedStepsCount = stepContrasts.filter((s) => s.studentPassed).length;
  const totalStepsCount = Math.max(1, stepContrasts.length);
  const matchedEntitiesCount = entityContrasts.filter((e) => e.presentInAttempt).length;
  const totalEntitiesCount = Math.max(1, entityContrasts.length);

  const methodologyMatchPct = hasAttempt
    ? Math.round(evaluation.methodology_score_10 * 10)
    : 0;
  const scienceMatchPct = hasAttempt
    ? Math.round((matchedEntitiesCount / totalEntitiesCount) * 100)
    : 0;
  const overallMatchPct = hasAttempt
    ? Math.round(methodologyMatchPct * 0.55 + scienceMatchPct * 0.45)
    : 0;

  const phases = splitModelAnswerIntoPhases(preset.sample_strong_ar);

  const hasVerbMatch =
    hasAttempt &&
    (stepContrasts[0]?.studentPassed ||
      checklist.trigger_verbs.some((v) =>
        normalizedAttempt.includes(normalizeBacText(v)),
      ) ||
      extractBucketEntries(draft.verb).length > 0);

  const verbStatus: 'matched' | 'partial' | 'missing' = !hasAttempt
    ? 'missing'
    : stepContrasts[0]?.studentPassed && extractBucketEntries(draft.verb).length > 0
      ? 'matched'
      : hasVerbMatch
        ? 'partial'
        : 'missing';

  const dataStatus: 'matched' | 'partial' | 'missing' = !hasAttempt
    ? 'missing'
    : scienceMatchPct >= 75
      ? 'matched'
      : scienceMatchPct >= 35 || extractBucketEntries(draft.data).length > 0
        ? 'partial'
        : 'missing';

  const lastStepPassed = stepContrasts[stepContrasts.length - 1]?.studentPassed ?? false;
  const hasConclusionDraft =
    draft.conclusions.some((c) => c.text.trim().length > 0) ||
    getActiveConnectors(draft).length > 0;
  const conclusionStatus: 'matched' | 'partial' | 'missing' = !hasAttempt
    ? 'missing'
    : lastStepPassed
      ? 'matched'
      : hasConclusionDraft || conclusionExcerpt.length > 0
        ? 'partial'
        : 'missing';

  const statusText = (s: 'matched' | 'partial' | 'missing'): string =>
    s === 'matched' ? 'مطابق للنموذج' : s === 'partial' ? 'تطابق جزئي' : 'ناقص في محاولتك';

  const sectionContrasts: IdealStructureSection[] = [
    {
      id: 'verb_frame',
      titleAr: '1. الفعل الأدائي والتأطير المنهجي',
      roleAr: `القاعدة: ${checklist.short_ar}`,
      idealTextAr: phases.openingAr,
      studentTextAr: verbExcerpt,
      status: verbStatus,
      statusLabelAr: statusText(verbStatus),
    },
    {
      id: 'data_extraction',
      titleAr: '2. استغلال المعطيات والموارد العلمية',
      roleAr: `المفاهيم المغطاة: ${matchedEntitiesCount}/${totalEntitiesCount}`,
      idealTextAr: phases.bodyAr,
      studentTextAr: dataExcerpt,
      status: dataStatus,
      statusLabelAr: statusText(dataStatus),
    },
    {
      id: 'synthesis_conclusion',
      titleAr: '3. الربط المنطقي والاستنتاج / الحكم النهائي',
      roleAr: 'الخلاصة العلمية المجرّدة بلا أرقام',
      idealTextAr: phases.conclusionAr,
      studentTextAr: conclusionExcerpt,
      status: conclusionStatus,
      statusLabelAr: statusText(conclusionStatus),
    },
  ];

  const modelSegments = buildModelContrastSegments(
    preset.sample_strong_ar,
    entityContrasts,
  );
  const missingEntitiesAr = entityContrasts
    .filter((e) => !e.presentInAttempt)
    .map((e) => e.labelAr);

  let coachVerdictAr: string;
  if (!hasAttempt) {
    coachVerdictAr =
      'أضف عناصر محاولتك في المسوّدة أو حقل التقييم أولاً ليُظهر النظام الفارق الدقيق بين إجابتك ونموذج البكالوريا.';
  } else if (overallMatchPct >= 80) {
    coachVerdictAr =
      'ممتاز! بنية تحليلك قريبة جداً من نموذج 18–20/20 في البكالوريا — حافظ على نفس الترتيب والروابط.';
  } else if (missingEntitiesAr.length > 0) {
    coachVerdictAr = `أنت على الطريق الصحيح (${overallMatchPct}%). لرفع العلامة، أضف المصطلحات الناقصة التالية: ${missingEntitiesAr.slice(0, 3).join('، ')}.`;
  } else {
    coachVerdictAr = `المعارف العلمية حاضرة (${scienceMatchPct}%)، ركّز الآن على استيفاء الروابط المنهجية الناقصة في الخطوات أعلاه.`;
  }

  return {
    preset,
    checklist,
    hasAttempt,
    combinedAttemptText: combined,
    overallMatchPct,
    methodologyMatchPct,
    scienceMatchPct,
    passedStepsCount,
    totalStepsCount,
    matchedEntitiesCount,
    totalEntitiesCount,
    stepContrasts,
    entityContrasts,
    sectionContrasts,
    modelSegments,
    missingEntitiesAr,
    coachVerdictAr,
  };
}
