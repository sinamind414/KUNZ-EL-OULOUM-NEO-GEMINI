// src/lib/drillVisuals.ts
// Pure registry mapping every BAC SVT methodology drill, every 3AS National Program chapter,
// every Manhadjiya evaluator/consigne preset, and every Taalam item (flashcard, quiz, bug)
// to its exact scientific SVG graph and/or authentic Arabic BAC SVT textbook plate.

import type { ProgramChapterId } from '../data/nationalProgramData';
import type { UnitId } from './curriculumEngine';
import {
  DOMAIN1_UPLOADED_PLATES,
  buildDomain1VisualAideConcepts,
} from './domain1Plates';

export type DrillGraphId =
  | 'hill_o2'
  | 'calvin_apg_rudp'
  | 'respiration_effort'
  | 'respiration_fermentation'
  | 'enzyme_temp_70'
  | 'enzyme_ph_bell'
  | 'enzyme_competitive'
  | 'rifampicin_arnpol'
  | 'amanitin_arnm'
  | 'ga3_amylase'
  | 'sarin_synapse'
  | 'gaba_ppsi'
  | 'phi_electrophoresis'
  | 'marbrook_immunity'
  | 'chloroquine_heme'
  | 'dcmu_photo_geo'
  | 'seismic_ps_gutenberg'
  | 'benioff_subduction'
  | 'bac_strategy_weights'
  | 'ribosome_structure_svg'
  | 'protein_four_levels_svg'
  | 'protein_tertiary_bonds_svg'
  | 'peptide_bond_formation_svg'
  | 'amphoteric_alanine_ph_svg';

export interface PlateImageSpec {
  id: string;
  url: string;
  titleAr: string;
  captionAr: string;
  pageRef: string;
  altAr: string;
}

export interface DrillVisualSpec {
  drillId: string;
  defaultView: 'graph' | 'plate';
  badgeAr: string;
  graphId?: DrillGraphId;
  graphTitleAr?: string;
  graphCaptionAr?: string;
  plate?: PlateImageSpec;
  extraPlates?: PlateImageSpec[];
}

/* ============================================================================
 * VERIFIED CLEAN LOCAL SCIENTIFIC PLATES (CURATED AUTHENTIC ARABIC 3AS PLATES)
 * (Zero external URLs, zero duplicate MD5 files)
 * ========================================================================== */
