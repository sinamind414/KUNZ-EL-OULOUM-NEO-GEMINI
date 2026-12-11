// src/lib/bacDiagnosticEngine.ts
// Pure 3-minute BAC SVT Diagnostic Engine ("علاش تجيب 7 في العلوم؟")
// Separates Knowledge (المعارف) from ONEC Methodology (المنهجية) so Algerian
// students who binge YouTube (Chaouche / Ketfi) immediately see WHY they lose
// points on exams and get a real, earned baseline instead of fake default scores.

import type { ChecklistId } from './methodoEngine';

export type DiagnosticDimension = 'knowledge' | 'analysis' | 'problem' | 'deduction';

export interface DiagnosticOption {
  id: 'a' | 'b' | 'c';
  textAr: string;
  isCorrect: boolean;
  /** Short BAC-teacher feedback explaining the exact ONEC trap or win */
  feedbackAr: string;
}

export interface DiagnosticQuestion {
  id: string;
  stepNumber: number;
  dimension: DiagnosticDimension;
  dimensionLabelAr: string;
  tagAr: string;
  contextAr: string;
  questionAr: string;
  options: [DiagnosticOption, DiagnosticOption, DiagnosticOption];
}

export type DiagnosticProfileId =
  | 'youtube_trap'       // High knowledge, weak methodology (the classic 7/20 Chaouche/Ketfi student!)
  | 'methodo_ready'      // Solid methodology, needs knowledge consolidation
  | 'dual_foundation'    // Needs both knowledge & methodology foundation
  | 'bac_contender';     // Strong in both — ready for 16-19/20 polish

export interface BacDiagnosticResult {
  completedAt: string;
  answers: Record<string, 'a' | 'b' | 'c'>;
  knowledgeCorrect: number;
  knowledgeTotal: number;
  methodoCorrect: number;
  methodoTotal: number;
  knowledgeScore20: number;
  methodoScore20: number;
  estimatedBac20: number;
  profileId: DiagnosticProfileId;
  headlineAr: string;
  captainVerdictAr: string;
  priorityActionLabelAr: string;
  priorityTarget: 'manhadjiya' | 'taalam';
  weakestDimensionLabelAr: string;
  /** Real earned radar baseline to replace fake 29% defaults */
  radarSeed: Record<ChecklistId, number>;
}

export const DIAGNOSTIC_STORAGE_KEY = 'kunz_bac_diagnostic_v1';

/**
 * 4 high-signal BAC SVT diagnostic questions valid for BOTH
 * العلوم التجريبية and شعبة رياضيات (Unit 1 + Universal ONEC Manhadjiya).
 */
