// src/lib/coachProfile.ts
// Persistent Coach Sina student profile (studied units, real level, BAC target,
// daily time budget) + pure, deterministic "mission du jour" planner.
//
// Editorial rule: the daily plan may ONLY target a unit the student explicitly
// checked in the onboarding wizard. Never a future/unseen unit.

import {
  PROGRAM_CHAPTERS,
  type DomainId,
  type ProgramChapterId,
} from '../data/nationalProgramData';
import { CHAPTER_TO_OFFICIAL_UNIT_NUM } from './programUnitMap';
import type { TaalamMode, UnitId } from './curriculumEngine';

/* ============================================================================
 * 1. TYPES & STORAGE
 * ========================================================================== */

export const COACH_PROFILE_STORAGE_KEY = 'coach_sina_profile_v1';
export const COACH_DAILY_STEPS_STORAGE_KEY = 'coach_sina_daily_steps_v1';

export type CoachLevel = 'weak' | 'average' | 'strong';
export type CoachBacTargetScore = 12 | 14 | 16 | 18;
export type CoachDailyMinutes = 15 | 30 | 45;

export interface CoachProfile {
  /** Official program chapter ids (u1..u5, d2-photo, d2-resp, d2-bilan, d3-*). */
  studiedUnitIds: ProgramChapterId[];
  /** ضعيف < 10 · متوسط 10–13 · جيد 14+ */
  currentLevel: CoachLevel;
  bacTargetScore: CoachBacTargetScore;
  dailyMinutes: CoachDailyMinutes;
  onboardingCompleted: boolean;
}

const VALID_LEVELS: readonly CoachLevel[] = ['weak', 'average', 'strong'];
const VALID_TARGETS: readonly CoachBacTargetScore[] = [12, 14, 16, 18];
const VALID_MINUTES: readonly CoachDailyMinutes[] = [15, 30, 45];

const PROGRAM_CHAPTER_IDS = new Set<string>(
  PROGRAM_CHAPTERS.map((chapter) => chapter.id),
);

export function isProgramChapterId(value: unknown): value is ProgramChapterId {
  return typeof value === 'string' && PROGRAM_CHAPTER_IDS.has(value);
}

/* ============================================================================
 * 2. WIZARD OPTIONS (real unit titles from the app program data)
 * ========================================================================== */

export interface CoachUnitOption {
  id: ProgramChapterId;
  domainId: DomainId;
  titleAr: string;
  shortAr: string;
  officialUnitNumber: number;
}

export const COACH_UNIT_OPTIONS: readonly CoachUnitOption[] = PROGRAM_CHAPTERS.map(
  (chapter) => ({
    id: chapter.id,
    domainId: chapter.domainId,
    titleAr: chapter.titleAr,
    shortAr: chapter.shortAr,
    officialUnitNumber: CHAPTER_TO_OFFICIAL_UNIT_NUM[chapter.id],
  }),
).sort((a, b) => a.officialUnitNumber - b.officialUnitNumber);

export interface CoachLevelOption {
  id: CoachLevel;
  labelAr: string;
  hintAr: string;
}

export const COACH_LEVEL_OPTIONS: readonly CoachLevelOption[] = [
  { id: 'weak', labelAr: 'ضعيف', hintAr: 'أقل من 10/20' },
  { id: 'average', labelAr: 'متوسط', hintAr: 'بين 10 و13/20' },
  { id: 'strong', labelAr: 'جيد', hintAr: '14/20 أو أكثر' },
];

export interface CoachChoiceOption<T extends number> {
  value: T;
  labelAr: string;
}

export const COACH_BAC_TARGET_OPTIONS: readonly CoachChoiceOption<CoachBacTargetScore>[] =
  [
    { value: 12, labelAr: '12/20' },
    { value: 14, labelAr: '14/20' },
    { value: 16, labelAr: '16/20' },
    { value: 18, labelAr: '18+/20' },
  ];

export const COACH_DAILY_MINUTES_OPTIONS: readonly CoachChoiceOption<CoachDailyMinutes>[] =
  [
    { value: 15, labelAr: '15 د' },
    { value: 30, labelAr: '30 د' },
    { value: 45, labelAr: '45 د' },
  ];

