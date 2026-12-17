// src/data/nationalProgramData.ts
// Official Algerian Ministry of National Education 3AS Sciences Expérimentales SVT Program
// Organized strictly by the 3 National Domains, 3 Trimesters (تدرج التعلمات), and BAC 5/7/8 pts blueprint.

import { UNIT_MAP, type UnitId } from '../lib/curriculumEngine.ts';

export type DomainId = 'd1' | 'd2' | 'd3';

export type ProgramChapterId =
  | 'u1'
  | 'u2'
  | 'u3'
  | 'u4'
  | 'u5'
  | 'd2-photo'
  | 'd2-resp'
  | 'd2-bilan'
  | 'd3-plates'
  | 'd3-earth'
  | 'd3-struct';

export type GeologyChapterId = 'd3-plates' | 'd3-earth' | 'd3-struct';

export interface OfficialActivity {
  num: string;
  titleAr: string;
  pageRef: string;
}

export interface BacExerciseBlueprint {
  exNumber: 1 | 2 | 3;
  points: 5 | 7 | 8;
  pct: number;
  durationAr: string;
  labelAr: string;
  roleAr: string;
  exampleForUnitAr: string;
}

export interface NationalDomain {
  id: DomainId;
  codeAr: string;
  titleAr: string;
  shortAr: string;
  trimesterAr: string;
  hours: number;
  weeksAr: string;
  accent: 'teal' | 'emerald' | 'amber';
  competenceAr: string;
  chapterIds: ProgramChapterId[];
}

export interface ProgramChapter {
  id: ProgramChapterId;
  domainId: DomainId;
  officialUnitNum: string;
  code: string;
  titleAr: string;
  shortAr: string;
  accent: 'teal' | 'blue' | 'amber' | 'violet' | 'rose' | 'emerald';
  hours: number;
  periodAr: string;
  textbookPages: string;
  /** Linked core UnitId for Taalam/BacPriorities/ScientificVisualStudio (null for Domain 3 geology) */
  linkedUnitId: UnitId | null;
  /** Linked Methodo drill ID for instant methodology practice */
  relatedDrillId: string;
  /** Optional default visual sub-modes so D2 Photosynthesis & Respiration jump straight to their exact plate */
  defaultSchemaSubMode?: string;
  defaultGraphSubMode?: string;
  /** Official Ministry inspector note (تدرج التعلمات ص 6 — what is actually examined vs textbook extras) */
  inspectorNoteAr?: string;
  /** Learning objectives from التدرج السنوي */
  learningObjectivesAr: string[];
  /** Official chapter activities with textbook page refs */
  activities: OfficialActivity[];
  /** 60s Gen-Z Darija synthesis */
  summaryDarija: string;
  /** 3-step official BAC mechanism chain */
  chainSteps: { title: string; detail: string }[];
  /** 3 keywords graders specifically look for in the rubric */
  keyTerms: { term: string; def: string }[];
  /** 1 fatal BAC exam trap */
  fatalTrapAr: string;
  /** Unit-specific BAC 5 / 7 / 8 pts exam blueprint */
  bacBlueprint: {
    ex1Ar: string;
    ex2Ar: string;
    ex3Ar: string;
  };
  /** Optional Geology BAC frequency note for Domain 3 */
  bacStatusBadgeAr?: string;
}

export const OFFICIAL_BAC_EXAM_STRUCTURE: ReadonlyArray<Omit<BacExerciseBlueprint, 'exampleForUnitAr'>> = [
  {
    exNumber: 1,
    points: 5,
    pct: 25,
    durationAr: '50 د',
    labelAr: 'التمرين 1 · استرجاع منظم',
    roleAr: 'تعليمتان: بيانات أو وثيقة + نص علمي مهيكل (مقدمة وإشكالية ← عرض منظم بكلمات مفتاحية ← خاتمة).',
  },
  {
    exNumber: 2,
    points: 7,
    pct: 35,
    durationAr: '1 سا 20 د',
    labelAr: 'التمرين 2 · استدالل علمي',
    roleAr: 'جزآن: استغلال وثائق (تحليل، مقارنة، تفسير، استنتاج) وربط المعطيات لحل مشكل علمي محدد.',
  },
  {
    exNumber: 3,
    points: 8,
    pct: 40,
    durationAr: '1 سا 50 د',
    labelAr: 'التمرين 3 · مسعى علمي كامل',
    roleAr: '3 أجزاء: طرح فرضيات جزيئية وجيهة ← استغلال وثائق والمصادقة ← مخطط وظيفي أو نص تركيبي.',
  },
];

export const NATIONAL_DOMAINS: ReadonlyArray<NationalDomain> = [
  {
    id: 'd1',
    codeAr: 'المجال 1',
    titleAr: 'التخصص الوظيفي للبروتينات',
    shortAr: 'البروتينات',
    trimesterAr: 'الفصل 1',
    hours: 50,
    weeksAr: '11 أسبوعاً',
    accent: 'teal',
    competenceAr:
      'يقدّم — بناءً على أسس علمية — إرشادات لمشكل اختلال وظيفي عضوي، بتجنيد المعارف المتعلقة بالاتصال على مستوى الجزيئات الحاملة للمعلومة.',
    chapterIds: ['u1', 'u2', 'u3', 'u4', 'u5'],
  },
  {
    id: 'd2',
    codeAr: 'المجال 2',
    titleAr: 'التحولات الطاقوية',
    shortAr: 'الطاقة الخلوية',
    trimesterAr: 'الفصل 2',
    hours: 32,
    weeksAr: '6.5 أسابيع',
    accent: 'emerald',
    competenceAr:
      'يقترح نموذجاً تفسيرياً لحركية الطاقة الخلوية على أساس المعارف المتعلقة بتحويل الطاقة على مستوى البنيات فوق الخلوية.',
    chapterIds: ['d2-photo', 'd2-resp', 'd2-bilan'],
  },
  {
    id: 'd3',
    codeAr: 'المجال 3',
    titleAr: 'التكتونية العامة (الجيولوجيا)',
    shortAr: 'التكتونية',
    trimesterAr: 'الفصل 3',
    hours: 25,
    weeksAr: '5 أسابيع',
    accent: 'amber',
    competenceAr:
      'يقترح نماذج تفسيرية للحركية الداخلية للأرض ولبنية القشرة الأرضية على أساس المعارف المتعلقة بالتكتونية العامة.',
    chapterIds: ['d3-plates', 'd3-earth', 'd3-struct'],
  },
];

