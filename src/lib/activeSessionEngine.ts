// src/lib/activeSessionEngine.ts
// Pure engine for the 15-Minute Full-Screen Active Daily Session ("تحدي اليوم · 15 دقيقة")
// and the student's personal Error Notebook (J+3 / J+7 spaced repetition).
//
// 6 Active Timed Steps (00:00 -> 15:00):
//   1. الفخ الصادم (00:00-01:30): Tap the faulty token in a real student copy + visual curve
//   2. البطاقة: قبل / بعد ONEC (01:30-03:30): Red vs Green card + 1-line rule
//   3. الحلبة التفاعلية (03:30-08:30): 3 micro-challenges (Finger Highlight, Complex Task Puzzle, Chameleon)
//   4. إنتاج صوتي سريع (08:30-12:30): 20s voice formulation + 3 ONEC visual rubric checks
//   5. الثأر من أخطائك (12:30-14:15): 2 cards from personal Error Notebook (J+3 / J+7)
//   6. الختام والنقاط المُنقذة (14:15-15:00): Points saved, grade boost, streak validation

import type { ProgramChapterId } from '../data/nationalProgramData';
import type { DrillGraphId } from './drillVisuals';
import {
  pickBeforeAfterCardForChapter,
  type BeforeAfterCard,
} from './beforeAfterCards';
import { readEncryptedStorage, writeEncryptedStorage } from './secureLocalStorage';

export type ActiveSessionStepId =
  | 'shock_trap'
  | 'before_after'
  | 'tactile_arena'
  | 'voice_production'
  | 'error_revenge'
  | 'closure_summary';

export interface ActiveSessionStepMeta {
  id: ActiveSessionStepId;
  index: 1 | 2 | 3 | 4 | 5 | 6;
  labelAr: string;
  timeWindowAr: string;
}

export const ACTIVE_SESSION_STEPS: readonly ActiveSessionStepMeta[] = [
  { id: 'shock_trap', index: 1, labelAr: 'الفخ الصادم', timeWindowAr: '00:00–01:30' },
  { id: 'before_after', index: 2, labelAr: 'قبل / بعد ONEC', timeWindowAr: '01:30–03:30' },
  { id: 'tactile_arena', index: 3, labelAr: 'الحلبة (3 تحديات)', timeWindowAr: '03:30–08:30' },
  { id: 'voice_production', index: 4, labelAr: 'إنتاج صوتي (20 ثا)', timeWindowAr: '08:30–12:30' },
  { id: 'error_revenge', index: 5, labelAr: 'الثأر من أخطائك', timeWindowAr: '12:30–14:15' },
  { id: 'closure_summary', index: 6, labelAr: 'النقاط المُنقذة', timeWindowAr: '14:15–15:00' },
] as const;

export interface ShockTrapChallenge {
  id: string;
  promptContextAr: string;
  figureTitleAr: string;
  drillGraphId: DrillGraphId;
  studentCopyTokens: readonly string[];
  faultyTokenIndex: number;
  redPenExplanationAr: string;
  pointsSaved: number;
}

export interface HighlightChallenge {
  promptLabelAr: string;
  tokens: readonly string[];
  targetIndices: readonly number[];
  explanationAr: string;
}

export interface ComplexPuzzleChallenge {
  titleAr: string;
  correctStepsAr: readonly string[];
  initialOrderIndices: readonly number[];
}

export interface ChameleonChallenge {
  moleculeNameAr: string;
  scenarioAr: string;
  questionAr: string;
  options: readonly [string, string, string];
  correctIndex: 0 | 1 | 2;
  redPenFeedbackAr: string;
}

export interface VoiceProductionPrompt {
  taskTypeAr: string;
  promptAr: string;
  forbiddenWordsAr: readonly string[];
  modelAnswerAr: string;
  rubricChecksAr: readonly [string, string, string];
}

