// src/components/CaptainEmotionalPulseBar.tsx
// Personalized emotional coaching pulse from Capitaine Kunz in warm Algerian Darija:
// Time-of-day greeting + Streak 7/14/30 milestone celebration + BAC J-XX countdown alert.

import { CalendarClock, Flame, Sparkles } from 'lucide-react';
import { CaptainAvatar } from './CaptainCoach';
import type { CaptainEmotionalPulse } from '../lib/captainEmotionalEngine';

interface CaptainEmotionalPulseBarProps {
  pulse: CaptainEmotionalPulse;
  rankTitleAr?: string;
  estimatedGrade?: number;
  onOpenShare?: () => void;
}

export function CaptainEmotionalPulseBar({
  pulse,
  rankTitleAr,
  estimatedGrade,
  onOpenShare,
}: CaptainEmotionalPulseBarProps) {
  const countdownClasses =
    pulse.bacCountdownTone === 'rose'
      ? 'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200'
      : pulse.bacCountdownTone === 'amber'
        ? 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200'
        : 'border-teal-300 bg-teal-50 text-teal-900 dark:border-teal-500/40 dark:bg-teal-500/15 dark:text-teal-200';

  return (
    <section
      aria-label="رسالة كوتش سينا والعد التنازلي للبكالوريا"
      data-testid="captain-emotional-pulse"
      className="rounded-2xl border border-stone-200 bg-white p-3.5 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex min-w-0 items-start gap-3">
          <CaptainAvatar size="sm" />
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-extrabold text-stone-950 dark:text-white">
                {pulse.greetingTitleAr}
              </span>
              {rankTitleAr && (
                <span className="rounded-md bg-stone-100 px-2 py-0.5 text-[11px] font-extrabold text-stone-700 dark:bg-slate-800 dark:text-slate-200">
                  {rankTitleAr}
                </span>
              )}
              {typeof estimatedGrade === 'number' && (
                <span className="rounded-md bg-teal-50 px-2 py-0.5 text-[11px] font-extrabold text-teal-800 tabular-nums dark:bg-teal-500/15 dark:text-teal-200">
                  تقدير الباك: {Number.isInteger(estimatedGrade) ? estimatedGrade : estimatedGrade.toFixed(1)}/20
                </span>
              )}
            </div>
            <p className="text-xs leading-relaxed text-stone-600 dark:text-slate-300">
              {pulse.greetingBodyAr}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <span
            data-testid="bac-countdown-badge"
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold tabular-nums ${countdownClasses}`}
          >
            <CalendarClock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{pulse.bacCountdownLabelAr}</span>
          </span>

          {onOpenShare && (
            <button
              type="button"
              data-testid="pulse-share-btn"
              onClick={onOpenShare}
              className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-extrabold text-stone-800 transition-colors hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
              <span>شارك إنجازك</span>
            </button>
          )}
        </div>
      </div>

      {/* Special Streak Milestone Celebration Banner (7, 14, 30 days) */}
      {pulse.milestoneCelebration && (
        <div
          data-testid="streak-milestone-banner"
          className="mt-3 flex items-center gap-2.5 rounded-xl border border-orange-300/80 bg-orange-50/80 px-3 py-2 text-xs dark:border-orange-500/35 dark:bg-orange-950/30"
        >
          <Flame className="h-4 w-4 shrink-0 text-orange-500" aria-hidden="true" />
          <div className="min-w-0">
            <span className="font-extrabold text-orange-950 dark:text-orange-200">
              {pulse.milestoneCelebration.badgeAr}:{' '}
            </span>
            <span className="font-semibold text-orange-900 dark:text-orange-100">
              {pulse.milestoneCelebration.messageAr}
            </span>
          </div>
        </div>
      )}
    </section>
  );
}
