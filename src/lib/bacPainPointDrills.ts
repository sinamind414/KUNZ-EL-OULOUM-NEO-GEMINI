// src/lib/bacPainPointDrills.ts
// Pure logic, biochemical simulation math, scoring engines, and curated BAC SVT micro-drills
// directly targeting the 6 highest-friction student assimilation bottlenecks (P0, P1, P2):
// - P0-1: Daily Methodology Reflex Micro-Drills (Analyse vs Interpret, Cloze Scientific Text, Hypothesis Validation)
// - P0-2: U2 Amphoteric Behavior (pHi vs pH -> net charge -> electrophoresis migration) simulator & 60s drill
// - P0-3: U4 Immunology 4 Surgically Isolated Micro-Parcours (CMH genetics, ABO/Rh enzymes, IL-2 interactive cooperation, VIH)
// - P1-1: U1 Inhibitors & Anagene Targeted Blockage Mini-Cases
// - P1-2: U3 Enzyme Kinetics (Vi/Vmax, pH/T°, Inhibitors) + U5 Ion Fluxes (Na+/K+ Resting vs Action vs PPSE/PPSI)
// - P2:   2AS Prerequisite Flash Diagnostic (3 questions -> unlocks 2AS flash reminder ONLY if student fails)

import type { ProgramChapterId } from '../data/nationalProgramData';

/* ============================================================================
 * P0-1: DAILY METHODOLOGY MICRO-DRILLS (Analyser vs Interpréter, Cloze, Hypothesis)
 * ========================================================================== */

export type MethodoClassificationTag = 'analyse' | 'interpret' | 'deduce';

export interface AnalyseVsInterpretItem {
  id: string;
  unitTagAr: string;
  documentContextAr: string;
  statementAr: string;
  correctTag: MethodoClassificationTag;
  explanationAr: string;
  trapWarningAr: string;
}

export interface ScientificTextBlank {
  id: string;
  expectedAr: string;
  optionsAr: string[];
}

export interface ScientificClozeExercise {
  id: string;
  titleAr: string;
  unitTagAr: string;
  problemAr: string;
  /** Segments separated by blank markers `{{blankId}}` */
  templateAr: string;
  blanks: ScientificTextBlank[];
  conclusionAr: string;
}

export interface HypothesisValidationCase {
  id: string;
  titleAr: string;
  unitTagAr: string;
  /** Short experimental micro-context (protocol, measured variables, units) shown before the visual. */
  documentContextAr: string;
  hypotheses: { id: 'h1' | 'h2'; labelAr: string }[];
  experimentalResultAr: string;
  correctHypothesisId: 'h1' | 'h2';
  justificationOptions: { id: string; textAr: string; isCorrect: boolean }[];
  officialModelAnswerAr: string;
}

export const ANALYSE_VS_INTERPRET_ITEMS: AnalyseVsInterpretItem[] = [
  {
    id: 'avi-1',
    unitTagAr: 'و1 · تركيب البروتين',
    documentContextAr:
      'الوثيقة: منحنى يمثّل نسبة دمج اليوريدين المشع في الخلايا (بوحدة % من الشاهد) بدلالة تركيز مادة α-أمانيتين المضافة إلى الوسط (من 0 إلى 10 µg/mL) بعد حضن قصير.',
    statementAr:
      'في غياب الألفا أمانيتين تكون نسبة دمج اليوريدين المشع أعظمية (100%)، بينما تنخفض تدريجياً بزيادة تركيز المادة حتى تنعدم عند 10 µg/mL.',
    correctTag: 'analyse',
    explanationAr:
      'هذه الجملة تقرأ تغيّر المتغيّر التابع (دمج اليوريدين) بدلالة المتغيّر المستقل (تركيز الألفا أمانيتين) بالأرقام دون ذكر السبب الآلي — إذن هي «تحليل» صرف.',
    trapWarningAr:
      'لو أضفت «لأن الألفا أمانيتين يثبّط إنزيم ARN بوليميراز» ستتحول فوراً إلى تفسير.',
  },
  {
    id: 'avi-2',
    unitTagAr: 'و3 · النشاط الإنزيمي',
    documentContextAr:
      'الوثيقة: منحنى تغيّر السرعة الابتدائية Vi لنشاط إنزيمي (بوحدة % من النشاط الأعظمي) بدلالة درجة حموضة الوسط pH من 2 إلى 12.',
    statementAr:
      'يعود انعدام السرعة الابتدائية عند pH = 2 إلى تغيّر الحالة الكهربائية للمجموعات الكيميائية الجانبية للأحماض الأمينية في الموقع الفعّال، مما يفقد التكامل البنيوي مع الركيزة.',
    correctTag: 'interpret',
    explanationAr:
      'وجود الرابط السببي «يعود... إلى» مع تقديم الآلية الجزيئية الخفية (تغيّر التأيّن وفقدان التكامل البنيوي) يجعلها «تفسيراً» علمياً دقيقاً.',
    trapWarningAr:
      'في الباك، كتابة «انخفضت السرعة لأن الوسط حامضي» فقط بدون ذكر تأيّن جذور الموقع الفعّال تفقدك نصف العلامة.',
  },
  {
    id: 'avi-3',
    unitTagAr: 'و4 · المناعة',
    documentContextAr:
      'الوثيقة: تجربة مناعية على فأر سليم حُقن أولاً بمصل مأخوذ من فأر محصّن ضد التوكسين الكزازي ثم حُقن بالتوكسين الكزازي نفسه، ومقارنته بفأر شاهد لم يتلقّ المصل؛ النتيجة: بقي الفأر المعالج بالمصل حياً بينما حدث موت الفأر الشاهد.',
    statementAr:
      'المناعة المتدخلة ضد التوكسين الكزازي هي استجابة مناعية نوعية ذات وساطة خلطية (قابلة للنقل عبر المصل).',
    correctTag: 'deduce',
    explanationAr:
      'هذه معلومة علمية جديدة مستخرجة من معطى التجربة وليست مذكورة حرفياً في الملاحظة — هذا بالضبط تعريف «الاستنتاج».',
    trapWarningAr:
      'لا تكرّر الملاحظة («نستنتج أن الفأر بقي حياً»)؛ الاستنتاج يقدّم مفهوماً علمياً عاماً.',
  },
  {
    id: 'avi-4',
    unitTagAr: 'و5 · الاتصال العصبي',
    documentContextAr:
      'الوثيقة: تسجيل راسم الاهتزاز المهبطي للكمون الغشائي لليف عصبي (بوحدة mV، كمون الراحة −70 mV) بعد تطبيق تنبيه فعّال، في الحالة الشاهدة وفي وجود سمّ التترودوتوكسين (TTX).',
    statementAr:
      'عدم تسجيل زوال الاستقطاب عند تطبيق التنبيه في وجود TTX يفسّر بقيام السمّ بسدّ القنوات الفولطية لـ Na+ ومنع التدفق الداخلي لشوارد الصوديوم.',
    correctTag: 'interpret',
    explanationAr:
      'ربط الملاحظة (غياب زوال الاستقطاب) بآليتها الأيونية الدقيقة (غلق قنوات Na+ الفولطية ومنع التدفق الداخلي) هو «تفسير» نموذجي.',
    trapWarningAr:
      'دائماً حدّد نوع القناة (فولطية أو كيميائية) واتجاه التدفق (داخلي أو خارجي).',
  },
];

export const SCIENTIFIC_CLOZE_EXERCISES: ScientificClozeExercise[] = [
  {
    id: 'cloze-u1-translation',
    titleAr: 'نص علمي: العلاقة بين المورثة والبروتين الوظيفي',
    unitTagAr: 'و1 + و2 · تركيب وبنية البروتين',
    problemAr: 'المقدمة (المشكل): كيف تتحكم المعلومة الوراثية في النواة في تحديد البنية الفراغية ووظيفة البروتين في الهيولى؟',
    templateAr:
      'تتم في النواة مرحلة الاستنساخ حيث يقوم إنزيم {{b1}} بتركيب جزيئة {{b2}} انطلاقاً من السلسلة المستنسخة للـ ADN. ينتقل هذا الوسيط عبر الثقوب النووية إلى الهيولى ليُترجم على مستوى {{b3}} إلى سلسلة ببتيدية بتتابع دقيق للأحماض الأمينية. تنطوي السلسلة لتكتسب بنية فراغية مستقرة بفضل {{b4}} تنشأ بين جذور أحماض أمينية محدّدة، مما يكسب البروتين تخصصه الوظيفي.',
    blanks: [
      {
        id: 'b1',
        expectedAr: 'ARN بوليميراز',
        optionsAr: ['ARN بوليميراز', 'ADN بوليميراز', 'إنزيم التنشيط'],
      },
      {
        id: 'b2',
        expectedAr: 'الـ ARNm',
        optionsAr: ['الـ ARNt', 'الـ ARNm', 'الـ ARNr'],
      },
      {
        id: 'b3',
        expectedAr: 'الريبوزوم',
        optionsAr: ['الميتوكوندري', 'الريبوزوم', 'جهاز غولجي'],
      },
      {
        id: 'b4',
        expectedAr: 'روابط كيميائية (كبريتية، شاردية، هيدروجينية)',
        optionsAr: [
          'روابط ببتيدية فقط',
          'روابط كيميائية (كبريتية، شاردية، هيدروجينية)',
          'شوارد الكالسيوم',
        ],
      },
    ],
    conclusionAr:
      'الخاتمة: إذن تتابع النكليوتيدات في المورثة يحدّد تتابع الأحماض الأمينية، الذي يفرض نوع وموضع الروابط الكيميائية ومنه البنية الفراغية فالوظيفة.',
  },
  {
    id: 'cloze-u4-coop',
    titleAr: 'نص علمي: دور التعاون المناعي في القضاء على المستضد',
    unitTagAr: 'و4 · المناعة',
    problemAr: 'المقدمة (المشكل): كيف يسمح التعاون بين الخلايا المناعية بتحفيز وتنفيذ استجابة مناعية نوعية فعالة؟',
    templateAr:
      'بعد بلعمة المستضد وعرض محدداته مرفوقة بالـ CMH، تفرز البالعة الكبيرة {{b1}} لتنشيط الخلايا {{b2}} المنتقاة. تتكاثر هذه الأخيرة وتتمايز إلى خلايا مساعدة LTh تفرز {{b3}} الذي يحفّز تكاثر وتمايز كل من LB إلى بلاسموسيت منتجة للأجسام المضادة، و LT8 إلى {{b4}} مخرّبة للخلايا المصابة.',
    blanks: [
      {
        id: 'b1',
        expectedAr: 'الإنترلوكين 1 (IL-1)',
        optionsAr: ['الإنترلوكين 1 (IL-1)', 'البيرفورين', 'الأجسام المضادة'],
      },
      {
        id: 'b2',
        expectedAr: 'LT4',
        optionsAr: ['LT4', 'البلاسموسيت', 'الكريات الحمراء'],
      },
      {
        id: 'b3',
        expectedAr: 'الإنترلوكين 2 (IL-2)',
        optionsAr: ['الإنترلوكين 2 (IL-2)', 'الهيستامين', 'الأستيل كولين'],
      },
      {
        id: 'b4',
        expectedAr: 'LTc (اللمفاويات السمّية)',
        optionsAr: ['البالعات الكبيرة', 'LTc (اللمفاويات السمّية)', 'خلايا ذاكرة فقط'],
      },
    ],
    conclusionAr:
      'الخاتمة: تشكّل الخلايا LT4 عبر إفرازها لـ IL-2 المحور المركزي للتعاون المناعي، وغيابها يؤدي إلى عجز مناعي مزدوج (خلطي وخلوي).',
  },
];

