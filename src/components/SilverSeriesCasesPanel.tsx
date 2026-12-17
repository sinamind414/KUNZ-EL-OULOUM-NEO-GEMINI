// src/components/SilverSeriesCasesPanel.tsx
// Interactive BAC Type 1 / Type 2 / Type 3 Solved Case Studies from السلسلة الفضية
// Supports chapter-scoped embedding (inside LessonsView Lens 3) and full-program filtering (inside ManhadjiyaExercisesPanel).

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpenCheck,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { ProgramChapterId } from '../data/nationalProgramData';
import {
  SILVER_BAC_CASES,
  type SilverBacCaseStudy,
} from '../data/silverSeriesEnrichment';
import { SILVER_BOOK_EXTRA_CASES } from '../data/silverMethodoExercises';
import { evaluateMethodologyRecall } from '../lib/cahierCorpus';
import { useArabicVoiceOver } from '../lib/arabicTts';
import BoutonMorchid from './BoutonMorchid';
import { HighlightableExerciseText } from './HighlightableExerciseText';
import { ManhadjiyaVisualDocumentCard } from './ManhadjiyaVisualDocumentCard';
import { getSilverCaseVisual } from '../lib/manhadjiyaP1Visuals';
import { MobileStickyPicker } from './MobileStickyPicker';
import {
  DOMAIN_MAP,
  getAllowedChapterIds,
  type ProgramPhaseScope,
} from '../lib/programPhases';

interface SilverSeriesCasesPanelProps {
  /** If provided, scopes cases strictly to this chapter (used inside LessonsView Lens 3). */
  chapterId?: ProgramChapterId;
  /** Optional Phase-by-Phase Domain/Unit scope (used inside ManhadjiyaView). */
  phaseScope?: ProgramPhaseScope;
  compact?: boolean;
}

const CHAPTER_FILTER_OPTIONS: { id: ProgramChapterId | 'all'; label: string }[] = [
  { id: 'all', label: 'كل الوحدات' },
  { id: 'u1', label: 'و1 · البروتين' },
  { id: 'u2', label: 'و2 · البنية' },
  { id: 'u3', label: 'و3 · الإنزيمات' },
  { id: 'u4', label: 'و4 · المناعة' },
  { id: 'u5', label: 'و5 · العصبي' },
  { id: 'd2-photo', label: 'و6 · التركيب الضوئي' },
  { id: 'd2-resp', label: 'و7 · التنفس والتخمر' },
  { id: 'd2-bilan', label: 'و8 · حوصلة الطاقة' },
  { id: 'd3-earth', label: 'ج1 · بنية الأرض' },
  { id: 'd3-plates', label: 'ج2 · حركات الصفائح' },
  { id: 'd3-struct', label: 'ج3 · الماغماتية والغوص' },
];

