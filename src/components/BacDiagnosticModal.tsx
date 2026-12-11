// src/components/BacDiagnosticModal.tsx
// 60-Second Rapid BAC SVT Diagnostic ("علاش تجيب 7 في العلوم؟")
// Separates Knowledge (/20) vs ONEC Methodology (/20) in 4 fast questions (~15s each),
// tracks sprint speed, and generates a tailored 7-day rescue plan.

import { useEffect, useRef, useState } from 'react';
import { useModalEscape } from '../hooks/useModalEscape';
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock,
  Compass,
  RotateCcw,
  Target,
  X,
  XCircle,
} from 'lucide-react';
import { CaptainAvatar, CaptainSpeech } from './CaptainCoach';
import {
  BAC_DIAGNOSTIC_QUESTIONS,
  DIAGNOSTIC_TARGET_SECONDS,
  buildDiagnostic7DayPlan,
  evaluateBacDiagnostic,
  formatDiagnosticSpeedSummary,
  saveBacDiagnosticResult,
  type BacDiagnosticResult,
} from '../lib/bacDiagnosticEngine';

interface BacDiagnosticModalProps {
  open: boolean;
  onClose: () => void;
  onComplete: (result: BacDiagnosticResult) => void;
  onStartPriorityAction: (target: 'manhadjiya' | 'taalam') => void;
}

