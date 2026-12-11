// src/components/DecomposerCountdownBar.tsx
// Compact, Captain-controlled countdown timer bar shown above the analysis zone
// whenever «وضع تفكيك التعليمات» is active in ManhadjiyaView.

import { Pause, Play, RotateCcw, Timer } from 'lucide-react';
import { CaptainAvatar } from './CaptainCoach';
import {
  buildCaptainTimerStatusAr,
  DECOMPOSER_IDEAL_SECONDS,
  formatCountdownMmSs,
  getCountdownUrgency,
} from '../lib/decomposerTimerLogic';

interface DecomposerCountdownBarProps {
  remainingSeconds: number;
  totalSeconds?: number;
  isPaused: boolean;
  pauseReasonAr?: string | null;
  onTogglePause: () => void;
  onReset: () => void;
  testId?: string;
}

export function DecomposerCountdownBar({
  remainingSeconds,
  totalSeconds = DECOMPOSER_IDEAL_SECONDS,
  isPaused,
  pauseReasonAr = null,
  onTogglePause,
  onReset,
  testId = 'decomposer-countdown-timer',
}: DecomposerCountdownBarProps) {
  const urgency = getCountdownUrgency(remainingSeconds, totalSeconds);
  const progressPct = Math.max(
    0,
    Math.min(100, Math.round((remainingSeconds / Math.max(1, totalSeconds)) * 100)),
  );
  const statusAr = buildCaptainTimerStatusAr({
    remainingSeconds,
    totalSeconds,
    isPaused,
    pauseReasonAr,
  });

  const surfaceClass =
    urgency === 'expired'
      ? 'border-rose-300 bg-rose-50/90 dark:border-rose-500/40 dark:bg-rose-950/35'
      : urgency === 'warning' && !isPaused
        ? 'border-amber-400 bg-amber-50/95 dark:border-amber-500/45 dark:bg-amber-950/35'
        : isPaused
          ? 'border-stone-300 bg-stone-50/95 dark:border-slate-700 dark:bg-slate-800/80'
          : 'border-teal-300/85 bg-teal-50/85 dark:border-teal-500/35 dark:bg-teal-950/30';

  const clockClass =
    urgency === 'expired'
      ? 'bg-rose-600 text-white dark:bg-rose-500'
      : urgency === 'warning' && !isPaused
        ? 'bg-amber-500 text-stone-950'
        : isPaused
          ? 'bg-stone-700 text-white dark:bg-slate-600'
          : 'bg-teal-700 text-white dark:bg-teal-400 dark:text-slate-950';

  const barFillClass =
    urgency === 'expired'
      ? 'bg-rose-500'
      : urgency === 'warning' && !isPaused
        ? 'bg-amber-500'
        : isPaused
          ? 'bg-stone-400 dark:bg-slate-500'
          : 'bg-teal-600 dark:bg-teal-400';

  return (
    <div
      dir="rtl"
      data-testid={testId}
      data-paused={String(isPaused)}
      data-urgency={urgency}
      className={`scroll-mt-28 rounded-xl border p-2.5 shadow-2xs transition-colors ${surfaceClass}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <CaptainAvatar
            size="xs"
            portrait
            tone={urgency === 'expired' || urgency === 'warning' ? 'trap' : 'success'}
            className="h-7 w-7 shrink-0"
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-[11px] font-black text-stone-900 dark:text-white">
                <Timer className="h-3.5 w-3.5 shrink-0 text-teal-700 dark:text-teal-300" aria-hidden="true" />
                <span>مؤقّت تفكيك التعليمات (تحكّم كوتش سينا)</span>
              </span>
              <span
                dir="ltr"
                data-testid={`${testId}-clock`}
                className={`inline-flex items-center rounded-lg px-2 py-0.5 font-mono text-xs font-black tabular-nums ${clockClass}`}
              >
                {formatCountdownMmSs(remainingSeconds)}
              </span>
            </div>
            <p
              data-testid={`${testId}-status`}
              className="mt-0.5 text-[11px] font-bold leading-snug text-stone-700 dark:text-slate-200"
            >
              {statusAr}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            data-testid={`${testId}-toggle-btn`}
            onClick={onTogglePause}
            disabled={remainingSeconds <= 0}
            className={`inline-flex min-h-[30px] cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition-colors active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 ${
              isPaused
                ? 'bg-teal-700 text-white hover:bg-teal-800 dark:bg-teal-400 dark:text-slate-950 dark:hover:bg-teal-300'
                : 'border border-stone-300 bg-white text-stone-800 hover:bg-stone-100 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {isPaused ? (
              <>
                <Play className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>استئناف كوتش سينا</span>
              </>
            ) : (
              <>
                <Pause className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>إيقاف كوتش سينا</span>
              </>
            )}
          </button>

          <button
            type="button"
            data-testid={`${testId}-reset-btn`}
            onClick={onReset}
            title="إعادة ضبط المؤقت إلى 00:45"
            aria-label="إعادة ضبط المؤقت"
            className="inline-flex h-[30px] w-[30px] cursor-pointer items-center justify-center rounded-lg border border-stone-300 bg-white text-stone-700 transition-colors hover:bg-stone-100 active:scale-95 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Slim linear progress bar */}
      <div
        aria-hidden="true"
        className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/10"
      >
        <div
          className={`h-full rounded-full transition-all duration-500 ${barFillClass}`}
          style={{ width: `${progressPct}%` }}
        />
      </div>
    </div>
  );
}