export function SilverSeriesCasesPanel({
  chapterId,
  phaseScope,
  compact = false,
}: SilverSeriesCasesPanelProps) {
  const initialUnit: ProgramChapterId | 'all' =
    chapterId ??
    (phaseScope
      ? phaseScope.chapterId === 'all_in_domain'
        ? 'all'
        : phaseScope.chapterId
      : 'all');
  const [unitFilter, setUnitFilter] = useState<ProgramChapterId | 'all'>(initialUnit);
  const [typeFilter, setTypeFilter] = useState<1 | 2 | 3 | 'all'>('all');
  const [selectedId, setSelectedId] = useState<string>('');
  const [draft, setDraft] = useState('');
  const [revealed, setRevealed] = useState(false);
  const tts = useArabicVoiceOver();

  const allowedDomainChapters = useMemo(
    () => (phaseScope ? DOMAIN_MAP[phaseScope.domainId].chapterIds : null),
    [phaseScope],
  );

  const visibleFilterOptions = useMemo(() => {
    if (!allowedDomainChapters) return CHAPTER_FILTER_OPTIONS;
    return [
      {
        id: 'all' as const,
        label: `كل وحدات ${DOMAIN_MAP[phaseScope!.domainId].codeAr}`,
      },
      ...CHAPTER_FILTER_OPTIONS.filter(
        (opt) => opt.id !== 'all' && allowedDomainChapters.includes(opt.id),
      ),
    ];
  }, [allowedDomainChapters, phaseScope]);

  useEffect(() => {
    if (chapterId) {
      setUnitFilter(chapterId);
    } else if (phaseScope) {
      setUnitFilter(
        phaseScope.chapterId === 'all_in_domain' ? 'all' : phaseScope.chapterId,
      );
      setDraft('');
      setRevealed(false);
    }
  }, [chapterId, phaseScope]);

  const allSilverCases = useMemo(
    () => [...SILVER_BAC_CASES, ...SILVER_BOOK_EXTRA_CASES],
    [],
  );

  const cases: SilverBacCaseStudy[] = useMemo(() => {
    let base: SilverBacCaseStudy[];
    if (chapterId) {
      base = allSilverCases.filter((c) => c.chapterId === chapterId);
    } else if (unitFilter !== 'all') {
      base = allSilverCases.filter((c) => c.chapterId === unitFilter);
    } else if (phaseScope) {
      const allowed = new Set(getAllowedChapterIds(phaseScope.domainId, 'all_in_domain'));
      base = allSilverCases.filter((c) => allowed.has(c.chapterId));
    } else {
      base = allSilverCases;
    }
    if (typeFilter === 'all') return base;
    return base.filter((c) => c.exerciseType === typeFilter);
  }, [allSilverCases, chapterId, unitFilter, phaseScope, typeFilter]);

  const activeCase = useMemo(() => {
    if (cases.length === 0) return null;
    return cases.find((c) => c.id === selectedId) ?? cases[0];
  }, [cases, selectedId]);

  const recallEval = useMemo(() => {
    if (!activeCase || draft.trim().length === 0) return null;
    return evaluateMethodologyRecall(draft, activeCase.keywordsAr);
  }, [activeCase, draft]);

  const handleSelectCase = (id: string) => {
    setSelectedId(id);
    setDraft('');
    setRevealed(false);
    tts.stop();
  };

  // Mobile (< 1024px): the desktop case rail is hidden and a `MobileStickyPicker`
  // sits above the active case card.
  const caseDetailRef = useRef<HTMLDivElement | null>(null);
  const scrollToCaseDetail = () => {
    const top = caseDetailRef.current?.getBoundingClientRect().top;
    if (top === undefined) return;
    window.scrollTo({ top: window.scrollY + top, behavior: 'smooth' });
  };
  const handleSelectCaseFromPicker = (id: string) => {
    handleSelectCase(id);
    scrollToCaseDetail();
  };

  if (chapterId && cases.length === 0) {
    return null;
  }

  return (
    <div
      data-testid={compact ? 'lesson-silver-cases-panel' : 'silver-cases-panel'}
      className="min-w-0 max-w-full space-y-3"
    >
      {/* Header + Filters (full mode only) */}
      {!compact ? (
        <div className="space-y-2 rounded-xl border border-stone-200 bg-stone-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-stone-950 dark:text-white">
                دراسات حالات وتمارين الباك المحلولة — السلسلة الفضية والمُرافق ({allSilverCases.length})
              </h3>
              <p className="text-xs text-stone-500 dark:text-slate-400">
                وضعيات حقيقية شاملة للبيولوجيا والجيولوجيا مصنّفة حسب التمرين (5 / 7 / 8 ن) ومستوى الاستدلال (1 إلى 4).
              </p>
            </div>
            <div className="flex flex-wrap gap-1">
              {(
                [
                  { id: 'all', label: 'كل التمارين' },
                  { id: 1, label: 'ت1 (5 ن)' },
                  { id: 2, label: 'ت2 (7 ن)' },
                  { id: 3, label: 'ت3 (8 ن)' },
                ] as const
              ).map((t) => (
                <button
                  key={String(t.id)}
                  type="button"
                  onClick={() => {
                    setTypeFilter(t.id);
                    setDraft('');
                    setRevealed(false);
                  }}
                  className={`cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-extrabold transition-colors ${
                    typeFilter === t.id
                      ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                      : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-100 dark:hover:bg-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {visibleFilterOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setUnitFilter(opt.id);
                  setDraft('');
                  setRevealed(false);
                }}
                className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
                  unitFilter === opt.id
                    ? 'border-stone-900 bg-stone-900 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                    : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-100 dark:hover:bg-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-stone-700 dark:text-slate-300">
            <BookOpenCheck className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            <span>حالات بكالوريا نموذجية محلولة لهذه الوحدة (السلسلة الفضية والمُرافق · {cases.length})</span>
          </span>
          <div className="flex flex-wrap gap-1.5">
            {cases.map((c) => {
              const active = c.id === activeCase?.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => handleSelectCase(c.id)}
                  className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
                    active
                      ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                      : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100 dark:hover:bg-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                  }`}
                >
                  ت{c.exerciseType} ({c.points} ن) · {c.titleAr.split(' ').slice(0, 3).join(' ')}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Workspace */}
      {cases.length === 0 ? (
        <p className="rounded-xl border border-stone-200 bg-stone-50 p-4 text-center text-xs font-bold text-stone-500 dark:border-slate-800 dark:bg-slate-900">
          لا توجد حالات مطابقة لهذه التصفية؛ اختر «كل التمارين» أو وحدة أخرى.
        </p>
      ) : (
        <div className={compact ? 'space-y-3' : 'space-y-3'}>
          {!compact && (
            <MobileStickyPicker
              items={cases.map((c) => ({
                id: c.id,
                shortLabel: c.titleAr,
                prefix: `ت${c.exerciseType}.`,
                searchText: `${c.unitLabelAr} ${c.contextAr} ${c.keywordsAr.join(' ')}`,
              }))}
              selectedId={activeCase?.id ?? ''}
              onSelect={handleSelectCaseFromPicker}
              ariaLabel="حالات الباك المحلولة"
              testIdPrefix="silver-case"
              searchPlaceholder="ابحث في الحالات (مثلاً: مناعة، تنفس، جيولوجيا)..."
              filters={[
                { id: 'all', label: 'كل التمارين' },
                { id: '1', label: 'ت1 (5 ن)' },
                { id: '2', label: 'ت2 (7 ن)' },
                { id: '3', label: 'ت3 (8 ن)' },
              ]}
              activeFilter={String(typeFilter)}
              onFilterChange={(id) => {
                setTypeFilter(id === 'all' ? 'all' : (Number(id) as 1 | 2 | 3));
                setDraft('');
                setRevealed(false);
              }}
              onNavigateToContent={scrollToCaseDetail}
            />
          )}

          <div className={compact ? 'space-y-3' : 'grid grid-cols-1 gap-3 lg:grid-cols-12'}>
            {/* Case Selector Rail (Full mode, desktop only) */}
            {!compact && (
              <div className="hidden max-h-[420px] space-y-1.5 overflow-y-auto pl-1 lg:col-span-4 lg:block">
              {cases.map((c) => {
                const isSelected = c.id === activeCase?.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    data-testid={`silver-case-item-${c.id}`}
                    onClick={() => handleSelectCase(c.id)}
                    className={`w-full cursor-pointer rounded-xl border p-2.5 text-right transition-colors ${
                      isSelected
                        ? 'border-teal-700 bg-teal-50/80 text-teal-950 dark:border-teal-400 dark:bg-teal-950/40 dark:text-teal-100'
                        : 'border-stone-200 bg-white text-stone-800 hover:bg-stone-50 dark:hover:bg-slate-800 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-200'
                    }`}
                  >
                    <div className="text-[11px] font-bold text-stone-500 tabular-nums dark:text-slate-400">
                      {c.unitLabelAr} · ت{c.exerciseType} ({c.points} ن) · مستوى {c.reasoningLevel}
                    </div>
                    <div className="mt-0.5 text-xs font-extrabold leading-snug">
                      {c.titleAr}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Active Case Card */}
          {activeCase && (
            <div
              ref={caseDetailRef}
              className={`min-w-0 space-y-3 rounded-xl border border-stone-200 bg-stone-50/70 p-3.5 sm:p-4 dark:border-slate-800 dark:bg-slate-800/40 ${
                compact ? '' : 'lg:col-span-8'
              }`}
            >
              {/* Metadata line — clean text + middle dots, zero pill clutter */}
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs font-extrabold">
                <span className="text-teal-800 tabular-nums dark:text-teal-300">
                  {activeCase.unitLabelAr} · التمرين {activeCase.exerciseType} ({activeCase.points} نقاط) · مستوى الاستدلال {activeCase.reasoningLevel}/4
                </span>
              </div>

              <h4 className="text-sm font-extrabold leading-relaxed text-stone-950 sm:text-base dark:text-white">
                {activeCase.titleAr}
              </h4>

              <div className="space-y-2 rounded-xl border border-stone-200 bg-white p-3 text-xs leading-[2.0] dark:border-slate-800 dark:bg-slate-900">
                <HighlightableExerciseText
                  storageId={`silver:${activeCase.id}:context`}
                  text={activeCase.contextAr}
                  as="p"
                  prefix={
                    <strong className="text-stone-950 dark:text-white">
                      السياق العلمي:{' '}
                    </strong>
                  }
                  className="text-stone-700 dark:text-slate-300"
                />
                <div className="border-t border-stone-100 pt-2 dark:border-slate-800">
                  <HighlightableExerciseText
                    storageId={`silver:${activeCase.id}:doc`}
                    text={activeCase.documentSummaryAr}
                    as="p"
                    prefix={
                      <strong className="text-teal-800 dark:text-teal-300">
                        معطيات الوثائق والتجارب:{' '}
                      </strong>
                    }
                    className="text-stone-700 dark:text-slate-300"
                  />
                </div>
              </div>

              <ManhadjiyaVisualDocumentCard
                bundle={getSilverCaseVisual(activeCase.id)}
                compact={compact}
                testId="silver-case-visual-doc"
              />

              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="block text-xs font-extrabold text-stone-700 dark:text-slate-300">
                    التعليمات المطلوبة:
                  </span>
                  <span className="text-[11px] font-semibold text-teal-700 dark:text-teal-300">
                    ظلّل أي كلمة مفتاحية لتصنيفها
                  </span>
                </div>
                <ol className="space-y-1">
                  {activeCase.instructionsAr.map((ins, i) => (
                    <li
                      key={i}
                      className="rounded-lg border border-stone-200/80 bg-white px-3 py-2 text-xs font-bold leading-[2.0] text-stone-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
                    >
                      <HighlightableExerciseText
                        storageId={`silver:${activeCase.id}:ins:${i}`}
                        text={ins}
                        as="span"
                        prefix={
                          <span className="ml-1.5 font-extrabold text-teal-700 tabular-nums dark:text-teal-400">
                            {i + 1}.
                          </span>
                        }
                      />
                    </li>
                  ))}
                </ol>
              </div>

              {/* Active Recall Scratchpad */}
              <div>
                <label
                  htmlFor={`silver-draft-${activeCase.id}`}
                  className="mb-1 block text-xs font-extrabold text-stone-600 dark:text-slate-300"
                >
                  حاول صياغة خطوات حلك أولاً (يُقارن تلقائياً بمفاتيح التصحيح):
                </label>
                <textarea
                  id={`silver-draft-${activeCase.id}`}
                  rows={3}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="اكتب استدلالك العلمي هنا قبل كشف الحل النموذجي..."
                  className="w-full rounded-xl border border-stone-300 bg-white p-2.5 text-xs leading-relaxed text-stone-900 focus:border-teal-600 focus:outline-none sm:text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  data-testid="silver-case-reveal-btn"
                  onClick={() => setRevealed((v) => !v)}
                  className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-1.5 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950"
                >
                  {revealed ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>إخفاء الحل النموذجي</span>
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>كشف الإجابة النموذجية ومفاتيح التنقيط</span>
                    </>
                  )}
                </button>

                {revealed && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void tts.toggle(activeCase.modelAnswerAr)}
                      className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-extrabold text-stone-800 hover:bg-stone-100 dark:hover:bg-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    >
                      {tts.isLoading ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-teal-700 dark:text-teal-400" aria-hidden="true" />
                          <span>جاري تحضير الصوت...</span>
                        </>
                      ) : tts.isPlaying ? (
                        <>
                          <VolumeX className="h-3.5 w-3.5 text-rose-600" aria-hidden="true" />
                          <span>إيقاف القراءة</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                          <span>استمع للحل الصوتي</span>
                        </>
                      )}
                    </button>
                    {tts.error && (
                      <span className="text-[11px] font-bold text-rose-700 dark:text-rose-300">
                        {tts.error}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {revealed && (
                <div
                  data-testid="silver-case-answer-box"
                  className="space-y-2.5 rounded-xl border border-teal-200 bg-white p-3.5 dark:border-teal-500/30 dark:bg-slate-900"
                >
                  {recallEval && (
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-teal-800 tabular-nums dark:text-teal-300">
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        تطابق مسودتك: {recallEval.matchedCount} من {activeCase.keywordsAr.length} كلمات مفتاحية ({recallEval.coveragePct}%)
                      </span>
                    </div>
                  )}

                  <div className="whitespace-pre-line text-xs font-semibold leading-relaxed text-stone-900 sm:text-sm dark:text-slate-100">
                    {activeCase.modelAnswerAr}
                  </div>

                  <div className="border-t border-stone-100 pt-2 dark:border-slate-800">
                    <span className="mb-1 block text-[11px] font-extrabold text-stone-500 dark:text-slate-400">
                      مفاتيح التصحيح النموذجي:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {activeCase.keywordsAr.map((kw) => {
                        const hit = recallEval?.matched.includes(kw);
                        return (
                          <span
                            key={kw}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-xs font-extrabold ${
                              hit
                                ? 'border-emerald-400 bg-emerald-100 text-emerald-900 dark:border-emerald-500/50 dark:bg-emerald-500/20 dark:text-emerald-200'
                                : 'border-stone-200 bg-stone-50 text-stone-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                            }`}
                          >
                            {hit && <CheckCircle2 className="h-3 w-3 text-emerald-600" aria-hidden="true" />}
                            <span>{kw}</span>
                          </span>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-start gap-2 rounded-lg bg-rose-50/70 p-2.5 dark:bg-rose-500/10">
                    <AlertTriangle
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600 dark:text-rose-400"
                      aria-hidden="true"
                    />
                    <p className="text-xs font-bold leading-snug text-rose-900 dark:text-rose-200">
                      فخ المصحح: {activeCase.correctorTrapAr}
                    </p>
                  </div>

                  <div className="flex justify-end">
                    <BoutonMorchid
                      origine={`silver-case-${activeCase.id}`}
                      label="ناقش هذه الحالة مع كوتش سينا"
                      question={`في حالة «${activeCase.titleAr}» (${activeCase.unitLabelAr})، اشرح لي بالتفصيل كيف أبني الإجابة النموذجية وأتجنب فخ المصحح.`}
                    />
                  </div>
                </div>
              )}
            </div>
          )}
          </div>
        </div>
      )}
    </div>
  );
}