export function getCoachLevelLabelAr(level: CoachLevel): string {
  return COACH_LEVEL_OPTIONS.find((option) => option.id === level)?.labelAr ?? 'متوسط';
}

export function formatCoachTargetLabelAr(score: CoachBacTargetScore): string {
  return score === 18 ? '18+/20' : `${score}/20`;
}

/* ============================================================================
 * 3. PROFILE DEFAULTS / SANITIZE / LOAD / SAVE
 * ========================================================================== */

export function createDefaultCoachProfile(): CoachProfile {
  return {
    // Pre-checking unit 1 avoids a blocked first-run wizard.
    studiedUnitIds: ['u1'],
    currentLevel: 'average',
    bacTargetScore: 14,
    dailyMinutes: 30,
    onboardingCompleted: false,
  };
}

/** Re-orders any unit id list to the official program order and drops duplicates. */
export function orderCoachUnitIds(
  unitIds: readonly ProgramChapterId[],
): ProgramChapterId[] {
  const wanted = new Set(unitIds);
  return PROGRAM_CHAPTERS.filter((chapter) => wanted.has(chapter.id)).map(
    (chapter) => chapter.id,
  );
}

export function sanitizeCoachProfile(raw: unknown): CoachProfile {
  const base = createDefaultCoachProfile();
  if (!raw || typeof raw !== 'object') return base;

  const record = raw as Record<string, unknown>;

  const rawUnits = Array.isArray(record.studiedUnitIds) ? record.studiedUnitIds : [];
  const studiedUnitIds = orderCoachUnitIds(
    rawUnits.filter(isProgramChapterId),
  );

  const currentLevel = VALID_LEVELS.includes(record.currentLevel as CoachLevel)
    ? (record.currentLevel as CoachLevel)
    : base.currentLevel;

  const bacTargetScore = VALID_TARGETS.includes(
    record.bacTargetScore as CoachBacTargetScore,
  )
    ? (record.bacTargetScore as CoachBacTargetScore)
    : base.bacTargetScore;

  const dailyMinutes = VALID_MINUTES.includes(
    record.dailyMinutes as CoachDailyMinutes,
  )
    ? (record.dailyMinutes as CoachDailyMinutes)
    : base.dailyMinutes;

  return {
    // An explicitly emptied selection is preserved: the daily planner then
    // returns `needs_onboarding` instead of silently scheduling a unit the
    // student said they never studied.
    studiedUnitIds,
    currentLevel,
    bacTargetScore,
    dailyMinutes,
    onboardingCompleted:
      typeof record.onboardingCompleted === 'boolean'
        ? record.onboardingCompleted
        : base.onboardingCompleted,
  };
}

export function loadCoachProfile(): CoachProfile {
  if (typeof window === 'undefined') return createDefaultCoachProfile();
  try {
    const raw = window.localStorage.getItem(COACH_PROFILE_STORAGE_KEY);
    if (!raw) return createDefaultCoachProfile();
    return sanitizeCoachProfile(JSON.parse(raw));
  } catch {
    return createDefaultCoachProfile();
  }
}

export function saveCoachProfile(profile: CoachProfile): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      COACH_PROFILE_STORAGE_KEY,
      JSON.stringify(sanitizeCoachProfile(profile)),
    );
  } catch {
    // Ignore storage quota / private mode errors
  }
}

/* ============================================================================
 * 4. DAILY PLAN ENGINE (pure & testable)
 * ========================================================================== */

export type CoachStepAction =
  | 'lesson'
  | 'flashcards'
  | 'qcm'
  | 'methodo'
  | 'recall'
  | 'bac_drill';

export interface CoachStepTarget {
  action: CoachStepAction;
  domainId: DomainId;
  chapterId: ProgramChapterId;
}

export interface CoachPlanStep {
  id: string;
  order: number;
  action: CoachStepAction;
  titleAr: string;
  detailAr: string;
  durationMinutes: number;
  target: CoachStepTarget;
}

export interface CoachProgressStats {
  /** Optional 0..100 mastery per studied unit (drives which unit comes first). */
  unitMasteryPct?: Partial<Record<ProgramChapterId, number>>;
  /** Units whose spaced recall is due today. */
  dueRecallUnitIds?: ProgramChapterId[];
  /** Latest quiz best percentage 0..100. */
  quizBestPct?: number;
  /** Units available for the current stream (3AS SE vs 3AS Math). */
  allowedUnitIds?: ProgramChapterId[];
}

