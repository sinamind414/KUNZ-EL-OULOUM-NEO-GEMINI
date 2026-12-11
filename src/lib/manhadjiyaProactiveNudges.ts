// src/lib/manhadjiyaProactiveNudges.ts
// Pure proactive contextual nudge detector and guided Action Bar scaffold builder
// for Capitaine Kunz inside ManhadjiyaView. Detects live methodological omissions
// as the student analyzes a text (e.g. jumping straight into analysis without
// decomposing action verbs, omitting numerical values, or missing interpretation)
// and provides 1-tap structured Arabic ONEC templates.

export type CaptainQuickActionId =
  | 'decompose_verb'
  | 'extract_numbers'
  | 'interpret_results'
  | 'scientific_conclusion';

export type MethodoBubbleActionId =
  | 'extract_data'
  | 'decompose_instructions'
  | 'scientific_conclusion';

export type MethodoSequenceStageId =
  | 'decompose'
  | 'analysis'
  | 'interpretation'
  | 'conclusion';

export type SequenceViolationId =
  | 'interpretation_before_analysis'
  | 'interpretation_before_decomposing';

export interface SequenceStageStatus {
  id: MethodoSequenceStageId;
  labelAr: string;
  status: 'done' | 'skipped_alert' | 'pending';
}

export interface StudentActionSequenceReport {
  stages: SequenceStageStatus[];
  detectedOrder: MethodoSequenceStageId[];
  sequenceViolation: SequenceViolationId | null;
  nudgeHeadlineAr: string | null;
}

export interface GuidedMethodoStepAssistance {
  actionId: MethodoBubbleActionId;
  badgeAr: string;
  headlineAr: string;
  goldenRuleAr: string;
  stepsAr: string[];
  targetKeywordsAr: string[];
  scaffoldSnippetAr: string;
  applyButtonLabelAr: string;
  draftActionId: CaptainQuickActionId;
}

export type ProactiveNudgeId =
  | 'ready_to_start'
  | 'interpretation_before_analysis'
  | 'interpretation_before_decomposing'
  | 'started_without_decomposing'
  | 'missing_numbers_live'
  | 'missing_explanation_live'
  | 'missing_conclusion_live'
  | 'draft_well_structured';

export interface ProactiveMethodoNudge {
  id: ProactiveNudgeId;
  tone: 'tip' | 'trap' | 'success';
  labelAr: string;
  messageAr: string;
  officialRuleAr?: string;
  recommendedActionId?: CaptainQuickActionId;
  recommendedBubbleActionId?: MethodoBubbleActionId;
  suggestDecomposerTool: boolean;
  showReviewActionVerbBtn?: boolean;
  sequenceReport?: StudentActionSequenceReport;
}

export interface ActionVerbMethodoHint {
  verbAr: string;
  titleAr: string;
  goldenRuleAr: string;
  stepsAr: string[];
  trapToAvoidAr: string;
}

export interface CaptainQuickActionTemplate {
  id: CaptainQuickActionId;
  labelAr: string;
  shortHintAr: string;
}

export interface MethodoBubbleActionItem {
  id: MethodoBubbleActionId;
  labelAr: string;
  shortHintAr: string;
  draftActionId: CaptainQuickActionId;
}

export const CAPTAIN_ACTION_BAR_ITEMS: readonly CaptainQuickActionTemplate[] = [
  {
    id: 'decompose_verb',
    labelAr: 'تحليل الفعل الإجرائي',
    shortHintAr: 'تحديد الفعل الأدائي والمطلوب منهجياً قبل التحرير',
  },
  {
    id: 'extract_numbers',
    labelAr: 'استخراج القيم العددية',
    shortHintAr: 'إدراج قالب قراءة المعطيات بالأرقام والوحدات',
  },
  {
    id: 'interpret_results',
    labelAr: 'تفسير النتائج',
    shortHintAr: 'إدراج رابط التفسير الجزيئي والاستنتاج المنطقي',
  },
] as const;

