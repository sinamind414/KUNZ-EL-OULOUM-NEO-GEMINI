// src/lib/manhadjiyaCoreLoop.ts
// ============================================================================
// Manhadjiya Core Loop — the single primary 8-skill training loop.
// ----------------------------------------------------------------------------
// Data layer only (no React):
//   • 8 target skills, each bound to a REAL verb rule / blueprint rule
//     (SILVER_ACTION_VERBS / SILVER_COMPLEX_BLUEPRINTS).
//   • Real exercises pulled from the existing verified banks (zero invented
//     scientific exercises, zero exercise ID reused across two skills).
//   • A binary 3–4 criterion grid derived from the real rubric (`criteria`,
//     `keywordsAr`, `correctorTrapAr`, `rubricItems` days) so the student
//     self-validates the corrigé keyword-by-keyword.
//   • A "quick phone" active micro-check derived from the same corrigé for
//     non-native items (ordering steps / ticking mandatory elements).
// ============================================================================

import { SILVER_ACTION_VERBS, SILVER_COMPLEX_BLUEPRINTS } from '../data/silverMethodologyGuideData';
import { WORKED_MANHADJIYA_CASE_MODELS } from '../data/booksTreasureEnrichment';
import { SILVER_BAC_CASES } from '../data/silverSeriesEnrichment';
import { SILVER_BOOK_EXTRA_CASES } from '../data/silverMethodoExercises';
import { MORAFIK_MOCK_SUBJECTS } from '../data/morafikBacSubjects';
import { DIAGNOSTIC_CASE_PKD_PARTS } from '../data/activeReadingExercises';
import { LAB_EXERCISES } from './methodologyLabEngine';
import {
  ANALYSE_VS_INTERPRET_ITEMS,
  HYPOTHESIS_VALIDATION_CASES,
} from './bacPainPointDrills';
import { getMethodologyLabVisual, getMorafikExerciseVisual, getDailyMicroDrillVisual, type ResolvedP0VisualBundle } from './manhadjiyaP0Visuals';
import { getActivePkdPartVisual, getSilverCaseVisual, getWorkedModelVisual } from './manhadjiyaP1Visuals';

export const CORE_LOOP_STORAGE_KEY = 'kunz_manhadjiya_core_loop_v1';
/** Fired on `window` after every save so the app header can refresh its counter. */
export const CORE_LOOP_PROGRESS_EVENT = 'kunz:core-loop-progress';

const ALL_SILVER_CASES = [...SILVER_BAC_CASES, ...SILVER_BOOK_EXTRA_CASES];

/* ============================================================================
 * 1. PUBLIC TYPES
 * ========================================================================== */

export type CoreLoopRuleSource = 'verb' | 'blueprint';

export interface CoreLoopRule {
  source: CoreLoopRuleSource;
  id: string;
  titleAr: string;
  definitionAr: string;
  stepsAr: string[];
  templateAr: string;
  trapAr: string;
}

export interface CoreLoopCriterion {
  id: string;
  labelAr: string;
  /** True when this criterion is the "common trap" gate. */
  isTrap?: boolean;
  /** Short hint shown when the student leaves it unchecked. */
  hintAr: string;
}

export type CoreLoopQuickCheckKind = 'native' | 'micro_order' | 'micro_tick';

export interface CoreLoopNativeClassify {
  kind: 'classify';
  promptAr: string;
  optionsAr: string[];
  correctAr: string;
  explainAr: string;
}

export interface CoreLoopNativeHypothesis {
  kind: 'hypothesis';
  promptAr: string;
  hypothesesAr: { id: string; labelAr: string }[];
  justificationsAr: { id: string; textAr: string; isCorrect: boolean }[];
  correctHypothesisId: string;
  explainAr: string;
}

export type CoreLoopNativeCheck = CoreLoopNativeClassify | CoreLoopNativeHypothesis;

export interface CoreLoopQuickCheck {
  kind: CoreLoopQuickCheckKind;
  /** For micro_order: the correct ordered steps (student reorders them). */
  orderAr?: string[];
  /** For micro_tick: mandatory elements from the corrigé. */
  itemsAr?: string[];
  /** For micro_tick: methodological errors (from the verb trap) mixed in as distractors. */
  distractorsAr?: string[];
}

export type CoreLoopExerciseSource = 'lab' | 'case' | 'model' | 'solved' | 'morafik' | 'drill' | 'active';

export interface CoreLoopExercise {
  /** Globally unique exercise id (never reused across skills). */
  id: string;
  source: CoreLoopExerciseSource;
  titleAr: string;
  badgeAr: string;
  /** Instruction / consigne (what the student must do). */
  consigneAr: string;
  /** Real scientific context. */
  contextAr: string;
  /** Optional document summary (real data). */
  documentSummaryAr?: string;
  /** Real visual bundle (schema + verified plates). */
  visual: ResolvedP0VisualBundle | null;
  /** Official corrigé (never modified). */
  modelAnswerAr: string;
  /** Extra structured steps of the corrigé (when available). */
  modelStepsAr?: { labelAr: string; contentAr: string }[];
  /** Binary self-validation grid derived from the real rubric. */
  criteria: CoreLoopCriterion[];
  /** Active micro-check for "quick phone" mode. */
  quickCheck: CoreLoopQuickCheck;
  /** Native interaction payload when quickCheck.kind === 'native'. */
  nativeCheck?: CoreLoopNativeCheck;
  /** Real trap from the source bank (fallback to rule trap). */
  trapAr: string;
}

export interface CoreLoopSkill {
  order: number;
  id: string;
  titleAr: string;
  shortLabelAr: string;
  verbFr: string;
  rule: CoreLoopRule;
  exercises: CoreLoopExercise[];
}

/* ============================================================================
 * 2. RULE LOOKUP (real verbs + real blueprint — no invented content)
 * ========================================================================== */

