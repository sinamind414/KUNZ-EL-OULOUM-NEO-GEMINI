// src/lib/topTenBacEssayErrors.ts
// Curated, pedagogically rigorous diagnostic catalog of the Top 10 recurrent
// student errors in Algerian BAC SVT essays (ONEC official grading rubric),
// plus pure filtering, self-audit persistence, and risk scoring helpers.

import type { ChecklistId } from './methodoEngine';

export type BacEssayErrorCategory =
  | 'all'
  | 'scientific_text'
  | 'data_analysis'
  | 'reasoning_hypothesis'
  | 'synthesis_terminology';

export interface BacEssayErrorCategoryMeta {
  id: BacEssayErrorCategory;
  labelAr: string;
}

export const BAC_ESSAY_ERROR_CATEGORIES: readonly BacEssayErrorCategoryMeta[] = [
  { id: 'all', labelAr: 'الكل (10)' },
  { id: 'scientific_text', labelAr: 'النص العلمي' },
  { id: 'data_analysis', labelAr: 'تحليل الوثائق' },
  { id: 'reasoning_hypothesis', labelAr: 'الفرضية والاستدلال' },
  { id: 'synthesis_terminology', labelAr: 'التركيب والمصطلحات' },
];

export interface TopBacEssayError {
  rank: number;
  id: string;
  category: Exclude<BacEssayErrorCategory, 'all'>;
  categoryLabelAr: string;
  titleAr: string;
  exerciseScopeAr: string;
  /** Recurrence frequency across Algerian BAC SVT correction sheets (%). */
  recurrencePct: number;
  /** Typical point deduction in official ONEC marking scale. */
  avgPointLossNum: number;
  avgPointLossLabelAr: string;
  severity: 'critical' | 'high' | 'moderate';
  checklistId: ChecklistId;
  /** Optional trap codes matched against `methodoState.frequent_traps_hit`. */
  trapCodes: readonly string[];
  symptomAr: string;
  wrongExcerptAr: string;
  modelFixAr: string;
  onecRuleAr: string;
}

