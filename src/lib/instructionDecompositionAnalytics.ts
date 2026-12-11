// src/lib/instructionDecompositionAnalytics.ts
// Pure, offline-first analytics engine tracking the student's longitudinal ability
// to decompose BAC SVT instructions across 3 core pillars from ManhadjiyaView sessions:
//   1. تحليل الأفعال (verbAnalysis)
//   2. استخراج المعطيات (dataExtraction)
//   3. الربط (synthesisLinking)

import {
  CHECKLIST_MAP,
  todayIsoLocal,
  type ChecklistId,
  type RadarHistoryEntry,
  type TwoLayerEvaluation,
} from './methodoEngine';
import type { StatsTimeRange } from './radarStats';
import type { MethodologyDraftState } from './methodologyDraftEngine';

export type DecompositionPillarId =
  | 'verbAnalysis'
  | 'dataExtraction'
  | 'synthesisLinking';

export interface DecompositionPillarMeta {
  id: DecompositionPillarId;
  labelAr: string;
  shortAr: string;
  descriptionAr: string;
  colorHex: string;
  darkColorHex: string;
  recommendedChecklistId: ChecklistId;
}

export const DECOMPOSITION_PILLARS: readonly DecompositionPillarMeta[] = [
  {
    id: 'verbAnalysis',
    labelAr: 'تحليل الأفعال',
    shortAr: 'الأفعال',
    descriptionAr: 'تحديد الفعل الأدائي (حلّل، فسّر، قارن...) واحترام قواعده دون خلط',
    colorHex: '#d97706',
    darkColorHex: '#fbbf24',
    recommendedChecklistId: 'chk_analyse',
  },
  {
    id: 'dataExtraction',
    labelAr: 'استخراج المعطيات',
    shortAr: 'المعطيات',
    descriptionAr: 'قراءة القيم الرقمية والوحدات والسندات والشروط التجريبية بدقة',
    colorHex: '#0d9488',
    darkColorHex: '#2dd4bf',
    recommendedChecklistId: 'chk_compare',
  },
  {
    id: 'synthesisLinking',
    labelAr: 'الربط',
    shortAr: 'الربط',
    descriptionAr: 'ربط معطى الوثيقة بالمكتسبات والآلية الجزيئية نحو الاستنتاج النهائي',
    colorHex: '#7c3aed',
    darkColorHex: '#a78bfa',
    recommendedChecklistId: 'chk_interpret',
  },
] as const;

export interface ManhadjiyaDecompositionSession {
  id: string;
  dateIso: string;
  timestampMs: number;
  labelAr: string;
  source: 'grader' | 'lab' | 'drill';
  checklistId: ChecklistId;
  actionVerbAr: string;
  verbAnalysis: number;
  dataExtraction: number;
  synthesisLinking: number;
  hadVerbError: boolean;
  trapCode?: string;
}

export interface DecompositionChartPoint {
  id: string;
  index: number;
  dateIso: string;
  labelAr: string;
  shortDateAr: string;
  verbAnalysis: number;
  dataExtraction: number;
  synthesisLinking: number;
  composite: number;
  actionVerbAr?: string;
  source: 'baseline' | 'radar' | 'session';
}

export interface DecompositionPillarSummary {
  meta: DecompositionPillarMeta;
  current: number;
  baseline: number;
  delta: number;
  peak: number;
  trend: 'up' | 'steady' | 'down';
}

export interface DecompositionAnalyticsReport {
  points: DecompositionChartPoint[];
  pillars: DecompositionPillarSummary[];
  totalSessions: number;
  latestComposite: number;
  overallDelta: number;
  weakestPillar: DecompositionPillarSummary;
  strongestPillar: DecompositionPillarSummary;
}

export const DECOMPOSITION_SESSIONS_STORAGE_KEY =
  'kunz_manhadjiya_decomp_sessions_v1';
const MAX_STORED_SESSIONS = 40;