export const HYPOTHESIS_VALIDATION_CASES: HypothesisValidationCase[] = [
  {
    id: 'hyp-ricine',
    titleAr: 'المصادقة على فرضية آلية تأثير سمّ الريسين (باك 2020)',
    unitTagAr: 'و1 · المسعى العلمي',
    documentContextAr:
      'الوثيقة: تجربة على خلايا حقيقية النواة حُضنت في وسط يحتوي على سمّ الريسين، ثم قيس فيها تركيز الـ ARNm الكلي (بوحدة % من الشاهد) ونسبة دمج الأحماض الأمينية المشعة (بوحدة % من الشاهد).',
    hypotheses: [
      { id: 'h1', labelAr: 'الفرضية 1: الريسين يثبّط مرحلة الاستنساخ في النواة.' },
      { id: 'h2', labelAr: 'الفرضية 2: الريسين يثبّط مرحلة الترجمة على مستوى الريبوزوم.' },
    ],
    experimentalResultAr:
      'النتيجة التجريبية (الوثيقة 2): قياس كمية ARNm المتشكّل في وجود الريسين بقي طبيعياً (100%)، بينما توقّف دمج الأحماض الأمينية المشعة (0%) مع تخريب جزء من تحت الوحدة الكبرى للريبوزوم (ARNr 28S).',
    correctHypothesisId: 'h2',
    justificationOptions: [
      {
        id: 'j1',
        textAr:
          'بما أن كمية ARNm بقيت طبيعية (الاستنساخ لم يتأثر) وتوقّف دمج الأحماض الأمينية مع تخريب تحت الوحدة الكبرى للريبوزوم، نستنتج أن الريسين يوقف الترجمة ← مما يؤكد صحة الفرضية 2 وينفي الفرضية 1.',
        isCorrect: true,
      },
      {
        id: 'j2',
        textAr:
          'لأن الريسين مادة سامة تقتل الخلية مباشرة ← مما يؤكد صحة الفرضية 2.',
        isCorrect: false,
      },
      {
        id: 'j3',
        textAr:
          'بما أن نسبة الأحماض الأمينية انخفضت إلى 0% فهذا يعني غياب الاستنساخ ← الفرضية 1 صحيحة.',
        isCorrect: false,
      },
    ],
    officialModelAnswerAr:
      'استغلال الوثيقة 2: بقاء كمية ARNm طبيعية (100%) يثبت سلامة الاستنساخ (نفي ف1)، بينما انعدام دمج الأحماض الأمينية بسبب استهداف ARNr 28S لتحت الوحدة الكبرى يثبت توقف الترجمة — وهو ما يصادق على صحة الفرضية 2.',
  },
  {
    id: 'hyp-inhibitor',
    titleAr: 'المصادقة على فرضية نوع المثبّط الإنزيمي (تنافسي أم لا تنافسي)',
    unitTagAr: 'و3 · النشاط الإنزيمي',
    documentContextAr:
      'الوثيقة: منحنيات حركية إنزيمية تمثّل السرعة الابتدائية Vi (بوحدة µmol/min) بدلالة تركيز الركيزة [S] (بوحدة mM) في غياب الدواء X وفي وجوده بتركيز ثابت، مع تحديد السرعة الأعظمية Vmax وثابت مايكلز Km.',
    hypotheses: [
      { id: 'h1', labelAr: 'الفرضية 1: الدواء X مثبّط تنافسي يرتبط بالموقع الفعّال.' },
      { id: 'h2', labelAr: 'الفرضية 2: الدواء X مثبّط لا تنافسي يغيّر بنية الإنزيم من موقع آخر.' },
    ],
    experimentalResultAr:
      'النتيجة التجريبية: عند زيادة تركيز الركيزة [S] إلى قيم عالية جداً في وجود الدواء X، ارتفعت السرعة الابتدائية حتى بلغت نفس القيمة الأعظمية Vmax المسجّلة في غياب الدواء، لكن مع تزايد قيمة Km.',
    correctHypothesisId: 'h1',
    justificationOptions: [
      {
        id: 'j1',
        textAr:
          'بلوغ نفس Vmax عند تراكيز مرتفعة من الركيزة يثبت أن الركيزة أزاحت الدواء X من نفس الموقع الفعّال ← إذن الدواء مثبّط تنافسي، مما يصادق على الفرضية 1 وينفي الفرضية 2.',
        isCorrect: true,
      },
      {
        id: 'j2',
        textAr:
          'تزايد قيمة Km يعني أن الإنزيم تخرّب نهائياً ← الفرضية 2 صحيحة.',
        isCorrect: false,
      },
      {
        id: 'j3',
        textAr:
          'السرعة الابتدائية ارتفعت لأن الدواء X منشّط للإنزيم ← الفرضيتان خاطئتان.',
        isCorrect: false,
      },
    ],
    officialModelAnswerAr:
      'تُظهر المنحنيات أن زيادة [S] سمحت باسترجاع نفس Vmax مع ارتفاع Km، مما يدل على وجود تنافس مباشر بين الركيزة والدواء X على الموقع الفعّال، وهذا يصادق على صحة الفرضية 1.',
  },
];

export function scoreAnalyseVsInterpret(
  item: AnalyseVsInterpretItem,
  chosen: MethodoClassificationTag,
): { isCorrect: boolean; feedbackAr: string } {
  const isCorrect = item.correctTag === chosen;
  return {
    isCorrect,
    feedbackAr: isCorrect ? item.explanationAr : `${item.explanationAr} تنبيه الباك: ${item.trapWarningAr}`,
  };
}

export function scoreScientificCloze(
  exercise: ScientificClozeExercise,
  selections: Record<string, string>,
): { correctCount: number; totalCount: number; allCorrect: boolean; results: Record<string, boolean> } {
  const results: Record<string, boolean> = {};
  let correctCount = 0;
  for (const blank of exercise.blanks) {
    const ok = (selections[blank.id] ?? '').trim() === blank.expectedAr;
    results[blank.id] = ok;
    if (ok) correctCount += 1;
  }
  return {
    correctCount,
    totalCount: exercise.blanks.length,
    allCorrect: correctCount === exercise.blanks.length,
    results,
  };
}

export function scoreHypothesisValidation(
  item: HypothesisValidationCase,
  chosenHypothesis: 'h1' | 'h2',
  chosenJustificationId: string,
): { hypothesisCorrect: boolean; justificationCorrect: boolean; fullScore: boolean } {
  const hypothesisCorrect = chosenHypothesis === item.correctHypothesisId;
  const justObj = item.justificationOptions.find((j) => j.id === chosenJustificationId);
  const justificationCorrect = Boolean(justObj?.isCorrect);
  return {
    hypothesisCorrect,
    justificationCorrect,
    fullScore: hypothesisCorrect && justificationCorrect,
  };
}

/* ============================================================================
 * P0-2: U2 AMPHOTERIC BEHAVIOR (pHi vs pH -> CHARGE -> ELECTROPHORESIS)
 * ========================================================================== */

export interface AmphotericAminoAcid {
  id: 'glu' | 'asp' | 'ala' | 'lys' | 'arg';
  nameAr: string;
  code: string;
  pHi: number;
  categoryAr: 'حامضي' | 'متعادل' | 'قاعدي';
  sideChainNoteAr: string;
}

export const AMPHOTERIC_AMINO_ACIDS: AmphotericAminoAcid[] = [
  {
    id: 'glu',
    nameAr: 'حمض الغلوتاميك',
    code: 'Glu',
    pHi: 3.22,
    categoryAr: 'حامضي',
    sideChainNoteAr: 'يحتوي جذره R على وظيفة كربوكسيلية إضافية (-COOH)',
  },
  {
    id: 'asp',
    nameAr: 'حمض الأسبارتيك',
    code: 'Asp',
    pHi: 2.77,
    categoryAr: 'حامضي',
    sideChainNoteAr: 'يحتوي جذره R على وظيفة كربوكسيلية إضافية (-COOH)',
  },
  {
    id: 'ala',
    nameAr: 'الألانين',
    code: 'Ala',
    pHi: 6.0,
    categoryAr: 'متعادل',
    sideChainNoteAr: 'جذره R متعادل (-CH3) لا يتأيّن في الماء',
  },
  {
    id: 'lys',
    nameAr: 'الليزين',
    code: 'Lys',
    pHi: 9.74,
    categoryAr: 'قاعدي',
    sideChainNoteAr: 'يحتوي جذره R على وظيفة أمينية إضافية (-NH2)',
  },
  {
    id: 'arg',
    nameAr: 'الأرجينين',
    code: 'Arg',
    pHi: 10.76,
    categoryAr: 'قاعدي',
    sideChainNoteAr: 'جذره R قاعدي قوي يكتسب بروتوناً بسهولة',
  },
];

export type ElectrophoresisDirection = 'cathode_neg' | 'center_zero' | 'anode_pos';

/**
 * PATCH beta-rc2 Lot 3 — Espèces ionisées EXACTES par pKa (programme 3AS) :
 * chaque groupe suit son propre pKa (α-COOH ≈ 2, chaîne latérale acide ≈ 4 /
 * basique ≈ 10,5–12,5, α-NH₃⁺ ≈ 9), au lieu d'un gabarit par signe net.
 * Ex. Glu à pH 6 : ⁺H₃N—CH(CH₂CH₂COO⁻)—COO⁻ (net −1) ; Lys à pH 6 :
 * ⁺H₃N—CH((CH₂)₄NH₃⁺)—COO⁻ (net +1).
 */
interface AminoAcidPkaSet {
  alphaCOOH: number;
  alphaNH3: number;
  side?: { pKa: number; protonated: string; deprotonated: string };
}

const AMINO_ACID_PKAS: Record<AmphotericAminoAcid['id'], AminoAcidPkaSet> = {
  glu: {
    alphaCOOH: 2.19,
    alphaNH3: 9.67,
    side: { pKa: 4.25, protonated: '—CH₂—CH₂—COOH', deprotonated: '—CH₂—CH₂—COO⁻' },
  },
  asp: {
    alphaCOOH: 1.88,
    alphaNH3: 9.6,
    side: { pKa: 3.65, protonated: '—CH₂—COOH', deprotonated: '—CH₂—COO⁻' },
  },
  ala: { alphaCOOH: 2.34, alphaNH3: 9.69 },
  lys: {
    alphaCOOH: 2.18,
    alphaNH3: 8.95,
    side: { pKa: 10.53, protonated: '—(CH₂)₄—NH₃⁺', deprotonated: '—(CH₂)₄—NH₂' },
  },
  arg: {
    alphaCOOH: 2.17,
    alphaNH3: 9.04,
    side: { pKa: 12.48, protonated: '—(CH₂)₃—NH—C(NH₂)₂⁺', deprotonated: '—(CH₂)₃—NH—C(NH₂)₂' },
  },
};

function buildIonicFormula(
  aminoAcidId: AmphotericAminoAcid['id'] | undefined,
  pH: number,
): string {
  const alphaN = pH < (aminoAcidId ? AMINO_ACID_PKAS[aminoAcidId].alphaNH3 : 9.7) ? 'H₃N⁺' : 'H₂N';
  const alphaC = pH < (aminoAcidId ? AMINO_ACID_PKAS[aminoAcidId].alphaCOOH : 2.2) ? 'COOH' : 'COO⁻';
  if (!aminoAcidId) {
    return `${alphaN} — CH(R) — ${alphaC}`;
  }
  const pkas = AMINO_ACID_PKAS[aminoAcidId];
  const side = pkas.side
    ? pH < pkas.side.pKa
      ? pkas.side.protonated
      : pkas.side.deprotonated
    : '—CH₃';
  return `${alphaN} — CH(${side}) — ${alphaC}`;
}

export interface AmphotericComputation {
  pH: number;
  pHi: number;
  /** -1 (negative), 0 (neutral/zwitterion), +1 (positive) */
  netChargeSign: -1 | 0 | 1;
  chargeLabelAr: string;
  behaviorAr: string;
  direction: ElectrophoresisDirection;
  electrodeTargetAr: string;
  /** Visual horizontal offset from center (-100 = far anode +, 0 = center, +100 = far cathode -) */
  migrationPercent: number;
  ionicFormula: string;
  bacJustificationAr: string;
}

/**
 * Computes exact Algerian 3AS BAC biochemical state of an amino acid in a buffer of given pH.
 * Convention on our RTL/scientific electrophoresis strip:
 * - Left pole = Anode (+) [المصعد الموجب] -> attracts negatively charged anions (pH > pHi)
 * - Center = Origin (0) [خط الانطلاق] -> zwitterion stays here (pH ≈ pHi)
 * - Right pole = Cathode (-) [المهبط السالب] -> attracts positively charged cations (pH < pHi)
 */
export function computeAmphotericState(
  pH: number,
  pHi: number,
  aminoAcid?: Pick<AmphotericAminoAcid, 'nameAr' | 'code'> & Partial<Pick<AmphotericAminoAcid, 'id'>>,
): AmphotericComputation {
  // PATCH beta-rc2 Lot 3 : pas d'arrondi à 1 décimale (3.22 doit rester 3.22) —
  // seul le bornage 1..13 est conservé, la comparaison utilise le pH exact.
  const clampedPh = Math.max(1, Math.min(13, pH));
  const diff = clampedPh - pHi;
  const labelName = aminoAcid ? `${aminoAcid.nameAr} (${aminoAcid.code})` : 'الحمض الأميني';
  const aaId = aminoAcid?.id;

  // Tolérance ±0.15 : au BAC on lit pHi à 0.1 près, donc pH ≈ pHi ⇒ charge nette nulle.
  if (Math.abs(diff) <= 0.15) {
    return {
      pH: clampedPh,
      pHi,
      netChargeSign: 0,
      chargeLabelAr: 'متعادل كهربائياً (0)',
      behaviorAr: 'متعادل (أيون ثنائي القطب)',
      direction: 'center_zero',
      electrodeTargetAr: 'يبقى في خط المنتصف (لا يهاجر)',
      migrationPercent: 0,
      ionicFormula: buildIonicFormula(aaId, clampedPh),
      // PATCH beta-rc2 Lot 3 : « يقارب » (approche) quand 0 < |pH−pHi| ≤ 0.15,
      // « يساوي » uniquement à égalité exacte.
      bacJustificationAr: `بما أن pH الوسط (${clampedPh}) ${diff === 0 ? 'يساوي' : 'يقارب ولا يساوي تماماً'} pHi لـ ${labelName} (${pHi}) ≈ ضمن مجال التسامح ±0.15، فإن شحنته الإجمالية معدومة (أيون ثنائي القطب)، لذا لا يهاجر ويبقى في منتصف شريط الهجرة الكهربائية.`,
    };
  }

  if (diff < 0) {
    // pH < pHi: acidic relative to pHi -> accepts H+ -> behaves as a BASE -> positive charge (+) -> migrates to Cathode (-)
    const magnitude = Math.min(92, Math.max(22, Math.round((Math.abs(diff) / 8) * 92)));
    return {
      pH: clampedPh,
      pHi,
      netChargeSign: 1,
      chargeLabelAr: 'شحنة موجبة (+)',
      behaviorAr: 'يسلك سلوك قاعدة (يكتسب H⁺)',
      direction: 'cathode_neg',
      electrodeTargetAr: 'يهاجر نحو القطب السالب (المهبط −)',
      migrationPercent: magnitude,
      ionicFormula: buildIonicFormula(aaId, clampedPh),
      bacJustificationAr: `بما أن pH الوسط (${clampedPh}) أصغر من pHi لـ ${labelName} (${pHi})، يسلك الحمض الأميني سلوك قاعدة فيكتسب بروتوناً (H⁺) فتصبح شحنته الإجمالية موجبة (+)، ومنه يهاجر نحو القطب السالب (المهبط −).`,
    };
  }

  // pH > pHi: basic relative to pHi -> loses H+ -> behaves as an ACID -> negative charge (-) -> migrates to Anode (+)
  const magnitude = Math.min(92, Math.max(22, Math.round((Math.abs(diff) / 8) * 92)));
  return {
    pH: clampedPh,
    pHi,
    netChargeSign: -1,
    chargeLabelAr: 'شحنة سالبة (−)',
    behaviorAr: 'يسلك سلوك حمض (يفقد H⁺)',
    direction: 'anode_pos',
    electrodeTargetAr: 'يهاجر نحو القطب الموجب (المصعد +)',
    migrationPercent: -magnitude,
    ionicFormula: buildIonicFormula(aaId, clampedPh),
    bacJustificationAr: `بما أن pH الوسط (${clampedPh}) أكبر من pHi لـ ${labelName} (${pHi})، يسلك الحمض الأميني سلوك حمض فيفقد بروتوناً (H⁺) فتصبح شحنته الإجمالية سالبة (−)، ومنه يهاجر نحو القطب الموجب (المصعد +).`,
  };
}

