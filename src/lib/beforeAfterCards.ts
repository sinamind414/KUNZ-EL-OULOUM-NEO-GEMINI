// src/lib/beforeAfterCards.ts
// Complete catalog of 30 authentic Algerian BAC SVT ONEC "Avant / Après" methodology cards:
// - 5 Modes d'Analyse par type de document (Courbe, Expérience, Comparative, Image/Schéma, Tableau)
// - 26 Verbes d'action & interdiction stricte de « ربما » dans les hypothèses
// - Texte scientifique (vidéo au ralenti + informations secondaires) & Schémas Ex. 1
// - Domaine 1 (Protéines, Enzymes, Immunologie, Nerveux), Domaine 2 (Énergie), Domaine 3 Géologie complète (Tectonique, Subduction, Collision, Métamorphisme).

import type { ProgramChapterId } from '../data/nationalProgramData';

export type BeforeAfterCategoryId =
  | 'analysis_5_modes'
  | 'verbs_hypotheses'
  | 'scientific_text_schemas'
  | 'domain1_bio'
  | 'domain2_energy'
  | 'domain3_geology';

export interface BeforeAfterCategoryMeta {
  id: BeforeAfterCategoryId;
  labelAr: string;
  shortAr: string;
}

export const BEFORE_AFTER_CATEGORIES: readonly BeforeAfterCategoryMeta[] = [
  { id: 'analysis_5_modes', labelAr: 'أنماط التحليل الخمسة (5 وثائق)', shortAr: '5 أنماط تحليل' },
  { id: 'verbs_hypotheses', labelAr: 'الأفعال الأدائية والفرضيات', shortAr: 'الأفعال والفرضيات' },
  { id: 'scientific_text_schemas', labelAr: 'النص العلمي والرسومات (ت1)', shortAr: 'النص والرسومات' },
  { id: 'domain1_bio', labelAr: 'المجال 1 · البروتينات والمناعة والأعصاب', shortAr: 'المجال 1' },
  { id: 'domain2_energy', labelAr: 'المجال 2 · التحولات الطاقوية', shortAr: 'المجال 2' },
  { id: 'domain3_geology', labelAr: 'المجال 3 · الجيولوجيا الكاملة', shortAr: 'الجيولوجيا' },
] as const;

export interface BeforeAfterCard {
  id: string;
  number: number;
  category: BeforeAfterCategoryId;
  chapterId: ProgramChapterId;
  docModeAr?: string;
  titleAr: string;
  beforeWrongAr: string;
  afterOnecAr: string;
  oneLineRuleAr: string;
  pointsSavedAr: string;
}

