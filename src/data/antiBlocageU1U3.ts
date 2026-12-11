// src/data/antiBlocageU1U3.ts
// Pack Contenu #1 — Modules « Anti-Blocage U1–U3 » (BACSINA · ONEC 3AS)
// 1) Atelier actif « كيف أستنتج؟ » (5 défis QCM pièges ONEC)
// 2) Drill express U2 « الهجرة الكهربائية (pHi مقابل pH الوسط) » (règle d'or + 4 cas)
// 3) 3 fiches flash rapides « أفكار التمارين الصعبة U1–U3 »

export type AntiBlocageUnit = 'U1' | 'U2' | 'U3';

export interface DeduceChoice {
  id: 'A' | 'B' | 'C';
  letterAr: 'أ' | 'ب' | 'ج';
  textAr: string;
  isCorrect: boolean;
  trapKindAr?: string;
  coachFeedbackAr: string;
}

export interface DeduceChallenge {
  id: string;
  unit: AntiBlocageUnit;
  badgeAr: string;
  observationAr: string;
  choices: readonly [DeduceChoice, DeduceChoice, DeduceChoice];
}

export const HOW_TO_DEDUCE_RULE_AR =
  'لكل ملاحظة تجريبية، اختر الاستنتاج الوحيد المقبول في باريم ONEC — واحذر فخَّي البكالوريا الكلاسيكيين: تكرار الملاحظة وكلمة «يؤثر» الفضفاضة.';

