// src/lib/manhadjiyaP2Visuals.ts
// Pure decoupled scientific visual registry for Manhadjiya Lot P2 guides & protocols:
// - All 3 Schema / Diagram Craft Guides (ManhadjiyaBooksTreasurePanel Tab 'schemas')
// - All 14 BAC Lab Techniques (ManhadjiyaBooksTreasurePanel Tab 'labs')
// - All 5 Document Analysis Protocols (MethodoMasteryVaultPanel Tab 'documents')
// - All 5 Exercise 1 Point-Saving Crafts (MethodoMasteryVaultPanel Tab 'ex1')
// - All 9 Experimental Techniques Atlas items (MethodoMasteryVaultPanel Tab 'techniques')

import {
  resolveVisualSpec,
  type P0ExerciseVisualSpec,
  type ResolvedP0VisualBundle,
} from './manhadjiyaP0Visuals';

/* ============================================================================
 * 1. SCHEMA & DIAGRAM CRAFT GUIDES (ALL 3 GUIDES)
 * ========================================================================== */
export const SCHEMA_CRAFT_VISUAL_MAP: Record<string, P0ExerciseVisualSpec> = {
  'schema-functional': {
    id: 'schema-functional',
    figureLabelAr: 'نموذج رسمي · الرسم التخطيطي الوظيفي (النقل المشبكي على مستوى اللوحة المحركة)',
    titleAr: 'شروط الرسم الوظيفي: بنية تشريحية مبسّطة + أسهم ديناميكية + بيانات مرقّمة + عنوان دقيق',
    captionAr: 'لاحظ كيف يجمع الرسم الوظيفي بين البنية (حويصلات، شق مشبكي، مستقبلات) والحركة (أسهم دخول Ca²⁺ و Na⁺).',
    drillGraphId: 'sarin_synapse',
    plateIds: ['u5-synapse-official', 'u5-ligand-ion-channels'],
  },
  'schema-explanatory': {
    id: 'schema-explanatory',
    figureLabelAr: 'نموذج رسمي · الرسم التخطيطي التفسيري (التعبير المورثي وموقع تأثير المثبّط)',
    titleAr: 'توضيح الآلية الجزيئية خطوة بخطوة: استنساخ ← ترجمة ← موقع الكبح بالسم أو المضاد',
    captionAr: 'الرسم التفسيري يُبرز العلاقة السببية للآلية (لماذا توقف تركيب البروتين؟) مع إبراز نقطة الإعاقة بوضوح.',
    customGraphId: 'ricin_mrna_protein',
    plateIds: ['u1-protein-synthesis-unified', 'u1-ribosome-structure'],
  },
  'schema-synthesis-block': {
    id: 'schema-synthesis-block',
    figureLabelAr: 'نموذج رسمي · المخطط التحصيلي (الكتل والأسهم السببية في الجزء الثالث)',
    titleAr: 'بناء مخطط الكتل والأسهم: إطارات مفاهيمية مرتّبة + أسهم معنونة + خلاصة شاملة',
    captionAr: 'في المخطط التحصيلي نستبدل الرسوم التشريحية بإطارات مفاهيمية موجزة تربطها أسهم سببية واضحة وعنوان جامع.',
    customGraphId: 'pkd_phenotype_cascade',
    plateIds: ['u4-official-summary-schema', 'u5-synapse-official'],
  },
};

/* ============================================================================
 * 2. BAC LAB TECHNIQUES CATALOG (ALL 14 TECHNIQUES)
 * ========================================================================== */
