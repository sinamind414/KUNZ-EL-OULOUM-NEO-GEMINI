// src/data/roadmap100Days.ts
// Complete 100-Day BAC SVT Countdown ("باقي 100 يوم للباك" · J-100 → J-1)
// Covers 100% of the Official Algerian 3AS Sciences Expérimentales National Program
// (All 3 Domains · All 10 Official Chapters · All 7 Methodology Checklists · 4 Milestone BAC Bosses).

import type {
  ChecklistId,
  FadingMode,
  FadingModeConfig,
  RoadmapDay,
  WeeklyCheckpointMeta,
} from '../lib/methodoEngine';
import type { DomainId, ProgramChapterId } from './nationalProgramData';

export const TOTAL_BAC_DAYS = 100;
export const TOTAL_BAC_WEEKS = 15;

export type StageId = 1 | 2 | 3 | 4;

export interface RoadmapStageMeta {
  id: StageId;
  codeAr: string;
  labelAr: string;
  shortAr: string;
  dayRange: [number, number];
  modeLabelAr: string;
  domainSummaryAr: string;
  chapters: { id: ProgramChapterId | 'all'; labelAr: string }[];
}

export const ROADMAP_STAGES: ReadonlyArray<RoadmapStageMeta> = [
  {
    id: 1,
    codeAr: 'المرحلة 1',
    labelAr: 'البروتينات والإنزيمات',
    shortAr: 'البروتينات (أ)',
    dayRange: [1, 35],
    modeLabelAr: 'GPS موجّه',
    domainSummaryAr: 'المجال 1: تركيب البروتين · البنية والوظيفة · الإنزيمات + بوس ت1',
    chapters: [
      { id: 'u1', labelAr: 'تركيب البروتين (1–12)' },
      { id: 'u2', labelAr: 'بنية البروتين (13–22)' },
      { id: 'u3', labelAr: 'الإنزيمات (23–35)' },
    ],
  },
  {
    id: 2,
    codeAr: 'المرحلة 2',
    labelAr: 'المناعة والاتصال العصبي',
    shortAr: 'المناعة والعصبي',
    dayRange: [36, 60],
    modeLabelAr: 'أشعة X',
    domainSummaryAr: 'المجال 1: الدفاع عن الذات (المناعة) · الاتصال العصبي + بوس ت2',
    chapters: [
      { id: 'u4', labelAr: 'المناعة (36–48)' },
      { id: 'u5', labelAr: 'الاتصال العصبي (49–60)' },
    ],
  },
  {
    id: 3,
    codeAr: 'المرحلة 3',
    labelAr: 'الطاقة والتكتونية العامة',
    shortAr: 'الطاقة والجيولوجيا',
    dayRange: [61, 85],
    modeLabelAr: 'أشعة X ← باك',
    domainSummaryAr: 'المجال 2: التركيب الضوئي والتنفس (38 ATP) · المجال 3: الجيولوجيا والتكتونية',
    chapters: [
      { id: 'd2-photo', labelAr: 'التركيب الضوئي (61–69)' },
      { id: 'd2-resp', labelAr: 'التنفس والتخمر (70–75)' },
      { id: 'd2-bilan', labelAr: 'حوصلة الطاقة (76–77)' },
      { id: 'd3-plates', labelAr: 'الصفائح (78–80)' },
      { id: 'd3-earth', labelAr: 'بنية الأرض P/S (81–82)' },
      { id: 'd3-struct', labelAr: 'الغوص والأوفيوليت (83–85)' },
    ],
  },
  {
    id: 4,
    codeAr: 'المرحلة 4',
    labelAr: 'سبرنت المحاكاة للباك',
    shortAr: 'محاكاة الباك',
    dayRange: [86, 100],
    modeLabelAr: 'وضع الباك',
    domainSummaryAr: 'إغلاق نقاط الضعف التلقائي + اختيار الموضوع + البوس النهائي 20/20',
    chapters: [
      { id: 'all', labelAr: 'سبرنت التحدّي النهائي (86–100)' },
    ],
  },
];

export const FADING_MODES_100: Record<FadingMode, FadingModeConfig> = {
  gps: {
    label_ar: 'GPS موجّه (أيام 1–35)',
    short_ar: 'GPS',
    days: [1, 35],
    desc_darija: 'البطاقة تبانلك وأنت تحلّ باش تشدّ الأوتوماتيزم في المجال الأول بلا تعب.',
    show_checklist_during: true,
    show_templates: true,
    unlock_decomposer: true,
  },
  xray: {
    label_ar: 'أشعة X مرآة (أيام 36–75)',
    short_ar: 'Rayons X',
    days: [36, 75],
    desc_darija: 'تحلّ وحدك الأول ومن بعد تخرجلك البطاقة كي المرآة في المناعة، العصبي والطاقة.',
    show_checklist_during: false,
    show_checklist_after_as_mirror: true,
    unlock_decomposer: true,
  },
  bac_real: {
    label_ar: 'وضع الباك الحقيقي (أيام 76–100)',
    short_ar: 'BAC',
    days: [76, 100],
    desc_darija: 'بلا بطاقة — كي نهار الباك قدّ قدّ، تغطية شاملة للجيولوجيا والمواضيع الكاملة!',
    show_checklist_during: false,
    show_checklist_after_as_mirror: false,
    unlock_decomposer: true,
  },
};

export function getFadingModeForDay100(day: number): FadingMode {
  if (day <= 35) return 'gps';
  if (day <= 75) return 'xray';
  return 'bac_real';
}

export function getStageForDay(day: number): StageId {
  if (day <= 35) return 1;
  if (day <= 60) return 2;
  if (day <= 85) return 3;
  return 4;
}

export function getDaysRemainingToBac(completedDaysCount: number): number {
  return Math.max(0, TOTAL_BAC_DAYS - Math.max(0, completedDaysCount));
}

