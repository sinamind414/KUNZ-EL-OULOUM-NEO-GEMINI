// src/lib/advancedMethodoRadarEngine.ts
// Pure, decoupled analytics engine for the Advanced 7 BAC SVT Action-Verb Methodology Radar.
// Computes weighted BAC exam mastery, balance index, cognitive family rollups,
// benchmark comparisons (60% / 80% / 90%), and per-verb recoverable BAC point impact.

import {
  CHECKLISTS,
  FAMILY_LABELS,
  type ChecklistId,
  type FamilyCode,
  type MicroChecklist,
  type RadarHistoryEntry,
} from './methodoEngine';
import { getMasteryTier, type MasteryTier } from './radarStats';

export type RadarBenchmarkId = 'pass_60' | 'mastery_80' | 'excellence_90';
export type RadarAxisLabelMode = 'verbs' | 'skills';
export type RadarFamilyFilter = 'all' | FamilyCode;

export interface RadarBenchmarkPreset {
  id: RadarBenchmarkId;
  targetPct: number;
  shortLabelAr: string;
  fullLabelAr: string;
  expectedBacGradeAr: string;
  strokeColorHex: string;
}

export const RADAR_BENCHMARK_PRESETS: readonly RadarBenchmarkPreset[] = [
  {
    id: 'pass_60',
    targetPct: 60,
    shortLabelAr: 'عتبة 60%',
    fullLabelAr: 'عتبة النجاح المنهجي (60%)',
    expectedBacGradeAr: '12/20',
    strokeColorHex: '#D97706',
  },
  {
    id: 'mastery_80',
    targetPct: 80,
    shortLabelAr: 'هدف 80%',
    fullLabelAr: 'هدف إتقان البكالوريا (80%)',
    expectedBacGradeAr: '16/20',
    strokeColorHex: '#059669',
  },
  {
    id: 'excellence_90',
    targetPct: 90,
    shortLabelAr: 'امتياز 90%',
    fullLabelAr: 'معيار الامتياز (90%)',
    expectedBacGradeAr: '18+/20',
    strokeColorHex: '#7C3AED',
  },
] as const;

export interface BacActionVerbProfile {
  checklistId: ChecklistId;
  /** Concise imperative BAC action verb shown on radar spokes */
  verbLabelAr: string;
  /** Full imperative title for inspector & breakdown table */
  verbTitleAr: string;
  /** Official BAC exam weight in points (all 7 sum to 20.0 points) */
  examWeightPoints: number;
  /** Exam sections where this action verb is heavily graded */
  examScopeAr: string;
  /** Cognitive taxonomy level in ONEC SVT framework */
  cognitiveLevelAr: string;
}

