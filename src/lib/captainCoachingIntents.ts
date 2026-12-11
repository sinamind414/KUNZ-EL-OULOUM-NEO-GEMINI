// src/lib/captainCoachingIntents.ts
// Pure Algerian Gen-Z BAC SVT Darija & Methodology Coaching Intent Engine.
// Handles real student struggles (getting 7/20 despite watching Chaouche/Ketfi,
// mixing up analysis vs explanation, study plans, scientific text, exam stress,
// greetings) so Capitaine responds like an authentic Algerian BAC SVT teacher
// and NEVER falls back to an unrelated geology/lesson card on weak matches.

export interface CaptainCoachingReply {
  intentId:
    | 'low_grade_youtube_trap'
    | 'study_plan_after_video'
    | 'analysis_vs_explanation'
    | 'scientific_text_guide'
    | 'scientific_reasoning_guide'
    | 'exam_day_time_management'
    | 'friendly_greeting';
  confidence: number;
  text: string;
  quickActions: string[];
  sourceTitle: string;
}

/** Lightweight Arabic normalization matching smartTutorEngine semantics */
function normAr(raw: string): string {
  return (raw || '')
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[^\u0600-\u06FFa-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function hasAny(text: string, needles: string[]): boolean {
  return needles.some((needle) => text.includes(normAr(needle)));
}

/**
 * Matches genuine Algerian Gen-Z BAC SVT coaching / Darija questions.
 * Returns null for regular scientific curriculum queries (e.g. "آلية الاستنساخ",
 * "كمون العمل", "الأنديزيت") so the normal lesson/card engine serves them.
 */
export function matchCaptainCoachingIntent(rawInput: string): CaptainCoachingReply | null {
  const n = normAr(rawInput);
  if (!n || n.length < 2) return null;

  // 1) The #1 Algerian Gen-Z BAC SVT cry for help:
  // "علاش نجيب 7 في العلوم رغم أنني نتبع شاوش وكتفي؟" / YouTube passive trap / low marks
  const mentionsTeachersOrYoutube = hasAny(n, [
    'شاوش',
    'كتفي',
    'شريف زينه',
    'ketfi',
    'chaouche',
    'chawesh',
    'يوتيوب',
    'youtube',
    'فيديوهات',
    'نتفرج',
    'نتبع',
  ]);
  const mentionsLowGradeOrStruggle = hasAny(n, [
    'نجيب 7',
    'نجيب 6',
    'نجيب 5',
    'نجيب 8',
    'نجيب 9',
    'نجيبش',
    'ما نديش',
    'منديش',
    'نقطه ضعيفه',
    'نقاط ضعيفه',
    'علامه ضعيفه',
    'علامات ضعيفه',
    'علاش نجيب',
    'علاه نجيب',
    'لماذا اتحصل علي',
    'فاهم وما نعرفش نجاوب',
    'نفهم وما نعرفش',
    'نحفظ وما نديش',
    'نخسر النقاط',
    'تضيعلي النقاط',
    'كيفاش نطلع نقطتي',
    'كيفاش نجيب 17',
    'كيفاش نجيب 18',
    'كيفاش نجيب 16',
    'كيفاش نجيب 15',
    'كيفاش ندي',
  ]);

  if (
    mentionsLowGradeOrStruggle ||
    (mentionsTeachersOrYoutube &&
      hasAny(n, ['علاش', 'علاه', 'لماذا', 'ما نعرفش', 'مشكل', 'نقطه', 'العلوم', 'باك', 'الفرض', 'الامتحان', '7', '8', '6']))
  ) {
    return {
      intentId: 'low_grade_youtube_trap',
      confidence: 96,
      sourceTitle: 'تشخيص كوتش سينا: فخ اليوتيوب وعلاج نقطة 7/20',
      text:
        '🧭 **برافو عليك اللي سقسيت هذا السؤال — هذا بالضبط سرّ 90% من تلاميذ الباك في الجزائر!**\n\n' +
        'الأستاذ شاوش والأستاذة كتفي ممتازين، بصح علاش تبقى في **7 أو 8/20** رغم أنك فاهم الدرس؟\n\n' +
        '1️⃣ **فخ الاستهلاك السلبي (اليوتيوب):** كي تشوف الأستاذ يحلّ المنحنى يبانلك ساهل وتقول «راني فاهم»، بصح مخّك ما تدرّبش يكتب الإجابة وحده فوق ورقة بيضاء.\n' +
        '2️⃣ **المصحّح (ONEC) ينقّط على المنهجية قبل الحفظ:** المعارف وحدها تجيبلك 6–8 فقط! الباقي (12 نقطة) محجوز للأفعال الأدائية (**حلّل ≠ فسّر ≠ استنتج**) والكلمات المفتاحية.\n' +
        '3️⃣ **خديعة الحل النموذجي:** كي تقرا التصحيح تقول «إيه كنت رايح نكتب هكا»، بصح نهار الفرض تنسى الكلمة اللي عليها 0.5 نقطة.\n\n' +
        '🔥 **خطة كوتش سينا باش تقفز من 7 إلى 15+ في أسبوعين:**\n' +
        '• بعد كل فيديو لشاوش أو كتفي، **أغلق الفيديو فوراً** وافتح هنا تحدّي 3 دقائق في «المنهجية».\n' +
        '• طبّق قاعدة: **لا تفسّر أبداً قبل ما تحلّل بالأرقام وتخرج استنتاج جزئي**.\n' +
        '• جرّب الآن **الفرق بين التحليل والتفسير** أو **اختبار تحديد المستوى** باش نحدّدلك بالضبط وين تضيع نقاطك!',
      quickActions: [
        'الفرق بين التحليل والتفسير',
        'كيف أكتب نصا علميا؟',
        'تحديد المستوى',
        'كيف أحلل وثيقة؟',
      ],
    };
  }

  // 2) Analysis vs Explanation confusion (exact #1 methodology mistake)
  if (
    (hasAny(n, ['تحليل', 'حلل']) && hasAny(n, ['تفسير', 'فسر'])) &&
    hasAny(n, ['فرق', 'نخلط', 'بين', 'كيفاش', 'كيف', 'مقارنه'])
  ) {
    return {
      intentId: 'analysis_vs_explanation',
      confidence: 95,
      sourceTitle: 'دليل المنهجية: الفرق بين التحليل والتفسير (ONEC)',
      text:
        '⚖️ **الفرق الذهبي بين «حلّل» و«فسّر» في بكالوريا علوم الطبيعة:**\n\n' +
        '📊 **1. حلّل (Analyser) = «ماذا نلاحظ؟» (من الوثيقة فقط)**\n' +
        '• **التعريف:** «يمثّل المنحنى/الجدول تغيّرات (Y) بدلالة (X)...»\n' +
        '• **القراءة بالأرقام:** «في غياب المادة نلاحظ... وعند إضافة التركيز... ينخفض من 100% إلى 12%».\n' +
        '• **الاستنتاج الجزئي (إجباري!):** «ومنه نستنتج أن المادة (X) تثبّط...».\n' +
        '⛔ *ممنوع تشرح الآلية الجزيئية داخل التحليل!*\n\n' +
        '🔬 **2. فسّر (Expliquer) = «لماذا وكيف حدث ذلك؟» (من معارفك + الوثيقة)**\n' +
        '• تربط الملاحظة بالسبب الجزيئي/الخلوي: «يرجع انخفاض... إلى ارتباط المادة (X) بالموقع الفعّال لإنزيم... مما يمنع...».\n\n' +
        '💡 **تذكّر:** في الباك، اللي يفسّر بلا ما يحلّل بالأرقام يخسر نصف النقطة مباشرة!',
      quickActions: [
        'كيف أحلل وثيقة؟',
        'ما الفرق بين استخرج واستنتج؟',
        'كيف أكتب نصا علميا؟',
      ],
    };
  }

  // 3) How to study SVT / revision plan / forgetting lessons
  if (
    hasAny(n, [
      'كيفاش نقرا العلوم',
      'كيفاش نراجع العلوم',
      'كيف ادرس العلوم',
      'كيف اراجع العلوم',
      'برنامج مراجعه',
      'ننسي الدروس',
      'ننسى الدروس',
      'ما لحقتش',
      'الوقت ما يكفيش',
      'كيفاش ننظم وقتي',
    ])
  ) {
    return {
      intentId: 'study_plan_after_video',
      confidence: 94,
      sourceTitle: 'خطة المراجعة النشطة لعلوم الطبيعة (BAC)',
      text:
        '🗓️ **أقوى طريقة لمراجعة علوم الطبيعة للباك (بدون تضييع وقت):**\n\n' +
        '1️⃣ **20 دقيقة فهم مركز فقط:** اقرأ الملخص أو شاهد مقطعاً قصيراً لوحدة واحدة (مثلاً: الإنزيمات) — لا تقضِ 3 ساعات في مشاهدة الفيديوهات.\n' +
        '2️⃣ **10 دقائق تثبيت نشط (هنا في «تدرّب»):** حلّ فلاش كارد + «اصطد الخطأ» لتثبيت المصطلحات العلمية الدقيقة.\n' +
        '3️⃣ **15 دقيقة منهجية يومية (هنا في «المنهجية»):** افتح «تحدّي اليوم» + «قيّم إجابتك» واكتب بيدك ثم قارن بشبكة ONEC.\n\n' +
        '🎯 **القاعدة الذهبية:** 30 دقيقة تطبيق نشط كل يوم تغلب 4 ساعات فرجة سلبية في اليوتيوب!',
      quickActions: [
        'الفرق بين التحليل والتفسير',
        'كيف أكتب نصا علميا؟',
        'تحديد المستوى',
      ],
    };
  }

  // 4) Scientific Reasoning / Complex Task (الاستدلال العلمي / المسعى العلمي / المهمة المركبة)
  if (
    hasAny(n, ['استدلال علمي', 'الاستدلال العلمي', 'المسعي العلمي', 'مسعي علمي', 'مهمه مركبه', 'المهمه المركبه', 'استغلال الوثائق', 'كيفاش نجاوب علي تمرين']) &&
    hasAny(n, ['كيفاش', 'كيف', 'خطوات', 'طريقه', 'منهجيه', 'شرح', 'اشرح'])
  ) {
    return {
      intentId: 'scientific_reasoning_guide',
      confidence: 95,
      sourceTitle: 'دليل المنهجية: خطوات الاستدلال العلمي والمهمة المركبة',
      text:
        '🧩 **وصفة «المهمة المركّبة / الاستدلال العلمي» للحصول على 7/7 أو 8/8 في الباك:**\n\n' +
        '1️⃣ **اصطد الهدف من السياق:** سطّر الجملة التي تبدأ بـ *«بغرض / قصد / لمعرفة...»*.\n' +
        '2️⃣ **استغلّ كل شكل على حدة:**\n' +
        '   • **الشكل (أ):** تعريف + قراءة بالأرقام + **استنتاج جزئي (1)**.\n' +
        '   • **الشكل (ب):** تحليل/مقارنة + **استنتاج جزئي (2)**.\n' +
        '3️⃣ **الربط والتركيب (أهم نقطة!):** اربط الاستنتاج (1) + الاستنتاج (2) + معارفك المكتسبة للإجابة المباشرة عن المشكل العلمي والمصادقة على الفرضية الصحيحة.\n\n' +
        '⚠️ **احذر:** لا تخلط الوثائق في فقرة واحدة — كل شكل استغلاله واستنتاجه وحده ثم التركيب!',
      quickActions: [
        'الفرق بين التحليل والتفسير',
        'اعطني قالب فرضية',
        'كيف أكتب نصا علميا؟',
      ],
    };
  }

  // 5) Exam day time management & stress (نهار الباك / توزيع الوقت / الستراس)
  if (
    hasAny(n, ['نهار الباك', 'يوم البكالوريا', 'توزيع الوقت', 'اداره الوقت', 'الستراس', 'خايف من الباك', 'خايفه من الباك', 'الورقه البيضاء'])
  ) {
    return {
      intentId: 'exam_day_time_management',
      confidence: 94,
      sourceTitle: 'إستراتيجية يوم الامتحان (4سا30 · علوم تجريبية)',
      text:
        '⏱️ **خطة توزيع الوقت يوم البكالوريا (4 ساعات و30 دقيقة):**\n\n' +
        '• **15 دقيقة أولى:** اختر الموضوع بحكمة (تصفّح التمرين 2 و3 قبل القرار — لا تغيّر الموضوع بعد 40 دقيقة!).\n' +
        '• **التمرين 1 (5 نقاط — استرجاع + نص علمي):** 45 دقيقة كحد أقصى.\n' +
        '• **التمرين 2 (7 نقاط — استدلال علمي):** ساعة و20 دقيقة.\n' +
        '• **التمرين 3 (8 نقاط — مسعى علمي):** ساعة و40 دقيقة.\n' +
        '• **آخر 30 دقيقة:** مراجعة الكلمات المفتاحية، الوحدات، العناوين، وتنظيم الورقة.\n\n' +
        '💪 **تذكّر:** الخوف يزول أول ما تبدأ بتسطير المعطيات وتفكيك أول تعليمة!',
      quickActions: [
        'الفرق بين التحليل والتفسير',
        'كيف أكتب نصا علميا؟',
        'تحديد المستوى',
      ],
    };
  }

  // 6) Friendly Algerian Darija / Arabic greetings (short messages only, <= 6 words)
  const wordCount = n.split(' ').filter(Boolean).length;
  if (
    wordCount <= 6 &&
    hasAny(n, ['سلام', 'مرحبا', 'اهلا', 'صباح الخير', 'مساء الخير', 'واش راك', 'لاباس', 'بونجور', 'bonjour', 'salut', 'hello', 'hi'])
  ) {
    return {
      intentId: 'friendly_greeting',
      confidence: 95,
      sourceTitle: 'تحية كوتش سينا',
      text:
        '👋 **أهلاً بك يا بطل الباك!** أنا كوتش سينا، مرافقك في المنهجية والدروس.\n\n' +
        'كيفاش نقدر نعاونك اليوم؟ اكتبلي أي سؤال في الدرس (مثلاً: *الاستنساخ، الإنزيمات، المناعة*) أو في المنهجية، ولا اختار مباشرة من الأسفل 👇',
      quickActions: [
        'علاش نجيب 7 في العلوم؟',
        'الفرق بين التحليل والتفسير',
        'كيف أكتب نصا علميا؟',
        'تحديد المستوى',
      ],
    };
  }

  return null;
}

/**
 * Honest clarification response whenever offline search only finds a weak match
 * (confidence < 65) — prevents dumping unrelated geology/lesson cards!
 */
export function buildHonestWeakMatchFallbackText(rawInput: string): string {
  const cleaned = rawInput.trim().slice(0, 70);
  return (
    `🤔 **لم أجد درساً مطابقاً بدقّة لسؤالك:** «${cleaned}».\n\n` +
    'بدل أن أعطيك معلومة من وحدة أخرى، ساعدني بكلمة مفتاحية أدقّ:\n' +
    '• **سؤال درس:** اكتب اسم المفهوم (مثلاً: *تركيب البروتين، الموقع الفعّال، الـ CMH، كمون العمل، حلقة كالفن، الغوص*).\n' +
    '• **سؤال منهجية:** اختر مباشرة من الأزرار أسفله 👇'
  );
}

export const HONEST_FALLBACK_QUICK_ACTIONS: string[] = [
  'علاش نجيب 7 في العلوم؟',
  'الفرق بين التحليل والتفسير',
  'كيف أكتب نصا علميا؟',
  'تحديد المستوى',
];