export const HOW_TO_DEDUCE_CHALLENGES: readonly DeduceChallenge[] = [
  {
    id: 'deduce_u1_transcription',
    unit: 'U1',
    badgeAr: 'U1 · الاستنساخ والمضاد الحيوي',
    observationAr:
      'في غياب المادة (R) تكون نسبة دمج اليوريدين المشع (U*) أعظمية (100%)، بينما في وجود المادة (R) تنخفض النسبة إلى 5% مع بقاء إنزيم ARN بوليميراز مرتبطاً بالـ ADN دون حركة.',
    choices: [
      {
        id: 'A',
        letterAr: 'أ',
        textAr: 'المادة (R) تؤثر سلباً على الخلية.',
        isCorrect: false,
        trapKindAr: 'فخ «يؤثر» الفضفاضة',
        coachFeedbackAr:
          'فخ باريم ONEC! كلمة «تؤثر» وحدها لا تُمنح عليها النقطة — حدّد بدقة العملية المُثبّطة ومقرّها.',
      },
      {
        id: 'B',
        letterAr: 'ب',
        textAr: 'في وجود المادة (R) تنخفض نسبة دمج اليوريدين المشع إلى 5%.',
        isCorrect: false,
        trapKindAr: 'فخ تكرار الملاحظة',
        coachFeedbackAr:
          'هذا تكرار للملاحظة (تحليل) وليس استنتاجاً! الاستنتاج يترجم اليوريدين المشع إلى الظاهرة البيولوجية (الاستنساخ).',
      },
      {
        id: 'C',
        letterAr: 'ج',
        textAr:
          'المادة (R) تُثبّط عملية الاستنساخ عن طريق منع نشاط (حركة) إنزيم ARN بوليميراز.',
        isCorrect: true,
        coachFeedbackAr:
          'ممتاز! ترجمتَ اليوريدين المشع إلى «الاستنساخ»، وحدّدت اتجاه الفعل «تُثبّط» ومستوى التأثير بدقة.',
      },
    ],
  },
  {
    id: 'deduce_u1_translation',
    unit: 'U1',
    badgeAr: 'U1 · الترجمة والريبوزوم',
    observationAr:
      'في وجود المضاد الحيوي (S)، تتثبت جزيئته على الموقع (A) لتحت الوحدة الكبرى للريبوزوم، فلا يدخل الـ ARNt الحامل للحمض الأميني الموالي وتتوقف استطالة السلسلة الببتيدية.',
    choices: [
      {
        id: 'A',
        letterAr: 'أ',
        textAr:
          'المضاد الحيوي (S) يُوقف مرحلة الاستطالة من عملية الترجمة بمنع تثبيت الـ ARNt في الموقع (A) للريبوزوم.',
        isCorrect: true,
        coachFeedbackAr:
          'استنتاج نموذجي بعلامة كاملة! ذكرتَ الظاهرة (الترجمة/الاستطالة)، الفعل الدقيق (يُوقف) والموقع (الموقع A).',
      },
      {
        id: 'B',
        letterAr: 'ب',
        textAr: 'المضاد الحيوي (S) يُثبّط عملية الاستنساخ في النواة.',
        isCorrect: false,
        trapKindAr: 'فخ خارج الموضوع',
        coachFeedbackAr:
          'انتبه! وجود الريبوزوم والـ ARNt يعني أننا في مرحلة «الترجمة» في الهيولى، وليس الاستنساخ.',
      },
      {
        id: 'C',
        letterAr: 'ج',
        textAr: 'المضاد الحيوي (S) يؤثر على البروتينات.',
        isCorrect: false,
        trapKindAr: 'فخ «يؤثر» الفضفاضة',
        coachFeedbackAr:
          'عام جداً! في البكالوريا لا نكتب «يؤثر»، بل نحدّد المرحلة المتوقفة وموقع التثبيت.',
      },
    ],
  },
  {
    id: 'deduce_u2_structure_bonds',
    unit: 'U2',
    badgeAr: 'U2 · البنية الفراغية والروابط',
    observationAr:
      'عند إضافة مادة اليوريا ومركّب β-مركابتوإيثانول إلى إنزيم الريبونوكلياز، تتكسر الجسور ثنائية الكبريت (S-S) ويفقد الإنزيم بنيته الفراغية الثالثية ونشاطه (0%). وبعد إزالة المادتين يستعيد بنيته ونشاطه (100%).',
    choices: [
      {
        id: 'A',
        letterAr: 'أ',
        textAr: 'اليوريا وβ-مركابتوإيثانول يجعلون النشاط 0% ثم يعود إلى 100%.',
        isCorrect: false,
        trapKindAr: 'فخ تكرار الملاحظة',
        coachFeedbackAr:
          'هذه إعادة للنتائج التجريبية فقط وليست معلومة علمية مستخلصة!',
      },
      {
        id: 'B',
        letterAr: 'ب',
        textAr:
          'البنية الفراغية الثالثية (المستقرة بفضل الجسور ثنائية الكبريت) ضرورية لحدوث الوظيفة (التخصص الوظيفي للإنزيم).',
        isCorrect: true,
        coachFeedbackAr:
          'برافو! هذا هو الاستنتاج المركزي للوحدة 2: ربطتَ مباشرة بين سلامة البنية الفراغية وأداء الوظيفة.',
      },
      {
        id: 'C',
        letterAr: 'ج',
        textAr: 'البروتين يفقد وظيفته بشكل غير عكوس دائماً عند تغيّر بنيته.',
        isCorrect: false,
        trapKindAr: 'فخ خطأ علمي',
        coachFeedbackAr:
          'خطأ علمي! التجربة أظهرت استعادة النشاط (100%) بعد إزالة المادتين، إذن التخريب هنا كان عكوساً.',
      },
    ],
  },
  {
    id: 'deduce_u3_temperature_37',
    unit: 'U3',
    badgeAr: 'U3 · درجة الحرارة (37°C)',
    observationAr:
      'عند درجة الحرارة 5°C ينعدم نشاط الإنزيم، وعند إعادته إلى 37°C يستعيد نشاطه الأعظمي (100%). أما بعد تعريضه لـ 70°C ثم إعادته إلى 37°C فيبقى نشاطه منعدماً (0%).',
    choices: [
      {
        id: 'A',
        letterAr: 'أ',
        textAr:
          'درجات الحرارة المنخفضة تُثبّط نشاط الإنزيم بشكل عكوس، بينما درجات الحرارة المرتفعة تُخرّب بنيته الفراغية بشكل غير عكوس.',
        isCorrect: true,
        coachFeedbackAr:
          'إتقان 100% للمصطلحين الذهبيين في باريم الوحدة 3: «تثبيط عكوس» مقابل «تخريب غير عكوس».',
      },
      {
        id: 'B',
        letterAr: 'ب',
        textAr: 'درجات الحرارة المنخفضة تُخرّب الإنزيم، والمرتفعة تُثبّطه فقط.',
        isCorrect: false,
        trapKindAr: 'فخ عكس المصطلحين',
        coachFeedbackAr:
          'عكستَ المصطلحين! البرد يبطئ الحركة فقط (تثبيط عكوس)، أما الحرارة العالية فتكسر الروابط الضعيفة (تخريب غير عكوس).',
      },
      {
        id: 'C',
        letterAr: 'ج',
        textAr: 'درجة الحرارة تؤثر على الإنزيم.',
        isCorrect: false,
        trapKindAr: 'فخ «يؤثر» الفضفاضة',
        coachFeedbackAr:
          'ممنوع «تؤثر»! فرّق دائماً بين أثر البرودة (تثبيط عكوس) وأثر الحرارة المرتفعة (تخريب غير عكوس).',
      },
    ],
  },
  {
    id: 'deduce_u3_competitive_inhibitor',
    unit: 'U3',
    badgeAr: 'U3 · المثبّط التنافسي',
    observationAr:
      'في وجود الجزيئة (I) المشابهة بنيوياً للركيزة (S)، تنخفض سرعة التفاعل الإنزيمي عند التراكيز المنخفضة للركيزة، لكنها تبلغ نفس السرعة الأعظمية (Vmax) عند إضافة تراكيز عالية جداً من الركيزة (S).',
    choices: [
      {
        id: 'A',
        letterAr: 'أ',
        textAr: 'الجزيئة (I) تُخرّب الموقع الفعال للإنزيم نهائياً.',
        isCorrect: false,
        trapKindAr: 'فخ خطأ علمي',
        coachFeedbackAr:
          'لو كان الموقع الفعال مُخرّباً لما استطاع الإنزيم بلوغ نفس السرعة الأعظمية (Vmax) عند زيادة الركيزة!',
      },
      {
        id: 'B',
        letterAr: 'ب',
        textAr:
          'الجزيئة (I) مثبّط تنافسي يرتبط مؤقتاً بالموقع الفعال للإنزيم بسبب التشابه البنيوي مع الركيزة (S).',
        isCorrect: true,
        coachFeedbackAr:
          'استنتاج على مستوى 18/20! التماثل البنيوي + استعادة Vmax بزيادة الركيزة = تثبيط تنافسي.',
      },
      {
        id: 'C',
        letterAr: 'ج',
        textAr: 'الجزيئة (I) تؤثر على سرعة التفاعل.',
        isCorrect: false,
        trapKindAr: 'فخ «يؤثر» الفضفاضة',
        coachFeedbackAr:
          'ناقص جداً في البكالوريا — لا بد من تحديد نوع المثبّط (تنافسي) وسبب التنافس (التشابه البنيوي على الموقع الفعال).',
      },
    ],
  },
];