function buildVerbRule(verbId: string): CoreLoopRule {
  const verb = SILVER_ACTION_VERBS.find((v) => v.id === verbId);
  if (!verb) throw new Error(`Unknown action verb: ${verbId}`);
  return {
    source: 'verb',
    id: verb.id,
    titleAr: verb.shortLabel ?? verb.verbAr,
    definitionAr: verb.definitionAr,
    stepsAr: [...verb.templateStepsAr],
    templateAr: verb.workedExampleAr,
    trapAr: verb.trapAr,
  };
}

function buildBlueprintRule(): CoreLoopRule {
  const bp = SILVER_COMPLEX_BLUEPRINTS.find((b) => b.id === 'bp-3-approach-classic');
  if (!bp) throw new Error('Unknown blueprint bp-3-approach-classic');
  const steps = bp.parts.flatMap((part) => [
    `${part.partLabelAr} — ${part.instructionPatternAr}`,
    ...part.executionStepsAr,
  ]);
  return {
    source: 'blueprint',
    id: bp.id,
    titleAr: 'هيكلة المهام المركّبة (المسعى العلمي)',
    definitionAr: bp.scenarioSummaryAr,
    stepsAr: steps,
    templateAr: bp.parts.map((p) => `${p.partLabelAr}: ${p.executionStepsAr.join(' ← ')}`).join('\n'),
    trapAr: bp.parts.map((p) => `• ${p.goldenRuleAr}`).join('\n'),
  };
}

/* ============================================================================
 * 3. EXERCISE BUILDERS (one per real source bank)
 * ========================================================================== */

interface CriteriaInput {
  id: string;
  labelAr: string;
  isTrap?: boolean;
  hintAr?: string;
}

type QuickSpec =
  | { order: string[] }
  | { items: string[]; distractors: string[] };

function toQuickCheck(check: QuickSpec): CoreLoopQuickCheck {
  return 'order' in check
    ? { kind: 'micro_order', orderAr: check.order }
    : { kind: 'micro_tick', itemsAr: check.items, distractorsAr: check.distractors };
}

function toCriteria(inputs: CriteriaInput[]): CoreLoopCriterion[] {
  return inputs.map((c) => ({
    id: c.id,
    labelAr: c.labelAr,
    isTrap: c.isTrap,
    hintAr: c.hintAr ?? (c.isTrap ? 'راجع الفخ الشائع في الخطوة 1.' : 'أعد قراءة التصحيح الرسمي للتحقق من هذا المعيار.'),
  }));
}

function buildLabExercise(labId: string, rule: CoreLoopRule, check: QuickSpec): CoreLoopExercise {
  const lab = LAB_EXERCISES.find((l) => l.id === labId);
  if (!lab) throw new Error(`Unknown lab exercise: ${labId}`);
  const criteria = toCriteria(
    lab.criteria.map((c) => ({
      id: c.id,
      labelAr: c.labelAr,
      isTrap: Boolean(c.trapCode),
      hintAr: c.trapCode ? c.trapMessageAr ?? c.failReasonAr : c.failReasonAr,
    })),
  );
  const quickCheck = toQuickCheck(check);
  return {
    id: lab.id,
    source: 'lab',
    titleAr: lab.titleAr,
    badgeAr: lab.unitLabelAr,
    consigneAr: lab.consigneAr,
    contextAr: lab.shortTextAr,
    visual: getMethodologyLabVisual(lab.id),
    modelAnswerAr: lab.modelAnswerAr,
    modelStepsAr: lab.keyDataPointsAr.map((point, i) => ({ labelAr: `معطى ${i + 1}`, contentAr: point })),
    criteria,
    quickCheck,
    trapAr: rule.trapAr,
  };
}

function buildCaseExercise(caseId: string, check: QuickSpec): CoreLoopExercise {
  const c = ALL_SILVER_CASES.find((x) => x.id === caseId);
  if (!c) throw new Error(`Unknown silver case: ${caseId}`);
  const trapCriterion: CriteriaInput = {
    id: 'c_trap',
    labelAr: 'تجنّبت الفخ الشائع لهذا التمرين',
    isTrap: true,
    hintAr: c.correctorTrapAr,
  };
  const keywordCriteria: CriteriaInput[] = c.keywordsAr.slice(0, 3).map((kw, i) => ({
    id: `c_kw_${i + 1}`,
    labelAr: `ذكرت المفتاح: «${kw}» في موضعه الصحيح`,
    hintAr: `أعد كتابة الجملة التي تتضمن «${kw}» كما في التصحيح الرسمي.`,
  }));
  const criteria = toCriteria([...keywordCriteria, trapCriterion]);
  const quickCheck = toQuickCheck(check);
  return {
    id: c.id,
    source: 'case',
    titleAr: c.titleAr,
    badgeAr: c.unitLabelAr,
    consigneAr: c.instructionsAr.join('\n'),
    contextAr: c.contextAr,
    documentSummaryAr: c.documentSummaryAr,
    visual: getSilverCaseVisual(c.id),
    modelAnswerAr: c.modelAnswerAr,
    criteria,
    quickCheck,
    trapAr: c.correctorTrapAr,
  };
}