export const METHODO_BUBBLE_ACTION_BAR_ITEMS: readonly MethodoBubbleActionItem[] = [
  {
    id: 'decompose_instructions',
    labelAr: 'تفكيك التعليمات',
    shortHintAr: 'تفكيك الفعل الإجرائي وتحديد حدود المطلوب وفق سلم ONEC',
    draftActionId: 'decompose_verb',
  },
  {
    id: 'extract_data',
    labelAr: 'استخراج المعطيات',
    shortHintAr: 'تنظيم ملاحظات الوثيقة بالقيم العددية والوحدات والشروط التجريبية',
    draftActionId: 'extract_numbers',
  },
  {
    id: 'scientific_conclusion',
    labelAr: 'الاستنتاج العلمي',
    shortHintAr: 'صياغة الاستنتاج المباشر أو المصادقة على الفرضية برابط منطقي',
    draftActionId: 'scientific_conclusion',
  },
] as const;

/**
 * Extracts the primary ONEC action verb from an Arabic BAC SVT consigne.
 */
export function extractPrimaryActionVerbAr(consigneTextAr: string): string {
  const c = consigneTextAr.trim();
  const candidates: Array<{ pattern: RegExp; verbAr: string }> = [
    { pattern: /حلّل|حلل/i, verbAr: 'حلّل' },
    { pattern: /قارن/i, verbAr: 'قارن' },
    { pattern: /فسّر|فسر/i, verbAr: 'فسّر' },
    { pattern: /اشرح/i, verbAr: 'اشرح' },
    { pattern: /صادق/i, verbAr: 'صادق على الفرضية' },
    { pattern: /استغل/i, verbAr: 'استغلّ الوثيقة' },
    { pattern: /استنتج/i, verbAr: 'استنتج' },
    { pattern: /استدل/i, verbAr: 'استدلّ علمياً' },
    { pattern: /بيّن|بين/i, verbAr: 'بيّن' },
    { pattern: /وضّح|وضح/i, verbAr: 'وضّح' },
    { pattern: /ناقش/i, verbAr: 'ناقش' },
  ];
  for (const item of candidates) {
    if (item.pattern.test(c)) return item.verbAr;
  }
  return 'استغلّ الوثيقة';
}

const DECOMPOSE_STAGE_REGEX =
  /(الفعل الإجرائي|المطلوب في التعليمة|تمثّل الوثيقة|تمثل الوثيقة|يمثّل المنحنى|يمثل المنحنى|توضح الوثيقة|يمثل الجدول|تمثل النتائج)/;

const ANALYSIS_STAGE_REGEX =
  /(نلاحظ|يلاحظ|القيم العددية|ارتفاع|انخفاض|تزايد|تناقص|ثبات|انعدام|تغيّر|تغير|يرتفع|ينخفض|[0-9٠-٩]+)/;

const INTERPRETATION_STAGE_REGEX =
  /(?:^|\s)(لأن|لأنه|لأنها|لانه|لانها|بسبب|يعود إلى|يعود الى|يرجع إلى|يرجع الى|يفسّر|يُفسّر|يفسر|ويُفسّر|ويفسّر|ويفسر|نتيجة لـ|دليل على أن|يدل على أن|بفعل تثبيط|بفعل ارتباط)/;

const CONCLUSION_STAGE_REGEX =
  /(ومنه|إذن|اذن|بالتالي|مما يدل|مما يثبت|نستنتج|الاستنتاج|نصادق|تصادق|وعليه)/;

/**
 * Detects whether the student began writing causal interpretation ("لأن / بسبب /
 * يُفسّر / يعود إلى...") BEFORE presenting observational data analysis.
 */
export function detectInterpretationBeforeAnalysis(draftText: string): boolean {
  const text = draftText.trim();
  if (text.length < 8) return false;

  const explainMatch = INTERPRETATION_STAGE_REGEX.exec(text);
  if (!explainMatch) return false;

  const analysisRegex =
    /(تمثّل الوثيقة|تمثل الوثيقة|يمثّل المنحنى|يمثل المنحنى|نلاحظ|يلاحظ|توضح الوثيقة|القيم العددية|ارتفاع|انخفاض|تزايد|تناقص|ثبات|انعدام|تغيّر|تغير|[0-9٠-٩]+)/;
  const analysisMatch = analysisRegex.exec(text);
  if (!analysisMatch) return true;

  // Explanation appeared strictly before any observational/numerical analysis cue
  return explainMatch.index < analysisMatch.index;
}

/**
 * Returns true when the consigne asks strictly for interpretation/justification
 * ("فسّر / علّل / برّر" or `chk_interpret`) without requesting analysis, comparison,
 * or a complex synthesis/validation task — per ONEC rules, pure "فسّر" does NOT
 * require a final conclusion ("ومنه نستنتج").
 */
