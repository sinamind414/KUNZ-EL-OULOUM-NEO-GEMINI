// src/lib/methodologyLabEngine.ts
// Pure, offline-first Smart Grading & 21-Day Path Linking Engine for «مختبر المنهجية».
// Covers the 4 core Algerian BAC SVT skills:
//   1. التحليل (analyse)
//   2. التفسير (interpret)
//   3. الاستنتاج (deduce)
//   4. صياغة الفرضية (hypothesis)

import { normalizeBacText } from './correctorDictionary';
import {
  ROADMAP_DAYS,
  recordDayCompletion,
  recordTargetedRadarBoost,
  todayIsoLocal,
  type ChecklistId,
  type RoadmapDay,
  type UserMethodoState,
} from './methodoEngine';

export type LabSkillId = 'analyse' | 'interpret' | 'deduce' | 'hypothesis';

export interface LabSkillMeta {
  id: LabSkillId;
  num: 1 | 2 | 3 | 4;
  labelAr: string;
  shortDescAr: string;
  checklistId: ChecklistId;
  /** Real day numbers inside the 21-day core methodology sprint (Days 1..21) */
  path21Days: readonly number[];
  goldenRuleAr: string;
  fatalTrapAr: string;
}

export interface LabCriterionRule {
  id: string;
  labelAr: string;
  weight: number;
  /** At least one of these normalized patterns must appear in the student's response */
  requiredAny?: readonly string[];
  /** If any of these normalized patterns appear, the criterion fails with trapMessageAr */
  forbiddenAny?: readonly string[];
  /** Require at least one digit/numeric value from the text */
  requireNumbers?: boolean;
  /** Forbid raw experimental numbers (e.g., in pure deduction/conclusion) */
  forbidNumbers?: boolean;
  /** Minimum meaningful word count */
  minWords?: number;
  passReasonAr: string;
  failReasonAr: string;
  trapCode?: string;
  trapMessageAr?: string;
}

export interface LabKeywordGroup {
  labelAr: string;
  synonyms: readonly string[];
}

export interface LabShortTextExercise {
  id: string;
  skillId: LabSkillId;
  unitLabelAr: string;
  titleAr: string;
  /** Authentic short scientific text (3-4 sentences with experimental figures) */
  shortTextAr: string;
  /** Highlighted numerical/experimental facts from the text */
  keyDataPointsAr: readonly string[];
  /** Exact BAC instruction */
  consigneAr: string;
  /** Guided starter hint shown on demand */
  starterTemplateAr: string;
  /** Criteria evaluated for Layer 1: Methodology (/10) */
  criteria: readonly LabCriterionRule[];
  /** Scientific terms evaluated for Layer 2: Scientific precision (/10) */
  keywords: readonly LabKeywordGroup[];
  sampleWeakAr: string;
  sampleStrongAr: string;
  modelAnswerAr: string;
  /** Suggested milestone day inside the 21-day path */
  linkedDay21: number;
}

export interface LabCriterionResult {
  id: string;
  labelAr: string;
  passed: boolean;
  reasonAr: string;
}

export interface LabTrapAlert {
  code: string;
  messageAr: string;
}

export interface LabEvaluationResult {
  isEmpty: boolean;
  methodologyScore10: number;
  scienceScore10: number;
  totalScore20: number;
  /** Percentage 0..100 */
  percentage: number;
  /** Passing threshold to validate a 21-day milestone (14/20 = 70%) */
  passedMilestone: boolean;
  tier: 'empty' | 'needs_work' | 'good' | 'excellent';
  tierLabelAr: string;
  criteriaResults: LabCriterionResult[];
  matchedKeywords: string[];
  missingKeywords: string[];
  traps: LabTrapAlert[];
  smartFeedbackAr: string;
  nextCorrectionStepsAr: string[];
}

export interface Path21LabLink {
  totalDays21: number;
  completedDays21: number;
  pct21: number;
  skillCompletedDays21: number;
  skillTotalDays21: number;
  recommendedDay: RoadmapDay;
  skillDays: {
    day: RoadmapDay;
    completed: boolean;
  }[];
  skillRadarScore: number;
}

export interface LabCommitPayload {
  exerciseId: string;
  skillId: LabSkillId;
  checklistId: ChecklistId;
  totalScore20: number;
  passedMilestone: boolean;
  linkedDayNumber: number;
  trapCode?: string;
}

export interface LabCommitOutcome {
  nextState: UserMethodoState;
  completedNewDay21: number | null;
  xpEarned: number;
  summaryAr: string;
}

export const PATH_21_TOTAL_DAYS = 21;
export const LAB_PASS_THRESHOLD_20 = 14;
export const LAB_SCORES_STORAGE_KEY = 'kunz_methodo_lab_scores_v1';

export const LAB_SKILLS: readonly LabSkillMeta[] = [
  {
    id: 'analyse',
    num: 1,
    labelAr: 'التحليل',
    shortDescAr: 'قراءة منهجية للوثيقة بالأرقام دون تفسير',
    checklistId: 'chk_analyse',
    path21Days: [1, 14, 15],
    goldenRuleAr: 'حدّد موضوع الوثيقة + صف التغيّرات بدقّة بالأرقام والمجالات + اختم باستخلاص قصير دون «لأن».',
    fatalTrapAr: 'إدخال «لأن / يرجع ذلك إلى» داخل التحليل الخالص يُعدّ خلطاً مع التفسير ويُفقدك نقطة المنهجية.',
  },
  {
    id: 'interpret',
    num: 2,
    labelAr: 'التفسير',
    shortDescAr: 'ربط النتيجة بالسبب والآلية الجزيئية بدقة',
    checklistId: 'chk_interpret',
    path21Days: [10, 13, 16, 17],
    goldenRuleAr: 'اذكر الظاهرة الملاحظة + رابط سببي واضح (يرجع ذلك إلى / لأن) + الآلية الجزيئية أو الخلوية الدقيقة.',
    fatalTrapAr: 'الاكتفاء بإعادة قراءة الأرقام دون ذكر الآلية الجزيئية (إنزيم، رابطة، قناة، مستقبل) يعطيك 0 في التفسير.',
  },
  {
    id: 'deduce',
    num: 3,
    labelAr: 'الاستنتاج',
    shortDescAr: 'استخلاص معلومة علمية جديدة ومجرّدة بلا أرقام',
    checklistId: 'chk_analyse',
    path21Days: [6, 18, 21],
    goldenRuleAr: 'جملة علمية واحدة مجرّدة ومعمّمة تخرج بمفهوم جديد من المعطيات، خالية تماماً من تكرار أرقام التجربة.',
    fatalTrapAr: 'إعادة نسخ أرقام المنحنى أو قول «المادة تؤثر إيجاباً» دون تحديد المفهوم العلمي يُحسب استنتاجاً ضعيفاً.',
  },
  {
    id: 'hypothesis',
    num: 4,
    labelAr: 'صياغة الفرضية',
    shortDescAr: 'اقتراح حل مؤقّت منطقي وقابل للاختبار بصيغة خبرية واضحة',
    checklistId: 'chk_hypothesis',
    path21Days: [7, 8, 9],
    goldenRuleAr: 'صُغ الفرضية كجملة خبرية علمية واضحة وموجزة قابلة للاختبار («نقترح الفرضية التالية: يثبّط... / يعود السبب إلى...») مع تحديد الهدف الجزيئي، دون ألفاظ التردد («ربما / أظن / لعل») ودون لغة اليقين المسبق («بالتأكيد / يثبت قطعاً»).',
    fatalTrapAr: 'استعمال عبارات الشك والإنشاء («ربما / أظن / لعل») أو الجزم المسبق («بالتأكيد / نستنتج قطعاً») أو صياغة فرضية ينفيها السند يُفقدك علامة الفرضية.',
  },
] as const;

export const LAB_SKILL_MAP: Record<LabSkillId, LabSkillMeta> = LAB_SKILLS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<LabSkillId, LabSkillMeta>,
);

