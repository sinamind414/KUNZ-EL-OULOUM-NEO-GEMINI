// src/components/MethodoPerformanceDashboard.tsx
// "لوحة أداء المنهجية" — Displays average daily exercise completion speed
// compared to the ideal 3-minute (180s) BAC benchmark so students can calibrate their pace.

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Gauge,
  Play,
  Timer,
  Zap,
} from 'lucide-react';
import type { UserMethodoState } from '../lib/methodoEngine';
import {
  IDEAL_EXERCISE_DURATION_SEC,
  IDEAL_THREE_MIN_BREAKDOWN,
  OPTIMAL_PACE_MAX_SEC,
  OPTIMAL_PACE_MIN_SEC,
  PACE_GAUGE_MAX_SEC,
  formatDeltaFromIdealAr,
  formatDurationArabic,
  formatDurationClock,
  type PaceStatus,
  type TimedExercisePoint,
} from '../lib/methodoPerformanceAnalytics';
import { useMethodoPerformanceAnalyticsWorker } from '../hooks/useWorkerAnalytics';

interface MethodoPerformanceDashboardProps {
  methodoState: UserMethodoState;
  onStartDailyDrill?: () => void;
}

interface PaceTooltipProps {
  active?: boolean;
  payload?: Array<{ payload?: TimedExercisePoint }>;
}

function PaceChartTooltip({ active, payload }: PaceTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const pt = payload[0]?.payload;
  if (!pt) return null;

  return (
    <div
      dir="rtl"
      className="min-w-[180px] rounded-xl border border-stone-200 bg-white/95 px-3 py-2.5 text-right text-xs shadow-lg backdrop-blur-xs dark:border-slate-700 dark:bg-slate-900/95"
    >
      <div className="flex items-center justify-between gap-2 border-b border-stone-100 pb-1.5 dark:border-slate-800">
        <span className="font-extrabold text-stone-950 dark:text-white">
          {pt.labelAr}
        </span>
        <span className="text-[11px] font-semibold text-stone-500 dark:text-slate-400">
          {pt.shortDateAr}
        </span>
      </div>
      <div className="mt-2 space-y-1 tabular-nums">
        <div className="flex items-center justify-between gap-3">
          <span className="font-bold text-stone-600 dark:text-slate-300">مدة الإنجاز:</span>
          <span className="font-extrabold text-stone-950 dark:text-white">
            {formatDurationArabic(pt.durationSec)} ({formatDurationClock(pt.durationSec)})
          </span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="font-bold text-stone-600 dark:text-slate-300">المعدل المثالي:</span>
          <span className="font-extrabold text-teal-700 dark:text-teal-300">3د 00ث</span>
        </div>
        <div className="border-t border-stone-100 pt-1 text-[11px] font-bold text-stone-600 dark:border-slate-800 dark:text-slate-300">
          {formatDeltaFromIdealAr(pt.deltaFromIdealSec)}
        </div>
      </div>
    </div>
  );
}

function getStatusBadgeClasses(status: PaceStatus): string {
  if (status === 'optimal') {
    return 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-300';
  }
  if (status === 'fast') {
    return 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-300';
  }
  if (status === 'slow') {
    return 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/35 dark:bg-rose-500/15 dark:text-rose-300';
  }
  return 'border-stone-200 bg-stone-100 text-stone-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300';
}

function getBarColor(status: Exclude<PaceStatus, 'no_data'>, isDark: boolean): string {
  if (status === 'optimal') return isDark ? '#14b8a6' : '#0d9488';
  if (status === 'fast') return isDark ? '#fbbf24' : '#d97706';
  return isDark ? '#fb7185' : '#e11d48';
}

