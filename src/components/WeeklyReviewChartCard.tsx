// src/components/WeeklyReviewChartCard.tsx
// 7-day review analytics card for TakadoumiView using Recharts:
// compares completed units vs. active study days across the last 7 days.

import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BookCheck, CalendarCheck2, Flame } from 'lucide-react';
import type { CurriculumProgress } from '../lib/curriculumEngine';
import type { LessonSm2Store } from '../lib/lessonSm2Schedule';
import type { UserMethodoState } from '../lib/methodoEngine';
import type { ProgramChapterId } from '../data/nationalProgramData';
import type { DailyReviewPoint } from '../lib/weeklyReviewAnalytics';
import { useWeeklyReviewAnalyticsWorker } from '../hooks/useWorkerAnalytics';

interface WeeklyReviewChartCardProps {
  methodoState: UserMethodoState;
  curriculumProgress: CurriculumProgress;
  lessonSm2Store?: LessonSm2Store;
  extraReviewedChapters?: ProgramChapterId[];
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload?: DailyReviewPoint;
  }>;
}

function WeeklyReviewTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const pt = payload[0]?.payload;
  if (!pt) return null;

  return (
    <div
      dir="rtl"
      className="min-w-[170px] rounded-xl border border-stone-200 bg-white/95 px-3 py-2.5 text-right text-xs shadow-lg backdrop-blur-xs dark:border-slate-700 dark:bg-slate-900/95"
    >
      <div className="flex items-center justify-between gap-2 border-b border-stone-100 pb-1.5 dark:border-slate-800">
        <span className="font-extrabold text-stone-950 dark:text-white">
          {pt.dayLabelAr}
        </span>
        <span
          dir="ltr"
          className="font-mono text-[11px] font-bold text-stone-500 tabular-nums dark:text-slate-400"
        >
          {pt.shortDateLabel}
        </span>
      </div>

      <div className="mt-2 space-y-1.5 tabular-nums">
        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 font-bold text-stone-600 dark:text-slate-300">
            <span className="h-2 w-2 rounded-xs bg-teal-600 dark:bg-teal-400" />
            <span>الوحدات المكتملة</span>
          </span>
          <span className="font-extrabold text-teal-700 dark:text-teal-300">
            {pt.completedUnits}
            {pt.unitsOnDay > 0 ? ` (+${pt.unitsOnDay})` : ''}
          </span>
        </div>

        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 font-bold text-stone-600 dark:text-slate-300">
            <span className="h-2 w-2 rounded-full bg-amber-500" />
            <span>الأيام النشطة</span>
          </span>
          <span className="font-extrabold text-amber-700 dark:text-amber-300">
            {pt.activeDays} / 7
          </span>
        </div>

        <div className="border-t border-stone-100 pt-1 text-[11px] font-semibold text-stone-500 dark:border-slate-800 dark:text-slate-400">
          {pt.isActiveDay
            ? `يوم نشط ✓ · ${pt.sessionsCount} نشاط مراجعة`
            : 'بدون مراجعة مسجّلة في هذا اليوم'}
        </div>
      </div>
    </div>
  );
}

