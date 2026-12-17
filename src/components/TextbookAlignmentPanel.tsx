// src/components/TextbookAlignmentPanel.tsx
// Interactive Official 3AS SVT Textbook Companion:
// - Unit mode (inside LessonsView Lens 4): Opening Problem + All Official Numbered Activities (ن1..نN)
//   + Official Cognitive Summary (الحصيلة المعرفية) + Unit Exercises (أستثمر معارفي ووضعيات إدماجية).
// - Full-Book mode (inside ManhadjiyaExercisesPanel): Filterable catalog of all official textbook
//   exercises & integration situations across all 11 units with Active-Recall keyword checking & persistence.

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookMarked,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Eye,
  EyeOff,
  FileText,
  FlaskConical,
  Lightbulb,
  Loader2,
  Search,
  Sparkles,
  Target,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { ProgramChapterId } from '../data/nationalProgramData';
import {
  ALL_TEXTBOOK_EXERCISES,
  OFFICIAL_TEXTBOOK_UNITS,
  getTextbookStats,
  getTextbookUnit,
  loadSolvedTextbookExercises,
  saveSolvedTextbookExercises,
  toggleSolvedTextbookExercise,
  type TextbookExercise,
} from '../data/officialTextbookData';
import { MobileStickyPicker } from './MobileStickyPicker';
import { evaluateMethodologyRecall } from '../lib/cahierCorpus';
import { useArabicVoiceOver } from '../lib/arabicTts';
import BoutonMorchid from './BoutonMorchid';

import {
  DOMAIN_MAP,
  getAllowedChapterIds,
  type ProgramPhaseScope,
} from '../lib/programPhases';

interface TextbookAlignmentPanelProps {
  /** When provided, renders Unit Mode (Activities + الحصيلة المعرفية + Unit Exercises). When omitted, renders Full-Book Exercises Mode. */
  chapterId?: ProgramChapterId;
  /** Optional Phase-by-Phase Domain/Unit scope (used inside ManhadjiyaExercisesPanel). */
  phaseScope?: ProgramPhaseScope;
  /** Optional activity number (e.g. '2') to auto-focus when jumped to from Lens 1 activity chips. */
  initialActivityNum?: string | null;
}

type UnitSubTab = 'activities' | 'exercises';
type ExerciseKindFilter = 'all' | 'exercise' | 'integration';

const UNIT_FILTER_PILLS: { id: ProgramChapterId | 'all'; labelAr: string }[] = [
  { id: 'all', labelAr: 'كل الوحدات (11)' },
  { id: 'u1', labelAr: 'و1 · البروتين' },
  { id: 'u2', labelAr: 'و2 · البنية' },
  { id: 'u3', labelAr: 'و3 · الإنزيمات' },
  { id: 'u4', labelAr: 'و4 · المناعة' },
  { id: 'u5', labelAr: 'و5 · العصبي' },
  { id: 'd2-photo', labelAr: 'و6 · التركيب الضوئي' },
  { id: 'd2-resp', labelAr: 'و7 · التنفس والتخمر' },
  { id: 'd2-bilan', labelAr: 'و8 · حوصلة الطاقة' },
  { id: 'd3-plates', labelAr: 'و9 · تكتونية الصفائح' },
  { id: 'd3-earth', labelAr: 'و10 · باطن الأرض' },
  { id: 'd3-struct', labelAr: 'و11 · البنيات الجيولوجية' },
];