export const BEFORE_AFTER_CARDS: readonly BeforeAfterCard[] = [
  // ==========================================================================
  // 1. LES 5 MODES D'ANALYSE PAR TYPE DE DOCUMENT (Cards 1-6)
  // ==========================================================================
  {
    id: 'ba-01',
    number: 1,
    category: 'analysis_5_modes',
    chapterId: 'u1',
    docModeAr: 'النمط 1 · تحليل منحنى بياني',
    titleAr: 'فصل التحليل عن التفسير في المنحنى (حظر «لأن»)',
    beforeWrongAr:
      'نلاحظ انخفاض دمج اليوريدين المشع لأن الريفامبيسين ثبّط إنزيم ARN بوليميراز فتوقف الاستنساخ.',
    afterOnecAr:
      'يمثّل المنحنى تغيّرات نسبة دمج U* (%) بدلالة تركيز الريفامبيسين (µg/mL): عند 0 تكون 100%، ثم تتناقص تدريجياً لتبلغ 5% عند 8 µg/mL. الاستنتاج: يثبّط الريفامبيسين عملية الاستنساخ.',
    oneLineRuleAr: 'منحنى = عنوان + وحدات + تقسيم مجالات بقيم رقمية + استنتاج، وصفر كلمة «لأن»!',
    pointsSavedAr: '+1.25 ن',
  },
  {
    id: 'ba-02',
    number: 2,
    category: 'analysis_5_modes',
    chapterId: 'u4',
    docModeAr: 'النمط 2 · تحليل تجربة ونتائج تجريبية',
    titleAr: 'ربط الشرط التجريبي بالشاهد قبل استخراج الاستنتاج',
    beforeWrongAr:
      'مات الفأر ب وعاش الفأر أ، وهذا يعني أن المناعة خلطية.',
    afterOnecAr:
      'عند حقن مصل من فأر محصّن (التجربة أ) يبقى الفأر حياً عند حقنه بالتوكسين مقارنة بالشاهد (ب) الذي يموت بغياب المصل؛ ومنه نستنتج أن المناعة ضد التوكسين نوعية خلطية تُنقل عبر المصل.',
    oneLineRuleAr: 'تجربة = بروتوكول مختصر + مقارنة بالشاهد + نتيجة ملاحظة ← استنتاج علمي دقيق.',
    pointsSavedAr: '+1.0 ن',
  },
  {
    id: 'ba-03',
    number: 3,
    category: 'analysis_5_modes',
    chapterId: 'u3',
    docModeAr: 'النمط 3 · التحليل المقارن',
    titleAr: 'استعمال أدوات المقارنة على نفس المجال الزمني/التركيبي',
    beforeWrongAr:
      'في المنحنى أ تزداد السرعة وتثبت عند 80. وفي المنحنى ب تزداد السرعة وتثبت عند 40.',
    afterOnecAr:
      'في المجال [0–5 mmol/L] ترتفع السرعة الابتدائية في وجود المثبّط بمقدار أبطأ مقارنة بالشاهد، بينما تثبت السرعة القصوى عند 40 و.إ في وجود المثبّط مقابل 80 و.إ في الشاهد (النصف). الاستنتاج: المثبّط لا تنافسي.',
    oneLineRuleAr: 'لا تفصل المنحنيين في فقرتين؛ قارنهما على نفس المجال باستعمال «بينما / مقارنة بـ / ضعف».',
    pointsSavedAr: '+1.25 ن',
  },
  {
    id: 'ba-04',
    number: 4,
    category: 'analysis_5_modes',
    chapterId: 'u2',
    docModeAr: 'النمط 4 · تحليل صورة أو بنية فراغية (راستوب / مجهر)',
    titleAr: 'ذكر تقنية الملاحظة والخصائص البنيوية الدقيقة',
    beforeWrongAr:
      'الصورة تبيّن أن البروتين الطافر تغيّر شكله فقط ففقد وظيفته.',
    afterOnecAr:
      'تُظهر نمذجة Rastop للبروتين الطبيعي وجود 4 سلاسل بتقارب أحماض الموقع الفعّال، بينما في الطافر يؤدي استبدال الحمض الأميني 6 إلى فقدان رابطة شاردية وتشوّه البنية الفراغية للموقع الفعّال.',
    oneLineRuleAr: 'صورة/بنية = تقنية الحصول (مجهر/راستوب) + مقارنة الأبعاد والروابط والمواقع الوظيفية.',
    pointsSavedAr: '+1.0 ن',
  },
  {
    id: 'ba-05',
    number: 5,
    category: 'analysis_5_modes',
    chapterId: 'u5',
    docModeAr: 'النمط 5 · تحليل جدول معطيات رقمية',
    titleAr: 'القراءة العمودية والأفقية المرقّمة للجدول',
    beforeWrongAr:
      'من الجدول نلاحظ أن تركيز الشوارد متغيّر عند إضافة السم العصبي.',
    afterOnecAr:
      'يوضّح الجدول تغيّر تدفّق Na⁺ وسعة كمون العمل: بغياب السم يكون التدفّق الداخلي 120 نانو أمبير والسعة +30 mV، بينما ينخفض التدفّق إلى 0 نانو أمبير وتنعدم سعة كمون العمل عند 10 nmol من السم.',
    oneLineRuleAr: 'جدول = عنوان يربط الأسطر بالأعمدة + قراءة مقارنة بالأرقام والوحدات + دلالة بيولوجية.',
    pointsSavedAr: '+1.0 ن',
  },
  {
    id: 'ba-06',
    number: 6,
    category: 'analysis_5_modes',
    chapterId: 'u3',
    docModeAr: 'النمط 1 · نقاط خفية في المنحنيات',
    titleAr: 'رصد المعلومات الثانوية (السرعة، السعة، المدة، نقطة التثبيط)',
    beforeWrongAr:
      'ينخفض تركيز O₂ في الوسط بعد إضافة الإنزيم.',
    afterOnecAr:
      'يُستهلك O₂ بسرعة مرتفعة (تراجع من 8 إلى 2 mg/L خلال 30 ثا فقط) ليبلغ قيمة ثابتة عند 1.5 mg/L، ما يدل على استهلاك سريع وكلي تقريباً للركيزة خلال زمن قصير.',
    oneLineRuleAr: 'اصطد المعلومات الثانوية: سرعة التغيّر، السعة القصوى، المدة الزمنية، ولحظة الحقن.',
    pointsSavedAr: '+0.75 ن',
  },

  // ==========================================================================
  // 2. VERBES D'ACTION & HYPOTHÈSES SANS « ربما » (Cards 7-12)
  // ==========================================================================
  {
    id: 'ba-07',
    number: 7,
    category: 'verbs_hypotheses',
    chapterId: 'u1',
    titleAr: 'الحظر التام لكلمة «ربما» في صياغة الفرضية التفسيرية',
    beforeWrongAr:
      'ربما الريفامبيسين يمنع تركيب البروتين أو قد يخرّب الريبوزوم.',
    afterOnecAr:
      'الفرضية 1: يثبّط الريفامبيسين عملية الاستنساخ بمنع نشاط إنزيم ARN بوليميراز.\nالفرضية 2: يثبّط الريفامبيسين عملية الترجمة بتثبّته على تحت الوحدة الكبرى للريبوزوم.',
    oneLineRuleAr: 'الفرضية تُصاغ بصيغة علمية جازمة قابلة للاختبار، مع المنع المطلق لـ «ربما / قد / لعل».',
    pointsSavedAr: '+1.0 ن',
  },
  {
    id: 'ba-08',
    number: 8,
    category: 'verbs_hypotheses',
    chapterId: 'u3',
    titleAr: 'تفرقة صارمة بين «حلّل» (مهمة بسيطة) و«فسّر» (الآلية السببية)',
    beforeWrongAr:
      'في سؤال «فسّر انعدام النشاط عند 70°C»: نلاحظ من المنحنى أن النشاط ينخفض إلى الصفر.',
    afterOnecAr:
      'يفسَّر انعدام النشاط الإنزيمي عند 70°C بتكسّر الروابط الضعيفة (الهيدروجينية والشاردية) بفعل الحرارة المرتفعة، مما يخرّب البنية الفراغية للموقع الفعّال (تميّع غير عكسي) فيتعذّر تثبيت الركيزة.',
    oneLineRuleAr: '«حلّل» = ماذا أرى؟ (ملاحظة + استنتاج)؛ «فسّر» = لماذا وكيف؟ (آلية جزيئية سببية).',
    pointsSavedAr: '+1.5 ن',
  },
  {
    id: 'ba-09',
    number: 9,
    category: 'verbs_hypotheses',
    chapterId: 'u4',
    titleAr: 'هيكلة المهمة المركّبة (اشرح / بيّن / أثبت / صادق)',
    beforeWrongAr:
      'إجابة مباشرة في سطرين تشرح الآلية من حفظ الدرس دون استغلال الأشكال أ، ب، ج.',
    afterOnecAr:
      '1) استغلال الشكل (أ) ← معلومة أ.\n2) استغلال الشكل (ب) ← معلومة ب.\n3) الربط والتركيب المنطقي بين (أ) و(ب) لحل المشكل.\n4) المصادقة الصريحة: «وهذا يؤكّد صحة الفرضية X وينفي الفرضية Y».',
    oneLineRuleAr: 'المهمة المركّبة = استغلال كل شكل على حدة ← ربط تركيبي ← مصادقة صريحة على الفرضية.',
    pointsSavedAr: '+2.0 ن',
  },
  {
    id: 'ba-10',
    number: 10,
    category: 'verbs_hypotheses',
    chapterId: 'u2',
    titleAr: 'الفرق بين «قارن» (أوجه التشابه والاختلاف) و«استنتج»',
    beforeWrongAr:
      'البروتين العادي يعمل والطافر لا يعمل.',
    afterOnecAr:
      'أوجه التشابه: نفس طول السلسلة (146 حمضاً أمينياً) وتطابق التتابع ما عدا الموقع 6.\nأوجه الاختلاف: استبدال Glu (حامضي) بـ Val (كاره للماء) في الطافر.\nالاستنتاج: طفرة استبدال غيّرت البنية الفراغية.',
    oneLineRuleAr: '«قارن» = تشابه + اختلاف (بقيم/مواقع) + استنتاج؛ لا تكتفِ بوصف كل طرف وحده.',
    pointsSavedAr: '+1.0 ن',
  },
  {
    id: 'ba-11',
    number: 11,
    category: 'verbs_hypotheses',
    chapterId: 'u5',
    titleAr: 'المصادقة المزدوجة على الفرضيات (تأكيد الصحيحة + نفي الخاطئة)',
    beforeWrongAr:
      'إذن الفرضية الثانية صحيحة.',
    afterOnecAr:
      'بما أن السم يمنع انفتاح قنوات Na⁺ الفولطية دون التأثير على إفراز المبلّغ العصبي، فهذا يؤكّد صحة الفرضية 2 (تثبيط القنوات الفولطية) وينفي الفرضية 1 (منع تحرير الأستيل كولين).',
    oneLineRuleAr: 'في «صادق على صحة الفرضيات» اذكر دائماً تعليل تأكيد الصحيحة وتعليل نفي الباقية.',
    pointsSavedAr: '+1.0 ن',
  },
  {
    id: 'ba-12',
    number: 12,
    category: 'verbs_hypotheses',
    chapterId: 'u1',
    titleAr: 'تجنّب «التكرار الحرفي للدرس» في الجزء الثاني للمسعى العلمي',
    beforeWrongAr:
      'كتابة فقرة محفوظة حول الاستنساخ والترجمة دون ذكر اسم الدواء أو المعطى الجديد في التمرين.',
    afterOnecAr:
      'توظيف اسم الجزيئة الجديدة المذكورة في السياق (مثلاً: الأمانيتين / الماكروليد) وربط موقع تثبّتها المحدّد من الوثيقة بتوقّف المرحلة الموافقة من تركيب البروتين.',
    oneLineRuleAr: 'المصحّح يخصم على الحفظ المجاني: اربط كل فكرة علمية باسم الجزيئة ومعطى الوثيقة.',
    pointsSavedAr: '+1.5 ن',
  },

  // ==========================================================================
  // 3. TEXTE SCIENTIFIQUE & SCHÉMAS EX. 1 (Cards 13-17)
  // ==========================================================================
  {
    id: 'ba-13',
    number: 13,
    category: 'scientific_text_schemas',
    chapterId: 'u1',
    titleAr: 'هيكلة النص العلمي (4 خانات إلزامية · تجنّب خصم -0.5 ن)',
    beforeWrongAr:
      'الدخول مباشرة في الشرح كفقرة واحدة دون طرح إشكالية ولا خاتمة واضحة.',
    afterOnecAr:
      'مقدّمة (سياق عام + مشكل علمي ينتهي بعلامة استفهام ؟) ← عرض منظّم بعوارض متسلسلة زمنياً (فيديو بالتصوير البطيء) ← خاتمة تجيب بدقّة على المشكل المطروح.',
    oneLineRuleAr: 'النص العلمي = مقدّمة بسؤال (؟) + عرض بعوارض متسلسلة + خاتمة إجابة + كلمات مفتاحية.',
    pointsSavedAr: '+1.5 ن',
  },
  {
    id: 'ba-14',
    number: 14,
    category: 'scientific_text_schemas',
    chapterId: 'u4',
    titleAr: 'طريقة «الفيديو بالتصوير البطيء» في عرض النص العلمي',
    beforeWrongAr:
      'ذكر تمايز البلازموسيت قبل الانتقاء النسيلي وإفراز IL2 بشكل عشوائي.',
    afterOnecAr:
      '• التعرف والانتقاء النسيلي للـ LB و LT4 (تقديم على CMH-II).\n• التحفيز بإفراز IL2 من LTh.\n• التكاثر ثم التمايز إلى خلايا بلازمية منتجة للأجسام المضادة.\n• التنفيذ بتشكيل المعقد المناعي وإبطال المفعول ثم البلعمة.',
    oneLineRuleAr: 'اعرض الظاهرة كمشهد زمني متسلسل بعوارض واضحة: قبل ← أثناء ← نتيجة نهائية.',
    pointsSavedAr: '+1.0 ن',
  },
  {
    id: 'ba-15',
    number: 15,
    category: 'scientific_text_schemas',
    chapterId: 'u5',
    titleAr: 'التمييز الصارم بين المخطّط الوظيفي والرسم التخطيطي التفسيري',
    beforeWrongAr:
      'رسم خلية عصبية عند طلب «مخطّط وظيفي»، أو وضع علب فارغة عند طلب «رسم تخطيطي تفسيري».',
    afterOnecAr:
      'المخطّط الوظيفي = أطر هندسية متسلسلة بأسهم مرقّمة ومفتاح وعنوان.\nالرسم التخطيطي التفسيري = أشكال بيولوجية واضحة (غشاء، قنوات، حويصلات) + بيانات بأسهم أفقية متوازية + عنوان.',
    oneLineRuleAr: 'مخطّط = أطر وأسهم علاقة؛ رسم تفسيري = بنيات بيولوجية بأسهم بيانات أفقية متوازية.',
    pointsSavedAr: '+1.25 ن',
  },
  {
    id: 'ba-16',
    number: 16,
    category: 'scientific_text_schemas',
    chapterId: 'u5',
    titleAr: 'إلزامية الحالة الطبيعية مقابل الحالة المرضية/الدوائية في الجزء الثالث',
    beforeWrongAr:
      'إنجاز مخطط يوضح فقط حالة وجود السم أو المرض في الجزء الثالث.',
    afterOnecAr:
      'تقسيم الورقة عمودياً: (1) المسار الطبيعي (شاهد) مقابل (2) المسار في وجود الجزيئة الدوائية/الطافرة مع تمييز موضع التثبيط بلون أو إشارة واضحة (✖).',
    oneLineRuleAr: 'في مخطط الجزء الثالث (التركيب)، قارن دائماً «الحالة العادية» مع «الحالة المعالَجة/المرضية».',
    pointsSavedAr: '+1.0 ن',
  },
  {
    id: 'ba-17',
    number: 17,
    category: 'scientific_text_schemas',
    chapterId: 'u2',
    titleAr: 'صياغة التعريف العلمي في التمرين الأول (البدء بطبيعة المفهوم)',
    beforeWrongAr:
      'الموقع الفعّال هو مكان يرتبط فيه الإنزيم مع الركيزة.',
    afterOnecAr:
      'الموقع الفعّال هو جزء محدّد من البنية الفراغية للإنزيم يتكوّن من عدد ونوع وترتيب محدّد من الأحماض الأمينية، يضم موقع تثبيت وموقع تحفيز ويضمن التخصص المزدوج.',
    oneLineRuleAr: 'كل تعريف في التمرين 1 يبدأ بـ «الطبيعة البيولوجية» + «المكونات/المقر» + «الوظيفة».',
    pointsSavedAr: '+0.75 ن',
  },

  // ==========================================================================
  // 4. DOMAINE 1 BIO (Cards 18-22)
  // ==========================================================================
  {
    id: 'ba-18',
    number: 18,
    category: 'domain1_bio',
    chapterId: 'u1',
    titleAr: 'تجنّب خلط السلسلة المستنسخة بالسلسلة غير المستنسخة للـ ADN',
    beforeWrongAr:
      'نسخ السلسلة المستنسخة مباشرة مع تعويض T بـ U فقط.',
    afterOnecAr:
      'الـ ARNm يتكامل مع السلسلة المستنسخة (A→U, T→A, C→G, G→C) ويماثل السلسلة غير المستنسخة مع استبدال T بـ U؛ والتأكّد دوماً من اتجاه القراءة 3′←5′.',
    oneLineRuleAr: 'مستنسخة = اقلب بالتكامل؛ غير مستنسخة = استبدل T بـ U فقط.',
    pointsSavedAr: '+1.5 ن',
  },
  {
    id: 'ba-19',
    number: 19,
    category: 'domain1_bio',
    chapterId: 'u2',
    titleAr: 'تفسير السلوك الحمقلي في الهجرة الكهربائية بعلاقة pH مع pHi',
    beforeWrongAr:
      'هاجر الحمض الأميني نحو القطب الموجب لأنه حمضي.',
    afterOnecAr:
      'بما أن pH الوسط (6) > pHi الحمض الأميني (3.2)، يسلك سلوك حمض (يفقد بروتون H⁺) فتصبح شحنته الإجمالية سالبة (−) مما يفسّر هجرته نحو القطب الموجب (+).',
    oneLineRuleAr: 'pH > pHi ← شحنة سالبة ← قطب موجب؛ pH < pHi ← شحنة موجبة ← قطب سالب.',
    pointsSavedAr: '+1.25 ن',
  },
  {
    id: 'ba-20',
    number: 20,
    category: 'domain1_bio',
    chapterId: 'u3',
    titleAr: 'التكامل المحفّز وتأثير pH على تأيّن جذور الموقع الفعّال',
    beforeWrongAr:
      'عند تغيّر pH تتكسّر الروابط البيبتيدية للإنزيم.',
    afterOnecAr:
      'تغيّر pH عن القيمة المثلى يغيّر الحالة الكهربائية للوظائف الجانبية (COOH/NH₂) لأحماض الموقع الفعّال، فيمنع تشكّل الروابط الانتقالية مع الركيزة (ولا يكسر الروابط البيبتيدية أبداً).',
    oneLineRuleAr: 'pH يغيّر الشحنة الكهربائية لجذور الموقع الفعّال؛ الروابط البيبتيدية لا تنكسر بالـ pH أو الحرارة المعتدلة.',
    pointsSavedAr: '+1.25 ن',
  },
  {
    id: 'ba-21',
    number: 21,
    category: 'domain1_bio',
    chapterId: 'u4',
    titleAr: 'التعرّف المزدوج للـ LTc وتجنّب القول «الأجسام المضادة تقتل المستضد»',
    beforeWrongAr:
      'الأجسام المضادة تقضي على الفيروس وتقتله، والـ LTc تتعرف عليه وحده.',
    afterOnecAr:
      'الأجسام المضادة تُبطل مفعول المستضد بتشكيل معقد مناعي وتسهّل بلعمته (لا تقتله). والـ LTc تُجري تعرّفاً مزدوجاً (CMH-I + بيبتيد مستضدي عبر TCR) وتفرز البرفورين لإحداث صدمة حلولية.',
    oneLineRuleAr: 'الجسم المضاد «يُبطل المفعول» (لا يقتل)؛ والـ LTc تشترط «تعرّفاً مزدوجاً» على CMH-I.',
    pointsSavedAr: '+1.5 ن',
  },
  {
    id: 'ba-22',
    number: 22,
    category: 'domain1_bio',
    chapterId: 'u5',
    titleAr: 'التمييز بين القنوات المبوبة كيميائياً والفولطية في النقل المشبكي',
    beforeWrongAr:
      'بعد تثبّت الأستيل كولين تنفتح قنوات Na⁺ الفولطية في الغشاء بعد المشبكي.',
    afterOnecAr:
      'تثبّت الأستيل كولين يفتح قنوات Na⁺ المبوبة كيميائياً لتوليد PPSE؛ فإذا بلغ العتبة في القطعة الابتدائية SI تنفتح القنوات الفولطية لـ Na⁺ و K⁺ لتوليد كمون عمل.',
    oneLineRuleAr: 'الغشاء بعد المشبكي = قنوات كيميائية (PPSE/PPSI)؛ القطعة الابتدائية SI = قنوات فولطية (كمون عمل).',
    pointsSavedAr: '+1.5 ن',
  },

  // ==========================================================================
  // 5. DOMAINE 2 ÉNERGIE (Cards 23-25)
  // ==========================================================================
  {
    id: 'ba-23',
    number: 23,
    category: 'domain2_energy',
    chapterId: 'd2-photo',
    titleAr: 'مصدر O₂ وترابط APG / RudP في حلقة كالفن',
    beforeWrongAr:
      'ينطلق O₂ من تفكّك CO₂، وتستمر حلقة كالفن في الظلام بشكل دائم.',
    afterOnecAr:
      'مصدر O₂ هو الأكسدة الضوئية للماء (H₂O) في تجويف التيلاكويد. وفي الظلام تتوقف الكيموحيوية سريعاً لنفاد ATP و NADPH,H⁺ فيتراكم APG وينخفض RudP.',
    oneLineRuleAr: 'O₂ مصدره الماء حصراً؛ وفي غياب الضوء يرتفع APG وينخفض RudP، والعكس عند غياب CO₂.',
    pointsSavedAr: '+1.5 ن',
  },
  {
    id: 'ba-24',
    number: 24,
    category: 'domain2_energy',
    chapterId: 'd2-resp',
    titleAr: 'دخول حمض البيروفيك (لا الغلوكوز) للميتوكوندريا وشروط الكرية المذنبة',
    beforeWrongAr:
      'يدخل الغلوكوز مباشرة إلى الميتوكوندريا ليُنتج 38 ATP.',
    afterOnecAr:
      'يتحلّل الغلوكوز أولاً في الهيولى إلى حمض البيروفيك (التحلّل السكري)، ويدخل البيروفيك إلى المادة الأساسية للميتوكوندريا حيث تتأكسد المرافقات وتُضخ H⁺ نحو الفراغ بين الغشائين لفسفرة ADP عبر الكريات المذنبة.',
    oneLineRuleAr: 'الغلوكوز يُهدم في الهيولى ← البيروفيك يدخل الميتوكوندريا ← تدرّج H⁺ ينتج ATP.',
    pointsSavedAr: '+1.5 ن',
  },
  {
    id: 'ba-25',
    number: 25,
    category: 'domain2_energy',
    chapterId: 'd2-bilan',
    titleAr: 'مصير ATP الكيموضوئية مقابل ATP التنفسية في حوصلة الطاقة',
    beforeWrongAr:
      'تُصدر الصانعة الخضراء الـ ATP لتغذية كامل تفاعلات الخلية النباتية.',
    afterOnecAr:
      'ATP المرحلة الكيموضوئية يُستهلك داخلياً في الحشوة (حلقة كالفن) لتركيب المادة العضوية، بينما ATP اللازم للنشاط الخلوي (نقل فعّال، تركيب حيوي) مصدره هدم المادة العضوية بالتنفس/التخمر.',
    oneLineRuleAr: 'صانعة خضراء ← تخزّن طاقة ضوئية في مادة عضوية؛ ميتوكوندريا ← تحرّرها في ATP للخلية.',
    pointsSavedAr: '+1.0 ن',
  },

  // ==========================================================================
  // 6. DOMAINE 3 GÉOLOGIE COMPLÈTE (Cards 26-30: Tectonique, Subduction, Collision, Métamorphisme, Structure)
  // ==========================================================================
  {
    id: 'ba-26',
    number: 26,
    category: 'domain3_geology',
    chapterId: 'd3-plates',
    titleAr: 'شواهد تكتونية الصفائح: التباعد (الظهرات) مقابل التقارب (الغوص)',
    beforeWrongAr:
      'الاختلالات المغناطيسية المتناظرة تدل على غوص الصفيحة المحيطية.',
    afterOnecAr:
      'التباعد عند الظهرات ← تناظر الاختلالات المغناطيسية وتزايد عمر وسمك الرسوبيات بالابتعاد عن محور الظهرة.\nالتقارب (الغوص) ← خندق محيطي + مستوى بينيوف المائل (0–700 كم) + بركانية أنديزيتية انفجارية.',
    oneLineRuleAr: 'ظهرة = تناظر مغناطيسي وعمر رسوبيات متزايد؛ غوص = خندق + بينيوف مائل + بركانية انفجارية.',
    pointsSavedAr: '+1.5 ن',
  },
  {
    id: 'ba-27',
    number: 27,
    category: 'domain3_geology',
    chapterId: 'd3-earth',
    titleAr: 'الأستينوسفير (LVZ) صلب مرن وليس سائلاً — انقطاع غوتنبرغ وليمان',
    beforeWrongAr:
      'تتباطأ الموجات S في منطقة LVZ (100–250 كم) لأن الأستينوسفير سائل.',
    afterOnecAr:
      'بما أن الموجات S المستعرضة تتباطأ فقط ولا تختفي في LVZ، فإن الأستينوسفير صلب مرن/لدن. بينما تختفي S تماماً عند 2900 كم (غوتنبرغ) ما يثبت أن النواة الخارجية سائلة، وترتفع P عند 5100 كم (ليمان: نواة داخلية صلبة).',
    oneLineRuleAr: 'تباطؤ S = صلب لدن (LVZ)؛ اختفاء S = سائل (غوتنبرغ 2900 كم).',
    pointsSavedAr: '+1.5 ن',
  },
  {
    id: 'ba-28',
    number: 28,
    category: 'domain3_geology',
    chapterId: 'd3-struct',
    titleAr: 'الغوص والانصهار الجزئي: بيريدوتيت الصفيحة الطافية هو الذي ينصهر!',
    beforeWrongAr:
      'تنصهر الصفيحة المحيطية الغائصة بسبب الحرارة فتعطي ماغما أنديزيتية.',
    afterOnecAr:
      'أثناء الغوص، تتحوّل القشرة المحيطية وتفقد الماء؛ هذا الماء يُميّه بيريدوتيت برنس الصفيحة الطافية فيخفض درجة انصهاره (إزاحة الصلبوس) مسبباً انصهاره الجزئي وتشكيل ماغما أنديزيتية غنية بالسيليس والغازات.',
    oneLineRuleAr: 'في الغوص: الغائصة تفقد الماء ← يميّه بيريدوتيت الصفيحة الطافية ← انصهار جزئي ← ماغما أنديزيتية.',
    pointsSavedAr: '+2.0 ن',
  },
  {
    id: 'ba-29',
    number: 29,
    category: 'domain3_geology',
    chapterId: 'd3-struct',
    titleAr: 'التحوّل في مناطق الغوص (HP-BT): شيست أخضر ← شيست أزرق ← إكلوجيت',
    beforeWrongAr:
      'يتحوّل البازلت في الغوص بفعل ارتفاع الحرارة فقط دون ضغط.',
    afterOnecAr:
      'تخضع صخور الغابرو/البازلت الغائصة لتحوّل ضغط عالٍ – حرارة منخفضة (HP-BT) يظهر بتعاقب السحنات المعدنية: شيست أخضر (كلوريت/أكتينوت) ← شيست أزرق (غلوكوفان) ← إكلوجيت (غارنيت/جاديت) مع تفاعلات نزع الماء.',
    oneLineRuleAr: 'تحوّل الغوص = HP-BT + فقدان ماء متدرّج: شيست أخضر ← أزرق (غلوكوفان) ← إكلوجيت.',
    pointsSavedAr: '+1.5 ن',
  },
  {
    id: 'ba-30',
    number: 30,
    category: 'domain3_geology',
    chapterId: 'd3-struct',
    titleAr: 'التصادم القاري وشواهد اختفاء محيط قديم (الأوفيوليت والتشوهات)',
    beforeWrongAr:
      'تنشأ السلاسل الجبلية للتصادم بسبب البراكين فقط دون أثر لمحيط قديم.',
    afterOnecAr:
      'بعد الغوص الكلي للمحيط تتصادم الصفيحتان القاريتان مما يولّد قوى انضغاطية تُحدث طيات وفوالق عكسية وتضخّم القشرة القارية (جذر جبلي عميق)، ويثبت وجود معقّد الأوفيوليت (مثل تاكسنة بجيجل) اندفاع قطعة من الليتوسفير المحيطي فوق القارة.',
    oneLineRuleAr: 'شواهد التصادم = طيات وفوالق عكسية + جذر جبلي (موهو عميق) + معقّد الأوفيوليت (محيط قديم).',
    pointsSavedAr: '+1.5 ن',
  },
] as const;

export function filterBeforeAfterCards(
  category: BeforeAfterCategoryId | 'all',
  query = '',
): BeforeAfterCard[] {
  const normalized = query.trim().toLowerCase();
  return BEFORE_AFTER_CARDS.filter((card) => {
    if (category !== 'all' && card.category !== category) return false;
    if (!normalized) return true;
    return (
      card.titleAr.toLowerCase().includes(normalized) ||
      card.beforeWrongAr.toLowerCase().includes(normalized) ||
      card.afterOnecAr.toLowerCase().includes(normalized) ||
      card.oneLineRuleAr.toLowerCase().includes(normalized) ||
      (card.docModeAr?.toLowerCase().includes(normalized) ?? false)
    );
  });
}

export function pickBeforeAfterCardForChapter(
  chapterId: ProgramChapterId,
  daySeed = 1,
): BeforeAfterCard {
  const exact = BEFORE_AFTER_CARDS.filter((c) => c.chapterId === chapterId);
  if (exact.length > 0) {
    return exact[Math.abs(daySeed - 1) % exact.length];
  }
  return BEFORE_AFTER_CARDS[Math.abs(daySeed - 1) % BEFORE_AFTER_CARDS.length];
}
