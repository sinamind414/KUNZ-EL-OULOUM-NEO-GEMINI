// src/components/VeilleDevoirModal.tsx
// Mode Commando "Veille de Devoir" (وضع ما قبل الفرض — 10 min active rescue).
// Unit-scoped: real SVG/plate document + Top 3 fatal ONEC traps + 3 interactive anti-trap checks.

import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Lock,
  RotateCcw,
  ShieldAlert,
  X,
  Zap,
} from 'lucide-react';
import type { ProgramChapterId } from '../data/nationalProgramData';
import {
  getVeilleDevoirKit,
  listVeilleDevoirKits,
  resolveVeilleDevoirVisualBundle,
  scoreVeilleDevoirChecks,
} from '../lib/veilleDevoirEngine';
import {
  isChapterUnlocked,
  type SubscriptionState,
} from '../lib/subscriptionEngine';
import { ManhadjiyaVisualDocumentCard } from './ManhadjiyaVisualDocumentCard';

interface VeilleDevoirModalProps {
  open: boolean;
  initialChapterId?: ProgramChapterId;
  allowedChapterIds?: readonly ProgramChapterId[];
  subscriptionState?: SubscriptionState;
  onRequestUnlockChapter?: (chapterId: ProgramChapterId) => void;
  onStartUnitPractice?: (chapterId: ProgramChapterId) => void;
  onClose: () => void;
}