export const SEVEN_BAC_ACTION_VERBS: Readonly<Record<ChecklistId, BacActionVerbProfile>> = {
  chk_analyse: {
    checklistId: 'chk_analyse',
    verbLabelAr: 'حلّل',
    verbTitleAr: 'فعل الأداء: حلّل / استخرج من الوثيقة',
    examWeightPoints: 3.0,
    examScopeAr: 'التمرين 2 و 3 · استغلال السندات',
    cognitiveLevelAr: 'وصف منظم واستنتاج جزئي',
  },
  chk_interpret: {
    checklistId: 'chk_interpret',
    verbLabelAr: 'فسّر وعلّل',
    verbTitleAr: 'فعل الأداء: فسّر / علّل / برّر',
    examWeightPoints: 3.0,
    examScopeAr: 'التمرين 2 و 3 · كشف الآليات',
    cognitiveLevelAr: 'استدلال سببي وربط جزيئي',
  },
  chk_compare: {
    checklistId: 'chk_compare',
    verbLabelAr: 'قارن',
    verbTitleAr: 'فعل الأداء: قارن / حلّل تحليلاً مقارناً',
    examWeightPoints: 2.0,
    examScopeAr: 'التمرين 2 و 3 · الشاهد والتجربة',
    cognitiveLevelAr: 'تناظر الفوارق واستخلاص الأثر',
  },
  chk_hypothesis: {
    checklistId: 'chk_hypothesis',
    verbLabelAr: 'اقترح فرضية',
    verbTitleAr: 'فعل الأداء: اقترح فرضية تفسيرية',
    examWeightPoints: 2.0,
    examScopeAr: 'التمرين 3 · الجزء الأول',
    cognitiveLevelAr: 'مسعى علمي وصياغة جازمة',
  },
  chk_complex_validate: {
    checklistId: 'chk_complex_validate',
    verbLabelAr: 'اشرح وصادق',
    verbTitleAr: 'فعل الأداء: اشرح / بيّن / صادق / استدل',
    examWeightPoints: 5.0,
    examScopeAr: 'التمرين 2 و 3 · المهمة المركّبة',
    cognitiveLevelAr: 'تركيب استدلالي وحكم على الفرضيات',
  },
  chk_scientific_text: {
    checklistId: 'chk_scientific_text',
    verbLabelAr: 'نصّ علمي',
    verbTitleAr: 'فعل الأداء: اكتب نصاً علمياً مهيكلاً',
    examWeightPoints: 3.0,
    examScopeAr: 'التمرين 1 (5 ن) والتمرين 3 · التركيب',
    cognitiveLevelAr: 'استرجاع منظم وهيكلة منهجية',
  },
  chk_schema: {
    checklistId: 'chk_schema',
    verbLabelAr: 'أنجز مخططاً',
    verbTitleAr: 'فعل الأداء: أنجز مخططاً أو رسماً وظيفياً',
    examWeightPoints: 2.0,
    examScopeAr: 'التمرين 1 و 3 · الحوصلة البيانية',
    cognitiveLevelAr: 'نمذجة بصرية وثنائية الطبيعي/الخلل',
  },
};

export interface ActionVerbMasteryDetail {
  checklist: MicroChecklist;
  verbProfile: BacActionVerbProfile;
  current: number;
  baseline: number;
  delta: number;
  gapToBenchmark: number;
  meetsBenchmark: boolean;
  tier: MasteryTier;
  bacPointsEarned: number;
  bacPointsPotentialGain: number;
  priorityRank: number;
}

export interface FamilyMasterySummary {
  family: FamilyCode;
  labelAr: string;
  colorHex: string;
  averagePct: number;
  verbCount: number;
  meetsBenchmarkCount: number;
}

export interface AdvancedRadarAnalytics {
  benchmark: RadarBenchmarkPreset;
  verbs: ActionVerbMasteryDetail[];
  weightedMasteryPct: number;
  simpleAveragePct: number;
  balanceIndexPct: number;
  balanceLabelAr: string;
  estimatedMethodoBacScore: number;
  totalRecoverableBacPoints: number;
  meetsBenchmarkCount: number;
  totalVerbsCount: number;
  topPriorityVerb: ActionVerbMasteryDetail;
  strongestVerb: ActionVerbMasteryDetail;
  familySummaries: FamilyMasterySummary[];
}

export function getBenchmarkPreset(id: RadarBenchmarkId): RadarBenchmarkPreset {
  return (
    RADAR_BENCHMARK_PRESETS.find((preset) => preset.id === id) ??
    RADAR_BENCHMARK_PRESETS[1]
  );
}

export function clampPct(value: number | undefined): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function computeBalanceIndex(scores: number[]): {
  balanceIndexPct: number;
  balanceLabelAr: string;
} {
  if (scores.length === 0) {
    return { balanceIndexPct: 0, balanceLabelAr: 'غير مقاس' };
  }
  const mean = scores.reduce((acc, s) => acc + s, 0) / scores.length;
  const variance =
    scores.reduce((acc, s) => acc + (s - mean) * (s - mean), 0) / scores.length;
  const stdDev = Math.sqrt(variance);
  // 0 stdDev -> 100% balanced; 40+ stdDev -> severely skewed
  const balanceIndexPct = Math.max(0, Math.min(100, Math.round(100 - stdDev * 2.2)));

  let balanceLabelAr = 'توازن ممتاز';
  if (balanceIndexPct < 55) {
    balanceLabelAr = 'فجوة كبيرة بين الأفعال';
  } else if (balanceIndexPct < 78) {
    balanceLabelAr = 'توازن متوسط';
  }
  return { balanceIndexPct, balanceLabelAr };
}