export function isPureInterpretConsigne(consigneTextAr?: string, taskTypeId?: string): boolean {
  const combined = `${consigneTextAr ?? ''} ${taskTypeId ?? ''}`.trim();
  if (!combined) return false;
  return (
    /(?:فسّر|فسر|علّل|علل|برّر|برر|chk_interpret)/i.test(combined) &&
    !/(?:حلّل|حلل|قارن|مقارنة|صادق|استنتج|استدل|اشرح|بيّن|بين|وضّح|وضح|chk_analyse|chk_compare|chk_complex_validate|chk_hypothesis)/i.test(
      combined,
    )
  );
}

/**
 * Text-sequence monitor that tracks the chronological order of the student's
 * methodological actions (Decompose -> Analysis -> Interpretation -> Conclusion)
 * and flags out-of-order jumps into Interpretation before finishing Analysis
 * or Instruction Decomposition.
 */
export function analyzeStudentActionSequence(params: {
  draftText: string;
  hasDecomposedConsigne: boolean;
  consigneTextAr?: string;
  taskTypeId?: string;
}): StudentActionSequenceReport {
  const text = params.draftText.trim();
  const isPureInterpret = isPureInterpretConsigne(params.consigneTextAr, params.taskTypeId);

  const decomposeMatch = DECOMPOSE_STAGE_REGEX.exec(text);
  const analysisMatch = ANALYSIS_STAGE_REGEX.exec(text);
  const interpretMatch = INTERPRETATION_STAGE_REGEX.exec(text);
  const conclusionMatch = CONCLUSION_STAGE_REGEX.exec(text);

  const hasDecomposed = params.hasDecomposedConsigne || Boolean(decomposeMatch);
  const hasAnalysis = Boolean(analysisMatch);
  const hasInterpretation = Boolean(interpretMatch);
  const hasConclusion = Boolean(conclusionMatch);

  const positions: Array<{ id: MethodoSequenceStageId; index: number }> = [];
  if (params.hasDecomposedConsigne) {
    positions.push({ id: 'decompose', index: -1 });
  } else if (decomposeMatch) {
    positions.push({ id: 'decompose', index: decomposeMatch.index });
  }
  if (analysisMatch) positions.push({ id: 'analysis', index: analysisMatch.index });
  if (interpretMatch) positions.push({ id: 'interpretation', index: interpretMatch.index });
  if (conclusionMatch && !isPureInterpret) {
    positions.push({ id: 'conclusion', index: conclusionMatch.index });
  }

  positions.sort((a, b) => a.index - b.index);
  const detectedOrder = positions.map((p) => p.id);

  let sequenceViolation: SequenceViolationId | null = null;
  let nudgeHeadlineAr: string | null = null;

  if (detectInterpretationBeforeAnalysis(text)) {
    sequenceViolation = 'interpretation_before_analysis';
    nudgeHeadlineAr = 'تنبيه تسلسل المنهجية: بدأتَ في التفسير قبل إنهاء التحليل!';
  } else if (hasInterpretation && !hasDecomposed) {
    sequenceViolation = 'interpretation_before_decomposing';
    nudgeHeadlineAr =
      'تنبيه تسلسل المنهجية: انتقلتَ للتفسير قبل إنهاء «تفكيك التعليمات» وتعريف الوثيقة!';
  }

  const stages: SequenceStageStatus[] = [
    {
      id: 'decompose',
      labelAr: '1. تفكيك التعليمات',
      status: hasDecomposed
        ? 'done'
        : sequenceViolation === 'interpretation_before_decomposing'
          ? 'skipped_alert'
          : 'pending',
    },
    {
      id: 'analysis',
      labelAr: '2. التحليل والمعطيات',
      status:
        sequenceViolation === 'interpretation_before_analysis'
          ? 'skipped_alert'
          : hasAnalysis
            ? 'done'
            : 'pending',
    },
    {
      id: 'interpretation',
      labelAr: '3. التفسير',
      status: hasInterpretation ? 'done' : 'pending',
    },
  ];

  if (!isPureInterpret) {
    stages.push({
      id: 'conclusion',
      labelAr: '4. الاستنتاج العلمي',
      status: hasConclusion ? 'done' : 'pending',
    });
  }

  return {
    stages,
    detectedOrder,
    sequenceViolation,
    nudgeHeadlineAr,
  };
}