export function WeeklyReviewChartCard({
  methodoState,
  curriculumProgress,
  lessonSm2Store,
  extraReviewedChapters,
}: WeeklyReviewChartCardProps) {
  const isDark = methodoState.theme === 'dark';

  const { data: analytics } = useWeeklyReviewAnalyticsWorker({
    methodoState,
    curriculumProgress,
    lessonSm2Store,
    extraReviewedChapters,
  });

  if (!analytics) {
    return (
      <section
        aria-label="تحليل المراجعة خلال آخر 7 أيام"
        data-testid="weekly-review-chart-card"
        className="rounded-2xl border border-stone-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="h-5 w-48 animate-pulse rounded-lg bg-stone-200 dark:bg-slate-800" />
        <div className="mt-4 h-52 animate-pulse rounded-xl bg-stone-100 dark:bg-slate-800/60" />
      </section>
    );
  }

  const { days, summary, maxAxisValue } = analytics;

  const gridStroke = isDark ? '#1e293b' : '#e7e5e4';
  const tickFill = isDark ? '#94a3b8' : '#78716c';
  const barFill = isDark ? '#14b8a6' : '#0d9488';
  const lineStroke = isDark ? '#fbbf24' : '#d97706';

  return (
    <section
      aria-label="تحليل المراجعة خلال آخر 7 أيام"
      data-testid="weekly-review-chart-card"
      className="rounded-2xl border border-stone-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900"
    >
      {/* Header + Legend */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div className="space-y-0.5">
          <h2 className="text-base font-extrabold text-stone-950 dark:text-white">
            تحليل آخر 7 أيام · الوحدات المكتملة مقابل الأيام النشطة
          </h2>
          <p className="text-xs font-medium text-stone-500 dark:text-slate-400">
            مقارنة يومية بين عدد الوحدات المراجعة/المكتملة وتراكم أيامك النشطة خلال الأسبوع الأخير
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs font-bold">
          <span className="inline-flex items-center gap-1.5 text-stone-700 dark:text-slate-200">
            <span
              className="h-2.5 w-2.5 rounded-xs"
              style={{ backgroundColor: barFill }}
              aria-hidden="true"
            />
            <span>الوحدات المكتملة</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-stone-700 dark:text-slate-200">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: lineStroke }}
              aria-hidden="true"
            />
            <span>الأيام النشطة</span>
          </span>
        </div>
      </div>

      {/* 3 Compact Summary Metrics */}
      <div className="mt-4 grid grid-cols-3 gap-2.5">
        <div className="rounded-xl border border-stone-200/80 bg-stone-50/70 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-950/60">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-stone-500 dark:text-slate-400">
            <BookCheck className="h-3.5 w-3.5 shrink-0 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            <span className="truncate">الوحدات (7 أيام)</span>
          </div>
          <div
            data-testid="weekly-completed-units-count"
            className="mt-1 text-lg font-extrabold text-stone-950 tabular-nums sm:text-xl dark:text-white"
          >
            {summary.completedUnitsIn7Days}
            <span className="mr-1 text-[11px] font-bold text-stone-500 dark:text-slate-400">
              وحدة
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-stone-200/80 bg-stone-50/70 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-950/60">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-stone-500 dark:text-slate-400">
            <CalendarCheck2 className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <span className="truncate">الأيام النشطة</span>
          </div>
          <div
            data-testid="weekly-active-days-count"
            className="mt-1 text-lg font-extrabold text-stone-950 tabular-nums sm:text-xl dark:text-white"
          >
            {summary.activeDaysCount}
            <span className="mr-1 text-[11px] font-bold text-stone-500 dark:text-slate-400">
              / 7 أيام
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-stone-200/80 bg-stone-50/70 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-950/60">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-stone-500 dark:text-slate-400">
            <Flame className="h-3.5 w-3.5 shrink-0 text-orange-500 dark:text-orange-400" aria-hidden="true" />
            <span className="truncate">انتظام الأسبوع</span>
          </div>
          <div
            data-testid="weekly-consistency-pct"
            className="mt-1 text-lg font-extrabold text-stone-950 tabular-nums sm:text-xl dark:text-white"
          >
            {summary.consistencyPct}%
          </div>
        </div>
      </div>

      {/* Recharts Composed Chart (Completed Units Bars vs Active Days Line) */}
      <div
        dir="ltr"
        data-testid="weekly-recharts-container"
        className="mt-4 h-[230px] w-full"
      >
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={days}
            margin={{ top: 10, right: 12, left: -16, bottom: 2 }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              vertical={false}
              stroke={gridStroke}
            />
            <XAxis
              dataKey="dayLabelAr"
              tick={{ fill: tickFill, fontSize: 11, fontWeight: 700 }}
              axisLine={{ stroke: gridStroke }}
              tickLine={false}
            />
            <YAxis
              allowDecimals={false}
              domain={[0, maxAxisValue]}
              tick={{ fill: tickFill, fontSize: 11, fontWeight: 700 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              content={<WeeklyReviewTooltip />}
              cursor={{
                fill: isDark ? 'rgba(148, 163, 184, 0.08)' : 'rgba(120, 113, 108, 0.08)',
              }}
            />
            <Bar
              dataKey="completedUnits"
              name="الوحدات المكتملة"
              fill={barFill}
              radius={[6, 6, 0, 0]}
              barSize={26}
            />
            <Line
              type="monotone"
              dataKey="activeDays"
              name="الأيام النشطة"
              stroke={lineStroke}
              strokeWidth={2.75}
              dot={{
                r: 4,
                fill: isDark ? '#0f172a' : '#ffffff',
                stroke: lineStroke,
                strokeWidth: 2.25,
              }}
              activeDot={{
                r: 6,
                fill: lineStroke,
                stroke: isDark ? '#0f172a' : '#ffffff',
                strokeWidth: 2,
              }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* 7-Day Activity Strip + Diagnostic Insight */}
      <div className="mt-3 flex flex-col gap-3 border-t border-stone-100 pt-3 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
        <p
          data-testid="weekly-review-insight"
          className="text-xs font-semibold leading-relaxed text-stone-600 dark:text-slate-300"
        >
          {summary.insightAr}
        </p>

        <div
          aria-label="حالة النشاط اليومي لآخر 7 أيام"
          className="flex shrink-0 items-center gap-1.5"
        >
          {days.map((d) => (
            <div
              key={d.dateIso}
              title={`${d.dayLabelAr} (${d.shortDateLabel}): ${
                d.isActiveDay ? 'نشط' : 'غير نشط'
              } · ${d.unitsOnDay} وحدة`}
              className="flex flex-col items-center gap-1"
            >
              <span
                className={`h-2.5 w-2.5 rounded-full transition-colors ${
                  d.isActiveDay
                    ? 'bg-teal-600 dark:bg-teal-400'
                    : 'bg-stone-200 dark:bg-slate-700'
                }`}
              />
              <span className="text-[10px] font-bold text-stone-400 tabular-nums dark:text-slate-500">
                {d.shortDateLabel.slice(0, 2)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