export interface ErrorRevengeCard {
  id: string;
  sourceLabelAr: string;
  trapPromptAr: string;
  options: readonly [string, string];
  correctIndex: 0 | 1;
  ruleAr: string;
  reviewIntervalLabelAr: 'تذكير J+3' | 'تذكير J+7' | 'خطأ مسجّل';
  dueAtIso: string;
  masteredCount: number;
}

export interface ActiveSessionBlueprint {
  chapterId: ProgramChapterId;
  dayNumber: number;
  unitLabelAr: string;
  shockTrap: ShockTrapChallenge;
  beforeAfterCard: BeforeAfterCard;
  highlightChallenge: HighlightChallenge;
  puzzleChallenge: ComplexPuzzleChallenge;
  chameleonChallenge: ChameleonChallenge;
  voicePrompt: VoiceProductionPrompt;
  revengeCards: readonly ErrorRevengeCard[];
}

export interface ActiveSessionScoreSummary {
  totalPointsSaved: number;
  accuracyPct: number;
  xpEarned: number;
  newErrorsLogged: number;
  verdictAr: string;
}

const ERROR_NOTEBOOK_STORAGE_KEY = 'kunz_error_notebook_v2';

const DEFAULT_REVENGE_SEED_CARDS: readonly ErrorRevengeCard[] = [
  {
    id: 'err-seed-rubama',
    sourceLabelAr: 'صياغة الفرضية · ONEC',
    trapPromptAr: 'أي صياغة لفرضية علمية مقبولة رسمياً في بكالوريا SVT الجزائر؟',
    options: [
      'يثبّط المضاد الحيوي نشاط إنزيم ARN بوليميراز فيوقف الاستنساخ.',
      'ربما قد يقوم المضاد الحيوي بتعطيل البروتين نوعاً ما.',
    ],
    correctIndex: 0,
    ruleAr: 'ممنوع استعمال «ربما / قد» في الفرضية التفسيرية؛ تُصاغ بجملة علمية جازمة قابلة للاختبار.',
    reviewIntervalLabelAr: 'تذكير J+3',
    dueAtIso: '2026-01-01',
    masteredCount: 0,
  },
  {
    id: 'err-seed-analyse-interpret',
    sourceLabelAr: 'تحليل المنحنى ≠ التفسير',
    trapPromptAr: 'في تعليمة «حلّل المنحنى»، أي عبارة يُشطب عليها المصحّح بالقلم الأحمر؟',
    options: [
      'تتناقص نسبة دمج U* من 100% إلى 5% عند تركيز 8 µg/mL.',
      'تتناقص نسبة دمج U* لأن الدواء ارتبط بإنزيم ARN بوليميراز ومنع فتح السلسلتين.',
    ],
    correctIndex: 1,
    ruleAr: 'التحليل يقتصر على قراءة التغيرات بقيم ومجالات + استنتاج؛ التفسير (لأن...) يُخصم إذا لم يُطلب.',
    reviewIntervalLabelAr: 'تذكير J+7',
    dueAtIso: '2026-01-01',
    masteredCount: 0,
  },
  {
    id: 'err-seed-geology-subduction',
    sourceLabelAr: 'الجيولوجيا · الغوص',
    trapPromptAr: 'ما الصخر الذي ينصهر جزئياً في مناطق الغوص لتشكيل الماغما الأنديزيتية؟',
    options: [
      'بيريدوتيت برنس الصفيحة الطافية بعد إماهته بالماء المحرّر من الصفيحة الغائصة.',
      'الصفيحة المحيطية الغائصة نفسها.',
    ],
    correctIndex: 0,
    ruleAr: 'القشرة الغائصة تفقد الماء أثناء تحوّلها (HP-BT)، وهذا الماء يُميّه بيريدوتيت الصفيحة الطافية فينصهر جزئياً.',
    reviewIntervalLabelAr: 'تذكير J+3',
    dueAtIso: '2026-01-01',
    masteredCount: 0,
  },
];