// ============================================================================
// BLOC 2 — DRILL EXPRESS U2 : « الهجرة الكهربائية (pHi مقابل pH الوسط) »
// ============================================================================

export type ElectrophoresisPole = 'cathode_neg' | 'center_neutral' | 'anode_pos';

export interface ElectrophoresisOption {
  id: 'anode_pos' | 'cathode_neg' | 'center_neutral';
  labelAr: string;
  isCorrect: boolean;
}

export interface ElectrophoresisDrillCase {
  id: string;
  caseTitleAr: string;
  aminoAcidSymbol: 'Glu' | 'Lys' | 'Ala';
  pHi: number;
  mediumPh: number;
  isBacTrap?: boolean;
  questionAr: string;
  correctPole: ElectrophoresisPole;
  options: readonly [ElectrophoresisOption, ElectrophoresisOption, ElectrophoresisOption];
  onecExplanationAr: string;
}

export const ELECTROPHORESIS_GOLDEN_RULES: readonly string[] = [
  'إذا كان pH الوسط < pHi ← الوسط حامضي نسبياً ← الحمض الأميني يسلك سلوك قاعدة (يكتسب بروتونات H+) ← شحنته موجبة (+) ← يهاجر نحو القطب السالب (-).',
  'إذا كان pH الوسط > pHi ← الوسط قاعدي نسبياً ← الحمض الأميني يسلك سلوك حمض (يفقد بروتونات H+) ← شحنته سالبة (-) ← يهاجر نحو القطب الموجب (+).',
  'إذا كان pH الوسط = pHi ← شحنته الإجمالية معدومة (0) ← يبقى في منتصف الشريط (نقطة الوضع).',
];

