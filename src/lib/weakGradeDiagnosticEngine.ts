// src/lib/weakGradeDiagnosticEngine.ts
// Pure engine for the 60-second behavioral & methodological diagnostic:
// "نقرا بزاف بصح نقطتي ضعيفة، علاش؟"
// Pinpoints the real root cause of BAC SVT grade leaks (distraction, comfort-zone drills,
// volume without error notebook, action-verb confusion, exam stress/time) and prescribes
// the exact in-app workshop in 1 click.

import { readEncryptedStorage, writeEncryptedStorage } from './secureLocalStorage';

export type WeakGradeCauseId =
  | 'distraction'
  | 'comfort_zone'
  | 'no_error_log'
  | 'verb_confusion'
  | 'exam_stress';

export type PrescriptionActionId =
  | 'active_session_15m'
  | 'paper_challenge_25m'
  | 'verb_duels'
  | 'decomposer'
  | 'taalam_bugs';

export interface WeakGradeOption {
  id: string;
  labelAr: string;
  cause: WeakGradeCauseId;
  weight: number;
}

export interface WeakGradeQuestion {
  id: string;
  promptAr: string;
  options: readonly [WeakGradeOption, WeakGradeOption, WeakGradeOption];
}

export interface WeakGradePrescription {
  causeId: WeakGradeCauseId;
  titleAr: string;
  diagnosisAr: string;
  estimatedLeakAr: string;
  actionPlanAr: readonly [string, string, string];
  prescriptionAction: PrescriptionActionId;
  prescriptionCtaAr: string;
}

export const WEAK_GRADE_QUESTIONS: readonly WeakGradeQuestion[] = [
  {
    id: 'wg-q1',
    promptAr: '1. عندما تفتح مراجعة SVT في المساء، ماذا يحدث غالباً في أول 20 دقيقة؟',
    options: [
      {
        id: 'wg-q1-a',
        labelAr: 'أتشتّت بين إشعارات الهاتف وفيديوهات يوتيوب دون حل فعلي',
        cause: 'distraction',
        weight: 3,
      },
      {
        id: 'wg-q1-b',
        labelAr: 'أعيد قراءة الملخصات وتمارين سهلة أعرف حلّها مسبقاً',
        cause: 'comfort_zone',
        weight: 3,
      },
      {
        id: 'wg-q1-c',
        labelAr: 'أحلّ الكثير من التمارين بسرعة ثم أنتقل للتالي دون تدوين أخطائي',
        cause: 'no_error_log',
        weight: 3,
      },
    ],
  },
  {
    id: 'wg-q2',
    promptAr: '2. عند استلام ورقة الفرض أو الاختبار، أين تضيع أغلب نقاطك؟',
    options: [
      {
        id: 'wg-q2-a',
        labelAr: 'أخلط بين «حلّل» و«فسّر» أو أكتب «ربما» في الفرضية',
        cause: 'verb_confusion',
        weight: 3,
      },
      {
        id: 'wg-q2-b',
        labelAr: 'أرتبك أمام التمرين 3 الطويل وينتهي الوقت قبل إكمال الصياغة',
        cause: 'exam_stress',
        weight: 3,
      },
      {
        id: 'wg-q2-c',
        labelAr: 'أكرّر نفس الفخاخ التي أخطأت فيها في تمارين الليسي ولي كور',
        cause: 'no_error_log',
        weight: 3,
      },
    ],
  },
  {
    id: 'wg-q3',
    promptAr: '3. كيف تتعامل مع وثيقة أو جزيئة دوائية جديدة لم ترها في القسم؟',
    options: [
      {
        id: 'wg-q3-a',
        labelAr: 'أشعر بالتوتر وأظن أنني نسيت الدرس فأتوقف عن المحاولة',
        cause: 'exam_stress',
        weight: 3,
      },
      {
        id: 'wg-q3-b',
        labelAr: 'أكتب فقرة الدرس المحفوظة كما هي دون استغلال أرقام الوثيقة',
        cause: 'comfort_zone',
        weight: 3,
      },
      {
        id: 'wg-q3-c',
        labelAr: 'أقرأ التعليمة بسرعة فأُجيب عن شيء آخر غير المطلوب',
        cause: 'verb_confusion',
        weight: 3,
      },
    ],
  },
  {
    id: 'wg-q4',
    promptAr: '4. هل تكتب إجابات طويلة على ورقة مزدوجة قبل الامتحان؟',
    options: [
      {
        id: 'wg-q4-a',
        labelAr: 'نادراً — أكتفي بالمشاهدة على الهاتف أو قراءة الحلول النموذجية بعيني',
        cause: 'comfort_zone',
        weight: 3,
      },
      {
        id: 'wg-q4-b',
        labelAr: 'أبدأ الكتابة ثم أتوقف بسبب الهاتف أو الملل بعد 10 دقائق',
        cause: 'distraction',
        weight: 3,
      },
      {
        id: 'wg-q4-c',
        labelAr: 'أكتب لكن دون مقارنة صارمة بباريم التنقيط الرسمي ONEC',
        cause: 'no_error_log',
        weight: 2,
      },
    ],
  },
  {
    id: 'wg-q5',
    promptAr: '5. ما أكثر إحساس يرافقك بعد 10 ساعات SVT أسبوعياً (ليسي + لي كور)؟',
    options: [
      {
        id: 'wg-q5-a',
        labelAr: 'أفهم الشرح عند الأستاذ لكنني لا أعرف من أين أبدأ الإجابة وحدي',
        cause: 'verb_confusion',
        weight: 3,
      },
      {
        id: 'wg-q5-b',
        labelAr: 'أخاف من نسيان المعلومات أو التجمّد يوم الامتحان',
        cause: 'exam_stress',
        weight: 3,
      },
      {
        id: 'wg-q5-c',
        labelAr: 'الوقت يضيع بين التصفح والفيديوهات الطويلة دون نتيجة ملموسة',
        cause: 'distraction',
        weight: 3,
      },
    ],
  },
] as const;

