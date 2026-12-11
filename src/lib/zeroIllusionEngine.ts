// src/lib/zeroIllusionEngine.ts
// Pure "Zéro Illusion" BAC SVT ONEC Reflex Engine:
// 1. Anti-Auto-Illusion 15-Word Production Lock + ONEC Red-Pen keyword grading (/5 or /7)
// 2. Live-Penalty Scientific Text Workshop ("النص العلمي" -0.5 pt real-time ONEC penalties)
// 3. ONEC Verb Duels (حلل ≠ فسر, استنتج ≠ استخرج, قارن ≠ بيّن, استدل ≠ اشرح)
// 4. Chameleon Unseen BAC Situations (الوضعية المشكل — novel toxin/mutation transfer)
// 5. YouTube Post-Video 3-Min Bridge (including free preview drills for المناعة & الطاقة!)
// 6. 4-Palier Progression Tracker

export const MIN_PRODUCTION_WORDS = 15;
export const ZERO_ILLUSION_STORAGE_KEY = 'kunz_zero_illusion_v1';

function normalizeAr(raw: string): string {
  return (raw || '')
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[^\u0600-\u06FFa-z0-9\s؟?]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function countMeaningfulWords(text: string): number {
  const cleaned = normalizeAr(text);
  if (!cleaned) return 0;
  return cleaned.split(' ').filter((w) => w.length >= 2).length;
}

export interface ProductionUnlockStatus {
  wordCount: number;
  minWords: number;
  remainingWords: number;
  unlocked: boolean;
  foundKeywords: string[];
  missingKeywords: string[];
  estimatedOnFive: number;
  estimatedOnSeven: number;
}

/**
 * Enforces the Anti-Auto-Illusion Lock: student must produce >= 15 meaningful
 * words before unlocking the ONEC model answer / Red-Pen breakdown.
 */
export function evaluateProductionRedPen(
  draftText: string,
  expectedKeywords: string[],
  methodologyScore10: number,
  scienceScore10: number,
  minWords: number = MIN_PRODUCTION_WORDS,
): ProductionUnlockStatus {
  const wordCount = countMeaningfulWords(draftText);
  const remainingWords = Math.max(0, minWords - wordCount);
  const unlocked = wordCount >= minWords;

  const normDraft = normalizeAr(draftText);
  const foundKeywords: string[] = [];
  const missingKeywords: string[] = [];

  for (const kw of expectedKeywords) {
    const cleanKw = kw.trim();
    if (!cleanKw) continue;
    const normKw = normalizeAr(cleanKw);
    // Match full phrase or significant tokens inside the keyword
    const tokens = normKw.split(' ').filter((t) => t.length >= 3);
    const matched =
      normDraft.includes(normKw) ||
      (tokens.length >= 2 && tokens.every((t) => normDraft.includes(t)));
    if (matched) {
      foundKeywords.push(cleanKw);
    } else {
      missingKeywords.push(cleanKw);
    }
  }

  const combinedRatio = Math.min(
    1,
    Math.max(0, (methodologyScore10 * 0.55 + scienceScore10 * 0.45) / 10),
  );
  const estimatedOnFive = Math.round(combinedRatio * 5 * 4) / 4; // quarter-point ONEC precision
  const estimatedOnSeven = Math.round(combinedRatio * 7 * 4) / 4;

  return {
    wordCount,
    minWords,
    remainingWords,
    unlocked,
    foundKeywords,
    missingKeywords,
    estimatedOnFive,
    estimatedOnSeven,
  };
}

/* ============================================================================
 * 2. LIVE-PENALTY SCIENTIFIC TEXT WORKSHOP (النص العلمي · 5/5 ONEC)
 * ========================================================================== */

export interface ScientificTextFields {
  intro: string;
  problem: string;
  body: string;
  conclusion: string;
}

export interface ScientificTextPrompt {
  id: string;
  unitLabelAr: string;
  titleAr: string;
  consigneAr: string;
  requiredKeywords: string[];
}

export interface ScientificTextPenalty {
  id: string;
  field: keyof ScientificTextFields;
  deduction: number;
  labelAr: string;
  fixHintAr: string;
}

export interface ScientificTextGrade {
  score5: number;
  maxScore5: 5;
  penalties: ScientificTextPenalty[];
  foundKeywords: string[];
  missingKeywords: string[];
  isPerfectStructure: boolean;
  captainVerdictAr: string;
}

export const SCIENTIFIC_TEXT_PROMPTS: readonly ScientificTextPrompt[] = [
  {
    id: 'st_protein_synth',
    unitLabelAr: 'الوحدة 1 · تركيب البروتين',
    titleAr: 'آلية التعبير المورثي (الاستنساخ والترجمة)',
    consigneAr:
      'اكتب نصاً علمياً منظماً توضّح فيه كيف تسمح المعلومة الوراثية في الـ ADN بتركيب بروتين نوعي في الهيولى.',
    requiredKeywords: ['الاستنساخ', 'ARN بوليميراز', 'ARNm', 'الترجمة', 'الريبوزوم', 'الأحماض الأمينية'],
  },
  {
    id: 'st_enzyme_spec',
    unitLabelAr: 'الوحدة 3 · النشاط الإنزيمي',
    titleAr: 'العلاقة بين البنية الفراغية والتخصص الوظيفي للإنزيم',
    consigneAr:
      'اكتب نصاً علمياً تشرح فيه كيف تحدّد البنية الفراغية للموقع الفعّال التخصص الوظيفي المزدوج للإنزيم.',
    requiredKeywords: ['الموقع الفعال', 'تكامل بنيوي', 'الركيزة', 'معقد', 'روابط', 'تخصص'],
  },
  {
    id: 'st_immunity_cmh',
    unitLabelAr: 'الوحدة 4 · المناعة (عينة مجانية)',
    titleAr: 'آلية التعرّف المزدوج والقضاء على الخلية المصابة بالفيروس',
    consigneAr:
      'اكتب نصاً علمياً تبيّن فيه كيف تتدخل اللمفاويات LTc للقضاء على الخلايا المصابة بفيروس.',
    requiredKeywords: ['CMH', 'ببتيد مستضدي', 'TCR', 'LTc', 'البرفورين', 'تحلل'],
  },
];

export function gradeScientificTextWithPenalties(
  fields: ScientificTextFields,
  prompt: ScientificTextPrompt,
): ScientificTextGrade {
  const penalties: ScientificTextPenalty[] = [];
  let score = 5.0;

  const introWords = countMeaningfulWords(fields.intro);
  if (introWords < 6) {
    penalties.push({
      id: 'pen_intro',
      field: 'intro',
      deduction: 0.5,
      labelAr: 'المقدمة غير كافية أو ناقصة',
      fixHintAr: 'قدّم الفكرة العامة للموضوع في سطرين (6 كلمات علمية على الأقل).',
    });
    score -= 0.5;
  }

  const problemTrim = fields.problem.trim();
  const hasQuestionMark = problemTrim.includes('؟') || problemTrim.includes('?');
  const problemWords = countMeaningfulWords(problemTrim);
  if (problemWords < 4 || !hasQuestionMark) {
    penalties.push({
      id: 'pen_problem',
      field: 'problem',
      deduction: 0.5,
      labelAr: !hasQuestionMark
        ? 'غياب علامة الاستفهام (؟) في الإشكالية'
        : 'الإشكالية قصيرة جداً أو غير واضحة',
      fixHintAr: 'صُغ سؤالاً علمياً دقيقاً يبدأ بـ «فكيف...» وينتهي بعلامة استفهام (؟).',
    });
    score -= 0.5;
  }

  const bodyWords = countMeaningfulWords(fields.body);
  const normBody = normalizeAr(fields.body);
  const foundKeywords: string[] = [];
  const missingKeywords: string[] = [];
  for (const kw of prompt.requiredKeywords) {
    const nKw = normalizeAr(kw);
    if (normBody.includes(nKw)) foundKeywords.push(kw);
    else missingKeywords.push(kw);
  }

  if (bodyWords < 18) {
    penalties.push({
      id: 'pen_body_len',
      field: 'body',
      deduction: 1.5,
      labelAr: 'العرض غير مفصّل بما يكفي للعلامة الكاملة',
      fixHintAr: 'اشرح المراحل بترتيب منطقي مستعملاً أدوات الربط (أولاً، ثم، مما يؤدي إلى...).',
    });
    score -= 1.5;
  }

  if (missingKeywords.length > 0) {
    const kwRatioMissing = missingKeywords.length / Math.max(1, prompt.requiredKeywords.length);
    const kwDeduction = kwRatioMissing >= 0.7 ? 1.5 : kwRatioMissing >= 0.35 ? 1.0 : 0.5;
    penalties.push({
      id: 'pen_body_kw',
      field: 'body',
      deduction: kwDeduction,
      labelAr: `ناقص ${missingKeywords.length} كلمات مفتاحية أساسية في العرض`,
      fixHintAr: `أدمج الكلمات المفتاحية: ${missingKeywords.slice(0, 3).join(' • ')}.`,
    });
    score -= kwDeduction;
  }

  const conclusionWords = countMeaningfulWords(fields.conclusion);
  if (conclusionWords < 5) {
    penalties.push({
      id: 'pen_conclusion',
      field: 'conclusion',
      deduction: 0.5,
      labelAr: 'الخاتمة غائبة أو ناقصة',
      fixHintAr: 'اختم بجملة حوصلية تجيب مباشرة على الإشكالية المطروحة.',
    });
    score -= 0.5;
  }

  const score5 = Math.max(0, Math.round(score * 4) / 4);
  const isPerfectStructure = penalties.length === 0;
  const captainVerdictAr = isPerfectStructure
    ? '🔥 نص علمي بمستوى 5/5 ONEC! هيكلة محكمة + إشكالية واضحة + كلمات مفتاحية مضمونة.'
    : score5 >= 3.5
      ? `قريب من العلامة الكاملة (${score5}/5)! صحّح الخصم الأحمر أعلاه باش تضمن 5/5 في التمرين 1.`
      : `انتبه! هاد الخصومات الحمراء هي اللي تهبّط النص العلمي إلى ${score5}/5 في الباك. طبّق الملاحظات وعاود راقب النقطة تطلع في المباشر!`;

  return {
    score5,
    maxScore5: 5,
    penalties,
    foundKeywords,
    missingKeywords,
    isPerfectStructure,
    captainVerdictAr,
  };
}

/* ============================================================================
 * 3. ONEC VERB DUELS (Palier 1 — Automatisation des paires piégeuses)
 * ========================================================================== */

export interface VerbDuelChallenge {
  id: string;
  pairLabelAr: string;
  scenarioAr: string;
  askedVerbAr: string;
  weakAnswer025Ar: string;
  strongAnswer2Ar: string;
  options: { id: 'a' | 'b'; labelAr: string; isCorrect: boolean; explanationAr: string }[];
}

export const VERB_DUEL_CHALLENGES: readonly VerbDuelChallenge[] = [
  {
    id: 'duel_analyse_vs_explain',
    pairLabelAr: 'حلّل ≠ فسّر',
    scenarioAr:
      'وثيقة تُظهر انخفاض سرعة التفاعل الإنزيمي من 100% عند pH=7 إلى 10% عند pH=3. المطلوب: «حلّل المنحنى».',
    askedVerbAr: 'حلّل',
    weakAnswer025Ar:
      'ينخفض النشاط الإنزيمي عند pH=3 لأن الوسط الحامضي يغيّر شحنة الجذور الأيونية فيفقد الموقع الفعّال بنيته.',
    strongAnswer2Ar:
      'يمثّل المنحنى تغيّر سرعة التفاعل الإنزيمي بدلالة الـ pH، حيث تبلغ أعظميتها (100%) عند pH=7 وتنخفض إلى 10% عند pH=3؛ ومنه نستنتج أن للإنزيم pH مثالي (=7) يبلغ عنده أقصى نشاط.',
    options: [
      {
        id: 'a',
        labelAr: 'أصف المنحنى بالأرقام (من 100% إلى 10%) وأخرج باستنتاج حول الـ pH المثالي.',
        isCorrect: true,
        explanationAr: 'صح! «حلّل» = تعريف + قراءة رقمية + استنتاج جزئي (ممنوع القفز لتفسير الشحنات هنا).',
      },
      {
        id: 'b',
        labelAr: 'أشرح مباشرة تغيّر شحنة الأحماض الأمينية وتخريب الروابط الشاردية للموقع الفعّال.',
        isCorrect: false,
        explanationAr: 'فخ! هذا «تفسير» وليس «تحليل» — في الباك تضيع نقطة التحليل بالكامل (0.25 فقط).',
      },
    ],
  },
  {
    id: 'duel_extract_vs_deduce',
    pairLabelAr: 'استخرج ≠ استنتج',
    scenarioAr:
      'في جدول تجريبي، بكتيريا معالَجة بـ α-amanitine أظهرت 0% ARNm و100% ADN سليم. المطلوب: «ماذا تستنتج؟».',
    askedVerbAr: 'استنتج',
    weakAnswer025Ar: 'نستنتج أن نسبة الـ ARNm أصبحت 0% بينما الـ ADN بقي 100% سليماً.',
    strongAnswer2Ar:
      'نستنتج أن مادة α-amanitine تثبّط عملية الاستنساخ (تركيب الـ ARNm) دون أن تخرّب جزيئة الـ ADN.',
    options: [
      {
        id: 'a',
        labelAr: 'أعيد كتابة الأرقام كما ظهرت في الجدول (0% ARNm و100% ADN).',
        isCorrect: false,
        explanationAr: 'إعادة المعطيات = «استخراج» وليس «استنتاج»! المصحح يضع 0 على الاستنتاج المعاد.',
      },
      {
        id: 'b',
        labelAr: 'أقدّم معلومة علمية جديدة (تثبيط عملية الاستنساخ) غير مكتوبة حرفياً في الجدول.',
        isCorrect: true,
        explanationAr: 'برافو! الاستنتاج دائماً يرفعك خطوة فوق الأرقام لإثبات فكرة بيولوجية جديدة.',
      },
    ],
  },
  {
    id: 'duel_compare_vs_show',
    pairLabelAr: 'قارن ≠ بيّن',
    scenarioAr:
      'وثيقة تحتوي على تسلسل الأحماض الأمينية للهيموغلوبين العادي HbA والطافر HbS (استبدال Glu بـ Val في الموقع 6). المطلوب: «قارن».',
    askedVerbAr: 'قارن',
    weakAnswer025Ar: 'الطفرة في المورثة أدت إلى تغيّر بنية الهيموغلوبين ومرض فقر الدم المنجلي.',
    strongAnswer2Ar:
      'يتشابه HbA وHbS في جميع الأحماض الأمينية ما عدا الموقع 6 حيث يختلفان (Glu في HbA مقابل Val في HbS)؛ ومنه نستنتج أن الاختلاف يعود لطفرة استبدال نقطية.',
    options: [
      {
        id: 'a',
        labelAr: 'أذكر أوجه التشابه + أوجه الاختلاف بدقة (الموقع 6: Glu مقابل Val) + استنتاج.',
        isCorrect: true,
        explanationAr: 'ممتاز! المقارنة العلمية في ONEC تشترط التشابه + الاختلاف + الاستنتاج.',
      },
      {
        id: 'b',
        labelAr: 'أشرح أعراض مرض فقر الدم المنجلي وتغيّر شكل الكريات الحمراء.',
        isCorrect: false,
        explanationAr: 'خروج عن التعليمة! لم يُطلب منك شرح الأعراض بل مقارنة التسلسلين.',
      },
    ],
  },
  {
    id: 'duel_reason_vs_describe',
    pairLabelAr: 'استدل علمياً ≠ اشرح من حفظك',
    scenarioAr:
      'مهمة مركّبة من شكلين: (أ) منحنى تثبيط إنزيم، (ب) نموذج ثلاثي الأبعاد يظهر ارتباط الدواء بالموقع الفعّال. التعليمة: «باستغلال الوثيقة، وضّح آلية تأثير الدواء».',
    askedVerbAr: 'استدل (مهمة مركّبة)',
    weakAnswer025Ar: 'الدواء مثبّط تنافسي لأنه يشبه الركيزة ويدخل في الموقع الفعّال كما درسنا في القسم.',
    strongAnswer2Ar:
      'من الشكل (أ) نلاحظ انخفاض النشاط بزيادة الدواء ← استنتاج: الدواء مثبّط. من الشكل (ب) يتبيّن تشابه بنيوي وارتباطه بالموقع الفعّال ← استنتاج: تثبيط تنافسي. الربط: يمنع تشكّل المعقد (E-S) فتتوقف العملية.',
    options: [
      {
        id: 'a',
        labelAr: 'أستغل الشكل (أ) + استنتاج جزئي، ثم الشكل (ب) + استنتاج جزئي، ثم أربط بينهما للإجابة.',
        isCorrect: true,
        explanationAr: 'هذي هي وصفة 7/7 و8/8 في الباك! الاستغلال المنفصل + الربط = استدلال علمي كامل.',
      },
      {
        id: 'b',
        labelAr: 'أكتب الجواب النهائي مباشرة من حفظي لدرس الإنزيمات دون تفكيك الشكلين.',
        isCorrect: false,
        explanationAr: 'فخ قاتل في المهمة المركّبة! الجواب بدون استغلال منهجي لكل شكل يفقد 70% من النقطة.',
      },
    ],
  },
];

/* ============================================================================
 * 4. CHAMELEON UNSEEN SITUATIONS (Palier 3 — الوضعية المشكل غير المألوفة)
 * ========================================================================== */

export interface ChameleonSituation {
  id: string;
  unitBadgeAr: string;
  unseenAgentAr: string;
  contextAr: string;
  dataAr: string;
  questionAr: string;
  options: { id: 'a' | 'b' | 'c'; textAr: string; isCorrect: boolean; reasonAr: string }[];
}

export const CHAMELEON_SITUATIONS: readonly ChameleonSituation[] = [
  {
    id: 'cham_tassiline',
    unitBadgeAr: 'كاميليون · اتصال عصبي غير مألوف',
    unseenAgentAr: 'سم «تاسيلين-7» (عقرب صحراوي نادر — لم يمرّ في اليوتيوب!)',
    contextAr:
      'لدراسة تأثير سمّ جديد «تاسيلين-7» على النقل المشبكي، نُنبّه عصبوناً قبل مشبكي ونقيس كمية الأستيل كولين (ACh) في الشق المشبكي وسعة كمون العمل بعد المشبكي.',
    dataAr:
      '• الحالة الشاهدة: إفراز طبيعي لـ ACh (100%) ← تسجيل PPSE بسعة +30 mV.\n• في وجود سمّ «تاسيلين-7»: إفراز طبيعي لـ ACh (100%)، لكن سعة الـ PPSE = 0 mV رغم سلامة إنزيم AChE.',
    questionAr: 'اعتماداً على استدلالك العلمي فقط (دون حفظ مسبق)، أين يؤثّر سمّ «تاسيلين-7»؟',
    options: [
      {
        id: 'a',
        textAr: 'يثبّط إنزيم AChE مثل غاز السارين.',
        isCorrect: false,
        reasonAr: 'فخ الحفظ من اليوتيوب! المعطيات قالت أن AChE سليم وPPSE منعدم (وليس متكرراً).',
      },
      {
        id: 'b',
        textAr: 'يمنع تحرير الأستيل كولين (الإطراح الخلوي) من النهاية قبل المشبكية.',
        isCorrect: false,
        reasonAr: 'اقرأ المعطيات بدقة! إفراز ACh بقي 100% طبيعياً، إذن الخلل ليس قبل المشبك.',
      },
      {
        id: 'c',
        textAr: 'يرتبط بالمستقبلات القنوية لـ ACh في الغشاء بعد المشبكي ويمنع انفتاح قنوات Na+ (تثبيط تنافسي).',
        isCorrect: true,
        reasonAr: '🔥 برافو! طبّقت الاستدلال على مادة لم تسمع بها من قبل: ACh مُفرَز 100% + انعدام PPSE = انسداد المستقبلات بعد المشبكية!',
      },
    ],
  },
  {
    id: 'cham_oraline',
    unitBadgeAr: 'كاميليون · إنزيمات غير مألوفة',
    unseenAgentAr: 'جزيئة «أورالين-M» (مستخلص طحلب بحري متوسطي جديد)',
    contextAr:
      'نضيف تركيزاً ثابتاً من «أورالين-M» إلى وسط يحتوي على إنزيم (E) وركيزته (S)، ثم نرفع تركيز الركيزة (S) تدريجياً إلى تراكيز عالية جداً.',
    dataAr:
      '• عند تركيز ضعيف من الركيزة (S): السرعة تنخفض بنسبة 65% مقارنة بالشاهد.\n• عند تركيز عالٍ جداً من الركيزة (S): السرعة تعود وتصل إلى نفس Vmax الشاهدة (100%).',
    questionAr: 'ما الاستنتاج العلمي الدقيق حول طبيعة تأثير «أورالين-M»؟',
    options: [
      {
        id: 'a',
        textAr: 'مثبّط تنافسي يرتبط مؤقتاً بالموقع الفعّال، وزيادة تركيز الركيزة تُزيحه فتعود السرعة الأعظمية Vmax.',
        isCorrect: true,
        reasonAr: 'قنّاص ONEC! استرجاع Vmax بزيادة الركيزة هو البصمة القاطعة للتثبيط التنافسي العكوس.',
      },
      {
        id: 'b',
        textAr: 'مادة تخرّب البنية الفراغية للإنزيم بشكل نهائي غير عكوس.',
        isCorrect: false,
        reasonAr: 'لو كان التخريب نهائياً لما عادت السرعة إلى 100% عند رفع تركيز الركيزة!',
      },
      {
        id: 'c',
        textAr: 'مادة ترفع درجة حرارة الوسط فتتوقف الروابط الهيدروجينية.',
        isCorrect: false,
        reasonAr: 'لا يوجد أي معطى عن الحرارة في الوثيقة — لا تفترض من خارج المعطيات!',
      },
    ],
  },
  {
    id: 'cham_immunox',
    unitBadgeAr: 'كاميليون · مناعة (عينة مجانية)',
    unseenAgentAr: 'فيروس «كابا-27» (آلية إفلات مناعي جديدة)',
    contextAr:
      'نزرع خلايا مصابة بفيروس «كابا-27» مع لمفاويات LTc نوعية لنفس الفيروس، ثم نقيس نسبة تحلّل الخلايا المصابة وكمية جزيئات CMH-I على غشائها.',
    dataAr:
      '• خلايا مصابة بفيروس عادي + LTc: كثافة CMH-I = 100% ← تحلّل 92% من الخلايا.\n• خلايا مصابة بفيروس «كابا-27» + LTc: كثافة CMH-I = 8% ← تحلّل 5% فقط من الخلايا.',
    questionAr: 'كيف يُفلت فيروس «كابا-27» من القضاء المناعي حسب الوثيقة؟',
    options: [
      {
        id: 'a',
        textAr: 'يدمّر الأجسام المضادة في المصل ويمنع تشكّل المعقدات المناعية.',
        isCorrect: false,
        reasonAr: 'الوثيقة تدرس الاستجابة الخلوية (LTc + CMH-I) ولا تتحدث عن الأجسام المضادة!',
      },
      {
        id: 'b',
        textAr: 'يخفض عرض جزيئات CMH-I على غشاء الخلية المصابة، فيمنع التعرّف المزدوج لـ LTc وبالتالي لا يُفرَز البرفورين.',
        isCorrect: true,
        reasonAr: '🔥 استدلال 10/10! ربطت انخفاض CMH-I (8%) بمنع التعرّف المزدوج لـ LTc وانخفاض التحلّل (5%).',
      },
      {
        id: 'c',
        textAr: 'يقتل الخلايا البالعة الكبيرة قبل حدوث البلعمة.',
        isCorrect: false,
        reasonAr: 'البالعات غير مذكورة في التجربة — استدلّ فقط مما يظهر في معطيات الوثيقة.',
      },
    ],
  },
];

/* ============================================================================
 * 5. YOUTUBE POST-VIDEO 3-MIN BRIDGE (Free taste drills incl. المناعة & الطاقة)
 * ========================================================================== */

export interface YoutubeBridgeQuickCheck {
  id: string;
  unitTitleAr: string;
  isFreePreview?: boolean;
  promptAr: string;
  questionAr: string;
  options: { id: 'a' | 'b'; textAr: string; isCorrect: boolean; feedbackAr: string }[];
}

export const YOUTUBE_BRIDGE_CHECKS: readonly YoutubeBridgeQuickCheck[] = [
  {
    id: 'yt_u1_protein',
    unitTitleAr: 'تركيب البروتين',
    promptAr: 'كملت فيديو الاستنساخ عند شاوش أو كتفي؟ جرّب هاد الفخ في 30 ثانية:',
    questionAr: 'في تجربة دمج اليوريدين المشع، ظهر الإشعاع في النواة ثم انتقل إلى الهيولى. ما الاستنتاج الدقيق؟',
    options: [
      {
        id: 'a',
        textAr: 'يتم تركيب الـ ARNm في النواة ثم ينتقل عبر الثقوب النووية إلى الهيولى.',
        isCorrect: true,
        feedbackAr: 'صح! ربطت اليوريدين المشع (قاعدة مميزة للـ ARN) بمقر التركيب والانتقال.',
      },
      {
        id: 'b',
        textAr: 'جزيئة الـ ADN تنتقل من النواة إلى الهيولى لتركيب البروتين.',
        isCorrect: false,
        feedbackAr: 'فخ شهير! اليوريدين خاص بالـ ARN، والـ ADN لا يغادر النواة أبداً عند حقيقيات النوى.',
      },
    ],
  },
  {
    id: 'yt_u3_enzymes',
    unitTitleAr: 'الإنزيمات',
    promptAr: 'كملت فيديو الموقع الفعّال؟ اختبر هل راك تفرق بين التكامل المباشر والمحفّز:',
    questionAr: 'عند اقتراب الركيزة يتغيّر الشكل الفراغي للموقع الفعّال ليصبح مكمّلاً لها. ما اسم هذه الظاهرة؟',
    options: [
      {
        id: 'a',
        textAr: 'التكامل البنيوي المحفّز (المستحث) — يقرّب المجموعات الكيميائية الضرورية للتحفيز.',
        isCorrect: true,
        feedbackAr: 'ممتاز! هذا هو المصطلح الوزاري ONEC الذي عليه 0.5 نقطة كاملة.',
      },
      {
        id: 'b',
        textAr: 'التخريب الحراري للموقع الفعّال.',
        isCorrect: false,
        feedbackAr: 'لا! التغيّر المؤقت عند اقتراب الركيزة هو «تكامل محفّز» يساعد على التفاعل ولا يخرّب الإنزيم.',
      },
    ],
  },
  {
    id: 'yt_u4_immunity_free',
    unitTitleAr: 'المناعة (عينة مجانية)',
    isFreePreview: true,
    promptAr: '🎁 عيّنة مجانية من الوحدة 4 (المناعة) — أكبر عقدة في الفصل 2:',
    questionAr: 'خلية مصابة بفيروس تعرض ببتيداً مستضدياً مرتبطاً بـ CMH-I. أي خلية مناعية تتعرّف عليها تعرّفاً مزدوجاً؟',
    options: [
      {
        id: 'a',
        textAr: 'اللمفاوية LT8 / LTc عبر مستقبلها TCR + المؤشر CD8.',
        isCorrect: true,
        feedbackAr: 'برافو! CMH-I يقدّم الببتيد لـ LT8/LTc (CD8)، بينما CMH-II يقدّم لـ LT4 (CD4).',
      },
      {
        id: 'b',
        textAr: 'اللمفاوية LB عبر أجسامها المضادة الغشائية BCR.',
        isCorrect: false,
        feedbackAr: 'انتبه! LB تتعرّف مباشرة على المستضد الحر بدون CMH، أما CMH-I فخاص بـ LT8/LTc.',
      },
    ],
  },
  {
    id: 'yt_u6_energy_free',
    unitTitleAr: 'الطاقة (عينة مجانية)',
    isFreePreview: true,
    promptAr: '🎁 عيّنة مجانية من المجال 2 (التحولات الطاقوية):',
    questionAr: 'في تجربة التركيب الضوئي، عند توقّف الإضاءة يتوقف تحرير O2 ويتراكم الـ APG. ما السبب المباشر؟',
    options: [
      {
        id: 'a',
        textAr: 'توقّف المرحلة الكيموضوئية يعني غياب ATP و NADPH,H+ اللازمَين لإرجاع الـ APG في حلقة كالفن.',
        isCorrect: true,
        feedbackAr: '🔥🔥 إجابة 18/20! ربطت بين نواتج المرحلة الكيموضوئية واستمرار المرحلة الكيموحيوية.',
      },
      {
        id: 'b',
        textAr: 'نقص غاز CO2 في الوسط بسبب الظلام.',
        isCorrect: false,
        feedbackAr: 'الظلام يوقف إنتاج ATP و NADPH,H+ أولاً، فيتراكم الـ APG لعدم إرجاعه إلى سكريات.',
      },
    ],
  },
];

/* ============================================================================
 * 6. 4-PALIER PROGRESSION STATE
 * ========================================================================== */

export interface ZeroIllusionProgress {
  palier0DiagnosticDone: boolean;
  verbDuelsPassedIds: string[];
  productionUnlockedCount: number;
  scientificTextDoneCount: number;
  chameleonPassedIds: string[];
  youtubeChecksPassedIds: string[];
}

export function createInitialZeroIllusionProgress(): ZeroIllusionProgress {
  return {
    palier0DiagnosticDone: false,
    verbDuelsPassedIds: [],
    productionUnlockedCount: 0,
    scientificTextDoneCount: 0,
    chameleonPassedIds: [],
    youtubeChecksPassedIds: [],
  };
}

export function loadZeroIllusionProgress(): ZeroIllusionProgress {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createInitialZeroIllusionProgress();
    }
    const raw = window.localStorage.getItem(ZERO_ILLUSION_STORAGE_KEY);
    if (!raw) return createInitialZeroIllusionProgress();
    const parsed = JSON.parse(raw) as Partial<ZeroIllusionProgress>;
    return {
      ...createInitialZeroIllusionProgress(),
      ...parsed,
    };
  } catch {
    return createInitialZeroIllusionProgress();
  }
}

export function saveZeroIllusionProgress(next: ZeroIllusionProgress): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(ZERO_ILLUSION_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore private mode / storage quota errors
  }
}

export function computePalierSummary(progress: ZeroIllusionProgress) {
  const p0 = progress.palier0DiagnosticDone;
  const p1 = progress.verbDuelsPassedIds.length >= 2;
  const p2 = progress.productionUnlockedCount >= 1 || progress.scientificTextDoneCount >= 1;
  const p3 = progress.chameleonPassedIds.length >= 1;
  const completedCount = [p0, p1, p2, p3].filter(Boolean).length;
  return {
    palier0Done: p0,
    palier1Done: p1,
    palier2Done: p2,
    palier3Done: p3,
    completedCount,
    totalPaliers: 4,
    pct: Math.round((completedCount / 4) * 100),
  };
}