export const LAB_EXERCISES: readonly LabShortTextExercise[] = [
  // =========================================================================
  // SKILL 1: التحليل (ANALYSE)
  // =========================================================================
  {
    id: 'lab_analyse_rifampicine',
    skillId: 'analyse',
    unitLabelAr: 'و1 · تركيب البروتين',
    titleAr: 'تأثير الريفاميسين على نسبة دمج اليوريدين المشع',
    shortTextAr:
      'تم قياس نسبة دمج اليوريدين المشع (U*) في خلايا بكتيرية في تراكيز متزايدة من المضاد الحيوي «ريفاميسين». في غياب المضاد (0 µg/mL) بلغت نسبة الدمج 100%، ثم انخفضت تدريجياً إلى 45% عند 2 µg/mL، لتصل إلى 5% فقط عند 8 µg/mL.',
    keyDataPointsAr: ['0 µg/mL ← 100%', '2 µg/mL ← 45%', '8 µg/mL ← 5%'],
    consigneAr: 'حلّل هذه النتائج التجريبية بدقة منهجية.',
    starterTemplateAr:
      'تمثّل المعطيات تغيّر نسبة دمج اليوريدين المشع بدلالة تركيز الريفاميسين حيث نلاحظ في غياب المضاد (0 µg/mL)... وعند زيادة التركيز إلى...',
    linkedDay21: 1,
    criteria: [
      {
        id: 'c_title',
        labelAr: 'تقديم موضوع الوثيقة والمتغيّرين',
        weight: 2.5,
        requiredAny: ['تمثل', 'يمثل', 'توضح', 'يوضح', 'بدلاله', 'تغير'],
        passReasonAr: 'تم تعريف الوثيقة وتحديد المتغيّر بدقة.',
        failReasonAr: 'ابدأ بجملة تعريفية: «تمثّل النتائج تغيّر ... بدلالة ...».',
      },
      {
        id: 'c_trend_nums',
        labelAr: 'وصف التغيّر الكمي بالأرقام والمجالات',
        weight: 3.5,
        requiredAny: ['تناقص', 'انخفاض', 'تنخفض', 'تقل', 'تراجع', 'ينخفض'],
        requireNumbers: true,
        passReasonAr: 'قراءة كمية دقيقة مع توظيف القيم الرقمية (100% → 45% → 5%).',
        failReasonAr: 'اذكر اتجاه التغيّر (تناقص/انخفاض) مرفقاً بالأرقام من النص (100%، 45%، 5%).',
      },
      {
        id: 'c_no_interpret',
        labelAr: 'عدم الخلط مع التفسير (منع «لأن» و«يدل على»)',
        weight: 2,
        forbiddenAny: ['لان', 'يرجع ذلك الى', 'بسبب ارتباط', 'يفسر ذلك', 'وهذا يدل على', 'يدل على', 'دلاله على'],
        passReasonAr: 'التحليل نقي وخالٍ من التفسير الصريح أو المقنّع.',
        failReasonAr: 'تجنّب إدخال التفسير («لأن / يرجع ذلك إلى») أو التفسير المقنّع («وهذا يدل على...») داخل سؤال التحليل الخالص.',
        trapCode: 'INTERPRET_IN_ANALYSE',
        trapMessageAr: 'فخ شائع في الباك: أدخلت التفسير (أو عبارة «يدل على») داخل سؤال «حلّل» — اكتفِ بالوصف الكمي والعلاقة الوصفية ثم الاستنتاج.',
      },
      {
        id: 'c_brief_takeaway',
        labelAr: 'الختم باستنتاج تحليلي قصير ومجرّد',
        weight: 2,
        requiredAny: ['نستنتج', 'ومنه', 'نستخلص', 'اذن'],
        passReasonAr: 'تم ختم التحليل باستنتاج قصير ومباشر.',
        failReasonAr: 'اختم التحليل بسطر قصير: «ومنه نستنتج / نستخلص أن الريفاميسين يثبّط...».',
      },
    ],
    keywords: [
      { labelAr: 'اليوريدين المشع / ARNm', synonyms: ['اليوريدين', 'يوريدين', 'arnm', 'الاستنساخ'] },
      { labelAr: 'الريفاميسين', synonyms: ['الريفاميسين', 'ريفاميسين', 'المضاد الحيوي'] },
      { labelAr: 'تثبيط / تناقص الدمج', synonyms: ['تثبيط', 'يثبط', 'تناقص', 'انخفاض', 'يوقف'] },
    ],
    sampleWeakAr:
      'ينخفض اليوريدين لأن الريفاميسين يرتبط بإنزيم ARN بوليميراز فيوقف الاستنساخ.',
    sampleStrongAr:
      'تمثّل النتائج تغيّر نسبة دمج اليوريدين المشع بدلالة تركيز الريفاميسين؛ حيث نلاحظ أنه في غياب المضاد (0 µg/mL) تكون نسبة الدمج أعظمية (100%)، ومع زيادة تركيز الريفاميسين تنخفض تدريجياً إلى 45% عند 2 µg/mL لتصل إلى 5% عند 8 µg/mL. ومنه نستخلص أن الريفاميسين يثبّط دمج اليوريدين المشع (عملية الاستنساخ) بشدة تتزايد بزيادة تركيزه.',
    modelAnswerAr:
      'تمثّل المعطيات تغيّر نسبة دمج اليوريدين المشع بدلالة تركيز الريفاميسين: في غياب المضاد (0 µg/mL) تكون نسبة الدمج أعظمية (100%)، وبزيادة التركيز تسجّل انخفاضاً تدريجياً لتصل إلى 45% عند 2 µg/mL وتكاد تنعدم (5%) عند 8 µg/mL. ومنه نستخلص أن الريفاميسين يثبّط دمج اليوريدين (الاستنساخ) بشكل متناسب مع تركيزه.',
  },
  {
    id: 'lab_analyse_enzyme_vmax',
    skillId: 'analyse',
    unitLabelAr: 'و3 · النشاط الإنزيمي',
    titleAr: 'حركية إنزيم الغلوكوز أوكسيداز بدلالة تركيز الركيزة',
    shortTextAr:
      'قيسَت السرعة الابتدائية (Vi) لإنزيم الغلوكوز أوكسيداز في تراكيز متزايدة من الركيزة [S] عند pH=7 و37°C. ارتفعت Vi من 0 إلى 60 وحدة اعتبارية بين 0 و10 mmol/L، ثم تباطأ ارتفاعها حتى بلغت 80 وحدة عند 25 mmol/L وبقيت ثابتة عند 80 وحدة حتى 60 mmol/L.',
    keyDataPointsAr: ['0→10 mmol/L: Vi=60', '25 mmol/L: Vi=80', '25→60 mmol/L: ثبات 80'],
    consigneAr: 'قدّم تحليلاً منهجياً لهذه المعطيات الحركية.',
    starterTemplateAr:
      'تمثّل المعطيات تغيّر السرعة الابتدائية (Vi) بدلالة تركيز الركيزة [S]؛ حيث نميّز مجالين: من 0 إلى 25 mmol/L... ومن 25 إلى 60 mmol/L...',
    linkedDay21: 14,
    criteria: [
      {
        id: 'c_title',
        labelAr: 'تحديد موضوع القياس والمتغيّرين',
        weight: 2.5,
        requiredAny: ['تمثل', 'توضح', 'السرعه الابتدائيه', 'بدلاله', 'تغير'],
        passReasonAr: 'تم تحديد المتغيّرين (Vi بدلالة [S]) بوضوح.',
        failReasonAr: 'ابدأ بتعريف الوثيقة: «تمثّل المعطيات تغيّر السرعة الابتدائية Vi بدلالة تركيز الركيزة».',
      },
      {
        id: 'c_split_ranges',
        labelAr: 'تقسيم القراءة إلى مجالين (تزايد ثم ثبات) مع الأرقام',
        weight: 3.5,
        requiredAny: ['ثبات', 'ثابته', 'تثبت', 'اعظميه', 'vmax'],
        requireNumbers: true,
        passReasonAr: 'قراءة مرحلية دقيقة بالأرقام (تزايد حتى 25 mmol/L ثم ثبات عند 80).',
        failReasonAr: 'اذكر المرحلتين بالأرقام: تزايد Vi حتى 80 عند 25 mmol/L ثم ثباتها حتى 60 mmol/L.',
      },
      {
        id: 'c_no_bell_trap',
        labelAr: 'تجنّب التفسير المسبق («لأن / يدل على») أو عبارة «منحنى جرسي»',
        weight: 2,
        forbiddenAny: ['لان', 'جرسي', 'جرسيه', 'بسبب تشبع', 'وهذا يدل على', 'يدل على', 'دلاله على'],
        passReasonAr: 'لا يوجد خلط مع التفسير ولا خطأ «منحنى جرسي».',
        failReasonAr: 'تجنّب «لأن» و«يدل على» داخل التحليل ولا تستعمل وصف «جرسي» مع تركيز الركيزة.',
        trapCode: 'ANALYSE_TRAP_ENZYME',
        trapMessageAr: 'انتبه: لا تدخل التفسير («بسبب تشبّع / لأن / يدل على») في التحليل، ومنحنى [S] ليس جرسياً بل منحنى تشبّع!',
      },
      {
        id: 'c_takeaway',
        labelAr: 'استنتاج تحليلي قصير ومجرّد',
        weight: 2,
        requiredAny: ['نستنتج', 'ومنه', 'نستخلص', 'اذن'],
        passReasonAr: 'استنتاج تحليلي واضح.',
        failReasonAr: 'أضف سطر استنتاج: «ومنه نستخلص أن سرعة التفاعل تتوقف على تركيز الركيزة حتى حد أعظمي».',
      },
    ],
    keywords: [
      { labelAr: 'السرعة الابتدائية / Vmax', synonyms: ['السرعه', 'vi', 'vmax', 'اعظميه'] },
      { labelAr: 'تركيز الركيزة [S]', synonyms: ['الركيزه', 'الغلوكوز', '[s]', 'تراكيز'] },
      { labelAr: 'تزايد ثم ثبات', synonyms: ['تزايد', 'ارتفاع', 'ثبات', 'ثابته'] },
    ],
    sampleWeakAr:
      'السرعة ترتفع ثم تثبت على شكل منحنى جرسي لأن كل المواقع الفعالة تشبّعت بالركيزة.',
    sampleStrongAr:
      'تمثّل المعطيات تغيّر السرعة الابتدائية (Vi) بدلالة تركيز الركيزة [S]؛ حيث نلاحظ في المجال من 0 إلى 25 mmol/L تزايداً سريعاً للسرعة من 0 إلى 60 ثم 80 وحدة اعتبارية، تليها مرحلة ثبات عند القيمة الأعظمية Vmax = 80 وحدة من 25 إلى 60 mmol/L. ومنه نستخلص أن نشاط الإنزيم يرتفع بزيادة الركيزة حتى يبلغ سرعة أعظمية ثابتة.',
    modelAnswerAr:
      'تمثّل المعطيات تغيّر السرعة الابتدائية (Vi) لإنزيم الغلوكوز أوكسيداز بدلالة تركيز الركيزة [S]: بين 0 و25 mmol/L تتزايد Vi تدريجياً لتصل إلى 80 وحدة اعتبارية، ثم تثبت عند 80 وحدة مهما ارتفع التركيز حتى 60 mmol/L. ومنه نستخلص أن سرعة التفاعل الإنزيمي تتزايد بزيادة [S] ثم تبلغ قيمة أعظمية ثابتة (Vmax).',
  },

  // =========================================================================
  // SKILL 2: التفسير (INTERPRET)
  // =========================================================================
  {
    id: 'lab_interpret_phi',
    skillId: 'interpret',
    unitLabelAr: 'و2 · بنية ووظيفة البروتين',
    titleAr: 'هجرة الحمض الأميني غلوتاميك (Glu) في pH = 7',
    shortTextAr:
      'وُضع الحمض الأميني غلوتاميك (pHi = 3.2) في منتصف شريط الهجرة الكهربائية عند pH الوسط = 7 تحت مجال كهربائي. بعد 45 دقيقة، لوحظت هجرة بقعة الغلوتاميك بوضوح نحو القطب الموجب (+).',
    keyDataPointsAr: ['pHi(Glu) = 3.2', 'pH الوسط = 7', 'هجرة نحو القطب الموجب (+)'],
    consigneAr: 'فسّر هجرة الحمض الأميني غلوتاميك نحو القطب الموجب في هذا الوسط.',
    starterTemplateAr:
      'تهاجر بقعة الغلوتاميك نحو القطب الموجب لأن pH الوسط (7) أكبر من pHi (3.2)، فيسلك سلوك... مما يكسبه شحنة...',
    linkedDay21: 13,
    criteria: [
      {
        id: 'c_causal',
        labelAr: 'توظيف رابط سببي صريح',
        weight: 2.5,
        requiredAny: ['لان', 'يرجع ذلك الى', 'يعود ذلك الى', 'بسبب', 'بما ان', 'نظرا ل'],
        passReasonAr: 'الرابط السببي صريح وواضح.',
        failReasonAr: 'اربط الظاهرة بالسبب باستعمال «لأن / يرجع ذلك إلى / بما أن».',
      },
      {
        id: 'c_ph_compare',
        labelAr: 'مقارنة pH الوسط مع pHi وتحديد السلوك الأمفوتيري',
        weight: 3,
        requiredAny: ['اكبر من', 'حمض', 'حامض', 'يفقد بروتون', 'فقدان بروتون', 'h+', 'تتاين الوظيفه الكربوكسيليه'],
        passReasonAr: 'تم تحديد العلاقة pH > pHi وسلوك الحمض (فقدان بروتون H⁺).',
        failReasonAr: 'بيّن أن pH > pHi لذا يسلك الحمض الأميني سلوك حمض (يفقد بروتون H⁺ من الوظيفة الكربوكسيلية).',
      },
      {
        id: 'c_charge_result',
        labelAr: 'ربط الآلية بالشحنة الإجمالية السالبة والهجرة نحو (+)',
        weight: 3,
        requiredAny: ['شحنه سالبه', 'سالبه', 'سالب', 'القطب الموجب', 'ينجذب'],
        passReasonAr: 'تم ربط تأين الوظيفة بالشحنة الإجمالية السالبة ثم الانجذاب للقطب الموجب.',
        failReasonAr: 'اذكر صراحة أن شحنته الإجمالية تصبح سالبة فينجذب نحو القطب الموجب (+).',
      },
      {
        id: 'c_depth',
        labelAr: 'صياغة تفسيرية مكتملة غير مختزلة',
        weight: 1.5,
        minWords: 12,
        passReasonAr: 'الصياغة العلمية متماسكة وكافية.',
        failReasonAr: 'وسّع تفسيرك قليلاً ليربط بين pH > pHi ← السلوك ← الشحنة ← الهجرة.',
      },
    ],
    keywords: [
      { labelAr: 'pH > pHi', synonyms: ['phi', 'ph', '3.2', 'اكبر'] },
      { labelAr: 'سلوك حمض / فقدان H⁺ / COO⁻', synonyms: ['سلوك حمض', 'حمض', 'بروتون', 'coo', 'تتاين'] },
      { labelAr: 'شحنة إجمالية سالبة', synonyms: ['سالبه', 'سالب', 'شحنه'] },
      { labelAr: 'القطب الموجب (+)', synonyms: ['القطب الموجب', 'الموجب'] },
    ],
    sampleWeakAr:
      'هاجر الغلوتاميك إلى القطب الموجب بعد 45 دقيقة عند pH = 7.',
    sampleStrongAr:
      'تهاجر بقعة الغلوتاميك نحو القطب الموجب لأن pH الوسط (7) أكبر من pHi (3.2)، وبالتالي يسلك الحمض الأميني سلوك حمض فيفقد بروتوناً H⁺ (تتأين الوظيفة الكربوكسيلية إلى COO⁻) مما يكسبه شحنة إجمالية سالبة فيُنجذب نحو القطب الموجب.',
    modelAnswerAr:
      'يرجع اتجاه الغلوتاميك نحو القطب الموجب إلى كون pH الوسط (7) أكبر من نقطة تعادله الكهربائي (pHi = 3.2)، فيسلك سلوك حمض بفقدان بروتونات H⁺ (تأين الوظائف الكربوكسيلية إلى COO⁻)، فتصبح شحنته الإجمالية سالبة مما يؤدي إلى هجرته نحو القطب الموجب (+).',
  },
  {
    id: 'lab_interpret_anfinsen',
    skillId: 'interpret',
    unitLabelAr: 'و2 · استقرار البنية الفراغية',
    titleAr: 'فقدان نشاط الريبونوكلياز بوجود اليوريا والـ β-مركبتوإيثانول',
    shortTextAr:
      'أُضيف إلى إنزيم الريبونوكلياز النشيط كل من اليوريا ومركب β-مركبتوإيثانول. انخفض النشاط الإنزيمي من 100% إلى 0% وظهر الجزيء في صورة سلسلة ببتيدية ممدّدة دون بنية فراغية محددة.',
    keyDataPointsAr: ['اليوريا + β-مركبتوإيثانول', 'النشاط: 100% ← 0%', 'سلسلة ممددة'],
    consigneAr: 'فسّر انعدام النشاط الإنزيمي للريبونوكلياز في هذه التجربة.',
    starterTemplateAr:
      'يعود انعدام نشاط الريبونوكلياز إلى أن مادة β-مركبتوإيثانول تقوم بـ... واليوريا تعيق... مما يؤدي إلى...',
    linkedDay21: 17,
    criteria: [
      {
        id: 'c_causal',
        labelAr: 'استعمال رابط سببي واضح',
        weight: 2.5,
        requiredAny: ['لان', 'يرجع ذلك الى', 'يعود', 'بسبب', 'بفعل'],
        passReasonAr: 'تم توظيف رابط سببي صحيح.',
        failReasonAr: 'ابدأ برابط سببي صريح: «يعود انعدام النشاط إلى... / لأن...».',
      },
      {
        id: 'c_bonds',
        labelAr: 'تفسير الأثر الجزيئي (كسر الجسور ثنائية الكبريت والروابط)',
        weight: 3.5,
        requiredAny: ['جسور', 'كبريت', 'روابط', 'تكسير', 'كسر', 'تفكيك'],
        passReasonAr: 'ذكرت الآلية الجزيئية الدقيقة: تكسير الجسور ثنائية الكبريت والروابط المثبتة.',
        failReasonAr: 'اذكر دور المواد الكيميائية: كسر الجسور ثنائية الكبريت (S-S) ومنع الانطواء/الروابط الضعيفة.',
      },
      {
        id: 'c_structure_function',
        labelAr: 'ربط فقدان البنية الفراغية بفقدان الوظيفة (الموقع الفعال)',
        weight: 3,
        requiredAny: ['بنيه فراغيه', 'البنيه الفراغيه', 'الموقع الفعال', 'تخريب', 'فقدان البنيه', 'الوظيفه'],
        passReasonAr: 'ربط ممتاز بين فقدان البنية الفراغية/الموقع الفعال وفقدان الوظيفة.',
        failReasonAr: 'اختم بالربط العلمي: «مما أدى إلى فقدان البنية الفراغية الطبيعية (وتشوه الموقع الفعال) وبالتالي فقدان الوظيفة».',
      },
      {
        id: 'c_depth',
        labelAr: 'جملة تفسيرية مكتملة',
        weight: 1,
        minWords: 10,
        passReasonAr: 'صياغة علمية واضحة ومكتملة.',
        failReasonAr: 'اكتب تفسيراً كاملاً يربط السبب بالآلية ثم بالنتيجة.',
      },
    ],
    keywords: [
      { labelAr: 'الجسور ثنائية الكبريت', synonyms: ['كبريت', 'جسور', 's-s'] },
      { labelAr: 'اليوريا / إعاقة الانطواء', synonyms: ['اليوريا', 'الانطواء', 'الروابط'] },
      { labelAr: 'البنية الفراغية', synonyms: ['البنيه الفراغيه', 'بنيه فراغيه', 'البنيه'] },
      { labelAr: 'فقدان الوظيفة / الموقع الفعال', synonyms: ['الوظيفه', 'الموقع الفعال', 'تخريب', 'نشاط'] },
    ],
    sampleWeakAr:
      'الإنزيم توقف عن العمل وأصبح نشاطه 0% عند إضافة اليوريا.',
    sampleStrongAr:
      'يعود انعدام نشاط الريبونوكلياز إلى أن مادة β-مركبتوإيثانول تعمل على كسر الجسور ثنائية الكبريت، بينما تعيق اليوريا الانطواء وتكوين الروابط المثبتة، مما أدى إلى فقدان البنية الفراغية الطبيعية للإنزيم وتشوه موقعه الفعال وبالتالي فقدان وظيفته.',
    modelAnswerAr:
      'يرجع انعدام النشاط الإنزيمي للريبونوكلياز إلى قيام β-مركبتوإيثانول بتكسير الجسور ثنائية الكبريت (S-S) وإعاقة اليوريا للروابط الضعيفة والانطواء، مما أفقد البروتين بنيته الفراغية الطبيعية وموقعه الفعال ففقد وظيفته التحفيزية.',
  },

  // =========================================================================
  // SKILL 3: الاستنتاج (DEDUCE)
  // =========================================================================
  {
    id: 'lab_deduce_pulse_chase',
    skillId: 'deduce',
    unitLabelAr: 'و1 · مقر تركيب البروتين',
    titleAr: 'الوسم الإشعاعي لليوريدين داخل الخلية',
    shortTextAr:
      'حُضنت خلايا حيوانية لمدة 5 دقائق في وسط يحتوي على يوريدين مشع، فظهر 92% من الإشعاع في النواة و8% فقط في الهيولى. بعد نقلها لمدة 25 دقيقة إلى وسط عادي غير مشع، انخفض الإشعاع في النواة إلى 15% وارتفع في الهيولى إلى 85%.',
    keyDataPointsAr: ['5 د: 92% نواة / 8% هيولى', '25 د: 15% نواة / 85% هيولى'],
    consigneAr: 'ماذا تستنتج من هذه التجربة في جملة علمية دقيقة؟',
    starterTemplateAr:
      'نستنتج أن جزيئة الـ ARNm يتم تركيبها (استنساخها) على مستوى... ثم تنتقل إلى...',
    linkedDay21: 6,
    criteria: [
      {
        id: 'c_marker',
        labelAr: 'استهلال بعبارة استنتاج واضحة',
        weight: 2,
        requiredAny: ['نستنتج', 'استنتج', 'ومنه فان', 'اذن'],
        passReasonAr: 'صيغة استنتاج واضحة («نستنتج أن...»).',
        failReasonAr: 'ابدأ استنتاجك بوضوح: «نستنتج أن...».',
      },
      {
        id: 'c_no_raw_numbers',
        labelAr: 'خلو الاستنتاج من الأرقام التجريبية',
        weight: 3,
        forbidNumbers: true,
        passReasonAr: 'استنتاج علمي مجرّد وخالٍ تماماً من الأرقام.',
        failReasonAr: 'احذف الأرقام (92%، 85%، 5 د...) من الاستنتاج — الاستنتاج فكرة علمية معمّمة وليس وصفاً رقمياً!',
        trapCode: 'NUMBERS_IN_DEDUCTION',
        trapMessageAr: 'فخ قاتل في الباك: وجود أرقام داخل الاستنتاج يحوّله إلى تحليل مكرر ويُفقدك النقطة!',
      },
      {
        id: 'c_new_concept',
        labelAr: 'استخلاص مفهوم علمي جديد (تركيب ARNm في النواة وانتقاله للهيولى)',
        weight: 4,
        requiredAny: ['ينتقل', 'تنتقل', 'انتقال', 'تهاجر', 'هجر', 'يتم تركيبه', 'يركب', 'تركب', 'يستنسخ', 'تستنسخ', 'استنساخ'],
        passReasonAr: 'استخلصت المعلومة العلمية الجديدة (الاستنساخ في النواة ثم الانتقال إلى الهيولى).',
        failReasonAr: 'اذكر المفهوم العلمي المستخلص: يتم تركيب الـ ARNm في النواة ثم ينتقل إلى الهيولى (مقر الترجمة).',
      },
      {
        id: 'c_not_vague',
        labelAr: 'تجنّب العبارات العامة الفارغة',
        weight: 1,
        forbiddenAny: ['التجربه ناجحه', 'الاشعاع مهم', 'النواه مهمه'],
        minWords: 6,
        passReasonAr: 'صياغة علمية دقيقة وليست عامة.',
        failReasonAr: 'اجعل استنتاجك محدداً بمصطلحات الدرس (ARNm، النواة، الهيولى).',
      },
    ],
    keywords: [
      { labelAr: 'ARNm / الوسيط', synonyms: ['arnm', 'arn', 'الرسول', 'الوسيط'] },
      { labelAr: 'النواة (مقر التركيب)', synonyms: ['النواه', 'نواه'] },
      { labelAr: 'الانتقال إلى الهيولى', synonyms: ['الهيولى', 'هيولى', 'ينتقل', 'انتقال'] },
    ],
    sampleWeakAr:
      'نستنتج أن الإشعاع كان 92% في النواة ثم أصبح 85% في الهيولى بعد 25 دقيقة.',
    sampleStrongAr:
      'نستنتج أن جزيئة الـ ARNm تُركّب (تُستنسخ) على مستوى النواة ثم تنتقل إلى الهيولى حيث تلعب دور الوسيط الناقل للمعلومة الوراثية.',
    modelAnswerAr:
      'نستنتج أن الـ ARNm يُركّب على مستوى النواة ثم ينتقل إلى الهيولى لنقل نسخة من المعلومة الوراثية نحو مقر تركيب البروتين.',
  },
  {
    id: 'lab_deduce_antibody',
    skillId: 'deduce',
    unitLabelAr: 'و4 · الدفاع عن الذات (المناعة)',
    titleAr: 'اختبار أوشترلوني وتخصّص الأجسام المضادة',
    shortTextAr:
      'في اختبار الانتشار المناعي (أوشترلوني)، وُضع مصل فأر محصّن ضد الأناتوكسين التكززي في الحفرة المركزية، وأحيط بـ 3 حفر تحتوي على: التوكسين التكززي (1)، توكسين الخناق (2)، وألبومين البقر (3). تشكّل قوس ترسيب واحد فقط بين الحفرة المركزية والحفرة (1).',
    keyDataPointsAr: ['حفرة 1 (توكسين تكززي): قوس ترسيب', 'حفرتا 2 و 3: لا ترسيب'],
    consigneAr: 'استنتج خاصية الأجسام المضادة التي تُبرزها هذه التجربة.',
    starterTemplateAr:
      'نستنتج أن الأجسام المضادة تتميّز بعمل... حيث ترتبط فقط بـ...',
    linkedDay21: 18,
    criteria: [
      {
        id: 'c_marker',
        labelAr: 'استهلال بعبارة استنتاج',
        weight: 2,
        requiredAny: ['نستنتج', 'استنتج', 'اذن', 'ومنه'],
        passReasonAr: 'صيغة الاستنتاج واضحة.',
        failReasonAr: 'ابدأ بـ «نستنتج أن...».',
      },
      {
        id: 'c_no_raw_numbers',
        labelAr: 'صياغة علمية مجرّدة بلا أرقام حفر',
        weight: 2.5,
        forbidNumbers: true,
        passReasonAr: 'استنتاج معمّم وخالٍ من أرقام الحفر.',
        failReasonAr: 'احذف أرقام الحفر (1، 2، 3) من الاستنتاج واكتب القاعدة العلمية مباشرة.',
        trapCode: 'NUMBERS_IN_DEDUCTION',
        trapMessageAr: 'لا تكرر أرقام الحفر داخل الاستنتاج — اذكر الخاصية العلمية المستخلصة مباشرة.',
      },
      {
        id: 'c_specificity',
        labelAr: 'استخلاص مفهوم النوعية / التخصص الوظيفي',
        weight: 4.5,
        requiredAny: ['نوعي', 'نوعيه', 'متخصص', 'تخصص', 'التكامل البنيوي', 'ضد نفس المستضد'],
        passReasonAr: 'ممتاز! استخلصت المفهوم العلمي الدقيق: النوعية / التخصص العالي للأجسام المضادة.',
        failReasonAr: 'اذكر المفهوم العلمي المفتاحي: «الأجسام المضادة ذات عمل نوعي (متخصّص) ضد المستضد الذي حرّض على إنتاجها».',
      },
      {
        id: 'c_concise',
        labelAr: 'دقة واكتمال العبارة',
        weight: 1,
        minWords: 6,
        passReasonAr: 'صياغة علمية موجزة ودقيقة.',
        failReasonAr: 'أكمل الجملة بذكر «الأجسام المضادة» و«المستضد».',
      },
    ],
    keywords: [
      { labelAr: 'الأجسام المضادة', synonyms: ['الاجسام المضاده', 'اجسام مضاده', 'جسم مضاد'] },
      { labelAr: 'النوعية / التخصص', synonyms: ['نوعي', 'نوعيه', 'متخصصه', 'تخصص', 'التكامل'] },
      { labelAr: 'المستضد / مولد الضد', synonyms: ['المستضد', 'مستضد', 'مولد الضد', 'التكززي'] },
    ],
    sampleWeakAr:
      'نستنتج أن الحفرة 1 ظهر فيها قوس ترسيب بينما الحفرة 2 و3 لم يظهر فيها شيء.',
    sampleStrongAr:
      'نستنتج أن عمل الأجسام المضادة يتميّز بالنوعية العالية (التخصّص)، حيث لا ترتبط إلا بالمستضد الذي حرّض على إنتاجها بفضل التكامل البنيوي.',
    modelAnswerAr:
      'نستنتج أن الأجسام المضادة ذات تأثير نوعي (متخصّص)، إذ لا تشكل معقدات مناعية إلا مع المستضد النوعي الذي حرّض على إنتاجها.',
  },

  // =========================================================================
  // SKILL 4: صياغة الفرضية (HYPOTHESIS)
  // =========================================================================
  {
    id: 'lab_hypo_ricin',
    skillId: 'hypothesis',
    unitLabelAr: 'و1 · مثبّطات تركيب البروتين',
    titleAr: 'توقف تركيب البروتين بوجود سمّ الريسين (Ricine)',
    shortTextAr:
      'عولجت خلايا بسمّ نباتي يُدعى «الريسين»، فلوحظ توقف شبه تام في تركيب البروتينات (انخفاض بنسبة 95%)، بينما بقيت كمية الـ ARNm في الهيولى طبيعية (100%) ومطابقة للشاهد.',
    keyDataPointsAr: ['البروتين: انخفاض 95%', 'الـ ARNm في الهيولى: طبيعي 100%'],
    consigneAr: 'اقترح فرضية وجيهة تفسّر بها آلية تأثير سمّ الريسين على تركيب البروتين.',
    starterTemplateAr:
      'نقترح الفرضية التالية: يثبّط سمّ الريسين مرحلة... عن طريق...',
    linkedDay21: 7,
    criteria: [
      {
        id: 'c_tentative',
        labelAr: 'صياغة خبرية علمية واضحة للفرضية (دون تردد «ربما / أظن»)',
        weight: 3,
        requiredAny: ['نقترح', 'نفترض', 'الفرضيه', 'فرضيه', 'يعود سبب', 'يثبط سم'],
        forbiddenAny: ['ربما', 'اظن', 'لعل', 'ممكن'],
        passReasonAr: 'صيغة خبرية علمية دقيقة وقابلة للاختبار خالية من عبارات التردد.',
        failReasonAr: 'ابدأ بصيغة علمية واضحة («نقترح الفرضية التالية: يثبّط... / نفترض أن...») وتجنّب «ربما / أظن / لعل».',
        trapCode: 'WEAK_HYPOTHESIS_WORD',
        trapMessageAr: 'فخ منهجي في الباك: تجنّب ألفاظ الشك الإنشائية («ربما / أظن / لعل») في الفرضية؛ صُغها كجملة خبرية علمية قابلة للاختبار.',
      },
      {
        id: 'c_no_certainty',
        labelAr: 'تجنّب لغة اليقين المسبق («بالتأكيد / يثبت قطعاً / نستنتج»)',
        weight: 2,
        forbiddenAny: ['بالتاكيد', 'مؤكد ان', 'يثبت قطعا', 'نستنتج ان الريسين'],
        passReasonAr: 'الفرضية مقدّمة كحل مؤقت قابل للاختبار دون ادّعاء الإثبات المسبق.',
        failReasonAr: 'تجنّب عبارات اليقين المسبق («بالتأكيد / يثبت قطعاً / نستنتج») عند صياغة فرضية لم تُختبر بعد!',
        trapCode: 'CERTAINTY_IN_HYPOTHESIS',
        trapMessageAr: 'فخ منهجي: الفرضية حل مؤقت يُختبر في الجزء الثاني، فلا يجوز استعمال «بالتأكيد» أو «نستنتج».',
      },
      {
        id: 'c_coherent_target',
        labelAr: 'وجاهة علمية متوافقة مع المعطيات (استهداف الترجمة لا الاستنساخ)',
        weight: 3.5,
        requiredAny: ['الترجمه', 'ترجمه', 'الريبوزوم', 'ريبوزوم', 'arnt', 'تنشيط الاحماض', 'تشكل الروابط الببتيديه'],
        forbiddenAny: ['يثبط الاستنساخ', 'يوقف الاستنساخ', 'يمنع تركيب arnm', 'عمليه الاستنساخ', 'الاستنساخ في النواه'],
        passReasonAr: 'فرضية وجيهة جداً! بما أن الـ ARNm طبيعي، فالخلل يستهدف مرحلة الترجمة أو الريبوزومات.',
        failReasonAr: 'انتبه للمعطيات: كمية ARNm طبيعية (100%)، لذا اقترح آلية تستهدف «الترجمة» (الريبوزوم أو ARNt أو تنشيط الأحماض الأمينية) وليس الاستنساخ!',
        trapCode: 'INCOHERENT_HYPOTHESIS',
        trapMessageAr: 'الفرضية تتناقض مع النص! وجود ARNm بنسبة 100% ينفي توقف الاستنساخ ويوجه الفرضية نحو مرحلة الترجمة.',
      },
      {
        id: 'c_testable',
        labelAr: 'اقتراح آلية واضحة قابلة للاختبار',
        weight: 1.5,
        minWords: 8,
        passReasonAr: 'الآلية المقترحة واضحة وقابلة للتحقق التجريبي.',
        failReasonAr: 'وضّح الآلية المقترحة في جملة علمية كاملة (مثلاً: منع ارتباط الريبوزوم أو تثبيط الاستطالة).',
      },
    ],
    keywords: [
      { labelAr: 'الريسين', synonyms: ['الريسين', 'ريسين', 'السم'] },
      { labelAr: 'مرحلة الترجمة', synonyms: ['الترجمه', 'ترجمه', 'استطاله'] },
      { labelAr: 'الريبوزوم / ARNt / تنشيط', synonyms: ['الريبوزوم', 'ريبوزوم', 'arnt', 'تنشيط', 'ببتيديه'] },
    ],
    sampleWeakAr:
      'بالتأكيد يوقف سمّ الريسين عملية الاستنساخ في النواة.',
    sampleStrongAr:
      'نقترح الفرضية التالية: يثبّط سمّ الريسين مرحلة الترجمة على مستوى الهيولى عن طريق تخريب الريبوزوم (أو منع ارتباط الـ ARNt بالريبوزوم)، مما يوقف تركيب البروتين رغم وجود الـ ARNm.',
    modelAnswerAr:
      'نقترح الفرضية التالية: يثبّط سمّ الريسين مرحلة الترجمة (وليس الاستنساخ) بتثبيط عمل الريبوزومات أو منع تنشيط/ارتباط الـ ARNt، مما يؤدي إلى توقف تركيب البروتين رغم توفر الـ ARNm.',
  },
  {
    id: 'lab_hypo_synapse',
    skillId: 'hypothesis',
    unitLabelAr: 'و5 · الاتصال العصبي',
    titleAr: 'شلل عضلي بعد حقن سمّ الألفا-بونغاروتوكسين',
    shortTextAr:
      'عند تنبيه العصبون المحرّك في وجود سمّ «ألفا-بونغاروتوكسين»، نُسجّل تحريراً طبيعياً للأسيتيل كولين (ACh) في الشق المشبكي (100%)، لكن لا يُسجّل أي كمون بعد مشبكي تنبيهي (PPSE = 0 mV) في الليف العضلي.',
    keyDataPointsAr: ['تحرير ACh: طبيعي 100%', 'PPSE في الليف العضلي: 0 mV'],
    consigneAr: 'صُغ فرضية وجيهة حول موقع وآلية تأثير هذا السمّ على مستوى المشبك.',
    starterTemplateAr:
      'نقترح الفرضية التالية: يتثبّت سمّ ألفا-بونغاروتوكسين على... مما يمنع...',
    linkedDay21: 9,
    criteria: [
      {
        id: 'c_tentative',
        labelAr: 'صياغة خبرية علمية واضحة للفرضية (دون «ربما / أظن»)',
        weight: 3,
        requiredAny: ['نقترح', 'نفترض', 'فرضيه', 'الفرضيه', 'يعود سبب', 'يتثبت سم'],
        forbiddenAny: ['ربما', 'اظن', 'لعل', 'ممكن'],
        passReasonAr: 'تم استعمال صياغة خبرية علمية واضحة للفرضية دون تردد.',
        failReasonAr: 'ابدأ بصيغة علمية واضحة مثل «نقترح الفرضية التالية: يتثبّت السمّ... / نفترض أن...» وتجنّب «ربما / أظن».',
        trapCode: 'WEAK_HYPOTHESIS_WORD',
        trapMessageAr: 'فخ منهجي في الباك: تجنّب ألفاظ الشك الإنشائية («ربما / أظن / لعل») في صياغة الفرضية.',
      },
      {
        id: 'c_no_certainty',
        labelAr: 'تجنّب لغة اليقين المسبق («بالتأكيد / قطعاً / نستنتج»)',
        weight: 2,
        forbiddenAny: ['بالتاكيد', 'قطعا', 'نستنتج ان السم'],
        passReasonAr: 'الفرضية مقدّمة كحل مؤقت قابل للاختبار دون ادّعاء الإثبات المسبق.',
        failReasonAr: 'تجنّب اليقين المسبق («بالتأكيد / قطعاً / نستنتج») داخل الفرضية.',
        trapCode: 'CERTAINTY_IN_HYPOTHESIS',
        trapMessageAr: 'الفرضية حل مؤقت ينتظر التجربة — تجنّب لغة اليقين المسبق مثل «بالتأكيد».',
      },
      {
        id: 'c_coherent_postsynaptic',
        labelAr: 'وجاهة متوافقة مع المعطيات (مستقبلات ACh بعد مشبكية أو قنوات Na⁺)',
        weight: 3.5,
        requiredAny: ['مستقبلات', 'المستقبلات القنويه', 'الغشاء بعد المشبكي', 'بعد مشبكي', 'قنوات', 'انزيم', 'تفكيك الاستيل'],
        forbiddenAny: ['يمنع تحرير الاستيل', 'يمنع افراز الاستيل', 'يوقف تحرير ach'],
        passReasonAr: 'فرضية وجيهة جداً متسقة مع التحرير الطبيعي للـ ACh وغياب الـ PPSE.',
        failReasonAr: 'بما أن تحرير ACh طبيعي (100%)، وجّه فرضيتك نحو الغشاء بعد المشبكي (التثبت على مستقبلات ACh ومنع انفتاح قنوات Na⁺).',
        trapCode: 'INCOHERENT_HYPOTHESIS',
        trapMessageAr: 'انتبه للمعطيات: النص يؤكد أن تحرير ACh طبيعي 100%، لذا الخلل يقع بعد التحرير (في المستقبلات بعد المشبكية).',
      },
      {
        id: 'c_testable',
        labelAr: 'تحديد أثر واضح قابل للاختبار',
        weight: 1.5,
        minWords: 8,
        passReasonAr: 'الآلية المقترحة دقيقة وقابلة للاختبار.',
        failReasonAr: 'وضّح كيف يمنع السم تولّد PPSE (مثلاً: منع تثبّت ACh ومنع دخول شوارد Na⁺).',
      },
    ],
    keywords: [
      { labelAr: 'مستقبلات ACh بعد المشبكية', synonyms: ['مستقبلات', 'بعد مشبكي', 'بعد المشبكي'] },
      { labelAr: 'الأسيتيل كولين (ACh)', synonyms: ['الاستيل كولين', 'ach', 'استيل'] },
      { labelAr: 'قنوات Na⁺ / زوال الاستقطاب (PPSE)', synonyms: ['na+', 'الصوديوم', 'قنوات', 'ppse', 'انفتاح'] },
    ],
    sampleWeakAr:
      'بالتأكيد يمنع السمّ تحرير الأسيتيل كولين من النهاية قبل المشبكية.',
    sampleStrongAr:
      'نقترح الفرضية التالية: يتثبّت سمّ ألفا-بونغاروتوكسين على المستقبلات القنوية للأسيتيل كولين في الغشاء بعد المشبكي، مما يمنع ارتباط الـ ACh وانفتاح قنوات Na⁺ وبالتالي يمنع تولّد الـ PPSE.',
    modelAnswerAr:
      'نقترح الفرضية التالية: يرتبط سمّ ألفا-بونغاروتوكسين نوعياً بمستقبلات الأسيتيل كولين في الغشاء بعد المشبكي (تنافسياً)، فيمنع تثبّت ACh وانفتاح القنوات المبوبة كيميائياً لـ Na⁺ مما يمنع تسجيل PPSE.',
  },
];