function buildModelExercise(modelId: string, check: QuickSpec): CoreLoopExercise {
  const m = WORKED_MANHADJIYA_CASE_MODELS.find((x) => x.id === modelId);
  if (!m) throw new Error(`Unknown worked model: ${modelId}`);
  const stepCriteria: CriteriaInput[] = m.steps.slice(0, 3).map((s, i) => ({
    id: `c_step_${i + 1}`,
    labelAr: `أنجزت: ${s.phaseLabelAr}`,
    hintAr: `راجع هذه الخطوة في التصحيح الرسمي (${s.pointsAr}).`,
  }));
  const criteria = toCriteria([
    ...stepCriteria,
    {
      id: 'c_trap',
      labelAr: 'تجنّبت الفخ الشائع الذي يرصده المصحح',
      isTrap: true,
      hintAr: m.examinerTrapAr,
    },
  ]);
  const quickCheck = toQuickCheck(check);
  return {
    id: m.id,
    source: 'model',
    titleAr: m.titleAr,
    badgeAr: m.exerciseType,
    consigneAr: m.consigneAr,
    contextAr: m.contextAr,
    visual: getWorkedModelVisual(m.id),
    modelAnswerAr: m.steps.map((s) => `${s.phaseLabelAr} (${s.pointsAr}):\n${s.contentAr}`).join('\n\n'),
    modelStepsAr: m.steps.map((s) => ({ labelAr: `${s.phaseLabelAr} · ${s.pointsAr}`, contentAr: s.contentAr })),
    criteria,
    quickCheck,
    trapAr: m.examinerTrapAr,
  };
}

function buildPkdPart1ProblemExercise(rule: CoreLoopRule): CoreLoopExercise {
  const part = DIAGNOSTIC_CASE_PKD_PARTS.find((p) => p.id === 'case_pkd_part1');
  if (!part) throw new Error('Unknown active case: case_pkd_part1');

  const contextAr = [
    part.contextSegments.map((s) => s.text).join(''),
    part.noteSegments ? part.noteSegments.map((s) => s.text).join('') : '',
  ]
    .filter((chunk) => chunk.trim().length > 0)
    .join('\n');
  const consigneAr = part.consigneSegments.map((s) => s.text).join('');
  const documentSummaryAr = part.documentTable
    ? [
        `${part.documentTable.titleAr}:`,
        ...part.documentTable.rows.map(
          (row) =>
            `• ${row.criterionAr} — ${part.documentTable?.col2Ar ?? ''}: ${row.healthyAr} | ${part.documentTable?.col3Ar ?? ''}: ${row.affectedAr}`,
        ),
      ].join('\n')
    : undefined;

  const orderedSteps = [...part.planSteps].sort((a, b) => a.order - b.order);
  const stepHints = orderedSteps.map((s) => s.hintAr);

  const criteria = toCriteria([
    {
      id: 'c_intro',
      labelAr: 'قدّمت الوثيقة 1 وعرّفت بالمركب PC1-PC2 ومقارنة السليم والمصاب',
      hintAr: stepHints[0],
    },
    {
      id: 'c_compare',
      labelAr: 'حلّلت المقارنة بالسلسلة السببية: مركب غير عادي ← تدفق ضعيف لـ Ca²⁺ ← نشاط مهم لـ mTOR ← تكاثر خلوي هام',
      hintAr: stepHints[1],
    },
    {
      id: 'c_deduce',
      labelAr: 'استنتجت خلل المركب البروتيني الغشائي PC1-PC2 قبل الانتقال إلى الفرضيات',
      hintAr: stepHints[2],
    },
    {
      id: 'c_trap',
      labelAr: 'اقترحت فرضيتين علميتين جازمتين قابلتين للاختبار (طفرة مورثة PC1 / طفرة مورثة PC2) دون كلمات الشك ولا قفز إلى الحل',
      isTrap: true,
      hintAr: stepHints[3] ?? rule.trapAr,
    },
  ]);

  const modelAnswerAr = part.modelAnswerAr ?? part.starterTemplateAr ?? '';
  const modelStepsAr = orderedSteps.map((s) => ({
    labelAr: `${s.order}. ${s.titleAr}`,
    contentAr: s.hintAr,
  }));

  return {
    id: part.id,
    source: 'active',
    titleAr: part.titleAr,
    badgeAr: `${part.partLabelAr ?? ''} · ${part.unitLabelAr}`.trim(),
    consigneAr,
    contextAr,
    documentSummaryAr,
    visual: getActivePkdPartVisual(part.id),
    modelAnswerAr,
    modelStepsAr,
    criteria,
    quickCheck: {
      kind: 'micro_order',
      orderAr: [
        'قدّم الوثيقة 1 وعرّف بالمركب PC1-PC2 ومقارنة السليم والمصاب.',
        'حلّل المقارنة بالسلسلة السببية: مركب غير عادي ← تدفق ضعيف لـ Ca²⁺ ← نشاط مهم لـ mTOR ← تكاثر خلوي هام.',
        'استنتج خلل المركب الغشائي PC1-PC2 قبل الانتقال إلى الفرضيات.',
        'اقترح فرضيتين جازمتين: طفرة في مورثة PC1 أو طفرة في مورثة PC2.',
      ],
    },
    trapAr: rule.trapAr,
  };
}

