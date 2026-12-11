// src/lib/methodoGapAnalyzer.ts
// Pure, offline-first engine for "تحليل الثغرات المنهجية" (Methodological Gap Analysis).
// Aggregates recurring mistakes recorded during Knowledge Sprints (QCM sprints,
// Bug Hunter, SM-2 flashcard lapses, and methodology traps) and recommends
// concrete drills from DRILL_MAP tailored to the student's recurring weak spots.

import {
  CHECKLISTS,
  CHECKLIST_MAP,
  DRILL_MAP,
  type ChecklistId,
  type DrillPayload,
  type MicroChecklist,
  type UserMethodoState,
} from './methodoEngine';
import { OFFICIAL_UNIT_MAP } from './cahierCorpus';
import type { CurriculumProgress, UnitId } from './curriculumEngine';
import { BAC_MASTERY_TARGET } from './radarStats';

export const SPRINT_ERRORS_STORAGE_KEY = 'kunz_sprint_errors_v1';
const MAX_STORED_SPRINT_ERRORS = 120;

export type SprintErrorSource = 'qcm' | 'bug_hunter';

export interface KnowledgeSprintError {
  id: string;
  source: SprintErrorSource;
  /** Official 3AS SVT unit number (1..11) */
  officialUnitId: number;
  /** Arabic notion / concept label from the missed question */
  notionAr: string;
  /** Short snippet of the missed question for transparent evidence */
  questionSnippetAr: string;
  /** Unix timestamp (ms) */
  recordedAt: number;
}

export interface MethodoGapRecommendation {
  id: string;
  /** Primary methodological skill targeted */
  checklist: MicroChecklist;
  /** Concrete interactive drill from DRILL_MAP */
  drill: DrillPayload;
  /** Human-readable Arabic title for the recommended exercise */
  drillTitleAr: string;
  /** Why the Captain selected this exact exercise */
  reasonAr: string;
  /** Short evidence line (e.g. "3 أخطاء متكررة في وحدة الإنزيمات") */
  evidenceAr: string;
  /** Captain coaching advice for fixing this gap */
  captainTipAr: string;
  /** Severity score used for priority sorting */
  priorityScore: number;
  /** 'sprint_error' | 'trap_history' | 'flashcard_lapse' | 'radar_fallback' */
  signalSource: 'sprint_error' | 'trap_history' | 'flashcard_lapse' | 'radar_fallback';
  /** Number of recurring mistakes / lapses backing this recommendation */
  errorCount: number;
  /** Current score (0..100) in the targeted radar skill */
  currentRadarScore: number;
  /** Optional unit label if tied to a curriculum unit */
  unitLabelAr?: string;
}

export interface MethodoGapReport {
  hasSprintSignals: boolean;
  totalSprintErrors: number;
  totalTrapHits: number;
  totalFlashcardLapses: number;
  topMissedUnits: { unitId: number; titleAr: string; count: number }[];
  topMissedNotions: { notionAr: string; count: number }[];
  captainHeadlineAr: string;
  captainMessageAr: string;
  recommendations: MethodoGapRecommendation[];
}

interface UnitDrillMapping {
  unitId: number;
  checklistId: ChecklistId;
  drillId: string;
  drillTitleAr: string;
  reasonTemplateAr: (unitTitle: string, count: number) => string;
  captainTipAr: string;
}

const LEGACY_TO_OFFICIAL_UNIT: Record<UnitId, number> = {
  u1: 1,
  u2: 2,
  u3: 3,
  u4: 4,
  u5: 5,
  u6: 6,
};