/**
 * Builds step-specific, exercise-aware ONEC methodology assistance when the
 * student clicks one of the 3 Action Bar buttons inside Capitaine's bubble.
 */
export function buildGuidedStepAssistance(params: {
  actionId: MethodoBubbleActionId;
  consigneTextAr: string;
  presetTitleAr?: string;
  expectedKeywordsAr?: string[];
}): GuidedMethodoStepAssistance {
  const primaryVerbAr = extractPrimaryActionVerbAr(params.consigneTextAr);
  const keywords = (params.expectedKeywordsAr ?? []).slice(0, 3);

  if (params.actionId === 'decompose_instructions') {
    return {
      actionId: 'decompose_instructions',
      badgeAr: 'مساعدة كوتش سينا الموجهة · خطوة تفكيك التعليمات',
      headlineAr: `فكّك الفعل الإجرائي «${primaryVerbAr}» قبل البدء بالتحرير`,
      goldenRuleAr:
        'تحديد الفعل الأدائي وحدود السند في أول سطر يحميك من الخروج عن المطلوب ويضمن احترام تسلسل سلم ONEC.',
      stepsAr: [
        `1. ارصد الفعل الإجرائي الرئيسي في التعليمة: «${primaryVerbAr}».`,
        '2. عرّف الوثيقة أو المنحنى في سطر واحد (ماذا يمثّل بدلالة ماذا؟).',
        '3. حدّد هل المطلوب وصفٌ فقط أم تحليل + تفسير + مصادقة على الفرضية.',
      ],
      targetKeywordsAr: keywords,
      scaffoldSnippetAr: `• تحديد الفعل الإجرائي («${primaryVerbAr}»): تمثّل الوثيقة تغيّرات (...) بدلالة (...) في الشروط التجريبية الموضّحة.`,
      applyButtonLabelAr: 'أدرج سطر تفكيك التعليمة في مسوّدتي',
      draftActionId: 'decompose_verb',
    };
  }

  if (params.actionId === 'extract_data') {
    return {
      actionId: 'extract_data',
      badgeAr: 'مساعدة كوتش سينا الموجهة · خطوة استخراج المعطيات',
      headlineAr: `استخرج القيم العددية والملاحظات بدقة${params.presetTitleAr ? ` (${params.presetTitleAr})` : ''}`,
      goldenRuleAr:
        'في المنهجية العلمية، كل ملاحظة بدون قيمة عددية ووحدة وشرط تجريبي تُفقدك جزءاً من نقطة التحليل.',
      stepsAr: [
        '1. قارن بين الشرط الشاهد والشرط التجريبي دون قفز للتفسير السببي.',
        '2. أدرج القيم العددية مع وحداتها (من قيمة ابتدائية إلى قيمة نهائية عند الزمن/التركيز).',
        '3. صف اتجاه التغيّر بدقة: ارتفاع، انخفاض، ثبات، أو انعدام.',
      ],
      targetKeywordsAr: keywords,
      scaffoldSnippetAr:
        '• استخراج المعطيات (التحليل): نلاحظ في الشرط الشاهد/التجريبي تغيّر القيمة من [قيمة 1 + وحدة] إلى [قيمة 2 + وحدة] عند [الزمن/التركيز].',
      applyButtonLabelAr: 'أدرج قالب استخراج المعطيات في مسوّدتي',
      draftActionId: 'extract_numbers',
    };
  }

  return {
    actionId: 'scientific_conclusion',
    badgeAr: 'مساعدة كوتش سينا الموجهة · خطوة الاستنتاج العلمي',
    headlineAr: `صُغ الاستنتاج العلمي واختم به إجابتك حول «${primaryVerbAr}»`,
    goldenRuleAr:
      'الاستنتاج العلمي ليس إعادة للتحليل، بل فكرة مقتضبة تجيب مباشرة على المشكل العلمي وتُصادق على الفرضية.',
    stepsAr: [
      '1. ابدأ برابط منطقي صريح يلتقطه مصحّح الباك: «ومنه نستنتج أن...» أو «وعليه...».',
      '2. لخّص العلاقة العلمية المستخلصة من الوثيقة في جملة واحدة دقيقة ومكثّفة.',
      '3. إذا كانت التعليمة تتضمّن فرضية، أضف عبارة المصادقة الصريحة: «وهذا يؤكّد صحة الفرضية...».',
    ],
    targetKeywordsAr: keywords,
    scaffoldSnippetAr:
      '• الاستنتاج العلمي: ومنه نستنتج أن [العلاقة العلمية المستخلصة بدقة]، وهو ما يؤكّد صحة الفرضية المطروحة.',
    applyButtonLabelAr: 'أدرج قالب الاستنتاج العلمي في مسوّدتي',
    draftActionId: 'scientific_conclusion',
  };
}

