// src/components/ActiveScientificCasePanel.tsx
// Interactive 3-Part Scientific Inquiry Case («تمرين المسعى العلمي · التكيس الكلوي»)
// inside ManhadjiyaExercisesPanel: guides students through Active Keyword Underlining
// -> Instant Task Decoding -> Live-Checked Writing -> Annotated Model Answer for Parts 1, 2 & 3.

import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  Eraser,
  FastForward,
  Info,
  Lightbulb,
} from 'lucide-react';
import { DIAGNOSTIC_CASE_PKD_PARTS } from '../data/activeReadingExercises';
import {
  evaluatePlanStepsLive,
  getAllExerciseSegments,
  loadActiveReadingProgress,
  saveActiveReadingProgress,
  type ActiveReadingEvaluation,
  type HighlightCategory,
} from '../lib/activeReadingEngine';
import {
  fromHighlightCategory,
  insertDroppedKeywordIntoDraft,
  type DraggableKeywordItem,
} from '../lib/textSelectionHighlights';
import {
  ActiveReadingHighlighter,
  ActiveReadingPlanChecklist,
  type ActiveReadingStage,
} from './ActiveReadingHighlighter';
import {
  AnalysisDropZone,
  DraggableKeywordsTray,
  KeywordDndProvider,
  usePublishManhadjiyaKeywords,
} from './KeywordDragDropWorkspace';
import { ManhadjiyaVisualDocumentCard } from './ManhadjiyaVisualDocumentCard';
import { getActivePkdPartVisual } from '../lib/manhadjiyaP1Visuals';