export const SCIENTIFIC_PLATES = {
  /* --- DOMAIN 1: PROTEINS, ENZYMES, IMMUNITY, NEURO --- */
  ...DOMAIN1_UPLOADED_PLATES,
  u1ProteinSynthesisUnified: {
    id: 'u1-protein-synthesis-unified',
    url: '/assets/generated/diagram_protein_synthesis_unified.jpg',
    titleAr: 'المخطط الشامل لآلية تركيب البروتين (1. الاستنساخ ← 2. الترجمة ← 3. النضج والإفراز)',
    captionAr:
      'رسم جامع مركّز للوحدة 1: (1) الاستنساخ داخل النواة بإنزيم ARN بوليميراز لإنتاج ARNm ← (2) الترجمة في الهيولى على الريبوزوم بتدخل ARNt و ATP لبناء سلسلة بيبتيدية ← (3) نضج البروتين الوظيفي في الشبكة الهيولية المحبّبة وجهاز غولجي ثم إفرازه.',
    pageRef: 'الوحدة 1 · مخطط جامع للدرس',
    altAr: 'رسم علمي موحّد يجمع المراحل الثلاث لتركيب البروتين: الاستنساخ في النواة، الترجمة على الريبوزوم، ثم نضج البروتين وإفرازه عبر الشبكة الهيولية وجهاز غولجي',
  },
  u2Protein3d: {
    id: 'u2-protein-3d',
    url: '/assets/generated/diagram_protein_structure_3d.jpg',
    titleAr: 'مستويات البنية الفراغية للبروتين والروابط الأربع المثبّتة',
    captionAr:
      'أولية (روابط بيبتيدية) ← ثانوية (α و β بهيدروجينية) ← ثالثية (جسور S–S، شاردية +/-، هيدروجينية، كارهة للماء) ← رابعية.',
    pageRef: 'الوحدة 2 · رسم علمي مركّز',
    altAr: 'رسم علمي يوضح مستويات البنية الفراغية للبروتين والروابط الكيميائية المثبتة لها',
  },
  u2ProteinPrion3d: {
    id: 'u2-protein-prion-3d',
    url: '/assets/aistudio/3f7973b4-b952-4e97-9237-98ddaa780794_437b7d1f.jpg',
    titleAr: 'مقارنة ثلاثية الأبعاد: البروتين الطبيعي (حلزون α) مقابل البريون المشوّه (صفائح β)',
    captionAr:
      'تغيّر البنية الفراغية للبروتين (انطواء غير طبيعي يغلب عليه صفائح بيتا) يُفقده وظيفته الحيوية ويحوّله إلى بروتين مُمرض متجمّع (بريون).',
    pageRef: 'الوحدة 2 · العلاقة بين البنية والوظيفة',
    altAr: 'مقارنة ثلاثية الأبعاد بالعربية بين البنية المطوية الطبيعية للبروتين وبنية البريون المشوهة',
  },
  u3EnzymeSite: {
    id: 'u3-enzyme-site',
    url: '/assets/generated/diagram_enzyme_active_site.jpg',
    titleAr: 'الموقع الفعّال للإنزيم: التكامل المحفّز مقابل التثبيط التنافسي',
    captionAr:
      'أعلى: تثبّت الركيزة (S) في الموقع الفعّال وتحفيز تشكّل النواتج (P) مع بقاء الإنزيم (E) سليماً. أسفل: مثبّط تنافسي (I) يغلق الموقع الفعّال.',
    pageRef: 'الوحدة 3 · رسم علمي مركّز',
    altAr: 'رسم علمي للموقع الفعال للإنزيم والتكامل المحفز مع الركيزة مقابل المثبط التنافسي',
  },
  u3EnzymeSucrose: {
    id: 'u3-enzyme-sucrose',
    url: '/assets/aistudio/Gemini_Generated_Image__21__4853582e.jpeg',
    titleAr: 'دورة التحفيز الإنزيمي: دخول الغلوكوز والفركتوز للموقع الفعّال وتكوين السكروز',
    captionAr:
      'توضح المراحل الست كيف يرتبط الغلوكوز والفركتوز بالموقع الفعال الشاغر، فتُكوَّن رابطة جديدة بطرح H₂O ويخرج الناتج (السكروز) بينما يعود الإنزيم سليماً دون استهلاك.',
    pageRef: 'الوحدة 3 · آلية عمل الموقع الفعّال',
    altAr: 'رسم تخطيطي عربي يوضح مراحل ارتباط الغلوكوز والفركتوز بالموقع الفعال للإنزيم وتشكيل السكروز وعودة الموقع شاغراً',
  },
  u4ImmuneAttack: {
    id: 'u4-immune-attack',
    url: '/assets/generated/diagram_immune_cell_attack.jpg',
    titleAr: 'آلية التنفيذ المناعي: المعقّد المناعي والبلعمة (خلطي) مقابل البرفورين و LTc (خلوي)',
    captionAr:
      'يمين: الأجسام المضادة IgG تشكّل معقّداً مناعياً تُبطل مفعول المستضد وتسهّل بلعمته. يسار: تعرّف مزدوج للـ LTc (TCR + CMH-I) وإفراز البرفورين لتخريب الخلية المصابة.',
    pageRef: 'الوحدة 4 · رسم مقارن مركّز',
    altAr: 'رسم توضيحي بالعربية يقارن بين المناعة الخلطية بالأجسام المضادة والبلعمة والمناعة الخلوية بالبرفورين والـ LTc',
  },
  u4ImmunityCells: {
    id: 'u4-immunity-cells',
    url: '/assets/aistudio/______________________________631fc7d9.jpg',
    titleAr: 'مراحل الاستجابة المناعية النوعية خطوة بخطوة (الانتقاء ← التكاثر ← التمايز ← التنفيذ)',
    captionAr:
      'عرض المستضد على CMH-II ← تحسيس LT4 وإفراز IL2 ← تشكل معقّد مناعي (خلطي) أو صدمة حلولية بالبرفورين (خلوي).',
    pageRef: 'الوحدة 4 · إنفوغرافيك خلوي',
    altAr: 'إنفوغرافيك المراحل الأربع للاستجابة المناعية النوعية الخلطية والخلوية',
  },
  u5SynapseOfficial: {
    id: 'u5-synapse-official',
    url: '/assets/aistudio/1789989619234-01a0c3b1-5764-7cc3-ae7c-4cc5e411b4ed_37aafc79.jpg',
    titleAr: 'المخطط التحصيلي الرسمي للنقل المشبكي (10 مراحل ودور البروتينات الغشائية)',
    captionAr:
      'وصول كمون العمل ← فتح قنوات Ca²⁺ ← إطراح المبلغ العصبي (ACh) ← فتح قنوات Na⁺ الكيميائية ← توليد كمون عمل بعد مشبكي.',
    pageRef: 'الكتاب المدرسي ص 165 · الحصيلة المعرفية',
    altAr: 'رسم خلوي تفصيلي للمشبك الكيميائي ومراحل النقل العصبي العشر',
  },

  /* --- DOMAIN 2 · UNIT 1: PHOTOSYNTHESIS (التركيب الضوئي) --- */
  d2Chloroplast: {
    id: 'd2-chloroplast',
    url: '/assets/generated/diagram_chloroplast_photosynthesis.jpg',
    titleAr: 'ما فوق بنية الصانعة الخضراء وازدواجية مرحلتي التركيب الضوئي',
    captionAr:
      'التيلاكويد (المرحلة الكيموضوئية: تحلل H₂O ← طرح O₂ + إنتاج ATP و NADPH) ⇄ الحشوة (حلقة كالفن: تثبيت CO₂ ← غلوكوز C₆H₁₂O₆).',
    pageRef: 'المجال 2 · الوحدة 1 · الكتاب المدرسي ص 176 – 205',
    altAr: 'رسم علمي مقطعي للصانعة الخضراء يوضح التيلاكويد وحلقة كالفن في الحشوة',
  },
  d2PhotoChloroMicro: {
    id: 'd2-photo-chloro-micro',
    url: '/assets/aistudio/Gemini_Generated_Image__56__6e506d38.jpeg',
    titleAr: 'الوثيقة (2): ملاحظة الصانعة الخضراء بالمجهر الضوئي والإلكتروني النافذ',
    captionAr:
      'تُظهر الملاحظة المجهرية توضّع الصانعات الخضراء في النسيج اليخضوري للورقة وما فوق بنيتها الداخلية المكوّنة من صفائح حشوية وأكياس تيلاكويد (بذيرة/غرانا) وحبيبات نشا.',
    pageRef: 'التركيب الضوئي · الوثيقة (2)',
    altAr: 'ملاحظة بالمجهر الضوئي والإلكتروني لنسيج يخضوري وصانعة خضراء',
  },
  d2PhotoChloroStructure: {
    id: 'd2-photo-chloro-structure',
    url: '/assets/aistudio/Gemini_Generated_Image__54__dfdf1dd5.jpeg',
    titleAr: 'الوثيقة (1): ما فوق بنية الصانعة الخضراء وتطور الغرانا (البيانات 1–8)',
    captionAr:
      'بنية حجيرية متخصصة: 1 غشاء خارجي، 2 غشاء داخلي، 3 الحشوة، 4 غرانا (بذيرة)، 5 تجويف تيلاكويد، 6 صفيحة حشوية، 7 حبيبات نشا، 8 كيس تيلاكويد مع ADN وريبوزومات.',
    pageRef: 'التركيب الضوئي · الوثيقة (1)',
    altAr: 'ما فوق بنية الصانعة الخضراء مرقمة من 1 إلى 8 بالعربية',
  },
  d2PhotoSpectrum: {
    id: 'd2-photo-spectrum',
    url: '/assets/aistudio/Gemini_Generated_Image__50__a28b1301.jpeg',
    titleAr: 'الوثيقة (2): تطابق طيف الامتصاص مع طيف النشاط للتركيب الضوئي (400–700 نانومتر)',
    captionAr:
      'ذروتان متطابقتان عند الإشعاعات البنفسجية-الزرقاء (430–460 nm) والحمراء (660–680 nm) وانخفاض حاد في الأخضر (500–580 nm) مما يثبت أن الإشعاعات الممتصة هي الأكثر نجاعة.',
    pageRef: 'التركيب الضوئي · الوثيقة (2)',
    altAr: 'منحنى طيف الامتصاص والمعدل النسبي للتركيب الضوئي بدلالة طول موجة الضوء',
  },
  d2PhotoEngelmann: {
    id: 'd2-photo-engelmann',
    url: '/assets/aistudio/Gemini_Generated_Image__28__e700c3f2.jpeg',
    titleAr: 'تجربة أنغلمان: تجمع البكتيريا الهوائية على طول الخيط الطحلبي حسب أطياف الضوء',
    captionAr:
      'تتجمع البكتيريا المحبة للأوكسجين بكثافة في المنطقتين الزرقاء (400–480 nm) والحمراء (650–700 nm) دليلاً على شدة انطلاق O₂ فيهما مقارنة بالضوء الأخضر.',
    pageRef: 'التركيب الضوئي · تجربة أنغلمان',
    altAr: 'تجربة أنغلمان التي تبين تجمع البكتيريا الهوائية حول الطحلب في الطيفين الأزرق والأحمر',
  },
  d2PhotoHillReaction: {
    id: 'd2-photo-hill-reaction',
    url: '/assets/aistudio/Gemini_Generated_Image__48__49edbb32.jpeg',
    titleAr: 'الوثيقة (4): تفاعل هيل — انطلاق O₂ من معلق الصانعات الخضراء في الضوء وغياب CO₂',
    captionAr:
      'تُظهر التجربة أن تحرّر ثنائي الأوكسجين (O₂) في وجود الضوء ومستقبل إلكترونات يتم مباشرة في الصانعات الخضراء حتى في غياب غاز CO₂.',
    pageRef: 'المرحلة الكيموضوئية · الوثيقة (4)',
    altAr: 'معلق من الصانعات الخضراء في غياب CO2 يطلق O2 عند تعرضه للضوء',
  },
  d2PhotoHillCurve: {
    id: 'd2-photo-hill-curve',
    url: '/assets/aistudio/Gemini_Generated_Image__51__66c3cd35.jpeg',
    titleAr: 'الوثيقة (1): منحنى هيل — تغير تركيز O₂ عند إضافة مستقبل الإلكترونات (Fe³⁺)',
    captionAr:
      'في الظلام يتناقص O₂ قليلاً، وفي الضوء لا يرتفع إلا فور إضافة مستقبل الإلكترونات (+0.1 ثم +0.3 مل)، ما يثبت اقتران أكسدة الماء بإرجاع مستقبل الإلكترونات.',
    pageRef: 'المرحلة الكيموضوئية · الوثيقة (1)',
    altAr: 'منحنى تغير تركيز O2 في الضوء والظلام مع إضافات مستقبل الإلكترونات في تجربة هيل',
  },
  d2PhotoLightDarkO2CO2: {
    id: 'd2-photo-light-dark-o2-co2',
    url: '/assets/aistudio/Gemini_Generated_Image__55__46893f3c.jpeg',
    titleAr: 'الوثيقة (3): تغير تركيز O₂ و CO₂ في معلق صانعات خضراء بين الضوء والظلام',
    captionAr:
      'في الضوء يرتفع O₂ وينخفض CO₂ (امتصاص)، وبمجرد الانتقال للظلام ينعكس المسار فيتوقف طرح O₂ وامتصاص CO₂.',
    pageRef: 'التركيب الضوئي · الوثيقة (3)',
    altAr: 'منحنى متقابل لتركيز O2 و CO2 في الضوء ثم الظلام',
  },
  d2PhotoAdpAtpCurve: {
    id: 'd2-photo-adp-atp-curve',
    url: '/assets/aistudio/Gemini_Generated_Image__49__69fb35b7.jpeg',
    titleAr: 'الوثيقة (3): اقتران انطلاق O₂ بتركيب الـ ATP عند إضافة ADP + Pi في الضوء',
    captionAr:
      'إضافة ADP + Pi في الضوء ترفع انطلاق O₂ وتترافق فوراً بتصاعد تركيز ATP، مما يؤكد الفسفرة الضوئية المرافقة لانتقال الإلكترونات.',
    pageRef: 'المرحلة الكيموضوئية · الوثيقة (3)',
    altAr: 'منحنيان يبينان ارتفاع O2 وتركيب ATP بعد إضافة ADP و Pi في الضوء',
  },
  d2PhotoPhotosystem: {
    id: 'd2-photo-photosystem',
    url: '/assets/aistudio/Gemini_Generated_Image__44__e6135124.jpeg',
    titleAr: 'الوثيقة (8): تأكسد صبغة مركز التفاعل للنظامين الضوئيين PSI (P700) و PSII (P680)',
    captionAr:
      'تنتقل الطاقة الضوئية من الصبغات الهوائية إلى زوج الكلوروفيل أ في مركز التفاعل (P680 و P700) فيتهيّج ويتأكسد محرّراً إلكتروناً غنياً بالطاقة نحو النواقل.',
    pageRef: 'المرحلة الكيموضوئية · الوثيقة (8)',
    altAr: 'مخطط تأكسد جزيئة الصبغة في مركز تفاعل النظام الضوئي الأول P700 والثاني P680',
  },
  d2PhotoThylakoidChain: {
    id: 'd2-photo-thylakoid-chain',
    url: '/assets/aistudio/Gemini_Generated_Image__53__353671c8.jpeg',
    titleAr: 'غشاء التيلاكويد: سلسلة نقل الإلكترونات (PSII ← PSI) وإنزيم ATP سنتاز',
    captionAr:
      'ينظم غشاء التيلاكويد النظامين الضوئيين PSII و PSI والنواقل الغشائية (T1، T2، T3) لضخ البروتونات H⁺ إلى التجويف ثم تدفقها عبر الكرية المذنبة (ATP سنتاز) لإنتاج ATP.',
    pageRef: 'المرحلة الكيموضوئية · غشاء التيلاكويد',
    altAr: 'رسم ثلاثي الأبعاد لغشاء التيلاكويد يظهر PSII و PSI ونواقل الإلكترونات وإنزيم ATP سنتاز',
  },
  d2PhotoJagendorf: {
    id: 'd2-photo-jagendorf',
    url: '/assets/aistudio/Gemini_Generated_Image__41__688ce70e.jpeg',
    titleAr: 'الوثيقة (12): تجربة ياغندورف — تدرج الـ pH (4 داخل الكيس ← 8 خارجه) وتركيب ATP في الظلام',
    captionAr:
      'في الظلام التام: غمر التيلاكويدات في وسط حامضي (pH=4) ثم رفع pH الوسط الخارجي بـ NaOH إلى 8 يُحدث تدفقاً لـ H⁺ عبر ATP سنتاز ويُركَّب ATP دون الحاجة لضوء مباشر!',
    pageRef: 'المرحلة الكيموضوئية · الوثيقة (12)',
    altAr: 'مراحل تجربة ياغندورف الأربع لإثبات تركيب ATP بفضل فرق pH عبر غشاء التيلاكويد',
  },
  d2PhotoCalvinApparatus: {
    id: 'd2-photo-calvin-apparatus',
    url: '/assets/aistudio/Gemini_Generated_Image__38__cd3aead7.jpeg',
    titleAr: 'الوثيقة (1): التركيب التجريبي لكالفن وبنسون (أشنة كلوريلا + ¹⁴CO₂ مشع وميثانول مغلي)',
    captionAr:
      'حقن ¹⁴CO₂ المشع في معلق كلوريلا مُضاء ثم قتل الخلايا فوراً في ميثانول مغلي بعد ثوانٍ معدودة لتثبيت وتحديد أولى المركبات العضوية المتشكّلة.',
    pageRef: 'المرحلة الكيموحيوية · الوثيقة (1)',
    altAr: 'التركيب التجريبي لكالفن وبنسون باستخدام أشنة الكلوريلا وغاز CO2 المشع والميثانول المغلي',
  },
  d2PhotoCalvinCurves: {
    id: 'd2-photo-calvin-curves',
    url: '/assets/aistudio/Gemini_Generated_Image__36__1321e3db.jpeg',
    titleAr: 'الوثيقة (3): منحنيات الإشعاع في RuDP و APG عند قطع CO₂ (شكل 1) وعند الانتقال للظلام (شكل 2)',
    captionAr:
      'الشكل (1) عند قطع CO₂: يتراكم RuDP وينهار APG (CO₂ يتثبّت على RuDP لإعطاء APG). الشكل (2) في الظلام: يتراكم APG وينخفض RuDP لنفاد ATP و NADPH.',
    pageRef: 'المرحلة الكيموحيوية · الوثيقة (3)',
    altAr: 'منحنيات شدة الإشعاع في APG و RuDP عند غياب CO2 وعند حجب الضوء',
  },
  d2PhotoCalvinCycle: {
    id: 'd2-photo-calvin-cycle',
    url: '/assets/aistudio/Gemini_Generated_Image__35__cd3655b3.jpeg',
    titleAr: 'الوثيقة (4): حلقة كالفن–بنسون لتثبيت CO₂ وإرجاع APG وتجديد RuDP',
    captionAr:
      '3CO₂ + 3RuDP ← 6APG ← إرجاع بـ 6ATP و 6NADPH إلى 6PGal ← خروج جزيئة لبناء السكريات السداسية وتجديد 3RuDP باستهلاك 3ATP.',
    pageRef: 'المرحلة الكيموحيوية · الوثيقة (4)',
    altAr: 'مخطط تفصيلي لحلقة كالفن وبنسون واستهلاك ATP و NADPH لإنتاج السكريات وتجديد RuDP',
  },
  d2PhotoOverview: {
    id: 'd2-photo-overview',
    url: '/assets/aistudio/Gemini_Generated_Image__40__ca6163ff.jpeg',
    titleAr: 'الوثيقة (13): المخطط التحصيلي لآلية التركيب الضوئي وتكامل المرحلتين',
    captionAr:
      'يلخّص التكامل بين غشاء التيلاكويد (شطر الماء ← O₂ + تدرّج H⁺ ← ATP و NADPH) والحشوة (حلقة كالفن وإرجاع ADP + Pi و NADP⁺).',
    pageRef: 'التركيب الضوئي · الوثيقة (13)',
    altAr: 'المخطط التحصيلي الكامل لآلية التركيب الضوئي داخل الصانعة الخضراء',
  },

  /* --- DOMAIN 2 · UNIT 2-3: RESPIRATION & FERMENTATION (التنفس والتخمر) --- */
  d2Mitochondria: {
    id: 'd2-mitochondria',
    url: '/assets/generated/diagram_mitochondria_respiration.jpg',
    titleAr: 'التنفس الخلوي في الميتوكوندري (38 ATP) مقابل التخمر الكحولي في الهيولى (2 ATP)',
    captionAr:
      'التحلل السكري في الهيولى ← الميتوكوندري (حلقة كريبس + الفسفرة التأكسدية بـ O₂ ← 38 ATP) مقارنة بالتخمر اللاهوائي (إيثانول + 2 ATP).',
    pageRef: 'المجال 2 · الوحدة 2–3 · الكتاب المدرسي ص 212 – 234',
    altAr: 'رسم مقطعي للخلية والميتوكوندري يقارن بين التنفس الخلوي 38 ATP والتخمر 2 ATP',
  },
  d2RespAtpStructure: {
    id: 'd2-resp-atp-structure',
    url: '/assets/aistudio/Gemini_Generated_Image__5__a3cdca2c.jpeg',
    titleAr: 'الوثيقة (4): البنية الجزيئية للأدينوزين ثلاثي الفسفات (ATP)',
    captionAr:
      'تتكوّن جزيئة ATP (العملة الطاقوية القابلة للاستعمال في الخلية) من قاعدة الأدينين + سكر الريبوز + 3 مجموعات فسفات مرتبطة بروابط غنية بالطاقة.',
    pageRef: 'تحويل الطاقة · الوثيقة (4)',
    altAr: 'رسم جزيئي ثلاثي الأبعاد لجزيئة ATP يوضح الأدينين والريبوز ومجموعات الفسفات الثلاث',
  },
  d2RespCellEnergy: {
    id: 'd2-resp-cell-energy',
    url: '/assets/aistudio/Gemini_Generated_Image__7__db028301.jpeg',
    titleAr: 'مقارنة تحولات الطاقة: محرك السيارة مقابل الخلية الحية (التنفس الخلوي ← ATP)',
    captionAr:
      'تحوّل الخلية الطاقة الكيميائية الكامنة في المغذيات (غلوكوز + O₂) إلى طاقة قابلة للاستعمال (ATP) لإنجاز وظائف حيوية مع ضياع جزء على شكل حرارة.',
    pageRef: 'تحويل الطاقة · مدخل الوحدة',
    altAr: 'رسم مقارن بين تحولات الطاقة في محرك سيارة وفي خلية حية عبر التنفس الخلوي',
  },
  d2RespYeastTem: {
    id: 'd2-resp-yeast-tem',
    url: '/assets/aistudio/Gemini_Generated_Image__27__29e0d37c.jpeg',
    titleAr: 'الوثيقة (1): خلايا الخميرة بالمجهر الإلكتروني النافذ في وسط هوائي مقابل لاهوائي',
    captionAr:
      'الشكل (أ) وسط هوائي: خلايا غنية بميتوكوندريات كبيرة وكثيرة الأعراف (تنفس). الشكل (ب) وسط لاهوائي: ميتوكوندريات ضامرة وقليلة (تخمر في الهيولى).',
    pageRef: 'التنفس والتخمر · الوثيقة (1)',
    altAr: 'مقارنة مجهرية إلكترونية لخلية خميرة في وسط هوائي ووسط لاهوائي',
  },
  d2RespYeastGrowth: {
    id: 'd2-resp-yeast-growth',
    url: '/assets/aistudio/Gemini_Generated_Image__13__3a33aa78.jpeg',
    titleAr: 'الوثيقة (2): تطور كتلة الخميرة وشفافية الوسط في وجود O₂ (هوائي) وغيابه (لاهوائي)',
    captionAr:
      'في الوسط الهوائي تنخفض الشفافية بسرعة (تكاثر كثيف للخميرة) بفضل المردود الطاقوي الكبير للتنفس مقارنة بالوسط اللاهوائي.',
    pageRef: 'التنفس والتخمر · الوثيقة (2)',
    altAr: 'منحنى شفافية الوسط وتطور كتلة الخميرة في وسط هوائي ووسط لاهوائي',
  },
  d2RespExaoPyruvate: {
    id: 'd2-resp-exao-pyruvate',
    url: '/assets/aistudio/Gemini_Generated_Image__23__66dfbf68.jpeg',
    titleAr: 'الوثيقتان (1 و 2): تجربة EXAO ومنحنى استهلاك O₂ في معلق ميتوكوندري بعد الغلوكوز وحمض البيروفيك',
    captionAr:
      'بعد إضافة الغلوكوز يبقى O₂ ثابتاً (الميتوكوندري لا تهدم الغلوكوز مباشرة)، وفور حقن حمض البيروفيك ينخفض O₂ بشدة مما يثبت أنه الركيزة المباشرة للميتوكوندري.',
    pageRef: 'التنفس الخلوي · الوثيقتان (1–2)',
    altAr: 'جهاز EXAO ومنحنى استهلاك O2 عند إضافة الغلوكوز ثم حمض البيروفيك لمعلق ميتوكوندري',
  },
  d2RespMitoStructure: {
    id: 'd2-resp-mito-structure',
    url: '/assets/aistudio/Gemini_Generated_Image__25__ea7b7a22.jpeg',
    titleAr: 'الوثيقة (3): رسم تخطيطي لما فوق بنية الميتوكوندري (غشاء خارجي، أعراف، مادة أساسية)',
    captionAr:
      'عضية ذات غشاء مزدوج: الغشاء الداخلي يرسل انثناءات (أعراف) تحمل السلسلة التنفسية و ATP سنتاز، ويحيط بالمادة الأساسية مقر حلقة كريبس.',
    pageRef: 'التنفس الخلوي · الوثيقة (3)',
    altAr: 'رسم تخطيطي مفصل لبنية الميتوكوندري ومكوناتها بالعربية',
  },
  d2RespMitoMembrane: {
    id: 'd2-resp-mito-membrane',
    url: '/assets/aistudio/Gemini_Generated_Image__24__880b486e.jpeg',
    titleAr: 'الوثيقة (5): البنية الجزيئية لغشاء الميتوكوندري ومعقّد صانعة الـ ATP (F0/F1)',
    captionAr:
      'تفصيل مقارن للغشاء الخارجي (بورينات) والغشاء الداخلي الغني بالبروتينات الناقلة للإلكترونات ومعقّد ATP سنتاز المتجه نحو المادة الأساسية.',
    pageRef: 'التنفس الخلوي · الوثيقة (5)',
    altAr: 'البنية الجزيئية لغشائي الميتوكوندري والأعراف ومعقد صانعة ATP',
  },
  d2RespKrebsCycle: {
    id: 'd2-resp-krebs-cycle',
    url: '/assets/aistudio/Gemini_Generated_Image__20__9ec38aa2.jpeg',
    titleAr: 'تفاعلات حلقة كريبس والخطوة التحضيرية في المادة الأساسية للميتوكوندري',
    captionAr:
      'هدم كامل لحمض البيروفيك (3C) ← أستيل كوآ (2C) ← دورة كريبس (إزالة الكربوكسيل طرح CO₂ وإزالة الهيدروجين لإرجاع NADH,H⁺ و FADH₂ مع تركيب 2 ATP).',
    pageRef: 'التنفس الخلوي · حلقة كريبس',
    altAr: 'مخطط تفاعلات حلقة كريبس والخطوة التحضيرية لتحول حمض البيروفيك',
  },
  d2RespOxidativePhos: {
    id: 'd2-resp-oxidative-phos',
    url: '/assets/aistudio/Gemini_Generated_Image__17__63d2f7d9.jpeg',
    titleAr: 'الوثيقة (4): آلية الفسفرة التأكسدية وسلسلة نقل الإلكترونات على الغشاء الداخلي للميتوكوندري',
    captionAr:
      'أكسدة NADH,H⁺ و FADH₂ ← انتقال الإلكترونات حسب تزايد كمون الأكسدة والإرجاع نحو المستقبل الأخير O₂ (تشكّل H₂O) مع ضخ H⁺ وفسفرة ADP+Pi عبر ATP سنتاز.',
    pageRef: 'التنفس الخلوي · الوثيقة (4)',
    altAr: 'رسم تخطيطي لآلية الفسفرة التأكسدية وسلسلة نقل الإلكترونات في الميتوكوندري',
  },
  d2RespPhGradientMito: {
    id: 'd2-resp-ph-gradient-mito',
    url: '/assets/aistudio/Gemini_Generated_Image__18__4fc12c94.jpeg',
    titleAr: 'الوثيقة (2): قياس تغير الـ pH في معلق ميتوكوندري معزولة عند حقن O₂ ومادة DNP',
    captionAr:
      'حقن O₂ يؤدي لانخفاض حاد في pH الوسط الخارجي (ضخ بروتونات H⁺ عبر الغشاء الداخلي)، بينما مادة DNP تجعل الغشاء نفوذاً للبروتونات فتُبدّد التدرّج.',
    pageRef: 'التنفس الخلوي · الوثيقة (2)',
    altAr: 'منحنى قياس pH معلق ميتوكوندري عند حقن O2 ثم DNP',
  },
  d2RespFermentationCurve: {
    id: 'd2-resp-fermentation-curve',
    url: '/assets/aistudio/Gemini_Generated_Image__14__48a87290.jpeg',
    titleAr: 'الوثيقة (1): منحنى نواتج التخمر الكحولي (CO₂ وإيثانول) في الوسط اللاهوائي',
    captionAr:
      'في غياب O₂ يزداد تركيز كل من غاز CO₂ والكحول الإيثيلي (الإيثانول) بانتظام دليلاً على حدوث هدم جزئي للغلوكوز بالتخمر الكحولي.',
    pageRef: 'التخمر الكحولي · الوثيقة (1)',
    altAr: 'منحنى تزايد CO2 والإيثانول خلال التخمر الكحولي في وسط لاهوائي',
  },
  d2RespFermentationPath: {
    id: 'd2-resp-fermentation-path',
    url: '/assets/aistudio/Gemini_Generated_Image__11__185a4621.jpeg',
    titleAr: 'الوثيقة (4): مسار التخمر الكحولي في الهيولى (غلوكوز ← 2 إيثانول + 2 CO₂ + 2 ATP)',
    captionAr:
      'بعد التحلل السكري (ربح 2 ATP وإرجاع 2NAD⁺)، يُنزع الكربوكسيل من البيروفيك إلى أسيتالدهيد ثم يُرجع بـ NADH إلى إيثانول لتجديد NAD⁺.',
    pageRef: 'التخمر الكحولي · الوثيقة (4)',
    altAr: 'مخطط التفاعلات الكيميائية للتخمر الكحولي في الهيولى',
  },
  d2RespVsFermYield: {
    id: 'd2-resp-vs-ferm-yield',
    url: '/assets/aistudio/Gemini_Generated_Image__12__515db825.jpeg',
    titleAr: 'الوثيقة (3): مقارنة الحصيلة الطاقوية — التنفس الخلوي (38 ATP) مقابل التخمر (2 ATP)',
    captionAr:
      'من 1 مول غلوكوز (2860 كيلوجول): يعطي التنفس هدمًا كليًا (H₂O + CO₂ + 38 ATP)، بينما يترك التخمر طاقة كامنة كبيرة في الإيثانول (1360 كج/مول) بربح 2 ATP فقط.',
    pageRef: 'التنفس والتخمر · الوثيقة (3)',
    altAr: 'مخطط مقارن للحصيلة الطاقوية للتنفس الخلوي 38 ATP والتخمر الكحولي 2 ATP',
  },

  /* --- DOMAIN 3: GEOLOGY (PLATE TECTONICS, EARTH INTERIOR, SUBDUCTION & OPHIOLITE) --- */
  d3EarthLayers: {
    id: 'd3-earth-layers',
    url: '/assets/aistudio/giologie_7d4fcbd4.jpg',
    titleAr: 'المخطط التحصيلي الرسمي: البنية الداخلية للكرة الأرضية والأعماق (0 ← 6375 كم)',
    captionAr:
      'القشرة والبرنس الليتوسفيري (120 كم) · الأستينوسفير (700 كم) · البرنس السفلي (2900 كم: غوتنبرغ) · النواة الخارجية السائلة (5100 كم: ليمان) · البذرة الصلبة (6375 كم).',
    pageRef: 'المجال 3 · الكتاب المدرسي ص 276',
    altAr: 'مخطط رسمي لطبقات البنية الداخلية للكرة الأرضية مع الأعماق والانقطاعات الزلزالية',
  },
  d3LithospherePlate: {
    id: 'd3-lithosphere-plate',
    url: '/assets/aistudio/giologie_2_7c90030e.jpg',
    titleAr: 'المخطط التحصيلي الرسمي: حركية الليتوسفير من التباعد والظهرة إلى الغوص والأوفيوليت',
    captionAr:
      '5 مراحل كاملة: تباعد قاري ← اتساع محيطي عند الظهرة ← غوص الصفيحة المحيطية وبركانية أنديزيتية ← انغلاق المحيط والتصادم (الأوفيوليت).',
    pageRef: 'المجال 3 · الكتاب المدرسي ص 330',
    altAr: 'مخطط رسمي لخمس مراحل من حركية الصفائح التكتونية: الظهرة، الغوص، التصادم والأوفيوليت',
  },
  d3PlatesWorldSeism: {
    id: 'd3-plates-world-seism',
    url: '/assets/aistudio/Gemini_Generated_Image__89__28e1d252.jpeg',
    titleAr: 'الوثيقتان (8–9): خريطة توزيع الزلازل وحدود الصفائح التكتونية العالمية',
    captionAr:
      'تتركز البؤر الزلزالية في أحزمة ضيقة ترسم بدقة حدود الصفائح الليتوسفيرية (مناطق التباعد بالظهرات ومناطق التقارب والغوص).',
    pageRef: 'تكتونية الصفائح · الوثيقتان (8–9)',
    altAr: 'خريطة عالمية لتوزع الزلازل وحدود الصفائح التكتونية',
  },
  d3PlatesBenioff3d: {
    id: 'd3-plates-benioff-3d',
    url: '/assets/aistudio/Gemini_Generated_Image__91__7248e8ec.jpeg',
    titleAr: 'الوثيقة (3): تمثيل ثلاثي الأبعاد لتوزع البؤر الزلزالية المائلة (مستوى واداتي–بينيوف)',
    captionAr:
      'تزداد أعماق البؤر الزلزالية تدريجياً من الخندق المحيطي باتجاه القارة (من 0 إلى >600 كم) وفق مستوى مائل يثبت غوص الليتوسفير المحيطي البارد والكثيف.',
    pageRef: 'ظاهرة الغوص · الوثيقة (3)',
    altAr: 'تمثيل ثلاثي الأبعاد لتوزع البؤر الزلزالية وفق مستوى بينيوف في أمريكا الجنوبية',
  },
  d3PlatesAndesMap: {
    id: 'd3-plates-andes-map',
    url: '/assets/aistudio/Gemini_Generated_Image__92__1b2bc59b.jpeg',
    titleAr: 'الوثيقة (2): خريطة عمق المراكز السطحية للزلازل (0–800 كم) في صفيحة أمريكا الجنوبية',
    captionAr:
      'توزع منتظم للمراكز السطحية من السطحية قرب الخندق المحيطي إلى العميقة جداً (500–800 كم) شرق سلسلة جبال الأنديز.',
    pageRef: 'ظاهرة الغوص · الوثيقة (2)',
    altAr: 'خريطة توزع المراكز السطحية للزلازل وأعماقها في صفيحة أمريكا الجنوبية',
  },
  d3PlatesSubductionVolc: {
    id: 'd3-plates-subduction-volc',
    url: '/assets/aistudio/Gemini_Generated_Image__90__ff10fc56.jpeg',
    titleAr: 'الوثائق (4–7): الخندق المحيطي والبركانية الأنديزيتية في جبال الأنديز واليابان',
    captionAr:
      'ترافق مناطق الغوص تضاريس مميزة: خندق محيطي عميق وسلاسل بركانية انفجارية (أنديزيتية) على الحافة القارية النشطة أو أقواس الجزر.',
    pageRef: 'ظاهرة الغوص · الوثائق (4–7)',
    altAr: 'خرائط ومناظر للبراكين والخندق المحيطي في أمريكا الجنوبية واليابان',
  },
  d3PlatesRidgeMagma: {
    id: 'd3-plates-ridge-magma',
    url: '/assets/aistudio/Gemini_Generated_Image__65__fb62fe20.jpeg',
    titleAr: 'الظهرة المحيطية: تباعد الصفائح وصعود الأستينوسفير (منحنى تساوي الحرارة 1300°C)',
    captionAr:
      'يؤدي التباعد إلى انخفاض الضغط وصعود البرنس الساخن، فينصهر البيريدوتيت جزئياً مُشكّلاً غرفة ماغماتية بازلتية تبني ليتوسفيراً محيطياً جديداً.',
    pageRef: 'تكتونية الصفائح · نشاط الظهرة',
    altAr: 'مقطع في الظهرة المحيطية يوضح تباعد الصفائح وصعود الماغما ومنحنى 1300 درجة مئوية',
  },
  d3PlatesRedSeaRift: {
    id: 'd3-plates-red-sea-rift',
    url: '/assets/aistudio/Gemini_Generated_Image__100__a5f994c0.jpeg',
    titleAr: 'الوثائق (13–15): الرفت الإفريقي والبحر الأحمر — مراحل التباعد القاري والفوالق العادية',
    captionAr:
      'تُجسّد قوى التمدد في شرق إفريقيا والبحر الأحمر ولادة محيط جديد: ترقّق القشرة القارية ← فوالق عادية وخسف ← تشكل قشرة محيطية بازلتية.',
    pageRef: 'حركية الصفائح · الوثائق (13–15)',
    altAr: 'صورة فضائية ومقاطع لمراحل تباعد الرفت الإفريقي والبحر الأحمر بالفوالق العادية',
  },
  d3PlatesWilson5: {
    id: 'd3-plates-wilson-5',
    url: '/assets/aistudio/Gemini_Generated_Image__60__7be9f9a8.jpeg',
    titleAr: 'دورة الصفائح التكتونية الكاملة في 5 مراحل (التباعد ← الاتساع ← الغوص ← التصادم)',
    captionAr:
      'متابعة ثلاثية الأبعاد لدورة ويلسون: (1–2) تباعد قاري وولادة ظهرة ← (3) اتساع محيطي ← (4) غوص المحيط ← (5) انغلاق المحيط وتصادم القارتين.',
    pageRef: 'حركية الصفائح · دورة ويلسون',
    altAr: 'رسم ثلاثي الأبعاد للمراحل الخمس لتشكل المحيط وغوصه ثم التصادم القاري',
  },
  d3PlatesSubductionScheme: {
    id: 'd3-plates-subduction-scheme',
    url: '/assets/aistudio/Gemini_Generated_Image__93__952ba5e5.jpeg',
    titleAr: 'الوثيقة (1): رسم تخطيطي ثلاثي الأبعاد لمنطقة الغوص وتفاعل الصفيحتين',
    captionAr:
      'توضح المكونات الخمسة الرئيسية لمنطقة الغوص: الصفيحة المحيطية الغائصة، الخندق المحيطي، الصفيحة الطافية، القوس البركاني، ومستوى البؤر الزلزالية.',
    pageRef: 'ظاهرة الغوص · الوثيقة (1)',
    altAr: 'رسم تخطيطي ثلاثي الأبعاد لمنطقة الغوص ببياناتها المرقمة',
  },
  d3EarthConvection3d: {
    id: 'd3-earth-convection-3d',
    url: '/assets/aistudio/Gemini_Generated_Image__67__6afcc08c.jpeg',
    titleAr: 'الديناميكية الداخلية للوشاح: تيارات الحمل، ريشة الوشاح، الحيد المحيطي والغوص (90–700 كم)',
    captionAr:
      'تربط الطاقة الحرارية الداخلية للكرة الأرضية صعود المواد الساخنة (الحيد وريشة الوشاح) بهبوط الليتوسفير البارد الكثيف في مناطق الغوص.',
    pageRef: 'الديناميكية الداخلية · تيارات الحمل',
    altAr: 'مخطط ثلاثي الأبعاد يبين تيارات الحمل وريشة الوشاح والظهرة والغوص حتى عمق 700 كم',
  },
  d3EarthPeridotitePT: {
    id: 'd3-earth-peridotite-pt',
    url: '/assets/aistudio/Gemini_Generated_Image_-_2026-11-21T122915.321_5848a3c7.jpeg',
    titleAr: 'الوثيقة (9): منحنى ضغط–حرارة (Solidus / Liquidus) ومجال الانصهار الجزئي للبيريدوتيت',
    captionAr:
      'يحدّد منحنيا التصلّب (S) والتميّع (L) المجالات الفيزيائية للبيريدوتيت (صلب، صلب + سائل أي انصهار جزئي، سائل) تبعاً للعمق ودرجة الحرارة.',
    pageRef: 'الماغماتية · الوثيقة (9)',
    altAr: 'منحنى ضغط وحرارة يوضح مجالات انصهار البيريدوتيت الصلب والمنصهر جزئيا والسائل',
  },
  d3EarthPartialMelting: {
    id: 'd3-earth-partial-melting',
    url: '/assets/aistudio/Gemini_Generated_Image_-_2026-11-21T122905.854_644d7198.jpeg',
    titleAr: 'الوثيقة (12): مخطط ضغط–حرارة انصهار البيريدوتيت الجزئي تحت الظهرة وتشكل البازلت',
    captionAr:
      'عند تقاطع الجيوحراري مع منحنى Solidus ينصهر البيريدوتيت جزئياً مُحرّراً سائلاً ماغماتياً يصعد ليبرد على السطح مشكّلاً صخر البازلت (زجاج ومعادن صغيرة).',
    pageRef: 'الماغماتية · الوثيقة (12)',
    altAr: 'مخطط ضغط وحرارة انصهار البيريدوتيت وتشكل السائل الماغماتي والبازلت',
  },
  d3EarthCrystallization: {
    id: 'd3-earth-crystallization',
    url: '/assets/aistudio/Gemini_Generated_Image_-_2026-11-21T122909.528_95bebfc4.jpeg',
    titleAr: 'الوثيقة (11): نمذجة مخبرية للانصهار الجزئي باختلاف درجة الحرارة (20°C / 50°C / 90°C)',
    captionAr:
      'نموذج تجريبي يوضح كيف ينتج عن التسخين المتدرّج طور صلب + سائل (انصهار جزئي) يختلف تركيبه عن الصخر الأصلي.',
    pageRef: 'الماغماتية · الوثيقة (11)',
    altAr: 'نمذجة مخبرية للانصهار الجزئي في ثلاثة أنابيب اختبار عند درجات حرارة مختلفة',
  },
  d3StructHydratedPeridotite: {
    id: 'd3-struct-hydrated-peridotite',
    url: '/assets/aistudio/Gemini_Generated_Image__88__682a855e.jpeg',
    titleAr: 'الوثيقة (10): مقارنة صوليدوس البيريدوتيت المميه (أ) مقابل البيريدوتيت الجاف (ب)',
    captionAr:
      'في البيريدوتيت الجاف لا يتقاطع الجيوحراري مع الصوليدوس (لا انصهار)؛ أما وجود الماء H₂O فيُزيح منحنى الصوليدوس نحو درجات حرارة أقل فيتحقق الانصهار الجزئي!',
    pageRef: 'ماغماتية الغوص · الوثيقة (10)',
    altAr: 'مقارنة بيانية بين صوليدوس البيريدوتيت المميه والبيريدوتيت الجاف',
  },
  d3StructSubductionWater: {
    id: 'd3-struct-subduction-water',
    url: '/assets/aistudio/Gemini_Generated_Image__86__452f09bb.jpeg',
    titleAr: 'الوثيقة (12): مسار الماء H₂O المحرّر من الصفيحة الغائصة وتشكل الماغما الأنديزيتية',
    captionAr:
      'تخضع الصفيحة المحيطية الغائصة لتحوّل يطرح الماء H₂O نحو برنس الصفيحة الطافية، مما يُميّه البيريدوتيت ويُسبب انصهاره الجزئي وتشكّل بركان أنديزيتي ومندس غرانوديوريتي.',
    pageRef: 'ماغماتية الغوص · الوثيقة (12)',
    altAr: 'مقطع تخطيطي لمنطقة غوص يبين مسار الماء H2O وصعود الماغما الأنديزيتية',
  },
  d3StructSubductionMagma: {
    id: 'd3-struct-subduction-magma',
    url: '/assets/aistudio/Gemini_Generated_Image__59__b23a23fc.jpeg',
    titleAr: 'صعود الماغما الأنديزيتية وتمايزها عبر الصفيحة الطافية (عمق 0–100 كم)',
    captionAr:
      'تتجمع قطرات السائل الماغماتي الناتج عن الانصهار الجزئي وتصعد نحو السطح لتغذّي البركانية الانفجارية أو تتبلور في العمق على شكل غرانوديوريت.',
    pageRef: 'ماغماتية الغوص · مقطع عمودي',
    altAr: 'مقطع عمودي من 0 إلى 100 كم يوضح صعود الماغما من منطقة الغوص نحو البركان',
  },
  d3StructMetamorphicPT: {
    id: 'd3-struct-metamorphic-pt',
    url: '/assets/aistudio/Gemini_Generated_Image__84__f03153d5.jpeg',
    titleAr: 'الوثيقة (16): مخطط سحنات التحوّل (HP/BT) للغابرو المحيطي أثناء الغوص',
    captionAr:
      'مع تزايد العمق والضغط يتحول الغابرو عبر سحنة الشست الأخضر ← سحنة الشست الأزرق (غلوكوفان) ← سحنة الإكلوجيت (غرونا + جاديت) بتفاعلات نازعة للماء H₂O.',
    pageRef: 'التحوّل في الغوص · الوثيقة (16)',
    altAr: 'مخطط الضغط ودرجة الحرارة لسحنات التحول من الشست الأخضر إلى الشست الأزرق والإكلوجيت',
  },
  d3StructMetamorphicMicro: {
    id: 'd3-struct-metamorphic-micro',
    url: '/assets/aistudio/Gemini_Generated_Image__85__f6c7eace.jpeg',
    titleAr: 'الوثائق (13–15): صخور التحوّل بالمجهر المستقطب (ميتاغابرو، غلوكوفان الشست الأزرق، غرونا الإكلوجيت)',
    captionAr:
      'تثبت المعادن المؤشّرة للضغط المرتفع والحرارة المنخفضة (الغلوكوفان Gl ثم الغرونا Gr والجاديت Jd) أن الصخور خضعت لظروف غوص عميقة.',
    pageRef: 'التحوّل في الغوص · الوثائق (13–15)',
    altAr: 'صور بالمجهر المستقطب لصخور الميتاغابرو والشست الأزرق والإكلوجيت ومعادنها المؤشرة',
  },
  d3StructOphioliteColumns: {
    id: 'd3-struct-ophiolite-columns',
    url: '/assets/aistudio/Gemini_Generated_Image__69__f9b4f518.jpeg',
    titleAr: 'الوثيقة (5): مقارنة الأعمدة الصخرية للمعقّد الأفيوليتي (عمان، الألب، تاكسنة بالجزائر)',
    captionAr:
      'التتابع الصخري المميّز لليتوسفير المحيطي القديم فوق القارة: رواسب محيطية ← بازلت وسادي ← مركب عروقي ← غابرو ← انقطاع موهو ← بيريدوتيت (هارزبورغيت).',
    pageRef: 'الأوفيوليت والتصادم · الوثيقة (5)',
    altAr: 'الأعمدة الليثولوجية للأفيوليت في عمان والألب وتاكسنة بالجزائر',
  },
  d3StructOphioliteEmplacement: {
    id: 'd3-struct-ophiolite-emplacement',
    url: '/assets/aistudio/Gemini_Generated_Image__68__57a6098c.jpeg',
    titleAr: 'مراحل تشكل وطفو المعقّد الأفيوليتي (من التباعد المحيطي إلى التضاغط والتصادم)',
    captionAr:
      'يُعدّ وجود المعقد الأفيوليتي في السلاسل الجبلية (مثل تاكسنة بجيجل) شاهداً صخرياً قاطعاً على انغلاق محيط قديم وتصادم قارتين.',
    pageRef: 'الأوفيوليت والتصادم · تسلسل المراحل',
    altAr: 'خمس مراحل توضح التباعد ثم التضاغط وطفو المعقد الأفيوليتي',
  },
  d3StructKabylieMap: {
    id: 'd3-struct-kabylie-map',
    url: '/assets/aistudio/Gemini_Generated_Image__72__8a8e9bd7.jpeg',
    titleAr: 'الوثيقة (1): الخريطة الجيولوجية المبسطة للقبائل الصغرى (جيجل – القل – سكيكدة – تاكسنة)',
    captionAr:
      'توضح تلاقي القاعدة البلورية القبائلية والفليش وصخور الأفيوليت في شمال شرق الجزائر كشاهد جيولوجي على التصادم بين الألبوران وإفريقيا.',
    pageRef: 'جيولوجيا الجزائر · الوثيقة (1)',
    altAr: 'خريطة جيولوجية مبسطة للقبائل الصغرى تشمل جيجل والقل وسكيكدة وتاكسنة',
  },
  d3StructTexennaOutcrop: {
    id: 'd3-struct-texenna-outcrop',
    url: '/assets/aistudio/Gemini_Generated_Image__70__280d438f.jpeg',
    titleAr: 'الوثيقتان (3–4): مكشف صخور الأوفيوليت في واد جن جن ومكشف الفليش في تاكسنة',
    captionAr:
      'صور ميدانية حقيقية من شمال الجزائر تؤكّد وجود صخور محيطية (أوفيوليت واد جن جن) ورواسب عميقة مطوية (فليش تاكسنة) فوق القارة.',
    pageRef: 'جيولوجيا الجزائر · الوثيقتان (3–4)',
    altAr: 'صور ميدانية لمكشف صخور الأوفيوليت في واد جن جن ومكشف الفليش في تاكسنة',
  },
  d3StructMaghrebidesCross: {
    id: 'd3-struct-maghrebides-cross',
    url: '/assets/aistudio/Gemini_Generated_Image__78__b5f71988.jpeg',
    titleAr: 'الوثيقة (4): مقطع جيولوجي في السلسلة المغاربية (المجال الداخلي، الفليش، والأطلس التلي)',
    captionAr:
      'يبرز الزحف التكتوني (التراكب) للقاعدة القبائلية وفوقها الفليش على المجال الخارجي للأطلس التلي نتيجة قوى الانضغاط والتصادم القاري.',
    pageRef: 'السلسلة المغاربية · الوثيقة (4)',
    altAr: 'رسم تخطيطي لمقطع جيولوجي في السلسلة المغاربية',
  },
  d3StructCollisionModel: {
    id: 'd3-struct-collision-model',
    url: '/assets/aistudio/Gemini_Generated_Image__77__3b883710.jpeg',
    titleAr: 'الوثيقة (5): نمذجة التصادم القاري وتشكّل الفوالق العكسية والتراكبات وتضاعف السمك القشري',
    captionAr:
      'تُبرز النمذجة التناظرية كيف تؤدي قوى الانضغاط الأفقية إلى طيّ الطبقات وظهور فوالق عكسية وتراكبات ترفع السلاسل الجبلية.',
    pageRef: 'التصادم القاري · الوثيقة (5)',
    altAr: 'نمذجة مخبرية للتصادم القاري قبل وخلال ونهاية التشوه وتكون الفوالق العكسية',
  },
  d3StructMigmatiteGneiss: {
    id: 'd3-struct-migmatite-gneiss',
    url: '/assets/aistudio/Gemini_Generated_Image__75__82da5201.jpeg',
    titleAr: 'الوثيقتان (6–7): صخور التحوّل العالي في سلاسل التصادم (الميغماتيت والغنايس المطوي)',
    captionAr:
      'تؤكد صخور الغنايس والميغماتيت (بداية الانصهار الجزئي للقشرة القارية العميقة) التضخم القشري الشديد وارتفاع الحرارة والضغط أثناء التصادم.',
    pageRef: 'التصادم القاري · الوثيقتان (6–7)',
    altAr: 'صخور الميغماتيت والغنايس المطوي كشواهد على التحول العالي في سلاسل التصادم',
  },
} as const satisfies Record<string, PlateImageSpec>;