export const BAC_DIAGNOSTIC_QUESTIONS: readonly DiagnosticQuestion[] = [
  {
    id: 'diag_q1_knowledge',
    stepNumber: 1,
    dimension: 'knowledge',
    dimensionLabelAr: 'المعارف (فهم الدرس)',
    tagAr: 'سؤال 1/4 · اختبار المعارف',
    contextAr:
      'أثناء عملية الاستنساخ في النواة، يرتبط إنزيم ARN بوليميراز بالسلسلة المستنسخة للـ ADN لتركيب خيط ARNm.',
    questionAr: 'في أي اتجاه يقرأ ARN بوليميراز السلسلة المستنسخة، وما هو اتجاه بناء الـ ARNm؟',
    options: [
      {
        id: 'a',
        textAr: "يقرأ السلسلة المستنسخة من 3' نحو 5'، ويبني الـ ARNm في الاتجاه 5' نحو 3'.",
        isCorrect: true,
        feedbackAr: 'ممتاز! معارفك في الدرس حاضرة — تضاد الاتجاهين قاعدة ذهبية في الباك.',
      },
      {
        id: 'b',
        textAr: "يقرأ السلسلة المستنسخة من 5' نحو 3'، ويبني الـ ARNm في نفس الاتجاه 5' نحو 3'.",
        isCorrect: false,
        feedbackAr: "فخ شائع! القراءة دائماً 3'→5' لتضاد السلسلتين، بينما البناء دائماً 5'→3'.",
      },
      {
        id: 'c',
        textAr: 'الاتجاه غير مهم ما دامت القواعد الآزوتية متكاملة (A مع U و C مع G).',
        isCorrect: false,
        feedbackAr: 'في الباك، خطأ في الاتجاه يقلب تسلسل الرامزات ويلغي علامة السؤال بالكامل.',
      },
    ],
  },
  {
    id: 'diag_q2_analysis_trap',
    stepNumber: 2,
    dimension: 'analysis',
    dimensionLabelAr: 'فخ التحليل ≠ التفسير',
    tagAr: 'سؤال 2/4 · فخ 7/20 رقم 1',
    contextAr:
      'منحنى يبيّن انخفاض نسبة تركيب الـ ARNm البكتيري من 100% إلى 12% عند إضافة المضاد الحيوي Rifamycine (تركيز 2 µg/mL). التعليمة: «حلّل المنحنى».',
    questionAr: 'أي إجابة تمنحك العلامة الكاملة عند مصحّح البكالوريا (ONEC)؟',
    options: [
      {
        id: 'a',
        textAr:
          'نفسّر ذلك بأن الريفاميسين يرتبط بالموقع الفعّال لـ ARN بوليميراز ويمنع الاستنساخ، وهذا يثبت أنه مضاد حيوي فعّال.',
        isCorrect: false,
        feedbackAr:
          'هذا أكبر فخ يطيّح النقطة إلى 7/20! أنت قفزت مباشرة إلى «التفسير» ونسيت «التحليل» (العنوان + القيم + التغيّر + الاستنتاج).',
      },
      {
        id: 'b',
        textAr:
          'يمثّل المنحنى تغيّرات نسبة تركيب ARNm بدلالة تركيز الريفاميسين، حيث نلاحظ انخفاضاً حاداً من 100% إلى 12% عند 2 µg/mL، ومنه نستنتج أن الريفاميسين يثبّط تركيب الـ ARNm (الاستنساخ).',
        isCorrect: true,
        feedbackAr:
          'برافو! طبّقت القاعدة الرسمية: تعريف الوثيقة + قراءة بالأرقام + استنتاج جزئي — هكذا تُؤخذ النقطة الكاملة.',
      },
      {
        id: 'c',
        textAr: 'المنحنى نازل نحو الأسفل وهذا يعني أن البكتيريا تموت بسبب الدواء.',
        isCorrect: false,
        feedbackAr:
          'وصف عام بدون أرقام ولا مصطلحات علمية (تركيب ARNm / تثبيط الاستنساخ) = 0.25 فقط في سلم ONEC.',
      },
    ],
  },
  {
    id: 'diag_q3_problem_hunt',
    stepNumber: 3,
    dimension: 'problem',
    dimensionLabelAr: 'صيد المشكل والهدف',
    tagAr: 'سؤال 3/4 · مفتاح التمرين',
    contextAr:
      '«تُستعمل المضادات الحيوية لعلاج الالتهابات البكتيرية. وبغرض تحديد مستوى تأثير المضاد الحيوي الأمانيتين (α-amanitine) على تركيب البروتين، نُجري التجارب التالية في وسط يحتوي على أحماض أمينية موسومة.»',
    questionAr: 'ما الجملة التي تحمل «هدف التمرين» والتي يجب أن تجيب عنها في الخاتمة/الاستدلال؟',
    options: [
      {
        id: 'a',
        textAr: 'تُستعمل المضادات الحيوية لعلاج الالتهابات البكتيرية.',
        isCorrect: false,
        feedbackAr: 'هذه مجرد جملة سياق تمهيدية، وليست المشكل العلمي المطلوب حلّه.',
      },
      {
        id: 'b',
        textAr: 'نُجري التجارب في وسط يحتوي على أحماض أمينية موسومة.',
        isCorrect: false,
        feedbackAr: 'هذه الشروط التجريبية (التقنية) وليست هدف التمرين.',
      },
      {
        id: 'c',
        textAr: 'بغرض تحديد مستوى تأثير المضاد الحيوي الأمانيتين على تركيب البروتين.',
        isCorrect: true,
        feedbackAr: 'قنّاص منهجية! عبارة «بغرض / قصد / لمعرفة» هي البوصلة التي تربط بها كل استنتاجاتك.',
      },
    ],
  },
  {
    id: 'diag_q4_deduction',
    stepNumber: 4,
    dimension: 'deduction',
    dimensionLabelAr: 'الاستنتاج العلمي الدقيق',
    tagAr: 'سؤال 4/4 · سلاح العلامة 17+',
    contextAr:
      'في وسط خلوي به أحماض أمينية موسومة + ريبوزومات + ARNm جاهز، أضفنا مادة (X) فاستمرّ تركيب الـ ARNm طبيعياً (100%) لكن توقّف دمج الأحماض الأمينية (0%).',
    questionAr: 'ما هو «الاستنتاج» العلمي الصحيح الذي لا يُعتبر مجرد إعادة للنتائج؟',
    options: [
      {
        id: 'a',
        textAr: 'نستنتج أن نسبة الـ ARNm بقيت 100% ونسبة دمج الأحماض الأمينية أصبحت 0%.',
        isCorrect: false,
        feedbackAr: 'انتبه! هذه «إعادة للملاحظة» وليست استنتاجاً — المصحح يعطيها 0/0.5.',
      },
      {
        id: 'b',
        textAr: 'نستنتج أن المادة (X) لا تؤثّر على الاستنساخ بل تثبّط مرحلة الترجمة (تركيب البروتين على مستوى الريبوزوم).',
        isCorrect: true,
        feedbackAr: 'ممتاز! هذا استنتاج حقيقي يقدّم معلومة جديدة لم تُذكر حرفياً في المعطيات.',
      },
      {
        id: 'c',
        textAr: 'نستنتج أن المادة (X) خطيرة جداً على الخلية ويجب تجنّبها طبياً.',
        isCorrect: false,
        feedbackAr: 'هذا تعليق أدبي عام لا علاقة له بالمستوى الجزيئي المطلوب في علوم الطبيعة.',
      },
    ],
  },
];

