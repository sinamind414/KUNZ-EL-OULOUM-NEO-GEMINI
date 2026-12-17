// src/lib/subjectChoiceSimulatorEngine.ts
// Pure engine for Vague 3: Simulateur Jour J "كيف تختار موضوع الباك؟ (الموضوع 1 مقابل الموضوع 2)" (3 minutes)
// Covers:
// - 4 realistic Algerian BAC SVT exam pairs (Ex.1 5 pts, Ex.2 7 pts, Ex.3 8 pts)
// - Weighted decision scoring enforcing the ONEC golden rule (Ex.3 = 8 pts / 40% priority)
// - Anti-switch mid-exam rule
// - Official 4h30 time allocation (270 min)
// - Interactive Jour J material checklist (persisted)
// - Viral Instagram caption generator

import { readEncryptedStorage, writeEncryptedStorage } from './secureLocalStorage';

export interface BacExamExerciseSummary {
  exerciseNumber: 1 | 2 | 3;
  points: 5 | 7 | 8;
  domainAr: string;
  topicTitleAr: string;
  studentMasteryPct: number; // simulated candidate's mastery on this exercise (0..100)
  trapHintAr: string;
}

export interface BacSubjectPairScenario {
  id: string;
  labelAr: string;
  contextAr: string;
  subject1: {
    titleAr: string;
    exercises: readonly [BacExamExerciseSummary, BacExamExerciseSummary, BacExamExerciseSummary];
  };
  subject2: {
    titleAr: string;
    exercises: readonly [BacExamExerciseSummary, BacExamExerciseSummary, BacExamExerciseSummary];
  };
  optimalChoice: 'subject1' | 'subject2';
  whyOptimalAr: string;
  fatalSwitchWarningAr: string;
}

export interface SubjectChoiceEvaluation {
  chosen: 'subject1' | 'subject2';
  optimalChoice: 'subject1' | 'subject2';
  isOptimal: boolean;
  subject1ExpectedPoints: number;
  subject2ExpectedPoints: number;
  pointsEdge: number;
  verdictAr: string;
  goldenRuleAr: string;
}

export interface Bac4h30Block {
  id: string;
  windowAr: string;
  minutes: number;
  phaseTitleAr: string;
  ruleAr: string;
}

export interface JourJMaterialItem {
  id: string;
  labelAr: string;
  detailAr: string;
}