export const LAB_TECHNIQUES_VISUAL_MAP: Record<string, P0ExerciseVisualSpec> = {
  'tech-electrophoresis': {
    id: 'tech-electrophoresis',
    figureLabelAr: 'وثيقة تقنية · جهاز وشريط الهجرة الكهربائية',
    titleAr: 'فصل الأحماض الأمينية والبروتينات حسب الشحنة الكهربائية ومقارنة pH مع pHi',
    captionAr: 'قارن موضع البقع بالنسبة لخط الانطلاق والقطبين (+) و (−).',
    drillGraphId: 'phi_electrophoresis',
    plateIds: ['u2-electrophoresis-device', 'u2-electrophoresis-ala-ph'],
  },
  'tech-centrifugation': {
    id: 'tech-centrifugation',
    figureLabelAr: 'وثيقة تقنية · الطرد المركزي ومعامل الترسيب S',
    titleAr: 'فصل العضيات والجزيئات (الريبوزومات وتحت الوحدات و ARNm) حسب الكثافة',
    captionAr: 'تُحدّد قمم الامتصاص وتوزع الإشعاع حجم البوليزوم وتحت الوحدات الريبوزومية.',
    plateIds: ['u1-ribosome-centrifuge', 'u1-polysome'],
  },
  'tech-chromatography': {
    id: 'tech-chromatography',
    figureLabelAr: 'وثيقة تقنية · التسجيل اللوني (الكروماتوغرافيا)',
    titleAr: 'فصل الصبغات اليخضورية والمركبات الوسيطية لحلقة كالفن على ورق الكروماتوغرافيا',
    captionAr: 'تُقارن البقع الملوّنة أو المشعة (APG، RuBP، سكريات) لتحديد تسلسل التفاعلات.',
    plateIds: ['d2-photo-spectrum', 'd2-photo-calvin-apparatus'],
  },
  'tech-autoradiography': {
    id: 'tech-autoradiography',
    figureLabelAr: 'وثيقة تقنية · التصوير الإشعاعي الذاتي (الوسم باليوريدين/الأحماض الأمينية المشعة)',
    titleAr: 'تتبّع مسار الجزيئات المركّبة حديثاً (النواة ← الهيولى ← جهاز غولجي ← الإطراح)',
    captionAr: 'انتقال البقع السوداء مع الزمن يثبت مقر التركيب ومسار النقل الخلوي.',
    customGraphId: 'pulse_chase_bars',
    plateIds: ['u1-autoradio-path', 'u1-autoradio-curve'],
  },
  'tech-radioisotopes': {
    id: 'tech-radioisotopes',
    figureLabelAr: 'وثيقة تقنية · الوسم بالنظائر المشعة والثقيلة (¹⁸O · ¹⁴C · ³H)',
    titleAr: 'تحديد مصدر O₂ المنطلق ومسار تثبيت ¹⁴CO₂ في المركبات العضوية',
    captionAr: 'وجود النظير الثقيل أو المشع في الناتج يثبت مصدر الذرة بدقة قطعية.',
    plateIds: ['d2-photo-calvin-curves', 'u1-nucleus-to-cyto'],
  },
  'tech-immunofluorescence': {
    id: 'tech-immunofluorescence',
    figureLabelAr: 'وثيقة تقنية · الفلورة المناعية (أضداد مفلورة)',
    titleAr: 'تحديد موضع البروتينات الغشائية (HLA، مستقبلات) وحركية الغشاء الهيولي',
    captionAr: 'ظهور التفلور أو اختفاؤه يثبت وجود أو غياب البروتين المستهدف على السطح الخلوي.',
    plateIds: ['u4-immuno-labeling', 'u4-cell-fusion-fluidity'],
  },
  'tech-ouchterlony': {
    id: 'tech-ouchterlony',
    figureLabelAr: 'وثيقة تقنية · اختبار الانتشار المناعي (أوشترلوني)',
    titleAr: 'تشكّل أقواس الترسيب بين حفر المستضدات والمصل لإثبات نوعية الأجسام المضادة',
    captionAr: 'ظهور قوس الترسيب يدل على تشكل معقد مناعي نوعي بين الجسم المضاد والمستضد الموافق.',
    customGraphId: 'ouchterlony_tetanus',
    plateIds: ['u4-ouchterlony', 'u4-agglutination-vs-precip'],
  },
  'tech-elisa-western': {
    id: 'tech-elisa-western',
    figureLabelAr: 'وثيقة تقنية · اختبار ELISA وتقنية Western Blot',
    titleAr: 'الكشف النوعي عن الأجسام المضادة أو البروتينات الفيروسية بتشكّل معقد مناعي',
    captionAr: 'التلوّن الإيجابي أو ظهور شريط البروتين يثبت الإصابة (مصل موجب) أو وجود البروتين.',
    plateIds: ['u4-immune-complex-3d', 'u4-antibody-structure-3d'],
  },
  'tech-patch-clamp': {
    id: 'tech-patch-clamp',
    figureLabelAr: 'وثيقة تقنية · تقنية حصر قطعة الغشاء (Patch-Clamp)',
    titleAr: 'قياس التيارات الأيونية المارة عبر قناة غشائية مفردة (Na⁺، K⁺، Cl⁻)',
    captionAr: 'تسمح بتحديد اتجاه التدفق الأيوني ومدة انفتاح القناة وتأثير السموم عليها بدقة.',
    customGraphId: 'scorpion_patch_clamp',
    plateIds: ['u5-ligand-ion-channels'],
  },
  'tech-oscilloscope': {
    id: 'tech-oscilloscope',
    figureLabelAr: 'وثيقة تقنية · راسم الاهتزاز المهبطي (الأوسيلوسكوب)',
    titleAr: 'تسجيل كمون الراحة، كمون العمل، وكمونات PPSE/PPSI بعد المشبكية',
    captionAr: 'قارن السعة (mV) وتواتر كمونات العمل بين الشاهد والحالة التجريبية.',
    customGraphId: 'ttx_oscilloscope',
    plateIds: ['u5-synapse-official'],
  },
  'tech-anagene': {
    id: 'tech-anagene',
    figureLabelAr: 'وثيقة تقنية · برنامج المقارنة الوراثية Anagène',
    titleAr: 'مقارنة تتابع النيكليوتيدات بين الأليل العادي والطافر لتحديد نوع وموضع الطفرة',
    captionAr: 'كل اختلاف في الحرف يبرز طفرة استبدال، بينما الفراغ أو الإزاحة يبرز حذفاً أو إضافة.',
    plateIds: ['u1-anagene-sequence', 'u1-genetic-code'],
  },
  'tech-rastop': {
    id: 'tech-rastop',
    figureLabelAr: 'وثيقة تقنية · برنامج النمذجة ثلاثية الأبعاد RasTop',
    titleAr: 'إظهار البنية الفراغية للبروتين، الموقع الفعال، والروابط المثبّتة للانطواء',
    captionAr: 'يوضّح التكامل البنيوي (التكامل المحفّز) بين الموقع الفعال والركيزة أو المثبط.',
    plateIds: ['u2-protein-3d', 'u3-induced-fit-3d'],
  },
  'tech-biuret-xantho': {
    id: 'tech-biuret-xantho',
    figureLabelAr: 'وثيقة تقنية · الكواشف اللونية للبروتينات (بيوري والأصفر الآزوتي)',
    titleAr: 'الكشف عن الروابط الببتيدية (لون بنفسجي) والأحماض الأمينية العطرية (أصفر)',
    captionAr: 'تؤكد النتيجة الإيجابية الطبيعة البروتينية للجزيئة أو ناتج الإماهة الجزئية.',
    plateIds: ['u2-peptide-formation', 'u2-amino-acid-formula'],
  },
  'tech-exao-clark': {
    id: 'tech-exao-clark',
    figureLabelAr: 'وثيقة تقنية · التجريب المدعّم بالحاسوب (ExAO ومسبار كلارك لـ O₂)',
    titleAr: 'متابعة التغير اللحظي لتركيز O₂ أو CO₂ في التفاعلات الإنزيمية والتركيب الضوئي والتنفس',
    captionAr: 'اقرأ التغيرات المباشرة فور حقن المادة أو تغيير الإضاءة على محور الزمن.',
    drillGraphId: 'hill_o2',
    plateIds: ['d2-photo-hill-curve', 'd2-resp-exao-pyruvate'],
  },
};

