// src/lib/goldSummariesBridge.ts
// Single-source bridge between the 74 verbatim Résumés d'or du Capitaine
// (`src/data/lessonGoldSummaries.ts`) and the official 3AS National Program
// (`src/data/nationalProgramData.ts`) for both the deterministic Chatbot and LessonsView.
//
// Editorial honesty rule: summary texts are NEVER altered or rewritten here —
// every entry points directly to the verbatim object in LESSON_GOLD_SUMMARIES.

import {
  LESSON_GOLD_SUMMARIES,
  type LessonGoldSummary,
} from '../data/lessonGoldSummaries';
import {
  getProgramChapter,
  type DomainId,
  type ProgramChapterId,
} from '../data/nationalProgramData';
import { normalizeArabic } from '../utils/arabicNormalize';

export interface GoldSummaryCatalogEntry {
  lessonId: string;
  titleAr: string;
  unitNumber: number;
  domainId: DomainId;
  chapterId: ProgramChapterId;
  chapterTitleAr: string;
  chapterShortAr: string;
  summary: LessonGoldSummary;
}

export interface LessonGoldTarget {
  domainId: DomainId;
  chapterId: ProgramChapterId;
  goldSummaryId?: string;
}

interface RawLessonMeta {
  unitNumber: number;
  titleAr: string;
}

/**
 * Exact catalog metadata (official unit number U1..U11 & Arabic lesson title)
 * for all 74 keys in LESSON_GOLD_SUMMARIES.
 */