/* ============================================================================
 * 100% COVERAGE: EVERY SINGLE DRILL IN drills_payload.json HAS A VISUAL SPEC
 * ========================================================================== */
export const DRILL_VISUAL_MAP: Record<string, DrillVisualSpec> = {
  d_01_context: {
    drillId: 'd_01_context',
    defaultView: 'graph',
    badgeAr: 'آلية الاستنساخ + منحنى الريفاميسين',
    graphId: 'rifampicin_arnpol',
    graphTitleAr: 'تأثير المضاد الحيوي Rifamycine على نشاط ARN بوليميراز والترجمة',
    graphCaptionAr: 'يُثبّط الريفاميسين إنزيم ARN بوليميراز بشدة، بينما تستمر الترجمة بوجود ARNm جاهز.',
    plate: SCIENTIFIC_PLATES.u1TranscriptionBubble,
    extraPlates: [
      SCIENTIFIC_PLATES.u1ProteinSynthesisUnified,
      SCIENTIFIC_PLATES.u1AmanitinCurve,
      SCIENTIFIC_PLATES.u1TranslationStages,
    ],
  },
  d_02_sprint: {
    drillId: 'd_02_sprint',
    defaultView: 'graph',
    badgeAr: 'خريطة توزيع نقاط الباك (5 / 7 / 8 ن)',
    graphId: 'bac_strategy_weights',
    graphTitleAr: 'هيكلة موضوع الباك الرسمي والفرق بين التعليمات المغلقة والمفتوحة',
    graphCaptionAr: 'التمرين 1 (5 ن: استرجاع + نص) · التمرين 2 (7 ن: استدلال) · التمرين 3 (8 ن: مسعى علمي = 40% من العلامة).',
  },
  d_03_lego: {
    drillId: 'd_03_lego',
    defaultView: 'graph',
    badgeAr: 'منحنى السند · حجم التنفس + EXAO',
    graphId: 'respiration_effort',
    graphTitleAr: 'تغيّرات مؤشر حجم التنفس (و.إ) بدلالة شدة الجهد العضلي',
    graphCaptionAr: 'اقرأ الأرقام من المنحنى (1 عند المشي ← 3.4 عند الهرولة) بلا إدخال جملة تفسير «لأن...»!',
    plate: SCIENTIFIC_PLATES.d2RespExaoPyruvate,
    extraPlates: [SCIENTIFIC_PLATES.d2RespCellEnergy, SCIENTIFIC_PLATES.d2Mitochondria],
  },
  d_04_bridge: {
    drillId: 'd_04_bridge',
    defaultView: 'graph',
    badgeAr: 'منحنى الحرارة 70°C + وثيقة EXAO',
    graphId: 'enzyme_temp_70',
    graphTitleAr: 'تغيّرات نشاط إنزيم الأميلاز (%) بدلالة درجة الحرارة (°C)',
    graphCaptionAr: 'ذروة النشاط عند 37°C وتخريب حراري غير عكوس للبنية الفراغية والموقع الفعّال عند 70°C.',
    plate: SCIENTIFIC_PLATES.u3EnzymeTempExao,
    extraPlates: [
      SCIENTIFIC_PLATES.u3InducedFit3d,
      SCIENTIFIC_PLATES.u3EnzymeSucrose,
      SCIENTIFIC_PLATES.u3EnzymeSite,
    ],
  },
  d_05_compare: {
    drillId: 'd_05_compare',
    defaultView: 'graph',
    badgeAr: 'منحنى الريفاميسين + وثيقة الاستنساخ',
    graphId: 'rifampicin_arnpol',
    graphTitleAr: 'مقارنة نشاط إنزيم ARN بوليميراز في غياب ووجود الريفاميسين',
    graphCaptionAr: 'قابل بين الحالتين بـ«بينما / في حين»: 100% في غياب المضاد مقابل 5% في وجوده.',
    plate: SCIENTIFIC_PLATES.u1TranscriptionDetail,
    extraPlates: [
      SCIENTIFIC_PLATES.u1AmanitinCurve,
      SCIENTIFIC_PLATES.u1ProteinSynthesisUnified,
    ],
  },
  d_06_scitext: {
    drillId: 'd_06_scitext',
    defaultView: 'graph',
    badgeAr: 'مراحل الاستنساخ ونضج ARNm',
    graphId: 'amanitin_arnm',
    graphTitleAr: 'أهمية إنزيم ARN بوليميراز في تشكّل الـ ARNm',
    graphCaptionAr: 'استعمل الوثيقة لتتذكّر خطوات الاستنساخ الثلاث: البداية ← الاستطالة ← النهاية داخل النواة.',
    plate: SCIENTIFIC_PLATES.u1TranscriptionBubble,
    extraPlates: [
      SCIENTIFIC_PLATES.u1MultiTranscription,
      SCIENTIFIC_PLATES.u1GeneSplicing,
      SCIENTIFIC_PLATES.u1ProteinSynthesisUnified,
    ],
  },
  d_08_doctor: {
    drillId: 'd_08_doctor',
    defaultView: 'graph',
    badgeAr: 'منحنى هيل (O₂) + وثائق الصانعة الخضراء',
    graphId: 'hill_o2',
    graphTitleAr: 'منحنى تغيّر تركيز O₂ (mg/L) في معلق صانعات خضراء في الضوء ثم الظلام',
    graphCaptionAr: 'في الضوء بوجود مستقبل الإلكترونات (كاشف هيل Fe³⁺) يتزايد تركيز O₂ بانتظام، ثم يثبت في الظلام.',
    plate: SCIENTIFIC_PLATES.d2Chloroplast,
    extraPlates: [
      SCIENTIFIC_PLATES.d2PhotoHillReaction,
      SCIENTIFIC_PLATES.d2PhotoHillCurve,
    ],
  },
  d_09_hypo: {
    drillId: 'd_09_hypo',
    defaultView: 'graph',
    badgeAr: 'التلاؤم المحفّز 3D + التثبيط الإنزيمي',
    graphId: 'chloroquine_heme',
    graphTitleAr: 'تراكم الهيم الحر السام وانخفاض الهيموزوين بوجود الكلوروكين',
    graphCaptionAr: 'استند إلى تفاعل الإنزيم مع الركيزة لصياغة فرضية جازمة بلا كلمة «ربما».',
    plate: SCIENTIFIC_PLATES.u3InducedFit3d,
    extraPlates: [
      SCIENTIFIC_PLATES.u3FiveMechanisms,
      SCIENTIFIC_PLATES.u3EnzymeSite,
      SCIENTIFIC_PLATES.u3EnzymeSucrose,
    ],
  },
  d_10_decompose: {
    drillId: 'd_10_decompose',
    defaultView: 'graph',
    badgeAr: 'شكلا الوثيقة 2 · GA3 والاستنساخ المتعدد',
    graphId: 'ga3_amylase',
    graphTitleAr: 'الوثيقة (2): الشكل (أ) نشاط α-أميلاز · الشكل (ب) نسبة ARNm النوعي بوجود GA3',
    graphCaptionAr: 'كل شكل يأخذ بلوك استغلال + استنتاج جزئي، ثم يجمعهما «الإسمنت» (التركيب).',
    plate: SCIENTIFIC_PLATES.u1MultiTranscription,
    extraPlates: [
      SCIENTIFIC_PLATES.u1TranscriptionDetail,
      SCIENTIFIC_PLATES.u1Polysome,
      SCIENTIFIC_PLATES.u1ProteinSynthesisUnified,
    ],
  },
  d_11_cement: {
    drillId: 'd_11_cement',
    defaultView: 'graph',
    badgeAr: 'الوثيقة (3): ألفا-أمانيتين + فقاعة الاستنساخ',
    graphId: 'amanitin_arnm',
    graphTitleAr: 'تأثير تزايد تركيز α-أمانيتين (µg/ml) على نسبة تشكّل الـ ARNm',
    graphCaptionAr: 'تثبيط تدريجي ثم كلّي لـ ARN بوليميراز عند ≥ 10 µg/ml مما يوقف تركيب الـ ARNm.',
    plate: SCIENTIFIC_PLATES.u1AmanitinCurve,
    extraPlates: [
      SCIENTIFIC_PLATES.u1TranscriptionBubble,
      SCIENTIFIC_PLATES.u1TranscriptionDetail,
    ],
  },
  d_12_doctor: {
    drillId: 'd_12_doctor',
    defaultView: 'graph',
    badgeAr: 'منحنى السارين (ACh) + المشبك والقنوات',
    graphId: 'sarin_synapse',
    graphTitleAr: 'تطور تركيز الأستيل كولين (ACh) ونواتج تفكّكه في الشق المشبكي في غياب ووجود غاز السارين (GB)',
    graphCaptionAr: 'في وجود السارين يثبت ACh مرتفعاً وتغيب الأسيتات/الكولين لتثبيط إنزيم AChE فتبقى قنوات Na⁺ مفتوحة.',
    plate: SCIENTIFIC_PLATES.u5SynapseOfficial,
    extraPlates: [SCIENTIFIC_PLATES.u5LigandIonChannels],
  },
  d_13_vars: {
    drillId: 'd_13_vars',
    defaultView: 'graph',
    badgeAr: 'منحنى التثبيط التنافسي + التلاؤم المحفّز',
    graphId: 'enzyme_competitive',
    graphTitleAr: 'السرعة الابتدائية Vi بدلالة تركيز الركيزة [S]: عادي مقابل مثبّط تنافسي',
    graphCaptionAr: 'عزل المتغير: عند تراكيز مرتفعة من الركيزة [S]، يعود النشاط إلى Vmax مما يثبت التثبيط التنافسي.',
    plate: SCIENTIFIC_PLATES.u3EnzymeSite,
    extraPlates: [
      SCIENTIFIC_PLATES.u3InducedFit3d,
      SCIENTIFIC_PLATES.u3FiveMechanisms,
    ],
  },
  d_15_schema: {
    drillId: 'd_15_schema',
    defaultView: 'plate',
    badgeAr: 'الرسم الرسمي للمشبك (ص 165) + القنوات',
    graphId: 'sarin_synapse',
    graphTitleAr: 'مقارنة تطور ACh في الحالة الطبيعية مقابل وجود غاز السارين',
    graphCaptionAr: 'تذكّر قاعدة الرسم التخطيطي الوظيفي في التمرين 3: حالتان (طبيعي / خلل) + مفتاح + عنوان مسطّر أسفل الإطار.',
    plate: SCIENTIFIC_PLATES.u5SynapseOfficial,
    extraPlates: [SCIENTIFIC_PLATES.u5LigandIonChannels],
  },
  d_16_sprint60: {
    drillId: 'd_16_sprint60',
    defaultView: 'graph',
    badgeAr: 'خريطة المنهجية وأوزان التمارين',
    graphId: 'bac_strategy_weights',
    graphTitleAr: 'توزيع نقاط الباك والبطاقات المنهجية السبع (أصف / أعلّل / أستدل / أنشئ)',
    graphCaptionAr: 'تعرّف على البطاقة المطلوبة خلال 3 ثوانٍ بمجرد قراءة فعل التعليمة!',
  },
  d_17_conclusion: {
    drillId: 'd_17_conclusion',
    defaultView: 'graph',
    badgeAr: 'منحنى pH الإنزيمي + وثيقة EXAO',
    graphId: 'enzyme_ph_bell',
    graphTitleAr: 'تغيّر نسبة النشاط الإنزيمي (%) بدلالة درجة حموضة الوسط (pH)',
    graphCaptionAr: 'الأرقام (pH=2، pH=7، pH=12) توضع في التحليل، أما الاستنتاج ففكرة علمية مجرّدة بلا أرقام!',
    plate: SCIENTIFIC_PLATES.u3EnzymePhExao,
    extraPlates: [
      SCIENTIFIC_PLATES.u3InducedFit3d,
      SCIENTIFIC_PLATES.u3EnzymeSite,
    ],
  },
  d_18_ex3text: {
    drillId: 'd_18_ex3text',
    defaultView: 'graph',
    badgeAr: 'مراحل الترجمة والاستنساخ + الريفاميسين',
    graphId: 'rifampicin_arnpol',
    graphTitleAr: 'نقطة تدخل الريفاميسين: تثبيط ARN بوليميراز في النواة',
    graphCaptionAr: 'في النص العلمي للتمرين 3، ادمج آلية الدواء بالضبط داخل مرحلة الاستنساخ.',
    plate: SCIENTIFIC_PLATES.u1TranslationStages,
    extraPlates: [
      SCIENTIFIC_PLATES.u1TranscriptionBubble,
      SCIENTIFIC_PLATES.u1ProkVsEukTranslation,
      SCIENTIFIC_PLATES.u1ProteinSynthesisUnified,
    ],
  },
  d_19_picker: {
    drillId: 'd_19_picker',
    defaultView: 'graph',
    badgeAr: 'قاعدة وزن التمرين الثالث (8 ن = 40%)',
    graphId: 'bac_strategy_weights',
    graphTitleAr: 'توزيع علامة موضوع الباك (20 نقطة): لماذا يحسم التمرين 3 اختيارك؟',
    graphCaptionAr: 'لا تنخدع بسهولة التمرين 1 (5 نقاط) إذا كان التمرين 3 (8 نقاط) غامضاً!',
  },
  d_20_sarin_decomp: {
    drillId: 'd_20_sarin_decomp',
    defaultView: 'graph',
    badgeAr: 'وثيقة السارين + رسم المشبك ص 165',
    graphId: 'sarin_synapse',
    graphTitleAr: 'أشكال وثيقة غاز السارين (تواتر كمونات العمل + بقاء ACh في الشق المشبكي)',
    graphCaptionAr: 'فكّك كل شكل (أ، ب، ج) في بلوك مستقل ثم اربطها بـ«الإسمنت» والمصادقة.',
    plate: SCIENTIFIC_PLATES.u5SynapseOfficial,
    extraPlates: [SCIENTIFIC_PLATES.u5LigandIonChannels],
  },
  boss_01_ex1: {
    drillId: 'boss_01_ex1',
    defaultView: 'plate',
    badgeAr: 'البنية الثالثية والروابط الأربع + أنفينسن',
    plate: SCIENTIFIC_PLATES.u2TertiaryBonds,
    extraPlates: [
      SCIENTIFIC_PLATES.u2FourLevelsChart,
      SCIENTIFIC_PLATES.u2AnfinsenFolding,
      SCIENTIFIC_PLATES.u2ProteinPrion3d,
    ],
  },
  boss_02_ex2: {
    drillId: 'boss_02_ex2',
    defaultView: 'graph',
    badgeAr: 'وثيقة الكلوروكين + التلاؤم المحفّز 3D',
    graphId: 'chloroquine_heme',
    graphTitleAr: 'الشكل (أ): الهيم الحر والهيموزوين (± الكلوروكين) · الشكل (ب): ضخ PfCRT الطافر',
    graphCaptionAr: 'قابل بين غياب ووجود الكلوروكين ثم اربط ضخ PfCRT ببقاء السلالة الطافرة حية.',
    plate: SCIENTIFIC_PLATES.u3InducedFit3d,
    extraPlates: [
      SCIENTIFIC_PLATES.u3EnzymeSite,
      SCIENTIFIC_PLATES.u3FiveMechanisms,
    ],
  },
  boss_03_ex3: {
    drillId: 'boss_03_ex3',
    defaultView: 'graph',
    badgeAr: 'الريفاميسين + وثائق الاستنساخ والترجمة',
    graphId: 'rifampicin_arnpol',
    graphTitleAr: 'الوثيقة (1 و 2): تناقص تركيب البروتين وتثبيط ARN بوليميراز بوجود الريفاميسين',
    graphCaptionAr: 'استغلّ الجدول (ARNm جاهز = ترجمة سليمة) + المنحنى (تثبيط ARN بوليميراز) للمصادقة على الفرضيات الثلاث.',
    plate: SCIENTIFIC_PLATES.u1AmanitinCurve,
    extraPlates: [
      SCIENTIFIC_PLATES.u1TranscriptionDetail,
      SCIENTIFIC_PLATES.u1TranslationStages,
      SCIENTIFIC_PLATES.u1Polysome,
    ],
  },
  d_u2_phi: {
    drillId: 'd_u2_phi',
    defaultView: 'graph',
    badgeAr: 'جهاز الهجرة الكهربائية (pH=6) + الحمقلية',
    graphId: 'phi_electrophoresis',
    graphTitleAr: 'نتائج الهجرة الكهربائية لـ Lys (pHi=9.7) و Ala و Glu عند pH = 6',
    graphCaptionAr: 'عند pH = 6 < pHi(Lys)، يحمل Lys شحنة موجبة (+) ويهجر نحو القطب السالب (-).',
    plate: SCIENTIFIC_PLATES.u2ElectrophoresisDevice,
    extraPlates: [
      SCIENTIFIC_PLATES.u2ElectrophoresisAlaPh,
      SCIENTIFIC_PLATES.u2TwentyAminoAcids,
      SCIENTIFIC_PLATES.u2TertiaryBonds,
    ],
  },
  d_u4_immune: {
    drillId: 'd_u4_immune',
    defaultView: 'plate',
    badgeAr: 'مراحل المناعة + CMH + الأجسام المضادة + VIH',
    graphId: 'marbrook_immunity',
    graphTitleAr: 'نتائج غرفة ماربروك: تكاثر LT8 وتمايزها إلى LTc بتدخل LT4 و IL2',
    graphCaptionAr: 'غشاء نفوذ للـ IL2 فقط: يثبت أن LT4 تحفّز LT8 عن بُعد بوسيط كيميائي (الأنترلوكين 2).',
    plate: SCIENTIFIC_PLATES.u4ImmunityCells,
    extraPlates: [
      SCIENTIFIC_PLATES.u4CmhHlaComparison,
      SCIENTIFIC_PLATES.u4AntibodyStructure3d,
      SCIENTIFIC_PLATES.u4ImmuneAttack,
      SCIENTIFIC_PLATES.u4VihStructure,
    ],
  },
  d_u5_nerve: {
    drillId: 'd_u5_nerve',
    defaultView: 'graph',
    badgeAr: 'تسجيل PPSI (GABA / Cl⁻) + القنوات الكيميائية',
    graphId: 'gaba_ppsi',
    graphTitleAr: 'تسجيل الكمون الغشائي بعد المشبكي: PPSE تنبيهي (ACh/Na⁺) مقابل PPSI تثبيطي (GABA/Cl⁻)',
    graphCaptionAr: 'تدفق Cl⁻ للداخل يُحدث فرط استقطاب (-82 mV) يبعد العصبون عن عتبة -55 mV.',
    plate: SCIENTIFIC_PLATES.u5LigandIonChannels,
    extraPlates: [SCIENTIFIC_PLATES.u5SynapseOfficial],
  },
  d_d2_photo: {
    drillId: 'd_d2_photo',
    defaultView: 'plate',
    badgeAr: 'الوثيقة (3): منحنيات كالفن (APG/RuDP) + حلقة كالفن',
    graphId: 'calvin_apg_rudp',
    graphTitleAr: 'تطور كمية الإشعاع في APG و RuDP عند قطع CO₂ في وجود الضوء',
    graphCaptionAr: 'بعد قطع CO₂: ينخفض APG نحو الصفر ويتراكم RuDP بشدة ← إثبات أن CO₂ يتثبّت على RuDP لإعطاء APG.',
    plate: SCIENTIFIC_PLATES.d2PhotoCalvinCurves,
    extraPlates: [
      SCIENTIFIC_PLATES.d2PhotoCalvinCycle,
      SCIENTIFIC_PLATES.d2PhotoOverview,
    ],
  },
  d_d2_resp: {
    drillId: 'd_d2_resp',
    defaultView: 'plate',
    badgeAr: 'التنفس (38 ATP) مقابل التخمر (2 ATP) + منحنى الخميرة',
    graphId: 'respiration_fermentation',
    graphTitleAr: 'تغيّر تركيز O₂ و CO₂ والإيثانول في مزرعة خميرة الخبز + غلوكوز',
    graphCaptionAr: 'وسط هوائي (ميتوكوندري): هدم كلي = 38 ATP · بعد نفاد O₂ (هيولى): تخمر = 2 ATP + إيثانول.',
    plate: SCIENTIFIC_PLATES.d2RespVsFermYield,
    extraPlates: [
      SCIENTIFIC_PLATES.d2RespFermentationCurve,
      SCIENTIFIC_PLATES.d2RespOxidativePhos,
    ],
  },
  d_d3_plates: {
    drillId: 'd_d3_plates',
    defaultView: 'plate',
    badgeAr: 'الوثيقة (3): مستوى بينيوف 3D + حدود الصفائح والظهرة',
    graphId: 'benioff_subduction',
    graphTitleAr: 'توزع البؤر الزلزالية المتزايدة العمق وفق مستوى بينيوف (0 ← 600 كم)',
    graphCaptionAr: 'ميلان البؤر الزلزالية تحت الحافة القارية دليل قاطع على غوص الليتوسفير المحيطي البارد.',
    plate: SCIENTIFIC_PLATES.d3PlatesBenioff3d,
    extraPlates: [
      SCIENTIFIC_PLATES.d3PlatesWorldSeism,
      SCIENTIFIC_PLATES.d3PlatesRidgeMagma,
      SCIENTIFIC_PLATES.d3PlatesWilson5,
    ],
  },
  d_d3_earth: {
    drillId: 'd_d3_earth',
    defaultView: 'graph',
    badgeAr: 'منحنى الموجات P/S (غوتنبرغ) + البنية الداخلية والوشاح',
    graphId: 'seismic_ps_gutenberg',
    graphTitleAr: 'تغيّر سرعة الموجات الزلزالية P و S بدلالة العمق (0 ← 6370 كم)',
    graphCaptionAr: 'عند 2900 كم (غوتنبرغ): تراجع حاد لـ P واختفاء تام لـ S ← النواة الخارجية سائلة (أما LVZ فصلب مرن!).',
    plate: SCIENTIFIC_PLATES.d3EarthLayers,
    extraPlates: [
      SCIENTIFIC_PLATES.d3EarthConvection3d,
      SCIENTIFIC_PLATES.d3EarthPeridotitePT,
    ],
  },
  d_d3_struct: {
    drillId: 'd_d3_struct',
    defaultView: 'plate',
    badgeAr: 'الوثيقة (12): مسار H₂O في الغوص + التحوّل والأوفيوليت',
    graphId: 'benioff_subduction',
    graphTitleAr: 'مسار التحوّل HP/BT في الغوص (شيست أخضر ← أزرق ← إكلوجيت + طرح H₂O)',
    graphCaptionAr: 'الماء H₂O المحرّر من الصفيحة الغائصة يُميّه بيريدوتيت الصفيحة الطافية ويسبّب انصهاره الجزئي.',
    plate: SCIENTIFIC_PLATES.d3StructSubductionWater,
    extraPlates: [
      SCIENTIFIC_PLATES.d3StructMetamorphicPT,
      SCIENTIFIC_PLATES.d3StructHydratedPeridotite,
      SCIENTIFIC_PLATES.d3StructOphioliteColumns,
    ],
  },
  boss_04_geo_energy: {
    drillId: 'boss_04_geo_energy',
    defaultView: 'graph',
    badgeAr: 'منحنى مبيد DCMU + وثائق التيلاكويد والغوص والأوفيوليت',
    graphId: 'dcmu_photo_geo',
    graphTitleAr: 'الوثيقة (1 · طاقة): توقف انطلاق O₂ وإنتاج ATP بعد إضافة مبيد DCMU في الضوء',
    graphCaptionAr: 'اضغط «الرسم / الخلية» لمعاينة وثائق غشاء التيلاكويد والغوص والتحوّل والأوفيوليت!',
    plate: SCIENTIFIC_PLATES.d3StructSubductionWater,
    extraPlates: [
      SCIENTIFIC_PLATES.d2PhotoThylakoidChain,
      SCIENTIFIC_PLATES.d3StructOphioliteColumns,
    ],
  },
};