export interface PhiChallengeItem {
  id: string;
  aminoAcidId: AmphotericAminoAcid['id'];
  bufferPh: number;
  hintAr: string;
}

export const PHI_60S_CHALLENGES: PhiChallengeItem[] = [
  { id: 'phi-c1', aminoAcidId: 'glu', bufferPh: 6.0, hintAr: 'قارن pH=6.0 مع pHi(Glu)=3.22' },
  { id: 'phi-c2', aminoAcidId: 'lys', bufferPh: 6.0, hintAr: 'قارن pH=6.0 مع pHi(Lys)=9.74' },
  { id: 'phi-c3', aminoAcidId: 'ala', bufferPh: 6.0, hintAr: 'قارن pH=6.0 مع pHi(Ala)=6.00' },
  { id: 'phi-c4', aminoAcidId: 'glu', bufferPh: 2.0, hintAr: 'الوسط جدّ حامضي (pH=2.0 < 3.22)!' },
  { id: 'phi-c5', aminoAcidId: 'lys', bufferPh: 12.0, hintAr: 'الوسط جدّ قاعدي (pH=12.0 > 9.74)!' },
  { id: 'phi-c6', aminoAcidId: 'asp', bufferPh: 6.0, hintAr: 'قارن pH=6.0 مع pHi(Asp)=2.77' },
  { id: 'phi-c7', aminoAcidId: 'arg', bufferPh: 7.0, hintAr: 'قارن pH=7.0 مع pHi(Arg)=10.76' },
];

/* ============================================================================
 * P0-3: U4 IMMUNOLOGY — 4 SURGICALLY ISOLATED MICRO-PARCOURS + IL-2 INTERACTIVE MAP
 * ========================================================================== */

export type ImmunoTrackId = 'cmh' | 'abo_rh' | 'il2_coop' | 'vih';

export interface ImmunoMiniQuestion {
  id: string;
  promptAr: string;
  optionsAr: string[];
  correctIndex: number;
  explanationAr: string;
}

export interface ImmunoMicroParcours {
  id: ImmunoTrackId;
  orderNum: number;
  titleAr: string;
  subtitleAr: string;
  durationMin: number;
  essentialBulletsAr: string[];
  bacTrapAr: string;
  questions: ImmunoMiniQuestion[];
}

export interface Il2PathwayNode {
  id: 'cpa' | 'lt4' | 'lth' | 'lb_plasma' | 'lt8_ltc';
  labelAr: string;
  shortCode: string;
  receptorAr: string;
  secretionAr: string;
  roleAr: string;
  ifBlockedAr: string;
}

export const IL2_PATHWAY_NODES: Il2PathwayNode[] = [
  {
    id: 'cpa',
    labelAr: 'البالعة الكبيرة (CPA)',
    shortCode: 'CPA',
    receptorAr: 'CMH II + محدد المستضد',
    secretionAr: 'الإنترلوكين 1 (IL-1)',
    roleAr: 'تبتلع المستضد، تهضمه جزئياً، وتعرض محدداته على CMH II لتنشيط LT4 عبر IL-1.',
    ifBlockedAr: 'لا يحدث العرض المزدوج ولا يُفرز IL-1 → تتأخر الاستجابة النوعية بشدة.',
  },
  {
    id: 'lt4',
    labelAr: 'اللمفاوية LT4 المنتقاة',
    shortCode: 'LT4',
    receptorAr: 'TCR + CD4 + مستقبل IL-1',
    secretionAr: 'تتحفّز لإنتاج مستقبلات IL-2',
    roleAr: 'تتعرّف تعرّفاً مزدوجاً على المعقّد (CMH II — بيبتيد مستضدي) فتُنتقى نسيلياً.',
    ifBlockedAr: 'انقطاع كامل للحلقة المحورية (مثل حالة الإصابة بفيروس VIH) → عجز مناعي مزدوج!',
  },
  {
    id: 'lth',
    labelAr: 'الخلية المساعدة (LTh)',
    shortCode: 'LTh',
    receptorAr: 'تحفيز ذاتي بـ IL-2',
    secretionAr: 'الإنترلوكين 2 (IL-2)',
    roleAr: 'المحرّك المركزي للتعاون المناعي: تفرز IL-2 الذي يحفّز تكاثر وتمايز LB و LT8 المحسّستين.',
    ifBlockedAr: 'تتوقّف LB و LT8 عند مرحلة الانتقاء النسيلي ولا تتمايز إلى خلايا منفّذة (بلاسموسيت / LTc).',
  },
  {
    id: 'lb_plasma',
    labelAr: 'مسلك خلطي: LB ← بلاسموسيت',
    shortCode: 'LB → AC',
    receptorAr: 'BCR + مستقبل IL-2',
    secretionAr: 'أجسام مضادة نوعية (Ig)',
    roleAr: 'تتكاثر LB وتتمايز إلى خلايا بلازمية تفرز أجساماً مضادة تشكّل معقّدات مناعية تبطل مفعول المستضد وتسهّل بلعمته.',
    ifBlockedAr: 'غياب الأجسام المضادة السارية في المصل → عجز عن تعديل التوكسينات والفيروسات الحرة.',
  },
  {
    id: 'lt8_ltc',
    labelAr: 'مسلك خلوي: LT8 ← LTc',
    shortCode: 'LT8 → LTc',
    receptorAr: 'TCR + CD8 + مستقبل IL-2',
    secretionAr: 'بيرفورين + غرانزيم',
    roleAr: 'تتمايز LT8 إلى LTc تتعرّف تعرّفاً مزدوجاً على (CMH I — بيبتيد مستضدي) وتحدث قنوات بيرفورين تسبّب صدمة حلولية للخلية المصابة.',
    ifBlockedAr: 'تبقى الخلايا المصابة بالفيروس أو الخلايا السرطانية حيّة دون تخريب.',
  },
];

export const IMMUNO_MICRO_PARCOURS: ImmunoMicroParcours[] = [
  {
    id: 'cmh',
    orderNum: 1,
    titleAr: 'المنشأ الوراثي للـ CMH وتوافق الطعوم',
    subtitleAr: 'الصبغي 6 و15 · السيادة المشتركة · CMH I مقابل CMH II',
    durationMin: 4,
    essentialBulletsAr: [
      'مورثات CMH تقع على الصبغي رقم 6 (مورثات A, B, C للـ CMH I و DP, DQ, DR للـ CMH II)، بينما السلسلة β2m للـ CMH I تشفّرها مورثة على الصبغي 15.',
      'تتميّز مورثات CMH بـ 3 خصائص تضمن تفرد كل فرد: تعدد المورثات + تعدد الأليلات + غياب السيادة (سيادة مشتركة).',
      'CMH I موجود على جميع الخلايا ذات النواة (عرض لـ LT8)، و CMH II محصور في CPA و LB (عرض لـ LT4).',
    ],
    bacTrapAr:
      'الكريات الدموية الحمراء لا تحتوي على نواة، إذن لا تحمل جزيئات CMH على غشائها (تُميّز بنظام ABO و Rh فقط).',
    questions: [
      {
        id: 'cmh-q1',
        promptAr: 'لماذا يرفض جسم المتلقي طعماً جلدياً مأخوذاً من أخيه (غير التوأم الحقيقي)؟',
        optionsAr: [
          'بسبب اختلاف جزيئات CMH الناتج عن التنوع الأليلي والسيادة المشتركة لمورثات الصبغي 6',
          'لأن الكريات الحمراء للمعطي تحتوي على CMH II مختلف',
          'بسبب غياب مورثة الصبغي 15 عند المتلقي',
        ],
        correctIndex: 0,
        explanationAr:
          'تعدد الأليلات والسيادة المشتركة يجعلان احتمال تطابق CMH بين شقيقين غير توأمين ضعيفاً (1/4 فقط)، فيُعتبر الطعم لاذاتاً وتُخرّبه LTc.',
      },
      {
        id: 'cmh-q2',
        promptAr: 'أي ثنائية (خلية عارضة / خلية متعرّفة) صحيحة علمياً في الباك؟',
        optionsAr: [
          'خلية مصابة تعرض على CMH II ← تتعرّف عليها LT8',
          'خلية مصابة تعرض على CMH I ← تتعرّف عليها LT8 (عبر TCR + CD8)',
          'بالعة كبيرة تعرض على CMH I ← تتعرّف عليها LT4',
        ],
        correctIndex: 1,
        explanationAr:
          'القاعدة الذهبية: CMH I ↔ CD8 (LT8/LTc) و CMH II ↔ CD4 (LT4). حفظ هذا التكامل يمنع أخطر خطأ في المناعة.',
      },
    ],
  },
  {
    id: 'abo_rh',
    orderNum: 2,
    titleAr: 'نظام ABO و Rhésus بالآلية الإنزيمية',
    subtitleAr: 'المورثة H · الإنزيمات A و B · فكرة الأم سالبة Rh',
    durationMin: 4,
    essentialBulletsAr: [
      'المورثة H (الصبغي 19) تشفّر لإنزيم H يحوّل الطليعة السكرية إلى «مادة H». غياب الأليل H (نمط hh) يعطي زمرة بومباي (O ظاهرياً حتى لو وُجد الأليل A أو B).',
      'المورثة ABO (الصبغي 9) تشفّر لإنزيم A (يضيف N-أسيتيل غلاكتوزأمين للمادة H) أو إنزيم B (يضيف غلاكتوز)، بينما الأليل O يعطي إنزيماً غير وظيفي.',
      'عامل Rh (الصبغي 1): في الحمل الأول لأم Rh⁻ بجنين Rh⁺ يحدث تحسّس عند الولادة (تشكّل LB ذاكرة)، وفي الحمل الثاني بجنين Rh⁺ تعبر أجسام مضادة ضد D المشيمة وتخرّب كريات الجنين.',
    ],
    bacTrapAr:
      'الإنزيمات A و B لا تركّب السكر مباشرة من العدم؛ بل تشترط وجود «المادة H» كركيزة أولى.',
    questions: [
      {
        id: 'abo-q1',
        promptAr: 'فرد نمطه الوراثي (hh ; IA//IB) — ما هي زمرته الدموية الظاهرية ولماذا؟',
        optionsAr: [
          'زمرة AB لأن لديه الأليلين IA و IB',
          'زمرة O (نمط بومباي) لغياب إنزيم H وبالتالي غياب المادة H اللازمة لتثبيت السكرين A و B',
          'زمرة A فقط لأن الأليل IA سائد',
        ],
        correctIndex: 1,
        explanationAr:
          'رغم وجود الإنزيمين A و B الوظيفيين، فإن غياب المادة H (بسبب النمط hh) يمنع تثبيت السكريات النهائية فتبقى الكرية بدون مستضدات A أو B.',
      },
      {
        id: 'abo-q2',
        promptAr: 'لماذا لا يُصاب الجنين الأول (Rh⁺) لأم (Rh⁻) بانحلال الدم بينما يكون الجنين الثاني (Rh⁺) في خطر؟',
        optionsAr: [
          'لأن الأم Rh⁻ لا تمتلك أجساماً مضادة ضد D طبيعياً؛ يتحسّس جهازها عند الولادة الأولى فتكون الاستجابة في الحمل الثاني ثانوية سريعة وقوية',
          'لأن المشيمة تمنع دائماً مرور الأجسام المضادة في الحمل الأول فقط',
          'لأن مستضد Rh يظهر فقط عند الطفل الثاني',
        ],
        correctIndex: 0,
        explanationAr:
          'الأجسام المضادة ضد D لا توجد فطرياً مثل ضد A و ضد B؛ تتشكل بعد اختلاط الدم أثناء الولادة الأولى (ذاكرة مناعية)، لذا يُحقن مصل مضاد لـ D للأم خلال 72 ساعة بعد الولادة الأولى.',
      },
    ],
  },
  {
    id: 'il2_coop',
    orderNum: 3,
    titleAr: 'التعاون المناعي بالإنترلوكين 2 (مخطط تفاعلي)',
    subtitleAr: 'انقر كل خلية في المخطط + تحدّي «ماذا لو غاب IL-2؟»',
    durationMin: 4,
    essentialBulletsAr: [
      'المرحلة 1 (الانتقاء النسيلي): تتعرّف LB مباشرة على المستضد، وتتعرّف LT8 و LT4 تعرّفاً مزدوجاً عبر CMH I و CMH II.',
      'المرحلة 2 (التحفيز والتكاثر): تفرز LTh الإنترلوكين 2 (IL-2) الذي يرتبط بمستقبلاته الغشائية على LB و LT8 المحسّستين فقط.',
      'المرحلة 3 (التمايز والتنفيذ): LB ← بلاسموسيت (أجسام مضادة)؛ LT8 ← LTc (بيرفورين + غرانزيم).',
    ],
    bacTrapAr:
      'الـ IL-2 يؤثر فقط على الخلايا التي ركّبت مستقبلات IL-2 بعد تماسّها مع المستضد (لذلك يحافظ على نوعية الاستجابة).',
    questions: [
      {
        id: 'il2-q1',
        promptAr: 'في تجربة غرفة ماربروك، نضع LB في الغرفة السفلى و LT4 في الغرفة العليا مفصولتين بغشاء يسمح بمرور الجزيئات دون الخلايا — نلاحظ إنتاجاً كبيراً للأجسام المضادة. ماذا نثبت؟',
        optionsAr: [
          'أن التعاون بين LT4 و LB يتم عبر وسائط كيميائية ذائبة (IL-2) دون شرط التماس المباشر',
          'أن LT4 تتحوّل مباشرة إلى بلاسموسيت',
          'أن LB لا تحتاج إطلاقاً إلى LT4 للتكاثر والتمايز',
        ],
        correctIndex: 0,
        explanationAr:
          'مرور IL-2 عبر الغشاء النفوذ للجزيئات حفّز تكاثر وتمايز LB المنتقاة إلى بلاسموسيت منتجة للأجسام المضادة.',
      },
      {
        id: 'il2-q2',
        promptAr: 'لماذا لا يُحفّز IL-2 المفرز في الدم جميع اللمفاويات LB و LT8 الموجودة في الجسم؟',
        optionsAr: [
          'لأن مستقبلات IL-2 لا تُركّب إلا على سطح اللمفاويات التي تمّ انتقاؤها (المحسّسة بالمستضد)',
          'لأن IL-2 يتخرّب فور خروجه من LT4',
          'لأن اللمفاويات الأخرى لا تملك نواة',
        ],
        correctIndex: 0,
        explanationAr:
          'تركيب مستقبلات IL-2 مشروط بالانتقاء النسيلي، مما يضمن تضخيم النسيلة النوعية للمستضد فقط.',
      },
    ],
  },
  {
    id: 'vih',
    orderNum: 4,
    titleAr: 'دورة فيروس VIH والعجز المناعي المكتسب',
    subtitleAr: 'تثبّت gp120/CD4 · الناسخة العكسية · انهيار LT4 (<200)',
    durationMin: 4,
    essentialBulletsAr: [
      'يستهدف VIH أساساً الخلايا LT4 والبالعات الكبيرة لوجود تكامل بنيوي بين بروتينه الغشائي gp120 والمستقبل الغشائي CD4.',
      'داخل الخلية، يحوّل إنزيم «الناسخة العكسية» (Transcriptase inverse) الـ ARN الفيروسي إلى ADN فيروسي يندمج في ADN الخلية بواسطة إنزيم «الإنتغراز».',
      'عندما ينخفض عدد LT4 تحت 200 خلية/مم³، ينعدم إفراز IL-2 فتنهار المناعتان الخلطية والخلوية معاً وتظهر الأمراض الانتهازية.',
    ],
    bacTrapAr:
      'الفيروس لا يُضعف المناعة الخلوية فقط؛ بل يضرب الخلطية والخلوية معاً لأن LT4 هي مصدر IL-2 لكليهما.',
    questions: [
      {
        id: 'vih-q1',
        promptAr: 'ما هو الهدف العلاجي الدقيق لدواء AZT (مثبّط تنافسي يشبه نكليوتيدة التايميدين) ضد فيروس VIH؟',
        optionsAr: [
          'منع ارتباط gp120 بـ CD4 على الغشاء الهيولي',
          'تثبيط إنزيم الناسخة العكسية ومنع استنساخ الـ ARN الفيروسي إلى ADN فيروسي',
          'تخريب الأجسام المضادة ضد VIH في المصل',
        ],
        correctIndex: 1,
        explanationAr:
          'يتنافس AZT مع النكليوتيدات الطبيعية على الموقع الفعّال لإنزيم الناسخة العكسية، فيوقف استطالة الـ ADN الفيروسي وتكاثر الفيروس.',
      },
      {
        id: 'vih-q2',
        promptAr: 'في مرحلة العجز المناعي (السيدا)، لماذا تنخفض كمية الأجسام المضادة ضد VIH رغم استمرار وجود الفيروس بكثرة؟',
        optionsAr: [
          'لأن انخفاض عدد LT4 تحت العتبة يؤدي لنقص حاد في IL-2، فلا تتحفّز LB للتكاثر والتمايز إلى بلاسموسيت',
          'لأن الفيروس يدمّر الأجسام المضادة مباشرة بإنزيم الإنتغراز',
          'لأن LB تتحوّل إلى خلايا عصبية',
        ],
        correctIndex: 0,
        explanationAr:
          'بدون LT4 ← بدون IL-2 ← توقّف تمايز LB إلى بلاسموسيت وتوقّف تمايز LT8 إلى LTc ← انهيار مناعي شامل.',
      },
    ],
  },
];