const CHAPTER_SHORT_LABELS: Record<ProgramChapterId, string> = {
  u1: 'تركيب البروتين',
  u2: 'بنية البروتين',
  u3: 'النشاط الإنزيمي',
  u4: 'المناعة',
  u5: 'الاتصال العصبي',
  'd2-photo': 'التركيب الضوئي',
  'd2-resp': 'التنفس والتخمر',
  'd2-bilan': 'حوصلة الطاقة',
  'd3-plates': 'تكتونية الصفائح',
  'd3-earth': 'بنية الأرض',
  'd3-struct': 'الغوص والتصادم والتحوّل',
};

function getShockTrapForChapter(chapterId: ProgramChapterId): ShockTrapChallenge {
  if (chapterId === 'd3-plates' || chapterId === 'd3-earth' || chapterId === 'd3-struct') {
    return {
      id: 'shock-geo',
      promptContextAr: 'إجابة تلميذ في تعليمة «حلّل منحنى سرعة الموجات S في منطقة LVZ» — اضغط على الكلمة الفخ التي تُسقط العلامة:',
      figureTitleAr: 'منحنيات سرعة الموجات الزلزالية P و S بدلالة العمق',
      drillGraphId: 'seismic_ps_gutenberg',
      studentCopyTokens: [
        'تنخفض',
        'سرعة',
        'الموجات S',
        'عند عمق',
        '100–250 كم',
        'لأن الأستينوسفير سائل',
        'تماماً.',
      ],
      faultyTokenIndex: 5,
      redPenExplanationAr:
        'فخ مزدوج (-1.5 ن): أولاً الأستينوسفير «صلب مرن/لدن» وليس سائلاً (لأن S لا تختفي فيه)، وثانياً «لأن» تفسير غير مطلوب في التحليل!',
      pointsSaved: 0.75,
    };
  }
  if (chapterId === 'u3') {
    return {
      id: 'shock-u3',
      promptContextAr: 'إجابة تلميذ في تعليمة «اقترح فرضية تفسّر توقف النشاط الإنزيمي عند 70°C» — اضغط على العبارة المرفوضة في ONEC:',
      figureTitleAr: 'تغيّر النشاط الإنزيمي بدلالة درجة الحرارة',
      drillGraphId: 'enzyme_temp_70',
      studentCopyTokens: [
        'ربما',
        'تؤدي',
        'الحرارة المرتفعة',
        'إلى تكسّر',
        'الروابط الضعيفة',
        'وتخريب الموقع الفعّال.',
      ],
      faultyTokenIndex: 0,
      redPenExplanationAr:
        'حظر ONEC (-0.5 إلى -1 ن): كلمة «ربما» ممنوعة في صياغة الفرضية العلمية؛ اكتب مباشرة بصيغة جازمة قابلة للاختبار!',
      pointsSaved: 0.5,
    };
  }
  if (chapterId === 'u4') {
    return {
      id: 'shock-u4',
      promptContextAr: 'إجابة تلميذ حول دور الأجسام المضادة في المناعة الخلطية — اضغط على الخطأ العلمي الفادح:',
      figureTitleAr: 'تجربة غرفة ماربروك والاستجابة المناعية النوعية',
      drillGraphId: 'marbrook_immunity',
      studentCopyTokens: [
        'ترتبط',
        'الأجسام المضادة',
        'نوعياً',
        'بالمستضد',
        'فتقتله وتقضي عليه',
        'مباشرة.',
      ],
      faultyTokenIndex: 4,
      redPenExplanationAr:
        'قلم المصحّح (-1.0 ن): الأجسام المضادة لا تقتل المستضد! بل «تُبطل مفعوله» بتشكيل معقّد مناعي يُسهّل بلعمته.',
      pointsSaved: 0.75,
    };
  }
  if (chapterId === 'u5') {
    return {
      id: 'shock-u5',
      promptContextAr: 'إجابة تلميذ حول آلية عمل الأستيل كولين في المشبك التنبيهي — اضغط على العبارة الخاطئة:',
      figureTitleAr: 'تأثير مادة مثبّطة على النقل المشبكي',
      drillGraphId: 'sarin_synapse',
      studentCopyTokens: [
        'يتثبّت',
        'الأستيل كولين',
        'على مستقبلاته',
        'فتنفتح قنوات Na⁺ الفولطية',
        'في الغشاء بعد المشبكي.',
      ],
      faultyTokenIndex: 3,
      redPenExplanationAr:
        'قلم المصحّح (-1.0 ن): على مستوى الغشاء بعد المشبكي تنفتح قنوات Na⁺ «المبوبة كيميائياً» (وليست الفولطية)!',
      pointsSaved: 0.75,
    };
  }
  if (chapterId === 'd2-photo' || chapterId === 'd2-resp' || chapterId === 'd2-bilan') {
    return {
      id: 'shock-d2',
      promptContextAr: 'إجابة تلميذ حول المرحلة الكيموضوئية للتركيب الضوئي — اضغط على الخطأ المنهجي:',
      figureTitleAr: 'تطور APG و RudP في الضوء والظلام',
      drillGraphId: 'calvin_apg_rudp',
      studentCopyTokens: [
        'ينطلق غاز O₂',
        'أثناء الإضاءة',
        'نتيجة تفكّك CO₂',
        'على مستوى',
        'غشاء التيلاكويد.',
      ],
      faultyTokenIndex: 2,
      redPenExplanationAr:
        'قلم المصحّح (-1.0 ن): غاز O₂ مصدره الأكسدة الضوئية للماء (H₂O) حصراً، وليس تفكّك CO₂!',
      pointsSaved: 0.75,
    };
  }
  return {
    id: 'shock-u1',
    promptContextAr: 'إجابة تلميذ في تعليمة «حلّل المنحنى» — اضغط على الكلمة التي تحوّل التحليل إلى تفسير وتُسقط العلامة:',
    figureTitleAr: 'تأثير الريفامبيسين على نسبة دمج اليوريدين المشع U*',
    drillGraphId: 'rifampicin_arnpol',
    studentCopyTokens: [
      'تتناقص',
      'نسبة دمج U*',
      'من 100%',
      'إلى 5%',
      'لأن الدواء يثبّط',
      'إنزيم ARN بوليميراز',
    ],
    faultyTokenIndex: 4,
    redPenExplanationAr:
      'قلم المصحّح (-1.25 ن): وجود «لأن...» يحوّل التحليل إلى تفسير! في التحليل نقرأ القيم والمجالات ثم نضع استنتاجاً مختصراً فقط.',
    pointsSaved: 0.75,
  };
}