/* ============================================================================
 * 3. DOCUMENT ANALYSIS PROTOCOLS (ALL 5 PROTOCOLS IN MASTERY VAULT)
 * ========================================================================== */
export const DOC_PROTOCOLS_VISUAL_MAP: Record<string, P0ExerciseVisualSpec> = {
  doc_curve: {
    id: 'doc_curve',
    figureLabelAr: 'نموذج الصنف 01 · تحليل منحنى بياني بدلالة متغيّر (الريفامبيسين)',
    titleAr: 'مثال تطبيقي: تعريف المحورين ← تقسيم المجالات بالأرقام ← استنتاج مجرّد',
    captionAr: 'استعمل هذا المنحنى كمرجع بصري لتطبيق خطوات تحليل المنحنيات دون الخلط مع التفسير.',
    customGraphId: 'rifampicin_u_curve',
    plateIds: ['u1-amanitin-curve'],
  },
  doc_experiment: {
    id: 'doc_experiment',
    figureLabelAr: 'نموذج الصنف 02 · استغلال تجربة مخبرية بشروط ونتائج (تجربة أنفنسن)',
    titleAr: 'الربط بين الشرط التجريبي (إضافة أو حذف عامل) والنتيجة المقاسة لاستنتاج الدور',
    captionAr: 'كل تجربة تُقرأ بثنائية «عند إضافة/غياب كذا نلاحظ كذا ← يدل على كذا».',
    customGraphId: 'anfinsen_denaturation',
    plateIds: ['u2-anfinsen-folding'],
  },
  doc_comparative: {
    id: 'doc_comparative',
    figureLabelAr: 'نموذج الصنف 03 · وثيقة مقارنة (شاهد مقابل تجريبي أو سليم مقابل مصاب)',
    titleAr: 'استخراج أوجه التماثل والاختلاف في جمل مقارنة متقابلة قبل الاستنتاج',
    captionAr: 'قابل القيمتين جنباً إلى جنب باستعمال «بينما / في حين» لتفادي السرد المنفصل.',
    drillGraphId: 'enzyme_competitive',
    plateIds: ['u3-enzyme-ph-exao'],
  },
  doc_table: {
    id: 'doc_table',
    figureLabelAr: 'نموذج الصنف 04 · استغلال جدول أو أعمدة قياس (النبض والمطاردة)',
    titleAr: 'قراءة الأعمدة والسطور بالمقارنة الرقمية المباشرة دون إعادة نسخ الجدول',
    captionAr: 'ركّز على الفروق الدالة (92% ← 15% في النواة مقابل 8% ← 85% في الهيولى) لبناء الاستنتاج.',
    customGraphId: 'pulse_chase_bars',
    plateIds: ['u4-graft-cmh-table'],
  },
  doc_visual_doc: {
    id: 'doc_visual_doc',
    figureLabelAr: 'نموذج الصنف 05 · صورة مجهرية أو رسم تخطيطي وظيفي (المركب PC1-PC2 والغشاء)',
    titleAr: 'استخراج البيانات الظاهرة وتتبّع الأسهم والمراحل لبناء سلسلة سببية',
    captionAr: 'اقرأ كل عنصر مرقّم وكل سهم داخل الرسم قبل صياغة الفقرة التحليلية.',
    customGraphId: 'pkd_pc1_pc2_ca2',
    plateIds: ['u4-membrane-em-diagram', 'd2-photo-chloro-micro'],
  },
};