/* ============================================================================
 * P1-1: U1 INHIBITORS & ANAGENE TARGETED BLOCKAGE MINI-CASES
 * ========================================================================== */

export type U1BlockedStageId =
  | 'transcription'
  | 'aa_activation'
  | 'translation_ribosome'
  | 'nonsense_mutation';

export interface U1BlockageCase {
  id: string;
  moleculeOrToolAr: string;
  bacRefAr: string;
  scenarioAr: string;
  /** Optional Anagene aligned sequences for visual sequence-diff inspection */
  anageneCompare?: {
    labelNormalAr: string;
    seqNormal: string[];
    labelMutantAr: string;
    seqMutant: string[];
    highlightIdx: number;
  };
  correctStage: U1BlockedStageId;
  stageOptions: { id: U1BlockedStageId; labelAr: string }[];
  correctJustificationIndex: number;
  justificationOptionsAr: string[];
  officialTakeawayAr: string;
}

const STANDARD_U1_STAGE_OPTIONS: { id: U1BlockedStageId; labelAr: string }[] = [
  { id: 'transcription', labelAr: 'مرحلة الاستنساخ (النواة)' },
  { id: 'aa_activation', labelAr: 'تنشيط الأحماض الأمينية (الهيولى)' },
  { id: 'translation_ribosome', labelAr: 'الترجمة على مستوى الريبوزوم' },
  { id: 'nonsense_mutation', labelAr: 'توقّف مبكر للترجمة بسبب طفرة بدون معنى' },
];

export const U1_INHIBITOR_ANAGENE_CASES: U1BlockageCase[] = [
  {
    id: 'u1-ricine',
    moleculeOrToolAr: 'سمّ الريسين (Ricine)',
    bacRefAr: 'فكرة باك 2020 · الأكثر طلباً',
    scenarioAr:
      'في خلايا معالجة بالريسين، بقي معدل دمج اليوريدين المشع طبيعياً (100%)، بينما انخفض دمج الأحماض الأمينية المشعة إلى 0% مع رصد تخريب رابطة في الـ ARNr 28S لتحت الوحدة الكبرى للريبوزوم.',
    correctStage: 'translation_ribosome',
    stageOptions: STANDARD_U1_STAGE_OPTIONS,
    correctJustificationIndex: 1,
    justificationOptionsAr: [
      'لأن اليوريدين المشع خاص بالـ ADN فتوقف الاستنساخ.',
      'بقاء دمج اليوريدين طبيعياً يثبت سلامة الاستنساخ، وتخريب ARNr 28S في تحت الوحدة الكبرى يعطّل نشاط الريبوزوم في مرحلة الترجمة.',
      'لأن الريسين يمنع خروج ARNm من الثقوب النووية فقط.',
    ],
    officialTakeawayAr:
      'القاعدة: اليوريدين المشع (U) = مؤشر الاستنساخ؛ الأحماض الأمينية المشعة = مؤشر الترجمة.',
  },
  {
    id: 'u1-amanitine',
    moleculeOrToolAr: 'الألفا أمانيتين (α-amanitine)',
    bacRefAr: 'فكرة باك كلاسيكية',
    scenarioAr:
      'معالجة خلايا فطرية بالألفا أمانيتين أدت إلى انعدام تشكّل الـ ARNm. وعندما حقنّا ARNm جاهزاً في هيولى نفس الخلايا المعالجة، عاد تركيب البروتين بنسبة 100%.',
    correctStage: 'transcription',
    stageOptions: STANDARD_U1_STAGE_OPTIONS,
    correctJustificationIndex: 0,
    justificationOptionsAr: [
      'عودة تركيب البروتين عند حقن ARNm جاهز تثبت سلامة جهاز الترجمة، وأن المادة تثبّط إنزيم ARN بوليميراز المسؤول عن الاستنساخ.',
      'المادة تدمّر الريبوزومات وتمنع تشكّل متعدد الريبوزوم.',
      'المادة تمنع ارتباط الحمض الأميني بـ ARNt.',
    ],
    officialTakeawayAr:
      'تجربة «حقن ARNm جاهز» هي الدليل الحاسم في الباك لإثبات أن الخلل في الاستنساخ وليس في الترجمة.',
  },
  {
    id: 'u1-indolmycine',
    moleculeOrToolAr: 'المضاد الحيوي إندولميسين (Indolmycine)',
    bacRefAr: 'فكرة المضادات الحيوية (أفكار الباك)',
    scenarioAr:
      'يشبه الإندولميسين بنيوياً الحمض الأميني تريبتوفان (Trp). في وجوده، يتشكّل الـ ARNm بشكل طبيعي وتتثبّت الريبوزومات، لكن تنعدم معقدات (Trp—ARNt) وتتوقف السلسلة عند أول رامزة UGG.',
    correctStage: 'aa_activation',
    stageOptions: STANDARD_U1_STAGE_OPTIONS,
    correctJustificationIndex: 2,
    justificationOptionsAr: [
      'الإندولميسين يخرّب رامزة UGG على الـ ARNm.',
      'الإندولميسين يوقف حركة إنزيم ARN بوليميراز.',
      'بسبب التشابه البنيوي مع التريبتوفان، يتنافس الإندولميسين معه على الموقع الفعّال لإنزيم التنشيط (أمينوأسيل ARNt سنتيتاز) فيمنع تشكيل معقّد (حمض أميني—ARNt).',
    ],
    officialTakeawayAr:
      'كل مضاد حيوي يشبه حمضاً أمينياً يُفكّر فوراً في: تثبيط تنافسي لإنزيم تنشيط الأحماض الأمينية!',
  },
  {
    id: 'u1-anagene',
    moleculeOrToolAr: 'تحليل مقارنة برنامج Anagène',
    bacRefAr: 'قراءة الطفرات في Anagène',
    scenarioAr:
      'أظهرت مقارنة تتابع الـ ARNm بين الأليل العادي والأليل الطافر استبدال القاعدة C بالقاعدة U في الرامزة رقم 4 (CAG ← UAG). ما هو الخلل الناتج؟',
    anageneCompare: {
      labelNormalAr: 'ARNm عادي',
      seqNormal: ['AUG', 'GGC', 'ACU', 'CAG', 'UUC', 'GAA'],
      labelMutantAr: 'ARNm طافر',
      seqMutant: ['AUG', 'GGC', 'ACU', 'UAG', 'UUC', 'GAA'],
      highlightIdx: 3,
    },
    correctStage: 'nonsense_mutation',
    stageOptions: STANDARD_U1_STAGE_OPTIONS,
    correctJustificationIndex: 0,
    justificationOptionsAr: [
      'استبدال C بـ U حوّل رامزة الغلوتامين (CAG) إلى رامزة توقّف (UAG) ← طفرة بدون معنى تؤدي إلى توقّف مبكر للترجمة وإنتاج بروتين قصير غير وظيفي.',
      'طفرة صامتة لأنها استبدال قاعدة واحدة فقط فلا يتغيّر البروتين.',
      'طفرة حذف أدت إلى إزاحة إطار القراءة وطول زائد في البروتين.',
    ],
    officialTakeawayAr:
      'احفظ رامزات التوقف الثلاث عن ظهر قلب في قراءة Anagène: UAA · UAG · UGA.',
  },
];

/* ============================================================================
 * P1-2: U3 KINETIC CURVES & INHIBITORS + U5 ION FLUXES MICRO-QUIZZES
 * ========================================================================== */

export interface PrecisionMicroQuestion {
  id: string;
  unitId: 'u3' | 'u5';
  visualKind:
    | 'u3_competitive'
    | 'u3_noncompetitive'
    | 'u3_ph_ionization'
    | 'u3_temp_denature'
    | 'u5_resting_pump'
    | 'u5_action_depol'
    | 'u5_action_repol'
    | 'u5_integration';
  titleAr: string;
  promptAr: string;
  optionsAr: string[];
  correctIndex: number;
  barèmeKeyAr: string;
}