export const ELECTROPHORESIS_DRILLS: readonly ElectrophoresisDrillCase[] = [
  {
    id: 'electro_glu_ph6',
    caseTitleAr: 'الحالة 1 — حمض الغلوتاميك (Glu · pHi = 3.22) عند pH الوسط = 6',
    aminoAcidSymbol: 'Glu',
    pHi: 3.22,
    mediumPh: 6,
    questionAr: 'أين يهاجر حمض الغلوتاميك (Glu) عند pH = 6 وما شحنته الإجمالية؟',
    correctPole: 'anode_pos',
    options: [
      {
        id: 'anode_pos',
        labelAr: 'شحنة سالبة (-) ← يهاجر نحو القطب الموجب (+)',
        isCorrect: true,
      },
      {
        id: 'cathode_neg',
        labelAr: 'شحنة موجبة (+) ← يهاجر نحو القطب السالب (-)',
        isCorrect: false,
      },
      {
        id: 'center_neutral',
        labelAr: 'متعادل كهربائياً (0) ← يبقى في منتصف الشريط (لا يهاجر)',
        isCorrect: false,
      },
    ],
    onecExplanationAr:
      'بما أن pH الوسط (6) > pHi للغلوتاميك (3.22)، يسلك حمض الغلوتاميك سلوك حمض (يفقد بروتونات H+ من الوظيفتين -COOH)، فيحمل شحنة إجمالية سالبة (-) ويهاجر نحو القطب الموجب (+).',
  },
  {
    id: 'electro_glu_ph2_trap',
    caseTitleAr: 'الحالة 2 — فخ البكالوريا! حمض الغلوتاميك (Glu · pHi = 3.22) عند pH الوسط = 2',
    aminoAcidSymbol: 'Glu',
    pHi: 3.22,
    mediumPh: 2,
    isBacTrap: true,
    questionAr:
      'انتبه للفخ! أين يهاجر نفس الحمض (حمض الغلوتاميك · pHi = 3.22) إذا وضعناه في وسط شديد الحموضة pH = 2؟',
    correctPole: 'cathode_neg',
    options: [
      {
        id: 'anode_pos',
        labelAr: 'شحنة سالبة (-) ← يهاجر نحو القطب الموجب (+)',
        isCorrect: false,
      },
      {
        id: 'cathode_neg',
        labelAr: 'شحنة موجبة (+) ← يهاجر نحو القطب السالب (-)',
        isCorrect: true,
      },
      {
        id: 'center_neutral',
        labelAr: 'متعادل كهربائياً (0) ← يبقى في منتصف الشريط (لا يهاجر)',
        isCorrect: false,
      },
    ],
    onecExplanationAr:
      'فخ قاتل يقع فيه أغلب التلاميذ! رغم أن الغلوتاميك «حمض أميني حامضي»، إلا أن pH الوسط (2) < pHi (3.22)، فيسلك سلوك قاعدة (يكتسب H+)، ويصبح ذا شحنة موجبة (+) ويهاجر نحو القطب السالب (-). العبرة دائماً بمقارنة pH مع pHi!',
  },
  {
    id: 'electro_lys_ph6',
    caseTitleAr: 'الحالة 3 — الليزين (Lys · pHi = 9.74) عند pH الوسط = 6',
    aminoAcidSymbol: 'Lys',
    pHi: 9.74,
    mediumPh: 6,
    questionAr: 'أين يهاجر الليزين (Lys · pHi = 9.74) عند pH = 6 وما سلوكه؟',
    correctPole: 'cathode_neg',
    options: [
      {
        id: 'cathode_neg',
        labelAr: 'يسلك سلوك قاعدة · شحنة موجبة (+) ← يهاجر نحو القطب السالب (-)',
        isCorrect: true,
      },
      {
        id: 'anode_pos',
        labelAr: 'يسلك سلوك حمض · شحنة سالبة (-) ← يهاجر نحو القطب الموجب (+)',
        isCorrect: false,
      },
      {
        id: 'center_neutral',
        labelAr: 'متعادل كهربائياً (0) ← يبقى في منتصف الشريط (لا يهاجر)',
        isCorrect: false,
      },
    ],
    onecExplanationAr:
      'بما أن pH الوسط (6) < pHi لليزين (9.74)، يكتسب بروتونات H+ على وظيفتيه الأمينيتين (-NH2 ← -NH3+)، فيحمل شحنة إجمالية موجبة (+) ويهاجر نحو القطب السالب (-).',
  },
  {
    id: 'electro_ala_ph6',
    caseTitleAr: 'الحالة 4 — الألانين (Ala · pHi = 6.00) عند pH الوسط = 6',
    aminoAcidSymbol: 'Ala',
    pHi: 6.0,
    mediumPh: 6,
    questionAr: 'ما مصير الألانين (Ala · pHi = 6.00) عند pH = 6؟',
    correctPole: 'center_neutral',
    options: [
      {
        id: 'anode_pos',
        labelAr: 'شحنة سالبة (-) ← يهاجر نحو القطب الموجب (+)',
        isCorrect: false,
      },
      {
        id: 'cathode_neg',
        labelAr: 'شحنة موجبة (+) ← يهاجر نحو القطب السالب (-)',
        isCorrect: false,
      },
      {
        id: 'center_neutral',
        labelAr: 'متعادل كهربائياً (0) ← يبقى في منتصف الشريط (لا يهاجر)',
        isCorrect: true,
      },
    ],
    onecExplanationAr:
      'بما أن pH الوسط (6) = pHi للألانين (6.00)، تتعادل الشحنات الموجبة والسالبة (محصلة الشحنة = 0)، فلا ينجذب لأي قطب ويبقى في نقطة الوضع (منتصف الورقة).',
  },
];