export function getDrillVisual(drillId: string): DrillVisualSpec | null {
  return DRILL_VISUAL_MAP[drillId] ?? null;
}

/* ============================================================================
 * OFFICIAL 3AS NATIONAL PROGRAM CHAPTER PLATES GALLERY (10/10 CHAPTERS)
 * ========================================================================== */
export const CHAPTER_PLATES: Record<ProgramChapterId, PlateImageSpec[]> = {
  u1: [
    SCIENTIFIC_PLATES.u1ProteinSynthesisUnified,
    SCIENTIFIC_PLATES.u1AnimalCell,
    SCIENTIFIC_PLATES.u1PancreasSecretion,
    SCIENTIFIC_PLATES.u1AutoradioPath,
    SCIENTIFIC_PLATES.u1AutoradioCurve,
    SCIENTIFIC_PLATES.u1NucleusToCyto,
    SCIENTIFIC_PLATES.u1AdnVsArn,
    SCIENTIFIC_PLATES.u1ArnNucleotide,
    SCIENTIFIC_PLATES.u1NucleicModern,
    SCIENTIFIC_PLATES.u1AmanitinCurve,
    SCIENTIFIC_PLATES.u1MultiTranscription,
    SCIENTIFIC_PLATES.u1TranscriptionDetail,
    SCIENTIFIC_PLATES.u1TranscriptionBubble,
    SCIENTIFIC_PLATES.u1GeneSplicing,
    SCIENTIFIC_PLATES.u1GeneHybridization,
    SCIENTIFIC_PLATES.u1GeneticCode,
    SCIENTIFIC_PLATES.u1NirenbergPolyU,
    SCIENTIFIC_PLATES.u1Polysome,
    SCIENTIFIC_PLATES.u1RibosomeCentrifuge,
    SCIENTIFIC_PLATES.u1RibosomeStructure,
    SCIENTIFIC_PLATES.u1ArntGuide,
    SCIENTIFIC_PLATES.u1AminoActivation,
    SCIENTIFIC_PLATES.u1TranslationStages,
    SCIENTIFIC_PLATES.u1ProkVsEukTranslation,
  ],
  u2: [
    SCIENTIFIC_PLATES.u2FourLevelsChart,
    SCIENTIFIC_PLATES.u2TertiaryBonds,
    SCIENTIFIC_PLATES.u2PrimaryStructure,
    SCIENTIFIC_PLATES.u2SecondaryAlphaBeta,
    SCIENTIFIC_PLATES.u2QuaternaryComplex,
    SCIENTIFIC_PLATES.u2ProteinGallery,
    SCIENTIFIC_PLATES.u2RepresentationModels,
    SCIENTIFIC_PLATES.u2AminoAcidFormula,
    SCIENTIFIC_PLATES.u2TwentyAminoAcids,
    SCIENTIFIC_PLATES.u2PeptideFormation,
    SCIENTIFIC_PLATES.u2ElectrophoresisDevice,
    SCIENTIFIC_PLATES.u2ElectrophoresisAlaPh,
    SCIENTIFIC_PLATES.u2AnfinsenFolding,
    SCIENTIFIC_PLATES.u2SickleCellHemoglobin,
    SCIENTIFIC_PLATES.u2Protein3d,
    SCIENTIFIC_PLATES.u2ProteinPrion3d,
  ],
  u3: [
    SCIENTIFIC_PLATES.u3InducedFit3d,
    SCIENTIFIC_PLATES.u3FiveMechanisms,
    SCIENTIFIC_PLATES.u3EnzymeSucrose,
    SCIENTIFIC_PLATES.u3EnzymePhExao,
    SCIENTIFIC_PLATES.u3EnzymeTempExao,
    SCIENTIFIC_PLATES.u3EnzymeSite,
    SCIENTIFIC_PLATES.u3AmylaseStarch,
    SCIENTIFIC_PLATES.u3LactoseIntolerance,
  ],
  u4: [
    SCIENTIFIC_PLATES.u4MembraneFluidMosaic,
    SCIENTIFIC_PLATES.u4MembraneEmDiagram,
    SCIENTIFIC_PLATES.u4CellFusionFluidity,
    SCIENTIFIC_PLATES.u4CmhHlaComparison,
    SCIENTIFIC_PLATES.u4CmhGenesChrom6,
    SCIENTIFIC_PLATES.u4GraftCmhTable,
    SCIENTIFIC_PLATES.u4GraftSkinPhotos,
    SCIENTIFIC_PLATES.u4BloodGroupsTest,
    SCIENTIFIC_PLATES.u4BloodGroupsAntigens,
    SCIENTIFIC_PLATES.u4BloodGroupsGenes,
    SCIENTIFIC_PLATES.u4BloodRhesusSystem,
    SCIENTIFIC_PLATES.u4InflammatoryResponse,
    SCIENTIFIC_PLATES.u4GammaGlobulins,
    SCIENTIFIC_PLATES.u4Ouchterlony,
    SCIENTIFIC_PLATES.u4AntibodyStructure3d,
    SCIENTIFIC_PLATES.u4ImmuneComplex3d,
    SCIENTIFIC_PLATES.u4PhagocytosisSteps,
    SCIENTIFIC_PLATES.u4ImmuneComplexPhago,
    SCIENTIFIC_PLATES.u4ComplementCam,
    SCIENTIFIC_PLATES.u4TetanusAffinity,
    SCIENTIFIC_PLATES.u4ImmuneAttack,
    SCIENTIFIC_PLATES.u4ImmunityCells,
    SCIENTIFIC_PLATES.u4VihStructure,
  ],
  u5: [
    SCIENTIFIC_PLATES.u5SynapseOfficial,
    SCIENTIFIC_PLATES.u5LigandIonChannels,
  ],
  'd2-photo': [
    SCIENTIFIC_PLATES.d2PhotoChloroStructure,
    SCIENTIFIC_PLATES.d2PhotoChloroMicro,
    SCIENTIFIC_PLATES.d2PhotoSpectrum,
    SCIENTIFIC_PLATES.d2PhotoEngelmann,
    SCIENTIFIC_PLATES.d2PhotoHillReaction,
    SCIENTIFIC_PLATES.d2PhotoHillCurve,
    SCIENTIFIC_PLATES.d2PhotoPhotosystem,
    SCIENTIFIC_PLATES.d2PhotoThylakoidChain,
    SCIENTIFIC_PLATES.d2PhotoJagendorf,
    SCIENTIFIC_PLATES.d2PhotoCalvinApparatus,
    SCIENTIFIC_PLATES.d2PhotoCalvinCurves,
    SCIENTIFIC_PLATES.d2PhotoCalvinCycle,
    SCIENTIFIC_PLATES.d2PhotoOverview,
    SCIENTIFIC_PLATES.d2PhotoLightDarkO2CO2,
    SCIENTIFIC_PLATES.d2PhotoAdpAtpCurve,
    SCIENTIFIC_PLATES.d2Chloroplast,
  ],
  'd2-resp': [
    SCIENTIFIC_PLATES.d2RespVsFermYield,
    SCIENTIFIC_PLATES.d2RespAtpStructure,
    SCIENTIFIC_PLATES.d2RespCellEnergy,
    SCIENTIFIC_PLATES.d2RespYeastTem,
    SCIENTIFIC_PLATES.d2RespYeastGrowth,
    SCIENTIFIC_PLATES.d2RespExaoPyruvate,
    SCIENTIFIC_PLATES.d2RespMitoStructure,
    SCIENTIFIC_PLATES.d2RespMitoMembrane,
    SCIENTIFIC_PLATES.d2RespKrebsCycle,
    SCIENTIFIC_PLATES.d2RespOxidativePhos,
    SCIENTIFIC_PLATES.d2RespPhGradientMito,
    SCIENTIFIC_PLATES.d2RespFermentationCurve,
    SCIENTIFIC_PLATES.d2RespFermentationPath,
    SCIENTIFIC_PLATES.d2Mitochondria,
  ],
  'd2-bilan': [
    SCIENTIFIC_PLATES.d2RespCellEnergy,
    SCIENTIFIC_PLATES.d2RespAtpStructure,
    SCIENTIFIC_PLATES.d2PhotoOverview,
    SCIENTIFIC_PLATES.d2RespVsFermYield,
  ],
  'd3-plates': [
    SCIENTIFIC_PLATES.d3PlatesWorldSeism,
    SCIENTIFIC_PLATES.d3PlatesBenioff3d,
    SCIENTIFIC_PLATES.d3PlatesAndesMap,
    SCIENTIFIC_PLATES.d3PlatesSubductionVolc,
    SCIENTIFIC_PLATES.d3PlatesRidgeMagma,
    SCIENTIFIC_PLATES.d3PlatesRedSeaRift,
    SCIENTIFIC_PLATES.d3PlatesWilson5,
    SCIENTIFIC_PLATES.d3PlatesSubductionScheme,
    SCIENTIFIC_PLATES.d3LithospherePlate,
  ],
  'd3-earth': [
    SCIENTIFIC_PLATES.d3EarthLayers,
    SCIENTIFIC_PLATES.d3EarthConvection3d,
    SCIENTIFIC_PLATES.d3EarthPeridotitePT,
    SCIENTIFIC_PLATES.d3EarthPartialMelting,
    SCIENTIFIC_PLATES.d3EarthCrystallization,
  ],
  'd3-struct': [
    SCIENTIFIC_PLATES.d3StructSubductionWater,
    SCIENTIFIC_PLATES.d3StructHydratedPeridotite,
    SCIENTIFIC_PLATES.d3StructMetamorphicPT,
    SCIENTIFIC_PLATES.d3StructMetamorphicMicro,
    SCIENTIFIC_PLATES.d3StructSubductionMagma,
    SCIENTIFIC_PLATES.d3StructOphioliteColumns,
    SCIENTIFIC_PLATES.d3StructOphioliteEmplacement,
    SCIENTIFIC_PLATES.d3StructKabylieMap,
    SCIENTIFIC_PLATES.d3StructTexennaOutcrop,
    SCIENTIFIC_PLATES.d3StructMaghrebidesCross,
    SCIENTIFIC_PLATES.d3StructCollisionModel,
    SCIENTIFIC_PLATES.d3StructMigmatiteGneiss,
  ],
};