const GOLD_SUMMARY_META: Record<string, RawLessonMeta> = {
  // Unit 1: تركيب البروتين
  'd1-u1-l1-expression-genique': {
    unitNumber: 1,
    titleAr: 'الوحدة 1 : التعبير المورثي ونقل المعلومة',
  },
  'd1-u1-l2-transcription': {
    unitNumber: 1,
    titleAr: 'الفصل 3 : استنساخ المعلومات الوراثية الموجودة على مستوى ADN',
  },
  'd1-u1-l3-traduction': {
    unitNumber: 1,
    titleAr: 'الفصل 4 : الترجمة',
  },
  phase1_chapitres_1_2: {
    unitNumber: 1,
    titleAr: 'الدرس 1 : تذكير بالمكتسبات ومقر تركيب البروتين',
  },
  lecon_transcription: {
    unitNumber: 1,
    titleAr: 'الدرس 3 : استنساخ المعلومات الوراثية الموجودة على مستوى ADN',
  },
  phase1_chapitres_1_2_2: {
    unitNumber: 1,
    titleAr: 'كيف نترجم 4 أحرف إلى 20 كلمة؟ (الشيفرة الوراثية)',
  },
  phase2_chapitres_3_4: {
    unitNumber: 1,
    titleAr: 'الدرس 4 : مراحل الترجمة',
  },

  // Unit 2: العلاقة بين بنية ووظيفة البروتين
  protein_structure_function: {
    unitNumber: 2,
    titleAr: 'الفصل 8 : العلاقة بين بنية ووظيفة البروتين',
  },
  amino_acid_behavior: {
    unitNumber: 2,
    titleAr: 'سلوك الأحماض الأمينية في الوسط : الشحنة، نقطة التعادل الكهربائي (pHi) والهجرة',
  },
  lecon_representation: {
    unitNumber: 2,
    titleAr: 'الدرس 1 : تمثيل البنية الفراغية للبروتين',
  },
  phase2_chapitres_3_4_2: {
    unitNumber: 2,
    titleAr: 'لماذا يفقد البروتين وظيفته إذا تغيّر شكله؟',
  },
  phase3_chapitres_5_6: {
    unitNumber: 2,
    titleAr: 'الدرس 3 : العلاقة بين بنية ووظيفة البروتين',
  },

  // Unit 3: النشاط الإنزيمي للبروتينات
  'd1-u3-l1-enzyme': {
    unitNumber: 3,
    titleAr: 'الإنزيمات والحفز الإنزيمي (Enzymes et catalyse)',
  },
  enzyme_inhibitors: {
    unitNumber: 3,
    titleAr: 'المثبطات الإنزيمية : تنافسي أم لا تنافسي؟ قراءة منحنيات V = f([S])',
  },
  phase3_chapitres_5_6_2: {
    unitNumber: 3,
    titleAr: 'كيف تنجز الإنزيمات تفاعلات معقدة في درجة حرارة الجسم (37°C)؟',
  },
  lecon_activite_structure: {
    unitNumber: 3,
    titleAr: 'الدرس 2 : النشاط الإنزيمي وعلاقته ببنية الإنزيم',
  },
  phase4_chapitres_7_8: {
    unitNumber: 3,
    titleAr: 'الدرس 3 : دراسة تأثير تغيّر درجة pH الوسط على نشاط الإنزيم',
  },
  phase4_chapitres_7_8_2: {
    unitNumber: 3,
    titleAr: 'لماذا نحفظ اللحوم واللقاحات في الثلاجة (0°C إلى 4°C) ولا نغليها؟',
  },

  // Unit 4: دور البروتينات في الدفاع عن الذات (المناعة)
  prerequis2AS_genetique: {
    unitNumber: 4,
    titleAr: 'تذكير بالمكتسبات القبلية : المورثة والأليل والنمط الوراثي (تمهيد للذات واللاذات)',
  },
  immunity_self_nonself: {
    unitNumber: 4,
    titleAr: 'الفصل 14 : الذات واللاذات',
  },
  immunity_humoral_response: {
    unitNumber: 4,
    titleAr: 'الفصل 16 : المعقد المناعي (الاستجابة الخلطية)',
  },
  immunity_cellular_response: {
    unitNumber: 4,
    titleAr: 'الفصل 18 : العناصر الدفاعية في الاستجابة الخلوية',
  },
  immunity_memory_response: {
    unitNumber: 4,
    titleAr: 'الفصل 20 : مصدر اللمفاويات LTc والذاكرة المناعية',
  },
  immunity_cooperation: {
    unitNumber: 4,
    titleAr: 'التعاون الخلوي في الاستجابة المناعية النوعية (حوصلة الوحدة)',
  },
  immunity_hiv_aids: {
    unitNumber: 4,
    titleAr: 'فيروس VIH والسيدا : قراءة منحنيات التطور والتمييز بين موجب المصل والمريض',
  },
  phase5_chapitres_9_10: {
    unitNumber: 4,
    titleAr: 'الدرس 2 : الذات واللاذات',
  },
  phase5_chapitres_9_10_2: {
    unitNumber: 4,
    titleAr: 'لماذا تكون الزمرة O معطياً عاماً بينما الزمرة AB مستقبلاً عاماً؟',
  },
  phase6_chapitres_11_12: {
    unitNumber: 4,
    titleAr: 'الدرس 5 : مصدر الأجسام المضادة',
  },
  phase6_chapitres_11_12_2: {
    unitNumber: 4,
    titleAr: 'هل يقوم الجسم المضاد بقتل المستضد بنفسه؟',
  },
  phase7_chapitres_13_14: {
    unitNumber: 4,
    titleAr: 'الدرس 7 : طرق تأثير اللمفاويات LTc',
  },
  phase7_chapitres_13_14_2: {
    unitNumber: 4,
    titleAr: 'لماذا يدمر فيروس الإيدز (VIH) المناعة بالكامل رغم أنه يهاجم خلايا LT4 فقط؟',
  },

  // Unit 5: دور البروتينات في الاتصال العصبي
  synapse: {
    unitNumber: 5,
    titleAr: 'الفصل 26 : آلية النقل المشبكي',
  },
  phase8_chapitres_15_16: {
    unitNumber: 5,
    titleAr: 'الدرس 4 : كمون الراحة',
  },
  phase8_chapitres_15_16_2: {
    unitNumber: 5,
    titleAr: 'كيف تتولد وتنتقل السيالة العصبية على طول الليف العصبي؟',
  },
  phase9_chapitres_17_18: {
    unitNumber: 5,
    titleAr: 'الدرس 3 : آلية النقل المشبكي',
  },
  phase9_chapitres_17_18_2: {
    unitNumber: 5,
    titleAr: 'كيف تتخذ الخلية العصبية الحركية قرار الانقباض أو الاسترخاء (الإدماج العصبي)؟',
  },
  phase10_chapitres_19_20: {
    unitNumber: 5,
    titleAr: 'الدرس 7 : تأثير المخدرات على مستوى المشابك',
  },

  // Unit 6: آليات تحويل الطاقة الضوئية إلى طاقة كيميائية كامنة (التركيب الضوئي)
  'd2-u6-l1-hill-ruben': {
    unitNumber: 6,
    titleAr: 'تجربة هيل وروبن : مصدر الأكسجين المنطلق في التركيب الضوئي',
  },
  'd2-u6-l2-jagendorf': {
    unitNumber: 6,
    titleAr: 'تجربة جاغندورف : تركيب ATP في الظلام وتدرج البروتونات',
  },
  'd2-u6-l3-calvin': {
    unitNumber: 6,
    titleAr: 'تجربة كالفن : تتبع ¹⁴CO₂ وكشف حلقة كالفن',
  },
  photochemical_chain: {
    unitNumber: 6,
    titleAr: 'السلسلة الكيموضوئية : من الفوتون إلى ATP و NADPH',
  },
  phase10_chapitres_19_20_2: {
    unitNumber: 6,
    titleAr: 'كيف تحول النباتات الخضراء أشعة الشمس إلى سكر النشا؟',
  },
  phase11_chapitres_21_22: {
    unitNumber: 6,
    titleAr: 'الدرس 3 : تفاعلات المرحلة الكيموضوئية',
  },
  phase11_chapitres_21_22_2: {
    unitNumber: 6,
    titleAr: 'كيف تتحول طاقة الإلكترونات المتحركة إلى جزيئات ATP؟',
  },
  phase12_chapitres_23_24: {
    unitNumber: 6,
    titleAr: 'الدرس 4 : تفاعلات المرحلة الكيموحيوية',
  },
  phase12_chapitres_23_24_2: {
    unitNumber: 6,
    titleAr: 'لماذا تتوقف المرحلة الكيموحيوية في الظلام بعد ثوانٍ رغم أنها لا تتطلب ضوءاً؟',
  },

  // Units 7 & 8: التنفس والتخمر + حوصلة التحولات الطاقوية
  'd2-u7-l1-mitchell-racker': {
    unitNumber: 7,
    titleAr: 'تجربة راكر : إثبات النظرية الكيمياؤسموزية لميتشل',
  },
  'd2-u7-l2-demarche-respiration': {
    unitNumber: 7,
    titleAr: 'المسار التجريبي للتنفس : مقر الأكسدة، الركيزة، حلقة كريبس',
  },
  phase13_chapitres_25_26: {
    unitNumber: 7,
    titleAr: 'الدرس 3 : التحلل السكري',
  },
  phase13_chapitres_25_26_2: {
    unitNumber: 7,
    titleAr: 'كيف يحرر الميتوكندريون الطاقة الهائلة المخزنة في حمض البيروفيك؟',
  },
  phase14_chapitres_27_28: {
    unitNumber: 7,
    titleAr: 'الدرس 5 : الفسفرة التأكسدية',
  },
  phase14_chapitres_27_28_2: {
    unitNumber: 7,
    titleAr: 'كيف تعيش خلايا الخميرة أو عضلاتنا المجهدة دون أكسجين (التخمر)؟',
  },
  phase15_chapitres_29_30: {
    unitNumber: 8,
    titleAr: 'الدرس 1 : حوصلة التحولات الطاقوية على المستوى الخلوي',
  },
  phase15_chapitres_29_30_2: {
    unitNumber: 8,
    titleAr: 'كيف يستمر توازن الحياة على كوكب الأرض (دورة الأكسجين والكربون)؟',
  },

  // Unit 9: النشاط التكتوني للصفائح
  'd3-u9-l2-benioff': {
    unitNumber: 9,
    titleAr: 'مستوى بنيوف : توزع بؤر الزلازل دليل على الغوص',
  },
  phase16_chapitres_31_32: {
    unitNumber: 9,
    titleAr: 'الدرس 1 : تحديد الصفائح التكتونية',
  },
  phase16_chapitres_31_32_2: {
    unitNumber: 9,
    titleAr: 'كيف نثبت أن قاع المحيط الأطلسي يتسع وأن إفريقيا تبتعد عن أمريكا؟',
  },
  phase17_chapitres_33_34: {
    unitNumber: 9,
    titleAr: 'الدرس 4 : الظواهر المرتبطة بالغوص',
  },
  phase18_chapitres_35_36: {
    unitNumber: 9,
    titleAr: 'الدرس 3 : الطاقة الداخلية للكرة الأرضية',
  },
  phase18_chapitres_35_36_2: {
    unitNumber: 9,
    titleAr: 'كيف تتحول الحرارة الصامتة في باطن الأرض إلى محرك يحرك القارات؟',
  },

  // Unit 10: بنية الكرة الأرضية
  seismic_waves: {
    unitNumber: 10,
    titleAr: 'الفصل 39–40 : الموجات الزلزالية والتركيب الكيميائي للصخور',
  },
  phase19_chapitres_37_38: {
    unitNumber: 10,
    titleAr: 'الدرس 1 : الموجات الزلزالية',
  },
  phase19_chapitres_37_38_2: {
    unitNumber: 10,
    titleAr: 'لماذا يختلف التركيب المعدني لصخور القارات عن المحيطات وأعماق البرنس؟',
  },
  phase20_chapitres_39_40: {
    unitNumber: 10,
    titleAr: 'الدرس 3 : نمذجة البنية الداخلية للكرة الأرضية',
  },

  // Unit 11: النشاط التكتوني والبنيات الجيولوجية المرتبطة به
  subduction: {
    unitNumber: 11,
    titleAr: 'الفصل 43–44 : تحديد الصفائح التكتونية وحركات الغوص',
  },
  'd3-u11-l1-migmatite': {
    unitNumber: 11,
    titleAr: 'الدرس 7 : شواهد التقلص — التضاعف القشري وصخر المغماتيت',
  },
  'd3-u11-l2-wilson': {
    unitNumber: 11,
    titleAr: 'الدرس 8 : دورة ويلسون — ست مراحل من انفتاح المحيط إلى التصادم',
  },
  'd3-u11-l3-ophiolites': {
    unitNumber: 11,
    titleAr: 'الدرس 9 : الأوفيوليت — شواهد محيط تيثس في الألب والهيمالايا',
  },
  phase17_chapitres_33_34_2: {
    unitNumber: 11,
    titleAr: 'كيف ينصهر صخر البيريدوتيت في منطقة الغوص عند حرارة منخفضة (800°C)؟',
  },
  phase20_chapitres_39_40_2: {
    unitNumber: 11,
    titleAr: 'لماذا تنثني بعض الصخور كالمطاط بينما تنكسر صخور أخرى كالزجاج؟',
  },
  phase21_chapitres_41_42: {
    unitNumber: 11,
    titleAr: 'الدرس 2 : المغماتية وتشكل اللوح المحيطي',
  },
  phase21_chapitres_41_42_2: {
    unitNumber: 11,
    titleAr: 'كيف تكونت قمة إيفرست (8848 متر) وسلسلة الأطلس التلي؟',
  },
  phase22_chapitres_43_44: {
    unitNumber: 11,
    titleAr: 'الدرس 5 : دورة الصخور في الطبيعة (إثراء ثقافي)',
  },
  phase22_chapitres_43_44_2: {
    unitNumber: 11,
    titleAr: 'كيف تختزن صحراء الجزائر أكبر احتياطيات البترول والغاز والمياه العذبة؟',
  },
};