const UNIT_DRILL_MAPPINGS: Record<number, UnitDrillMapping> = {
  1: {
    unitId: 1,
    checklistId: 'chk_analyse',
    drillId: 'd_01_context',
    drillTitleAr: 'صيّاد السياق · آلية تركيب البروتين (و1)',
    reasonTemplateAr: (u, n) =>
      `سجّلت ${n} ${n === 1 ? 'خطأً' : n === 2 ? 'خطأين' : 'أخطاء'} في سبرنت المعارف حول «${u}» — التدريب يثبّت استخراج معطيات الوثيقة قبل التحليل.`,
    captainTipAr:
      'قبل ما تحفظ مراحل الاستنساخ والترجمة، تدرّب على اصطياد الكلمات المفتاحية والشرط التجريبي في السياق.',
  },
  2: {
    unitId: 2,
    checklistId: 'chk_interpret',
    drillId: 'd_u2_phi',
    drillTitleAr: 'طبيب الورقة · بنية ووظيفة البروتين (و2)',
    reasonTemplateAr: (u, n) =>
      `تكرّرت ${n} أخطاء في «${u}» — هذا التمرين يعالج ربط الروابط الكيميائية والـ pHi بفقدان الوظيفة.`,
    captainTipAr:
      'في التفسير البنيوي، اربط دائماً بين نوع الرابطة المتأثرة (شاردية/كبرتية/هيدروجينية) وتشوه الموقع الفعّال.',
  },
  3: {
    unitId: 3,
    checklistId: 'chk_interpret',
    drillId: 'd_04_bridge',
    drillTitleAr: 'ليغو التفسير · التخصص الوظيفي للإنزيمات (و3)',
    reasonTemplateAr: (u, n) =>
      `رصدنا ${n} أخطاء في سبرنت «${u}» — تمرين ليغو الجسر يصحّح الربط السببي لآلية عمل الإنزيم وتثبيطه.`,
    captainTipAr:
      'اربط الملاحظة (انخفاض السرعة الإنزيمية) بآلية التكامل البنيوي والمجموعات الكيميائية للموقع الفعّال.',
  },
  4: {
    unitId: 4,
    checklistId: 'chk_complex_validate',
    drillId: 'd_u4_immune',
    drillTitleAr: 'ليغو التركيب · الدفاع عن الذات والمناعة (و4)',
    reasonTemplateAr: (u, n) =>
      `سجّلت ${n} أخطاء في «${u}» — هذا التمرين يدرّبك على التركيب بين الوثائق والمصادقة على الفرضيات المناعية.`,
    captainTipAr:
      'في تمارين المناعة، قسّم إجابتك إلى استغلال كل شكل ثم اربط دور LT4 والأنترلوكينات في مرحلة التركيب.',
  },
  5: {
    unitId: 5,
    checklistId: 'chk_interpret',
    drillId: 'd_u5_nerve',
    drillTitleAr: 'ليغو التفسير · الاتصال العصبي والمشابك (و5)',
    reasonTemplateAr: (u, n) =>
      `تكرّرت ${n} أخطاء في «${u}» — تمرين المشابك يعالج تفسير عمل القنوات الفولطية والكيميائية وتأثير السموم.`,
    captainTipAr:
      'تتبّع مسار السيالة خطوة بخطوة: قنوات Ca²⁺ ← تحرير المبلّغ ← قنوات Na⁺/Cl⁻ ← PPSE أو PPSI.',
  },
  6: {
    unitId: 6,
    checklistId: 'chk_analyse',
    drillId: 'd_d2_photo',
    drillTitleAr: 'ليغو التحليل · التركيب الضوئي وحلقة كالفن (و6)',
    reasonTemplateAr: (u, n) =>
      `سجّلت ${n} أخطاء في «${u}» — التمرين يضبط تحليل منحنيات APG و RuDP بدقة دون خلط بالاستنتاج.`,
    captainTipAr:
      'افصل بوضوح بين المرحلة الكيموضوئية (التيلاكويد) والمرحلة الكيموحيوية (الحشوة) عند قراءة المنحنى.',
  },
  7: {
    unitId: 7,
    checklistId: 'chk_compare',
    drillId: 'd_d2_resp',
    drillTitleAr: 'طبيب الورقة · المقارنة بين التنفس والتخمر (و7)',
    reasonTemplateAr: (u, n) =>
      `تكرّرت ${n} أخطاء في «${u}» — هذا التمرين يصحّح أخطاء المقارنة المنهجية وحصيلة الـ ATP.`,
    captainTipAr:
      'ضع الحالتين وجهاً لوجه باستعمال «بينما / في حين» مع ذكر الوسط الهوائي واللاهوائي والمردود الطاقوي.',
  },
  8: {
    unitId: 8,
    checklistId: 'chk_analyse',
    drillId: 'd_03_lego',
    drillTitleAr: 'ليغو الروابط · التحولات الطاقوية والبنية الخلوية (و8)',
    reasonTemplateAr: (u, n) =>
      `رصدنا ${n} أخطاء في «${u}» — تمرين الروابط يمنع إقحام عبارات دخيلة أثناء تحليل الوثائق الخلوية.`,
    captainTipAr:
      'صف تغيّرات العضيات والنتائج التجريبية بالوحدات الدقيقة قبل الانتقال إلى الاستنتاج الوظيفي.',
  },
  9: {
    unitId: 9,
    checklistId: 'chk_analyse',
    drillId: 'd_d3_plates',
    drillTitleAr: 'صيّاد السياق · النشاط التكتوني للصفائح (و9)',
    reasonTemplateAr: (u, n) =>
      `سجّلت ${n} أخطاء في «${u}» — التمرين يدرّبك على التقاط المؤشرات التكتونية في السند الجيولوجي.`,
    captainTipAr:
      'حدّد أولاً نوع الحدّ الصفيحي (تباعد / تقارب / غوص) من معطيات السياق قبل الشرح.',
  },
  10: {
    unitId: 10,
    checklistId: 'chk_interpret',
    drillId: 'd_d3_earth',
    drillTitleAr: 'ليغو التفسير · بنية الكرة الأرضية وموجات P/S (و10)',
    reasonTemplateAr: (u, n) =>
      `تكرّرت ${n} أخطاء في «${u}» — تمرين الموجات الزلزالية يرسّخ تفسير الانقطاعات (موهو، غوتنبرغ، ليمان).`,
    captainTipAr:
      'اربط تغيّر سرعة موجات P واختفاء S مباشرة بالحالة الفيزيائية للوسط (صلب، لدن LVZ، سائل).',
  },
  11: {
    unitId: 11,
    checklistId: 'chk_complex_validate',
    drillId: 'd_d3_struct',
    drillTitleAr: 'طبيب الورقة · البنيات الجيولوجية والغوص (و11)',
    reasonTemplateAr: (u, n) =>
      `سجّلت ${n} أخطاء في «${u}» — هذا التمرين يضبط التركيب بين الصخور المتحولة وانصهار البيريدوتيت.`,
    captainTipAr:
      'اذكر بوضوح دور الماء المحرّر من القشرة الغائصة في خفض درجة انصهار البيريدوتيت لتشكيل الماغما.',
  },
};

