// src/components/ManhadjiyaExercisesPanel.tsx
// Interactive Methodology Exercise Notebook inside ManhadjiyaView:
// - Tab 1: 23 Active-Recall Methodology Q&A Exercises (think/write -> verify keywords -> reveal official model answer)
// - Tab 2: 64 Spaced Recall 4-Stage BAC Exercises + Respiration Grave-Error Detector

import { useMemo, useRef, useState } from 'react';
import {
  BookCheck,
  BookMarked,
  BookOpenCheck,
  Brain,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Highlighter,
  Loader2,
  Search,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  CAHIER_METHODOLOGIE,
  evaluateMethodologyRecall,
  loadCahierPracticeProgress,
  saveCahierPracticeProgress,
} from '../lib/cahierCorpus';
import { useArabicVoiceOver } from '../lib/arabicTts';
import { SILVER_BAC_CASES } from '../data/silverSeriesEnrichment';
import {
  SILVER_BOOK_EXTRA_CASES,
  SILVER_METHODO_ACTIVE_EXERCISES,
} from '../data/silverMethodoExercises';
import { ALL_TEXTBOOK_EXERCISES } from '../data/officialTextbookData';
import BoutonMorchid from './BoutonMorchid';
import { CaptainSpeech } from './CaptainCoach';
import { buildMethodoRecallCaptainReaction } from '../lib/manhadjiyaCaptainCoach';
import { SilverSeriesCasesPanel } from './SilverSeriesCasesPanel';
import { SpacedRecallArena } from './SpacedRecallArena';
import { ManhadjiyaVisualDocumentCard } from './ManhadjiyaVisualDocumentCard';
import { getMethodoCahierVisual } from '../lib/manhadjiyaP1Visuals';
import { TextbookAlignmentPanel } from './TextbookAlignmentPanel';
import { MobileStickyPicker } from './MobileStickyPicker';
import { ActiveScientificCasePanel } from './ActiveScientificCasePanel';
import { HighlightableExerciseText } from './HighlightableExerciseText';
import {
  AnalysisDropZone,
  DraggableKeywordsTray,
  KeywordDndProvider,
} from './KeywordDragDropWorkspace';
import {
  extractSelectedKeywordsFromSpans,
  insertDroppedKeywordIntoDraft,
  type DraggableKeywordItem,
  type TextHighlightSpan,
} from '../lib/textSelectionHighlights';

import {
  getPhaseResourceCounts,
  getScopeBadgeLabelAr,
  type ProgramPhaseScope,
} from '../lib/programPhases';

import type { StudentLevelId } from '../lib/guidedFlow';

export type ExercisesPanelTab =
  | 'activeCase'
  | 'methodo23'
  | 'recall64'
  | 'silverCases'
  | 'textbook';