export function mapUnitNumberToChapterId(unitNumber: number): ProgramChapterId {
  switch (unitNumber) {
    case 1:
      return 'u1';
    case 2:
      return 'u2';
    case 3:
      return 'u3';
    case 4:
      return 'u4';
    case 5:
      return 'u5';
    case 6:
      return 'd2-photo';
    case 7:
      return 'd2-resp';
    case 8:
      return 'd2-bilan';
    case 9:
      return 'd3-plates';
    case 10:
      return 'd3-earth';
    case 11:
    default:
      return 'd3-struct';
  }
}

function buildGoldSummaryCatalog(): GoldSummaryCatalogEntry[] {
  const entries: GoldSummaryCatalogEntry[] = [];
  for (const [lessonId, summary] of Object.entries(LESSON_GOLD_SUMMARIES)) {
    const meta = GOLD_SUMMARY_META[lessonId];
    const unitNumber = meta?.unitNumber ?? 1;
    const chapterId = mapUnitNumberToChapterId(unitNumber);
    const chapter = getProgramChapter(chapterId);
    entries.push({
      lessonId,
      titleAr: meta?.titleAr ?? summary.missionAr.slice(0, 72),
      unitNumber,
      domainId: chapter.domainId,
      chapterId,
      chapterTitleAr: chapter.titleAr,
      chapterShortAr: chapter.shortAr,
      summary,
    });
  }

  // Stable pedagogical order: Unit 1 -> Unit 11
  entries.sort((a, b) => a.unitNumber - b.unitNumber);
  return entries;
}

