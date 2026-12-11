// src/components/InteractiveMethodoRadarChart.tsx
// Flagship Advanced 7 BAC SVT Action-Verb Methodology Analysis Radar ("رادار تحليل المنهجية المتقدم").
// Displays mastery across the 7 official BAC action verbs with:
// - 4-metric weighted analytics strip (weighted BAC mastery, /20 methodo estimate, balance index, benchmark count)
// - Interactive Benchmark switcher (60% pass / 80% mastery / 90% excellence) dynamically redrawing the target heptagon
// - Cognitive family highlight filter (أصف / أفسّر / أحكم / تحرير ومخطط)
// - Action-verb vs Skill-title axis mode toggle (defaulting to official BAC action verbs)
// - Interactive SVG heptagon with hover/click/keyboard navigation + Live Action-Verb Diagnostic Inspector
//   showing official BAC point weight, recoverable point gain, trigger verbs, weighted rubric steps, and 1-click drill launch.

import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  CheckCircle2,
  Eye,
  Play,
  SlidersHorizontal,
  Target,
  TrendingUp,
} from 'lucide-react';
import {
  FAMILY_LABELS,
  type ChecklistId,
  type RadarHistoryEntry,
} from '../lib/methodoEngine';
import {
  buildRadarSkillInsight,
  buildSpiderChartGeometry,
  computeNextRadarAxisId,
  type EvolutionFocus,
  type MasteryTier,
  type SkillProgressRow,
} from '../lib/radarStats';
import {
  RADAR_BENCHMARK_PRESETS,
  SEVEN_BAC_ACTION_VERBS,
  buildHeptagonPolygonForLevel,
  computeAdvancedRadarAnalytics,
  type RadarAxisLabelMode,
  type RadarBenchmarkId,
  type RadarFamilyFilter,
} from '../lib/advancedMethodoRadarEngine';

interface InteractiveMethodoRadarChartProps {
  radarScores: Record<ChecklistId, number>;
  radarHistory: RadarHistoryEntry[];
  skillRows: SkillProgressRow[];
  strongest: SkillProgressRow;
  weakest: SkillProgressRow;
  focusedSkill: EvolutionFocus;
  onSelectSkill: (checklistId: ChecklistId) => void;
  onResetFocusAll: () => void;
  onStartTargetedChecklist: (checklistId: ChecklistId) => void;
}

function getTierStatusStyle(tone: MasteryTier['tone']): {
  textClass: string;
  barClass: string;
} {
  if (tone === 'emerald') {
    return {
      textClass: 'text-emerald-700 dark:text-emerald-400',
      barClass: 'bg-emerald-600 dark:bg-emerald-400',
    };
  }
  if (tone === 'amber') {
    return {
      textClass: 'text-amber-700 dark:text-amber-400',
      barClass: 'bg-amber-500 dark:bg-amber-400',
    };
  }
  return {
    textClass: 'text-rose-700 dark:text-rose-400',
    barClass: 'bg-rose-600 dark:bg-rose-400',
  };
}

