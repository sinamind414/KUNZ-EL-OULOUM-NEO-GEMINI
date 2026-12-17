// src/components/ManhadjiyaCoreLoop.tsx
// ============================================================================
// The single primary Manhadjiya training loop (3 steps, 1 skill at a time):
//   1) Règle condensée (steps + قالب الإجابة + فخ شائع)
//   2) Exercice réel : énoncé → schéma vérifié → consigne
//      · « ورقة وقلم » : chrono 04:00 non bloquant → « أنهيت المسودة ← التصحيح »
//      · « سريع على الهاتف » : micro-contrôle actif AVANT le corrigé
//   3) Corrigé officiel + grille binaire (mots-clés du barème) → score + statut
// Advanced panels stay untouched inside the parent's « مصادر متقدمة » drawer.
// ============================================================================

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Lightbulb,
  PenLine,
  RotateCcw,
  Smartphone,
  Sparkles,
  Target,
  Trophy,
  XCircle,
} from 'lucide-react';
import { MobileStickyPicker } from './MobileStickyPicker';
import { ManhadjiyaVisualDocumentCard } from './ManhadjiyaVisualDocumentCard';
import {
  buildCoreLoopSkills,
  evaluateCoreLoopCriteria,
  loadCoreLoopProgress,
  saveCoreLoopProgress,
  type CoreLoopCriterion,
  type CoreLoopExercise,
  type CoreLoopProgress,
  type CoreLoopSkill,
} from '../lib/manhadjiyaCoreLoop';

type LoopStep = 1 | 2 | 3;
type StudyMode = 'paper' | 'phone';

const PAPER_SECONDS = 4 * 60;

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const mm = Math.floor(safe / 60);
  const ss = safe % 60;
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

