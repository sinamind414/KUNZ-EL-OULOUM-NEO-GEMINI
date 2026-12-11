// src/components/HomeSmartReminderBanner.tsx
// Integrated Home Screen Smart Reminder Bar & Overdue Revision Alert Banner.
// Automatically detects when the student is past their preferred study time
// without completing today's review and displays a supportive, actionable alert.

import { useEffect, useMemo, useState } from 'react';
import {
  AlarmClock,
  Bell,
  BellRing,
  CheckCircle2,
  Clock,
  Play,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  computeSmartReminderRecommendation,
  evaluateSmartReminderStatus,
  getEffectiveNotificationTime,
  loadActivityPaceSamples,
  type DailyNotificationPreference,
} from '../lib/dailyNotificationScheduler';

interface HomeSmartReminderBannerProps {
  preference: DailyNotificationPreference;
  lastActiveDate: string | null;
  streakDays: number;
  completedDaysCount?: number;
  onStartDailyReview: () => void;
  onSnooze: (minutes: number) => void;
  onOpenSettings: () => void;
}

export function HomeSmartReminderBanner({
  preference,
  lastActiveDate,
  streakDays,
  completedDaysCount = 0,
  onStartDailyReview,
  onSnooze,
  onOpenSettings,
}: HomeSmartReminderBannerProps) {
  const [nowTick, setNowTick] = useState<Date>(() => new Date());
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);

  // Live 30-second tick so the overdue banner appears automatically the minute preferredTime passes
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowTick(new Date());
    }, 30_000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        setNowTick(new Date());
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onVisibility);
    };
  }, []);

  const effectiveTime = useMemo(() => {
    const recommendation = computeSmartReminderRecommendation({
      samples: loadActivityPaceSamples(),
      streakDays,
      completedDaysCount,
      fallbackTime: preference.preferredTime,
    });
    return getEffectiveNotificationTime(preference, recommendation);
  }, [preference, streakDays, completedDaysCount, nowTick]);

  const status = useMemo(
    () =>
      evaluateSmartReminderStatus({
        pref: preference,
        lastActiveDate,
        streakDays,
        now: nowTick,
        effectiveTimeOverride: effectiveTime,
      }),
    [preference, lastActiveDate, streakDays, nowTick, effectiveTime],
  );

  // Scoped dismiss key so editing preferred time, toggling Smart mode, or expiring a snooze re-enables the alert
  const currentAlertKey = `${effectiveTime}|${Boolean(preference.smartReminderEnabled)}|${preference.snoozeUntilMs ?? 'none'}|${nowTick.toDateString()}`;
  const isDismissed = dismissedKey === currentAlertKey;

  if (status.state === 'overdue' && !isDismissed) {
    const isVeryLate = status.urgency === 'very_late';
    return (
      <div
        role="alert"
        data-testid="home-overdue-reminder-banner"
        data-urgency={status.urgency}
        className={`relative overflow-hidden rounded-2xl border p-3.5 shadow-xs sm:p-4 ${
          isVeryLate
            ? 'border-rose-300 bg-rose-50/95 dark:border-rose-500/45 dark:bg-rose-950/40'
            : 'border-amber-300 bg-amber-50/95 dark:border-amber-500/45 dark:bg-amber-950/35'
        }`}
      >
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex min-w-0 items-start gap-2.5">
            <span
              className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                isVeryLate
                  ? 'bg-rose-600 text-white dark:bg-rose-500 dark:text-slate-950'
                  : 'bg-amber-600 text-white dark:bg-amber-400 dark:text-slate-950'
              }`}
            >
              <AlarmClock className="h-4.5 w-4.5" aria-hidden="true" />
            </span>

            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={`inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-extrabold ${
                    isVeryLate
                      ? 'bg-rose-600/15 text-rose-900 dark:bg-rose-400/20 dark:text-rose-200'
                      : 'bg-amber-600/15 text-amber-950 dark:bg-amber-400/20 dark:text-amber-200'
                  }`}
                >
                  تنبيه ذكي · {status.delayBadgeAr}
                </span>
                <span className="text-[11px] font-bold text-stone-600 tabular-nums dark:text-slate-300">
                  {preference.smartReminderEnabled ? 'تذكير ذكي:' : 'موعدك المفضل:'}{' '}
                  {status.preferredTime}
                </span>
              </div>

              <h2 className="text-sm font-extrabold leading-snug text-stone-950 sm:text-base dark:text-white">
                {status.headlineAr}
              </h2>

              <p className="text-xs leading-relaxed font-semibold text-stone-700 dark:text-slate-200">
                {status.subtextAr}
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="home-overdue-dismiss-btn"
            aria-label="إخفاء إشعار التأخر مؤقتاً"
            onClick={() => setDismissedKey(currentAlertKey)}
            className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-stone-500 transition-colors hover:bg-black/5 hover:text-stone-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          <button
            type="button"
            data-testid="home-overdue-start-btn"
            onClick={onStartDailyReview}
            className={`inline-flex min-h-[40px] w-full cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-extrabold transition-colors sm:w-auto ${
              isVeryLate
                ? 'bg-rose-600 text-white hover:bg-rose-700 dark:bg-rose-500 dark:text-slate-950 dark:hover:bg-rose-400'
                : 'bg-amber-600 text-white hover:bg-amber-700 dark:bg-amber-400 dark:text-slate-950 dark:hover:bg-amber-300'
            }`}
          >
            <Play className="h-3.5 w-3.5 shrink-0 fill-current" aria-hidden="true" />
            <span>ابدأ تحدّي الـ 15 دقيقة</span>
          </button>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
            <button
              type="button"
              data-testid="home-overdue-snooze-btn"
              onClick={() => onSnooze(15)}
              className="inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-xl border border-stone-300/90 bg-white/90 px-3 py-2 text-xs font-extrabold text-stone-800 transition-colors hover:bg-white dark:border-slate-700 dark:bg-slate-900/90 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>أجّل 15 د</span>
            </button>

            <button
              type="button"
              data-testid="home-overdue-edit-time-btn"
              onClick={onOpenSettings}
              className="inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-xl border border-transparent bg-black/5 px-3 py-2 text-xs font-extrabold text-stone-700 transition-colors hover:bg-black/10 dark:bg-white/10 dark:text-slate-200 dark:hover:bg-white/15"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>تغيير التوقيت</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Sleek 1-line compact smart-reminder bar when not overdue (or dismissed)
  const isCompleted = status.state === 'completed_today';
  const isDisabled = status.state === 'disabled';

  return (
    <div
      data-testid="home-reminder-status-bar"
      data-reminder-state={status.state}
      className="flex items-center justify-between gap-2.5 rounded-xl border border-stone-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex min-w-0 items-center gap-2">
        <span
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
            isCompleted
              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
              : isDisabled
                ? 'bg-stone-100 text-stone-600 dark:bg-slate-800 dark:text-slate-400'
                : 'bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300'
          }`}
        >
          {isCompleted ? (
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          ) : isDisabled ? (
            <Bell className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </span>

        <div className="min-w-0">
          <p className="truncate text-xs font-extrabold text-stone-900 dark:text-white">
            {status.headlineAr}
          </p>
          <p className="truncate text-[11px] font-semibold text-stone-500 tabular-nums dark:text-slate-400">
            {status.subtextAr}
          </p>
        </div>
      </div>

      <button
        type="button"
        data-testid="home-reminder-configure-btn"
        onClick={onOpenSettings}
        className={`inline-flex min-h-[32px] shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
          isDisabled
            ? 'border-teal-700/30 bg-teal-50 text-teal-800 hover:bg-teal-100 dark:border-teal-400/35 dark:bg-teal-500/15 dark:text-teal-200 dark:hover:bg-teal-500/25'
            : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
        }`}
      >
        <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>{isDisabled ? 'ضبط التوقيت' : 'تعديل'}</span>
      </button>
    </div>
  );
}
