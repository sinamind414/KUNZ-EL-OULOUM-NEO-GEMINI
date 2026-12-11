// src/lib/manhadjiyaCaptainCoach.ts
// Pure Algerian 3AS BAC SVT teacher reaction builders for Capitaine Coach across
// the entire Manhadjiya workspace (daily micro-drills, self-grader, methodology lab,
// and 23 model exercises). Every student answer produces an immediate, specific,
// honest teacher verdict ("أحسنت" / exact methodological mistake + how to fix it).

import type { CaptainTone } from './captainCoachLogic';
import type {
  AnalyseVsInterpretItem,
  HypothesisValidationCase,
  MethodoClassificationTag,
  Part3GeneticCase,
  ScientificClozeExercise,
} from './bacPainPointDrills';

export interface ManhadjiyaCaptainReaction {
  tone: CaptainTone;
  isCorrect?: boolean;
  labelAr: string;
  messageAr: string;
  officialRuleAr?: string;
  trapCode?: string;
  askQuestionAr: string;
  askOrigine: string;
}

export type ManhadjiyaStudentAnswerInput =
  | {
      kind: 'qcm';
      exerciseTitleAr: string;
      chosenLabelAr: string;
      expectedLabelAr: string;
      isCorrect: boolean;
      methodologyTipAr: string;
      officialRuleAr?: string;
      origine?: string;
    }
  | {
      kind: 'written';
      presetTitleAr: string;
      methodologyScore10: number;
      scienceScore10: number;
      answerText?: string;
      consigneTextAr?: string;
      taskTypeId?: string;
      firstFailedStepLabelAr?: string;
      firstFailedStepReasonAr?: string;
      missingKeywords?: string[];
      estimatedOnFive?: number;
      origine?: string;
    };

export interface WrittenMethodoFlaw {
  code:
    | 'MISSING_ANALYSIS_NUMBERS'
    | 'INTERPRETATION_INSIDE_ANALYSIS'
    | 'MISSING_HYPOTHESIS_VERDICT'
    | 'VAGUE_AFFECT_VERB'
    | 'MISSING_LOGICAL_CONNECTOR';
  alertAr: string;
  ruleAr: string;
}

const VAGUE_AFFECT_RE = /(?:يؤث[ّ]?ر|تؤث[ّ]?ر|يوثر|توثر)/g;
const DIRECTIONAL_EFFECT_RE =
  /(?:يثب[ّ]?ط|تثب[ّ]?ط|يكبح|تكبح|يوقف|توقف|يمنع|تمنع|ينش[ّ]?ط|تنش[ّ]?ط|يزيد|تزيد|يحف[ّ]?ز|تحف[ّ]?ز)/;