export const BAC_SUBJECT_CHOICE_SCENARIOS: readonly BacSubjectPairScenario[] = [
  {
    id: 'jourj-pair-1',
    labelAr: 'محاكاة 1 · فخ «التمرين 1 السهل» مقابل وزن التمرين 3',
    contextAr:
      'فتحتَ ورقتي الموضوعين في قاعة الباك (الساعة 08:30). لديك 3 دقائق لحسم الاختيار قبل بدء التحرير:',
    subject1: {
      titleAr: 'الموضوع الأول',
      exercises: [
        {
          exerciseNumber: 1,
          points: 5,
          domainAr: 'تركيب البروتين',
          topicTitleAr: 'بنية الـ ARNm ونص علمي حول الترجمة',
          studentMasteryPct: 95,
          trapHintAr: 'سهل جداً ويغري بالتسرّع!',
        },
        {
          exerciseNumber: 2,
          points: 7,
          domainAr: 'الإنزيمات',
          topicTitleAr: 'تأثير مثبّط دوائي غير مألوف على الحركية',
          studentMasteryPct: 65,
          trapHintAr: 'منحنيان متداخلان يحتاجان تحليلاً مقارناً دقيقاً.',
        },
        {
          exerciseNumber: 3,
          points: 8,
          domainAr: 'الاتصال العصبي',
          topicTitleAr: 'سم عصبي جديد يؤثّر على مشبكين متتاليين (مسعى علمي)',
          studentMasteryPct: 45,
          trapHintAr: 'التمرين الأثقل (40% من العلامة) وفيه نقطة ضعفك!',
        },
      ],
    },
    subject2: {
      titleAr: 'الموضوع الثاني',
      exercises: [
        {
          exerciseNumber: 1,
          points: 5,
          domainAr: 'البنية الفراغية للبروتين',
          topicTitleAr: 'دور الروابط الشاردية والجسور الكبريتية',
          studentMasteryPct: 75,
          trapHintAr: 'متوسط لكنه مضمون بالمنهجية.',
        },
        {
          exerciseNumber: 2,
          points: 7,
          domainAr: 'التحوّلات الطاقوية',
          topicTitleAr: 'التركيب الضوئي وتثبيط سلسلة النقل الإلكتروني',
          studentMasteryPct: 80,
          trapHintAr: 'مألوف جداً (تجربة هيل وحلقة كالفن).',
        },
        {
          exerciseNumber: 3,
          points: 8,
          domainAr: 'المناعة النوعية',
          topicTitleAr: 'التعاون الخلوي (LB/LT4) وتأثير دواء مناعي (مسعى علمي)',
          studentMasteryPct: 90,
          trapHintAr: 'متحكّم فيه بقوة = ضمان 7+ نقاط من 8!',
        },
      ],
    },
    optimalChoice: 'subject2',
    whyOptimalAr:
      'الموضوع الثاني هو الاختيار الذكي (+3.50 نقاط متوقعة)! التمرين 3 يزن 8 نقاط (40% من علامة الباك). التلاميذ الذين ينخدعون بسهولة التمرين 1 (5 نقاط) يعلقون لاحقاً في التمرين 3 الصعب.',
    fatalSwitchWarningAr:
      'قاعدة قاعة الامتحان: بعد 30 دقيقة من التحرير، يُمنع منعاً باتاً تغيير الموضوع! التبديل في منتصف الوقت يضيع ساعة كاملة ويهدم التركيز.',
  },
  {
    id: 'jourj-pair-2',
    labelAr: 'محاكاة 2 · ورقة الجيولوجيا الرابحة في الباك',
    contextAr:
      'في الموضوع الأول يظهر تمرين الجيولوجيا (الغوص والتحوّل HP-BT) ضمن التمرين 2، وفي الموضوع الثاني يظهر تمرين إنزيمات معقّد:',
    subject1: {
      titleAr: 'الموضوع الأول',
      exercises: [
        {
          exerciseNumber: 1,
          points: 5,
          domainAr: 'المناعة',
          topicTitleAr: 'بنية المعقّد المناعي ونص علمي حول الإقصاء',
          studentMasteryPct: 85,
          trapHintAr: 'كلاسيكي ومضمون بـ 5 نقاط.',
        },
        {
          exerciseNumber: 2,
          points: 7,
          domainAr: 'الجيولوجيا (المجال 3)',
          topicTitleAr: 'بؤر بينيوف، سحنات التحوّل (إكلوجيت) وأصل الماغما الأنديزيتية',
          studentMasteryPct: 90,
          trapHintAr: 'أنت راجعت الجيولوجيا جيداً = نقطة سريعة وعالية!',
        },
        {
          exerciseNumber: 3,
          points: 8,
          domainAr: 'تركيب البروتين',
          topicTitleAr: 'مضاد حيوي جديد يوقف الاستنساخ (مسعى علمي بـ 3 أشكال)',
          studentMasteryPct: 85,
          trapHintAr: 'مسعى علمي واضح ومنهجي.',
        },
      ],
    },
    subject2: {
      titleAr: 'الموضوع الثاني',
      exercises: [
        {
          exerciseNumber: 1,
          points: 5,
          domainAr: 'التنفس الخلوي',
          topicTitleAr: 'بنية الميتوكندري والفسفرة التأكسدية',
          studentMasteryPct: 80,
          trapHintAr: 'جيد لكن يحتاج رسمًا دقيقاً.',
        },
        {
          exerciseNumber: 2,
          points: 7,
          domainAr: 'الاتصال العصبي',
          topicTitleAr: 'تأثير مخدّر على مستقبلات GABA وقنوات Cl⁻',
          studentMasteryPct: 60,
          trapHintAr: 'تداخل بين 3 تسجيلات لراسم الاهتزاز المهبطي.',
        },
        {
          exerciseNumber: 3,
          points: 8,
          domainAr: 'الإنزيمات',
          topicTitleAr: 'طفرة مزدوجة في الموقع الفعّال وتغيّر pH الأمثل',
          studentMasteryPct: 55,
          trapHintAr: 'تحليل معقّد لنتائج Rastop وحركية غير مألوفة.',
        },
      ],
    },
    optimalChoice: 'subject1',
    whyOptimalAr:
      'الموضوع الأول متفوّق بفارق كبير (+4.75 نقطة)! كثير من المترشحين يخشون الجيولوجيا تلقائياً رغم أنها الأوضح في الباريم، وتمنحك هنا ميزة ضخمة مع تمرين 3 مضمون.',
    fatalSwitchWarningAr:
      'لا تستبعد موضوعاً لمجرد وجود الجيولوجيا: احسب مجموع (التمرين 3 + التمرين 2) بالأرقام أولاً!',
  },
  {
    id: 'jourj-pair-3',
    labelAr: 'محاكاة 3 · التوازن الدقيق (التمرين 2 + التمرين 3)',
    contextAr:
      'الموضوعان يبدوان متقاربين في الصعوبة. أيهما يمنحك أعلى رصيد آمن من الـ 15 نقطة الاستدلالية؟',
    subject1: {
      titleAr: 'الموضوع الأول',
      exercises: [
        {
          exerciseNumber: 1,
          points: 5,
          domainAr: 'الإنزيمات',
          topicTitleAr: 'التخصص الوظيفي المزدوج للإنزيم',
          studentMasteryPct: 90,
          trapHintAr: 'مريح نفسياً في البداية.',
        },
        {
          exerciseNumber: 2,
          points: 7,
          domainAr: 'المناعة',
          topicTitleAr: 'إفلات الخلايا السرطانية من LTc (تحليل وثائق)',
          studentMasteryPct: 60,
          trapHintAr: 'وثائق طويلة وتحتاج ربطاً دقيقاً.',
        },
        {
          exerciseNumber: 3,
          points: 8,
          domainAr: 'التحوّلات الطاقوية',
          topicTitleAr: 'تأثير مبيد أعشاب على الأنظمة الضوئية وتراكم APG',
          studentMasteryPct: 65,
          trapHintAr: 'متوسط مع مخاطر خلط بين المراحل.',
        },
      ],
    },
    subject2: {
      titleAr: 'الموضوع الثاني',
      exercises: [
        {
          exerciseNumber: 1,
          points: 5,
          domainAr: 'الاتصال العصبي',
          topicTitleAr: 'آلية النقل المشبكي المنبّه (أستيل كولين)',
          studentMasteryPct: 70,
          trapHintAr: 'يحتاج دقّة في الرسم التخطيطي.',
        },
        {
          exerciseNumber: 2,
          points: 7,
          domainAr: 'تركيب البروتين',
          topicTitleAr: 'استعمال السلالات الطافرة لفهم دور ARNt وريبوزوم',
          studentMasteryPct: 85,
          trapHintAr: 'وثائق واضحة وسهلة الاستغلال.',
        },
        {
          exerciseNumber: 3,
          points: 8,
          domainAr: 'المناعة (VIH)',
          topicTitleAr: 'آلية استهداف LT4 ودواء مضاد للنسخ العكسي',
          studentMasteryPct: 90,
          trapHintAr: 'قوتك الكبرى في التمرين 3 (8 نقاط)!',
        },
      ],
    },
    optimalChoice: 'subject2',
    whyOptimalAr:
      'الموضوع الثاني يضمن لك 13.15 نقطة من أصل 15 في التمرينين 2 و3 وحدهما! تذكّر أن 75% من علامة الباك SVT موجودة في التمرينين 2 و3.',
    fatalSwitchWarningAr:
      'خصص أول 25–30 دقيقة كاملة لقراءة الموضوعين بهدوء حتى لا تندم وتبدّل الموضوع بعد ساعة.',
  },
  {
    id: 'jourj-pair-4',
    labelAr: 'محاكاة 4 · حسم القمة (هدف 18/20)',
    contextAr:
      'أنت تستهدف علامة الامتياز (17–19/20). اختر الموضوع الأقل مخاطرة من حيث تضييع أرباع النقاط في المسعى العلمي:',
    subject1: {
      titleAr: 'الموضوع الأول',
      exercises: [
        {
          exerciseNumber: 1,
          points: 5,
          domainAr: 'المجال 3 · الجيولوجيا',
          topicTitleAr: 'شواهد التصادم القاري والأوفيوليت (نص علمي + رسم)',
          studentMasteryPct: 85,
          trapHintAr: 'رسم واضح ومعلومات محددة بدون غموض.',
        },
        {
          exerciseNumber: 2,
          points: 7,
          domainAr: 'الإنزيمات',
          topicTitleAr: 'تأثير درجة الحرارة 70°C على الروابط والموقع الفعّال',
          studentMasteryPct: 90,
          trapHintAr: 'تفسير جزيئي كلاسيكي بباريم مباشر.',
        },
        {
          exerciseNumber: 3,
          points: 8,
          domainAr: 'الاتصال العصبي',
          topicTitleAr: 'دواء مسكّن يمنع انفتاح قنوات Ca²⁺ قبل مشبكية (مسعى علمي)',
          studentMasteryPct: 90,
          trapHintAr: 'سلسلة سببية واضحة 100% من القنوات إلى كمون العمل.',
        },
      ],
    },
    subject2: {
      titleAr: 'الموضوع الثاني',
      exercises: [
        {
          exerciseNumber: 1,
          points: 5,
          domainAr: 'تركيب البروتين',
          topicTitleAr: 'الاستنساخ عند حقيقيات النوى',
          studentMasteryPct: 95,
          trapHintAr: 'مضمون لكنه فقط 5 نقاط.',
        },
        {
          exerciseNumber: 2,
          points: 7,
          domainAr: 'التحوّلات الطاقوية',
          topicTitleAr: 'تثبيط الأكسدة التنفسية ومقارنة مردود ATP',
          studentMasteryPct: 75,
          trapHintAr: 'حسابات دقيقة ومخاطر نسيان الوحدات.',
        },
        {
          exerciseNumber: 3,
          points: 8,
          domainAr: 'المناعة',
          topicTitleAr: 'مرض مناعة ذاتية بـ 4 وثائق مترابطة',
          studentMasteryPct: 70,
          trapHintAr: 'أطول في القراءة وقد يسرق وقتاً من المراجعة النهائية.',
        },
      ],
    },
    optimalChoice: 'subject1',
    whyOptimalAr:
      'الموضوع الأول يمنحك أعلى معدل مضمون (17.75/20 مقابل 15.50/20) بأقل خطر لتضييع أرباع النقاط في التمرين 3!',
    fatalSwitchWarningAr:
      'ثبّت قرارك بقلم رصاص، أغلِق ورقة الموضوع الآخر، وانطلق فوراً وفق خطة 4سا30.',
  },
] as const;

