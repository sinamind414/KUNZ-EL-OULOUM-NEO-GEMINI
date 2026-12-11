// src/components/LessonBooksTreasurePanel.tsx
// Lens 5 inside LessonsView ("كنز التمارين"):
// Exposes recurring BAC exercise mechanisms, quantitative formulas & lab techniques,
// and interactive step-by-step solved BAC mini-exercises for all 11 official chapters.

import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Sparkles,
} from 'lucide-react';
import type { ProgramChapterId } from '../data/nationalProgramData';
import { getUnitTreasureBundle } from '../data/booksTreasureEnrichment';
import BoutonMorchid from './BoutonMorchid';

interface LessonBooksTreasurePanelProps {
  chapterId: ProgramChapterId;
  chapterTitleAr: string;
}

type TreasureSubTab = 'ideas' | 'formulas' | 'solved';

const MASTERED_EXERCISES_KEY = 'kunz_treasure_mastered_exercises_v1';

const KIND_LABELS: Record<'formula' | 'equation' | 'lab', string> = {
  formula: 'قانون وحساب',
  equation: 'معادلة أساسية',
  lab: 'تقنية مخبرية',
};

function loadMasteredExercises(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(MASTERED_EXERCISES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string' && item.length > 0)
      : [];
  } catch {
    return [];
  }
}