export const TOP_10_BAC_ESSAY_ERRORS: readonly TopBacEssayError[] = [
  {
    rank: 1,
    id: 'err_01_missing_problem_sci_text',
    category: 'scientific_text',
    categoryLabelAr: 'النص العلمي',
    titleAr: 'غياب المقدمة والمشكل العلمي في النص العلمي (التمرين 1)',
    exerciseScopeAr: 'التمرين 1 · استرجاع منظم (5 ن)',
    recurrencePct: 78,
    avgPointLossNum: 1.25,
    avgPointLossLabelAr: '-1.0 إلى -1.5 ن',
    severity: 'critical',
    checklistId: 'chk_scientific_text',
    trapCodes: ['missing_problem', 'missing_intro', 'missing_conclusion'],
    symptomAr: 'الدخول مباشرة في العرض دون تمهيد سياقي يطرح المشكل العلمي بدقة، أو كتابة العرض كنقاط مفككة بلا خاتمة تجيب عن الإشكالية.',
    wrongExcerptAr: '«تتم عملية الاستنساخ في النواة بتدخل ARN بوليميراز ثم تخرج نسخة ARNm إلى الهيولى أين تتم الترجمة...» (بلا مقدمة ولا مشكل ولا خاتمة).',
    modelFixAr: '«تتحكم المورثات في بناء بروتينات نوعية تحدد النمط الظاهري للفرد، غير أن بعض الطفرات أو المثبطات تعيق هذا التعبير. فكيف تؤمن آليتا الاستنساخ والترجمة تركيب بروتين وظيفي، وكيف يؤثر المثبّط X على هذا المسار؟ ... (عرض مهيكل) ... ومنه نستنتج أن ...»',
    onecRuleAr: 'شبكة تصحيح النص العلمي تمنح 0.5 إلى 0.75 ن للمقدمة + طرح المشكل، و0.5 ن للخاتمة المجيبة عن المشكل، و0.5 ن للانسجام اللغوي والعلمي.',
  },
  {
    rank: 2,
    id: 'err_02_analysis_vs_interpretation',
    category: 'data_analysis',
    categoryLabelAr: 'تحليل الوثائق',
    titleAr: 'الخلط بين التحليل والتفسير (إقحام «لأن» داخل التحليل)',
    exerciseScopeAr: 'التمرين 2 و 3 · استغلال الوثائق',
    recurrencePct: 74,
    avgPointLossNum: 1.0,
    avgPointLossLabelAr: '-0.75 إلى -1.25 ن',
    severity: 'critical',
    checklistId: 'chk_analyse',
    trapCodes: ['premature_interpretation', 'verb_confusion'],
    symptomAr: 'تقديم آليات خلوية أو روابط سببية (لأن، بسبب، راجع إلى) في سؤال «حلّل»، أو الاكتفاء بوصف سطحي للأرقام في سؤال «فسّر».',
    wrongExcerptAr: '«في سؤال حلّل المنحنى: نلاحظ تناقص نشاط الإنزيم بعد 45°م لأن الروابط الهيدروجينية تكسرت وتخرب الموقع الفعال.»',
    modelFixAr: '«يمثل المنحنى تغيرات سرعة التفاعل الإنزيمي بدلالة درجة الحرارة: من 10°م إلى 37°م تزداد السرعة لتبلغ أقصاها (100% عند 37°م)، ثم تتناقص تدريجياً لتنعدم عند 60°م. الاستنتاج: للإنزيم درجة حرارة مثلى (37°م) يبلغ عندها نشاطه الأعظمي.»',
    onecRuleAr: 'التحليل = تعريف الوثيقة + تفكيك منهجي للمعطيات (مجالات/قيم/وحدات) + استنتاج فقط. التفسير = «كيف ولماذا» بالربط السببي مع المكتسبات.',
  },
  {
    rank: 3,
    id: 'err_03_doubtful_hypothesis_wording',
    category: 'reasoning_hypothesis',
    categoryLabelAr: 'الفرضية والاستدلال',
    titleAr: 'صياغة الفرضية بصيغة الشك («ربما / لعل / قد يكون»)',
    exerciseScopeAr: 'التمرين 3 · اقتراح فرضيات (8 ن)',
    recurrencePct: 71,
    avgPointLossNum: 0.75,
    avgPointLossLabelAr: '-0.5 إلى -1.0 ن',
    severity: 'critical',
    checklistId: 'chk_hypothesis',
    trapCodes: ['conditional_hypothesis', 'dubitative_hypothesis'],
    symptomAr: 'استعمال عبارات التردد في بداية الفرضية أو طرح فرضيات خيالية غير قابلة للاختبار التجريبي ولا ترتبط بالمعطى الأولي.',
    wrongExcerptAr: '«ربما قد يكون الدواء يؤثر بطريقة ما على الخلية، ولعل البروتين لا يعمل جيداً.»',
    modelFixAr: '«الفرضية 1: يثبط الدواء (X) نشاط إنزيم ARN بوليميراز مما يمنع عملية الاستنساخ وتركيب الـ ARNm. الفرضية 2: يرتبط الدواء (X) بتحت الوحدة الكبرى للريبوزوم فيوقف مرحلة الاستطالة أثناء الترجمة.»',
    onecRuleAr: 'الفرضية في البكالوريا تُصاغ بجملة إخبارية جازمة ومحددة آلياً (ممنوع «ربما / لعل») وقابلة للاختبار بمعطيات الجزء الثاني.',
  },
  {
    rank: 4,
    id: 'err_04_missing_doc_conclusion',
    category: 'data_analysis',
    categoryLabelAr: 'تحليل الوثائق',
    titleAr: 'إهمال الجملة الاستنتاجية بعد استغلال كل شكل أو وثيقة',
    exerciseScopeAr: 'التمرين 2 و 3 · المهمة المركّبة',
    recurrencePct: 68,
    avgPointLossNum: 1.0,
    avgPointLossLabelAr: '-0.5 إلى -1.5 ن',
    severity: 'critical',
    checklistId: 'chk_analyse',
    trapCodes: ['missing_conclusion'],
    symptomAr: 'وصف معطيات الشكل (أ) ثم الانتقال مباشرة للشكل (ب) دون استخراج معلومة علمية مستنتَجة تُبنى عليها خطوة الربط.',
    wrongExcerptAr: '«في الشكل (أ) نسبة الـ O2 ثابتة في الظلام وتتناقص في الضوء، وفي الشكل (ب) نلاحظ وجود كمون عمل...»',
    modelFixAr: '«من الشكل (أ): ... الاستنتاج (أ): يستلزم انطلاق الـ O2 توفر الضوء ووجود مستقبل إلكترونات. ومن الشكل (ب): ... الاستنتاج (ب): يثبط المبيد انتقال الإلكترونات في السلسلة التركيبية الضوئية.»',
    onecRuleAr: 'في سلم التنقيط الرسمي، يُفرد لكل استنتاج جزئي 0.25 إلى 0.5 ن؛ غيابه يحرمك من علامة الاستنتاج وعلامة الربط معاً.',
  },
  {
    rank: 5,
    id: 'err_05_unintegrated_complex_task',
    category: 'synthesis_terminology',
    categoryLabelAr: 'التركيب والمصطلحات',
    titleAr: 'التوقف عند استغلال الوثائق دون «الربط والتركيب» في المهمة المركّبة',
    exerciseScopeAr: 'التمرين 3 · الجزء الثاني (8 ن)',
    recurrencePct: 65,
    avgPointLossNum: 1.5,
    avgPointLossLabelAr: '-1.0 إلى -2.0 ن',
    severity: 'critical',
    checklistId: 'chk_complex_validate',
    trapCodes: ['missing_synthesis', 'unsupported_claim'],
    symptomAr: 'استغلال الأشكال (أ، ب، ج) بشكل معزول ثم ترك الإجابة معلّقة دون فقرة «الربط» التي تدمج الاستنتاجات وتجيب صراحة عن المشكل وتصادق على الفرضية.',
    wrongExcerptAr: '«استنتاج أ: ... استنتاج ب: ... استنتاج ج: ... إذن الفرضية 2 صحيحة.» (دون ربط الآلية السببية الكاملة).',
    modelFixAr: '«الربط والمصادقة: مما سبق يتبيّن أن المركب (Y) يرتبط نوعياً بالقنوات الفولطية لـ Na+ (الشكل أ) فيمنع تدفق شوارد Na+ نحو الداخل (الشكل ب)، مما يوقف توليد كمونات العمل ويمنع انتقال الرسالة العصبية (الشكل ج)؛ وهذا ما يؤكد صحة الفرضية 2 وينفي الفرضية 1.»',
    onecRuleAr: 'فقرة «الربط» هي العمود الفقري للمهمة المركبة: يجب وصل الاستنتاجات الجزئية بسلسلة سببية («مما يؤدي إلى ← فينتج عنه») مع الإجابة الصريحة على التعليمة.',
  },
  {
    rank: 6,
    id: 'err_06_numbers_without_units_or_ref',
    category: 'data_analysis',
    categoryLabelAr: 'تحليل الوثائق',
    titleAr: 'سرد أرقام مجردة دون وحدات قياس أو إحالة صريحة للوثيقة',
    exerciseScopeAr: 'التمرين 2 و 3 · قراءة كمية',
    recurrencePct: 62,
    avgPointLossNum: 0.75,
    avgPointLossLabelAr: '-0.5 إلى -0.75 ن',
    severity: 'high',
    checklistId: 'chk_analyse',
    trapCodes: ['missing_unit', 'missing_reference'],
    symptomAr: 'كتابة «ارتفع إلى 2.4 ثم نزل إلى 0.3» دون ذكر الوحدة (غ/ل، وحدة اعتبارية، mV، ثانية) أو دون الإشارة إلى رقم الوثيقة والشكل.',
    wrongExcerptAr: '«نلاحظ أن الكمية ترتفع حتى 45 ثم تنخفض وتبقى ثابتة عند 5.»',
    modelFixAr: '«انطلاقاً من الشكل (أ) من الوثيقة (2): يرتفع تركيز الـ ATP من 10 إلى 45 وحدة اعتبارية (و.إ) خلال الدقائق 0–4 د، ثم يتناقص تدريجياً ليستقر عند 5 و.إ ابتداءً من الدقيقة 8 د.»',
    onecRuleAr: 'إرفاق كل قيمة بوحدتها والمجال الزمني + تسمية الوثيقة (الشكل/الوثيقة) مؤشر إلزامي في شبكة تقويم الاستدلال العلمي.',
  },
  {
    rank: 7,
    id: 'err_07_disconnected_comparison',
    category: 'data_analysis',
    categoryLabelAr: 'تحليل الوثائق',
    titleAr: 'تحويل «المقارنة» إلى وصفين منفصلين دون أدوات ربط ومعايير',
    exerciseScopeAr: 'التمرين 2 و 3 · فعل الأداء «قارن»',
    recurrencePct: 58,
    avgPointLossNum: 0.75,
    avgPointLossLabelAr: '-0.5 إلى -1.0 ن',
    severity: 'high',
    checklistId: 'chk_compare',
    trapCodes: ['comparison_without_criteria', 'unbalanced_comparison'],
    symptomAr: 'كتابة فقرة كاملة عن الشاهد ثم فقرة مستقلة عن التجربة دون مقابلة أوجه التشابه والاختلاف حسب معايير مشتركة وبأدوات ربط.',
    wrongExcerptAr: '«عند الشخص السليم تركيز الغلوكوز 1 غ/ل والأنسولين يرتفع. عند الشخص المريض الغلوكوز 2.5 غ/ل والأنسولين منخفض.»',
    modelFixAr: '«في الحالتين (التشابه) يُسجَّل إفراز للأنسولين استجابةً للغلوكوز؛ غير أنه (الاختلاف) عند الشخص السليم يبلغ إفراز الأنسولين ذروته (80 و.إ) فيخفض التحلون إلى 1 غ/ل، بينما عند المصاب يبقى الإفراز ضعيفاً (15 و.إ) فيستمر ارتفاع التحلون عند 2.5 غ/ل. الاستنتاج: سبب الداء قصور في إفراز الأنسولين.»',
    onecRuleAr: 'المقارنة المنهجية تستوجب: أوجه التشابه + أوجه الاختلاف وجهاً لوجه باستعمال (بينما / في حين / مقارنة بـ) + استنتاج جامع.',
  },
  {
    rank: 8,
    id: 'err_08_reciting_course_ignoring_doc',
    category: 'reasoning_hypothesis',
    categoryLabelAr: 'الفرضية والاستدلال',
    titleAr: 'سرد معلومات محفوظة من الدرس وتجاهل معطيات الوثيقة الجديدة',
    exerciseScopeAr: 'التمرين 2 و 3 · وضعية إدماجية جديدة',
    recurrencePct: 55,
    avgPointLossNum: 1.25,
    avgPointLossLabelAr: '-1.0 إلى -1.5 ن',
    severity: 'high',
    checklistId: 'chk_interpret',
    trapCodes: ['unsupported_claim', 'missing_reference'],
    symptomAr: 'حشو الورقة بشرح عام للدرس (مثلاً مراحل المناعة كلها) دون توظيف اسم البروتين أو الطفرة أو المثبّط الخاص بالوثيقة المطروحة.',
    wrongExcerptAr: '«المناعة الخلوية تتدخل فيها اللمفاويات LTc التي تفرز البرفورين والغرانزيم فتحدث قنوات وتنحل الخلية المصابة...» (دون ربطها بفيروس/دواء التمرين).',
    modelFixAr: '«بناءً على نتائج الشكل (ب) للوثيقة (2)، يثبّط البروتين الفيروسي (V) عرض الببتيد المستضدي على جزيئات CMH-I (نسبة العرض 8% فقط مقابل 92% عند الشاهد)، مما يحول دون تعرّف الـ LTc وإفراز البرفورين نحو الخلية المصابة.»',
    onecRuleAr: 'موضوع البكالوريا يطرح وضعية جديدة غير مألوفة؛ العلامة تُمنح لتجنيد المكتسبات *لتفسير الوثيقة المحددة* وليس لسرد الدرس المحفوظ.',
  },
  {
    rank: 9,
    id: 'err_09_unjustified_hypothesis_validation',
    category: 'reasoning_hypothesis',
    categoryLabelAr: 'الفرضية والاستدلال',
    titleAr: 'المصادقة على الفرضية بـ «صحيحة / خاطئة» دون تعليل تجريبي دقيق',
    exerciseScopeAr: 'التمرين 3 · المصادقة على الفرضيات',
    recurrencePct: 52,
    avgPointLossNum: 0.75,
    avgPointLossLabelAr: '-0.5 إلى -1.0 ن',
    severity: 'high',
    checklistId: 'chk_complex_validate',
    trapCodes: ['unsupported_claim'],
    symptomAr: 'الاكتفاء بقول «الفرضية الأولى صحيحة والثانية خاطئة» دون إثبات توافقها مع نتائج الوثيقة ودون دحض الفرضية المرفوضة بدليل مناقض.',
    wrongExcerptAr: '«ومنه فالفرضية 1 محققة والفرضية 2 مرفوضة.»',
    modelFixAr: '«تُصادق نتائج الوثيقة (2) على صحة الفرضية 1 لأن قياس النشاط الإشعاعي أثبت توقف تركيب الـ ARNm بنسبة 94% عند إضافة المادة (X)، وتنفي الفرضية 2 لأن تركيب البروتين استمر طبيعياً عند تزويد الوسط بـ ARNm جاهز.»',
    onecRuleAr: 'المصادقة العلمية الكاملة تشمل: إثبات الفرضية الصحيحة بدليلها من الوثيقة + نفي الفرضية الأخرى بالدليل التجريبي الذي يناقضها.',
  },
  {
    rank: 10,
    id: 'err_10_terminology_and_schema_slips',
    category: 'synthesis_terminology',
    categoryLabelAr: 'التركيب والمصطلحات',
    titleAr: 'الخلط بين المصطلحات العلمية الدقيقة أو إغفال عنوان وبيانات الرسم التخطيطي',
    exerciseScopeAr: 'التمرين 1 و 3 · دقة علمية ورسم تحصيلي',
    recurrencePct: 49,
    avgPointLossNum: 0.75,
    avgPointLossLabelAr: '-0.5 إلى -1.0 ن',
    severity: 'moderate',
    checklistId: 'chk_schema',
    trapCodes: ['notion_confusion'],
    symptomAr: 'الخلط بين (مورثة/أليل، رامزة/رامزة مضادة، إنزيم/ركيزة، استقطاب/زوال استقطاب، مستضد/جسم مضاد) أو رسم مخطط وظيفي دون عنوان ومفتاح وأسهم مرقّمة.',
    wrongExcerptAr: '«يحمل الـ ARNt الرامزة ويترجم الـ ADN مباشرة» أو رسم تخطيطي بلا عنوان ولا مفتاح ولا اتجاه أسهم.',
    modelFixAr: '«يحمل الـ ARNt الرامزة المضادة المتكاملة مع رامزة الـ ARNm الموافقة للحمض الأميني النوعي» + إرفاق كل رسم تخطيطي وظيفي بـ: عنوان دقيق + بيانات كاملة + أسهم متجهة + مفتاح واضح.',
    onecRuleAr: 'المصحح يخصم 0.25 ن عن كل مصطلح مغلوط علمياً، و0.25 إلى 0.5 ن عند غياب عنوان أو بيانات أو مفتاح الرسم التحصيلي.',
  },
];