/**
 * Builds a concise ONEC scientific-methodology hint card shown when the student
 * clicks «راجع الفعل الإجرائي» inside a Contextual Nudge.
 */
export function buildActionVerbMethodoHint(
  consigneTextAr: string,
): ActionVerbMethodoHint {
  const verbAr = extractPrimaryActionVerbAr(consigneTextAr);

  if (verbAr === 'حلّل' || verbAr === 'قارن') {
    return {
      verbAr,
      titleAr: `تلميح المنهجية العلمية · الفعل «${verbAr}»`,
      goldenRuleAr:
        'التحليل = قراءة منظّمة لمعطيات الوثيقة بالأرقام والوحدات دون تفسير سببي مسبق.',
      stepsAr: [
        '1. عرّف الوثيقة في سطر واحد (ماذا تمثّل بدلالة ماذا؟).',
        '2. استخرج التغيّرات بالقيم العددية والوحدات (من X إلى Y عند Z).',
        '3. اختم باستنتاج مباشر موجز يجيب على هدف الوثيقة.',
      ],
      trapToAvoidAr:
        'لا تبدأ أبداً بعبارة «لأن / بسبب / يُفسّر» قبل عرض ملاحظات وأرقام الوثيقة.',
    };
  }

  return {
    verbAr,
    titleAr: `تلميح المنهجية العلمية · الفعل «${verbAr}»`,
    goldenRuleAr:
      'في المنهجية العلمية، التفسير والشرح يُبنيان دائماً على معطيات مستخرجة من الوثيقة أوّلاً (تحليل ← تفسير ← استنتاج).',
    stepsAr: [
      '1. فكّك الفعل الإجرائي وحدّد المطلوب بدقّة قبل التحرير.',
      '2. استخرج المعطيات والقيم العددية من الوثيقة (التحليل أوّلاً).',
      '3. قدّم التفسير الجزيئي («يعود ذلك إلى...») ثم اختم بالاستنتاج العلمي أو المصادقة.',
    ],
    trapToAvoidAr:
      'القفز مباشرة إلى التفسير قبل استغلال الوثيقة يُفقدك نصف نقاط المؤشرات في سلم ONEC.',
  };
}

/**
 * Detects a proactive, contextual methodology nudge while the student is
 * drafting or analyzing a scientific text inside ManhadjiyaView.
 */
