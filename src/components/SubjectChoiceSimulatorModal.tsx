// src/components/SubjectChoiceSimulatorModal.tsx
// Vague 3: Simulateur Jour J "كيف تختار موضوع الباك؟ (الموضوع 1 مقابل الموضوع 2 · 3 دقائق)"
// Includes:
// 1. Live 03:00 decision trainer across 4 realistic Algerian BAC SVT exam pairs (Ex.3 8-pts priority).
// 2. Official 4h30 time-management plan (270 minutes).
// 3. Interactive persisted Jour J material checklist.
// 4. Viral TikTok / Instagram Story share & caption copy.

import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Backpack,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Pause,
  Play,
  RotateCcw,
  Scale,
  Share2,
  Sparkles,
  X,
} from 'lucide-react';
import {
  BAC_4H30_SCHEDULE,
  BAC_SUBJECT_CHOICE_SCENARIOS,
  JOUR_J_MATERIAL_CHECKLIST,
  buildJourJViralCaptionAr,
  evaluateSubjectChoiceDecision,
  loadJourJMaterialChecked,
  toggleJourJMaterialItem,
  type SubjectChoiceEvaluation,
} from '../lib/subjectChoiceSimulatorEngine';

interface SubjectChoiceSimulatorModalProps {
  open: boolean;
  wilayaNameAr?: string;
  onClose: () => void;
  onCompleteSimulator?: (optimalHits: number, totalPlayed: number) => void;
  onOpenShareCard?: () => void;
}

const SIM_SECONDS = 3 * 60; // 3 minutes