function getArenaForChapter(chapterId: ProgramChapterId): {
  highlight: HighlightChallenge;
  puzzle: ComplexPuzzleChallenge;
  chameleon: ChameleonChallenge;
  voice: VoiceProductionPrompt;
} {
  if (chapterId.startsWith('d3')) {
    return {
      highlight: {
        promptLabelAr: 'ظلّل بالأصبع «الفعل الأدائي» و«القيد المنهجي» في هذه التعليمة الرسمية:',
        tokens: ['اشرح', 'باستغلالك للوثيقتين أ و ب', 'أصل', 'الماغما الأنديزيتية', 'في مناطق الغوص'],
        targetIndices: [0, 1],
        explanationAr: '«اشرح» = مهمة مركّبة؛ «باستغلالك للوثيقتين أ و ب» = إلزامية تفكيك كل وثيقة قبل التركيب.',
      },
      puzzle: {
        titleAr: 'رتّب خطوات المهمة المركّبة «اشرح أصل الماغما في مناطق الغوص» بالترتيب الرسمي:',
        correctStepsAr: [
          '1. استغلال الوثيقة (أ): تتبّع تحوّل الصفيحة الغائصة (شيست أزرق ← إكلوجيت) وتحرّر الماء.',
          '2. استغلال الوثيقة (ب): مقارنة منحنى الصلبوس الجاف والمميّه مع الجيوحراري.',
          '3. الربط والتركيب: الماء المحرّر يُميّه بيريدوتيت الصفيحة الطافية فيخفض درجة انصهاره.',
          '4. المصادقة: تأكيد فرضية الانصهار الجزئي للبيريدوتيت المميّه ونفي انصهار الغائصة.',
        ],
        initialOrderIndices: [2, 0, 3, 1],
      },
      chameleon: {
        moleculeNameAr: 'حالة «كاميليون» · قوس جزر غير مألوف (مريانا)',
        scenarioAr:
          'في منطقة تقارب محيطية–محيطية جديدة، رصد الجيولوجيون صخوراً تحتوي على معدن الغلوكوفان ثم الإكلوجيت على عمق 80 كم.',
        questionAr: 'ما دلالة هذا التحوّل المعدني في صياغتك للمهمة المركّبة؟',
        options: [
          'حدوث غوص ليتوسفير محيطي مع تحوّل (HP-BT) وتجفيف الصخور مما يُميّه البرنس.',
          'حدوث تباعد عند ظهرة محيطية مع تبريد سطحي سريع.',
          'انصهار كلي للغرانيت القاري.',
        ],
        correctIndex: 0,
        redPenFeedbackAr:
          'ممتاز! ربطت الغلوكوفان والإكلوجيت مباشرة بـ (HP-BT) والغوص وتحرير الماء رغم تغيّر الموقع الجغرافي.',
      },
      voice: {
        taskTypeAr: 'صياغة استنتاج/مصادقة شفهية (20 ثانية)',
        promptAr:
          'قُل بصوت عالٍ في جملة واحدة دقيقة: لماذا يتشكّل الماغما في مناطق الغوص دون أن تنصهر الصفيحة الغائصة؟',
        forbiddenWordsAr: ['ربما', 'قد'],
        modelAnswerAr:
          'يتحرّر الماء من تحوّل القشرة المحيطية الغائصة (HP-BT) فيُميّه بيريدوتيت الصفيحة الطافية مما يخفض درجة انصهاره ويسبب انصهاره الجزئي.',
        rubricChecksAr: [
          'ذكرت تحرير الماء أثناء تحوّل الصفيحة الغائصة',
          'ذكرت إماهة بيريدوتيت «الصفيحة الطافية» وخفض درجة انصهاره',
          'تجنّبت كلمة «ربما» وصُغت الجملة بلغة علمية دقيقة',
        ],
      },
    };
  }

  return {
    highlight: {
      promptLabelAr: 'ظلّل بالأصبع «الفعل الأدائي المركّب» و«القيد الإلزامي» في تعليمة الباك:',
      tokens: ['صادق', 'على صحة إحدى الفرضيتين', 'باستغلالك لمعطيات الوثيقة 2', 'حول تأثير', 'المركّب الدوائي X'],
      targetIndices: [0, 2],
      explanationAr: '«صادق» تفرض تأكيد فرضية ونفي الأخرى؛ و«باستغلالك لمعطيات الوثيقة 2» تفرض استغلال كل شكل بالأرقام قبل الربط.',
    },
    puzzle: {
      titleAr: 'رتّب خطوات المهمة المركّبة «صادق على صحة الفرضيات» بباريم ONEC:',
      correctStepsAr: [
        '1. استغلال الشكل (أ): تحليل النتائج بقيم رقمية واستخراج المعلومة الأولى.',
        '2. استغلال الشكل (ب): تحديد مقر تأثير الجزيئة بدقة واستخراج المعلومة الثانية.',
        '3. الربط والتركيب: بناء تفسير سببي متسلسل يجمع معلومة (أ) و(ب).',
        '4. المصادقة الصريحة: تأكيد الفرضية الصحيحة ونفي الفرضية الخاطئة بالتعليل.',
      ],
      initialOrderIndices: [3, 1, 0, 2],
    },
    chameleon: {
      moleculeNameAr: 'حالة «كاميليون» · مضاد «توكسيدين-9» (جزيئة جديدة كلياً)',
      scenarioAr:
        'في وجود «توكسيدين-9»، يبقى تركيز ARNm مرتفعاً طبيعياً (98%) بينما تنخفض نسبة دمج الأحماض الأمينية المشعة إلى 4% فقط.',
      questionAr: 'بناءً على هذه المعطيات الجديدة فقط، أي فرضية تصادق عليها؟',
      options: [
        'يثبّط توكسيدين-9 مرحلة الترجمة (على الريبوزوم) ولا يؤثّر على الاستنساخ.',
        'يثبّط توكسيدين-9 إنزيم ARN بوليميراز داخل النواة.',
        'ربما يوقف توكسيدين-9 التنفس الخلوي.',
      ],
      correctIndex: 0,
      redPenFeedbackAr:
        'برافو! كسرت الحفظ الآلي: بقاء ARNm = الاستنساخ سليم، وتوقف دمج الأحماض الأمينية = استهداف الترجمة حصراً.',
    },
    voice: {
      taskTypeAr: 'صياغة فرضية شفهية بدون «ربما» (20 ثانية)',
      promptAr:
        'قُل بصوت عالٍ فرضية تفسيرية جازمة تشرح كيف يوقف الدواء X تركيب البروتين عند البكتيريا (دون كلمة «ربما»):',
      forbiddenWordsAr: ['ربما', 'قد', 'لعل'],
      modelAnswerAr:
        'يثبّط الدواء X عملية الاستنساخ بتثبّته على إنزيم ARN بوليميراز مما يمنع تركيب خيط ARNm وبالتالي يتوقف تركيب البروتين.',
      rubricChecksAr: [
        'حدّدت المرحلة المستهدفة بوضوح (الاستنساخ أو الترجمة)',
        'ذكرت العنصر المتدخّل (ARN بوليميراز أو الريبوزوم / ARNt)',
        'صُغت الفرضية بصيغة علمية جازمة بدون «ربما» أو «قد»',
      ],
    },
  };
}

