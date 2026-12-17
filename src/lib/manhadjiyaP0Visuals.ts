// src/lib/manhadjiyaP0Visuals.ts
// Pure decoupled scientific visual registry for Manhadjiya P0 exercises:
// - All 18 Morafik BAC Mock Exam exercises (6 subjects × 3 exercises)
// - All 10 visual Daily Micro-Drills (Analyse vs Interpret, Hypothesis Validation, Part III & Genetic)
// - All 7 Zero-Illusion Trainer items (4 Verb Duels + 3 Chameleon Situations)
// - All 8 Methodology Lab exercises (4 core skills × 2 exercises)
// - All 4 BAC SmartTextHighlighter passages + default custom pH exercise
// Zero blind exercises: every prompt resolves to an exact SVG scientific figure and/or verified Arabic plate.

import {
  SCIENTIFIC_PLATES,
  type DrillGraphId,
  type PlateImageSpec,
} from './drillVisuals';

export type P0CustomGraphId =
  | 'rifampicin_u_curve'
  | 'enzyme_vmax_curve'
  | 'anfinsen_denaturation'
  | 'pulse_chase_bars'
  | 'ouchterlony_tetanus'
  | 'ricin_mrna_protein'
  | 'bungarotoxin_ppse'
  | 'ttx_oscilloscope'
  | 'tetanus_serum_protocol'
  | 'morphine_cocaine_oscilloscope'
  | 'morphine_pain_synapse'
  | 'glucobay_enzyme_curve'
  | 'unc13_synapse_bars'
  | 'tassiline_synapse_bars'
  | 'oraline_enzyme_curve'
  | 'immunox_hla_ltc'
  | 'scorpion_patch_clamp'
  | 'cftr_cl_flux'
  | 'genetic_minus6_schema'
  | 'pkd_pc1_pc2_ca2'
  | 'pkd_allele_deletion'
  | 'pkd_phenotype_cascade';

export interface P0ExerciseVisualSpec {
  id: string;
  figureLabelAr: string;
  titleAr: string;
  captionAr: string;
  drillGraphId?: DrillGraphId;
  customGraphId?: P0CustomGraphId;
  plateIds: string[];
}

export interface ResolvedP0VisualBundle {
  spec: P0ExerciseVisualSpec;
  plates: PlateImageSpec[];
}

/* ============================================================================
 * 1. MORAFIK BAC MOCK EXAMS (ALL 18 EXERCISES = 6 SUBJECTS × 3)
 * ========================================================================== */