export const GOLD_SUMMARY_CATALOG: ReadonlyArray<GoldSummaryCatalogEntry> =
  buildGoldSummaryCatalog();

export const GOLD_SUMMARY_MAP: Record<string, GoldSummaryCatalogEntry> =
  Object.fromEntries(GOLD_SUMMARY_CATALOG.map((e) => [e.lessonId, e]));

export function getGoldSummaryEntry(
  lessonId: string,
): GoldSummaryCatalogEntry | undefined {
  return GOLD_SUMMARY_MAP[lessonId];
}

export function getGoldSummariesForChapter(
  chapterId: ProgramChapterId,
): GoldSummaryCatalogEntry[] {
  return GOLD_SUMMARY_CATALOG.filter((e) => e.chapterId === chapterId);
}

export function getGoldSummariesForDomain(
  domainId: DomainId,
): GoldSummaryCatalogEntry[] {
  return GOLD_SUMMARY_CATALOG.filter((e) => e.domainId === domainId);
}

/**
 * Resolves any chatbot lessonKey or unitNumber into the exact LessonsView target
 * (domainId + chapterId + optional goldSummaryId).
 */
export function resolveGoldSummaryTarget(
  lessonKey?: string,
  unitNumber?: number,
): LessonGoldTarget {
  if (lessonKey && GOLD_SUMMARY_MAP[lessonKey]) {
    const entry = GOLD_SUMMARY_MAP[lessonKey];
    return {
      domainId: entry.domainId,
      chapterId: entry.chapterId,
      goldSummaryId: entry.lessonId,
    };
  }
  const chapterId = mapUnitNumberToChapterId(unitNumber ?? 1);
  const chapter = getProgramChapter(chapterId);
  return {
    domainId: chapter.domainId,
    chapterId,
  };
}