export function evaluateBacDiagnostic(
  answers: Record<string, 'a' | 'b' | 'c'>,
): BacDiagnosticResult {
  let knowledgeCorrect = 0;
  let knowledgeTotal = 0;
  let methodoCorrect = 0;
  let methodoTotal = 0;

  const wrongDimensions: DiagnosticDimension[] = [];

  for (const q of BAC_DIAGNOSTIC_QUESTIONS) {
    const picked = answers[q.id];
    const correctOption = q.options.find((o) => o.isCorrect);
    const isRight = Boolean(picked && correctOption && picked === correctOption.id);

    if (q.dimension === 'knowledge') {
      knowledgeTotal += 1;
      if (isRight) knowledgeCorrect += 1;
      else wrongDimensions.push('knowledge');
    } else {
      methodoTotal += 1;
      if (isRight) methodoCorrect += 1;
      else wrongDimensions.push(q.dimension);
    }
  }

  // Scale realistically onto /20 (BAC SVT weighs Methodology ~65% and Knowledge ~35%)
  const knowledgeScore20 = Math.round((knowledgeCorrect / Math.max(1, knowledgeTotal)) * 16 + 2); // 2 or 18
  const methodoRatio = methodoCorrect / Math.max(1, methodoTotal);
  const methodoScore20 = Math.round(methodoRatio * 15 + 3); // 3, 8, 13, 18
  const estimatedBac20 = Math.min(
    18.5,
    Math.max(4, Math.round((knowledgeScore20 * 0.35 + methodoScore20 * 0.65) * 2) / 2),
  );

  let profileId: DiagnosticProfileId;
  let headlineAr: string;
  let captainVerdictAr: string;
  let priorityActionLabelAr: string;
  let priorityTarget: 'manhadjiya' | 'taalam';

  if (knowledgeCorrect === knowledgeTotal && methodoCorrect <= 1) {
    profileId = 'youtube_trap';
    headlineAr = 'كشفنا السرّ! فاهم الدرس بصح المنهجية هي اللي هابطة نقطتك';
    captainVerdictAr =
      `معارفك ممتازة (${knowledgeScore20}/20)، يعني فيديوهات اليوتيوب راهي داخلة راسك! بصح منهجيتك (${methodoScore20}/20) هي السبب الحقيقي علاش تجيب 7–9 في الفروض: المصحّح ينقّط على خطوات التحليل والاستنتاج، ماشي على الحفظ. 10 أيام تطبيق هنا تطلعلك لـ 15+!`;
    priorityActionLabelAr = 'ابدأ علاج المنهجية الآن (تحدّي 15 دقيقة)';
    priorityTarget = 'manhadjiya';
  } else if (knowledgeCorrect === 0 && methodoCorrect >= 2) {
    profileId = 'methodo_ready';
    headlineAr = 'منهجيتك مليحة — خاصك تثبيت سريع للمعارف الأساسية!';
    captainVerdictAr =
      `عقلك المنهجي حاضر (${methodoScore20}/20)، لكن ضاعتلك نقطة المعارف (${knowledgeScore20}/20). ركّز 5 دقائق يومياً على الفلاش كارد و"اصطد الخطأ" في الدروس وستقفز علامتك بسرعة.`;
    priorityActionLabelAr = 'ثبّت معارف الوحدة 1 الآن (فلاش كارد + QCM)';
    priorityTarget = 'taalam';
  } else if (knowledgeCorrect === knowledgeTotal && methodoCorrect >= 2) {
    profileId = 'bac_contender';
    headlineAr = 'مستوى قوي! راك على أبواب 16–19 في الباك';
    captainVerdictAr =
      `توازن رائع بين الفهم (${knowledgeScore20}/20) والمنهجية (${methodoScore20}/20)! بقاتلك فقط الدقّة في صياغة الاستدلال والسرعة تحت ضغط الوقت. جرّب المصحّح الذكي ومحاكاة الباك باش تضمن الامتياز.`;
    priorityActionLabelAr = 'اختبر نفسك في المصحّح الذكي (ONEC)';
    priorityTarget = 'manhadjiya';
  } else {
    profileId = 'dual_foundation';
    headlineAr = 'تشخيص صادق: لازم نبنيو الأساس + المنهجية خطوة بخطوة';
    captainVerdictAr =
      `لا تقلق يا بطل! المشكل واضح ومحدّد: المعارف (${knowledgeScore20}/20) والمنهجية (${methodoScore20}/20) يحتاجو تطبيق عملي بدل المشاهدة السلبية. ابدأ بتحدّي 15 دقيقة يومياً وراح تشوف الفرق من الفرض الجاي.`;
    priorityActionLabelAr = 'ابدأ خطة الإنقاذ (تحدّي 15 دقيقة)';
    priorityTarget = 'manhadjiya';
  }

  const dimensionLabelMap: Record<DiagnosticDimension, string> = {
    analysis: 'التحليل ≠ التفسير',
    problem: 'صيد المشكل العلمي والهدف',
    deduction: 'صياغة الاستنتاج العلمي',
    knowledge: 'تثبيت معارف الدرس',
  };
  const weakestDim = wrongDimensions[0] ?? 'deduction';
  const weakestDimensionLabelAr = dimensionLabelMap[weakestDim];

  const analysisScore = answers['diag_q2_analysis_trap'] === 'b' ? 75 : 20;
  const problemScore = answers['diag_q3_problem_hunt'] === 'c' ? 75 : 20;
  const deductionScore = answers['diag_q4_deduction'] === 'b' ? 75 : 20;
  const avgMethodoPct = Math.round((analysisScore + problemScore + deductionScore) / 3);

  const radarSeed: Record<ChecklistId, number> = {
    chk_analyse: analysisScore,
    chk_interpret: Math.max(20, Math.round((analysisScore + deductionScore) / 2)),
    chk_compare: problemScore,
    chk_hypothesis: Math.max(20, Math.round((problemScore + deductionScore) / 2)),
    chk_complex_validate: deductionScore,
    chk_scientific_text: Math.max(20, avgMethodoPct - 5),
    chk_schema: Math.max(20, Math.round((knowledgeScore20 / 20) * 65)),
  };

  return {
    completedAt: new Date().toISOString(),
    answers,
    knowledgeCorrect,
    knowledgeTotal,
    methodoCorrect,
    methodoTotal,
    knowledgeScore20,
    methodoScore20,
    estimatedBac20,
    profileId,
    headlineAr,
    captainVerdictAr,
    priorityActionLabelAr,
    priorityTarget,
    weakestDimensionLabelAr,
    radarSeed,
  };
}