export function detectProactiveManhadjiyaNudge(params: {
  draftText: string;
  consigneTextAr: string;
  hasDecomposedConsigne: boolean;
  taskTypeId?: string;
}): ProactiveMethodoNudge {
  const draft = params.draftText.trim();
  const consigne = `${params.consigneTextAr} ${params.taskTypeId ?? ''}`;
  const primaryVerbAr = extractPrimaryActionVerbAr(params.consigneTextAr);
  const isPureInterpret = isPureInterpretConsigne(params.consigneTextAr, params.taskTypeId);

  const sequenceReport = analyzeStudentActionSequence({
    draftText: draft,
    hasDecomposedConsigne: params.hasDecomposedConsigne,
    consigneTextAr: params.consigneTextAr,
    taskTypeId: params.taskTypeId,
  });

  const wordCount = draft ? draft.split(/\s+/).filter(Boolean).length : 0;

  // Idle / just starting: guide student to use the Action Bar step by step
  if (draft.length < 10 || wordCount < 2) {
    return {
      id: 'ready_to_start',
      tone: 'tip',
      labelAr: 'كوتش سينا · مساعد البناء المنهجي السريع',
      messageAr: `قبل أن تكتب، ابدأ بتحديد الفعل الإجرائي «${primaryVerbAr}» ثم ابنِ إجابتك خطوة بخطوة باستخدام شريط الأوامر السريعة بالأسفل.`,
      recommendedActionId: 'decompose_verb',
      recommendedBubbleActionId: 'decompose_instructions',
      suggestDecomposerTool: !params.hasDecomposedConsigne,
      showReviewActionVerbBtn: false,
      sequenceReport,
    };
  }

  // 0A) Highest-priority sequence trap: student started interpreting BEFORE analyzing!
  if (sequenceReport.sequenceViolation === 'interpretation_before_analysis') {
    return {
      id: 'interpretation_before_analysis',
      tone: 'trap',
      labelAr: 'تنبيه منهجية · بدأتَ بالتفسير قبل التحليل!',
      messageAr: `انتبه يا بطل! رصد نظام المراقبة أنك بدأتَ مباشرةً بمرحلة التفسير قبل استخراج معطيات الوثيقة وتحليلها. في المنهجية العلمية، نبدأ دائماً بالملاحظة والأرقام ثم ننتقل للتفسير وفق الفعل الإجرائي «${primaryVerbAr}».`,
      officialRuleAr:
        'الترتيب الإلزامي في المنهجية العلمية: 1) تفكيك التعليمات ← 2) استخراج المعطيات والقيم العددية (التحليل) ← 3) التفسير الآلي ← 4) الاستنتاج العلمي.',
      recommendedActionId: 'extract_numbers',
      recommendedBubbleActionId: 'extract_data',
      suggestDecomposerTool: !params.hasDecomposedConsigne,
      showReviewActionVerbBtn: true,
      sequenceReport,
    };
  }

  // 0B) Sequence trap: student moved into interpretation BEFORE decomposing instructions!
  if (sequenceReport.sequenceViolation === 'interpretation_before_decomposing') {
    return {
      id: 'interpretation_before_decomposing',
      tone: 'trap',
      labelAr: 'تنبيه تسلسل · انتقلتَ للتفسير قبل تفكيك التعليمات!',
      messageAr: `انتبه يا بطل! دخلتَ مرحلة التفسير دون إنهاء خطوة «تفكيك التعليمات» وتعريف الوثيقة والفعل الإجرائي («${primaryVerbAr}»). اضغط «تفكيك التعليمات» لتضبط مقدمة إجابتك وفق سلم ONEC.`,
      officialRuleAr:
        'في المنهجية العلمية: تفكيك الفعل الإجرائي وتعريف السند يسبقان التحليل والتفسير حتى لا تفقد نقطة المقدّمة وتحديد الإطار.',
      recommendedActionId: 'decompose_verb',
      recommendedBubbleActionId: 'decompose_instructions',
      suggestDecomposerTool: true,
      showReviewActionVerbBtn: true,
      sequenceReport,
    };
  }

  const mentionsVerbOrPlan = DECOMPOSE_STAGE_REGEX.test(draft);
  const startedDirectAnalysis =
    /نلاحظ|يلاحظ|يرتفع|ينخفض|يتزايد|يتناقص|ارتفاع|انخفاض|زيادة|نقصان|تغيّر|تغير|عند|في وجود|في غياب|بالمقارنة|من الوثيقة/.test(
      draft,
    );

  // 1) Student jumped straight into analyzing without decomposing action verbs first
  if (!params.hasDecomposedConsigne && !mentionsVerbOrPlan && (startedDirectAnalysis || wordCount >= 4)) {
    return {
      id: 'started_without_decomposing',
      tone: 'trap',
      labelAr: 'كوتش سينا · تلميح استباقي — فكّك التعليمة أولاً!',
      messageAr: `لاحظتُ أنك بدأتَ مباشرة في التحليل دون توضيح الفعل الإجرائي («${primaryVerbAr}»)! نقرة واحدة على «تفكيك التعليمات» تحميك من الخروج عن سلم التنقيط.`,
      officialRuleAr:
        'في المنهجية العلمية: لا تبدأ التحرير قبل تفكيك الفعل الإجرائي وتحديد حدود المطلوب (وصف فقط أم وصف + تفسير + مصادقة).',
      recommendedActionId: 'decompose_verb',
      recommendedBubbleActionId: 'decompose_instructions',
      suggestDecomposerTool: true,
      showReviewActionVerbBtn: true,
      sequenceReport,
    };
  }

  const hasNumbersOrUnits =
    /[0-9٠-٩]|%|مغ|ملغ|ميكرو|نانو|و\.إ|دقيقة|ثانية|سا|سم|درجة|مول|ميلي|منعدم|ثابتة عند الصفر/.test(
      draft,
    );

  // 2) Student is analyzing/describing without citing any numerical values or units
  if (!hasNumbersOrUnits && wordCount >= 4) {
    return {
      id: 'missing_numbers_live',
      tone: 'trap',
      labelAr: 'كوتش سينا · تلميح استباقي — أين القيم العددية؟',
      messageAr:
        'بداية منظّمة، لكنك لم تذكر أي قيمة عددية أو وحدة قياس من الوثيقة بعد! اضغط على «استخراج المعطيات» لإدراج صياغة تحليل مرقّمة يقبلها مصحّح الباك (استخراج القيم العددية).',
      officialRuleAr:
        'قاعدة التحليل المنهجي: كل ملاحظة يجب أن تقترن بقيم عددية ومجالات واضحة (من X إلى Y عند الشرط Z).',
      recommendedActionId: 'extract_numbers',
      recommendedBubbleActionId: 'extract_data',
      suggestDecomposerTool: false,
      sequenceReport,
    };
  }

  const expectsExplanation =
    /فسّر|فسر|اشرح|صادق|استدل|استغل|بيّن|بين|وضّح|وضح|chk_interpret|chk_explain|chk_hypothesis|chk_synthesis/i.test(
      consigne,
    );
  const hasExplanationMarker =
    /يفسّر|يفسر|يُفسّر|يعود|يرجع|بسبب|لأن|لانه|لأنها|نتيجة|آلية|تثبيط|ارتباط|تراكم|منع/.test(
      draft,
    );

  // 3) Student extracted numbers/observations, now needs causal interpretation
  if (expectsExplanation && !hasExplanationMarker) {
    return {
      id: 'missing_explanation_live',
      tone: 'tip',
      labelAr: 'كوتش سينا · الخطوة التالية — فسّر النتائج!',
      messageAr: isPureInterpret
        ? 'ممتاز! رصدتَ القيم والمعطيات بدقة. الآن اربطها بالسبب والآلية الجزيئية («ويعود ذلك إلى...») والمآل الوظيفي (دون حاجة لاستنتاج في فعل «فسّر»).'
        : 'ممتاز! رصدتَ القيم والمعطيات بدقة. الآن اربطها بالآلية الجزيئية ثم اختم بزر «الاستنتاج العلمي» لتنتقل من الملاحظة إلى التفسير والاستنتاج.',
      recommendedActionId: 'interpret_results',
      recommendedBubbleActionId: isPureInterpret ? 'extract_data' : 'scientific_conclusion',
      suggestDecomposerTool: false,
      sequenceReport,
    };
  }

  const hasLogicalConnector = CONCLUSION_STAGE_REGEX.test(draft);

  // 4) Has observation & explanation, missing explicit conclusion connector
  // Per ONEC rules, pure "فسّر" does NOT require a final conclusion ("ومنه نستنتج").
  if (!isPureInterpret && !hasLogicalConnector) {
    return {
      id: 'missing_conclusion_live',
      tone: 'tip',
      labelAr: 'كوتش سينا · لمسة العلامة الكاملة — الاستنتاج العلمي!',
      messageAr:
        'إجابتك متماسكة جداً! اضغط على «الاستنتاج العلمي» لتختم برابط منطقي صريح («ومنه نستنتج...» أو «ومنه نصادق على الفرضية...») ثم اضغط «تحقّق كوتش سينا».',
      recommendedActionId: 'scientific_conclusion',
      recommendedBubbleActionId: 'scientific_conclusion',
      suggestDecomposerTool: false,
      sequenceReport,
    };
  }

  return {
    id: 'draft_well_structured',
    tone: 'success',
    labelAr: 'كوتش سينا · بنية منهجية متكاملة ✓',
    messageAr: isPureInterpret
      ? 'رائع يا بطل! إجابتك تحترم تسلسل التفسير المنهجي (رصد الظاهرة ← السبب والآلية ← المآل الوظيفي، دون حاجة لاستنتاج) — اضغط «تحقّق كوتش سينا» لتقييمها بباريم ONEC!'
      : 'رائع يا بطل! إجابتك تحترم تسلسل المنهجية العلمية (تفكيك ← تحليل بالأرقام ← تفسير ← استنتاج علمي) — اضغط «تحقّق كوتش سينا» لتقييمها بباريم ONEC!',
    suggestDecomposerTool: false,
    sequenceReport,
  };
}

