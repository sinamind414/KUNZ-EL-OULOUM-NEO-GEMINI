// src/components/MethodologyLabPanel.tsx
// «مختبر المنهجية» — Interactive BAC SVT Lab for the 4 Core Skills:
// 1. التحليل | 2. التفسير | 3. الاستنتاج | 4. صياغة الفرضية
// Short authentic scientific texts + Instant 2-Layer Smart Grading + Live 21-Day Path Sync.

import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpLeft,
  BookOpen,
  CalendarCheck2,
  CheckCircle2,
  ChevronDown,
  Eraser,
  FastForward,
  FlaskConical,
  Lightbulb,
  Sparkles,
  Target,
  XCircle,
} from 'lucide-react';
import { LAB_ACTIVE_READING_MAP } from '../data/activeReadingExercises';
import {
  evaluatePlanStepsLive,
  getAllExerciseSegments,
  loadActiveReadingProgress,
  saveActiveReadingProgress,
  type ActiveReadingEvaluation,
  type HighlightCategory,
} from '../lib/activeReadingEngine';
import {
  extractSelectedKeywordsFromSpans,
  fromHighlightCategory,
  insertDroppedKeywordIntoDraft,
  type DraggableKeywordItem,
  type TextHighlightSpan,
} from '../lib/textSelectionHighlights';
import {
  ActiveReadingHighlighter,
  ActiveReadingPlanChecklist,
  type ActiveReadingStage,
} from './ActiveReadingHighlighter';
import { HighlightableExerciseText } from './HighlightableExerciseText';
import {
  AnalysisDropZone,
  DraggableKeywordsTray,
  KeywordDndProvider,
  usePublishManhadjiyaKeywords,
} from './KeywordDragDropWorkspace';
import {
  LAB_PASS_THRESHOLD_20,
  LAB_SKILLS,
  LAB_SKILL_MAP,
  computePath21LabLink,
  evaluateLabAnswer,
  getExercisesForSkill,
  loadSavedLabScores,
  saveLabScores,
  type LabCommitOutcome,
  type LabCommitPayload,
  type LabSkillId,
} from '../lib/methodologyLabEngine';
import type { RoadmapDay, UserMethodoState } from '../lib/methodoEngine';
import BoutonMorchid from './BoutonMorchid';
import { CaptainAvatar, CaptainSpeech } from './CaptainCoach';
import { ManhadjiyaVisualDocumentCard } from './ManhadjiyaVisualDocumentCard';
import { getMethodologyLabVisual } from '../lib/manhadjiyaP0Visuals';

interface MethodologyLabPanelProps {
  state: UserMethodoState;
  onStartDay: (day: RoadmapDay) => void;
  onCommitLabResult?: (payload: LabCommitPayload) => LabCommitOutcome | void;
}