const PRESCRIPTIONS: Record<WeakGradeCauseId, WeakGradePrescription> = {
  distraction: {
    causeId: 'distraction',
    titleAr: 'التشتّت والاستهلاك السلبي (وهم المراجعة)',
    diagnosisAr:
      'مشكلتك ليست نقص الذكاء ولا نقص الساعات، بل التصفح السلبي وتشتّت الانتباه. 15 دقيقة نشطة بوضع التركيز تساوي ساعتين من مشاهدة الفيديوهات.',
    estimatedLeakAr: '~3.5 إلى 4.5 نقاط ضائعة',
    actionPlanAr: [
      'أطلق جلسة «تحدي اليوم · 15 دقيقة» في وضع التركيز الكامل كل مساء.',
      'استبدل الفيديوهات الطويلة باختبار منهجي نشط لمدّة 3 دقائق بعد الدرس.',
      'اجعل هاتفك أداة قرار وتفاعل لا أداة مشاهدة صامتة.',
    ],
    prescriptionAction: 'active_session_15m',
    prescriptionCtaAr: 'ابدأ جلسة التركيز النشط الآن (15 دقيقة)',
  },
  comfort_zone: {
    causeId: 'comfort_zone',
    titleAr: 'فخ منطقة الراحة والحفظ المجاني (غياب الورقة)',
    diagnosisAr:
      'تقضي وقتك في تمارين سهلة أو قراءة الحلول بالعين فقط، فتُصاب بالصدمة أمام تمرين 7 و8 نقاط ذي جزيئة جديدة على الورقة.',
    estimatedLeakAr: '~3.0 إلى 4.5 نقاط ضائعة',
    actionPlanAr: [
      'خصّص 25 دقيقة كل جمعة أو سبت لـ «تحدّي الورقة» على ورقة مزدوجة حقيقية.',
      'تدرّب على وضعيات «كاميليون» بجزيئات جديدة لكسر الحفظ الآلي.',
      'قيّم ورقتك ذاتياً بالقلم الأحمر وفق 4 معايير ONEC الصارمة.',
    ],
    prescriptionAction: 'paper_challenge_25m',
    prescriptionCtaAr: 'افتح تحدّي الورقة (25 دقيقة) الآن',
  },
  no_error_log: {
    causeId: 'no_error_log',
    titleAr: 'الكمّية بلا «كارني أخطاء» (تكرار نفس الفخاخ)',
    diagnosisAr:
      'تحلّ الكثير من التمارين لكنك لا تحفظ أخطاءك المنهجية ولا تراجعها بعد 3 و7 أيام؛ فتعود نفس الهفوات في كل فرض.',
    estimatedLeakAr: '~2.5 إلى 3.5 نقاط ضائعة',
    actionPlanAr: [
      'استعمل «اصطد الخطأ العلمي (3 د)» يومياً لاكتشاف فخاخ التصحيح.',
      'التزم بخطوة «الثأر من أخطائك» (J+3 / J+7) داخل جلسة 15 دقيقة.',
      'قبل كل فرض، افتح «وضع ما قبل الفرض» لمراجعة أخطر 3 فخاخ في الوحدة.',
    ],
    prescriptionAction: 'taalam_bugs',
    prescriptionCtaAr: 'ابدأ ورشة «اصطد الخطأ العلمي (3 د)»',
  },
  verb_confusion: {
    causeId: 'verb_confusion',
    titleAr: 'الخلط في الأفعال الأدائية وهيكلة المهمة المركّبة',
    diagnosisAr:
      'أنت تفهم الدرس علمياً لكنك تخسر نقاطاً سهلة بسبب الخلط بين «حلّل» و«فسّر»، أو نسيان استغلال كل شكل قبل التركيب والمصادقة.',
    estimatedLeakAr: '~3.5 إلى 5.0 نقاط ضائعة',
    actionPlanAr: [
      'ابدأ دائماً بتفكيك التعليمة عبر أداة «فكّك تعليمة» قبل كتابة أي سطر.',
      'تدرّب على بطاقات «قبل / بعد ONEC» ومبارزات الأفعال (حلّل ≠ فسّر).',
      'طبّق قاعدة: استغلال أ ← استغلال ب ← ربط ← مصادقة مزدوجة بدون «ربما».',
    ],
    prescriptionAction: 'decomposer',
    prescriptionCtaAr: 'افتح ورشة «فكّك تعليمة» الآن',
  },
  exam_stress: {
    causeId: 'exam_stress',
    titleAr: 'التوتر وتسيير الوقت أمام المسعى العلمي',
    diagnosisAr:
      'الضغط النفسي أمام طول التمرين 3 يجعلك تبدأ التحرير العشوائي فيضيع الوقت. الحل هو التدرّب بوقت مضبوط ومنهجية ثابتة لا تتغير.',
    estimatedLeakAr: '~2.5 إلى 4.0 نقاط ضائعة',
    actionPlanAr: [
      'تدرّب أسبوعياً على «تحدّي الورقة» بمؤقت 25 دقيقة حقيقي لبناء الهدوء.',
      'استعمل خطة تفكيك التعليمة الـ 4 خطوات لتعرف دائماً من أين تبدأ.',
      'تدرّب على الإجابة الشفهية السريعة (20 ثا) لترتيب أفكارك قبل الكتابة.',
    ],
    prescriptionAction: 'paper_challenge_25m',
    prescriptionCtaAr: 'جرّب تحدّي الورقة الموقّت (25 د)',
  },
};