export const BAC_4H30_SCHEDULE: readonly Bac4h30Block[] = [
  {
    id: 't-choice',
    windowAr: '00:00 – 00:30',
    minutes: 30,
    phaseTitleAr: 'القراءة الهادئة وحسم اختيار الموضوع',
    ruleAr: 'قيّم التمرين 3 (8 ن) أولاً ثم التمرين 2 (7 ن)، احسم قرارك وأغلق الموضوع الآخر نهائياً.',
  },
  {
    id: 't-ex1',
    windowAr: '00:30 – 01:20',
    minutes: 50,
    phaseTitleAr: 'التمرين 1 (استرجاع منظم · 5 نقاط)',
    ruleAr: 'نص علمي بمنهجية الفيديو البطيء (مقدمة + مشكل + عرض + خاتمة) + رسم وظيفي بأسهم مرقّمة.',
  },
  {
    id: 't-ex2',
    windowAr: '01:20 – 02:40',
    minutes: 80,
    phaseTitleAr: 'التمرين 2 (استدلال علمي · 7 نقاط)',
    ruleAr: 'استغلال كل شكل بقيم ووحدات + استنتاج بعد كل تحليل، مع فصل تام بين «حلّل» و«فسّر».',
  },
  {
    id: 't-ex3',
    windowAr: '02:40 – 04:15',
    minutes: 95,
    phaseTitleAr: 'التمرين 3 (مسعى علمي · 8 نقاط)',
    ruleAr: 'فرضيات جازمة بدون «ربما»، استغلال كل وثيقة، ربط سببي، ومصادقة مزدوجة (تأكيد + نفي).',
  },
  {
    id: 't-audit',
    windowAr: '04:15 – 04:30',
    minutes: 15,
    phaseTitleAr: 'التدقيق النهائي بقواعد ONEC',
    ruleAr: 'مراجعة الوحدات، العناوين، ترقيم الأسهم، وحذف أي كلمة «ربما» أو «لأن» في غير موضعها.',
  },
] as const;