export function hasVagueAffectVerb(text: string, isHypothesisContext: boolean): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;

  const segmentsToInspect: string[] = [];
  if (isHypothesisContext) {
    segmentsToInspect.push(trimmed);
  } else {
    const conclMatch = /(نستنتج|الاستنتاج|ومنه|إذن|اذن|وعليه|الفرضية|فرضية)/.exec(trimmed);
    if (conclMatch) {
      segmentsToInspect.push(trimmed.slice(conclMatch.index));
    }
  }

  for (const segment of segmentsToInspect) {
    VAGUE_AFFECT_RE.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = VAGUE_AFFECT_RE.exec(segment)) !== null) {
      const start = Math.max(0, m.index - 80);
      const end = Math.min(segment.length, m.index + m[0].length + 80);
      const windowText = segment.slice(start, end);
      if (!DIRECTIONAL_EFFECT_RE.test(windowText)) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Inspects a student's written answer text against core Algerian BAC SVT
 * scientific-methodology rules (ONEC), e.g. forgetting numerical values/units
 * during analysis, mixing causal explanation into pure analysis, or omitting
 * logical connectors / hypothesis validation verdicts.
 */
export function detectWrittenMethodologyFlaw(params: {
  answerText?: string;
  consigneTextAr?: string;
  taskTypeId?: string;
}): WrittenMethodoFlaw | null {
  const text = (params.answerText ?? '').trim();
  if (!text) return null;

  const consigne = `${params.consigneTextAr ?? ''} ${params.taskTypeId ?? ''}`;
  const isAnalysisTask =
    /حلّل|حلل|تحليل|قارن|مقارنة|استغل|استغلال|منحنى|جدول|chk_analyse|chk_compare/i.test(
      consigne,
    );
  const isPureAnalysisOnly =
    /حلّل|حلل|chk_analyse/i.test(consigne) &&
    !/فسّر|فسر|اشرح|صادق|استدل|chk_interpret|chk_explain|chk_hypothesis/i.test(
      consigne,
    );
  const isHypothesisTask = /صادق|الفرضية|فرضية|chk_hypothesis/i.test(consigne);
  const isPureInterpretTask =
    /(?:فسّر|فسر|علّل|علل|برّر|برر|chk_interpret)/i.test(consigne) &&
    !/(?:حلّل|حلل|قارن|مقارنة|صادق|استنتج|استدل|اشرح|بيّن|بين|وضّح|وضح|chk_analyse|chk_compare|chk_complex_validate|chk_hypothesis)/i.test(
      consigne,
    );

  const hasNumbersOrUnits =
    /[0-9٠-٩]|%|مغ|ملغ|ميكرو|نانو|و\.إ|دقيقة|ثانية|سا|سم|درجة|مول|ميلي|نصف|ضعف|منعدم|ثابتة عند الصفر/.test(
      text,
    );

  // 1) Classic BAC trap: forgetting numerical values / units in an analysis
  if (isAnalysisTask && !hasNumbersOrUnits) {
    return {
      code: 'MISSING_ANALYSIS_NUMBERS',
      alertAr:
        'تنبيه منهجي مهم: نسيتَ ذكر القيم العددية والوحدات في التحليل! في تصحيح البكالوريا لا يُقبل تحليل وصفي عام بدون أرقام من الوثيقة.',
      ruleAr:
        'قاعدة المنهجية العلمية في التحليل: اذكر دائماً المجال/الشرط التجريبي + تغيّر الظاهرة بالأرقام والوحدات (مثال: يرتفع من X إلى Y عند التركيز/الزمن Z).',
    };
  }

  // 2) Mixing explanation ("لأن / بسبب") inside a pure analysis task
  const hasCausalExplanation =
    /(?:^|\s)(لأن|لانه|لأنها|بسبب|يعود إلى|يرجع إلى|يفسّر|يفسر|نتيجة لـ)/.test(text);
  if (isPureAnalysisOnly && hasCausalExplanation) {
    return {
      code: 'INTERPRETATION_INSIDE_ANALYSIS',
      alertAr:
        'انتبه لفخ الخلط! أدخلتَ التفسير («لأن / بسبب») داخل سؤال «حلّل». التحليل يصف تغيّر المعطيات فقط دون شرح الآلية الجزيئية!',
      ruleAr:
        'قاعدة المنهجية العلمية: «حلّل» = قراءة منظّمة للوثيقة بالأرقام + استنتاج؛ ولا تُدرج التفسير السببي إلا إذا طُلِب منك «فسّر» أو «اشرح».',
    };
  }

  // 3) Vague "يؤثر / تؤثر" without directional verb in hypothesis or conclusion
  if (hasVagueAffectVerb(text, isHypothesisTask)) {
    return {
      code: 'VAGUE_AFFECT_VERB',
      alertAr:
        'احذر الفخ! كلمة «يؤثر» وحدها غير مقبولة في الاستنتاج أو الفرضية — حدّد اتجاه التأثير بدقة: يثبّط / يوقف / يكبح أم ينشّط / يزيد؟',
      ruleAr:
        'قاعدة ONEC في الصياغة العلمية: استبدل دائماً الفعل الغامض «يؤثر» بفعل يحدّد اتجاه التأثير بدقة (يثبّط، يكبح، يوقف، يمنع، ينشّط، يزيد، يحفّز).',
    };
  }

  // 4) Forgetting explicit hypothesis validation verdict when asked "صادق على الفرضية"
  const hasHypothesisVerdict =
    /تصادق|يصادق|تؤكد|تؤكّد|تثبت|تُثبت|صحيحة|خاطئة|تنفي|تستبعد|الفرضية/.test(text);
  if (isHypothesisTask && !hasHypothesisVerdict) {
    return {
      code: 'MISSING_HYPOTHESIS_VERDICT',
      alertAr:
        'نسيتَ التصريح المباشر بالمصادقة على الفرضية! في سلم تنقيط البكالوريا يجب ختم الاستدلال بعبارة صريحة (ومنه نصادق على الفرضية ...).',
      ruleAr:
        'قاعدة المنهجية العلمية في المصادقة: استغلال معطيات الوثيقة ← ربط بالآلية ← تصريح واضح بتأكيد أو نفي الفرضية.',
    };
  }

  // 5) Missing logical connector linking observations to conclusion (NOT required for pure "فسّر")
  const hasLogicalConnector =
    /ومنه|إذن|اذن|بالتالي|مما يدل|مما يثبت|نستنتج|الاستنتاج|بالربط|وعليه/.test(text);
  if (!isPureInterpretTask && !hasLogicalConnector && text.split(/\s+/).length >= 8) {
    return {
      code: 'MISSING_LOGICAL_CONNECTOR',
      alertAr:
        'إجابتك تفتقر لرابط منطقي منهجي صريح (مثل: ومنه / بالتالي / مما يدل على / نستنتج أن) لربط الملاحظة بالاستنتاج.',
      ruleAr:
        'قاعدة المنهجية العلمية: استعمل روابط الاستدلال («ومنه»، «بالتالي»، «مما يدل على») حتى يرى المصحّح التسلسل المنطقي بوضوح.',
    };
  }

  return null;
}

/**
 * Unified Captain reaction analyzer for BOTH QCM and written student answers
 * inside ManhadjiyaView, returning an immediate right/wrong verdict and
 * tailored ONEC scientific-methodology advice.
 */
export function analyzeManhadjiyaStudentResponse(
  input: ManhadjiyaStudentAnswerInput,
): ManhadjiyaCaptainReaction {
  if (input.kind === 'qcm') {
    const origine = input.origine ?? 'manhadjiya-decomposer-check';
    if (input.isCorrect) {
      return {
        tone: 'success',
        isCorrect: true,
        labelAr: 'كوتش سينا · إجابة صحيحة ✓ (منهجية سليمة)',
        messageAr: `أحسنت يا بطل! اختيارك «${input.expectedLabelAr}» مطابق تماماً للمنهجية العلمية في «${input.exerciseTitleAr}». ${input.methodologyTipAr}`,
        officialRuleAr: input.officialRuleAr,
        askQuestionAr: `كيف أطبّق خطوات «${input.expectedLabelAr}» بعلامة كاملة في تمرين البكالوريا حول ${input.exerciseTitleAr}؟`,
        askOrigine: origine,
      };
    }

    return {
      tone: 'trap',
      isCorrect: false,
      labelAr: 'كوتش سينا · إجابة خاطئة ✗ — تصحيح منهجي فوري',
      messageAr: `اخترتَ «${input.chosenLabelAr}»، لكن المطلوب في المنهجية العلمية هنا هو «${input.expectedLabelAr}». ${input.methodologyTipAr}`,
      officialRuleAr:
        input.officialRuleAr ??
        `في المنهجية العلمية: حدّد الفعل الأدائي بدقة (${input.expectedLabelAr}) قبل البدء بالتحرير.`,
      trapCode: 'MANHADJIYA_QCM_MISMATCH',
      askQuestionAr: `أخطأت فاخترت «${input.chosenLabelAr}» بدل «${input.expectedLabelAr}» في «${input.exerciseTitleAr}». كيف أميّز بينهما منهجياً؟`,
      askOrigine: origine,
    };
  }

  const base = buildGraderCaptainReaction({
    presetTitleAr: input.presetTitleAr,
    methodologyScore10: input.methodologyScore10,
    scienceScore10: input.scienceScore10,
    firstFailedStepLabelAr: input.firstFailedStepLabelAr,
    firstFailedStepReasonAr: input.firstFailedStepReasonAr,
    missingKeywords: input.missingKeywords,
    estimatedOnFive: input.estimatedOnFive,
  });

  const textFlaw = detectWrittenMethodologyFlaw({
    answerText: input.answerText,
    consigneTextAr: input.consigneTextAr ?? input.presetTitleAr,
    taskTypeId: input.taskTypeId,
  });

  if (textFlaw) {
    const criticalFlaw =
      textFlaw.code === 'MISSING_ANALYSIS_NUMBERS' ||
      textFlaw.code === 'INTERPRETATION_INSIDE_ANALYSIS' ||
      textFlaw.code === 'VAGUE_AFFECT_VERB';
    const isCorrectAfterFlaw = criticalFlaw ? false : Boolean(base.isCorrect);
    const scoreSuffix =
      typeof input.estimatedOnFive === 'number'
        ? ` (~${input.estimatedOnFive}/5 ONEC)`
        : '';

    return {
      ...base,
      tone: isCorrectAfterFlaw ? 'success' : 'trap',
      isCorrect: isCorrectAfterFlaw,
      labelAr: isCorrectAfterFlaw
        ? base.labelAr
        : `كوتش سينا · خطأ منهجي ✗ — ${
            textFlaw.code === 'MISSING_ANALYSIS_NUMBERS'
              ? 'نقص القيم العددية في التحليل'
              : textFlaw.code === 'INTERPRETATION_INSIDE_ANALYSIS'
                ? 'خلط التفسير داخل التحليل'
                : textFlaw.code === 'VAGUE_AFFECT_VERB'
                  ? 'فعل «يؤثر» غامض بلا اتجاه'
                  : textFlaw.code === 'MISSING_HYPOTHESIS_VERDICT'
                    ? 'نقص التصريح بالمصادقة'
                    : 'نقص الرابط المنطقي'
          }${scoreSuffix}`,
      messageAr: `${textFlaw.alertAr} ${base.messageAr}`,
      officialRuleAr: textFlaw.ruleAr,
      trapCode: textFlaw.code,
      askOrigine: input.origine ?? base.askOrigine,
    };
  }

  return {
    ...base,
    officialRuleAr:
      !base.isCorrect && (input.missingKeywords?.length ?? 0) > 0
        ? `القاعدة المنهجية: أدمج الكلمات المفتاحية الناقصة (${input.missingKeywords!.slice(0, 3).join(' · ')}) مع رابط منطقي صريح.`
        : 'القاعدة المنهجية: ملاحظة دقيقة بالأرقام ← تفسير آلي ← استنتاج مطابق للتعليمة.',
    askOrigine: input.origine ?? base.askOrigine,
  };
}

const TAG_AR: Record<MethodoClassificationTag, string> = {
  analyse: 'التحليل',
  interpret: 'التفسير',
  deduce: 'الاستنتاج',
};

/**
 * Drill 1: Analyse vs Interpret vs Deduce (حلّل مقابل فسّر واستنتج)
 */
export function buildAviCaptainReaction(
  item: AnalyseVsInterpretItem,
  chosen: MethodoClassificationTag,
  isCorrect: boolean,
): ManhadjiyaCaptainReaction {
  if (isCorrect) {
    return {
      tone: 'success',
      labelAr: 'كوتش سينا (أستاذ المنهجية) · إجابة صحيحة!',
      messageAr: `أحسنت يا بطل! ميّزتَ بدقة أنّ هذه العبارة «${TAG_AR[item.correctTag]}». ${item.explanationAr}`,
      askQuestionAr: `أعطني قاعدة سريعة للتمييز بين التحليل والتفسير والاستنتاج كما في: ${item.unitTagAr}`,
      askOrigine: 'manhadjiya-drill-avi',
    };
  }

  const mixNote =
    chosen === 'interpret' && item.correctTag === 'analyse'
      ? 'خلطتَ بين التفسير والتحليل — الجملة هنا تصف تغيّر القيم فقط دون إعطاء السبب الجزيئي!'
      : chosen === 'analyse' && item.correctTag === 'interpret'
        ? 'انتبه! هذه ليست قراءة للمنحنى فقط بل «تفسير» لأنها تشرح الآلية الجزيئية وراء الظاهرة.'
        : `اخترتَ «${TAG_AR[chosen]}» لكن الصواب عند مصحّح الباك هو «${TAG_AR[item.correctTag]}».`;

  return {
    tone: 'trap',
    labelAr: 'كوتش سينا (أستاذ المنهجية) · خطأ منهجي — ركّز هنا!',
    messageAr: `${mixNote} ${item.trapWarningAr}`,
    trapCode: 'INTERPRET_IN_ANALYSE',
    askQuestionAr: `أخطأت في التمييز بين ${TAG_AR[chosen]} و${TAG_AR[item.correctTag]} في تمرين ${item.unitTagAr}. كيف أفرّق بينهما في البكالوريا؟`,
    askOrigine: 'manhadjiya-drill-avi',
  };
}

/**
 * Drill 2 Level 1: Scientific Text Cloze (النص العلمي · ملء الفراغات)
 */
export function buildClozeCaptainReaction(
  exercise: ScientificClozeExercise,
  evalResult: {
    correctCount: number;
    totalCount: number;
    allCorrect: boolean;
    results: Record<string, boolean>;
  },
  selections: Record<string, string>,
): ManhadjiyaCaptainReaction {
  if (evalResult.allCorrect) {
    return {
      tone: 'success',
      labelAr: `كوتش سينا (أستاذ المنهجية) · نص علمي ممتاز (${evalResult.correctCount}/${evalResult.totalCount})!`,
      messageAr: `برافو يا بطل! وظّفتَ جميع الكلمات المفتاحية في موضعها الصحيح. تذكّر في الباك أن تختم دائماً بـ ${exercise.conclusionAr}`,
      askQuestionAr: `كيف أكتب نصاً علمياً نموذجياً بعلامة كاملة حول: ${exercise.titleAr}؟`,
      askOrigine: 'manhadjiya-drill-cloze',
    };
  }

  const emptyCount = exercise.blanks.filter((b) => !(selections[b.id] ?? '').trim()).length;
  const wrongCount = evalResult.totalCount - evalResult.correctCount;

  const diagnosticAr =
    emptyCount === evalResult.totalCount
      ? 'لم تختر أي مصطلح بعد! املأ الفراغات الأربعة أولاً ثم اضغط «تحقق» لأصحّح لك مثل ورقة الباك.'
      : evalResult.correctCount === 0
        ? `النتيجة 0/${evalResult.totalCount} — لا تقلق يا بطل، راجع تسلسل المراحل (النواة ← الهيولى ← البنية الفراغية) وأعد اختيار المصطلحات الدقيقة.`
        : `أصبتَ في ${evalResult.correctCount}/${evalResult.totalCount}، وبقي لك ${wrongCount} ${wrongCount === 1 ? 'فراغ واحد خاطئ' : 'فراغات خاطئة'} باللون الأحمر. صحّحها لتثبت السلسلة المنطقية للنص العلمي!`;

  return {
    tone: 'trap',
    labelAr: `كوتش سينا (أستاذ المنهجية) · راجع فراغاتك (${evalResult.correctCount}/${evalResult.totalCount})`,
    messageAr: diagnosticAr,
    trapCode: 'CLOZE_KEYWORDS_MISSING',
    askQuestionAr: `أخطأت في مصطلحات ${exercise.titleAr} (${evalResult.correctCount}/${evalResult.totalCount}). كيف أرتّب أفكار النص العلمي في الباك؟`,
    askOrigine: 'manhadjiya-drill-cloze',
  };
}

/**
 * Drill 2 Level 2: Scientific Text Idea Triage (فرز الأفكار قبل التحرير الحر)
 */
export function buildTriageCaptainReaction(
  titleAr: string,
  correctCount: number,
  totalCount: number,
): ManhadjiyaCaptainReaction {
  const allRight = correctCount === totalCount && totalCount > 0;
  if (allRight) {
    return {
      tone: 'success',
      labelAr: `كوتش سينا (أستاذ المنهجية) · فرز أفكار محترف (${correctCount}/${totalCount})!`,
      messageAr:
        'ممتاز! عرفت بالضبط ما يدخل في صلب النص العلمي وما يُطرد خارج الموضوع — الآن انطلق لتحرير النص العلمي بثقة.',
      askQuestionAr: `كيف أربط الأفكار المحورية في نص علمي متسلسل حول: ${titleAr}؟`,
      askOrigine: 'manhadjiya-drill-cloze',
    };
  }

  return {
    tone: 'trap',
    labelAr: `كوتش سينا (أستاذ المنهجية) · انتبه لفخ الحشو (${correctCount}/${totalCount})`,
    messageAr:
      'في البكالوريا، إدخال أفكار خارج السؤال أو إهمال فكرة محورية يُنقص العلامة مباشرةً! راجع التصحيح تحت كل فكرة قبل التحرير.',
    trapCode: 'OFF_TOPIC_IDEAS',
    askQuestionAr: `كيف أتجنّب الخروج عن الموضوع في النص العلمي حول: ${titleAr}؟`,
    askOrigine: 'manhadjiya-drill-cloze',
  };
}

/**
 * Drill 3: Hypothesis Validation (المصادقة على الفرضية — 4 exact diagnostic branches)
 */
export function buildHypothesisCaptainReaction(
  item: HypothesisValidationCase,
  evalResult: {
    hypothesisCorrect: boolean;
    justificationCorrect: boolean;
    fullScore: boolean;
  },
): ManhadjiyaCaptainReaction {
  const correctHypNum = item.correctHypothesisId === 'h1' ? 'الفرضية 1' : 'الفرضية 2';

  if (evalResult.fullScore) {
    return {
      tone: 'success',
      labelAr: 'كوتش سينا (أستاذ المنهجية) · مصادقة نموذجية بعلامة كاملة!',
      messageAr: `أحسنت يا بطل! صادقتَ على ${correctHypNum} وربطتها بدقة بمعطيات الوثيقة — هكذا بالضبط يريدك مصحّح التمرين 2 و 3 في الباك.`,
      askQuestionAr: `لماذا هذه الصياغة تمنح العلامة الكاملة في المصادقة على الفرضية في حالة «${item.titleAr}»؟`,
      askOrigine: 'manhadjiya-drill-hyp',
    };
  }

  if (!evalResult.hypothesisCorrect && evalResult.justificationCorrect) {
    return {
      tone: 'trap',
      labelAr: 'كوتش سينا (أستاذ المنهجية) · انتبه: الاستدلال صحيح لكن الفرضية خاطئة!',
      messageAr: `اقرأ اختيارك جيداً يا بطل! صياغة الاستدلال التي اخترتها ممتازة، لكنها تُثبت «${correctHypNum}» وتنفي الفرضية التي نقرتَ عليها في الخطوة 1! في الباك هذا التناقض يضيّع علامة المصادقة.`,
      trapCode: 'HYPOTHESIS_MISMATCH',
      askQuestionAr: `اخترت الاستدلال الصحيح لكن أخطأت في الفرضية المصادق عليها في «${item.titleAr}». كيف أتجنّب هذا التناقض في الباك؟`,
      askOrigine: 'manhadjiya-drill-hyp',
    };
  }

  if (evalResult.hypothesisCorrect && !evalResult.justificationCorrect) {
    return {
      tone: 'trap',
      labelAr: 'كوتش سينا (أستاذ المنهجية) · الفرضية صحيحة لكن الاستدلال غير مقبول!',
      messageAr: `أصبتَ في اختيار «${correctHypNum}»، لكن في سلم التنقيط لا تكفي الفرضية وحدها بدون استغلال دقيق لأرقام ومعطيات الوثيقة! قارن اختيارك بالإجابة النموذجية أسفله.`,
      trapCode: 'WEAK_JUSTIFICATION',
      askQuestionAr: `كيف أصوغ استدلالاً مقبولاً في سلم تنقيط البكالوريا للمصادقة على الفرضية في «${item.titleAr}»؟`,
      askOrigine: 'manhadjiya-drill-hyp',
    };
  }

  return {
    tone: 'trap',
    labelAr: 'كوتش سينا (أستاذ المنهجية) · خطأ في الفرضية والاستدلال معاً',
    messageAr: `لا تقلق يا بطل، هذا الفخ يتكرّر كثيراً! القاعدة الذهبية: اقرأ نتائج الوثيقة أولاً لتعرف أي مرحلة توقّفت فعلاً، فتكتشف فوراً أن الصواب هو «${correctHypNum}». راجع الصياغة النموذجية أسفله.`,
    trapCode: 'HYPOTHESIS_AND_JUSTIFICATION_WRONG',
    askQuestionAr: `أخطأت في المصادقة على الفرضية في حالة «${item.titleAr}». اشرح لي خطوات المصادقة على الفرضية من الصفر.`,
    askOrigine: 'manhadjiya-drill-hyp',
  };
}

/**
 * Drill 4: Part III Synthesis & Genetic -6 Nucleotides Trap
 */
export function buildPart3CaptainReaction(
  item: Part3GeneticCase,
  evalResult: { isCorrect: boolean; ruleAr: string; trapAr: string },
): ManhadjiyaCaptainReaction {
  if (evalResult.isCorrect) {
    return {
      tone: 'success',
      labelAr: 'كوتش سينا (أستاذ المنهجية) · أحسنت — كسرتَ فخ الباك!',
      messageAr: `برافو يا بطل! إجابتك دقيقة 100% وتفاديتَ أحد أشهر فخاخ التصحيح الوزاري. القاعدة الثابتة: ${evalResult.ruleAr}`,
      askQuestionAr: `أعطني مثالاً إضافياً لتثبيت قاعدة: ${item.titleAr}`,
      askOrigine: 'manhadjiya-drill-part3',
    };
  }

  return {
    tone: 'trap',
    labelAr: 'كوتش سينا (أستاذ المنهجية) · وقعتَ في فخ وزاري مشهور!',
    messageAr: `مليح اللي طحت فيه اليوم قبل يوم الباك! الفخ: ${evalResult.trapAr} — احفظ القاعدة: ${evalResult.ruleAr}`,
    trapCode: 'PART3_OR_GENETIC_TRAP',
    askQuestionAr: `وقعت في فخ «${item.titleAr}». اشرح لي القاعدة المنهجية الصحيحة خطوة بخطوة.`,
    askOrigine: 'manhadjiya-drill-part3',
  };
}

/**
 * Self-Grader (المصحّح الذاتي inside ManhadjiyaView -> evaluate)
 */
export function buildGraderCaptainReaction(params: {
  presetTitleAr: string;
  methodologyScore10: number;
  scienceScore10: number;
  firstFailedStepLabelAr?: string;
  firstFailedStepReasonAr?: string;
  missingKeywords?: string[];
  estimatedOnFive?: number;
}): ManhadjiyaCaptainReaction {
  const {
    presetTitleAr,
    methodologyScore10,
    scienceScore10,
    firstFailedStepLabelAr,
    firstFailedStepReasonAr,
    missingKeywords = [],
    estimatedOnFive,
  } = params;

  const scoreSuffix =
    typeof estimatedOnFive === 'number' ? ` (~${estimatedOnFive}/5 ONEC)` : '';
  const topMissing = missingKeywords.slice(0, 3);
  const missingHint =
    topMissing.length > 0 ? ` الكلمات الناقصة: «${topMissing.join('»، «')}».` : '';

  if (methodologyScore10 >= 7 && scienceScore10 >= 7) {
    return {
      tone: 'success',
      isCorrect: true,
      labelAr: `كوتش سينا · إجابة صحيحة بمستوى البكالوريا!${scoreSuffix}`,
      messageAr: `أحسنت يا بطل! جمعتَ بين البنية المنهجية (${methodologyScore10}/10) والمصطلحات العلمية (${scienceScore10}/10).${missingHint ? ` لتحقيق العلامة الكاملة أضف:${missingHint}` : ' تحقّق الآن من شبكة المؤشرات الرسمية لتضمن العلامة الكاملة.'}`,
      askQuestionAr: `حصلت على ${methodologyScore10}/10 منهجية و${scienceScore10}/10 علمياً في «${presetTitleAr}». كيف أصل لـ 10/10؟`,
      askOrigine: 'manhadjiya-evaluate',
    };
  }

  if (methodologyScore10 < 7) {
    const missingDetail = firstFailedStepLabelAr
      ? ` الخطأ الأوّل: «${firstFailedStepLabelAr}»${firstFailedStepReasonAr ? ` (${firstFailedStepReasonAr})` : ''}.`
      : '';
    return {
      tone: 'trap',
      isCorrect: false,
      labelAr: `كوتش سينا · خطأ منهجي — البنية ناقصة (${methodologyScore10}/10)${scoreSuffix}`,
      messageAr: `انتبه يا بطل! إجابتك حالياً ناقصة منهجياً.${missingDetail}${missingHint} عدّل صياغتك وأعد التحقق فوراً!`,
      trapCode: 'GRADER_METHODO_LOW',
      askQuestionAr: `حصلت على ${methodologyScore10}/10 في منهجية «${presetTitleAr}». كيف أُصلح صياغتي المنهجية؟`,
      askOrigine: 'manhadjiya-evaluate',
    };
  }

  return {
    tone: 'trap',
    isCorrect: false,
    labelAr: `كوتش سينا · المنهجية صحيحة لكن المصطلحات ناقصة (${scienceScore10}/10)${scoreSuffix}`,
    messageAr: `بنيتك المنهجية صحيحة (${methodologyScore10}/10)، لكنك نسيت مصطلحات علمية أساسية في سلم التنقيط!${missingHint} أضفها في صياغتك لترتفع نقطتك فوراً.`,
    trapCode: 'GRADER_SCIENCE_LOW',
    askQuestionAr: `منهجيتي جيدة (${methodologyScore10}/10) لكن رصد المصطلحات العلمية (${scienceScore10}/10) ناقص في «${presetTitleAr}». ما الكلمات المفتاحية الواجب ذكرها؟`,
    askOrigine: 'manhadjiya-evaluate',
  };
}

/**
 * Tool 1 (فكّك تعليمة): Instant Right/Wrong Captain Reflex Check before copying steps
 */
export function buildDecomposerReflexCaptainReaction(params: {
  consigneTextAr: string;
  chosenFamilyLabelAr: string;
  expectedFamilyLabelAr: string;
  expectedChecklistTitleAr: string;
  isCorrect: boolean;
  darijaSecretAr: string;
}): ManhadjiyaCaptainReaction {
  const {
    consigneTextAr,
    chosenFamilyLabelAr,
    expectedFamilyLabelAr,
    expectedChecklistTitleAr,
    isCorrect,
    darijaSecretAr,
  } = params;

  if (isCorrect) {
    return {
      tone: 'success',
      labelAr: 'كوتش سينا · برافو! إجابة صحيحة ✓',
      messageAr: `أحسنت يا بطل! اصطدتَ بدقة نوع المطلوب («${expectedFamilyLabelAr}» ← ${expectedChecklistTitleAr}). سرّ كوتش سينا: ${darijaSecretAr}`,
      askQuestionAr: `أعطني مثالاً تطبيقياً لكيفية الإجابة على هذه التعليمة: ${consigneTextAr}`,
      askOrigine: 'manhadjiya-decomposer-check',
    };
  }

  return {
    tone: 'trap',
    labelAr: 'كوتش سينا · خطأ منهجي ✗ — راجع الفعل الأدائي!',
    messageAr: `اخترتَ «${chosenFamilyLabelAr}»، لكن الصحيح في هذه التعليمة هو «${expectedFamilyLabelAr}» (${expectedChecklistTitleAr})! في الباك، الخلط بين الأفعال يضيّع نصف النقطة مباشرةً.`,
    trapCode: 'DECOMPOSER_FAMILY_MISMATCH',
    askQuestionAr: `أخطأت فاخترت «${chosenFamilyLabelAr}» بدل «${expectedFamilyLabelAr}» في التعليمة: ${consigneTextAr}. كيف أميّز بينهما؟`,
    askOrigine: 'manhadjiya-decomposer-check',
  };
}

/**
 * Model Methodology Exercises (دفتر تمارين المنهجية 23 تمرين)
 */
export function buildMethodoRecallCaptainReaction(params: {
  questionAr: string;
  exerciseIndex: number;
  matchedCount: number;
  totalCount: number;
  coveragePct: number;
}): ManhadjiyaCaptainReaction {
  const { questionAr, exerciseIndex, matchedCount, totalCount, coveragePct } = params;

  if (coveragePct >= 70) {
    return {
      tone: 'success',
      labelAr: `كوتش سينا (أستاذ المنهجية) · تغطية ممتازة (${coveragePct}%)!`,
      messageAr: `رائع يا بطل! أصبتَ ${matchedCount} من أصل ${totalCount} كلمات مفتاحية ينتظرها مصحّح الباك. قارن صياغتك بالجواب النموذجي ثم علّم التمرين كمتقَن.`,
      askQuestionAr: `أعطني مثالاً تطبيقياً من البكالوريا حول: ${questionAr}`,
      askOrigine: `methodo-ex-${exerciseIndex}`,
    };
  }

  const missing = Math.max(0, totalCount - matchedCount);
  return {
    tone: 'trap',
    labelAr: `كوتش سينا (أستاذ المنهجية) · ناقصك ${missing} كلمات مفتاحية (${coveragePct}%)`,
    messageAr: `بداية طيبة، لكنك ذكرتَ ${matchedCount} فقط من أصل ${totalCount} مصطلحات أساسية في سلم التنقيط! ركّز على الكلمات باللون الأصفر أسفله وأعد صياغة جملتين تضمهما.`,
    trapCode: 'RECALL_LOW_COVERAGE',
    askQuestionAr: `كيف أوظّف الكلمات المفتاحية المطلوبة في تمرين: ${questionAr}؟`,
    askOrigine: `methodo-ex-${exerciseIndex}`,
  };
}