export function ActiveScientificCasePanel() {
  const [partIdx, setPartIdx] = useState(0);
  const [stored, setStored] = useState(() => loadActiveReadingProgress());
  const [stageByPart, setStageByPart] = useState<Record<string, ActiveReadingStage>>({});
  const [selectionsByPart, setSelectionsByPart] = useState<
    Record<string, Record<string, HighlightCategory>>
  >({});
  const [assistedByPart, setAssistedByPart] = useState<Record<string, string[]>>({});
  const [draftsByPart, setDraftsByPart] = useState<Record<string, string>>({});
  const [showModelAnswer, setShowModelAnswer] = useState(false);

  const currentPart = DIAGNOSTIC_CASE_PKD_PARTS[partIdx] ?? DIAGNOSTIC_CASE_PKD_PARTS[0];
  const currentSelections = selectionsByPart[currentPart.id] ?? {};
  const currentAssisted = useMemo(
    () => new Set(assistedByPart[currentPart.id] ?? []),
    [assistedByPart, currentPart.id],
  );
  const currentStage: ActiveReadingStage = stored.skipHighlighting
    ? 'write'
    : (stageByPart[currentPart.id] ?? 'highlight');
  const currentDraft = draftsByPart[currentPart.id] ?? '';

  const livePlan = useMemo(
    () => evaluatePlanStepsLive(currentPart.planSteps, currentDraft, currentSelections),
    [currentPart.planSteps, currentDraft, currentSelections],
  );
  const completedPlanCount = livePlan.filter((s) => s.satisfied).length;

  const draggableKeywords = useMemo<DraggableKeywordItem[]>(() => {
    const segments = getAllExerciseSegments(currentPart);
    const items: DraggableKeywordItem[] = [];
    for (const seg of segments) {
      const cat = currentSelections[seg.id];
      if (!cat) continue;
      items.push({
        id: `case-ar:${currentPart.id}:${seg.id}`,
        text: seg.text.trim(),
        type: fromHighlightCategory(cat),
      });
    }
    return items;
  }, [currentPart, currentSelections]);

  usePublishManhadjiyaKeywords(`case:${currentPart.id}`, draggableKeywords);

  const setPartStage = (nextStage: ActiveReadingStage) => {
    setStageByPart((prev) => ({ ...prev, [currentPart.id]: nextStage }));
  };

  const handleInsertKeyword = (keyword: DraggableKeywordItem) => {
    setDraftsByPart((prev) => {
      const existing = prev[currentPart.id] ?? '';
      return {
        ...prev,
        [currentPart.id]: insertDroppedKeywordIntoDraft(existing, keyword),
      };
    });
    if (currentStage !== 'write') {
      setPartStage('write');
    }
  };

  const handleValidate = (evalResult: ActiveReadingEvaluation) => {
    setPartStage('decode');
    const prevBest = stored.bestScores[currentPart.id] ?? -1;
    if (evalResult.accuracyPct > prevBest) {
      const updated = {
        ...stored,
        bestScores: {
          ...stored.bestScores,
          [currentPart.id]: evalResult.accuracyPct,
        },
      };
      setStored(updated);
      saveActiveReadingProgress(updated);
    }
  };

  const handleToggleSkip = () => {
    const updated = {
      ...stored,
      skipHighlighting: !stored.skipHighlighting,
    };
    setStored(updated);
    saveActiveReadingProgress(updated);
  };

  const handleReset = () => {
    setSelectionsByPart((prev) => ({ ...prev, [currentPart.id]: {} }));
    setAssistedByPart((prev) => ({ ...prev, [currentPart.id]: [] }));
    setPartStage('highlight');
  };

  const handleSelectPart = (idx: number) => {
    setPartIdx(idx);
    setShowModelAnswer(false);
  };

  return (
    <div data-testid="active-scientific-case-panel" className="space-y-3">
      {/* Header + 3-Part Switcher */}
      <div className="flex flex-col gap-2.5 border-b border-stone-100 pb-3 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
        <div className="min-w-0">
          <p className="text-[11px] font-extrabold text-teal-700 dark:text-teal-400">
            تطبيق منهجية القراءة النشطة على تمرين المسعى العلمي الكامل
          </p>
          <h3 className="text-sm font-extrabold text-stone-950 sm:text-base dark:text-white">
            تمرين نموذجي: مرض التكيس الكلوي (PC1-PC2 ومورثة PKD1)
          </h3>
        </div>

        <button
          type="button"
          data-testid="case-toggle-skip-btn"
          aria-pressed={stored.skipHighlighting}
          onClick={handleToggleSkip}
          className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 self-start rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs font-bold text-stone-700 transition-colors hover:border-teal-500 hover:text-teal-800 sm:self-auto dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-teal-400"
        >
          <FastForward className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            {stored.skipHighlighting
              ? 'العودة إلى وضع التسطير الموجّه'
              : 'تجاوز التسطير (وضع متقدّم)'}
          </span>
        </button>
      </div>

      {/* 3-Part Navigation Strip */}
      <div
        role="tablist"
        aria-label="أجزاء تمرين المسعى العلمي"
        className="grid grid-cols-1 gap-2 sm:grid-cols-3"
      >
        {DIAGNOSTIC_CASE_PKD_PARTS.map((part, idx) => {
          const active = idx === partIdx;
          const best = stored.bestScores[part.id];
          return (
            <button
              key={part.id}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`case-part-tab-${part.partNumber}`}
              onClick={() => handleSelectPart(idx)}
              className={`flex min-h-[44px] cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 text-right text-xs font-extrabold transition-all ${
                active
                  ? 'border-teal-600 bg-teal-50/75 text-teal-950 ring-1 ring-teal-600/25 dark:border-teal-400 dark:bg-teal-500/15 dark:text-teal-100'
                  : 'border-stone-200 bg-stone-50/60 text-stone-700 hover:border-stone-300 hover:bg-stone-100 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <span className="truncate">{part.partLabelAr}</span>
              {typeof best === 'number' && (
                <span className="shrink-0 text-[11px] text-emerald-700 tabular-nums dark:text-emerald-400">
                  {best}%
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* 3-Step Methodology Ribbon */}
      {!stored.skipHighlighting && (
        <div
          role="group"
          aria-label="خطوات العمل المنهجي"
          className="flex flex-wrap items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50/80 p-1.5 text-xs dark:border-slate-800 dark:bg-slate-950/60"
        >
          {(
            [
              { id: 'highlight', label: '1. سطّر الكلمات المفتاحية' },
              { id: 'decode', label: '2. فكّك المهمة' },
              { id: 'write', label: '3. حرّر وتحقّق من الخطة' },
            ] as const
          ).map((step) => {
            const active = currentStage === step.id;
            return (
              <button
                key={step.id}
                type="button"
                data-testid={`case-stage-${step.id}`}
                aria-pressed={active}
                onClick={() => setPartStage(step.id)}
                className={`min-h-[34px] flex-1 cursor-pointer rounded-lg px-3 py-1 text-center font-extrabold transition-colors ${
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
      )}

      {/* 2-Column Workbench (RTL) */}
      <KeywordDndProvider
        acceptedDroppableIds={['case-analysis-field', 'case-quick-analysis']}
        onDropKeyword={(kw) => handleInsertKeyword(kw)}
      >
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* Right Column (7 cols): Interactive Prompt & Writing Area */}
        <div className="min-w-0 space-y-3 lg:col-span-7">
          <ActiveReadingHighlighter
            exercise={currentPart}
            stage={currentStage}
            selections={currentSelections}
            assistedIds={currentAssisted}
            bestScorePct={stored.bestScores[currentPart.id]}
            onChangeSelections={(next) =>
              setSelectionsByPart((prev) => ({ ...prev, [currentPart.id]: next }))
            }
            onAddAssisted={(segId) =>
              setAssistedByPart((prev) => ({
                ...prev,
                [currentPart.id]: Array.from(
                  new Set([...(prev[currentPart.id] ?? []), segId]),
                ),
              }))
            }
            onValidate={handleValidate}
            onProceedToWrite={() => setPartStage('write')}
            onReset={handleReset}
            betweenPromptAndConsigne={
              <ManhadjiyaVisualDocumentCard
                bundle={getActivePkdPartVisual(currentPart.id)}
                testId="pkd-case-visual-doc"
              />
            }
          />

          <DraggableKeywordsTray
            keywords={draggableKeywords}
            onQuickInsert={handleInsertKeyword}
          />

          {currentStage !== 'write' && draggableKeywords.length > 0 && (
            <AnalysisDropZone
              droppableId="case-quick-analysis"
              compact
              dropHintAr="أفلت الكلمة هنا لإدراجها والانتقال مباشرة لحقل التحرير"
            >
              <div className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-teal-400/70 bg-stone-50/70 px-3 py-2 text-xs font-bold text-stone-600 dark:border-teal-500/40 dark:bg-slate-950/60 dark:text-slate-300">
                <span>منطقة التحليل السريع: أفلت أي كلمة مفتاحية هنا للانتقال للتحرير</span>
                <button
                  type="button"
                  onClick={() => setPartStage('write')}
                  className="shrink-0 cursor-pointer font-extrabold text-teal-700 underline underline-offset-2 dark:text-teal-300"
                >
                  افتح التحرير
                </button>
              </div>
            </AnalysisDropZone>
          )}

          {/* Stage 3: Writing Area */}
          {currentStage === 'write' && (
            <div className="space-y-2.5 border-t border-stone-200 pt-3 dark:border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor={`case-draft-${currentPart.id}`}
                  className="text-xs font-extrabold text-stone-800 dark:text-slate-200"
                >
                  حرّر إجابتك وفق الخطة (تُفحص الخطوات تلقائياً أثناء الكتابة)
                </label>
                <div className="flex flex-wrap items-center gap-1.5">
                  {currentPart.starterTemplateAr && (
                    <button
                      type="button"
                      data-testid="case-insert-template-btn"
                      onClick={() =>
                        setDraftsByPart((prev) => ({
                          ...prev,
                          [currentPart.id]: currentPart.starterTemplateAr ?? '',
                        }))
                      }
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs font-bold text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      <Lightbulb
                        className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400"
                        aria-hidden="true"
                      />
                      <span>قالب البداية</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      setDraftsByPart((prev) => ({ ...prev, [currentPart.id]: '' }))
                    }
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-stone-200 bg-white px-2 py-1 text-xs font-bold text-stone-600 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>مسح</span>
                  </button>
                </div>
              </div>

              <AnalysisDropZone droppableId="case-analysis-field">
                <textarea
                  id={`case-draft-${currentPart.id}`}
                  data-testid="case-answer-textarea"
                  data-no-swipe="true"
                  rows={6}
                  value={currentDraft}
                  onChange={(e) =>
                    setDraftsByPart((prev) => ({
                      ...prev,
                      [currentPart.id]: e.target.value,
                    }))
                  }
                  placeholder="ابدأ بتقديم الوثيقة ثم المقارنة والربط السببي فالاستنتاج..."
                  className="w-full rounded-xl border border-stone-300 bg-stone-50/70 p-3 text-sm leading-relaxed text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-teal-400 dark:focus:bg-slate-900"
                />
              </AnalysisDropZone>
            </div>
          )}
        </div>

        {/* Left Column (5 cols): Live Decoded Plan + Model Answer + Next Part */}
        <div className="min-w-0 space-y-3 lg:col-span-5">
          <ActiveReadingPlanChecklist steps={livePlan} />

          {completedPlanCount === livePlan.length && currentDraft.trim().length > 0 && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-extrabold text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-100"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>ممتاز! إجابتك غطّت جميع خطوات المنهجية لهذا الجزء.</span>
            </div>
          )}

          {currentPart.gradingNoteAr && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2.5 text-xs leading-relaxed font-semibold text-amber-950 dark:border-amber-500/35 dark:bg-amber-500/10 dark:text-amber-100">
              <Info
                className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400"
                aria-hidden="true"
              />
              <span>{currentPart.gradingNoteAr}</span>
            </div>
          )}

          {currentPart.modelAnswerAr && (
            <div className="rounded-xl border border-stone-200 bg-white dark:border-slate-800 dark:bg-slate-950/60">
              <button
                type="button"
                aria-expanded={showModelAnswer}
                data-testid="case-toggle-model-btn"
                onClick={() => setShowModelAnswer((v) => !v)}
                className="flex w-full cursor-pointer items-center justify-between px-3 py-2.5 text-xs font-extrabold text-stone-800 hover:text-teal-800 dark:text-slate-200 dark:hover:text-teal-300"
              >
                <span>عرض الإجابة النموذجية الكاملة لهذا الجزء</span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 transition-transform ${showModelAnswer ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>
              {showModelAnswer && (
                <div
                  data-testid="case-model-answer"
                  className="border-t border-stone-100 px-3 py-2.5 text-xs leading-relaxed font-medium whitespace-pre-line text-stone-800 dark:border-slate-800 dark:text-slate-200"
                >
                  {currentPart.modelAnswerAr}
                </div>
              )}
            </div>
          )}

          {partIdx < DIAGNOSTIC_CASE_PKD_PARTS.length - 1 && (
            <button
              type="button"
              data-testid="case-next-part-btn"
              onClick={() => handleSelectPart(partIdx + 1)}
              className="inline-flex min-h-[40px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-teal-600/40 bg-teal-50 px-4 py-2 text-xs font-extrabold text-teal-900 transition-colors hover:bg-teal-100 dark:border-teal-500/40 dark:bg-teal-500/15 dark:text-teal-100 dark:hover:bg-teal-500/25"
            >
              <span>
                انتقل إلى {DIAGNOSTIC_CASE_PKD_PARTS[partIdx + 1].partLabelAr}
              </span>
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
      </KeywordDndProvider>
    </div>
  );
}
