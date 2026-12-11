// src/components/BacCountdownWidget.tsx
// Sleek Algerian BAC exam countdown widget for AppHeader:
// - Progressively shifts digit color from calm teal-emerald -> warm amber -> vivid orange -> crimson
//   as exam day (June 15) approaches.
// - Inline compact trigger on desktop (sm+), sleek slim ribbon on mobile (< sm) so 360px headers never clip.
// - Click/tap reveals a compact motivational popover with season progress bar and 1-click study CTA.

import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarClock, ChevronDown, Flame, Sparkles, X } from 'lucide-react';
import { buildBacCountdownSnapshot } from '../lib/bacCountdown';

interface BacCountdownWidgetProps {
  theme: 'light' | 'dark';
  /** 'inline' for desktop top bar, 'ribbon' for mobile slim header sub-bar. */
  variant: 'inline' | 'ribbon';
  /** Optional quick action inside the popover to jump to today's revision. */
  onStartRevision?: () => void;
}

export function BacCountdownWidget({
  theme,
  variant,
  onStartRevision,
}: BacCountdownWidgetProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Recompute cleanly once per minute in case the user studies past midnight
  const [tickDate, setTickDate] = useState<Date>(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => {
      setTickDate(new Date());
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);

  const snapshot = useMemo(
    () => buildBacCountdownSnapshot(tickDate),
    [tickDate],
  );

  // Close popover on Escape or outside click
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    const onPointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [open]);

  const activeNumberColor =
    theme === 'dark' ? snapshot.numberColorDark : snapshot.numberColorLight;
  const activeBorderColor =
    theme === 'dark' ? snapshot.borderColorDark : snapshot.borderColorLight;

  const ariaLabel =
    snapshot.daysRemaining === 0
      ? `امتحان البكالوريا اليوم — بكالوريا ${snapshot.targetYear}`
      : `العدّ التنازلي لامتحان البكالوريا ${snapshot.targetYear}: باقي ${snapshot.daysTextAr} — ${snapshot.phaseLabelAr}`;

  const popoverPanel = open ? (
    <div
      role="dialog"
      aria-label={`تفاصيل العدّ التنازلي لبكالوريا ${snapshot.targetYear}`}
      data-testid="bac-countdown-popover"
      className={`absolute top-full z-50 mt-2 w-[min(19.5rem,calc(100vw-1.5rem))] rounded-2xl border border-stone-200/90 bg-white p-4 text-right shadow-xl dark:border-slate-700/90 dark:bg-slate-900 ${
        variant === 'ribbon' ? 'left-1/2 -translate-x-1/2' : 'right-0'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-0.5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-stone-500 dark:text-slate-400">
            <CalendarClock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>بكالوريا جوان {snapshot.targetYear}</span>
            <span aria-hidden="true">·</span>
            <span style={{ color: activeNumberColor }} className="font-extrabold">
              {snapshot.phaseLabelAr}
            </span>
          </div>

          <div className="flex items-baseline gap-2 pt-1">
            <span
              data-testid="bac-countdown-popover-days"
              style={{ color: activeNumberColor }}
              className="text-3xl leading-none font-black tracking-tight tabular-nums"
            >
              {snapshot.daysRemaining}
            </span>
            <span className="text-sm font-extrabold text-stone-800 dark:text-slate-100">
              {snapshot.daysRemaining === 0
                ? 'يوم البكالوريا!'
                : snapshot.daysRemaining === 1
                  ? 'يوم متبقٍ'
                  : snapshot.daysRemaining === 2
                    ? 'يومان متبقيان'
                    : snapshot.daysRemaining <= 10
                      ? 'أيام متبقية'
                      : 'يوماً متبقياً'}
            </span>
            <span
              dir="ltr"
              style={{ color: activeNumberColor }}
              className="mr-auto font-mono text-xs font-black tabular-nums"
            >
              J-{snapshot.daysRemaining}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="إغلاق نافذة العدّ التنازلي"
          className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Progressive Urgency Color Track */}
      <div className="mt-3 space-y-1.5">
        <div className="flex items-center justify-between text-[11px] font-bold text-stone-500 dark:text-slate-400">
          <span>تدرّج اقتراب الموعد</span>
          <span dir="ltr" className="font-mono tabular-nums">
            {snapshot.seasonProgressPct}%
          </span>
        </div>
        <div className="relative h-2 w-full overflow-hidden rounded-full bg-stone-200/90 dark:bg-slate-800">
          <div
            data-testid="bac-countdown-progress-fill"
            style={{
              width: `${snapshot.seasonProgressPct}%`,
              background: `linear-gradient(270deg, hsl(168 74% 42%) 0%, ${snapshot.accentColor} 100%)`,
            }}
            className="h-full rounded-full transition-all duration-500"
          />
        </div>
      </div>

      {/* Motivational Message */}
      <p className="mt-3 rounded-xl border border-stone-200/80 bg-stone-50/90 px-3 py-2 text-xs leading-relaxed font-semibold text-stone-700 dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-200">
        {snapshot.motivationAr}
      </p>

      {onStartRevision && (
        <button
          type="button"
          data-testid="bac-countdown-start-btn"
          onClick={() => {
            setOpen(false);
            onStartRevision();
          }}
          className="mt-3 inline-flex min-h-[38px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-stone-900 px-3 py-2 text-xs font-extrabold text-white transition-colors hover:bg-teal-700 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
        >
          <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>استثمر اليوم — ابدأ تمرين المنهجية</span>
        </button>
      )}
    </div>
  ) : null;

  if (variant === 'ribbon') {
    return (
      <div
        ref={containerRef}
        className="relative border-t border-stone-200/75 bg-stone-100/70 sm:hidden dark:border-slate-800/90 dark:bg-slate-900/75"
      >
        <button
          type="button"
          data-testid="header-bac-countdown-mobile"
          data-urgency-phase={snapshot.phaseId}
          data-countdown-hue={snapshot.hueDeg}
          aria-expanded={open}
          aria-label={ariaLabel}
          onClick={() => setOpen((prev) => !prev)}
          className="mx-auto flex h-8 w-full max-w-5xl cursor-pointer items-center justify-between gap-2 px-3 text-right transition-colors hover:bg-stone-200/50 dark:hover:bg-slate-800/60"
        >
          <div className="flex min-w-0 items-center gap-1.5">
            <span
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                snapshot.isImminent ? 'animate-pulse' : ''
              }`}
              style={{ backgroundColor: snapshot.accentColor }}
              aria-hidden="true"
            />
            <span className="truncate text-[11px] font-bold text-stone-600 dark:text-slate-300">
              بكالوريا {snapshot.targetYear}
            </span>
            <span aria-hidden="true" className="text-stone-300 dark:text-slate-600">
              ·
            </span>
            <span className="truncate text-[11px] font-semibold text-stone-500 dark:text-slate-400">
              {snapshot.phaseLabelAr}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <span
              data-testid="header-bac-countdown-mobile-number"
              style={{ color: activeNumberColor }}
              className="text-xs font-black tracking-tight tabular-nums"
            >
              {snapshot.daysTextAr}
            </span>
            <ChevronDown
              className={`h-3 w-3 text-stone-400 transition-transform dark:text-slate-500 ${
                open ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </div>
        </button>

        {/* Ultra-thin 2px progressive urgency bar pinned to the bottom edge of mobile header */}
        <div
          aria-hidden="true"
          className="h-[2px] w-full bg-stone-200/70 dark:bg-slate-800"
        >
          <div
            style={{
              width: `${snapshot.seasonProgressPct}%`,
              backgroundColor: snapshot.accentColor,
            }}
            className="h-full transition-all duration-500"
          />
        </div>

        {popoverPanel}
      </div>
    );
  }

  // Desktop / Tablet inline sleek countdown trigger inside the single-row top bar
  return (
    <div ref={containerRef} className="relative hidden sm:block">
      <button
        type="button"
        data-testid="header-bac-countdown"
        data-urgency-phase={snapshot.phaseId}
        data-countdown-hue={snapshot.hueDeg}
        aria-expanded={open}
        aria-label={ariaLabel}
        title={ariaLabel}
        onClick={() => setOpen((prev) => !prev)}
        style={{ borderColor: activeBorderColor }}
        className="group relative flex h-9 shrink-0 cursor-pointer items-center gap-2 overflow-hidden rounded-xl border bg-white/90 px-2.5 text-right transition-colors hover:bg-stone-50 dark:bg-slate-900/90 dark:hover:bg-slate-800/90"
      >
        <span
          className="flex items-center gap-1"
          style={{ color: activeNumberColor }}
        >
          {snapshot.isImminent ? (
            <Flame className="h-3.5 w-3.5 shrink-0 animate-pulse" aria-hidden="true" />
          ) : (
            <CalendarClock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          )}
          <span
            data-testid="header-bac-countdown-number"
            className="text-sm leading-none font-black tracking-tight tabular-nums"
          >
            {snapshot.daysRemaining}
          </span>
        </span>

        <span className="text-[11px] font-extrabold text-stone-700 dark:text-slate-200">
          {snapshot.daysRemaining === 0 ? 'اليوم!' : 'يوم للباك'}
        </span>

        {/* Hairline progressive urgency progress track along the bottom edge */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-stone-200/70 dark:bg-slate-800"
        >
          <span
            style={{
              width: `${snapshot.seasonProgressPct}%`,
              backgroundColor: snapshot.accentColor,
            }}
            className="block h-full transition-all duration-500"
          />
        </span>
      </button>

      {popoverPanel}
    </div>
  );
}