export const JOUR_J_MATERIAL_CHECKLIST: readonly JourJMaterialItem[] = [
  { id: 'mat-convoc', labelAr: 'الاستدعاء الرسمي + بطاقة التعريف الوطنية', detailAr: 'ضعهما في الحافظة من الليلة السابقة.' },
  { id: 'mat-pens', labelAr: 'قلمان أزرقان (أو أسودان) من نفس اللون', detailAr: 'لون واحد موحّد للتحرير في ورقة الإجابة.' },
  { id: 'mat-pencil', labelAr: 'قلم رصاص + ممحاة + مبراة', detailAr: 'للرسومات التخطيطية والمسوّدة فقط قبل التثبيت.' },
  { id: 'mat-ruler', labelAr: 'مسطرة شفافة للأسهم الأفقية الموازية', detailAr: 'أسهم البيانات المستقيمة تمنح ورقتك وضوحاً أمام المصحّح.' },
  { id: 'mat-watch', labelAr: 'ساعة يد عادية (غير ذكية)', detailAr: 'لتطبيق خطة 4سا30 بدقّة (الساعات الذكية ممنوعة).' },
  { id: 'mat-water', labelAr: 'قارورة ماء + قطعة شوكولاتة أو تمر', detailAr: 'للحفاظ على تركيز الدماغ في الساعة الثالثة والرابعة.' },
  { id: 'mat-sleep', labelAr: 'نوم 7 ساعات ليلة الامتحان (صفر حشو جديد)', detailAr: 'المسعى العلمي يحتاج صفاء ذهن لا سهراً متعباً.' },
] as const;