export function computeAdvancedRadarAnalytics(
  currentScores: Record<ChecklistId, number>,
  history: RadarHistoryEntry[],
  benchmarkId: RadarBenchmarkId = 'mastery_80',
): AdvancedRadarAnalytics {
  const benchmark = getBenchmarkPreset(benchmarkId);
  const baselineScores = history[0]?.scores ?? currentScores;

  const rawDetails = CHECKLISTS.map((checklist) => {
    const verbProfile = SEVEN_BAC_ACTION_VERBS[checklist.id];
    const current = clampPct(currentScores[checklist.id]);
    const baseline = clampPct(baselineScores[checklist.id] ?? current);
    const delta = current - baseline;
    const gapToBenchmark = Math.max(0, benchmark.targetPct - current);
    const meetsBenchmark = current >= benchmark.targetPct;
    const bacPointsEarned = Number(
      ((current / 100) * verbProfile.examWeightPoints).toFixed(2),
    );
    const bacPointsPotentialGain = Number(
      ((gapToBenchmark / 100) * verbProfile.examWeightPoints).toFixed(2),
    );

    return {
      checklist,
      verbProfile,
      current,
      baseline,
      delta,
      gapToBenchmark,
      meetsBenchmark,
      tier: getMasteryTier(current),
      bacPointsEarned,
      bacPointsPotentialGain,
      priorityRank: 1,
    };
  });

  // Priority rank by highest recoverable BAC points first, then lowest mastery score
  const sortedForPriority = [...rawDetails].sort((a, b) => {
    if (b.bacPointsPotentialGain !== a.bacPointsPotentialGain) {
      return b.bacPointsPotentialGain - a.bacPointsPotentialGain;
    }
    return a.current - b.current;
  });

  const rankById = new Map<ChecklistId, number>();
  sortedForPriority.forEach((item, idx) => {
    rankById.set(item.checklist.id, idx + 1);
  });

  const verbs: ActionVerbMasteryDetail[] = rawDetails.map((item) => ({
    ...item,
    priorityRank: rankById.get(item.checklist.id) ?? 1,
  }));

  const totalWeight = verbs.reduce(
    (sum, item) => sum + item.verbProfile.examWeightPoints,
    0,
  );
  const weightedSum = verbs.reduce(
    (sum, item) => sum + item.current * item.verbProfile.examWeightPoints,
    0,
  );
  const weightedMasteryPct =
    totalWeight > 0 ? Math.round(weightedSum / totalWeight) : 0;

  const simpleAveragePct =
    verbs.length > 0
      ? Math.round(verbs.reduce((sum, item) => sum + item.current, 0) / verbs.length)
      : 0;

  const { balanceIndexPct, balanceLabelAr } = computeBalanceIndex(
    verbs.map((item) => item.current),
  );

  const estimatedMethodoBacScore = Number(
    verbs.reduce((sum, item) => sum + item.bacPointsEarned, 0).toFixed(1),
  );

  const totalRecoverableBacPoints = Number(
    verbs.reduce((sum, item) => sum + item.bacPointsPotentialGain, 0).toFixed(2),
  );

  const meetsBenchmarkCount = verbs.filter((item) => item.meetsBenchmark).length;

  const topPriorityVerb = sortedForPriority[0] ?? verbs[0];
  const strongestVerb =
    [...verbs].sort((a, b) => b.current - a.current)[0] ?? verbs[0];

  const familiesOrder: FamilyCode[] = ['describe', 'interpret', 'judge', 'compose'];
  const familySummaries: FamilyMasterySummary[] = familiesOrder.map((family) => {
    const members = verbs.filter((item) => item.checklist.family === family);
    const averagePct =
      members.length > 0
        ? Math.round(
            members.reduce((sum, item) => sum + item.current, 0) / members.length,
          )
        : 0;
    return {
      family,
      labelAr: FAMILY_LABELS[family]?.label_ar ?? family,
      colorHex: FAMILY_LABELS[family]?.color_hex ?? '#0D9488',
      averagePct,
      verbCount: members.length,
      meetsBenchmarkCount: members.filter((m) => m.meetsBenchmark).length,
    };
  });

  return {
    benchmark,
    verbs,
    weightedMasteryPct,
    simpleAveragePct,
    balanceIndexPct,
    balanceLabelAr,
    estimatedMethodoBacScore,
    totalRecoverableBacPoints,
    meetsBenchmarkCount,
    totalVerbsCount: verbs.length,
    topPriorityVerb,
    strongestVerb,
    familySummaries,
  };
}

