// src/lib/methodoEngine.ts
// Pure, offline-first Methodology Engine for "مفتاح المنهجية — BAC SVT Algérie".
// Powers the 100-day full-program BAC countdown (GPS / Rayons X / BAC), 7-skill Radar,
// Consigne Decomposer ("فكّكلي التعليمة"), and 2-Layer Entity-Extraction Grader.

import checklistsRaw from '../data/checklists.json' with { type: 'json' };
import drillsRaw from '../data/drills_payload.json' with { type: 'json' };
import {
  readEncryptedStorage,
  readEncryptedStorageAsync,
  writeEncryptedStorage,
} from './secureLocalStorage';
import {
  FADING_MODES_100,
  ROADMAP_100_DAYS,
  ROADMAP_STAGES,
  TOTAL_BAC_DAYS,
  TOTAL_BAC_WEEKS,
  WEEKLY_CHECKPOINTS_100,
  getDaysRemainingToBac,
  getFadingModeForDay100,
  getStageForDay,
  getWeeklyCheckpointForDay100,
  isWeeklyCheckpointDay,
  type RoadmapStageMeta,
  type StageId,
} from '../data/roadmap100Days';
import {
  detectCorrectorFlags,
  normalizeBacText,
  type CorrectorFlag,
} from './correctorDictionary';

export type ChecklistId =
  | 'chk_analyse'
  | 'chk_interpret'
  | 'chk_compare'
  | 'chk_hypothesis'
  | 'chk_complex_validate'
  | 'chk_scientific_text'
  | 'chk_schema';

export type FamilyCode = 'describe' | 'interpret' | 'judge' | 'compose';
export type FadingMode = 'gps' | 'xray' | 'bac_real';
export type MainTab = 'path' | 'compass' | 'lab';

export interface GradingRules {
  required_connectors?: string[];
  forbidden_patterns?: string[];
  discouraged_words?: string[];
  require_units?: boolean;
  forbid_raw_numbers?: boolean;
  must_contain_char?: string;
}

export interface ChecklistStep {
  step_id: string;
  label_ar: string;
  hint_ar?: string;
  template_ar?: string;
  weight: number;
  optional?: boolean;
  optional_if_no_hypothesis?: boolean;
  grading_rules?: GradingRules;
}

export interface MicroChecklist {
  id: ChecklistId;
  code: string;
  title_ar: string;
  short_ar: string;
  family: FamilyCode;
  color_hex: string;
  trigger_verbs: string[];
  fatal_trap_ar: string;
  darija_tip_ar: string;
  methodo_note_ar?: string;
  steps: ChecklistStep[];
}

export interface QuickRestitutionVerb {
  verb: string;
  rule: string;
  trap: string;
}

export interface WeeklyCheckpointMeta {
  week_number: number;
  day: number;
  title_ar: string;
  focus_ar: string;
  kind: 'weekly' | 'milestone_boss' | 'final_bac';
  bonus_radar_pts: number;
}

export interface WeeklyCheckpointProgress {
  completed: number;
  total: number;
  passedWeeks: number[];
  nextCheckpoint: WeeklyCheckpointMeta;
  daysUntilNext: number;
}

export interface RoadmapDay {
  day: number;
  /** Calendar week index across the 100-day BAC countdown (1..15) */
  week: number;
  /** Curriculum stage grouping (1..4) for zero-scroll navigation */
  stage: 1 | 2 | 3 | 4;
  domainId: 'd1' | 'd2' | 'd3' | 'all';
  chapterId: string;
  chapterLabelAr: string;
  mode: FadingMode;
  drill_id: string;
  drill_type: string;
  target_checklist: ChecklistId | 'DYNAMIC_LOWEST_2';
  title_ar: string;
  est_sec: number;
  paper_mode?: boolean;
  /** True on every weekly checkpoint (Days 7, 14, ..., 98) and the final J-1 BAC checkpoint (Day 100) */
  is_weekly_checkpoint: boolean;
  checkpoint_meta?: WeeklyCheckpointMeta;
}

export interface FadingModeConfig {
  label_ar: string;
  short_ar: string;
  days: [number, number];
  desc_darija: string;
  show_checklist_during: boolean;
  show_templates?: boolean;
  show_checklist_after_as_mirror?: boolean;
  unlock_decomposer: boolean;
}

// Drill payload union
export interface ContextHunterDrill {
  drill_id: string;
  type: 'context_hunter';
  unit: string;
  target_checklist: ChecklistId;
  timer_sec: number;
  prompt_ar: string;
  tokens: { id: string; text: string; role: 'neutral' | 'goal' | 'keyword'; decode_ar: string }[];
  win_darija: string;
}

export interface DecisionSprintDrill {
  drill_id: string;
  type: 'decision_sprint';
  unit: string;
  target_checklist: ChecklistId;
  timer_sec: number;
  items: { prompt_ar: string; options: string[]; correct_index: number; coach_tip_ar: string }[];
}

export interface ConnectorLegoDrill {
  drill_id: string;
  type: 'connector_lego';
  unit: string;
  target_checklist: ChecklistId;
  instruction_ar: string;
  blocks: {
    id: string;
    order: number;
    step_id?: string;
    label_ar: string;
    text: string;
    is_intruder?: boolean;
    coach_tip_ar?: string;
  }[];
  win_darija: string;
}

export interface CopyDoctorDrill {
  drill_id: string;
  type: 'copy_doctor';
  unit: string;
  target_checklist: ChecklistId;
  score_before: string;
  score_after: string;
  question_ar: string;
  student_copy_ar: string;
  missing_step_ids: string[];
  options: { id: string; text: string; is_correct: boolean; coach_tip_ar: string }[];
  improved_ar: string;
}

export interface TaskDecomposerDrill {
  drill_id: string;
  type: 'task_decomposer';
  unit: string;
  target_checklist: ChecklistId;
  open_instruction_ar: string;
  context_ar: string;
  steps: { id: string; text: string; required: boolean }[];
  win_darija: string;
}

export interface SubjectPickerDrill {
  drill_id: string;
  type: 'subject_picker';
  unit: string;
  target_checklist: ChecklistId;
  prompt_ar: string;
  subject_1: { title: string; ex1: string; ex2: string; ex3: string };
  subject_2: { title: string; ex1: string; ex2: string; ex3: string };
  recommended_subject: 1 | 2;
  coach_tip_ar: string;
}

export interface WeeklyBossDrill {
  drill_id: string;
  type: 'weekly_boss';
  unit: string;
  target_checklist: ChecklistId;
  duration_min: number;
  points: number;
  context_ar: string;
  supports_ar: string[];
  instructions_ar: string[];
  lifeline_ar: string;
  self_proof: { id: string; label: string }[];
  model_segments: { text: string; kind: 'normal' | 'keyword' | 'connector' }[];
}

export type DrillPayload =
  | ContextHunterDrill
  | DecisionSprintDrill
  | ConnectorLegoDrill
  | CopyDoctorDrill
  | TaskDecomposerDrill
  | SubjectPickerDrill
  | WeeklyBossDrill;

export interface RadarHistoryEntry {
  id: string;
  date: string;
  label_ar: string;
  kind: 'baseline' | 'day' | 'targeted';
  day_number?: number;
  checklist_id?: ChecklistId;
  scores: Record<ChecklistId, number>;
  average: number;
  /** Actual time taken by the student to complete this exercise, in seconds. */
  duration_sec?: number;
}

export interface UserMethodoState {
  current_day: number;
  active_fading_mode: FadingMode;
  streak_days: number;
  total_active_days: number;
  last_active_date: string | null;
  completed_days: number[];
  radar_scores: Record<ChecklistId, number>;
  radar_history: RadarHistoryEntry[];
  frequent_traps_hit: { trap_code: string; count: number }[];
  theme: 'light' | 'dark';
}

export const META_MANTRA: string[] = checklistsRaw.meta_mantra;
export const FAMILY_LABELS = checklistsRaw.family_labels as Record<
  FamilyCode,
  { label_ar: string; color_hex: string }
>;
export const QUICK_RESTITUTION_VERBS: QuickRestitutionVerb[] =
  checklistsRaw.quick_restitution_verbs;
export const CHECKLISTS: MicroChecklist[] = checklistsRaw.checklists as MicroChecklist[];
export const CHECKLIST_MAP: Record<ChecklistId, MicroChecklist> = CHECKLISTS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<ChecklistId, MicroChecklist>,
);

export {
  TOTAL_BAC_DAYS,
  TOTAL_BAC_WEEKS,
  ROADMAP_STAGES,
  getDaysRemainingToBac,
  getStageForDay,
  isWeeklyCheckpointDay,
  type RoadmapStageMeta,
  type StageId,
};

export const FADING_MODES: Record<FadingMode, FadingModeConfig> = FADING_MODES_100;
export const ROADMAP_DAYS: RoadmapDay[] = ROADMAP_100_DAYS;
export const WEEKLY_CHECKPOINTS: WeeklyCheckpointMeta[] = WEEKLY_CHECKPOINTS_100;

export function getWeeklyCheckpointForDay(day: number): WeeklyCheckpointMeta | null {
  return getWeeklyCheckpointForDay100(day);
}

export function getWeeklyCheckpointProgress(
  state: UserMethodoState,
): WeeklyCheckpointProgress {
  const doneSet = new Set(state.completed_days);
  const passedWeeks = WEEKLY_CHECKPOINTS.filter((cp) => doneSet.has(cp.day)).map(
    (cp) => cp.week_number,
  );
  const nextCheckpoint =
    WEEKLY_CHECKPOINTS.find((cp) => !doneSet.has(cp.day)) ??
    WEEKLY_CHECKPOINTS[WEEKLY_CHECKPOINTS.length - 1];
  const currentDay = getNextDayToPlay(state).day;
  const daysUntilNext = doneSet.has(nextCheckpoint.day)
    ? 0
    : Math.max(0, nextCheckpoint.day - currentDay);

  return {
    completed: passedWeeks.length,
    total: WEEKLY_CHECKPOINTS.length,
    passedWeeks,
    nextCheckpoint,
    daysUntilNext,
  };
}
export const DRILLS: DrillPayload[] = drillsRaw.drills as DrillPayload[];
export const DRILL_MAP: Record<string, DrillPayload> = DRILLS.reduce(
  (acc, d) => {
    acc[d.drill_id] = d;
    return acc;
  },
  {} as Record<string, DrillPayload>,
);

const MAX_RADAR_HISTORY = 60;

export function computeRadarAverageScore(scores: Record<ChecklistId, number>): number {
  const keys = CHECKLISTS.map((c) => c.id);
  if (keys.length === 0) return 0;
  const total = keys.reduce((sum, id) => sum + Math.max(0, Math.min(100, scores[id] ?? 0)), 0);
  return Math.round(total / keys.length);
}

export function createBaselineHistoryEntry(
  scores: Record<ChecklistId, number>,
  dateIso: string,
): RadarHistoryEntry {
  return {
    id: 'baseline',
    date: dateIso,
    label_ar: 'نقطة البداية',
    kind: 'baseline',
    scores: { ...scores },
    average: computeRadarAverageScore(scores),
  };
}

function appendRadarHistory(
  history: RadarHistoryEntry[],
  entry: RadarHistoryEntry,
): RadarHistoryEntry[] {
  const next = [...history, entry];
  if (next.length <= MAX_RADAR_HISTORY) return next;
  // Preserve the baseline anchor at index 0 and keep the most recent entries
  const baseline = next[0];
  const tail = next.slice(-(MAX_RADAR_HISTORY - 1));
  return [baseline, ...tail];
}

export function createInitialUserState(dateIso = todayIsoLocal()): UserMethodoState {
  const initialScores: Record<ChecklistId, number> = {
    chk_analyse: 30,
    chk_interpret: 30,
    chk_compare: 30,
    chk_hypothesis: 30,
    chk_complex_validate: 25,
    chk_scientific_text: 30,
    chk_schema: 25,
  };
  return {
    current_day: 1,
    active_fading_mode: 'gps',
    streak_days: 0,
    total_active_days: 0,
    last_active_date: null,
    completed_days: [],
    radar_scores: initialScores,
    radar_history: [createBaselineHistoryEntry(initialScores, dateIso)],
    frequent_traps_hit: [],
    theme: 'light',
  };
}

export function getFadingModeForDay(day: number): FadingMode {
  return getFadingModeForDay100(day);
}

export function getWeakestChecklists(
  radar: Record<ChecklistId, number>,
  count = 2,
): { id: ChecklistId; score: number }[] {
  return (Object.keys(radar) as ChecklistId[])
    .map((id) => ({ id, score: radar[id] ?? 0 }))
    .sort((a, b) => a.score - b.score)
    .slice(0, count);
}

export function getNextDayToPlay(state: UserMethodoState): RoadmapDay {
  const done = new Set(state.completed_days);
  const next = ROADMAP_DAYS.find((d) => !done.has(d.day));
  return next ?? ROADMAP_DAYS[ROADMAP_DAYS.length - 1];
}