/* ============================================================================
 * 4. EXERCISE 1 POINT-SAVING CRAFTS (ALL 5 CRAFTS IN MASTERY VAULT)
 * ========================================================================== */
export const EX1_CRAFTS_VISUAL_MAP: Record<string, P0ExerciseVisualSpec> = {
  craft_labels: {
    id: 'craft_labels',
    figureLabelAr: 'نموذج تطبيقي · البيانات المرقّمة على بنية خلوية وعضية',
    titleAr: 'كيف تكتب كل بيان بدقة علمية وتضمن العلامة الكاملة في السؤال الأول',
    captionAr: 'تحقّق من توجيه كل سهم بدقة قبل كتابة رقم البيان والمصطلح الرسمي الموافق له.',
    plateIds: ['u1-animal-cell', 'd2-photo-chloro-structure'],
  },
  craft_definition: {
    id: 'craft_definition',
    figureLabelAr: 'نموذج تطبيقي · تشريح التعريف العلمي (مثال: الموقع الفعال والجسم المضاد)',
    titleAr: 'الطبيعة الكيميائية + البنية المميزة + الدور الوظيفي النوعي',
    captionAr: 'استحضر الصورة البنيوية للجزيئة كي لا تنسى شرط «الطبيعة البروتينية» أو «التكامل البنيوي».',
    plateIds: ['u3-enzyme-site', 'u4-antibody-structure-3d'],
  },
  craft_extract_diagram: {
    id: 'craft_extract_diagram',
    figureLabelAr: 'نموذج تطبيقي · استخراج المعلومات من رسم تخطيطي وظيفي',
    titleAr: 'تتبّع مسار الإشارة العصبية أو الإلكترونات من المعطى 1 حتى النتيجة النهائية',
    captionAr: 'اقرأ الرسم التخطيطي من المدخلات إلى المخرجات بالترتيب الزمني للظاهرة.',
    plateIds: ['u5-synapse-official', 'd2-photo-thylakoid-chain'],
  },
  craft_draw_diagram: {
    id: 'craft_draw_diagram',
    figureLabelAr: 'نموذج تطبيقي · إنجاز رسم تخطيطي وظيفي بالعلامة الكاملة',
    titleAr: 'مثالان مرجعيان من البكالوريا: التعبير المورثي وملخص الاستجابة المناعية',
    captionAr: 'احرص دائماً على العنوان المسطّر، البيانات الواضحة على جهة واحدة، والأسهم المرقّمة.',
    plateIds: ['u1-protein-synthesis-unified', 'u4-official-summary-schema'],
  },
  craft_scientific_text: {
    id: 'craft_scientific_text',
    figureLabelAr: 'نموذج تطبيقي · هيكلة النص العلمي بتقنية التسلسل السببي',
    titleAr: 'الانتقال المنظّم من المقدمة والمشكل إلى العرض المهيكل ثم الخاتمة المركّزة',
    captionAr: 'استعن بخريطة المستويات المتسلسلة لتحويل أفكارك إلى فقرات مترابطة دون تكرار.',
    customGraphId: 'pkd_phenotype_cascade',
    plateIds: ['u2-four-levels-chart'],
  },
};