export interface DailyCoachPlan {
  status: 'ready' | 'needs_onboarding';
  level: CoachLevel;
  levelLabelAr: string;
  bacTargetScore: CoachBacTargetScore;
  dailyMinutes: CoachDailyMinutes;
  targetUnitId: ProgramChapterId | null;
  targetUnitTitleAr: string;
  targetUnitShortAr: string;
  targetDomainId: DomainId | null;
  hasDueRecall: boolean;
  reasonAr: string;
  steps: CoachPlanStep[];
  totalMinutes: number;
}

interface CoachStepTemplate {
  action: CoachStepAction;
  titleAr: string;
  detailAr: string;
}

/**
 * Routing matrix — the ONLY difference between levels is which app screen the
 * student is sent to, and in which order:
 * - weak    : Lesson -> Flashcards -> basic QCM
 * - average : Manhadjiya methodology loop -> QCM/document -> active recall
 * - strong  : due spaced recall -> BAC trap drill -> quick consolidation
 */
const STEP_TEMPLATES: Record<CoachLevel, readonly CoachStepTemplate[]> = {
  weak: [
    {
      action: 'lesson',
      titleAr: 'اقرأ ملخص الوحدة',
      detailAr: 'الملخص الذهبي ولوحات الوحدة: فهم سريع قبل أي تمرين.',
    },
    {
      action: 'flashcards',
      titleAr: 'ثبّت بالبطاقات',
      detailAr: 'بطاقات قصيرة على نفس الوحدة لتثبيت المصطلحات.',
    },
    {
      action: 'qcm',
      titleAr: 'QCM بسيط',
      detailAr: '10 أسئلة على نفس الوحدة مع تصحيح فوري.',
    },
  ],
  average: [
    {
      action: 'methodo',
      titleAr: 'حلقة المنهجية',
      detailAr: 'قاعدة المنهجية ثم تمرين ثم تصحيح على الوحدة نفسها.',
    },
    {
      action: 'qcm',
      titleAr: 'QCM وتحليل وثيقة',
      detailAr: 'أسئلة على الوحدة مع قراءة الوثيقة واستخراج المعطيات.',
    },
    {
      action: 'recall',
      titleAr: 'استرجاع نشط',
      detailAr: 'استدعِ المفاهيم من ذاكرتك دون النظر إلى الملخص.',
    },
  ],
  strong: [
    {
      action: 'recall',
      titleAr: 'مراجعة متباعدة مستحقة',
      detailAr: 'استرجاع نشط للمفاهيم التي حان موعد مراجعتها.',
    },
    {
      action: 'bac_drill',
      titleAr: 'تمرين باك وفخاخ السلم',
      detailAr: 'اصطد الأخطاء التي تُفقدك نقاط البارام في الباك.',
    },
    {
      action: 'flashcards',
      titleAr: 'تثبيت سريع',
      detailAr: 'جولة بطاقات قصيرة لتثبيت ما راجعته اليوم.',
    },
  ],
};

/** 15 min => 2 micro-steps, 30/45 min => 3 micro-steps. */
export function getCoachPlanStepCount(dailyMinutes: CoachDailyMinutes): 2 | 3 {
  return dailyMinutes === 15 ? 2 : 3;
}

function splitMinutes(total: number, count: number): number[] {
  const base = Math.floor(total / count);
  const remainder = total - base * count;
  return Array.from({ length: count }, (_, index) =>
    Math.max(1, base + (index < remainder ? 1 : 0)),
  );
}

/** Intersection of the student's studied units with the current stream scope. */
export function resolveStudiedUnits(
  profile: Pick<CoachProfile, 'studiedUnitIds'>,
  stats: CoachProgressStats = {},
): ProgramChapterId[] {
  const studied = new Set(profile.studiedUnitIds);
  const allowed = stats.allowedUnitIds ? new Set(stats.allowedUnitIds) : null;
  return PROGRAM_CHAPTERS.filter(
    (chapter) =>
      studied.has(chapter.id) && (!allowed || allowed.has(chapter.id)),
  ).map((chapter) => chapter.id);
}

