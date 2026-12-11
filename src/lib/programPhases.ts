// src/lib/programPhases.ts
// Pure school-curriculum phase & unit scoping engine for BAC SVT Algérie (3AS).
// Enforces progressive, phase-by-phase revision across Domains 1 -> 2 -> 3
// and their official Units (1..5, 6..8, 9..11) so a student NEVER reviews unseen future units.

import {
  DOMAIN_MAP,
  NATIONAL_DOMAINS,
  PROGRAM_CHAPTERS,
  getChaptersByDomain,
  getProgramChapter,
  type DomainId,
  type ProgramChapter,
  type ProgramChapterId,
} from '../data/nationalProgramData';
import {
  CAHIER_FLASHCARDS,
  CAHIER_QCM,
  CAHIER_RAPPEL_PROMPTS,
  RECALL_CONCEPTS_META,
  type CahierFlashcardItem,
  type CahierQcmItem,
  type RecallConceptMeta,
} from './cahierCorpus';
import {
  BUG_HUNTERS,
  type BugHunterItem,
  type UnitId,
} from './curriculumEngine';
import {
  SILVER_BAC_CASES,
  type SilverBacCaseStudy,
} from '../data/silverSeriesEnrichment';
import { SILVER_BOOK_EXTRA_CASES } from '../data/silverMethodoExercises';
import {
  ALL_TEXTBOOK_EXERCISES,
  type TextbookExercise,
} from '../data/officialTextbookData';

export type ChapterScope = ProgramChapterId | 'all_in_domain';

export interface ProgramPhaseScope {
  domainId: DomainId;
  chapterId: ChapterScope;
}

export interface PhaseConsignePreset {
  id: string;
  domainId: DomainId;
  chapterId: ProgramChapterId;
  label: string;
  text: string;
}

export interface PhaseResourceCounts {
  flashcards: number;
  qcm: number;
  recallConcepts: number;
  recallPrompts: number;
  silverCases: number;
  textbookExercises: number;
  bugHunters: number;
}

export const DEFAULT_PROGRAM_SCOPE: ProgramPhaseScope = {
  domainId: 'd1',
  chapterId: 'u1',
};

const SCOPE_STORAGE_KEY = 'kunz_program_phase_scope_v1';

/** Maps every official ProgramChapterId to its official curriculum unit number (1..11). */
export const CHAPTER_TO_OFFICIAL_UNIT_NUM: Record<ProgramChapterId, number> = {
  u1: 1,
  u2: 2,
  u3: 3,
  u4: 4,
  u5: 5,
  'd2-photo': 6,
  'd2-resp': 7,
  'd2-bilan': 8,
  'd3-plates': 9,
  'd3-earth': 10,
  'd3-struct': 11,
};

/** Reverse map from official unit number (1..11) to ProgramChapterId. */
export const OFFICIAL_UNIT_NUM_TO_CHAPTER: Record<number, ProgramChapterId> = {
  1: 'u1',
  2: 'u2',
  3: 'u3',
  4: 'u4',
  5: 'u5',
  6: 'd2-photo',
  7: 'd2-resp',
  8: 'd2-bilan',
  9: 'd3-plates',
  10: 'd3-earth',
  11: 'd3-struct',
};

/** Official unit numbers per National Domain (Phase 1, 2, 3). */
export const DOMAIN_OFFICIAL_UNIT_NUMS: Record<DomainId, number[]> = {
  d1: [1, 2, 3, 4, 5],
  d2: [6, 7, 8],
  d3: [9, 10, 11],
};

/** Returns the numeric Domain index (1, 2, or 3) for a DomainId. */
export function getDomainPhaseNumber(domainId: DomainId): 1 | 2 | 3 {
  if (domainId === 'd2') return 2;
  if (domainId === 'd3') return 3;
  return 1;
}

/** Returns the DomainId that owns a given ProgramChapterId. */
export function getDomainForChapter(chapterId: ProgramChapterId): DomainId {
  return getProgramChapter(chapterId).domainId;
}