export function MethodologyLabPanel({
  state,
  onStartDay,
  onCommitLabResult,
}: MethodologyLabPanelProps) {
  const [activeSkillId, setActiveSkillId] = useState<LabSkillId>('analyse');
  const [exerciseIndexBySkill, setExerciseIndexBySkill] = useState<
    Record<LabSkillId, number>
  >({
    analyse: 0,
    interpret: 0,
    deduce: 0,
    hypothesis: 0,
  });

  const skillExercises = useMemo(
    () => getExercisesForSkill(activeSkillId),
    [activeSkillId],
  );
  const activeExerciseIdx = Math.min(
    exerciseIndexBySkill[activeSkillId] ?? 0,
    Math.max(0, skillExercises.length - 1),
  );
  const currentExercise = skillExercises[activeExerciseIdx] ?? skillExercises[0];
  const activeSkill = LAB_SKILL_MAP[activeSkillId];

  const [draftsByExercise, setDraftsByExercise] = useState<Record<string, string>>({});
  const [savedScores, setSavedScores] = useState<Record<string, number>>(() =>
    loadSavedLabScores(),
  );
  const [showModelAnswer, setShowModelAnswer] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [commitFeedback, setCommitFeedback] = useState<{
    passed: boolean;
    messageAr: string;
    completedDay: number | null;
  } | null>(null);

  const [readingProgress, setReadingProgress] = useState(() =>
    loadActiveReadingProgress(),
  );
  const [readingStageByEx, setReadingStageByEx] = useState<
    Record<string, ActiveReadingStage>
  >({});
  const [readingSelectionsByEx, setReadingSelectionsByEx] = useState<
    Record<string, Record<string, HighlightCategory>>
  >({});
  const [readingAssistedByEx, setReadingAssistedByEx] = useState<
    Record<string, string[]>
  >({});
  const [freeShortSpans, setFreeShortSpans] = useState<TextHighlightSpan[]>([]);
  const [freeConsigneSpans, setFreeConsigneSpans] = useState<TextHighlightSpan[]>([]);

  const currentDraft = draftsByExercise[currentExercise.id] ?? '';
  const activeReadingExercise = LAB_ACTIVE_READING_MAP[currentExercise.id];
  const currentSelections = readingSelectionsByEx[currentExercise.id] ?? {};
  const currentAssisted = useMemo(
    () => new Set(readingAssistedByEx[currentExercise.id] ?? []),
    [readingAssistedByEx, currentExercise.id],
  );
  const activeReadingStage: ActiveReadingStage =
    !activeReadingExercise || readingProgress.skipHighlighting
      ? 'write'
      : (readingStageByEx[currentExercise.id] ?? 'highlight');

  const draggableKeywords = useMemo<DraggableKeywordItem[]>(() => {
    if (activeReadingExercise && !readingProgress.skipHighlighting) {
      const segments = getAllExerciseSegments(activeReadingExercise);
      const items: DraggableKeywordItem[] = [];
      for (const seg of segments) {
        const cat = currentSelections[seg.id];
        if (!cat) continue;
        items.push({
          id: `lab-ar:${currentExercise.id}:${seg.id}`,
          text: seg.text.trim(),
          type: fromHighlightCategory(cat),
        });
      }
      return items;
    }

    return [
      ...extractSelectedKeywordsFromSpans(
        currentExercise.shortTextAr,
        freeShortSpans,
        `lab-short:${currentExercise.id}`,
      ),
      ...extractSelectedKeywordsFromSpans(
        currentExercise.consigneAr,
        freeConsigneSpans,
        `lab-cons:${currentExercise.id}`,
      ),
    ];
  }, [
    activeReadingExercise,
    readingProgress.skipHighlighting,
    currentSelections,
    currentExercise.id,
    currentExercise.shortTextAr,
    currentExercise.consigneAr,
    freeShortSpans,
    freeConsigneSpans,
  ]);

  usePublishManhadjiyaKeywords(`lab:${currentExercise.id}`, draggableKeywords);

  const livePlanSteps = useMemo(
    () =>
      activeReadingExercise
        ? evaluatePlanStepsLive(
            activeReadingExercise.planSteps,
            currentDraft,
            currentSelections,
          )
        : [],
    [activeReadingExercise, currentDraft, currentSelections],
  );

  const setCurrentReadingStage = (nextStage: ActiveReadingStage) => {
    setReadingStageByEx((prev) => ({
      ...prev,
      [currentExercise.id]: nextStage,
    }));
  };

  const handleToggleSkipHighlighting = () => {
    const updated = {
      ...readingProgress,
      skipHighlighting: !readingProgress.skipHighlighting,
    };
    setReadingProgress(updated);
    saveActiveReadingProgress(updated);
  };

  const handleValidateActiveReading = (evalResult: ActiveReadingEvaluation) => {
    setCurrentReadingStage('decode');
    if (!activeReadingExercise) return;
    const prevBest = readingProgress.bestScores[activeReadingExercise.id] ?? -1;
    if (evalResult.accuracyPct > prevBest) {
      const updated = {
        ...readingProgress,
        bestScores: {
          ...readingProgress.bestScores,
          [activeReadingExercise.id]: evalResult.accuracyPct,
        },
      };
      setReadingProgress(updated);
      saveActiveReadingProgress(updated);
    }
  };

  const handleResetActiveReading = () => {
    setReadingSelectionsByEx((prev) => ({
      ...prev,
      [currentExercise.id]: {},
    }));
    setReadingAssistedByEx((prev) => ({
      ...prev,
      [currentExercise.id]: [],
    }));
    setCurrentReadingStage('highlight');
  };

  const setCurrentDraft = (value: string) => {
    setDraftsByExercise((prev) => ({ ...prev, [currentExercise.id]: value }));
    if (validationError) setValidationError(null);
    if (commitFeedback) setCommitFeedback(null);
  };

  const handleInsertKeywordToDraft = (keyword: DraggableKeywordItem) => {
    setDraftsByExercise((prev) => {
      const existing = prev[currentExercise.id] ?? '';
      return {
        ...prev,
        [currentExercise.id]: insertDroppedKeywordIntoDraft(existing, keyword),
      };
    });
    if (validationError) setValidationError(null);
    if (commitFeedback) setCommitFeedback(null);
    if (activeReadingStage !== 'write') {
      setCurrentReadingStage('write');
    }
  };

  const evaluation = useMemo(
    () => evaluateLabAnswer(currentDraft, currentExercise),
    [currentDraft, currentExercise],
  );

  const path21Link = useMemo(
    () => computePath21LabLink(state, activeSkillId),
    [state, activeSkillId],
  );

  const handleSelectSkill = (skillId: LabSkillId) => {
    setActiveSkillId(skillId);
    setShowModelAnswer(false);
    setValidationError(null);
    setCommitFeedback(null);
  };

  const handleSelectExerciseIdx = (idx: number) => {
    setExerciseIndexBySkill((prev) => ({ ...prev, [activeSkillId]: idx }));
    setShowModelAnswer(false);
    setValidationError(null);
    setCommitFeedback(null);
  };

  const handleCommitResult = () => {
    if (evaluation.isEmpty) {
      setValidationError(
        'اكتب إجابتك أولاً في المساحة أعلاه (أو استعن بقالب البداية) قبل اعتماد النتيجة.',
      );
      return;
    }

    const bestPrev = savedScores[currentExercise.id] ?? -1;
    if (evaluation.totalScore20 > bestPrev) {
      const updated = { ...savedScores, [currentExercise.id]: evaluation.totalScore20 };
      setSavedScores(updated);
      saveLabScores(updated);
    }

    const payload: LabCommitPayload = {
      exerciseId: currentExercise.id,
      skillId: activeSkillId,
      checklistId: activeSkill.checklistId,
      totalScore20: evaluation.totalScore20,
      passedMilestone: evaluation.passedMilestone,
      linkedDayNumber: currentExercise.linkedDay21,
      trapCode: evaluation.traps[0]?.code,
    };

    const outcome = onCommitLabResult?.(payload);
    if (outcome) {
      setCommitFeedback({
        passed: evaluation.passedMilestone,
        messageAr: outcome.summaryAr,
        completedDay: outcome.completedNewDay21,
      });
    } else {
      setCommitFeedback({
        passed: evaluation.passedMilestone,
        messageAr: evaluation.passedMilestone
          ? `تم حفظ علامتك (${evaluation.totalScore20}/20) في مختبر المنهجية بنجاح!`
          : `تم حفظ محاولتك (${evaluation.totalScore20}/20). ارفع العلامة إلى ${LAB_PASS_THRESHOLD_20}/20 لإتقان المهارة.`,
        completedDay: null,
      });
    }
  };

  const getBestScoreForSkill = (skillId: LabSkillId): number | null => {
    const exList = getExercisesForSkill(skillId);
    let best: number | null = null;
    for (const ex of exList) {
      const s = savedScores[ex.id];
      if (typeof s === 'number') {
        best = best === null ? s : Math.max(best, s);
      }
    }
    return best;
  };

  const scoreToneClass =
    evaluation.tier === 'excellent'
      ? 'text-emerald-700 dark:text-emerald-400'
      : evaluation.tier === 'good'
        ? 'text-teal-700 dark:text-teal-300'
        : evaluation.tier === 'needs_work'
          ? 'text-rose-700 dark:text-rose-400'
          : 'text-stone-400 dark:text-slate-500';

  const tierBadgeClass =
    evaluation.tier === 'excellent'
      ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-200 dark:border-emerald-500/35'
      : evaluation.tier === 'good'
        ? 'bg-teal-50 text-teal-800 border-teal-200 dark:bg-teal-500/15 dark:text-teal-200 dark:border-teal-500/35'
        : evaluation.tier === 'needs_work'
          ? 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-500/15 dark:text-rose-200 dark:border-rose-500/35'
          : 'bg-stone-100 text-stone-600 border-stone-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';

  return (
    <section
      data-testid="methodology-lab-panel"
      aria-label="مختبر المنهجية للمهارات الأربع الأساسية"
      className="space-y-3"
    >
      {/* 1. Compact Header + Live 21-Day Path Sync Strip */}
      <div
        data-night-owl-card="true"
        className="rounded-2xl border border-stone-200 bg-white p-3.5 sm:p-4 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <FlaskConical
                className="h-5 w-5 shrink-0 text-teal-700 dark:text-teal-400"
                aria-hidden="true"
              />
              <h1 className="text-base font-extrabold text-stone-950 sm:text-lg dark:text-white">
                مختبر المنهجية · المهارات الـ 4 الأساسية
              </h1>
            </div>
            <p className="mt-0.5 text-xs text-stone-600 dark:text-slate-400">
              تدرّب على نصوص علمية قصيرة بنظام تنقيط فوري (/20) وتصحيح ذكي يرفع تقدّمك مباشرة في مسار الـ 21 يوماً.
            </p>
          </div>

          {/* Live 21-Day Path Link Widget */}
          <div
            data-testid="lab-path21-strip"
            className="flex flex-wrap items-center gap-3 rounded-xl border border-stone-200 bg-stone-50/80 px-3 py-2 dark:border-slate-700/80 dark:bg-slate-800/60"
          >
            <div className="min-w-[140px]">
              <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold text-stone-700 dark:text-slate-200">
                <span className="inline-flex items-center gap-1">
                  <CalendarCheck2
                    className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400"
                    aria-hidden="true"
                  />
                  مسار الـ 21 يوماً
                </span>
                <span
                  data-testid="lab-path21-count"
                  className="inline-flex items-center gap-1 tabular-nums text-teal-800 dark:text-teal-300"
                >
                  <span dir="ltr">
                    {path21Link.completedDays21} / {path21Link.totalDays21}
                  </span>
                  <span>يوم</span>
                </span>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-stone-200 dark:bg-slate-700">
                <div
                  className="h-full rounded-full bg-teal-600 transition-all duration-300 dark:bg-teal-400"
                  style={{ width: `${path21Link.pct21}%` }}
                />
              </div>
            </div>

            <div className="h-7 w-px bg-stone-200 dark:bg-slate-700" aria-hidden="true" />

            <div className="text-right">
              <span className="block text-[10px] font-bold text-stone-500 dark:text-slate-400">
                رادار {activeSkill.labelAr}
              </span>
              <span
                data-testid="lab-skill-radar-score"
                className="text-sm font-extrabold tabular-nums text-stone-900 dark:text-white"
              >
                {path21Link.skillRadarScore}%
              </span>
            </div>

            <button
              type="button"
              data-testid="lab-open-linked-day-btn"
              onClick={() => onStartDay(path21Link.recommendedDay)}
              className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-lg bg-teal-700 px-2.5 py-1.5 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
            >
              <span>اليوم {path21Link.recommendedDay.day} في المسار</span>
              <ArrowUpLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* 2. 4 Core Skills Selector Bar */}
        <div
          role="group"
          aria-label="اختيار المهارة المنهجية"
          className="mt-3.5 grid grid-cols-2 gap-2 lg:grid-cols-4"
        >
          {LAB_SKILLS.map((skill) => {
            const isSelected = skill.id === activeSkillId;
            const bestScore = getBestScoreForSkill(skill.id);
            const mastered = bestScore !== null && bestScore >= LAB_PASS_THRESHOLD_20;
            return (
              <button
                key={skill.id}
                type="button"
                aria-pressed={isSelected}
                data-testid={`lab-skill-btn-${skill.id}`}
                onClick={() => handleSelectSkill(skill.id)}
                className={`flex cursor-pointer flex-col justify-between rounded-xl border p-2.5 text-right transition-all ${
                  isSelected
                    ? 'border-teal-600 bg-teal-50/70 ring-1 ring-teal-600/30 dark:border-teal-400 dark:bg-teal-500/15 dark:ring-teal-400/30'
                    : 'border-stone-200 bg-stone-50/50 hover:border-stone-300 hover:bg-stone-50 dark:border-slate-800 dark:bg-slate-800/40 dark:hover:border-slate-700 dark:hover:bg-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span
                    className={`text-xs font-extrabold sm:text-sm ${
                      isSelected
                        ? 'text-teal-900 dark:text-teal-200'
                        : 'text-stone-900 dark:text-white'
                    }`}
                  >
                    {skill.num}. {skill.labelAr}
                  </span>
                  {bestScore !== null ? (
                    <span
                      data-testid={`lab-skill-best-${skill.id}`}
                      className={`inline-flex items-center gap-0.5 text-[11px] font-extrabold tabular-nums ${
                        mastered
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {mastered && (
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {bestScore}/20
                    </span>
                  ) : (
                    <span className="text-[10px] font-bold text-stone-400 dark:text-slate-500">
                      أيام {skill.path21Days.join('، ')}
                    </span>
                  )}
                </div>
                <span className="mt-1 line-clamp-1 text-[11px] text-stone-600 dark:text-slate-400">
                  {skill.shortDescAr}
                </span>
              </button>
            );
          })}
        </div>

        {/* Active Skill Linked Days in 21-Day Path */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-2.5 text-xs dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-bold text-stone-500 dark:text-slate-400">
              أيام «{activeSkill.labelAr}» في مسار 21 يوماً:
            </span>
            {path21Link.skillDays.map(({ day, completed }) => (
              <button
                key={day.day}
                type="button"
                onClick={() => onStartDay(day)}
                title={day.title_ar}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-extrabold tabular-nums transition-colors ${
                  completed
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-200'
                    : 'border-stone-200 bg-white text-stone-700 hover:border-teal-500 hover:text-teal-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-teal-400'
                }`}
              >
                {completed && (
                  <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                )}
                <span>اليوم {day.day}</span>
              </button>
            ))}
          </div>

          <p className="text-[11px] font-semibold text-stone-600 dark:text-slate-400">
            <span className="font-extrabold text-teal-800 dark:text-teal-300">
              القاعدة الذهبية:{' '}
            </span>
            {activeSkill.goldenRuleAr}
          </p>
        </div>
      </div>

      {/* 3. Interactive 2-Column Lab Workbench */}
      <KeywordDndProvider
        acceptedDroppableIds={['lab-analysis-field', 'lab-quick-analysis']}
        onDropKeyword={(kw) => handleInsertKeywordToDraft(kw)}
      >
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* Right Column (RTL Start): Short Scientific Text + Writing Workspace */}
        <div
          data-night-owl-card="true"
          className="flex min-w-0 flex-col justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-3.5 sm:p-4 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="space-y-3">
            {/* Exercise Header + Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[11px] font-extrabold text-teal-700 dark:text-teal-400">
                  {currentExercise.unitLabelAr} · مرتبط باليوم {currentExercise.linkedDay21}
                </span>
                <h2 className="text-sm font-extrabold text-stone-950 sm:text-base dark:text-white">
                  {currentExercise.titleAr}
                </h2>
              </div>

              <div className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-stone-50 p-0.5 dark:border-slate-700 dark:bg-slate-800">
                {skillExercises.map((ex, idx) => {
                  const active = idx === activeExerciseIdx;
                  const score = savedScores[ex.id];
                  return (
                    <button
                      key={ex.id}
                      type="button"
                      data-testid={`lab-exercise-switch-${idx}`}
                      onClick={() => handleSelectExerciseIdx(idx)}
                      className={`inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1 text-xs font-extrabold transition-colors ${
                        active
                          ? 'bg-white text-teal-800 shadow-2xs dark:bg-slate-900 dark:text-teal-300'
                          : 'text-stone-600 hover:text-stone-900 dark:text-slate-400 dark:hover:text-white'
                      }`}
                    >
                      <span>نص {idx + 1}</span>
                      {typeof score === 'number' && (
                        <span className="text-[10px] tabular-nums opacity-80">
                          ({score})
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active Reading 3-Step Guided Ribbon + Skip Toggle */}
            {activeReadingExercise && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 bg-stone-50/80 p-1.5 text-xs dark:border-slate-800 dark:bg-slate-950/60">
                {!readingProgress.skipHighlighting ? (
                  <div
                    role="group"
                    aria-label="مراحل القراءة المنهجية النشطة"
                    className="flex flex-1 flex-wrap items-center gap-1"
                  >
                    {(
                      [
                        { id: 'highlight', label: '1. سطّر الكلمات المفتاحية' },
                        { id: 'decode', label: '2. فكّك المهمة' },
                        { id: 'write', label: '3. حرّر وتحقّق /20' },
                      ] as const
                    ).map((step) => {
                      const active = activeReadingStage === step.id;
                      return (
                        <button
                          key={step.id}
                          type="button"
                          data-testid={`lab-reading-stage-${step.id}`}
                          aria-pressed={active}
                          onClick={() => setCurrentReadingStage(step.id)}
                          className={`min-h-[32px] flex-1 cursor-pointer rounded-lg px-2.5 py-1 text-center text-[11px] font-extrabold transition-colors sm:text-xs ${
                            active
                              ? 'bg-white text-teal-900 shadow-2xs dark:bg-slate-800 dark:text-teal-200'
                              : 'text-stone-600 hover:text-stone-900 dark:text-slate-400 dark:hover:text-white'
                          }`}
                        >
                          {step.label}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <span className="px-2 text-[11px] font-bold text-stone-600 dark:text-slate-300">
                    الوضع المتقدّم مُفعّل (تحرير مباشر دون تسطير)
                  </span>
                )}

                <button
                  type="button"
                  data-testid="lab-toggle-skip-reading-btn"
                  aria-pressed={readingProgress.skipHighlighting}
                  onClick={handleToggleSkipHighlighting}
                  className="inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-extrabold text-stone-700 transition-colors hover:border-teal-500 hover:text-teal-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-teal-400"
                >
                  <FastForward className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {readingProgress.skipHighlighting
                      ? 'تفعيل التسطير الموجّه'
                      : 'تجاوز التسطير'}
                  </span>
                </button>
              </div>
            )}

            {/* Interactive Active Reading Box OR Classic Static Text Box (when skipped) */}
            {activeReadingExercise && !readingProgress.skipHighlighting ? (
              <ActiveReadingHighlighter
                exercise={activeReadingExercise}
                stage={activeReadingStage}
                selections={currentSelections}
                assistedIds={currentAssisted}
                bestScorePct={readingProgress.bestScores[activeReadingExercise.id]}
                onChangeSelections={(next) =>
                  setReadingSelectionsByEx((prev) => ({
                    ...prev,
                    [currentExercise.id]: next,
                  }))
                }
                onAddAssisted={(segId) =>
                  setReadingAssistedByEx((prev) => ({
                    ...prev,
                    [currentExercise.id]: Array.from(
                      new Set([...(prev[currentExercise.id] ?? []), segId]),
                    ),
                  }))
                }
                onValidate={handleValidateActiveReading}
                onProceedToWrite={() => setCurrentReadingStage('write')}
                onReset={handleResetActiveReading}
                keyDataPointsAr={currentExercise.keyDataPointsAr}
                textTestId="lab-short-text"
                betweenPromptAndConsigne={
                  <ManhadjiyaVisualDocumentCard
                    bundle={getMethodologyLabVisual(currentExercise.id)}
                    compact
                    testId="lab-exercise-visual-doc"
                  />
                }
              />
            ) : (
              <>
                {/* Short Scientific Text Box */}
                <div className="rounded-xl border border-stone-200 bg-stone-50/80 p-3.5 dark:border-slate-700/80 dark:bg-slate-950/60">
                  <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px] font-extrabold text-stone-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1.5">
                      <BookOpen className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                      <span>النص العلمي القصير</span>
                    </span>
                    <span className="font-semibold text-teal-700 dark:text-teal-300">
                      ظلّل أي كلمة مفتاحية لتصنيفها
                    </span>
                  </div>
                  <HighlightableExerciseText
                    storageId={`lab:${currentExercise.id}:short`}
                    text={currentExercise.shortTextAr}
                    as="p"
                    testId="lab-short-text"
                    showClearAction
                    onHighlightsChange={setFreeShortSpans}
                    className="text-sm leading-[2.05] font-medium text-stone-900 dark:text-slate-100"
                  />

                  {/* Key Numerical/Experimental Data Strip */}
                  <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 border-t border-stone-200/80 pt-2 text-xs text-stone-600 tabular-nums dark:border-slate-800 dark:text-slate-300">
                    <span className="font-extrabold text-stone-500 dark:text-slate-400">
                      معطيات مفتاحية:
                    </span>
                    {currentExercise.keyDataPointsAr.map((pt, idx) => (
                      <span key={pt} className="inline-flex items-center gap-2 font-bold">
                        <span dir="auto">{pt}</span>
                        {idx < currentExercise.keyDataPointsAr.length - 1 && (
                          <span aria-hidden="true" className="text-stone-300 dark:text-slate-600">
                            ·
                          </span>
                        )}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Visual Experimental Graph / Gel / Oscilloscope + Zoomable Plate */}
                <ManhadjiyaVisualDocumentCard
                  bundle={getMethodologyLabVisual(currentExercise.id)}
                  compact
                  testId="lab-exercise-visual-doc"
                />

                {/* Clear BAC Consigne */}
                <div className="flex items-start gap-2 rounded-xl border border-teal-200/80 bg-teal-50/60 px-3 py-2.5 dark:border-teal-500/30 dark:bg-teal-500/10">
                  <Target
                    className="mt-1 h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <HighlightableExerciseText
                      storageId={`lab:${currentExercise.id}:consigne`}
                      text={currentExercise.consigneAr}
                      as="p"
                      prefix={<span className="ml-1">التعليمة:</span>}
                      onHighlightsChange={setFreeConsigneSpans}
                      className="text-xs leading-[2.05] font-extrabold text-teal-950 sm:text-sm dark:text-teal-100"
                    />
                  </div>
                </div>
              </>
            )}

            {/* Draggable Classified Keywords Tray (Drag & Drop into Analysis Field) */}
            <DraggableKeywordsTray
              keywords={draggableKeywords}
              onQuickInsert={handleInsertKeywordToDraft}
            />

            {/* Quick Drop Target in Steps 1-2 so students can drag straight into writing */}
            {activeReadingStage !== 'write' && draggableKeywords.length > 0 && (
              <AnalysisDropZone
                droppableId="lab-quick-analysis"
                compact
                dropHintAr="أفلت الكلمة هنا لإدراجها والانتقال مباشرة لحقل التحليل"
              >
                <div
                  data-testid="lab-quick-drop-box"
                  className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-teal-400/70 bg-stone-50/70 px-3 py-2 text-xs font-bold text-stone-600 dark:border-teal-500/40 dark:bg-slate-950/60 dark:text-slate-300"
                >
                  <span>منطقة التحليل السريع: اسحب أي كلمة مصنّفة وأفلتها هنا لبدء التحرير مباشرة</span>
                  <button
                    type="button"
                    onClick={() => setCurrentReadingStage('write')}
                    className="shrink-0 cursor-pointer font-extrabold text-teal-700 underline underline-offset-2 dark:text-teal-300"
                  >
                    افتح حقل التحرير
                  </button>
                </div>
              </AnalysisDropZone>
            )}

            {/* Quick Writing Helpers (shown in Step 3 or Advanced Skip Mode) */}
            {activeReadingStage === 'write' && (
              <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="methodology-lab-textarea"
                className="text-xs font-extrabold text-stone-800 dark:text-slate-200"
              >
                إجابتك المنهجية (تصحيح وتنقيط فوري أثناء الكتابة)
              </label>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  data-testid="lab-insert-template-btn"
                  onClick={() => setCurrentDraft(currentExercise.starterTemplateAr)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs font-bold text-stone-700 transition-colors hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <Lightbulb className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                  <span>قالب البداية</span>
                </button>
                <button
                  type="button"
                  data-testid="lab-sample-weak-btn"
                  onClick={() => setCurrentDraft(currentExercise.sampleWeakAr)}
                  className="cursor-pointer rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-extrabold text-rose-800 transition-colors hover:bg-rose-100 dark:border-rose-500/35 dark:bg-rose-500/15 dark:text-rose-200 dark:hover:bg-rose-500/25"
                >
                  جرّب إجابة ضعيفة
                </button>
                <button
                  type="button"
                  data-testid="lab-sample-strong-btn"
                  onClick={() => setCurrentDraft(currentExercise.sampleStrongAr)}
                  className="cursor-pointer rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-extrabold text-emerald-800 transition-colors hover:bg-emerald-100 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-200 dark:hover:bg-emerald-500/25"
                >
                  الإجابة النموذجية
                </button>
                <button
                  type="button"
                  data-testid="lab-clear-btn"
                  onClick={() => setCurrentDraft('')}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-stone-200 bg-white px-2 py-1 text-xs font-bold text-stone-600 transition-colors hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>امسح واكتب</span>
                </button>
              </div>
            </div>

            <AnalysisDropZone droppableId="lab-analysis-field">
              <textarea
                id="methodology-lab-textarea"
                data-testid="lab-answer-textarea"
                data-no-swipe="true"
                spellCheck={false}
                rows={5}
                value={currentDraft}
                onChange={(e) => setCurrentDraft(e.target.value)}
                placeholder={currentExercise.starterTemplateAr}
                className="w-full rounded-xl border border-stone-300 bg-stone-50/70 p-3 text-sm leading-relaxed text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-teal-400 dark:focus:bg-slate-900"
              />
            </AnalysisDropZone>

            {validationError && (
              <p
                role="alert"
                data-testid="lab-validation-error"
                className="flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800 dark:border-rose-500/35 dark:bg-rose-500/15 dark:text-rose-200"
              >
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{validationError}</span>
              </p>
            )}

            {commitFeedback && (
              <CaptainSpeech
                testId="lab-commit-feedback"
                tone={commitFeedback.passed ? 'success' : 'trap'}
                label={
                  commitFeedback.passed
                    ? 'كوتش سينا (أستاذ المنهجية) · تم اعتماد إنجازك بنجاح!'
                    : 'كوتش سينا (أستاذ المنهجية) · راجع الملاحظات قبل الاعتماد'
                }
                message={commitFeedback.messageAr}
                reactionKey={`lab-commit:${currentExercise.id}:${commitFeedback.passed}:${commitFeedback.messageAr}`}
                action={
                  commitFeedback.completedDay !== null ? (
                    <button
                      type="button"
                      onClick={() => onStartDay(path21Link.recommendedDay)}
                      className="cursor-pointer rounded-lg bg-teal-700 px-2.5 py-1 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950"
                    >
                      انتقل لليوم التالي ({path21Link.recommendedDay.day}) ←
                    </button>
                  ) : undefined
                }
              />
            )}
              </>
            )}
          </div>

          {/* Primary Action Bar */}
          {activeReadingStage === 'write' && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-3 dark:border-slate-800">
            <span className="text-[11px] font-semibold text-stone-500 dark:text-slate-400">
              عتبة إنجاز يوم في مسار 21 يوماً:{' '}
              <strong className="tabular-nums text-stone-800 dark:text-slate-200">
                {LAB_PASS_THRESHOLD_20}/20
              </strong>{' '}
              دون فخاخ منهجية.
            </span>

            <button
              type="button"
              data-testid="lab-commit-btn"
              onClick={handleCommitResult}
              className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-xs font-extrabold text-white shadow-2xs transition-colors hover:bg-teal-800 sm:text-sm dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
            >
              <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>اعتمد نتيجتي واربطها بمسار 21 يوماً</span>
            </button>
          </div>
          )}
        </div>

        {/* Left Column (RTL End): Live Plan + Instant Score + Smart Correction Engine */}
        <div
          data-night-owl-card="true"
          className="flex min-w-0 flex-col gap-3 rounded-2xl border border-stone-200 bg-stone-50/70 p-3.5 sm:p-4 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900/90"
        >
          {/* Live Decoded Writing Plan (bridge between underlined keywords and /20 grading) */}
          {livePlanSteps.length > 0 && (
            <ActiveReadingPlanChecklist
              steps={livePlanSteps}
              compact={activeReadingStage === 'write'}
            />
          )}

          {/* Instant Score Summary */}
          <div className="rounded-xl border border-stone-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-950/70">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="block text-[11px] font-bold text-stone-500 dark:text-slate-400">
                  التنقيط الفوري الذكي
                </span>
                <div className="mt-0.5 flex items-baseline gap-1.5">
                  <span
                    dir="ltr"
                    data-testid="lab-total-score"
                    className={`text-2xl font-black tabular-nums ${scoreToneClass}`}
                  >
                    {evaluation.totalScore20} / 20
                  </span>
                  <span className="text-xs font-bold tabular-nums text-stone-400 dark:text-slate-500">
                    ({evaluation.percentage}%)
                  </span>
                </div>
              </div>

              <span
                data-testid="lab-tier-label"
                className={`rounded-lg border px-2.5 py-1 text-xs font-extrabold ${tierBadgeClass}`}
              >
                {evaluation.tierLabelAr}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2 border-t border-stone-100 pt-2.5 dark:border-slate-800">
              <div>
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span className="text-stone-600 dark:text-slate-400">المنهجية</span>
                  <span
                    dir="ltr"
                    data-testid="lab-methodo-score"
                    className="font-extrabold tabular-nums text-stone-900 dark:text-white"
                  >
                    {evaluation.methodologyScore10}/10
                  </span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-stone-200 dark:bg-slate-800">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      evaluation.methodologyScore10 >= 7
                        ? 'bg-emerald-600 dark:bg-emerald-400'
                        : 'bg-rose-500'
                    }`}
                    style={{ width: `${evaluation.methodologyScore10 * 10}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span className="text-stone-600 dark:text-slate-400">المعارف العلمية</span>
                  <span
                    dir="ltr"
                    data-testid="lab-science-score"
                    className="font-extrabold tabular-nums text-stone-900 dark:text-white"
                  >
                    {evaluation.scienceScore10}/10
                  </span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-stone-200 dark:bg-slate-800">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      evaluation.scienceScore10 >= 7
                        ? 'bg-teal-600 dark:bg-teal-400'
                        : 'bg-amber-500'
                    }`}
                    style={{ width: `${evaluation.scienceScore10 * 10}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Detected BAC Trap Alert (if any) */}
          {evaluation.traps.length > 0 && (
            <div
              data-testid="lab-trap-alert"
              className="flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs font-bold text-rose-900 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-100"
            >
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <span className="block font-extrabold">تنبيه فخ باك تم رصده:</span>
                {evaluation.traps.map((trap) => (
                  <p key={trap.code} className="leading-relaxed font-semibold">
                    {trap.messageAr}
                  </p>
                ))}
              </div>
            </div>
          )}

          {/* Criterion-by-Criterion Rubric & Smart Correction (shown once writing starts or in Step 3) */}
          {activeReadingStage === 'write' || !evaluation.isEmpty ? (
            <>
              {/* Smart Correction Summary */}
              <div
                data-testid="lab-smart-feedback"
                className="flex items-start gap-2.5 rounded-xl border border-stone-200 bg-white p-3 text-xs leading-relaxed text-stone-700 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-200"
              >
                <CaptainAvatar
                  size="xs"
                  tone={evaluation.totalScore20 >= LAB_PASS_THRESHOLD_20 ? 'success' : 'soft'}
                  className="mt-0.5 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <span className="mb-0.5 block font-extrabold text-teal-800 dark:text-teal-300">
                    ملاحظة كوتش سينا الفورية:
                  </span>
                  <p className="font-semibold">{evaluation.smartFeedbackAr}</p>
                </div>
              </div>

              {/* Criterion-by-Criterion Rubric */}
              <div className="space-y-1.5" data-testid="lab-criteria-list">
                {evaluation.criteriaResults.map((crit) => (
                  <div
                    key={crit.id}
                    className="flex items-start gap-2 rounded-xl border border-stone-200/80 bg-white px-2.5 py-2 text-xs dark:border-slate-800 dark:bg-slate-950/70"
                  >
                    {crit.passed ? (
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                        aria-hidden="true"
                      />
                    ) : (
                      <XCircle
                        className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400"
                        aria-hidden="true"
                      />
                    )}
                    <div className="min-w-0">
                      <span className="font-extrabold text-stone-900 dark:text-white">
                        {crit.labelAr}:{' '}
                      </span>
                      <span
                        className={
                          crit.passed
                            ? 'text-stone-600 dark:text-slate-300'
                            : 'font-semibold text-rose-700 dark:text-rose-300'
                        }
                      >
                        {crit.reasonAr}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div
              data-testid="lab-reading-stage-hint"
              className="rounded-xl border border-teal-200/80 bg-teal-50/50 p-3 text-xs leading-relaxed text-teal-950 dark:border-teal-500/30 dark:bg-teal-500/10 dark:text-teal-100"
            >
              <span className="mb-1 block font-extrabold">
                الخطوة الحالية: القراءة وتفكيك المهمة
              </span>
              <p className="font-medium">
                سطّر الكلمات المفتاحية في النص والتعليمة أولاً ثم تحقّق من تسطيرك؛ ستتفعّل شبكة التصحيح الفوري (/20) تلقائياً بمجرد انتقالك إلى مرحلة التحرير.
              </p>
            </div>
          )}

          {/* Scientific Keywords Coverage */}
          <div className="rounded-xl border border-stone-200 bg-white p-2.5 text-xs dark:border-slate-800 dark:bg-slate-950/60">
            <span className="mb-1.5 block font-extrabold text-stone-700 dark:text-slate-300">
              الكلمات المفتاحية العلمية ({evaluation.matchedKeywords.length}/
              {currentExercise.keywords.length}):
            </span>
            <div className="flex flex-wrap gap-1.5">
              {currentExercise.keywords.map((kw) => {
                const matched = evaluation.matchedKeywords.includes(kw.labelAr);
                return (
                  <span
                    key={kw.labelAr}
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-bold ${
                      matched
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-200'
                        : 'border-stone-200 bg-stone-50 text-stone-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
                    }`}
                  >
                    {matched ? '✓' : '○'} {kw.labelAr}
                  </span>
                );
              })}
            </div>
          </div>

          {/* Collapsible Official Model Answer */}
          <div className="rounded-xl border border-stone-200 bg-white dark:border-slate-800 dark:bg-slate-950/60">
            <button
              type="button"
              aria-expanded={showModelAnswer}
              data-testid="lab-toggle-model-btn"
              onClick={() => setShowModelAnswer((v) => !v)}
              className="flex w-full cursor-pointer items-center justify-between px-3 py-2 text-xs font-extrabold text-stone-800 hover:text-teal-800 dark:text-slate-200 dark:hover:text-teal-300"
            >
              <span>عرض الإجابة النموذجية الرسمية</span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 transition-transform ${showModelAnswer ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>
            {showModelAnswer && (
              <div
                data-testid="lab-model-answer"
                className="border-t border-stone-100 px-3 py-2.5 text-xs leading-relaxed font-medium text-stone-800 dark:border-slate-800 dark:text-slate-200"
              >
                {currentExercise.modelAnswerAr}
              </div>
            )}
          </div>

          <BoutonMorchid
            origine="manhadjiya-lab"
            label="اسأل كوتش سينا عن تصحيح إجابتي"
            question={`في مختبر المنهجية (${activeSkill.labelAr} — ${currentExercise.titleAr})، حصلت على ${evaluation.totalScore20}/20. كيف أرفع علامتي إلى 20/20؟`}
          />
        </div>
      </div>
      </KeywordDndProvider>
    </section>
  );
}