const TRAP_DRILL_MAPPINGS: Record<
  string,
  {
    checklistId: ChecklistId;
    drillId: string;
    drillTitleAr: string;
    trapLabelAr: string;
    captainTipAr: string;
  }
> = {
  INTERPRET_IN_ANALYSE: {
    checklistId: 'chk_analyse',
    drillId: 'd_08_doctor',
    drillTitleAr: 'طبيب الورقة · إزالة التفسير من التحليل',
    trapLabelAr: 'فخ إدخال التفسير داخل التحليل',
    captainTipAr: 'في التحليل صف ما تراه بالأرقام والوحدات فقط، وأجّل «لأن / يعود إلى» للاستنتاج أو التفسير.',
  },
  NUMBERS_IN_CONCLUSION: {
    checklistId: 'chk_analyse',
    drillId: 'd_17_conclusion',
    drillTitleAr: 'طبيب الورقة · صياغة استنتاج مجرد بلا أرقام',
    trapLabelAr: 'فخ إعادة الأرقام في الاستنتاج',
    captainTipAr: 'الاستنتاج حقيقة علمية مختصرة في سطر واحد تخدم هدف التمرين بدون تكرار الأرقام.',
  },
  INTRUDER_TRAP: {
    checklistId: 'chk_analyse',
    drillId: 'd_03_lego',
    drillTitleAr: 'ليغو الروابط · طرد العبارات الدخيلة',
    trapLabelAr: 'فخ العبارة الدخيلة في التحليل',
    captainTipAr: 'اقرأ كل جملة واسأل نفسك: هل هي ملاحظة من الوثيقة أم تفسير سابق لأوانه؟',
  },
  LEGO_ORDER_SLIP: {
    checklistId: 'chk_compare',
    drillId: 'd_05_compare',
    drillTitleAr: 'ليغو المقارنة · الترتيب المنطقي للخطوات',
    trapLabelAr: 'فخ اختلال ترتيب خطوات المنهجية',
    captainTipAr: 'التزم بالتسلسل الرسمي: التعريف بالوثيقة ← المقارنة بالتناظر ← الاستنتاج.',
  },
  COPY_DOCTOR_TRAP: {
    checklistId: 'chk_complex_validate',
    drillId: 'd_12_doctor',
    drillTitleAr: 'طبيب الورقة · إتمام خطوات المهمة المركّبة',
    trapLabelAr: 'فخ نقص خطوة أساسية في التحرير',
    captainTipAr: 'راجع قائمة المصحّح: استغلال كل شكل ← الربط التركيبي ← المصادقة الصريحة على الفرضيات.',
  },
  SPRINT_TRAP: {
    checklistId: 'chk_complex_validate',
    drillId: 'd_02_sprint',
    drillTitleAr: 'سبرنت القرار السريع · تمييز أفعال التعليمات',
    trapLabelAr: 'فخ التسرّع في قراءة فعل التعليمة',
    captainTipAr: 'ضع خطاً تحت الفعل الأدائي أولاً (حلّل ≠ فسّر ≠ قارن ≠ صادق) قبل البدء بالحل.',
  },
  DECOMPOSER_TRAP: {
    checklistId: 'chk_complex_validate',
    drillId: 'd_10_decompose',
    drillTitleAr: 'مفكّك المهام · تفكيك التعليمة المركّبة',
    trapLabelAr: 'فخ نسيان خطوة فرعية في المهمة المفتوحة',
    captainTipAr: 'في التعليمة المفتوحة، حوّل كل وثيقة إلى خطوة مستقلة قبل كتابة فقرة الربط النهائية.',
  },
  CONTEXT_NEUTRAL_TRAP: {
    checklistId: 'chk_analyse',
    drillId: 'd_01_context',
    drillTitleAr: 'صيّاد السياق · استخراج المشكل والكلمات المفتاحية',
    trapLabelAr: 'فخ إغفال معطى حاسم في السياق',
    captainTipAr: 'السطر الأول من التمرين يخفي نصف الإجابة: اصطد الهدف والعامل التجريبي قبل النظر للأسئلة.',
  },
};

