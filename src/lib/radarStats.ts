// src/lib/radarStats.ts
// Pure, decoupled analytics & SVG chart geometry for the "تقدّمي · إحصائياتي" rubrique.

import {
  CHECKLISTS,
  CHECKLIST_MAP,
  computeRadarAverageScore,
  type ChecklistId,
  type MicroChecklist,
  type RadarHistoryEntry,
} from './methodoEngine';

export type StatsTimeRange = 'all' | '7d' | '30d';
export type EvolutionFocus = 'all' | ChecklistId;

export interface MasteryTier {
  id: 'mastered' | 'progressing' | 'priority';
  labelAr: string;
  tone: 'emerald' | 'amber' | 'rose';
}

export interface SkillProgressRow {
  checklist: MicroChecklist;
  current: number;
  baseline: number;
  delta: number;
  tier: MasteryTier;
}

export interface EvolutionChartPoint {
  id: string;
  index: number;
  date: string;
  shortDateAr: string;
  labelAr: string;
  kind: RadarHistoryEntry['kind'];
  value: number;
  x: number;
  y: number;
}

export interface EvolutionChartGeometry {
  width: number;
  height: number;
  padding: { top: number; right: number; bottom: number; left: number };
  points: EvolutionChartPoint[];
  polylineAttr: string;
  areaPathAttr: string;
  targetY: number;
  startValue: number;
  latestValue: number;
  delta: number;
  peakValue: number;
}

export interface SpiderAxisGeometry {
  checklist: MicroChecklist;
  index: number;
  angleRad: number;
  currentScore: number;
  baselineScore: number;
  delta: number;
  gapToTarget: number;
  tier: MasteryTier;
  currentX: number;
  currentY: number;
  baselineX: number;
  baselineY: number;
  targetX: number;
  targetY: number;
  outerX: number;
  outerY: number;
  labelX: number;
  labelY: number;
  valueX: number;
  valueY: number;
  sectorPoints: string;
  textAnchor: 'start' | 'middle' | 'end';
}

export interface SpiderRingTick {
  level: number;
  x: number;
  y: number;
}

export interface SpiderChartGeometry {
  centerX: number;
  centerY: number;
  center: number;
  radius: number;
  axes: SpiderAxisGeometry[];
  currentPolygon: string;
  baselinePolygon: string;
  targetPolygon: string;
  ringPolygons: { level: number; points: string }[];
  ringTicks: SpiderRingTick[];
}

export interface RadarSkillInsight {
  checklist: MicroChecklist;
  current: number;
  baseline: number;
  delta: number;
  gapToTarget: number;
  tier: MasteryTier;
  rank: number;
  totalSkills: number;
  isStrongest: boolean;
  isWeakest: boolean;
}

export const BAC_MASTERY_TARGET = 80;

export function getMasteryTier(score: number): MasteryTier {
  if (score >= BAC_MASTERY_TARGET) {
    return { id: 'mastered', labelAr: 'متقن للباك', tone: 'emerald' };
  }
  if (score >= 55) {
    return { id: 'progressing', labelAr: 'قيد التثبيت', tone: 'amber' };
  }
  return { id: 'priority', labelAr: 'أولوية تدريب', tone: 'rose' };
}

export function formatShortArabicDate(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const monthIdx = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  const months = [
    'جانفي',
    'فيفري',
    'مارس',
    'أفريل',
    'ماي',
    'جوان',
    'جويلية',
    'أوت',
    'سبتمبر',
    'أكتوبر',
    'نوفمبر',
    'ديسمبر',
  ];
  if (!Number.isFinite(day) || monthIdx < 0 || monthIdx >= months.length) {
    return isoDate;
  }
  return `${day} ${months[monthIdx]}`;
}

export function filterHistoryByRange(
  history: RadarHistoryEntry[],
  range: StatsTimeRange,
  referenceDateIso?: string,
): RadarHistoryEntry[] {
  if (history.length <= 1 || range === 'all') {
    return history;
  }
  const latestDate = referenceDateIso ?? history[history.length - 1].date;
  const refMs = new Date(`${latestDate}T00:00:00Z`).getTime();
  if (!Number.isFinite(refMs)) return history;

  const daysWindow = range === '7d' ? 7 : 30;
  const cutoffMs = refMs - daysWindow * 86_400_000;

  const filtered = history.filter((entry) => {
    const ms = new Date(`${entry.date}T00:00:00Z`).getTime();
    return Number.isFinite(ms) && ms >= cutoffMs;
  });

  if (filtered.length > 0) {
    return filtered;
  }
  return [history[history.length - 1]];
}

export function getEntryMetricValue(
  entry: RadarHistoryEntry,
  focus: EvolutionFocus,
): number {
  if (focus === 'all') {
    return typeof entry.average === 'number'
      ? entry.average
      : computeRadarAverageScore(entry.scores);
  }
  return Math.max(0, Math.min(100, Math.round(entry.scores[focus] ?? 0)));
}