/**
 * Applies a Captain Action Bar button to the student's current draft,
 * inserting a concise, non-duplicate Arabic ONEC methodology scaffold.
 */
export function applyCaptainQuickActionToDraft(params: {
  currentDraft: string;
  actionId: CaptainQuickActionId;
  consigneTextAr: string;
}): {
  nextDraft: string;
  appliedNoticeAr: string;
} {
  const trimmed = params.currentDraft.trim();
  const primaryVerbAr = extractPrimaryActionVerbAr(params.consigneTextAr);

  if (params.actionId === 'decompose_verb') {
    const marker = 'تمثّل الوثيقة';
    if (trimmed.includes(marker) || trimmed.includes('الفعل الإجرائي')) {
      return {
        nextDraft: params.currentDraft,
        appliedNoticeAr: `تمّ تحديد الفعل الإجرائي («${primaryVerbAr}») وتعريف الوثيقة في مسوّدتك بنجاح.`,
      };
    }
    const headerLine = `• تحديد الفعل الإجرائي («${primaryVerbAr}»): تمثّل الوثيقة تغيّرات (...) بدلالة (...) في الشروط التجريبية الموضّحة.`;
    const nextDraft = trimmed ? `${headerLine}\n${trimmed}` : headerLine;
    return {
      nextDraft,
      appliedNoticeAr: `أُضيف سطر تفكيك الفعل الإجرائي («${primaryVerbAr}») وتعريف الوثيقة في بداية إجابتك.`,
    };
  }

  if (params.actionId === 'extract_numbers') {
    const snippet =
      '• القيم العددية (التحليل): نلاحظ في الشرط (الشاهد/التجريبي) تغيّر القيمة من [قيمة 1 + وحدة] إلى [قيمة 2 + وحدة] عند [الزمن/التركيز].';
    if (trimmed.includes('القيم العددية (التحليل)')) {
      return {
        nextDraft: params.currentDraft,
        appliedNoticeAr: 'قالب استخراج المعطيات والقيم العددية موجود مسبقاً — استبدل الأقواس [ ] بأرقام الوثيقة.',
      };
    }
    const nextDraft = trimmed ? `${trimmed}\n${snippet}` : snippet;
    return {
      nextDraft,
      appliedNoticeAr: 'أُدرج قالب استخراج المعطيات والقيم العددية — املأ القيم الحقيقية من الوثيقة.',
    };
  }

  if (params.actionId === 'scientific_conclusion') {
    const conclusionSnippet =
      '• الاستنتاج العلمي: ومنه نستنتج أن [العلاقة العلمية المستخلصة بدقة]، وهو ما يؤكّد صحة الفرضية المطروحة.';
    if (trimmed.includes('الاستنتاج العلمي:')) {
      return {
        nextDraft: params.currentDraft,
        appliedNoticeAr: 'قالب الاستنتاج العلمي موجود مسبقاً — أكمل الفكرة الأساسية المستخلصة داخله.',
      };
    }
    const nextDraft = trimmed ? `${trimmed}\n${conclusionSnippet}` : conclusionSnippet;
    return {
      nextDraft,
      appliedNoticeAr: 'أُدرج قالب الاستنتاج العلمي بالرابط المنطقي الصريح («ومنه نستنتج أن...») في نهاية مسوّدتك.',
    };
  }

  const interpretSnippet =
    '• التفسير والاستنتاج: ويُفسّر ذلك بـ [الآلية الجزيئية/السبب العلمي] مما يؤدّي إلى [النتيجة الفيزيولوجية]، ومنه نستنتج أن [الاستنتاج المباشر/المصادقة على الفرضية].';
  if (trimmed.includes('التفسير والاستنتاج:')) {
    return {
      nextDraft: params.currentDraft,
      appliedNoticeAr: 'قالب تفسير النتائج والاستنتاج موجود مسبقاً — أكمل الآلية الجزيئية داخله.',
    };
  }
  const nextDraft = trimmed ? `${trimmed}\n${interpretSnippet}` : interpretSnippet;
  return {
    nextDraft,
    appliedNoticeAr: 'أُدرج قالب تفسير النتائج والربط المنطقي بالاستنتاج في مسوّدتك.',
  };
}