export function loadBacDiagnosticResult(): BacDiagnosticResult | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(DIAGNOSTIC_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<BacDiagnosticResult>;
    if (
      typeof parsed.estimatedBac20 !== 'number' ||
      typeof parsed.knowledgeScore20 !== 'number' ||
      typeof parsed.methodoScore20 !== 'number' ||
      typeof parsed.headlineAr !== 'string'
    ) {
      return null;
    }
    return parsed as BacDiagnosticResult;
  } catch {
    return null;
  }
}

export function saveBacDiagnosticResult(result: BacDiagnosticResult): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(DIAGNOSTIC_STORAGE_KEY, JSON.stringify(result));
  } catch {
    // Ignore storage quota / private mode failures
  }
}

export const DIAGNOSTIC_TARGET_SECONDS = 60;

export interface DiagnosticSpeedSummary {
  elapsedSeconds: number;
  within60s: boolean;
  labelAr: string;
}

export function formatDiagnosticSpeedSummary(
  rawElapsedSeconds: number,
): DiagnosticSpeedSummary {
  const elapsedSeconds = Math.max(1, Math.round(rawElapsedSeconds));
  const within60s = elapsedSeconds <= DIAGNOSTIC_TARGET_SECONDS;
  const labelAr = within60s
    ? `أنهيته في ${elapsedSeconds} ثانية · سرعة ممتازة تحت ضغط الباك!`
    : `أنهيته في ${elapsedSeconds} ثانية · دقّة هادئة (الهدف: أقل من 60 ثانية)`;
  return { elapsedSeconds, within60s, labelAr };
}