function buildMorafikS1E3Exercise(): CoreLoopExercise {
  const subject = MORAFIK_MOCK_SUBJECTS.find((s) => s.id === 'morafik-s1');
  const ex = subject?.exercises.find((e) => e.exerciseNumber === 3);
  if (!ex) throw new Error('Unknown morafik exercise: morafik-s1 ex3');
  const rubric = ex.rubricItems[0];
  const criteria = toCriteria([
    { id: rubric.id, labelAr: rubric.labelAr, hintAr: rubric.modelTextAr },
    {
      id: 'c_trap_morafik',
      labelAr: 'صُغت الفرضية بجملة علمية جازمة دون «ربما / أعتقد» دون قفز إلى الحل',
      isTrap: true,
      hintAr: 'الفرضية تفسير مؤقت قابل للاختبار يُصاغ مباشرة بعد استغلال الوثيقة 1.',
    },
  ]);
  return {
    id: 'morafik-s1-e3',
    source: 'morafik',
    titleAr: ex.titleAr,
    badgeAr: `${ex.unitLabelAr} · ${ex.points} ن`,
    consigneAr: ex.instructionsAr[0] ?? 'اطرح الإشكالية واقترح فرضية.',
    contextAr: ex.contextAr,
    documentSummaryAr: ex.documentsSummaryAr,
    visual: getMorafikExerciseVisual('morafik-s1', 3),
    modelAnswerAr: `${rubric.labelAr}:\n${rubric.modelTextAr}\n\n— الفرضية والإشكالية:\nكيف نفسر اختفاء الرسوبيات القديمة (>50 Ma) شرق الظهرة؟ الفرضية: غاصت هذه الرسوبيات مع الصفيحة المحيطية (نازكا) في منطقة الغوص.`,
    modelStepsAr: [
      { labelAr: 'المقارنة', contentAr: 'التناظر غير تام: الرسوبيات 0–50 Ma متناظرة، أما >50 Ma فتوجد غرباً وتختفي شرقاً عند الخندق.' },
      { labelAr: 'الإشكالية', contentAr: 'كيف نفسر اختفاء الرسوبيات القديمة شرق ظهرة الهادي قرب خندق أمريكا الجنوبية؟' },
      { labelAr: 'الفرضية', contentAr: 'غاصت الرسوبيات القديمة مع الصفيحة المحيطية (نازكا) في منطقة الغوص تحت الصفيحة القارية.' },
    ],
    criteria,
    quickCheck: {
      kind: 'micro_order',
      orderAr: [
        'قارن أعمار الرسوبيات على جانبي الظهرة وبيّن أن التناظر غير تام.',
        'صُغ الإشكالية: كيف نفسر اختفاء رسوبيات >50 Ma شرقاً؟',
        'اقترح فرضية جازمة: غوص الصفيحة المحيطية يسحب الرسوبيات القديمة معه.',
      ],
    },
    trapAr: 'الخلط بين الإشكالية (سؤال كيف/لماذا) والفرضية (جملة خبرية قابلة للاختبار).',
  };
}

function getDrillVisualAndSafe(id: string): ResolvedP0VisualBundle | null {
  return getDailyMicroDrillVisual(id);
}

function buildAviExercise(aviId: string): CoreLoopExercise {
  const item = ANALYSE_VS_INTERPRET_ITEMS.find((x) => x.id === aviId);
  if (!item) throw new Error(`Unknown avi item: ${aviId}`);
  const correctTagAr = item.correctTag === 'analyse' ? 'تحليل' : item.correctTag === 'interpret' ? 'تفسير' : 'استنتاج';
  const criteria = toCriteria([
    {
      id: 'c_tag',
      labelAr: `صنّفت الجملة تصنيفاً صحيحاً: «${correctTagAr}»`,
      hintAr: item.explanationAr,
    },
    {
      id: 'c_trap',
      labelAr: 'تجنّبت الخلط بين القراءة الوصفية والتفسير السببي',
      isTrap: true,
      hintAr: item.trapWarningAr,
    },
  ]);
  return {
    id: item.id,
    source: 'drill',
    titleAr: `${item.unitTagAr} · هل الجملة تحليل أم تفسير؟`,
    badgeAr: item.unitTagAr,
    consigneAr: 'اقرأ الجملة المعروضة ثم صنّفها: تحليل أم تفسير؟ مع تعليل التصنيف.',
    contextAr: `${item.documentContextAr}\n\n«${item.statementAr}»`,
    visual: getDrillVisualAndSafe(item.id),
    modelAnswerAr: `التصنيف الصحيح: ${correctTagAr}.\n${item.explanationAr}\n\nتحذير من الفخ: ${item.trapWarningAr}`,
    criteria,
    quickCheck: { kind: 'native' },
    nativeCheck: {
      kind: 'classify',
      promptAr: 'صنّف الجملة التالية: هل هي تحليل أم تفسير أم استنتاج؟',
      optionsAr: ['تحليل', 'تفسير', 'استنتاج'],
      correctAr: correctTagAr,
      explainAr: `${item.explanationAr}\n\nفخ شائع: ${item.trapWarningAr}`,
    },
    trapAr: item.trapWarningAr,
  };
}

function buildHypExercise(hypId: string): CoreLoopExercise {
  const item = HYPOTHESIS_VALIDATION_CASES.find((x) => x.id === hypId);
  if (!item) throw new Error(`Unknown hypothesis case: ${hypId}`);
  const correctHyp = item.hypotheses.find((h) => h.id === item.correctHypothesisId);
  const criteria = toCriteria([
    {
      id: 'c_hyp',
      labelAr: `اخترت الفرضية الصحيحة: «${correctHyp?.labelAr ?? ''}»`,
      hintAr: 'قارن النتيجة التجريبية بالفرضيتين قبل الاختيار.',
    },
    {
      id: 'c_justify',
      labelAr: 'بنيت التعليل على دليل تجريبي صريح من الوثيقة (لا على كلام عام)',
      hintAr: 'أعد صياغة التعليل باستعمال المعطيات الرقمية للوثيقة.',
    },
    {
      id: 'c_trap',
      labelAr: 'صادقت على الفرضية الصحيحة صراحةً ونفيت الخاطئة',
      isTrap: true,
      hintAr: 'جملة المصادقة شرط أساسي للعلامة الكاملة: «تؤكد صحة الفرضية … وتنفي …».',
    },
  ]);
  return {
    id: item.id,
    source: 'drill',
    titleAr: item.titleAr,
    badgeAr: item.unitTagAr,
    consigneAr: 'اقرأ النتيجة التجريبية ثم اختر الفرضية الصحيحة وعلّل اختيارك بالدليل، ثم صادق صراحةً.',
    contextAr: `${item.documentContextAr}\n\n${item.experimentalResultAr}`,
    visual: getDrillVisualAndSafe(item.id),
    modelAnswerAr: item.officialModelAnswerAr,
    criteria,
    quickCheck: { kind: 'native' },
    nativeCheck: {
      kind: 'hypothesis',
      promptAr: 'اختر الفرضية التي تصادق عليها النتيجة التجريبية، ثم اختر التعليل الصحيح:',
      hypothesesAr: item.hypotheses.map((h) => ({ id: h.id, labelAr: h.labelAr })),
      justificationsAr: item.justificationOptions.map((j) => ({ id: j.id, textAr: j.textAr, isCorrect: j.isCorrect })),
      correctHypothesisId: item.correctHypothesisId,
      explainAr: item.officialModelAnswerAr,
    },
    trapAr: 'الاكتفاء بذكر النتيجة دون جملة المصادقة الصريحة على الفرضية الصحيحة ونفي الخاطئة.',
  };
}