export function getChapterPlates(chapterId: ProgramChapterId): PlateImageSpec[] {
  return CHAPTER_PLATES[chapterId] ?? [];
}

/* ============================================================================
 * VISUAL AIDE CONCEPTS (For LessonsView VisualAide Component)
 * Structured Arabic decoding legends + linked curves for complex BAC SVT concepts
 * ========================================================================== */
export interface VisualAideLegendKey {
  code: string;
  termAr: string;
  roleAr: string;
}

export interface VisualAideConcept {
  id: string;
  chipLabelAr: string;
  plate: PlateImageSpec;
  extraPlates?: PlateImageSpec[];
  linkedGraphId?: DrillGraphId;
  linkedGraphTitleAr?: string;
  legendKeys: VisualAideLegendKey[];
  captainHookDarija: string;
}

export const VISUAL_AIDE_CONCEPTS: Record<ProgramChapterId, VisualAideConcept[]> = {
  ...buildDomain1VisualAideConcepts(SCIENTIFIC_PLATES),
  'd2-photo': [
    {
      id: 'va-d2-chloro-struct',
      chipLabelAr: '1. بنية الصانعة (الوثيقة 1)',
      plate: SCIENTIFIC_PLATES.d2PhotoChloroStructure,
      linkedGraphId: 'hill_o2',
      linkedGraphTitleAr: 'منحنى هيل الرسمي لانطلاق O₂ في الضوء والظلام',
      legendKeys: [
        { code: '1', termAr: 'بنية حجيرية (غشاءان + حشوة + تيلاكويد)', roleAr: 'تفصل التفاعلات الكيموضوئية (غشاء وتجويف التيلاكويد) عن الكيموحيوية (الحشوة).' },
        { code: '2', termAr: 'الغرانا (البذيرة) والصفائح الحشوية', roleAr: 'تراكم أكياس التيلاكويد يزيد مساحة السطح الممتص للضوء.' },
        { code: '3', termAr: 'حبيبات النشا والـ ADN', roleAr: 'تخزن السكريات المصنّعة وتسمح للصانعة بالانقسام الذاتي.' },
      ],
      captainHookDarija: 'احفظ البيانات (1←8) في هذه الوثيقة مليح — تطيح بزاف في سؤال التعرف على العضية في التمرين الأول!',
    },
    {
      id: 'va-d2-chloro-micro',
      chipLabelAr: '2. المجهر الضوئي والإلكتروني',
      plate: SCIENTIFIC_PLATES.d2PhotoChloroMicro,
      legendKeys: [
        { code: '1', termAr: 'المجهر الضوئي (نسيج يخضوري)', roleAr: 'يُظهر الصانعات الخضراء على شكل حبيبات خضراء عديدة داخل الخلايا النباتية.' },
        { code: '2', termAr: 'المجهر الإلكتروني النافذ (TEM)', roleAr: 'يكشف ما فوق البنية الداخلية: أكياس التيلاكويد المتراصة (الغرانا) والحشوة.' },
      ],
      captainHookDarija: 'فرق بين المجهر الضوئي (تشوف الصانعات كاملة) والإلكتروني (تشوف التيلاكويد والغرانا داخلها)!',
    },
    {
      id: 'va-d2-spectrum',
      chipLabelAr: '3. طيف الامتصاص والنشاط',
      plate: SCIENTIFIC_PLATES.d2PhotoSpectrum,
      legendKeys: [
        { code: '1', termAr: 'الذروتان الزرقاء (430nm) والحمراء (670nm)', roleAr: 'أعلى نسبة امتصاص لليخضور تقابل أعلى شدة تركيب ضوئي.' },
        { code: '2', termAr: 'الإشعاع الأخضر (500–580nm)', roleAr: 'امتصاص ضعيف جداً لأن اليخضور يعكسه، فتنخفض شدة التركيب الضوئي.' },
      ],
      captainHookDarija: 'تطابق المنحنيين = الإشعاعات الأكثر امتصاصاً (الأزرق والأحمر) هي الأكثر فعالية في التركيب الضوئي!',
    },
    {
      id: 'va-d2-engelmann',
      chipLabelAr: '4. تجربة أنغلمان',
      plate: SCIENTIFIC_PLATES.d2PhotoEngelmann,
      legendKeys: [
        { code: '1', termAr: 'تجمّع البكتيريا الهوائية', roleAr: 'تتجمع حيث ينطلق أكبر قدر من O₂ (الإشعاعان الأزرق والأحمر).' },
        { code: '2', termAr: 'غياب البكتيريا في الأخضر', roleAr: 'انعدام شبه تام لانطلاق O₂ لأن اليخضور لا يمتص الطيف الأخضر.' },
      ],
      captainHookDarija: 'البكتيريا الهوائية هي كاشف حيّ للأوكسجين: وين تلمّت بكثرة = ثمّة التركيب الضوئي في القمّة!',
    },
    {
      id: 'va-d2-hill',
      chipLabelAr: '5. تفاعل ومنحنى هيل (O₂)',
      plate: SCIENTIFIC_PLATES.d2PhotoHillReaction,
      linkedGraphId: 'hill_o2',
      linkedGraphTitleAr: 'منحنى هيل الرسمي لانطلاق O₂',
      legendKeys: [
        { code: '1', termAr: 'في الضوء وغياب CO₂', roleAr: 'تنطلق فقاعات O₂ فور توفر مستقبل إلكترونات اصطناعي (كاشف هيل Fe³⁺).' },
        { code: '2', termAr: 'الأكسدة الضوئية للماء', roleAr: 'مصدر O₂ هو تحلل H₂O (وليس CO₂) بالتزامن مع إرجاع المستقبل.' },
      ],
      captainHookDarija: 'تفاعل هيل هو الدليل القاطع في الباك أن O₂ يخرج من الماء H₂O ماشي من CO₂!',
    },
    {
      id: 'va-d2-hill-curve',
      chipLabelAr: '6. منحنى مستقبل الإلكترونات',
      plate: SCIENTIFIC_PLATES.d2PhotoHillCurve,
      legendKeys: [
        { code: '1', termAr: 'حقن 0.1 مل ثم 0.3 مل من المستقبل', roleAr: 'يرتفع تركيز O₂ مباشرة وبكمية متناسبة مع كمية المستقبل المضاف.' },
        { code: '2', termAr: 'توقف الارتفاع عند نفاد المستقبل', roleAr: 'يثبت O₂ فور إرجاع كل المستقبل ثم ينخفض قليلاً في الظلام.' },
      ],
      captainHookDarija: 'في التحليل المنهجي: قسّم المنحنى لفترات (ظلام ← ضوء + 0.1 مل ← ضوء + 0.3 مل ← ظلام) قبل الاستنتاج!',
    },
    {
      id: 'va-d2-photosystems',
      chipLabelAr: '7. النظامان PSI و PSII',
      plate: SCIENTIFIC_PLATES.d2PhotoPhotosystem,
      legendKeys: [
        { code: '1', termAr: 'صبغة مركز التفاعل (P680 و P700)', roleAr: 'تتلقى الطاقة من الصبغات الهوائية فتتهيّج وتفقد إلكتروناً (أكسدة ضوئية).' },
        { code: '2', termAr: 'استرجاع الإلكترون', roleAr: 'يسترجع PSII إلكترونه من أكسدة الماء، بينما يسترجع PSI من السلسلة الناقلة.' },
      ],
      captainHookDarija: 'P680 = نظام ضوئي II (يعوضو الماء) · P700 = نظام ضوئي I (يعوضو الناقلات)!',
    },
    {
      id: 'va-d2-thylakoid',
      chipLabelAr: '8. غشاء التيلاكويد و ATP سنتاز',
      plate: SCIENTIFIC_PLATES.d2PhotoThylakoidChain,
      legendKeys: [
        { code: '1', termAr: 'سلسلة نقل الإلكترونات الغشائية', roleAr: 'تنقل الإلكترونات من PSII إلى PSI ثم NADP⁺ لتشكيل NADPH,H⁺.' },
        { code: '2', termAr: 'تدرّج البروتونات H⁺ والكرية المذنبة', roleAr: 'تراكم H⁺ داخل تجويف التيلاكويد (pH منخفض) يدفعه للخروج عبر ATP سنتاز.' },
      ],
      captainHookDarija: 'الطاقة الناتجة عن نقل الإلكترونات تضخ H⁺ للتجويف ← يرجعو عبر ATP سنتاز فيصنعو ATP!',
    },
    {
      id: 'va-d2-jagendorf',
      chipLabelAr: '9. تجربة ياغندورف (فرق pH)',
      plate: SCIENTIFIC_PLATES.d2PhotoJagendorf,
      legendKeys: [
        { code: '1', termAr: 'المرحلتان (1–3): تحميض الكيس (pH=4)', roleAr: 'يتساوى الـ pH داخل وخارج الكيس عند 4 فلا يحدث أي تركيب للـ ATP.' },
        { code: '2', termAr: 'المرحلة (4): إضافة NaOH (pH=8 خارجياً)', roleAr: 'ينشأ تدرّج H⁺ (داخل 4 ← خارج 8) فيركّب ATP سنتاز جزيئات ATP حتى في الظلام!' },
      ],
      captainHookDarija: 'فكرة ياغندورف العبقرية: الضوء ما يخدمش ATP سنتاز مباشرة — تدرج H⁺ (فرق pH) هو المحرك الحقيقي!',
    },
    {
      id: 'va-d2-calvin-curves',
      chipLabelAr: '10. منحنيات كالفن (APG/RuDP)',
      plate: SCIENTIFIC_PLATES.d2PhotoCalvinCurves,
      linkedGraphId: 'calvin_apg_rudp',
      linkedGraphTitleAr: 'تطور APG و RuDP بعد قطع CO₂ في الضوء',
      legendKeys: [
        { code: '1', termAr: 'الشكل (1): قطع CO₂ (1% ← 0%)', roleAr: 'يتوقف تشكّل APG (ينخفض للصفر) بينما يتراكم RuDP بشدة لعدم استهلاكه.' },
        { code: '2', termAr: 'الشكل (2): الانتقال من الضوء إلى الظلام', roleAr: 'يتراكم APG وينخفض RuDP لنفاد نواتج الكيموضوئية (ATP و NADPH).' },
      ],
      captainHookDarija: 'غير تشوف RuDP طلع و APG هبط بعد قطع CO₂ — ديريكت استنتج أن CO₂ يثبّت على RuDP ليعطي APG!',
    },
    {
      id: 'va-d2-calvin-cycle',
      chipLabelAr: '11. حلقة كالفن وتجربة كلوريلا',
      plate: SCIENTIFIC_PLATES.d2PhotoCalvinCycle,
      legendKeys: [
        { code: '1', termAr: 'التثبيت (RuBisCO)', roleAr: 'دمج CO₂ على RuDP (5C) لإنتاج مركب سداسي غير مستقر ينشطر إلى جزيئتي APG (3C).' },
        { code: '2', termAr: 'الإرجاع والتجديد (ATP + NADPH)', roleAr: 'إرجاع APG إلى سكريات ثلاثية PGal ثم تكوين السكريات السداسية وتجديد RuDP.' },
      ],
      captainHookDarija: 'ثلاث مراحل في حلقة كالفن: تثبيت CO₂ ← إرجاع بالـ ATP و NADPH ← تجديد RuDP!',
    },
    {
      id: 'va-d2-overview',
      chipLabelAr: '12. المخطط التحصيلي (الوثيقة 13)',
      plate: SCIENTIFIC_PLATES.d2PhotoOverview,
      linkedGraphId: 'dcmu_photo_geo',
      linkedGraphTitleAr: 'تأثير مبيد DCMU على انطلاق O₂ وإنتاج ATP',
      legendKeys: [
        { code: '1', termAr: 'المرحلة الكيموضوئية (التيلاكويد)', roleAr: 'شطر H₂O ← O₂ + إرجاع NADP⁺ إلى NADPH,H⁺ + فسفرة ADP+Pi إلى ATP.' },
        { code: '2', termAr: 'الازدواجية المستمرة مع الحشوة', roleAr: 'تعود جزيئات ADP+Pi و NADP⁺ للتيلاكويد لتستمر الدورتان معاً.' },
      ],
      captainHookDarija: 'هذا المخطط التحصيلي يلخّصلك النص العلمي للتركيب الضوئي في 60 ثانية!',
    },
  ],
  'd2-resp': [
    {
      id: 'va-d2-yield-compare',
      chipLabelAr: '1. التنفس 38 ATP مقابل التخمر 2 ATP',
      plate: SCIENTIFIC_PLATES.d2RespVsFermYield,
      linkedGraphId: 'respiration_fermentation',
      linkedGraphTitleAr: 'منحنى O₂ و CO₂ والإيثانول عند الخميرة',
      legendKeys: [
        { code: '1', termAr: 'التنفس الخلوي (هدم كلي · 38 ATP)', roleAr: 'غلوكوز + O₂ ← H₂O + CO₂ بربح إجمالي 38 ATP (2 تحلل سكري + 36 في الميتوكوندري).' },
        { code: '2', termAr: 'التخمر الكحولي (هدم جزئي · 2 ATP)', roleAr: 'في الهيولى فقط: يعطي إيثانول لا يزال غنياً بطاقة كامنة (1360 كج/مول) و 2 ATP فقط.' },
      ],
      captainHookDarija: 'أوعى تغلط في الرقم الرسمي للمنهاج الجزائري: التنفس = 38 ATP (هدم كلي)، التخمر = 2 ATP (هدم جزئي)!',
    },
    {
      id: 'va-d2-atp',
      chipLabelAr: '2. جزيئة ATP وتحولات الطاقة',
      plate: SCIENTIFIC_PLATES.d2RespAtpStructure,
      legendKeys: [
        { code: '1', termAr: 'بنية ATP (أدينين + ريبوز + 3 فسفات)', roleAr: 'إماهة الرابطة الأخيرة (ATP → ADP + Pi) تحرّر طاقة فورية جاهزة للنشاط الخلوي.' },
        { code: '2', termAr: 'الوسيط الطاقوي المشترك', roleAr: 'تصل بين هدم المغذيات وكل وظائف الخلية (نقل نشط، تركيب بروتين، تقلص).' },
      ],
      captainHookDarija: 'ATP هي البطارية القابلة للشحن تاع الخلية: تتفرغ إلى ADP+Pi وتعاود تتشحن في الميتوكوندري!',
    },
    {
      id: 'va-d2-yeast-tem',
      chipLabelAr: '3. الخميرة هوائي مقابل لاهوائي',
      plate: SCIENTIFIC_PLATES.d2RespYeastTem,
      legendKeys: [
        { code: '1', termAr: 'وسط هوائي (شكل أ)', roleAr: 'كثرة الميتوكوندريات وكبر حجم أعرافها لتنشيط التنفس الهوائي.' },
        { code: '2', termAr: 'وسط لاهوائي (شكل ب)', roleAr: 'ميتوكوندريات ضامرة وقليلة لأن التخمر يحدث في الهيولى فقط.' },
      ],
      captainHookDarija: 'مقارنة المجهر الإلكتروني للخميرة تثبت العلاقة المباشرة بين وجود الميتوكوندري والنشاط التنفسي!',
    },
    {
      id: 'va-d2-exao',
      chipLabelAr: '4. تجربة EXAO (غلوكوز/بيروفيك)',
      plate: SCIENTIFIC_PLATES.d2RespExaoPyruvate,
      linkedGraphId: 'respiration_effort',
      linkedGraphTitleAr: 'تغيرات التنفس حسب الجهد والركيزة',
      legendKeys: [
        { code: '1', termAr: 'بعد إضافة الغلوكوز (ثبات O₂)', roleAr: 'الميتوكوندري المعزولة لا تستعمل الغلوكوز مباشرة لغياب إنزيمات التحلل السكري الهيولية.' },
        { code: '2', termAr: 'بعد حقن حمض البيروفيك (تناقص O₂)', roleAr: 'يُستهلك O₂ بسرعة مما يثبت أن حمض البيروفيك هو المادة التي تدخل الميتوكوندري.' },
      ],
      captainHookDarija: 'الغلطة القاتلة في الباك: الغلوكوز ما يدخلش للميتوكوندري! يتحلل في الهيولى لـ 2 بيروفيك، والبيروفيك هو اللي يدخل!',
    },
    {
      id: 'va-d2-mito-struct',
      chipLabelAr: '5. بنية الميتوكوندري وغشاؤها',
      plate: SCIENTIFIC_PLATES.d2RespMitoStructure,
      legendKeys: [
        { code: '1', termAr: 'المادة الأساسية (الماتريكس)', roleAr: 'مقر الخطوة التحضيرية وحلقة كريبس (طرح CO₂ وإرجاع النواقل).' },
        { code: '2', termAr: 'الأعراف (الغشاء الداخلي)', roleAr: 'غنية بنواقل السلسلة التنفسية وإنزيم ATP سنتاز (مقر الفسفرة التأكسدية).' },
      ],
      captainHookDarija: 'الميتوكوندري فيها ورشتين: المادة الأساسية = كريبس (CO₂) · الأعراف = سلسلة تنفسية + O₂ ← 34 ATP!',
    },
    {
      id: 'va-d2-krebs',
      chipLabelAr: '6. حلقة كريبس (المادة الأساسية)',
      plate: SCIENTIFIC_PLATES.d2RespKrebsCycle,
      legendKeys: [
        { code: '1', termAr: 'الخطوة التحضيرية (3C ← 2C)', roleAr: 'أكسدة البيروفيك ونزع CO₂ لتشكيل أستيل كوآ وإرجاع NADH,H⁺.' },
        { code: '2', termAr: 'تفاعلات حلقة كريبس', roleAr: 'تفكيك كامل للأستيل كوآ مع طرح 2CO₂ وإنتاج نواقل مرجعة (3NADH + 1FADH₂) و 1ATP.' },
      ],
      captainHookDarija: 'هدف حلقة كريبس الأساسي ماشي الـ 2 ATP — هدفها شحن النواقل NADH و FADH₂ للفسفرة التأكسدية!',
    },
    {
      id: 'va-d2-oxphos',
      chipLabelAr: '7. الفسفرة التأكسدية وتدرج pH',
      plate: SCIENTIFIC_PLATES.d2RespOxidativePhos,
      legendKeys: [
        { code: '1', termAr: 'أكسدة النواقل ونقل الإلكترونات', roleAr: 'تتأكسد NADH و FADH₂ وتنتقل الإلكترونات حتى المستقبل الأخير O₂ فيتشكّل H₂O.' },
        { code: '2', termAr: 'تدرّج H⁺ في الفراغ بين الغشائين', roleAr: 'يعود H⁺ عبر ATP سنتاز نحو المادة الأساسية لفسفرة ADP+Pi إلى ATP.' },
      ],
      captainHookDarija: 'بلا O₂ في آخر السلسلة تتوقف السلسلة التنفسية وتتراكم النواقل المرجعة فتتوقف كريبس أيضاً!',
    },
    {
      id: 'va-d2-ferm-curve',
      chipLabelAr: '8. منحنى ومسار التخمر الكحولي',
      plate: SCIENTIFIC_PLATES.d2RespFermentationCurve,
      legendKeys: [
        { code: '1', termAr: 'تزايد CO₂ والإيثانول (الوثيقة 1)', roleAr: 'في غياب O₂ تُحوّل الخميرة البيروفيك إلى إيثانول + CO₂ في الهيولى.' },
        { code: '2', termAr: 'تجدّد النواقل NAD⁺', roleAr: 'إرجاع الأسيتالدهيد إلى إيثانول يجدد NAD⁺ لاستمرار التحلل السكري وربح 2 ATP.' },
      ],
      captainHookDarija: 'التخمر يربّح 2 ATP فقط لأن أغلب الطاقة بقات مخبّية داخل جزيئة الإيثانول!',
    },
  ],
  'd2-bilan': [
    {
      id: 'va-d2-bilan-cell-energy',
      chipLabelAr: '1. حوصلة التحولات الطاقوية الخلوية (ص 226)',
      plate: SCIENTIFIC_PLATES.d2RespCellEnergy,
      linkedGraphId: 'respiration_effort',
      linkedGraphTitleAr: 'منحنى استهلاك O₂ وتحويل الطاقة الخلوية',
      legendKeys: [
        { code: '1', termAr: 'الخلية اليخضورية نهاراً (تكامل الصانعة–الميتوكوندري)', roleAr: 'تُحوِّل الطاقة الضوئية إلى مادة عضوية + O₂ وتُهدم جزءاً منها في الميتوكوندري لتوليد ATP.' },
        { code: '2', termAr: 'الخلية الحيوانية والخلية اليخضورية ليلاً', roleAr: 'تعتمد على هدم المغذيات (تنفس 38 ATP أو تخمر 2 ATP) لتأمين الـ ATP لكل الوظائف الحيوية.' },
      ],
      captainHookDarija: 'الوحدة 3 من المجال الثاني (ص 225–231) تجمع لك كل الطاقة في مخطط واحد: الصانعة تبني والميتوكوندري تحرّر ATP!',
    },
    {
      id: 'va-d2-bilan-atp',
      chipLabelAr: '2. جزيئة ATP ومجالات استعمالها الأربعة',
      plate: SCIENTIFIC_PLATES.d2RespAtpStructure,
      legendKeys: [
        { code: '1', termAr: 'إماهة الرابطة الغنية بالطاقة (ATP → ADP + Pi)', roleAr: 'تحرر طاقة فورية قابلة للاستعمال (~30.5 kJ/mol) وتُجدد باستمرار بالفسفرة.' },
        { code: '2', termAr: 'مجالات الاستعمال الأربعة (الكتاب ص 226–227)', roleAr: 'التركيب الحيوي (البروتينات)، النقل الفعال (مضخة Na⁺/K⁺)، الحركة (الألياف العضلية)، والانقسام الخلوي.' },
      ],
      captainHookDarija: 'احفظ مجالات استعمال ATP الأربعة في الخلية: تركيب حيوي + نقل فعال + حركة + انقسام خلوي (ص 227)!',
    },
    {
      id: 'va-d2-bilan-yield',
      chipLabelAr: '3. المردود الطاقوي والضياع الحراري (ص 231)',
      plate: SCIENTIFIC_PLATES.d2RespVsFermYield,
      legendKeys: [
        { code: '1', termAr: 'المردود الطاقوي للتنفس (~40%)', roleAr: '38 ATP من أصل 2860 kJ في مول غلوكوز، والباقي (~60%) يضيع كحرارة.' },
        { code: '2', termAr: 'المردود الطاقوي للتخمر (~2%)', roleAr: '2 ATP فقط لأن معظم الطاقة الكيميائية الكامنة تبقى محبوسة في الإيثانول.' },
      ],
      captainHookDarija: 'فرق بين الطاقة القابلة للاستعمال (ATP) والطاقة المفقودة كحرارة — هذا سؤال التمرين 3 من ص 231 في الكتاب!',
    },
  ],
  'd3-plates': [
    {
      id: 'va-d3-world-seism',
      chipLabelAr: '1. خريطة الزلازل وحدود الصفائح',
      plate: SCIENTIFIC_PLATES.d3PlatesWorldSeism,
      linkedGraphId: 'benioff_subduction',
      linkedGraphTitleAr: 'مستوى بينيوف المائل للزلازل (0 ← 600 كم)',
      legendKeys: [
        { code: '1', termAr: 'الأحزمة الزلزالية الضيقة', roleAr: 'تحدّد حدود الصفائح التكتونية النشطة وتحيط بمناطق داخلية مستقرة.' },
        { code: '2', termAr: 'ثلاثة أنواع من الحدود', roleAr: 'حدود تباعد (ظهرات)، حدود تقارب (غوص وتصادم)، وحدود فوالق تحويلية.' },
      ],
      captainHookDarija: 'توزيع الزلازل والبراكين في العالم هو الدليل الأول لتقسيم الغلاف الصخري إلى صفائح تكتونية!',
    },
    {
      id: 'va-d3-benioff-3d',
      chipLabelAr: '2. مستوى بينيوف 3D (الأنديز)',
      plate: SCIENTIFIC_PLATES.d3PlatesBenioff3d,
      linkedGraphId: 'benioff_subduction',
      linkedGraphTitleAr: 'مقطع مستوى واداتي–بينيوف',
      legendKeys: [
        { code: '1', termAr: 'تزايد عمق البؤر (0 ← 700 كم)', roleAr: 'تميل البؤر الزلزالية تحت القارة بدءاً من الخندق المحيطي العميق.' },
        { code: '2', termAr: 'الاستنتاج الجيولوجي الحاسم', roleAr: 'يثبت غوص ليتوسفير محيطي صلب وبارد وكثيف تحت الصفيحة القارية الطافية.' },
      ],
      captainHookDarija: 'أول ما تشوف بؤر زلزالية تتعمق تدريجياً في اتجاه واحد = مستوى بينيوف = ظاهرة غوص!',
    },
    {
      id: 'va-d3-subduction-volc',
      chipLabelAr: '3. الخندق والبراكين الأنديزيتية',
      plate: SCIENTIFIC_PLATES.d3PlatesSubductionVolc,
      legendKeys: [
        { code: '1', termAr: 'الحافة النشطة (الأنديز) وأقواس الجزر (اليابان)', roleAr: 'براكين انفجارية غنية بالغازات والسيليس (أنديزيت) موازية للخندق المحيطي.' },
        { code: '2', termAr: 'الربط السببي', roleAr: 'غوص الصفيحة المميهة يولّد ماغما لزجة تصعد لتغذّي القوس البركاني.' },
      ],
      captainHookDarija: 'بركانية الظهرة = طفحية بازلتية هادئة · بركانية الغوص = انفجارية أنديزيتية لزجة!',
    },
    {
      id: 'va-d3-ridge',
      chipLabelAr: '4. الظهرة المحيطية (1300°C)',
      plate: SCIENTIFIC_PLATES.d3PlatesRidgeMagma,
      legendKeys: [
        { code: '1', termAr: 'صعود الأستينوسفير وانخفاض الضغط', roleAr: 'يرتفع منحنى تساوي الحرارة 1300°C قرب السطح فينصهر البيريدوتيت جزئياً.' },
        { code: '2', termAr: 'بناء ليتوسفير محيطي جديد', roleAr: 'تبرد الماغما البازلتية فتتباعد الصفيحتان وتتشكّل أشرطة مغناطيسية متناظرة.' },
      ],
      captainHookDarija: 'تذكّر الفرق الذهبي: في الظهرة البيريدوتيت ينصهر بسبب انخفاض الضغط (تباعد)!',
    },
    {
      id: 'va-d3-red-sea',
      chipLabelAr: '5. الرفت الإفريقي والبحر الأحمر',
      plate: SCIENTIFIC_PLATES.d3PlatesRedSeaRift,
      legendKeys: [
        { code: '1', termAr: 'الفوالق العادية والانهيار (الرفت)', roleAr: 'قوى التمدد تُرقّق القشرة القارية وتُشكّل خندقاً خسفياً.' },
        { code: '2', termAr: 'الانتقال من الرفت إلى المحيط', roleAr: 'البحر الأحمر يمثّل مرحلة محيط فتيّ بقشرة بازلتية جديدة.' },
      ],
      captainHookDarija: 'فوالق عادية = تمدد وتباعد (رفت/ظهرة) · فوالق عكسية وطيات = انضغاط وتصادم!',
    },
    {
      id: 'va-d3-wilson',
      chipLabelAr: '6. دورة الصفائح (5 مراحل)',
      plate: SCIENTIFIC_PLATES.d3PlatesWilson5,
      legendKeys: [
        { code: '1', termAr: 'التباعد والاتساع (مراحل 1–3)', roleAr: 'تصدّع قارة ← ولادة ظهرة ← تشكّل محيط واسع.' },
        { code: '2', termAr: 'الغوص والتصادم (مراحل 4–5)', roleAr: 'زيادة كثافة الليتوسفير المحيطي القديم تؤدي لغوصه ثم تصادم القارتين.' },
      ],
      captainHookDarija: 'المحيطات تولد وتكبر وتغوص وتنغلق في دورة متكاملة (دورة ويلسون)!',
    },
  ],
  'd3-earth': [
    {
      id: 'va-d3-earth-layers',
      chipLabelAr: '1. طبقات الأرض والأعماق (ص 276)',
      plate: SCIENTIFIC_PLATES.d3EarthLayers,
      linkedGraphId: 'seismic_ps_gutenberg',
      linkedGraphTitleAr: 'منحنى سرعة الموجات P و S (غوتنبرغ 2900 كم)',
      legendKeys: [
        { code: '1', termAr: 'موهو (30 كم) و LVZ (120 كم)', roleAr: 'الأستينوسفير صلب مرن/لدن (تمر فيه الموجات S ببطء — ليس سائلاً!).' },
        { code: '2', termAr: 'غوتنبرغ (2900 كم)', roleAr: 'تراجع P واختفاء كلي للموجات S ← النواة الخارجية سائلة (حديد ونيكل).' },
        { code: '3', termAr: 'ليمان (5100 ← 6375 كم)', roleAr: 'ارتفاع سرعة P مجدداً ← النواة الداخلية (البذرة) صلبة.' },
      ],
      captainHookDarija: 'احفظها كـ كود سري: S تختفي عند 2900 كم فقط = النواة الخارجية وحدها السائلة!',
    },
    {
      id: 'va-d3-convection',
      chipLabelAr: '2. تيارات الحمل وريشة الوشاح 3D',
      plate: SCIENTIFIC_PLATES.d3EarthConvection3d,
      legendKeys: [
        { code: '1', termAr: 'تيارات الحمل الصاعدة (الحيد وريشة الوشاح)', roleAr: 'تنقل الحرارة من الأعماق فتسبب التباعد وبناء القشرة المحيطية.' },
        { code: '2', termAr: 'تيارات الحمل الهابطة (الغوص)', roleAr: 'ينغرز الليتوسفير المحيطي البارد الكثيف في الوشاح محرّراً الماء H₂O.' },
      ],
      captainHookDarija: 'الطاقة الحرارية الداخلية للكرة الأرضية هي المحرك الرئيسي لتيارات الحمل وحركية الصفائح!',
    },
    {
      id: 'va-d3-peridotite-pt',
      chipLabelAr: '3. منحنى انصهار البيريدوتيت (P-T)',
      plate: SCIENTIFIC_PLATES.d3EarthPeridotitePT,
      legendKeys: [
        { code: '1', termAr: 'منحنى الصوليدوس (S) والليكيدوس (L)', roleAr: 'بين S و L يكون الصخر في حالة انصهار جزئي (صلب + سائل ماغماتي).' },
        { code: '2', termAr: 'تأثير الضغط والحرارة', roleAr: 'انخفاض الضغط السريع تحت الظهرة يدخل البيريدوتيت مجال الانصهار الجزئي.' },
      ],
      captainHookDarija: 'اقرأ المخطط دايما بتحديد موقع المنحنى الجيوحراري بالنسبة للصوليدوس (S)!',
    },
    {
      id: 'va-d3-partial-melting',
      chipLabelAr: '4. تشكل البازلت بالانصهار الجزئي',
      plate: SCIENTIFIC_PLATES.d3EarthPartialMelting,
      legendKeys: [
        { code: '1', termAr: 'انصهار جزئي للبيريدوتيت (الحالة 2)', roleAr: 'يذوب جزء من المعادن مشكّلاً سائلاً ماغماتياً أخف كثافة يصعد للأعلى.' },
        { code: '2', termAr: 'تبريد سريع على السطح (الحالة 3)', roleAr: 'يعطي صخر البازلت ببنية ميكروليتية (زجاج + بلورات صغيرة).' },
      ],
      captainHookDarija: 'التبريد البطيء في العمق = غابرو (بنية حبيبية) · التبريد السريع على السطح = بازلت (ميكروليتية)!',
    },
  ],
  'd3-struct': [
    {
      id: 'va-d3-subduction-water',
      chipLabelAr: '1. مسار الماء H₂O في الغوص (و12)',
      plate: SCIENTIFIC_PLATES.d3StructSubductionWater,
      linkedGraphId: 'benioff_subduction',
      linkedGraphTitleAr: 'مسار التحوّل HP/BT وتحرير الماء H₂O',
      legendKeys: [
        { code: '1', termAr: 'تحرير الماء H₂O من الصفيحة الغائصة', roleAr: 'تفاعلات التحوّل (شيست أخضر ← أزرق ← إكلوجيت) تطرح الماء نحو البرنس الطافي.' },
        { code: '2', termAr: 'الماغما الأنديزيتية والغرانوديوريت', roleAr: 'إماهة بيريدوتيت الصفيحة الطافية تسبّب انصهاره الجزئي وصعود الماغما.' },
      ],
      captainHookDarija: 'في الغوص، الماء H₂O هو المفتاح السحري اللي يخلي البيريدوتيت ينصهر جزئياً!',
    },
    {
      id: 'va-d3-hydrated-solidus',
      chipLabelAr: '2. صوليدوس مميه مقابل جاف (و10)',
      plate: SCIENTIFIC_PLATES.d3StructHydratedPeridotite,
      legendKeys: [
        { code: '1', termAr: 'البيريدوتيت الجاف (ب)', roleAr: 'لا يتقاطع الجيوحراري مع الصوليدوس ← يبقى البيريدوتيت صلباً تماماً.' },
        { code: '2', termAr: 'البيريدوتيت المميه (أ)', roleAr: 'يخفض الماء درجة الانصهار فيتقاطع الجيوحراري مع الصوليدوس ← انصهار جزئي!' },
      ],
      captainHookDarija: 'المقارنة بين الشكلين (أ) و (ب) تطيح ديما في استدلال الباك لإثبات دور الماء في ماغماتية الغوص!',
    },
    {
      id: 'va-d3-metamorphic-pt',
      chipLabelAr: '3. سحنات التحوّل HP/BT (و16)',
      plate: SCIENTIFIC_PLATES.d3StructMetamorphicPT,
      legendKeys: [
        { code: '1', termAr: 'الشست الأخضر ← الشست الأزرق', roleAr: 'ارتفاع الضغط يظهر معدن الغلوكوفان المميز للغوص (ضغط عالٍ / حرارة منخفضة).' },
        { code: '2', termAr: 'سحنة الإكلوجيت (غرونا + جاديت)', roleAr: 'أقصى عمق للغوص بتحرير كامل للماء H₂O من المعادن المميهة.' },
      ],
      captainHookDarija: 'سلسلة الغوص الذهبية: غابرو ← شيست أخضر ← شيست أزرق (غلوكوفان) ← إكلوجيت (غرونا + جاديت)!',
    },
    {
      id: 'va-d3-metamorphic-micro',
      chipLabelAr: '4. المجهر المستقطب للمعادن المؤشّرة',
      plate: SCIENTIFIC_PLATES.d3StructMetamorphicMicro,
      legendKeys: [
        { code: '1', termAr: 'الغلوكوفان (Gl) في الشست الأزرق', roleAr: 'معدن أزرق مؤشّر على ضغط مرتفع وحرارة منخفضة (HP/BT).' },
        { code: '2', termAr: 'الغرونا (Gr) والجاديت (Jd) في الإكلوجيت', roleAr: 'معادن جافة تثبت خروج الماء H₂O من الصفيحة الغائصة.' },
      ],
      captainHookDarija: 'غير تقرا في الشريحة المجهرية «غلوكوفان» ولا «غرونا + جاديت» = تحول HP/BT = منطقة غوص!',
    },
    {
      id: 'va-d3-ophiolite-cols',
      chipLabelAr: '5. أعمدة الأوفيوليت (عمان/تاكسنة)',
      plate: SCIENTIFIC_PLATES.d3StructOphioliteColumns,
      legendKeys: [
        { code: '1', termAr: 'التتابع الأوفيوليتي الكامل', roleAr: 'رواسب محيطية + بازلت وسادي + مركب عروقي + غابرو + موهو + بيريدوتيت.' },
        { code: '2', termAr: 'أوفيوليت تاكسنة (الجزائر)', roleAr: 'مطابقة عمود تاكسنة لليتوسفير المحيطي تثبت وجود محيط قديم انغلق في شمال الجزائر.' },
      ],
      captainHookDarija: 'الأوفيوليت = قطعة من قاع محيط قديم طلعت فوق الجبل بفضل التصادم القاري!',
    },
    {
      id: 'va-d3-ophiolite-stages',
      chipLabelAr: '6. مراحل طفو الأوفيوليت',
      plate: SCIENTIFIC_PLATES.d3StructOphioliteEmplacement,
      legendKeys: [
        { code: '1', termAr: 'تباعد ← تضاغط ← انغلاق المحيط', roleAr: 'تتحول الحافة الهادئة لقوى انضغاط ترفع جزءاً من الليتوسفير المحيطي.' },
        { code: '2', termAr: 'المعقّد الأفيوليتي المحصور', roleAr: 'يُحصر بين القارتين المتصادمتين كخط التحام (منطقة الالتحام).' },
      ],
      captainHookDarija: 'أوفيوليت في سلسلة جبلية = دليل قاطع على انغلاق محيط قديم وتصادم قارتين!',
    },
    {
      id: 'va-d3-kabylie-texenna',
      chipLabelAr: '7. خريطة القبائل ومكشف تاكسنة',
      plate: SCIENTIFIC_PLATES.d3StructKabylieMap,
      legendKeys: [
        { code: '1', termAr: 'القبائل الصغرى (جيجل – القل – تاكسنة)', roleAr: 'وجود صخور الأفيوليت في واد جن جن والفليش في تاكسنة.' },
        { code: '2', termAr: 'الشاهد الجيولوجي الجزائري', roleAr: 'يثبت تصادم كتلة الألبوران (القبائل) مع الصفيحة الإفريقية.' },
      ],
      captainHookDarija: 'تاكسنة وواد جن جن هما المثال الجزائري الرسمي في الباك للأوفيوليت والسلسلة المغاربية!',
    },
    {
      id: 'va-d3-maghrebides',
      chipLabelAr: '8. مقطع السلسلة المغاربية والتصادم',
      plate: SCIENTIFIC_PLATES.d3StructMaghrebidesCross,
      legendKeys: [
        { code: '1', termAr: 'المجال الداخلي والخارجي والتراكبات', roleAr: 'زحف القاعدة القبائلية والفليش فوق المجال التلي الخارجي بفعل الانضغاط.' },
        { code: '2', termAr: 'التشوهات التكتونية (فوالق عكسية وطيات)', roleAr: 'تؤدي إلى تقصير وتضخم سمك القشرة القارية وتشكّل السلاسل الجبلية.' },
      ],
      captainHookDarija: 'قوى الانضغاط = طيات + فوالق عكسية + تراكبات + صخور تحول عالي (غنايس وميغماتيت)!',
    },
    {
      id: 'va-d3-migmatite',
      chipLabelAr: '9. الغنايس والميغماتيت (التصادم)',
      plate: SCIENTIFIC_PLATES.d3StructMigmatiteGneiss,
      legendKeys: [
        { code: '1', termAr: 'الغنايس المطوي والميغماتيت', roleAr: 'صخور تحول عالي الضغط والحرارة (HT/HP) تصل لبداية الانصهار الجزئي للقشرة.' },
        { code: '2', termAr: 'الدلالة التكتونية', roleAr: 'شواهد على التضخم القشري العميق داخل سلاسل التصادم القاري.' },
      ],
      captainHookDarija: 'الميغماتيت (طبقات فاتحة وداكنة) = بداية انصهار القشرة القارية العميقة في سلاسل التصادم!',
    },
  ],
};