interface DayBlueprint {
  chapterId: ProgramChapterId | 'all';
  domainId: DomainId | 'all';
  chapterLabelAr: string;
  drill_id: string;
  drill_type: string;
  target_checklist: ChecklistId | 'DYNAMIC_LOWEST_2';
  title_ar: string;
  est_sec: number;
  paper_mode?: boolean;
}

const BLUEPRINTS_100: DayBlueprint[] = [
  // ========== STAGE 1 (DAYS 1–35) · DOMAIN 1 PART A (U1, U2, U3) · GPS ==========
  // U1: تركيب البروتين (Days 1–12)
  { chapterId: 'u1', domainId: 'd1', chapterLabelAr: 'تركيب البروتين', drill_id: 'd_01_context', drill_type: 'context_hunter', target_checklist: 'chk_analyse', title_ar: 'صيد السياق والهدف (الريفاميسين)', est_sec: 180 },
  { chapterId: 'u1', domainId: 'd1', chapterLabelAr: 'تركيب البروتين', drill_id: 'd_02_sprint', drill_type: 'decision_sprint', target_checklist: 'chk_complex_validate', title_ar: 'مغلقة ولا مفتوحة؟ (تعليمات و1)', est_sec: 180 },
  { chapterId: 'u1', domainId: 'd1', chapterLabelAr: 'تركيب البروتين', drill_id: 'd_05_compare', drill_type: 'connector_lego', target_checklist: 'chk_compare', title_ar: 'المقارنة المتوازية: ARN بوليميراز', est_sec: 210 },
  { chapterId: 'u1', domainId: 'd1', chapterLabelAr: 'تركيب البروتين', drill_id: 'd_06_scitext', drill_type: 'copy_doctor', target_checklist: 'chk_scientific_text', title_ar: 'تشريح النص العلمي للاستنساخ', est_sec: 240 },
  { chapterId: 'u1', domainId: 'd1', chapterLabelAr: 'تركيب البروتين', drill_id: 'd_15_schema', drill_type: 'copy_doctor', target_checklist: 'chk_schema', title_ar: 'مخطط التعبير المورثي (رسم vs مخطط)', est_sec: 210 },
  { chapterId: 'u1', domainId: 'd1', chapterLabelAr: 'تركيب البروتين', drill_id: 'd_17_conclusion', drill_type: 'copy_doctor', target_checklist: 'chk_analyse', title_ar: 'صيّاد الاستنتاجات: الوسم الإشعاعي', est_sec: 210 },
  { chapterId: 'u1', domainId: 'd1', chapterLabelAr: 'تركيب البروتين', drill_id: 'd_09_hypo', drill_type: 'copy_doctor', target_checklist: 'chk_hypothesis', title_ar: 'صياغة فرضيات المضادات الحيوية', est_sec: 210 },
  { chapterId: 'u1', domainId: 'd1', chapterLabelAr: 'تركيب البروتين', drill_id: 'd_10_decompose', drill_type: 'task_decomposer', target_checklist: 'chk_complex_validate', title_ar: 'تفكيك مهمة مركّبة: تثبيط الترجمة', est_sec: 240 },
  { chapterId: 'u1', domainId: 'd1', chapterLabelAr: 'تركيب البروتين', drill_id: 'd_11_cement', drill_type: 'connector_lego', target_checklist: 'chk_complex_validate', title_ar: 'ورشة الإسمنت التركيبي (الطفرات)', est_sec: 240 },
  { chapterId: 'u1', domainId: 'd1', chapterLabelAr: 'تركيب البروتين', drill_id: 'd_13_vars', drill_type: 'decision_sprint', target_checklist: 'chk_interpret', title_ar: 'الشاهد والمتغير في تنشيط الأحماض', est_sec: 210 },
  { chapterId: 'u1', domainId: 'd1', chapterLabelAr: 'تركيب البروتين', drill_id: 'd_18_ex3text', drill_type: 'copy_doctor', target_checklist: 'chk_scientific_text', title_ar: 'نص التمرين 3: دمج الدواء في التركيب', est_sec: 240 },
  { chapterId: 'u1', domainId: 'd1', chapterLabelAr: 'تركيب البروتين', drill_id: 'd_16_sprint60', drill_type: 'decision_sprint', target_checklist: 'chk_complex_validate', title_ar: 'سبرنت مراجعة شاملة: تركيب البروتين', est_sec: 180 },

  // U2: العلاقة بين بنية ووظيفة البروتين (Days 13–22)
  { chapterId: 'u2', domainId: 'd1', chapterLabelAr: 'بنية البروتين', drill_id: 'd_u2_phi', drill_type: 'copy_doctor', target_checklist: 'chk_interpret', title_ar: 'تفسير الهجرة الكهربائية و pHi', est_sec: 210 },
  { chapterId: 'u2', domainId: 'd1', chapterLabelAr: 'بنية البروتين', drill_id: 'd_01_context', drill_type: 'context_hunter', target_checklist: 'chk_analyse', title_ar: 'صيد الهدف في تجارب راستوب وأنفيسن', est_sec: 180 },
  { chapterId: 'u2', domainId: 'd1', chapterLabelAr: 'بنية البروتين', drill_id: 'd_05_compare', drill_type: 'connector_lego', target_checklist: 'chk_compare', title_ar: 'مقارنة البنية الأولية والثالثية والرابعية', est_sec: 210 },
  { chapterId: 'u2', domainId: 'd1', chapterLabelAr: 'بنية البروتين', drill_id: 'd_u2_phi', drill_type: 'copy_doctor', target_checklist: 'chk_interpret', title_ar: 'السلوك الأمفوتيري وشحنة الببتيدات', est_sec: 210 },
  { chapterId: 'u2', domainId: 'd1', chapterLabelAr: 'بنية البروتين', drill_id: 'd_04_bridge', drill_type: 'connector_lego', target_checklist: 'chk_interpret', title_ar: 'جسر التفسير: كسر الجسور ثنائية الكبريت', est_sec: 210 },
  { chapterId: 'u2', domainId: 'd1', chapterLabelAr: 'بنية البروتين', drill_id: 'd_17_conclusion', drill_type: 'copy_doctor', target_checklist: 'chk_analyse', title_ar: 'استنتاج العلاقة تتابع ← روابط ← وظيفة', est_sec: 210 },
  { chapterId: 'u2', domainId: 'd1', chapterLabelAr: 'بنية البروتين', drill_id: 'd_06_scitext', drill_type: 'copy_doctor', target_checklist: 'chk_scientific_text', title_ar: 'نص علمي: استقرار البنية الفراغية', est_sec: 240 },
  { chapterId: 'u2', domainId: 'd1', chapterLabelAr: 'بنية البروتين', drill_id: 'd_15_schema', drill_type: 'copy_doctor', target_checklist: 'chk_schema', title_ar: 'مخطط مستويات البنية والروابط المثبتة', est_sec: 210 },
  { chapterId: 'u2', domainId: 'd1', chapterLabelAr: 'بنية البروتين', drill_id: 'd_11_cement', drill_type: 'connector_lego', target_checklist: 'chk_complex_validate', title_ar: 'ربط الطفرة الوراثية بفقدان البنية', est_sec: 240 },
  { chapterId: 'u2', domainId: 'd1', chapterLabelAr: 'بنية البروتين', drill_id: 'd_02_sprint', drill_type: 'decision_sprint', target_checklist: 'chk_complex_validate', title_ar: 'سبرنت تعليمات وحدة البنية والوظيفة', est_sec: 180 },

  // U3: النشاط الإنزيمي للبروتينات (Days 23–35 + Boss 1 on Day 35)
  { chapterId: 'u3', domainId: 'd1', chapterLabelAr: 'الإنزيمات', drill_id: 'd_03_lego', drill_type: 'connector_lego', target_checklist: 'chk_analyse', title_ar: 'ليغو التحليل: منحنيات ExAO (Vi)', est_sec: 210 },
  { chapterId: 'u3', domainId: 'd1', chapterLabelAr: 'الإنزيمات', drill_id: 'd_04_bridge', drill_type: 'connector_lego', target_checklist: 'chk_interpret', title_ar: 'جسر التفسير: تخريب الأميلاز عند 70°C', est_sec: 210 },
  { chapterId: 'u3', domainId: 'd1', chapterLabelAr: 'الإنزيمات', drill_id: 'd_u2_phi', drill_type: 'copy_doctor', target_checklist: 'chk_interpret', title_ar: 'تفسير تأثير pH الوسط على الموقع الفعال', est_sec: 210 },
  { chapterId: 'u3', domainId: 'd1', chapterLabelAr: 'الإنزيمات', drill_id: 'd_05_compare', drill_type: 'connector_lego', target_checklist: 'chk_compare', title_ar: 'مقارنة التخصص المزدوج للإنزيمات', est_sec: 210 },
  { chapterId: 'u3', domainId: 'd1', chapterLabelAr: 'الإنزيمات', drill_id: 'd_09_hypo', drill_type: 'copy_doctor', target_checklist: 'chk_hypothesis', title_ar: 'مصنع الفرضيات: المثبط التنافسي', est_sec: 240 },
  { chapterId: 'u3', domainId: 'd1', chapterLabelAr: 'الإنزيمات', drill_id: 'd_12_doctor', drill_type: 'copy_doctor', target_checklist: 'chk_complex_validate', title_ar: 'المصادقة على فرضية تثبيط الإنزيم', est_sec: 240 },
  { chapterId: 'u3', domainId: 'd1', chapterLabelAr: 'الإنزيمات', drill_id: 'd_13_vars', drill_type: 'decision_sprint', target_checklist: 'chk_interpret', title_ar: 'فخ ميكايليس (Vmax / تشبع المواقع)', est_sec: 210 },
  { chapterId: 'u3', domainId: 'd1', chapterLabelAr: 'الإنزيمات', drill_id: 'd_10_decompose', drill_type: 'task_decomposer', target_checklist: 'chk_complex_validate', title_ar: 'تفكيك تمرين التكامل البنيوي المحفّز', est_sec: 240 },
  { chapterId: 'u3', domainId: 'd1', chapterLabelAr: 'الإنزيمات', drill_id: 'd_15_schema', drill_type: 'copy_doctor', target_checklist: 'chk_schema', title_ar: 'رسم تخطيطي للمعقد [ES] والموقع الفعال', est_sec: 210 },
  { chapterId: 'u3', domainId: 'd1', chapterLabelAr: 'الإنزيمات', drill_id: 'd_17_conclusion', drill_type: 'copy_doctor', target_checklist: 'chk_analyse', title_ar: 'صيّاد الاستنتاجات: ثبات السرعة الأعظمية', est_sec: 210 },
  { chapterId: 'u3', domainId: 'd1', chapterLabelAr: 'الإنزيمات', drill_id: 'd_06_scitext', drill_type: 'copy_doctor', target_checklist: 'chk_scientific_text', title_ar: 'نص علمي: دور البنية في النشاط الإنزيمي', est_sec: 240 },
  { chapterId: 'u3', domainId: 'd1', chapterLabelAr: 'الإنزيمات', drill_id: 'd_16_sprint60', drill_type: 'decision_sprint', target_checklist: 'chk_complex_validate', title_ar: 'مراجعة قبل بوس المرحلة 1', est_sec: 180 },
  { chapterId: 'u3', domainId: 'd1', chapterLabelAr: 'بوس المرحلة 1', drill_id: 'boss_01_ex1', drill_type: 'weekly_boss', target_checklist: 'chk_scientific_text', title_ar: 'بوس 1 · التمرين الأول (5 ن · البروتينات)', est_sec: 2700, paper_mode: true },

  // ========== STAGE 2 (DAYS 36–60) · DOMAIN 1 PART B (U4, U5) · RAYONS X ==========
  // U4: المناعة (Days 36–48)
  { chapterId: 'u4', domainId: 'd1', chapterLabelAr: 'المناعة', drill_id: 'd_u4_immune', drill_type: 'connector_lego', target_checklist: 'chk_complex_validate', title_ar: 'التعاون المناعي: غرفة ماربروك و IL2', est_sec: 240 },
  { chapterId: 'u4', domainId: 'd1', chapterLabelAr: 'المناعة', drill_id: 'd_01_context', drill_type: 'context_hunter', target_checklist: 'chk_analyse', title_ar: 'صيد الهدف في تمارين الذات و CMH', est_sec: 180 },
  { chapterId: 'u4', domainId: 'd1', chapterLabelAr: 'المناعة', drill_id: 'd_05_compare', drill_type: 'connector_lego', target_checklist: 'chk_compare', title_ar: 'مقارنة الرد الخلطي (LB) والخلوي (LT8)', est_sec: 210 },
  { chapterId: 'u4', domainId: 'd1', chapterLabelAr: 'المناعة', drill_id: 'd_08_doctor', drill_type: 'copy_doctor', target_checklist: 'chk_analyse', title_ar: 'لعبة المصحّح: منحنى الأجسام المضادة', est_sec: 240 },
  { chapterId: 'u4', domainId: 'd1', chapterLabelAr: 'المناعة', drill_id: 'd_09_hypo', drill_type: 'copy_doctor', target_checklist: 'chk_hypothesis', title_ar: 'مصنع الفرضيات: العلاج المناعي للسرطان', est_sec: 240 },
  { chapterId: 'u4', domainId: 'd1', chapterLabelAr: 'المناعة', drill_id: 'd_u4_immune', drill_type: 'connector_lego', target_checklist: 'chk_complex_validate', title_ar: 'التعرف المزدوج لـ LTc وإفراز البرفورين', est_sec: 240 },
  { chapterId: 'u4', domainId: 'd1', chapterLabelAr: 'المناعة', drill_id: 'd_10_decompose', drill_type: 'task_decomposer', target_checklist: 'chk_complex_validate', title_ar: 'تفكيك تمرين المعقد المناعي والبلعمة', est_sec: 240 },
  { chapterId: 'u4', domainId: 'd1', chapterLabelAr: 'المناعة', drill_id: 'd_11_cement', drill_type: 'connector_lego', target_checklist: 'chk_complex_validate', title_ar: 'الربط بين CPA و LT4 (تحفيز ذاتي)', est_sec: 240 },
  { chapterId: 'u4', domainId: 'd1', chapterLabelAr: 'المناعة', drill_id: 'd_12_doctor', drill_type: 'copy_doctor', target_checklist: 'chk_complex_validate', title_ar: 'المصادقة في تمارين فيروس VIH/SIDA', est_sec: 240 },
  { chapterId: 'u4', domainId: 'd1', chapterLabelAr: 'المناعة', drill_id: 'd_13_vars', drill_type: 'decision_sprint', target_checklist: 'chk_interpret', title_ar: 'الشاهد والمتغير في نقل المصل واللمفاويات', est_sec: 210 },
  { chapterId: 'u4', domainId: 'd1', chapterLabelAr: 'المناعة', drill_id: 'd_15_schema', drill_type: 'copy_doctor', target_checklist: 'chk_schema', title_ar: 'مخطط تحصيلي للتعاون الخلوي في المناعة', est_sec: 240 },
  { chapterId: 'u4', domainId: 'd1', chapterLabelAr: 'المناعة', drill_id: 'd_18_ex3text', drill_type: 'copy_doctor', target_checklist: 'chk_scientific_text', title_ar: 'نص علمي: إقصاء الخلايا المصابة والسرطانية', est_sec: 270 },
  { chapterId: 'u4', domainId: 'd1', chapterLabelAr: 'المناعة', drill_id: 'd_17_conclusion', drill_type: 'copy_doctor', target_checklist: 'chk_analyse', title_ar: 'فخ المناعة: تنبيه المفتشية على المتمم', est_sec: 210 },

  // U5: الاتصال العصبي (Days 49–60 + Boss 2 on Day 60)
  { chapterId: 'u5', domainId: 'd1', chapterLabelAr: 'الاتصال العصبي', drill_id: 'd_u5_nerve', drill_type: 'connector_lego', target_checklist: 'chk_interpret', title_ar: 'تفسير المشبك المثبّط (GABA وقنوات Cl⁻)', est_sec: 240 },
  { chapterId: 'u5', domainId: 'd1', chapterLabelAr: 'الاتصال العصبي', drill_id: 'd_12_doctor', drill_type: 'copy_doctor', target_checklist: 'chk_complex_validate', title_ar: 'محكمة المصادقة: غاز السارين (AChE)', est_sec: 240 },
  { chapterId: 'u5', domainId: 'd1', chapterLabelAr: 'الاتصال العصبي', drill_id: 'd_20_sarin_decomp', drill_type: 'task_decomposer', target_checklist: 'chk_complex_validate', title_ar: 'تفكيك تمرين السموم المشبكية (السارين)', est_sec: 240 },
  { chapterId: 'u5', domainId: 'd1', chapterLabelAr: 'الاتصال العصبي', drill_id: 'd_03_lego', drill_type: 'connector_lego', target_checklist: 'chk_analyse', title_ar: 'تحليل تسجيلات كمون الراحة (-70 mV)', est_sec: 210 },
  { chapterId: 'u5', domainId: 'd1', chapterLabelAr: 'الاتصال العصبي', drill_id: 'd_04_bridge', drill_type: 'connector_lego', target_checklist: 'chk_interpret', title_ar: 'تفسير كمون العمل (القنوات الفولطية Na⁺/K⁺)', est_sec: 210 },
  { chapterId: 'u5', domainId: 'd1', chapterLabelAr: 'الاتصال العصبي', drill_id: 'd_05_compare', drill_type: 'connector_lego', target_checklist: 'chk_compare', title_ar: 'مقارنة PPSE و PPSI في الإدماج العصبي', est_sec: 210 },
  { chapterId: 'u5', domainId: 'd1', chapterLabelAr: 'الاتصال العصبي', drill_id: 'd_u5_nerve', drill_type: 'connector_lego', target_checklist: 'chk_interpret', title_ar: 'التجميع الفضائي والزمني في القطعة SI', est_sec: 240 },
  { chapterId: 'u5', domainId: 'd1', chapterLabelAr: 'الاتصال العصبي', drill_id: 'd_09_hypo', drill_type: 'copy_doctor', target_checklist: 'chk_hypothesis', title_ar: 'فرضيات تأثير المخدرات (المورفين والأنكيفالين)', est_sec: 240 },
  { chapterId: 'u5', domainId: 'd1', chapterLabelAr: 'الاتصال العصبي', drill_id: 'd_15_schema', drill_type: 'copy_doctor', target_checklist: 'chk_schema', title_ar: 'رسم وظيفي للنقل المشبكي ودور Ca²⁺', est_sec: 240 },
  { chapterId: 'u5', domainId: 'd1', chapterLabelAr: 'الاتصال العصبي', drill_id: 'd_06_scitext', drill_type: 'copy_doctor', target_checklist: 'chk_scientific_text', title_ar: 'نص علمي: البروتينات الغشائية في الاتصال العصبي', est_sec: 240 },
  { chapterId: 'u5', domainId: 'd1', chapterLabelAr: 'الاتصال العصبي', drill_id: 'd_16_sprint60', drill_type: 'decision_sprint', target_checklist: 'chk_complex_validate', title_ar: 'سبرنت ختام المجال 1 (البروتينات كامل)', est_sec: 180 },
  { chapterId: 'u5', domainId: 'd1', chapterLabelAr: 'بوس المرحلة 2', drill_id: 'boss_02_ex2', drill_type: 'weekly_boss', target_checklist: 'chk_complex_validate', title_ar: 'بوس 2 · التمرين الثاني (7 ن · استدلال علمي)', est_sec: 4500, paper_mode: true },

  // ========== STAGE 3 (DAYS 61–85) · DOMAIN 2 (ENERGY) + DOMAIN 3 (GEOLOGY) ==========
  // D2-Photo: التركيب الضوئي (Days 61–69)
  { chapterId: 'd2-photo', domainId: 'd2', chapterLabelAr: 'التركيب الضوئي', drill_id: 'd_d2_photo', drill_type: 'connector_lego', target_checklist: 'chk_analyse', title_ar: 'تحليل منحنيات كالفن (RuDP و APG)', est_sec: 210 },
  { chapterId: 'd2-photo', domainId: 'd2', chapterLabelAr: 'التركيب الضوئي', drill_id: 'd_08_doctor', drill_type: 'copy_doctor', target_checklist: 'chk_analyse', title_ar: 'لعبة المصحّح: تفاعل هيل وانطلاق O₂', est_sec: 240 },
  { chapterId: 'd2-photo', domainId: 'd2', chapterLabelAr: 'التركيب الضوئي', drill_id: 'd_04_bridge', drill_type: 'connector_lego', target_checklist: 'chk_interpret', title_ar: 'تفسير الفسفرة الضوئية وتدرّج H⁺ في التيلاكويد', est_sec: 210 },
  { chapterId: 'd2-photo', domainId: 'd2', chapterLabelAr: 'التركيب الضوئي', drill_id: 'd_05_compare', drill_type: 'connector_lego', target_checklist: 'chk_compare', title_ar: 'مقارنة طيف الامتصاص وطيف النشاط اليخضوري', est_sec: 210 },
  { chapterId: 'd2-photo', domainId: 'd2', chapterLabelAr: 'التركيب الضوئي', drill_id: 'd_09_hypo', drill_type: 'copy_doctor', target_checklist: 'chk_hypothesis', title_ar: 'فرضيات مبيدات الأعشاب (DCMU / باراكوات)', est_sec: 240 },
  { chapterId: 'd2-photo', domainId: 'd2', chapterLabelAr: 'التركيب الضوئي', drill_id: 'd_d2_photo', drill_type: 'connector_lego', target_checklist: 'chk_analyse', title_ar: 'فخ مصدر O₂ (تجربة روبن وكامن ¹⁸O)', est_sec: 210 },
  { chapterId: 'd2-photo', domainId: 'd2', chapterLabelAr: 'التركيب الضوئي', drill_id: 'd_11_cement', drill_type: 'connector_lego', target_checklist: 'chk_complex_validate', title_ar: 'الازدواجية بين الكيموضوئية والكيموحيوية', est_sec: 240 },
  { chapterId: 'd2-photo', domainId: 'd2', chapterLabelAr: 'التركيب الضوئي', drill_id: 'd_15_schema', drill_type: 'copy_doctor', target_checklist: 'chk_schema', title_ar: 'مخطط الصانعة الخضراء وتكامل المرحلتين', est_sec: 240 },
  { chapterId: 'd2-photo', domainId: 'd2', chapterLabelAr: 'التركيب الضوئي', drill_id: 'd_06_scitext', drill_type: 'copy_doctor', target_checklist: 'chk_scientific_text', title_ar: 'نص علمي: تحويل الطاقة الضوئية إلى كامنة', est_sec: 240 },

  // D2-Resp: التنفس والتخمر وحوصلة الطاقة 38 ATP (Days 70–77)
  { chapterId: 'd2-resp', domainId: 'd2', chapterLabelAr: 'التنفس والتخمر', drill_id: 'd_d2_resp', drill_type: 'copy_doctor', target_checklist: 'chk_compare', title_ar: 'المصحّح: التنفس (38 ATP) ضد التخمر (2 ATP)', est_sec: 240 },
  { chapterId: 'd2-resp', domainId: 'd2', chapterLabelAr: 'التنفس والتخمر', drill_id: 'd_03_lego', drill_type: 'connector_lego', target_checklist: 'chk_analyse', title_ar: 'ليغو التحليل: وتيرة التنفس والجهد العضلي', est_sec: 210 },
  { chapterId: 'd2-resp', domainId: 'd2', chapterLabelAr: 'التنفس والتخمر', drill_id: 'd_04_bridge', drill_type: 'connector_lego', target_checklist: 'chk_interpret', title_ar: 'تفسير الفسفرة التأكسدية والسلسلة التنفسية', est_sec: 210 },
  { chapterId: 'd2-resp', domainId: 'd2', chapterLabelAr: 'التنفس والتخمر', drill_id: 'd_13_vars', drill_type: 'decision_sprint', target_checklist: 'chk_interpret', title_ar: 'تجارب الميتوكوندريات المعزولة (غلوكوز vs بيروفيك)', est_sec: 210 },
  { chapterId: 'd2-resp', domainId: 'd2', chapterLabelAr: 'التنفس والتخمر', drill_id: 'd_d2_resp', drill_type: 'copy_doctor', target_checklist: 'chk_compare', title_ar: 'تصفية فخ 32 ATP vs 38 ATP في التصحيح', est_sec: 210 },
  { chapterId: 'd2-resp', domainId: 'd2', chapterLabelAr: 'التنفس والتخمر', drill_id: 'd_10_decompose', drill_type: 'task_decomposer', target_checklist: 'chk_complex_validate', title_ar: 'تفكيك تمرين السموم التنفسية (السيانور و DNP)', est_sec: 240 },
  { chapterId: 'd2-bilan', domainId: 'd2', chapterLabelAr: 'حوصلة الطاقة الخلوية', drill_id: 'd_15_schema', drill_type: 'copy_doctor', target_checklist: 'chk_schema', title_ar: 'مخطط حوصلة التحولات الطاقوية الخلوية', est_sec: 240 },
  { chapterId: 'd2-bilan', domainId: 'd2', chapterLabelAr: 'حوصلة الطاقة الخلوية', drill_id: 'd_18_ex3text', drill_type: 'copy_doctor', target_checklist: 'chk_scientific_text', title_ar: 'نص علمي: آليات هدم الغلوكوز وإنتاج ATP', est_sec: 240 },

  // D3: التكتونية العامة / الجيولوجيا (Days 78–85 + Boss 3 on Day 85)
  { chapterId: 'd3-plates', domainId: 'd3', chapterLabelAr: 'نشاط الصفائح', drill_id: 'd_d3_plates', drill_type: 'context_hunter', target_checklist: 'chk_analyse', title_ar: 'صيد الهدف الجيولوجي: الصفائح ومستوى بينيوف', est_sec: 210 },
  { chapterId: 'd3-plates', domainId: 'd3', chapterLabelAr: 'نشاط الصفائح', drill_id: 'd_05_compare', drill_type: 'connector_lego', target_checklist: 'chk_compare', title_ar: 'التباعد (تناظر مغناطيسي) مقابل التقارب', est_sec: 210 },
  { chapterId: 'd3-plates', domainId: 'd3', chapterLabelAr: 'نشاط الصفائح', drill_id: 'd_17_conclusion', drill_type: 'copy_doctor', target_checklist: 'chk_analyse', title_ar: 'الطاقة الداخلية وتيارات الحمل (U/Th/K)', est_sec: 210 },
  { chapterId: 'd3-earth', domainId: 'd3', chapterLabelAr: 'بنية الأرض P/S', drill_id: 'd_d3_earth', drill_type: 'connector_lego', target_checklist: 'chk_interpret', title_ar: 'تفسير موجات P/S وانقطاع غوتنبرغ (2900 كم)', est_sec: 240 },
  { chapterId: 'd3-earth', domainId: 'd3', chapterLabelAr: 'بنية الأرض P/S', drill_id: 'd_d3_earth', drill_type: 'connector_lego', target_checklist: 'chk_interpret', title_ar: 'فخ الأستينوسفير (صلب مرن LVZ) وموهو وليمان', est_sec: 210 },
  { chapterId: 'd3-struct', domainId: 'd3', chapterLabelAr: 'الغوص والأوفيوليت', drill_id: 'd_d3_struct', drill_type: 'copy_doctor', target_checklist: 'chk_complex_validate', title_ar: 'تحوّل الغابرو (شيست أزرق ← إكلوجيت) وإماهة البرنس', est_sec: 240 },
  { chapterId: 'd3-struct', domainId: 'd3', chapterLabelAr: 'الغوص والأوفيوليت', drill_id: 'd_d3_struct', drill_type: 'copy_doctor', target_checklist: 'chk_complex_validate', title_ar: 'الظهرة (تخفيف الضغط) ضد الغوص + معقّد الأوفيوليت', est_sec: 240 },
  { chapterId: 'd3-struct', domainId: 'd3', chapterLabelAr: 'بوس الطاقة والجيولوجيا', drill_id: 'boss_04_geo_energy', drill_type: 'weekly_boss', target_checklist: 'chk_complex_validate', title_ar: 'بوس 3 · الطاقة والتكتونية العامة (7 ن)', est_sec: 4500, paper_mode: true },

  // ========== STAGE 4 (DAYS 86–100) · FINAL BAC 20/20 SIMULATION SPRINT (J-15 → J-1) ==========
  { chapterId: 'all', domainId: 'all', chapterLabelAr: 'محاكاة الباك', drill_id: 'd_19_picker', drill_type: 'subject_picker', target_checklist: 'chk_complex_validate', title_ar: 'فنّ اختيار الموضوع (1 أم 2) حسب ت3', est_sec: 240 },
  { chapterId: 'all', domainId: 'all', chapterLabelAr: 'محاكاة الباك', drill_id: 'd_16_sprint60', drill_type: 'decision_sprint', target_checklist: 'chk_complex_validate', title_ar: 'سبرنت القرار السريع: كل أفعال الباك', est_sec: 180 },
  { chapterId: 'all', domainId: 'all', chapterLabelAr: 'محاكاة الباك', drill_id: 'd_17_conclusion', drill_type: 'copy_doctor', target_checklist: 'chk_analyse', title_ar: 'تصفية فخ الأرقام داخل الاستنتاج', est_sec: 210 },
  { chapterId: 'all', domainId: 'all', chapterLabelAr: 'محاكاة الباك', drill_id: 'd_08_doctor', drill_type: 'copy_doctor', target_checklist: 'chk_analyse', title_ar: 'تصفية فخ «لأن» داخل سؤال حلّل', est_sec: 210 },
  { chapterId: 'all', domainId: 'all', chapterLabelAr: 'محاكاة الباك', drill_id: 'd_09_hypo', drill_type: 'copy_doctor', target_checklist: 'chk_hypothesis', title_ar: 'تصفية فخ «ربما» في صياغة الفرضيات', est_sec: 210 },
  { chapterId: 'all', domainId: 'all', chapterLabelAr: 'محاكاة الباك', drill_id: 'd_u4_immune', drill_type: 'connector_lego', target_checklist: 'chk_complex_validate', title_ar: 'مسعى علمي مدمج: المناعة والبروتينات', est_sec: 240 },
  { chapterId: 'all', domainId: 'all', chapterLabelAr: 'محاكاة الباك', drill_id: 'd_u5_nerve', drill_type: 'connector_lego', target_checklist: 'chk_interpret', title_ar: 'مسعى علمي مدمج: الإنزيمات والاتصال العصبي', est_sec: 240 },
  { chapterId: 'all', domainId: 'all', chapterLabelAr: 'محاكاة الباك', drill_id: 'd_d2_photo', drill_type: 'connector_lego', target_checklist: 'chk_analyse', title_ar: 'مراجعة سريعة: منحنيات التركيب الضوئي', est_sec: 210 },
  { chapterId: 'all', domainId: 'all', chapterLabelAr: 'محاكاة الباك', drill_id: 'd_d2_resp', drill_type: 'copy_doctor', target_checklist: 'chk_compare', title_ar: 'مراجعة سريعة: 38 ATP ضد 2 ATP', est_sec: 210 },
  { chapterId: 'all', domainId: 'all', chapterLabelAr: 'محاكاة الباك', drill_id: 'd_d3_earth', drill_type: 'connector_lego', target_checklist: 'chk_interpret', title_ar: 'مراجعة سريعة: الجيولوجيا وموجات P/S', est_sec: 210 },
  { chapterId: 'all', domainId: 'all', chapterLabelAr: 'محاكاة الباك', drill_id: 'd_20_sarin_decomp', drill_type: 'task_decomposer', target_checklist: 'DYNAMIC_LOWEST_2', title_ar: 'إغلاق ثغرات الرادار (تلقائي لأضعف مهارتين)', est_sec: 300 },
  { chapterId: 'all', domainId: 'all', chapterLabelAr: 'محاكاة الباك', drill_id: 'd_18_ex3text', drill_type: 'copy_doctor', target_checklist: 'chk_scientific_text', title_ar: 'بروفة النص العلمي التركيبي (5 ن مضمونة)', est_sec: 270 },
  { chapterId: 'all', domainId: 'all', chapterLabelAr: 'محاكاة الباك', drill_id: 'd_15_schema', drill_type: 'copy_doctor', target_checklist: 'chk_schema', title_ar: 'بروفة المخطط الوظيفي النهائي', est_sec: 240 },
  { chapterId: 'all', domainId: 'all', chapterLabelAr: 'محاكاة الباك', drill_id: 'd_19_picker', drill_type: 'subject_picker', target_checklist: 'DYNAMIC_LOWEST_2', title_ar: 'خطة إدارة الوقت 4 سا ونصف يوم الباك', est_sec: 240 },
  { chapterId: 'all', domainId: 'all', chapterLabelAr: 'بوس الباك النهائي', drill_id: 'boss_03_ex3', drill_type: 'weekly_boss', target_checklist: 'chk_complex_validate', title_ar: 'البوس النهائي · التمرين 3 الكامل (8 ن · J-1)', est_sec: 7200, paper_mode: true },
];

