// src/lib/cahierCorpus.ts
// Pure offline-first engine integrating the full Algerian 3AS BAC SVT corpus:
// - 531 real QCM questions (11 official units, 3 difficulty tiers, notion tags)
// - 569 real Flashcards (35 official textbook cloze cards + 531 QCM-derived + 3 classic)
// - 23 Methodology active-recall Q&A exercises with keyword rubrics
// - 64 Spaced Recall exercises (16 core BAC concepts × 4 progressive stages)
// - Respiration Cellular Fact-Checker & Grave-Error Detector rubric

import { SVT_FLASHCARDS, SVT_QUIZ_QUESTIONS } from '../data/index';
import {
  SPACED_RECALL_PROMPTS,
  type SpacedRecallPrompt,
} from '../data/spacedRecallPrompts';
import {
  LIBELLES_DIFFICULTE,
  type PalierDifficulte,
} from '../quizCorpus/index';
import methodologieRaw from '../data/cahier/methodologie.json' with { type: 'json' };
import respirationRaw from '../data/cahier/respiration.json' with { type: 'json' };
import unitesRaw from '../data/cahier/unites.json' with { type: 'json' };
import type { CurriculumProgress, FlashcardSm2Record, Sm2CardStatus, UnitId } from './curriculumEngine';
import {
  FLASHCARD_SM2_OPTIONS,
} from './curriculumEngine';
import {
  JOUR_MS,
  SM2_EASE_DEFAUT,
  SM2_EASE_MIN,
  estDue,
  intervalleApres,
  joursAvantEcheance,
  type EtatSm2,
} from './sm2';

export interface OfficialUnit {
  unitId: number;
  titre: string;
  domaine: 1 | 2 | 3;
  heures: number;
}

export interface CahierQcmItem {
  id: number;
  unitId: number;
  difficulte: PalierDifficulte;
  notion: string;
  question: string;
  options: string[];
  correctIndex: number;
  explication: string;
  diagramUrl?: string;
}

export type FlashcardSource = 'hosila' | 'corpus' | 'classic';

export interface CahierFlashcardItem {
  id: string;
  unitId: number;
  source: FlashcardSource;
  question: string;
  reponses: string[];
  diagramUrl?: string;
}

export interface MethodologyExerciseItem {
  id: string;
  index: number;
  question: string;
  reponse: string;
  motsCles: string[];
}

export interface RecallConceptMeta {
  conceptId: string;
  titleAr: string;
  unitId: number;
}

export interface RespirationFact {
  id: string;
  label_ar: string;
  variants: string[];
  weight: number;
}

export interface RespirationErrorRule {
  id: string;
  pattern: string;
  label_ar: string;
  msg_ar: string;
  severity: string;
}

export interface RespirationRubric {
  id: string;
  theme: string;
  facts: RespirationFact[];
  errors: RespirationErrorRule[];
  contradictions: unknown[];
}

export interface CahierSm2FlashcardEntry {
  card: CahierFlashcardItem;
  record: FlashcardSm2Record | null;
  status: Sm2CardStatus;
  isDue: boolean;
  dueAt: number;
  overdueDays: number;
  daysUntilDue: number;
  daysSinceLastReview: number | null;
  nextIntervals: {
    again: number;
    hard: number;
    good: number;
    easy: number;
  };
}

export interface CahierSm2Summary {
  dueItems: CahierSm2FlashcardEntry[];
  scheduledItems: CahierSm2FlashcardEntry[];
  allItems: CahierSm2FlashcardEntry[];
  overdueCount: number;
  dueTodayCount: number;
  newCount: number;
  totalDueCount: number;
  scheduledCount: number;
  nextScheduledInDays: number | null;
}

export interface RecallEvaluationResult {
  matched: string[];
  missing: string[];
  matchedCount: number;
  minRequired: number;
  passed: boolean;
  coveragePct: number;
}

export interface RespirationEvaluationResult {
  score: number;
  maxScore: number;
  pct: number;
  matchedFacts: RespirationFact[];
  missingFacts: RespirationFact[];
  graveErrors: RespirationErrorRule[];
  passed: boolean;
}

export const OFFICIAL_UNITS: OfficialUnit[] = unitesRaw as OfficialUnit[];