/**
 * VAGUE 4 (v4-1) — Sépare l'XP d'assiduité (effort) de la maîtrise démontrée.
 *
 * Un exercice totalement raté (`accuracy === 0`, aucune bonne réponse) ne doit
 * JAMAIS faire monter le score de maîtrise d'une compétence : le gain de
 * maîtrise retourné est strictement `0` (aucun plancher artificiel positif).
 *
 * L'assiduité (jour validé, série, XP d'effort) reste, elle, à la couche
 * gamification et n'est PAS affectée par cette règle : l'élève continue de
 * gagner sa récompense d'assiduité même en cas d'échec.
 *
 * Dès que l'élève obtient un score RÉELLEMENT positif, la progression normale
 * est intégralement conservée (formule d'origine inchangée pour `accuracy > 0`).
 *
 * @param accuracy  Taux de réussite brut de l'exercice (0..1).
 * @param baseGain  Gain de maîtrise théorique calculé pour ce taux.
 * @returns Le gain de maîtrise effectivement crédité (0 si `accuracy === 0`).
 */
export function computeMasteryGain(accuracy: number, baseGain: number): number {
  const clamped = Math.max(0, Math.min(1, accuracy));
  if (clamped <= 0) return 0;
  return baseGain;
}

/**
 * VAGUE 4 (v4-2) — `true` dès que l'élève a enregistré au moins une activité
 * RÉELLE (jour validé, entraînement ciblé, ou ouverture de session).
 *
 * Tant que ce signal est `false`, l'interface doit afficher un ÉTAT VIERGE
 * (aucun pourcentage fictif, aucune note BAC estimée inventée) et inviter
 * l'élève à lancer son premier exercice.
 */
export function hasRecordedSession(state: UserMethodoState): boolean {
  return (
    state.total_active_days > 0 ||
    state.completed_days.length > 0 ||
    state.last_active_date !== null ||
    state.radar_history.some((entry) => entry.kind !== 'baseline')
  );
}

export function recordDayCompletion(
  state: UserMethodoState,
  dayNumber: number,
  accuracy: number,
  todayIso: string,
  trapCode?: string,
  durationSec?: number,
): UserMethodoState {
  const clamped = Math.max(0, Math.min(1, accuracy));
  const dayObj = ROADMAP_DAYS.find((d) => d.day === dayNumber);
  const completed_days = state.completed_days.includes(dayNumber)
    ? state.completed_days
    : [...state.completed_days, dayNumber].sort((a, b) => a - b);

  const radar_scores = { ...state.radar_scores };
  let primaryChecklistId: ChecklistId | undefined;
  if (dayObj) {
    const targetIds: ChecklistId[] =
      dayObj.target_checklist === 'DYNAMIC_LOWEST_2'
        ? getWeakestChecklists(radar_scores, 2).map((w) => w.id)
        : [dayObj.target_checklist];
    primaryChecklistId = targetIds[0];

    const checkpointBonus =
      dayObj.is_weekly_checkpoint && dayObj.checkpoint_meta
        ? dayObj.checkpoint_meta.bonus_radar_pts
        : 0;

    for (const cid of targetIds) {
      const prev = radar_scores[cid] ?? 30;
      // VAGUE 4 (v4-1) : l'effort reste récompensé (jour validé, série, XP),
      // mais la MAÎTRISE ne monte que si l'élève a obtenu au moins une bonne
      // réponse. À `accuracy === 0`, le gain crédité est strictement `0`.
      const theoreticalGain = Math.round(14 + clamped * 20) + checkpointBonus;
      const gain = computeMasteryGain(clamped, theoreticalGain);
      radar_scores[cid] = Math.min(100, prev + gain);
    }
  }

  let streak_days = state.streak_days;
  let total_active_days = state.total_active_days;
  if (state.last_active_date !== todayIso) {
    total_active_days += 1;
    if (state.last_active_date) {
      const prevMs = new Date(`${state.last_active_date}T00:00:00Z`).getTime();
      const currMs = new Date(`${todayIso}T00:00:00Z`).getTime();
      const diff = Math.round((currMs - prevMs) / 86_400_000);
      streak_days = diff === 1 ? streak_days + 1 : 1;
    } else {
      streak_days = 1;
    }
  }

  const nextDayObj = ROADMAP_DAYS.find((d) => !completed_days.includes(d.day));
  const current_day = nextDayObj ? nextDayObj.day : TOTAL_BAC_DAYS;

  const frequent_traps_hit = state.frequent_traps_hit.map((t) => ({ ...t }));
  if (trapCode) {
    const existing = frequent_traps_hit.find((t) => t.trap_code === trapCode);
    if (existing) existing.count += 1;
    else frequent_traps_hit.push({ trap_code: trapCode, count: 1 });
  }

  const baseHistory =
    state.radar_history.length > 0
      ? state.radar_history
      : [createBaselineHistoryEntry(state.radar_scores, state.last_active_date ?? todayIso)];

  const sanitizedDuration =
    typeof durationSec === 'number' && Number.isFinite(durationSec) && durationSec > 0
      ? Math.max(1, Math.min(3600, Math.round(durationSec)))
      : undefined;

  const snapshot: RadarHistoryEntry = {
    id: `day-${dayNumber}-${baseHistory.length}`,
    date: todayIso,
    label_ar: `اليوم ${dayNumber}`,
    kind: 'day',
    day_number: dayNumber,
    checklist_id: primaryChecklistId,
    scores: { ...radar_scores },
    average: computeRadarAverageScore(radar_scores),
    ...(sanitizedDuration !== undefined ? { duration_sec: sanitizedDuration } : {}),
  };

  return {
    ...state,
    current_day,
    active_fading_mode: getFadingModeForDay(current_day),
    streak_days,
    total_active_days,
    last_active_date: todayIso,
    completed_days,
    radar_scores,
    radar_history: appendRadarHistory(baseHistory, snapshot),
    frequent_traps_hit,
  };
}

export function recordTargetedRadarBoost(
  state: UserMethodoState,
  checklistId: ChecklistId,
  accuracy: number,
  todayIso: string,
  trapCode?: string,
  durationSec?: number,
): UserMethodoState {
  const clamped = Math.max(0, Math.min(1, accuracy));
  // VAGUE 4 (v4-1) : à `accuracy === 0`, le gain de maîtrise est strictement `0`.
  const theoreticalGain = Math.round(12 + clamped * 18);
  const gain = computeMasteryGain(clamped, theoreticalGain);
  const nextScore = Math.min(100, (state.radar_scores[checklistId] ?? 30) + gain);
  const radar_scores: Record<ChecklistId, number> = {
    ...state.radar_scores,
    [checklistId]: nextScore,
  };

  let streak_days = state.streak_days;
  let total_active_days = state.total_active_days;
  if (state.last_active_date !== todayIso) {
    total_active_days += 1;
    if (state.last_active_date) {
      const prevMs = new Date(`${state.last_active_date}T00:00:00Z`).getTime();
      const currMs = new Date(`${todayIso}T00:00:00Z`).getTime();
      const diff = Math.round((currMs - prevMs) / 86_400_000);
      streak_days = diff === 1 ? streak_days + 1 : 1;
    } else {
      streak_days = 1;
    }
  }

  const frequent_traps_hit = state.frequent_traps_hit.map((t) => ({ ...t }));
  if (trapCode) {
    const existing = frequent_traps_hit.find((t) => t.trap_code === trapCode);
    if (existing) existing.count += 1;
    else frequent_traps_hit.push({ trap_code: trapCode, count: 1 });
  }

  const baseHistory =
    state.radar_history.length > 0
      ? state.radar_history
      : [createBaselineHistoryEntry(state.radar_scores, state.last_active_date ?? todayIso)];

  const sanitizedDuration =
    typeof durationSec === 'number' && Number.isFinite(durationSec) && durationSec > 0
      ? Math.max(1, Math.min(3600, Math.round(durationSec)))
      : undefined;

  const chk = CHECKLIST_MAP[checklistId];
  const snapshot: RadarHistoryEntry = {
    id: `targeted-${checklistId}-${baseHistory.length}`,
    date: todayIso,
    label_ar: chk ? `تدريب · ${chk.short_ar}` : 'تدريب منهجي',
    kind: 'targeted',
    checklist_id: checklistId,
    scores: { ...radar_scores },
    average: computeRadarAverageScore(radar_scores),
    ...(sanitizedDuration !== undefined ? { duration_sec: sanitizedDuration } : {}),
  };

  return {
    ...state,
    streak_days,
    total_active_days,
    last_active_date: todayIso,
    radar_scores,
    radar_history: appendRadarHistory(baseHistory, snapshot),
    frequent_traps_hit,
  };
}

/**
 * Manually sets `current_day` within the 100-day BAC roadmap (1..TOTAL_BAC_DAYS)
 * for admin/testing inspection. Optionally syncs `completed_days` to `[1 .. targetDay - 1]`
 * so roadmap unlocks, KPIs, and Capitaine countdown banners reflect that exact day.
 */
export function setManualCurrentDay(
  state: UserMethodoState,
  targetDay: number,
  options: { syncCompletedDays?: boolean } = {},
): UserMethodoState {
  const { syncCompletedDays = true } = options;
  const clampedDay = Math.max(
    1,
    Math.min(
      TOTAL_BAC_DAYS,
      Math.round(Number.isFinite(targetDay) ? targetDay : 1),
    ),
  );
  const completed_days = syncCompletedDays
    ? Array.from({ length: Math.max(0, clampedDay - 1) }, (_, idx) => idx + 1)
    : [...state.completed_days];

  return {
    ...state,
    current_day: clampedDay,
    active_fading_mode: getFadingModeForDay(clampedDay),
    completed_days,
  };
}

// ============================================================================
// 2-LAYER AUTOMATED GRADER (Entity Extraction + Methodology Checklist Rules)
// ============================================================================

export interface ScientificEntitySpec {
  label_ar: string;
  synonyms: string[];
}

export interface LabEvaluatorPreset {
  id: string;
  title_ar: string;
  checklist_id: ChecklistId;
  question_ar: string;
  sample_weak_ar: string;
  sample_strong_ar: string;
  expected_entities: ScientificEntitySpec[];
}