function clampPct(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function getPrimaryActionVerbAr(checklistId: ChecklistId): string {
  const checklist = CHECKLIST_MAP[checklistId];
  return checklist?.trigger_verbs?.[0] ?? checklist?.short_ar ?? 'حلّل';
}

/**
 * Derives the 3 instruction-decomposition pillars from a 7-skill scientific radar snapshot.
 * Ensures previous ManhadjiyaView drills stored in `radar_history` immediately populate
 * the longitudinal curve without data loss.
 */
export function deriveDecompositionFromRadarScores(
  scores: Record<ChecklistId, number>,
): {
  verbAnalysis: number;
  dataExtraction: number;
  synthesisLinking: number;
} {
  const s = (id: ChecklistId): number =>
    typeof scores[id] === 'number' && Number.isFinite(scores[id])
      ? scores[id]
      : 30;

  // تحليل الأفعال: recognizing verb rules across Analyse, Compare & Hypothesis
  const verbAnalysis = clampPct(
    s('chk_analyse') * 0.45 +
      s('chk_compare') * 0.3 +
      s('chk_hypothesis') * 0.25,
  );

  // استخراج المعطيات: reading quantitative data, tables, curves & schema supports
  const dataExtraction = clampPct(
    s('chk_analyse') * 0.4 +
      s('chk_schema') * 0.3 +
      s('chk_compare') * 0.3,
  );

  // الربط: causal interpretation, hypothesis validation & scientific synthesis
  const synthesisLinking = clampPct(
    s('chk_interpret') * 0.4 +
      s('chk_complex_validate') * 0.35 +
      s('chk_scientific_text') * 0.25,
  );

  return { verbAnalysis, dataExtraction, synthesisLinking };
}

/**
 * Computes explicit 3-pillar decomposition scores (0..100) from a ManhadjiyaView
 * Step 3 2-Layer Evaluation result (plus optional MethodologyDraftPanel buckets).
 */
export function computeEvaluationDecompositionScores(
  evaluation: TwoLayerEvaluation,
  checklistId: ChecklistId,
  draft?: MethodologyDraftState | null,
): {
  verbAnalysis: number;
  dataExtraction: number;
  synthesisLinking: number;
  hadVerbError: boolean;
  actionVerbAr: string;
} {
  const totalSteps = Math.max(1, evaluation.step_results.length);
  const passedSteps = evaluation.step_results.filter((s) => s.passed).length;
  const stepRatioPct = (passedSteps / totalSteps) * 100;

  const firstStepPassed = evaluation.step_results[0]?.passed ?? false;
  const lastStepPassed =
    evaluation.step_results[evaluation.step_results.length - 1]?.passed ?? false;

  const hasVerbDraftBonus =
    draft && draft.verb.trim().length > 0 ? 6 : 0;
  const hasDataDraftBonus =
    draft &&
    (draft.data.trim().length > 0 || draft.subject.trim().length > 0)
      ? 6
      : 0;
  const hasLinkDraftBonus =
    draft && draft.connectors.length > 0 ? 8 : 0;

  // Pillar 1: تحليل الأفعال — heavily penalized when a fatal action-verb trap is triggered
  const hasTrap = evaluation.traps_detected.length > 0;
  const trapPenalty = hasTrap ? 24 : 0;
  const verbAnalysis = clampPct(
    evaluation.methodology_score_10 * 7.5 +
      (firstStepPassed ? 20 : 4) +
      hasVerbDraftBonus -
      trapPenalty,
  );

  // Pillar 2: استخراج المعطيات — driven by scientific entities found + rubric reading steps
  const totalEntities =
    evaluation.matched_entities.length + evaluation.missing_entities.length;
  const entityRatioPct =
    totalEntities > 0
      ? (evaluation.matched_entities.length / totalEntities) * 100
      : evaluation.science_score_10 * 10;
  const dataExtraction = clampPct(
    entityRatioPct * 0.6 +
      stepRatioPct * 0.35 +
      hasDataDraftBonus,
  );

  // Pillar 3: الربط — linking evidence + science + final conclusion step
  const synthesisLinking = clampPct(
    evaluation.methodology_score_10 * 4.5 +
      evaluation.science_score_10 * 3.5 +
      (lastStepPassed ? 18 : 2) +
      hasLinkDraftBonus,
  );

  const hadVerbError =
    hasTrap ||
    evaluation.methodology_score_10 < 6 ||
    verbAnalysis < 55;

  return {
    verbAnalysis,
    dataExtraction,
    synthesisLinking,
    hadVerbError,
    actionVerbAr: getPrimaryActionVerbAr(checklistId),
  };
}

/**
 * Computes 3-pillar decomposition scores from a MicroGame or Lab drill completion.
 */
export function computeDrillDecompositionScores(params: {
  checklistId: ChecklistId;
  accuracy: number;
  trapCode?: string;
}): {
  verbAnalysis: number;
  dataExtraction: number;
  synthesisLinking: number;
  hadVerbError: boolean;
  actionVerbAr: string;
} {
  const acc = clampPct(params.accuracy);
  const trapHit = Boolean(params.trapCode);
  const chk = params.checklistId;

  const verbBoost =
    chk === 'chk_analyse' || chk === 'chk_compare' || chk === 'chk_hypothesis'
      ? 6
      : 0;
  const dataBoost =
    chk === 'chk_analyse' || chk === 'chk_schema' || chk === 'chk_compare'
      ? 5
      : 0;
  const linkBoost =
    chk === 'chk_interpret' ||
    chk === 'chk_complex_validate' ||
    chk === 'chk_scientific_text'
      ? 7
      : 0;

  const verbAnalysis = clampPct(acc + verbBoost - (trapHit ? 18 : 0));
  const dataExtraction = clampPct(acc + dataBoost - (trapHit ? 8 : 0));
  const synthesisLinking = clampPct(acc + linkBoost - (trapHit ? 12 : 0));

  return {
    verbAnalysis,
    dataExtraction,
    synthesisLinking,
    hadVerbError: trapHit || acc < 65,
    actionVerbAr: getPrimaryActionVerbAr(chk),
  };
}

function getTimeRangeCutoffIso(range: StatsTimeRange, now: Date): string | null {
  if (range === 'all') return null;
  const daysBack = range === '7d' ? 7 : 30;
  const cutoff = new Date(now.getTime() - daysBack * 24 * 60 * 60 * 1000);
  return todayIsoLocal(cutoff);
}

/**
 * Merges `radar_history` entries and explicit `ManhadjiyaDecompositionSession` logs
 * into a clean chronological evolution dataset for TakadoumiView.
 */
export function buildDecompositionAnalytics(
  radarHistory: readonly RadarHistoryEntry[],
  recordedSessions: readonly ManhadjiyaDecompositionSession[] = [],
  timeRange: StatsTimeRange = 'all',
  now: Date = new Date(),
): DecompositionAnalyticsReport {
  const cutoffIso = getTimeRangeCutoffIso(timeRange, now);

  interface RawChartPoint {
    id: string;
    dateIso: string;
    sortOrder: number;
    labelAr: string;
    verbAnalysis: number;
    dataExtraction: number;
    synthesisLinking: number;
    actionVerbAr?: string;
    source: 'baseline' | 'radar' | 'session';
  }

  const rawPoints: RawChartPoint[] = [];

  radarHistory.forEach((entry, idx) => {
    const derived = deriveDecompositionFromRadarScores(entry.scores);
    rawPoints.push({
      id: `radar_${entry.id}_${idx}`,
      dateIso: entry.date,
      sortOrder: idx * 10,
      labelAr: entry.label_ar,
      verbAnalysis: derived.verbAnalysis,
      dataExtraction: derived.dataExtraction,
      synthesisLinking: derived.synthesisLinking,
      actionVerbAr: entry.checklist_id
        ? getPrimaryActionVerbAr(entry.checklist_id)
        : undefined,
      source: entry.kind === 'baseline' ? 'baseline' : 'radar',
    });
  });

  recordedSessions.forEach((session, idx) => {
    rawPoints.push({
      id: `sess_${session.id}`,
      dateIso: session.dateIso,
      sortOrder: 10_000 + idx,
      labelAr: session.labelAr,
      verbAnalysis: clampPct(session.verbAnalysis),
      dataExtraction: clampPct(session.dataExtraction),
      synthesisLinking: clampPct(session.synthesisLinking),
      actionVerbAr: session.actionVerbAr,
      source: 'session',
    });
  });

  rawPoints.sort((a, b) => {
    if (a.source === 'baseline' && b.source !== 'baseline') return -1;
    if (b.source === 'baseline' && a.source !== 'baseline') return 1;
    if (a.dateIso !== b.dateIso) return a.dateIso.localeCompare(b.dateIso);
    return a.sortOrder - b.sortOrder;
  });

  const filtered = cutoffIso
    ? rawPoints.filter((pt) => pt.source === 'baseline' || pt.dateIso >= cutoffIso)
    : rawPoints;

  const finalRaw = filtered.length > 0 ? filtered : rawPoints.slice(0, 1);

  const points: DecompositionChartPoint[] = finalRaw.map((pt, index) => {
    const composite = clampPct(
      (pt.verbAnalysis + pt.dataExtraction + pt.synthesisLinking) / 3,
    );
    return {
      id: pt.id,
      index: index + 1,
      dateIso: pt.dateIso,
      labelAr: pt.labelAr,
      shortDateAr:
        pt.source === 'baseline'
          ? 'البداية'
          : `جلسة ${index}`,
      verbAnalysis: pt.verbAnalysis,
      dataExtraction: pt.dataExtraction,
      synthesisLinking: pt.synthesisLinking,
      composite,
      actionVerbAr: pt.actionVerbAr,
      source: pt.source,
    };
  });

  const first = points[0] ?? {
    verbAnalysis: 30,
    dataExtraction: 30,
    synthesisLinking: 30,
    composite: 30,
  };
  const latest = points[points.length - 1] ?? first;

  const pillars: DecompositionPillarSummary[] = DECOMPOSITION_PILLARS.map(
    (meta) => {
      const current = latest[meta.id];
      const baseline = first[meta.id];
      const delta = current - baseline;
      const peak = points.reduce(
        (maxVal, pt) => Math.max(maxVal, pt[meta.id]),
        current,
      );
      const trend: 'up' | 'steady' | 'down' =
        delta >= 2 ? 'up' : delta <= -2 ? 'down' : 'steady';
      return {
        meta,
        current,
        baseline,
        delta,
        peak,
        trend,
      };
    },
  );

  const weakestPillar = pillars.reduce(
    (min, item) => (item.current < min.current ? item : min),
    pillars[0],
  );
  const strongestPillar = pillars.reduce(
    (max, item) => (item.current > max.current ? item : max),
    pillars[0],
  );

  const totalSessions = points.filter((p) => p.source !== 'baseline').length;

  return {
    points,
    pillars,
    totalSessions,
    latestComposite: latest.composite,
    overallDelta: latest.composite - first.composite,
    weakestPillar,
    strongestPillar,
  };
}

export function loadDecompositionSessions(): ManhadjiyaDecompositionSession[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(DECOMPOSITION_SESSIONS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is ManhadjiyaDecompositionSession =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        typeof item.verbAnalysis === 'number' &&
        typeof item.dataExtraction === 'number' &&
        typeof item.synthesisLinking === 'number',
    );
  } catch {
    return [];
  }
}