export const U3_ENZYME_KINETIC_QUIZ: PrecisionMicroQuestion[] = [
  {
    id: 'u3-q1',
    unitId: 'u3',
    visualKind: 'u3_competitive',
    titleAr: 'منحنى Vi = f([S]) في وجود مثبّط تنافسي',
    promptAr:
      'عند إضافة مثبّط تنافسي ورفع تركيز الركيزة [S] تدريجياً إلى قيم عالية، كيف يتغيّر المنحنى مقارنة بالشاهد؟',
    optionsAr: [
      'تنخفض Vmax إلى النصف ولا يمكن استرجاعها مهما زاد [S]',
      'تبقى Vmax ثابتة (يمكن بلوغها عند [S] عالٍ) بينما ترتفع قيمة Km ظاهرياً',
      'تزداد Vmax وتنعدم Km',
    ],
    correctIndex: 1,
    barèmeKeyAr:
      'كلمة مفتاحية في التنقيط: المثبّط التنافسي يشغل الموقع الفعّال مؤقتاً، لذا زيادة [S] تزيحه فتُسترجع Vmax لكن مع تزايد Km.',
  },
  {
    id: 'u3-q2',
    unitId: 'u3',
    visualKind: 'u3_noncompetitive',
    titleAr: 'منحنى Vi = f([S]) في وجود مثبّط لا تنافسي',
    promptAr:
      'يرتبط المثبّط اللا تنافسي بموقع خارج الموقع الفعّال فيغيّر البنية الفراغية للموقع الفعّال. ما أثره على Vmax؟',
    optionsAr: [
      'تنخفض Vmax بشكل دائم ولا تُسترجع حتى عند تراكيز مرتفعة جداً من الركيزة',
      'تبقى Vmax ثابتة تماماً مثل الشاهد',
      'يرتفع النشاط الإنزيمي بزيادة تركيز المثبّط',
    ],
    correctIndex: 0,
    barèmeKeyAr:
      'لأن المثبّط لا ينافس الركيزة على الموقع الفعّال بل يعطّل نسبة من جزيئات الإنزيم، تنخفض Vmax حتماً.',
  },
  {
    id: 'u3-q3',
    unitId: 'u3',
    visualKind: 'u3_ph_ionization',
    titleAr: 'تأثير الـ pH المتطرف على الموقع الفعّال',
    promptAr:
      'لماذا تنعدم السرعة الابتدائية Vi عند pH بعيد جداً عن الـ pH الأمثل (مثلاً pH = 2 لإنزيم مثالي عند pH = 7)؟',
    optionsAr: [
      'لأن الـ pH يكسّر الروابط الببتيدية بين جميع الأحماض الأمينية',
      'لأن تغيّر الـ pH يغيّر الحالة الكهربائية (تأيّن) جذور الأحماض الأمينية للموقع الفعّال فيمنع التكامل البنيوي وتشكّل المعقّد (E-S)',
      'لأن الركيزة تتبخر عند pH = 2',
    ],
    correctIndex: 1,
    barèmeKeyAr:
      'الجملة الذهبية للمصحّح: تغيّر درجة الحموضة يغيّر الحالة الكهربائية للمجموعات الجانبية (جذور) الموقع الفعّال ← فقدان التكامل البنيوي.',
  },
  {
    id: 'u3-q4',
    unitId: 'u3',
    visualKind: 'u3_temp_denature',
    titleAr: 'الفرق الحاسم: حرارة منخفضة (0°C) مقابل مرتفعة (70°C)',
    promptAr:
      'أعدنا إنزيمين إلى حرارتهما المثلى (37°C): الأول كان عند 0°C والثاني عند 70°C. ما النتيجة الصحيحة؟',
    optionsAr: [
      'كلاهما يستعيد نشاطه 100% لأن تأثير الحرارة عكوس دائماً',
      'الأول يستعيد نشاطه (تثبيط عكوس لقلة الحركة الحرارية)، والثاني لا يستعيده (تخريب غير عكوس لروابط البنية الفراغية)',
      'الثاني فقط يستعيد نشاطه لأن الحرارة تنشّط الإنزيم',
    ],
    correctIndex: 1,
    barèmeKeyAr:
      'مفتاح التنقيط: الحرارة المنخفضة = توقّف عكوس (نقص التصادمات)؛ الحرارة المرتفعة = تخريب غير عكوس للروابط الضعيفة (هيدروجينية/شاردية).',
  },
];

export const U5_ION_FLUX_QUIZ: PrecisionMicroQuestion[] = [
  {
    id: 'u5-q1',
    unitId: 'u5',
    visualKind: 'u5_resting_pump',
    titleAr: 'ثبات كمون الراحة (-70 mV) — النقطة الأكثر تعقيداً في و5',
    promptAr:
      'ما الذي يضمن ثبات كمون الراحة (-70 mV) رغم وجود قنوات ميز (تسرّب) مفتوحة باستمرار لشوارد K⁺ و Na⁺؟',
    optionsAr: [
      'قنوات Na⁺ الفولطية المفتوحة دائماً',
      'مضخة Na⁺/K⁺ ATPase التي تنقل عكس تدرّج التركيز (إخراج 3 Na⁺ وإدخال 2 K⁺) باستهلاك ATP',
      'توقف انتقال جميع الشوارد عبر الغشاء في حالة الراحة',
    ],
    correctIndex: 1,
    barèmeKeyAr:
      'في كمون الراحة يُشترط ذكر آليتين معاً: 1) قنوات الميز المفتوحة باستمرار (عدد قنوات K⁺ أكبر) + 2) مضخة Na⁺/K⁺ المستهلكة للـ ATP (3 Na⁺ للخارج / 2 K⁺ للداخل).',
  },
  {
    id: 'u5-q2',
    unitId: 'u5',
    visualKind: 'u5_action_depol',
    titleAr: 'مرحلة زوال الاستقطاب في كمون العمل',
    promptAr:
      'عند وصول تنبيه يفوق العتبة، ما سبب الارتفاع السريع للكمون الغشائي من -70 mV نحو +30 mV؟',
    optionsAr: [
      'انفتاح القنوات الفولطية لـ Na⁺ وحدوث تدفق داخلي سريع لشوارد Na⁺ حسب تدرّج التركيز',
      'انفتاح القنوات الفولطية لـ K⁺ وخروج شوارد K⁺',
      'انفتاح قنوات Cl⁻ الكيميائية ودخول شوارد الكلور',
    ],
    correctIndex: 0,
    barèmeKeyAr:
      'زوال الاستقطاب = انفتاح القنوات المرتبطة بالفولطية لـ Na⁺ ← تدفق داخلي (تركيز Na⁺ خارجاً أكبر).',
  },
  {
    id: 'u5-q3',
    unitId: 'u5',
    visualKind: 'u5_action_repol',
    titleAr: 'مرحلة عودة الاستقطاب وفرط الاستقطاب',
    promptAr:
      'ما الآلية المسؤولة عن عودة الاستقطاب ثم فرط الاستقطاب المؤقت في نهاية كمون العمل؟',
    optionsAr: [
      'دخول شوارد Ca²⁺ عبر القنوات الكيميائية',
      'انغلاق القنوات الفولطية لـ Na⁺ وانفتاح القنوات الفولطية لـ K⁺ (تدفق خارجي لـ K⁺ يتأخر انغلاقها قليلاً فيسبب فرط الاستقطاب)',
      'توقف عمل مضخة Na⁺/K⁺',
    ],
    correctIndex: 1,
    barèmeKeyAr:
      'عودة الاستقطاب = انغلاق قنوات Na⁺ الفولطية + تدفق خارجي لـ K⁺ عبر قنوات K⁺ الفولطية (تأخّر انغلاقها يفسّر فرط الاستقطاب).',
  },
  {
    id: 'u5-q4',
    unitId: 'u5',
    visualKind: 'u5_integration',
    titleAr: 'الإدماج العصبي (PPSE + PPSI) في القطعة الابتدائية SI',
    promptAr:
      'وصلت إلى عصبون بعد مشبكي في نفس اللحظة: مشبكان منبّهان (PPSE = +12 mV لكل منهما) ومشبك مثبّط (PPSI = -10 mV). علماً أن عتبة توليد كمون العمل هي +15 mV فوق كمون الراحة — ماذا يحدث في SI؟',
    optionsAr: [
      'المحصلة الجبرية (+14 mV) أقل من العتبة (+15 mV) ← لا يتولّد كمون عمل في المحور الأسطواني',
      'يتولّد كمون عمل فوراً لأن عدد المشابك المنبّهة أكبر من المثبّطة',
      'ينعدم كمون الراحة نهائياً في الغشاء',
    ],
    correctIndex: 0,
    barèmeKeyAr:
      'التجميع الفضائي = مجموع جبري (+12 + 12 − 10 = +14 mV < +15 mV) ← لا تبلغ المحصلة العتبة فلا ينتشر كمون عمل (PPSE ناتج عن دخول Na⁺؛ PPSI عن دخول Cl⁻).',
  },
];

/* ============================================================================
 * P2: 2AS PREREQUISITE FLASH DIAGNOSTIC (3 QUESTIONS -> CONDITIONAL 2AS REMINDER)
 * ========================================================================== */

export interface Prereq2AsQuestion {
  id: string;
  promptAr: string;
  optionsAr: string[];
  correctIndex: number;
  /** Targeted 2AS lightning reminder unlocked ONLY if student misses this question */
  reminder2AsTitleAr: string;
  reminder2AsBodyAr: string;
}

export interface UnitPrereq2AsPack {
  chapterId: ProgramChapterId;
  unitLabelAr: string;
  topic2AsAr: string;
  questions: Prereq2AsQuestion[];
}