export function ManhadjiyaExercisesPanel({
  initialTab = 'methodo23',
  phaseScope,
}: {
  initialTab?: ExercisesPanelTab;
  phaseScope?: ProgramPhaseScope;
  levelId?: StudentLevelId;
  onChangeLevel?: (nextLevel: StudentLevelId) => void;
}) {
  const [activeTab, setActiveTab] = useState<ExercisesPanelTab>(initialTab);
  const phaseCounts = useMemo(
    () =>
      phaseScope
        ? getPhaseResourceCounts(phaseScope.domainId, phaseScope.chapterId)
        : null,
    [phaseScope],
  );
  const [search, setSearch] = useState('');
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [draft, setDraft] = useState('');
  const [revealed, setRevealed] = useState(false);
  const [questionSpans, setQuestionSpans] = useState<TextHighlightSpan[]>([]);
  const [answerSpans, setAnswerSpans] = useState<TextHighlightSpan[]>([]);
  const [completedIds, setCompletedIds] = useState<string[]>(
    () => loadCahierPracticeProgress().completedMethodologyIds,
  );
  const tts = useArabicVoiceOver();

  const allMethodoExercises = useMemo(
    () => [...CAHIER_METHODOLOGIE, ...SILVER_METHODO_ACTIVE_EXERCISES],
    [],
  );

  const filteredExercises = useMemo(() => {
    const q = search.trim();
    if (!q) return allMethodoExercises;
    return allMethodoExercises.filter(
      (ex) =>
        ex.question.includes(q) ||
        ex.reponse.includes(q) ||
        ex.motsCles.some((k) => k.includes(q)),
    );
  }, [allMethodoExercises, search]);

  const safeIdx =
    filteredExercises.length > 0
      ? Math.min(selectedIdx, filteredExercises.length - 1)
      : 0;
  const currentEx = filteredExercises[safeIdx];

  const recallEval = useMemo(() => {
    if (!currentEx || draft.trim().length === 0) return null;
    return evaluateMethodologyRecall(draft, currentEx.motsCles);
  }, [currentEx, draft]);

  const methodoDraggableKeywords = useMemo<DraggableKeywordItem[]>(() => {
    if (!currentEx) return [];
    const qItems = extractSelectedKeywordsFromSpans(
      currentEx.question,
      questionSpans,
      `m23-q:${currentEx.id}`,
    );
    const aItems = revealed
      ? extractSelectedKeywordsFromSpans(
          currentEx.reponse,
          answerSpans,
          `m23-a:${currentEx.id}`,
        )
      : [];
    return [...qItems, ...aItems];
  }, [currentEx, questionSpans, answerSpans, revealed]);

  const handleInsertMethodoKeyword = (kw: DraggableKeywordItem) => {
    setDraft((prev) => insertDroppedKeywordIntoDraft(prev, kw));
  };

  const toggleCompleted = (id: string) => {
    setCompletedIds((prev) => {
      const next = prev.includes(id)
        ? prev.filter((item) => item !== id)
        : [...prev, id];
      const existing = loadCahierPracticeProgress();
      saveCahierPracticeProgress({
        ...existing,
        completedMethodologyIds: next,
      });
      return next;
    });
  };

  const selectExercise = (nextIdx: number) => {
    tts.stop();
    setSelectedIdx(nextIdx);
    setDraft('');
    setRevealed(false);
  };

  // Mobile (< 1024px): the desktop exercise index is hidden and a
  // `MobileStickyPicker` sits right above the active-recall card.
  const methodoDetailRef = useRef<HTMLDivElement | null>(null);
  const scrollToMethodoDetail = () => {
    const top = methodoDetailRef.current?.getBoundingClientRect().top;
    if (top === undefined) return;
    window.scrollTo({ top: window.scrollY + top, behavior: 'smooth' });
  };
  const handleSelectMethodoById = (id: string) => {
    const idx = filteredExercises.findIndex((ex) => ex.id === id);
    if (idx >= 0) selectExercise(idx);
    scrollToMethodoDetail();
  };
  const handleMethodoSearchChange = (value: string) => {
    setSearch(value);
    setSelectedIdx(0);
    setRevealed(false);
  };

  return (
    <div
      data-testid="manhadjiya-exercises-panel"
      className="min-w-0 max-w-full space-y-3 overflow-x-clip rounded-2xl border border-stone-200 bg-white p-3.5 shadow-xs sm:p-4 dark:border-slate-800 dark:bg-slate-900"
    >
      {/* Header + 2-Tab Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-stone-100 pb-3 dark:border-slate-800">
        <div className="min-w-0">
          <h2 className="text-sm font-extrabold text-stone-950 sm:text-base dark:text-white">
            دفتر تمارين المنهجية والاسترجاع النشط
            {phaseScope ? ` · ${getScopeBadgeLabelAr(phaseScope)}` : ''}
          </h2>
          <p className="text-xs text-stone-500 dark:text-slate-400">
            القاعدة الذهبية: أجب بنفسك أو بصوت عالٍ أولاً، ثم اكشف الإجابة النموذجية ومفاتيح التنقيط.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="أقسام دفتر التمارين"
          className="inline-flex max-w-full flex-nowrap overflow-x-auto rounded-xl border border-stone-200 bg-stone-100 p-1 lg:flex-wrap lg:overflow-visible dark:border-slate-700 dark:bg-slate-800"
        >
          <button
            type="button"
            role="tab"
            data-testid="methodo-notebook-tab-active-case"
            aria-selected={activeTab === 'activeCase'}
            onClick={() => setActiveTab('activeCase')}
            className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-extrabold transition-colors ${
              activeTab === 'activeCase'
                ? 'bg-white text-stone-950 shadow-2xs dark:bg-slate-950 dark:text-white'
                : 'text-stone-600 hover:text-stone-950 dark:hover:text-white dark:text-slate-300'
            }`}
          >
            <Highlighter className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" aria-hidden="true" />
            <span>مسعى علمي نشط (التكيس الكلوي)</span>
          </button>

          <button
            type="button"
            role="tab"
            data-testid="methodo-notebook-tab-23"
            aria-selected={activeTab === 'methodo23'}
            onClick={() => setActiveTab('methodo23')}
            className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-extrabold transition-colors ${
              activeTab === 'methodo23'
                ? 'bg-white text-stone-950 shadow-2xs dark:bg-slate-950 dark:text-white'
                : 'text-stone-600 hover:text-stone-950 dark:hover:text-white dark:text-slate-300'
            }`}
          >
            <BookCheck className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            <span>تمارين المنهجية ({allMethodoExercises.length})</span>
          </button>

          <button
            type="button"
            role="tab"
            data-testid="methodo-notebook-tab-recall"
            aria-selected={activeTab === 'recall64'}
            onClick={() => setActiveTab('recall64')}
            className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-extrabold transition-colors ${
              activeTab === 'recall64'
                ? 'bg-white text-stone-950 shadow-2xs dark:bg-slate-950 dark:text-white'
                : 'text-stone-600 hover:text-stone-950 dark:hover:text-white dark:text-slate-300'
            }`}
          >
            <Brain className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <span>
              استرجاع متباعد ({phaseCounts ? phaseCounts.recallPrompts : 64})
            </span>
          </button>

          <button
            type="button"
            role="tab"
            data-testid="methodo-notebook-tab-silver"
            aria-selected={activeTab === 'silverCases'}
            onClick={() => setActiveTab('silverCases')}
            className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-extrabold transition-colors ${
              activeTab === 'silverCases'
                ? 'bg-white text-stone-950 shadow-2xs dark:bg-slate-950 dark:text-white'
                : 'text-stone-600 hover:text-stone-950 dark:hover:text-white dark:text-slate-300'
            }`}
          >
            <BookOpenCheck className="h-3.5 w-3.5 text-violet-700 dark:text-violet-400" aria-hidden="true" />
            <span>
              حالات الباك المحلولة ({phaseCounts ? phaseCounts.silverCases : SILVER_BAC_CASES.length + SILVER_BOOK_EXTRA_CASES.length})
            </span>
          </button>

          <button
            type="button"
            role="tab"
            data-testid="methodo-notebook-tab-textbook"
            aria-selected={activeTab === 'textbook'}
            onClick={() => setActiveTab('textbook')}
            className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-extrabold transition-colors ${
              activeTab === 'textbook'
                ? 'bg-white text-stone-950 shadow-2xs dark:bg-slate-950 dark:text-white'
                : 'text-stone-600 hover:text-stone-950 dark:hover:text-white dark:text-slate-300'
            }`}
          >
            <BookMarked className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            <span>
              تمارين الكتاب المدرسي ({phaseCounts ? phaseCounts.textbookExercises : ALL_TEXTBOOK_EXERCISES.length})
            </span>
          </button>
        </div>
      </div>

      {/* TAB 0: ACTIVE READING 3-PART SCIENTIFIC INQUIRY CASE */}
      {activeTab === 'activeCase' && <ActiveScientificCasePanel />}

      {/* TAB 1: 23 METHODOLOGY ACTIVE-RECALL EXERCISES */}
      {activeTab === 'methodo23' && (
        <div className="space-y-3">
          <MobileStickyPicker
            items={filteredExercises.map((ex) => ({
              id: ex.id,
              shortLabel: ex.question,
              prefix: `${ex.index}.`,
              searchText: `${ex.reponse} ${ex.motsCles.join(' ')}`,
            }))}
            totalCount={allMethodoExercises.length}
            selectedId={currentEx?.id ?? ''}
            onSelect={handleSelectMethodoById}
            ariaLabel="تمارين المنهجية"
            testIdPrefix="methodo-ex"
            searchValue={search}
            onSearchChange={handleMethodoSearchChange}
            searchPlaceholder="ابحث (مثلاً: فرضية، تحليل، نص علمي...)"
            onNavigateToContent={scrollToMethodoDetail}
          />

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          {/* Right Rail (RTL): Searchable Exercise Index (desktop only; mobile uses the sticky picker) */}
          <div className="hidden min-w-0 space-y-2 lg:col-span-5 lg:block">
            <div className="flex items-center justify-between gap-2 text-xs font-extrabold text-stone-500 tabular-nums dark:text-slate-400">
              <span data-testid="methodo-completed-counter">
                تم التدريب: <strong className="text-teal-700 dark:text-teal-400">{completedIds.length}</strong> /{' '}
                {allMethodoExercises.length}
              </span>
              <span>اختر تمريناً</span>
            </div>

            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 right-3 h-3.5 w-3.5 -translate-y-1/2 text-stone-400"
                aria-hidden="true"
              />
              <label htmlFor="methodo-ex-search" className="sr-only">
                ابحث في تمارين المنهجية
              </label>
              <input
                id="methodo-ex-search"
                type="search"
                value={search}
                onChange={(e) => handleMethodoSearchChange(e.target.value)}
                placeholder="ابحث (مثلاً: فرضية، تحليل، نص علمي...)"
                className="min-h-[36px] w-full rounded-xl border border-stone-200 bg-stone-50 pr-8 pl-3 text-xs font-semibold text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:bg-white dark:focus:bg-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div className="max-h-[320px] space-y-1 overflow-y-auto pl-1">
              {filteredExercises.map((ex, idx) => {
                const isSelected = idx === safeIdx;
                const isDone = completedIds.includes(ex.id);
                return (
                  <button
                    key={ex.id}
                    type="button"
                    data-testid={`methodo-ex-item-${ex.index}`}
                    onClick={() => selectExercise(idx)}
                    className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 text-right text-xs font-bold transition-colors ${
                      isSelected
                        ? 'border-teal-700 bg-teal-50 text-teal-950 dark:border-teal-400 dark:bg-teal-950/40 dark:text-teal-100'
                        : 'border-stone-200/80 bg-stone-50/60 text-stone-700 hover:bg-stone-100 dark:hover:bg-slate-800 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-200'
                    }`}
                  >
                    <span className="truncate">
                      <span className="ml-1.5 font-extrabold text-teal-700 tabular-nums dark:text-teal-400">
                        {ex.index}.
                      </span>
                      {ex.question}
                    </span>
                    {isDone && (
                      <CheckCircle2
                        className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Left Focus Pane (RTL): Active Recall Card */}
          <KeywordDndProvider
            acceptedDroppableIds={['methodo23-draft-field']}
            onDropKeyword={(kw) => handleInsertMethodoKeyword(kw)}
          >
          <div
            ref={methodoDetailRef}
            className="min-w-0 space-y-3 rounded-xl border border-stone-200 bg-stone-50/70 p-3.5 sm:p-4 lg:col-span-7 dark:border-slate-800 dark:bg-slate-800/40"
          >
            {currentEx ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-teal-700 tabular-nums dark:text-teal-400">
                    تمرين منهجية {currentEx.index} / {allMethodoExercises.length}
                  </span>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => selectExercise(Math.max(0, safeIdx - 1))}
                      disabled={safeIdx === 0}
                      aria-label="التمرين السابق"
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-700 hover:bg-stone-100 dark:hover:bg-slate-800 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    >
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        selectExercise(
                          Math.min(filteredExercises.length - 1, safeIdx + 1),
                        )
                      }
                      disabled={safeIdx >= filteredExercises.length - 1}
                      aria-label="التمرين التالي"
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-700 hover:bg-stone-100 dark:hover:bg-slate-800 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <p className="text-[11px] font-semibold text-teal-700 dark:text-teal-300">
                    ظلّل أي كلمة مفتاحية لتصنيفها (فعل · سند · معطيات · قيد) ثم اسحبها لحقل التحليل
                  </p>
                  <HighlightableExerciseText
                    storageId={`methodo23:${currentEx.id}:question`}
                    text={currentEx.question}
                    as="h3"
                    testId="methodo-active-question"
                    showClearAction
                    onHighlightsChange={setQuestionSpans}
                    className="text-base font-extrabold leading-[2.05] text-stone-950 sm:text-lg dark:text-white"
                  />
                </div>

                <ManhadjiyaVisualDocumentCard
                  bundle={getMethodoCahierVisual(currentEx.id)}
                  compact
                  testId="methodo23-visual-doc"
                />

                <DraggableKeywordsTray
                  keywords={methodoDraggableKeywords}
                  onQuickInsert={handleInsertMethodoKeyword}
                />

                {/* Optional Active Recall Scratchpad */}
                <div>
                  <label
                    htmlFor="methodo-draft-input"
                    className="mb-1 block text-xs font-extrabold text-stone-600 dark:text-slate-300"
                  >
                    حاول صياغة إجابتك أولاً (اسحب الكلمات المحدّدة هنا أو اكتب مباشرة):
                  </label>
                  <AnalysisDropZone droppableId="methodo23-draft-field">
                    <textarea
                      id="methodo-draft-input"
                      data-testid="methodo-draft-textarea"
                      data-no-swipe="true"
                      spellCheck={false}
                      rows={3}
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      placeholder="اكتب خطواتك المنهجية هنا أو أفلت الكلمات المفتاحية المسطّرة..."
                      className="w-full rounded-xl border border-stone-300 bg-white p-3 text-sm leading-relaxed text-stone-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </AnalysisDropZone>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    data-testid="methodo-reveal-btn"
                    onClick={() => setRevealed((v) => !v)}
                    className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950"
                  >
                    {revealed ? (
                      <>
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                        <span>إخفاء الجواب النموذجي</span>
                      </>
                    ) : (
                      <>
                        <Eye className="h-4 w-4" aria-hidden="true" />
                        <span>إظهار الجواب النموذجي</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    data-testid="methodo-mark-done-btn"
                    onClick={() => toggleCompleted(currentEx.id)}
                    className={`inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-extrabold transition-colors ${
                      completedIds.includes(currentEx.id)
                        ? 'border-emerald-400 bg-emerald-50 text-emerald-900 dark:border-emerald-500/50 dark:bg-emerald-500/20 dark:text-emerald-200'
                        : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-100 dark:hover:bg-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {completedIds.includes(currentEx.id)
                        ? 'تم التدريب ✓'
                        : 'علّم كمتقَن'}
                    </span>
                  </button>
                </div>

                {/* Revealed Model Methodology Answer + Keyword Chips */}
                {revealed && (
                  <div
                    data-testid="methodo-answer-box"
                    className="space-y-2.5 rounded-xl border border-teal-200 bg-white p-3.5 dark:border-teal-500/30 dark:bg-slate-900"
                  >
                    {recallEval && (() => {
                      const reaction = buildMethodoRecallCaptainReaction({
                        questionAr: currentEx.question,
                        exerciseIndex: currentEx.index,
                        matchedCount: recallEval.matchedCount,
                        totalCount: currentEx.motsCles.length,
                        coveragePct: recallEval.coveragePct,
                      });
                      return (
                        <CaptainSpeech
                          testId="methodo-ex-captain-speech"
                          tone={reaction.tone}
                          label={reaction.labelAr}
                          message={reaction.messageAr}
                          trapCode={reaction.trapCode}
                          reactionKey={`methodo-ex:${currentEx.id}:${recallEval.coveragePct}`}
                        />
                      );
                    })()}

                    <HighlightableExerciseText
                      storageId={`methodo23:${currentEx.id}:answer`}
                      text={currentEx.reponse}
                      as="p"
                      onHighlightsChange={setAnswerSpans}
                      className="text-sm font-semibold leading-[2.0] text-stone-900 dark:text-slate-100"
                    />

                    <div className="border-t border-stone-100 pt-2 dark:border-slate-800">
                      <span className="mb-1.5 block text-[11px] font-extrabold text-stone-500 dark:text-slate-400">
                        الكلمات المفتاحية التي ينتظرها المصحّح:
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {currentEx.motsCles.map((kw) => {
                          const hit = recallEval?.matched.includes(kw);
                          return (
                            <span
                              key={kw}
                              className={`rounded-lg border px-2 py-0.5 text-xs font-extrabold ${
                                hit
                                  ? 'border-emerald-400 bg-emerald-100 text-emerald-900 dark:border-emerald-500/50 dark:bg-emerald-500/20 dark:text-emerald-200'
                                  : 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200'
                              }`}
                            >
                              {kw}
                            </span>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          data-testid="methodo-tts-btn"
                          onClick={() => void tts.toggle(currentEx.reponse)}
                          className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-extrabold text-stone-800 hover:bg-stone-100 dark:hover:bg-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                        >
                          {tts.isLoading ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin text-teal-700 dark:text-teal-400" aria-hidden="true" />
                              <span>جاري تحضير الصوت...</span>
                            </>
                          ) : tts.isPlaying ? (
                            <>
                              <VolumeX className="h-3.5 w-3.5 text-rose-600" aria-hidden="true" />
                              <span>إيقاف الصوت</span>
                            </>
                          ) : (
                            <>
                              <Volume2 className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                              <span>اسمع التفسير</span>
                            </>
                          )}
                        </button>
                        {tts.error && (
                          <span className="text-[11px] font-bold text-rose-700 dark:text-rose-300">
                            {tts.error}
                          </span>
                        )}
                      </div>
                      <BoutonMorchid
                        origine={`methodo-ex-${currentEx.index}`}
                        label="أعطني مثال باك تطبيقي يا كوتش سينا"
                        question={`أعطني مثالاً تطبيقياً من البكالوريا حول: ${currentEx.question}`}
                      />
                    </div>
                  </div>
                )}
              </>
            ) : (
              <p className="text-center text-xs font-bold text-stone-500">
                لا توجد تمارين مطابقة للبحث.
              </p>
            )}
          </div>
          </KeywordDndProvider>
          </div>
        </div>
      )}

      {/* TAB 2: SPACED RECALL + RESPIRATION CHECKER (SCOPED TO ACTIVE DOMAIN/UNIT) */}
      {activeTab === 'recall64' && <SpacedRecallArena phaseScope={phaseScope} />}

      {/* TAB 3: SOLVED BAC TYPE 1/2/3 CASE STUDIES (SCOPED TO ACTIVE DOMAIN/UNIT) */}
      {activeTab === 'silverCases' && <SilverSeriesCasesPanel phaseScope={phaseScope} />}

      {/* TAB 4: OFFICIAL 3AS SVT TEXTBOOK EXERCISES (SCOPED TO ACTIVE DOMAIN/UNIT) */}
      {activeTab === 'textbook' && <TextbookAlignmentPanel phaseScope={phaseScope} />}
    </div>
  );
}