export const TOP_10_FLAGGED_STORAGE_KEY = 'kunz_top10_essay_errors_v1';

export function filterTopTenEssayErrors(
  category: BacEssayErrorCategory,
): readonly TopBacEssayError[] {
  if (category === 'all') return TOP_10_BAC_ESSAY_ERRORS;
  return TOP_10_BAC_ESSAY_ERRORS.filter((item) => item.category === category);
}

export function loadFlaggedEssayErrorIds(): string[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(TOP_10_FLAGGED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const validIds = new Set(TOP_10_BAC_ESSAY_ERRORS.map((e) => e.id));
    return parsed.filter((id): id is string => typeof id === 'string' && validIds.has(id));
  } catch {
    return [];
  }
}

export function saveFlaggedEssayErrorIds(ids: readonly string[]): string[] {
  const validIds = new Set(TOP_10_BAC_ESSAY_ERRORS.map((e) => e.id));
  const clean = Array.from(new Set(ids.filter((id) => validIds.has(id))));
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(TOP_10_FLAGGED_STORAGE_KEY, JSON.stringify(clean));
    }
  } catch {
    // Ignore private mode / storage quota restrictions
  }
  return clean;
}

export function toggleFlaggedEssayErrorId(
  currentIds: readonly string[],
  errorId: string,
): string[] {
  const exists = currentIds.includes(errorId);
  const next = exists
    ? currentIds.filter((id) => id !== errorId)
    : [...currentIds, errorId];
  return saveFlaggedEssayErrorIds(next);
}