export function buildEvolutionChartGeometry(
  history: RadarHistoryEntry[],
  focus: EvolutionFocus,
  width = 620,
  height = 250,
): EvolutionChartGeometry {
  const padding = { top: 20, right: 20, bottom: 38, left: 42 };
  const plotW = width - padding.left - padding.right;
  const plotH = height - padding.top - padding.bottom;

  const yForValue = (val: number) => {
    const clamped = Math.max(0, Math.min(100, val));
    return Number((padding.top + plotH * (1 - clamped / 100)).toFixed(1));
  };

  const targetY = yForValue(BAC_MASTERY_TARGET);

  if (history.length === 0) {
    return {
      width,
      height,
      padding,
      points: [],
      polylineAttr: '',
      areaPathAttr: '',
      targetY,
      startValue: 0,
      latestValue: 0,
      delta: 0,
      peakValue: 0,
    };
  }

  const points: EvolutionChartPoint[] = history.map((entry, index) => {
    const value = getEntryMetricValue(entry, focus);
    const ratio = history.length === 1 ? 0.5 : index / (history.length - 1);
    const x = Number((padding.left + ratio * plotW).toFixed(1));
    const y = yForValue(value);
    return {
      id: entry.id,
      index,
      date: entry.date,
      shortDateAr: formatShortArabicDate(entry.date),
      labelAr: entry.label_ar,
      kind: entry.kind,
      value,
      x,
      y,
    };
  });

  const polylineAttr = points.map((p) => `${p.x},${p.y}`).join(' ');
  const baselineY = Number((padding.top + plotH).toFixed(1));

  let areaPathAttr = '';
  if (points.length >= 2) {
    const first = points[0];
    const last = points[points.length - 1];
    const linePart = points.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
    areaPathAttr = `${linePart} L ${last.x} ${baselineY} L ${first.x} ${baselineY} Z`;
  }

  const startValue = points[0].value;
  const latestValue = points[points.length - 1].value;
  const peakValue = points.reduce((max, p) => (p.value > max ? p.value : max), 0);

  return {
    width,
    height,
    padding,
    points,
    polylineAttr,
    areaPathAttr,
    targetY,
    startValue,
    latestValue,
    delta: latestValue - startValue,
    peakValue,
  };
}

export function computeSkillProgressRows(
  currentScores: Record<ChecklistId, number>,
  history: RadarHistoryEntry[],
): SkillProgressRow[] {
  const baselineScores = history[0]?.scores ?? currentScores;
  return CHECKLISTS.map((checklist) => {
    const current = Math.max(0, Math.min(100, Math.round(currentScores[checklist.id] ?? 0)));
    const baseline = Math.max(0, Math.min(100, Math.round(baselineScores[checklist.id] ?? current)));
    return {
      checklist,
      current,
      baseline,
      delta: current - baseline,
      tier: getMasteryTier(current),
    };
  });
}

export function getStrongestAndWeakestSkills(rows: SkillProgressRow[]): {
  strongest: SkillProgressRow;
  weakest: SkillProgressRow;
} {
  const sorted = [...rows].sort((a, b) => b.current - a.current);
  return {
    strongest: sorted[0],
    weakest: sorted[sorted.length - 1],
  };
}

export function buildRadarSkillInsight(
  checklistId: ChecklistId,
  currentScores: Record<ChecklistId, number>,
  history: RadarHistoryEntry[],
): RadarSkillInsight {
  const rows = computeSkillProgressRows(currentScores, history);
  const sorted = [...rows].sort((a, b) => b.current - a.current);
  const row = rows.find((r) => r.checklist.id === checklistId) ?? rows[0];
  const rank = sorted.findIndex((r) => r.checklist.id === row.checklist.id) + 1;

  return {
    checklist: row.checklist,
    current: row.current,
    baseline: row.baseline,
    delta: row.delta,
    gapToTarget: Math.max(0, BAC_MASTERY_TARGET - row.current),
    tier: row.tier,
    rank,
    totalSkills: rows.length,
    isStrongest: sorted[0]?.checklist.id === row.checklist.id,
    isWeakest: sorted[sorted.length - 1]?.checklist.id === row.checklist.id,
  };
}

export function computeNextRadarAxisId(
  currentId: ChecklistId,
  direction: 'next' | 'prev',
): ChecklistId {
  const idx = CHECKLISTS.findIndex((c) => c.id === currentId);
  if (idx === -1) return CHECKLISTS[0].id;
  const step = direction === 'next' ? 1 : -1;
  const nextIdx = (idx + step + CHECKLISTS.length) % CHECKLISTS.length;
  return CHECKLISTS[nextIdx].id;
}