export function saveDecompositionSessions(
  sessions: readonly ManhadjiyaDecompositionSession[],
): ManhadjiyaDecompositionSession[] {
  const trimmed = sessions.slice(-MAX_STORED_SESSIONS);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(
        DECOMPOSITION_SESSIONS_STORAGE_KEY,
        JSON.stringify(trimmed),
      );
    } catch {
      // Ignore quota / privacy storage failures
    }
  }
  return trimmed;
}

export function appendDecompositionSession(
  existing: readonly ManhadjiyaDecompositionSession[],
  input: Omit<ManhadjiyaDecompositionSession, 'id' | 'dateIso' | 'timestampMs'>,
  now: Date = new Date(),
): {
  session: ManhadjiyaDecompositionSession;
  sessions: ManhadjiyaDecompositionSession[];
} {
  const session: ManhadjiyaDecompositionSession = {
    ...input,
    id: `dec_${now.getTime()}_${Math.random().toString(36).slice(2, 7)}`,
    dateIso: todayIsoLocal(now),
    timestampMs: now.getTime(),
    verbAnalysis: clampPct(input.verbAnalysis),
    dataExtraction: clampPct(input.dataExtraction),
    synthesisLinking: clampPct(input.synthesisLinking),
  };
  const sessions = saveDecompositionSessions([...existing, session]);
  return { session, sessions };
}