export function loadErrorNotebook(): ErrorRevengeCard[] {
  if (typeof window === 'undefined') return [...DEFAULT_REVENGE_SEED_CARDS];
  const res = readEncryptedStorage<ErrorRevengeCard[]>(ERROR_NOTEBOOK_STORAGE_KEY);
  if (res.ok && Array.isArray(res.data) && res.data.length > 0) {
    return res.data;
  }
  return [...DEFAULT_REVENGE_SEED_CARDS];
}

export function saveErrorNotebook(cards: readonly ErrorRevengeCard[]): void {
  if (typeof window === 'undefined') return;
  writeEncryptedStorage(ERROR_NOTEBOOK_STORAGE_KEY, cards);
}

export function appendMistakeToErrorNotebook(
  existing: readonly ErrorRevengeCard[],
  mistake: Omit<ErrorRevengeCard, 'reviewIntervalLabelAr' | 'dueAtIso' | 'masteredCount'>,
  todayIso: string,
): ErrorRevengeCard[] {
  const already = existing.find((c) => c.id === mistake.id);
  const dueDate = addDaysIso(todayIso, 3);
  if (already) {
    return existing.map((c) =>
      c.id === mistake.id
        ? { ...c, dueAtIso: dueDate, reviewIntervalLabelAr: 'تذكير J+3', masteredCount: 0 }
        : c,
    );
  }
  const nextCard: ErrorRevengeCard = {
    ...mistake,
    reviewIntervalLabelAr: 'تذكير J+3',
    dueAtIso: dueDate,
    masteredCount: 0,
  };
  return [nextCard, ...existing].slice(0, 24);
}