export interface EssayErrorsDiagnosticSummary {
  totalCatalogCount: number;
  flaggedCount: number;
  autoDetectedIds: string[];
  combinedRiskIds: string[];
  estimatedRecoverablePoints: number;
  riskTier: 'low' | 'moderate' | 'high';
  riskLabelAr: string;
  priorityError: TopBacEssayError;
}

/**
 * Pure diagnostic aggregator combining the student's self-flagged recurrent errors
 * with automatic detections from `methodoState.frequent_traps_hit`.
 */
export function computeEssayErrorsAuditSummary(params: {
  flaggedIds: readonly string[];
  frequentTrapsHit?: ReadonlyArray<{ trap_code: string; count: number }>;
}): EssayErrorsDiagnosticSummary {
  const trapHitMap = new Map<string, number>();
  for (const hit of params.frequentTrapsHit ?? []) {
    if (hit && hit.count > 0) {
      trapHitMap.set(hit.trap_code, (trapHitMap.get(hit.trap_code) ?? 0) + hit.count);
    }
  }

  const autoDetectedIds: string[] = [];
  for (const err of TOP_10_BAC_ESSAY_ERRORS) {
    const matched = err.trapCodes.some((code) => (trapHitMap.get(code) ?? 0) > 0);
    if (matched) {
      autoDetectedIds.push(err.id);
    }
  }

  const combinedSet = new Set<string>([...params.flaggedIds, ...autoDetectedIds]);
  const combinedRiskIds = TOP_10_BAC_ESSAY_ERRORS.filter((e) => combinedSet.has(e.id)).map(
    (e) => e.id,
  );

  // Cap realistic recoverable points in a single 20-pt BAC subject at 6.5 pts
  const rawPoints = TOP_10_BAC_ESSAY_ERRORS.filter((e) => combinedSet.has(e.id)).reduce(
    (sum, e) => sum + e.avgPointLossNum,
    0,
  );
  const estimatedRecoverablePoints = Math.min(6.5, Math.round(rawPoints * 4) / 4);

  const count = combinedRiskIds.length;
  const riskTier: 'low' | 'moderate' | 'high' =
    count >= 4 ? 'high' : count >= 2 ? 'moderate' : 'low';
  const riskLabelAr =
    count === 0
      ? 'حدّد الأخطاء التي تتكرر في أوراقك لتقدير النقاط القابلة للإنقاذ'
      : riskTier === 'high'
        ? `إنذار منهجي: ${count} أخطاء متكررة تستنزف حتى ${estimatedRecoverablePoints} ن في الموضوع`
        : riskTier === 'moderate'
          ? `انتباه: ${count} أخطاء متكررة يمكنك استرجاع ${estimatedRecoverablePoints} ن بتصحيحها`
          : `تحكم جيد: خطأ واحد متكرر (${estimatedRecoverablePoints} ن قابلة للإنقاذ)`;

  const priorityError =
    TOP_10_BAC_ESSAY_ERRORS.find((e) => combinedSet.has(e.id)) ??
    TOP_10_BAC_ESSAY_ERRORS[0];

  return {
    totalCatalogCount: TOP_10_BAC_ESSAY_ERRORS.length,
    flaggedCount: params.flaggedIds.length,
    autoDetectedIds,
    combinedRiskIds,
    estimatedRecoverablePoints,
    riskTier,
    riskLabelAr,
    priorityError,
  };
}