function masteryOf(
  unitId: ProgramChapterId,
  stats: CoachProgressStats,
): number {
  const raw = stats.unitMasteryPct?.[unitId];
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return 50;
  return Math.max(0, Math.min(100, raw));
}

/**
 * Deterministic priority unit:
 * - strong students first serve a due spaced-recall unit (if studied);
 * - then the lowest-mastery studied unit;
 * - ties resolved by official program order.
 */
function pickPriorityUnit(
  studiedUnitIds: readonly ProgramChapterId[],
  level: CoachLevel,
  stats: CoachProgressStats,
): ProgramChapterId {
  const due = new Set(stats.dueRecallUnitIds ?? []);
  const dueStudied = studiedUnitIds.filter((unitId) => due.has(unitId));
  const candidates =
    level === 'strong' && dueStudied.length > 0 ? dueStudied : studiedUnitIds;

  let best = candidates[0];
  let bestScore = masteryOf(best, stats);
  for (const unitId of candidates) {
    const score = masteryOf(unitId, stats);
    if (score < bestScore) {
      best = unitId;
      bestScore = score;
    }
  }
  return best;
}

function buildReasonAr(
  level: CoachLevel,
  unitShortAr: string,
  hasDueRecall: boolean,
): string {
  if (level === 'weak') {
    return `نبني الأساس في «${unitShortAr}» خطوة بخطوة: ملخص واضح، ثم بطاقات، ثم QCM بسيط دون قفز إلى التمارين.`;
  }
  if (level === 'average') {
    return `مستواك متوسط، فنركّز على المنهجية في «${unitShortAr}» ثم التطبيق على وثيقة، وننهي باسترجاع نشط.`;
  }
  if (hasDueRecall) {
    return `لديك مراجعة متباعدة مستحقة في «${unitShortAr}»: نبدأ بها، ثم تمرين باك وفخاخ السلم، ثم تثبيت سريع.`;
  }
  return `مستواك جيد: نبدأ بالمراجعة المتباعدة في «${unitShortAr}»، ثم تمرين باك وفخاخ السلم، ثم تثبيت سريع.`;
}

export const COACH_NEEDS_ONBOARDING_REASON_AR =
  'اختر الوحدات التي درستها في القسم أولاً حتى نبني لك مهمة يومية على مقاسك.';

/**
 * Builds today's 2–3 micro-step mission, strictly scoped to `studiedUnitIds`.
 * Returns a clean `needs_onboarding` fallback (no steps, no target unit) when
 * the student has not checked any unit — never a guessed unit.
 */
export function buildDailyCoachPlan(
  profile: CoachProfile,
  stats: CoachProgressStats = {},
): DailyCoachPlan {
  const levelLabelAr = getCoachLevelLabelAr(profile.currentLevel);
  const studiedUnitIds = resolveStudiedUnits(profile, stats);

  if (studiedUnitIds.length === 0) {
    return {
      status: 'needs_onboarding',
      level: profile.currentLevel,
      levelLabelAr,
      bacTargetScore: profile.bacTargetScore,
      dailyMinutes: profile.dailyMinutes,
      targetUnitId: null,
      targetUnitTitleAr: '',
      targetUnitShortAr: '',
      targetDomainId: null,
      hasDueRecall: false,
      reasonAr: COACH_NEEDS_ONBOARDING_REASON_AR,
      steps: [],
      totalMinutes: 0,
    };
  }

  const targetUnitId = pickPriorityUnit(
    studiedUnitIds,
    profile.currentLevel,
    stats,
  );
  const targetChapter = PROGRAM_CHAPTERS.find(
    (chapter) => chapter.id === targetUnitId,
  );
  const targetUnitTitleAr = targetChapter?.titleAr ?? '';
  const targetUnitShortAr = targetChapter?.shortAr ?? targetUnitTitleAr;
  const targetDomainId = targetChapter?.domainId ?? null;

  const hasDueRecall = (stats.dueRecallUnitIds ?? []).includes(targetUnitId);

  const stepCount = getCoachPlanStepCount(profile.dailyMinutes);
  const durations = splitMinutes(profile.dailyMinutes, stepCount);
  const templates = STEP_TEMPLATES[profile.currentLevel].slice(0, stepCount);

  const steps: CoachPlanStep[] = templates.map((template, index) => ({
    id: `${template.action}-${targetUnitId}`,
    order: index + 1,
    action: template.action,
    titleAr: template.titleAr,
    detailAr: template.detailAr,
    durationMinutes: durations[index],
    target: {
      action: template.action,
      domainId: targetChapter?.domainId ?? 'd1',
      chapterId: targetUnitId,
    },
  }));

  return {
    status: 'ready',
    level: profile.currentLevel,
    levelLabelAr,
    bacTargetScore: profile.bacTargetScore,
    dailyMinutes: profile.dailyMinutes,
    targetUnitId,
    targetUnitTitleAr,
    targetUnitShortAr,
    targetDomainId,
    hasDueRecall,
    reasonAr: buildReasonAr(profile.currentLevel, targetUnitShortAr, hasDueRecall),
    steps,
    totalMinutes: steps.reduce((sum, step) => sum + step.durationMinutes, 0),
  };
}