export function markRevengeCardOutcome(
  existing: readonly ErrorRevengeCard[],
  cardId: string,
  succeeded: boolean,
  todayIso: string,
): ErrorRevengeCard[] {
  return existing.map((card) => {
    if (card.id !== cardId) return card;
    if (succeeded) {
      const nextCount = card.masteredCount + 1;
      const days = nextCount >= 2 ? 7 : 3;
      return {
        ...card,
        masteredCount: nextCount,
        reviewIntervalLabelAr: days === 7 ? 'تذكير J+7' : 'تذكير J+3',
        dueAtIso: addDaysIso(todayIso, days),
      };
    }
    return {
      ...card,
      masteredCount: 0,
      reviewIntervalLabelAr: 'تذكير J+3',
      dueAtIso: addDaysIso(todayIso, 1),
    };
  });
}

function addDaysIso(isoDate: string, days: number): string {
  const base = new Date(`${isoDate}T12:00:00Z`);
  if (Number.isNaN(base.getTime())) return isoDate;
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().slice(0, 10);
}

export function buildActiveSessionBlueprint(
  chapterId: ProgramChapterId,
  dayNumber = 1,
  notebook: readonly ErrorRevengeCard[] = DEFAULT_REVENGE_SEED_CARDS,
): ActiveSessionBlueprint {
  const arena = getArenaForChapter(chapterId);
  const pickedRevenge = (notebook.length >= 2 ? notebook : DEFAULT_REVENGE_SEED_CARDS).slice(0, 2);

  return {
    chapterId,
    dayNumber,
    unitLabelAr: CHAPTER_SHORT_LABELS[chapterId] ?? 'تركيب البروتين',
    shockTrap: getShockTrapForChapter(chapterId),
    beforeAfterCard: pickBeforeAfterCardForChapter(chapterId, dayNumber),
    highlightChallenge: arena.highlight,
    puzzleChallenge: arena.puzzle,
    chameleonChallenge: arena.chameleon,
    voicePrompt: arena.voice,
    revengeCards: pickedRevenge,
  };
}