export function getExercisesForSkill(skillId: LabSkillId): LabShortTextExercise[] {
  return LAB_EXERCISES.filter((ex) => ex.skillId === skillId);
}

function matchesNormalizedPattern(normalizedText: string, rawPattern: string): boolean {
  const pat = normalizeBacText(rawPattern).trim();
  if (!pat) return false;
  // For short single-word connectors (e.g. 'لان', 'قد', 'اذن'), enforce token start boundary
  // so 'لان' never falsely matches inside 'الانزيم' or 'المجالان'.
  if (!pat.includes(' ') && pat.length <= 4) {
    const tokens = normalizedText.split(/[\s،,.;:()«»"\-ـ/]+/).filter(Boolean);
    return tokens.some((tok) => tok === pat || (pat === 'لان' && (tok === 'لانه' || tok === 'لانها' || tok === 'لانهم')));
  }
  return normalizedText.includes(pat);
}

/**
 * Instant Smart Grader for «مختبر المنهجية».
 * Evaluates Layer 1 (Methodology criteria & BAC trap detection: /10)
 * + Layer 2 (Scientific keywords precision: /10) => Total /20.
 */
export function evaluateLabAnswer(
  rawAnswer: string,
  exercise: LabShortTextExercise,
): LabEvaluationResult {
  const trimmed = rawAnswer.trim();
  if (!trimmed) {
    return {
      isEmpty: true,
      methodologyScore10: 0,
      scienceScore10: 0,
      totalScore20: 0,
      percentage: 0,
      passedMilestone: false,
      tier: 'empty',
      tierLabelAr: 'بانتظار إجابتك',
      criteriaResults: exercise.criteria.map((c) => ({
        id: c.id,
        labelAr: c.labelAr,
        passed: false,
        reasonAr: c.failReasonAr,
      })),
      matchedKeywords: [],
      missingKeywords: exercise.keywords.map((k) => k.labelAr),
      traps: [],
      smartFeedbackAr:
        'اقرأ النص العلمي القصير ثم اكتب إجابتك في المساحة المخصصة، أو جرّب مقارنة «إجابة ضعيفة» مع «الإجابة النموذجية».',
      nextCorrectionStepsAr: [exercise.criteria[0]?.failReasonAr ?? 'ابدأ بكتابة إجابتك المنهجية.'],
    };
  }

  const normalized = normalizeBacText(trimmed);
  const wordCount = trimmed.split(/\s+/).filter(Boolean).length;
  const hasDigits = /\d/.test(trimmed);

  let totalWeight = 0;
  let earnedWeight = 0;
  const criteriaResults: LabCriterionResult[] = [];
  const traps: LabTrapAlert[] = [];

  for (const rule of exercise.criteria) {
    totalWeight += rule.weight;
    let passed = true;
    let reasonAr = rule.passReasonAr;

    if (rule.forbiddenAny && rule.forbiddenAny.length > 0) {
      const hitForbidden = rule.forbiddenAny.some((pat) =>
        matchesNormalizedPattern(normalized, pat),
      );
      if (hitForbidden) {
        passed = false;
        reasonAr = rule.failReasonAr;
        if (rule.trapCode && rule.trapMessageAr) {
          traps.push({ code: rule.trapCode, messageAr: rule.trapMessageAr });
        }
      }
    }

    if (passed && rule.forbidNumbers && hasDigits) {
      passed = false;
      reasonAr = rule.failReasonAr;
      if (rule.trapCode && rule.trapMessageAr) {
        traps.push({ code: rule.trapCode, messageAr: rule.trapMessageAr });
      }
    }

    if (passed && rule.requiredAny && rule.requiredAny.length > 0) {
      const hitRequired = rule.requiredAny.some((pat) =>
        matchesNormalizedPattern(normalized, pat),
      );
      if (!hitRequired) {
        passed = false;
        reasonAr = rule.failReasonAr;
      }
    }

    if (passed && rule.requireNumbers && !hasDigits) {
      passed = false;
      reasonAr = rule.failReasonAr;
    }

    if (passed && rule.minWords && wordCount < rule.minWords) {
      passed = false;
      reasonAr = rule.failReasonAr;
    }

    if (passed) {
      earnedWeight += rule.weight;
    }

    criteriaResults.push({
      id: rule.id,
      labelAr: rule.labelAr,
      passed,
      reasonAr,
    });
  }

  const methodologyScore10 =
    totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 10) : 0;

  const matchedKeywords: string[] = [];
  const missingKeywords: string[] = [];
  for (const kw of exercise.keywords) {
    const found = kw.synonyms.some((syn) =>
      normalized.includes(normalizeBacText(syn)),
    );
    if (found) matchedKeywords.push(kw.labelAr);
    else missingKeywords.push(kw.labelAr);
  }

  const scienceScore10 =
    exercise.keywords.length > 0
      ? Math.round((matchedKeywords.length / exercise.keywords.length) * 10)
      : 10;

  const totalScore20 = methodologyScore10 + scienceScore10;
  const percentage = Math.round((totalScore20 / 20) * 100);
  const passedMilestone = totalScore20 >= LAB_PASS_THRESHOLD_20 && traps.length === 0;

  let tier: LabEvaluationResult['tier'] = 'needs_work';
  let tierLabelAr = 'يحتاج تصحيحاً';
  if (totalScore20 >= 16 && traps.length === 0) {
    tier = 'excellent';
    tierLabelAr = 'إتقان باك 18+';
  } else if (totalScore20 >= 12) {
    tier = 'good';
    tierLabelAr = 'قريب من الإتقان';
  }

  const failedCriteria = criteriaResults.filter((c) => !c.passed);
  const nextCorrectionStepsAr: string[] = [];
  if (traps.length > 0) {
    nextCorrectionStepsAr.push(traps[0].messageAr);
  }
  for (const fc of failedCriteria.slice(0, 2)) {
    if (!nextCorrectionStepsAr.includes(fc.reasonAr)) {
      nextCorrectionStepsAr.push(fc.reasonAr);
    }
  }
  if (missingKeywords.length > 0) {
    nextCorrectionStepsAr.push(
      `أضف المصطلح العلمي المفتاحي: ${missingKeywords.slice(0, 2).join(' + ')}.`,
    );
  }

  let smartFeedbackAr = '';
  if (passedMilestone && totalScore20 >= 16) {
    smartFeedbackAr =
      'ممتاز! إجابتك تجمع بين الصياغة المنهجية الرسمية والمصطلحات العلمية الدقيقة — جاهزة للاعتماد في مسار 21 يوماً.';
  } else if (traps.length > 0) {
    smartFeedbackAr = traps[0].messageAr;
  } else if (passedMilestone) {
    smartFeedbackAr =
      'أحسنت! تجاوزت عتبة الإتقان (14/20) ويمكنك اعتماد النتيجة الآن في مسار 21 يوماً، أو تحسينها نحو 20/20.';
  } else if (scienceScore10 >= 7 && methodologyScore10 < 7) {
    smartFeedbackAr =
      'فهمك العلمي جيّد، لكن النقاط تضيع في الهيكل المنهجي — طبّق الملاحظة الحمراء الأولى لرفع علامتك فوراً.';
  } else if (methodologyScore10 >= 7 && scienceScore10 < 7) {
    smartFeedbackAr =
      'البناء المنهجي سليم! أضف الكلمات المفتاحية العلمية الناقصة لتحصل على العلامة الكاملة.';
  } else {
    smartFeedbackAr =
      'استعن بقالب البداية ثم راجع معايير التصحيح خطوة بخطوة حتى تتجاوز 14/20.';
  }

  return {
    isEmpty: false,
    methodologyScore10,
    scienceScore10,
    totalScore20,
    percentage,
    passedMilestone,
    tier,
    tierLabelAr,
    criteriaResults,
    matchedKeywords,
    missingKeywords,
    traps,
    smartFeedbackAr,
    nextCorrectionStepsAr,
  };
}

/**
 * Computes live progress inside the core 21-Day Methodology Path (Days 1..21)
 * and links the currently selected skill to its exact 21-day roadmap milestones.
 */
export function computePath21LabLink(
  state: UserMethodoState,
  skillId: LabSkillId,
): Path21LabLink {
  const skill = LAB_SKILL_MAP[skillId];
  const completedSet = new Set(state.completed_days);
  const days21 = ROADMAP_DAYS.slice(0, PATH_21_TOTAL_DAYS);

  const completedDays21 = days21.filter((d) => completedSet.has(d.day)).length;
  const pct21 = Math.round((completedDays21 / PATH_21_TOTAL_DAYS) * 100);

  const skillDays = skill.path21Days
    .map((dayNum) => ROADMAP_DAYS.find((d) => d.day === dayNum))
    .filter((d): d is RoadmapDay => Boolean(d))
    .map((day) => ({
      day,
      completed: completedSet.has(day.day),
    }));

  const skillCompletedDays21 = skillDays.filter((item) => item.completed).length;
  const nextPendingSkillDay = skillDays.find((item) => !item.completed)?.day;
  const nextPendingAny21 = days21.find((d) => !completedSet.has(d.day));
  const recommendedDay =
    nextPendingSkillDay ?? nextPendingAny21 ?? skillDays[0]?.day ?? days21[0];

  const skillRadarScore = state.radar_scores[skill.checklistId] ?? 30;

  return {
    totalDays21: PATH_21_TOTAL_DAYS,
    completedDays21,
    pct21,
    skillCompletedDays21,
    skillTotalDays21: skillDays.length,
    recommendedDay,
    skillDays,
    skillRadarScore,
  };
}

/**
 * Applies a committed «مختبر المنهجية» result to UserMethodoState so practice
 * genuinely advances the student's 21-day path, radar mastery, and streak.
 */
export function applyLabResultToMethodoState(
  prevState: UserMethodoState,
  payload: LabCommitPayload,
  todayIso: string = todayIsoLocal(),
): LabCommitOutcome {
  const accuracy = Math.max(0, Math.min(1, payload.totalScore20 / 20));
  const skill = LAB_SKILL_MAP[payload.skillId];
  const completedSet = new Set(prevState.completed_days);

  if (payload.passedMilestone) {
    // Pick the exercise's linked 21-day milestone if uncompleted, else the next uncompleted day for this skill in 1..21
    const candidateDays = [
      payload.linkedDayNumber,
      ...skill.path21Days.filter((d) => d !== payload.linkedDayNumber),
    ].filter((d) => d >= 1 && d <= PATH_21_TOTAL_DAYS);

    const dayToComplete = candidateDays.find((d) => !completedSet.has(d)) ?? null;

    if (dayToComplete !== null) {
      let nextState = recordDayCompletion(
        prevState,
        dayToComplete,
        accuracy,
        todayIso,
        payload.trapCode,
      );
      // Also ensure the practiced skill's radar checklist gets a clear boost if the day had a different target checklist
      const prevSkillScore = nextState.radar_scores[payload.checklistId] ?? 30;
      const targetFloor = Math.min(100, Math.max(prevSkillScore, Math.round(accuracy * 100)));
      if (targetFloor > prevSkillScore) {
        nextState = {
          ...nextState,
          radar_scores: {
            ...nextState.radar_scores,
            [payload.checklistId]: Math.min(100, prevSkillScore + Math.min(15, targetFloor - prevSkillScore)),
          },
        };
      }

      return {
        nextState,
        completedNewDay21: dayToComplete,
        xpEarned: 35,
        summaryAr: `تم اعتماد نتيجتك (${payload.totalScore20}/20) وإنجاز اليوم ${dayToComplete} في مسار الـ 21 يوماً (+35 XP)!`,
      };
    }

    // All linked 21-day days for this skill are already completed: boost skill radar directly
    const nextState = recordTargetedRadarBoost(
      prevState,
      payload.checklistId,
      accuracy,
      todayIso,
      payload.trapCode,
    );
    return {
      nextState,
      completedNewDay21: null,
      xpEarned: 25,
      summaryAr: `أحسنت! (${payload.totalScore20}/20) — تم تعزيز رادار مهارة «${skill.labelAr}» (+25 XP).`,
    };
  }

  // Below passing threshold (< 14/20): record targeted practice without marking the 21-day day complete
  const nextState = recordTargetedRadarBoost(
    prevState,
    payload.checklistId,
    Math.min(0.45, accuracy),
    todayIso,
    payload.trapCode,
  );
  return {
    nextState,
    completedNewDay21: null,
    xpEarned: 10,
    summaryAr: `تم حفظ محاولتك (${payload.totalScore20}/20، +10 XP). ارفع العلامة إلى 14/20 فما فوق لإنجاز اليوم ${payload.linkedDayNumber} تلقائياً في مسار 21 يوماً.`,
  };
}

export function loadSavedLabScores(): Record<string, number> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(LAB_SCORES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    const clean: Record<string, number> = {};
    for (const [key, val] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof val === 'number' && Number.isFinite(val)) {
        clean[key] = Math.max(0, Math.min(20, Math.round(val)));
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function saveLabScores(scores: Record<string, number>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LAB_SCORES_STORAGE_KEY, JSON.stringify(scores));
  } catch {
    // Ignore storage quota / private mode errors
  }
}