export const LAB_EVALUATOR_PRESETS: LabEvaluatorPreset[] = [
  {
    id: 'eval_sarin',
    title_ar: 'غاز السارين (GB) والمصادقة',
    checklist_id: 'chk_complex_validate',
    question_ar: 'باستغلال الوثيقة (2)، اشرح تأثير غاز السارين (GB) وصادق على الفرضية (1).',
    sample_weak_ar:
      'في غياب GB يختفي الأستيل كولين وتظهر الأسيتات والكولين. أما في وجود GB يبقى الأستيل كولين ثابتاً لأن الإنزيم AChE مثبط، مما يسبب بقاء القنوات مفتوحة وزوال استقطاب متواصل وتشنّج عضلي.',
    sample_strong_ar:
      'من استغلال الشكل (أ) نلاحظ في وجود GB بقاء الأستيل كولين ثابتاً وغياب الأسيتات، ومنه نستنتج أن GB يثبّط إنزيم AChE. بالربط مع مكتسبات الدرس: عدم تفكيك الأستيل كولين يبقي القنوات الكيميائية لـ Na+ مفتوحة فيحدث زوال استقطاب متواصل وتشنّج عضلي. وهذا ما يؤكد ويصادق على صحة الفرضية (1) وينفي الفرضية (2).',
    expected_entities: [
      { label_ar: 'إنزيم AChE', synonyms: ['ache', 'أستيل كولين إستراز', 'استيل كولين استراز', 'الإنزيم'] },
      { label_ar: 'تثبيط', synonyms: ['يثبط', 'يثبّط', 'مثبط', 'تثبيط', 'يمنع تفكيك'] },
      { label_ar: 'الأستيل كولين', synonyms: ['أستيل كولين', 'استيل كولين', 'ach'] },
      { label_ar: 'القنوات الكيميائية لـ Na⁺', synonyms: ['القنوات', 'قنوات', 'na+', 'الصوديوم'] },
      { label_ar: 'زوال استقطاب / تشنّج عضلي', synonyms: ['زوال استقطاب', 'تشنج', 'تشنّج'] },
    ],
  },
  {
    id: 'eval_analyse_resp',
    title_ar: 'تحليل منحنى الجهد العضلي والتنفس',
    checklist_id: 'chk_analyse',
    question_ar: 'حلّل معطيات السند (مؤشر حجم التنفس بدلالة شدة الجهد) ثم استنتج.',
    sample_weak_ar:
      'نلاحظ تزايد مؤشر التنفس من 1 إلى 3.4 لأن العضلة تحتاج ATP أكثر. نستنتج أن التنفس يصل إلى 3.4.',
    sample_strong_ar:
      'يمثل السند تغيّرات مؤشر حجم التنفس (و.إ) بدلالة شدة الجهد العضلي. حيث نلاحظ تضاعف مؤشر حجم التنفس من 1 و.إ عند المشي إلى 3.4 و.إ عند الهرولة. إذن كلما زادت شدة الجهد العضلي زادت شدة التنفس. ومنه نستنتج أن النشاط العضلي يترافق مع رفع الوتيرة التنفسية.',
    expected_entities: [
      { label_ar: 'حجم/وتيرة التنفس', synonyms: ['التنفس', 'التنفسية'] },
      { label_ar: 'شدة الجهد العضلي', synonyms: ['الجهد', 'العضلي', 'المشي', 'الهرولة'] },
      { label_ar: 'القيم (1 إلى 3.4)', synonyms: ['1', '3.4', '3,4'] },
      { label_ar: 'العلاقة الطردية', synonyms: ['كلما', 'يترافق', 'تضاعف'] },
    ],
  },
  {
    id: 'eval_rifa_text',
    title_ar: 'نص علمي: الريفاميسين وتركيب البروتين',
    checklist_id: 'chk_scientific_text',
    question_ar: 'لخّص في نص علمي آلية تركيب البروتين مبيّناً مستوى تأثير الريفاميسين.',
    sample_weak_ar:
      'يتم تركيب البروتين في النواة بالاستنساخ بواسطة ARN بوليميراز لإنتاج ARNm ثم الترجمة في الريبوزوم. الريفاميسين يوقف ARN بوليميراز فيتوقف الاستنساخ.',
    sample_strong_ar:
      'يتطلب تكاثر البكتيريا تركيب بروتينات نوعية، فكيف تتم هذه الآلية وأين يؤثر الريفاميسين؟ أولاً تتم مرحلة الاستنساخ بتدخل إنزيم ARN بوليميراز لإنتاج ARNm، ثم تحدث الترجمة على مستوى الريبوزوم لدمج الأحماض الأمينية. غير أن الريفاميسين يثبّط ARN بوليميراز فيوقف الاستنساخ. وفي الختام، يوقف الريفاميسين تكاثر البكتيريا بمنع استنساخ المورثات.',
    expected_entities: [
      { label_ar: 'الاستنساخ', synonyms: ['الاستنساخ', 'استنساخ'] },
      { label_ar: 'ARN بوليميراز', synonyms: ['arn بوليميراز', 'بوليميراز'] },
      { label_ar: 'ARNm', synonyms: ['arnm'] },
      { label_ar: 'الترجمة والريبوزوم', synonyms: ['الترجمة', 'ريبوزوم', 'الريبوزوم'] },
      { label_ar: 'تأثير الريفاميسين', synonyms: ['الريفاميسين', 'ريفاميسين'] },
    ],
  },
  {
    id: 'eval_photo_calvin',
    title_ar: 'المجال 2: حلقة كالفن (التركيب الضوئي)',
    checklist_id: 'chk_analyse',
    question_ar: 'حلّل تغيّرات تركيز APG و RuDP عند حجب الضوء (عند الزمن 10 د) ثم استنتج.',
    sample_weak_ar:
      'نلاحظ ارتفاع APG وانخفاض RuDP لأن المرحلة الكيموضوئية توقفت ولم يعد هناك ATP. نستنتج أن APG ارتفع بعد 10 د.',
    sample_strong_ar:
      'يمثل المنحنى تغيّرات تركيز كل من APG و RuDP (و.إ) بدلالة الزمن في وجود ثم غياب الضوء. حيث نلاحظ في الضوء ثبات تركيزيهما، بينما عند حجب الضوء (10 د) يتزايد تركيز APG بالتزامن مع تناقص سريع لـ RuDP. إذن يتوقف تحوّل APG وتجديد RuDP بغياب الضوء. ومنه نستنتج أن استمرار حلقة كالفن يتطلب نواتج المرحلة الكيموضوئية.',
    expected_entities: [
      { label_ar: 'APG و RuDP', synonyms: ['apg', 'rudp'] },
      { label_ar: 'حجب الضوء', synonyms: ['الضوء', 'الظلام', 'حجب'] },
      { label_ar: 'ارتفاع APG / انخفاض RuDP', synonyms: ['يتزايد', 'ارتفاع', 'تناقص', 'انخفاض'] },
      { label_ar: 'حلقة كالفن / المرحلة الكيموضوئية', synonyms: ['كالفن', 'الكيموضوئية', 'نواتج'] },
    ],
  },
  {
    id: 'eval_earth_ps',
    title_ar: 'المجال 3: موجات P/S وغوتنبرغ (الجيولوجيا)',
    checklist_id: 'chk_interpret',
    question_ar: 'فسّر سلوك الموجات الزلزالية P و S عند عمق 2900 كم محدّداً الحالة الفيزيائية للنواة الخارجية.',
    sample_weak_ar:
      'الموجات S تختفي عند 2900 كم والموجات P تنقص. إذن النواة الخارجية سائلة والأستينوسفير سائل أيضاً.',
    sample_strong_ar:
      'عند عمق 2900 كم (انقطاع غوتنبرغ) تنخفض سرعة الموجات P بشكل حاد وتختفي الموجات S كلياً؛ ويعود ذلك إلى تغيّر الحالة الفيزيائية للوسط من البرنس الصلب (البيريدوتيت) إلى النواة الخارجية السائلة لأن الموجات S لا تنتشر في الأوساط السائلة، مما يدل على أن انقطاع غوتنبرغ يفصل البرنس الصلب عن النواة الخارجية السائلة.',
    expected_entities: [
      { label_ar: 'انقطاع غوتنبرغ (2900 كم)', synonyms: ['غوتنبرغ', '2900'] },
      { label_ar: 'اختفاء الموجات S', synonyms: ['الموجات s', 'موجات s', 'تختفي'] },
      { label_ar: 'انخفاض سرعة P', synonyms: ['الموجات p', 'موجات p', 'تنخفض'] },
      { label_ar: 'النواة الخارجية السائلة', synonyms: ['النواة الخارجية', 'السائلة', 'سائلة'] },
    ],
  },
  {
    id: 'eval_cftr_validate',
    title_ar: 'التليف الكيسي (CFTR ΔF508) والمصادقة',
    checklist_id: 'chk_complex_validate',
    question_ar: 'باستغلال معطيات الوثيقة (Anagène + بنية CFTR)، اشرح سبب مرض التليف الكيسي وصادق على الفرضية.',
    sample_weak_ar:
      'توجد طفرة في مورثة CFTR أدت إلى حذف الفينيل ألانين فأصبح البروتين غير وظيفي وتراكم المخاط في الرئتين.',
    sample_strong_ar:
      'من استغلال الشكل (أ) نلاحظ حدوث طفرة حذف ثلاث نيكليوتيدات (CTT) في المورثة الطافرة مقارنة بالعادية، ومنه نستنتج ضياع الحمض الأميني الفينيل ألانين في الموقع 508 (ΔF508). بالربط مع الشكل (ب) والمكتسبات: غياب الفينيل ألانين 508 يخلّ بالروابط الكيميائية المثبتة للبنية الفراغية لقناة CFTR فتفقد وظيفتها في إخراج شوارد Cl⁻ مما يجعل المخاط لزجاً. وهذا ما يؤكد ويصادق على صحة الفرضية المقترحة.',
    expected_entities: [
      { label_ar: 'طفرة حذف (CTT)', synonyms: ['حذف', 'طفرة', 'ctt'] },
      { label_ar: 'الفينيل ألانين 508 (ΔF508)', synonyms: ['فينيل', '508', 'f508', 'phe'] },
      { label_ar: 'البنية الفراغية لقناة CFTR', synonyms: ['البنية الفراغية', 'فراغية', 'cftr'] },
      { label_ar: 'شوارد الكلور Cl⁻ / المخاط اللزج', synonyms: ['cl', 'الكلور', 'المخاط', 'لزج'] },
    ],
  },
  {
    id: 'eval_morphine_compare',
    title_ar: 'المورفين والمادة P (المقارنة العصبية)',
    checklist_id: 'chk_compare',
    question_ar: 'قارن تأثير حقن المورفين والإنكيفالين على إفراز المادة P في النخاع الشوكي ثم استنتج.',
    sample_weak_ar:
      'المورفين يخفض المادة P والإنكيفالين يخفضها أيضاً فيختفي الألم.',
    sample_strong_ar:
      'يتشابه كل من المورفين والإنكيفالين في تثبيط تحرير المبلغ العصبي (المادة P) من النهاية قبل المشبكية وبالتالي كبح انتقال الرسالة العصبية للألم، بينما يختلفان في أن الإنكيفالين مادة داخلية طبيعية سريعة التفكك أما المورفين فمادة خارجية مفعولها أطول. ومنه نستنتج أن المورفين يماثل بنية الإنكيفالين ويثبط المشبك المنبه للألم بتثبته على نفس المستقبلات الغشائية.',
    expected_entities: [
      { label_ar: 'المورفين والإنكيفالين', synonyms: ['المورفين', 'مورفين', 'الإنكيفالين', 'انكيفالين'] },
      { label_ar: 'المادة P', synonyms: ['المادة p', 'مادة p'] },
      { label_ar: 'تثبيط تحرير / كبح الألم', synonyms: ['تثبيط', 'يثبط', 'كبح', 'الألم'] },
      { label_ar: 'المستقبلات الغشائية / تماثل بنيوي', synonyms: ['المستقبلات', 'تماثل', 'يماثل'] },
    ],
  },
  {
    id: 'eval_silver_ricine',
    title_ar: 'السلسلة الفضية · تحليل سم الريسين (و1)',
    checklist_id: 'chk_analyse',
    question_ar: 'حلّل نتائج دمج اليوريدين واللوسين المشعّين بوجود تراكيز متزايدة من سم الريسين ثم استنتج مستوى تأثيره.',
    sample_weak_ar:
      'ينخفض المنحنى تاع اللوسين إلى 0% لأن الريسين يخرب الريبوزوم ويوقف الترجمة. نستنتج أن اللوسين انخفض إلى 0%.',
    sample_strong_ar:
      'يمثل المنحنى تغيّرات نسبة دمج كل من اليوريدين واللوسين المشعّين (%) بدلالة تركيز سم الريسين. حيث نلاحظ بقاء نسبة دمج اليوريدين ثابتة عند 100% مهما زاد التركيز، بينما تتناقص نسبة دمج اللوسين تدريجياً حتى تنعدم عند التراكيز المرتفعة. إذن يثبّط الريسين دمج الأحماض الأمينية دون المساس بتركيب الـ ARN. ومنه نستنتج أن سم الريسين يوقف مرحلة الترجمة ولا يؤثر على الاستنساخ.',
    expected_entities: [
      { label_ar: 'اليوريدين المشع (100%)', synonyms: ['اليوريدين', 'يوريدين', '100%'] },
      { label_ar: 'اللوسين المشع / الأحماض الأمينية', synonyms: ['اللوسين', 'لوسين', 'الأحماض الأمينية'] },
      { label_ar: 'الترجمة (مثبطة)', synonyms: ['الترجمة', 'ترجمة'] },
      { label_ar: 'الاستنساخ (سليم)', synonyms: ['الاستنساخ', 'استنساخ'] },
    ],
  },
  {
    id: 'eval_silver_amylase_trp58',
    title_ar: 'السلسلة الفضية · طفرة الأميلاز Trp58 (و3)',
    checklist_id: 'chk_interpret',
    question_ar: 'فسّر انخفاض النشاط الإنزيمي للأميلاز الطافر (Trp58 → Ala58) محدّداً انتماء الحمض 58 لموقع التثبيت.',
    sample_weak_ar:
      'نلاحظ تباعد المسافة إلى 6.8 Å وانخفاض النشاط إلى 0.005 عند الأميلاز الطافر.',
    sample_strong_ar:
      'نلاحظ تراجع النشاط الإنزيمي للأميلاز الطافر (Ala58) إلى 0.005 و.إ بالتزامن مع تباعد المسافة عن الركيزة من 3.8 إلى 6.8 أنغستروم؛ ويعود ذلك إلى استبدال التريبتوفان بالألانين في موقع التثبيت داخل الموقع الفعال مما يمنع تشكّل الروابط الانتقالية الضعيفة مع النشاء، وبالتالي يقل تشكّل المعقد (إنزيم–ركيزة ES) وتنخفض سرعة التحفيز، مما يدل على انتماء الحمض الأميني Trp58 إلى موقع التثبيت.',
    expected_entities: [
      { label_ar: 'استبدال Trp58 بـ Ala58', synonyms: ['trp58', 'ala58', 'التريبتوفان', 'الألانين'] },
      { label_ar: 'المسافة (3.8 إلى 6.8)', synonyms: ['6.8', '3.8', 'المسافة', 'تباعد'] },
      { label_ar: 'الروابط الانتقالية / المعقد ES', synonyms: ['روابط انتقالية', 'المعقد', 'es'] },
      { label_ar: 'موقع التثبيت', synonyms: ['موقع التثبيت', 'التثبيت'] },
    ],
  },
  {
    id: 'eval_silver_ddt_validate',
    title_ar: 'السلسلة الفضية · مبيد DDT و Patch-Clamp (و5)',
    checklist_id: 'chk_complex_validate',
    question_ar: 'باستغلال نتائج Patch-Clamp، اشرح سبب بقاء زوال الاستقطاب (+25 mV) في وجود DDT وصادق على الفرضية الصحيحة.',
    sample_weak_ar:
      'في وجود DDT يبقى الكمون عند +25 mV لأن قنوات الصوديوم تبقى مفتوحة ولا تعود للراحة.',
    sample_strong_ar:
      'من استغلال نتائج تقنية Patch-Clamp نلاحظ في وجود مبيد DDT بقاء التيار الخارجي لشوارد K+ طبيعياً مما ينفي فرضية تعطّل قنوات البوتاسيوم، بينما يستمر التيار الداخلي لشوارد Na+ دون انقطاع، ومنه نستنتج أن DDT يمنع انغلاق القنوات الفولطية لـ Na+. بالربط مع مكتسبات الدرس: استمرار تدفق Na+ للداخل يحافظ على زوال استقطاب متواصل (+25 mV) ويمنع عودة الاستقطاب فتتشنج العضلات. وهذا ما يؤكد ويصادق على صحة فرضية منع انغلاق قنوات Na+ الفولطية وينفي فرضية قنوات K+.',
    expected_entities: [
      { label_ar: 'تقنية Patch-Clamp', synonyms: ['patch', 'باتش', 'تيار'] },
      { label_ar: 'سلامة تيار K⁺ (نفي الفرضية)', synonyms: ['k+', 'البوتاسيوم', 'ينفي'] },
      { label_ar: 'استمرار تيار Na⁺ ومنع انغلاق قنواته', synonyms: ['na+', 'الصوديوم', 'منع انغلاق', 'انغلاق'] },
      { label_ar: 'زوال استقطاب متواصل / تشنج', synonyms: ['زوال استقطاب', 'عودة الاستقطاب', 'تشنج'] },
    ],
  },
  {
    id: 'eval_silver_oligomycine',
    title_ar: 'السلسلة الفضية · الأوليغوميسين و ATP سنتتاز (و7)',
    checklist_id: 'chk_complex_validate',
    question_ar: 'باستغلال معطيات الحويصلات المزودة بالكريات المذنبة، فسّر توقف تركيب ATP بوجود الأوليغوميسين وصادق على الفرضية.',
    sample_weak_ar:
      'الأوليغوميسين يوقف إنتاج ATP في الميتوكندري مع أن أكسدة المرافقات تحدث في البداية.',
    sample_strong_ar:
      'من استغلال نتائج التجربة نلاحظ في وجود الأوليغوميسين حدوث أكسدة المرافقات الإنزيمية RH2 (+) مقابل انعدام تام لتركيب الـ ATP (-)، ومنه نستنتج أن الأوليغوميسين يثبّط عمل الكريات المذنبة (إنزيم ATP سنتتاز). بالربط مع مكتسبات الدرس: يسدّ الأوليغوميسين قناة عودة البروتونات H+ عبر الكرية المذنبة نحو الحشوة، فيتوقف استغلال تدرّج البروتونات وتتوقف فسفرة ADP + Pi إلى ATP. وهذا ما يؤكد ويصادق على صحة فرضية استهداف الكريات المذنبة تحديداً.',
    expected_entities: [
      { label_ar: 'أكسدة RH2 (+) وغياب ATP (-)', synonyms: ['rh2', 'أكسدة', 'atp'] },
      { label_ar: 'الكريات المذنبة / ATP سنتتاز', synonyms: ['الكريات المذنبة', 'الكرية المذنبة', 'سنتتاز'] },
      { label_ar: 'قناة البروتونات H⁺ وتدرجها', synonyms: ['البروتونات', 'h+', 'تدرج'] },
      { label_ar: 'توقف فسفرة ADP + Pi', synonyms: ['فسفرة', 'adp'] },
    ],
  },
  {
    id: 'eval_paper_schema_part3',
    title_ar: 'التحقق الورقي · رسم/مخطط الجزء الثالث (ثنائية الحالة)',
    checklist_id: 'chk_schema',
    question_ar:
      'الجزء الثالث: أنجز على الورقة رسماً تخطيطياً وظيفياً (أو مخططاً تحصيلياً) يوضّح آلية تأثير مبيد/سمّ مشبكي مقارنة بالحالة الطبيعية.',
    sample_weak_ar:
      'رسمت مشبكاً فيه سمّ يمنع مرور الرسالة العصبية وكتبت عنواناً في الأعلى بدون أرقام.',
    sample_strong_ar:
      'العنوان المؤطّر في الأسفل: رسم تخطيطي وظيفي يوضّح آلية النقل المشبكي في الحالة الطبيعية (غياب السمّ) وحالة التثبيط (وجود السمّ). المفتاح المرقّم (1←5): 1 وصول كمون عمل، 2 دخول Ca²⁺، 3 طرح ACh، 4 انفتاح القنوات المبوبة كيميائياً وتولّد PPSE في الحالة الطبيعية مقابل انسدادها بوجود السمّ، 5 توقف تقلص العضلة. البيانات أفقية متوازية داخل إطار عام.',
    expected_entities: [
      { label_ar: 'الحالة الطبيعية + حالة التثبيط (ثنائية الحالة)', synonyms: ['الطبيعية', 'غياب السم', 'التثبيط', 'وجود السم'] },
      { label_ar: 'أرقام التسلسل والمفتاح (1←5)', synonyms: ['المفتاح', 'مرقم', '1', 'تسلسل'] },
      { label_ar: 'عنوان مؤطّر في الأسفل + إطار عام', synonyms: ['العنوان', 'إطار', 'مؤطر'] },
      { label_ar: 'بيانات أفقية متوازية', synonyms: ['أفقية', 'بيانات', 'متوازية'] },
    ],
  },
];