/* ============================================================================
 * 4. THE 8 SKILLS (real IDs, zero duplicate exercise across skills)
 * ========================================================================== */

export function buildCoreLoopSkills(): CoreLoopSkill[] {
  const analyseRule = buildVerbRule('verb-12-analyser');
  const compareRule = buildVerbRule('verb-13-comparer');
  const interpretRule = buildVerbRule('verb-17-interpreter');
  const deduceRule = buildVerbRule('verb-19-extraire-deduire');
  const problemRule = buildVerbRule('verb-22-probleme-scientifique');
  const hypothesisRule = buildVerbRule('verb-23-hypothese');
  const validateRule = buildVerbRule('verb-24-valider-hypothese');
  const approachRule = buildBlueprintRule();

  return [
    {
      order: 1,
      id: 'analyse',
      titleAr: 'حلّل',
      shortLabelAr: 'حلّل',
      verbFr: 'Analyser',
      rule: analyseRule,
      exercises: [
        buildLabExercise('lab_analyse_rifampicine', analyseRule, {
          order: [
            'أعرّف الوثيقة وأحدّد المتغيرين (نسبة دمج اليوريدين بدلالة تركيز الريفاميسين).',
            'أصف التغير الكمي بالأرقام: 100% عند 0 ← 45% عند 2 ← 5% عند 8 µg/mL.',
            'أستنتج أن الريفاميسين يثبّط دمج اليوريدين (الاستنساخ) دون تفسير آلي.',
          ],
        }),
        buildLabExercise('lab_analyse_enzyme_vmax', analyseRule, {
          order: [
            'أعرّف الوثيقة: السرعة الابتدائية Vi بدلالة تركيز الركيزة [S].',
            'أميّز مرحلتين بالأرقام: تزايد Vi حتى 80 عند 25 mmol/L ثم ثباتها حتى 60 mmol/L.',
            'أستنتج وجود سرعة أعظمية ثابتة Vmax دون تفسير.',
          ],
        }),
        buildCaseExercise('case-u1-ricine', {
          order: [
            'أقارن دمج اليوريدين المشع (ثابت 100%) بدمج اللوسين المشع (يتناقص حتى ينعدم).',
            'أستنتج أن الريسين يثبّط الترجمة ولا يؤثر على الاستنساخ.',
            'أربط تأثيره على ARNr 28S بتوقف تركيب البروتينات.',
          ],
        }),
        buildCaseExercise('case-silver-u5-ddt', {
          order: [
            'أصف تسجيل كمون العمل: بقاء الكمون قرب +25 mV في وجود DDT بدل العودة إلى −70 mV.',
            'أستغل نتائج Patch-Clamp: تيار K⁺ طبيعي بينما تيار Na⁺ الداخلي مستمر.',
            'أستنتج أن DDT يمنع انغلاق قنوات Na⁺ الفولطية.',
          ],
        }),
        buildAviExercise('avi-1'),
      ],
    },
    {
      order: 2,
      id: 'interpret',
      titleAr: 'فسّر',
      shortLabelAr: 'فسّر',
      verbFr: 'Interpréter',
      rule: interpretRule,
      exercises: [
        buildLabExercise('lab_interpret_phi', interpretRule, {
          items: [
            'pH الوسط (7) أكبر من pHi الغلوتاميك (3.2).',
            'يسلك الحمض الأميني سلوك حمض فيفقد بروتون H⁺.',
            'تتأين الوظيفة الكربوكسيلية إلى COO⁻ فتصبح الشحنة الإجمالية سالبة.',
            'ينجذب نحو القطب الموجب (+) فتهاجر البقعة.',
          ],
          distractors: [
            'الغلوتاميك ينجذب نحو القطب السالب لأن شحنته موجبة في pH = 7.',
            'فسّرت الهجرة بكتلة الجزيء بدل شحنته الكهربائية.',
            'وصفت اتجاه الهجرة دون أي رابط سببي.',
          ],
        }),
        buildLabExercise('lab_interpret_anfinsen', interpretRule, {
          items: [
            'β-مركبتوإيثانول يكسر الجسور ثنائية الكبريت (S-S).',
            'اليوريا تعيق الروابط الضعيفة والانطواء.',
            'فقدان البنية الثالثية الوظيفية يجعل الموقع الفعّال غير قادر على الربط بالركيزة.',
            'ينعدم النشاط الإنزيمي (من 100% إلى 0%).',
          ],
          distractors: [
            'اليوريا هي التي تكسر الجسور ثنائية الكبريت مباشرة.',
            'β-مركبتوإيثانول يعيق الروابط الكارهة للماء وحدها.',
            'اكتفيت بوصف انعدام النشاط دون ربطه بفقدان البنية الفراغية.',
          ],
        }),
        buildCaseExercise('case-u2-slos', {
          items: [
            'الطفرة الاستبدال W151X تُنشئ رامزة توقف مبكرة UGA في الموقع 151.',
            'ينتج بروتين قصير (150 حمضاً بدل 475) يفتقد روابط البنية الفراغية.',
            'إنزيم 7-DHCR يصبح غير وظيفي فيعجز عن تحويل 7-DHC إلى كولسترول.',
            'النظام الغذائي الغني بالكولسترول يرفع الكولسترول ويقلص 7-DHC بالتثبيط الرجعي.',
          ],
          distractors: [
            'اكتفيت بوصف النمط الظاهري (متلازمة SLO) دون تفسيره بالطفرة والبروتين.',
            'قلت إن الطفرة تُنشئ رامزة توقف في الموقع 150 بينما هي في أعلى الرامزة 151.',
            'لم أذكر البروتين الناقص ودوره في تحويل 7-DHC.',
          ],
        }),
        buildCaseExercise('case-silver-u3-xpa', {
          items: [
            'ثنائيات التايمين T=T تتناقص عند السليم (0.1% ← 0.02%) وتبقى ثابتة عند المصاب.',
            'طفرة مورثة XPA: حذف G في الرامزة 72 تسبب رامزة توقف في الموقع 80.',
            'ينتج إنزيم XPA مبتور (79 حمضاً بدل 215) فاقد للبنية الفراغية للموقع الفعال.',
            'عجز الإصلاح يفسر تراكم T=T وظهور سرطان الجلد.',
          ],
          distractors: [
            'اكتفيت بالمقارنة الرقمية بين المريض والسليم دون تفسير سبب المرض.',
            'قلت إن الطفرة حذف G في الرامزة 80 بينما الحذف في الرامزة 72.',
            'فسّرت المرض بالتعرض للأشعة فوق البنفسجية فقط دون ربطه بطفرة XPA.',
          ],
        }),
        buildAviExercise('avi-2'),
      ],
    },
    {
      order: 3,
      id: 'compare',
      titleAr: 'قارن',
      shortLabelAr: 'قارن',
      verbFr: 'Comparer',
      rule: compareRule,
      exercises: [
        buildCaseExercise('case-u2-hba-hbs', {
          order: [
            'أستعمل جدول مقارنة بين الأليلات الثلاثة (الصامت، خارج الروابط، HbS).',
            'أربط استبدال Glu6 (محب للماء) بـ Val6 (كاره للماء) بخلق منطقة كارهة للماء.',
            'أفسّر تبلور HbS إلى ألياف صلبة وتشوّه الكريات الحمراء.',
          ],
        }),
        buildCaseExercise('case-d3-struct-peridotite-subduction', {
          order: [
            'أقارن شرط الانصهار في الظهرة (انخفاض الضغط ~1300°C) بالغوص (ارتفاع الضغط + الإماهة).',
            'أستنتج أن البرنس لا ينصهر إلا بوجود الماء (تقاطع الجيوترم مع SOLIDUS المميّه).',
            'أفسّر تحول الصخور الغائصة (شيست أخضر/أزرق ← إكلوجيت) وتحرير الماء.',
          ],
        }),
        buildCaseExercise('case-silver-u5-succinylcholine', {
          items: [
            'تماثل بنيوي: السكسينيل كولين يشبه جزيئَي ACh ويرتبط بنفس المستقبلات القنوية.',
            'الاختلاف: ACh يفككه إنزيم AChE خلال 5 ms بينما السكسينيل كولين ببطء (10 دقائق).',
            'النتيجة: ثبات الدواء على المستقبلات يمنع كمونات العمل فيسترخي العضل مؤقتاً.',
          ],
          distractors: [
            'سردت خصائص ACh وحده دون ذكر وجه الاختلاف مع السكسينيل كولين.',
            'قلت إن السكسينيل كولين يفككه AChE خلال 5 ms مثل ACh تماماً.',
            'لم أربط بطء التفكيك باستمرار التنبيه واسترخاء العضل.',
          ],
        }),
        buildModelExercise('model-ex2-morphine', {
          order: [
            'أستغل حالة الشاهد: دخول Ca²⁺ ← إطراح مادة P ← تواترات عالية لكمونات العمل.',
            'أقارن بحالة حقن المورفين: انخفاض تدفق Ca²⁺ وانخفاض إطراح المادة P وتواتر الكمونات.',
            'أفسّر الآلية: المورفين يشبه الإنكيفالين فيثبط قنوات Ca²⁺ الفولطية قبل مشبكياً.',
          ],
        }),
      ],
    },
    {
      order: 4,
      id: 'deduce',
      titleAr: 'استنتج',
      shortLabelAr: 'استنتج',
      verbFr: 'Extraire / Déduire',
      rule: deduceRule,
      exercises: [
        buildLabExercise('lab_deduce_pulse_chase', deduceRule, {
          items: [
            'أبدأ بعبارة: «نستنتج أن…».',
            'لا أذكر الأرقام التجريبية (92%، 15%…) داخل الاستنتاج.',
            'الـ ARNm يُركّب في النواة (الاستنساخ).',
            'ثم ينتقل إلى الهيولى نحو مقر تركيب البروتين (الترجمة).',
          ],
          distractors: [
            'أعدت سرد النسب التجريبية (92% ثم 15%) داخل جملة الاستنتاج.',
            'استنتجت أن البروتين يُركّب في النواة وأن ARNm ينتقل إلى الهيولى دون تمييز.',
            'استعملت «ربما ينتقل…» بدل صيغة الاستنتاج الجازمة.',
          ],
        }),
        buildLabExercise('lab_deduce_antibody', deduceRule, {
          items: [
            'أبدأ بعبارة: «نستنتج أن…».',
            'لا أذكر أرقام الحفر (1، 2، 3) داخل الاستنتاج.',
            'الأجسام المضادة ذات نوعية/تخصص وظيفي.',
            'ترتبط فقط بالمستضد النوعي الذي حرّض على إنتاجها (قوس ترسيب واحد).',
          ],
          distractors: [
            'وصفت أقواس الترسيب حفرةً بحفرة داخل الاستنتاج.',
            'قلت إن الأجسام المضادة ترتبط بكل المستضدات الموجودة في المصل.',
            'لم أربط نوعية الارتباط بالاستجابة المناعية النوعية.',
          ],
        }),
        buildCaseExercise('case-u3-cox', {
          items: [
            'الإيبوبروفان يثبّط COX-1 و COX-2 بشدة.',
            'السلكوكزيب يثبّط COX-2 فقط ويحفظ COX-1.',
            'الاستنتاج: السلكوكزيب مثبّط تنافسي انتقائي يحمي مخاطية المعدة.',
            'التفسير: Val523 (صغير) في COX-2 يسمح بدخول الدواء بينما Ile523 (ضخم) يمنعه في COX-1.',
          ],
          distractors: [
            'استنتجت أن الإيبوبروفان أكثر انتقائية من السلكوكزيب.',
            'أعدت سرد أرقام نسب التثبيط فقط دون صياغة استنتاج.',
            'فسّرت الانتقائية بتركيز الدواء في الدم بدل اختلاف الموقع الفعّال (Ile/Val 523).',
          ],
        }),
        buildAviExercise('avi-3'),
      ],
    },
    {
      order: 5,
      id: 'problem',
      titleAr: 'صياغة مشكل علمي',
      shortLabelAr: 'مشكل علمي',
      verbFr: 'Formuler un problème scientifique',
      rule: problemRule,
      exercises: [
        buildPkdPart1ProblemExercise(problemRule),
        buildMorafikS1E3Exercise(),
      ],
    },
    {
      order: 6,
      id: 'hypothesis',
      titleAr: 'اقترح فرضية',
      shortLabelAr: 'فرضية',
      verbFr: 'Proposer une hypothèse',
      rule: hypothesisRule,
      exercises: [
        buildLabExercise('lab_hypo_ricin', hypothesisRule, {
          items: [
            'صياغة خبرية علمية جازمة دون «ربما / أعتقد».',
            'أنجز استغلال الوثيقة 1 قبل صياغة الفرضية (الـ ARNm طبيعي والبروتين ناقص).',
            'الفرضية متوافقة مع المعطيات: استهداف مرحلة الترجمة لا الاستنساخ.',
            'آلية قابلة للاختبار التجريبي (تثبيط الريبوزوم أو منع تنشيط/ارتباط ARNt).',
          ],
          distractors: [
            'صُغت الفرضية بصيغة «ربما يثبّط الريسين الاستنساخ» دون دليل.',
            'اقترحت فرضية تثبّط الاستنساخ رغم أن نسبة ARNm طبيعية (100%).',
            'اكتفيت بوصف النتائج دون صياغة فرضية تفسيرية.',
          ],
        }),
        buildLabExercise('lab_hypo_synapse', hypothesisRule, {
          items: [
            'صياغة خبرية علمية جازمة دون تردد.',
            'المعطيات: تحرير ACh طبيعي (100%) بينما PPSE = 0 mV.',
            'استهداف مؤكد بعد مشبكي: مستقبلات ACh أو القنوات المبوبة كيميائياً لـ Na⁺.',
            'تحديد الأثر الواضح القابل للاختبار (منع توليد PPSE).',
          ],
          distractors: [
            'صُغت الفرضية بصيغة استفهامية بدل جملة خبرية جازمة.',
            'افترضت أن الخلل في تحرير المبلّغ العصبي ACh قبل المشبك رغم أن التحرير طبيعي.',
            'فرضية عامة غير قابلة للاختبار: «السم يؤثر على الأعصاب».',
          ],
        }),
        buildCaseExercise('case-silver-u1-rifamycine', {
          items: [
            'الفرضية 1: تثبيط الاستنساخ (نشاط ARN بوليميراز).',
            'الفرضية 2: تثبيط تنشيط الأحماض الأمينية.',
            'الفرضية 3: تثبيط عمل الريبوزوم (الترجمة).',
            'الفرضيات واحدة منها صحيحة والبقية قابلة للاستبعاد بالدليل التجريبي.',
          ],
          distractors: [
            'اكتفيت بفرضية واحدة بدل اقتراح فرضيات متعددة قابلة للاستبعاد.',
            'صُغت الفرضيات بجمل وصفية للنتائج لا بتفسيرات مؤقتة.',
            'قلت إن الفرضيتين صحيحتان معاً دون دليل تجريبي.',
          ],
        }),
        buildCaseExercise('case-u1-progeria', {
          items: [
            'تفسير المؤقت: تغير بنية بروتين اللامين A (البروجيرين) بسبب الطفرة.',
            'فقدان البروتين قدرته الطبيعية على تنظيم الغلاف النووي.',
            'ينتج عن ذلك تشوّه النواة وشيخوخة مبكرة.',
            'الفرضية قابلة للاختبار التجريبي (مقارنة البروتين السليم والطافر).',
          ],
          distractors: [
            'افترضت أن الشيخوخة المبكرة سببها عدوى فيروسية عابرة.',
            'قلت «أعتقد أن النواة تظهر بشكل غير طبيعي» دون توضيح الآلية الجزيئية.',
            'لم أربط الطفرة في مورثة اللامين A بفقدان وظيفة البروتين.',
          ],
        }),
      ],
    },
    {
      order: 7,
      id: 'validate',
      titleAr: 'المصادقة على الفرضية',
      shortLabelAr: 'المصادقة',
      verbFr: 'Valider les hypothèses',
      rule: validateRule,
      exercises: [
        buildHypExercise('hyp-ricine'),
        buildHypExercise('hyp-inhibitor'),
        buildCaseExercise('case-u4-ccr5-vih', {
          items: [
            'الفرضية الأولى: المقاومة قد تعود لطفرة في المستقبل CD4.',
            'الوثيقة 1: دخول VIH يتطلب CD4 و CCR5 معاً.',
            'الوثيقة 2: الأليل B الطافر يعطي CCR5 قصيراً مشوّه البنية الفراغية.',
            'النتيجة: تنفي فرضية CD4 وتصادق على أن طفرة CCR5 هي سبب المقاومة.',
          ],
          distractors: [
            'صادقت على فرضية CD4 رغم أن الوثيقة 1 تُظهر أن CD4 وحده غير كافٍ للدخول.',
            'لم أنفِ الفرضية الخاطئة صراحةً واكتفيت بذكر النتيجة.',
            'فسّرت المقاومة بمناعة مكتسبة دون أي استغلال للمعطيات الوراثية.',
          ],
        }),
        buildModelExercise('model-ex3-cftr', {
          order: [
            'الوثيقة 1: غياب بروتين CFTR عن الغشاء ← توقف خروج Cl⁻ ← مخاط كثيف.',
            'الوثيقة 2: حذف CTT في الرامزة 508 ← حذف Phe508.',
            'الربط: تشوّه البنية الفراغية ← تفكيك البروتين قبل بلوغ الغشاء ← مصادقة على الفرضية.',
            'المخطط: سلسلة سبب–نتيجة مرقّمة من المورثة إلى النمط الظاهري.',
          ],
        }),
      ],
    },
    {
      order: 8,
      id: 'approach',
      titleAr: 'مهمة مركّبة / مسعى علمي',
      shortLabelAr: 'مسعى علمي',
      verbFr: 'Démarche scientifique',
      rule: approachRule,
      exercises: [
        buildModelExercise('model-ex3-photo-dcmu', {
          order: [
            'الوثيقة 1: توقف انطلاق O₂ فوراً بعد DCMU رغم الإضاءة.',
            'الوثيقة 2: ارتفاع APG وتناقص RuDP وتوقف دمج CO₂.',
            'التركيب: قطع نقل الإلكترونات ← غياب ATP وNADPH ← توقف حلقة كالفن.',
            'المخطط: ازدواج بين المرحلة الكيموضوئية والكيموحيوية.',
          ],
        }),
        buildModelExercise('model-ex2-geology-andes', {
          order: [
            'البؤر الزلزالية تتوزع وفق مستوى بينيوف مائل يتعمق شرقاً حتى 700 كم.',
            'الاستنتاج: غوص ليتوسفير صفيحة نازكا المحيطي تحت الصفيحة القارية.',
            'مخطط (P, T): الجيوترم يقطع SOLIDUS المميّه فقط ← الإماهة شرط الانصهار.',
            'التركيب: تحولات HP/BT تحرر الماء فينصهر البرنس وينتج ماغما أنديزيتية انفجارية.',
          ],
        }),
      ],
    },
  ];
}

