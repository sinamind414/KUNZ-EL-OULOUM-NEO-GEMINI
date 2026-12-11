// src/components/InstructionDecompositionChartCard.tsx
// Visual analytics component inside TakadoumiView showing longitudinal progression
// in BAC instruction decomposition across 3 pillars from ManhadjiyaView sessions:
//   1. تحليل الأفعال (verbAnalysis)
//   2. استخراج المعطيات (dataExtraction)
//   3. الربط (synthesisLinking)

import { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  GitMerge,
  Play,
  Scissors,
  TrendingDown,
  TrendingUp,
  Minus,
} from 'lucide-react';
import type { ChecklistId, RadarHistoryEntry } from '../lib/methodoEngine';
import { BAC_MASTERY_TARGET, type StatsTimeRange } from '../lib/radarStats';
import {
  DECOMPOSITION_PILLARS,
  buildDecompositionAnalytics,
  type DecompositionChartPoint,
  type DecompositionPillarId,
  type ManhadjiyaDecompositionSession,
} from '../lib/instructionDecompositionAnalytics';

interface InstructionDecompositionChartCardProps {
  radarHistory: readonly RadarHistoryEntry[];
  recordedSessions: readonly ManhadjiyaDecompositionSession[];
  timeRange: StatsTimeRange;
  isDark: boolean;
  onStartTargetedChecklist: (checklistId: ChecklistId) => void;
  onOpenManhadjiya?: () => void;
}

type PillarFilter = 'all' | DecompositionPillarId;

interface ChartTooltipProps {
  active?: boolean;
  payload?: Array<{ payload?: DecompositionChartPoint }>;
}

function DecompositionTooltip({ active, payload }: ChartTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const pt = payload[0]?.payload;
  if (!pt) return null;

  return (
    <div
      dir="rtl"
      className="min-w-[200px] rounded-xl border border-stone-200 bg-white/95 px-3.5 py-2.5 text-right text-xs shadow-lg backdrop-blur-xs dark:border-slate-700 dark:bg-slate-900/95"
    >
      <div className="border-b border-stone-100 pb-1.5 dark:border-slate-800">
        <div className="font-extrabold text-stone-950 dark:text-white">
          {pt.labelAr}
        </div>
        <div className="mt-0.5 text-[11px] font-semibold text-stone-500 dark:text-slate-400">
          {pt.shortDateAr}
          {pt.actionVerbAr ? ` · الفعل: «${pt.actionVerbAr}»` : ''}
        </div>
      </div>

      <div className="mt-2 space-y-1.5 tabular-nums">
        {DECOMPOSITION_PILLARS.map((pillar) => (
          <div
            key={pillar.id}
            className="flex items-center justify-between gap-4"
          >
            <span className="inline-flex items-center gap-1.5 font-bold text-stone-700 dark:text-slate-300">
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: pillar.colorHex }}
                aria-hidden="true"
              />
              <span>{pillar.labelAr}</span>
            </span>
            <span className="font-extrabold text-stone-950 dark:text-white">
              {pt[pillar.id]}%
            </span>
          </div>
        ))}
        <div className="flex items-center justify-between gap-4 border-t border-stone-100 pt-1.5 font-extrabold text-teal-700 dark:border-slate-800 dark:text-teal-300">
          <span>المتوسط العام للتفكيك</span>
          <span>{pt.composite}%</span>
        </div>
      </div>
    </div>
  );
}