export interface StepEvalResult {
  step_id: string;
  label_ar: string;
  passed: boolean;
  reason_ar: string;
}

export interface OfficialIndicatorItem {
  id: string;
  label_ar: string;
  points_hint_ar: string;
}

/**
 * Libellé HONNÊTE des grilles d'auto-évaluation.
 * Ces grilles NE sont PAS une grille officielle ONEC publiée : ce sont des
 * grilles d'entraînement construites à partir des critères de correction du
 * Baccalauréat. On l'affiche partout au lieu de « grille officielle ».
 */
export const TRAINING_GRID_LABEL_AR =
  'شبكة تدريبية مستوحاة من معايير البكالوريا (ONEC)';

export const OFFICIAL_INDICATOR_RUBRICS: Record<ChecklistId, readonly OfficialIndicatorItem[]> = {
  chk_analyse: [
    { id: 'ind_an_1', label_ar: 'تعريف الوثيقة بدقة (المتغير التابع + وحدته بدلالة المتغير المستقل + الشروط التجريبية)', points_hint_ar: '0.25 ن' },
    { id: 'ind_an_2', label_ar: 'تقسيم المجالات ووصف تغيّر الظاهرة نفسها (وليس «صعود/نزول المنحنى») مع القيم والوحدات', points_hint_ar: '0.50 ن' },
    { id: 'ind_an_3', label_ar: 'خلو التحليل تماماً من التفسير الصريح («لأن / راجع إلى») والمقنّع («وهذا يدل على»)', points_hint_ar: 'شرط قبول' },
    { id: 'ind_an_4', label_ar: 'إبراز العلاقة الوصفية (طردية/عكسية) إن وُجدت، ثم ختم باستنتاج علمي مجرّد بلا أرقام يخدم هدف التمرين', points_hint_ar: '0.50 ن' },
  ],
  chk_interpret: [
    { id: 'ind_in_1', label_ar: 'تحديد الظاهرة أو النتيجة التجريبية المراد تفسيرها بدقة دون إعادة سرد الجدول كاملاً', points_hint_ar: '0.25 ن' },
    { id: 'ind_in_2', label_ar: 'توظيف رابط سببي صريح («يعود ذلك إلى / لأن / يرجع إلى») مع استحضار الآلية الجزيئية/الخلوية الدقيقة من المنهاج', points_hint_ar: '0.75 ن' },
    { id: 'ind_in_3', label_ar: 'توافق الآلية المذكورة حرفياً مع معطيات السند (الجزيئة، الإنزيم، القناة، الطفرة المحددة في التمرين)', points_hint_ar: '0.50 ن' },
    { id: 'ind_in_4', label_ar: 'إغلاق التفسير بالمآل الوظيفي للخلية أو العضوية (النتيجة النهائية)', points_hint_ar: '0.25 ن' },
  ],
  chk_compare: [
    { id: 'ind_cp_1', label_ar: 'تحديد طرفي المقارنة ومعايير المقارنة المشتركة (التركيز، النشاط، البنية، الشاهد مقابل التجربة)', points_hint_ar: '0.25 ن' },
    { id: 'ind_cp_2', label_ar: 'ذكر أوجه التشابه أولاً إن وُجدت، ثم التقابل المباشر لأوجه الاختلاف بأدوات التناظر («بينما / في حين»)', points_hint_ar: '0.75 ن' },
    { id: 'ind_cp_3', label_ar: 'تجنّب السرد المتوازي المعزول (وصف أ في فقرة ثم ب في فقرة دون ربط تقابلي)', points_hint_ar: 'شرط قبول' },
    { id: 'ind_cp_4', label_ar: 'استنتاج علمي مجرّد يُبرز الفارق الجوهري أو أثر العامل المتغيّر دون تكرار الأرقام', points_hint_ar: '0.50 ن' },
  ],
  chk_hypothesis: [
    { id: 'ind_hy_1', label_ar: 'صياغة خبرية علمية واضحة وموجزة قابلة للاختبار («نقترح الفرضية التالية: يثبّط... / يعود السبب إلى...»)', points_hint_ar: '0.50 ن' },
    { id: 'ind_hy_2', label_ar: 'خلو الصياغة تماماً من ألفاظ الشك الإنشائية («ربما / أظن / لعل») ومن اليقين المسبق («بالتأكيد / نستنتج»)', points_hint_ar: 'شرط قبول' },
    { id: 'ind_hy_3', label_ar: 'تحديد هدف جزيئي أو مرحلة دقيقة (إنزيم، مستقبل قنوي، استنساخ، ترجمة، طفرة) دون حرق تفاصيل الجزء الثاني', points_hint_ar: '0.50 ن' },
    { id: 'ind_hy_4', label_ar: 'الوجاهة العلمية: عدم تناقض الفرضية مع أي معطى وارد في الجزء الأول أو التمهيد', points_hint_ar: '0.50 ن' },
  ],
  chk_complex_validate: [
    { id: 'ind_cv_1', label_ar: 'استغلال كل شكل من أشكال الوثيقة (أ، ب، ج) على حدة بتحليل/مقارنة + استنتاج جزئي (بأي ترتيب منطقي تراه مناسباً)', points_hint_ar: '1.50 ن' },
    { id: 'ind_cv_2', label_ar: 'عدم إهمال التجربة الشاهدة (المرجعية) أثناء الاستغلال لتبرير أثر العامل المدروس', points_hint_ar: '0.50 ن' },
    { id: 'ind_cv_3', label_ar: 'بناء فقرة التركيب (الإسمنت المنطقي): دمج الاستنتاجات الجزئية مع المكتسبات القبلية لحل المشكل العلمي', points_hint_ar: '1.00 ن' },
    { id: 'ind_cv_4', label_ar: 'عند المصادقة: النطق بحكم صريح يؤكّد الفرضية الصحيحة وينفي/يستبعد كل فرضية خاطئة بدليلها', points_hint_ar: '0.50 ن' },
  ],
  chk_scientific_text: [
    { id: 'ind_st_1', label_ar: 'مقدمة موجزة من السياق + إشكالية بعلامة استفهام (؟) تغطي جميع شقي السؤال دون التلميح للإجابة مسبقاً', points_hint_ar: '0.50 ن' },
    { id: 'ind_st_2', label_ar: 'عرض مهيكل ومتسلسل زمنياً ومنطقياً (تقنية الشريط البطيء) غني بالكلمات المفتاحية للمنهاج', points_hint_ar: '1.25 ن' },
    { id: 'ind_st_3', label_ar: 'سياقة العرض مع التمرين (إدماج الدواء/السمّ/الطفرة في التمرين 3) + إدراج الأفكار الثانوية المدعّمة دون خروج عن الموضوع', points_hint_ar: '0.75 ن' },
    { id: 'ind_st_4', label_ar: 'خاتمة مركّزة (سطران) تجيب مباشرة وإجمالاً عن الإشكالية المطروحة دون إضافة تفاصيل جديدة', points_hint_ar: '0.50 ن' },
  ],
  chk_schema: [
    { id: 'ind_sc_1', label_ar: 'احترام النوع المطلوب حرفياً على الورقة: مخطط تحصيلي (إطارات + أسهم موجهة) أم رسم وظيفي (بنيات + أرقام 1، 2، 3 + مفتاح) أم رسم تفسيري (بنيات + أسهم غير مرقّمة)', points_hint_ar: '0.50 ن' },
    { id: 'ind_sc_2', label_ar: 'جودة الرسم الورقي: رسم كبير واضح داخل إطار عام، وأسهم بيانات أفقية ومتوازية غير متقاطعة', points_hint_ar: '0.25 ن' },
    { id: 'ind_sc_3', label_ar: 'في الجزء الثالث (الحصيلة التركيبية): تمثيل الحالتين معاً — الحالة الطبيعية (الشاهدة) بجانب الحالة غير الطبيعية (الدواء/السم/الطفرة)', points_hint_ar: '0.75 ن' },
    { id: 'ind_sc_4', label_ar: 'اكتمال الهوية البصرية: كافة البيانات العلمية الصحيحة + مفتاح مرقّم للرسم الوظيفي + عنوان دقيق ومؤطّر في الأسفل', points_hint_ar: '0.50 ن' },
  ],
};

