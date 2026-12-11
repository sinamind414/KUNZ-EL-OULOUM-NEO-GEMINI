// src/components/LessonSm2Bell.tsx
// Notification Bell badge & SM-2 Next-Review popover shown beside every completed lesson unit.

import { useEffect, useState } from 'react';
import { Bell, BellRing, CalendarClock, CheckCircle2, X } from 'lucide-react';
import type { QualiteSm2 } from '../lib/sm2';
import {
  formatArabicDaysCount,
  type LessonSm2Schedule,
} from '../lib/lessonSm2Schedule';

interface LessonSm2BellProps {
  schedule: LessonSm2Schedule;
  unitTitleAr: string;
  compact?: boolean;
  onRecordReview?: (quality: QualiteSm2) => void;
  testId?: string;
}

export function LessonSm2Bell({
  schedule,
  unitTitleAr,
  compact = false,
  onRecordReview,
  testId = `lesson-sm2-bell-${schedule.chapterId}`,
}: LessonSm2BellProps) {
  const [open, setOpen] = useState(false);
  const [justUpdated, setJustUpdated] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const isUrgent = schedule.status === 'overdue' || schedule.status === 'due_today';
  const BellIcon = isUrgent ? BellRing : Bell;

  const badgeTone =
    schedule.status === 'overdue'
      ? 'border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200 dark:hover:bg-rose-500/25'
      : schedule.status === 'due_today'
        ? 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200 dark:hover:bg-amber-500/25'
        : 'border-teal-200 bg-teal-50 text-teal-800 hover:bg-teal-100 dark:border-teal-500/35 dark:bg-teal-500/15 dark:text-teal-200 dark:hover:bg-teal-500/25';

  const handleRate = (q: QualiteSm2) => {
    onRecordReview?.(q);
    setJustUpdated(true);
  };

  return (
    <>
      <button
        type="button"
        data-testid={testId}
        aria-expanded={open}
        aria-label={`تنبيه مراجعة ${unitTitleAr} وفق SM-2: ${schedule.detailAr}`}
        title={schedule.detailAr}
        onClick={(e) => {
          e.stopPropagation();
          setJustUpdated(false);
          setOpen(true);
        }}
        className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-xl border font-extrabold whitespace-nowrap transition-colors ${badgeTone} ${
          compact ? 'min-h-[30px] px-2 py-0.5 text-[10px]' : 'min-h-[34px] px-2.5 py-1 text-[11px]'
        }`}
      >
        <BellIcon
          className={compact ? 'h-3 w-3 shrink-0' : 'h-3.5 w-3.5 shrink-0'}
          aria-hidden="true"
        />
        <span className="tabular-nums">{schedule.shortLabelAr}</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`جدول مراجعة ${unitTitleAr} وفق SM-2`}
          data-testid={`${testId}-popover`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/45 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div className="w-full max-w-sm rounded-2xl border border-stone-200 bg-white p-4 text-right shadow-xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    schedule.status === 'overdue'
                      ? 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
                      : schedule.status === 'due_today'
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                        : 'bg-teal-100 text-teal-800 dark:bg-teal-500/20 dark:text-teal-300'
                  }`}
                >
                  <BellIcon className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-[11px] font-extrabold text-teal-700 dark:text-teal-400">
                    تنبيه المراجعة الذكية · خوارزمية SM-2
                  </p>
                  <h3 className="text-sm font-extrabold text-stone-950 dark:text-white">
                    {unitTitleAr}
                  </h3>
                </div>
              </div>

              <button
                type="button"
                data-testid={`${testId}-close`}
                onClick={() => setOpen(false)}
                aria-label="إغلاق نافذة التنبيه"
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100 dark:hover:bg-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Next Review Date Highlight */}
            <div
              data-testid={`${testId}-date`}
              className="mt-3.5 rounded-xl border border-stone-200 bg-stone-50 p-3 dark:border-slate-800 dark:bg-slate-950/60"
            >
              <div className="flex items-center justify-between gap-2 text-xs font-extrabold">
                <span className="inline-flex items-center gap-1.5 text-stone-700 dark:text-slate-200">
                  <CalendarClock className="h-4 w-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                  <span>موعد المراجعة القادم</span>
                </span>
                <span
                  className={`tabular-nums ${
                    schedule.status === 'overdue'
                      ? 'text-rose-700 dark:text-rose-300'
                      : schedule.status === 'due_today'
                        ? 'text-amber-800 dark:text-amber-300'
                        : 'text-teal-800 dark:text-teal-300'
                  }`}
                >
                  {schedule.shortLabelAr}
                </span>
              </div>
              <p className="mt-1.5 text-xs font-bold text-stone-600 tabular-nums dark:text-slate-300">
                {schedule.detailAr}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 border-t border-stone-200/80 pt-2 text-[11px] font-bold text-stone-500 tabular-nums dark:border-slate-800 dark:text-slate-400">
                <span>الفاصل الحالي: {formatArabicDaysCount(schedule.intervalDays)}</span>
                <span aria-hidden="true">·</span>
                <span>التكرار: {schedule.reps}</span>
                <span aria-hidden="true">·</span>
                <span>السهولة: {schedule.ease}</span>
              </div>
            </div>

            {justUpdated && (
              <div
                data-testid={`${testId}-updated-msg`}
                className="mt-2.5 flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-extrabold text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-200"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>تم تحديث موعد المراجعة القادم بنجاح وفق SM-2!</span>
              </div>
            )}

            {/* Quick SM-2 Re-Review Check-in */}
            {onRecordReview && (
              <div className="mt-3.5 space-y-2 border-t border-stone-100 pt-3 dark:border-slate-800">
                <p className="text-xs font-extrabold text-stone-700 dark:text-slate-300">
                  راجعت هذه الوحدة اليوم؟ قيّم تذكّرك لتحديد الموعد القادم:
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    data-testid={`${testId}-rate-hard`}
                    onClick={() => handleRate(3)}
                    className="flex min-h-[44px] cursor-pointer flex-col items-center justify-center rounded-xl border border-amber-200 bg-amber-50 px-2 py-1.5 text-amber-900 transition-colors hover:bg-amber-100 dark:hover:bg-amber-500/20 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200"
                  >
                    <span className="text-xs font-extrabold">صعب</span>
                    <span className="text-[10px] font-bold opacity-80 tabular-nums">
                      بعد {formatArabicDaysCount(schedule.nextIntervals.hard)}
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid={`${testId}-rate-good`}
                    onClick={() => handleRate(4)}
                    className="flex min-h-[44px] cursor-pointer flex-col items-center justify-center rounded-xl border border-teal-700 bg-teal-700 px-2 py-1.5 text-white transition-colors hover:bg-teal-800 dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950"
                  >
                    <span className="text-xs font-extrabold">جيد</span>
                    <span className="text-[10px] font-bold opacity-90 tabular-nums">
                      بعد {formatArabicDaysCount(schedule.nextIntervals.good)}
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid={`${testId}-rate-easy`}
                    onClick={() => handleRate(5)}
                    className="flex min-h-[44px] cursor-pointer flex-col items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 px-2 py-1.5 text-emerald-900 transition-colors hover:bg-emerald-100 dark:hover:bg-emerald-500/20 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-200"
                  >
                    <span className="text-xs font-extrabold">سهل</span>
                    <span className="text-[10px] font-bold opacity-80 tabular-nums">
                      بعد {formatArabicDaysCount(schedule.nextIntervals.easy)}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