export function InstructionDecompositionChartCard({
  radarHistory,
  recordedSessions,
  timeRange,
  isDark,
  onStartTargetedChecklist,
  onOpenManhadjiya,
}: InstructionDecompositionChartCardProps) {
  const [pillarFilter, setPillarFilter] = useState<PillarFilter>('all');

  const report = useMemo(
    () => buildDecompositionAnalytics(radarHistory, recordedSessions, timeRange),
    [radarHistory, recordedSessions, timeRange],
  );

  const visiblePillars = useMemo(
    () =>
      pillarFilter === 'all'
        ? DECOMPOSITION_PILLARS
        : DECOMPOSITION_PILLARS.filter((p) => p.id === pillarFilter),
    [pillarFilter],
  );

  const gridStroke = isDark ? '#1e293b' : '#e7e5e4';
  const tickFill = isDark ? '#94a3b8' : '#78716c';
  const targetLineStroke = isDark ? '#2dd4bf' : '#0f766e';

  return (
    <section
      data-night-owl-card="true"
      data-testid="instruction-decomposition-chart-card"
      aria-label="تطور القدرة على تفكيك التعليمات في جلسات المنهجية"
      className="rounded-2xl border border-stone-200 bg-white p-4 sm:p-5 dark:border-slate-700/80 dark:bg-slate-900"
    >
      {/* Header + Interactive Pillar Filter */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2">
            <Scissors
              className="h-4.5 w-4.5 shrink-0 text-amber-600 dark:text-amber-400"
              aria-hidden="true"
            />
            <h2 className="text-base font-extrabold text-stone-950 dark:text-white">
              تطور القدرة على تفكيك التعليمات
            </h2>
          </div>
          <p className="text-xs font-medium text-stone-500 tabular-nums dark:text-slate-400">
            تحليل الأفعال · استخراج المعطيات · الربط{' · '}
            <span
              data-testid="decomposition-sessions-count"
              className="font-bold text-stone-700 dark:text-slate-200"
            >
              {report.totalSessions} جلسة منهجية
            </span>
            {' · '}
            <span className="font-bold text-teal-700 dark:text-teal-300">
              المتوسط {report.latestComposite}%
              {report.overallDelta > 0 ? ` (+${report.overallDelta}%)` : ''}
            </span>
          </p>
        </div>

        {/* Interactive Segmented Pillar Filter */}
        <div
          role="group"
          aria-label="تصفية محاور تفكيك التعليمات"
          className="flex flex-wrap items-center gap-1 rounded-xl border border-stone-200 bg-stone-50 p-1 dark:border-slate-700 dark:bg-slate-800/80"
        >
          <button
            type="button"
            aria-pressed={pillarFilter === 'all'}
            data-testid="decomp-filter-all"
            onClick={() => setPillarFilter('all')}
            className={`min-h-[32px] cursor-pointer rounded-lg px-2.5 py-1 text-xs font-extrabold whitespace-nowrap transition-colors ${
              pillarFilter === 'all'
                ? 'bg-stone-900 text-white dark:bg-teal-500 dark:text-slate-950'
                : 'text-stone-600 hover:text-stone-950 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            الكل
          </button>
          {DECOMPOSITION_PILLARS.map((pillar) => {
            const active = pillarFilter === pillar.id;
            return (
              <button
                key={pillar.id}
                type="button"
                aria-pressed={active}
                data-testid={`decomp-filter-${pillar.id}`}
                onClick={() => setPillarFilter(pillar.id)}
                className={`inline-flex min-h-[32px] cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-extrabold whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-stone-900 text-white dark:bg-teal-500 dark:text-slate-950'
                    : 'text-stone-600 hover:text-stone-950 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{
                    backgroundColor: isDark
                      ? pillar.darkColorHex
                      : pillar.colorHex,
                  }}
                  aria-hidden="true"
                />
                <span>{pillar.labelAr}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3-Pillar Progress Summary Strip (Clean Hairline Divided Grid) */}
      <div
        data-testid="decomposition-pillars-summary"
        className="mt-4 grid grid-cols-1 divide-y divide-stone-200/80 overflow-hidden rounded-xl border border-stone-200/80 bg-[#FAFAF9] sm:grid-cols-3 sm:divide-x sm:divide-y-0 sm:divide-x-reverse dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950/60"
      >
        {report.pillars.map((pillar) => {
          const isFocused = pillarFilter === pillar.meta.id;
          const color = isDark
            ? pillar.meta.darkColorHex
            : pillar.meta.colorHex;
          const TrendIcon =
            pillar.trend === 'up'
              ? TrendingUp
              : pillar.trend === 'down'
                ? TrendingDown
                : Minus;

          return (
            <div
              key={pillar.meta.id}
              data-testid={`decomp-pillar-summary-${pillar.meta.id}`}
              className={`p-3.5 transition-colors ${
                isFocused
                  ? 'bg-teal-50/50 dark:bg-teal-950/25'
                  : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs font-extrabold text-stone-700 dark:text-slate-200">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: color }}
                    aria-hidden="true"
                  />
                  <span>{pillar.meta.labelAr}</span>
                </span>
                <span
                  className={`inline-flex items-center gap-0.5 text-[11px] font-extrabold tabular-nums ${
                    pillar.delta > 0
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : pillar.delta < 0
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-stone-500 dark:text-slate-400'
                  }`}
                >
                  <TrendIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>
                    {pillar.delta > 0
                      ? `+${pillar.delta}%`
                      : pillar.delta < 0
                        ? `${pillar.delta}%`
                        : 'ثابت'}
                  </span>
                </span>
              </div>

              <div className="mt-1.5 flex items-baseline gap-2 tabular-nums">
                <span
                  data-testid={`decomp-score-${pillar.meta.id}`}
                  className="text-xl font-extrabold text-stone-950 dark:text-white"
                >
                  {pillar.current}%
                </span>
                <span className="text-[11px] font-semibold text-stone-500 dark:text-slate-400">
                  أعلى مستوى {pillar.peak}%
                </span>
              </div>
              <p className="mt-1 line-clamp-1 text-[11px] text-stone-500 dark:text-slate-400">
                {pillar.meta.descriptionAr}
              </p>
            </div>
          );
        })}
      </div>

      {/* Multi-Line Evolution Chart (Recharts) */}
      <div
        dir="ltr"
        data-testid="decomposition-evolution-chart"
        className="mt-4 h-60 w-full min-w-0 sm:h-64"
      >
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={report.points}
            margin={{ top: 18, right: 26, left: 4, bottom: 8 }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              stroke={gridStroke}
              vertical={false}
            />
            <XAxis
              dataKey="shortDateAr"
              padding={{ left: 16, right: 20 }}
              tick={{ fill: tickFill, fontSize: 11, fontWeight: 700 }}
              tickLine={false}
              axisLine={{ stroke: gridStroke }}
              minTickGap={18}
            />
            <YAxis
              domain={[0, 100]}
              ticks={[0, 25, 50, 75, 100]}
              tickFormatter={(v: number) => `${v}%`}
              tick={{ fill: tickFill, fontSize: 11, fontWeight: 700 }}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip content={<DecompositionTooltip />} />
            <ReferenceLine
              y={BAC_MASTERY_TARGET}
              stroke={targetLineStroke}
              strokeDasharray="5 4"
              strokeWidth={1.5}
              label={{
                value: `هدف الباك (${BAC_MASTERY_TARGET}%)`,
                position: 'insideTopLeft',
                fill: targetLineStroke,
                fontSize: 10,
                fontWeight: 800,
              }}
            />
            {visiblePillars.map((pillar) => {
              const stroke = isDark ? pillar.darkColorHex : pillar.colorHex;
              return (
                <Line
                  key={pillar.id}
                  type="monotone"
                  dataKey={pillar.id}
                  name={pillar.labelAr}
                  stroke={stroke}
                  strokeWidth={pillarFilter === pillar.id ? 3.2 : 2.5}
                  dot={{
                    r: report.points.length <= 1 ? 6 : 4,
                    fill: isDark ? '#0f172a' : '#ffffff',
                    stroke,
                    strokeWidth: 2.2,
                  }}
                  activeDot={{
                    r: 6,
                    fill: stroke,
                    stroke: isDark ? '#0f172a' : '#ffffff',
                    strokeWidth: 2,
                  }}
                  isAnimationActive={false}
                />
              );
            })}
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Actionable Footer Guidance */}
      <div className="mt-3 flex flex-col gap-3 border-t border-stone-100 pt-3 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
        {report.totalSessions === 0 ? (
          <>
            <p className="text-xs leading-relaxed text-stone-600 dark:text-slate-300">
              يُعرض حالياً مستوى البداية لكل محور. أنجز جلسة تقييم أو تدريب في{' '}
              <strong className="font-extrabold text-stone-900 dark:text-white">
                فضاء المنهجية
              </strong>{' '}
              ليرسم المنحنى تطورك تلقائياً في تحليل الأفعال واستخراج المعطيات والربط.
            </p>
            {onOpenManhadjiya ? (
              <button
                type="button"
                data-testid="decomp-open-manhadjiya-btn"
                onClick={onOpenManhadjiya}
                className="inline-flex min-h-[38px] shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-teal-700 px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
              >
                <GitMerge className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>افتح جلسة تفكيك في المنهجية</span>
              </button>
            ) : null}
          </>
        ) : (
          <>
            <p className="text-xs text-stone-600 tabular-nums dark:text-slate-300">
              أقوى محور:{' '}
              <strong className="font-extrabold text-emerald-700 dark:text-emerald-400">
                {report.strongestPillar.meta.labelAr} ({report.strongestPillar.current}%)
              </strong>
              {' · '}
              أولوية التحسين:{' '}
              <strong className="font-extrabold text-amber-700 dark:text-amber-400">
                {report.weakestPillar.meta.labelAr} ({report.weakestPillar.current}%)
              </strong>
            </p>
            <button
              type="button"
              data-testid="decomp-train-weakest-btn"
              onClick={() =>
                onStartTargetedChecklist(
                  report.weakestPillar.meta.recommendedChecklistId,
                )
              }
              className="inline-flex min-h-[36px] shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-teal-600/30 bg-teal-50 px-3.5 py-1.5 text-xs font-extrabold text-teal-900 transition-colors hover:bg-teal-100 dark:border-teal-400/30 dark:bg-teal-500/15 dark:text-teal-200 dark:hover:bg-teal-500/25"
            >
              <Play className="h-3.5 w-3.5 shrink-0 fill-current" aria-hidden="true" />
              <span>درّب محور «{report.weakestPillar.meta.shortAr}» الآن</span>
            </button>
          </>
        )}
      </div>
    </section>
  );
}