/**
 * Deterministic Arabic-normalized search across all 74 Résumés d'or.
 */
export function searchGoldSummaries(
  query: string,
  domainFilter: DomainId | 'all' = 'all',
): GoldSummaryCatalogEntry[] {
  const pool =
    domainFilter === 'all'
      ? GOLD_SUMMARY_CATALOG
      : GOLD_SUMMARY_CATALOG.filter((e) => e.domainId === domainFilter);

  const raw = query.trim();
  if (!raw) return [...pool];

  const normQuery = normalizeArabic(raw);
  const lowerRaw = raw.toLowerCase();

  return pool.filter((entry) => {
    const haystackAr = normalizeArabic(
      [
        entry.titleAr,
        entry.chapterTitleAr,
        entry.chapterShortAr,
        entry.summary.missionAr,
        entry.summary.evidenceAr,
        entry.summary.commonErrorAr,
        entry.summary.recallQuestionAr,
        entry.summary.vocabulary.join(' '),
      ].join(' '),
    );
    if (normQuery && haystackAr.includes(normQuery)) return true;
    return (
      entry.lessonId.toLowerCase().includes(lowerRaw) ||
      entry.titleAr.toLowerCase().includes(lowerRaw) ||
      entry.summary.vocabulary.some((v) => v.toLowerCase().includes(lowerRaw))
    );
  });
}

/**
 * Editorial honesty badge label for a Gold Summary (verbatim rule from Kunz El Ouloum).
 */
export function getGoldSummaryEditorialStatusAr(
  summary: LessonGoldSummary,
): { badgeAr: string; detailAr: string; isReviewed: boolean } {
  if (summary.review?.reviewed && summary.review.reviewedBy && summary.review.reviewedAt) {
    return {
      badgeAr: 'مُراجَع من طرف أستاذ',
      detailAr: `مُراجَع من طرف ${summary.review.reviewedBy} (${summary.review.reviewedAt})`,
      isReviewed: true,
    };
  }
  if (summary.status === 'manuel_officiel_verifie') {
    return {
      badgeAr: 'مصدر الكتاب المدرسي الرسمي',
      detailAr: 'مصدر من الكتاب المدرسي الرسمي — مُتحقَّق منه',
      isReviewed: false,
    };
  }
  return {
    badgeAr: 'شرح Kunz — غير مراجع من أستاذ بعد',
    detailAr: 'تكييف تربوي لبرنامج البكالوريا (شرح Kunz — لم يُراجَع من طرف أستاذ بعد).',
    isReviewed: false,
  };
}