export const PREREQ_2AS_PACKS: Partial<Record<ProgramChapterId, UnitPrereq2AsPack>> = {
  u1: {
    chapterId: 'u1',
    unitLabelAr: 'تركيب البروتين',
    topic2AsAr: 'مكتسبات 2 ثانوي: بنية الـ ADN والطفرات',
    questions: [
      {
        id: 'p2-u1-1',
        promptAr: 'في جزيئة الـ ADN (2 ثانوي)، ما هو التكامل الصحيح بين القواعد الآزوتية وعدد الروابط الهيدروجينية؟',
        optionsAr: [
          'A مع T برابطتين، و C مع G بثلاث روابط',
          'A مع U برابطتين، و C مع G برابطة واحدة',
          'A مع G بثلاث روابط، و C مع T برابطتين',
        ],
        correctIndex: 0,
        reminder2AsTitleAr: 'تذكير 2 ثانوي: بنية الـ ADN',
        reminder2AsBodyAr:
          'الـ ADN سلسلتان متعاكستان في الاتجاه متكاملتان: A=T (رابطتان هيدروجينيتان) و C≡G (3 روابط). نسبة (A+T)/(C+G) تختلف من نوع لآخر.',
      },
      {
        id: 'p2-u1-2',
        promptAr: 'كيف تُحدّد المورثة (قطعة من الـ ADN) النمط الظاهري على المستوى الجزيئي؟',
        optionsAr: [
          'بإنتاج سكريات مباشرة من النكليوتيدات',
          'بإشرافها على تركيب بروتين نوعي يحدّد الصفة على المستوى الجزيئي فالخلوي فالعضوي',
          'بتغيير عدد الصبغيات في كل انقسام',
        ],
        correctIndex: 1,
        reminder2AsTitleAr: 'تذكير 2 ثانوي: العلاقة بين النمط المورثي والظاهري',
        reminder2AsBodyAr:
          'المورثة (نمط مورثي) ← تتحكّم في تركيب بروتين محدّد (نمط ظاهري جزيئي) ← يحدّد شكل الخلية ووظيفتها (خلوي) ← يظهر كصفة على العضوية (عضوي).',
      },
      {
        id: 'p2-u1-3',
        promptAr: 'ما هو التعريف الدقيق للطفرة الوراثية في برنامج 2 ثانوي؟',
        optionsAr: [
          'تغيّر فجائي في تتابع النكليوتيدات على مستوى المورثة (استبدال، حذف، أو إضافة)',
          'انقسام خلوي عادي ينتج خليتين متماثلتين',
          'تغيّر مؤقت في درجة حرارة الخلية',
        ],
        correctIndex: 0,
        reminder2AsTitleAr: 'تذكير 2 ثانوي: الطفرات ومنشأ الأليلات',
        reminder2AsBodyAr:
          'الطفرة هي تغيّر في تتابع نكليوتيدات الـ ADN (استبدال / حذف / إضافة)، وهي المصدر الأساسي لظهور أليلات جديدة قد تغيّر البروتين الناتج.',
      },
    ],
  },
  u2: {
    chapterId: 'u2',
    unitLabelAr: 'العلاقة بين بنية ووظيفة البروتين',
    topic2AsAr: 'مكتسبات 2 ثانوي: النمط الظاهري الجزيئي ومرض فقر الدم المنجلي',
    questions: [
      {
        id: 'p2-u2-1',
        promptAr: 'في مثال فقر الدم المنجلي (2 ثانوي)، أدى استبدال حمض أميني واحد (Glu ← Val) في الهيموغلوبين إلى:',
        optionsAr: [
          'عدم تغيّر شكل البروتين إطلاقاً',
          'تغيّر البنية الفراغية للـ HbS فتتشكل ألياف صلبة تغيّر شكل الكرية الحمراء إلى منجلي',
          'تحوّل الهيموغلوبين إلى جزيئة ADN',
        ],
        correctIndex: 1,
        reminder2AsTitleAr: 'تذكير 2 ثانوي: استبدال حمض أميني واحد (HbA ← HbS)',
        reminder2AsBodyAr:
          'استبدال Glu (محب للماء) بـ Val (كاره للماء) في الموضع 6 يغيّر الروابط الفراغية ويجعل جزيئات HbS تتجمع كألياف، مما يثبت أن البنية الفراغية تتحكّم في الوظيفة.',
      },
      {
        id: 'p2-u2-2',
        promptAr: 'ما اسم الرابطة التكافؤية التي تربط بين حمضين أمينيين متتاليين لتشكيل سلسلة ببتيدية؟',
        optionsAr: [
          'الرابطة الهيدروجينية',
          'الرابطة الببتيدية (-CO-NH-) مع تحرير جزيئة ماء',
          'الرابطة الكبريتية الثنائية',
        ],
        correctIndex: 1,
        reminder2AsTitleAr: 'تذكير 2 ثانوي: تشكّل الرابطة الببتيدية',
        reminder2AsBodyAr:
          'تتشكل الرابطة الببتيدية بين المجموعة الكربوكسيلية (-COOH) للحمض الأميني الأول والمجموعة الأمينية (-NH2) للثاني مع تحرير جزيئة H2O.',
      },
      {
        id: 'p2-u2-3',
        promptAr: 'ما الجزء المتغيّر الذي يميّز حمضاً أمينياً عن آخر من بين الـ 20 حمضاً أمينياً؟',
        optionsAr: [
          'الوظيفة الكربوكسيلية (-COOH)',
          'الوظيفة الأمينية (-NH2)',
          'السلسلة الجانبية أو الجذر (R)',
        ],
        correctIndex: 2,
        reminder2AsTitleAr: 'تذكير 2 ثانوي: الصيغة العامة للحمض الأميني',
        reminder2AsBodyAr:
          'كل الأحماض الأمينية تشترك في جزء ثابت (NH2-CH-COOH) وتختلف في الجذر المتغيّر (R)، وهو الذي يحدّد خصائصها (حامضية، قاعدية، متعادلة) وروابط البنية الفراغية.',
      },
    ],
  },
  u3: {
    chapterId: 'u3',
    unitLabelAr: 'النشاط الإنزيمي للبروتينات',
    topic2AsAr: 'مكتسبات 2 ثانوي: طبيعة الإنزيمات وشروط التفاعل الحيوي',
    questions: [
      {
        id: 'p2-u3-1',
        promptAr: 'ما هي الطبيعة الكيميائية للإنزيمات الحيوية (وسائط حيوية)؟',
        optionsAr: [
          'بروتينات ذات بنية فراغية نوعية',
          'سكريات بسيطة قابلة للذوبان',
          'دهون فسفورية غشائية',
        ],
        correctIndex: 0,
        reminder2AsTitleAr: 'تذكير 2 ثانوي: الطبيعة البروتينية للإنزيم',
        reminder2AsBodyAr:
          'الإنزيم وسيط حيوي ذو طبيعة بروتينية يُسرّع التفاعلات الكيميائية في شروط حيوية ملائمة ولا يُستهلك أثناء التفاعل.',
      },
      {
        id: 'p2-u3-2',
        promptAr: 'هل يتغيّر تركيز الإنزيم أو يُستهلك في نهاية التفاعل الكيميائي الذي يحفّزه؟',
        optionsAr: [
          'نعم، يختفي الإنزيم كلياً بعد التفاعل',
          'لا، يخرج الإنزيم سليماً في نهاية التفاعل ويمكنه تحفيز جزيئات ركيزة أخرى',
          'يتحوّل الإنزيم إلى ناتج التفاعل',
        ],
        correctIndex: 1,
        reminder2AsTitleAr: 'تذكير 2 ثانوي: خاصية الوسيط الحيوي',
        reminder2AsBodyAr:
          'يعمل الإنزيم بتراكيز ضئيلة جداً لأنه يُحرّر سليماً في نهاية التفاعل (E + S ⇌ ES → E + P).',
      },
      {
        id: 'p2-u3-3',
        promptAr: 'لماذا يؤثّر إنزيم الأميلاز على النشاء فقط ولا يؤثّر على البروتينات؟',
        optionsAr: [
          'بسبب النوعية المزدوجة للإنزيم (نوعي تجاه مادة التفاعل وتجاه نوع التفاعل)',
          'لأن النشاء أكبر حجماً من البروتين',
          'لأن البروتينات لا توجد في الفم',
        ],
        correctIndex: 0,
        reminder2AsTitleAr: 'تذكير 2 ثانوي: التخصص الوظيفي النوعي',
        reminder2AsBodyAr:
          'للإنزيم موقع فعّال ذو بنية فراغية تتكامل نوعياً مع ركيزة محددة، مما يمنحه نوعية تجاه الركيزة ونوعية تجاه نوع التفاعل.',
      },
    ],
  },
  u4: {
    chapterId: 'u4',
    unitLabelAr: 'الدفاع عن الذات (المناعة)',
    topic2AsAr: 'مكتسبات 2 ثانوي: الصبغيات، السيادة المشتركة والانقسام الخيطي',
    questions: [
      {
        id: 'p2-u4-1',
        promptAr: 'ماذا تعني «السيادة المشتركة» (تساوي السيادة) بين أليلين في الوراثة (2 ثانوي)؟',
        optionsAr: [
          'يعبّر أليل واحد فقط ويبقى الآخر متنحّياً',
          'يعبّر الأليلان معاً في نفس الوقت ويظهران معاً في النمط الظاهري (مثل الزمرة AB و CMH)',
          'يختفي الأليلان أثناء الانقسام',
        ],
        correctIndex: 1,
        reminder2AsTitleAr: 'تذكير 2 ثانوي: السيادة المشتركة',
        reminder2AsBodyAr:
          'في السيادة المشتركة لا يسود أي أليل على الآخر؛ بل يعبّر كل منهما عن بروتينه (وهو سرّ تفرد جزيئات CMH وزمرة AB).',
      },
      {
        id: 'p2-u4-2',
        promptAr: 'لماذا يحافظ الانقسام الخيطي المتساوي على نفس المعلومة الوراثية في الخلايا البنت؟',
        optionsAr: [
          'بسبب تضاعف الـ ADN قبل الانقسام ثم توزع الكروماتيدات الشقيقة بالتساوي (تضاعف نصف محافظ)',
          'لأنه يقسم عدد الصبغيات إلى النصف',
          'لأنه يحدث في الأمشاج فقط',
        ],
        correctIndex: 0,
        reminder2AsTitleAr: 'تذكير 2 ثانوي: الانقسام الخيطي والتضاعف',
        reminder2AsBodyAr:
          'عند التكاثر اللمفاوي (الانتقاء النسيلي)، تنقسم اللمفاويات المنتقاة بالانقسام الخيطي المتساوي لتعطي «نسيلة» متماثلة وراثياً تحمل نفس المستقبل النوعي.',
      },
      {
        id: 'p2-u4-3',
        promptAr: 'ما المكوّن الأساسي للغشاء الهيولي الذي يشكّل طبقة مضاعفة وتنغمس فيها البروتينات والغليكوبروتينات؟',
        optionsAr: [
          'طبقة مضاعفة من الفوسفوليبيدات (الدهون الفوسفورية)',
          'سلاسل من النشاء والسيليلوز',
          'جزيئات ADN حلقية',
        ],
        correctIndex: 0,
        reminder2AsTitleAr: 'تذكير 2 ثانوي: النموذج الفسيفسائي المائع',
        reminder2AsBodyAr:
          'الغشاء الهيولي طبقة مضاعفة من الفوسفوليبيدات تتخللها بروتينات وغلیکوبروتينات (مثل CMH و TCR و BCR) متحركة باستمرار.',
      },
    ],
  },
  u5: {
    chapterId: 'u5',
    unitLabelAr: 'الاتصال العصبي',
    topic2AsAr: 'مكتسبات 2 ثانوي: المشبك الكيميائي، المنعكس العضلي والإدماج العصبي',
    questions: [
      {
        id: 'p2-u5-1',
        promptAr: 'في المشبك الكيميائي (2 ثانوي)، في أي اتجاه تنتقل الرسالة العصبية ولماذا؟',
        optionsAr: [
          'في الاتجاهين معاً بسرعة متساوية',
          'في اتجاه واحد (من قبل مشبكي إلى بعد مشبكي) لأن الحويصلات في الخلية قبل المشبكية والمستقبلات في الغشاء بعد المشبكي',
          'من الخلية بعد المشبكية إلى قبل المشبكية فقط',
        ],
        correctIndex: 1,
        reminder2AsTitleAr: 'تذكير 2 ثانوي: القطبية الوظيفية للمشبك',
        reminder2AsBodyAr:
          'النقل المشبكي أحادي الاتجاه حتماً: الحويصلات المشبكية (المبلّغ الكيميائي) توجد فقط في النهاية قبل المشبكية، بينما المستقبلات النوعية توجد على الغشاء بعد المشبكي.',
      },
      {
        id: 'p2-u5-2',
        promptAr: 'ما هو التشفير المعتمد للرسالة العصبية على طول الليف العصبي وعلى مستوى الشق المشبكي؟',
        optionsAr: [
          'تواتر كمونات العمل في الليف ← ثم تركيز المبلّغ الكيميائي في الشق المشبكي',
          'سعة كمون العمل في الليف ← ثم عدد الحويصلات في العظم',
          'تركيز المبلّغ في الليف ← ثم كهرباء في الشق المشبكي',
        ],
        correctIndex: 0,
        reminder2AsTitleAr: 'تذكير 2 ثانوي: تشفير الرسالة العصبية',
        reminder2AsBodyAr:
          'على طول الليف: تشفير كهربائي بتواتر كمونات العمل (ثابتة السعة). في الشق المشبكي: تشفير كيميائي بكمية المبلّغ المفرز (مثل الأستيل كولين أو الـ GABA).',
      },
      {
        id: 'p2-u5-3',
        promptAr: 'في المنعكس العضلي (2 ثانوي)، كيف تتنسّق العضلة القابضة والباسطة عند تمدّد إحداهما؟',
        optionsAr: [
          'تتقلّصان معاً في نفس اللحظة',
          'تتقلّص إحداهما وتسترخي المضادة لها بفضل وجود مشبك مثبّط (عصبون جامع مثبّط)',
          'تسترخي العضلتان معاً',
        ],
        correctIndex: 1,
        reminder2AsTitleAr: 'تذكير 2 ثانوي: التعصيب المتبادل والمشبك المثبّط',
        reminder2AsBodyAr:
          'تثبيط العصبون المحرّك للعضلة المضادة يتم عبر عصبون جامع يفرز مبلّغاً مثبّطاً يولّد كموناً بعد مشبكي مثبّطاً (PPSI)، وهو أساس وحدة الإدماج العصبي في 3 ثانوي.',
      },
    ],
  },
  'd2-photo': {
    chapterId: 'd2-photo',
    unitLabelAr: 'التركيب الضوئي',
    topic2AsAr: 'مكتسبات 1 و2 ثانوي: مصدر الكربون العضوي ودور اليخضور',
    questions: [
      {
        id: 'p2-u6-1',
        promptAr: 'من أين يستمد النبات الأخضر الكربون اللازم لبناء المادة العضوية (الغلوكوز/النشاء)؟',
        optionsAr: [
          'من غاز CO2 الجوي الذي ينفذ عبر الثغور الورقية',
          'من الأملاح المعدنية في التربة فقط',
          'من غاز الأكسجين O2 الممتص من الهواء',
        ],
        correctIndex: 0,
        reminder2AsTitleAr: 'تذكير 1 ثانوي: مصدر الكربون العضوي',
        reminder2AsBodyAr:
          'يُمتص غاز CO2 الجوي عبر الثغور الورقية ليُدمج خلال المرحلة الكيموحيوية (حلقة كالفن) في جزيئات عضوية.',
      },
      {
        id: 'p2-u6-2',
        promptAr: 'ما الإشعاعات الضوئية الأكثر امتصاصاً وفعالية في عملية التركيب الضوئي بواسطة اليخضور؟',
        optionsAr: [
          'الإشعاعات الخضراء فقط',
          'الإشعاعات الطرفية (الأزرق البنفسجي والأحمر)',
          'الإشعاعات تحت الحمراء',
        ],
        correctIndex: 1,
        reminder2AsTitleAr: 'تذكير 1 ثانوي: طيف الامتصاص وطيف النشاط',
        reminder2AsBodyAr:
          'يمتص اليخضور بقوة الإشعاعات الزرقاء والحمراء (ويعكس الأخضر)، ويتطابق طيف الامتصاص مع طيف شدة التركيب الضوئي.',
      },
      {
        id: 'p2-u6-3',
        promptAr: 'ما العضية الخلوية التي يتم بداخلها تحويل الطاقة الضوئية إلى طاقة كيميائية كامنة؟',
        optionsAr: [
          'الميتوكوندري',
          'الصانعة الخضراء (التيلاكويد + الحشوة)',
          'الريبوزوم',
        ],
        correctIndex: 1,
        reminder2AsTitleAr: 'تذكير: بنية الصانعة الخضراء',
        reminder2AsBodyAr:
          'الصانعة الخضراء مقر التركيب الضوئي: المرحلة الكيموضوئية تتم في غشاء التيلاكويد، والكيموحيوية في الحشوة (الستروما).',
      },
    ],
  },
};