const WEEKLY_CHECKPOINT_FOCUS_BY_DAY: Record<
  number,
  { title_ar: string; focus_ar: string; kind: 'weekly' | 'milestone_boss' | 'final_bac'; bonus_radar_pts: number }
> = {
  7: {
    title_ar: 'تقييم أسبوع 1 · فرضيات المضادات الحيوية',
    focus_ar: 'التحقق من إتقان صياغة الفرضية والاستنساخ (و1)',
    kind: 'weekly',
    bonus_radar_pts: 5,
  },
  14: {
    title_ar: 'تقييم أسبوع 2 · تجارب راستوب وأنفيسن',
    focus_ar: 'التحقق من صيد الهدف وعلاقة البنية بالوظيفة (و2)',
    kind: 'weekly',
    bonus_radar_pts: 5,
  },
  21: {
    title_ar: 'تقييم أسبوع 3 · ربط الطفرة بفقدان البنية',
    focus_ar: 'تثبيت الإسمنت التركيبي في وحدتي البروتين (و1–و2)',
    kind: 'weekly',
    bonus_radar_pts: 5,
  },
  28: {
    title_ar: 'تقييم أسبوع 4 · المصادقة على تثبيط الإنزيم',
    focus_ar: 'ضبط التكامل المحفّز والمثبط التنافسي (و3)',
    kind: 'weekly',
    bonus_radar_pts: 5,
  },
  35: {
    title_ar: 'تقييم أسبوع 5 · بوس المرحلة 1 (5 ن)',
    focus_ar: 'امتحان ورقي شامل للوحدات 1–3 (الانتقال إلى أشعة X)',
    kind: 'milestone_boss',
    bonus_radar_pts: 8,
  },
  42: {
    title_ar: 'تقييم أسبوع 6 · المعقد المناعي والبلعمة',
    focus_ar: 'تفكيك المهام المركّبة في الرد الخلطي والخلوي (و4)',
    kind: 'weekly',
    bonus_radar_pts: 5,
  },
  49: {
    title_ar: 'تقييم أسبوع 7 · المشبك المثبّط GABA/Cl⁻',
    focus_ar: 'تثبيت التفسير العصبي وبداية الوحدة 5 (و5)',
    kind: 'weekly',
    bonus_radar_pts: 5,
  },
  56: {
    title_ar: 'تقييم أسبوع 8 · فرضيات المخدرات والمورفين',
    focus_ar: 'ضبط فرضيات السموم والمخدرات قبل بوس المجال 1',
    kind: 'weekly',
    bonus_radar_pts: 5,
  },
  63: {
    title_ar: 'تقييم أسبوع 9 · الفسفرة الضوئية والتيلاكويد',
    focus_ar: 'إتقان المرحلة الكيموضوئية وتدرّج H⁺ (المجال 2)',
    kind: 'weekly',
    bonus_radar_pts: 5,
  },
  70: {
    title_ar: 'تقييم أسبوع 10 · 38 ATP ضد 2 ATP',
    focus_ar: 'المقارنة المنهجية بين التنفس الهوائي والتخمر الكحولي',
    kind: 'weekly',
    bonus_radar_pts: 5,
  },
  77: {
    title_ar: 'تقييم أسبوع 11 · حوصلة التحولات الطاقوية',
    focus_ar: 'نص علمي شامل للمجال 2 والانتقال إلى وضع الباك',
    kind: 'weekly',
    bonus_radar_pts: 5,
  },
  84: {
    title_ar: 'تقييم أسبوع 12 · الغوص والأوفيوليت',
    focus_ar: 'إتقان التكتونية العامة وموجات P/S والماغماتية (المجال 3)',
    kind: 'weekly',
    bonus_radar_pts: 5,
  },
  91: {
    title_ar: 'تقييم أسبوع 13 · المسعى المدمج (مناعة)',
    focus_ar: 'محاكاة حقيقية لتمارين الربط المنهجي الشامل',
    kind: 'weekly',
    bonus_radar_pts: 5,
  },
  98: {
    title_ar: 'تقييم أسبوع 14 · المخطط الوظيفي النهائي',
    focus_ar: 'ضبط آخر تفاصيل المخططات والتحرير قبل ليلة الباك',
    kind: 'weekly',
    bonus_radar_pts: 5,
  },
  100: {
    title_ar: 'التقييم الختامي للباك · البوس النهائي (8 ن)',
    focus_ar: 'امتحان ت3 كامل (ساعتان) للجاهزية 20/20 يوم الباك',
    kind: 'final_bac',
    bonus_radar_pts: 10,
  },
};