export interface TwoLayerEvaluation {
  methodology_score_10: number;
  science_score_10: number;
  step_results: StepEvalResult[];
  traps_detected: string[];
  corrector_flags: CorrectorFlag[];
  matched_entities: string[];
  missing_entities: string[];
  darija_summary: string;
  honest_disclaimer_ar: string;
  official_indicators: readonly OfficialIndicatorItem[];
  is_paper_schema_mode: boolean;
}

function normAr(s: string): string {
  return normalizeBacText(s);
}

/** Strict measurement-unit detector for BAC quantitative analysis (rejects bare digits or bare 'بدلالة'). */
const REAL_MEASUREMENT_UNIT_RE =
  /(و\.إ|وحدة اعتبارية|%|غ\/ل|ملغ|ميكروغرام|ميكرومول|نانومول|مليمول|ملي ثا|ملي فولت|mmol|mg|ml|µg|ug|mv|ms|µm|nm|km|Å|أنغستروم|°م|°c|دقيقة|ثانية|ثا|ساعة|أيام|يوم|كم|(?:\d|\))\s*د(?:\s|$|[،.,)]))/i;

export function evaluateTwoLayerAnswer(
  answerText: string,
  checklistId: ChecklistId,
  expectedEntities: ScientificEntitySpec[],
): TwoLayerEvaluation {
  const checklist = CHECKLIST_MAP[checklistId];
  const raw = answerText.trim();
  const normalized = normAr(raw);
  const official_indicators = OFFICIAL_INDICATOR_RUBRICS[checklistId] ?? [];
  const is_paper_schema_mode = checklistId === 'chk_schema';

  // Layer 1: Methodology checklist structural rules
  let earnedWeight = 0;
  let totalWeight = 0;
  const traps_detected: string[] = [];
  const step_results: StepEvalResult[] = [];

  for (const step of checklist.steps) {
    const rules = step.grading_rules ?? {};
    let passed = true;
    let reason = 'مؤشر هيكلي موجود — تحقّق من دقته العلمية في الشبكة أسفله';

    if (rules.must_contain_char && !raw.includes(rules.must_contain_char)) {
      passed = false;
      reason = `ناقص علامة (${rules.must_contain_char}) في المقدمة`;
      traps_detected.push('MISSING_QUESTION_MARK');
    }

    if (passed && rules.forbidden_patterns && rules.forbidden_patterns.length > 0) {
      const hitForbidden = rules.forbidden_patterns.find((p) => normalized.includes(normAr(p)));
      if (hitForbidden) {
        passed = false;
        reason = `فخ! استعملت «${hitForbidden}» (تفسير صريح أو مقنّع داخل التحليل)`;
        traps_detected.push('INTERPRET_IN_ANALYSE');
      }
    }

    if (passed && rules.discouraged_words && rules.discouraged_words.length > 0) {
      const hitBad = rules.discouraged_words.find((w) => normalized.includes(normAr(w)));
      if (hitBad) {
        passed = false;
        reason = `تجنّب «${hitBad}» — الفرضية تُصاغ كجملة خبرية علمية واضحة دون تردد`;
        traps_detected.push('WEAK_HYPOTHESIS_WORD');
      }
    }

    if (passed && rules.required_connectors && rules.required_connectors.length > 0) {
      const foundConn = rules.required_connectors.some((c) => normalized.includes(normAr(c)));
      if (!foundConn) {
        passed = false;
        reason = `ناقص رابط منهجي (مثل: ${rules.required_connectors.slice(0, 2).join(' / ')})`;
      }
    }

    if (passed && rules.require_units) {
      const hasRealUnit = REAL_MEASUREMENT_UNIT_RE.test(raw);
      if (!hasRealUnit) {
        passed = false;
        reason = 'ناقص ذكر وحدة القياس الحقيقية (مثل: و.إ، %، غ/ل، ملغ، دقيقة، mV، كم...)';
        if (!traps_detected.includes('MISSING_UNIT')) {
          traps_detected.push('MISSING_UNIT');
        }
      }
    }

    if (passed && rules.forbid_raw_numbers) {
      const conclusionIdx = Math.max(
        normalized.lastIndexOf(normAr('نستنتج')),
        normalized.lastIndexOf(normAr('اذن')),
      );
      if (conclusionIdx >= 0) {
        const conclusionTail = raw.slice(conclusionIdx);
        if (/\d/.test(conclusionTail)) {
          passed = false;
          reason = 'الاستنتاج فيه أرقام — لازم يكون فكرة علمية مجرّدة بلا أرقام';
          traps_detected.push('NUMBERS_IN_CONCLUSION');
        }
      }
    }

    if (!raw) {
      passed = false;
      reason = 'اكتب إجابتك أولاً لإجراء الفحص الهيكلي الأولي';
      totalWeight += step.weight;
    } else if (step.optional && !passed) {
      // Optional steps (e.g. an_3 "كلما", cp_2 "أوجه التشابه", st_2_normal_abnormal)
      // must NOT fail or penalize methodology score when absent from the answer.
      passed = true;
      reason = 'خطوة اختيارية (عند وجودها في السند) — عدم ذكرها لا يُنقص العلامة';
    } else {
      totalWeight += step.weight;
      if (passed) {
        earnedWeight += step.weight;
      }
    }

    step_results.push({
      step_id: step.step_id,
      label_ar: step.label_ar,
      passed,
      reason_ar: reason,
    });
  }

  // ONEC vague-verb check: flag bare "يؤثر / تؤثر" in a hypothesis or conclusion without a directional verb
  if (raw) {
    const vagueAffectRe = /(?:يؤث[ّ]?ر|تؤث[ّ]?ر|يوثر|توثر)/g;
    const directionalVerbRe =
      /(?:يثب[ّ]?ط|تثب[ّ]?ط|يكبح|تكبح|يوقف|توقف|يمنع|تمنع|ينش[ّ]?ط|تنش[ّ]?ط|يزيد|تزيد|يحف[ّ]?ز|تحف[ّ]?ز)/;
    const segmentsToCheck: string[] = [];
    if (checklistId === 'chk_hypothesis') {
      segmentsToCheck.push(raw);
    } else {
      const conclMatch = /(نستنتج|الاستنتاج|ومنه|إذن|اذن|وعليه|الفرضية|فرضية)/.exec(raw);
      if (conclMatch) {
        segmentsToCheck.push(raw.slice(conclMatch.index));
      }
    }
    let hasVagueAffect = false;
    for (const seg of segmentsToCheck) {
      vagueAffectRe.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = vagueAffectRe.exec(seg)) !== null) {
        const winStart = Math.max(0, m.index - 80);
        const winEnd = Math.min(seg.length, m.index + m[0].length + 80);
        if (!directionalVerbRe.test(seg.slice(winStart, winEnd))) {
          hasVagueAffect = true;
          break;
        }
      }
      if (hasVagueAffect) break;
    }
    if (hasVagueAffect) {
      if (!traps_detected.includes('VAGUE_AFFECT_VERB')) {
        traps_detected.push('VAGUE_AFFECT_VERB');
      }
      const vagueReason =
        'احذر الفخ! كلمة «يؤثر» وحدها غير مقبولة في الاستنتاج أو الفرضية — حدّد اتجاه التأثير بدقة: يثبّط / يوقف / يكبح أم ينشّط / يزيد؟';
      const targetIdx =
        checklistId === 'chk_hypothesis'
          ? step_results.findIndex((s) => s.step_id === 'hy_2')
          : step_results.findIndex(
              (s) =>
                s.step_id === 'an_4' ||
                s.step_id === 'cp_4' ||
                s.step_id === 'cv_2' ||
                s.label_ar.includes('الاستنتاج'),
            );
      if (targetIdx >= 0) {
        const wasPassed = step_results[targetIdx].passed;
        step_results[targetIdx] = {
          ...step_results[targetIdx],
          passed: false,
          reason_ar: vagueReason,
        };
        if (wasPassed) {
          earnedWeight = Math.max(0, earnedWeight - (checklist.steps[targetIdx]?.weight ?? 0));
        }
      }
    }
  }

  // Official BAC Corrector Dictionary flags (PREUVE_FAIBLE, CONFLIT_REF, FAUX_AMI_MICHAELIS)
  const allExpectedSynonyms = expectedEntities.flatMap((e) => e.synonyms);
  const corrector_flags = detectCorrectorFlags(raw, allExpectedSynonyms);
  for (const flag of corrector_flags) {
    if (!traps_detected.includes(flag.code)) {
      traps_detected.push(flag.code);
    }
  }

  if (corrector_flags.some((f) => f.code === 'PREUVE_FAIBLE')) {
    const conclStepIdx = step_results.findIndex(
      (s) =>
        s.step_id.includes('concl') ||
        s.label_ar.includes('الاستنتاج') ||
        s.label_ar.includes('الخاتمة'),
    );
    if (conclStepIdx >= 0 && step_results[conclStepIdx].passed) {
      step_results[conclStepIdx] = {
        ...step_results[conclStepIdx],
        passed: false,
        reason_ar: 'استنتاج عام بلا فكرة علمية — أضف المصطلح العلمي المستخلص (PREUVE_FAIBLE)',
      };
      earnedWeight = Math.max(0, earnedWeight - (checklist.steps[conclStepIdx]?.weight ?? 0));
    }
  }

  // Anti-keyword-soup guard: very short answers (< 8 words) cannot earn full structural score
  const wordCount = raw ? raw.split(/\s+/).filter(Boolean).length : 0;
  let methodology_score_10 =
    totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 10) : 0;
  if (raw && wordCount < 8 && methodology_score_10 > 5) {
    methodology_score_10 = 5;
    if (!traps_detected.includes('TOO_BRIEF_STRUCTURAL')) {
      traps_detected.push('TOO_BRIEF_STRUCTURAL');
    }
  }

  // Layer 2: Scientific entities extraction (with Algerian spelling & Darija tolerance)
  const matched_entities: string[] = [];
  const missing_entities: string[] = [];
  for (const ent of expectedEntities) {
    const found = ent.synonyms.some((syn) => normalized.includes(normAr(syn)));
    if (found) matched_entities.push(ent.label_ar);
    else missing_entities.push(ent.label_ar);
  }
  const science_score_10 =
    expectedEntities.length > 0
      ? Math.round((matched_entities.length / expectedEntities.length) * 10)
      : 10;

  const honest_disclaimer_ar = is_paper_schema_mode
    ? `تنبيه منهجي مهم: المخطط والرسم التخطيطي يُقيّمان على الورقة البيضاء؛ استعمل شبكة التحقق الورقي أدناه للتأكد من الأسهم الأفقية والمفتاح (في الرسم الوظيفي فقط) والعنوان المؤطّر وثنائية الحالة الطبيعية/غير الطبيعية. هذه ${TRAINING_GRID_LABEL_AR} وليست شبكة رسمية منشورة.`
    : `فحص هيكلي أولي (مؤشرات أولية للروابط والمصطلحات) — لا يغني عن التحقق الذاتي من صحة الاستدلال العلمي عبر ${TRAINING_GRID_LABEL_AR} أسفله، وهي شبكة تدريبية وليست شبكة رسمية منشورة.`;

  // Honest diagnostic summary (never promises an automatic 18+ solely from connectors)
  const failedSteps = step_results.filter((s) => !s.passed).map((s) => s.label_ar);
  let darija_summary = '';
  if (!raw) {
    darija_summary = `اكتب إجابتك أو جرّب نموذجاً جاهزاً للفحص الهيكلي الأولي ثم التحقق بـ${TRAINING_GRID_LABEL_AR}.`;
  } else if (traps_detected.includes('VAGUE_AFFECT_VERB')) {
    darija_summary =
      'احذر الفخ! كلمة «يؤثر» وحدها غير مقبولة في الاستنتاج أو الفرضية — حدّد اتجاه التأثير بدقة: يثبّط / يوقف / يكبح أم ينشّط / يزيد؟';
  } else if (corrector_flags.length > 0) {
    darija_summary = corrector_flags[0].darija_tip;
  } else if (methodology_score_10 >= 8 && science_score_10 >= 8) {
    darija_summary = `مؤشرات هيكلية أولية ممتازة — المصطلحات ${science_score_10}/10 والهيكلة ${methodology_score_10}/10؛ تحقّق الآن من دقة الاستدلال العلمي في شبكة المؤشرات التدريبية أسفله قبل اعتماد علامتك.`;
  } else if (science_score_10 >= 7 && methodology_score_10 < 7) {
    darija_summary = `المصطلحات العلمية ${science_score_10}/10 · الهيكلة المنهجية ${methodology_score_10}/10 — راك فاهم الدرس، برك ناقصك: ${failedSteps.slice(0, 2).join(' + ')}.`;
  } else if (methodology_score_10 >= 7 && science_score_10 < 7) {
    darija_summary = `الهيكلة الأولية جيدة (${methodology_score_10}/10) · لكن تنقصك المصطلحات العلمية المفتاحية: ${missing_entities.slice(0, 2).join('، ')}.`;
  } else {
    darija_summary = `المصطلحات ${science_score_10}/10 · الهيكلة ${methodology_score_10}/10 — طبّق خطوات البطاقة وراجع شبكة المؤشرات التدريبية أسفله ثم أعد المحاولة.`;
  }

  return {
    methodology_score_10,
    science_score_10,
    step_results,
    traps_detected,
    corrector_flags,
    matched_entities,
    missing_entities,
    darija_summary,
    honest_disclaimer_ar,
    official_indicators,
    is_paper_schema_mode,
  };
}