export function BacDiagnosticModal({
  open,
  onClose,
  onComplete,
  onStartPriorityAction,
}: BacDiagnosticModalProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, 'a' | 'b' | 'c'>>({});
  const [pickedOptionId, setPickedOptionId] = useState<'a' | 'b' | 'c' | null>(null);
  const [result, setResult] = useState<BacDiagnosticResult | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);

  // Live non-punitive 60-second sprint timer while diagnostic is open and in progress
  useEffect(() => {
    if (!open || result !== null) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((sec) => sec + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [open, result]);

  const dialogRef = useRef<HTMLDivElement>(null);
  useModalEscape(open, onClose, dialogRef);

  if (!open) return null;

  const remainingSeconds = Math.max(0, DIAGNOSTIC_TARGET_SECONDS - elapsedSeconds);
  const currentQuestion = BAC_DIAGNOSTIC_QUESTIONS[stepIdx];
  const pickedOption = pickedOptionId
    ? currentQuestion?.options.find((o) => o.id === pickedOptionId) ?? null
    : null;

  const handleSelectOption = (optionId: 'a' | 'b' | 'c') => {
    if (pickedOptionId !== null) return;
    setPickedOptionId(optionId);
  };

  const handleNext = () => {
    if (!currentQuestion || !pickedOptionId) return;
    const nextAnswers: Record<string, 'a' | 'b' | 'c'> = {
      ...answers,
      [currentQuestion.id]: pickedOptionId,
    };
    setAnswers(nextAnswers);

    if (stepIdx + 1 < BAC_DIAGNOSTIC_QUESTIONS.length) {
      setStepIdx(stepIdx + 1);
      setPickedOptionId(null);
      return;
    }

    const evaluated = evaluateBacDiagnostic(nextAnswers);
    saveBacDiagnosticResult(evaluated);
    setResult(evaluated);
    onComplete(evaluated);
  };

  const handleReset = () => {
    setStepIdx(0);
    setAnswers({});
    setPickedOptionId(null);
    setResult(null);
    setElapsedSeconds(0);
  };

  const progressPct = result
    ? 100
    : Math.round(((stepIdx + (pickedOptionId ? 1 : 0)) / BAC_DIAGNOSTIC_QUESTIONS.length) * 100);

  const speedSummary = result ? formatDiagnosticSpeedSummary(elapsedSeconds) : null;
  const sevenDayPlan = result ? buildDiagnostic7DayPlan(result) : [];

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="الاختبار التشخيصي السريع في 60 ثانية"
      data-testid="bac-diagnostic-modal"
      dir="rtl"
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/65 p-0 backdrop-blur-xs sm:items-center sm:p-4"
    >
      <div className="flex max-h-[94dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-stone-200 bg-[#FAFAF9] shadow-2xl sm:rounded-3xl dark:border-slate-700 dark:bg-slate-950">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-2 border-b border-stone-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex min-w-0 items-center gap-2.5">
            <CaptainAvatar size="sm" portrait className="rounded-full" />
            <div className="min-w-0">
              <p className="truncate text-xs font-black text-teal-700 dark:text-teal-400">
                تشخيص كوتش سينا السريع · 60 ثانية
              </p>
              <h2 className="truncate text-sm font-extrabold text-stone-950 dark:text-white">
                علاش تجيب 7 في العلوم؟
              </h2>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {!result && (
              <span
                data-testid="bac-diagnostic-60s-timer"
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-mono text-xs font-extrabold tabular-nums ${
                  remainingSeconds <= 15 && remainingSeconds > 0
                    ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-500/40 dark:bg-amber-950/40 dark:text-amber-300'
                    : 'border-stone-200 bg-stone-50 text-stone-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{remainingSeconds > 0 ? `${remainingSeconds}ث` : '+60ث'}</span>
              </span>
            )}
            <button
              type="button"
              data-testid="bac-diagnostic-close-btn"
              onClick={onClose}
              aria-label="إغلاق الاختبار التشخيصي"
              className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-stone-200 bg-stone-50 text-stone-600 transition-colors hover:bg-stone-100 hover:text-stone-950 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Progress strip */}
        <div className="h-1.5 w-full bg-stone-200 dark:bg-slate-800">
          <div
            className="h-full bg-teal-600 transition-all duration-300 dark:bg-teal-400"
            style={{ width: `${Math.max(8, progressPct)}%` }}
          />
        </div>

        {/* Scrollable body */}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
          {!result && currentQuestion ? (
            <div className="space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-extrabold text-teal-800 dark:text-teal-300">
                  <Target className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{currentQuestion.tagAr}</span>
                </span>
                <span className="text-[11px] font-bold text-stone-500 dark:text-slate-400">
                  {currentQuestion.dimensionLabelAr}
                </span>
              </div>

              <div className="rounded-2xl border border-stone-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
                <p className="text-xs leading-[1.85] font-medium text-stone-700 dark:text-slate-300">
                  {currentQuestion.contextAr}
                </p>
                <p
                  data-testid="bac-diagnostic-question-text"
                  className="mt-2.5 text-sm leading-relaxed font-black text-stone-950 dark:text-white"
                >
                  {currentQuestion.questionAr}
                </p>
              </div>

              <div className="space-y-2">
                {currentQuestion.options.map((option) => {
                  const isSelected = pickedOptionId === option.id;
                  const revealed = pickedOptionId !== null;
                  let stateStyle =
                    'border-stone-200 bg-white text-stone-900 hover:border-teal-400 hover:bg-teal-50/40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-teal-500';
                  if (revealed && option.isCorrect) {
                    stateStyle =
                      'border-emerald-500 bg-emerald-50 text-emerald-950 dark:border-emerald-400 dark:bg-emerald-950/40 dark:text-emerald-100';
                  } else if (revealed && isSelected && !option.isCorrect) {
                    stateStyle =
                      'border-rose-500 bg-rose-50 text-rose-950 dark:border-rose-400 dark:bg-rose-950/40 dark:text-rose-100';
                  } else if (revealed) {
                    stateStyle =
                      'border-stone-200/70 bg-stone-50/60 text-stone-500 opacity-75 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400';
                  }

                  return (
                    <button
                      key={option.id}
                      type="button"
                      data-testid={`bac-diagnostic-opt-${option.id}`}
                      disabled={revealed}
                      onClick={() => handleSelectOption(option.id)}
                      className={`flex w-full cursor-pointer items-start gap-2.5 rounded-2xl border p-3 text-right text-xs leading-relaxed font-bold transition-all disabled:cursor-default ${stateStyle}`}
                    >
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-current/30 text-[10px] font-black uppercase">
                        {revealed && option.isCorrect ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                        ) : revealed && isSelected && !option.isCorrect ? (
                          <XCircle className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                        ) : (
                          option.id
                        )}
                      </span>
                      <span className="min-w-0 flex-1 break-words">{option.textAr}</span>
                    </button>
                  );
                })}
              </div>

              {pickedOption && (
                <div className="space-y-3 pt-1">
                  <CaptainSpeech
                    tone={pickedOption.isCorrect ? 'success' : 'trap'}
                    label={pickedOption.isCorrect ? 'كوتش سينا · أحسنت!' : 'كوتش سينا · فخّ الباك!'}
                    message={pickedOption.feedbackAr}
                    testId="bac-diagnostic-step-feedback"
                  />

                  <button
                    type="button"
                    data-testid="bac-diagnostic-next-btn"
                    onClick={handleNext}
                    className="inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-teal-700 px-4 py-3 text-sm font-black text-white shadow-sm transition-colors hover:bg-teal-800 active:scale-[0.99] dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
                  >
                    <span>
                      {stepIdx + 1 < BAC_DIAGNOSTIC_QUESTIONS.length
                        ? `السؤال التالي (${stepIdx + 2}/${BAC_DIAGNOSTIC_QUESTIONS.length})`
                        : 'اكشف نتيجتي وخطتي للأسبوع الآن'}
                    </span>
                    <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          ) : result ? (
            <div data-testid="bac-diagnostic-result-view" className="space-y-4">
              {/* Verdict Header */}
              <div className="rounded-2xl border border-teal-500/30 bg-stone-950 p-4 text-white dark:bg-slate-900">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-extrabold text-teal-300">
                  <span>نتيجة التشخيص الحقيقية (سلم ONEC)</span>
                  {speedSummary && (
                    <span
                      data-testid="bac-diagnostic-speed-badge"
                      className="font-mono text-emerald-300 tabular-nums"
                    >
                      {speedSummary.elapsedSeconds} ثانية
                    </span>
                  )}
                </div>
                <h3
                  data-testid="bac-diagnostic-headline"
                  className="mt-1 text-base leading-snug font-black text-white sm:text-lg"
                >
                  {result.headlineAr}
                </h3>
                {speedSummary && (
                  <p className="mt-1 text-[11px] font-semibold text-stone-300">
                    {speedSummary.labelAr}
                  </p>
                )}

                {/* 3 Honest Score Tiles: Knowledge vs Methodology vs Estimated BAC */}
                <div className="mt-3.5 grid grid-cols-3 gap-2">
                  <div className="rounded-xl border border-white/10 bg-white/5 p-2.5 text-center">
                    <p className="text-[10px] font-bold text-stone-300">المعارف (الدرس)</p>
                    <p
                      data-testid="bac-diagnostic-knowledge-score"
                      className="mt-1 text-lg font-black text-emerald-300 tabular-nums"
                      dir="ltr"
                    >
                      {result.knowledgeScore20}/20
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-white/5 p-2.5 text-center">
                    <p className="text-[10px] font-bold text-stone-300">المنهجية (ONEC)</p>
                    <p
                      data-testid="bac-diagnostic-methodo-score"
                      className={`mt-1 text-lg font-black tabular-nums ${
                        result.methodoScore20 <= 10 ? 'text-amber-300' : 'text-teal-300'
                      }`}
                      dir="ltr"
                    >
                      {result.methodoScore20}/20
                    </p>
                  </div>
                  <div className="rounded-xl border border-teal-400/35 bg-teal-500/15 p-2.5 text-center">
                    <p className="text-[10px] font-bold text-teal-200">التقدير الواقعي</p>
                    <p
                      data-testid="bac-diagnostic-est-score"
                      className="mt-1 text-lg font-black text-white tabular-nums"
                      dir="ltr"
                    >
                      {result.estimatedBac20}/20
                    </p>
                  </div>
                </div>
              </div>

              {/* Captain Personalized Diagnosis */}
              <CaptainSpeech
                tone={result.profileId === 'bac_contender' ? 'success' : 'trap'}
                label="تشخيص كوتش سينا"
                message={result.captainVerdictAr}
                testId="bac-diagnostic-captain-verdict"
              />

              {/* Personalized 7-Day Action Plan */}
              <div
                data-testid="bac-diagnostic-7day-plan"
                className="space-y-2 rounded-2xl border border-stone-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-stone-900 dark:text-white">
                  <CalendarDays className="h-4 w-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                  <span>خطتك الذكية للأيام الـ 7 القادمة:</span>
                </div>
                <ol className="space-y-1.5">
                  {sevenDayPlan.map((item) => (
                    <li
                      key={item.dayRangeAr}
                      className="flex items-start gap-2 rounded-xl bg-stone-50 px-3 py-2 text-xs dark:bg-slate-950"
                    >
                      <span className="shrink-0 font-extrabold text-teal-700 dark:text-teal-400">
                        {item.dayRangeAr}:
                      </span>
                      <span className="font-semibold text-stone-700 dark:text-slate-200">
                        {item.actionAr}
                      </span>
                    </li>
                  ))}
                </ol>
              </div>

              {/* Action Buttons */}
              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  data-testid="bac-diagnostic-go-priority-btn"
                  onClick={() => {
                    onClose();
                    onStartPriorityAction(result.priorityTarget);
                  }}
                  className="inline-flex min-h-[50px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-teal-600 px-4 py-3 text-sm font-black text-white shadow-sm transition-colors hover:bg-teal-700 active:scale-[0.99] dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
                >
                  <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{result.priorityActionLabelAr}</span>
                  <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex min-h-[40px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-extrabold text-stone-600 transition-colors hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>إعادة التشخيص</span>
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