/** Validates and normalizes a scope so chapterId always belongs to domainId. */
export function normalizeProgramScope(
  scope: Partial<ProgramPhaseScope> | null | undefined,
  allowedDomains: DomainId[] = ['d1', 'd2', 'd3'],
): ProgramPhaseScope {
  const safeDomains = allowedDomains.length > 0 ? allowedDomains : (['d1'] as DomainId[]);
  const rawDomain = scope?.domainId;
  const domainId: DomainId =
    rawDomain && safeDomains.includes(rawDomain) ? rawDomain : safeDomains[0];

  const domainChapters = DOMAIN_MAP[domainId].chapterIds;
  const rawChapter = scope?.chapterId;
  if (rawChapter === 'all_in_domain') {
    return { domainId, chapterId: 'all_in_domain' };
  }
  if (rawChapter && domainChapters.includes(rawChapter)) {
    return { domainId, chapterId: rawChapter };
  }
  return { domainId, chapterId: domainChapters[0] };
}

/** Loads persisted school-phase scope from localStorage (defaults to Domain 1 · Unit 1). */
export function loadProgramScope(
  allowedDomains: DomainId[] = ['d1', 'd2', 'd3'],
): ProgramPhaseScope {
  if (typeof window === 'undefined') {
    return normalizeProgramScope(DEFAULT_PROGRAM_SCOPE, allowedDomains);
  }
  try {
    const raw = window.localStorage.getItem(SCOPE_STORAGE_KEY);
    if (!raw) return normalizeProgramScope(DEFAULT_PROGRAM_SCOPE, allowedDomains);
    const parsed = JSON.parse(raw) as Partial<ProgramPhaseScope>;
    return normalizeProgramScope(parsed, allowedDomains);
  } catch {
    return normalizeProgramScope(DEFAULT_PROGRAM_SCOPE, allowedDomains);
  }
}

/** Saves school-phase scope to localStorage so Taalam & Manhadjiya stay synced. */
export function saveProgramScope(scope: ProgramPhaseScope): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SCOPE_STORAGE_KEY, JSON.stringify(scope));
  } catch {
    // Ignore storage quota or private mode failures
  }
}

/** Returns the exact official unit numbers (1..11) allowed by a Domain + Unit scope. */
export function getAllowedOfficialUnitNums(
  domainId: DomainId,
  chapterId: ChapterScope,
): number[] {
  if (chapterId === 'all_in_domain') {
    return [...DOMAIN_OFFICIAL_UNIT_NUMS[domainId]];
  }
  const ch = getProgramChapter(chapterId);
  if (ch.domainId !== domainId) {
    return [...DOMAIN_OFFICIAL_UNIT_NUMS[domainId]];
  }
  return [CHAPTER_TO_OFFICIAL_UNIT_NUM[chapterId]];
}

/** Returns the exact ProgramChapterIds allowed by a Domain + Unit scope. */
export function getAllowedChapterIds(
  domainId: DomainId,
  chapterId: ChapterScope,
): ProgramChapterId[] {
  const domainChapters = DOMAIN_MAP[domainId].chapterIds;
  if (chapterId === 'all_in_domain' || !domainChapters.includes(chapterId)) {
    return [...domainChapters];
  }
  return [chapterId];
}

/** Maps a Domain + Unit scope to legacy UnitId list ('u1'..'u6') for Bug Hunters / Visual Plates. */
export function getAllowedLegacyUnitIds(
  domainId: DomainId,
  chapterId: ChapterScope,
): UnitId[] {
  const chapters = getAllowedChapterIds(domainId, chapterId);
  const set = new Set<UnitId>();
  for (const cid of chapters) {
    const linked = getProgramChapter(cid).linkedUnitId;
    if (linked) set.add(linked);
  }
  return Array.from(set);
}

/** Human-readable Arabic label for the currently selected Domain/Unit phase. */
export function getScopeBadgeLabelAr(scope: ProgramPhaseScope): string {
  const dom = DOMAIN_MAP[scope.domainId];
  if (scope.chapterId === 'all_in_domain') {
    return `${dom.codeAr} (${dom.trimesterAr}) · كل وحدات ${dom.shortAr}`;
  }
  const ch = getProgramChapter(scope.chapterId);
  return `${dom.codeAr} · ${ch.officialUnitNum}: ${ch.shortAr}`;
}

/** Filters flashcards strictly to the selected Domain (1..3) and Unit. Zero cross-domain leaks. */
export function filterFlashcardsByPhase(
  cards: ReadonlyArray<CahierFlashcardItem>,
  domainId: DomainId,
  chapterId: ChapterScope,
): CahierFlashcardItem[] {
  const allowed = new Set(getAllowedOfficialUnitNums(domainId, chapterId));
  return cards.filter((c) => allowed.has(c.unitId));
}