export const OFFICIAL_UNIT_MAP: Record<number, OfficialUnit> = OFFICIAL_UNITS.reduce(
  (acc, u) => {
    acc[u.unitId] = u;
    return acc;
  },
  {} as Record<number, OfficialUnit>,
);

export const DOMAIN_LABELS_AR: Record<1 | 2 | 3, string> = {
  1: 'المجال 1 · التخصص الوظيفي للبروتينات',
  2: 'المجال 2 · التحولات الطاقوية',
  3: 'المجال 3 · التكتونية العامة',
};

export const DIFFICULTY_LABELS_AR: Record<PalierDifficulte, string> = LIBELLES_DIFFICULTE;

export const CAHIER_QCM: CahierQcmItem[] = SVT_QUIZ_QUESTIONS.map((q) => ({
  id: q.id,
  unitId: q.unitId,
  difficulte: (q.difficulte ?? 1) as PalierDifficulte,
  notion: q.notion ?? 'مفهوم أساسي',
  question: q.questionText,
  options: q.options,
  correctIndex: q.correctAnswerIndex,
  explication: q.explanation,
  diagramUrl: q.diagramUrl,
}));

function inferFlashcardSource(id: string): FlashcardSource {
  if (id.startsWith('fc_h_')) return 'hosila';
  if (id.startsWith('fc_q_')) return 'corpus';
  return 'classic';
}

export const CAHIER_FLASHCARDS: CahierFlashcardItem[] = SVT_FLASHCARDS.map((fc) => ({
  id: fc.id,
  unitId: fc.unitId,
  source: inferFlashcardSource(fc.id),
  question: fc.question,
  reponses: fc.answerBullets,
  diagramUrl: fc.diagramUrl,
}));

export const CAHIER_METHODOLOGIE: MethodologyExerciseItem[] = (
  methodologieRaw as { question: string; reponse: string; motsCles: string[] }[]
).map((m, idx) => ({
  id: `meth_${idx + 1}`,
  index: idx + 1,
  question: m.question,
  reponse: m.reponse,
  motsCles: m.motsCles,
}));

export const RECALL_STAGE_LABELS_AR: Record<number, { title: string; badge: string }> = {
  0: { title: 'تثبيت أولي', badge: 'مرحلة 1 · J+1' },
  1: { title: 'فهم وشرح', badge: 'مرحلة 2 · J+3' },
  2: { title: 'تفسير علمي', badge: 'مرحلة 3 · J+7' },
  3: { title: 'تحرير بكالوريا', badge: 'مرحلة 4 · J+14' },
};

export const RECALL_CONCEPTS_META: RecallConceptMeta[] = [
  { conceptId: 'transcription', titleAr: 'الاستنساخ (Transcription)', unitId: 1 },
  { conceptId: 'traduction', titleAr: 'الترجمة (Traduction)', unitId: 1 },
  { conceptId: 'protein_structure_function', titleAr: 'العلاقة بين بنية ووظيفة البروتين', unitId: 2 },
  { conceptId: 'amino_acid_behavior', titleAr: 'سلوك الأحماض الأمينية و pHi', unitId: 2 },
  { conceptId: 'enzymes', titleAr: 'حركية النشاط الإنزيمي (Vmax)', unitId: 3 },
  { conceptId: 'enzyme_inhibitors', titleAr: 'مثبطات الإنزيمات (تنافسي / لاتنافسي)', unitId: 3 },
  { conceptId: 'immunity_self_nonself', titleAr: 'الذات واللاذات ومعقد CMH', unitId: 4 },
  { conceptId: 'immunity_humoral_response', titleAr: 'الاستجابة المناعية الخلطية (LB)', unitId: 4 },
  { conceptId: 'immunity_cellular_response', titleAr: 'الاستجابة المناعية الخلوية (LTc)', unitId: 4 },
  { conceptId: 'immunity_memory', titleAr: 'الذاكرة المناعية (أولية / ثانوية)', unitId: 4 },
  { conceptId: 'immunity_hiv_aids', titleAr: 'فيروس VIH وفقدان المناعة (السيدا)', unitId: 4 },
  { conceptId: 'synapse', titleAr: 'المشبك والإدماج العصبي (PPSE/PPSI)', unitId: 5 },
  { conceptId: 'photosynthese', titleAr: 'التركيب الضوئي (التيلاكويد والحشوة)', unitId: 6 },
  { conceptId: 'photochemical_chain', titleAr: 'السلسلة الكيموضوئية وتركيب ATP', unitId: 6 },
  { conceptId: 'subduction', titleAr: 'الغوص والنشاط المغماطي', unitId: 9 },
  { conceptId: 'seismic_waves', titleAr: 'الموجات الزلزالية وبنية الأرض', unitId: 10 },
];