export function isWeeklyCheckpointDay(day: number): boolean {
  return (day >= 7 && day <= 98 && day % 7 === 0) || day === TOTAL_BAC_DAYS;
}

export const ROADMAP_100_DAYS: RoadmapDay[] = BLUEPRINTS_100.map((bp, idx) => {
  const day = idx + 1;
  const stage = getStageForDay(day);
  const week = Math.ceil(day / 7);
  const isCheckpoint = isWeeklyCheckpointDay(day);
  const cpSpec = WEEKLY_CHECKPOINT_FOCUS_BY_DAY[day];
  const checkpoint_meta: WeeklyCheckpointMeta | undefined =
    isCheckpoint && cpSpec
      ? {
          week_number: week,
          day,
          title_ar: cpSpec.title_ar,
          focus_ar: cpSpec.focus_ar,
          kind: cpSpec.kind,
          bonus_radar_pts: cpSpec.bonus_radar_pts,
        }
      : undefined;

  return {
    day,
    week,
    stage,
    domainId: bp.domainId,
    chapterId: bp.chapterId,
    chapterLabelAr: bp.chapterLabelAr,
    mode: getFadingModeForDay100(day),
    drill_id: bp.drill_id,
    drill_type: bp.drill_type,
    target_checklist: bp.target_checklist,
    title_ar: bp.title_ar,
    est_sec: bp.est_sec,
    paper_mode: bp.paper_mode,
    is_weekly_checkpoint: isCheckpoint,
    checkpoint_meta,
  };
});

export const WEEKLY_CHECKPOINTS_100: WeeklyCheckpointMeta[] = ROADMAP_100_DAYS.filter(
  (d): d is RoadmapDay & { checkpoint_meta: WeeklyCheckpointMeta } =>
    Boolean(d.is_weekly_checkpoint && d.checkpoint_meta),
).map((d) => d.checkpoint_meta);

export function getWeeklyCheckpointForDay100(day: number): WeeklyCheckpointMeta | null {
  return WEEKLY_CHECKPOINTS_100.find((cp) => cp.day === day) ?? null;
}