export const MORAFIK_VISUAL_MAP: Record<string, P0ExerciseVisualSpec> = {
  'morafik-s1-e1': {
    id: 'morafik-s1-e1',
    figureLabelAr: 'الوثيقة المرفقة · عرض الببتيد عبر جزيئات HLA-I ومراقبة LT8',
    titleAr: 'مقارنة 3 خلايا جسمية (ذات عادية · سرطانية · مصابة بفيروس) أمام LT8',
    captionAr: 'قارن الببتيد المعروض على HLA-I في الخلايا الثلاث وحدّد سبب تحفيز أو غياب الاستجابة المناعية.',
    customGraphId: 'immunox_hla_ltc',
    plateIds: ['u4-cmh-hla-comparison', 'u4-immune-attack'],
  },
  'morafik-s1-e2': {
    id: 'morafik-s1-e2',
    figureLabelAr: 'الوثيقتان (1 و 2) · تسجيلات راسم الاهتزاز المهبطي ومشبك الدوبامين',
    titleAr: 'تأثير المورفين والكوكايين على تواتر كمونات العمل في ع3 و ع5 و ع6',
    captionAr: 'استخرج التغير في تواتر كمونات العمل في كل عصبون وقارنه مع الحالة الشاهدة قبل الاستنتاج.',
    customGraphId: 'morphine_cocaine_oscilloscope',
    plateIds: ['u5-synapse-official', 'u5-ligand-ion-channels'],
  },
  'morafik-s1-e3': {
    id: 'morafik-s1-e3',
    figureLabelAr: 'الوثائق (1–3) · مخطط واداتي–بينيوف وغوص صفيحة نازكا',
    titleAr: 'توزع البؤر الزلزالية المائلة واختفاء الرسوبيات القديمة شرق المحيط الهادي',
    captionAr: 'لاحظ تزايد عمق البؤر الزلزالية شرق الخندق وقارن كثافة الليتوسفير المحيطي مع الأستينوسفير.',
    drillGraphId: 'benioff_subduction',
    plateIds: ['d3-plates-benioff-3d', 'd3-plates-subduction-scheme'],
  },
  'morafik-s2-e1': {
    id: 'morafik-s2-e1',
    figureLabelAr: 'الوثيقة المرفقة · بنية ARNt والعلاقة بين البنية الأولية والوظيفة',
    titleAr: 'موقع تثبيت الحمض الأميني والرامزة المضادة + مستويات البنية الفراغية',
    captionAr: 'وظّف الوثيقة للربط بين تتابع الأحماض الأمينية والانطواء الفراغي المكتسب للوظيفة.',
    plateIds: ['u1-arnt-guide', 'u2-four-levels-chart'],
  },
  'morafik-s2-e2': {
    id: 'morafik-s2-e2',
    figureLabelAr: 'الوثيقة المرفقة · حركية إنزيم α-غلوكوزيداز بوجود دواء Glucobay',
    titleAr: 'تغيّر سرعة إماهة السكريات (إنتاج الغلوكوز) بدلالة تركيز الركيزة بوجود وغياب الدواء',
    captionAr: 'قارن السرعة الابتدائية (Vi) والسرعة الأعظمية (Vmax) لتحديد نمط التثبيط الإنزيمي.',
    customGraphId: 'glucobay_enzyme_curve',
    plateIds: ['u3-enzyme-site', 'u3-induced-fit-3d'],
  },
  'morafik-s2-e3': {
    id: 'morafik-s2-e3',
    figureLabelAr: 'الوثيقة المرفقة · مقارنة الديدان السليمة والطافرة UNC-13',
    titleAr: 'تأثير طفرة البروتين الغشائي UNC-13 على تحرير الحويصلات المشبكية والنقل العصبي',
    captionAr: 'قارن كل مرحلة (كمون العمل، دخول Ca²⁺، إطراح ACh، PPSE) لتحديد مستوى الخلل بدقة.',
    customGraphId: 'unc13_synapse_bars',
    plateIds: ['u5-synapse-official', 'u5-ligand-ion-channels'],
  },
  'morafik-s3-e1': {
    id: 'morafik-s3-e1',
    figureLabelAr: 'الوثيقة المرفقة · القنوات البروتينية والكمون الغشائي',
    titleAr: 'دور مضخة Na⁺/K⁺ والقنوات الفولطية في كمون الراحة وكمون العمل',
    captionAr: 'حدّد اتجاه تدفق الشوارد عبر كل قناة غشائية قبل وعند تطبيق التنبيه الفعّال.',
    customGraphId: 'ttx_oscilloscope',
    plateIds: ['u5-ligand-ion-channels', 'u5-synapse-official'],
  },
  'morafik-s3-e2': {
    id: 'morafik-s3-e2',
    figureLabelAr: 'الوثيقة المرفقة · تباعد اللوح المحيطي وتزايد سمك وكثافة الليتوسفير',
    titleAr: 'تطور الظهرة المحيطية نحو منطقة الغوص ومستوى واداتي–بينيوف',
    captionAr: 'اربط بين ابتعاد اللوح المحيطي عن محور الظهرة وتبريده وتزايد كثافته حتى الغوص.',
    drillGraphId: 'benioff_subduction',
    plateIds: ['d3-lithosphere-plate', 'd3-plates-ridge-magma'],
  },
  'morafik-s3-e3': {
    id: 'morafik-s3-e3',
    figureLabelAr: 'الوثائق المرفقة · المسار الإنزيمي والوراثي للزمر الدموية ABO ونمط بومباي',
    titleAr: 'بنية المستضد H والزمر الدموية A و B و O وتحديدها الوراثي',
    captionAr: 'تتبّع دور إنزيم H في تركيب المستضد الطلائعي قبل تدخل إنزيمي A و B.',
    plateIds: ['u4-blood-groups-antigens', 'u4-blood-groups-genes'],
  },
  'morafik-s4-e1': {
    id: 'morafik-s4-e1',
    figureLabelAr: 'الوثيقتان المرفقتان · نظام CMH/HLA مقابل نظام الزمر الدموية ABO',
    titleAr: 'نسبة قبول الطعم حسب تماثل CMH مقارنةً باختبار توافق الزمر الدموية',
    captionAr: 'قارن التنوع الأليلي لمورثات CMH على الصبغي 6 مع نظام ABO لتفسير صعوبة زرع الأعضاء.',
    plateIds: ['u4-graft-cmh-table', 'u4-cmh-genes-chrom6'],
  },
  'morafik-s4-e2': {
    id: 'morafik-s4-e2',
    figureLabelAr: 'الوثيقة المرفقة · البنية الفراغية للموقع الفعّال (التثبيت + التحفيز)',
    titleAr: 'ثنائية الموقع الفعّال في إنزيم إصلاح الـ ADN (XPA) وتأثير الطفرة',
    captionAr: 'ميّز بين أحماض موقع التثبيت وأحماض موقع التحفيز عند مقارنة الإنزيم السليم والطافر.',
    drillGraphId: 'enzyme_competitive',
    plateIds: ['u3-induced-fit-3d', 'u3-five-mechanisms'],
  },
  'morafik-s4-e3': {
    id: 'morafik-s4-e3',
    figureLabelAr: 'الوثيقتان المرفقتان · صوليدوس البيريدوتيت المميّه وسحنات التحوّل (HP/BT)',
    titleAr: 'تحرير الماء من الصفيحة الغائصة وانصهار البيريدوتيت لتشكيل الماغما الأنديزيتية',
    captionAr: 'قارن منحنى صوليدوس البيريدوتيت الجاف والمميّه مع المنحنى الجيوحراري لمنطقة الغوص.',
    plateIds: ['d3-struct-hydrated-peridotite', 'd3-struct-subduction-water'],
  },
  'morafik-s5-e1': {
    id: 'morafik-s5-e1',
    figureLabelAr: 'الوثيقتان المرفقتان · تنشيط الأحماض الأمينية والتكامل بين العضيات',
    titleAr: 'تفاعل Aminoacyl-ARNt synthétase + مسار التركيب والنضج في الخلية',
    captionAr: 'تتبّع دور كل عضيّة (النواة، الهيولى، الشبكة الهيولية المحببة، جهاز غولجي) في تركيب البروتين.',
    plateIds: ['u1-amino-activation', 'u1-protein-synthesis-unified'],
  },
  'morafik-s5-e2': {
    id: 'morafik-s5-e2',
    figureLabelAr: 'الوثيقة المرفقة · تسجيلات Patch-Clamp لقنوات Na⁺ الفولطية بوجود سمّ العقرب',
    titleAr: 'التيار الشاردي الداخل عبر قناة Na⁺ في الحالة الشاهدة وبوجود سمّ العقرب',
    captionAr: 'قارن زمن بقاء القناة مفتوحة وحالة عدم التنشيط بين التسجيل الشاهد وبوجود السمّ.',
    customGraphId: 'scorpion_patch_clamp',
    plateIds: ['u5-ligand-ion-channels', 'u5-synapse-official'],
  },
  'morafik-s5-e3': {
    id: 'morafik-s5-e3',
    figureLabelAr: 'الوثيقتان المرفقتان · تجربة غرفة ماربروك والتعاون المناعي عبر IL-2',
    titleAr: 'نتائج غرفة ماربروك لتعاون اللمفاويات LTh و LB و LT8 أمام الإصابات الانتهازية',
    captionAr: 'قارن عدد الخلايا البلازمية و LTc بين الغرفة العلوية والسفلية المفصولتين بغشاء نفوذ للجزيئات فقط.',
    drillGraphId: 'marbrook_immunity',
    plateIds: ['u4-official-summary-schema', 'u4-immunity-cells'],
  },
  'morafik-s6-e1': {
    id: 'morafik-s6-e1',
    figureLabelAr: 'الوثيقتان المرفقتان · مقطع الظهرة وسط محيطية ومنحنى انصهار البيريدوتيت',
    titleAr: 'الماغماتية البازلتية النشطة تحت محور الظهرة المحيطية (انخفاض الضغط)',
    captionAr: 'حدّد البيانات المرقّمة على مقطع الظهرة واربط صعود الأستينوسفير بالانصهار الجزئي للبيريدوتيت.',
    plateIds: ['d3-plates-ridge-magma', 'd3-earth-partial-melting'],
  },
  'morafik-s6-e2': {
    id: 'morafik-s6-e2',
    figureLabelAr: 'الوثيقة المرفقة · التكامل المحفّز في إنزيم الكربوكسيببتيداز (Tyr248 / His69)',
    titleAr: 'تغير البنية الفراغية للموقع الفعّال عند اقتراب الركيزة وتأثير استبدال Tyr248 و His69',
    captionAr: 'قارن النشاط الإنزيمي مع المعطيات البنيوية لإبراز دور كل حمض أميني في التثبيت أو التحفيز.',
    drillGraphId: 'enzyme_competitive',
    plateIds: ['u3-induced-fit-3d', 'u3-enzyme-site'],
  },
  'morafik-s6-e3': {
    id: 'morafik-s6-e3',
    figureLabelAr: 'الوثيقة المرفقة · إفلات الخلايا السرطانية بفقدان HLA-I وتأثير IL-2 / TIL',
    titleAr: 'مقارنة تخريب الخلايا السرطانية السليمة والفاقدة لـ HLA-I بواسطة LTc',
    captionAr: 'استنتج شرط التعرف المزدوج للـ LTc وفسّر حدود العلاج بالإنترلوكين IL-2 عند غياب HLA-I.',
    customGraphId: 'immunox_hla_ltc',
    plateIds: ['u4-immune-attack', 'u4-cmh-hla-comparison'],
  },
};