export function computeActiveSessionScore(input: {
  shockCorrect: boolean;
  highlightCorrect: boolean;
  puzzleCorrect: boolean;
  chameleonCorrect: boolean;
  voiceChecksCheckedCount: number;
  voiceHasForbiddenWord: boolean;
  revengeCorrectCount: number;
  revengeTotalCount: number;
}): ActiveSessionScoreSummary {
  let pts = 0;
  let hits = 0;
  const totalChecks = 6;
  let newErrorsLogged = 0;

  if (input.shockCorrect) {
    pts += 0.5;
    hits += 1;
  } else {
    newErrorsLogged += 1;
  }

  if (input.highlightCorrect) {
    pts += 0.25;
    hits += 1;
  }

  if (input.puzzleCorrect) {
    pts += 0.5;
    hits += 1;
  } else {
    newErrorsLogged += 1;
  }

  if (input.chameleonCorrect) {
    pts += 0.5;
    hits += 1;
  } else {
    newErrorsLogged += 1;
  }

  if (input.voiceChecksCheckedCount >= 2 && !input.voiceHasForbiddenWord) {
    pts += 0.5;
    hits += 1;
  } else if (input.voiceHasForbiddenWord) {
    newErrorsLogged += 1;
  }

  if (input.revengeTotalCount > 0 && input.revengeCorrectCount === input.revengeTotalCount) {
    pts += 0.5;
    hits += 1;
  } else if (input.revengeCorrectCount > 0) {
    pts += 0.25;
    hits += 0.5;
  }

  const totalPointsSaved = Math.round(pts * 4) / 4; // quarter-point ONEC precision
  const accuracyPct = Math.round((hits / totalChecks) * 100);
  const xpEarned = Math.max(40, Math.round(45 + totalPointsSaved * 35));

  const verdictAr =
    accuracyPct >= 80
      ? `أداء قوي جداً! أنقذت +${totalPointsSaved.toFixed(2)} ن من النزيف المنهجي في تمرين الاستدلال.`
      : accuracyPct >= 50
        ? `تقدّم حقيقي (+${totalPointsSaved.toFixed(2)} ن محفوظة). تم حفظ أخطائك تلقائياً للثأر بعد 3 أيام.`
        : `جولة كاشفة للثغرات (+${totalPointsSaved.toFixed(2)} ن). تم تسجيل أخطائك في الكارني لتثبيتها بـ J+3.`;

  return {
    totalPointsSaved,
    accuracyPct,
    xpEarned,
    newErrorsLogged,
    verdictAr,
  };
}