export function buildHeptagonPolygonForLevel(
  levelPct: number,
  centerX = 230,
  radius = 136,
  centerY = 195,
): string {
  const count = CHECKLISTS.length;
  const clamped = clampPct(levelPct) / 100;
  return CHECKLISTS.map((_, idx) => {
    const angle = -Math.PI / 2 + (2 * Math.PI * idx) / count;
    const x = Number((centerX + Math.cos(angle) * radius * clamped).toFixed(1));
    const y = Number((centerY + Math.sin(angle) * radius * clamped).toFixed(1));
    return `${x},${y}`;
  }).join(' ');
}

export interface CompactMiniRadarGeometry {
  size: number;
  center: number;
  radius: number;
  ringPolygons: string[];
  targetPolygon: string;
  currentPolygon: string;
  axes: {
    checklistId: ChecklistId;
    verbLabelAr: string;
    score: number;
    colorHex: string;
    x: number;
    y: number;
    outerX: number;
    outerY: number;
  }[];
}

export function buildCompactMiniRadarGeometry(
  currentScores: Record<ChecklistId, number>,
  size = 180,
  targetPct = 80,
): CompactMiniRadarGeometry {
  const center = size / 2;
  const radius = size * 0.37;
  const count = CHECKLISTS.length;

  const pt = (idx: number, pct: number) => {
    const angle = -Math.PI / 2 + (2 * Math.PI * idx) / count;
    const ratio = clampPct(pct) / 100;
    return {
      x: Number((center + Math.cos(angle) * radius * ratio).toFixed(1)),
      y: Number((center + Math.sin(angle) * radius * ratio).toFixed(1)),
    };
  };

  const axes = CHECKLISTS.map((chk, idx) => {
    const score = clampPct(currentScores[chk.id]);
    const curr = pt(idx, score);
    const outer = pt(idx, 100);
    return {
      checklistId: chk.id,
      verbLabelAr: SEVEN_BAC_ACTION_VERBS[chk.id].verbLabelAr,
      score,
      colorHex: chk.color_hex,
      x: curr.x,
      y: curr.y,
      outerX: outer.x,
      outerY: outer.y,
    };
  });

  const ringPolygons = [33, 66, 100].map((level) =>
    CHECKLISTS.map((_, idx) => {
      const p = pt(idx, level);
      return `${p.x},${p.y}`;
    }).join(' '),
  );

  const targetPolygon = CHECKLISTS.map((_, idx) => {
    const p = pt(idx, targetPct);
    return `${p.x},${p.y}`;
  }).join(' ');

  const currentPolygon = axes.map((a) => `${a.x},${a.y}`).join(' ');

  return {
    size,
    center,
    radius,
    ringPolygons,
    targetPolygon,
    currentPolygon,
    axes,
  };
}