/** Filters QCM questions strictly to the selected Domain (1..3) and Unit. Zero cross-domain leaks. */
export function filterQcmByPhase(
  questions: ReadonlyArray<CahierQcmItem>,
  domainId: DomainId,
  chapterId: ChapterScope,
): CahierQcmItem[] {
  const allowed = new Set(getAllowedOfficialUnitNums(domainId, chapterId));
  return questions.filter((q) => allowed.has(q.unitId));
}

/**
 * Filters Spaced-Recall concepts strictly within the active Domain (1..3) and Unit.
 * If a specific sub-unit (e.g. Unit 7, 8, or 11) has no dedicated concept in the 16-concept bank,
 * it gracefully falls back ONLY to concepts of the SAME Domain — never leaking unstudied Domains!
 */
export function filterRecallConceptsByPhase(
  concepts: ReadonlyArray<RecallConceptMeta>,
  domainId: DomainId,
  chapterId: ChapterScope,
): { concepts: RecallConceptMeta[]; usedDomainFallback: boolean } {
  const exactNums = new Set(getAllowedOfficialUnitNums(domainId, chapterId));
  const exactMatches = concepts.filter((c) => exactNums.has(c.unitId));
  if (exactMatches.length > 0) {
    return { concepts: exactMatches, usedDomainFallback: false };
  }
  const domainNums = new Set(DOMAIN_OFFICIAL_UNIT_NUMS[domainId]);
  const domainMatches = concepts.filter((c) => domainNums.has(c.unitId));
  return { concepts: domainMatches, usedDomainFallback: true };
}

/** Filters Bug Hunters strictly to the active Domain (1..3) and Unit. */
export function filterBugHuntersByPhase(
  bugs: ReadonlyArray<BugHunterItem>,
  domainId: DomainId,
  chapterId: ChapterScope,
): BugHunterItem[] {
  const allowedLegacy = new Set(getAllowedLegacyUnitIds(domainId, chapterId));
  if (allowedLegacy.size === 0) return [];
  return bugs.filter((b) => allowedLegacy.has(b.unit_id));
}

/** Filters Silver/Morafik BAC Case Studies strictly to the active Domain (1..3) and Unit. */
export function filterSilverCasesByPhase(
  cases: ReadonlyArray<SilverBacCaseStudy>,
  domainId: DomainId,
  chapterId: ChapterScope,
): SilverBacCaseStudy[] {
  const allowedChapters = new Set(getAllowedChapterIds(domainId, chapterId));
  return cases.filter((c) => allowedChapters.has(c.chapterId));
}

/** Filters Official Textbook Exercises strictly to the active Domain (1..3) and Unit. */
export function filterTextbookExercisesByPhase(
  exercises: ReadonlyArray<TextbookExercise>,
  domainId: DomainId,
  chapterId: ChapterScope,
): TextbookExercise[] {
  const allowedChapters = new Set(getAllowedChapterIds(domainId, chapterId));
  return exercises.filter((ex) => allowedChapters.has(ex.chapterId));
}