// ============================================================================
// BLOC 3 — 3 FICHES « أفكار التمارين الصعبة U1–U3 » (FORMAT CARTE FLASH RAPIDE)
// ============================================================================

export interface HardExerciseFlashCard {
  id: string;
  unit: AntiBlocageUnit;
  tabLabelAr: string;
  headerAr: string;
  titleAr: string;
  keyPointsAr: readonly string[];
  fatalTrapAr?: string;
}

export const HARD_EXERCISE_CARDS_U1_U3: readonly HardExerciseFlashCard[] = [
  {
    id: 'hard_u1_antibiotics_toxins',
    unit: 'U1',
    tabLabelAr: 'U1 · المضادات والسموم',
    headerAr: 'FICHE U1 — خريطة فخاخ المضادات الحيوية والسموم (بكالوريا 2019–2026)',
    titleAr: 'كيف تصطاد مقرّ تأثير أي مضاد حيوي أو سم في 30 ثانية؟',
    keyPointsAr: [
      'إذا انخفض دمج اليوريدين المشع (U*) أو غاب الـ ARNm ← التثبيط على مستوى الاستنساخ (إنزيم ARN بوليميراز — مثال: الريفاميسين، ألفا-أمانيتين).',
      'إذا بقي الـ ARNm طبيعياً لكن غابت الأحماض الأمينية المرتبطة بالـ ARNt ← التثبيط على مستوى تنشيط الأحماض الأمينية (إنزيم التنشيط أو تغيّر بنية ARNt — مثال: السم MenT3).',
      'إذا تشكل ARNm وتنشطت الأحماض الأمينية لكن توقفت السلسلة الببتيدية ← التثبيط على مستوى الترجمة / الريبوزوم (الموقع A أو تحت الوحدة الصغرى/الكبرى — مثال: الستربتومايسين، التتراسيكلين).',
    ],
    fatalTrapAr:
      'لا تخلط أبداً بين «الاستنساخ» و«التضاعف»، وتذكّر أن A في ADN تقابلها U في ARNm (لا يوجد T في ARNm).',
  },
  {
    id: 'hard_u2_structure_mutations',
    unit: 'U2',
    tabLabelAr: 'U2 · البنية والطفرات',
    headerAr: 'FICHE U2 — خريطة فخاخ بنية البروتين (الروابط والطفرات)',
    titleAr: 'لماذا تؤدي طفرة واحدة إلى فقدان وظيفة البروتين؟',
    keyPointsAr: [
      'القاعدة التسلسلية في النص العلمي : طفرة على مستوى المورثة (ADN) ← تغيّر رامزة في الـ ARNm ← استبدال حمض أميني بآخر (أو ظهور رامزة توقف مبكرة UAA/UAG/UGA) ← تغيّر عدد/نوع/ترتيب الأحماض الأمينية ← عدم تشكل روابط كيميائية في مواضعها الصحيحة (شاردية مثل Glu- مع Lys+، هيدروجينية، كارهة للماء، جسور S-S) ← تغيّر البنية الفراغية ← فقدان التخصص الوظيفي.',
      'المثال الكلاسيكي (HbA ← HbS) : استبدال حمض الغلوتاميك (Glu) (حامضي/محب للماء) في الموضع 6 بـ الفالين (Val) (كاره للماء) يُغيّر البنية الفراغية للهيموغلوبين.',
      'فخ pH الوسط على الروابط الشاردية : تغيّر pH الوسط يُغيّر حالة تأيّن الجذور الجانبية (-COO- و -NH3+) فيُفكك الروابط الشاردية ويُغيّر البنية الفراغية.',
    ],
  },
  {
    id: 'hard_u3_active_site_temp',
    unit: 'U3',
    tabLabelAr: 'U3 · الموقع الفعال والحرارة',
    headerAr: 'FICHE U3 — فخ الموقع الفعال: موقع التثبيت مقابل موقع التحفيز',
    titleAr: 'هل كل طفرة في البروتين الإنزيمي تُفقده نشاطه؟',
    keyPointsAr: [
      'طفرة خارج الموقع الفعال (أحماض أمينية غير مؤثرة في البنية) : قد يبقى الموقع الفعال سليماً، فيحتفظ الإنزيم بنشاطه الطبيعي (فكرة متكررة في البكالوريا!).',
      'طفرة في «موقع التثبيت» : يمنع ارتباط الركيزة بالإنزيم ← لا يتشكل المعقد (ES) ← لا يحدث التفاعل.',
      'طفرة في «موقع التحفيز» : ترتبط الركيزة بالإنزيم ويتشكل المعقد (ES)، لكن لا تتحول الركيزة إلى ناتج (P) (ينعدم التحفيز).',
      'قاعدة الحرارة ONEC : المثلى الفيزيولوجية = 37°C (إلا إذا حدّد منحنى التمرين قيمة أخرى) · البرودة = تثبيط عكوس · الحرارة المرتفعة = تخريب غير عكوس.',
    ],
  },
];