export const RECALL_CONCEPT_MAP: Record<string, RecallConceptMeta> = RECALL_CONCEPTS_META.reduce(
  (acc, c) => {
    acc[c.conceptId] = c;
    return acc;
  },
  {} as Record<string, RecallConceptMeta>,
);

export const CAHIER_RAPPEL_PROMPTS: SpacedRecallPrompt[] =
  Object.values(SPACED_RECALL_PROMPTS).flat();

export const RESPIRATION_RUBRIC: RespirationRubric = respirationRaw as RespirationRubric;

/**
 * Maps legacy 6-unit filter ('u1'..'u6' | 'all') from Screen 3 into official unit ID (1..11 | 'all').
 */
export function mapLegacyUnitIdToOfficial(unitFilter: UnitId | 'all'): number | 'all' {
  switch (unitFilter) {
    case 'u1':
      return 1;
    case 'u2':
      return 2;
    case 'u3':
      return 3;
    case 'u4':
      return 4;
    case 'u5':
      return 5;
    case 'u6':
      return 6;
    default:
      return 'all';
  }
}

/**
 * Maps any official unit (1..11) to the closest visual plate unit ('u1'..'u6') for reference diagrams.
 */
export function mapOfficialUnitToPlateUnit(unitId: number): UnitId {
  if (unitId === 1) return 'u1';
  if (unitId === 2) return 'u2';
  if (unitId === 3) return 'u3';
  if (unitId === 4) return 'u4';
  if (unitId === 5) return 'u5';
  return 'u6';
}

export function normalizeArabicScientificText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // strip Arabic diacritics & tatweel
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[^\p{L}\p{N}\s+]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function filterCahierQcm(filters: {
  unitId?: number | 'all';
  allowedUnitIds?: number[];
  difficulte?: PalierDifficulte | 'all';
  search?: string;
}): CahierQcmItem[] {
  const { unitId = 'all', allowedUnitIds, difficulte = 'all', search = '' } = filters;
  const qNorm = normalizeArabicScientificText(search);
  const allowedSet =
    allowedUnitIds && allowedUnitIds.length > 0 ? new Set(allowedUnitIds) : null;
  return CAHIER_QCM.filter((item) => {
    if (allowedSet && !allowedSet.has(item.unitId)) return false;
    if (unitId !== 'all' && item.unitId !== unitId) return false;
    if (difficulte !== 'all' && item.difficulte !== difficulte) return false;
    if (qNorm) {
      const hay = normalizeArabicScientificText(
        `${item.question} ${item.notion} ${item.explication}`,
      );
      if (!hay.includes(qNorm)) return false;
    }
    return true;
  });
}

/**
 * Draws a batch of up to `count` unique QCM items.
 * Uses a deterministic Fisher-Yates shuffle when `seed` is provided (for reproducible tests),
 * or `Math.random` when omitted (for interactive "اسحب 10 أسئلة").
 */