// ============================================================================
// CONSIGNE DECOMPOSER ("فكّكلي التعليمة" — 26 Verbs, Dual-Consignes & Context-Dependence)
// ============================================================================

export type VerbFamilyCategoryAr =
  | 'استرجاع / مهمة بسيطة'
  | 'تحليل ووصف'
  | 'تفسير وتعليل'
  | 'مهمة مركّبة / استدلال'
  | 'تحرير / تمثيل بياني'
  | 'حساب وراثي';

export interface DetectedVerbClause {
  verb_id: string;
  verb_ar: string;
  category_ar: VerbFamilyCategoryAr;
  checklist_id: ChecklistId;
  is_open_task: boolean;
  is_context_dependent: boolean;
  position: number;
  execution_steps_ar: string[];
  trap_note_ar: string;
}

export interface DecomposedConsigne {
  detected_checklist: MicroChecklist;
  is_open_task: boolean;
  steps_to_execute: string[];
  darija_secret: string;
  detected_verbs: DetectedVerbClause[];
  is_dual_consigne: boolean;
  is_context_dependent: boolean;
  doc_already_exploited: boolean;
  task_status_label_ar: string;
  non_repetition_note_ar: string | null;
}

export interface DecomposeConsigneOptions {
  /** Set to true when the referenced document/figure was already exploited in a previous question. */
  docAlreadyExploited?: boolean;
}

interface VerbPatternRule {
  verb_id: string;
  verb_ar: string;
  patterns: readonly string[];
  category_ar: VerbFamilyCategoryAr;
  checklist_id: ChecklistId;
  base_open_task: boolean;
  context_dependent: boolean;
  steps_when_new_doc: readonly string[];
  steps_when_already_exploited?: readonly string[];
  trap_note_ar: string;
  /** Higher priority wins when two patterns overlap on the exact same substring (e.g. 'تحليلاً مقارناً' beats 'حلّل'). */
  priority: number;
}