// ============================================================================
// Pure scoring helpers (unit-tested via node:test)
// ============================================================================

export interface DeduceScoreResult {
  isCorrect: boolean;
  chosen: DeduceChoice;
  correctChoice: DeduceChoice;
  feedbackAr: string;
}

export function scoreDeduceChoice(
  challenge: DeduceChallenge,
  choiceId: DeduceChoice['id'],
): DeduceScoreResult {
  const chosen =
    challenge.choices.find((c) => c.id === choiceId) ?? challenge.choices[0];
  const correctChoice =
    challenge.choices.find((c) => c.isCorrect) ?? challenge.choices[0];

  return {
    isCorrect: chosen.isCorrect,
    chosen,
    correctChoice,
    feedbackAr: chosen.coachFeedbackAr,
  };
}

export interface ElectrophoresisScoreResult {
  isCorrect: boolean;
  chosen: ElectrophoresisOption;
  correctOption: ElectrophoresisOption;
  correctPole: ElectrophoresisPole;
  explanationAr: string;
}

export function scoreElectrophoresisAnswer(
  drill: ElectrophoresisDrillCase,
  optionId: ElectrophoresisOption['id'],
): ElectrophoresisScoreResult {
  const chosen =
    drill.options.find((o) => o.id === optionId) ?? drill.options[0];
  const correctOption =
    drill.options.find((o) => o.isCorrect) ?? drill.options[0];

  return {
    isCorrect: chosen.isCorrect,
    chosen,
    correctOption,
    correctPole: drill.correctPole,
    explanationAr: drill.onecExplanationAr,
  };
}