export function TextbookAlignmentPanel({
  chapterId,
  phaseScope,
  initialActivityNum = null,
}: TextbookAlignmentPanelProps) {
  const isUnitMode = Boolean(chapterId);
  const unitSpec = chapterId ? getTextbookUnit(chapterId) : null;
  const stats = useMemo(() => getTextbookStats(), []);

  // Unit mode state
  const [unitSubTab, setUnitSubTab] = useState<UnitSubTab>('activities');
  const [selectedActivityIdx, setSelectedActivityIdx] = useState(0);
  const [showBilan, setShowBilan] = useState(false);

  // Exercises state (shared between Unit Exercises tab and Full-Book mode)
  const [unitFilter, setUnitFilter] = useState<ProgramChapterId | 'all'>(() => {
    if (chapterId) return chapterId;
    if (phaseScope) {
      return phaseScope.chapterId === 'all_in_domain' ? 'all' : phaseScope.chapterId;
    }
    return 'all';
  });
  const [kindFilter, setKindFilter] = useState<ExerciseKindFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedExerciseId, setSelectedExerciseId] = useState<string>('');
  const [draft, setDraft] = useState('');
  const [revealed, setRevealed] = useState(false);
  const [solvedIds, setSolvedIds] = useState<string[]>(() =>
    loadSolvedTextbookExercises(),
  );

  const tts = useArabicVoiceOver();

  // Mobile (< 1024px): the desktop catalog rails are hidden and a
  // `MobileStickyPicker` sits above the exercise workspace.
  const exerciseWorkspaceRef = useRef<HTMLDivElement | null>(null);
  const scrollToExerciseWorkspace = () => {
    const top = exerciseWorkspaceRef.current?.getBoundingClientRect().top;
    if (top === undefined) return;
    window.scrollTo({ top: window.scrollY + top, behavior: 'smooth' });
  };

  const visibleUnitFilterPills = useMemo(() => {
    if (!phaseScope) return UNIT_FILTER_PILLS;
    const domChapters = DOMAIN_MAP[phaseScope.domainId].chapterIds;
    return [
      {
        id: 'all' as const,
        labelAr: `كل وحدات ${DOMAIN_MAP[phaseScope.domainId].codeAr} (${domChapters.length})`,
      },
      ...UNIT_FILTER_PILLS.filter(
        (p) => p.id !== 'all' && domChapters.includes(p.id),
      ),
    ];
  }, [phaseScope]);

  // Sync unit change and deep-linked activity click from Lens 1
  useEffect(() => {
    tts.stop();
    if (chapterId && unitSpec) {
      setUnitFilter(chapterId);
      setKindFilter('all');
      setSearchQuery('');
      setDraft('');
      setRevealed(false);
      setShowBilan(false);
      if (initialActivityNum) {
        const idx = unitSpec.activities.findIndex(
          (a) => a.num === initialActivityNum,
        );
        setSelectedActivityIdx(idx >= 0 ? idx : 0);
        setUnitSubTab('activities');
      } else {
        setSelectedActivityIdx(0);
      }
      setSelectedExerciseId(unitSpec.exercises[0]?.id ?? '');
    } else if (phaseScope) {
      setUnitFilter(
        phaseScope.chapterId === 'all_in_domain' ? 'all' : phaseScope.chapterId,
      );
      setDraft('');
      setRevealed(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chapterId, initialActivityNum, phaseScope?.domainId, phaseScope?.chapterId]);

  const filteredExercises = useMemo<TextbookExercise[]>(() => {
    let base: ReadonlyArray<TextbookExercise> = isUnitMode && unitSpec
      ? unitSpec.exercises
      : ALL_TEXTBOOK_EXERCISES;

    if (!isUnitMode) {
      if (unitFilter !== 'all') {
        base = base.filter((ex) => ex.chapterId === unitFilter);
      } else if (phaseScope) {
        const allowed = new Set(getAllowedChapterIds(phaseScope.domainId, 'all_in_domain'));
        base = base.filter((ex) => allowed.has(ex.chapterId));
      }
    }
    if (kindFilter !== 'all') {
      base = base.filter((ex) => ex.kind === kindFilter);
    }
    const q = searchQuery.trim();
    if (q) {
      base = base.filter(
        (ex) =>
          ex.titleAr.includes(q) ||
          ex.contextAr.includes(q) ||
          ex.unitShortAr.includes(q) ||
          ex.numLabelAr.includes(q) ||
          ex.keywordsAr.some((k) => k.includes(q)),
      );
    }
    return [...base];
  }, [isUnitMode, unitSpec, unitFilter, phaseScope, kindFilter, searchQuery]);

  const activeExercise = useMemo<TextbookExercise | null>(() => {
    if (filteredExercises.length === 0) return null;
    const found = filteredExercises.find((ex) => ex.id === selectedExerciseId);
    return found ?? filteredExercises[0];
  }, [filteredExercises, selectedExerciseId]);

  const activeExerciseIndex = activeExercise
    ? filteredExercises.findIndex((ex) => ex.id === activeExercise.id)
    : -1;

  const recallEval = useMemo(() => {
    if (!activeExercise || draft.trim().length === 0) return null;
    return evaluateMethodologyRecall(draft, activeExercise.keywordsAr);
  }, [activeExercise, draft]);

  const handleSelectExercise = (exId: string) => {
    tts.stop();
    setSelectedExerciseId(exId);
    setDraft('');
    setRevealed(false);
  };

  const handleSelectExerciseFromPicker = (exId: string) => {
    handleSelectExercise(exId);
    scrollToExerciseWorkspace();
  };

  const handleToggleSolved = (exId: string) => {
    setSolvedIds((prev) => {
      const next = toggleSolvedTextbookExercise(prev, exId);
      saveSolvedTextbookExercises(next);
      return next;
    });
  };

  const solvedInUnitCount = unitSpec
    ? unitSpec.exercises.filter((e) => solvedIds.includes(e.id)).length
    : 0;

  // =========================================================================
  // RENDER: EXERCISE WORKSPACE (used in both Unit Exercises tab & Full-Book)
  // =========================================================================
  const renderExerciseWorkspace = (ex: TextbookExercise | null) => {
    if (!ex) {
      return (
        <div className="rounded-xl border border-stone-200 bg-stone-50 p-6 text-center text-xs font-bold text-stone-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
          لا توجد تمارين مطابقة للبحث أو التصفية الحالية.
        </div>
      );
    }

    const isSolved = solvedIds.includes(ex.id);
    const isSpeakingAnswer = tts.isPlaying && tts.activeId === ex.id;
    const isLoadingAnswer = tts.isLoading && tts.activeId === ex.id;

    return (
      <div
        data-testid="textbook-exercise-card"
        className="min-w-0 space-y-3 rounded-xl border border-stone-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-950/60"
      >
        {/* Top Meta Bar */}
        <div className="flex flex-col gap-2 border-b border-stone-100 pb-2.5 sm:flex-row sm:items-start sm:justify-between dark:border-slate-800">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-extrabold">
              <span
                className={`rounded-md px-2 py-0.5 ${
                  ex.kind === 'integration'
                    ? 'bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200'
                    : 'bg-teal-100 text-teal-900 dark:bg-teal-500/20 dark:text-teal-200'
                }`}
              >
                {ex.kind === 'integration' ? 'وضعية إدماجية رسمية' : ex.numLabelAr}
              </span>
              <span className="text-stone-500 dark:text-slate-400">
                {ex.unitShortAr} · {ex.pageRef}
              </span>
            </div>
            <h4 className="mt-1 text-sm font-extrabold text-stone-950 dark:text-white">
              {ex.titleAr}
            </h4>
          </div>

          <button
            type="button"
            data-testid="textbook-toggle-solved"
            aria-pressed={isSolved}
            onClick={() => handleToggleSolved(ex.id)}
            className={`inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-extrabold transition-colors ${
              isSolved
                ? 'border-emerald-500 bg-emerald-50 text-emerald-900 dark:border-emerald-400 dark:bg-emerald-500/15 dark:text-emerald-200'
                : 'border-stone-300 bg-stone-50 text-stone-700 hover:bg-stone-100 dark:hover:bg-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isSolved ? 'تم الحل ✓' : 'أشّر كمحلول'}</span>
          </button>
        </div>

        {/* Context & Documents */}
        <div className="rounded-xl border border-stone-200/80 bg-stone-50/80 p-3 dark:border-slate-800 dark:bg-slate-900/70">
          <span className="block text-[11px] font-extrabold text-teal-800 dark:text-teal-300">
            سياق ومعطيات التمرين (الكتاب المدرسي {ex.pageRef}):
          </span>
          <p className="mt-1 text-xs font-medium leading-relaxed text-stone-800 dark:text-slate-200">
            {ex.contextAr}
          </p>
        </div>

        {/* Numbered Official Tasks */}
        <div className="space-y-1.5">
          <span className="block text-[11px] font-extrabold text-stone-700 dark:text-slate-300">
            التعليمات المطلوبة:
          </span>
          <ol className="space-y-1.5">
            {ex.tasksAr.map((task, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2 rounded-lg border border-stone-200/70 bg-white px-2.5 py-2 text-xs font-bold leading-relaxed text-stone-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
              >
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-stone-900 text-[10px] font-extrabold text-white tabular-nums dark:bg-teal-500 dark:text-slate-950">
                  {idx + 1}
                </span>
                <span>{task}</span>
              </li>
            ))}
          </ol>
        </div>

        {/* Targeted Skills */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-extrabold text-stone-500 dark:text-slate-400">
            المهارات المستهدفة:
          </span>
          {ex.targetedSkillsAr.map((skill) => (
            <span
              key={skill}
              className="rounded-md border border-stone-200 bg-stone-100 px-2 py-0.5 text-[11px] font-bold text-stone-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
            >
              {skill}
            </span>
          ))}
        </div>

        {/* Active Recall Input */}
        <div className="space-y-1.5">
          <label
            htmlFor={`tb-draft-${ex.id}`}
            className="block text-[11px] font-extrabold text-stone-700 dark:text-slate-300"
          >
            مسودة إجابتك قبل كشف الحل النموذجي (استرجاع نشط):
          </label>
          <textarea
            id={`tb-draft-${ex.id}`}
            data-testid="textbook-recall-input"
            rows={3}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="اكتب الأفكار والمصطلحات العلمية الأساسية هنا لتتحقق من تغطية مفاتيح التصحيح..."
            className="w-full rounded-xl border border-stone-200 bg-stone-50/70 p-2.5 text-xs font-medium leading-relaxed text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:bg-white dark:focus:bg-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />

          {recallEval && (
            <div
              data-testid="textbook-recall-feedback"
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-teal-200 bg-teal-50/70 px-3 py-1.5 text-[11px] font-extrabold text-teal-900 dark:border-teal-500/30 dark:bg-teal-950/40 dark:text-teal-200"
            >
              <span>
                تغطية الكلمات المفتاحية: {recallEval.matched.length} / {ex.keywordsAr.length} ({recallEval.coveragePct}%)
              </span>
              {recallEval.matched.length > 0 && (
                <span className="font-bold text-emerald-700 dark:text-emerald-300">
                  تم رصد: {recallEval.matched.join(' · ')}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Action Row: Reveal Answer + Prev/Next */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <button
            type="button"
            data-testid="textbook-reveal-answer"
            onClick={() => setRevealed((v) => !v)}
            className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl bg-stone-900 px-3.5 py-1.5 text-xs font-extrabold text-white transition-colors hover:bg-stone-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
          >
            {revealed ? (
              <>
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                <span>إخفاء الحل النموذجي</span>
              </>
            ) : (
              <>
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                <span>اكشف الحل النموذجي ومفاتيح التنقيط</span>
              </>
            )}
          </button>

          {filteredExercises.length > 1 && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={activeExerciseIndex <= 0}
                onClick={() =>
                  handleSelectExercise(filteredExercises[activeExerciseIndex - 1].id)
                }
                className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs font-extrabold text-stone-700 hover:bg-stone-100 dark:hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                <span>السابق</span>
              </button>
              <span className="text-[11px] font-extrabold text-stone-500 tabular-nums dark:text-slate-400">
                {activeExerciseIndex + 1} / {filteredExercises.length}
              </span>
              <button
                type="button"
                disabled={activeExerciseIndex >= filteredExercises.length - 1}
                onClick={() =>
                  handleSelectExercise(filteredExercises[activeExerciseIndex + 1].id)
                }
                className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs font-extrabold text-stone-700 hover:bg-stone-100 dark:hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <span>التالي</span>
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        {/* Revealed Official Model Answer */}
        {revealed && (
          <div
            data-testid="textbook-model-answer"
            className="space-y-2.5 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5 dark:border-emerald-500/30 dark:bg-emerald-950/20"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-900 dark:text-emerald-200">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>الحل النموذجي المنهجي (وفق الكتاب المدرسي):</span>
              </span>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => tts.toggle(ex.id, ex.modelAnswerAr)}
                  className="inline-flex min-h-[30px] cursor-pointer items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-extrabold text-emerald-900 hover:bg-emerald-100 dark:hover:bg-emerald-500/20 dark:border-emerald-500/40 dark:bg-slate-900 dark:text-emerald-200"
                >
                  {isLoadingAnswer ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : isSpeakingAnswer ? (
                    <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{isSpeakingAnswer ? 'إيقاف القراءة' : 'استمع للحل'}</span>
                </button>
                <BoutonMorchid
                  origine={`textbook-ex-${ex.id}`}
                  label="اشرح لي الحل يا كوتش سينا"
                  question={`اشرح لي خطوات حل ${ex.numLabelAr} (${ex.titleAr}) من الكتاب المدرسي ${ex.pageRef}`}
                />
              </div>
            </div>

            <p className="whitespace-pre-line text-xs font-medium leading-relaxed text-stone-900 dark:text-slate-100">
              {ex.modelAnswerAr}
            </p>

            <div className="flex flex-wrap items-center gap-1.5 border-t border-emerald-200/70 pt-2 dark:border-emerald-500/20">
              <span className="text-[11px] font-extrabold text-emerald-900 dark:text-emerald-300">
                مفاتيح التنقيط:
              </span>
              {ex.keywordsAr.map((kw) => (
                <span
                  key={kw}
                  className="rounded-md bg-white px-2 py-0.5 text-[11px] font-extrabold text-emerald-900 shadow-2xs dark:bg-slate-900 dark:text-emerald-200"
                >
                  {kw}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  // =========================================================================
  // MODE A: UNIT-SCOPED MODE (Inside LessonsView Lens 4: "4. الكتاب المدرسي")
  // =========================================================================
  if (isUnitMode && unitSpec) {
    const safeActIdx = Math.min(selectedActivityIdx, unitSpec.activities.length - 1);
    const activeActivity = unitSpec.activities[safeActIdx];
    const isSpeakingAct =
      activeActivity && tts.isPlaying && tts.activeId === activeActivity.id;
    const isLoadingAct =
      activeActivity && tts.isLoading && tts.activeId === activeActivity.id;

    return (
      <div data-testid="textbook-unit-panel" className="min-w-0 space-y-3">
        {/* Official Unit Opening Problem Banner */}
        <div className="rounded-xl border border-teal-200/80 bg-teal-50/50 p-3 dark:border-teal-500/30 dark:bg-teal-950/20">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-teal-900 dark:text-teal-200">
              <BookMarked className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                الكتاب المدرسي الرسمي · الوحدة {unitSpec.unitNumber}: {unitSpec.officialTitleAr} ({unitSpec.pagesAr})
              </span>
            </span>
            <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-extrabold text-teal-800 tabular-nums shadow-2xs dark:bg-slate-900 dark:text-teal-300">
              {unitSpec.activities.length} نشاطات · {unitSpec.exercises.length} تمارين ({solvedInUnitCount} محلول)
            </span>
          </div>
          <p className="mt-1.5 text-xs font-semibold leading-relaxed text-stone-800 dark:text-slate-200">
            <span className="font-extrabold text-teal-800 dark:text-teal-300">
              الإشكالية الانطلاقية للوحدة:{' '}
            </span>
            {unitSpec.openingProblemAr}
          </p>
        </div>

        {/* Sub-Tabs: Activities & Bilan vs Unit Textbook Exercises */}
        <div
          role="tablist"
          aria-label="أقسام الكتاب المدرسي للوحدة"
          className="grid grid-cols-2 gap-1.5"
        >
          <button
            type="button"
            role="tab"
            data-testid="textbook-subtab-activities"
            aria-selected={unitSubTab === 'activities'}
            onClick={() => {
              tts.stop();
              setUnitSubTab('activities');
            }}
            className={`inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition-colors ${
              unitSubTab === 'activities'
                ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100 dark:hover:bg-slate-800 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span>الأنشطة والحصيلة المعرفية ({unitSpec.activities.length})</span>
          </button>

          <button
            type="button"
            role="tab"
            data-testid="textbook-subtab-exercises"
            aria-selected={unitSubTab === 'exercises'}
            onClick={() => {
              tts.stop();
              setUnitSubTab('exercises');
            }}
            className={`inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition-colors ${
              unitSubTab === 'exercises'
                ? 'border-stone-900 bg-stone-900 text-white dark:border-amber-400 dark:bg-amber-400 dark:text-slate-950'
                : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100 dark:hover:bg-slate-800 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300'
            }`}
          >
            <Target className="h-3.5 w-3.5" aria-hidden="true" />
            <span>تمارين الكتاب · أستثمر معارفي ({unitSpec.exercises.length})</span>
          </button>
        </div>

        {/* SUB-TAB 1: ACTIVITIES & BILAN */}
        {unitSubTab === 'activities' && activeActivity && (
          <div className="space-y-3">
            {/* Numbered Activity Selector Strip */}
            <div className="flex flex-wrap gap-1.5">
              {unitSpec.activities.map((act, idx) => {
                const selected = idx === safeActIdx;
                return (
                  <button
                    key={act.id}
                    type="button"
                    data-testid={`textbook-act-btn-${act.num}`}
                    aria-pressed={selected}
                    onClick={() => {
                      tts.stop();
                      setSelectedActivityIdx(idx);
                    }}
                    className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-right text-xs font-extrabold transition-colors ${
                      selected
                        ? 'border-stone-900 bg-stone-900 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                        : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-100 dark:hover:bg-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                    }`}
                  >
                    <span
                      className={`tabular-nums ${
                        selected
                          ? 'text-teal-300 dark:text-slate-950'
                          : 'text-teal-700 dark:text-teal-400'
                      }`}
                    >
                      ن{act.num}
                    </span>
                    <span className="max-w-[200px] truncate">{act.titleAr}</span>
                    <span className="text-[10px] opacity-75">({act.pageRef})</span>
                  </button>
                );
              })}
            </div>

            {/* Active Activity Detailed Card */}
            <div
              data-testid="textbook-activity-card"
              className="space-y-2.5 rounded-xl border border-stone-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-950/60"
            >
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-stone-100 pb-2 dark:border-slate-800">
                <div className="min-w-0">
                  <span className="text-[11px] font-extrabold text-teal-700 dark:text-teal-400">
                    النشاط {activeActivity.num} · الكتاب المدرسي {activeActivity.pageRef}
                  </span>
                  <h4 className="mt-0.5 text-sm font-extrabold text-stone-950 dark:text-white">
                    {activeActivity.titleAr}
                  </h4>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      tts.toggle(
                        activeActivity.id,
                        `${activeActivity.titleAr}. ${activeActivity.takeawayAr}`,
                      )
                    }
                    className="inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-[11px] font-extrabold text-stone-700 hover:bg-stone-100 dark:hover:bg-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    {isLoadingAct ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : isSpeakingAct ? (
                      <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{isSpeakingAct ? 'إيقاف' : 'استمع'}</span>
                  </button>
                  <BoutonMorchid
                    origine={`textbook-act-${activeActivity.id}`}
                    label="اسأل كوتش سينا عن النشاط"
                    question={`اشرح لي النشاط ${activeActivity.num} (${activeActivity.titleAr}) من الكتاب المدرسي ${activeActivity.pageRef}`}
                  />
                </div>
              </div>

              {activeActivity.nonExigibleBacNoteAr && (
                <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50/90 p-2.5 dark:border-amber-500/40 dark:bg-amber-950/30">
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300"
                    aria-hidden="true"
                  />
                  <p className="text-xs font-bold leading-snug text-amber-950 dark:text-amber-100">
                    {activeActivity.nonExigibleBacNoteAr}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-2">
                <div className="rounded-xl border border-stone-200/80 bg-stone-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/70">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-stone-700 dark:text-slate-300">
                    <FlaskConical className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                    <span>وثائق وتجارب الكتاب المدرسي:</span>
                  </span>
                  <p className="mt-1 whitespace-pre-line text-xs font-medium leading-relaxed text-stone-800 dark:text-slate-200">
                    {activeActivity.documentsExperimentsAr}
                  </p>
                </div>

                <div className="space-y-2.5">
                  <div className="rounded-xl border border-stone-200/80 bg-stone-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/70">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-stone-700 dark:text-slate-300">
                      <FileText className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                      <span>منهجية استغلال الوثائق:</span>
                    </span>
                    <p className="mt-1 text-xs font-medium leading-relaxed text-stone-800 dark:text-slate-200">
                      {activeActivity.exploitationGuideAr}
                    </p>
                  </div>

                  <div className="rounded-xl border border-teal-200/80 bg-teal-50/60 p-3 dark:border-teal-500/30 dark:bg-teal-950/30">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-teal-900 dark:text-teal-200">
                      <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>الخلاصة المعرفية للنشاط:</span>
                    </span>
                    <p className="mt-1 text-xs font-bold leading-relaxed text-stone-900 dark:text-slate-100">
                      {activeActivity.takeawayAr}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Official Cognitive Summary (الحصيلة المعرفية) */}
            <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/60">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-stone-900 dark:text-slate-100">
                  <Sparkles className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                  <span>
                    الحصيلة المعرفية الرسمية للوحدة ({unitSpec.bilanPagesAr}
                    {unitSpec.schemaBilanPageAr
                      ? ` · المخطط التحصيلي ${unitSpec.schemaBilanPageAr}`
                      : ''}
                    )
                  </span>
                </span>
                <button
                  type="button"
                  data-testid="textbook-toggle-bilan"
                  aria-expanded={showBilan}
                  onClick={() => setShowBilan((v) => !v)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-extrabold text-stone-800 hover:bg-stone-100 dark:hover:bg-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <span>{showBilan ? 'إخفاء الحصيلة' : 'عرض الحصيلة المعرفية'}</span>
                  {showBilan ? (
                    <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
              </div>

              {showBilan && (
                <ul className="mt-2.5 space-y-1.5">
                  {unitSpec.bilanPointsAr.map((pt, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 rounded-lg border border-stone-200/80 bg-white px-3 py-2 text-xs font-medium leading-relaxed text-stone-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
                    >
                      <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-md bg-teal-700 text-[10px] font-extrabold text-white tabular-nums dark:bg-teal-500 dark:text-slate-950">
                        {idx + 1}
                      </span>
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {/* SUB-TAB 2: UNIT TEXTBOOK EXERCISES */}
        {unitSubTab === 'exercises' && (
          <div className="space-y-3">
            <MobileStickyPicker
              items={filteredExercises.map((ex) => ({
                id: ex.id,
                shortLabel: ex.titleAr,
                prefix: `${ex.numLabelAr}.`,
                searchText: `${ex.contextAr} ${ex.keywordsAr.join(' ')}`,
              }))}
              selectedId={activeExercise?.id ?? ''}
              onSelect={handleSelectExerciseFromPicker}
              ariaLabel="تمارين الكتاب المدرسي للوحدة"
              testIdPrefix="textbook-unit"
              searchPlaceholder="ابحث في تمارين الوحدة..."
              onNavigateToContent={scrollToExerciseWorkspace}
            />
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
              {/* Exercise selector list (desktop only; mobile uses the sticky picker) */}
              <div className="hidden min-w-0 space-y-1.5 lg:col-span-4 lg:block">
                <div className="flex items-center justify-between text-[11px] font-extrabold text-stone-500 dark:text-slate-400">
                  <span>تمارين الوحدة ({unitSpec.exercisesPagesAr})</span>
                  <span className="tabular-nums text-teal-700 dark:text-teal-400">
                    {solvedInUnitCount} / {unitSpec.exercises.length} محلول
                  </span>
                </div>
                <div className="max-h-[420px] space-y-1.5 overflow-y-auto pl-1">
                {filteredExercises.map((ex) => {
                  const isSelected = activeExercise?.id === ex.id;
                  const isSolved = solvedIds.includes(ex.id);
                  return (
                    <button
                      key={ex.id}
                      type="button"
                      data-testid={`textbook-ex-item-${ex.id}`}
                      onClick={() => handleSelectExercise(ex.id)}
                      className={`flex w-full cursor-pointer items-start justify-between gap-2 rounded-xl border px-3 py-2 text-right transition-colors ${
                        isSelected
                          ? 'border-teal-700 bg-teal-50 text-teal-950 dark:border-teal-400 dark:bg-teal-950/40 dark:text-teal-100'
                          : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50 dark:hover:bg-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'
                      }`}
                    >
                      <div className="min-w-0">
                        <span className="block text-[10px] font-extrabold text-teal-700 dark:text-teal-400">
                          {ex.numLabelAr}
                        </span>
                        <span className="mt-0.5 block line-clamp-2 text-xs font-bold">
                          {ex.titleAr}
                        </span>
                      </div>
                      {isSolved && (
                        <CheckCircle2
                          className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

              {/* Active Exercise Workspace */}
              <div ref={exerciseWorkspaceRef} className="min-w-0 lg:col-span-8">
                {renderExerciseWorkspace(activeExercise)}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // MODE B: FULL-BOOK EXERCISES MODE (Inside ManhadjiyaExercisesPanel)
  // =========================================================================
  return (
    <div data-testid="textbook-fullbook-panel" className="min-w-0 space-y-3">
      {/* Summary Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-teal-200/80 bg-teal-50/50 px-3.5 py-2.5 dark:border-teal-500/30 dark:bg-teal-950/20">
        <div className="min-w-0">
          <h3 className="text-xs font-extrabold text-teal-950 sm:text-sm dark:text-teal-100">
            تمارين الكتاب المدرسي الرسمي 3 ثانوي ({stats.exercisesCount} «أستثمر معارفي» + {stats.integrationSituationsCount} وضعيات إدماجية)
          </h3>
          <p className="text-[11px] font-medium text-stone-600 dark:text-slate-400">
            تغطية كاملة لـ {OFFICIAL_TEXTBOOK_UNITS.length} وحدة (ص 10 – ص 333) مع الاسترجاع النشط ومفاتيح التصحيح.
          </p>
        </div>
        <span
          data-testid="textbook-total-solved-badge"
          className="rounded-lg bg-white px-2.5 py-1 text-xs font-extrabold text-teal-800 tabular-nums shadow-2xs dark:bg-slate-900 dark:text-teal-300"
        >
          المنجَز: {solvedIds.length} / {stats.totalTasksCount}
        </span>
      </div>

      {/* Filters Row: Unit Pills + Kind Filter + Search */}
      <div className="space-y-2">
        <div className="flex flex-nowrap gap-1.5 overflow-x-auto pb-1 lg:flex-wrap lg:overflow-visible lg:pb-0">
          {visibleUnitFilterPills.map((pill) => {
            const active = unitFilter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                data-testid={`textbook-filter-unit-${pill.id}`}
                aria-pressed={active}
                onClick={() => {
                  tts.stop();
                  setUnitFilter(pill.id);
                  setDraft('');
                  setRevealed(false);
                }}
                className={`min-h-[30px] cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
                  active
                    ? 'border-stone-900 bg-stone-900 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                    : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100 dark:hover:bg-slate-800 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300'
                }`}
              >
                {pill.labelAr}
              </button>
            );
          })}
        </div>

        <div className="hidden flex-wrap items-center gap-2 lg:flex">
          <div className="relative min-w-[200px] flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 right-3 h-3.5 w-3.5 -translate-y-1/2 text-stone-400"
              aria-hidden="true"
            />
            <label htmlFor="tb-full-search" className="sr-only">
              ابحث في تمارين الكتاب المدرسي
            </label>
            <input
              id="tb-full-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث بالعنوان أو المفهوم (مثلاً: CCR5، هيل، موهو، تاكسنة، كريبس...)"
              className="min-h-[36px] w-full rounded-xl border border-stone-200 bg-stone-50 pr-8 pl-3 text-xs font-semibold text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:bg-white dark:focus:bg-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div className="inline-flex rounded-xl border border-stone-200 bg-stone-100 p-0.5 dark:border-slate-700 dark:bg-slate-800">
            {(
              [
                { id: 'all', label: 'الكل' },
                { id: 'exercise', label: 'أستثمر معارفي' },
                { id: 'integration', label: 'وضعيات إدماجية (2)' },
              ] as const
            ).map((k) => (
              <button
                key={k.id}
                type="button"
                data-testid={`textbook-filter-kind-${k.id}`}
                onClick={() => setKindFilter(k.id)}
                className={`min-h-[30px] cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
                  kindFilter === k.id
                    ? 'bg-white text-stone-950 shadow-2xs dark:bg-slate-950 dark:text-white'
                    : 'text-stone-600 hover:text-stone-950 dark:hover:text-white dark:text-slate-300'
                }`}
              >
                {k.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Split Catalog + Active Workspace */}
      <MobileStickyPicker
        items={filteredExercises.map((ex) => ({
          id: ex.id,
          shortLabel: ex.titleAr,
          prefix: `${ex.unitShortAr} ${ex.numLabelAr}.`,
          searchText: `${ex.contextAr} ${ex.keywordsAr.join(' ')}`,
        }))}
        totalCount={ALL_TEXTBOOK_EXERCISES.length}
        selectedId={activeExercise?.id ?? ''}
        onSelect={handleSelectExerciseFromPicker}
        ariaLabel="تمارين الكتاب المدرسي"
        testIdPrefix="textbook-book"
        searchValue={searchQuery}
        onSearchChange={(value) => {
          setSearchQuery(value);
          setDraft('');
          setRevealed(false);
        }}
        searchPlaceholder="ابحث بالعنوان أو المفهوم (مثلاً: CCR5، هيل، موهو...)"
        filters={[
          { id: 'all', label: 'الكل' },
          { id: 'exercise', label: 'أستثمر معارفي' },
          { id: 'integration', label: 'وضعيات إدماجية' },
        ]}
        activeFilter={kindFilter}
        onFilterChange={(id) => {
          setKindFilter(id as ExerciseKindFilter);
          setDraft('');
          setRevealed(false);
        }}
        onNavigateToContent={scrollToExerciseWorkspace}
      />

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <div className="hidden min-w-0 space-y-1.5 lg:col-span-4 lg:block">
          <div className="flex items-center justify-between text-[11px] font-extrabold text-stone-500 dark:text-slate-400">
            <span>النتائج المطابقة: {filteredExercises.length}</span>
            <span>اختر تمريناً</span>
          </div>
          <div className="max-h-[460px] space-y-1.5 overflow-y-auto pl-1">
            {filteredExercises.map((ex) => {
              const isSelected = activeExercise?.id === ex.id;
              const isSolved = solvedIds.includes(ex.id);
              return (
                <button
                  key={ex.id}
                  type="button"
                  data-testid={`textbook-ex-item-${ex.id}`}
                  onClick={() => handleSelectExercise(ex.id)}
                  className={`flex w-full cursor-pointer items-start justify-between gap-2 rounded-xl border px-3 py-2 text-right transition-colors ${
                    isSelected
                      ? 'border-teal-700 bg-teal-50 text-teal-950 dark:border-teal-400 dark:bg-teal-950/40 dark:text-teal-100'
                      : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50 dark:hover:bg-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'
                  }`}
                >
                  <div className="min-w-0">
                    <span className="block text-[10px] font-extrabold text-teal-700 dark:text-teal-400">
                      {ex.unitShortAr} · {ex.numLabelAr}
                    </span>
                    <span className="mt-0.5 block line-clamp-2 text-xs font-bold">
                      {ex.titleAr}
                    </span>
                  </div>
                  {isSolved && (
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div ref={exerciseWorkspaceRef} className="min-w-0 lg:col-span-8">
          {renderExerciseWorkspace(activeExercise)}
        </div>
      </div>
    </div>
  );
}