export function buildSpiderChartGeometry(
  currentScores: Record<ChecklistId, number>,
  baselineScores: Record<ChecklistId, number>,
  centerX = 230,
  radius = 136,
  centerY = 195,
): SpiderChartGeometry {
  const count = CHECKLISTS.length;
  const labelRadius = radius + 24;
  const halfStep = Math.PI / count;

  const pointAtAngle = (angle: number, pct: number, r = radius) => {
    const clamped = Math.max(0, Math.min(100, pct)) / 100;
    return {
      angle,
      x: Number((centerX + Math.cos(angle) * r * clamped).toFixed(1)),
      y: Number((centerY + Math.sin(angle) * r * clamped).toFixed(1)),
    };
  };

  const pointAt = (index: number, pct: number, r = radius) => {
    const angle = -Math.PI / 2 + (2 * Math.PI * index) / count;
    return pointAtAngle(angle, pct, r);
  };

  const axes: SpiderAxisGeometry[] = CHECKLISTS.map((checklist, idx) => {
    const currentScore = Math.max(0, Math.min(100, Math.round(currentScores[checklist.id] ?? 0)));
    const baselineScore = Math.max(
      0,
      Math.min(100, Math.round(baselineScores[checklist.id] ?? currentScore)),
    );
    const currPt = pointAt(idx, currentScore);
    const basePt = pointAt(idx, baselineScore);
    const targetPt = pointAt(idx, BAC_MASTERY_TARGET);
    const outerPt = pointAt(idx, 100);
    const labelPt = pointAt(idx, 100, labelRadius);
    // Position vertex percentage readout slightly outside the current vertex
    const valueRadius = Math.min(radius - 6, (radius * Math.max(currentScore, 14)) / 100 + 17);
    const valuePt = pointAt(idx, 100, valueRadius);

    // Wedge hit sector from center to adjacent half-spoke outer boundary
    const leftEdge = pointAtAngle(currPt.angle - halfStep, 100, labelRadius + 10);
    const rightEdge = pointAtAngle(currPt.angle + halfStep, 100, labelRadius + 10);
    const sectorPoints = `${centerX},${centerY} ${leftEdge.x},${leftEdge.y} ${labelPt.x},${labelPt.y} ${rightEdge.x},${rightEdge.y}`;

    const cos = Math.cos(currPt.angle);
    const textAnchor: 'start' | 'middle' | 'end' =
      Math.abs(cos) < 0.22 ? 'middle' : cos > 0 ? 'start' : 'end';

    return {
      checklist,
      index: idx,
      angleRad: currPt.angle,
      currentScore,
      baselineScore,
      delta: currentScore - baselineScore,
      gapToTarget: Math.max(0, BAC_MASTERY_TARGET - currentScore),
      tier: getMasteryTier(currentScore),
      currentX: currPt.x,
      currentY: currPt.y,
      baselineX: basePt.x,
      baselineY: basePt.y,
      targetX: targetPt.x,
      targetY: targetPt.y,
      outerX: outerPt.x,
      outerY: outerPt.y,
      labelX: labelPt.x,
      labelY: labelPt.y,
      valueX: valuePt.x,
      valueY: valuePt.y,
      sectorPoints,
      textAnchor,
    };
  });

  const ringLevels = [25, 50, 75, 100];
  const ringPolygons = ringLevels.map((level) => ({
    level,
    points: CHECKLISTS.map((_, idx) => {
      const pt = pointAt(idx, level);
      return `${pt.x},${pt.y}`;
    }).join(' '),
  }));

  // Place scale ticks cleanly midway between axis 0 (top) and axis 1 (top-right) so they never overlap vertex labels
  const tickAngle = -Math.PI / 2 + halfStep;
  const tickCos = Math.cos(halfStep);
  const ringTicks: SpiderRingTick[] = ringLevels.map((level) => {
    const pt = pointAtAngle(tickAngle, level, radius * tickCos);
    return { level, x: pt.x, y: pt.y };
  });

  return {
    centerX,
    centerY,
    center: centerX,
    radius,
    axes,
    currentPolygon: axes.map((a) => `${a.currentX},${a.currentY}`).join(' '),
    baselinePolygon: axes.map((a) => `${a.baselineX},${a.baselineY}`).join(' '),
    targetPolygon: axes.map((a) => `${a.targetX},${a.targetY}`).join(' '),
    ringPolygons,
    ringTicks,
  };
}

export function getFocusLabelAr(focus: EvolutionFocus): string {
  if (focus === 'all') return 'المتوسط العام للرادار';
  return CHECKLIST_MAP[focus]?.short_ar ?? 'المهارة المنهجية';
}

export function getFocusColorHex(focus: EvolutionFocus): string {
  if (focus === 'all') return '#0D9488';
  return CHECKLIST_MAP[focus]?.color_hex ?? '#0D9488';
}