/* ============================================================================
 * 2. DAILY METHODO MICRO-DRILLS (ANALYSE≠INTERPRET, HYPOTHESIS, PART III)
 * ========================================================================== */
export const DAILY_MICRO_DRILL_VISUAL_MAP: Record<string, P0ExerciseVisualSpec> = {
  'avi-1': {
    id: 'avi-1',
    figureLabelAr: 'الوثيقة (1) · منحنى نسبة دمج اليوريدين المشع بوجود α-أمانيتين',
    titleAr: 'تغيّر نسبة اصطناع ARNm (دمج اليوريدين المشع) بدلالة تركيز ألفا-أمانيتين',
    captionAr: 'اقرأ المنحنى أولاً ثم حدّد هل العبارة المعروضة تمثّل تحليلاً أم تفسيراً أم استنتاجاً.',
    drillGraphId: 'amanitin_arnm',
    plateIds: ['u1-amanitin-curve'],
  },
  'avi-2': {
    id: 'avi-2',
    figureLabelAr: 'الوثيقة (2) · منحنى النشاط الإنزيمي (Vi) بدلالة درجة الحموضة pH',
    titleAr: 'تغيّر السرعة الابتدائية (Vi) للإنزيم بين pH=2 و pH=7 و pH=12',
    captionAr: 'لاحظ ذروة النشاط عند pH=7 وانخفاضه الحاد عند pH=2 قبل تصنيف العبارة.',
    drillGraphId: 'enzyme_ph_bell',
    plateIds: ['u3-enzyme-ph-exao'],
  },
  'avi-3': {
    id: 'avi-3',
    figureLabelAr: 'الوثيقة (3) · بروتوكول نقل مصل فأر محصّن ضد الكزاز',
    titleAr: 'نتائج حقن مصل محصّن ضد التوكسين الكزازي لفأر سليم (مناعة خلطية نوعية)',
    captionAr: 'قارن مصير الفأر الشاهد مع الفأر الذي تلقّى المصل قبل تصنيف العبارة.',
    customGraphId: 'tetanus_serum_protocol',
    plateIds: ['u4-tetanus-affinity'],
  },
  'avi-4': {
    id: 'avi-4',
    figureLabelAr: 'الوثيقة (4) · تسجيل راسم الاهتزاز المهبطي لليف عصبي بوجود سمّ TTX',
    titleAr: 'الكمون الغشائي لليف عصبي بعد تنبيه فعّال في الحالة الشاهدة وبوجود TTX',
    captionAr: 'لاحظ اختفاء كمون العمل وبقاء الكمون ثابتاً عند 70- mV بوجود سمّ TTX.',
    customGraphId: 'ttx_oscilloscope',
    plateIds: ['u5-ligand-ion-channels'],
  },
  'hyp-ricine': {
    id: 'hyp-ricine',
    figureLabelAr: 'الوثيقة المرفقة · نتائج سمّ الريسين (باك 2020)',
    titleAr: 'مقارنة نسبة الـ ARNm الهيولي ونسبة تركيب البروتين بوجود سمّ الريسين',
    captionAr: 'قارن العمودين للمصادقة على الفرضية الصحيحة (الاستنساخ سليم أم الترجمة مثبّطة؟).',
    customGraphId: 'ricin_mrna_protein',
    plateIds: ['u1-polysome', 'u1-ribosome-structure'],
  },
  'hyp-inhibitor': {
    id: 'hyp-inhibitor',
    figureLabelAr: 'الوثيقة المرفقة · حركية التفاعل الإنزيمي بوجود مثبّط',
    titleAr: 'منحنى السرعة الابتدائية (Vi) بدلالة تركيز الركيزة بوجود وغياب المثبّط',
    captionAr: 'افحص هل يبلغ المنحنى نفس السرعة الأعظمية Vmax عند التراكيز العالية للركيزة أم لا.',
    drillGraphId: 'enzyme_competitive',
    plateIds: ['u3-enzyme-site', 'u3-induced-fit-3d'],
  },
  'p3-trap-format': {
    id: 'p3-trap-format',
    figureLabelAr: 'مثال مرجعي · الفرق بين النص العلمي والمخطط التحصيلي',
    titleAr: 'نموذج مخطط تحصيلي رسمي للجزء الثالث مقابل تحرير نص علمي',
    captionAr: 'انتبه للصيغة الدقيقة للتعليمة لتفادي خسارة نقاط الجزء الثالث كاملةً.',
    plateIds: ['u1-protein-synthesis-unified', 'u4-official-summary-schema'],
  },
  'p3-dual-schema': {
    id: 'p3-dual-schema',
    figureLabelAr: 'مثال مرجعي · قاعدة ثنائية الحالة (في غياب / في وجود المادة)',
    titleAr: 'مقارنة الحالة الطبيعية والحالة المعالَجة في الرسم التخطيطي للجزء الثالث',
    captionAr: 'ارسم دائماً الحالتين متقابلتين (شاهد مقابل مثبّط/طافر) مع أسهم سببية واضحة.',
    plateIds: ['u5-synapse-official', 'u3-enzyme-site'],
  },
  'gen-minus6-mature': {
    id: 'gen-minus6-mature',
    figureLabelAr: 'الوثيقة المرفقة · قاعدة الحساب الوراثي (−6 نكليوتيدات للبروتين الناضج)',
    titleAr: 'تحويل طول الـ ARNm إلى عدد الأحماض الأمينية (حذف رامزة Met الانطلاق + رامزة التوقف)',
    captionAr: 'تذكّر: رامزة الانطلاق AUG (3 نكليوتيدات) تُحذف عند النضج + رامزة التوقف (3 نكليوتيدات) لا تُترجم.',
    customGraphId: 'genetic_minus6_schema',
    plateIds: ['u1-genetic-code', 'u1-translation-stages'],
  },
  'gen-strand-3-5': {
    id: 'gen-strand-3-5',
    figureLabelAr: 'الوثيقة المرفقة · توجيه سلسلتي الـ ADN (3′←5′ مستنسخة مقابل 5′←3′ غير مستنسخة)',
    titleAr: 'آلية الاستنساخ وتكامل القواعد الأزوتية لاستخراج تتابع الـ ARNm بدقة',
    captionAr: 'اقرأ اتجاه السلسلة المعطاة قبل الاستنساخ (A↔U و T↔A و C↔G في المستنسخة).',
    customGraphId: 'genetic_minus6_schema',
    plateIds: ['u1-transcription-detail', 'u1-anagene-sequence'],
  },
};

