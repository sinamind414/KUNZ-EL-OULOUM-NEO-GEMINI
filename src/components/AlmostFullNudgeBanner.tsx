// src/components/AlmostFullNudgeBanner.tsx
// Zeigarnik "Almost-Full Bar" motivation card ("تبقّى لك بطاقتان فقط لإتقان الوحدة 1 بنسبة 80%!").

import { ArrowLeft, Sparkles } from 'lucide-react';
import type { AlmostFullNudge } from '../lib/gamificationEngine';

interface AlmostFullNudgeBannerProps {
  nudge: AlmostFullNudge;
  onAction?: () => void;
  compact?: boolean;
}

export function AlmostFullNudgeBanner({
  nudge,
  onAction,
  compact = false,
}: AlmostFullNudgeBannerProps) {
  const fillPct = Math.max(8, Math.min(96, nudge.currentPercent));

  return (
    <div
      data-testid={`almost-full-nudge-${nudge.kind}`}
      className={`rounded-2xl border border-amber-300/70 bg-amber-50/70 dark:border-amber-500/35 dark:bg-amber-950/25 ${
        compact ? 'px-3.5 py-2.5' : 'p-4'
      }`}
    >
      <div className="flex flex-col justify-between gap-2.5 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-950 dark:text-amber-200">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <span>{nudge.titleAr}</span>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-amber-200/80 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-gradient-to-l from-amber-500 to-teal-600 transition-all duration-500 dark:from-amber-400 dark:to-teal-400"
                style={{ width: `${fillPct}%` }}
              />
              {nudge.targetPercent < 100 && (
                <span
                  aria-hidden="true"
                  className="absolute inset-y-0 w-0.5 bg-teal-800/80 dark:bg-teal-300"
                  style={{ insetInlineStart: `${nudge.targetPercent}%` }}
                />
              )}
            </div>
            <span className="shrink-0 text-[11px] font-extrabold text-amber-900 tabular-nums dark:text-amber-200">
              {nudge.currentPercent}% / {nudge.targetPercent}%
            </span>
          </div>

          {!compact && (
            <p className="text-[11px] font-semibold text-stone-600 dark:text-slate-300">
              {nudge.detailAr}
            </p>
          )}
        </div>

        {onAction && (
          <button
            type="button"
            data-testid={`almost-full-cta-${nudge.kind}`}
            onClick={onAction}
            className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-1.5 text-xs font-extrabold text-white transition-colors hover:bg-amber-700 dark:bg-amber-400 dark:text-slate-950 dark:hover:bg-amber-300"
          >
            <span>{nudge.ctaLabelAr}</span>
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