export function InteractiveMethodoRadarChart({
  radarScores,
  radarHistory,
  skillRows,
  strongest,
  weakest,
  focusedSkill,
  onSelectSkill,
  onResetFocusAll,
  onStartTargetedChecklist,
}: InteractiveMethodoRadarChartProps) {
  const [selectedSkillId, setSelectedSkillId] = useState<ChecklistId>(() =>
    focusedSkill !== 'all' ? focusedSkill : weakest.checklist.id,
  );
  const [hoveredSkillId, setHoveredSkillId] = useState<ChecklistId | null>(null);
  const [benchmarkId, setBenchmarkId] = useState<RadarBenchmarkId>('mastery_80');
  const [familyFilter, setFamilyFilter] = useState<RadarFamilyFilter>('all');
  const [labelMode, setLabelMode] = useState<RadarAxisLabelMode>('verbs');
  const [showBaseline, setShowBaseline] = useState(true);
  const [showBacTarget, setShowBacTarget] = useState(true);
  const [showVertexValues, setShowVertexValues] = useState(true);

  const activeSkillId: ChecklistId = hoveredSkillId ?? selectedSkillId;
  const baselineScores = radarHistory[0]?.scores ?? radarScores;

  const analytics = useMemo(
    () => computeAdvancedRadarAnalytics(radarScores, radarHistory, benchmarkId),
    [radarScores, radarHistory, benchmarkId],
  );

  const spider = useMemo(
    () => buildSpiderChartGeometry(radarScores, baselineScores, 230, 136, 195),
    [radarScores, baselineScores],
  );

  const dynamicTargetPolygon = useMemo(
    () =>
      buildHeptagonPolygonForLevel(
        analytics.benchmark.targetPct,
        spider.centerX,
        spider.radius,
        spider.centerY,
      ),
    [analytics.benchmark.targetPct, spider.centerX, spider.radius, spider.centerY],
  );

  const activeInsight = useMemo(
    () => buildRadarSkillInsight(activeSkillId, radarScores, radarHistory),
    [activeSkillId, radarScores, radarHistory],
  );

  const activeVerbDetail = useMemo(
    () =>
      analytics.verbs.find((v) => v.checklist.id === activeSkillId) ??
      analytics.verbs[0],
    [analytics.verbs, activeSkillId],
  );

  const activeAxis =
    spider.axes.find((a) => a.checklist.id === activeSkillId) ?? spider.axes[0];
  const tierStyle = getTierStatusStyle(activeInsight.tier.tone);
  const familyMeta = FAMILY_LABELS[activeInsight.checklist.family];

  const handleActivateSkill = (id: ChecklistId) => {
    setSelectedSkillId(id);
    onSelectSkill(id);
  };

  const handleSelectFamily = (nextFamily: RadarFamilyFilter) => {
    setFamilyFilter(nextFamily);
    if (nextFamily !== 'all') {
      const familyVerbs = analytics.verbs
        .filter((v) => v.checklist.family === nextFamily)
        .sort((a, b) => a.current - b.current);
      if (familyVerbs[0]) {
        setSelectedSkillId(familyVerbs[0].checklist.id);
        onSelectSkill(familyVerbs[0].checklist.id);
      }
    }
  };

  const handleAxisKeyDown = (
    e: React.KeyboardEvent<SVGGElement>,
    id: ChecklistId,
  ) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleActivateSkill(id);
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      handleActivateSkill(computeNextRadarAxisId(id, 'next'));
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      handleActivateSkill(computeNextRadarAxisId(id, 'prev'));
    }
  };

  return (
    <section
      data-testid="interactive-radar-section"
      data-night-owl-card="true"
      aria-label="رادار تحليل المنهجية المتقدم لأفعال الأداء السبعة للبكالوريا"
      className="rounded-2xl border border-stone-200 bg-white p-4 sm:p-5 dark:border-slate-700/80 dark:bg-slate-900"
    >
      {/* Top Header + Layer Controls */}
      <div className="flex flex-col gap-3 border-b border-stone-100 pb-4 lg:flex-row lg:items-start lg:justify-between dark:border-slate-800">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-bold text-teal-800 dark:text-teal-300">
            <span>تحليل منهجي متقدم</span>
            <span aria-hidden="true">·</span>
            <span className="text-stone-500 dark:text-slate-400">
              أفعال الأداء السبعة للبكالوريا (ONEC)
            </span>
          </div>
          <h2 className="text-base font-extrabold text-stone-950 sm:text-lg dark:text-white">
            رادار تحليل المنهجية المتقدم · نسبة إتقان أفعال الأداء السبعة
          </h2>
          <p className="text-xs text-stone-500 dark:text-slate-400">
            قِس إتقانك المرجّح بأوزان البكالوريا لكل فعل أداء وقارنه بعتبة النجاح أو الإتقان أو الامتياز
          </p>
        </div>

        {/* Display Layer Toggles */}
        <div
          role="group"
          aria-label="خيارات عرض طبقات الرادار"
          className="flex flex-wrap items-center gap-1.5"
        >
          <button
            type="button"
            data-testid="radar-toggle-baseline"
            aria-pressed={showBaseline}
            onClick={() => setShowBaseline((v) => !v)}
            className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold whitespace-nowrap transition-colors ${
              showBaseline
                ? 'border-stone-400 bg-stone-100 text-stone-950 dark:border-slate-500 dark:bg-slate-800 dark:text-white'
                : 'border-stone-200 bg-white text-stone-500 hover:text-stone-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <TrendingUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>نقطة البداية</span>
          </button>

          <button
            type="button"
            data-testid="radar-toggle-target"
            aria-pressed={showBacTarget}
            onClick={() => setShowBacTarget((v) => !v)}
            className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold whitespace-nowrap transition-colors ${
              showBacTarget
                ? 'border-emerald-600/40 bg-emerald-50 text-emerald-900 dark:border-emerald-400/40 dark:bg-emerald-500/15 dark:text-emerald-200'
                : 'border-stone-200 bg-white text-stone-500 hover:text-stone-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <Target className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>معيار {analytics.benchmark.targetPct}%</span>
          </button>

          <button
            type="button"
            data-testid="radar-toggle-values"
            aria-pressed={showVertexValues}
            onClick={() => setShowVertexValues((v) => !v)}
            className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold whitespace-nowrap transition-colors ${
              showVertexValues
                ? 'border-teal-600/40 bg-teal-50 text-teal-900 dark:border-teal-400/40 dark:bg-teal-500/15 dark:text-teal-200'
                : 'border-stone-200 bg-white text-stone-500 hover:text-stone-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>النسب</span>
          </button>
        </div>
      </div>

      {/* 4-Metric Advanced Analytical Strip */}
      <div
        data-testid="radar-advanced-kpis"
        className="mt-4 grid grid-cols-2 gap-2.5 lg:grid-cols-4"
      >
        <div className="rounded-xl bg-stone-50 px-3.5 py-2.5 dark:bg-slate-950/60">
          <div className="text-[11px] font-bold text-stone-500 dark:text-slate-400">
            الإتقان المرجّح بأوزان الباك
          </div>
          <div
            data-testid="radar-kpi-weighted-mastery"
            className="mt-0.5 text-xl font-black text-stone-950 tabular-nums dark:text-white"
          >
            {analytics.weightedMasteryPct}%
          </div>
          <div className="text-[11px] font-semibold text-stone-500 tabular-nums dark:text-slate-400">
            متوسط بسيط: {analytics.simpleAveragePct}%
          </div>
        </div>

        <div className="rounded-xl bg-stone-50 px-3.5 py-2.5 dark:bg-slate-950/60">
          <div className="text-[11px] font-bold text-stone-500 dark:text-slate-400">
            تقدير نقطة المنهجية
          </div>
          <div
            data-testid="radar-kpi-bac-estimate"
            dir="ltr"
            className="mt-0.5 w-fit text-xl font-black text-teal-700 tabular-nums dark:text-teal-300"
          >
            {analytics.estimatedMethodoBacScore.toFixed(1)} / 20
          </div>
          <div className="text-[11px] font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
            +{analytics.totalRecoverableBacPoints.toFixed(1)} ن قابلة للكسب
          </div>
        </div>

        <div className="rounded-xl bg-stone-50 px-3.5 py-2.5 dark:bg-slate-950/60">
          <div className="text-[11px] font-bold text-stone-500 dark:text-slate-400">
            مؤشر التوازن المنهجي
          </div>
          <div
            data-testid="radar-kpi-balance"
            className="mt-0.5 text-xl font-black text-stone-950 tabular-nums dark:text-white"
          >
            {analytics.balanceIndexPct}%
          </div>
          <div className="text-[11px] font-semibold text-stone-500 dark:text-slate-400">
            {analytics.balanceLabelAr}
          </div>
        </div>

        <div className="rounded-xl bg-stone-50 px-3.5 py-2.5 dark:bg-slate-950/60">
          <div className="text-[11px] font-bold text-stone-500 dark:text-slate-400">
            أفعال بلغت {analytics.benchmark.shortLabelAr}
          </div>
          <div
            data-testid="radar-kpi-benchmark-count"
            dir="ltr"
            className="mt-0.5 w-fit text-xl font-black text-stone-950 tabular-nums dark:text-white"
          >
            {analytics.meetsBenchmarkCount} / {analytics.totalVerbsCount}
          </div>
          <div className="whitespace-nowrap text-[11px] font-semibold text-stone-500 tabular-nums dark:text-slate-400">
            المستوى المكافئ:{' '}
            <span dir="ltr" className="inline-block font-bold">
              {analytics.benchmark.expectedBacGradeAr}
            </span>
          </div>
        </div>
      </div>

      {/* Advanced Analytical Toolbar: Clean 2-Row Organization (Row 1: Benchmark + Axis Mode, Row 2: Cognitive Family Filter) */}
      <div className="mt-4 space-y-2.5 border-y border-stone-100 py-3 dark:border-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Benchmark Selector */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 whitespace-nowrap text-[11px] font-extrabold text-stone-500 dark:text-slate-400">
              <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>معيار المقارنة:</span>
            </span>
            <div
              role="radiogroup"
              aria-label="اختيار معيار المقارنة المنهجية"
              className="inline-flex items-center gap-1 rounded-xl bg-stone-100 p-1 dark:bg-slate-800"
            >
              {RADAR_BENCHMARK_PRESETS.map((preset) => {
                const active = benchmarkId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    data-testid={`radar-benchmark-${preset.id}`}
                    onClick={() => setBenchmarkId(preset.id)}
                    className={`min-h-[34px] cursor-pointer whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-extrabold transition-colors ${
                      active
                        ? 'bg-white text-stone-950 shadow-2xs dark:bg-slate-950 dark:text-white'
                        : 'text-stone-600 hover:text-stone-950 dark:text-slate-300 dark:hover:text-white'
                    }`}
                  >
                    {preset.shortLabelAr}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Axis Label Mode Toggle */}
          <div
            role="group"
            aria-label="نمط تسمية محاور الرادار"
            className="inline-flex items-center gap-1 rounded-xl bg-stone-100 p-1 dark:bg-slate-800"
          >
            <button
              type="button"
              data-testid="radar-label-mode-verbs"
              aria-pressed={labelMode === 'verbs'}
              onClick={() => setLabelMode('verbs')}
              className={`min-h-[32px] cursor-pointer whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
                labelMode === 'verbs'
                  ? 'bg-white text-stone-950 shadow-2xs dark:bg-slate-950 dark:text-white'
                  : 'text-stone-600 hover:text-stone-950 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              أفعال الأداء
            </button>
            <button
              type="button"
              data-testid="radar-label-mode-skills"
              aria-pressed={labelMode === 'skills'}
              onClick={() => setLabelMode('skills')}
              className={`min-h-[32px] cursor-pointer whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
                labelMode === 'skills'
                  ? 'bg-white text-stone-950 shadow-2xs dark:bg-slate-950 dark:text-white'
                  : 'text-stone-600 hover:text-stone-950 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              المهارات
            </button>
          </div>
        </div>

        {/* Cognitive Family Highlight Filter Strip */}
        <div
          role="tablist"
          aria-label="تصفية أفعال الأداء حسب العائلة المعرفية"
          className="flex flex-wrap items-center gap-1.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={familyFilter === 'all'}
            data-testid="radar-family-filter-all"
            onClick={() => handleSelectFamily('all')}
            className={`min-h-[34px] cursor-pointer whitespace-nowrap rounded-lg px-3 py-1 text-xs font-extrabold transition-colors ${
              familyFilter === 'all'
                ? 'bg-stone-900 text-white dark:bg-teal-500 dark:text-slate-950'
                : 'bg-stone-100 text-stone-700 hover:bg-stone-200/80 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
            }`}
          >
            الكل (7)
          </button>
          {analytics.familySummaries.map((fam) => {
            const active = familyFilter === fam.family;
            return (
              <button
                key={fam.family}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`radar-family-filter-${fam.family}`}
                onClick={() => handleSelectFamily(fam.family)}
                className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1 text-xs font-extrabold transition-colors ${
                  active
                    ? 'bg-stone-900 text-white dark:bg-teal-500 dark:text-slate-950'
                    : 'bg-stone-100 text-stone-700 hover:bg-stone-200/80 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                <span>{fam.labelAr}</span>
                <span className="tabular-nums opacity-80">{fam.averagePct}%</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main 2-Zone Interactive Stage: Radar Canvas (7 cols) + Live Action-Verb Inspector (5 cols) */}
      <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-stretch">
        {/* Interactive SVG Radar Stage */}
        <div className="flex flex-col justify-between lg:col-span-7">
          {/* Clean Legend */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-700 dark:text-slate-300">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5 font-bold text-stone-900 dark:text-slate-100">
                <span
                  className="h-2.5 w-2.5 rounded-xs"
                  style={{ backgroundColor: 'var(--radar-stroke)' }}
                  aria-hidden="true"
                />
                إتقانك الحالي
              </span>
              {showBaseline && (
                <span className="inline-flex items-center gap-1.5 font-semibold text-stone-700 dark:text-slate-200">
                  <span
                    className="h-0.5 w-4 border-t-2 border-dashed"
                    style={{ borderColor: 'var(--radar-baseline-stroke)' }}
                    aria-hidden="true"
                  />
                  نقطة البداية
                </span>
              )}
              {showBacTarget && (
                <span
                  className="inline-flex items-center gap-1.5 font-semibold"
                  style={{ color: analytics.benchmark.strokeColorHex }}
                >
                  <span
                    className="h-0.5 w-4 border-t-2 border-dashed"
                    style={{ borderColor: analytics.benchmark.strokeColorHex }}
                    aria-hidden="true"
                  />
                  {analytics.benchmark.fullLabelAr}
                </span>
              )}
            </div>

            {focusedSkill !== 'all' && (
              <button
                type="button"
                onClick={onResetFocusAll}
                className="cursor-pointer text-xs font-extrabold text-teal-700 hover:underline dark:text-teal-400"
              >
                عرض المتوسط العام في المنحنى
              </button>
            )}
          </div>

          {/* Crisp Interactive SVG Heptagon Radar */}
          <div dir="ltr" className="mx-auto my-1 w-full max-w-[470px]">
            <svg
              data-testid="radar-spider-svg"
              data-benchmark-pct={analytics.benchmark.targetPct}
              data-family-filter={familyFilter}
              data-label-mode={labelMode}
              viewBox="0 0 460 390"
              role="img"
              aria-label={`رادار تحليل المنهجية المتقدم لأفعال الأداء السبعة، الفعل المحدد حالياً: ${activeVerbDetail.verbProfile.verbLabelAr} بنسبة ${activeVerbDetail.current}%`}
              className="h-auto w-full select-none overflow-visible"
              onMouseLeave={() => setHoveredSkillId(null)}
            >
              <defs>
                <radialGradient id="methodoRadarFill" cx="50%" cy="50%" r="55%">
                  <stop
                    offset="0%"
                    style={{
                      stopColor: 'var(--radar-fill-start)',
                      stopOpacity: 'var(--radar-fill-start-op)',
                    }}
                  />
                  <stop
                    offset="100%"
                    style={{
                      stopColor: 'var(--radar-fill-end)',
                      stopOpacity: 'var(--radar-fill-end-op)',
                    }}
                  />
                </radialGradient>
              </defs>

              {/* Concentric Scale Heptagons (25%, 50%, 75%, 100%) */}
              <g pointerEvents="none">
                {spider.ringPolygons.map((ring) => (
                  <polygon
                    key={ring.level}
                    points={ring.points}
                    fill={ring.level === 100 ? 'var(--radar-ring-bg)' : 'none'}
                    stroke={
                      ring.level === 100
                        ? 'var(--radar-ring-outer)'
                        : 'var(--radar-ring)'
                    }
                    strokeWidth={ring.level === 100 ? '1.5' : '1.1'}
                  />
                ))}

                {/* Radial Spokes */}
                {spider.axes.map((axis) => {
                  const isActive = axis.checklist.id === activeSkillId;
                  const isFamilyMatch =
                    familyFilter === 'all' || axis.checklist.family === familyFilter;
                  return (
                    <line
                      key={`spoke-${axis.checklist.id}`}
                      x1={spider.centerX}
                      y1={spider.centerY}
                      x2={axis.outerX}
                      y2={axis.outerY}
                      stroke={isActive ? axis.checklist.color_hex : 'var(--radar-spoke)'}
                      strokeWidth={isActive ? '2.5' : '1.1'}
                      strokeOpacity={!isFamilyMatch ? '0.28' : isActive ? '0.95' : '1'}
                    />
                  );
                })}

                {/* Dynamic Benchmark Heptagon (60% / 80% / 90%) */}
                {showBacTarget && (
                  <polygon
                    data-testid="radar-target-polygon"
                    points={dynamicTargetPolygon}
                    fill="none"
                    stroke={analytics.benchmark.strokeColorHex}
                    strokeWidth="1.9"
                    strokeDasharray="6 4"
                    opacity="0.92"
                    className="transition-all duration-200"
                  />
                )}

                {/* Baseline Polygon (Dashed Comparison) */}
                {showBaseline && (
                  <polygon
                    data-testid="radar-baseline-polygon"
                    points={spider.baselinePolygon}
                    fill="var(--radar-baseline-fill)"
                    stroke="var(--radar-baseline-stroke)"
                    strokeWidth="1.7"
                    strokeDasharray="4 3"
                  />
                )}

                {/* Current Proficiency Polygon */}
                <polygon
                  data-testid="radar-current-polygon"
                  points={spider.currentPolygon}
                  fill="url(#methodoRadarFill)"
                  stroke="var(--radar-stroke)"
                  strokeWidth="2.8"
                  strokeLinejoin="round"
                  className="transition-all duration-200"
                />

                {/* Numeric Scale Ticks cleanly positioned midway between top spokes */}
                {spider.ringTicks
                  .filter((tick) => !(showVertexValues && tick.level === 25))
                  .map((tick) => (
                    <text
                      key={`tick-${tick.level}`}
                      x={tick.x}
                      y={tick.y}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fill="var(--radar-tick-fill)"
                      className="radar-svg-text-halo text-[9.5px] font-extrabold tabular-nums"
                    >
                      {tick.level}%
                    </text>
                  ))}

                {/* Active Highlight Segment from Center to Current Vertex */}
                {activeAxis && (
                  <line
                    x1={spider.centerX}
                    y1={spider.centerY}
                    x2={activeAxis.currentX}
                    y2={activeAxis.currentY}
                    stroke={activeAxis.checklist.color_hex}
                    strokeWidth="3.2"
                    strokeLinecap="round"
                  />
                )}
              </g>

              {/* Interactive Axis Groups (Wedge Hit Sectors, Vertices, Value Readouts, and Action Verb Labels) */}
              {spider.axes.map((axis) => {
                const isActive = axis.checklist.id === activeSkillId;
                const isSelected = axis.checklist.id === selectedSkillId;
                const isFamilyMatch =
                  familyFilter === 'all' || axis.checklist.family === familyFilter;
                const verbProfile = SEVEN_BAC_ACTION_VERBS[axis.checklist.id];
                const axisLabelText =
                  labelMode === 'verbs'
                    ? verbProfile.verbLabelAr
                    : axis.checklist.short_ar;
                const labelOffsetX =
                  axis.textAnchor === 'start' ? 5 : axis.textAnchor === 'end' ? -5 : 0;
                const labelOffsetY =
                  axis.index === 0 ? -6 : axis.labelY > spider.centerY + 100 ? 6 : 0;

                return (
                  <g
                    key={axis.checklist.id}
                    role="button"
                    tabIndex={0}
                    data-testid={`radar-axis-${axis.checklist.id}`}
                    aria-label={`${verbProfile.verbLabelAr} (${axis.checklist.title_ar}): ${axis.currentScore}%`}
                    aria-pressed={isSelected}
                    opacity={isFamilyMatch ? 1 : 0.34}
                    className="cursor-pointer outline-none transition-opacity duration-150 focus-visible:opacity-100"
                    onMouseEnter={() => setHoveredSkillId(axis.checklist.id)}
                    onFocus={() => setHoveredSkillId(axis.checklist.id)}
                    onBlur={() => setHoveredSkillId(null)}
                    onClick={() => handleActivateSkill(axis.checklist.id)}
                    onKeyDown={(e) => handleAxisKeyDown(e, axis.checklist.id)}
                  >
                    {/* Pie-Wedge Interactive Hit Sector covering Spoke, Vertex & Label */}
                    <polygon points={axis.sectorPoints} fill="transparent" />

                    {/* Outer Halo when Active */}
                    {isActive && (
                      <circle
                        cx={axis.currentX}
                        cy={axis.currentY}
                        r="12"
                        fill={axis.checklist.color_hex}
                        fillOpacity="0.28"
                      />
                    )}

                    {/* Baseline Anchor Dot */}
                    {showBaseline && (
                      <circle
                        cx={axis.baselineX}
                        cy={axis.baselineY}
                        r="3"
                        fill="var(--radar-baseline-stroke)"
                        stroke="var(--radar-node-ring)"
                        strokeWidth="1"
                        opacity="0.9"
                      />
                    )}

                    {/* Current Vertex Node */}
                    <circle
                      cx={axis.currentX}
                      cy={axis.currentY}
                      r={isActive ? 6.8 : 4.9}
                      fill={axis.checklist.color_hex}
                      stroke="var(--radar-node-ring)"
                      strokeWidth={isActive ? 2.5 : 1.9}
                      className="transition-all duration-150"
                    />

                    {/* Vertex Numeric Readout */}
                    {showVertexValues && (
                      <text
                        x={axis.valueX}
                        y={axis.valueY}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        data-testid={`radar-value-${axis.checklist.id}`}
                        fill={
                          isActive
                            ? 'var(--radar-value-active)'
                            : 'var(--radar-value-fill)'
                        }
                        className="radar-svg-text-halo text-[10.5px] font-extrabold tabular-nums"
                      >
                        {axis.currentScore}%
                      </text>
                    )}

                    {/* Action Verb / Skill Axis Label */}
                    <text
                      x={axis.labelX + labelOffsetX}
                      y={axis.labelY + labelOffsetY}
                      textAnchor={axis.textAnchor}
                      dominantBaseline="middle"
                      fill={
                        isActive
                          ? 'var(--radar-label-active)'
                          : 'var(--radar-label-fill)'
                      }
                      className="radar-svg-text-halo text-[12px] font-extrabold transition-colors"
                    >
                      {axisLabelText}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Accessible 7 Action-Verb Quick Selector Strip */}
          <div
            role="group"
            aria-label="اختيار فعل أداء للمعاينة التفصيلية"
            className="mt-2 flex flex-wrap gap-1.5 border-t border-stone-100 pt-3 dark:border-slate-800"
          >
            {analytics.verbs.map((verb) => {
              const isSelected = selectedSkillId === verb.checklist.id;
              const isDimmed =
                familyFilter !== 'all' && verb.checklist.family !== familyFilter;
              return (
                <button
                  key={verb.checklist.id}
                  type="button"
                  data-testid={`radar-skill-btn-${verb.checklist.id}`}
                  aria-pressed={isSelected}
                  onMouseEnter={() => setHoveredSkillId(verb.checklist.id)}
                  onMouseLeave={() => setHoveredSkillId(null)}
                  onClick={() => handleActivateSkill(verb.checklist.id)}
                  className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-extrabold whitespace-nowrap transition-colors ${
                    isSelected
                      ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                      : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-stone-300 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                  } ${isDimmed && !isSelected ? 'opacity-45' : ''}`}
                >
                  <span>
                    {labelMode === 'verbs'
                      ? verb.verbProfile.verbLabelAr
                      : verb.checklist.short_ar}
                  </span>
                  <span
                    className={`tabular-nums ${
                      isSelected ? 'opacity-95' : 'text-stone-500 dark:text-slate-400'
                    }`}
                  >
                    {verb.current}%
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Interactive Action-Verb Diagnostic Inspector Panel */}
        <aside
          data-testid="radar-skill-inspector"
          aria-live="polite"
          className="radar-inspector-surface flex flex-col justify-between rounded-xl border border-stone-200 bg-stone-50/75 p-4 lg:col-span-5 dark:border-slate-700/80 dark:bg-slate-800/65"
        >
          <div className="space-y-3.5">
            {/* Verb Header & Quiet Typographic Metadata */}
            <div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-bold text-stone-500 dark:text-slate-400">
                <span>عائلة «{familyMeta?.label_ar ?? 'المنهجية'}»</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums text-stone-700 dark:text-slate-200">
                  وزن الباك {activeVerbDetail.verbProfile.examWeightPoints.toFixed(1)} ن
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  الأولوية #{activeVerbDetail.priorityRank}
                </span>
              </div>

              <h3
                data-testid="radar-inspector-title"
                className="mt-1 text-base font-extrabold text-stone-950 sm:text-lg dark:text-white"
              >
                {activeVerbDetail.verbProfile.verbTitleAr}
              </h3>
              <p className="mt-0.5 text-xs font-semibold text-stone-500 dark:text-slate-400">
                {activeVerbDetail.verbProfile.examScopeAr} · {activeVerbDetail.verbProfile.cognitiveLevelAr}
              </p>
            </div>

            {/* Score, Active Benchmark Progress & BAC Point Impact */}
            <div className="space-y-2 border-y border-stone-200/80 py-3 dark:border-slate-700/80">
              <div className="flex items-baseline justify-between gap-2">
                <div className="flex items-baseline gap-2">
                  <span
                    data-testid="radar-inspector-score"
                    className="text-3xl font-extrabold text-stone-950 tabular-nums dark:text-white"
                  >
                    {activeVerbDetail.current}%
                  </span>
                  <span
                    data-testid="radar-inspector-delta"
                    className={`text-xs font-extrabold tabular-nums ${
                      activeVerbDetail.delta > 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-stone-500 dark:text-slate-400'
                    }`}
                  >
                    {activeVerbDetail.delta > 0
                      ? `+${activeVerbDetail.delta}% منذ البداية`
                      : `البداية ${activeVerbDetail.baseline}%`}
                  </span>
                </div>

                <span
                  data-testid="radar-inspector-tier"
                  className={`inline-flex items-center gap-1 text-xs font-extrabold ${tierStyle.textClass}`}
                >
                  {activeVerbDetail.meetsBenchmark ? (
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {activeVerbDetail.meetsBenchmark
                      ? `بلغ ${analytics.benchmark.shortLabelAr}`
                      : activeInsight.tier.labelAr}
                  </span>
                </span>
              </div>

              {/* Meter Bar with Dynamic Benchmark Marker */}
              <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-stone-200 dark:bg-slate-700">
                <div
                  className={`h-full rounded-full transition-all duration-200 ${tierStyle.barClass}`}
                  style={{ width: `${activeVerbDetail.current}%` }}
                />
                <span
                  className="absolute inset-y-0 w-0.5 bg-stone-900/75 dark:bg-white/85"
                  style={{ insetInlineStart: `${analytics.benchmark.targetPct}%` }}
                  aria-hidden="true"
                />
              </div>

              <div className="space-y-1 text-xs font-bold tabular-nums">
                <p
                  data-testid="radar-inspector-gap"
                  className="text-stone-700 dark:text-slate-200"
                >
                  {activeVerbDetail.gapToBenchmark === 0
                    ? `تجاوزت ${analytics.benchmark.fullLabelAr} — تضمن حالياً ${activeVerbDetail.bacPointsEarned.toFixed(2)} من ${activeVerbDetail.verbProfile.examWeightPoints.toFixed(1)} ن.`
                    : `متبقّي ${activeVerbDetail.gapToBenchmark}% لبلوغ ${analytics.benchmark.shortLabelAr} · أثر الرفع: +${activeVerbDetail.bacPointsPotentialGain.toFixed(2)} ن في الباك.`}
                </p>
              </div>
            </div>

            {/* Trigger Verbs, Weighted Official Steps & Fatal Trap */}
            <div className="space-y-2.5 text-xs leading-relaxed">
              <div>
                <span className="font-extrabold text-stone-900 dark:text-white">
                  صيغ التعليمة في أوراق الباك:{' '}
                </span>
                <span className="font-semibold text-teal-800 dark:text-teal-300">
                  {activeVerbDetail.checklist.trigger_verbs.join(' · ')}
                </span>
              </div>

              <div>
                <span className="font-extrabold text-stone-900 dark:text-white">
                  توزيع تنقيط الخطوات ({activeVerbDetail.checklist.steps.length}):
                </span>
                <ul className="mt-1 space-y-1 text-stone-600 dark:text-slate-300">
                  {activeVerbDetail.checklist.steps.map((step) => (
                    <li
                      key={step.step_id}
                      className="flex items-baseline justify-between gap-2"
                    >
                      <span className="truncate">{step.label_ar}</span>
                      <span className="shrink-0 font-mono text-[11px] font-bold text-stone-500 tabular-nums dark:text-slate-400">
                        {Math.round(step.weight * 100)}%
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <span className="font-extrabold text-rose-700 dark:text-rose-400">
                  الفخّ القاتل:{' '}
                </span>
                <span className="text-stone-700 dark:text-slate-300">
                  {activeVerbDetail.checklist.fatal_trap_ar}
                </span>
              </div>

              <div>
                <span className="font-extrabold text-teal-800 dark:text-teal-300">
                  قاعدة كوتش سينا:{' '}
                </span>
                <span className="text-stone-700 dark:text-slate-300">
                  {activeVerbDetail.checklist.darija_tip_ar}
                </span>
              </div>
            </div>
          </div>

          {/* Action Footer */}
          <div className="mt-4 space-y-3 border-t border-stone-200/80 pt-3.5 dark:border-slate-700/80">
            <button
              type="button"
              data-testid="radar-inspector-train-btn"
              onClick={() => onStartTargetedChecklist(activeVerbDetail.checklist.id)}
              className="inline-flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-teal-700 px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
            >
              <Play className="h-3.5 w-3.5 shrink-0 fill-current" aria-hidden="true" />
              <span>درّب فعل «{activeVerbDetail.verbProfile.verbLabelAr}» الآن</span>
            </button>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-600 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <Award
                  className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                  aria-hidden="true"
                />
                <span>
                  الأقوى:{' '}
                  <strong className="text-stone-900 tabular-nums dark:text-white">
                    {SEVEN_BAC_ACTION_VERBS[strongest.checklist.id].verbLabelAr} ({strongest.current}%)
                  </strong>
                </span>
              </span>

              <button
                type="button"
                onClick={() => handleActivateSkill(analytics.topPriorityVerb.checklist.id)}
                className="inline-flex cursor-pointer items-center gap-1 font-extrabold text-teal-700 hover:underline dark:text-teal-400"
              >
                <span className="tabular-nums">
                  أولوية الباك: {analytics.topPriorityVerb.verbProfile.verbLabelAr} ({analytics.topPriorityVerb.current}%)
                </span>
                <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </button>
            </div>

            <p className="text-[11px] text-stone-500 tabular-nums dark:text-slate-400">
              {analytics.meetsBenchmarkCount} من {skillRows.length} أفعال أداء بلغت {analytics.benchmark.shortLabelAr}
            </p>
          </div>
        </aside>
      </div>
    </section>
  );
}