export const PROGRAM_CHAPTERS: ReadonlyArray<ProgramChapter> = [
  // ================= DOMAIN 1: التخصص الوظيفي للبروتينات (50 سا · الفصل 1) =================
  {
    id: 'u1',
    domainId: 'd1',
    officialUnitNum: 'الوحدة 1',
    code: 'م1 · و1',
    titleAr: UNIT_MAP.u1.title_ar,
    shortAr: UNIT_MAP.u1.short_ar,
    accent: 'teal',
    hours: 8,
    periodAr: 'سبتمبر (أسبوعان)',
    textbookPages: 'ص 10 – 38',
    linkedUnitId: 'u1',
    relatedDrillId: UNIT_MAP.u1.related_drill_id,
    inspectorNoteAr:
      'تنبيه المفتشية (تدرج التعلمات ص 6): نضج الـ ARNm (الإنترونات/الإكزونات، ص 19) ورد في الكتاب ولم يرد كمورد أساسي ممتحن — ركّز على الاستنساخ، تنشيط الأحماض الأمينية، الترجمة، وتأثير المضادات الحيوية!',
    learningObjectivesAr: [
      'إظهار مقر تركيب البروتين ودور الـ ARNm كوسيط ناقل للمعلومة الوراثية.',
      'تحديد آليات الاستنساخ (ARN بوليميراز) والترجمة (الريبوزوم، ARNt، متعدد الريبوزوم (البوليزوم)).',
      'استنتاج تأثير المضادات الحيوية والطفرات على مراحل التعبير المورثي.',
    ],
    activities: [
      { num: '1', titleAr: 'تذكير بالمكتسبات', pageRef: 'ص 11' },
      { num: '2', titleAr: 'مقر تركيب البروتين (الوسم الإشعاعي و ARNm)', pageRef: 'ص 12–15' },
      { num: '3', titleAr: 'استنساخ المعلومات الوراثية الموجودة على مستوى ADN', pageRef: 'ص 16–19' },
      { num: '4', titleAr: 'الترجمة والشفرة الوراثية (نيرنبرغ و Anagene)', pageRef: 'ص 20–23' },
      { num: '5', titleAr: 'مراحل الترجمة وتنشيط الأحماض الأمينية', pageRef: 'ص 24–31' },
    ],
    summaryDarija: UNIT_MAP.u1.summary_darija,
    chainSteps: UNIT_MAP.u1.chain_steps,
    keyTerms: UNIT_MAP.u1.key_terms,
    fatalTrapAr: UNIT_MAP.u1.fatal_trap_ar,
    bacBlueprint: {
      ex1Ar: 'نص علمي مهيكل حول آلية تحويل المعلومة الوراثية من النواة إلى سلسلة بيبتيدية في الهيولى.',
      ex2Ar: 'مقارنة تتابع نكليوتيدات مورثة طافرة وعادية + استنتاج تأثير طفرة التوقف المبكر.',
      ex3Ar: 'مسعى علمي حول مضاد حيوي (مثل α-أمانيتين أو التتراسيكلين) يثبّط الاستنساخ أو الترجمة عند البكتيريا.',
    },
  },
  {
    id: 'u2',
    domainId: 'd1',
    officialUnitNum: 'الوحدة 2',
    code: 'م1 · و2',
    titleAr: UNIT_MAP.u2.title_ar,
    shortAr: UNIT_MAP.u2.short_ar,
    accent: 'blue',
    hours: 5,
    periodAr: 'أكتوبر (أسبوع واحد)',
    textbookPages: 'ص 39 – 56',
    linkedUnitId: 'u2',
    relatedDrillId: 'd_u2_phi',
    learningObjectivesAr: [
      'التمييز بين مستويات البنية الفراغية الأربع للبروتين والروابط المثبتة لكل مستوى.',
      'تفسير السلوك الأمفوتيري للأحماض الأمينية وتحديد الشحنة الإجمالية حسب pH الوسط و pHi.',
      'إثبات أن تتابع الأحماض الأمينية يحدّد البنية الفراغية المستقرة والوظيفة (تجربة أنفينسن).',
    ],
    activities: [
      { num: '1', titleAr: 'تمثيل البنية الفراغية للبروتين (برنامج Rastop)', pageRef: 'ص 40–41' },
      { num: '2', titleAr: 'مستويات البنية الفراغية للبروتينات', pageRef: 'ص 42–45' },
      { num: '3', titleAr: 'العلاقة بين بنية ووظيفة البروتين (الأحماض الأمينية وأنفيسن)', pageRef: 'ص 46–51' },
    ],
    summaryDarija: UNIT_MAP.u2.summary_darija,
    chainSteps: UNIT_MAP.u2.chain_steps,
    keyTerms: UNIT_MAP.u2.key_terms,
    fatalTrapAr: UNIT_MAP.u2.fatal_trap_ar,
    bacBlueprint: {
      ex1Ar: 'نص علمي يشرح العلاقة بين تتابع الأحماض الأمينية، نشأة الروابط (S-S، شاردية، هيدروجينية)، واستقرار البنية الوظيفية.',
      ex2Ar: 'تفسير نتائج الهجرة الكهربائية لببتيدات عند قيم pH مختلفة انطلاقاً من pHi.',
      ex3Ar: 'دمج الوحدة مع الطفرات: استبدال حمض أميني واحد يكسر رابطة فيغيّر البنية الفراغية ويفقد البروتين وظيفته.',
    },
  },
  {
    id: 'u3',
    domainId: 'd1',
    officialUnitNum: 'الوحدة 3',
    code: 'م1 · و3',
    titleAr: UNIT_MAP.u3.title_ar,
    shortAr: UNIT_MAP.u3.short_ar,
    accent: 'amber',
    hours: 5,
    periodAr: 'أكتوبر (أسبوع واحد)',
    textbookPages: 'ص 57 – 71',
    linkedUnitId: 'u3',
    relatedDrillId: UNIT_MAP.u3.related_drill_id,
    learningObjectivesAr: [
      'إبراز التخصص الوظيفي المزدوج للإنزيم (تجاه مادة التفاعل ونوع التفاعل) وقياس السرعة الابتدائية Vi بالتجريب المدعم بالحاسوب ExAO.',
      'تفسير تشكّل المعقد [ES] بالتكامل البنيوي المحفّز (موقع التثبيت وموقع التحفيز).',
      'تفسير تأثير درجة الحرارة (تخريب غير عكوس) والـ pH (تغيّر شحنة الجذور) والمثبطات التنافسية.',
    ],
    activities: [
      { num: '1', titleAr: 'مفهوم الإنزيم وأهميته', pageRef: 'ص 58–59' },
      { num: '2', titleAr: 'النشاط الإنزيمي وعلاقته ببنية الإنزيم (ExAO والتكامل المحفّز)', pageRef: 'ص 60–65' },
      { num: '3', titleAr: 'دراسة تأثير تغيرات درجة pH الوسط', pageRef: 'ص 66' },
      { num: '4', titleAr: 'دراسة تأثير تغيرات درجة الحرارة', pageRef: 'ص 67' },
    ],
    summaryDarija: UNIT_MAP.u3.summary_darija,
    chainSteps: UNIT_MAP.u3.chain_steps,
    keyTerms: UNIT_MAP.u3.key_terms,
    fatalTrapAr: UNIT_MAP.u3.fatal_trap_ar,
    bacBlueprint: {
      ex1Ar: 'نص علمي حول دور الموقع الفعال (تثبيت + تحفيز) في التخصص المزدوج للإنزيم وتأثره بالـ pH والحرارة.',
      ex2Ar: 'تحليل وتفسير منحنيات السرعة الابتدائية Vi بدلالة [S] (تفسير الثبات بتشبع المواقع الفعالة).',
      ex3Ar: 'مسعى علمي حول مثبط تنافسي أو دواء يرتبط بالموقع الفعال ويمنع تشكّل المعقد [ES].',
    },
  },
  {
    id: 'u4',
    domainId: 'd1',
    officialUnitNum: 'الوحدة 4',
    code: 'م1 · و4',
    titleAr: UNIT_MAP.u4.title_ar,
    shortAr: UNIT_MAP.u4.short_ar,
    accent: 'violet',
    hours: 18,
    periodAr: 'أكتوبر – نوفمبر (4 أسابيع)',
    textbookPages: 'ص 72 – 124',
    linkedUnitId: 'u4',
    relatedDrillId: 'd_u4_immune',
    inspectorNoteAr:
      'تنبيه المفتشية (تدرج التعلمات ص 6): بروتينات المتمم (ص 89–90) وردت في الكتاب المدرسي ولم ترد في المنهاج الرسمي الممتحن — ركّز على CMH، المعقد المناعي والبلعمة، LTc/البرفورين، التعاون عبر IL-2، وVIH!',
    learningObjectivesAr: [
      'التمييز بين مؤشرات الذات (CMH I / II ونظامي ABO و Rh) واللاذات.',
      'شرح آلية الرد الخلطي (الانتقاء النسيلي لـ LB، التمايز لبلاسموسيت، المعقد المناعي والبلعمة).',
      'شرح الرد الخلوي (التعرف المزدوج لـ LT8، LTc، إفراز البرفورين)، دور LT4/IL-2، وآلية استهداف VIH للـ LT4.',
    ],
    activities: [
      { num: '1', titleAr: 'تذكير بالمكتسبات', pageRef: 'ص 73–74' },
      { num: '2', titleAr: 'الذات واللاذات (الغشاء، CMH/HLA، ABO و Rh)', pageRef: 'ص 75–83' },
      { num: '3', titleAr: 'الجزيئات الدفاعية في الحالة الأولى (الأجسام المضادة)', pageRef: 'ص 84–85' },
      { num: '4', titleAr: 'المعقد المناعي والبلعمة', pageRef: 'ص 86–90' },
      { num: '5', titleAr: 'مصدر الأجسام المضادة (LB والانتقاء النسيلي)', pageRef: 'ص 91–95' },
      { num: '6', titleAr: 'العناصر الدفاعية في الحالة الثانية (المناعة الخلوية)', pageRef: 'ص 96–97' },
      { num: '7', titleAr: 'طرق تأثير اللمفاويات LTc (التعرف المزدوج والبرفورين)', pageRef: 'ص 96–97' },
      { num: '8', titleAr: 'مصدر اللمفاويات LTc (الانتقاء التيموسي)', pageRef: 'ص 98–100' },
      { num: '9', titleAr: 'تحفيز الخلايا LB و LT8 (غرفة ماربروك و IL-2)', pageRef: 'ص 101–102' },
      { num: '10', titleAr: 'اختيار نمط الاستجابة المناعية (CPA والإنترلوكينات)', pageRef: 'ص 103–105' },
      { num: '11', titleAr: 'سبب فقدان المناعة المكتسبة (VIH / SIDA)', pageRef: 'ص 106–108' },
    ],
    summaryDarija: UNIT_MAP.u4.summary_darija,
    chainSteps: UNIT_MAP.u4.chain_steps,
    keyTerms: UNIT_MAP.u4.key_terms,
    fatalTrapAr: UNIT_MAP.u4.fatal_trap_ar,
    bacBlueprint: {
      ex1Ar: 'نص علمي يوضح دور البروتينات الغشائية (BCR، TCR، CMH، CD4/CD8) والمفرزة (الأجسام المضادة، IL2، البرفورين) في إقصاء اللاذات.',
      ex2Ar: 'تحليل تجربة غرفة ماربروك أو تجارب نقل المصل/اللمفاويات لتحديد نوع الاستجابة والتعاون الخلوي.',
      ex3Ar: 'مسعى علمي حول علاج مناعي للسرطان، فيروس VIH، أو دواء يكبح تنشيط اللمفاويات.',
    },
  },
  {
    id: 'u5',
    domainId: 'd1',
    officialUnitNum: 'الوحدة 5',
    code: 'م1 · و5',
    titleAr: UNIT_MAP.u5.title_ar,
    shortAr: UNIT_MAP.u5.short_ar,
    accent: 'rose',
    hours: 15,
    periodAr: 'ديسمبر – جانفي (3 أسابيع)',
    textbookPages: 'ص 125 – 169',
    linkedUnitId: 'u5',
    relatedDrillId: 'd_u5_nerve',
    inspectorNoteAr:
      'تنبيه المفتشية (تدرج التعلمات ص 6): مبدأ عمل جهاز راسم الاهتزاز المهبطي غير ممتحن — ركّز على دور القنوات الفولطية والكيميائية (ACh/GABA)، مضخة Na⁺/K⁺، الإدماج العصبي، وتأثير السموم والمخدرات!',
    learningObjectivesAr: [
      'إبراز آلية النقل المشبكي (دخول Ca²⁺، تحرير المبلغ العصبي، القنوات المرتبطة بالكيمياء).',
      'تفسير كمون الراحة (قنوات التسرب + مضخة Na⁺/K⁺) وكمون العمل (القنوات الفولطية Na⁺ ثم K⁺).',
      'شرح الإدماج العصبي (تجميع فضائي وزمني لـ PPSE/PPSI) وتأثير المخدرات والسموم على مستوى المشابك.',
    ],
    activities: [
      { num: '1', titleAr: 'تذكير بالمكتسبات', pageRef: 'ص 126–127' },
      { num: '2', titleAr: 'النقل المشبكي (الكمون الغشائي و Patch-Clamp)', pageRef: 'ص 128–129' },
      { num: '3', titleAr: 'آلية النقل المشبكي (α-بنغاروتوكسين ومستقبل ACh)', pageRef: 'ص 130–133' },
      { num: '4', titleAr: 'كمون الراحة (قنوات التسرب ومضخة Na⁺/K⁺)', pageRef: 'ص 134–137' },
      { num: '5', titleAr: 'كمون العمل (TTX / TEA والقنوات الفولطية Ca²⁺/Na⁺/K⁺)', pageRef: 'ص 138–145' },
      { num: '6', titleAr: 'آلية الإدماج العصبي (PPSE / PPSI في SI)', pageRef: 'ص 146–151' },
      { num: '7', titleAr: 'تأثير المخدرات على مستوى المشابك (المورفين والأنكيفالين)', pageRef: 'ص 152–155' },
    ],
    summaryDarija: UNIT_MAP.u5.summary_darija,
    chainSteps: UNIT_MAP.u5.chain_steps,
    keyTerms: UNIT_MAP.u5.key_terms,
    fatalTrapAr: UNIT_MAP.u5.fatal_trap_ar,
    bacBlueprint: {
      ex1Ar: 'نص علمي حول دور البروتينات الغشائية (قنوات تسرب، مضخة، قنوات فولطية وكيميائية) في توليد ونقل الرسالة العصبية.',
      ex2Ar: 'تحليل تسجيلات PPSE و PPSI وتحديد نوع المشبك (منبّه بـ Na⁺ أو مثبّط بـ Cl⁻) وحصيلة الإدماج في القطعة الابتدائية SI.',
      ex3Ar: 'مسعى علمي حول سمّ (تتراودوتوكسين، ألفا-بنغاروتوكسين) أو مخدّر (مورفين/كوكايين) يؤثر على قناة محددة أو تفكيك المبلغ.',
    },
  },

  // ================= DOMAIN 2: التحولات الطاقوية (32 سا · الفصل 2) =================
  {
    id: 'd2-photo',
    domainId: 'd2',
    officialUnitNum: 'الوحدة 1',
    code: 'م2 · و1',
    titleAr: 'آليات تحويل الطاقة الضوئية إلى طاقة كيميائية كامنة (التركيب الضوئي)',
    shortAr: 'التركيب الضوئي',
    accent: 'emerald',
    hours: 15,
    periodAr: 'جانفي – فيفري (3 أسابيع)',
    textbookPages: 'ص 172 – 202',
    linkedUnitId: 'u6',
    relatedDrillId: 'd_d2_photo',
    defaultSchemaSubMode: 'chloroplast',
    defaultGraphSubMode: 'spectrum',
    learningObjectivesAr: [
      'وصف ما فوق بنية الصانعة الخضراء وتحديد مقر كل من المرحلة الكيموضوئية (التيلاكويد) والكيموحيوية (الحشوة).',
      'شرح تفاعلات المرحلة الكيموضوئية: أكسدة الماء، انتقال الإلكترونات (PSII → PSI)، وتدرّج H⁺ لإنتاج ATP و NADPH,H⁺.',
      'تفسير حلقة كالفن (تثبيت CO₂ على RuDP بإنزيم RuBisCO إلى APG ثم سكريات) والازدواجية بين المرحلتين.',
    ],
    activities: [
      { num: '1', titleAr: 'تذكير بالمكتسبات', pageRef: 'ص 173–174' },
      { num: '2', titleAr: 'مقر عملية التركيب الضوئي — ما فوق بنية الصانعة الخضراء', pageRef: 'ص 175–177' },
      { num: '3', titleAr: 'تفاعلات المرحلة الكيموضوئية (هيل، PSII/PSI، جاغندورف)', pageRef: 'ص 178–189' },
      { num: '4', titleAr: 'تفاعلات المرحلة الكيموحيوية (تجربة وحلقة كالفن)', pageRef: 'ص 190–194' },
    ],
    summaryDarija:
      'التركيب الضوئي في الصانعة الخضراء فيه مرحلتين متكاملتين: في التيلاكويد (الضوء) يتأكسد الماء (يعطي O₂) وتنتج الطاقة (ATP و NADPH,H⁺)، وفي الحشوة (حلقة كالفن) تتثبت CO₂ على RuDP بفضل RuBisCO وتتحول إلى غلوكوز!',
    chainSteps: [
      {
        title: '1. المرحلة الكيموضوئية (غشاء التيلاكويد)',
        detail:
          'امتصاص الفوتونات (أحمر + أزرق) ← تحلل ضوئي للماء وتحرير O₂ ← انتقال الإلكترونات وتراكم H⁺ في التجويف ← فسفرة ضوئية عبر الكرية المذنبة لإنتاج ATP وإرجاع NADP⁺ إلى NADPH,H⁺.',
      },
      {
        title: '2. المرحلة الكيموحيوية (الحشوة / حلقة كالفن)',
        detail:
          'تثبيت CO₂ على RuDP بإنزيم RuBisCO ← تشكل APG ← إرجاع APG باستعمال ATP و NADPH,H⁺ ← تجديد RuDP وتركيب السكريات العضوية (طاقة كيميائية كامنة).',
      },
      {
        title: '3. التكامل بين المرحلتين (الازدواجية)',
        detail:
          'الكيموضوئية تزوّد كالفن بـ ATP و NADPH,H⁺، والكيموحيوية تجدّد ADP+Pi و NADP⁺؛ توقف إحداهما يوقف الأخرى فوراً.',
      },
    ],
    keyTerms: [
      { term: 'التيلاكويد والكرية المذنبة', def: 'مقر المرحلة الكيموضوئية وتدفق البروتونات H⁺ لإنتاج ATP.' },
      { term: 'إنزيم RuBisCO و RuDP / APG', def: 'يثبّت CO₂ على RuDP في الحشوة لتشكيل جزيئتي APG (أول مركّب ثابت).' },
      { term: 'الازدواجية الكيموضوئية–الكيموحيوية', def: 'تبادل مستمر لـ ATP/NADPH,H⁺ مقابل ADP+Pi/NADP⁺ بين التيلاكويد والحشوة.' },
    ],
    fatalTrapAr:
      'أكبر فخ في الباك: الظن أن O₂ المطروح مصدره CO₂! لا — بتجربة روبن وكامن (¹⁸O)، مصدر O₂ المطروح هو أكسدة الماء H₂O في التيلاكويد فقط!',
    bacBlueprint: {
      ex1Ar: 'نص علمي حول آلية تحويل الطاقة الضوئية إلى طاقة كيميائية كامنة على مستوى الصانعة الخضراء وتكامل المرحلتين.',
      ex2Ar: 'تحليل منحنيات كالفن (تغيّر تركيز RuDP و APG عند حجب الضوء أو قطع CO₂) واستنتاج التتابع الزمني للتفاعلات.',
      ex3Ar: 'مسعى علمي حول مبيد أعشاب (مثل DCMU أو باراكوات) يعرقل انتقال الإلكترونات بين PSII و PSI ويوقف تركيب المادة العضوية.',
    },
  },
  {
    id: 'd2-resp',
    domainId: 'd2',
    officialUnitNum: 'الوحدة 2',
    code: 'م2 · و2',
    titleAr: 'آليات تحويل الطاقة الكيميائية الكامنة في الجزيئات العضوية إلى ATP (التنفس والتخمر)',
    shortAr: 'التنفس والتخمر',
    accent: 'teal',
    hours: 15,
    periodAr: 'فيفري – مارس (3 أسابيع)',
    textbookPages: 'ص 203 – 224',
    linkedUnitId: 'u6',
    relatedDrillId: 'd_d2_resp',
    defaultSchemaSubMode: 'atp38',
    defaultGraphSubMode: 'fermentation',
    learningObjectivesAr: [
      'وصف ما فوق بنية الميتوكوندري وربطها بمراحل الأكسدة التنفسية (التحلل السكري، حلقة كريبس، الفسفرة التأكسدية).',
      'حساب ومقارنة المردود الطاقوي للتنفس (هدم كلي · 38 ATP) والتخمر الكحولي (هدم جزئي · 2 ATP + إيثانول).',
      'تفسير دور الأكسجين كمستقبل أخير للإلكترونات وتدرّج البروتونات H⁺ في الفسفرة التأكسدية (ميتشل وراكر).',
    ],
    activities: [
      { num: '1', titleAr: 'تذكير بالمكتسبات', pageRef: 'ص 204' },
      { num: '2', titleAr: 'مقر الأكسدة التنفسية (ما فوق بنية الميتوكوندري)', pageRef: 'ص 205–207' },
      { num: '3', titleAr: 'التحلل السكري (غلوكوز ← 2 بيروفيك + 2 ATP)', pageRef: 'ص 208–210' },
      { num: '4', titleAr: 'مراحل تفكك حمض البيروفيك (حلقة كريبس)', pageRef: 'ص 211–212' },
      { num: '5', titleAr: 'الفسفرة التأكسدية (السلسلة التنفسية و 38 ATP)', pageRef: 'ص 213–215' },
      { num: '6', titleAr: 'آليات تحويل الطاقة في وسط لا هوائي (التخمر · 2 ATP)', pageRef: 'ص 216–218' },
    ],
    summaryDarija:
      'الخلية تهدم الغلوكوز باش تجيب الـ ATP: في وجود O₂ (التنفس) تكمل الهدم داخل الميتوكوندري (حلقة كريبس + السلسلة التنفسية) وتعطي 38 ATP؛ وفي غياب O₂ (التخمر) تحبس في الهيولى وتعطي 2 ATP برك مع بقاء طاقة مخزنة في الإيثانول!',
    chainSteps: [
      {
        title: '1. التحلل السكري في الهيولى (مشترك)',
        detail:
          'أكسدة جزئية للغلوكوز إلى 2 حمض البيروفيك مع إنتاج 2 ATP و 2 NADH,H⁺ في غياب أو وجود O₂.',
      },
      {
        title: '2. حلقة كريبس + الفسفرة التأكسدية (الميتوكوندري · O₂)',
        detail:
          'هدم كلي للبيروفيك في المادة الأساسية (طرح CO₂ وإنتاج نواقل مرجعة) ← أكسدة النواقل عبر السلسلة التنفسية في الغشاء الداخلي (O₂ مستقبل أخير) ← تدفق H⁺ عبر ATP سانتاز وإنتاج 38 ATP.',
      },
      {
        title: '3. التخمر الكحولي (الهيولى · غياب O₂)',
        detail:
          'إرجاع البيروفيك إلى إيثانول + CO₂ مع تجديد NAD⁺ ليدوم التحلل السكري، بمردود ضعيف (2 ATP) لأن معظم الطاقة تبقى كامنة في الإيثانول.',
      },
    ],
    keyTerms: [
      { term: 'السلسلة التنفسية والفسفرة التأكسدية', def: 'أكسدة NADH,H⁺ و FADH₂ في الأعراف مع O₂ كمستقبل أخير لتوليد تدرج H⁺ وإنتاج 34 ATP.' },
      { term: 'هدم كلي (38 ATP) مقابل هدم جزئي (2 ATP)', def: 'الفرق الأساسي بين التنفس الهوائي والتخمر اللاهوائي في المردود الطاقوي.' },
      { term: 'التحلل السكري وحمض البيروفيك', def: 'المرحلة الهيولية المشتركة التي تحول الغلوكوز إلى 2 بيروفيك، وهو الركيزة الفعلية للميتوكوندري.' },
    ],
    fatalTrapAr:
      'خطأ شائع في الباك: القول إن التخمر يحدث في الميتوكوندري أو أن الغلوكوز يدخل مباشرة للميتوكوندري! التخمر يحدث كلياً في الهيولى الأساسية بدون O₂، والميتوكوندري تستعمل حمض البيروفيك فقط.',
    bacBlueprint: {
      ex1Ar: 'نص علمي يقارن بين آليتي هدم الغلوكوز في الوسط الهوائي (التنفس) واللاهوائي (التخمر) ومردودهما الطاقوي.',
      ex2Ar: 'تحليل منحنيات ExAO (O₂، CO₂، الإيثانول، والـ ATP) لمعلق خميرة أو ميتوكوندريات معزولة مع البيروفيك والغلوكوز.',
      ex3Ar: 'مسعى علمي حول مادة سامة (سيانور، أوليغوميسين، أو DNP) توقف السلسلة التنفسية أو تفسخ الفسفرة التأكسدية.',
    },
  },
  {
    id: 'd2-bilan',
    domainId: 'd2',
    officialUnitNum: 'الوحدة 3',
    code: 'م2 · و3',
    titleAr: 'تحويل الطاقة على المستوى ما فوق البنية الخلوية (حوصلة الطاقة)',
    shortAr: 'حوصلة الطاقة الخلوية',
    accent: 'emerald',
    hours: 2,
    periodAr: 'مارس (نصف أسبوع · بعد فروض ف2)',
    textbookPages: 'ص 225 – 231',
    linkedUnitId: 'u6',
    relatedDrillId: 'd_d2_resp',
    defaultSchemaSubMode: 'atp38',
    defaultGraphSubMode: 'fermentation',
    inspectorNoteAr:
      'توجيه التدرج السنوي: الوحدة 3 مخصصة لبناء مخطط تحصيلي للتحولات الطاقوية على المستوى الخلوي فقط (الصانعة ↔ الميتوكوندري + بنية ومجالات استعمال ATP).',
    learningObjectivesAr: [
      'بناء مخطط تحصيلي شامل للتحولات الطاقوية في الخلية النباتية اليخضورية (نهاراً وليلاً) والخلية الحيوانية.',
      'تحديد التركيب الكيميائي لجزيئة الـ ATP وتفسير دورها كوسيط طاقوي عكوس (ATP ⇌ ADP + Pi + E).',
      'حصر المجالات الحيوية الأربعة المستهلكة للـ ATP: التركيب الحيوي، النقل الفعال، الحركة، وتوليد الحرارة.',
    ],
    activities: [
      { num: '1', titleAr: 'التحولات الطاقوية على المستوى الخلوي (بنية واستعمالات ATP)', pageRef: 'ص 226–228' },
    ],
    summaryDarija:
      'الخلية النباتية في النهار فيها محركين متكاملين: الصانعة تخزّن طاقة الشمس في الغلوكوز، والميتوكوندري تصرف الغلوكوز إلى ATP! وفي الليل (أو عند الخلية الحيوانية) يخدم التنفس والتخمر فقط، والـ ATP هي العملة الوحيدة اللي تموّل التركيب الحيوي، النقل الفعال، والحركة!',
    chainSteps: [
      {
        title: '1. الخلية اليخضورية نهاراً مقابل ليلاً',
        detail:
          'في الضوء تعمل الصانعة الخضراء (تخزين الطاقة الضوئية في الغلوكوز) والميتوكوندري معاً؛ وفي الظلام يستمر التنفس الخلوي فقط (استهلاك O₂ وطرح CO₂).',
      },
      {
        title: '2. الخلية الحيوانية وعضية الميتوكوندري',
        detail:
          'لغياب الصانعات الخضراء، تعتمد الخلية الحيوانية على هدم المغذيات العضوية (التنفس الهوائي أو التخمر اللبني) لتجديد رصيدها من ATP.',
      },
      {
        title: '3. جزيئة ATP ومجالات استعمالها الأربعة',
        detail:
          'إماهة الرابطة الأخيرة للـ ATP (أدينين + ريبوز + 3 فوسفات) تحرّر طاقة تُستثمر في التركيب الحيوي (البروتينات)، النقل الفعال (مضخة Na⁺/K⁺)، الحركة العضلية، وتوليد الحرارة.',
      },
    ],
    keyTerms: [
      { term: 'جزيئة ATP (أدينوزين ثلاثي الفوسفات)', def: 'الوسيط الطاقوي المشترك بين تفاعلات الهدم المنتجة للطاقة وتفاعلات البناء المستهلكة لها.' },
      { term: 'نقطة التعويض الضوئية', def: 'شدة الإضاءة التي يتساوى عندها التنفس مع التركيب الضوئي فينعدم التبادل الغازي الصافي.' },
      { term: 'التكامل البنيوي الصانعة–الميتوكوندري', def: 'دورة تبادل مستمر بين نواتج التركيب الضوئي (غلوكوز + O₂) ونواتج التنفس (CO₂ + H₂O).' },
    ],
    fatalTrapAr:
      'فخ كلاسيكي في الباك: الاعتقاد أن النبات يتوقف عن التنفس نهاراً! بتجربة ¹⁸O₂ في الكلوريلا (تمرين 2 ص 230)، النبات يتنفس ليلاً ونهاراً، لكن شدة التركيب الضوئي نهاراً تفوق شدة التنفس.',
    bacBlueprint: {
      ex1Ar: 'إنجاز مخطط تحصيلي وظيفي يربط التحولات الطاقوية بين الصانعة الخضراء والميتوكوندري واستعمالات الـ ATP في الخلية.',
      ex2Ar: 'تحليل تجربة النظائر ¹⁸O₂/¹⁶O₂ أو نقطة التعويض الضوئية لإثبات استمرار التنفس الخلوي في الضوء.',
      ex3Ar: 'دمج المجالين 1 و 2: تفسير توقف مضخة Na⁺/K⁺ عند إضافة مثبط التنفس DNP واستعادتها عند حقن ATP مباشرة.',
    },
  },

  // ================= DOMAIN 3: التكتونية العامة — الجيولوجيا (25 سا · الفصل 3) =================
  {
    id: 'd3-plates',
    domainId: 'd3',
    officialUnitNum: 'الوحدة 1',
    code: 'م3 · و1',
    titleAr: 'النشاط التكتوني للصفائح',
    shortAr: 'نشاط الصفائح',
    accent: 'amber',
    hours: 10,
    periodAr: 'أفريل (أسبوعان)',
    textbookPages: 'ص 235 – 256',
    linkedUnitId: null,
    relatedDrillId: 'd_d3_plates',
    bacStatusBadgeAr: 'الفصل 3 · المجال الجيولوجي الرسمي',
    learningObjectivesAr: [
      'تحديد حدود الصفائح التكتونية انطلاقاً من التوزع العالمي للزلازل والبراكين.',
      'تقديم شواهد حركات التباعد (الاختلالات المغناطيسية المتناظرة وأعمار الرسوبيات) والتقارب (مستوى بينيوف).',
      'تفسير محرّك حركة الصفائح بتيارات الحمل الحراري الناتجة عن تفكك العناصر المشعة في البرنس.',
    ],
    activities: [
      { num: '1', titleAr: 'تحديد الصفائح التكتونية (الزلازل والبراكين)', pageRef: 'ص 236–237' },
      { num: '2', titleAr: 'حركات الصفائح التكتونية (المغناطيسية، الحفر، وبينيوف)', pageRef: 'ص 238–245' },
      { num: '3', titleAr: 'الطاقة الداخلية للكرة الأرضية وتيارات الحمل الحراري', pageRef: 'ص 246–250' },
    ],
    summaryDarija:
      'القشرة الأرضية + الجزء العلوي الصلب من البرنس (الليتوسفير) مقسّم إلى 12 صفيحة تتحرك فوق الأستينوسفير اللدن: تتباعد عند الظهرات (بناء قشرة محيطية جديدة بتناظر مغناطيسي) وتتقارب عند الخنادق (غوص وفق مستوى بينيوف)، والمحرك هو تيارات الحمل الحراري من تفكك العناصر المشعة!',
    chainSteps: [
      {
        title: '1. حدود الصفائح الليتوسفيرية',
        detail:
          'تتطابق حدود الصفائح مع الأحزمة الزلزالية والبركانية النشطة (ظهرات محيطية، خنادق الغوص، سلاسل التصادم والفوالق المحوّلة).',
      },
      {
        title: '2. شواهد التباعد والتقارب (GPS والمغناطيسية)',
        detail:
          'التباعد يثبته تناظر الأشرطة المغناطيسية وتزايد عمر وسُمك الرسوبيات كلما ابتعدنا عن محور الظهرة؛ والتقارب يثبته توزع بؤر الزلازل المائل (مستوى بينيوف حتى 600 كم).',
      },
      {
        title: '3. المحرّك: الطاقة الداخلية وتيارات الحمل',
        detail:
          'تفكّك العناصر المشعة (اليورانيوم U، الثوريوم Th، البوتاسيوم K) في البرنس يولّد حرارة تحرّك تيارات حمل صاعدة (تحت الظهرات) ونازلة (في مناطق الغوص).',
      },
    ],
    keyTerms: [
      { term: 'الصفيحة التكتونية (الليتوسفير)', def: 'قطعة صلبة من القشرة + البرنس الليتوسفيري تطفو وتتحرك فوق الأستينوسفير اللدن.' },
      { term: 'الاختلالات المغناطيسية المتناظرة', def: 'أشرطة موجبة وسالبة متناظرة على جانبي الظهرة تثبت اتساع قاع المحيط.' },
      { term: 'مستوى بينيوف وتيارات الحمل', def: 'بؤر زلزالية متزايدة العمق تثبت الغوص، وتحركها تيارات الحمل الحراري للبرنس.' },
    ],
    fatalTrapAr:
      'فخ الجيولوجيا الشهير: الخلط بين «القارة» و«الصفيحة التكتونية»! الصفيحة قد تكون محيطية صرفة (صفيحة نازكا/الهادي) أو مختلطة قارية–محيطية (الصفيحة الإفريقية).',
    bacBlueprint: {
      ex1Ar: 'نص علمي يشرح أدلة حركية الصفائح التكتونية (التباعد والتقارب) ومصدر الطاقة المحركة لها.',
      ex2Ar: 'حساب سرعة اتساع قاع المحيط انطلاقاً من المسافة عن محور الظهرة وعمر الشريط المغناطيسي أو الرسوبيات.',
      ex3Ar: 'استغلال خرائط GPS ومستوى بينيوف لتفسير انغلاق محيط قديم وتقارب صفيحتين.',
    },
  },
  {
    id: 'd3-earth',
    domainId: 'd3',
    officialUnitNum: 'الوحدة 2',
    code: 'م3 · و2',
    titleAr: 'بنية الكرة الأرضية',
    shortAr: 'بنية الأرض',
    accent: 'blue',
    hours: 2,
    periodAr: 'ماي (تثبيت ونمذجة)',
    textbookPages: 'ص 257 – 284',
    linkedUnitId: null,
    relatedDrillId: 'd_d3_earth',
    bacStatusBadgeAr: 'الفصل 3 · الموجات P/S والانقطاعات',
    learningObjectivesAr: [
      'تفسير منحنيات سرعة الموجات الزلزالية P و S لتحديد الحالة الفيزيائية لطبقات الأرض والانقطاعات الثلاثة.',
      'التمييز الكيميائي بين القشرة القارية (غرانيت Sial)، القشرة المحيطية (بازلت/غابرو Sima)، البرنس (بيريدوتيت)، والنواة (Fe–Ni).',
      'التفريق بدقة بين الليتوسفير (صلب وقاسٍ) والأستينوسفير (صلب مرن/لدن يبدأ عند منطقة السرعة المنخفضة LVZ).',
    ],
    activities: [
      { num: '1', titleAr: 'الموجات الزلزالية (زلزال بومرداس 2003 و LVZ)', pageRef: 'ص 258–263' },
      { num: '2', titleAr: 'التركيب الكيميائي لصخور القشرة والبرنس (خريطة الجزائر)', pageRef: 'ص 264–271' },
      { num: '3', titleAr: 'نمذجة البنية الداخلية (منطقة الظل، الانقطاعات، والنيازك)', pageRef: 'ص 272–276' },
    ],
    summaryDarija:
      'عرفنا داخل الأرض بالموجات الزلزالية: الموجة P تمشي في الصلب والسائل، بصح الموجة S تمشي في الصلب برك! كي تختفي S فجأة عند عمق 2900 كم (انقطاع غوتنبرغ)، نفهمو بلي النواة الخارجية سائلة، وكي ترجع السرعة عند 5100 كم (ليمان) النواة الداخلية صلبة!',
    chainSteps: [
      {
        title: '1. انقطاع موهو (7–30 كم) ومنطقة LVZ (100–250 كم)',
        detail:
          'موهو يفصل القشرة (غرانيت قاري أو بازلت محيطي) عن البرنس البيريدوتيتي؛ وتباطؤ P و S في LVZ يحدّد الانتقال من الليتوسفير الصلب القاسي إلى الأستينوسفير الصلب المرن.',
      },
      {
        title: '2. انقطاع غوتنبرغ (2900 كم)',
        detail:
          'انخفاض حاد لسرعة P واختفاء تام للموجات S ← انتقال من البرنس الصلب (بيريدوتيت) إلى النواة الخارجية السائلة (حديد ونيكل Fe–Ni) وهو سبب منطقة الظل الزلزالي (103°–143°).',
      },
      {
        title: '3. انقطاع ليمان (5100 كم حتى 6370 كم)',
        detail:
          'ارتفاع مفاجئ لسرعة الموجات P ← انتقال من النواة الخارجية السائلة إلى النواة الداخلية (البذرة) الصلبة تحت ضغط هائل.',
      },
    ],
    keyTerms: [
      { term: 'موهو · غوتنبرغ · ليمان', def: 'الانقطاعات الثلاثة عند أعماق 7–30 كم، 2900 كم، و5100 كم الفاصلة بين الأغلفة.' },
      { term: 'اختفاء الموجات S عند 2900 كم', def: 'الدليل القاطع على أن النواة الخارجية سائلة لأن S لا تنتشر في السوائل.' },
      { term: 'الأستينوسفير ومنطقة LVZ', def: 'طبقة صلبة مرنة/لدنة (ليست سائلة!) تبطئ الموجات وتسمح بحركة الصفائح فوقها.' },
    ],
    fatalTrapAr:
      'أخطر فخ في الجيولوجيا: كتابة أن «الأستينوسفير سائل»! خطأ قاتل في التصحيح: الأستينوسفير صلب مرن/لدن (تمرّ فيه الموجات S ببطء)، بينما النواة الخارجية فقط هي السائلة!',
    bacBlueprint: {
      ex1Ar: 'نص علمي مهيكل يوضح كيف سمحت دراسة الموجات الزلزالية P و S بوضع نموذج للتركيب الداخلي للكرة الأرضية.',
      ex2Ar: 'تحليل منحنى تغير سرعة الموجات P و S بدلالة العمق (0 إلى 6370 كم) واستنتاج أعماق الانقطاعات والحالة الفيزيائية.',
      ex3Ar: 'المقارنة بين القشرة القارية والمحيطية (السمك، الكثافة، الصخور) وتفسير عمق انقطاع موهو تحت السلاسل الجبلية.',
    },
  },
  {
    id: 'd3-struct',
    domainId: 'd3',
    officialUnitNum: 'الوحدة 3',
    code: 'م3 · و3',
    titleAr: 'البنيات الجيولوجية المرتبطة بالتكتونية (الظهرات، الغوص، التصادم)',
    shortAr: 'الظهرات والغوص',
    accent: 'rose',
    hours: 13,
    periodAr: 'ماي (3 أسابيع)',
    textbookPages: 'ص 285 – 333',
    linkedUnitId: null,
    relatedDrillId: 'd_d3_struct',
    bacStatusBadgeAr: 'الفصل 3 · الماغماتية والأوفيوليت',
    learningObjectivesAr: [
      'تفسير الماغماتية البازلتية في الظهرات بالانصهار الجزئي للبيريدوتيت نتيجة انخفاض الضغط عند 1300°C.',
      'تفسير التحوّل في مناطق الغوص (شيست أخضر ← أزرق ← إكلوجيت) وتحرير الماء لإماهة البرنس وتشكيل ماغما أنديزيتية.',
      'تحديد شواهد التصادم القاري (الطيات، الفوالق العكسية، ومركب الأوفيوليت بتاكسنة جيجل كشاهد على محيط قديم).',
    ],
    activities: [
      { num: '1', titleAr: 'الظواهر المرتبطة بالبناء (الظهرات وإيسلندا)', pageRef: 'ص 286–287' },
      { num: '2', titleAr: 'المغماتية وتشكل اللوح المحيطي (فالق فيمّا)', pageRef: 'ص 288–291' },
      { num: '3', titleAr: 'تشكل الصخور المميزة للظهرة (البازلت والغابرو والخسف الإفريقي)', pageRef: 'ص 292–299' },
      { num: '4', titleAr: 'الظواهر المرتبطة بالغوص (الأنديز وأقواس الجزر)', pageRef: 'ص 300–304' },
      { num: '5', titleAr: 'اختفاء اللوح المحيطي (الأنديزيت والتحول HP-BT)', pageRef: 'ص 305–313' },
      { num: '6', titleAr: 'التضاريس الناجمة عن التصادم (سلسلة المغاربيات والقبائل)', pageRef: 'ص 314–316' },
      { num: '7', titleAr: 'شواهد التقلص (الطيات، الفوالق العكسية، والميغماتيت)', pageRef: 'ص 317–320' },
      { num: '8', titleAr: 'شواهد محيط قديم (أوفيوليت تاكسنة بجيجل)', pageRef: 'ص 321–323' },
    ],
    summaryDarija:
      'فرّق مليح بين 3 مناطق: في الظهرة البيريدوتيت ينصهر جزئياً بتخفيف الضغط ويعطي بازلت وغابرو؛ في الغوص الصفيحة المحيطية تتحول وتطلق الماء (شيست أزرق ← إكلوجيت) فيُمَيِّه البرنس وينتج ماغما أنديزيتية انفجارية؛ وفي التصادم تطلع قطعة محيط فوق القارة نسميوها الأوفيوليت!',
    chainSteps: [
      {
        title: '1. مناطق البناء (الظهرات المحيطية)',
        detail:
          'صعود الأستينوسفير يخفض الضغط عند حرارة ~1300°C ← انصهار جزئي للبيريدوتيت ← ماغما بازلتية تتبرد سريعاً في السطح (بازلت وسائدي بنية ميكروليتية) وبطيئاً في العمق (غابرو بنية حبيبية).',
      },
      {
        title: '2. مناطق الغوص (التحوّل HP/BT والماغما الأنديزيتية)',
        detail:
          'غوص القشرة المحيطية ← زيادة الضغط مع حرارة منخفضة ← تحوّل الغابرو (شيست أخضر ← شيست أزرق بالغلوكوفان ← إكلوجيت بالجادييت والغرونا) مع تحرير الماء H₂O ← إماهة بيريدوتيت الصفيحة الطافية وانصهاره الجزئي ← أنديزيت وغرانوديوريت.',
      },
      {
        title: '3. مناطق التصادم القاري (الأوفيوليت والتشوهات)',
        detail:
          'انغلاق المحيط وتصادم صفيحتين قاريتين ← تشوهات تكتونية (طيات، فوالق عكسية، صخور مغتربة) ووجود معقد الأوفيوليت (بيريدوتيت + غابرو + بازلت وسائدي + رسوبيات بحرية) في قمم الجبال كشاهد على محيط قديم.',
      },
    ],
    keyTerms: [
      { term: 'انصهار البيريدوتيت المميه (الغوص)', def: 'تحرّر الماء من الصفيحة الغائصة يخفض درجة انصهار البيريدوتيت فينتج ماغما أنديزيتية.' },
      { term: 'سحنة الشيست الأزرق والإكلوجيت', def: 'صخور متحوّلة بضغط عالٍ وحرارة منخفضة (HP/BT) مميزة لمناطق الغوص.' },
      { term: 'معقّد الأوفيوليت', def: 'بقايا ليتوسفير محيطي مدفوع فوق قارة، يثبت اختفاء محيط قديم قبل التصادم.' },
    ],
    fatalTrapAr:
      'لا تخلط أبداً بين سبب الانصهار! في الظهرة: الانصهار سببه انخفاض الضغط (تخفيف الضغط)؛ أما في الغوص: سببه إماهة البيريدوتيت بالماء المحرّر من تحوّل الصفيحة الغائصة!',
    bacBlueprint: {
      ex1Ar: 'نص علمي يقارن بين أصل الماغما في مناطق البناء (الظهرات) ومناطق الغوص (البركانية الأنديزيتية).',
      ex2Ar: 'تحليل مخطط الضغط/الحرارة (P–T) لتحديد سحنات التحوّل (شيست أخضر، أزرق، إكلوجيت) وشروط انصهار البيريدوتيت الجاف والمميه.',
      ex3Ar: 'استغلال مقطع جيولوجي لجبل تصادمي يحتوي على الأوفيوليت لإعادة بناء التاريخ الجيولوجي للمنطقة (اتساع ← غوص ← تصادم).',
    },
  },
];

