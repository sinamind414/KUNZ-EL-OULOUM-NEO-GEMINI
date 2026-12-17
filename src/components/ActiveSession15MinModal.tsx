// src/components/ActiveSession15MinModal.tsx
// Full-screen Focus tunnel: "تحدي اليوم · 15 دقيقة" (6 active timed steps, zero passive scroll).
// Includes: Shock Trap tap-token, ONEC Avant/Après card, 3-challenge Tactile Arena,
// 20-second Arabic Voice Production (Web Speech API + text fallback + 3 ONEC visual rubric checks),
// Error Notebook Revenge (J+3/J+7), and Points-Saved Closure Summary.

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Flame,
  Mic,
  MicOff,
  RotateCcw,
  Share2,
  ShieldCheck,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import type { ProgramChapterId } from '../data/nationalProgramData';
import { todayIsoLocal } from '../lib/methodoEngine';
import {
  ACTIVE_SESSION_STEPS,
  appendMistakeToErrorNotebook,
  buildActiveSessionBlueprint,
  computeActiveSessionScore,
  loadErrorNotebook,
  markRevengeCardOutcome,
  saveErrorNotebook,
  type ActiveSessionScoreSummary,
} from '../lib/activeSessionEngine';
import { ManhadjiyaVisualDocumentCard } from './ManhadjiyaVisualDocumentCard';
import type { ResolvedP0VisualBundle } from '../lib/manhadjiyaP0Visuals';

interface ActiveSession15MinModalProps {
  open: boolean;
  chapterId: ProgramChapterId;
  dayNumber: number;
  streakDays: number;
  /** Passe 2 — true = cellule « السلسلة » masquée à la clôture (réglage تقدّمي). */
  hideStreak?: boolean;
  onClose: () => void;
  onCompleteSession: (summary: ActiveSessionScoreSummary) => void;
  onOpenShareCard?: () => void;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as Record<string, unknown>;
  const ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  return typeof ctor === 'function' ? (ctor as new () => SpeechRecognitionLike) : null;
}