const CHECKLIST_DEFAULT_DRILL: Record<
  ChecklistId,
  { drillId: string; drillTitleAr: string }
> = {
  chk_analyse: {
    drillId: 'd_08_doctor',
    drillTitleAr: 'طبيب الورقة · إتقان التحليل والاستنتاج',
  },
  chk_interpret: {
    drillId: 'd_04_bridge',
    drillTitleAr: 'ليغو الجسر · التفسير والتعليل العلمي',
  },
  chk_compare: {
    drillId: 'd_05_compare',
    drillTitleAr: 'ليغو المقارنة · المقارنة بالتناظر',
  },
  chk_hypothesis: {
    drillId: 'd_09_hypo',
    drillTitleAr: 'طبيب الورقة · صياغة فرضية علمية جازمة',
  },
  chk_complex_validate: {
    drillId: 'd_11_cement',
    drillTitleAr: 'ليغو التركيب · المهمة المركّبة والمصادقة',
  },
  chk_scientific_text: {
    drillId: 'd_06_scitext',
    drillTitleAr: 'طبيب الورقة · هيكلة النص العلمي',
  },
  chk_schema: {
    drillId: 'd_15_schema',
    drillTitleAr: 'طبيب الورقة · الرسم التخطيطي الوظيفي',
  },
};

