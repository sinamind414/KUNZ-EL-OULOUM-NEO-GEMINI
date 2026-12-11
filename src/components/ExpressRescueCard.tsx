// src/components/ExpressRescueCard.tsx
// P1 Improvement #3: "بطاقة الإنقاذ السريع (5 د)" (Anti-8h Marathon Checklist)
// + "ثغرة التنقيط المجانية" (BAC Scoring Hack)
// + "كيف أستنتج؟" (60-Second Deduction Micro-Drill) embedded cleanly per chapter.

import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  KeyRound,
  Sparkles,
  Zap,
} from 'lucide-react';
import type { ProgramChapterId } from '../data/nationalProgramData';
import {
  EXPRESS_RESCUE_PACKS,
  loadExpressRescueChecks,
  saveExpressRescueChecks,
} from '../lib/bac4ChannelsDrills';

export function ExpressRescueCard({
  chapterId,
}: {
  chapterId: ProgramChapterId;
}) {
  const pack = EXPRESS_RESCUE_PACKS[chapterId];
  const [open, setOpen] = useState(false);
  const [checkedMap, setCheckedMap] = useState<Record<string, number[]>>(() =>
    loadExpressRescueChecks(),
  );
  const [pickedDeduction, setPickedDeduction] = useState<number | null>(null);

  useEffect(() => {
    setPickedDeduction(null);
  }, [chapterId]);

  if (!pack) return null;

  const checkedIndices = checkedMap[chapterId] ?? [];
  const checkedCount = checkedIndices.length;
  const totalChecks = pack.checklistAr.length;
  const dedRight = pickedDeduction === pack.deductionDrill.correctIndex;

  const toggleCheck = (idx: number) => {
    setCheckedMap((prev) => {
      const curr = prev[chapterId] ?? [];
      const nextList = curr.includes(idx)
        ? curr.filter((i) => i !== idx)
        : [...curr, idx].sort((a, b) => a - b);
      const updated = { ...prev, [chapterId]: nextList };
      saveExpressRescueChecks(updated);
      return updated;
    });
  };

  return (
    <section
      data-testid={`express-rescue-card-${chapterId}`}
      data-night-owl-card="true"
      aria-label={pack.headlineAr}
      className="rounded-2xl border border-stone-200 bg-white p-3.5 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
    >
      {/* Compact Always-Visible Header Strip */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-stone-950 sm:text-sm dark:text-white">
              <Zap
                className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
                aria-hidden="true"
              />
              <span>{pack.headlineAr}</span>
            </span>
            <span
              data-testid="express-rescue-progress"
              className="text-xs font-extrabold tabular-nums text-teal-700 dark:text-teal-300"
            >
              (
              <span dir="ltr">
                {checkedCount}/{totalChecks}
              </span>{' '}
              مضبوطة)
            </span>
          </div>
          <p className="mt-1 text-xs leading-relaxed font-semibold text-stone-500 dark:text-slate-400">
            {pack.replacesMarathonAr} · يشمل ثغرة التنقيط واختبار «كيف أستنتج؟»
          </p>
        </div>

        <button
          type="button"
          data-testid="express-rescue-toggle-btn"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="inline-flex min-h-[38px] w-full shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-extrabold text-stone-800 transition-colors hover:border-teal-600 hover:text-teal-800 sm:w-auto dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-teal-400"
        >
          <span>{open ? 'إخفاء بطاقة الإنقاذ' : 'افتح الإنقاذ السريع'}</span>
          {open ? (
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
      </div>

      {open && (
        <div
          data-testid="express-rescue-body"
          className="mt-3 space-y-3 border-t border-stone-100 pt-3 dark:border-slate-800"
        >
          {/* 1. 4-Point Interactive Anti-Marathon Checklist */}
          <div className="space-y-1.5">
            <p className="text-xs font-extrabold text-stone-800 dark:text-slate-200">
              1. قائمة التحقّق السريع (علّم النقاط التي ضبطتها):
            </p>
            <div className="grid grid-cols-1 gap-1.5 md:grid-cols-2">
              {pack.checklistAr.map((item, idx) => {
                const done = checkedIndices.includes(idx);
                return (
                  <button
                    key={idx}
                    type="button"
                    role="checkbox"
                    aria-checked={done}
                    data-testid={`express-rescue-check-${idx}`}
                    onClick={() => toggleCheck(idx)}
                    className={`flex cursor-pointer items-start gap-2 rounded-xl border p-2.5 text-right text-xs font-semibold leading-relaxed transition-colors ${
                      done
                        ? 'border-emerald-300 bg-emerald-50/70 text-emerald-950 dark:border-emerald-500/40 dark:bg-emerald-950/30 dark:text-emerald-100'
                        : 'border-stone-200 bg-stone-50/60 text-stone-800 hover:border-teal-500 dark:border-slate-700 dark:bg-slate-950/50 dark:text-slate-200'
                    }`}
                  >
                    {done ? (
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                        aria-hidden="true"
                      />
                    ) : (
                      <Circle
                        className="mt-0.5 h-4 w-4 shrink-0 text-stone-400 dark:text-slate-500"
                        aria-hidden="true"
                      />
                    )}
                    <span>{item}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. BAC Scoring Hack ("ثغرة التنقيط") */}
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs leading-relaxed text-amber-950 dark:border-amber-500/35 dark:bg-amber-950/30 dark:text-amber-100">
            <KeyRound
              className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400"
              aria-hidden="true"
            />
            <div>
              <span className="font-extrabold">ثغرة التنقيط في الباك: </span>
              <span className="font-semibold">{pack.scoringHackAr}</span>
            </div>
          </div>

          {/* 3. "كيف أستنتج؟" 60-Second Deduction Micro-Drill */}
          <div className="space-y-2 rounded-xl border border-stone-200 bg-stone-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/60">
            <p className="inline-flex items-center gap-1.5 text-xs font-extrabold text-teal-800 dark:text-teal-300">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>اختبار «كيف أستنتج؟» في 60 ثانية</span>
            </p>
            <p className="text-xs font-bold leading-relaxed text-stone-900 dark:text-slate-100">
              {pack.deductionDrill.contextAr}
            </p>
            <div className="space-y-1.5">
              {pack.deductionDrill.optionsAr.map((opt, idx) => {
                const selected = pickedDeduction === idx;
                const showRight =
                  pickedDeduction !== null && idx === pack.deductionDrill.correctIndex;
                const showWrong = selected && idx !== pack.deductionDrill.correctIndex;
                return (
                  <button
                    key={idx}
                    type="button"
                    data-testid={`express-deduce-opt-${idx}`}
                    onClick={() => setPickedDeduction(idx)}
                    className={`block w-full cursor-pointer rounded-lg border px-3 py-2 text-right text-xs font-semibold leading-relaxed transition-colors ${
                      showRight
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-950 dark:border-emerald-400 dark:bg-emerald-950/40 dark:text-emerald-100'
                        : showWrong
                          ? 'border-rose-500 bg-rose-50 text-rose-950 dark:border-rose-400 dark:bg-rose-950/40 dark:text-rose-100'
                          : 'border-stone-200 bg-white text-stone-800 hover:border-teal-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>

            {pickedDeduction !== null && (
              <p
                data-testid="express-deduce-feedback"
                className={`rounded-lg border px-3 py-2 text-xs font-bold leading-relaxed ${
                  dedRight
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-950 dark:border-emerald-500/35 dark:bg-emerald-950/30 dark:text-emerald-100'
                    : 'border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-500/35 dark:bg-amber-950/30 dark:text-amber-100'
                }`}
              >
                {dedRight ? 'ممتاز! هذا هو الاستنتاج الكامل في سلم التنقيط — ' : 'انتبه لفخ الباك: '}
                {pack.deductionDrill.whyAr}
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