export function getVisualAideConcepts(chapterId: ProgramChapterId): VisualAideConcept[] {
  return VISUAL_AIDE_CONCEPTS[chapterId] ?? [];
}

/* ============================================================================
 * MANHADJIYA (المنهجية) DOCUMENT PLATE RESOLVERS
 * Matches Step 1 (فهم) consignes & Step 3 (تقييم) evaluator presets to real BAC plates
 * ========================================================================== */
export interface PlateBundle {
  plate: PlateImageSpec;
  extraPlates: PlateImageSpec[];
}

const MANHADJIYA_PRESET_PLATES: Record<string, PlateBundle> = {
  eval_sarin: {
    plate: SCIENTIFIC_PLATES.u5SynapseOfficial,
    extraPlates: [SCIENTIFIC_PLATES.u5LigandIonChannels],
  },
  eval_analyse_resp: {
    plate: SCIENTIFIC_PLATES.d2RespVsFermYield,
    extraPlates: [
      SCIENTIFIC_PLATES.d2RespExaoPyruvate,
      SCIENTIFIC_PLATES.d2RespCellEnergy,
    ],
  },
  eval_rifa_text: {
    plate: SCIENTIFIC_PLATES.u1AmanitinCurve,
    extraPlates: [
      SCIENTIFIC_PLATES.u1TranscriptionBubble,
      SCIENTIFIC_PLATES.u1TranslationStages,
      SCIENTIFIC_PLATES.u1ProteinSynthesisUnified,
    ],
  },
  eval_photo_calvin: {
    plate: SCIENTIFIC_PLATES.d2PhotoCalvinCurves,
    extraPlates: [
      SCIENTIFIC_PLATES.d2PhotoCalvinCycle,
      SCIENTIFIC_PLATES.d2PhotoOverview,
    ],
  },
  eval_earth_ps: {
    plate: SCIENTIFIC_PLATES.d3EarthLayers,
    extraPlates: [
      SCIENTIFIC_PLATES.d3EarthConvection3d,
      SCIENTIFIC_PLATES.d3StructSubductionWater,
    ],
  },
  eval_silver_ricine: {
    plate: SCIENTIFIC_PLATES.u1TranslationStages,
    extraPlates: [SCIENTIFIC_PLATES.u1ProteinSynthesisUnified],
  },
  eval_silver_amylase_trp58: {
    plate: SCIENTIFIC_PLATES.u3EnzymeSite,
    extraPlates: [SCIENTIFIC_PLATES.u3EnzymeSucrose],
  },
  eval_silver_ddt_validate: {
    plate: SCIENTIFIC_PLATES.u5SynapseOfficial,
    extraPlates: [SCIENTIFIC_PLATES.u5LigandIonChannels],
  },
  eval_silver_oligomycine: {
    plate: SCIENTIFIC_PLATES.d2RespOxidativePhos,
    extraPlates: [SCIENTIFIC_PLATES.d2RespVsFermYield],
  },
  eval_paper_schema_part3: {
    plate: SCIENTIFIC_PLATES.u5SynapseOfficial,
    extraPlates: [SCIENTIFIC_PLATES.u5LigandIonChannels],
  },
};