export function mapLegacyUnitToOfficialNumber(unitId: UnitId): number {
  return LEGACY_TO_OFFICIAL_UNIT[unitId] ?? 1;
}

export function loadKnowledgeSprintErrors(): KnowledgeSprintError[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SPRINT_ERRORS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is KnowledgeSprintError =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof item.id === 'string' &&
          typeof item.officialUnitId === 'number' &&
          typeof item.notionAr === 'string',
      )
      .slice(-MAX_STORED_SPRINT_ERRORS);
  } catch {
    return [];
  }
}

export function saveKnowledgeSprintErrors(errors: KnowledgeSprintError[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      SPRINT_ERRORS_STORAGE_KEY,
      JSON.stringify(errors.slice(-MAX_STORED_SPRINT_ERRORS)),
    );
  } catch {
    // Ignore storage quota / private mode failures
  }
}

export function appendKnowledgeSprintError(
  existing: KnowledgeSprintError[],
  input: Omit<KnowledgeSprintError, 'id' | 'recordedAt'> & { recordedAt?: number },
): KnowledgeSprintError[] {
  const now = input.recordedAt ?? Date.now();
  const unitId = Math.max(1, Math.min(11, Math.round(input.officialUnitId)));
  const snippet = input.questionSnippetAr.trim().slice(0, 120);
  const entry: KnowledgeSprintError = {
    id: `serr_${now}_${Math.random().toString(36).slice(2, 7)}`,
    source: input.source,
    officialUnitId: unitId,
    notionAr: input.notionAr.trim() || `الوحدة ${unitId}`,
    questionSnippetAr: snippet,
    recordedAt: now,
  };
  return [...existing, entry].slice(-MAX_STORED_SPRINT_ERRORS);
}

export function recordKnowledgeSprintError(
  input: Omit<KnowledgeSprintError, 'id' | 'recordedAt'>,
): KnowledgeSprintError[] {
  const next = appendKnowledgeSprintError(loadKnowledgeSprintErrors(), input);
  saveKnowledgeSprintErrors(next);
  return next;
}