const BAC_26_VERB_RULES: readonly VerbPatternRule[] = [
  {
    verb_id: 'v_sci_text',
    verb_ar: 'اكتب نصاً علمياً',
    patterns: ['اكتب نصا علميا', 'لخص في نص علمي', 'وضح في نص علمي', 'نصا علميا', 'نص علمي'],
    category_ar: 'تحرير / تمثيل بياني',
    checklist_id: 'chk_scientific_text',
    base_open_task: true,
    context_dependent: false,
    steps_when_new_doc: [
      'المقدمة: مدخل موجز من السياق + طرح الإشكالية بعلامة استفهام (؟) تغطي كل شقي السؤال دون حرق الإجابة.',
      'العرض: فقرات متسلسلة زمنياً ومنطقياً (الشريط البطيء) بالكلمات المفتاحية + إدماج معطيات التمرين (الدواء/السم/الطفرة) والأفكار المدعّمة.',
      'الخاتمة: سطران يجيبان مباشرة وإجمالاً عن الإشكالية دون تفاصيل جديدة.',
    ],
    trap_note_ar: 'لا تسرّد نصاً محفوظاً في التمرين 3 بلا إدماج الدواء أو الطفرة، وانتبه للفارق بين «اكتب نصاً علمياً» و«وضّح انطلاقاً مما توصلت إليه» (حصيلة بدون مقدمة/خاتمة).',
    priority: 100,
  },
  {
    verb_id: 'v_schema',
    verb_ar: 'أنجز مخططاً / رسماً تخطيطياً',
    patterns: ['رسم تخطيطي وظيفي', 'رسما تخطيطيا وظيفيا', 'رسم تخطيطي تفسيري', 'رسما تخطيطيا تفسيريا', 'مخططا تحصيليا', 'مخطط تحصيلي', 'مخططا', 'مخطط', 'رسما تخطيطيا', 'رسم تخطيطي', 'مثل برسم'],
    category_ar: 'تحرير / تمثيل بياني',
    checklist_id: 'chk_schema',
    base_open_task: false,
    context_dependent: false,
    steps_when_new_doc: [
      'حدّد النوع المطلوب بدقة: مخطط (إطارات وأسهم موجهة) · رسم وظيفي (بنيات + خطوات مرقّمة 1، 2، 3 + مفتاح) · رسم تفسيري (بنيات + أسهم غير مرقّمة).',
      'في الجزء الثالث (الحصيلة التركيبية): مثّل الحالتين معاً — الحالة الطبيعية بجانب حالة الخلل/الدواء.',
      'استعمل أسهم بيانات أفقية متوازية، وأضف إطاراً عاماً وعنواناً مؤطّراً أسفل الرسم.',
    ],
    trap_note_ar: 'الاكتفاء بحالة المرض دون الحالة الطبيعية في الجزء الثالث أو نسيان المفتاح المرقّم في الرسم الوظيفي يُخصم عليه مباشرة.',
    priority: 95,
  },
  {
    verb_id: 'v_comparative_analysis',
    verb_ar: 'تحليل مقارن',
    patterns: ['تحليلا مقارنا', 'تحليل مقارن'],
    category_ar: 'مهمة مركّبة / استدلال',
    checklist_id: 'chk_compare',
    base_open_task: true,
    context_dependent: false,
    steps_when_new_doc: [
      'تحديد الوثيقة والمتغيّرين والطرفين محل المقارنة (الشاهد مقابل الشرط التجريبي).',
      'القراءة المتوازية بالأرقام والوحدات في كل مجال باستعمال أدوات التناظر («بينما / في حين / مقارنةً بـ...»).',
      'الختم باستنتاج علمي مجرّد بلا أرقام يُبرز أثر العامل المتغيّر.',
    ],
    trap_note_ar: 'التحليل المقارن مهمة مركّبة: لا تحلّل كل منحنى في فقرة معزولة دون تقابل مباشر بـ«بينما / في حين».',
    priority: 92,
  },
  {
    verb_id: 'v_validate',
    verb_ar: 'صادق على صحة الفرضية',
    patterns: ['صادق على صحه', 'صادق على الفرضيه', 'صادق على الفرضيات', 'صادق', 'تحقق من صحه', 'ناقش صحه الفرضيه', 'ناقش صحه الفرضيات'],
    category_ar: 'مهمة مركّبة / استدلال',
    checklist_id: 'chk_complex_validate',
    base_open_task: true,
    context_dependent: false,
    steps_when_new_doc: [
      'استغلال كل شكل من أشكال الوثيقة (أ، ب، ج) على حدة بتحليل/مقارنة + استنتاج جزئي (بأي ترتيب منطقي).',
      'بناء التركيب (الإسمنت): ربط الاستنتاجات الجزئية بمكتسبات الدرس لحل المشكل العلمي.',
      'النطق بالحكم الصريح: تأكيد صحة الفرضية الصائبة واستبعاد/نفي كل فرضية خاطئة بدليلها التجريبي.',
    ],
    trap_note_ar: 'إهمال نفي الفرضيات الخاطئة (أو القفز للحكم دون استغلال الأشكال) يضيّع نصف علامة المصادقة.',
    priority: 90,
  },
  {
    verb_id: 'v_prove_reason',
    verb_ar: 'أثبت / برهن / استدل علمياً',
    patterns: ['استدل علميا', 'باستدلال علمي', 'استدل', 'اثبت', 'برهن'],
    category_ar: 'مهمة مركّبة / استدلال',
    checklist_id: 'chk_complex_validate',
    base_open_task: true,
    context_dependent: true,
    steps_when_new_doc: [
      'استغلال كل وثيقة/شكل (تحليل أو مقارنة + استنتاج جزئي) مع عدم إهمال التجربة الشاهدة.',
      'الربط والتركيب المنطقي بين الاستنتاجات الجزئية والمكتسبات لبناء البرهان الكامل.',
      'الختم بتأكيد الفكرة المطلوب إثباتها بدليل قاطع.',
    ],
    steps_when_already_exploited: [
      'بما أن الوثيقة سَبق استغلالها، لا تُعد التحليل؛ انطلق مباشرة من الاستنتاجات الجزئية السابقة.',
      'اربطها بمكتسبات الدرس لبناء البرهان المنطقي وإثبات المطلوب بدقة.',
    ],
    trap_note_ar: 'تأكّد هل سَبق استغلال الوثيقة في تعليمة سابقة أم لا؛ عدم تكرار الاستغلال يوفر لك وقتاً ثميناً.',
    priority: 85,
  },
  {
    verb_id: 'v_comment',
    verb_ar: 'علّق',
    patterns: ['قدم تعليقا', 'علق على', 'علق'],
    category_ar: 'مهمة مركّبة / استدلال',
    checklist_id: 'chk_complex_validate',
    base_open_task: true,
    context_dependent: false,
    steps_when_new_doc: [
      'تحليل معطيات الوثيقة بالأرقام والوحدات (دون خلط).',
      'تفسير النتائج باستحضار الآلية الجزيئية والمكتسبات القبلية.',
      'الختم باستنتاج علمي مجرّد يلخّص دلالة الوثيقة.',
    ],
    trap_note_ar: 'فعل «علّق» في الباك ليس رأياً إنشائياً؛ بل يعني حرفياً: تحليل + تفسير + استنتاج!',
    priority: 84,
  },
  {
    verb_id: 'v_critique',
    verb_ar: 'انقد / ناقش موضوعياً',
    patterns: ['انقد', 'قدم نقدا', 'ناقش'],
    category_ar: 'مهمة مركّبة / استدلال',
    checklist_id: 'chk_complex_validate',
    base_open_task: true,
    context_dependent: true,
    steps_when_new_doc: [
      'استغلال المعطيات والوثائق لاستخراج الجوانب المؤيدة (الإيجابيات/الحدود) والجوانب المعارضة.',
      'الموازنة الموضوعية بالربط مع المكتسبات العلمية.',
      'اتخاذ موقف علمي مبرّر في الخاتمة.',
    ],
    steps_when_already_exploited: [
      'انطلق من النتائج المستخرجة سابقاً للموازنة بين الإيجابيات والحدود دون إعادة تحليل الوثيقة.',
      'صُغ موقفاً علمياً مبرّراً بدقة.',
    ],
    trap_note_ar: 'في «انقد / ناقش» يجب إبراز الوجهين معاً (ما يؤيّد وما يحدّ) ثم اتخاذ موقف مبرّر.',
    priority: 82,
  },
  {
    verb_id: 'v_explain_open',
    verb_ar: 'اشرح / بيّن / وضّح',
    patterns: ['اشرح', 'بين كيف', 'بين ان', 'بين', 'وضح كيف', 'وضح ان', 'وضح'],
    category_ar: 'مهمة مركّبة / استدلال',
    checklist_id: 'chk_complex_validate',
    base_open_task: true,
    context_dependent: true,
    steps_when_new_doc: [
      'مهمة مركّبة (وثيقة غير مستغلّة بعد): استغلّ كل شكل من أشكال الوثيقة (تحليل/مقارنة + استنتاج جزئي).',
      'الربط والتركيب (الإسمنت): اجمع الاستنتاجات الجزئية مع مكتسبات الدرس في تسلسل سببي واضح للإجابة عن التعليمة.',
      'ملاحظة الجزء الثالث: إذا وردت «انطلاقاً مما توصلت إليه وضّح...» دون ذكر «نص علمي»، أجب مباشرة بتركيب متسلسل بلا مقدمة ولا خاتمة.',
    ],
    steps_when_already_exploited: [
      'مهمة بسيطة مباشرة (الوثيقة سَبق استغلالها!): يُمنع إعادة تحليل الوثيقة من الصفر.',
      'انطلق مباشرة من الاستنتاجات السابقة واربطها بمكتسبات الدرس لشرح/توضيح الآلية المطلوبة بدقة.',
    ],
    trap_note_ar: 'أفعال «اشرح / بيّن / وضّح» متغيّرة حسب السياق (فعل حربائي): مركّبة إذا لم تُستغل الوثيقة بعد، وبسيطة مباشرة إذا سَبق استغلالها!',
    priority: 80,
  },
  {
    verb_id: 'v_hypothesis',
    verb_ar: 'اقترح فرضية',
    patterns: ['اقترح فرضيه', 'اقترح فرضيتين', 'اقترح فرضيات', 'صغ فرضيه', 'فرضيه تفسيريه', 'فرضيتين', 'فرضيات', 'فرضيه'],
    category_ar: 'مهمة مركّبة / استدلال',
    checklist_id: 'chk_hypothesis',
    base_open_task: false,
    context_dependent: true,
    steps_when_new_doc: [
      'إذا ارتبطت بوثيقة غير مستغلّة بعد: استغلّ الوثيقة سريعاً لإبراز المشكل قبل صياغة الفرضية.',
      'صُغ الفرضية كجملة خبرية علمية واضحة وموجزة وقابلة للاختبار («نقترح الفرضية التالية: يثبّط... / يعود السبب إلى...»).',
      'سمّ الهدف الجزيئي بدقة (إنزيم، قناة، مستقبل، مرحلة) دون «ربما / أظن / لعل» ودون حرق الجزء الثاني.',
    ],
    steps_when_already_exploited: [
      'مباشرةً دون إعادة الاستغلال: صُغ الفرضية (أو الفرضيات المختلفة) كجملة خبرية علمية موجزة وقابلة للاختبار.',
      'تجنّب «ربما / أظن / لعل» وتأكّد من عدم تناقضها مع معطيات الجزء الأول.',
    ],
    trap_note_ar: 'اقترح فرضية تكون مركّبة إذا سُبقت بوثيقة لم تُستغلّ، وبسيطة إذا جاءت بعد استغلال الوثيقة؛ واحذر دائماً من «ربما»!',
    priority: 78,
  },
  {
    verb_id: 'v_problem',
    verb_ar: 'صُغ مشكلاً علمياً',
    patterns: ['صغ مشكلا علميا', 'اطرح مشكلا علميا', 'المشكل العلمي', 'مشكلا علميا'],
    category_ar: 'مهمة مركّبة / استدلال',
    checklist_id: 'chk_hypothesis',
    base_open_task: false,
    context_dependent: true,
    steps_when_new_doc: [
      'استخرج التناقض العلمي بين المعطى الأول والمعطى الثاني (إذا لم تُستغل الوثيقة بعد).',
      'صُغ سؤالاً علمياً دقيقاً يبدأ بـ«كيف...» أو «ما آلية...» أو «لماذا...» وينتهي بعلامة استفهام (؟).',
    ],
    steps_when_already_exploited: [
      'استحضر التناقض المستخلص سابقاً وصُغ سؤالاً علمياً دقيقاً وموجزاً ينتهي بعلامة استفهام (؟) دون تلميح للإجابة.',
    ],
    trap_note_ar: 'المشكل العلمي سؤال دقيق ينبع من تناقض علمي وينتهي وجوباً بعلامة استفهام (؟).',
    priority: 77,
  },
  {
    verb_id: 'v_distinguish',
    verb_ar: 'ميّز / فرّق',
    patterns: ['ميز بين', 'فرق بين', 'ميز'],
    category_ar: 'تحليل ووصف',
    checklist_id: 'chk_compare',
    base_open_task: false,
    context_dependent: false,
    steps_when_new_doc: [
      'حدّد معايير التمييز الدقيقة بين العنصرين.',
      'اذكر أوجه الاختلاف فقط بأسلوب تقابلي («بينما / في حين» أو في جدول) دون إضاعة الوقت في أوجه التشابه.',
    ],
    trap_note_ar: 'فعل «ميّز» يختلف عن «قارن»: يقتصر على أوجه الاختلاف والفوارق الجوهرية فقط!',
    priority: 76,
  },
  {
    verb_id: 'v_compare',
    verb_ar: 'قارن',
    patterns: ['قارن بين', 'قارن'],
    category_ar: 'تحليل ووصف',
    checklist_id: 'chk_compare',
    base_open_task: false,
    context_dependent: false,
    steps_when_new_doc: [
      'تحديد الطرفين (الشاهد مقابل التجربة) ومعايير المقارنة المشتركة.',
      'ذكر أوجه التشابه أولاً (إن وُجدت)، ثم إبراز أوجه الاختلاف بالتناظر («بينما / في حين») مع القيم والوحدات.',
      'الختم باستنتاج علمي مجرّد يبرز الفارق الجوهري بلا أرقام.',
    ],
    trap_note_ar: 'لا تسرد العنصر (أ) وحده ثم (ب) وحده؛ التقابل بـ«بينما / في حين» هو أساس علامة المقارنة.',
    priority: 75,
  },
  {
    verb_id: 'v_interpret',
    verb_ar: 'فسّر',
    patterns: ['فسر'],
    category_ar: 'تفسير وتعليل',
    checklist_id: 'chk_interpret',
    base_open_task: false,
    context_dependent: false,
    steps_when_new_doc: [
      'تحديد الظاهرة أو النتيجة الملاحظة باختصار.',
      'كشف السبب والآلية الجزيئية/الخلوية الدقيقة برابط سببي صريح («يعود ذلك إلى / لأن / يرجع إلى»).',
      'إبراز المآل الوظيفي النهائي على مستوى الخلية أو العضوية.',
    ],
    trap_note_ar: 'لا تكتفِ بإعادة قراءة الأرقام؛ «فسّر» يطلب الإجابة عن «لماذا وكيف؟» بالآلية الجزيئية.',
    priority: 74,
  },
  {
    verb_id: 'v_justify',
    verb_ar: 'علّل / برّر',
    patterns: ['علل', 'برر'],
    category_ar: 'تفسير وتعليل',
    checklist_id: 'chk_interpret',
    base_open_task: false,
    context_dependent: false,
    steps_when_new_doc: [
      'تحديد الاختيار التجريبي أو الحكم المراد تعليله.',
      'تقديم الحجة العلمية أو البرهان المنطقي المباشر («لأن / بهدف / كون أن...»).',
    ],
    trap_note_ar: '«علّل» يطلب الدليل أو الحكمة التجريبية (مثل تعليل استعمال اليوراسيل المشع)، وليس سرداً طويلاً للدرس.',
    priority: 73,
  },
  {
    verb_id: 'v_analyse',
    verb_ar: 'حلّل',
    patterns: ['قدم تحليلا', 'حلل'],
    category_ar: 'تحليل ووصف',
    checklist_id: 'chk_analyse',
    base_open_task: false,
    context_dependent: false,
    steps_when_new_doc: [
      'التعريف بالوثيقة: المتغير التابع + وحدته بدلالة المتغير المستقل + الشروط التجريبية.',
      'تقسيم المجالات ووصف تغيّر الظاهرة (تزايد/تناقص/ثبات) بالأرقام والوحدات دون «لأن» ودون «وهذا يدل على».',
      'إبراز العلاقة الوصفية (إن وُجدت) ثم الختم باستنتاج علمي مجرّد بلا أرقام.',
    ],
    trap_note_ar: 'يُمنع قول «يرتفع المنحنى» (بل تزداد الظاهرة)، ويُمنع التفسير الصريح («لأن») أو المقنّع («وهذا يدل على») داخل التحليل.',
    priority: 72,
  },
  {
    verb_id: 'v_extract',
    verb_ar: 'استخرج',
    patterns: ['استخرج'],
    category_ar: 'تحليل ووصف',
    checklist_id: 'chk_analyse',
    base_open_task: false,
    context_dependent: false,
    steps_when_new_doc: [
      'قراءة مركّزة للوثيقة أو النص لاستخراج المعطى الصريح المطلوب تحديداً.',
      'عرض العناصر المستخرجة بدقة وإيجاز دون الدخول في تحليل منحنى كامل أو تفسير غير مطلوب.',
    ],
    trap_note_ar: 'فعل «استخرج» ليس «حلّل»! يطلب انتقاء معلومة صريحة من السند مباشرة وبإيجاز.',
    priority: 71,
  },
  {
    verb_id: 'v_deduce',
    verb_ar: 'استنتج',
    patterns: ['ماذا تستنتج', 'استنتج'],
    category_ar: 'تحليل ووصف',
    checklist_id: 'chk_analyse',
    base_open_task: false,
    context_dependent: true,
    steps_when_new_doc: [
      'استحضار هدف الوثيقة والتخلّص تماماً من الأرقام والتفاصيل الجزئية.',
      'صياغة معلومة علمية جديدة ومجرّدة في جملة موجزة وجامعة («ما قلّ ودلّ») دون تحويلها إلى تفسير طويل.',
    ],
    steps_when_already_exploited: [
      'بناءً على التحليل السابق مباشرة: صُغ جملة علمية واحدة موجزة ومجرّدة بلا أرقام تجيب عن هدف الوثيقة.',
    ],
    trap_note_ar: 'الاستنتاج يقبل التجريد التام (بلا أرقام) والإيجاز (ما قلّ ودلّ)؛ لا تحوّله إلى فقرة تفسير طويلة.',
    priority: 70,
  },
  {
    verb_id: 'v_calculate',
    verb_ar: 'احسب',
    patterns: ['احسب', 'حساب عدد', 'حساب نسبه'],
    category_ar: 'حساب وراثي',
    checklist_id: 'chk_interpret',
    base_open_task: false,
    context_dependent: false,
    steps_when_new_doc: [
      'كتابة القانون بالحروف أولاً (مثل Chargaff أو قاعدة الحساب الوراثي).',
      'تنبيه البروتين الوظيفي الناضج: اطرح 6 نكليوتيدات (−3 لرامزة التوقف + −3 للميثيونين الابتدائي المنزوع) قبل القسمة على 3، وتحقّق من السلسلة المستنسخة (3′→5′) مقابل غير المستنسخة (5′→3′).',
      'التعويض خطوة بخطوة ثم كتابة النتيجة النهائية مرفقة بوحدتها الدقيقة.',
    ],
    trap_note_ar: 'فخ قاتل في و1: القسمة المباشرة على 3 دون طرح رامزة التوقف (−3) والميثيونين الابتدائي المنزوع في البروتين الوظيفي (−3 = −6 إجمالاً)!',
    priority: 69,
  },
  {
    verb_id: 'v_identify_determine',
    verb_ar: 'حدّد / استخلص',
    patterns: ['حدد', 'استخلص'],
    category_ar: 'مهمة مركّبة / استدلال',
    checklist_id: 'chk_complex_validate',
    base_open_task: false,
    context_dependent: true,
    steps_when_new_doc: [
      'إذا ارتبطت بوثيقة غير مستغلّة بعد: استغلّ معطيات الوثيقة أولاً ثم حدّد النتيجة بدقة.',
      'صُغ التحديد بشكل دقيق وحاسم يطابق المطلوب في التعليمة.',
    ],
    steps_when_already_exploited: [
      'مهمة بسيطة مباشرة: أجب مباشرة بتحديد العنصر أو الخاصية المطلوبة اعتماداً على ما سبق دون تكرار التحليل.',
    ],
    trap_note_ar: '«حدّد» فعل سياقي: مباشر عند الاسترجاع أو بعد الاستغلال، ومركّب إذا طُلب منه استغلال وثيقة جديدة.',
    priority: 65,
  },
  {
    verb_id: 'v_define',
    verb_ar: 'عرّف',
    patterns: ['عرف'],
    category_ar: 'استرجاع / مهمة بسيطة',
    checklist_id: 'chk_interpret',
    base_open_task: false,
    context_dependent: false,
    steps_when_new_doc: [
      'ابدأ بالانتماء الرئيسي (الماهية: جزيئة، ظاهرة حيوية، عضية، خلية...).',
      'أضف الطبيعة/البنية ومقر الحدوث ثم الدور الوظيفي في سطر ونصف موجز مشبع بالكلمات المفتاحية.',
    ],
    trap_note_ar: 'أول كلمة (الانتماء الرئيسي) عليها تنقيط مستقل — تجنّب الإطالة الإنشائية.',
    priority: 60,
  },
  {
    verb_id: 'v_name_label',
    verb_ar: 'سمّ / تعرّف على البيانات',
    patterns: ['سم البيانات', 'تعرف على البيانات', 'اكتب البيانات', 'سم ', 'تعرف على'],
    category_ar: 'استرجاع / مهمة بسيطة',
    checklist_id: 'chk_analyse',
    base_open_task: false,
    context_dependent: false,
    steps_when_new_doc: [
      'اكتب الرقم وبجانبه الاسم العلمي الدقيق للبيان الذي يقف عنده رأس السهم فقط دون شرح مطوّل.',
      'يمكن إضافة المرادف العلمي الدقيق بين قوسين عند وجود تسميتين معتمدتين.',
    ],
    trap_note_ar: 'مهمة استرجاع مغلقة: الاسم العلمي فقط دون حشو أو تعريفات غير مطلوبة.',
    priority: 59,
  },
  {
    verb_id: 'v_describe',
    verb_ar: 'صف',
    patterns: ['قدم وصفا', 'صف '],
    category_ar: 'استرجاع / مهمة بسيطة',
    checklist_id: 'chk_analyse',
    base_open_task: false,
    context_dependent: false,
    steps_when_new_doc: [
      'اذكر الخصائص البنيوية أو المظاهر الملاحظة بدقة علمية متدرجاً من العام إلى الدقيق.',
      'تجنّب التفسير («لأن») وأدوات المقارنة ما لم تُطلب.',
    ],
    trap_note_ar: '«صف» قراءة وصفية دقيقة لما تراه عينك بمصطلحات علمية خالية من التفسير.',
    priority: 58,
  },
  {
    verb_id: 'v_list',
    verb_ar: 'اذكر / عدّد',
    patterns: ['اذكر', 'عدد'],
    category_ar: 'استرجاع / مهمة بسيطة',
    checklist_id: 'chk_analyse',
    base_open_task: false,
    context_dependent: false,
    steps_when_new_doc: [
      'قدّم العناصر المطلوبة في نقاط مرتّبة وموجزة حسب العدد المطلوب في التعليمة.',
      'لا تضف شروحاً أو تفسيرات لم تُطلب منك.',
    ],
    trap_note_ar: 'الالتزام بالعدد المطلوب ووضوح النقاط يضمن العلامة الكاملة بسرعة.',
    priority: 57,
  },
  {
    verb_id: 'v_classify',
    verb_ar: 'صنّف / رتّب',
    patterns: ['صنف', 'رتب'],
    category_ar: 'استرجاع / مهمة بسيطة',
    checklist_id: 'chk_compare',
    base_open_task: false,
    context_dependent: false,
    steps_when_new_doc: [
      'حدّد معيار التصنيف أو الترتيب (زمني، بنيوي، وظيفي) بوضوح.',
      'وزّع العناصر بدقة في مجموعات أو تسلسل مرقّم (يفضّل جدول للتصنيف).',
    ],
    trap_note_ar: 'لا تنسَ التصريح بمعيار التصنيف أو اتجاه الترتيب.',
    priority: 56,
  },
  {
    verb_id: 'v_table',
    verb_ar: 'أنجز / أكمل جدولاً',
    patterns: ['اكمل الجدول', 'انجز جدولا', 'في جدول'],
    category_ar: 'تحرير / تمثيل بياني',
    checklist_id: 'chk_compare',
    base_open_task: false,
    context_dependent: false,
    steps_when_new_doc: [
      'انقل الجدول بوضوح مع عناوين الأسطر والأعمدة والوحدات القياسية.',
      'املأ كل خانة بدقة وإيجاز مع وضع عنوان للجدول.',
    ],
    trap_note_ar: 'إغفال خانة واحدة أو نسيان الوحدات في رأس الجدول يُفقدك جزءاً من العلامة.',
    priority: 55,
  },
];