/* ============================================================================
 * 5. EXPERIMENTAL TECHNIQUES ATLAS (ALL 9 ITEMS IN MASTERY VAULT)
 * ========================================================================== */
export const VAULT_TECHNIQUES_VISUAL_MAP: Record<string, P0ExerciseVisualSpec> = {
  tech_autoradio: {
    id: 'tech_autoradio',
    figureLabelAr: 'وثيقة الأطلس · التصوير الإشعاعي الذاتي (Pulse-Chase)',
    titleAr: 'توزيع الإشعاع بين النواة والهيولى لتحديد مقر تركيب وانتقال ARNm',
    captionAr: 'انتقال البقع المشعة يثبت تجريبياً مقر التركيب ومسار النقل الخلوي.',
    customGraphId: 'pulse_chase_bars',
    plateIds: ['u1-autoradio-path', 'u1-autoradio-curve'],
  },
  tech_immunofluo: {
    id: 'tech_immunofluo',
    figureLabelAr: 'وثيقة الأطلس · الفلورة المناعية (أجسام مضادة مفلورة)',
    titleAr: 'رصد البروتينات الغشائية وتجربة التهجين الخلوي (الفسيفساء المائعة)',
    captionAr: 'توزع التفلور يبرهن تموضع البروتين وحركية جزيئات الغشاء الهيولي.',
    plateIds: ['u4-immuno-labeling', 'u4-cell-fusion-fluidity'],
  },
  tech_electro: {
    id: 'tech_electro',
    figureLabelAr: 'وثيقة الأطلس · الهجرة الكهربائية (الفصل الكهربائي)',
    titleAr: 'تحديد اتجاه هجرة الأحماض الأمينية والبروتينات حسب pH الوسط و pHi',
    captionAr: 'تسمح بتحديد الشحنة الكهربائية الإجمالية وفصل خليط من البروتينات.',
    drillGraphId: 'phi_electrophoresis',
    plateIds: ['u2-electrophoresis-device', 'u2-electrophoresis-ala-ph'],
  },
  tech_ouchterlony: {
    id: 'tech_ouchterlony',
    figureLabelAr: 'وثيقة الأطلس · الانتشار المناعي (اختبار أوشترلوني)',
    titleAr: 'تشكّل أقواس الترسيب النوعية بين حفر المستضدات والمصل في هلام الجيلوز',
    captionAr: 'يثبت نوعية الارتباط بين الجسم المضاد والمحدد المستضدي الموافق له.',
    customGraphId: 'ouchterlony_tetanus',
    plateIds: ['u4-ouchterlony'],
  },
  tech_centrifugation: {
    id: 'tech_centrifugation',
    figureLabelAr: 'وثيقة الأطلس · الطرد المركزي الفائق (معامل الترسيب S)',
    titleAr: 'فصل مكونات الخلية وتحت وحدات الريبوزوم (30S/50S أو 40S/60S) والبوليزوم',
    captionAr: 'كلما زادت الكتلة الجزيئية زادت سرعة الترسيب ومعامل سفيدبرغ S.',
    plateIds: ['u1-ribosome-centrifuge', 'u1-polysome'],
  },
  tech_chromato: {
    id: 'tech_chromato',
    figureLabelAr: 'وثيقة الأطلس · الكروماتوغرافيا الورقية وثنائية الأبعاد',
    titleAr: 'فصل الصبغات اليخضورية والمركبات العضوية المتشكّلة أثناء تثبيت CO₂',
    captionAr: 'تُمكّن من تحديد أول مركب ناتج (APG) وترتيب المركبات الوسيطية في حلقة كالفن.',
    plateIds: ['d2-photo-spectrum', 'd2-photo-calvin-apparatus'],
  },
  tech_patch_clamp: {
    id: 'tech_patch_clamp',
    figureLabelAr: 'وثيقة الأطلس · تقنية Patch-Clamp لحصر قطعة غشاء',
    titleAr: 'تسجيل التيار الأيوني لقنوات Na⁺ و K⁺ الفولطية وتأثير السموم عليها',
    captionAr: 'تحدّد بدقة نوع الشاردة المارة، اتجاهها، ومدة انفتاح أو إغلاق القناة.',
    customGraphId: 'scorpion_patch_clamp',
    plateIds: ['u5-ligand-ion-channels'],
  },
  tech_elisa: {
    id: 'tech_elisa',
    figureLabelAr: 'وثيقة الأطلس · اختبار ELISA للكشف عن الأجسام المضادة والمستضدات',
    titleAr: 'تشكّل المعقد المناعي وتثبيت الإنزيم الكاشف لإظهار التلوّن في الحفر الموجبة',
    captionAr: 'ظهور التلوّن في الحفرة يؤكد وجود الجسم المضاد النوعي (مصل موجب).',
    plateIds: ['u4-immune-complex-3d', 'u4-antibody-structure-3d'],
  },
  tech_western_blot: {
    id: 'tech_western_blot',
    figureLabelAr: 'وثيقة الأطلس · تقنية التبصيم المناعي (Western Blot)',
    titleAr: 'فصل البروتينات بالهجرة الكهربائية ثم الكشف النوعي عنها بأجسام مضادة',
    captionAr: 'تسمح بمقارنة وجود ووزن البروتين (سليم مقابل مبتور) عند المصاب والشاهد.',
    plateIds: ['u2-electrophoresis-ala-ph', 'u4-gamma-globulins'],
  },
};

/* ============================================================================
 * PUBLIC RESOLVERS FOR LOT P2 COMPONENTS
 * ========================================================================== */
export function getSchemaCraftVisual(schemaId: string): ResolvedP0VisualBundle | null {
  return resolveVisualSpec(SCHEMA_CRAFT_VISUAL_MAP[schemaId]);
}

export function getLabTechniqueVisual(techId: string): ResolvedP0VisualBundle | null {
  return resolveVisualSpec(LAB_TECHNIQUES_VISUAL_MAP[techId]);
}

export function getDocProtocolVisual(docId: string): ResolvedP0VisualBundle | null {
  return resolveVisualSpec(DOC_PROTOCOLS_VISUAL_MAP[docId]);
}

export function getEx1CraftVisual(craftId: string): ResolvedP0VisualBundle | null {
  return resolveVisualSpec(EX1_CRAFTS_VISUAL_MAP[craftId]);
}

export function getVaultTechniqueVisual(techId: string): ResolvedP0VisualBundle | null {
  return resolveVisualSpec(VAULT_TECHNIQUES_VISUAL_MAP[techId]);
}