/* ============================================================================
 * 5. PROGRESS PERSISTENCE (localStorage — safe for SSR/build)
 * ========================================================================== */

export interface CoreLoopProgress {
  /** Skill IDs whose status is «مُتقنة». */
  masteredSkillIds: string[];
  /** Per-exercise last score (0..100). */
  lastScoreByExerciseId: Record<string, number>;
  /** Per-skill last visited exercise index. */
  lastExerciseIndexBySkill: Record<string, number>;
}

const EMPTY_PROGRESS: CoreLoopProgress = {
  masteredSkillIds: [],
  lastScoreByExerciseId: {},
  lastExerciseIndexBySkill: {},
};

export function loadCoreLoopProgress(): CoreLoopProgress {
  try {
    if (typeof window === 'undefined') return EMPTY_PROGRESS;
    const raw = window.localStorage.getItem(CORE_LOOP_STORAGE_KEY);
    if (!raw) return EMPTY_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<CoreLoopProgress>;
    return {
      masteredSkillIds: Array.isArray(parsed.masteredSkillIds)
        ? parsed.masteredSkillIds.filter((x): x is string => typeof x === 'string')
        : [],
      lastScoreByExerciseId:
        parsed.lastScoreByExerciseId && typeof parsed.lastScoreByExerciseId === 'object'
          ? parsed.lastScoreByExerciseId
          : {},
      lastExerciseIndexBySkill:
        parsed.lastExerciseIndexBySkill && typeof parsed.lastExerciseIndexBySkill === 'object'
          ? parsed.lastExerciseIndexBySkill
          : {},
    };
  } catch {
    return EMPTY_PROGRESS;
  }
}