function formatMmSs(sec: number): string {
  const safe = Math.max(0, sec);
  const mm = String(Math.floor(safe / 60)).padStart(2, '0');
  const ss = String(safe % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function SubjectChoiceSimulatorModal({
  open,
  wilayaNameAr,
  onClose,
  onCompleteSimulator,
  onOpenShareCard,
}: SubjectChoiceSimulatorModalProps) {
  const [tab, setTab] = useState<'choice' | 'schedule' | 'materials'>('choice');
  const [scenarioIdx, setScenarioIdx] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(SIM_SECONDS);
  const [timerRunning, setTimerRunning] = useState(false);
  const [evaluations, setEvaluations] = useState<Record<string, SubjectChoiceEvaluation>>({});
  const [materialCheckedIds, setMaterialCheckedIds] = useState<string[]>(() =>
    loadJourJMaterialChecked(),
  );
  const [copiedCaption, setCopiedCaption] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTab('choice');
    setScenarioIdx(0);
    setSecondsLeft(SIM_SECONDS);
    setTimerRunning(false);
    setEvaluations({});
    setMaterialCheckedIds(loadJourJMaterialChecked());
    setCopiedCaption(false);
  }, [open]);

  useEffect(() => {
    if (!open || !timerRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [open, timerRunning]);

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

  const scenario = BAC_SUBJECT_CHOICE_SCENARIOS[scenarioIdx] ?? BAC_SUBJECT_CHOICE_SCENARIOS[0];
  const currentEval = evaluations[scenario.id] ?? null;

  const stats = useMemo(() => {
    const entries = Object.values(evaluations);
    const totalPlayed = entries.length;
    const optimalHits = entries.filter((e) => e.isOptimal).length;
    return { totalPlayed, optimalHits };
  }, [evaluations]);

  if (!open) return null;

  const handleChoose = (choice: 'subject1' | 'subject2') => {
    const result = evaluateSubjectChoiceDecision(scenario, choice);
    const nextMap = { ...evaluations, [scenario.id]: result };
    setEvaluations(nextMap);

    const entries = Object.values(nextMap);
    if (entries.length === BAC_SUBJECT_CHOICE_SCENARIOS.length) {
      const hits = entries.filter((e) => e.isOptimal).length;
      onCompleteSimulator?.(hits, entries.length);
    }
  };

  const handleNextScenario = () => {
    setScenarioIdx((prev) => (prev + 1) % BAC_SUBJECT_CHOICE_SCENARIOS.length);
  };

  const handleToggleMaterial = (id: string) => {
    setMaterialCheckedIds(toggleJourJMaterialItem(id));
  };

  const handleCopyViralCaption = async () => {
    const text = buildJourJViralCaptionAr({
      optimalHits: Math.max(1, stats.optimalHits),
      totalPlayed: Math.max(1, stats.totalPlayed),
      wilayaNameAr,
    });
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCaption(true);
      window.setTimeout(() => setCopiedCaption(false), 2500);
    } catch {
      // Fallback silently if clipboard restricted
    }
  };

  return (
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-labelledby="jourj-simulator-title"
      data-testid="jour-j-simulator-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-2.5 backdrop-blur-sm sm:p-4"
    >
      <div className="flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* HEADER */}
        <header className="flex items-center justify-between gap-3 border-b border-stone-200 bg-stone-50/90 px-4 py-3.5 sm:px-6 dark:border-slate-800 dark:bg-slate-950/80">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-teal-800 dark:text-teal-300">
              <Scale className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>محاكي يوم الباك (أفريل – جوان · 3 دقائق)</span>
            </div>
            <h2
              id="jourj-simulator-title"
              className="mt-0.5 text-lg font-black text-stone-900 sm:text-xl dark:text-white"
            >
              كيف تختار موضوع الباك؟ (الموضوع 1 مقابل الموضوع 2)
            </h2>
          </div>

          <button
            type="button"
            data-testid="jourj-close-btn"
            onClick={onClose}
            aria-label="إغلاق محاكي يوم الباك"
            className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-600 transition-colors hover:bg-stone-100 hover:text-stone-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        {/* TABS + LIVE 03:00 TIMER */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 bg-white px-4 py-2.5 sm:px-6 dark:border-slate-800 dark:bg-slate-900">
          <div
            role="tablist"
            aria-label="أقسام محاكي يوم الباك"
            className="inline-flex flex-wrap rounded-xl border border-stone-200 bg-stone-100 p-1 dark:border-slate-700 dark:bg-slate-800"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'choice'}
              data-testid="jourj-tab-choice"
              onClick={() => setTab('choice')}
              className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-extrabold transition-colors ${
                tab === 'choice'
                  ? 'bg-teal-700 text-white dark:bg-teal-500 dark:text-slate-950'
                  : 'text-stone-700 hover:text-stone-950 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              الموضوع 1 مقابل 2 ({stats.optimalHits}/{BAC_SUBJECT_CHOICE_SCENARIOS.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'schedule'}
              data-testid="jourj-tab-schedule"
              onClick={() => setTab('schedule')}
              className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-extrabold transition-colors ${
                tab === 'schedule'
                  ? 'bg-teal-700 text-white dark:bg-teal-500 dark:text-slate-950'
                  : 'text-stone-700 hover:text-stone-950 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              تسيير 4سا30
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'materials'}
              data-testid="jourj-tab-materials"
              onClick={() => setTab('materials')}
              className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-extrabold transition-colors ${
                tab === 'materials'
                  ? 'bg-teal-700 text-white dark:bg-teal-500 dark:text-slate-950'
                  : 'text-stone-700 hover:text-stone-950 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              عتاد القاعة ({materialCheckedIds.length}/{JOUR_J_MATERIAL_CHECKLIST.length})
            </button>
          </div>

          {tab === 'choice' && (
            <div className="flex items-center gap-1.5">
              <span
                dir="ltr"
                data-testid="jourj-timer-display"
                className="rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 font-mono text-xs font-black tabular-nums text-stone-900 dark:border-slate-700 dark:bg-slate-800 dark:text-teal-300"
              >
                {formatMmSs(secondsLeft)}
              </span>
              <button
                type="button"
                data-testid="jourj-timer-toggle"
                onClick={() => setTimerRunning((prev) => !prev)}
                className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg bg-teal-700 px-2.5 text-xs font-extrabold text-white hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950"
              >
                {timerRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{timerRunning ? 'إيقاف' : 'مؤقت 3 د'}</span>
              </button>
              <button
                type="button"
                aria-label="إعادة ضبط مؤقت 3 دقائق"
                onClick={() => {
                  setTimerRunning(false);
                  setSecondsLeft(SIM_SECONDS);
                }}
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-600 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* BODY */}
        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-6">
          {tab === 'choice' && (
            <>
              {/* SCENARIO SELECTOR */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-extrabold text-teal-800 dark:text-teal-300">
                    {scenario.labelAr}
                  </div>
                  <p className="mt-0.5 text-sm font-bold text-stone-800 dark:text-slate-200">
                    {scenario.contextAr}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  {BAC_SUBJECT_CHOICE_SCENARIOS.map((sc, idx) => {
                    const doneEval = evaluations[sc.id];
                    return (
                      <button
                        key={sc.id}
                        type="button"
                        data-testid={`jourj-scenario-btn-${idx + 1}`}
                        onClick={() => setScenarioIdx(idx)}
                        className={`h-8 w-8 cursor-pointer rounded-lg border text-xs font-black transition-colors ${
                          idx === scenarioIdx
                            ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                            : doneEval?.isOptimal
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-950/35 dark:text-emerald-200'
                              : doneEval
                                ? 'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-500/40 dark:bg-rose-950/35 dark:text-rose-200'
                                : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {idx + 1}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* SUBJECT 1 VS SUBJECT 2 SIDE-BY-SIDE */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {(['subject1', 'subject2'] as const).map((key) => {
                  const subj = scenario[key];
                  const isChosen = currentEval?.chosen === key;
                  const isOptimalCard = currentEval && currentEval.optimalChoice === key;
                  return (
                    <div
                      key={key}
                      data-testid={`jourj-card-${key}`}
                      className={`flex flex-col justify-between rounded-2xl border p-4 transition-all ${
                        isOptimalCard
                          ? 'border-emerald-500 bg-emerald-50/50 dark:border-emerald-500/60 dark:bg-emerald-950/25'
                          : isChosen
                            ? 'border-rose-400 bg-rose-50/50 dark:border-rose-500/50 dark:bg-rose-950/25'
                            : 'border-stone-200 bg-stone-50/60 dark:border-slate-800 dark:bg-slate-950/50'
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <h3 className="text-base font-black text-stone-950 dark:text-white">
                            {subj.titleAr}
                          </h3>
                          <span className="text-xs font-extrabold text-stone-500 dark:text-slate-400">
                            المجموع: 20 نقطة
                          </span>
                        </div>

                        <div className="space-y-2.5">
                          {subj.exercises.map((ex) => (
                            <div
                              key={ex.exerciseNumber}
                              className={`rounded-xl border p-3 ${
                                ex.exerciseNumber === 3
                                  ? 'border-teal-300 bg-white dark:border-teal-500/40 dark:bg-slate-900'
                                  : 'border-stone-200 bg-white/90 dark:border-slate-800 dark:bg-slate-900/80'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2 text-xs font-black">
                                <span className="text-teal-800 dark:text-teal-300">
                                  التمرين {ex.exerciseNumber} · {ex.domainAr}
                                </span>
                                <span className="tabular-nums text-stone-900 dark:text-white">
                                  {ex.points} نقاط
                                </span>
                              </div>
                              <p className="mt-1 text-xs font-bold text-stone-800 dark:text-slate-200">
                                {ex.topicTitleAr}
                              </p>
                              <div className="mt-2 space-y-1">
                                <div className="flex items-center justify-between text-[11px] font-bold text-stone-500 dark:text-slate-400">
                                  <span>تحكّمك التقديري:</span>
                                  <span className="tabular-nums text-stone-800 dark:text-slate-200">
                                    {ex.studentMasteryPct}%
                                  </span>
                                </div>
                                <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-200 dark:bg-slate-800">
                                  <div
                                    className={`h-full rounded-full ${
                                      ex.studentMasteryPct >= 80
                                        ? 'bg-emerald-600 dark:bg-emerald-400'
                                        : ex.studentMasteryPct >= 65
                                          ? 'bg-amber-500'
                                          : 'bg-rose-500'
                                    }`}
                                    style={{ width: `${ex.studentMasteryPct}%` }}
                                  />
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      <button
                        type="button"
                        data-testid={`jourj-pick-${key}`}
                        onClick={() => handleChoose(key)}
                        className={`mt-4 inline-flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-black transition-colors ${
                          key === 'subject1'
                            ? 'bg-stone-900 text-white hover:bg-stone-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white'
                            : 'bg-teal-700 text-white hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400'
                        }`}
                      >
                        <span>أختار {subj.titleAr}</span>
                        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* INSTANT RED-PEN VERDICT */}
              {currentEval && (
                <section
                  data-testid="jourj-verdict-banner"
                  className={`space-y-2.5 rounded-2xl border p-4 ${
                    currentEval.isOptimal
                      ? 'border-emerald-300 bg-emerald-50/90 dark:border-emerald-500/40 dark:bg-emerald-950/35'
                      : 'border-rose-300 bg-rose-50/90 dark:border-rose-500/40 dark:bg-rose-950/30'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-black text-stone-950 dark:text-white">
                      {currentEval.isOptimal ? (
                        <Sparkles className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <AlertTriangle className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                      )}
                      <span>{currentEval.verdictAr}</span>
                    </div>
                    <div className="text-xs font-black tabular-nums text-stone-800 dark:text-slate-200">
                      م1: {currentEval.subject1ExpectedPoints}/20 · م2: {currentEval.subject2ExpectedPoints}/20
                    </div>
                  </div>

                  <p className="text-xs leading-relaxed font-semibold text-stone-800 sm:text-sm dark:text-slate-200">
                    {scenario.whyOptimalAr}
                  </p>
                  <p className="text-xs font-extrabold text-rose-800 dark:text-rose-300">
                    {scenario.fatalSwitchWarningAr}
                  </p>

                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      data-testid="jourj-next-scenario-btn"
                      onClick={handleNextScenario}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-black text-white hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950"
                    >
                      <span>المحاكي التالي</span>
                      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </section>
              )}
            </>
          )}

          {tab === 'schedule' && (
            <section data-testid="jourj-schedule-panel" className="space-y-3">
              <div className="rounded-2xl border border-teal-200 bg-teal-50/80 p-4 dark:border-teal-500/35 dark:bg-teal-950/30">
                <div className="flex items-center gap-2 text-sm font-black text-teal-950 dark:text-teal-200">
                  <Clock className="h-4 w-4" aria-hidden="true" />
                  <span>خطة تسيير 4 ساعات و30 دقيقة (270 دقيقة) بدون ضغط</span>
                </div>
                <p className="mt-1 text-xs font-semibold text-teal-900/80 dark:text-teal-200/80">
                  أخطر خطأ في الباك هو تغيير الموضوع بعد ساعة أو نسيان 15 دقيقة للمراجعة النهائية.
                </p>
              </div>

              <div className="space-y-2.5">
                {BAC_4H30_SCHEDULE.map((block) => (
                  <div
                    key={block.id}
                    className="flex flex-col justify-between gap-2 rounded-2xl border border-stone-200 bg-white p-4 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-950/50"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span
                          dir="ltr"
                          className="rounded-md bg-teal-700 px-2 py-0.5 font-mono text-xs font-black text-white dark:bg-teal-500 dark:text-slate-950"
                        >
                          {block.windowAr}
                        </span>
                        <h4 className="text-sm font-black text-stone-950 dark:text-white">
                          {block.phaseTitleAr}
                        </h4>
                      </div>
                      <p className="text-xs leading-relaxed font-medium text-stone-600 dark:text-slate-300">
                        {block.ruleAr}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs font-black tabular-nums text-stone-500 dark:text-slate-400">
                      {block.minutes} د
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {tab === 'materials' && (
            <section data-testid="jourj-materials-panel" className="space-y-3">
              <div className="flex items-center justify-between gap-2 rounded-2xl border border-stone-200 bg-stone-50 p-4 dark:border-slate-800 dark:bg-slate-950/60">
                <div className="flex items-center gap-2 text-sm font-black text-stone-950 dark:text-white">
                  <Backpack className="h-4 w-4 text-teal-700 dark:text-teal-300" aria-hidden="true" />
                  <span>قائمة التحقق ليلة الباك (7 عناصر أساسية)</span>
                </div>
                <span className="text-xs font-black tabular-nums text-teal-800 dark:text-teal-300">
                  {materialCheckedIds.length} / {JOUR_J_MATERIAL_CHECKLIST.length}
                </span>
              </div>

              <div className="space-y-2">
                {JOUR_J_MATERIAL_CHECKLIST.map((item) => {
                  const checked = materialCheckedIds.includes(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      data-testid={`jourj-mat-${item.id}`}
                      onClick={() => handleToggleMaterial(item.id)}
                      className={`flex w-full cursor-pointer items-start gap-3 rounded-2xl border p-3.5 text-right transition-colors ${
                        checked
                          ? 'border-emerald-400 bg-emerald-50/70 dark:border-emerald-500/50 dark:bg-emerald-950/30'
                          : 'border-stone-200 bg-white hover:bg-stone-50 dark:border-slate-800 dark:bg-slate-950/50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                          checked
                            ? 'border-emerald-600 bg-emerald-600 text-white'
                            : 'border-stone-300 bg-white dark:border-slate-600 dark:bg-slate-900'
                        }`}
                      >
                        {checked && <CheckCircle2 className="h-3.5 w-3.5" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-black text-stone-950 dark:text-white">
                          {item.labelAr}
                        </div>
                        <p className="mt-0.5 text-xs font-medium text-stone-600 dark:text-slate-400">
                          {item.detailAr}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}
        </div>

        {/* FOOTER WITH VIRAL TIKTOK / INSTAGRAM SHARE */}
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 bg-stone-50/90 px-4 py-3 sm:px-6 dark:border-slate-800 dark:bg-slate-950/80">
          <div className="flex flex-wrap items-center gap-2">
            {onOpenShareCard && (
              <button
                type="button"
                data-testid="jourj-open-story-btn"
                onClick={() => {
                  onClose();
                  onOpenShareCard();
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-black text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950"
              >
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>بطاقة Story (TikTok / Instagram)</span>
              </button>
            )}
            <button
              type="button"
              data-testid="jourj-copy-caption-btn"
              onClick={handleCopyViralCaption}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-extrabold text-stone-700 transition-colors hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {copiedCaption ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  <span>تم نسخ النص!</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>نسخ نص النشر</span>
                </>
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl border border-stone-200 bg-white px-4 py-2 text-xs font-extrabold text-stone-700 transition-colors hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            إغلاق
          </button>
        </footer>
      </div>
    </div>
  );
}