/* ============================================================================
 * 3. ZERO-ILLUSION TRAINER MODAL (4 VERB DUELS + 3 CHAMELEON SITUATIONS)
 * ========================================================================== */
export const ZERO_ILLUSION_VISUAL_MAP: Record<string, P0ExerciseVisualSpec> = {
  duel_analyse_vs_explain: {
    id: 'duel_analyse_vs_explain',
    figureLabelAr: 'الوثيقة المرفقة · منحنى نشاط الإنزيم بدلالة درجة pH',
    titleAr: 'انخفاض سرعة التفاعل الإنزيمي من 100% عند pH=7 إلى 10% عند pH=3',
    captionAr: 'المطلوب في المبارزة: «حلّل المنحنى» فقط — صف التغيّر بالأرقام دون ذكر السبب الجزيئي.',
    drillGraphId: 'enzyme_ph_bell',
    plateIds: ['u3-enzyme-ph-exao'],
  },
  duel_extract_vs_deduce: {
    id: 'duel_extract_vs_deduce',
    figureLabelAr: 'الوثيقة المرفقة · تأثير α-أمانيتين على الـ ARNm والـ ADN',
    titleAr: 'انعدام اصطناع الـ ARNm (0%) مع بقاء الـ ADN سليماً (100%) بوجود α-أمانيتين',
    captionAr: 'ميّز بين إعادة قراءة الرقم من الجدول (استخراج) وبين صياغة المعلومة الجديدة (استنتاج).',
    drillGraphId: 'amanitin_arnm',
    plateIds: ['u1-amanitin-curve'],
  },
  duel_compare_vs_show: {
    id: 'duel_compare_vs_show',
    figureLabelAr: 'الوثيقة المرفقة · مقارنة تسلسل HbA العادي و HbS الطافر',
    titleAr: 'استبدال الحمض الأميني Glu بالحمض Val في الموقع 6 للسلسلة β للهيموغلوبين',
    captionAr: 'المقارنة المنهجية تذكر أوجه التشابه أولاً ثم أوجه الاختلاف بدقة موقعية ثم الاستنتاج.',
    plateIds: ['u2-sickle-cell-hemoglobin', 'u1-anagene-sequence'],
  },
  duel_reason_vs_describe: {
    id: 'duel_reason_vs_describe',
    figureLabelAr: 'الوثيقة المرفقة · شكل (أ) منحنى التثبيط + شكل (ب) نموذج ثلاثي الأبعاد للموقع الفعّال',
    titleAr: 'ارتباط الدواء بالموقع الفعّال للإنزيم وتغيّر السرعة الابتدائية (Vi)',
    captionAr: 'في المهمة المركّبة «وضّح»، استغلّ الشكل (أ) ثم الشكل (ب) ثم اربط بينهما للوصول للآلية.',
    drillGraphId: 'enzyme_competitive',
    plateIds: ['u3-induced-fit-3d', 'u3-enzyme-site'],
  },
  cham_tassiline: {
    id: 'cham_tassiline',
    figureLabelAr: 'الوثيقة التجريبية · تأثير سمّ «تاسيلين-7» على النقل المشبكي',
    titleAr: 'كمية الـ ACh المحرّرة في الشق المشبكي مقابل سعة الـ PPSE بعد المشبكي',
    captionAr: 'قارن الشاهد مع وجود سمّ «تاسيلين-7» وحدّد بدقة هل الخلل قبل مشبكي أم بعد مشبكي.',
    customGraphId: 'tassiline_synapse_bars',
    plateIds: ['u5-ligand-ion-channels', 'u5-synapse-official'],
  },
  cham_oraline: {
    id: 'cham_oraline',
    figureLabelAr: 'الوثيقة التجريبية · حركية الإنزيم بوجود جزيئة «أورالين-M»',
    titleAr: 'تغيّر سرعة التفاعل الإنزيمي (Vi) بوجود وغياب «أورالين-M» عبر تراكيز متزايدة للركيزة',
    captionAr: 'افحص ثبات أو انخفاض Vmax عند تراكيز عالية من الركيزة لتحديد آلية الجزيئة الجديدة.',
    customGraphId: 'oraline_enzyme_curve',
    plateIds: ['u3-enzyme-site', 'u3-induced-fit-3d'],
  },
  cham_immunox: {
    id: 'cham_immunox',
    figureLabelAr: 'الوثيقة التجريبية · آلية إفلات فيروس «كابا-27» من الـ LTc',
    titleAr: 'مقارنة تعبير جزيئات HLA-I ونسبة تخريب الخلايا المصابة بفيروس «كابا-27»',
    captionAr: 'اربط بين انخفاض عرض جزيئات HLA-I على الغشاء وبين فشل التعرف المزدوج للـ LTc.',
    customGraphId: 'immunox_hla_ltc',
    plateIds: ['u4-cmh-hla-comparison', 'u4-immune-attack'],
  },
};