/** Stable shuffle (same exercise always shows the same order, no hydration churn). */
function stableShuffle<T>(items: readonly T[], seed: string): T[] {
  const arr = [...items];
  let h = 0;
  for (let i = 0; i < seed.length; i += 1) h = (h * 31 + seed.charCodeAt(i)) % 100000;
  for (let i = arr.length - 1; i > 0; i -= 1) {
    h = (h * 1103515245 + 12345) % 2147483648;
    const j = h % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export function ManhadjiyaCoreLoop() {
  const skills = useMemo<CoreLoopSkill[]>(() => buildCoreLoopSkills(), []);
  const [progress, setProgress] = useState<CoreLoopProgress>(() => loadCoreLoopProgress());

  const [skillId, setSkillId] = useState<string>(() => {
    const firstUnmastered = skills.find((s) => !progress.masteredSkillIds.includes(s.id));
    return firstUnmastered?.id ?? skills[0].id;
  });
  const [exerciseIndex, setExerciseIndex] = useState(0);
  const [step, setStep] = useState<LoopStep>(1);
  const [mode, setMode] = useState<StudyMode>('paper');
  const [secondsLeft, setSecondsLeft] = useState(PAPER_SECONDS);

  const skill = skills.find((s) => s.id === skillId) ?? skills[0];
  const exercise: CoreLoopExercise =
    skill.exercises[Math.min(exerciseIndex, skill.exercises.length - 1)] ?? skill.exercises[0];

  /* ---------------------------------------------------------------- state reset */
  const resetStepState = useCallback(() => {
    setStep(1);
    setSecondsLeft(PAPER_SECONDS);
  }, []);

  const selectSkill = (nextId: string) => {
    setSkillId(nextId);
    setExerciseIndex(0);
    resetStepState();
  };

  const gotoNextExercise = () => {
    setExerciseIndex((prev) => (prev + 1) % skill.exercises.length);
    resetStepState();
  };

  const gotoNextSkill = () => {
    const idx = skills.findIndex((s) => s.id === skill.id);
    const next = skills[(idx + 1) % skills.length];
    selectSkill(next.id);
  };

  /* -------------------------------------------------------------- paper chrono */
  useEffect(() => {
    if (step !== 2 || mode !== 'paper') return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 0 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [step, mode]);

  /* ------------------------------------------------------- progress persistence */
  const persist = useCallback((next: CoreLoopProgress) => {
    setProgress(next);
    saveCoreLoopProgress(next);
  }, []);

  const recordResult = useCallback(
    (score: number, mastered: boolean) => {
      const nextMastered = mastered
        ? Array.from(new Set([...progress.masteredSkillIds, skill.id]))
        : progress.masteredSkillIds.filter((id) => id !== skill.id);
      persist({
        masteredSkillIds: nextMastered,
        lastScoreByExerciseId: {
          ...progress.lastScoreByExerciseId,
          [exercise.id]: score,
        },
        lastExerciseIndexBySkill: {
          ...progress.lastExerciseIndexBySkill,
          [skill.id]: exerciseIndex,
        },
      });
    },
    [exercise.id, exerciseIndex, persist, progress, skill.id],
  );

  const pickerItems = useMemo(
    () =>
      skills.map((s) => ({
        id: s.id,
        prefix: `${s.order}.`,
        shortLabel: s.titleAr,
        searchText: s.verbFr,
      })),
    [skills],
  );

  return (
    <section
      data-testid="manhadjiya-core-loop"
      aria-label="مسار التدريب الأساسي: 8 مهارات منهجية"
      className="min-w-0 max-w-full space-y-3"
    >
      {/* ================= Skill selection: mobile picker + desktop rail ======= */}
      <MobileStickyPicker
        items={pickerItems}
        selectedId={skill.id}
        onSelect={selectSkill}
        ariaLabel="اختر المهارة"
        testIdPrefix="core-loop-skill"
        totalCount={skills.length}
        searchPlaceholder="ابحث عن مهارة..."
      />

      <div className="min-w-0 gap-3 lg:grid lg:grid-cols-[248px_minmax(0,1fr)] lg:items-start">
        <nav
          aria-label="مهارات المنهجية"
          data-testid="core-loop-skill-rail"
          className="hidden min-w-0 flex-col gap-1 rounded-2xl border border-stone-200 bg-white p-2 lg:flex dark:border-slate-800 dark:bg-slate-900"
        >
          {skills.map((s) => {
            const active = s.id === skill.id;
            const mastered = progress.masteredSkillIds.includes(s.id);
            return (
              <button
                key={s.id}
                type="button"
                data-testid={`core-loop-rail-skill-${s.id}`}
                aria-current={active ? 'true' : undefined}
                onClick={() => selectSkill(s.id)}
                className={`flex min-h-[40px] w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-right text-xs transition-colors ${
                  active
                    ? 'bg-teal-50 font-extrabold text-teal-950 dark:bg-teal-950/60 dark:text-teal-100'
                    : 'font-bold text-stone-700 hover:bg-stone-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <span className="shrink-0 font-mono text-[11px] tabular-nums text-teal-700 dark:text-teal-400">
                  {s.order}.
                </span>
                <span className="min-w-0 flex-1 truncate">{s.titleAr}</span>
                {mastered && (
                  <CheckCircle2
                    className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                    aria-label="مُتقنة"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* ======================= The 3-step loop body ======================== */}
        <div className="min-w-0 space-y-3">
          {/* Step indicator */}
          <ol
            className="flex items-center gap-1 rounded-xl border border-stone-200 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900"
            aria-label="خطوات الحلقة"
          >
            {[
              { id: 1 as LoopStep, label: 'القاعدة' },
              { id: 2 as LoopStep, label: 'التمرين' },
              { id: 3 as LoopStep, label: 'التصحيح' },
            ].map((s, i) => {
              const active = step === s.id;
              const done = step > s.id;
              return (
                <li key={s.id} className="min-w-0 flex-1">
                  <button
                    type="button"
                    data-testid={`core-loop-step-${s.id}`}
                    aria-current={active ? 'step' : undefined}
                    onClick={() => {
                      if (s.id === 1) resetStepState();
                      else if (s.id === 2) setStep(2);
                    }}
                    className={`flex min-h-[34px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg px-1.5 text-[11px] font-extrabold transition-colors sm:text-xs ${
                      active
                        ? 'bg-teal-700 text-white dark:bg-teal-500 dark:text-slate-950'
                        : done
                          ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                          : 'text-stone-500 dark:text-slate-400'
                    }`}
                  >
                    {done ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <span className="font-mono tabular-nums">{i + 1}</span>
                    )}
                    <span className="truncate">{s.label}</span>
                  </button>
                </li>
              );
            })}
          </ol>

          {/* Skill title */}
          <div className="min-w-0">
            <h2 className="truncate text-sm font-extrabold text-stone-950 sm:text-base dark:text-white">
              {skill.order}. {skill.titleAr}
            </h2>
            <p className="text-[11px] font-semibold text-stone-500 dark:text-slate-400">
              {skill.verbFr} · تمرين {Math.min(exerciseIndex + 1, skill.exercises.length)} من{' '}
              {skill.exercises.length}
            </p>
          </div>

          {step === 1 && <RuleStep skill={skill} onStart={() => setStep(2)} />}

          {step === 2 && (
            <PracticeStep
              exercise={exercise}
              mode={mode}
              onChangeMode={(next) => {
                setMode(next);
                setSecondsLeft(PAPER_SECONDS);
              }}
              secondsLeft={secondsLeft}
              onFinishDraft={() => setStep(3)}
            />
          )}

          {step === 3 && (
            <CorrectionStep
              exercise={exercise}
              onRecordResult={recordResult}
              onNextExercise={gotoNextExercise}
              onNextSkill={gotoNextSkill}
            />
          )}
        </div>
      </div>
    </section>
  );
}

/* ==========================================================================
 * STEP 1 — Condensed rule
 * ======================================================================== */

function RuleStep({ skill, onStart }: { skill: CoreLoopSkill; onStart: () => void }) {
  const { rule } = skill;
  return (
    <div data-testid="core-loop-rule-step" className="min-w-0 space-y-2.5">
      <article className="space-y-2 rounded-2xl border border-stone-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="flex items-center gap-1.5 text-xs font-extrabold text-teal-800 dark:text-teal-300">
          <Target className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          القاعدة في دقيقة
        </h3>
        <p className="text-xs font-semibold leading-relaxed text-stone-700 dark:text-slate-300">
          {rule.definitionAr}
        </p>
        <ol className="space-y-1">
          {rule.stepsAr.map((s, i) => (
            <li
              key={`${rule.id}-step-${i}`}
              className="flex items-start gap-1.5 text-xs font-semibold leading-relaxed text-stone-800 dark:text-slate-200"
            >
              <span className="mt-0.5 shrink-0 rounded bg-teal-50 px-1 font-mono text-[10px] font-extrabold tabular-nums text-teal-800 dark:bg-teal-950/60 dark:text-teal-300">
                {i + 1}
              </span>
              <span className="min-w-0">{s}</span>
            </li>
          ))}
        </ol>
      </article>

      <article className="space-y-1.5 rounded-2xl border border-sky-200 bg-sky-50/60 p-3.5 dark:border-sky-500/30 dark:bg-sky-950/30">
        <h3 className="flex items-center gap-1.5 text-xs font-extrabold text-sky-900 dark:text-sky-200">
          <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          قالب الإجابة
        </h3>
        <p className="whitespace-pre-line text-xs font-semibold leading-relaxed text-sky-950 dark:text-sky-100">
          {rule.templateAr}
        </p>
      </article>

      <article className="space-y-1.5 rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 dark:border-amber-500/30 dark:bg-amber-950/30">
        <h3 className="flex items-center gap-1.5 text-xs font-extrabold text-amber-900 dark:text-amber-200">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          الفخ الشائع
        </h3>
        <p className="whitespace-pre-line text-xs font-semibold leading-relaxed text-amber-950 dark:text-amber-100">
          {rule.trapAr}
        </p>
      </article>

      <button
        type="button"
        data-testid="core-loop-understood-start"
        onClick={onStart}
        className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-sm font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
      >
        <span>فهمت القاعدة ← ابدأ التطبيق</span>
        <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
      </button>
    </div>
  );
}

/* ==========================================================================
 * STEP 2 — Real exercise: énoncé → schéma → consigne (+ 2 modes)
 * ======================================================================== */

interface PracticeStepProps {
  exercise: CoreLoopExercise;
  mode: StudyMode;
  onChangeMode: (next: StudyMode) => void;
  secondsLeft: number;
  onFinishDraft: () => void;
}

function PracticeStep({ exercise, mode, onChangeMode, secondsLeft, onFinishDraft }: PracticeStepProps) {
  return (
    <div data-testid="core-loop-practice-step" className="min-w-0 space-y-2.5">
      <article className="space-y-2 rounded-2xl border border-stone-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <span className="rounded-md bg-stone-100 px-1.5 py-0.5 text-[10px] font-extrabold text-stone-600 dark:bg-slate-800 dark:text-slate-300">
            {exercise.badgeAr}
          </span>
          <span className="text-[11px] font-bold text-stone-400 dark:text-slate-500">
            {exercise.source === 'lab'
              ? 'مختبر'
              : exercise.source === 'case'
                ? 'حالة سلسلة'
                : exercise.source === 'model'
                  ? 'نموذج مصحّح'
                  : exercise.source === 'solved'
                    ? 'تمرين محلول'
                    : exercise.source === 'morafik'
                      ? 'موضوع المرافق'
                      : exercise.source === 'active'
                        ? 'مسعى علمي'
                        : 'تدريب'}
          </span>
        </div>

        <h3 className="text-xs font-extrabold leading-relaxed text-stone-950 sm:text-sm dark:text-white">
          {exercise.titleAr}
        </h3>

        <p className="whitespace-pre-line text-xs font-semibold leading-relaxed text-stone-700 dark:text-slate-300">
          {exercise.contextAr}
        </p>

        {exercise.documentSummaryAr && (
          <p className="rounded-lg bg-stone-50 px-2.5 py-1.5 text-[11px] font-semibold leading-relaxed text-stone-600 dark:bg-slate-800/60 dark:text-slate-300">
            {exercise.documentSummaryAr}
          </p>
        )}
      </article>

      <ManhadjiyaVisualDocumentCard
        bundle={exercise.visual}
        testId="core-loop-visual-doc"
      />

      <article className="space-y-1.5 rounded-2xl border border-teal-200 bg-teal-50/60 p-3.5 dark:border-teal-500/30 dark:bg-teal-950/25">
        <h3 className="text-xs font-extrabold text-teal-900 dark:text-teal-200">التعليمة</h3>
        <p className="whitespace-pre-line text-xs font-semibold leading-relaxed text-teal-950 dark:text-teal-100">
          {exercise.consigneAr}
        </p>
      </article>

      {/* Mode switch */}
      <div
        role="tablist"
        aria-label="نمط الإجابة"
        className="grid grid-cols-2 gap-1.5 rounded-xl border border-stone-200 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'paper'}
          data-testid="core-loop-mode-paper"
          onClick={() => onChangeMode('paper')}
          className={`inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-extrabold transition-colors ${
            mode === 'paper'
              ? 'bg-teal-700 text-white dark:bg-teal-500 dark:text-slate-950'
              : 'text-stone-600 hover:bg-stone-100 dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          <PenLine className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          ورقة وقلم
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'phone'}
          data-testid="core-loop-mode-phone"
          onClick={() => onChangeMode('phone')}
          className={`inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-extrabold transition-colors ${
            mode === 'phone'
              ? 'bg-teal-700 text-white dark:bg-teal-500 dark:text-slate-950'
              : 'text-stone-600 hover:bg-stone-100 dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          <Smartphone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          سريع على الهاتف
        </button>
      </div>

      {mode === 'paper' ? (
        <div
          data-testid="core-loop-paper-panel"
          className="space-y-2 rounded-2xl border border-stone-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-stone-700 dark:text-slate-200">
              <Clock className="h-3.5 w-3.5 shrink-0 text-teal-700 dark:text-teal-400" aria-hidden="true" />
              مؤقّت المسوّدة
            </span>
            <span
              data-testid="core-loop-paper-timer"
              dir="ltr"
              className={`font-mono text-base font-extrabold tabular-nums ${
                secondsLeft === 0 ? 'text-amber-700 dark:text-amber-400' : 'text-stone-900 dark:text-white'
              }`}
            >
              {formatClock(secondsLeft)}
            </span>
          </div>
          <p className="text-[11px] font-semibold leading-relaxed text-stone-500 dark:text-slate-400">
            {secondsLeft === 0
              ? 'انتهى الوقت — تابع التصحيح عندما تكون جاهزاً (المؤقّت غير مُلزم).'
              : 'اكتب جوابك على الورق بالخطوات، ثم انتقل إلى التصحيح. المؤقّت إرشادي فقط ولا يمنعك من المتابعة.'}
          </p>
          <button
            type="button"
            data-testid="core-loop-finish-draft"
            onClick={onFinishDraft}
            className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-sm font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
          >
            <span>أنهيت المسودة ← التصحيح</span>
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <QuickCheckPanel exercise={exercise} onPassed={onFinishDraft} />
      )}
    </div>
  );
}

/* ==========================================================================
 * STEP 2 (phone mode) — active micro-check BEFORE the corrigé
 * ======================================================================== */

function QuickCheckPanel({
  exercise,
  onPassed,
}: {
  exercise: CoreLoopExercise;
  onPassed: () => void;
}) {
  const check = exercise.quickCheck;

  if (check.kind === 'native' && exercise.nativeCheck?.kind === 'classify') {
    return <ClassifyCheck exercise={exercise} onPassed={onPassed} />;
  }
  if (check.kind === 'native' && exercise.nativeCheck?.kind === 'hypothesis') {
    return <HypothesisCheck exercise={exercise} onPassed={onPassed} />;
  }
  if (check.kind === 'micro_order' && check.orderAr) {
    return <OrderCheck exercise={exercise} orderAr={check.orderAr} onPassed={onPassed} />;
  }
  if (check.kind === 'micro_tick' && check.itemsAr) {
    return (
      <TickCheck
        exercise={exercise}
        itemsAr={check.itemsAr}
        distractorsAr={check.distractorsAr ?? []}
        onPassed={onPassed}
      />
    );
  }
  return null;
}

function CheckShell({
  titleAr,
  hintAr,
  children,
}: {
  titleAr: string;
  hintAr: string;
  children: React.ReactNode;
}) {
  return (
    <div
      data-testid="core-loop-quick-check"
      className="space-y-2.5 rounded-2xl border border-violet-200 bg-violet-50/50 p-3.5 dark:border-violet-500/30 dark:bg-violet-950/25"
    >
      <h3 className="flex items-center gap-1.5 text-xs font-extrabold text-violet-900 dark:text-violet-200">
        <Lightbulb className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        {titleAr}
      </h3>
      <p className="text-[11px] font-semibold leading-relaxed text-violet-900/80 dark:text-violet-200/80">
        {hintAr}
      </p>
      {children}
    </div>
  );
}

function ClassifyCheck({
  exercise,
  onPassed,
}: {
  exercise: CoreLoopExercise;
  onPassed: () => void;
}) {
  const native = exercise.nativeCheck;
  const [choice, setChoice] = useState<string | null>(null);
  const [wrong, setWrong] = useState(false);
  if (!native || native.kind !== 'classify') return null;

  const passed = choice === native.correctAr;

  return (
    <CheckShell
      titleAr="صنّف قبل أن ترى التصحيح"
      hintAr="اقرأ الجملة، ثم اختر التصنيف الصحيح. التصحيح يُفتح فقط بعد إجابة صحيحة."
    >
      <div className="space-y-1.5">
        {native.optionsAr.map((option) => {
          const selected = choice === option;
          return (
            <button
              key={option}
              type="button"
              data-testid={`core-loop-classify-${option}`}
              aria-pressed={selected}
              onClick={() => {
                setChoice(option);
                setWrong(option !== native.correctAr);
              }}
              className={`flex min-h-[40px] w-full cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-1.5 text-right text-xs font-extrabold transition-colors ${
                selected && option === native.correctAr
                  ? 'border-emerald-400 bg-emerald-50 text-emerald-900 dark:border-emerald-500/50 dark:bg-emerald-950/50 dark:text-emerald-100'
                  : selected
                    ? 'border-rose-400 bg-rose-50 text-rose-900 dark:border-rose-500/50 dark:bg-rose-950/50 dark:text-rose-100'
                    : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <span>{option}</span>
              {selected && option === native.correctAr && (
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              {selected && option !== native.correctAr && (
                <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>

      {wrong && (
        <p
          role="status"
          className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold leading-relaxed text-rose-900 dark:border-rose-500/35 dark:bg-rose-950/35 dark:text-rose-100"
        >
          ليس هذا التصنيف. أعد قراءة الجملة: هل تصف تغيّراً بالأرقام، أم تشرح سبباً، أم تستخلص نتيجة؟
        </p>
      )}

      {passed && (
        <>
          <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold leading-relaxed text-emerald-950 dark:border-emerald-500/35 dark:bg-emerald-950/35 dark:text-emerald-100">
            {native.explainAr}
          </p>
          <button
            type="button"
            data-testid="core-loop-quick-passed-next"
            onClick={onPassed}
            className="inline-flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-sm font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
          >
            <span>انتقل إلى التصحيح الرسمي</span>
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>
        </>
      )}
    </CheckShell>
  );
}

function HypothesisCheck({
  exercise,
  onPassed,
}: {
  exercise: CoreLoopExercise;
  onPassed: () => void;
}) {
  const native = exercise.nativeCheck;
  const [hypId, setHypId] = useState<string | null>(null);
  const [justId, setJustId] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  if (!native || native.kind !== 'hypothesis') return null;

  const hypOk = hypId === native.correctHypothesisId;
  const justOk = native.justificationsAr.find((j) => j.id === justId)?.isCorrect === true;
  const passed = hypOk && justOk;

  return (
    <CheckShell
      titleAr="صادق على الفرضية قبل التصحيح"
      hintAr="اختر الفرضية التي تدعمها النتيجة التجريبية، ثم اختر التعليل المبني على الدليل."
    >
      <div className="space-y-1.5">
        <p className="text-[11px] font-extrabold text-violet-900 dark:text-violet-200">الفرضيات</p>
        {native.hypothesesAr.map((h) => (
          <button
            key={h.id}
            type="button"
            data-testid={`core-loop-hyp-${h.id}`}
            aria-pressed={hypId === h.id}
            onClick={() => {
              setHypId(h.id);
              setChecked(false);
            }}
            className={`block min-h-[38px] w-full cursor-pointer rounded-lg border px-3 py-1.5 text-right text-[11px] font-bold leading-relaxed transition-colors ${
              hypId === h.id
                ? 'border-violet-500 bg-violet-100 text-violet-950 dark:border-violet-400 dark:bg-violet-900/50 dark:text-violet-50'
                : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            {h.labelAr}
          </button>
        ))}
      </div>

      <div className="space-y-1.5">
        <p className="text-[11px] font-extrabold text-violet-900 dark:text-violet-200">التعليل</p>
        {native.justificationsAr.map((j) => (
          <button
            key={j.id}
            type="button"
            data-testid={`core-loop-just-${j.id}`}
            aria-pressed={justId === j.id}
            onClick={() => {
              setJustId(j.id);
              setChecked(false);
            }}
            className={`block min-h-[38px] w-full cursor-pointer rounded-lg border px-3 py-1.5 text-right text-[11px] font-bold leading-relaxed transition-colors ${
              justId === j.id
                ? 'border-violet-500 bg-violet-100 text-violet-950 dark:border-violet-400 dark:bg-violet-900/50 dark:text-violet-50'
                : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            {j.textAr}
          </button>
        ))}
      </div>

      {!passed && (
        <button
          type="button"
          data-testid="core-loop-hyp-validate"
          disabled={!hypId || !justId}
          onClick={() => setChecked(true)}
          className="inline-flex min-h-[40px] w-full cursor-pointer items-center justify-center rounded-xl border border-violet-300 bg-white px-3 py-1.5 text-xs font-extrabold text-violet-900 transition-colors hover:bg-violet-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-violet-500/40 dark:bg-slate-900 dark:text-violet-200 dark:hover:bg-violet-950/40"
        >
          تحقّق من اختياري
        </button>
      )}

      {checked && !passed && (
        <p
          role="status"
          className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold leading-relaxed text-rose-900 dark:border-rose-500/35 dark:bg-rose-950/35 dark:text-rose-100"
        >
          {!hypOk && !justOk
            ? 'الفرضية والتعليل غير مطابقين للنتيجة. أعد مقارنة المعطيات التجريبية بالفرضيتين.'
            : !hypOk
              ? 'التعليل صحيح لكن الفرضية ليست التي تدعمها النتيجة.'
              : 'الفرضية صحيحة لكن التعليل غير مبني على دليل الوثيقة.'}
        </p>
      )}

      {passed && (
        <>
          <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold leading-relaxed text-emerald-950 dark:border-emerald-500/35 dark:bg-emerald-950/35 dark:text-emerald-100">
            {native.explainAr}
          </p>
          <button
            type="button"
            data-testid="core-loop-quick-passed-next"
            onClick={onPassed}
            className="inline-flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-sm font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
          >
            <span>انتقل إلى التصحيح الرسمي</span>
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>
        </>
      )}
    </CheckShell>
  );
}

function OrderCheck({
  exercise,
  orderAr,
  onPassed,
}: {
  exercise: CoreLoopExercise;
  orderAr: string[];
  onPassed: () => void;
}) {
  const shuffled = useMemo(() => stableShuffle(orderAr, exercise.id), [orderAr, exercise.id]);
  const [picked, setPicked] = useState<string[]>([]);
  const [checked, setChecked] = useState(false);

  const passed = picked.length === orderAr.length && picked.every((s, i) => s === orderAr[i]);

  return (
    <CheckShell
      titleAr="رتّب خطوات الجواب قبل التصحيح"
      hintAr="اضغط الخطوات بالترتيب الصحيح من الأولى إلى الأخيرة. اضغط خطوة مختارة لإزالتها."
    >
      <div className="space-y-1.5">
        {shuffled.map((item) => {
          const pos = picked.indexOf(item);
          return (
            <button
              key={item}
              type="button"
              data-testid={`core-loop-order-item-${shuffled.indexOf(item)}`}
              aria-pressed={pos >= 0}
              onClick={() => {
                setChecked(false);
                setPicked((prev) =>
                  prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item],
                );
              }}
              className={`flex min-h-[40px] w-full cursor-pointer items-start gap-2 rounded-lg border px-2.5 py-1.5 text-right text-[11px] font-bold leading-relaxed transition-colors ${
                pos >= 0
                  ? 'border-violet-500 bg-violet-100 text-violet-950 dark:border-violet-400 dark:bg-violet-900/50 dark:text-violet-50'
                  : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <span
                className={`mt-0.5 shrink-0 rounded px-1 font-mono text-[10px] font-extrabold tabular-nums ${
                  pos >= 0
                    ? 'bg-violet-600 text-white dark:bg-violet-400 dark:text-slate-950'
                    : 'bg-stone-100 text-stone-500 dark:bg-slate-800 dark:text-slate-400'
                }`}
              >
                {pos >= 0 ? pos + 1 : '·'}
              </span>
              <span className="min-w-0">{item}</span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          data-testid="core-loop-order-check"
          disabled={picked.length !== orderAr.length}
          onClick={() => setChecked(true)}
          className="inline-flex min-h-[40px] flex-1 cursor-pointer items-center justify-center rounded-xl border border-violet-300 bg-white px-3 py-1.5 text-xs font-extrabold text-violet-900 transition-colors hover:bg-violet-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-violet-500/40 dark:bg-slate-900 dark:text-violet-200 dark:hover:bg-violet-950/40"
        >
          تحقّق من الترتيب ({picked.length}/{orderAr.length})
        </button>
        {picked.length > 0 && (
          <button
            type="button"
            data-testid="core-loop-order-reset"
            onClick={() => {
              setPicked([]);
              setChecked(false);
            }}
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-1 rounded-xl border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-extrabold text-stone-600 transition-colors hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            إعادة
          </button>
        )}
      </div>

      {checked && !passed && (
        <p
          role="status"
          className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold leading-relaxed text-rose-900 dark:border-rose-500/35 dark:bg-rose-950/35 dark:text-rose-100"
        >
          الترتيب غير مطابق بعد. تذكّر القاعدة: قراءة الوثيقة والتعريف أولاً، ثم الوصف بالأرقام، ثم
          الاستنتاج في الأخير.
        </p>
      )}

      {passed && (
        <button
          type="button"
          data-testid="core-loop-quick-passed-next"
          onClick={onPassed}
          className="inline-flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-sm font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
        >
          <span>ترتيب صحيح ← التصحيح الرسمي</span>
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
        </button>
      )}
    </CheckShell>
  );
}

function TickCheck({
  exercise,
  itemsAr,
  distractorsAr,
  onPassed,
}: {
  exercise: CoreLoopExercise;
  itemsAr: string[];
  distractorsAr: string[];
  onPassed: () => void;
}) {
  const options = useMemo(
    () => stableShuffle([...itemsAr, ...distractorsAr], `${exercise.id}-tick`),
    [distractorsAr, exercise.id, itemsAr],
  );
  const [ticks, setTicks] = useState<Record<string, boolean>>({});
  const [checked, setChecked] = useState(false);

  const missing = itemsAr.filter((item) => !ticks[item]);
  const wronglyTicked = distractorsAr.filter((item) => ticks[item]);
  const passed = missing.length === 0 && wronglyTicked.length === 0;

  return (
    <CheckShell
      titleAr="اختر العناصر الإلزامية فقط"
      hintAr="ضع علامة على كل عنصر يجب أن يظهر في الجواب، ولا تختر العناصر التي تمثّل خطأً منهجياً."
    >
      <div className="space-y-1.5">
        {options.map((option, i) => {
          const ticked = Boolean(ticks[option]);
          return (
            <button
              key={option}
              type="button"
              data-testid={`core-loop-tick-${i}`}
              aria-pressed={ticked}
              onClick={() => {
                setChecked(false);
                setTicks((prev) => ({ ...prev, [option]: !prev[option] }));
              }}
              className={`flex min-h-[40px] w-full cursor-pointer items-start gap-2 rounded-lg border px-2.5 py-1.5 text-right text-[11px] font-bold leading-relaxed transition-colors ${
                ticked
                  ? 'border-violet-500 bg-violet-100 text-violet-950 dark:border-violet-400 dark:bg-violet-900/50 dark:text-violet-50'
                  : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <span
                className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[10px] font-extrabold ${
                  ticked
                    ? 'border-violet-600 bg-violet-600 text-white dark:border-violet-400 dark:bg-violet-400 dark:text-slate-950'
                    : 'border-stone-300 bg-white dark:border-slate-600 dark:bg-slate-900'
                }`}
                aria-hidden="true"
              >
                {ticked ? '✓' : ''}
              </span>
              <span className="min-w-0">{option}</span>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        data-testid="core-loop-tick-check"
        disabled={Object.values(ticks).every((v) => !v)}
        onClick={() => setChecked(true)}
        className="inline-flex min-h-[40px] w-full cursor-pointer items-center justify-center rounded-xl border border-violet-300 bg-white px-3 py-1.5 text-xs font-extrabold text-violet-900 transition-colors hover:bg-violet-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-violet-500/40 dark:bg-slate-900 dark:text-violet-200 dark:hover:bg-violet-950/40"
      >
        تحقّق من اختياراتي
      </button>

      {checked && !passed && (
        <p
          role="status"
          className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold leading-relaxed text-rose-900 dark:border-rose-500/35 dark:bg-rose-950/35 dark:text-rose-100"
        >
          {wronglyTicked.length > 0
            ? 'اخترت عنصراً يمثّل خطأً منهجياً (فخ شائع). أزل علامته.'
            : `بقيت ${missing.length} عنصراً إلزامياً دون اختيار.`}
        </p>
      )}

      {passed && (
        <button
          type="button"
          data-testid="core-loop-quick-passed-next"
          onClick={onPassed}
          className="inline-flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-sm font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
        >
          <span>اختيار صحيح ← التصحيح الرسمي</span>
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
        </button>
      )}
    </CheckShell>
  );
}

/* ==========================================================================
 * STEP 3 — Official corrigé + binary rubric grid + score/status
 * ======================================================================== */

function CorrectionStep({
  exercise,
  onRecordResult,
  onNextExercise,
  onNextSkill,
}: {
  exercise: CoreLoopExercise;
  onRecordResult: (score: number, mastered: boolean) => void;
  onNextExercise: () => void;
  onNextSkill: () => void;
}) {
  const [ticks, setTicks] = useState<Record<string, boolean>>({});

  const { total, tickedCount, score, trapOk, mastered } = evaluateCoreLoopCriteria(
    exercise.criteria,
    ticks,
  );

  const toggle = (criterion: CoreLoopCriterion) => {
    const next = { ...ticks, [criterion.id]: !ticks[criterion.id] };
    setTicks(next);
    const nextResult = evaluateCoreLoopCriteria(exercise.criteria, next);
    onRecordResult(nextResult.score, nextResult.mastered);
  };

  return (
    <div data-testid="core-loop-correction-step" className="min-w-0 space-y-2.5">
      <article className="space-y-2 rounded-2xl border border-emerald-200 bg-emerald-50/40 p-3.5 dark:border-emerald-500/30 dark:bg-emerald-950/20">
        <h3 className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-900 dark:text-emerald-200">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          التصحيح الرسمي
        </h3>

        {exercise.modelStepsAr && exercise.modelStepsAr.length > 0 ? (
          <ol className="space-y-1.5">
            {exercise.modelStepsAr.map((s, i) => (
              <li key={`${exercise.id}-ms-${i}`} className="space-y-0.5">
                <span className="block text-[11px] font-extrabold text-emerald-900 dark:text-emerald-300">
                  {s.labelAr}
                </span>
                <span className="block whitespace-pre-line text-xs font-semibold leading-relaxed text-stone-800 dark:text-slate-200">
                  {s.contentAr}
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="whitespace-pre-line text-xs font-semibold leading-relaxed text-stone-800 dark:text-slate-200">
            {exercise.modelAnswerAr}
          </p>
        )}
      </article>

      <article className="space-y-2 rounded-2xl border border-stone-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <h3 className="text-xs font-extrabold text-stone-900 dark:text-white">
            شبكة التحقق الذاتي (نعم / لا)
          </h3>
          <span
            data-testid="core-loop-score"
            className="rounded-md bg-stone-100 px-1.5 py-0.5 font-mono text-[11px] font-extrabold tabular-nums text-stone-700 dark:bg-slate-800 dark:text-slate-200"
          >
            {score}%
          </span>
        </div>

        <div className="space-y-1.5">
          {exercise.criteria.map((criterion) => {
            const ticked = Boolean(ticks[criterion.id]);
            return (
              <button
                key={criterion.id}
                type="button"
                data-testid={`core-loop-criterion-${criterion.id}`}
                aria-pressed={ticked}
                onClick={() => toggle(criterion)}
                className={`flex w-full cursor-pointer items-start justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-right text-[11px] leading-relaxed transition-colors ${
                  ticked
                    ? 'border-emerald-300 bg-emerald-50/80 text-emerald-950 dark:border-emerald-500/40 dark:bg-emerald-950/40 dark:text-emerald-100'
                    : 'border-stone-200 bg-stone-50/70 text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                <span className="flex min-w-0 items-start gap-1.5">
                  {ticked ? (
                    <CheckCircle2
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                      aria-hidden="true"
                    />
                  ) : (
                    <XCircle
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-stone-400 dark:text-slate-500"
                      aria-hidden="true"
                    />
                  )}
                  <span className="font-semibold">{criterion.labelAr}</span>
                </span>
                {criterion.isTrap && (
                  <span className="shrink-0 rounded bg-amber-100 px-1 py-0.5 text-[10px] font-extrabold text-amber-900 dark:bg-amber-500/20 dark:text-amber-200">
                    فخ
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div
          data-testid="core-loop-status"
          className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-extrabold ${
            mastered
              ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-950/40 dark:text-emerald-200'
              : 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-500/40 dark:bg-amber-950/40 dark:text-amber-200'
          }`}
        >
          {mastered ? (
            <>
              <Trophy className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>مُتقنة — {tickedCount}/{total} معيار</span>
            </>
          ) : (
            <>
              <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                تحتاج إعادة — {tickedCount}/{total} معيار
                {!trapOk ? ' (فخ شائع لم يُتجنّب)' : ''}
              </span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="core-loop-next-exercise"
            onClick={onNextExercise}
            className="inline-flex min-h-[40px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-extrabold text-stone-800 transition-colors hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            تمرين آخر
          </button>
          <button
            type="button"
            data-testid="core-loop-next-skill"
            onClick={onNextSkill}
            className="inline-flex min-h-[40px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-3 py-1.5 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
          >
            <span>المهارة التالية</span>
            <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </button>
        </div>
      </article>
    </div>
  );
}