const WEAK_GRADE_RESULT_KEY = 'kunz_weak_grade_diagnostic_v1';

export function diagnoseWeakGradeCause(
  answers: Readonly<Record<string, string>>,
): WeakGradePrescription {
  const scores: Record<WeakGradeCauseId, number> = {
    distraction: 0,
    comfort_zone: 0,
    no_error_log: 0,
    verb_confusion: 0,
    exam_stress: 0,
  };

  for (const q of WEAK_GRADE_QUESTIONS) {
    const pickedId = answers[q.id];
    const opt = q.options.find((o) => o.id === pickedId);
    if (opt) {
      scores[opt.cause] += opt.weight;
    }
  }

  let topCause: WeakGradeCauseId = 'verb_confusion';
  let bestScore = -1;
  (Object.keys(scores) as WeakGradeCauseId[]).forEach((cause) => {
    if (scores[cause] > bestScore) {
      bestScore = scores[cause];
      topCause = cause;
    }
  });

  return PRESCRIPTIONS[topCause];
}

export function loadSavedWeakGradePrescription(): WeakGradePrescription | null {
  if (typeof window === 'undefined') return null;
  const res = readEncryptedStorage<{ causeId: WeakGradeCauseId }>(WEAK_GRADE_RESULT_KEY);
  if (res.ok && res.data?.causeId && PRESCRIPTIONS[res.data.causeId]) {
    return PRESCRIPTIONS[res.data.causeId];
  }
  return null;
}

export function saveWeakGradePrescription(causeId: WeakGradeCauseId): void {
  if (typeof window === 'undefined') return;
  writeEncryptedStorage(WEAK_GRADE_RESULT_KEY, { causeId });
}