/* ============================================================================
 * 4. METHODOLOGY LAB PANEL (ALL 8 LAB EXERCISES ACROSS 4 SKILLS)
 * ========================================================================== */
export const METHODOLOGY_LAB_VISUAL_MAP: Record<string, P0ExerciseVisualSpec> = {
  lab_analyse_rifampicine: {
    id: 'lab_analyse_rifampicine',
    figureLabelAr: 'الوثيقة (1) · منحنى نسبة دمج اليوريدين المشع (U*) بوجود الريفاميسين',
    titleAr: 'تغيّر نسبة دمج اليوريدين المشع بدلالة تركيز الريفاميسين (0 ← 2 ← 8 µg/mL)',
    captionAr: 'اقرأ القيم الثلاث من المنحنى (100% ← 45% ← 5%) وطبّق خطوات التحليل دون تفسير سابق لأوانه.',
    customGraphId: 'rifampicin_u_curve',
    plateIds: ['u1-amanitin-curve'],
  },
  lab_analyse_enzyme_vmax: {
    id: 'lab_analyse_enzyme_vmax',
    figureLabelAr: 'الوثيقة (1) · منحنى حركية إنزيم الغلوكوز أوكسيداز بدلالة تركيز الركيزة',
    titleAr: 'تغيّر السرعة الابتدائية (Vi) بدلالة تركيز الغلوكوز (0 ← 10 ← 25 ← 60 mmol/L)',
    captionAr: 'قسّم المنحنى إلى مجالين: تزايد سريع (0–25 mmol/L) ثم ثبات أعظمي Vmax=80 (25–60 mmol/L).',
    customGraphId: 'enzyme_vmax_curve',
    plateIds: ['u3-enzyme-site'],
  },
  lab_interpret_phi: {
    id: 'lab_interpret_phi',
    figureLabelAr: 'الوثيقة (1) · نتائج الهجرة الكهربائية للحمض الأميني غلوتاميك (Glu)',
    titleAr: 'اتجاه هجرة الغلوتاميك (pHi = 3.2) في وسط ذي درجة حموضة pH = 7',
    captionAr: 'قارن pH الوسط مع pHi لتفسير تأيّن الوظائف الكيميائية والشحنة الإجمالية السالبة.',
    drillGraphId: 'phi_electrophoresis',
    plateIds: ['u2-electrophoresis-device'],
  },
  lab_interpret_anfinsen: {
    id: 'lab_interpret_anfinsen',
    figureLabelAr: 'الوثيقة (1) · تجربة أنفينسن على إنزيم الريبونوكلياز',
    titleAr: 'فقدان نشاط الريبونوكلياز (100% ← 0%) عند إضافة اليوريا والـ β-مركبتوإيثانول',
    captionAr: 'فسّر انعدام النشاط الإنزيمي بكسر الجسور ثنائية الكبريت والروابط الهيدروجينية وتشوّه الموقع الفعّال.',
    customGraphId: 'anfinsen_denaturation',
    plateIds: ['u2-anfinsen-folding'],
  },
  lab_deduce_pulse_chase: {
    id: 'lab_deduce_pulse_chase',
    figureLabelAr: 'الوثيقة (1) · توزّع إشعاع اليوريدين (U*) بين النواة والهيولى عبر الزمن',
    titleAr: 'تغيّر نسبة الإشعاع في النواة والهيولى عند 5 د (92%/8%) وعند 25 د (15%/85%)',
    captionAr: 'استخرج المعلومة العلمية الجديدة (الاستنتاج) حول مقر تركيب الـ ARNm ومصيره نحو الهيولى.',
    customGraphId: 'pulse_chase_bars',
    plateIds: ['u1-nucleus-to-cyto'],
  },
  lab_deduce_antibody: {
    id: 'lab_deduce_antibody',
    figureLabelAr: 'الوثيقة (1) · اختبار الانتشار المناعي لأوشترلوني (3 حفر محيطية)',
    titleAr: 'تشكل قوس ترسيب حصراً أمام الحفرة 1 (التوكسين التكززي) وغيابه أمام الحفرتين 2 و 3',
    captionAr: 'استنتج خاصية الأجسام المضادة الموجودة في المصل المركزي اعتماداً على موقع قوس الترسيب.',
    customGraphId: 'ouchterlony_tetanus',
    plateIds: ['u4-ouchterlony'],
  },
  lab_hypo_ricin: {
    id: 'lab_hypo_ricin',
    figureLabelAr: 'الوثيقة (1) · تأثير سمّ الريسين على الـ ARNm الهيولي وتركيب البروتين',
    titleAr: 'انخفاض تركيب البروتين بنسبة 95% مع بقاء نسبة الـ ARNm في الهيولى طبيعية (100%)',
    captionAr: 'صُغ فرضية وجيهة وقابلة للاختبار تحدّد المرحلة المستهدفة من التعبير المورثي.',
    customGraphId: 'ricin_mrna_protein',
    plateIds: ['u1-polysome'],
  },
  lab_hypo_synapse: {
    id: 'lab_hypo_synapse',
    figureLabelAr: 'الوثيقة (1) · تأثير سمّ الألفا-بونغاروتوكسين على المشبك العصبي–العضلي',
    titleAr: 'تحرير طبيعي للأستيل كولين (ACh = 100%) مع انعدام كمون بعد المشبكي (PPSE = 0 mV)',
    captionAr: 'اقترح فرضية علمية دقيقة تفسّر انقطاع الرسالة العصبية رغم التحرير العادي للمبلّغ الكيميائي.',
    customGraphId: 'bungarotoxin_ppse',
    plateIds: ['u5-ligand-ion-channels'],
  },
};