export function decomposeBacInstruction(
  instruction: string,
  options?: DecomposeConsigneOptions,
): DecomposedConsigne {
  const docAlreadyExploited = Boolean(options?.docAlreadyExploited);
  const norm = normAr(instruction);
  const referencesUnexploitedDoc =
    !docAlreadyExploited &&
    /(باستغلال|انطلاقا من|بالاعتماد على|الوثيقه|الشكل|الاشكال|المعطيات)/.test(norm);

  // Collect all matching verb rules with their exact positions & non-overlapping spans
  const rawMatches: {
    rule: VerbPatternRule;
    start: number;
    end: number;
  }[] = [];

  for (const rule of BAC_26_VERB_RULES) {
    let bestStart = -1;
    let bestLen = 0;
    for (const pat of rule.patterns) {
      const normPat = normAr(pat);
      if (!normPat) continue;
      // Avoid matching short 2-3 char Arabic verbs inside unrelated words
      const idx = norm.indexOf(normPat);
      if (idx >= 0) {
        const prevChar = idx > 0 ? norm[idx - 1] : ' ';
        const isBoundaryStart =
          idx === 0 || /[\s،,.;:()«»"\-و]/.test(prevChar);
        if (isBoundaryStart && (bestStart === -1 || idx < bestStart || (idx === bestStart && normPat.length > bestLen))) {
          bestStart = idx;
          bestLen = normPat.length;
        }
      }
    }
    if (bestStart >= 0) {
      rawMatches.push({ rule, start: bestStart, end: bestStart + bestLen });
    }
  }

  // Resolve overlapping spans by keeping higher-priority (more specific) rules first
  rawMatches.sort((a, b) => b.rule.priority - a.rule.priority || a.start - b.start);
  const accepted: typeof rawMatches = [];
  for (const m of rawMatches) {
    const overlaps = accepted.some((acc) => !(m.end <= acc.start || m.start >= acc.end));
    if (!overlaps) {
      accepted.push(m);
    }
  }

  // Sort final detected verbs in reading order (as they appear in the BAC instruction)
  accepted.sort((a, b) => a.start - b.start);

  // Build DetectedVerbClause list
  const detected_verbs: DetectedVerbClause[] = accepted.map((m) => {
    const r = m.rule;
    let isOpen = r.base_open_task;
    if (r.context_dependent) {
      if (docAlreadyExploited) {
        isOpen = false;
      } else if (r.verb_id === 'v_hypothesis' || r.verb_id === 'v_identify_determine' || r.verb_id === 'v_deduce') {
        isOpen = referencesUnexploitedDoc;
      }
    }
    const steps =
      docAlreadyExploited && r.steps_when_already_exploited
        ? [...r.steps_when_already_exploited]
        : [...r.steps_when_new_doc];

    const effectiveCategory =
      docAlreadyExploited && r.context_dependent && !isOpen
        ? 'استرجاع / مهمة بسيطة'
        : r.category_ar;

    return {
      verb_id: r.verb_id,
      verb_ar: r.verb_ar,
      category_ar: effectiveCategory,
      checklist_id: r.checklist_id,
      is_open_task: isOpen,
      is_context_dependent: r.context_dependent,
      position: m.start,
      execution_steps_ar: steps,
      trap_note_ar: r.trap_note_ar,
    };
  });

  // Fallback if no known verb pattern matched at all
  if (detected_verbs.length === 0) {
    const fallbackChecklist = CHECKLIST_MAP.chk_complex_validate;
    const isOpenFallback = !docAlreadyExploited;
    return {
      detected_checklist: fallbackChecklist,
      is_open_task: isOpenFallback,
      steps_to_execute: fallbackChecklist.steps.map(
        (s, i) => `${i + 1}. ${s.label_ar}: ${s.hint_ar ?? s.template_ar ?? ''}`,
      ),
      darija_secret: fallbackChecklist.darija_tip_ar,
      detected_verbs: [],
      is_dual_consigne: false,
      is_context_dependent: true,
      doc_already_exploited: docAlreadyExploited,
      task_status_label_ar: isOpenFallback
        ? 'مهمة مفتوحة / مركّبة (استغلال + تركيب)'
        : 'مهمة مباشرة دون تكرار الاستغلال',
      non_repetition_note_ar: docAlreadyExploited
        ? 'الوثيقة سَبق استغلالها: لا تُعد التحليل، انطلق مباشرة إلى الإجابة والتركيب.'
        : null,
    };
  }

  // Pick the primary checklist (prioritizing validate/sci_text/schema if present, else first verb)
  const primaryClause =
    detected_verbs.find((v) => v.verb_id === 'v_sci_text') ??
    detected_verbs.find((v) => v.verb_id === 'v_schema') ??
    detected_verbs.find((v) => v.verb_id === 'v_validate') ??
    detected_verbs[0];

  const checklist = CHECKLIST_MAP[primaryClause.checklist_id];
  const is_dual_consigne = detected_verbs.length >= 2;
  const is_context_dependent = detected_verbs.some((v) => v.is_context_dependent);
  const is_open_task = detected_verbs.some((v) => v.is_open_task);

  const steps_to_execute: string[] = is_dual_consigne
    ? detected_verbs.flatMap((clause, idx) => [
        `【الشق ${idx + 1} · ${clause.verb_ar} (${clause.category_ar})】`,
        ...clause.execution_steps_ar.map((s, si) => `${idx + 1}.${si + 1} ${s}`),
      ])
    : primaryClause.execution_steps_ar.map((s, i) => `${i + 1}. ${s}`);

  const non_repetition_note_ar =
    docAlreadyExploited && is_context_dependent
      ? 'قاعدة عدم التكرار (منهاج الباك): بما أن الوثيقة سَبق استغلالها في تعليمة سابقة، تتحول هذه التعليمة إلى مهمة بسيطة مباشرة — يُمنع إعادة تحليل الوثيقة؛ انطلق فوراً من الاستنتاجات السابقة!'
      : !docAlreadyExploited && is_context_dependent && is_open_task
        ? 'تنبيه السياق: هذه التعليمة مرتبطة بوثيقة لم تُستغلّ بعد، لذا تُعامل كمهمة مركّبة (استغلّ الوثيقة أولاً ثم أنجز المطلوب). إذا سَبق استغلالها فعّل الخيار أعلاه.'
        : null;

  const task_status_label_ar = is_dual_consigne
    ? `تعليمة مزدوجة (${detected_verbs.map((v) => v.verb_ar).join(' + ')})`
    : is_open_task
      ? 'مهمة مركّبة / مفتوحة (استغلال + ربط)'
      : docAlreadyExploited && is_context_dependent
        ? 'مهمة بسيطة مباشرة (وثيقة سبق استغلالها)'
        : `مهمة بسيطة / موجّهة (${primaryClause.category_ar})`;

  return {
    detected_checklist: checklist,
    is_open_task,
    steps_to_execute,
    darija_secret: primaryClause.trap_note_ar || checklist.darija_tip_ar,
    detected_verbs,
    is_dual_consigne,
    is_context_dependent,
    doc_already_exploited: docAlreadyExploited,
    task_status_label_ar,
    non_repetition_note_ar,
  };
}

export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (h > 0) return `${h}:${pad(m)}:${pad(sec)}`;
  return `${pad(m)}:${pad(sec)}`;
}

export function todayIsoLocal(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const STORAGE_KEY = 'meftah_genz_dz_v2';

export function hydrateUserState(
  parsed: Partial<UserMethodoState> | null | undefined,
  todayIso = todayIsoLocal(),
): UserMethodoState {
  const fallback = createInitialUserState(todayIso);
  if (!parsed || typeof parsed !== 'object') return fallback;

  const mergedRadarScores: Record<ChecklistId, number> = {
    ...fallback.radar_scores,
    ...(parsed.radar_scores ?? {}),
  };

  const rawHistory = Array.isArray(parsed.radar_history)
    ? parsed.radar_history
        .filter(
          (entry): entry is RadarHistoryEntry =>
            Boolean(entry) &&
            typeof entry === 'object' &&
            typeof entry.date === 'string' &&
            Boolean(entry.scores) &&
            typeof entry.scores === 'object',
        )
        .map((entry, idx) => {
          const scores: Record<ChecklistId, number> = {
            ...fallback.radar_scores,
            ...entry.scores,
          };
          return {
            id: typeof entry.id === 'string' ? entry.id : `snap-${idx}`,
            date: entry.date,
            label_ar: typeof entry.label_ar === 'string' ? entry.label_ar : `جلسة ${idx + 1}`,
            kind:
              entry.kind === 'baseline' || entry.kind === 'day' || entry.kind === 'targeted'
                ? entry.kind
                : idx === 0
                  ? 'baseline'
                  : 'targeted',
            day_number: typeof entry.day_number === 'number' ? entry.day_number : undefined,
            checklist_id: entry.checklist_id,
            scores,
            average: computeRadarAverageScore(scores),
            ...(typeof entry.duration_sec === 'number' &&
            Number.isFinite(entry.duration_sec) &&
            entry.duration_sec > 0
              ? {
                  duration_sec: Math.max(1, Math.min(3600, Math.round(entry.duration_sec))),
                }
              : {}),
          };
        })
    : [];

  const radar_history =
    rawHistory.length > 0
      ? rawHistory
      : [createBaselineHistoryEntry(mergedRadarScores, parsed.last_active_date ?? todayIso)];

  return {
    ...fallback,
    ...parsed,
    radar_scores: mergedRadarScores,
    radar_history,
    completed_days: Array.isArray(parsed.completed_days) ? parsed.completed_days : [],
    frequent_traps_hit: Array.isArray(parsed.frequent_traps_hit) ? parsed.frequent_traps_hit : [],
  };
}

export function loadUserState(): UserMethodoState {
  const fallback = createInitialUserState();
  if (typeof window === 'undefined') return fallback;
  const result = readEncryptedStorage<Partial<UserMethodoState>>(STORAGE_KEY);
  if (!result.ok) {
    return fallback;
  }
  return hydrateUserState(result.data);
}

export async function loadUserStateAsync(): Promise<{
  found: boolean;
  state: UserMethodoState;
}> {
  const fallback = createInitialUserState();
  if (typeof window === 'undefined') return { found: false, state: fallback };
  const result = await readEncryptedStorageAsync<Partial<UserMethodoState>>(STORAGE_KEY);
  if (!result.ok) {
    return { found: false, state: fallback };
  }
  return { found: true, state: hydrateUserState(result.data) };
}

export function saveUserState(state: UserMethodoState): void {
  if (typeof window === 'undefined') return;
  writeEncryptedStorage(STORAGE_KEY, state);
}