export function drawQcmBatch(
  pool: CahierQcmItem[],
  count = 10,
  seed?: number,
): CahierQcmItem[] {
  if (pool.length <= count) return [...pool];
  const copy = [...pool];
  let state = typeof seed === 'number' ? seed >>> 0 : null;
  const nextRand = (): number => {
    if (state === null) return Math.random();
    // Mulberry32 deterministic PRNG
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(nextRand() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy.slice(0, count);
}

export function filterCahierFlashcards(filters: {
  unitId?: number | 'all';
  allowedUnitIds?: number[];
  source?: FlashcardSource | 'all';
  search?: string;
}): CahierFlashcardItem[] {
  const { unitId = 'all', allowedUnitIds, source = 'all', search = '' } = filters;
  const qNorm = normalizeArabicScientificText(search);
  const allowedSet =
    allowedUnitIds && allowedUnitIds.length > 0 ? new Set(allowedUnitIds) : null;
  return CAHIER_FLASHCARDS.filter((item) => {
    if (allowedSet && !allowedSet.has(item.unitId)) return false;
    if (unitId !== 'all' && item.unitId !== unitId) return false;
    if (source !== 'all' && item.source !== source) return false;
    if (qNorm) {
      const hay = normalizeArabicScientificText(
        `${item.question} ${item.reponses.join(' ')}`,
      );
      if (!hay.includes(qNorm)) return false;
    }
    return true;
  });
}

function recordToEtatSm2(record: FlashcardSm2Record | undefined | null): EtatSm2 | null {
  if (!record) return null;
  const computedDueAt = record.last_reviewed_at + record.interval_days * JOUR_MS;
  return {
    ease: Math.max(SM2_EASE_MIN, record.ease),
    intervalDays: Math.max(0, record.interval_days),
    dueAt: computedDueAt,
    reps: Math.max(0, record.reps),
    lapses: Math.max(0, record.lapses),
  };
}

export function getCahierSm2Summary(
  progress: CurriculumProgress,
  filters: {
    unitId?: number | 'all';
    allowedUnitIds?: number[];
    source?: FlashcardSource | 'all';
    search?: string;
  } = {},
  now: number = Date.now(),
): CahierSm2Summary {
  const pool = filterCahierFlashcards(filters);
  const reviews = progress.flashcard_reviews ?? {};

  const allItems: CahierSm2FlashcardEntry[] = pool.map((card) => {
    const record = reviews[card.id] ?? null;
    const etat = recordToEtatSm2(record);

    const nextIntervals = {
      again: intervalleApres(etat, 1, now, FLASHCARD_SM2_OPTIONS),
      hard: intervalleApres(etat, 3, now, FLASHCARD_SM2_OPTIONS),
      good: intervalleApres(etat, 4, now, FLASHCARD_SM2_OPTIONS),
      easy: intervalleApres(etat, 5, now, FLASHCARD_SM2_OPTIONS),
    };

    if (!record || !etat) {
      return {
        card,
        record: null,
        status: 'new',
        isDue: true,
        dueAt: now,
        overdueDays: 0,
        daysUntilDue: 0,
        daysSinceLastReview: null,
        nextIntervals,
      };
    }

    const dueAt = record.last_reviewed_at + record.interval_days * JOUR_MS;
    const dueNow = estDue({ ...etat, dueAt }, now);
    const daysSinceLastReview = Math.max(
      0,
      Math.floor((now - record.last_reviewed_at) / JOUR_MS),
    );

    if (dueNow) {
      const overdueDays = Math.max(0, Math.floor((now - dueAt) / JOUR_MS));
      const status: Sm2CardStatus =
        record.interval_days > 0 && overdueDays >= 1 ? 'overdue' : 'due_today';
      return {
        card,
        record,
        status,
        isDue: true,
        dueAt,
        overdueDays,
        daysUntilDue: 0,
        daysSinceLastReview,
        nextIntervals,
      };
    }

    const daysUntilDue = joursAvantEcheance({ ...etat, dueAt }, now);
    return {
      card,
      record,
      status: 'scheduled',
      isDue: false,
      dueAt,
      overdueDays: 0,
      daysUntilDue,
      daysSinceLastReview,
      nextIntervals,
    };
  });

  const statusRank: Record<Sm2CardStatus, number> = {
    overdue: 0,
    due_today: 1,
    new: 2,
    scheduled: 3,
  };

  const dueItems = allItems
    .filter((item) => item.isDue)
    .sort((a, b) => {
      if (statusRank[a.status] !== statusRank[b.status]) {
        return statusRank[a.status] - statusRank[b.status];
      }
      if (a.overdueDays !== b.overdueDays) {
        return b.overdueDays - a.overdueDays;
      }
      const easeA = a.record?.ease ?? SM2_EASE_DEFAUT;
      const easeB = b.record?.ease ?? SM2_EASE_DEFAUT;
      return easeA - easeB;
    });

  const scheduledItems = allItems
    .filter((item) => !item.isDue)
    .sort((a, b) => a.dueAt - b.dueAt);

  const overdueCount = dueItems.filter((i) => i.status === 'overdue').length;
  const dueTodayCount = dueItems.filter((i) => i.status === 'due_today').length;
  const newCount = dueItems.filter((i) => i.status === 'new').length;
  const nextScheduledInDays =
    scheduledItems.length > 0 ? scheduledItems[0].daysUntilDue : null;

  return {
    dueItems,
    scheduledItems,
    allItems,
    overdueCount,
    dueTodayCount,
    newCount,
    totalDueCount: dueItems.length,
    scheduledCount: scheduledItems.length,
    nextScheduledInDays,
  };
}

/**
 * Evaluates a student's free-text active recall answer against expected evidence keywords.
 */
export function evaluateRecallAnswer(
  userText: string,
  acceptedEvidence: string[],
  minEvidence: number,
): RecallEvaluationResult {
  const normAnswer = normalizeArabicScientificText(userText);
  const matched: string[] = [];
  const missing: string[] = [];

  for (const token of acceptedEvidence) {
    const normToken = normalizeArabicScientificText(token);
    if (normToken && normAnswer.includes(normToken)) {
      matched.push(token);
    } else {
      missing.push(token);
    }
  }

  const coveragePct =
    acceptedEvidence.length > 0
      ? Math.round((matched.length / acceptedEvidence.length) * 100)
      : 0;

  return {
    matched,
    missing,
    matchedCount: matched.length,
    minRequired: minEvidence,
    passed: matched.length >= minEvidence,
    coveragePct,
  };
}

/**
 * Evaluates a student's active recall attempt on a Methodology Q&A exercise.
 */
export function evaluateMethodologyRecall(
  userText: string,
  motsCles: string[],
): RecallEvaluationResult {
  const minReq = Math.max(2, Math.min(3, Math.ceil(motsCles.length / 2)));
  return evaluateRecallAnswer(userText, motsCles, minReq);
}

/**
 * Evaluates a student's cellular respiration answer using the official rubric (5 weighted facts + 3 grave error patterns).
 */
export function evaluateRespirationAnswer(userText: string): RespirationEvaluationResult {
  const normAnswer = normalizeArabicScientificText(userText);
  const maxScore = RESPIRATION_RUBRIC.facts.reduce((sum, f) => sum + f.weight, 0);
  const matchedFacts: RespirationFact[] = [];
  const missingFacts: RespirationFact[] = [];
  let score = 0;

  for (const fact of RESPIRATION_RUBRIC.facts) {
    const found = fact.variants.some((variant) => {
      const normVar = normalizeArabicScientificText(variant);
      return normVar.length > 0 && normAnswer.includes(normVar);
    });
    if (found) {
      matchedFacts.push(fact);
      score += fact.weight;
    } else {
      missingFacts.push(fact);
    }
  }

  const graveErrors: RespirationErrorRule[] = [];
  for (const errRule of RESPIRATION_RUBRIC.errors) {
    try {
      const regex = new RegExp(errRule.pattern, 'i');
      if (regex.test(userText) || regex.test(normAnswer)) {
        graveErrors.push(errRule);
      }
    } catch {
      // Ignore malformed pattern defensively
    }
  }

  const pct = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;
  const passed = graveErrors.length === 0 && score >= Math.ceil(maxScore * 0.6);

  return {
    score,
    maxScore,
    pct,
    matchedFacts,
    missingFacts,
    graveErrors,
    passed,
  };
}

const CAHIER_PRACTICE_STORAGE_KEY = 'kunz_cahier_practice_v1';

export interface CahierPracticeProgress {
  completedMethodologyIds: string[];
  completedRecallKeys: string[];
}

export function loadCahierPracticeProgress(): CahierPracticeProgress {
  const fallback: CahierPracticeProgress = {
    completedMethodologyIds: [],
    completedRecallKeys: [],
  };
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(CAHIER_PRACTICE_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<CahierPracticeProgress>;
    return {
      completedMethodologyIds: Array.isArray(parsed.completedMethodologyIds)
        ? parsed.completedMethodologyIds.filter((x): x is string => typeof x === 'string')
        : [],
      completedRecallKeys: Array.isArray(parsed.completedRecallKeys)
        ? parsed.completedRecallKeys.filter((x): x is string => typeof x === 'string')
        : [],
    };
  } catch {
    return fallback;
  }
}

export function saveCahierPracticeProgress(progress: CahierPracticeProgress): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CAHIER_PRACTICE_STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota / private mode issues
  }
}

export function getRecallPromptKey(conceptId: string, stage: number): string {
  return `${conceptId}::${stage}`;
}