const MATERIAL_CHECKLIST_KEY = 'kunz_jour_j_material_checked_v1';

export function computeExpectedSubjectPoints(
  exercises: readonly [BacExamExerciseSummary, BacExamExerciseSummary, BacExamExerciseSummary],
): number {
  const raw = exercises.reduce(
    (sum, ex) => sum + (ex.points * ex.studentMasteryPct) / 100,
    0,
  );
  return Math.round(raw * 4) / 4; // quarter-point ONEC precision
}

export function evaluateSubjectChoiceDecision(
  scenario: BacSubjectPairScenario,
  chosen: 'subject1' | 'subject2',
): SubjectChoiceEvaluation {
  const s1Pts = computeExpectedSubjectPoints(scenario.subject1.exercises);
  const s2Pts = computeExpectedSubjectPoints(scenario.subject2.exercises);
  const isOptimal = chosen === scenario.optimalChoice;
  const pointsEdge = Math.round(Math.abs(s1Pts - s2Pts) * 4) / 4;

  return {
    chosen,
    optimalChoice: scenario.optimalChoice,
    isOptimal,
    subject1ExpectedPoints: s1Pts,
    subject2ExpectedPoints: s2Pts,
    pointsEdge,
    verdictAr: isOptimal
      ? `قرار محترف في قاعة الباك! أنقذت +${pointsEdge.toFixed(2)} نقطة منذ الدقيقة الأولى.`
      : `انتبه! وقعت في فخ التسرّع وخسرت فرصة +${pointsEdge.toFixed(2)} نقطة كانت مضمونة في الموضوع الآخر.`,
    goldenRuleAr:
      'القاعدة الذهبية: 75% من علامة الباك SVT موجودة في التمرين 3 (8 ن) والتمرين 2 (7 ن). احكم بهما أولاً ولا تبدّل الموضوع أبداً بعد البداية!',
  };
}

export function loadJourJMaterialChecked(): string[] {
  if (typeof window === 'undefined') return [];
  const res = readEncryptedStorage<string[]>(MATERIAL_CHECKLIST_KEY);
  return res.ok && Array.isArray(res.data) ? res.data : [];
}

export function toggleJourJMaterialItem(itemId: string): string[] {
  const current = loadJourJMaterialChecked();
  const next = current.includes(itemId)
    ? current.filter((id) => id !== itemId)
    : [...current, itemId];
  if (typeof window !== 'undefined') {
    writeEncryptedStorage(MATERIAL_CHECKLIST_KEY, next);
  }
  return next;
}

export function buildJourJViralCaptionAr(input: {
  optimalHits: number;
  totalPlayed: number;
  wilayaNameAr?: string;
}): string {
  const wilayaPart = input.wilayaNameAr ? ` · ولاية ${input.wilayaNameAr}` : '';
  return `🎯 جاهز ليوم الباك SVT! حقّقت ${input.optimalHits}/${input.totalPlayed} قرارات صحيحة في محاكي «كيف تختار موضوع الباك؟» (الموضوع 1 مقابل 2) على تطبيق كوتش سينا${wilayaPart} 🔥 #باك_الجزائر #علوم_طبيعية #كوتش_سينا`;
}