export function MethodoPerformanceDashboard({
  methodoState,
  onStartDailyDrill,
}: MethodoPerformanceDashboardProps) {
  const isDark = methodoState.theme === 'dark';

  const { data: analytics } = useMethodoPerformanceAnalyticsWorker(
    methodoState.radar_history,
  );

  if (!analytics) {
    return (
      <section
        aria-label="لوحة أداء المنهجية"
        data-testid="methodo-performance-dashboard"
        className="rounded-2xl border border-stone-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="h-5 w-44 animate-pulse rounded-lg bg-stone-200 dark:bg-slate-800" />
        <div className="mt-4 h-44 animate-pulse rounded-xl bg-stone-100 dark:bg-slate-800/60" />
      </section>
    );
  }

  const hasTimedData = analytics.averageDurationSec !== null;
  const optimalZoneStartPct = Math.round((OPTIMAL_PACE_MIN_SEC / PACE_GAUGE_MAX_SEC) * 100);
  const optimalZoneWidthPct = Math.round(
    ((OPTIMAL_PACE_MAX_SEC - OPTIMAL_PACE_MIN_SEC) / PACE_GAUGE_MAX_SEC) * 100,
  );
  const idealPinPct = Math.round((IDEAL_EXERCISE_DURATION_SEC / PACE_GAUGE_MAX_SEC) * 100);

  const gridStroke = isDark ? '#1e293b' : '#e7e5e4';
  const tickFill = isDark ? '#94a3b8' : '#78716c';
  const idealLineColor = isDark ? '#2dd4bf' : '#0f766e';

  const StatusIcon =
    analytics.coaching.status === 'optimal'
      ? CheckCircle2
      : analytics.coaching.status === 'fast'
        ? Zap
        : analytics.coaching.status === 'slow'
          ? AlertTriangle
          : Timer;

  return (
    <section
      aria-label="لوحة أداء المنهجية وسرعة إنجاز التمارين اليومية"
      data-testid="methodo-performance-dashboard"
      className="rounded-2xl border border-stone-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900"
    >
      {/* Header Row */}
      <div className="flex flex-col justify-between gap-2.5 sm:flex-row sm:items-start">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <Gauge className="h-4.5 w-4.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            <h2 className="text-base font-extrabold text-stone-950 dark:text-white">
              لوحة أداء المنهجية · سرعة إنجاز التمارين اليومية
            </h2>
          </div>
          <p className="text-xs font-medium text-stone-500 dark:text-slate-400">
            مقارنة متوسط زمن حلّك للتمارين اليومية بالمعيار المثالي للبكالوريا (3 دقائق) لضبط وتيرة
            عملك دون تسرّع أو إطالة
          </p>
        </div>

        <span
          data-testid="pace-status-badge"
          className={`inline-flex w-fit shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold ${getStatusBadgeClasses(analytics.coaching.status)}`}
        >
          <StatusIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{analytics.coaching.badgeAr}</span>
        </span>
      </div>

      {/* 3-Metric Pacing Summary Strip */}
      <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        {/* Card 1: Student's Average Speed */}
        <div className="rounded-xl border border-stone-200/80 bg-stone-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
          <div className="flex items-center justify-between text-[11px] font-bold text-stone-500 dark:text-slate-400">
            <span>متوسط سرعتك اليومية</span>
            <Clock className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span
              data-testid="pace-average-value"
              className="text-2xl font-extrabold text-stone-950 tabular-nums dark:text-white"
            >
              {analytics.averageDurationSec !== null
                ? formatDurationArabic(analytics.averageDurationSec)
                : '— : —'}
            </span>
            {analytics.averageDurationSec !== null && (
              <span
                dir="ltr"
                className="font-mono text-xs font-bold text-stone-500 tabular-nums dark:text-slate-400"
              >
                ({formatDurationClock(analytics.averageDurationSec)})
              </span>
            )}
          </div>
          <p
            data-testid="pace-delta-readout"
            className="mt-1 text-[11px] font-bold text-stone-600 tabular-nums dark:text-slate-300"
          >
            {formatDeltaFromIdealAr(analytics.deltaFromIdealSec)}
          </p>
        </div>

        {/* Card 2: Ideal 3-Minute Benchmark */}
        <div className="rounded-xl border border-teal-200/80 bg-teal-50/50 p-3.5 dark:border-teal-500/30 dark:bg-teal-950/25">
          <div className="flex items-center justify-between text-[11px] font-bold text-teal-800 dark:text-teal-300">
            <span>المعدل المثالي للبكالوريا</span>
            <Timer className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-teal-900 tabular-nums dark:text-teal-200">
              {analytics.idealDurationLabelAr}
            </span>
            <span className="text-xs font-bold text-teal-700/80 dark:text-teal-300/80">
              (النطاق الذهبي: 2د – 3د 20ث)
            </span>
          </div>
          <p className="mt-1 text-[11px] font-bold text-teal-800/85 tabular-nums dark:text-teal-300/85">
            {hasTimedData
              ? `${analytics.withinIdealPercent}% من تمارينك ضمن النطاق المثالي (${analytics.withinIdealCount}/${analytics.dailyTimedCount || analytics.totalTimedCount})`
              : 'الهدف: 40ث للصيد · 80ث للاستغلال · 60ث للربط'}
          </p>
        </div>

        {/* Card 3: Session Range / Consistency */}
        <div className="rounded-xl border border-stone-200/80 bg-stone-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
          <div className="flex items-center justify-between text-[11px] font-bold text-stone-500 dark:text-slate-400">
            <span>نطاق أزمنة الإنجاز</span>
            <Zap className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-stone-950 tabular-nums dark:text-white">
              {analytics.totalTimedCount}
            </span>
            <span className="text-xs font-bold text-stone-500 dark:text-slate-400">
              {analytics.totalTimedCount === 1 ? 'تمرين موقّت' : 'تمارين موقّتة'}
            </span>
          </div>
          <p className="mt-1 text-[11px] font-semibold text-stone-600 tabular-nums dark:text-slate-300">
            {analytics.fastestDurationSec !== null && analytics.slowestDurationSec !== null
              ? `الأسرع: ${formatDurationArabic(analytics.fastestDurationSec)} · الأبطأ: ${formatDurationArabic(analytics.slowestDurationSec)}`
              : 'يُسجَّل الزمن تلقائياً فور إتمام أي تمرين يومي'}
          </p>
        </div>
      </div>

      {/* Linear Pace Calibration Meter (0 min -> 3 min ideal -> 6 min) */}
      <div
        data-testid="pace-gauge-bar"
        className="mt-4 rounded-xl border border-stone-200/80 bg-stone-50/60 px-3.5 py-3 dark:border-slate-800 dark:bg-slate-950/50"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-stone-600 dark:text-slate-300">
          <span>مقياس ضبط الوتيرة (0د ← 6د)</span>
          <span className="text-teal-700 dark:text-teal-300">
            المنطقة المثالية: 2د 00ث – 3د 20ث
          </span>
        </div>

        <div dir="ltr" className="relative mt-3 mb-2 h-3.5 w-full rounded-full bg-stone-200/90 dark:bg-slate-800">
          {/* Optimal 2:00–3:20 band */}
          <div
            className="absolute inset-y-0 rounded-full bg-teal-500/30 dark:bg-teal-400/25"
            style={{
              left: `${optimalZoneStartPct}%`,
              width: `${optimalZoneWidthPct}%`,
            }}
            aria-hidden="true"
          />

          {/* Exact 3:00 (180s) Benchmark Line */}
          <div
            className="absolute -top-1 -bottom-1 w-0.5 rounded-full bg-teal-700 dark:bg-teal-300"
            style={{ left: `${idealPinPct}%` }}
            title="المعدل المثالي: 3 دقائق"
            aria-hidden="true"
          />

          {/* Student Average Speed Pin */}
          {hasTimedData && (
            <div
              data-testid="pace-gauge-marker"
              className={`absolute top-1/2 h-4.5 w-4.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-sm transition-all duration-300 dark:border-slate-900 ${
                analytics.coaching.status === 'optimal'
                  ? 'bg-emerald-600 dark:bg-emerald-400'
                  : analytics.coaching.status === 'fast'
                    ? 'bg-amber-500 dark:bg-amber-400'
                    : 'bg-rose-600 dark:bg-rose-400'
              }`}
              style={{ left: `${analytics.gaugePercent}%` }}
              title={`متوسطك الحالي: ${formatDurationArabic(analytics.averageDurationSec!)}`}
            />
          )}
        </div>

        <div
          dir="ltr"
          className="flex items-center justify-between text-[10px] font-bold text-stone-500 tabular-nums dark:text-slate-400"
        >
          <span>0:00 (سريع)</span>
          <span>1:30</span>
          <span className="font-extrabold text-teal-700 dark:text-teal-300">
            3:00 المثالي
          </span>
          <span>4:30</span>
          <span>6:00+ (بطيء)</span>
        </div>
      </div>

      {/* Main Visualization: Recharts Speed Comparison vs 3-Minute Reference Line OR 3-Minute Breakdown Empty State */}
      {hasTimedData ? (
        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-extrabold text-stone-800 dark:text-slate-200">
              زمن آخر {analytics.recentSessions.length} تمارين مقابل حد الـ 3 دقائق (بالدقائق)
            </span>
            <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold">
              <span className="inline-flex items-center gap-1.5 text-stone-600 dark:text-slate-300">
                <span className="h-2.5 w-2.5 rounded-xs bg-teal-600 dark:bg-teal-400" />
                <span>مثالي (2–3.3د)</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-stone-600 dark:text-slate-300">
                <span className="h-2.5 w-2.5 rounded-xs bg-amber-500" />
                <span>سريع (&lt;2د)</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-stone-600 dark:text-slate-300">
                <span className="h-2.5 w-2.5 rounded-xs bg-rose-600 dark:bg-rose-400" />
                <span>بطيء (&gt;3.3د)</span>
              </span>
            </div>
          </div>

          <div
            dir="ltr"
            data-testid="pace-chart-container"
            className="h-56 w-full rounded-xl border border-stone-100 bg-stone-50/40 px-2 pt-3 pb-1 dark:border-slate-800/80 dark:bg-slate-950/35"
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={analytics.recentSessions}
                margin={{ top: 14, right: 16, left: -12, bottom: 4 }}
              >
                <CartesianGrid stroke={gridStroke} strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="shortLabelAr"
                  tick={{ fill: tickFill, fontSize: 11, fontWeight: 700 }}
                  axisLine={{ stroke: gridStroke }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, analytics.chartMaxMinutes]}
                  tick={{ fill: tickFill, fontSize: 11, fontWeight: 600 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => `${v}د`}
                />
                <Tooltip
                  content={<PaceChartTooltip />}
                  cursor={{
                    fill: isDark ? 'rgba(148, 163, 184, 0.08)' : 'rgba(120, 113, 108, 0.08)',
                  }}
                />
                <ReferenceLine
                  y={IDEAL_EXERCISE_DURATION_SEC / 60}
                  stroke={idealLineColor}
                  strokeWidth={2}
                  strokeDasharray="5 4"
                  label={{
                    value: 'المثالي 3د',
                    position: 'insideBottomRight',
                    fill: idealLineColor,
                    fontSize: 11,
                    fontWeight: 800,
                    dy: -2,
                  }}
                />
                <Bar
                  dataKey="durationMin"
                  name="مدة التمرين (د)"
                  radius={[7, 7, 0, 0]}
                  maxBarSize={36}
                >
                  {analytics.recentSessions.map((entry) => (
                    <Cell
                      key={entry.id}
                      fill={getBarColor(entry.status, isDark)}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      ) : (
        <div
          data-testid="pace-empty-state"
          className="mt-4 rounded-xl border border-dashed border-stone-300 bg-stone-50/70 p-4 dark:border-slate-700 dark:bg-slate-950/50"
        >
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="space-y-1">
              <p className="text-sm font-extrabold text-stone-900 dark:text-white">
                توزيع الدقائق الثلاث المثالية في التمرين اليومي
              </p>
              <p className="text-xs leading-relaxed text-stone-600 dark:text-slate-300">
                لم تسجّل بعد أي تمرين موقّت. ابدأ تمرين اليوم (3 دقائق) الآن وسنقيس سرعتك تلقائياً
                مقارنةً بهذا التوزيع النموذجي:
              </p>
            </div>
            {onStartDailyDrill && (
              <button
                type="button"
                data-testid="pace-empty-cta-btn"
                onClick={onStartDailyDrill}
                className="inline-flex min-h-[38px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
              >
                <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                <span>ابدأ تمرين 3 دقائق الآن</span>
              </button>
            )}
          </div>

          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
            {IDEAL_THREE_MIN_BREAKDOWN.map((slot) => (
              <div
                key={slot.id}
                className="rounded-xl border border-stone-200 bg-white px-3 py-2.5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-stone-900 dark:text-white">
                    {slot.stepAr}
                  </span>
                  <span className="rounded-md bg-teal-50 px-2 py-0.5 text-[11px] font-extrabold text-teal-800 tabular-nums dark:bg-teal-500/15 dark:text-teal-300">
                    {slot.labelAr}
                  </span>
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-stone-500 dark:text-slate-400">
                  {slot.detailAr}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Actionable Pacing Coaching Note */}
      <div
        data-testid="pace-coaching-note"
        className="mt-4 flex flex-col justify-between gap-2.5 rounded-xl border border-stone-200/80 bg-stone-50/70 px-3.5 py-3 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-950/60"
      >
        <div className="min-w-0 space-y-0.5">
          <p className="text-xs font-extrabold text-stone-900 dark:text-white">
            {analytics.coaching.headlineAr}
          </p>
          <p className="text-xs leading-relaxed text-stone-600 dark:text-slate-300">
            {analytics.coaching.adviceAr}
          </p>
        </div>

        {hasTimedData && onStartDailyDrill && (
          <button
            type="button"
            data-testid="pace-practice-btn"
            onClick={onStartDailyDrill}
            className="inline-flex min-h-[36px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-teal-600/35 bg-teal-50 px-3.5 py-1.5 text-xs font-extrabold text-teal-900 transition-colors hover:bg-teal-100 dark:border-teal-400/35 dark:bg-teal-500/15 dark:text-teal-200 dark:hover:bg-teal-500/25"
          >
            <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            <span>درّب وتيرتك الآن</span>
          </button>
        )}
      </div>
    </section>
  );
}