export interface Prereq2AsEvaluation {
  score: number;
  total: number;
  passed: boolean;
  missedQuestionIds: string[];
  unlockedReminders: { id: string; titleAr: string; bodyAr: string }[];
}

/**
 * Pure evaluator for the P2 2AS Flash Diagnostic:
 * Unlocks targeted 2AS lightning reminders ONLY when the student fails (< 100%).
 */
export function evaluatePrereq2AsDiagnostic(
  pack: UnitPrereq2AsPack,
  answers: Record<string, number>,
): Prereq2AsEvaluation {
  let score = 0;
  const missedQuestionIds: string[] = [];
  const unlockedReminders: { id: string; titleAr: string; bodyAr: string }[] = [];

  for (const q of pack.questions) {
    if (answers[q.id] === q.correctIndex) {
      score += 1;
    } else {
      missedQuestionIds.push(q.id);
      unlockedReminders.push({
        id: q.id,
        titleAr: q.reminder2AsTitleAr,
        bodyAr: q.reminder2AsBodyAr,
      });
    }
  }

  return {
    score,
    total: pack.questions.length,
    passed: score === pack.questions.length,
    missedQuestionIds,
    unlockedReminders,
  };
}

/* ============================================================================
 * P0-1B: LEVEL 2 FREE-WRITE SCIENTIFIC TEXT (DUAL SUB-QUESTIONS + IDEA TRIAGE)
 * ========================================================================== */

export type IdeaTriageRole = 'central' | 'peripheral' | 'off_topic';

export interface IdeaTriageItem {
  id: string;
  textAr: string;
  correctRole: IdeaTriageRole;
  rationaleAr: string;
}

export interface ScientificFreeWritePrompt {
  id: string;
  titleAr: string;
  unitTagAr: string;
  exerciseContextAr: string;
  dualQuestionAr: string;
  subQuestionsAr: [string, string];
  ideaTriage: IdeaTriageItem[];
  expectedKeywords: { labelAr: string; synonyms: string[] }[];
  officialRubric3Parts: {
    id: string;
    partAr: 'المقدمة والإشكالية' | 'العرض المهيكل والسياقي' | 'الخاتمة المركّزة';
    criteriaAr: string;
    pointsAr: string;
  }[];
  modelStructureHintAr: string;
}

export const SCIENTIFIC_FREE_WRITE_PROMPTS: ScientificFreeWritePrompt[] = [
  {
    id: 'fw-u1-rifampicine',
    titleAr: 'نص علمي بسؤال مزدوج: تركيب البروتين وأثر المضاد الحيوي (ريفامبيسين)',
    unitTagAr: 'و1 · التمرين 3 (الجزء 3)',
    exerciseContextAr:
      'أثبت الجزء الثاني من التمرين أن المضاد الحيوي ريفامبيسين (Rifampicine) يرتبط بإنزيم ARN بوليميراز البكتيري ويمنع استنساخ المورثات.',
    dualQuestionAr:
      'انطلاقاً من مكتسباتك ومما توصلت إليه، اكتب نصاً علمياً توضّح فيه آلية التعبير المورثي لدى البكتيريا مبيّناً كيف يسمح الريفامبيسين بالقضاء عليها.',
    subQuestionsAr: [
      'الشق 1: آلية التعبير المورثي (الاستنساخ + الترجمة لإنتاج بروتينات ضرورية لنمو البكتيريا)',
      'الشق 2: مستوى وآلية تدخّل الريفامبيسين (تثبيط ARN بوليميراز ← غياب ARNm ← توقف البروتينات وموت البكتيريا)',
    ],
    ideaTriage: [
      {
        id: 'tri-1',
        textAr: 'تثبّت الريفامبيسين على إنزيم ARN بوليميراز يمنع استنساخ ARNm وبالتالي يوقف الترجمة وتركيب البروتينات البكتيرية.',
        correctRole: 'central',
        rationaleAr: 'فكرة محورية في صلب الشق الثاني من السؤال وتُبنى عليها علامة النص العلمي.',
      },
      {
        id: 'tri-2',
        textAr: 'في غياب الدواء، تتطلب مرحلة تنشيط الأحماض الأمينية إنزيمات نوعية وطاقة ATP لضمان دمجها على مستوى الريبوزوم.',
        correctRole: 'peripheral',
        rationaleAr: 'فكرة ثانوية مدعّمة ترفع جودة العرض وتُثري آلية التعبير المورثي (الشق الأول) دون إطالة مفرطة.',
      },
      {
        id: 'tri-3',
        textAr: 'تعمل مضخة Na⁺/K⁺ على ثبات كمون الراحة في الليف العصبي عند −70 mV باستهلاك ATP.',
        correctRole: 'off_topic',
        rationaleAr: 'خارج الموضوع تماماً — إقحام معارف وحدة أخرى يضيع الوقت ويفقد النص انسجامه.',
      },
    ],
    expectedKeywords: [
      { labelAr: 'ARN بوليميراز / الاستنساخ', synonyms: ['بوليميراز', 'الاستنساخ', 'استنساخ'] },
      { labelAr: 'الـ ARNm / الترجمة / الريبوزوم', synonyms: ['arnm', 'الترجمة', 'ترجمة', 'الريبوزوم', 'ريبوزوم'] },
      { labelAr: 'الريفامبيسين (سياقة التمرين)', synonyms: ['الريفامبيسين', 'ريفامبيسين', 'المضاد الحيوي'] },
      { labelAr: 'توقّف تركيب البروتين وموت البكتيريا', synonyms: ['توقف', 'تثبيط', 'البروتين', 'البكتيريا'] },
    ],
    officialRubric3Parts: [
      {
        id: 'fw1-intro',
        partAr: 'المقدمة والإشكالية',
        criteriaAr: 'تأطير موجز لأهمية البروتينات في تكاثر البكتيريا + إشكالية بـ(؟) تشمل الشقين (كيف يتم التعبير المورثي وكيف يوقفه الريفامبيسين؟) دون حرق الجواب.',
        pointsAr: '0.50 ن',
      },
      {
        id: 'fw1-body',
        partAr: 'العرض المهيكل والسياقي',
        criteriaAr: 'تسلسل زمني (استنساخ ← تنشيط وترجمة ← بروتينات وظيفية) ثم إدماج دور الريفامبيسين في تثبيط ARN بوليميراز ومنع تشكل ARNm وتوقف نمو البكتيريا.',
        pointsAr: '2.00 ن',
      },
      {
        id: 'fw1-concl',
        partAr: 'الخاتمة المركّزة',
        criteriaAr: 'سطران يجيبان إجمالاً: يوقف الريفامبيسين التعبير المورثي من مرحلته الأولى (الاستنساخ) فيقضي على البكتيريا.',
        pointsAr: '0.50 ن',
      },
    ],
    modelStructureHintAr:
      'تجنّب كتابة نص درس محفوظ بدون ذكر الريفامبيسين؛ يجب ربط كل مرحلة بأثر الدواء في التمرين 3.',
  },
  {
    id: 'fw-u3-enzyme-ph',
    titleAr: 'نص علمي بسؤال مزدوج: التكامل البنيوي الإنزيمي وتأثير الـ pH والطفرة',
    unitTagAr: 'و3 · التمرين 1 (استرجاع منظم)',
    exerciseContextAr:
      'يتوقف النشاط التحفيزي للإنزيمات على استقرار بنيتها الفراغية وخاصة الموقع الفعّال، ويمكن أن يتأثر هذا النشاط بعوامل الوسط (pH) أو بطفرات وراثية.',
    dualQuestionAr:
      'اكتب نصاً علمياً تبيّن فيه علاقة الموقع الفعّال بالتخصص النوعي للإنزيم، مبرزاً كيف يؤدي تغيّر الـ pH أو حدوث طفرة إلى فقدان النشاط الإنزيمي.',
    subQuestionsAr: [
      'الشق 1: بنية الموقع الفعّال (موقع تثبيت + موقع تحفيز) والتكامل المحفّز لتفسير التخصص المزدوج',
      'الشق 2: تأثير pH الوسط (تغيّر الحالة الكهربائية لجذور الموقع الفعّال) مقابل أثر الطفرة (تغيّر الروابط والبنية الفراغية)',
    ],
    ideaTriage: [
      {
        id: 'tri-e1',
        textAr: 'يتكوّن الموقع الفعّال من موقع تثبيت يرتبط بالركيزة بروابط انتقالية وموقع تحفيز يضمن نوع التفاعل عبر التكامل المحفّز.',
        correctRole: 'central',
        rationaleAr: 'فكرة محورية تجيب مباشرة عن الشق الأول (التخصص المزدوج للإنزيم).',
      },
      {
        id: 'tri-e2',
        textAr: 'يؤدي تغيّر pH الوسط بعيداً عن القيمة المثلى إلى تغيّر تأيّن المجموعات الجانبية للأحماض الأمينية في الموقع الفعّال، فيمنع تشكّل المعقّد [ES].',
        correctRole: 'central',
        rationaleAr: 'فكرة محورية تجيب عن الشق الثاني بدقة جزيئية مطلوبة في سلم التنقيط.',
      },
      {
        id: 'tri-e3',
        textAr: 'جزيئة الجسم المضاد تتكوّن من سلسلتين ثقيلتين وسلسلتين خفيفتين وترتبط بالمستضد عبر الموقع المتغيّر.',
        correctRole: 'off_topic',
        rationaleAr: 'خارج الموضوع (تنتمي لوحدة المناعة و4).',
      },
    ],
    expectedKeywords: [
      { labelAr: 'الموقع الفعّال (التثبيت والتحفيز)', synonyms: ['الموقع الفعال', 'التثبيت', 'التحفيز'] },
      { labelAr: 'التكامل البنيوي / المعقد ES', synonyms: ['التكامل', 'المعقد', 'es', 'روابط انتقالية'] },
      { labelAr: 'الحالة الكهربائية / تأيّن الجذور (pH)', synonyms: ['الكهربائية', 'تأين', 'شحنة', 'ph'] },
      { labelAr: 'الطفرة وتغيّر البنية الفراغية', synonyms: ['طفرة', 'البنية الفراغية', 'فراغية'] },
    ],
    officialRubric3Parts: [
      {
        id: 'fw2-intro',
        partAr: 'المقدمة والإشكالية',
        criteriaAr: 'تعريف موجز بالإنزيم كوسيط حيوي بروتيني + إشكالية بـ(؟) تشمل الشقين (دور الموقع الفعّال + أثر pH والطفرة).',
        pointsAr: '0.50 ن',
      },
      {
        id: 'fw2-body',
        partAr: 'العرض المهيكل والسياقي',
        criteriaAr: 'تحديد موقعي التثبيت والتحفيز والتكامل المحفّز ← ثم تفسير أثر pH بتغيّر شحنة جذور الموقع الفعّال ← ثم أثر الطفرة على الروابط والبنية الفراغية.',
        pointsAr: '2.00 ن',
      },
      {
        id: 'fw2-concl',
        partAr: 'الخاتمة المركّزة',
        criteriaAr: 'خلاصة: سلامة التتابع الأميني وشروط الـ pH المثلى شرطان للحفاظ على الموقع الفعّال وتخصّصه الوظيفي.',
        pointsAr: '0.50 ن',
      },
    ],
    modelStructureHintAr:
      'لا تكتب «الـ pH يخرّب الإنزيم» بشكل عام؛ اشرح دائماً «تغيّر الحالة الكهربائية (التأيّن) لجذور الأحماض الأمينية في الموقع الفعّال».',
  },
];

export interface FreeWriteScientificTextEvaluation {
  hasQuestionMark: boolean;
  hasConclusionConnector: boolean;
  wordCount: number;
  isTooShort: boolean;
  matchedKeywords: string[];
  missingKeywords: string[];
  /** Number of structural & contextual checks passed out of 4 */
  checksPassed: number;
  checksTotal: number;
  feedbackAr: string;
}

export function scoreIdeaTriage(
  prompt: ScientificFreeWritePrompt,
  selections: Record<string, IdeaTriageRole>,
): { correctCount: number; totalCount: number; allCorrect: boolean; results: Record<string, boolean> } {
  const results: Record<string, boolean> = {};
  let correctCount = 0;
  for (const item of prompt.ideaTriage) {
    const ok = selections[item.id] === item.correctRole;
    results[item.id] = ok;
    if (ok) correctCount += 1;
  }
  return {
    correctCount,
    totalCount: prompt.ideaTriage.length,
    allCorrect: correctCount === prompt.ideaTriage.length,
    results,
  };
}