/** Unit-aligned BAC methodology consignes for every Domain 1..3 and Unit 1..11. */
export const PHASE_METHODOLOGY_CONSIGNES: ReadonlyArray<PhaseConsignePreset> = [
  // DOMAIN 1: التخصص الوظيفي للبروتينات (الوحدات 1..5)
  {
    id: 'cons_u1_rifampicine',
    domainId: 'd1',
    chapterId: 'u1',
    label: 'و1 · نص علمي (الريفاميسين)',
    text: 'لخّص في نص علمي آلية تركيب البروتين مبيّناً مستوى تأثير المضاد الحيوي الريفاميسين على الاستنساخ.',
  },
  {
    id: 'cons_u1_amanitine',
    domainId: 'd1',
    chapterId: 'u1',
    label: 'و1 · استغلال وثيقة (α-أمانيتين)',
    text: 'باستغلالك للوثيقة (1)، حلّل تغيّرات نسبة تركيب الـ ARNm بوجود α-أمانيتين ثم استنتج آلية تأثيره.',
  },
  {
    id: 'cons_u2_anfinsen',
    domainId: 'd1',
    chapterId: 'u2',
    label: 'و2 · تفسير (تجربة أنفينسن)',
    text: 'باستغلالك لنتائج تجربة أنفينسن، فسّر فقدان إنزيم الريبونوكلياز لنشاطه عند إضافة اليوريا والـ β-مركبتوإيثانول ثم استعادته.',
  },
  {
    id: 'cons_u2_phi',
    domainId: 'd1',
    chapterId: 'u2',
    label: 'و2 · مقارنة (الهجرة الكهربائية و pHi)',
    text: 'قارن سلوك الحمضين الأمينيين Glu و Lys عند pH = 6 واستنتج الخاصية الأمفوتيرية للأحماض الأمينية.',
  },
  {
    id: 'cons_u3_inhib',
    domainId: 'd1',
    chapterId: 'u3',
    label: 'و3 · مهمة مركّبة (المثبّط التنافسي)',
    text: 'باستغلالك للوثيقة (2)، اشرح سبب تناقص السرعة الابتدائية للتفاعل الإنزيمي بوجود المثبّط التنافسي وصادق على الفرضية.',
  },
  {
    id: 'cons_u3_ph_temp',
    domainId: 'd1',
    chapterId: 'u3',
    label: 'و3 · تحليل منحنى (تأثير pH والحرارة)',
    text: 'حلّل منحنى تغيّر النشاط الإنزيمي بدلالة درجة الـ pH ثم فسّر انعدام النشاط عند القيم المتطرفة.',
  },
  {
    id: 'cons_u4_cmh',
    domainId: 'd1',
    chapterId: 'u4',
    label: 'و4 · استدلال (رفض الطعم و CMH)',
    text: 'باستغلالك للوثيقة (3)، برّر رفض الطعم الجلدي بين فئران من سلالتين مختلفتين مبيّناً دور جزيئات الـ CMH والخلايا LTc.',
  },
  {
    id: 'cons_u4_vih',
    domainId: 'd1',
    chapterId: 'u4',
    label: 'و4 · نص علمي (فيروس VIH والعجز المناعي)',
    text: 'بيّن في نص علمي كيف يؤدّي استهداف فيروس VIH للخلايا اللمفاوية LT4 إلى عجز في الاستجابتين الخلطية والخلوية.',
  },
  {
    id: 'cons_u5_sarin',
    domainId: 'd1',
    chapterId: 'u5',
    label: 'و5 · مهمة مركّبة (غاز السارين)',
    text: 'باستغلالك للوثيقة (2)، اشرح سبب التشنّج العضلي بوجود السارين (مثبّط الأستيل كولين إستيراز) وصادق على الفرضيات.',
  },
  {
    id: 'cons_u5_integration',
    domainId: 'd1',
    chapterId: 'u5',
    label: 'و5 · تحليل تسجيلات (الإدماج العصبي)',
    text: 'حلّل التسجيلات الكهربائية المحصّل عليها في العصبون المحرّك (PPSE و PPSI) واستنتج دوره الإدماجي.',
  },
  // DOMAIN 2: التحولات الطاقوية (الوحدات 6..8)
  {
    id: 'cons_u6_calvin',
    domainId: 'd2',
    chapterId: 'd2-photo',
    label: 'و6 · تحليل منحنى (حلقة كالفن)',
    text: 'حلّل معطيات الوثيقة (3) التي تمثل تغيّر شدة الإشعاع في APG و RuDP عند قطع CO₂ وعند الظلام ثم استنتج العلاقة بين المرحلتين.',
  },
  {
    id: 'cons_u6_hill',
    domainId: 'd2',
    chapterId: 'd2-photo',
    label: 'و6 · تفسير (تفاعل هيل والطور الكيموضوئي)',
    text: 'فسّر انطلاق O₂ في وجود الضوء وكاشف هيل (مستقبل إلكترونات) ثم استنتج مصدر الأكسجين المنطلق في التركيب الضوئي.',
  },
  {
    id: 'cons_u7_resp',
    domainId: 'd2',
    chapterId: 'd2-resp',
    label: 'و7 · استدلال (السلسلة التنفسية و ATP)',
    text: 'باستغلالك للوثيقة (2)، اشرح كيف يؤدّي السيانور إلى توقّف استهلاك O₂ وانخفاض إنتاج الـ ATP في الميتوكوندري.',
  },
  {
    id: 'cons_u7_ferm',
    domainId: 'd2',
    chapterId: 'd2-resp',
    label: 'و7 · مقارنة (التنفس والتخمّر الكحولي)',
    text: 'قارن المردود الطاقوي للتنفس والتخمّر الكحولي عند الخميرة ثم علّل اختلاف كمية الـ ATP المنتجة (38 مقابل 2).',
  },
  {
    id: 'cons_u8_bilan',
    domainId: 'd2',
    chapterId: 'd2-bilan',
    label: 'و8 · نص علمي (حوصلة التحولات الطاقوية)',
    text: 'لخّص في نص علمي التكامل الوظيفي بين الصانعة الخضراء والميتوكوندري في تحويل الطاقة على المستوى ما فوق البنية الخلوية.',
  },
  // DOMAIN 3: التكتونية العامة - الجيولوجيا (الوحدات 9..11)
  {
    id: 'cons_u9_subduction',
    domainId: 'd3',
    chapterId: 'd3-plates',
    label: 'و9 · تفسير (الغوص وتشكّل الماغما)',
    text: 'باستغلالك للوثيقة (12)، فسّر دور الماء المحرّر من القشرة المحيطية الغائصة في انصهار البيريدوتيت وتشكّل الماغما الأنديزيتية.',
  },
  {
    id: 'cons_u9_dorsale',
    domainId: 'd3',
    chapterId: 'd3-plates',
    label: 'و9 · تحليل (الظهرة وتباعد الصفائح)',
    text: 'حلّل توزع عمر الرسوبيات والاختلالات المغناطيسية على جانبي الظهرة المحيطية واستنتج آلية اتساع قاع المحيط.',
  },
  {
    id: 'cons_u10_seismic',
    domainId: 'd3',
    chapterId: 'd3-earth',
    label: 'و10 · تحليل منحنى (الموجات الزلزالية P و S)',
    text: 'حلّل تغيّرات سرعة الموجات الزلزالية P و S بدلالة العمق ثم استنتج الانقطاعات الرئيسية وبنية الكرة الأرضية (LVZ، النواة الخارجية).',
  },
  {
    id: 'cons_u11_struct',
    domainId: 'd3',
    chapterId: 'd3-struct',
    label: 'و11 · استدلال (سلاسل التصادم والأوفيوليت)',
    text: 'باستغلالك للوثيقة الجيولوجية، بيّن أن وجود مركب الأوفيوليت والتحوّل عالي الضغط دليل على اختفاء محيط قديم وتشكل سلسلة جبلية.',
  },
];