export interface DiagnosticPlanStep {
  dayRangeAr: string;
  actionAr: string;
  target: 'manhadjiya' | 'taalam' | 'exp_lab';
}

export function buildDiagnostic7DayPlan(
  result: Pick<BacDiagnosticResult, 'profileId' | 'weakestDimensionLabelAr'>,
): DiagnosticPlanStep[] {
  switch (result.profileId) {
    case 'youtube_trap':
      return [
        {
          dayRangeAr: 'اليوم 1–2',
          actionAr: `علاج فوري لفخ «${result.weakestDimensionLabelAr}» عبر فكّك تعليمة`,
          target: 'manhadjiya',
        },
        {
          dayRangeAr: 'اليوم 3–5',
          actionAr: 'تطبيق عملي في مختبر التقنيات التجريبية (الهجرة + الإشعاع الذاتي)',
          target: 'exp_lab',
        },
        {
          dayRangeAr: 'اليوم 6–7',
          actionAr: 'اختبار كتابي في المصحّح الذكي (ONEC) لتجاوز حاجز 14/20',
          target: 'manhadjiya',
        },
      ];
    case 'methodo_ready':
      return [
        {
          dayRangeAr: 'اليوم 1–3',
          actionAr: 'جولة «اصطد الخطأ العلمي» + فلاش كارد الوحدة 1 و 2 (5 دقايق يومياً)',
          target: 'taalam',
        },
        {
          dayRangeAr: 'اليوم 4–5',
          actionAr: 'ربط الدروس بالتقنيات المخبرية داخل مختبر التقنيات التجريبية',
          target: 'exp_lab',
        },
        {
          dayRangeAr: 'اليوم 6–7',
          actionAr: 'مراجعة ذكية سريعة + 10 أسئلة QCM رسمية لتثبيت الكلمات المفتاحية',
          target: 'taalam',
        },
      ];
    case 'bac_contender':
      return [
        {
          dayRangeAr: 'اليوم 1–2',
          actionAr: 'مبارزات الأفعال الإجرائية ومختبر التقنيات لتفادي أي فخ خفي',
          target: 'exp_lab',
        },
        {
          dayRangeAr: 'اليوم 3–5',
          actionAr: 'صياغة إجابة كاملة في المصحّح الذكي ومطابقتها مع سلم ONEC',
          target: 'manhadjiya',
        },
        {
          dayRangeAr: 'اليوم 6–7',
          actionAr: 'تمرين زمني سريع لتثبيت العلامة فوق 17/20 تحت ضغط الوقت',
          target: 'manhadjiya',
        },
      ];
    default:
      return [
        {
          dayRangeAr: 'اليوم 1–2',
          actionAr: 'تثبيت الأساس عبر «اصطد الخطأ العلمي» وفلاش كارد الوحدة 1',
          target: 'taalam',
        },
        {
          dayRangeAr: 'اليوم 3–5',
          actionAr: `إتقان «${result.weakestDimensionLabelAr}» خطوة بخطوة مع كوتش سينا`,
          target: 'manhadjiya',
        },
        {
          dayRangeAr: 'اليوم 6–7',
          actionAr: 'تجربة عملية في مختبر التقنيات لترسيخ قراءة الوثائق العلمية',
          target: 'exp_lab',
        },
      ];
  }
}