/* ============================================================================
 * 5. SMART TEXT HIGHLIGHTER (4 BAC PASSAGES + DEFAULT CUSTOM pH EXERCISE)
 * ========================================================================== */
export const HIGHLIGHTER_VISUAL_MAP: Record<string, P0ExerciseVisualSpec> = {
  bac_sarin_synapse: {
    id: 'bac_sarin_synapse',
    figureLabelAr: 'الوثيقة المرفقة · تأثير غاز السارين على المشبك العصبي–العضلي',
    titleAr: 'تراكم الـ ACh في الشق المشبكي وتضاعف تواتر كمونات العمل بوجود غاز السارين',
    captionAr: 'استعن بالوثيقة أثناء تظليل أفعال الأداء والمعطيات والشروط الحاسمة في نص التمرين.',
    drillGraphId: 'sarin_synapse',
    plateIds: ['u5-synapse-official'],
  },
  bac_rifa_protein: {
    id: 'bac_rifa_protein',
    figureLabelAr: 'الوثيقة المرفقة · تأثير الريفاميسين على الاستنساخ وتركيب البروتين',
    titleAr: 'منحنى نسبة دمج اليوريدين المشع بدلالة تركيز المضاد الحيوي الريفاميسين',
    captionAr: 'اربط بين كلمات النص المظلّلة وبين التغيّر الكمي الظاهر في المنحنى التجريبي.',
    customGraphId: 'rifampicin_u_curve',
    plateIds: ['u1-transcription-bubble'],
  },
  bac_calvin_photo: {
    id: 'bac_calvin_photo',
    figureLabelAr: 'الوثيقة المرفقة · منحنيات RuDP و APG عند حجب الضوء أو قطع CO₂',
    titleAr: 'تغيّر الإشعاع في مركّبي APG و RuDP داخل حشوة الصانعة الخضراء',
    captionAr: 'راقب التغيّر العكسي بين APG و RuDP أثناء تظليل معطيات وشروط تمرين التركيب الضوئي.',
    drillGraphId: 'calvin_apg_rudp',
    plateIds: ['d2-photo-calvin-curves'],
  },
  bac_cftr_mutation: {
    id: 'bac_cftr_mutation',
    figureLabelAr: 'الوثيقة المرفقة · قناة CFTR السليمة مقابل الطفرة ΔF508 في التليف الكيسي',
    titleAr: 'مقارنة تدفق شوارد الكلور (Cl⁻) عبر الغشاء الهيولي بين الخلية السليمة والطافرة ΔF508',
    captionAr: 'استثمر الشكل لربط الطفرة الوراثية بتشوّه البنية الفراغية وغياب القناة على الغشاء.',
    customGraphId: 'cftr_cl_flux',
    plateIds: ['u4-membrane-fluid-mosaic', 'u2-sickle-cell-hemoglobin'],
  },
  custom_ph_default: {
    id: 'custom_ph_default',
    figureLabelAr: 'الوثيقة (1) · منحنى نشاط الإنزيم بدلالة درجة الحموضة pH',
    titleAr: 'تغيّر السرعة الابتدائية (Vi) للنشاط الإنزيمي عبر قيم pH (حامضي · أمثل · قاعدي)',
    captionAr: 'وثيقة مرجعية مرافقة لتمرين درجة الـ pH تساعدك على ربط تظليل النص بقراءة المنحنى.',
    drillGraphId: 'enzyme_ph_bell',
    plateIds: ['u3-enzyme-ph-exao'],
  },
};