/** Returns methodology consigne presets strictly scoped to the student's current Domain & Unit. */
export function getManhadjiyaConsignesForPhase(
  domainId: DomainId,
  chapterId: ChapterScope,
): PhaseConsignePreset[] {
  const allowedChapters = new Set(getAllowedChapterIds(domainId, chapterId));
  return PHASE_METHODOLOGY_CONSIGNES.filter((p) => allowedChapters.has(p.chapterId));
}

/** Computes exact resource counts for a Domain or specific Unit so UI cards display live totals. */
export function getPhaseResourceCounts(
  domainId: DomainId,
  chapterId: ChapterScope,
): PhaseResourceCounts {
  const flashcards = filterFlashcardsByPhase(CAHIER_FLASHCARDS, domainId, chapterId).length;
  const qcm = filterQcmByPhase(CAHIER_QCM, domainId, chapterId).length;
  const recallFilter = filterRecallConceptsByPhase(RECALL_CONCEPTS_META, domainId, chapterId);
  const conceptSet = new Set(recallFilter.concepts.map((c) => c.conceptId));
  const recallPrompts = CAHIER_RAPPEL_PROMPTS.filter((p) => conceptSet.has(p.conceptId)).length;
  const silverCases = filterSilverCasesByPhase(
    [...SILVER_BAC_CASES, ...SILVER_BOOK_EXTRA_CASES],
    domainId,
    chapterId,
  ).length;
  const textbookExercises = filterTextbookExercisesByPhase(
    ALL_TEXTBOOK_EXERCISES,
    domainId,
    chapterId,
  ).length;
  const bugHunters = filterBugHuntersByPhase(BUG_HUNTERS, domainId, chapterId).length;

  return {
    flashcards,
    qcm,
    recallConcepts: recallFilter.concepts.length,
    recallPrompts,
    silverCases,
    textbookExercises,
    bugHunters,
  };
}

/** Convenience re-exports for phase UI components. */
export {
  NATIONAL_DOMAINS,
  DOMAIN_MAP,
  PROGRAM_CHAPTERS,
  getChaptersByDomain,
  getProgramChapter,
  type DomainId,
  type ProgramChapter,
  type ProgramChapterId,
};