export function VeilleDevoirModal({
  open,
  initialChapterId = 'u1',
  allowedChapterIds,
  subscriptionState,
  onRequestUnlockChapter,
  onStartUnitPractice,
  onClose,
}: VeilleDevoirModalProps) {
  const kits = useMemo(
    () => listVeilleDevoirKits(allowedChapterIds),
    [allowedChapterIds],
  );

  const safeInitialChapter: ProgramChapterId = useMemo(() => {
    if (kits.some((k) => k.chapterId === initialChapterId)) {
      if (
        !subscriptionState ||
        isChapterUnlocked(initialChapterId, subscriptionState)
      ) {
        return initialChapterId;
      }
    }
    return kits[0]?.chapterId ?? 'u1';
  }, [kits, initialChapterId, subscriptionState]);

  const [selectedChapterId, setSelectedChapterId] =
    useState<ProgramChapterId>(safeInitialChapter);
  const [answersByChapter, setAnswersByChapter] = useState<
    Partial<Record<ProgramChapterId, Partial<Record<string, number>>>>
  >({});

  useEffect(() => {
    if (open) {
      setSelectedChapterId(safeInitialChapter);
    }
  }, [open, safeInitialChapter]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const activeKit = useMemo(
    () => getVeilleDevoirKit(selectedChapterId),
    [selectedChapterId],
  );
  const visualBundle = useMemo(
    () => resolveVeilleDevoirVisualBundle(selectedChapterId),
    [selectedChapterId],
  );
  const chapterAnswers = answersByChapter[selectedChapterId] ?? {};
  const score = useMemo(
    () => scoreVeilleDevoirChecks(activeKit, chapterAnswers),
    [activeKit, chapterAnswers],
  );

  if (!open) return null;

  const handleSelectChapter = (chapterId: ProgramChapterId) => {
    if (subscriptionState && !isChapterUnlocked(chapterId, subscriptionState)) {
      onClose();
      onRequestUnlockChapter?.(chapterId);
      return;
    }
    setSelectedChapterId(chapterId);
  };

  const handleSelectAnswer = (checkId: string, optionIdx: number) => {
    setAnswersByChapter((prev) => ({
      ...prev,
      [selectedChapterId]: {
        ...(prev[selectedChapterId] ?? {}),
        [checkId]: optionIdx,
      },
    }));
  };

  const handleResetChecks = () => {
    setAnswersByChapter((prev) => ({
      ...prev,
      [selectedChapterId]: {},
    }));
  };

  return (
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label="وضع ما قبل الفرض — إنقاذ منهجي في 10 دقائق"
      data-testid="veille-devoir-modal"
      className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/70 p-0 backdrop-blur-xs sm:items-center sm:p-4"
    >
      <div className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-stone-200 bg-[#FAFAF9] shadow-2xl sm:rounded-3xl dark:border-slate-800 dark:bg-slate-950">
        {/* Sticky Top Header */}
        <div className="flex items-center justify-between gap-3 border-b border-stone-200 bg-white px-4 py-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-slate-950">
              <Zap className="h-5 w-5 fill-current" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-extrabold text-stone-950 sm:text-base dark:text-white">
                وضع ما قبل الفرض · إنقاذ في {activeKit.estMinutes} دقائق
              </h2>
              <p className="truncate text-[11px] font-semibold text-stone-500 dark:text-slate-400">
                اختر وحدة الفرض غداً: أخطر 3 فخاخ ONEC + الوثيقة المفتاحية + اختبار سريع
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="veille-devoir-close-btn"
            onClick={onClose}
            aria-label="إغلاق وضع ما قبل الفرض"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-stone-200 bg-stone-50 text-stone-700 transition-colors hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <X className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        </div>

        {/* Unit Selector Strip (Horizontally Scrollable Single Row) */}
        <div className="border-b border-stone-200/80 bg-white/90 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900/80">
          <div
            role="tablist"
            aria-label="اختر وحدة الفرض"
            className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
          >
            {kits.map((kit) => {
              const isSelected = kit.chapterId === selectedChapterId;
              const locked =
                subscriptionState !== undefined &&
                !isChapterUnlocked(kit.chapterId, subscriptionState);
              return (
                <button
                  key={kit.chapterId}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  data-testid={`veille-unit-chip-${kit.chapterId}`}
                  onClick={() => handleSelectChapter(kit.chapterId)}
                  className={`inline-flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-extrabold transition-colors ${
                    isSelected
                      ? 'bg-stone-900 text-white dark:bg-teal-500 dark:text-slate-950'
                      : 'border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {locked && <Lock className="h-3 w-3 opacity-75" aria-hidden="true" />}
                  <span>{kit.shortTitleAr}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
          {/* 1. Key Scientific Visual Document */}
          <ManhadjiyaVisualDocumentCard
            bundle={visualBundle}
            compact
            testId="veille-devoir-visual-doc"
          />

          {/* 2. Top 3 Fatal ONEC Traps */}
          <section className="space-y-2.5" aria-label="أخطر 3 فخاخ في الفرض">
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-stone-950 dark:text-white">
                <ShieldAlert className="h-4 w-4 text-rose-600 dark:text-rose-400" aria-hidden="true" />
                <span>أخطر 3 فخاخ تسقط العلامة في «{activeKit.shortTitleAr}»</span>
              </h3>
              <span className="text-[11px] font-bold text-stone-500 dark:text-slate-400">
                {activeKit.domainShortAr}
              </span>
            </div>

            <div className="space-y-2">
              {activeKit.topTraps.map((trap, idx) => (
                <article
                  key={trap.id}
                  data-testid={`veille-trap-${idx + 1}`}
                  className="rounded-xl border border-stone-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <h4 className="text-xs font-extrabold text-stone-950 sm:text-sm dark:text-white">
                      {idx + 1}. {trap.trapTitleAr}
                    </h4>
                    <span className="shrink-0 text-[11px] font-extrabold text-emerald-700 tabular-nums dark:text-emerald-400">
                      {trap.pointsSavedAr}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed font-medium text-rose-700 dark:text-rose-300">
                    خطأ شائع: {trap.wrongReflexAr}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed font-bold text-emerald-800 dark:text-emerald-300">
                    قاعدة ONEC: {trap.onecRuleAr}
                  </p>
                </article>
              ))}
            </div>
          </section>

          {/* 3. Rapid 3-Question Active Anti-Trap Check */}
          <section className="space-y-2.5" aria-label="اختبار الصدمة السريع">
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-stone-950 dark:text-white">
                <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                <span>اختبار ما قبل النوم (3 أسئلة خاطفة)</span>
              </h3>
              <span
                data-testid="veille-score-counter"
                className="text-xs font-extrabold text-teal-700 tabular-nums dark:text-teal-300"
              >
                {score.correctCount}/{score.totalCount} صحيح
              </span>
            </div>

            <div className="space-y-3">
              {activeKit.quickChecks.map((check, qIdx) => {
                const chosen = chapterAnswers[check.id];
                const isAnswered = typeof chosen === 'number';
                const isCorrect = chosen === check.correctIndex;
                return (
                  <div
                    key={check.id}
                    data-testid={`veille-check-${qIdx + 1}`}
                    className="rounded-xl border border-stone-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <p className="text-xs font-extrabold leading-relaxed text-stone-950 sm:text-sm dark:text-white">
                      س{qIdx + 1}: {check.questionAr}
                    </p>
                    <div className="mt-2.5 space-y-1.5">
                      {check.options.map((opt, optIdx) => {
                        const selectedThis = chosen === optIdx;
                        const isRightOpt = optIdx === check.correctIndex;
                        let styleClass =
                          'border-stone-200 bg-stone-50 text-stone-800 hover:border-teal-500/60 hover:bg-teal-50/40 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100';
                        if (isAnswered) {
                          if (isRightOpt) {
                            styleClass =
                              'border-emerald-500 bg-emerald-50 text-emerald-950 dark:border-emerald-400 dark:bg-emerald-950/40 dark:text-emerald-100';
                          } else if (selectedThis) {
                            styleClass =
                              'border-rose-500 bg-rose-50 text-rose-950 dark:border-rose-400 dark:bg-rose-950/40 dark:text-rose-100';
                          } else {
                            styleClass =
                              'border-stone-200/70 bg-stone-50/50 text-stone-500 opacity-75 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400';
                          }
                        }

                        return (
                          <button
                            key={optIdx}
                            type="button"
                            data-testid={`veille-check-${qIdx + 1}-opt-${optIdx}`}
                            onClick={() => handleSelectAnswer(check.id, optIdx)}
                            className={`flex min-h-[40px] w-full cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2 text-right text-xs font-bold transition-colors ${styleClass}`}
                          >
                            <span>{opt}</span>
                            {isAnswered && isRightOpt && (
                              <CheckCircle2
                                className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                                aria-hidden="true"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {isAnswered && (
                      <p
                        className={`mt-2.5 rounded-lg px-3 py-2 text-xs font-bold leading-relaxed ${
                          isCorrect
                            ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/35 dark:text-emerald-200'
                            : 'bg-amber-50 text-amber-950 dark:bg-amber-950/35 dark:text-amber-200'
                        }`}
                      >
                        {check.redPenFeedbackAr}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Readiness Verdict Box */}
            <div
              data-testid="veille-readiness-verdict"
              className="rounded-xl border border-teal-500/30 bg-teal-50/70 p-3.5 dark:border-teal-400/30 dark:bg-teal-950/30"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-teal-950 dark:text-teal-100">
                  جاهزية الفرض لهذه الوحدة
                </span>
                <span className="text-sm font-extrabold text-teal-800 tabular-nums dark:text-teal-300">
                  {score.readinessPct}%
                </span>
              </div>
              <p className="mt-1 text-xs font-semibold leading-relaxed text-teal-900/90 dark:text-teal-200/90">
                {score.verdictAr}
              </p>
            </div>
          </section>
        </div>

        {/* Sticky Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={handleResetChecks}
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-extrabold text-stone-700 transition-colors hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>إعادة الاختبار</span>
          </button>

          <div className="flex items-center gap-2">
            {onStartUnitPractice && (
              <button
                type="button"
                data-testid="veille-start-practice-btn"
                onClick={() => {
                  onClose();
                  onStartUnitPractice(selectedChapterId);
                }}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl bg-teal-700 px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
              >
                <span>واصل التمرين في «{activeKit.shortTitleAr}»</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
