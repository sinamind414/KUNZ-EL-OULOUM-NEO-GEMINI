// src/components/WeakGradeDiagnosticModal.tsx
// 60-second behavioral & methodological diagnostic:
// "نقرا بزاف بصح نقطتي ضعيفة، علاش؟"
// Guides the student through 5 targeted questions, diagnoses the real cause of grade leaks,
// persists the result, and launches the exact prescribed in-app workshop in 1 click.

import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Compass,
  RotateCcw,
  Sparkles,
  Stethoscope,
  X,
} from 'lucide-react';
import {
  WEAK_GRADE_QUESTIONS,
  diagnoseWeakGradeCause,
  saveWeakGradePrescription,
  type PrescriptionActionId,
  type WeakGradePrescription,
} from '../lib/weakGradeDiagnosticEngine';

interface WeakGradeDiagnosticModalProps {
  open: boolean;
  onClose: () => void;
  onLaunchPrescription: (action: PrescriptionActionId) => void;
}

export function WeakGradeDiagnosticModal({
  open,
  onClose,
  onLaunchPrescription,
}: WeakGradeDiagnosticModalProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<WeakGradePrescription | null>(null);

  useEffect(() => {
    if (!open) return;
    setStepIndex(0);
    setAnswers({});
    setResult(null);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const totalQuestions = WEAK_GRADE_QUESTIONS.length;
  const currentQuestion = WEAK_GRADE_QUESTIONS[stepIndex];
  const progressPct = result
    ? 100
    : Math.round(((stepIndex + 1) / totalQuestions) * 100);

  const handleSelectOption = (questionId: string, optionId: string) => {
    const nextAnswers = { ...answers, [questionId]: optionId };
    setAnswers(nextAnswers);

    if (stepIndex < totalQuestions - 1) {
      setStepIndex((prev) => prev + 1);
    } else {
      const prescription = diagnoseWeakGradeCause(nextAnswers);
      saveWeakGradePrescription(prescription.causeId);
      setResult(prescription);
    }
  };

  const handleReset = () => {
    setStepIndex(0);
    setAnswers({});
    setResult(null);
  };

  return (
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-labelledby="weak-grade-diag-title"
      data-testid="weak-grade-diagnostic-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-3 backdrop-blur-sm sm:p-4"
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* HEADER */}
        <header className="flex items-center justify-between gap-3 border-b border-stone-200 bg-stone-50/90 px-5 py-4 dark:border-slate-800 dark:bg-slate-950/80">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-teal-800 dark:text-teal-300">
              <Stethoscope className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>تشخيص منهجي وسلوكي سريع (60 ثانية)</span>
            </div>
            <h2
              id="weak-grade-diag-title"
              className="mt-0.5 text-lg font-black text-stone-900 dark:text-white"
            >
              نقرا بزاف بصح نقطتي ضعيفة، علاش؟
            </h2>
          </div>

          <button
            type="button"
            data-testid="weak-grade-close-btn"
            onClick={onClose}
            aria-label="إغلاق التشخيص"
            className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-600 transition-colors hover:bg-stone-100 hover:text-stone-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        {/* PROGRESS BAR */}
        <div className="h-1.5 w-full bg-stone-100 dark:bg-slate-800">
          <div
            className="h-full bg-teal-600 transition-all duration-300 dark:bg-teal-400"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* CONTENT */}
        <div className="flex-1 overflow-y-auto px-5 py-5">
          {!result ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs font-extrabold text-stone-500 dark:text-slate-400">
                <span>
                  السؤال {stepIndex + 1} من {totalQuestions}
                </span>
                <span>أجب بصراحة لتحديد سبب ضياع نقاطك بدقّة</span>
              </div>

              <h3 className="text-base leading-relaxed font-black text-stone-900 sm:text-lg dark:text-white">
                {currentQuestion.promptAr}
              </h3>

              <div className="space-y-2.5">
                {currentQuestion.options.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`weak-grade-option-${opt.id}`}
                    onClick={() => handleSelectOption(currentQuestion.id, opt.id)}
                    className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-stone-50/70 p-4 text-right text-sm font-bold text-stone-900 transition-all hover:border-teal-600 hover:bg-teal-50/70 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-100 dark:hover:border-teal-400 dark:hover:bg-teal-950/40"
                  >
                    <span className="leading-relaxed">{opt.labelAr}</span>
                    <ArrowLeft
                      className="h-4 w-4 shrink-0 text-stone-400 dark:text-slate-500"
                      aria-hidden="true"
                    />
                  </button>
                ))}
              </div>

              {stepIndex > 0 && (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
                    className="cursor-pointer text-xs font-extrabold text-stone-600 underline-offset-4 hover:underline dark:text-slate-400"
                  >
                    العودة للسؤال السابق
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4" data-testid="weak-grade-result-view">
              {/* VERDICT CARD */}
              <div className="rounded-2xl border border-teal-200 bg-teal-50/80 p-4 sm:p-5 dark:border-teal-500/30 dark:bg-teal-950/35">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold text-teal-800 dark:text-teal-300">
                  <span className="inline-flex items-center gap-1.5">
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    <span>السبب الجذري المكتشف</span>
                  </span>
                  <span className="text-rose-700 dark:text-rose-300">
                    النزيف المقدّر: {result.estimatedLeakAr}
                  </span>
                </div>
                <h3
                  data-testid="weak-grade-verdict-title"
                  className="mt-1.5 text-lg font-black text-stone-900 sm:text-xl dark:text-white"
                >
                  {result.titleAr}
                </h3>
                <p className="mt-2 text-sm leading-relaxed font-medium text-stone-700 dark:text-slate-200">
                  {result.diagnosisAr}
                </p>
              </div>

              {/* 3-STEP CONCRETE ACTION PLAN */}
              <div className="space-y-2 rounded-2xl border border-stone-200 bg-stone-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
                <div className="flex items-center gap-1.5 text-xs font-black text-stone-900 dark:text-white">
                  <Compass className="h-4 w-4 text-teal-700 dark:text-teal-300" aria-hidden="true" />
                  <span>خطة الإنقاذ الفورية (3 خطوات عملية):</span>
                </div>
                <ul className="space-y-2">
                  {result.actionPlanAr.map((step, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 text-sm leading-relaxed font-semibold text-stone-800 dark:text-slate-200"
                    >
                      <CheckCircle2
                        className="mt-1 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                        aria-hidden="true"
                      />
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* PRIMARY PRESCRIPTION CTA + RETAKE */}
              <div className="flex flex-col gap-2.5 pt-1 sm:flex-row sm:items-center sm:justify-between">
                <button
                  type="button"
                  data-testid="weak-grade-retake-btn"
                  onClick={handleReset}
                  className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-xs font-extrabold text-stone-700 transition-colors hover:bg-stone-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>إعادة التشخيص</span>
                </button>

                <button
                  type="button"
                  data-testid="weak-grade-prescription-cta"
                  onClick={() => onLaunchPrescription(result.prescriptionAction)}
                  className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-black text-white shadow-sm transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
                >
                  <span>{result.prescriptionCtaAr}</span>
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