export function LessonBooksTreasurePanel({
  chapterId,
  chapterTitleAr,
}: LessonBooksTreasurePanelProps) {
  const bundle = useMemo(() => getUnitTreasureBundle(chapterId), [chapterId]);
  const [activeTab, setActiveTab] = useState<TreasureSubTab>('solved');
  const [expandedIdeaIds, setExpandedIdeaIds] = useState<Record<string, boolean>>({});
  const [revealedSolvedIds, setRevealedSolvedIds] = useState<Record<string, boolean>>({});
  const [masteredIds, setMasteredIds] = useState<string[]>(() => loadMasteredExercises());

  // Reset disclosure state when switching chapter
  useEffect(() => {
    setActiveTab('solved');
    setExpandedIdeaIds({});
    setRevealedSolvedIds({});
  }, [chapterId]);

  const toggleIdea = (id: string) => {
    setExpandedIdeaIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleSolvedReveal = (id: string) => {
    setRevealedSolvedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleMastered = (id: string) => {
    setMasteredIds((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      try {
        window.localStorage.setItem(MASTERED_EXERCISES_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  };

  const unitMasteredCount = bundle.solvedExercises.filter((ex) =>
    masteredIds.includes(ex.id),
  ).length;

  return (
    <div
      data-testid="lesson-books-treasure-panel"
      className="min-w-0 max-w-full space-y-3"
    >
      {/* Compact Header & Sub-tab Segmented Control */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h3 className="text-sm font-extrabold text-stone-950 dark:text-white">
            بنك تمارين «{chapterTitleAr}» للبكالوريا
          </h3>
          <p className="mt-0.5 text-xs text-stone-500 tabular-nums dark:text-slate-400">
            {bundle.ideas.length} أفكار تمارين متكررة · {bundle.formulasAndLabs.length} قوانين وتقنيات ·{' '}
            {bundle.solvedExercises.length} تمارين محلولة
            {unitMasteredCount > 0
              ? ` · أتقنت ${unitMasteredCount}/${bundle.solvedExercises.length}`
              : ''}
          </p>
        </div>

        <select
          aria-label="أقسام بنك التمارين"
          data-testid="treasure-section-select"
          value={activeTab}
          onChange={(e) => setActiveTab(e.target.value as TreasureSubTab)}
          className="min-h-[36px] shrink-0 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-extrabold text-stone-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        >
          <option value="solved">تمارين محلولة للتطبيق ({bundle.solvedExercises.length})</option>
          <option value="ideas">أفكار تمارين متكررة في الباك ({bundle.ideas.length})</option>
          <option value="formulas">قوانين وتقنيات مخبرية ({bundle.formulasAndLabs.length})</option>
        </select>
      </div>

      {/* TAB 1: Recurring BAC Exercise Ideas */}
      {activeTab === 'ideas' && (
        <div
          data-testid="treasure-panel-ideas"
          className="grid grid-cols-1 items-start gap-3 lg:grid-cols-2"
        >
          {bundle.ideas.map((idea, index) => {
            const isExpanded = expandedIdeaIds[idea.id] ?? index === 0;
            return (
              <article
                key={idea.id}
                data-testid={`treasure-idea-card-${idea.id}`}
                className="flex flex-col justify-between rounded-xl border border-stone-200 bg-white p-3.5 transition-colors dark:border-slate-800 dark:bg-slate-950/60"
              >
                <div>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-bold text-teal-700 tabular-nums dark:text-teal-400">
                        {idea.bacExerciseType} · {idea.moleculeOrCaseAr}
                      </p>
                      <h4 className="mt-0.5 text-sm font-extrabold leading-snug text-stone-950 dark:text-white">
                        {idea.titleAr}
                      </h4>
                    </div>
                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      onClick={() => toggleIdea(idea.id)}
                      className="inline-flex h-8 shrink-0 cursor-pointer items-center justify-center gap-1 self-start whitespace-nowrap rounded-lg border border-stone-200 bg-stone-50 px-2.5 text-[11px] font-bold text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      <span>{isExpanded ? 'اختصار' : 'التفاصيل'}</span>
                      {isExpanded ? (
                        <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>

                  <p className="mt-2 text-xs font-medium leading-relaxed text-stone-800 dark:text-slate-200">
                    {idea.mechanismAr}
                  </p>

                  {isExpanded && (
                    <div className="mt-3 space-y-2 border-t border-stone-100 pt-2.5 dark:border-slate-800">
                      <div>
                        <span className="block text-[11px] font-extrabold text-stone-600 dark:text-slate-400">
                          كيف تتعرّف عليها في الوثيقة:
                        </span>
                        <p className="mt-0.5 text-xs leading-relaxed text-stone-700 dark:text-slate-300">
                          {idea.howToSpotInDocAr}
                        </p>
                      </div>

                      <div className="rounded-lg border border-teal-200/80 bg-teal-50/60 p-2.5 dark:border-teal-500/25 dark:bg-teal-500/10">
                        <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-teal-800 dark:text-teal-300">
                          <Sparkles className="h-3 w-3" aria-hidden="true" />
                          <span>جملة التنقيط الذهبية في الباك:</span>
                        </span>
                        <p className="mt-1 text-xs font-bold leading-relaxed text-teal-950 dark:text-teal-100">
                          {idea.keyGradingSentenceAr}
                        </p>
                      </div>

                      <div className="rounded-lg border border-amber-200/80 bg-amber-50/60 p-2.5 dark:border-amber-500/25 dark:bg-amber-500/10">
                        <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-amber-900 dark:text-amber-300">
                          <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                          <span>فخ يجب تفاديه:</span>
                        </span>
                        <p className="mt-1 text-xs font-medium leading-relaxed text-amber-950 dark:text-amber-100">
                          {idea.trapToAvoidAr}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-3 flex items-center justify-end border-t border-stone-100 pt-2.5 dark:border-slate-800">
                  <BoutonMorchid
                    question={`أعطني تطبيقاً قصيراً على فكرة «${idea.titleAr}» في وحدة ${chapterTitleAr} مع جملة التنقيط النموذجية.`}
                    origine={`treasure-idea-${idea.id}`}
                    label="اطلب مثالاً إضافياً من المرشد"
                  />
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* TAB 2: Quantitative Formulas, Equations & Lab Techniques */}
      {activeTab === 'formulas' && (
        <div
          data-testid="treasure-panel-formulas"
          className="divide-y divide-stone-200 overflow-hidden rounded-xl border border-stone-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950/60"
        >
          {bundle.formulasAndLabs.map((item) => (
            <div
              key={item.id}
              data-testid={`treasure-formula-row-${item.id}`}
              className="grid grid-cols-1 gap-2 p-3.5 md:grid-cols-12 md:items-center md:gap-4"
            >
              <div className="min-w-0 md:col-span-4">
                <span className="block text-[11px] font-bold text-teal-700 dark:text-teal-400">
                  {KIND_LABELS[item.kind]}
                </span>
                <h4 className="mt-0.5 text-sm font-extrabold text-stone-950 dark:text-white">
                  {item.labelAr}
                </h4>
              </div>

              <div className="min-w-0 md:col-span-5">
                <div
                  dir="auto"
                  className="rounded-lg border border-stone-200/80 bg-stone-50 px-3 py-2 font-mono text-xs font-bold leading-relaxed text-stone-900 tabular-nums dark:border-slate-800 dark:bg-slate-900 dark:text-teal-200"
                >
                  {item.expressionAr}
                </div>
              </div>

              <div className="min-w-0 md:col-span-3">
                <span className="block text-[10px] font-extrabold text-stone-500 dark:text-slate-400">
                  متى تستعملها؟
                </span>
                <p className="mt-0.5 text-xs font-medium leading-relaxed text-stone-700 dark:text-slate-300">
                  {item.whenToUseAr}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 3: Worked Step-by-Step Mini-Exercises */}
      {activeTab === 'solved' && (
        <div data-testid="treasure-panel-solved" className="space-y-3">
          {bundle.solvedExercises.map((ex) => {
            const isRevealed = Boolean(revealedSolvedIds[ex.id]);
            const isMastered = masteredIds.includes(ex.id);
            return (
              <article
                key={ex.id}
                data-testid={`treasure-solved-card-${ex.id}`}
                className="rounded-xl border border-stone-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950/60"
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-bold text-teal-700 tabular-nums dark:text-teal-400">
                      {ex.bacExerciseType} · {ex.pointsHintAr}
                    </p>
                    <h4 className="mt-0.5 text-sm font-extrabold text-stone-950 dark:text-white">
                      {ex.titleAr}
                    </h4>
                  </div>

                  <button
                    type="button"
                    data-testid={`treasure-mastered-btn-${ex.id}`}
                    aria-pressed={isMastered}
                    onClick={() => toggleMastered(ex.id)}
                    className={`inline-flex min-h-[34px] shrink-0 cursor-pointer items-center justify-center gap-1.5 self-start whitespace-nowrap rounded-lg border px-2.5 py-1 text-xs font-extrabold transition-colors ${
                      isMastered
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-900 dark:border-emerald-400 dark:bg-emerald-500/15 dark:text-emerald-200'
                        : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isMastered ? 'أتقنته ✓' : 'أشّر كمتقن'}</span>
                  </button>
                </div>

                {/* Context Data */}
                <div className="mt-2.5 rounded-lg border border-stone-200/80 bg-stone-50 p-3 dark:border-slate-800 dark:bg-slate-900">
                  <span className="block text-[11px] font-extrabold text-stone-500 dark:text-slate-400">
                    السند والمعطيات التجريبية:
                  </span>
                  <p className="mt-1 whitespace-pre-line text-xs font-medium leading-relaxed text-stone-800 dark:text-slate-200">
                    {ex.contextDataAr}
                  </p>
                </div>

                {/* Question */}
                <div className="mt-2.5">
                  <span className="block text-[11px] font-extrabold text-teal-800 dark:text-teal-300">
                    التعليمة:
                  </span>
                  <p className="mt-0.5 whitespace-pre-line text-xs font-extrabold leading-relaxed text-stone-950 dark:text-white">
                    {ex.questionAr}
                  </p>
                </div>

                {/* Reveal / Hide Toggle */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    data-testid={`treasure-reveal-btn-${ex.id}`}
                    aria-expanded={isRevealed}
                    onClick={() => toggleSolvedReveal(ex.id)}
                    className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-extrabold transition-colors ${
                      isRevealed
                        ? 'border border-stone-300 bg-stone-100 text-stone-800 hover:bg-stone-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                        : 'bg-teal-700 text-white hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400'
                    }`}
                  >
                    <span>{isRevealed ? 'إخفاء الحل النموذجي' : 'اكشف الحل المنهجي النموذجي'}</span>
                    {isRevealed ? (
                      <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>

                  <BoutonMorchid
                    question={`صحّح لي فهمي لهذا التمرين في ${chapterTitleAr}: «${ex.titleAr}» واشرح لي الخطوة الأهم لنيل العلامة الكاملة.`}
                    origine={`treasure-solved-${ex.id}`}
                    label="ناقش الحل مع المرشد"
                  />
                </div>

                {/* Revealed Steps + Model Answer + Captain Tip */}
                {isRevealed && (
                  <div
                    data-testid={`treasure-answer-box-${ex.id}`}
                    className="mt-3 space-y-2.5 border-t border-stone-200 pt-3 dark:border-slate-800"
                  >
                    <div>
                      <span className="block text-[11px] font-extrabold text-stone-600 dark:text-slate-400">
                        خطوات التفكير المنهجي:
                      </span>
                      <ol className="mt-1.5 space-y-1.5">
                        {ex.stepsToSolveAr.map((step, sIdx) => (
                          <li
                            key={sIdx}
                            className="flex items-start gap-2 text-xs font-medium leading-relaxed text-stone-800 dark:text-slate-200"
                          >
                            <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded bg-teal-700 text-[10px] font-extrabold text-white tabular-nums dark:bg-teal-500 dark:text-slate-950">
                              {sIdx + 1}
                            </span>
                            <span>{step}</span>
                          </li>
                        ))}
                      </ol>
                    </div>

                    <div className="rounded-lg border border-teal-200/80 bg-teal-50/60 p-3 dark:border-teal-500/25 dark:bg-teal-500/10">
                      <span className="block text-[11px] font-extrabold text-teal-800 dark:text-teal-300">
                        الإجابة النموذجية المصحّحة:
                      </span>
                      <p className="mt-1 whitespace-pre-line text-xs font-bold leading-relaxed text-teal-950 dark:text-teal-100">
                        {ex.modelAnswerAr}
                      </p>
                    </div>

                    <p className="rounded-lg border border-amber-200/80 bg-amber-50/60 px-3 py-2 text-xs font-bold leading-relaxed text-amber-950 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-100">
                      نصيحة كوتش سينا: {ex.captainTipAr}
                    </p>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