const PLATES_BY_ID: Record<string, PlateImageSpec> = Object.fromEntries(
  Object.values(SCIENTIFIC_PLATES).map((plate) => [plate.id, plate]),
);

export function resolveVisualSpec(
  spec: P0ExerciseVisualSpec | undefined,
): ResolvedP0VisualBundle | null {
  if (!spec) return null;
  const plates = spec.plateIds
    .map((pid) => PLATES_BY_ID[pid])
    .filter((p): p is PlateImageSpec => Boolean(p));
  return { spec, plates };
}

function resolveSpec(spec: P0ExerciseVisualSpec | undefined): ResolvedP0VisualBundle | null {
  return resolveVisualSpec(spec);
}

export function getMorafikExerciseVisual(
  subjectId: string,
  exerciseNumber: number,
): ResolvedP0VisualBundle | null {
  return resolveSpec(MORAFIK_VISUAL_MAP[`${subjectId}-e${exerciseNumber}`]);
}

export function getDailyMicroDrillVisual(itemId: string): ResolvedP0VisualBundle | null {
  return resolveSpec(DAILY_MICRO_DRILL_VISUAL_MAP[itemId]);
}

export function getZeroIllusionVisual(itemId: string): ResolvedP0VisualBundle | null {
  return resolveSpec(ZERO_ILLUSION_VISUAL_MAP[itemId]);
}

export function getMethodologyLabVisual(exerciseId: string): ResolvedP0VisualBundle | null {
  return resolveSpec(METHODOLOGY_LAB_VISUAL_MAP[exerciseId]);
}

export function getHighlighterPassageVisual(
  passageId: string,
  customMode: boolean,
): ResolvedP0VisualBundle | null {
  if (customMode) {
    return resolveSpec(HIGHLIGHTER_VISUAL_MAP.custom_ph_default);
  }
  return resolveSpec(HIGHLIGHTER_VISUAL_MAP[passageId]);
}