export const CHAPTER_MAP: Record<ProgramChapterId, ProgramChapter> = PROGRAM_CHAPTERS.reduce(
  (acc, ch) => {
    acc[ch.id] = ch;
    return acc;
  },
  {} as Record<ProgramChapterId, ProgramChapter>,
);

export const DOMAIN_MAP: Record<DomainId, NationalDomain> = NATIONAL_DOMAINS.reduce(
  (acc, dom) => {
    acc[dom.id] = dom;
    return acc;
  },
  {} as Record<DomainId, NationalDomain>,
);

export function getChaptersByDomain(domainId: DomainId): ProgramChapter[] {
  const domain = DOMAIN_MAP[domainId];
  return domain.chapterIds.map((id) => CHAPTER_MAP[id]);
}

export function getProgramChapter(chapterId: ProgramChapterId): ProgramChapter {
  return CHAPTER_MAP[chapterId];
}

export function getTotalProgramHours(): number {
  return NATIONAL_DOMAINS.reduce((sum, d) => sum + d.hours, 0);
}

export function getUnitExamBlueprints(chapterId: ProgramChapterId): BacExerciseBlueprint[] {
  const ch = CHAPTER_MAP[chapterId];
  const mapExample: Record<1 | 2 | 3, string> = {
    1: ch.bacBlueprint.ex1Ar,
    2: ch.bacBlueprint.ex2Ar,
    3: ch.bacBlueprint.ex3Ar,
  };
  return OFFICIAL_BAC_EXAM_STRUCTURE.map((base) => ({
    ...base,
    exampleForUnitAr: mapExample[base.exNumber],
  }));
}

export function isGeologyChapter(chapterId: ProgramChapterId): chapterId is GeologyChapterId {
  return chapterId === 'd3-plates' || chapterId === 'd3-earth' || chapterId === 'd3-struct';
}