export function getManhadjiyaPresetPlate(presetId: string): PlateBundle {
  return (
    MANHADJIYA_PRESET_PLATES[presetId] ?? {
      plate: SCIENTIFIC_PLATES.d2PhotoCalvinCurves,
      extraPlates: [SCIENTIFIC_PLATES.d3StructSubductionWater],
    }
  );
}

export function getManhadjiyaConsignePlate(consigneText: string): PlateBundle {
  const t = consigneText.toLowerCase();
  if (
    t.includes('كالفن') ||
    t.includes('التركيب الضوئي') ||
    t.includes('الصانعة') ||
    t.includes('هيل') ||
    t.includes('apg') ||
    t.includes('rudp') ||
    t.includes('تيلاكويد')
  ) {
    return {
      plate: SCIENTIFIC_PLATES.d2PhotoCalvinCurves,
      extraPlates: [
        SCIENTIFIC_PLATES.d2PhotoHillReaction,
        SCIENTIFIC_PLATES.d2PhotoJagendorf,
      ],
    };
  }
  if (
    t.includes('التنفس') ||
    t.includes('التخمر') ||
    t.includes('الميتوكوندري') ||
    t.includes('كريبس') ||
    t.includes('الخميرة') ||
    t.includes('البيروفيك')
  ) {
    return {
      plate: SCIENTIFIC_PLATES.d2RespVsFermYield,
      extraPlates: [
        SCIENTIFIC_PLATES.d2RespExaoPyruvate,
        SCIENTIFIC_PLATES.d2RespOxidativePhos,
      ],
    };
  }
  if (
    t.includes('غوص') ||
    t.includes('أوفيوليت') ||
    t.includes('أفيوليت') ||
    t.includes('بينيوف') ||
    t.includes('بيريدوتيت') ||
    t.includes('جيولوج') ||
    t.includes('زلازل') ||
    t.includes('غوتنبرغ')
  ) {
    return {
      plate: SCIENTIFIC_PLATES.d3StructSubductionWater,
      extraPlates: [
        SCIENTIFIC_PLATES.d3PlatesBenioff3d,
        SCIENTIFIC_PLATES.d3StructOphioliteColumns,
      ],
    };
  }
  if (
    t.includes('سارين') ||
    t.includes('مشبك') ||
    t.includes('تشنّج') ||
    t.includes('أستيل') ||
    t.includes('gaba') ||
    t.includes('عصب')
  ) {
    return {
      plate: SCIENTIFIC_PLATES.u5SynapseOfficial,
      extraPlates: [SCIENTIFIC_PLATES.u5LigandIonChannels],
    };
  }
  if (
    t.includes('إنزيم') ||
    t.includes('انزيم') ||
    t.includes('الركيزة') ||
    t.includes('الموقع الفعال') ||
    t.includes('مثبط') ||
    t.includes('أميلاز')
  ) {
    return {
      plate: SCIENTIFIC_PLATES.u3InducedFit3d,
      extraPlates: [
        SCIENTIFIC_PLATES.u3EnzymeTempExao,
        SCIENTIFIC_PLATES.u3EnzymePhExao,
        SCIENTIFIC_PLATES.u3EnzymeSite,
      ],
    };
  }
  if (
    t.includes('مناع') ||
    t.includes('أجسام مضادة') ||
    t.includes('cmh') ||
    t.includes('hla') ||
    t.includes('أوشترلوني') ||
    t.includes('بلعمة') ||
    t.includes('طعم') ||
    t.includes('زمر') ||
    t.includes('vih') ||
    t.includes('lt4') ||
    t.includes('ltc')
  ) {
    return {
      plate: SCIENTIFIC_PLATES.u4ImmunityCells,
      extraPlates: [
        SCIENTIFIC_PLATES.u4CmhHlaComparison,
        SCIENTIFIC_PLATES.u4AntibodyStructure3d,
        SCIENTIFIC_PLATES.u4ImmuneAttack,
        SCIENTIFIC_PLATES.u4VihStructure,
      ],
    };
  }
  if (
    t.includes('بنية') ||
    t.includes('هجرة') ||
    t.includes('phi') ||
    t.includes('أنفينسن') ||
    t.includes('منجلي') ||
    t.includes('بريون') ||
    t.includes('حمض أميني') ||
    t.includes('أحماض أمينية')
  ) {
    return {
      plate: SCIENTIFIC_PLATES.u2TertiaryBonds,
      extraPlates: [
        SCIENTIFIC_PLATES.u2ElectrophoresisDevice,
        SCIENTIFIC_PLATES.u2AnfinsenFolding,
        SCIENTIFIC_PLATES.u2FourLevelsChart,
      ],
    };
  }
  if (
    t.includes('استنساخ') ||
    t.includes('ترجمة') ||
    t.includes('أمانيتين') ||
    t.includes('ريفاميسين') ||
    t.includes('بوليزوم') ||
    t.includes('ريبوزوم') ||
    t.includes('إنترون') ||
    t.includes('arn')
  ) {
    return {
      plate: SCIENTIFIC_PLATES.u1TranscriptionBubble,
      extraPlates: [
        SCIENTIFIC_PLATES.u1AmanitinCurve,
        SCIENTIFIC_PLATES.u1TranslationStages,
        SCIENTIFIC_PLATES.u1GeneSplicing,
      ],
    };
  }
  return {
    plate: SCIENTIFIC_PLATES.u1ProteinSynthesisUnified,
    extraPlates: [
      SCIENTIFIC_PLATES.u1TranscriptionBubble,
      SCIENTIFIC_PLATES.d2PhotoCalvinCurves,
      SCIENTIFIC_PLATES.d3StructSubductionWater,
    ],
  };
}