export function saveCoreLoopProgress(progress: CoreLoopProgress): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(CORE_LOOP_STORAGE_KEY, JSON.stringify(progress));
    window.dispatchEvent(new Event(CORE_LOOP_PROGRESS_EVENT));
  } catch {
    /* quota / private mode — silently ignore */
  }
}

/** A skill counts as mastered when at least one exercise reaches 75% with the trap criterion ticked. */
export const CORE_LOOP_MASTERY_SCORE = 75;

export function loadMasteredSkillCount(): number {
  return loadCoreLoopProgress().masteredSkillIds.length;
}

export const CORE_LOOP_TOTAL_SKILLS = 8;

export interface CoreLoopEvaluation {
  total: number;
  tickedCount: number;
  score: number;
  trapOk: boolean;
  mastered: boolean;
}

/**
 * Pure scoring helper shared by the correction UI and the unit tests.
 * Mastery requires BOTH score >= 75% AND the « فخ » criterion ticked.
 */
export function evaluateCoreLoopCriteria(
  criteria: readonly CoreLoopCriterion[],
  ticks: Readonly<Record<string, boolean>>,
): CoreLoopEvaluation {
  const total = criteria.length;
  const tickedCount = criteria.filter((c) => Boolean(ticks[c.id])).length;
  const score = total === 0 ? 0 : Math.round((tickedCount / total) * 100);
  const trapCriterion = criteria.find((c) => c.isTrap);
  const trapOk = trapCriterion ? Boolean(ticks[trapCriterion.id]) : true;
  const mastered = score >= CORE_LOOP_MASTERY_SCORE && trapOk;
  return { total, tickedCount, score, trapOk, mastered };
}
