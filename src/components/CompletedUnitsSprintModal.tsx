// src/components/CompletedUnitsSprintModal.tsx
// Focused randomized QCM Sprint modal scoped strictly to the student's completed lesson units.

import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  Shuffle,
  Volume2,
  VolumeX,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  DIFFICULTY_LABELS_AR,
  OFFICIAL_UNIT_MAP,
} from '../lib/cahierCorpus';
import type { CompletedSprintPayload } from '../lib/completedUnitsSprint';
import { playRevisionAlertSound } from '../lib/revisionAlertSound';
import { formatClock } from '../lib/methodoEngine';
import { recordKnowledgeSprintError } from '../lib/methodoGapAnalyzer';
import { unlockCaptainAudioGesture } from '../lib/arabicTts';
import {
  playVictoryChime,
  resolveQcmComboSound,
  resolveSprintVictorySound,
} from '../lib/victoryEffects';
import { CaptainAvatar, CaptainSpeech } from './CaptainCoach';

interface CompletedUnitsSprintModalProps {
  sprint: CompletedSprintPayload;
  sprintNonce: number;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
  onReshuffle: () => void;
  onFinish: (correct: number, total: number) => void;
  onGoToLessons: () => void;
  onClose: () => void;
}

export function CompletedUnitsSprintModal({
  sprint,
  sprintNonce,
  soundEnabled = true,
  onToggleSound,
  onReshuffle,
  onFinish,
  onGoToLessons,
  onClose,
}: CompletedUnitsSprintModalProps) {
  const [qIdx, setQIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [done, setDone] = useState(false);
  const [timerEnabled, setTimerEnabled] = useState(false);
  const [secLeft, setSecLeft] = useState(120);
  const [comboCount, setComboCount] = useState(0);

  // Reset sprint progress cleanly whenever a fresh random draw is generated
  useEffect(() => {
    setQIdx(0);
    setAnswers({});
    setDone(false);
    setSecLeft(120);
    setComboCount(0);
  }, [sprintNonce]);

  // Escape key closes modal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  // Optional countdown timer
  useEffect(() => {
    if (!timerEnabled || done || sprint.questions.length === 0) return;
    const t = window.setInterval(() => {
      setSecLeft((s) => {
        if (s === 1) {
          playRevisionAlertSound({ context: 'completed_units_sprint_timer' });
          return 0;
        }
        return s > 0 ? s - 1 : 0;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [timerEnabled, done, sprint.questions.length]);

  const questions = sprint.questions;
  const safeIdx = questions.length > 0 ? Math.min(qIdx, questions.length - 1) : 0;
  const current = questions[safeIdx];

  const correctCount = useMemo(
    () =>
      questions.reduce(
        (acc, q) => (answers[q.id] === q.correctIndex ? acc + 1 : acc),
        0,
      ),
    [questions, answers],
  );

  const answeredCount = useMemo(
    () => questions.filter((q) => typeof answers[q.id] === 'number').length,
    [questions, answers],
  );

  const perUnitStats = useMemo(() => {
    const map = new Map<number, { unitId: number; titre: string; correct: number; total: number }>();
    for (const q of questions) {
      const existing = map.get(q.unitId) ?? {
        unitId: q.unitId,
        titre: OFFICIAL_UNIT_MAP[q.unitId]?.titre ?? `الوحدة ${q.unitId}`,
        correct: 0,
        total: 0,
      };
      existing.total += 1;
      if (answers[q.id] === q.correctIndex) {
        existing.correct += 1;
      }
      map.set(q.unitId, existing);
    }
    return Array.from(map.values()).sort((a, b) => a.unitId - b.unitId);
  }, [questions, answers]);

  const handleSelectOption = (optIdx: number) => {
    if (!current || typeof answers[current.id] === 'number') return;
    unlockCaptainAudioGesture();
    setAnswers((prev) => ({ ...prev, [current.id]: optIdx }));
    if (optIdx === current.correctIndex) {
      const nextCombo = comboCount + 1;
      setComboCount(nextCombo);
      const comboSfx = resolveQcmComboSound(nextCombo);
      if (comboSfx) {
        playVictoryChime(comboSfx, soundEnabled);
      }
    } else {
      setComboCount(0);
      recordKnowledgeSprintError({
        source: 'qcm',
        officialUnitId: current.unitId,
        notionAr: current.notion,
        questionSnippetAr: current.question,
      });
    }
  };

  const handleNext = () => {
    if (safeIdx >= questions.length - 1) {
      setDone(true);
      const sprintSfx = resolveSprintVictorySound(correctCount, questions.length);
      if (sprintSfx) {
        playVictoryChime(sprintSfx, soundEnabled);
      } else {
        playRevisionAlertSound({ context: 'completed_units_sprint' });
      }
      onFinish(correctCount, questions.length);
    } else {
      setQIdx((i) => i + 1);
    }
  };

  const handlePrev = () => {
    setQIdx((i) => Math.max(0, i - 1));
  };

  const progressPct =
    questions.length > 0
      ? Math.round(((done ? questions.length : safeIdx + 1) / questions.length) * 100)
      : 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="اختبار سريع للوحدات المكتملة"
      data-testid="completed-sprint-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/65 p-3 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Top Modal Header */}
        <header className="flex items-start justify-between gap-3 border-b border-stone-200 bg-stone-50 px-4 py-3.5 sm:px-5 dark:border-slate-800 dark:bg-slate-950/60">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-teal-700 text-white dark:bg-teal-500 dark:text-slate-950">
                <Zap className="h-4 w-4" aria-hidden="true" />
              </span>
              <h2 className="text-sm font-extrabold text-stone-950 sm:text-base dark:text-white">
                اختبار سريع للوحدات المكتملة
              </h2>
            </div>

            {sprint.completedUnits.length > 0 ? (
              <p
                data-testid="completed-sprint-scope-summary"
                className="text-xs font-bold text-stone-600 tabular-nums dark:text-slate-400"
              >
                الوحدات المشمولة فقط:{' '}
                <span className="text-teal-800 dark:text-teal-300">
                  {sprint.completedUnits.map((u) => u.shortLabelAr).join(' · ')}
                </span>
                {' · '}
                {questions.length} سؤال عشوائي من أصل {sprint.totalAvailableCount}
              </p>
            ) : (
              <p className="text-xs font-bold text-stone-500 dark:text-slate-400">
                سبرنت مراجعة من دروسك التي أتممتها فقط
              </p>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {onToggleSound && (
              <button
                type="button"
                data-testid="completed-sprint-sfx-toggle"
                aria-pressed={soundEnabled}
                onClick={onToggleSound}
                aria-label={soundEnabled ? 'كتم مؤثرات الانتصار الصوتية' : 'تفعيل مؤثرات الانتصار الصوتية'}
                title={soundEnabled ? 'مؤثرات الانتصار مفعّلة' : 'مؤثرات الانتصار صامتة'}
                className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border transition-colors ${
                  soundEnabled
                    ? 'border-teal-500/40 bg-teal-50 text-teal-800 hover:bg-teal-100 dark:bg-teal-500/15 dark:text-teal-300'
                    : 'border-stone-200 bg-white text-stone-500 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400'
                }`}
              >
                {soundEnabled ? (
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <VolumeX className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            )}

            {questions.length > 0 && !done && (
              <button
                type="button"
                onClick={() => setTimerEnabled((v) => !v)}
                className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-extrabold transition-colors ${
                  timerEnabled
                    ? 'bg-stone-900 text-white dark:bg-slate-800'
                    : 'border border-stone-200 bg-white text-stone-700 hover:bg-stone-100 dark:hover:bg-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                }`}
              >
                <Clock className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                <span className="tabular-nums">
                  {timerEnabled ? formatClock(secLeft) : 'المؤقت'}
                </span>
              </button>
            )}

            <button
              type="button"
              data-testid="completed-sprint-close-btn"
              onClick={onClose}
              aria-label="إغلاق الاختبار السريع"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-600 transition-colors hover:bg-stone-100 hover:text-stone-950 dark:hover:text-white dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <X className="h-4.5 w-4.5" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Progress Bar */}
        {questions.length > 0 && (
          <div className="h-1.5 w-full bg-stone-100 dark:bg-slate-800">
            <div
              className="h-full bg-teal-600 transition-all duration-300 dark:bg-teal-400"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        )}

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {/* EMPTY STATE: No completed lessons yet */}
          {questions.length === 0 && (
            <div
              data-testid="completed-sprint-empty"
              className="mx-auto max-w-md space-y-4 py-4 text-center"
            >
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
                <BookOpen className="h-7 w-7" aria-hidden="true" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-lg font-extrabold text-stone-950 dark:text-white">
                  لم تُنهِ أي وحدة دراسية بعد
                </h3>
                <p className="text-sm leading-relaxed text-stone-600 dark:text-slate-300">
                  التزاماً بالتدرج المدرسي، لا نعرض لك أسئلة من دروس لم تدرسها بعد. افتح قسم{' '}
                  <strong className="text-stone-900 dark:text-white">الدروس</strong> وأكمل أول وحدة
                  لتفعيل السبرنت العشوائي الفوري.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2 pt-1">
                <button
                  type="button"
                  data-testid="completed-sprint-go-lessons-btn"
                  onClick={onGoToLessons}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
                >
                  <BookOpen className="h-4 w-4" aria-hidden="true" />
                  <span>افتح الدروس لإتمام أول وحدة</span>
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {/* FINISHED SUMMARY STATE */}
          {questions.length > 0 && done && (
            <div
              data-testid="completed-sprint-summary"
              className="space-y-4 py-2 text-center"
            >
              <div className="flex justify-center">
                <CaptainAvatar size="lg" fullBody />
              </div>
              <div className="space-y-1">
                <h3 className="text-xl font-extrabold text-stone-950 tabular-nums dark:text-white">
                  نتيجة السبرنت: {correctCount} / {questions.length} (
                  {Math.round((correctCount / questions.length) * 100)}%)
                </h3>
                <p className="text-sm font-medium text-stone-600 dark:text-slate-300">
                  {correctCount / questions.length >= 0.75
                    ? 'ممتاز يا بطل! تثبيت قوي جداً في الوحدات التي أنهيتها — واصل التقدم!'
                    : 'مراجعة رائعة! عرفت الآن النقاط التي تحتاج إعادة سريعة من دروسك المكتملة.'}
                </p>
              </div>

              {/* Per-Unit Breakdown */}
              <div className="mx-auto max-w-md space-y-1.5 text-right">
                <p className="text-xs font-extrabold text-stone-500 dark:text-slate-400">
                  تفصيل أدائك حسب الوحدات المكتملة:
                </p>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {perUnitStats.map((u) => (
                    <div
                      key={u.unitId}
                      className="flex items-center justify-between gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-bold dark:border-slate-800 dark:bg-slate-800/60"
                    >
                      <span className="truncate text-stone-800 dark:text-slate-200">
                        و{u.unitId} · {u.titre}
                      </span>
                      <span className="shrink-0 font-extrabold text-teal-700 tabular-nums dark:text-teal-400">
                        {u.correct}/{u.total}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap justify-center gap-2 pt-2">
                <button
                  type="button"
                  data-testid="completed-sprint-retry-btn"
                  onClick={onReshuffle}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
                >
                  <Shuffle className="h-4 w-4" aria-hidden="true" />
                  <span>سبرنت عشوائي جديد</span>
                </button>
                <button
                  type="button"
                  data-testid="completed-sprint-done-close-btn"
                  onClick={onClose}
                  className="min-h-[44px] cursor-pointer rounded-xl border border-stone-300 bg-white px-5 py-2.5 text-sm font-extrabold text-stone-800 transition-colors hover:bg-stone-100 dark:hover:bg-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  العودة للأقسام
                </button>
              </div>
            </div>
          )}

          {/* ACTIVE QUESTION CARD */}
          {current && !done && (
            <div data-testid="completed-sprint-question-card" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
                <span
                  data-testid="completed-sprint-question-meta"
                  data-unit-id={current.unitId}
                  className="text-stone-600 tabular-nums dark:text-slate-300"
                >
                  سؤال {safeIdx + 1} / {questions.length} ·{' '}
                  <span className="text-teal-800 dark:text-teal-300">
                    و{current.unitId}: {OFFICIAL_UNIT_MAP[current.unitId]?.titre ?? `الوحدة ${current.unitId}`}
                  </span>
                </span>
                <div className="flex items-center gap-2 tabular-nums">
                  {comboCount >= 2 && (
                    <span
                      data-testid="completed-sprint-combo-badge"
                      className="inline-flex items-center gap-0.5 text-amber-700 dark:text-amber-300"
                    >
                      <Flame className="h-3.5 w-3.5 text-orange-500" aria-hidden="true" />
                      <span>سلسلة ×{comboCount}</span>
                    </span>
                  )}
                  <span className="text-emerald-700 dark:text-emerald-400">
                    صحيح {correctCount}/{answeredCount}
                  </span>
                  <span aria-hidden="true" className="text-stone-300 dark:text-slate-600">
                    ·
                  </span>
                  <span
                    className={
                      current.difficulte === 1
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : current.difficulte === 2
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-rose-700 dark:text-rose-400'
                    }
                  >
                    {DIFFICULTY_LABELS_AR[current.difficulte]}
                  </span>
                </div>
              </div>

              <h3
                data-testid="completed-sprint-question-text"
                className="text-base font-extrabold leading-relaxed text-stone-950 sm:text-lg dark:text-white"
              >
                {current.question}
              </h3>

              {/* Options */}
              <div className="space-y-2">
                {current.options.map((opt, idx) => {
                  const picked = answers[current.id];
                  const hasAnswered = typeof picked === 'number';
                  const isPicked = picked === idx;
                  const isRight = idx === current.correctIndex;

                  let cls =
                    'border-stone-200 bg-stone-50 text-stone-900 hover:border-teal-500/60 hover:bg-white dark:hover:bg-slate-800 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-100';
                  if (hasAnswered) {
                    if (isRight) {
                      cls =
                        'border-emerald-500 bg-emerald-50 text-emerald-950 dark:border-emerald-400 dark:bg-emerald-500/20 dark:text-emerald-100';
                    } else if (isPicked) {
                      cls =
                        'border-rose-500 bg-rose-50 text-rose-950 dark:border-rose-400 dark:bg-rose-500/20 dark:text-rose-100';
                    }
                  }

                  return (
                    <button
                      key={`${current.id}-${idx}`}
                      type="button"
                      data-testid={`completed-sprint-option-${idx}`}
                      onClick={() => handleSelectOption(idx)}
                      className={`flex min-h-[46px] w-full cursor-pointer items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-right text-sm font-bold transition-colors ${cls}`}
                    >
                      <span className="leading-relaxed">{opt}</span>
                      {hasAnswered && isRight && (
                        <CheckCircle2
                          className="h-4.5 w-4.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                          aria-hidden="true"
                        />
                      )}
                      {hasAnswered && isPicked && !isRight && (
                        <XCircle
                          className="h-4.5 w-4.5 shrink-0 text-rose-600 dark:text-rose-400"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Instant Official Explanation */}
              {typeof answers[current.id] === 'number' && (
                <div data-testid="completed-sprint-explanation">
                  <CaptainSpeech
                    tone={answers[current.id] === current.correctIndex ? 'success' : 'trap'}
                    autoSpeakReaction
                    reactionKey={`completed-sprint-${sprintNonce}-${current.id}-${answers[current.id]}`}
                    label={
                      answers[current.id] === current.correctIndex
                        ? 'كوتش سينا · إجابة صحيحة!'
                        : 'كوتش سينا · تذكّر هذه النقطة من درسك'
                    }
                    message={current.explication}
                  />
                </div>
              )}

              {/* Footer Controls */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-3 dark:border-slate-800">
                <button
                  type="button"
                  data-testid="completed-sprint-reshuffle-btn"
                  onClick={onReshuffle}
                  className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-extrabold text-stone-700 transition-colors hover:bg-stone-100 dark:hover:bg-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>سحب عشوائي جديد</span>
                </button>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handlePrev}
                    disabled={safeIdx === 0}
                    aria-label="السؤال السابق"
                    className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-700 hover:bg-stone-100 dark:hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <ChevronRight className="h-4.5 w-4.5" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    data-testid="completed-sprint-next-btn"
                    onClick={handleNext}
                    className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950"
                  >
                    <span>
                      {safeIdx >= questions.length - 1
                        ? 'عرض النتيجة النهائية'
                        : 'السؤال التالي'}
                    </span>
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