export function evaluateFreeWriteScientificText(
  prompt: ScientificFreeWritePrompt,
  draftText: string,
): FreeWriteScientificTextEvaluation {
  const raw = draftText.trim();
  const normalized = raw
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[\u064B-\u0652]/g, '');

  const words = raw ? raw.split(/\s+/).filter(Boolean) : [];
  const wordCount = words.length;
  const hasQuestionMark = raw.includes('؟') || raw.includes('?');
  const hasConclusionConnector = /(ومنه|اذن|ختاما|في الختام|خلاصه|نخلص الي|وعليه|الخاتمه)/.test(
    normalized,
  );
  const isTooShort = wordCount < 25;

  const matchedKeywords: string[] = [];
  const missingKeywords: string[] = [];
  for (const kw of prompt.expectedKeywords) {
    const hit = kw.synonyms.some((syn) => {
      const nSyn = syn
        .toLowerCase()
        .replace(/[أإآ]/g, 'ا')
        .replace(/ة/g, 'ه')
        .replace(/ى/g, 'ي')
        .replace(/[\u064B-\u0652]/g, '');
      return normalized.includes(nSyn);
    });
    if (hit) matchedKeywords.push(kw.labelAr);
    else missingKeywords.push(kw.labelAr);
  }

  let checksPassed = 0;
  if (hasQuestionMark) checksPassed += 1;
  if (hasConclusionConnector) checksPassed += 1;
  if (!isTooShort) checksPassed += 1;
  if (matchedKeywords.length >= Math.ceil(prompt.expectedKeywords.length * 0.75)) {
    checksPassed += 1;
  }

  let feedbackAr = '';
  if (!raw) {
    feedbackAr = 'حرّر نصك العلمي بحرية (مقدمة + إشكالية بـ «؟» + عرض سياقي + خاتمة) ثم افحصه بشبكة التصحيح الرسمية.';
  } else if (checksPassed === 4) {
    feedbackAr =
      'مؤشرات الهيكلة الأولية كاملة (إشكالية + عرض غني بالمصطلحات + خاتمة) — راجع الآن شبكة المصحّح الثلاثية أسفله للتحقق من تغطية الشقين وتسلسل الأفكار.';
  } else {
    const tips: string[] = [];
    if (!hasQuestionMark) tips.push('أضف الإشكالية بعلامة استفهام (؟) في نهاية المقدمة');
    if (isTooShort) tips.push('وسّع العرض ليغطي شقي السؤال بتسلسل سببي (25 كلمة على الأقل)');
    if (missingKeywords.length > 0) tips.push(`أدرج: ${missingKeywords.slice(0, 2).join('، ')}`);
    if (!hasConclusionConnector) tips.push('اختم بسطرين يبدآن بـ«ومنه / إذن / في الختام»');
    feedbackAr = `فحص أولي (${checksPassed}/4): ${tips.join(' · ')}.`;
  }

  return {
    hasQuestionMark,
    hasConclusionConnector,
    wordCount,
    isTooShort,
    matchedKeywords,
    missingKeywords,
    checksPassed,
    checksTotal: 4,
    feedbackAr,
  };
}

/* ============================================================================
 * P0-1C: PART III (الحصيلة التركيبية) & BAC GENETIC CALCULATIONS (-6 NT & STRANDS)
 * ========================================================================== */

export type Part3GeneticCategory = 'part3_format' | 'part3_dual_schema' | 'genetic_minus6' | 'strand_orientation';

export interface Part3GeneticCase {
  id: string;
  category: Part3GeneticCategory;
  badgeAr: string;
  titleAr: string;
  promptAr: string;
  dataBoxAr: string;
  options: { id: string; textAr: string; isCorrect: boolean }[];
  officialRuleAr: string;
  fatalTrapAr: string;
}

export const PART3_AND_GENETIC_CALC_CASES: Part3GeneticCase[] = [
  {
    id: 'p3-trap-format',
    category: 'part3_format',
    badgeAr: 'فخ الجزء الثالث (الحصيلة التركيبية)',
    titleAr: 'الفرق الحاسم بين «اكتب نصاً علمياً» و«وضّح انطلاقاً مما توصلت إليه»',
    promptAr:
      'وردت في الجزء الثالث من التمرين 3 التعليمة التالية: «انطلاقاً مما توصلت إليه ومكتسباتك، وضّح في فقرة كيفية تأثير الدواء X على تكاثر الخلايا السرطانية». كيف تُهيكل إجابتك؟',
    dataBoxAr: 'تنبيه التعليمة: لم يرد لفظ «اكتب نصاً علمياً» في التعليمة إطلاقاً.',
    options: [
      {
        id: 'o1',
        textAr: 'أدخل مباشرة في صلب الإجابة بتركيب متسلسل يربط ما توصلت إليه في الجزء 1 و 2 دون كتابة مقدمة ولا إشكالية ولا خاتمة.',
        isCorrect: true,
      },
      {
        id: 'o2',
        textAr: 'أكتب حتماً مقدمة عامة ثم إشكالية بعلامة (؟) ثم عرض ثم خاتمة، لأن الجزء الثالث يكون دائماً نصاً علمياً.',
        isCorrect: false,
      },
      {
        id: 'o3',
        textAr: 'أعيد تحليل كل وثائق الجزء الأول والثاني بالتفصيل والأرقام قبل الإجابة.',
        isCorrect: false,
      },
    ],
    officialRuleAr:
      'القاعدة الرسمية في الجزء الثالث: نكتب «مقدمة + إشكالية + عرض + خاتمة» فقط إذا طلبت التعليمة صراحةً «اكتب نصاً علمياً». أما إذا وردت بصيغة «انطلاقاً مما توصلت إليه وضّح / بيّن / لخّص...» فندخل مباشرة في التركيب المنسجم بلا مقدمة ولا خاتمة.',
    fatalTrapAr:
      'تضييع 15 دقيقة في إعادة تحليل الوثائق أو فرض هيكلة نص علمي لم يُطلب، بينما المطلوب حصيلة تركيبية مركّزة.',
  },
  {
    id: 'p3-dual-schema',
    category: 'part3_dual_schema',
    badgeAr: 'فخ رسم الجزء الثالث',
    titleAr: 'قاعدة ثنائية الحالة في الرسم التخطيطي للجزء الثالث',
    promptAr:
      'في الجزء الثالث من التمرين 3 (حول سمّ عصبي يغلق القنوات الكيميائية لـ ACh)، طُلب منك: «أنجز رسماً تخطيطياً وظيفياً يوضّح آلية تأثير السمّ على النقل المشبكي». ما الشرط الذي يغفل عنه أغلب التلاميذ؟',
    dataBoxAr: 'التمرين درس النقل المشبكي العادي (الشاهد) ثم تأثير السمّ العصبي.',
    options: [
      {
        id: 'o1',
        textAr: 'تمثيل الحالتين معاً (في غياب السمّ: الحالة الطبيعية المرجعية ← وبوجود السمّ: حالة التثبيط) مع أرقام تسلسل 1، 2، 3 ومفتاح وعنوان مؤطّر.',
        isCorrect: true,
      },
      {
        id: 'o2',
        textAr: 'الاكتفاء برسم المشبك في وجود السمّ فقط بدون رسم الحالة الطبيعية وبدون أرقام.',
        isCorrect: false,
      },
      {
        id: 'o3',
        textAr: 'رسم إطارات نصية متصلة بأسهم فقط لأن كل الرسومات والمخططات متماثلة في الباك.',
        isCorrect: false,
      },
    ],
    officialRuleAr:
      'في الجزء الثالث من التمرين 3، يتطلّب المخطط أو الرسم الوظيفي إبراز الحالتين معاً: الحالة الطبيعية (الشاهدة) بجانب الحالة غير الطبيعية (الدواء/السم/الطفرة) ليتضح أثر العامل بدقة، مع احترام فرق «رسم وظيفي = بنيات + أرقام 1،2،3 + مفتاح».',
    fatalTrapAr:
      'الاكتفاء بحالة الخلل وحدها يفقدك جزءاً معتبراً من علامة الحصيلة التركيبية لأن المقارنة البصرية مع الحالة السليمة غائبة.',
  },
  {
    id: 'gen-minus6-mature',
    category: 'genetic_minus6',
    badgeAr: 'حساب وراثي · قاعدة −6 نكليوتيدات',
    titleAr: 'حساب عدد النكليوتيدات المشفّرة لبروتين وظيفي ناضج (مقابل متعدد ببتيد أوّلي)',
    promptAr:
      'بروتين وظيفي ناضج يتكوّن من 100 حمض أميني (بعد حذف الميثيونين الابتدائي Met في نهاية الترجمة). كم عدد نكليوتيدات الجزء المعبّر من الـ ARNm المشفّر له؟',
    dataBoxAr: 'المعطى: بروتين وظيفي ناضج = 100 حمض أميني · رامزة الانطلاق AUG (Met) تُحذف بعد الترجمة · توجد رامزة توقّف (STOP) لا تُترجم.',
    options: [
      {
        id: 'o1',
        textAr: '306 نكليوتيدة = (100 × 3) + 3 (الميثيونين المحذوف) + 3 (رامزة التوقّف STOP).',
        isCorrect: true,
      },
      {
        id: 'o2',
        textAr: '300 نكليوتيدة فقط = 100 × 3 (كل حمض أميني يوافقه 3 نكليوتيدات).',
        isCorrect: false,
      },
      {
        id: 'o3',
        textAr: '303 نكليوتيدة = (100 × 3) + 3 (رامزة التوقّف فقط دون الميثيونين).',
        isCorrect: false,
      },
    ],
    officialRuleAr:
      'قانون الباك الذهبي: لحساب عدد الأحماض الأمينية في «بروتين وظيفي ناضج» من طول ARNm المعبّر: نطرح 6 نكليوتيدات (−3 لرامزة التوقّف −3 لرامزة AUG للميثيونين الابتدائي المحذوف) ثم نقسم على 3. وبالعكس: طول ARNm = (عدد الأحماض الناضجة × 3) + 6. أما في «متعدد ببتيد أوّلي أثناء الترجمة» فنطرح/نضيف 3 فقط (رامزة التوقّف).',
    fatalTrapAr:
      'نسيان −3 الخاصة بـ Met المحذوف أو −3 الخاصة برامزة التوقّف يغيّر النتيجة النهائية ويكلفك علامة الحساب كاملة!',
  },
  {
    id: 'gen-strand-3-5',
    category: 'strand_orientation',
    badgeAr: 'توجيه سلاسل ADN · 3′→5′ مقابل 5′→3′',
    titleAr: 'استخراج تتابع الـ ARNm حسب السلسلة المستنسخة مقابل غير المستنسخة',
    promptAr:
      'أُعطيت لك السلسلة غير المستنسخة (المعبّرة) لجزء من مورثة: 5′-ATG-GCA-TTC-TAA-3′. ما هو تتابع جزيئة الـ ARNm الناتجة بالتوجيه الصحيح؟',
    dataBoxAr: 'تذكير: السلسلة المعطاة هي السلسلة غير المستنسخة (5′ ← 3′) وليست المستنسخة (3′ ← 5′)!',
    options: [
      {
        id: 'o1',
        textAr: '5′-AUG-GCA-UUC-UAA-3′ (تطابق مباشر للسلسلة غير المستنسخة مع استبدال T بـ U فقط).',
        isCorrect: true,
      },
      {
        id: 'o2',
        textAr: '5′-UAC-CGU-AAG-AUU-3′ (أخذ المكمّلة مباشرةً من السلسلة غير المستنسخة).',
        isCorrect: false,
      },
      {
        id: 'o3',
        textAr: '3′-AUG-GCA-UUC-UAA-5′ (عكس قطبية الـ ARNm إلى 3′←5′).',
        isCorrect: false,
      },
    ],
    officialRuleAr:
      'اتجاه تركيب الـ ARNm دائماً 5′←3′: • انطلاقاً من السلسلة المستنسخة (3′←5′): نأخذ القواعد المكمّلة (A→U, T→A, C→G, G→C). • انطلاقاً من السلسلة غير المستنسخة (5′←3′): ننسخها كما هي مع استبدال كل T بـ U فقط!',
    fatalTrapAr:
      'تطبيق التكامل مباشرة على السلسلة غير المستنسخة (5′→3′) يعطي تتابعاً معاكساً تماماً ويُفسد ترجمة كامل الأحماض الأمينية والطفرة!',
  },
];

export function scorePart3GeneticCase(
  item: Part3GeneticCase,
  chosenOptionId: string,
): { isCorrect: boolean; ruleAr: string; trapAr: string } {
  const chosen = item.options.find((o) => o.id === chosenOptionId);
  return {
    isCorrect: Boolean(chosen?.isCorrect),
    ruleAr: item.officialRuleAr,
    trapAr: item.fatalTrapAr,
  };
}

/* ============================================================================
 * LOCAL STORAGE PERSISTENCE HELPERS (Safe for Node tests & browser)
 * ========================================================================== */

const DAILY_METHODO_KEY = 'kunz_daily_methodo_reflex_v1';
const IMMUNO_TRACKS_KEY = 'kunz_immuno_tracks_v1';
const PREREQ_2AS_KEY = 'kunz_prereq_2as_results_v1';

export interface Prereq2AsStoredResult {
  score: number;
  total: number;
  passed: boolean;
  missedQuestionIds: string[];
  updatedAtIso: string;
}

export function loadDailyMethodoCompleted(dateKey: string): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(`${DAILY_METHODO_KEY}_${dateKey}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as string[]) : [];
  } catch {
    return [];
  }
}

export function saveDailyMethodoCompleted(dateKey: string, ids: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${DAILY_METHODO_KEY}_${dateKey}`, JSON.stringify(ids));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadImmunoTracksCompleted(): ImmunoTrackId[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(IMMUNO_TRACKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ImmunoTrackId[]) : [];
  } catch {
    return [];
  }
}

export function saveImmunoTracksCompleted(ids: ImmunoTrackId[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(IMMUNO_TRACKS_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadPrereq2AsResults(): Record<string, Prereq2AsStoredResult> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(PREREQ_2AS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function savePrereq2AsResult(
  chapterId: ProgramChapterId,
  result: Prereq2AsStoredResult,
): Record<string, Prereq2AsStoredResult> {
  const existing = loadPrereq2AsResults();
  const next = { ...existing, [chapterId]: result };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(PREREQ_2AS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}
