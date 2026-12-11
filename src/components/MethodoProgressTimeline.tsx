// src/components/MethodoProgressTimeline.tsx
// Visual "مخطط التقدّم المنهجي" (Methodological Progress Timeline) for ManhadjiyaView.
// Displays completed scientific exercise stages (تفكيك -> تحليل -> تفسير -> استنتاج)
// as luminous connected nodes along a horizontal RTL timeline rail.

import { useState } from 'react';
import { AlertTriangle, Check, Compass } from 'lucide-react';
import type {
  MethodoTimelineSnapshot,
  MethodoTimelineStage,
  MethodoTimelineStageId,
} from '../lib/methodoProgressTimeline';

interface MethodoProgressTimelineProps {
  snapshot: MethodoTimelineSnapshot;
  /** Optional click handler when student taps a node (e.g. jump to tool or open decompose mode) */
  onSelectStage?: (stageId: MethodoTimelineStageId) => void;
  /** Compact variant when mounted directly above an active analysis workspace */
  compact?: boolean;
  testId?: string;
}

export function MethodoProgressTimeline({
  snapshot,
  onSelectStage,
  compact = false,
  testId = 'manhadjiya-progress-timeline',
}: MethodoProgressTimelineProps) {
  const [focusedStageId, setFocusedStageId] =
    useState<MethodoTimelineStageId | null>(null);

  const inspectedStage: MethodoTimelineStage | null = focusedStageId
    ? snapshot.stages.find((s) => s.id === focusedStageId) ?? null
    : null;

  return (
    <section
      dir="rtl"
      data-testid={testId}
      data-completed-count={snapshot.completedCount}
      data-has-warning={String(snapshot.hasSequenceWarning)}
      aria-label="مخطط التقدّم المنهجي"
      className={`rounded-2xl border bg-white transition-colors dark:bg-slate-900 ${
        snapshot.hasSequenceWarning
          ? 'border-amber-300/90 dark:border-amber-500/45'
          : snapshot.completedCount === 4
            ? 'border-emerald-300/90 dark:border-emerald-500/45'
            : 'border-stone-200/90 dark:border-slate-800'
      } ${compact ? 'px-3 py-2.5 sm:px-4 sm:py-3' : 'p-3.5 sm:p-4'}`}
    >
      {/* Top Row: Clean Title + Unboxed Tabular Progress Counter */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
              snapshot.hasSequenceWarning
                ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                : snapshot.completedCount === 4
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                  : 'bg-teal-100 text-teal-800 dark:bg-teal-500/20 dark:text-teal-300'
            }`}
          >
            <Compass className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-xs font-extrabold text-stone-950 sm:text-sm dark:text-white">
              مخطط التقدّم المنهجي
            </h2>
            {!compact && (
              <p className="truncate text-[11px] font-semibold text-stone-500 dark:text-slate-400">
                {snapshot.summaryAr}
              </p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 text-[11px] font-extrabold tabular-nums">
          <span
            data-testid={`${testId}-counter`}
            className={
              snapshot.completedCount === 4
                ? 'text-emerald-700 dark:text-emerald-300'
                : snapshot.hasSequenceWarning
                  ? 'text-amber-700 dark:text-amber-300'
                  : 'text-teal-700 dark:text-teal-300'
            }
          >
            {snapshot.completedCount}/{snapshot.totalCount} مراحل
          </span>
          <span aria-hidden="true" className="text-stone-300 dark:text-slate-700">
            ·
          </span>
          <span className="text-stone-500 dark:text-slate-400">
            {snapshot.progressPct}%
          </span>
        </div>
      </div>

      {/* Luminous Horizontal RTL Timeline Track + 4 Connected Nodes */}
      <div className="relative mt-3.5 px-1">
        {/* Background Rail */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-[18px] right-[12.5%] left-[12.5%] h-1 rounded-full bg-stone-200 dark:bg-slate-800"
        />

        {/* Luminous Active Fill Rail (grows Right -> Left in RTL) */}
        <div
          aria-hidden="true"
          data-testid={`${testId}-rail-fill`}
          style={{ width: `${Math.round(snapshot.railFillPct * 0.75)}%` }}
          className={`pointer-events-none absolute top-[18px] right-[12.5%] h-1 rounded-full transition-all duration-300 ${
            snapshot.hasSequenceWarning
              ? 'bg-gradient-to-l from-emerald-500 to-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.45)]'
              : 'bg-gradient-to-l from-emerald-500 via-teal-500 to-teal-400 shadow-[0_0_10px_rgba(16,185,129,0.5)]'
          }`}
        />

        <ol className="relative z-10 grid grid-cols-4 gap-1 sm:gap-2">
          {snapshot.stages.map((stage) => {
            const isCompleted = stage.status === 'completed';
            const isActive = stage.status === 'active';
            const isWarning = stage.status === 'warning';
            const isInspected = focusedStageId === stage.id;

            const nodeClasses = isCompleted
              ? 'border-emerald-500 bg-emerald-500 text-white shadow-[0_0_14px_rgba(16,185,129,0.6)] ring-4 ring-emerald-500/20 dark:border-emerald-400 dark:bg-emerald-400 dark:text-slate-950 dark:shadow-[0_0_16px_rgba(52,211,153,0.6)] dark:ring-emerald-400/25'
              : isWarning
                ? 'border-amber-500 bg-amber-500 text-white shadow-[0_0_14px_rgba(245,158,11,0.55)] ring-4 ring-amber-500/20 dark:border-amber-400 dark:bg-amber-400 dark:text-slate-950'
                : isActive
                  ? 'border-teal-600 bg-teal-600 text-white shadow-[0_0_12px_rgba(13,148,136,0.5)] ring-4 ring-teal-500/20 dark:border-teal-400 dark:bg-teal-400 dark:text-slate-950 dark:ring-teal-400/25'
                  : 'border-stone-300 bg-white text-stone-500 hover:border-teal-500/70 hover:text-teal-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400 dark:hover:border-teal-400/70 dark:hover:text-teal-300';

            return (
              <li key={stage.id} className="flex flex-col items-center text-center">
                <button
                  type="button"
                  data-testid={`${testId}-node-${stage.id}`}
                  data-stage-status={stage.status}
                  aria-current={isActive ? 'step' : undefined}
                  aria-label={`${stage.labelAr} — ${stage.statusLabelAr}`}
                  onClick={() => {
                    setFocusedStageId((prev) => (prev === stage.id ? null : stage.id));
                    onSelectStage?.(stage.id);
                  }}
                  className="group flex w-full cursor-pointer flex-col items-center gap-1.5 rounded-xl py-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                >
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-full border-2 text-xs font-black transition-all duration-200 group-hover:scale-105 ${nodeClasses} ${
                      isInspected ? 'scale-105' : ''
                    }`}
                  >
                    {isCompleted ? (
                      <Check className="h-4 w-4 stroke-[3]" aria-hidden="true" />
                    ) : isWarning ? (
                      <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <span className="tabular-nums">{stage.order}</span>
                    )}
                  </span>

                  <span
                    className={`block text-[11px] leading-tight font-extrabold sm:text-xs ${
                      isCompleted
                        ? 'text-emerald-800 dark:text-emerald-300'
                        : isWarning
                          ? 'text-amber-800 dark:text-amber-300'
                          : isActive
                            ? 'text-teal-800 dark:text-teal-300'
                            : 'text-stone-600 dark:text-slate-400'
                    }`}
                  >
                    <span className="sm:hidden">{stage.shortLabelAr}</span>
                    <span className="hidden sm:inline">{stage.labelAr}</span>
                  </span>

                  <span
                    className={`block text-[10px] font-bold ${
                      isCompleted
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : isWarning
                          ? 'text-amber-700 dark:text-amber-400'
                          : isActive
                            ? 'text-teal-600 dark:text-teal-400'
                            : 'text-stone-400 dark:text-slate-500'
                    }`}
                  >
                    {stage.statusLabelAr}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      {/* Compact inline micro-cue when warning fires OR student taps a node */}
      {(inspectedStage || (compact && snapshot.hasSequenceWarning)) && (
        <div
          data-testid={`${testId}-stage-cue`}
          className={`mt-2.5 flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-[11px] leading-relaxed font-semibold ${
            snapshot.hasSequenceWarning && !inspectedStage
              ? 'border-amber-200 bg-amber-50/80 text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-200'
              : 'border-stone-200/80 bg-stone-50/90 text-stone-700 dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-200'
          }`}
        >
          <span>
            <strong className="font-extrabold">
              {inspectedStage ? `${inspectedStage.labelAr}: ` : ''}
            </strong>
            {inspectedStage ? inspectedStage.cueAr : snapshot.summaryAr}
          </span>
        </div>
      )}
    </section>
  );
}