/* ============================================================================
 * TAALAM (تعلّم) ITEM-LEVEL VISUAL PLATE RESOLVER
 * Maps every Flashcard, 60s Quiz Question, and Spot-the-Bug item to its exact Arabic plate
 * ========================================================================== */
const TAALAM_ITEM_PLATE_MAP: Record<string, PlateBundle> = {
  // Unit 1 — Protein Synthesis (exact 1-to-1 textbook plate match!)
  fc_u1_1: {
    plate: SCIENTIFIC_PLATES.u1TranscriptionBubble,
    extraPlates: [SCIENTIFIC_PLATES.u1MultiTranscription, SCIENTIFIC_PLATES.u1AdnVsArn],
  },
  fc_u1_2: {
    plate: SCIENTIFIC_PLATES.u1ArntGuide,
    extraPlates: [SCIENTIFIC_PLATES.u1AminoActivation, SCIENTIFIC_PLATES.u1RibosomeStructure],
  },
  fc_u1_3: {
    plate: SCIENTIFIC_PLATES.u1AmanitinCurve,
    extraPlates: [SCIENTIFIC_PLATES.u1TranscriptionBubble, SCIENTIFIC_PLATES.u1ProteinSynthesisUnified],
  },
  q_u1_1: {
    plate: SCIENTIFIC_PLATES.u1TranscriptionDetail,
    extraPlates: [SCIENTIFIC_PLATES.u1NucleicModern, SCIENTIFIC_PLATES.u1AdnVsArn],
  },
  q_u1_2: {
    plate: SCIENTIFIC_PLATES.u1Polysome,
    extraPlates: [SCIENTIFIC_PLATES.u1RibosomeCentrifuge],
  },
  q_u1_3: {
    plate: SCIENTIFIC_PLATES.u1GeneticCode,
    extraPlates: [SCIENTIFIC_PLATES.u1TranslationStages, SCIENTIFIC_PLATES.u1NirenbergPolyU],
  },
  bug_u1_1: {
    plate: SCIENTIFIC_PLATES.u1ProkVsEukTranslation,
    extraPlates: [SCIENTIFIC_PLATES.u1NucleusToCyto, SCIENTIFIC_PLATES.u1AnimalCell],
  },
  bug_u1_2: {
    plate: SCIENTIFIC_PLATES.u1TranscriptionDetail,
    extraPlates: [SCIENTIFIC_PLATES.u1AdnVsArn, SCIENTIFIC_PLATES.u1GeneSplicing],
  },

  // Unit 2 — Protein Structure & Function
  fc_u2_1: {
    plate: SCIENTIFIC_PLATES.u2TertiaryBonds,
    extraPlates: [SCIENTIFIC_PLATES.u2FourLevelsChart, SCIENTIFIC_PLATES.u2AnfinsenFolding],
  },
  fc_u2_2: {
    plate: SCIENTIFIC_PLATES.u2ElectrophoresisDevice,
    extraPlates: [SCIENTIFIC_PLATES.u2ElectrophoresisAlaPh],
  },
  fc_u2_3: {
    plate: SCIENTIFIC_PLATES.u2QuaternaryComplex,
    extraPlates: [SCIENTIFIC_PLATES.u2FourLevelsChart, SCIENTIFIC_PLATES.u2ProteinGallery],
  },
  q_u2_1: {
    plate: SCIENTIFIC_PLATES.u2ElectrophoresisAlaPh,
    extraPlates: [SCIENTIFIC_PLATES.u2ElectrophoresisDevice],
  },
  q_u2_2: {
    plate: SCIENTIFIC_PLATES.u2TertiaryBonds,
    extraPlates: [SCIENTIFIC_PLATES.u2SecondaryAlphaBeta],
  },
  q_u2_3: {
    plate: SCIENTIFIC_PLATES.u2SickleCellHemoglobin,
    extraPlates: [SCIENTIFIC_PLATES.u2ProteinPrion3d, SCIENTIFIC_PLATES.u2AnfinsenFolding],
  },
  bug_u2_1: {
    plate: SCIENTIFIC_PLATES.u2ElectrophoresisAlaPh,
    extraPlates: [SCIENTIFIC_PLATES.u2ElectrophoresisDevice],
  },
  bug_u2_2: {
    plate: SCIENTIFIC_PLATES.u2PeptideFormation,
    extraPlates: [SCIENTIFIC_PLATES.u2PrimaryStructure, SCIENTIFIC_PLATES.u2TertiaryBonds],
  },

  // Unit 3 — Enzymes (exact EXAO Temperature, pH, Induced Fit & Catalytic Cycle plates!)
  fc_u3_1: {
    plate: SCIENTIFIC_PLATES.u3EnzymeTempExao,
    extraPlates: [SCIENTIFIC_PLATES.u3InducedFit3d, SCIENTIFIC_PLATES.u3EnzymeSucrose],
  },
  fc_u3_2: {
    plate: SCIENTIFIC_PLATES.u3EnzymeSite,
    extraPlates: [SCIENTIFIC_PLATES.u3FiveMechanisms, SCIENTIFIC_PLATES.u3InducedFit3d],
  },
  fc_u3_3: {
    plate: SCIENTIFIC_PLATES.u3EnzymePhExao,
    extraPlates: [SCIENTIFIC_PLATES.u3InducedFit3d],
  },
  q_u3_1: {
    plate: SCIENTIFIC_PLATES.u3EnzymeSucrose,
    extraPlates: [SCIENTIFIC_PLATES.u3InducedFit3d],
  },
  q_u3_2: {
    plate: SCIENTIFIC_PLATES.u3EnzymeTempExao,
    extraPlates: [SCIENTIFIC_PLATES.u3EnzymeSite],
  },
  q_u3_3: {
    plate: SCIENTIFIC_PLATES.u3EnzymeSite,
    extraPlates: [SCIENTIFIC_PLATES.u3InducedFit3d],
  },
  bug_u3_1: {
    plate: SCIENTIFIC_PLATES.u3EnzymeSucrose,
    extraPlates: [SCIENTIFIC_PLATES.u3FiveMechanisms],
  },
  bug_u3_2: {
    plate: SCIENTIFIC_PLATES.u3EnzymeTempExao,
    extraPlates: [SCIENTIFIC_PLATES.u3AmylaseStarch],
  },

  // Unit 4 — Immunology (CMH, IgG, Immune Complex, Phagocytosis, LT4/LTc, VIH!)
  fc_u4_1: {
    plate: SCIENTIFIC_PLATES.u4ImmunityCells,
    extraPlates: [SCIENTIFIC_PLATES.u4CmhHlaComparison, SCIENTIFIC_PLATES.u4ImmuneAttack],
  },
  fc_u4_2: {
    plate: SCIENTIFIC_PLATES.u4ImmuneAttack,
    extraPlates: [SCIENTIFIC_PLATES.u4ComplementCam, SCIENTIFIC_PLATES.u4CmhHlaComparison],
  },
  fc_u4_3: {
    plate: SCIENTIFIC_PLATES.u4ImmuneComplexPhago,
    extraPlates: [SCIENTIFIC_PLATES.u4ImmuneComplex3d, SCIENTIFIC_PLATES.u4AntibodyStructure3d],
  },
  q_u4_1: {
    plate: SCIENTIFIC_PLATES.u4AntibodyStructure3d,
    extraPlates: [SCIENTIFIC_PLATES.u4GammaGlobulins, SCIENTIFIC_PLATES.u4Ouchterlony],
  },
  q_u4_2: {
    plate: SCIENTIFIC_PLATES.u4CmhHlaComparison,
    extraPlates: [SCIENTIFIC_PLATES.u4CmhGenesChrom6, SCIENTIFIC_PLATES.u4GraftCmhTable],
  },
  q_u4_3: {
    plate: SCIENTIFIC_PLATES.u4VihStructure,
    extraPlates: [SCIENTIFIC_PLATES.u4ImmunityCells],
  },
  bug_u4_1: {
    plate: SCIENTIFIC_PLATES.u4ImmuneComplexPhago,
    extraPlates: [SCIENTIFIC_PLATES.u4PhagocytosisSteps, SCIENTIFIC_PLATES.u4ImmuneComplex3d],
  },
  bug_u4_2: {
    plate: SCIENTIFIC_PLATES.u4ImmuneAttack,
    extraPlates: [SCIENTIFIC_PLATES.u4ImmunityCells],
  },

  // Unit 5 — Neurobiology & Ion Channels
  fc_u5_1: {
    plate: SCIENTIFIC_PLATES.u5LigandIonChannels,
    extraPlates: [SCIENTIFIC_PLATES.u5SynapseOfficial],
  },
  fc_u5_2: {
    plate: SCIENTIFIC_PLATES.u5SynapseOfficial,
    extraPlates: [SCIENTIFIC_PLATES.u5LigandIonChannels],
  },
  fc_u5_3: {
    plate: SCIENTIFIC_PLATES.u5LigandIonChannels,
    extraPlates: [SCIENTIFIC_PLATES.u5SynapseOfficial],
  },
  q_u5_1: {
    plate: SCIENTIFIC_PLATES.u5LigandIonChannels,
    extraPlates: [SCIENTIFIC_PLATES.u5SynapseOfficial],
  },
  q_u5_2: {
    plate: SCIENTIFIC_PLATES.u5LigandIonChannels,
    extraPlates: [SCIENTIFIC_PLATES.u5SynapseOfficial],
  },
  q_u5_3: {
    plate: SCIENTIFIC_PLATES.u5SynapseOfficial,
    extraPlates: [SCIENTIFIC_PLATES.u5LigandIonChannels],
  },
  bug_u5_1: {
    plate: SCIENTIFIC_PLATES.u5SynapseOfficial,
    extraPlates: [SCIENTIFIC_PLATES.u5LigandIonChannels],
  },
  bug_u5_2: {
    plate: SCIENTIFIC_PLATES.u5LigandIonChannels,
    extraPlates: [SCIENTIFIC_PLATES.u5SynapseOfficial],
  },

  // Unit 6 — Photosynthesis & Cellular Respiration (exact 1-to-1 textbook plate match!)
  fc_u6_1: {
    plate: SCIENTIFIC_PLATES.d2PhotoThylakoidChain,
    extraPlates: [SCIENTIFIC_PLATES.d2PhotoChloroStructure, SCIENTIFIC_PLATES.d2PhotoPhotosystem],
  },
  fc_u6_2: {
    plate: SCIENTIFIC_PLATES.d2PhotoCalvinCurves,
    extraPlates: [SCIENTIFIC_PLATES.d2PhotoCalvinCycle, SCIENTIFIC_PLATES.d2PhotoOverview],
  },
  fc_u6_3: {
    plate: SCIENTIFIC_PLATES.d2RespOxidativePhos,
    extraPlates: [SCIENTIFIC_PLATES.d2RespMitoMembrane, SCIENTIFIC_PLATES.d2RespVsFermYield],
  },
  q_u6_1: {
    plate: SCIENTIFIC_PLATES.d2PhotoHillReaction,
    extraPlates: [SCIENTIFIC_PLATES.d2PhotoHillCurve],
  },
  q_u6_2: {
    plate: SCIENTIFIC_PLATES.d2PhotoJagendorf,
    extraPlates: [SCIENTIFIC_PLATES.d2PhotoThylakoidChain],
  },
  q_u6_3: {
    plate: SCIENTIFIC_PLATES.d2RespOxidativePhos,
    extraPlates: [SCIENTIFIC_PLATES.d2RespMitoStructure],
  },
  bug_u6_1: {
    plate: SCIENTIFIC_PLATES.d2PhotoHillCurve,
    extraPlates: [SCIENTIFIC_PLATES.d2PhotoHillReaction],
  },
  bug_u6_2: {
    plate: SCIENTIFIC_PLATES.d2PhotoOverview,
    extraPlates: [SCIENTIFIC_PLATES.d2PhotoCalvinCycle],
  },
};

const TAALAM_UNIT_DEFAULT_PLATES: Record<UnitId, PlateBundle> = {
  u1: {
    plate: SCIENTIFIC_PLATES.u1TranscriptionBubble,
    extraPlates: [
      SCIENTIFIC_PLATES.u1TranslationStages,
      SCIENTIFIC_PLATES.u1GeneSplicing,
      SCIENTIFIC_PLATES.u1ProteinSynthesisUnified,
    ],
  },
  u2: {
    plate: SCIENTIFIC_PLATES.u2FourLevelsChart,
    extraPlates: [
      SCIENTIFIC_PLATES.u2TertiaryBonds,
      SCIENTIFIC_PLATES.u2ElectrophoresisDevice,
      SCIENTIFIC_PLATES.u2ProteinPrion3d,
    ],
  },
  u3: {
    plate: SCIENTIFIC_PLATES.u3InducedFit3d,
    extraPlates: [
      SCIENTIFIC_PLATES.u3EnzymeTempExao,
      SCIENTIFIC_PLATES.u3EnzymePhExao,
      SCIENTIFIC_PLATES.u3EnzymeSucrose,
    ],
  },
  u4: {
    plate: SCIENTIFIC_PLATES.u4ImmunityCells,
    extraPlates: [
      SCIENTIFIC_PLATES.u4CmhHlaComparison,
      SCIENTIFIC_PLATES.u4AntibodyStructure3d,
      SCIENTIFIC_PLATES.u4VihStructure,
    ],
  },
  u5: {
    plate: SCIENTIFIC_PLATES.u5SynapseOfficial,
    extraPlates: [SCIENTIFIC_PLATES.u5LigandIonChannels],
  },
  u6: {
    plate: SCIENTIFIC_PLATES.d2PhotoOverview,
    extraPlates: [
      SCIENTIFIC_PLATES.d2PhotoJagendorf,
      SCIENTIFIC_PLATES.d2PhotoCalvinCurves,
      SCIENTIFIC_PLATES.d2RespVsFermYield,
      SCIENTIFIC_PLATES.d2RespOxidativePhos,
    ],
  },
};

export function getTaalamItemPlate(itemId: string, unitId: UnitId): PlateBundle {
  return TAALAM_ITEM_PLATE_MAP[itemId] ?? TAALAM_UNIT_DEFAULT_PLATES[unitId];
}