function formatMmSs(totalSeconds: number): string {
  const s = Math.max(0, totalSeconds);
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function ActiveSession15MinModal({
  open,
  chapterId,
  dayNumber,
  streakDays,
  hideStreak = false,
  onClose,
  onCompleteSession,
  onOpenShareCard,
}: ActiveSession15MinModalProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  // Passe 2 — durée active réelle : pause si l'onglet perd le focus.
  const [timerPaused, setTimerPaused] = useState(false);
  const [notebook, setNotebook] = useState(() => loadErrorNotebook());

  const blueprint = useMemo(
    () => buildActiveSessionBlueprint(chapterId, dayNumber, notebook),
    [chapterId, dayNumber, notebook],
  );

  // Step 1: Shock Trap
  const [pickedTrapToken, setPickedTrapToken] = useState<number | null>(null);

  // Step 3: Tactile Arena (sub-challenge 0: Highlight, 1: Puzzle, 2: Chameleon)
  const [arenaTab, setArenaTab] = useState<0 | 1 | 2>(0);
  const [highlightedIndices, setHighlightedIndices] = useState<number[]>([]);
  const [highlightChecked, setHighlightChecked] = useState(false);

  const [puzzlePickedOrder, setPuzzlePickedOrder] = useState<number[]>([]);
  const [puzzleChecked, setPuzzleChecked] = useState(false);

  const [chameleonChoice, setChameleonChoice] = useState<number | null>(null);

  // Step 4: Voice Production (20 sec)
  const [voiceListening, setVoiceListening] = useState(false);
  const [voiceCountdown, setVoiceCountdown] = useState(20);
  const [voiceTranscript, setVoiceTranscript] = useState('');
  const [voiceNoticeAr, setVoiceNoticeAr] = useState<string | null>(null);
  const [voiceRubricChecked, setVoiceRubricChecked] = useState<number[]>([]);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  // Step 5: Error Revenge
  const [revengeAnswers, setRevengeAnswers] = useState<Record<string, number>>({});

  // Step 6: Committed guard
  const [committed, setCommitted] = useState(false);

  // Reset cleanly whenever opened for a fresh session
  useEffect(() => {
    if (!open) return;
    setStepIdx(0);
    setElapsedSec(0);
    setTimerPaused(false);
    setNotebook(loadErrorNotebook());
    setPickedTrapToken(null);
    setArenaTab(0);
    setHighlightedIndices([]);
    setHighlightChecked(false);
    setPuzzlePickedOrder([]);
    setPuzzleChecked(false);
    setChameleonChoice(null);
    setVoiceListening(false);
    setVoiceCountdown(20);
    setVoiceTranscript('');
    setVoiceNoticeAr(null);
    setVoiceRubricChecked([]);
    setRevengeAnswers({});
    setCommitted(false);
  }, [open, chapterId, dayNumber]);

  // Session elapsed timer (stops on closure step; pauses when tab loses focus)
  useEffect(() => {
    if (!open || stepIdx >= 5 || timerPaused) return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [open, stepIdx, timerPaused]);

  useEffect(() => {
    if (!open) return;
    const syncPause = () => {
      setTimerPaused(
        typeof document !== 'undefined' ? document.hidden : false,
      );
    };
    const onBlur = () => setTimerPaused(true);
    const onFocus = () => syncPause();
    document.addEventListener('visibilitychange', syncPause);
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    syncPause();
    return () => {
      document.removeEventListener('visibilitychange', syncPause);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
    };
  }, [open]);

  // 20-second voice countdown timer
  useEffect(() => {
    if (!voiceListening) return;
    const id = window.setInterval(() => {
      setVoiceCountdown((prev) => {
        if (prev <= 1) {
          recognitionRef.current?.stop();
          setVoiceListening(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [voiceListening]);

  // Cleanup speech recognition on unmount/close
  useEffect(() => {
    if (!open && recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
  }, [open]);

  // Escape key closes modal
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const shockVisualBundle = useMemo<ResolvedP0VisualBundle>(
    () => ({
      spec: {
        id: blueprint.shockTrap.id,
        figureLabelAr: `الوثيقة العلمية · ${blueprint.unitLabelAr}`,
        titleAr: blueprint.shockTrap.figureTitleAr,
        captionAr: 'لاحظ المعطيات بدقّة ثم اضغط على الكلمة الخاطئة في إجابة التلميذ أسفله.',
        drillGraphId: blueprint.shockTrap.drillGraphId,
        plateIds: [],
      },
      plates: [],
    }),
    [blueprint],
  );

  const shockCorrect = pickedTrapToken === blueprint.shockTrap.faultyTokenIndex;

  const highlightCorrect = useMemo(() => {
    if (!highlightChecked) return false;
    const target = [...blueprint.highlightChallenge.targetIndices].sort((a, b) => a - b);
    const picked = [...highlightedIndices].sort((a, b) => a - b);
    return target.length === picked.length && target.every((v, i) => v === picked[i]);
  }, [highlightChecked, highlightedIndices, blueprint.highlightChallenge.targetIndices]);

  const puzzleCorrect = useMemo(() => {
    if (!puzzleChecked) return false;
    return (
      puzzlePickedOrder.length === blueprint.puzzleChallenge.correctStepsAr.length &&
      puzzlePickedOrder.every((idx, pos) => idx === pos)
    );
  }, [puzzleChecked, puzzlePickedOrder, blueprint.puzzleChallenge.correctStepsAr.length]);

  const chameleonCorrect = chameleonChoice === blueprint.chameleonChallenge.correctIndex;

  const voiceHasForbiddenWord = useMemo(
    () =>
      blueprint.voicePrompt.forbiddenWordsAr.some((w) =>
        voiceTranscript.includes(w),
      ),
    [blueprint.voicePrompt.forbiddenWordsAr, voiceTranscript],
  );

  const revengeCorrectCount = useMemo(
    () =>
      blueprint.revengeCards.filter(
        (card) => revengeAnswers[card.id] === card.correctIndex,
      ).length,
    [blueprint.revengeCards, revengeAnswers],
  );

  const summary = useMemo(
    () =>
      computeActiveSessionScore({
        shockCorrect,
        highlightCorrect,
        puzzleCorrect,
        chameleonCorrect,
        voiceChecksCheckedCount: voiceRubricChecked.length,
        voiceHasForbiddenWord,
        revengeCorrectCount,
        revengeTotalCount: blueprint.revengeCards.length,
      }),
    [
      shockCorrect,
      highlightCorrect,
      puzzleCorrect,
      chameleonCorrect,
      voiceRubricChecked.length,
      voiceHasForbiddenWord,
      revengeCorrectCount,
      blueprint.revengeCards.length,
    ],
  );

  if (!open) return null;

  const currentStep = ACTIVE_SESSION_STEPS[stepIdx];

  const handleToggleVoiceMic = () => {
    if (voiceListening) {
      recognitionRef.current?.stop();
      setVoiceListening(false);
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    setVoiceCountdown(20);
    setVoiceNoticeAr(null);

    if (!Ctor) {
      setVoiceNoticeAr(
        'التعرف الصوتي المباشر غير متاح في هذا المتصفح — قُل إجابتك بصوت عالٍ ثم دوّن خلاصتها أدناه أو قيّم نفسك مباشرة بـ 3 خانات ONEC.',
      );
      return;
    }

    try {
      const rec = new Ctor();
      rec.lang = 'ar-DZ';
      rec.continuous = true;
      rec.interimResults = true;
      rec.onresult = (event) => {
        let full = '';
        for (let i = 0; i < event.results.length; i += 1) {
          full += `${event.results[i][0]?.transcript ?? ''} `;
        }
        setVoiceTranscript(full.trim());
      };
      rec.onerror = () => {
        setVoiceListening(false);
        setVoiceNoticeAr(
          'تعذّر التقاط الصوت من الميكروفون — يمكنك كتابة جملتك أدناه وتقييمها فوراً بشبكة ONEC.',
        );
      };
      rec.onend = () => {
        setVoiceListening(false);
      };
      recognitionRef.current = rec;
      rec.start();
      setVoiceListening(true);
    } catch {
      setVoiceListening(false);
      setVoiceNoticeAr('يمكنك كتابة جملتك مباشرة أدناه ثم تقييمها على 3 خانات ONEC.');
    }
  };

  const handleEnterClosure = () => {
    if (!committed) {
      const today = todayIsoLocal();
      let updatedNotebook = loadErrorNotebook();

      // Update spaced repetition for revenge cards
      for (const card of blueprint.revengeCards) {
        if (revengeAnswers[card.id] !== undefined) {
          updatedNotebook = markRevengeCardOutcome(
            updatedNotebook,
            card.id,
            revengeAnswers[card.id] === card.correctIndex,
            today,
          );
        }
      }

      // Log new mistakes from shock trap or chameleon
      if (pickedTrapToken !== null && !shockCorrect) {
        updatedNotebook = appendMistakeToErrorNotebook(
          updatedNotebook,
          {
            id: `err-${blueprint.shockTrap.id}`,
            sourceLabelAr: `الفخ الصادم · ${blueprint.unitLabelAr}`,
            trapPromptAr: blueprint.shockTrap.promptContextAr,
            options: [
              blueprint.shockTrap.studentCopyTokens[blueprint.shockTrap.faultyTokenIndex],
              blueprint.shockTrap.studentCopyTokens[0] ===
              blueprint.shockTrap.studentCopyTokens[blueprint.shockTrap.faultyTokenIndex]
                ? blueprint.shockTrap.studentCopyTokens[1]
                : blueprint.shockTrap.studentCopyTokens[0],
            ],
            correctIndex: 0,
            ruleAr: blueprint.shockTrap.redPenExplanationAr,
          },
          today,
        );
      }

      if (chameleonChoice !== null && !chameleonCorrect) {
        updatedNotebook = appendMistakeToErrorNotebook(
          updatedNotebook,
          {
            id: `err-cham-${blueprint.chapterId}`,
            sourceLabelAr: blueprint.chameleonChallenge.moleculeNameAr,
            trapPromptAr: blueprint.chameleonChallenge.questionAr,
            options: [
              blueprint.chameleonChallenge.options[blueprint.chameleonChallenge.correctIndex],
              blueprint.chameleonChallenge.options[
                blueprint.chameleonChallenge.correctIndex === 0 ? 1 : 0
              ],
            ],
            correctIndex: 0,
            ruleAr: blueprint.chameleonChallenge.redPenFeedbackAr,
          },
          today,
        );
      }

      saveErrorNotebook(updatedNotebook);
      setNotebook(updatedNotebook);
      setCommitted(true);
      onCompleteSession(summary);
    }
    setStepIdx(5);
  };

  const handleNextStep = () => {
    if (stepIdx < 4) {
      setStepIdx((prev) => prev + 1);
    } else if (stepIdx === 4) {
      handleEnterClosure();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="جلسة تحدي اليوم النشطة — 15 دقيقة"
      data-testid="active-session-15m-modal"
      dir="rtl"
      className="fixed inset-0 z-50 flex flex-col bg-stone-50 text-stone-950 dark:bg-slate-950 dark:text-slate-100"
    >
      {/* Focused Top Bar */}
      <header className="shrink-0 border-b border-stone-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-teal-700 dark:text-teal-300">
              وضع التركيز الكامل · {blueprint.unitLabelAr} · اليوم {blueprint.dayNumber}
            </p>
            <h1 className="truncate text-sm font-black text-stone-950 sm:text-base dark:text-white">
              {currentStep.index}. {currentStep.labelAr}{' '}
              <span className="font-bold text-stone-500 tabular-nums dark:text-slate-400">
                ({currentStep.timeWindowAr})
              </span>
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {timerPaused && stepIdx < 5 && (
              <span
                data-testid="active-session-paused-chip"
                className="inline-flex items-center rounded-full border border-amber-300 bg-amber-50 px-2 py-1 text-xs font-extrabold text-amber-800 dark:border-amber-500/40 dark:bg-amber-950/40 dark:text-amber-200"
              >
                موقوف مؤقتاً — يُستأنف عند العودة
              </span>
            )}
            <span
              className="inline-flex items-center gap-1 text-xs font-extrabold text-stone-700 tabular-nums dark:text-slate-200"
              aria-label="الوقت المنقضي"
            >
              <Clock className="h-4 w-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
              <span>{formatMmSs(elapsedSec)} / 15:00</span>
            </span>
            <button
              type="button"
              data-testid="active-session-close-btn"
              onClick={onClose}
              aria-label="إغلاق الجلسة"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* 6-Step Progress Rail */}
        <div className="mx-auto mt-2.5 grid max-w-3xl grid-cols-6 gap-1.5">
          {ACTIVE_SESSION_STEPS.map((st, i) => {
            const active = i === stepIdx;
            const done = i < stepIdx;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => (i === 5 ? handleEnterClosure() : setStepIdx(i))}
                aria-label={`المرحلة ${st.index}: ${st.labelAr}`}
                className={`h-1.5 cursor-pointer rounded-full transition-colors ${
                  active
                    ? 'bg-teal-600 dark:bg-teal-400'
                    : done
                      ? 'bg-emerald-500 dark:bg-emerald-500'
                      : 'bg-stone-200 dark:bg-slate-800'
                }`}
              />
            );
          })}
        </div>
      </header>

      {/* Main Active Step Canvas */}
      <main className="flex-1 overflow-y-auto px-4 py-5">
        <div className="mx-auto max-w-3xl space-y-4">
          {/* ================================================================
           * STEP 1: LE PIÈGE CHOC (00:00–01:30)
           * ============================================================== */}
          {stepIdx === 0 && (
            <div data-testid="session-step-shock-trap" className="space-y-4">
              <div className="rounded-2xl border border-stone-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
                <p className="text-xs font-extrabold text-rose-700 dark:text-rose-400">
                  الخطوة 1/6 · اصطد الفخ في ورقة التلميذ (اضغط مباشرة على الكلمة الخاطئة)
                </p>
                <p className="mt-1.5 text-sm font-bold leading-relaxed text-stone-800 dark:text-slate-200">
                  {blueprint.shockTrap.promptContextAr}
                </p>

                <div className="mt-3">
                  <ManhadjiyaVisualDocumentCard bundle={shockVisualBundle} compact />
                </div>

                {/* Interactive Student Copy Tokens */}
                <div className="mt-4 rounded-xl border border-stone-200 bg-stone-50 p-4 dark:border-slate-800 dark:bg-slate-950/70">
                  <p className="mb-2.5 text-xs font-extrabold text-stone-500 dark:text-slate-400">
                    ورقة تلميذ (اضغط على العبارة التي يخصم عليها مصحّح الباك):
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {blueprint.shockTrap.studentCopyTokens.map((tok, i) => {
                      const isPicked = pickedTrapToken === i;
                      const isFaulty = i === blueprint.shockTrap.faultyTokenIndex;
                      let cls =
                        'border-stone-300 bg-white text-stone-900 hover:border-teal-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';
                      if (pickedTrapToken !== null) {
                        if (isFaulty) {
                          cls =
                            'border-rose-500 bg-rose-50 text-rose-900 underline decoration-rose-600 decoration-wavy dark:border-rose-400 dark:bg-rose-950/50 dark:text-rose-200';
                        } else if (isPicked) {
                          cls =
                            'border-amber-500 bg-amber-50 text-amber-900 dark:border-amber-400 dark:bg-amber-950/40 dark:text-amber-200';
                        }
                      }
                      return (
                        <button
                          key={`${tok}-${i}`}
                          type="button"
                          data-testid={`shock-token-${i}`}
                          onClick={() => setPickedTrapToken(i)}
                          className={`min-h-[42px] cursor-pointer rounded-xl border px-3.5 py-2 text-sm font-extrabold transition-all ${cls}`}
                        >
                          {tok}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {pickedTrapToken !== null && (
                  <div
                    data-testid="shock-trap-feedback"
                    className={`mt-3 rounded-xl border p-3.5 text-xs leading-relaxed font-bold ${
                      shockCorrect
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-500/40 dark:bg-emerald-950/35 dark:text-emerald-200'
                        : 'border-rose-300 bg-rose-50 text-rose-950 dark:border-rose-500/40 dark:bg-rose-950/35 dark:text-rose-200'
                    }`}
                  >
                    <p className="font-black">
                      {shockCorrect
                        ? `أحسنت! اصطدت الفخ الصحيح وأنقذت +${blueprint.shockTrap.pointsSaved} ن`
                        : 'ليس هذا الجزء — انظر للعبارة المعلّمة بالأحمر:'}
                    </p>
                    <p className="mt-1">{blueprint.shockTrap.redPenExplanationAr}</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ================================================================
           * STEP 2: L'ASTUCE AVANT / APRÈS ONEC (01:30–03:30)
           * ============================================================== */}
          {stepIdx === 1 && (
            <div data-testid="session-step-before-after" className="space-y-4">
              <div className="rounded-2xl border border-stone-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
                  <span className="text-teal-700 dark:text-teal-300">
                    الخطوة 2/6 · بطاقة قبل / بعد ONEC (#{blueprint.beforeAfterCard.number}/30)
                  </span>
                  <span className="text-emerald-700 tabular-nums dark:text-emerald-400">
                    {blueprint.beforeAfterCard.pointsSavedAr}
                  </span>
                </div>
                <h2 className="mt-1.5 text-lg font-black text-stone-950 dark:text-white">
                  {blueprint.beforeAfterCard.titleAr}
                </h2>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {/* RED: What loses points */}
                  <div className="rounded-xl border border-rose-300 bg-rose-50/75 p-4 dark:border-rose-500/35 dark:bg-rose-950/30">
                    <div className="flex items-center gap-1.5 text-xs font-black text-rose-800 dark:text-rose-300">
                      <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>قبل (إجابة تُسقط العلامة)</span>
                    </div>
                    <p className="mt-2 whitespace-pre-line text-sm leading-relaxed font-semibold text-rose-950 dark:text-rose-100">
                      {blueprint.beforeAfterCard.beforeWrongAr}
                    </p>
                  </div>

                  {/* GREEN: What ONEC rewards */}
                  <div className="rounded-xl border border-emerald-300 bg-emerald-50/75 p-4 dark:border-emerald-500/35 dark:bg-emerald-950/30">
                    <div className="flex items-center gap-1.5 text-xs font-black text-emerald-800 dark:text-emerald-300">
                      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>بعد (صياغة العلامة الكاملة ONEC)</span>
                    </div>
                    <p className="mt-2 whitespace-pre-line text-sm leading-relaxed font-semibold text-emerald-950 dark:text-emerald-100">
                      {blueprint.beforeAfterCard.afterOnecAr}
                    </p>
                  </div>
                </div>

                {/* 1-Line Golden Rule */}
                <div className="mt-4 rounded-xl border border-stone-200 bg-stone-950 px-4 py-3 text-sm font-extrabold text-white dark:border-teal-500/35 dark:bg-slate-800">
                  القاعدة الذهبية في سطر: {blueprint.beforeAfterCard.oneLineRuleAr}
                </div>
              </div>
            </div>
          )}

          {/* ================================================================
           * STEP 3: L'ARÈNE TACTILE — 3 DÉFIS (03:30–08:30)
           * ============================================================== */}
          {stepIdx === 2 && (
            <div data-testid="session-step-tactile-arena" className="space-y-4">
              {/* 3 Challenge Switcher */}
              <div
                role="tablist"
                aria-label="تحديات الحلبة التفاعلية"
                className="grid grid-cols-3 gap-1.5 rounded-xl border border-stone-200 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900"
              >
                {[
                  { id: 0 as const, label: '1. تظليل بالأصبع', done: highlightChecked },
                  { id: 1 as const, label: '2. لغز المهمة المركّبة', done: puzzleChecked },
                  { id: 2 as const, label: '3. تحدّي كاميليون', done: chameleonChoice !== null },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={arenaTab === tab.id}
                    data-testid={`arena-subtab-${tab.id}`}
                    onClick={() => setArenaTab(tab.id)}
                    className={`min-h-[40px] cursor-pointer rounded-lg px-2 py-1.5 text-xs font-extrabold transition-colors ${
                      arenaTab === tab.id
                        ? 'bg-teal-700 text-white dark:bg-teal-500 dark:text-slate-950'
                        : 'text-stone-700 hover:bg-stone-100 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    {tab.done ? '✓ ' : ''}
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Challenge 1: Finger-Tap Highlighting */}
              {arenaTab === 0 && (
                <div className="rounded-2xl border border-stone-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                  <p className="text-sm font-extrabold text-stone-950 dark:text-white">
                    {blueprint.highlightChallenge.promptLabelAr}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {blueprint.highlightChallenge.tokens.map((tok, i) => {
                      const active = highlightedIndices.includes(i);
                      const isTarget = blueprint.highlightChallenge.targetIndices.includes(i);
                      return (
                        <button
                          key={tok}
                          type="button"
                          data-testid={`highlight-token-${i}`}
                          onClick={() => {
                            if (highlightChecked) return;
                            setHighlightedIndices((prev) =>
                              prev.includes(i) ? prev.filter((x) => x !== i) : [...prev, i],
                            );
                          }}
                          className={`min-h-[42px] cursor-pointer rounded-xl border px-3.5 py-2 text-sm font-extrabold transition-colors ${
                            highlightChecked && isTarget
                              ? 'border-emerald-500 bg-emerald-100 text-emerald-950 dark:border-emerald-400 dark:bg-emerald-950/60 dark:text-emerald-200'
                              : active
                                ? 'border-amber-500 bg-amber-100 text-amber-950 dark:border-amber-400 dark:bg-amber-950/50 dark:text-amber-200'
                                : 'border-stone-200 bg-stone-50 text-stone-800 hover:border-teal-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                          }`}
                        >
                          {tok}
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      data-testid="highlight-verify-btn"
                      onClick={() => setHighlightChecked(true)}
                      disabled={highlightedIndices.length === 0}
                      className="min-h-[40px] cursor-pointer rounded-xl bg-teal-700 px-4 py-2 text-xs font-extrabold text-white disabled:opacity-40 dark:bg-teal-500 dark:text-slate-950"
                    >
                      تحقّق من التظليل
                    </button>
                    {highlightChecked && (
                      <button
                        type="button"
                        onClick={() => setArenaTab(1)}
                        className="min-h-[40px] cursor-pointer rounded-xl border border-stone-200 px-4 py-2 text-xs font-extrabold text-stone-800 dark:border-slate-700 dark:text-slate-200"
                      >
                        انتقل للغز الترتيب ←
                      </button>
                    )}
                  </div>
                  {highlightChecked && (
                    <p className="mt-3 rounded-xl border border-stone-200 bg-stone-50 p-3 text-xs font-bold text-stone-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
                      {highlightCorrect ? '✓ تظليل دقيق 100%! ' : 'التظليل المثالي معلّم بالأخضر: '}
                      {blueprint.highlightChallenge.explanationAr}
                    </p>
                  )}
                </div>
              )}

              {/* Challenge 2: Complex Task Ordering Puzzle */}
              {arenaTab === 1 && (
                <div className="rounded-2xl border border-stone-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                  <p className="text-sm font-extrabold text-stone-950 dark:text-white">
                    {blueprint.puzzleChallenge.titleAr}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-stone-500 dark:text-slate-400">
                    اضغط على الخطوات بالترتيب الصحيح من 1 إلى 4:
                  </p>

                  <div className="mt-3 space-y-2">
                    {blueprint.puzzleChallenge.initialOrderIndices.map((correctPos) => {
                      const text = blueprint.puzzleChallenge.correctStepsAr[correctPos].replace(
                        /^\d+\.\s*/,
                        '',
                      );
                      const pickedRank = puzzlePickedOrder.indexOf(correctPos);
                      const isPicked = pickedRank !== -1;
                      return (
                        <button
                          key={correctPos}
                          type="button"
                          data-testid={`puzzle-step-${correctPos}`}
                          onClick={() => {
                            if (puzzleChecked) return;
                            setPuzzlePickedOrder((prev) =>
                              prev.includes(correctPos)
                                ? prev.filter((x) => x !== correctPos)
                                : [...prev, correctPos],
                            );
                          }}
                          className={`flex min-h-[46px] w-full cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-right text-xs font-extrabold transition-colors sm:text-sm ${
                            isPicked
                              ? 'border-teal-600 bg-teal-50 text-teal-950 dark:border-teal-400 dark:bg-teal-950/40 dark:text-teal-100'
                              : 'border-stone-200 bg-stone-50 text-stone-800 hover:border-teal-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                          }`}
                        >
                          <span>{text}</span>
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-stone-900 text-xs font-black text-white tabular-nums dark:bg-teal-500 dark:text-slate-950">
                            {isPicked ? pickedRank + 1 : '؟'}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      data-testid="puzzle-verify-btn"
                      onClick={() => setPuzzleChecked(true)}
                      disabled={
                        puzzlePickedOrder.length <
                        blueprint.puzzleChallenge.correctStepsAr.length
                      }
                      className="min-h-[40px] cursor-pointer rounded-xl bg-teal-700 px-4 py-2 text-xs font-extrabold text-white disabled:opacity-40 dark:bg-teal-500 dark:text-slate-950"
                    >
                      تحقّق من الترتيب
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPuzzlePickedOrder([]);
                        setPuzzleChecked(false);
                      }}
                      className="inline-flex min-h-[40px] cursor-pointer items-center gap-1 rounded-xl border border-stone-200 px-3 py-2 text-xs font-extrabold text-stone-700 dark:border-slate-700 dark:text-slate-300"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>إعادة</span>
                    </button>
                    {puzzleChecked && (
                      <button
                        type="button"
                        onClick={() => setArenaTab(2)}
                        className="min-h-[40px] cursor-pointer rounded-xl border border-teal-300 bg-teal-50 px-4 py-2 text-xs font-extrabold text-teal-900 dark:border-teal-500/40 dark:bg-teal-950/40 dark:text-teal-200"
                      >
                        انتقل لتحدّي كاميليون ←
                      </button>
                    )}
                  </div>

                  {puzzleChecked && (
                    <div className="mt-3 rounded-xl border border-stone-200 bg-stone-50 p-3 text-xs font-bold text-stone-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
                      {puzzleCorrect ? (
                        <p className="text-emerald-700 dark:text-emerald-400">
                          ✓ ترتيب ONEC مثالي: استغلال أ ← استغلال ب ← ربط ← مصادقة!
                        </p>
                      ) : (
                        <div className="space-y-1">
                          <p className="text-rose-700 dark:text-rose-400">
                            الترتيب الرسمي الصحيح في باريم الباك:
                          </p>
                          {blueprint.puzzleChallenge.correctStepsAr.map((s) => (
                            <p key={s}>{s}</p>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Challenge 3: Chameleon Unseen Molecule */}
              {arenaTab === 2 && (
                <div className="rounded-2xl border border-stone-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                  <p className="text-xs font-extrabold text-violet-700 dark:text-violet-300">
                    {blueprint.chameleonChallenge.moleculeNameAr}
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed font-semibold text-stone-700 dark:text-slate-300">
                    {blueprint.chameleonChallenge.scenarioAr}
                  </p>
                  <p className="mt-3 text-sm font-black text-stone-950 dark:text-white">
                    {blueprint.chameleonChallenge.questionAr}
                  </p>

                  <div className="mt-3 space-y-2">
                    {blueprint.chameleonChallenge.options.map((opt, idx) => {
                      const picked = chameleonChoice === idx;
                      const isCorrect = idx === blueprint.chameleonChallenge.correctIndex;
                      let cls =
                        'border-stone-200 bg-stone-50 text-stone-800 hover:border-teal-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200';
                      if (chameleonChoice !== null) {
                        if (isCorrect) {
                          cls =
                            'border-emerald-500 bg-emerald-50 text-emerald-950 dark:border-emerald-400 dark:bg-emerald-950/40 dark:text-emerald-100';
                        } else if (picked) {
                          cls =
                            'border-rose-500 bg-rose-50 text-rose-950 dark:border-rose-400 dark:bg-rose-950/40 dark:text-rose-100';
                        }
                      }
                      return (
                        <button
                          key={opt}
                          type="button"
                          data-testid={`chameleon-opt-${idx}`}
                          onClick={() => setChameleonChoice(idx)}
                          className={`min-h-[46px] w-full cursor-pointer rounded-xl border px-4 py-2.5 text-right text-xs font-extrabold transition-colors sm:text-sm ${cls}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>

                  {chameleonChoice !== null && (
                    <p className="mt-3 rounded-xl border border-stone-200 bg-stone-50 p-3 text-xs font-bold text-stone-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
                      {blueprint.chameleonChallenge.redPenFeedbackAr}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ================================================================
           * STEP 4: MINI-PRODUCTION VOCALE (20 SEC) + 3 ONEC RUBRIC CHECKS
           * ============================================================== */}
          {stepIdx === 3 && (
            <div data-testid="session-step-voice" className="space-y-4">
              <div className="rounded-2xl border border-stone-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <p className="text-xs font-extrabold text-teal-700 dark:text-teal-300">
                  الخطوة 4/6 · {blueprint.voicePrompt.taskTypeAr}
                </p>
                <h2 className="mt-1.5 text-base font-black text-stone-950 dark:text-white">
                  {blueprint.voicePrompt.promptAr}
                </h2>

                {/* Mic Trigger + 20s Countdown */}
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    data-testid="voice-mic-btn"
                    onClick={handleToggleVoiceMic}
                    className={`inline-flex min-h-[46px] cursor-pointer items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-black transition-colors ${
                      voiceListening
                        ? 'bg-rose-600 text-white hover:bg-rose-700'
                        : 'bg-teal-700 text-white hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950'
                    }`}
                  >
                    {voiceListening ? (
                      <MicOff className="h-4.5 w-4.5" aria-hidden="true" />
                    ) : (
                      <Mic className="h-4.5 w-4.5" aria-hidden="true" />
                    )}
                    <span>
                      {voiceListening
                        ? `إيقاف التسجيل (${voiceCountdown} ثا)`
                        : 'سجّل إجابتك بالصوت (20 ثا)'}
                    </span>
                  </button>

                  <span className="text-xs font-bold text-stone-500 tabular-nums dark:text-slate-400">
                    الحد الأقصى: 20 ثانية · بدون «ربما»
                  </span>
                </div>

                {voiceNoticeAr && (
                  <p className="mt-2.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
                    {voiceNoticeAr}
                  </p>
                )}

                {/* Transcript / Quick Fallback Box */}
                <div className="mt-3">
                  <label
                    htmlFor="voice-transcript-input"
                    className="block text-xs font-extrabold text-stone-500 dark:text-slate-400"
                  >
                    نص إجابتك (يُملأ تلقائياً بالصوت أو يمكنك تعديله بسرعة):
                  </label>
                  <textarea
                    id="voice-transcript-input"
                    data-testid="voice-transcript-input"
                    rows={2}
                    value={voiceTranscript}
                    onChange={(e) => setVoiceTranscript(e.target.value)}
                    placeholder="اكتب أو انطق جملتك العلمية هنا..."
                    className="mt-1.5 w-full rounded-xl border border-stone-300 bg-stone-50 p-3 text-sm font-semibold text-stone-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                  {voiceHasForbiddenWord && (
                    <div
                      data-testid="voice-forbidden-warning"
                      className="mt-2 flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-extrabold text-rose-900 dark:border-rose-500/40 dark:bg-rose-950/40 dark:text-rose-200"
                    >
                      <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>
                        تنبيه ONEC! استعملت كلمة محظورة في الفرضية (ربما / قد / لعل) — احذفها فوراً لتصوغ جملة جازمة.
                      </span>
                    </div>
                  )}
                </div>

                {/* Official Model Answer + 3 Visual ONEC Rubric Checkboxes */}
                <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5 dark:border-emerald-500/30 dark:bg-emerald-950/25">
                  <p className="text-xs font-extrabold text-emerald-800 dark:text-emerald-300">
                    الصياغة النموذجية ONEC للمقارنة:
                  </p>
                  <p className="mt-1 text-xs leading-relaxed font-bold text-emerald-950 dark:text-emerald-100">
                    {blueprint.voicePrompt.modelAnswerAr}
                  </p>
                </div>

                <div className="mt-4 space-y-2">
                  <p className="text-xs font-extrabold text-stone-700 dark:text-slate-300">
                    قيّم إجابتك الشفهية بصدق على 3 خانات الباريم الرسمي:
                  </p>
                  {blueprint.voicePrompt.rubricChecksAr.map((label, idx) => {
                    const checked = voiceRubricChecked.includes(idx);
                    return (
                      <button
                        key={label}
                        type="button"
                        data-testid={`voice-rubric-${idx}`}
                        onClick={() =>
                          setVoiceRubricChecked((prev) =>
                            prev.includes(idx) ? prev.filter((x) => x !== idx) : [...prev, idx],
                          )
                        }
                        className={`flex min-h-[44px] w-full cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-right text-xs font-extrabold transition-colors ${
                          checked
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-950 dark:border-emerald-400 dark:bg-emerald-950/40 dark:text-emerald-100'
                            : 'border-stone-200 bg-stone-50 text-stone-800 hover:border-teal-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                        }`}
                      >
                        <CheckCircle2
                          className={`h-4.5 w-4.5 shrink-0 ${
                            checked ? 'text-emerald-600 dark:text-emerald-400' : 'text-stone-400'
                          }`}
                          aria-hidden="true"
                        />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ================================================================
           * STEP 5: REVANCHE SUR SES ERREURS (J+3 / J+7)
           * ============================================================== */}
          {stepIdx === 4 && (
            <div data-testid="session-step-revenge" className="space-y-4">
              <div className="rounded-2xl border border-stone-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <p className="text-xs font-extrabold text-amber-700 dark:text-amber-300">
                  الخطوة 5/6 · الثأر من كارني أخطائك الشخصي (التكرار المتباعد J+3 / J+7)
                </p>
                <p className="mt-1 text-xs font-semibold text-stone-500 dark:text-slate-400">
                  أجب عن بطاقتين من أخطائك السابقة لتثبت أنك لم تعد تقع فيها:
                </p>

                <div className="mt-4 space-y-4">
                  {blueprint.revengeCards.map((card, cIdx) => {
                    const picked = revengeAnswers[card.id];
                    const answered = picked !== undefined;
                    return (
                      <div
                        key={card.id}
                        className="rounded-xl border border-stone-200 bg-stone-50/80 p-4 dark:border-slate-800 dark:bg-slate-950/60"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs font-extrabold text-stone-500 dark:text-slate-400">
                          <span>
                            بطاقة {cIdx + 1}/2 · {card.sourceLabelAr}
                          </span>
                          <span className="text-teal-700 dark:text-teal-300">
                            {card.reviewIntervalLabelAr}
                          </span>
                        </div>
                        <p className="mt-1.5 text-sm font-extrabold text-stone-950 dark:text-white">
                          {card.trapPromptAr}
                        </p>

                        <div className="mt-3 space-y-2">
                          {card.options.map((opt, oIdx) => {
                            const isPicked = picked === oIdx;
                            const isCorrect = oIdx === card.correctIndex;
                            let cls =
                              'border-stone-200 bg-white text-stone-800 hover:border-teal-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200';
                            if (answered) {
                              if (isCorrect) {
                                cls =
                                  'border-emerald-500 bg-emerald-50 text-emerald-950 dark:border-emerald-400 dark:bg-emerald-950/40 dark:text-emerald-100';
                              } else if (isPicked) {
                                cls =
                                  'border-rose-500 bg-rose-50 text-rose-950 dark:border-rose-400 dark:bg-rose-950/40 dark:text-rose-100';
                              }
                            }
                            return (
                              <button
                                key={opt}
                                type="button"
                                data-testid={`revenge-${cIdx}-opt-${oIdx}`}
                                onClick={() =>
                                  setRevengeAnswers((prev) => ({ ...prev, [card.id]: oIdx }))
                                }
                                className={`min-h-[44px] w-full cursor-pointer rounded-xl border px-3.5 py-2 text-right text-xs font-extrabold transition-colors ${cls}`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>

                        {answered && (
                          <p className="mt-2.5 text-xs font-bold text-stone-700 dark:text-slate-300">
                            قاعدة التثبيت: {card.ruleAr}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ================================================================
           * STEP 6: CLÔTURE & POINTS SAUVÉS (14:15–15:00)
           * ============================================================== */}
          {stepIdx === 5 && (
            <div data-testid="session-step-closure" className="space-y-4">
              <div className="rounded-2xl border border-teal-600/30 bg-stone-950 p-6 text-white dark:border-teal-400/35 dark:bg-slate-900">
                <div className="flex items-center gap-2 text-xs font-extrabold text-teal-300">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>تمّت جلسة اليوم بنجاح · الختام والنقاط المُنقذة</span>
                </div>

                <h2 className="mt-2 text-2xl font-black tabular-nums sm:text-3xl">
                  +{summary.totalPointsSaved.toFixed(2)} نقطة محفوظة في الباك
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-stone-300">
                  {summary.verdictAr}
                </p>

                {/* Passe 2 (Concept 6) — pacte de clôture sans culpabilité */}
                <p
                  data-testid="session-closure-pact"
                  className="mt-3 text-base font-black text-teal-200"
                >
                  مهمّة اليوم تمّت! خذ راحتك الآن بلا تأنيب ضمير
                </p>
                <p
                  data-testid="session-closure-duration"
                  className="mt-1 text-xs font-bold text-stone-300 tabular-nums"
                >
                  المدة التقديرية: ~4 دقائق · وقتك الفعلي النشط:{' '}
                  {formatMmSs(elapsedSec)}
                </p>

                <div className={`mt-5 grid gap-2.5 ${hideStreak ? 'grid-cols-2' : 'grid-cols-3'}`}>
                  <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                    <p className="text-xs font-bold text-stone-300">دقّة الجلسة</p>
                    <p className="mt-1 text-lg font-black text-teal-300 tabular-nums">
                      {summary.accuracyPct}%
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                    <p className="text-xs font-bold text-stone-300">رصيد XP</p>
                    <p className="mt-1 text-lg font-black text-amber-300 tabular-nums">
                      +{summary.xpEarned}
                    </p>
                  </div>
                  {!hideStreak && (
                    <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                      <p className="text-xs font-bold text-stone-300">السلسلة</p>
                      <p className="mt-1 inline-flex items-center gap-1 text-lg font-black text-orange-300 tabular-nums">
                        <Flame className="h-4 w-4" aria-hidden="true" />
                        <span>{streakDays}</span>
                      </p>
                    </div>
                  )}
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    data-testid="active-session-finish-btn"
                    onClick={onClose}
                    className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-teal-500 px-5 py-2.5 text-sm font-black text-slate-950 hover:bg-teal-400"
                  >
                    <ShieldCheck className="h-4.5 w-4.5" aria-hidden="true" />
                    <span>العودة إلى اليوم</span>
                  </button>
                  {onOpenShareCard && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenShareCard();
                      }}
                      className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-white/20"
                    >
                      <Share2 className="h-4 w-4" aria-hidden="true" />
                      <span>شارك نتيجتك (Story)</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Bottom Step Navigation Footer */}
      {stepIdx < 5 && (
        <footer className="shrink-0 border-t border-stone-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
          <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setStepIdx((prev) => Math.max(0, prev - 1))}
              disabled={stepIdx === 0}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-stone-200 px-3.5 py-2 text-xs font-extrabold text-stone-700 disabled:cursor-not-allowed disabled:border-stone-200 disabled:bg-stone-50 disabled:text-stone-500 dark:border-slate-700 dark:text-slate-200 dark:disabled:border-slate-700 dark:disabled:bg-slate-800 dark:disabled:text-slate-400"
            >
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
              <span>السابق</span>
            </button>

            <span className="text-xs font-extrabold text-stone-500 tabular-nums dark:text-slate-400">
              الخطوة {stepIdx + 1} من 6
            </span>

            <button
              type="button"
              data-testid="active-session-next-btn"
              onClick={handleNextStep}
              className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-xl bg-teal-700 px-5 py-2 text-xs font-black text-white hover:bg-teal-800 sm:text-sm dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
            >
              <span>{stepIdx === 4 ? 'عرض النقاط المُنقذة' : 'الخطوة التالية'}</span>
              {stepIdx === 4 ? (
                <Award className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </footer>
      )}
    </div>
  );
}