export function clearKnowledgeSprintErrors(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(SPRINT_ERRORS_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

function getOfficialUnitTitle(unitId: number): string {
  return OFFICIAL_UNIT_MAP[unitId]?.titre ?? `الوحدة ${unitId}`;
}

/**
 * Pure deterministic gap analyzer: combines recurring Knowledge Sprint errors,
 * recorded methodology traps, SM-2 flashcard lapses, and stored radar_scores
 * to propose up to 3 targeted drills from DRILL_MAP.
 */
export function analyzeMethodologicalGaps(params: {
  methodoState: UserMethodoState;
  sprintErrors: KnowledgeSprintError[];
  curriculumProgress?: CurriculumProgress;
  maxRecommendations?: number;
}): MethodoGapReport {
  const {
    methodoState,
    sprintErrors,
    curriculumProgress,
    maxRecommendations = 3,
  } = params;

  const unitCounts = new Map<number, number>();
  const notionCounts = new Map<string, number>();

  for (const err of sprintErrors) {
    const u = Math.max(1, Math.min(11, Math.round(err.officialUnitId)));
    unitCounts.set(u, (unitCounts.get(u) ?? 0) + 1);
    const n = err.notionAr.trim();
    if (n) {
      notionCounts.set(n, (notionCounts.get(n) ?? 0) + 1);
    }
  }

  // Count SM-2 flashcard lapses as secondary knowledge friction signals
  let totalFlashcardLapses = 0;
  if (curriculumProgress?.flashcard_reviews) {
    for (const rec of Object.values(curriculumProgress.flashcard_reviews)) {
      if (rec && typeof rec.lapses === 'number' && rec.lapses > 0) {
        totalFlashcardLapses += rec.lapses;
      }
    }
  }

  const totalTrapHits = methodoState.frequent_traps_hit.reduce(
    (sum, t) => sum + Math.max(0, t.count),
    0,
  );

  const topMissedUnits = Array.from(unitCounts.entries())
    .sort((a, b) => b[1] - a[1] || a[0] - b[0])
    .slice(0, 4)
    .map(([unitId, count]) => ({
      unitId,
      titleAr: getOfficialUnitTitle(unitId),
      count,
    }));

  const topMissedNotions = Array.from(notionCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([notionAr, count]) => ({ notionAr, count }));

  const candidates: MethodoGapRecommendation[] = [];
  const usedDrillIds = new Set<string>();

  // 1. Primary signal: Recurring Knowledge Sprint errors grouped by official unit
  for (const unitStat of topMissedUnits) {
    const mapping = UNIT_DRILL_MAPPINGS[unitStat.unitId] ?? UNIT_DRILL_MAPPINGS[1];
    const drill = DRILL_MAP[mapping.drillId];
    const checklist = CHECKLIST_MAP[mapping.checklistId];
    if (!drill || !checklist || usedDrillIds.has(drill.drill_id)) continue;

    const currentScore = Math.round(methodoState.radar_scores[checklist.id] ?? 30);
    const gapBonus = Math.max(0, BAC_MASTERY_TARGET - currentScore) * 0.4;
    usedDrillIds.add(drill.drill_id);

    candidates.push({
      id: `gap-unit-${unitStat.unitId}`,
      checklist,
      drill,
      drillTitleAr: mapping.drillTitleAr,
      reasonAr: mapping.reasonTemplateAr(unitStat.titleAr, unitStat.count),
      evidenceAr: `${unitStat.count} ${unitStat.count === 1 ? 'خطأ' : 'أخطاء'} في سبرنت «${unitStat.titleAr}»`,
      captainTipAr: mapping.captainTipAr,
      priorityScore: unitStat.count * 25 + gapBonus,
      signalSource: 'sprint_error',
      errorCount: unitStat.count,
      currentRadarScore: currentScore,
      unitLabelAr: `الوحدة ${unitStat.unitId} · ${unitStat.titleAr}`,
    });
  }

  // 2. Secondary signal: Recurring methodological traps hit during sprints & drills
  const sortedTraps = [...methodoState.frequent_traps_hit]
    .filter((t) => t.count > 0 && TRAP_DRILL_MAPPINGS[t.trap_code])
    .sort((a, b) => b.count - a.count);

  for (const trap of sortedTraps) {
    const mapping = TRAP_DRILL_MAPPINGS[trap.trap_code];
    const drill = DRILL_MAP[mapping.drillId];
    const checklist = CHECKLIST_MAP[mapping.checklistId];
    if (!drill || !checklist || usedDrillIds.has(drill.drill_id)) continue;

    const currentScore = Math.round(methodoState.radar_scores[checklist.id] ?? 30);
    usedDrillIds.add(drill.drill_id);

    candidates.push({
      id: `gap-trap-${trap.trap_code}`,
      checklist,
      drill,
      drillTitleAr: mapping.drillTitleAr,
      reasonAr: `تكرّر «${mapping.trapLabelAr}» ${trap.count} ${trap.count === 1 ? 'مرة' : 'مرات'} في تدريباتك السابقة — هذا التمرين يعالجه مباشرة.`,
      evidenceAr: `تكرّر الفخ ${trap.count}× · مهارة ${checklist.short_ar}`,
      captainTipAr: mapping.captainTipAr,
      priorityScore: trap.count * 22 + Math.max(0, BAC_MASTERY_TARGET - currentScore) * 0.35,
      signalSource: 'trap_history',
      errorCount: trap.count,
      currentRadarScore: currentScore,
    });
  }

  // 3. Fallback / completion to always fill up to maxRecommendations using lowest radar skills
  const weakestChecklists = [...CHECKLISTS].sort(
    (a, b) =>
      (methodoState.radar_scores[a.id] ?? 30) - (methodoState.radar_scores[b.id] ?? 30),
  );

  for (const chk of weakestChecklists) {
    if (candidates.length >= maxRecommendations) break;
    const def = CHECKLIST_DEFAULT_DRILL[chk.id];
    const drill = DRILL_MAP[def.drillId];
    if (!drill || usedDrillIds.has(drill.drill_id)) continue;

    const currentScore = Math.round(methodoState.radar_scores[chk.id] ?? 30);
    usedDrillIds.add(drill.drill_id);

    candidates.push({
      id: `gap-radar-${chk.id}`,
      checklist: chk,
      drill,
      drillTitleAr: def.drillTitleAr,
      reasonAr: `مستواك الحالي في «${chk.title_ar}» هو ${currentScore}% (أقل من هدف الباك ${BAC_MASTERY_TARGET}%) — تمرين مركّز لرفع الرصيد.`,
      evidenceAr: `رصيد الرادار ${currentScore}% · الفجوة ${Math.max(0, BAC_MASTERY_TARGET - currentScore)}%`,
      captainTipAr: chk.darija_tip_ar,
      priorityScore: Math.max(1, BAC_MASTERY_TARGET - currentScore) * 0.5,
      signalSource: totalFlashcardLapses > 0 && sprintErrors.length === 0 ? 'flashcard_lapse' : 'radar_fallback',
      errorCount: 0,
      currentRadarScore: currentScore,
    });
  }

  const recommendations = candidates
    .sort((a, b) => b.priorityScore - a.priorityScore)
    .slice(0, maxRecommendations);

  const hasSprintSignals = sprintErrors.length > 0 || totalTrapHits > 0;

  let captainHeadlineAr: string;
  let captainMessageAr: string;

  if (sprintErrors.length > 0) {
    const primaryUnit = topMissedUnits[0];
    const primaryNotion = topMissedNotions[0];
    captainHeadlineAr = `كوتش سينا · رصدنا ${sprintErrors.length} ${sprintErrors.length === 1 ? 'ثغرة' : 'ثغرات'} من سبرنتات المعارف السابقة`;
    captainMessageAr = primaryUnit
      ? `تتركّز أخطاؤك المتكررة في «${primaryUnit.titleAr}» (${primaryUnit.count}×)${primaryNotion ? ` خاصة حول «${primaryNotion.notionAr}»` : ''}. اخترتُ لك هذه التمارين المنهجية الدقيقة لتحويل كل خطأ معرفي إلى نقاط مضمونة يوم الباك!`
      : `حلّلتُ أخطاءك المسجّلة في سبرنتات المعارف واخترتُ لك أدق التمارين لسدّ الثغرات المنهجية فوراً.`;
  } else if (totalTrapHits > 0) {
    captainHeadlineAr = `كوتش سينا · تحليل الفخاخ المنهجية المتكررة (${totalTrapHits})`;
    captainMessageAr = `رصدنا ${totalTrapHits} فخاً متكرراً في تدريباتك السابقة. ابدأ بأول تمرين مقترح لتثبيت المنهجية، وخُض سبرنت معارف في قسم «تدرّب» لربط أخطاء الدروس أيضاً.`;
  } else {
    const weakest = weakestChecklists[0];
    const weakestScore = Math.round(methodoState.radar_scores[weakest.id] ?? 30);
    captainHeadlineAr = 'كوتش سينا · خطة سدّ الثغرات حسب الرادار الحالي';
    captainMessageAr = `لم تُسجّل بعد أخطاء في سبرنتات المعارف — لذلك اقترحتُ لك تمارين تبدأ بأضعف مهارة في رادارك («${weakest.title_ar}» · ${weakestScore}%). كل خطأ تسجّله في سبرنتات قسم «تدرّب» سيُحدّث هذا التحليل تلقائياً!`;
  }

  return {
    hasSprintSignals,
    totalSprintErrors: sprintErrors.length,
    totalTrapHits,
    totalFlashcardLapses,
    topMissedUnits,
    topMissedNotions,
    captainHeadlineAr,
    captainMessageAr,
    recommendations,
  };
}