/* ============================================================================
 * 5. ROUTING HELPERS (plan step -> existing app screens)
 * ========================================================================== */

/** Maps an official chapter id to the legacy Taalam `UnitId` filter. */
export function toTaalamUnitId(chapterId: ProgramChapterId): UnitId | 'all' {
  switch (chapterId) {
    case 'u1':
    case 'u2':
    case 'u3':
    case 'u4':
    case 'u5':
      return chapterId;
    case 'd2-photo':
    case 'd2-resp':
    case 'd2-bilan':
      return 'u6';
    default:
      // Domain 3 (geology) has no legacy unit: scope comes from `phaseScope`.
      return 'all';
  }
}

export function getCoachStepTaalamMode(action: CoachStepAction): TaalamMode | null {
  switch (action) {
    case 'flashcards':
      return 'flashcards';
    case 'qcm':
      return 'quiz';
    case 'recall':
      return 'recall';
    case 'bac_drill':
      return 'bugs';
    default:
      return null;
  }
}

/* ============================================================================
 * 6. DAILY STEP CHECKLIST (persisted, auto-reset each day)
 * ========================================================================== */

export interface CoachDailyStepProgress {
  dateKey: string;
  completedStepIds: string[];
}

/** Local (device timezone) YYYY-MM-DD key. */
export function getLocalDateKey(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function createEmptyDailyStepProgress(
  now: Date = new Date(),
): CoachDailyStepProgress {
  return { dateKey: getLocalDateKey(now), completedStepIds: [] };
}

export function sanitizeDailyStepProgress(
  raw: unknown,
  now: Date = new Date(),
): CoachDailyStepProgress {
  const today = getLocalDateKey(now);
  if (!raw || typeof raw !== 'object') return createEmptyDailyStepProgress(now);
  const record = raw as Record<string, unknown>;
  if (record.dateKey !== today) return createEmptyDailyStepProgress(now);
  const ids = Array.isArray(record.completedStepIds)
    ? record.completedStepIds.filter(
        (value): value is string => typeof value === 'string',
      )
    : [];
  return { dateKey: today, completedStepIds: Array.from(new Set(ids)) };
}

export function toggleDailyStepCompletion(
  progress: CoachDailyStepProgress,
  stepId: string,
  now: Date = new Date(),
): CoachDailyStepProgress {
  const base = sanitizeDailyStepProgress(progress, now);
  const alreadyDone = base.completedStepIds.includes(stepId);
  return {
    dateKey: base.dateKey,
    completedStepIds: alreadyDone
      ? base.completedStepIds.filter((id) => id !== stepId)
      : [...base.completedStepIds, stepId],
  };
}

export function loadDailyStepProgress(
  now: Date = new Date(),
): CoachDailyStepProgress {
  if (typeof window === 'undefined') return createEmptyDailyStepProgress(now);
  try {
    const raw = window.localStorage.getItem(COACH_DAILY_STEPS_STORAGE_KEY);
    if (!raw) return createEmptyDailyStepProgress(now);
    return sanitizeDailyStepProgress(JSON.parse(raw), now);
  } catch {
    return createEmptyDailyStepProgress(now);
  }
}

export function saveDailyStepProgress(
  progress: CoachDailyStepProgress,
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      COACH_DAILY_STEPS_STORAGE_KEY,
      JSON.stringify(progress),
    );
  } catch {
    // Ignore storage quota / private mode errors
  }
}
