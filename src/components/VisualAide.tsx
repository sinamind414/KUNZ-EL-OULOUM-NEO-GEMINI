// src/components/VisualAide.tsx
// المساعد البصري العلمي (VisualAide) المنظّم حسب فصول وأنشطة الكتاب المدرسي الرسمي 3 ثانوي
// يجمع بين: (1) الوثائق والرسوم والمنحنيات مرتّبة بدقة حسب أنشطة الكتاب (ن1..نN + الحصيلة)
// و (2) مخبر التجارب العلمية بالمنهجية الرسمية (الهدف ← البروتوكول ← الملاحظة ← الاستنتاج + اختبار الفهم).

import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BookMarked,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  EyeOff,
  FlaskConical,
  HelpCircle,
  Image as ImageIcon,
  Layers,
  Lightbulb,
  Loader2,
  Maximize2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ProgramChapterId } from '../data/nationalProgramData';
import { getTextbookUnit } from '../data/officialTextbookData';
import {
  buildTextbookVisualSections,
  getExperimentsForChapter,
  type ScientificExperimentSpec,
} from '../data/visualAideTextbookMap';
import { getVisualAideConcepts } from '../lib/drillVisuals';
import { useArabicVoiceOver } from '../lib/arabicTts';
import { DrillSvgGraphs } from './DrillSvgGraphs';
import { CaptainAvatar } from './CaptainCoach';
import BoutonMorchid from './BoutonMorchid';

interface VisualAideProps {
  chapterId: ProgramChapterId;
  chapterTitleAr?: string;
}

type VisualAideViewMode = 'lessons' | 'experiments';

// Concepts whose diagram/curve has a verified crisp SVG graphic that supersedes an AI plate
const PREFER_SVG_GRAPH_CONCEPT_IDS = new Set([
  'va-u1-ribosome',
  'va-u2-levels',
  'va-u2-tertiary-bonds',
  'va-u2-amino-formula',
  'va-u2-electrophoresis',
  'va-u2-amphoteric',
  'va-u3-ph-exao',
  'va-u3-temp-exao',
]);

function getPreferredStageMode(
  conceptId: string | undefined,
  hasGraph: boolean,
): 'illustration' | 'graph' {
  if (hasGraph && conceptId && PREFER_SVG_GRAPH_CONCEPT_IDS.has(conceptId)) {
    return 'graph';
  }
  return 'illustration';
}

export function VisualAide({ chapterId }: VisualAideProps) {
  const unitSpec = useMemo(() => getTextbookUnit(chapterId), [chapterId]);
  const sections = useMemo(
    () => buildTextbookVisualSections(chapterId),
    [chapterId],
  );
  const allConcepts = useMemo(
    () => getVisualAideConcepts(chapterId),
    [chapterId],
  );
  const allExperiments = useMemo(
    () => getExperimentsForChapter(chapterId),
    [chapterId],
  );

  // Flattened textbook-ordered concepts list for Prev/Next stepping
  const orderedConcepts = useMemo(
    () => sections.flatMap((sec) => sec.concepts),
    [sections],
  );
  const conceptPool = orderedConcepts.length > 0 ? orderedConcepts : allConcepts;

  const initialConcept = sections[0]?.concepts[0] ?? conceptPool[0] ?? null;
  const [viewMode, setViewMode] = useState<VisualAideViewMode>('lessons');
  const [activeSectionKey, setActiveSectionKey] = useState<string>(
    sections[0]?.key ?? '1',
  );
  const [activeConceptId, setActiveConceptId] = useState<string>(
    initialConcept?.id ?? '',
  );
  const [subPlateIdx, setSubPlateIdx] = useState(0);
  const [stageMode, setStageMode] = useState<'illustration' | 'graph'>(() =>
    getPreferredStageMode(initialConcept?.id, Boolean(initialConcept?.linkedGraphId)),
  );
  const [zoomOpen, setZoomOpen] = useState(false);
  const [brokenIds, setBrokenIds] = useState<string[]>([]);

  // Experiment Lab state
  const [activeExperimentId, setActiveExperimentId] = useState<string>(
    allExperiments[0]?.id ?? '',
  );
  const [revealedCheckIds, setRevealedCheckIds] = useState<string[]>([]);

  const tts = useArabicVoiceOver();

  // Reset cleanly on chapter switch
  useEffect(() => {
    tts.stop();
    const firstSec = sections[0];
    const firstConcept = firstSec?.concepts[0] ?? conceptPool[0] ?? null;
    setViewMode('lessons');
    setActiveSectionKey(firstSec?.key ?? '1');
    setActiveConceptId(firstConcept?.id ?? '');
    setSubPlateIdx(0);
    setStageMode(
      getPreferredStageMode(firstConcept?.id, Boolean(firstConcept?.linkedGraphId)),
    );
    setZoomOpen(false);
    setActiveExperimentId(allExperiments[0]?.id ?? '');
    setRevealedCheckIds([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chapterId]);

  const activeSection = useMemo(() => {
    return sections.find((s) => s.key === activeSectionKey) ?? sections[0] ?? null;
  }, [sections, activeSectionKey]);

  const concept = useMemo(() => {
    if (activeSection && activeSection.concepts.length > 0) {
      const inSection = activeSection.concepts.find((c) => c.id === activeConceptId);
      if (inSection) return inSection;
      return activeSection.concepts[0];
    }
    return conceptPool.find((c) => c.id === activeConceptId) ?? conceptPool[0] ?? null;
  }, [activeSection, activeConceptId, conceptPool]);

  const globalConceptIdx = concept
    ? Math.max(0, conceptPool.findIndex((c) => c.id === concept.id))
    : 0;

  // Linked experiment for the currently viewed textbook activity / concept
  const activeSectionExperiment = useMemo<ScientificExperimentSpec | null>(() => {
    if (!activeSection) return null;
    if (concept) {
      const exactMatch = allExperiments.find((e) =>
        e.linkedConceptIds.includes(concept.id),
      );
      if (exactMatch) return exactMatch;
    }
    return activeSection.experiments[0] ?? null;
  }, [activeSection, concept, allExperiments]);

  const activeExperiment = useMemo<ScientificExperimentSpec | null>(() => {
    if (allExperiments.length === 0) return null;
    return (
      allExperiments.find((e) => e.id === activeExperimentId) ?? allExperiments[0]
    );
  }, [allExperiments, activeExperimentId]);

  const jumpToConceptByGlobalIndex = (nextIdx: number) => {
    const target = conceptPool[nextIdx];
    if (!target) return;
    const ownerSection = sections.find((sec) =>
      sec.concepts.some((c) => c.id === target.id),
    );
    if (ownerSection) {
      setActiveSectionKey(ownerSection.key);
    }
    setActiveConceptId(target.id);
    setSubPlateIdx(0);
    setStageMode(getPreferredStageMode(target.id, Boolean(target.linkedGraphId)));
  };

  useEffect(() => {
    if (!zoomOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setZoomOpen(false);
      } else if (conceptPool.length > 1 && e.key === 'ArrowLeft') {
        jumpToConceptByGlobalIndex((globalConceptIdx + 1) % conceptPool.length);
      } else if (conceptPool.length > 1 && e.key === 'ArrowRight') {
        jumpToConceptByGlobalIndex(
          (globalConceptIdx - 1 + conceptPool.length) % conceptPool.length,
        );
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoomOpen, globalConceptIdx, conceptPool.length]);

  if (!concept) return null;

  const conceptPlates = [concept.plate, ...(concept.extraPlates ?? [])];
  const activePlate = conceptPlates[subPlateIdx] ?? concept.plate;
  const hasGraph = Boolean(concept.linkedGraphId);
  const showingGraph = stageMode === 'graph' && hasGraph;
  const isBroken = brokenIds.includes(activePlate.id);

  const lightboxTitle = showingGraph
    ? (concept.linkedGraphTitleAr ?? activePlate.titleAr)
    : activePlate.titleAr;

  const handleSelectConcept = (conceptId: string) => {
    const target = conceptPool.find((c) => c.id === conceptId);
    const ownerSection = sections.find((sec) =>
      sec.concepts.some((c) => c.id === conceptId),
    );
    if (ownerSection) {
      setActiveSectionKey(ownerSection.key);
    }
    setActiveConceptId(conceptId);
    setSubPlateIdx(0);
    setStageMode(getPreferredStageMode(conceptId, Boolean(target?.linkedGraphId)));
  };

  const handleOpenExperimentInLab = (expId: string) => {
    tts.stop();
    setActiveExperimentId(expId);
    setViewMode('experiments');
  };

  const handleJumpFromExperimentToPlate = (exp: ScientificExperimentSpec) => {
    tts.stop();
    const targetConceptId = exp.linkedConceptIds[0];
    const targetConcept = targetConceptId
      ? conceptPool.find((c) => c.id === targetConceptId)
      : undefined;
    const ownerSec = sections.find(
      (s) =>
        s.key === exp.activityNum ||
        (targetConceptId && s.concepts.some((c) => c.id === targetConceptId)),
    );
    if (ownerSec) {
      setActiveSectionKey(ownerSec.key);
    }
    if (targetConceptId) {
      setActiveConceptId(targetConceptId);
    }
    setSubPlateIdx(0);
    setStageMode(
      getPreferredStageMode(targetConceptId, Boolean(targetConcept?.linkedGraphId)),
    );
    setViewMode('lessons');
  };

  const toggleRevealCheck = (expId: string) => {
    setRevealedCheckIds((prev) =>
      prev.includes(expId) ? prev.filter((id) => id !== expId) : [...prev, expId],
    );
  };

  return (
    <section
      dir="rtl"
      data-testid="visual-aide-studio"
      aria-label={`المساعد البصري المنظّم حسب الكتاب المدرسي: ${unitSpec.officialTitleAr}`}
      className="min-w-0 max-w-full overflow-hidden rounded-2xl border border-stone-200 bg-stone-50/70 p-3 sm:p-4 dark:border-slate-800 dark:bg-slate-950/60"
    >
      {/* Top Header: Official Textbook Unit Alignment + 2-Mode Switcher (Lessons vs Experiments Lab) */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-stone-200 pb-3 dark:border-slate-800">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-stone-500 dark:text-slate-400">
            <BookMarked className="h-3.5 w-3.5 shrink-0 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            <span className="font-extrabold text-teal-800 dark:text-teal-300">
              تنظيم الكتاب المدرسي الرسمي
            </span>
            <span aria-hidden="true">·</span>
            <span>الوحدة {unitSpec.unitNumber}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{unitSpec.pagesAr}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {conceptPool.length} وثيقة و {allExperiments.length} تجارب علمية
            </span>
          </div>
          <h3 className="mt-0.5 text-sm font-extrabold text-stone-950 dark:text-white">
            المساعد البصري ومخبر التجارب: {unitSpec.officialTitleAr}
          </h3>
        </div>

        {/* Single Clean Mode Toggle (No nested tablist!) */}
        <button
          type="button"
          data-testid={viewMode === 'lessons' ? 'visual-aide-view-experiments' : 'visual-aide-view-lessons'}
          aria-pressed={viewMode === 'experiments'}
          onClick={() => {
            tts.stop();
            setViewMode((m) => (m === 'lessons' ? 'experiments' : 'lessons'));
          }}
          className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-stone-200 bg-white px-3 py-1 text-xs font-extrabold text-stone-800 transition-colors hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
        >
          {viewMode === 'lessons' ? (
            <>
              <FlaskConical className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              <span className="tabular-nums">مخبر التجارب ({allExperiments.length})</span>
            </>
          ) : (
            <>
              <Layers className="h-3.5 w-3.5 shrink-0 text-teal-600 dark:text-teal-400" aria-hidden="true" />
              <span>← العودة لوثائق الأنشطة</span>
            </>
          )}
        </button>
      </div>

      {/* =================================================================== */}
      {/* MODE 1: TEXTBOOK CHAPTER-BY-CHAPTER / ACTIVITY-BY-ACTIVITY VISUALS  */}
      {/* =================================================================== */}
      {viewMode === 'lessons' && (
        <div
          data-testid="visual-aide-curated-panel"
          className="mt-3 min-w-0 max-w-full space-y-3"
        >
          {/* Compact Activity & Document Picker (RTL-safe full-width select on mobile) */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <select
              aria-label="اختر النشاط والوثيقة حسب الكتاب المدرسي"
              data-testid="visual-aide-activity-select"
              value={concept.id}
              onChange={(e) => handleSelectConcept(e.target.value)}
              className="min-h-[36px] w-full max-w-full min-w-0 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-extrabold text-stone-900 focus:border-teal-600 focus:outline-none sm:w-auto sm:flex-1 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              {sections.map((sec) => (
                <optgroup key={sec.key} label={`${sec.labelShortAr} (${sec.pageRef})`}>
                  {sec.concepts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {sec.labelShortAr} · {c.chipLabelAr}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>

            {conceptPool.length > 1 && (
              <div className="inline-flex shrink-0 items-center gap-1.5">
                <span className="tabular-nums text-[11px] font-extrabold text-teal-800 dark:text-teal-300">
                  {globalConceptIdx + 1} / {conceptPool.length}
                </span>
                <div className="inline-flex items-center gap-0.5 rounded-lg border border-stone-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-900">
                  <button
                    type="button"
                    data-testid="visual-aide-prev-btn"
                    onClick={() =>
                      jumpToConceptByGlobalIndex(
                        (globalConceptIdx - 1 + conceptPool.length) %
                          conceptPool.length,
                      )
                    }
                    aria-label="الوثيقة العلمية السابقة"
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-stone-700 hover:bg-stone-100 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    data-testid="visual-aide-next-btn"
                    onClick={() =>
                      jumpToConceptByGlobalIndex(
                        (globalConceptIdx + 1) % conceptPool.length,
                      )
                    }
                    aria-label="الوثيقة العلمية التالية"
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-stone-700 hover:bg-stone-100 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Two-Zone Educational Stage: Visual Canvas (7 cols) + Decoding & Experiment Deck (5 cols) */}
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
            {/* LEFT/PRIMARY STAGE (7 cols): HD Plate / Experimental SVG Graph */}
            <div className="min-w-0 flex flex-col justify-between overflow-hidden rounded-xl border border-stone-200 bg-white p-3 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-2.5 space-y-2 border-b border-stone-100 pb-2.5 dark:border-slate-800">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-stone-500 dark:text-slate-400">
                    <BookOpen className="h-3 w-3 shrink-0 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                    <span>{activeSection?.titleAr}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{activePlate.pageRef}</span>
                  </div>
                  <h4 className="mt-0.5 break-words text-xs font-extrabold leading-snug text-stone-950 sm:text-sm dark:text-white">
                    {lightboxTitle}
                  </h4>
                </div>

                {/* Stage controls: Illustration vs Graph + Zoom + Save */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {hasGraph ? (
                    <div
                      role="group"
                      aria-label="التبديل بين الرسم التوضيحي والمنحنى المرتبط"
                      className="inline-flex rounded-lg border border-stone-200 bg-stone-50 p-0.5 dark:border-slate-700 dark:bg-slate-950"
                    >
                      <button
                        type="button"
                        aria-pressed={!showingGraph}
                        data-testid="visual-aide-mode-illustration"
                        onClick={() => setStageMode('illustration')}
                        className={`inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
                          !showingGraph
                            ? 'bg-stone-900 text-white dark:bg-teal-500 dark:text-slate-950'
                            : 'text-stone-600 hover:text-stone-950 dark:hover:text-white dark:text-slate-300'
                        }`}
                      >
                        <ImageIcon className="h-3 w-3" aria-hidden="true" />
                        <span>الرسم</span>
                      </button>
                      <button
                        type="button"
                        aria-pressed={showingGraph}
                        data-testid="visual-aide-mode-graph"
                        onClick={() => setStageMode('graph')}
                        className={`inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
                          showingGraph
                            ? 'bg-stone-900 text-white dark:bg-teal-500 dark:text-slate-950'
                            : 'text-stone-600 hover:text-stone-950 dark:hover:text-white dark:text-slate-300'
                        }`}
                      >
                        <Activity className="h-3 w-3" aria-hidden="true" />
                        <span>المنحنى التجريبي</span>
                      </button>
                    </div>
                  ) : (
                    <span className="text-[11px] font-bold text-stone-500 dark:text-slate-400">
                      انقر على الوثيقة للتكبير بملء الشاشة
                    </span>
                  )}

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="visual-aide-zoom-btn"
                      onClick={() => setZoomOpen(true)}
                      aria-label="تكبير الصورة التوضيحية"
                      className="inline-flex min-h-[30px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-extrabold text-stone-800 hover:bg-stone-100 dark:hover:bg-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    >
                      <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>تكبير</span>
                    </button>

                    {!showingGraph && (
                      <a
                        href={activePlate.url}
                        download={`${activePlate.id}.jpg`}
                        aria-label="حفظ الصورة التوضيحية"
                        className="inline-flex min-h-[30px] items-center gap-1 whitespace-nowrap rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-extrabold text-stone-800 hover:bg-stone-100 dark:hover:bg-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span className="hidden sm:inline">حفظ</span>
                      </a>
                    )}
                  </div>
                </div>
              </div>

              <div className="w-full min-w-0 max-w-full overflow-hidden rounded-xl border border-stone-100 bg-white dark:border-slate-800 dark:bg-slate-950">
                {showingGraph && concept.linkedGraphId ? (
                  <div className="w-full min-w-0 max-w-full overflow-hidden p-1.5">
                    <DrillSvgGraphs
                      graphId={concept.linkedGraphId}
                      titleAr={concept.linkedGraphTitleAr ?? activePlate.titleAr}
                    />
                  </div>
                ) : !isBroken ? (
                  <button
                    type="button"
                    onClick={() => setZoomOpen(true)}
                    aria-label={`فتح ${activePlate.titleAr} بملء الشاشة`}
                    className="group relative flex w-full cursor-pointer items-center justify-center bg-white p-1.5 text-center dark:bg-slate-900/95"
                  >
                    <img
                      src={activePlate.url}
                      alt={activePlate.altAr}
                      referrerPolicy="no-referrer"
                      loading="eager"
                      onError={() =>
                        setBrokenIds((prev) =>
                          prev.includes(activePlate.id)
                            ? prev
                            : [...prev, activePlate.id],
                        )
                      }
                      className="mx-auto block h-auto max-h-[250px] w-full max-w-full rounded-lg object-contain transition-transform duration-200 group-hover:scale-[1.01] sm:max-h-[280px] dark:brightness-95 dark:contrast-[1.03]"
                    />
                  </button>
                ) : (
                  <div className="flex h-[180px] flex-col items-center justify-center gap-2 bg-stone-50 p-4 text-center dark:bg-slate-900">
                    <ImageIcon className="h-7 w-7 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                    <span className="text-xs font-extrabold text-stone-800 dark:text-slate-100">
                      {activePlate.titleAr}
                    </span>
                  </div>
                )}
              </div>

              {conceptPlates.length > 1 && !showingGraph && (
                <div
                  role="group"
                  aria-label="الوثائق المرافقة لهذا النشاط"
                  className="mt-2 flex w-full max-w-full flex-wrap items-center gap-1.5 pb-1"
                >
                  {conceptPlates.map((pl, pIdx) => {
                    const isCurrent = pIdx === subPlateIdx;
                    return (
                      <button
                        key={pl.id}
                        type="button"
                        aria-pressed={isCurrent}
                        data-testid={`visual-aide-subplate-${pl.id}`}
                        onClick={() => setSubPlateIdx(pIdx)}
                        className={`inline-flex max-w-full cursor-pointer items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-extrabold transition-colors ${
                          isCurrent
                            ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-400 dark:text-slate-950'
                            : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100 dark:hover:bg-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        <span className="shrink-0 tabular-nums">{pIdx + 1}.</span>
                        <span className="truncate">{pl.pageRef}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              <p className="mt-2 text-xs font-medium leading-relaxed text-stone-600 dark:text-slate-400">
                {activePlate.captionAr}
              </p>
            </div>

            {/* RIGHT/SECONDARY DECK (5 cols): Decoding Keys + Linked Textbook Experiment + Captain Hook */}
            <div className="min-w-0 flex flex-col justify-between gap-2.5 lg:col-span-5">
              {/* Structured Decoding Keys */}
              <div className="rounded-xl border border-stone-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                <span className="block text-xs font-extrabold text-stone-700 dark:text-slate-300">
                  مفتاح استغلال الوثيقة (بلغة المصحّح):
                </span>
                <div className="mt-2 space-y-1.5">
                  {concept.legendKeys.map((item) => (
                    <div
                      key={item.code}
                      className="flex items-start gap-2 rounded-lg border border-stone-100 bg-stone-50/80 p-2 dark:border-slate-800 dark:bg-slate-800/40"
                    >
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-teal-700 text-[10px] font-extrabold text-white tabular-nums dark:bg-teal-500 dark:text-slate-950">
                        {item.code}
                      </span>
                      <div className="min-w-0">
                        <span className="block text-xs font-extrabold text-stone-950 dark:text-white">
                          {item.termAr}
                        </span>
                        <p className="mt-0.5 text-[11px] font-medium leading-snug text-stone-600 dark:text-slate-300">
                          {item.roleAr}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Linked Scientific Experiment Spotlight for this Activity */}
              {activeSectionExperiment && (
                <div
                  data-testid="visual-aide-linked-experiment"
                  className="rounded-xl border border-amber-200/90 bg-amber-50/55 p-3 dark:border-amber-500/30 dark:bg-amber-950/20"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-amber-900 dark:text-amber-300">
                        <FlaskConical className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>التجربة العلمية لهذا النشاط ({activeSectionExperiment.pageRef})</span>
                      </span>
                      <h5 className="mt-0.5 text-xs font-extrabold text-stone-950 dark:text-white">
                        {activeSectionExperiment.titleAr}
                      </h5>
                    </div>
                  </div>
                  <p className="mt-1.5 text-[11px] font-medium leading-relaxed text-stone-800 dark:text-slate-200">
                    <span className="font-extrabold text-amber-900 dark:text-amber-300">
                      الاستنتاج التجريبي:{' '}
                    </span>
                    {activeSectionExperiment.conclusionAr}
                  </p>
                  <button
                    type="button"
                    data-testid="visual-aide-open-experiment-btn"
                    onClick={() =>
                      handleOpenExperimentInLab(activeSectionExperiment.id)
                    }
                    className="mt-2 inline-flex min-h-[32px] cursor-pointer items-center gap-1.5 rounded-lg bg-stone-900 px-3 py-1 text-[11px] font-extrabold text-white transition-colors hover:bg-stone-800 dark:bg-amber-400 dark:text-slate-950 dark:hover:bg-amber-300"
                  >
                    <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>افتح البروتوكول التجريبي واختبار الفهم</span>
                  </button>
                </div>
              )}

              {/* Captain Memory Hook */}
              <div className="flex items-start gap-2 rounded-xl border border-teal-200/80 bg-teal-50/70 p-2.5 dark:border-teal-500/30 dark:bg-teal-500/10">
                <CaptainAvatar size="sm" className="mt-0.5 shrink-0" />
                <div className="min-w-0 flex-1">
                  <span className="block text-[11px] font-extrabold text-teal-800 dark:text-teal-300">
                    تثبيت بصري سريع مع كوتش سينا:
                  </span>
                  <p className="mt-0.5 text-xs font-medium leading-snug text-stone-900 dark:text-slate-100">
                    {concept.captainHookDarija}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODE 2: SCIENTIFIC EXPERIMENTS LAB (مخبر التجارب العلمية حسب الكتاب) */}
      {/* =================================================================== */}
      {viewMode === 'experiments' && activeExperiment && (
        <div
          data-testid="visual-aide-experiments-panel"
          className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-12"
        >
          {/* Right Rail (RTL): Ordered list of this unit's official textbook experiments */}
          <div className="min-w-0 space-y-1.5 lg:col-span-4">
            <p className="text-[11px] font-extrabold text-stone-500 dark:text-slate-400">
              التجارب العلمية المرجعية في الوحدة {unitSpec.unitNumber} (مرتّبة حسب الكتاب):
            </p>
            <div className="space-y-1.5">
              {allExperiments.map((exp, idx) => {
                const isSelected = exp.id === activeExperiment.id;
                const isChecked = revealedCheckIds.includes(exp.id);
                return (
                  <button
                    key={exp.id}
                    type="button"
                    data-testid={`visual-aide-exp-item-${exp.id}`}
                    aria-pressed={isSelected}
                    onClick={() => {
                      tts.stop();
                      setActiveExperimentId(exp.id);
                    }}
                    className={`flex w-full cursor-pointer items-start justify-between gap-2 rounded-xl border px-3 py-2.5 text-right transition-colors ${
                      isSelected
                        ? 'border-teal-700 bg-teal-50 text-teal-950 dark:border-teal-400 dark:bg-teal-950/40 dark:text-teal-100'
                        : 'border-stone-200 bg-white text-stone-800 hover:bg-stone-50 dark:hover:bg-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-extrabold text-teal-700 dark:text-teal-400">
                        <span className="tabular-nums">تجربة {idx + 1}</span>
                        <span aria-hidden="true">·</span>
                        <span>النشاط {exp.activityNum}</span>
                        <span aria-hidden="true">·</span>
                        <span>{exp.pageRef}</span>
                      </div>
                      <span className="mt-0.5 block text-xs font-extrabold leading-snug">
                        {exp.titleAr}
                      </span>
                    </div>
                    {isChecked && (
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

          {/* Left Workspace (8 cols): Full 4-Step Scientific Experiment Breakdown + Quick Assimilation Check */}
          <div
            data-testid="visual-aide-experiment-card"
            className="min-w-0 space-y-3 rounded-xl border border-stone-200 bg-white p-3.5 lg:col-span-8 dark:border-slate-800 dark:bg-slate-900"
          >
            {/* Experiment Header */}
            <div className="flex flex-col gap-2.5 border-b border-stone-100 pb-2.5 sm:flex-row sm:items-start sm:justify-between dark:border-slate-800">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-stone-500 dark:text-slate-400">
                  <span className="font-extrabold text-teal-800 dark:text-teal-300">
                    النشاط {activeExperiment.activityNum}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{activeExperiment.pageRef}</span>
                  {activeExperiment.scientistYearAr && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{activeExperiment.scientistYearAr}</span>
                    </>
                  )}
                </div>
                <h4 className="mt-0.5 text-sm font-extrabold text-stone-950 sm:text-base dark:text-white">
                  {activeExperiment.titleAr}
                </h4>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  data-testid="visual-aide-exp-jump-plate"
                  onClick={() => handleJumpFromExperimentToPlate(activeExperiment)}
                  className="inline-flex min-h-[32px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-teal-300 bg-teal-50 px-2.5 py-1 text-[11px] font-extrabold text-teal-900 hover:bg-teal-100 dark:hover:bg-teal-500/20 dark:border-teal-500/40 dark:bg-teal-500/15 dark:text-teal-200"
                >
                  <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>عرض الوثيقة المرافقة</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    tts.toggle(
                      activeExperiment.id,
                      `${activeExperiment.titleAr}. الهدف: ${activeExperiment.objectiveAr}. الاستنتاج العلمي: ${activeExperiment.conclusionAr}`,
                    )
                  }
                  className="inline-flex min-h-[32px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-[11px] font-extrabold text-stone-700 hover:bg-stone-100 dark:hover:bg-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  {tts.isLoading && tts.activeId === activeExperiment.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : tts.isPlaying && tts.activeId === activeExperiment.id ? (
                    <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {tts.isPlaying && tts.activeId === activeExperiment.id
                      ? 'إيقاف'
                      : 'استمع'}
                  </span>
                </button>
              </div>
            </div>

            {/* 4 Canonical Scientific Method Steps */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="rounded-xl border border-stone-200/80 bg-stone-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/60">
                <span className="block text-[11px] font-extrabold text-stone-700 dark:text-slate-300">
                  1. الهدف من التجربة (المشكل المطروح):
                </span>
                <p className="mt-1 text-xs font-medium leading-relaxed text-stone-800 dark:text-slate-200">
                  {activeExperiment.objectiveAr}
                </p>
              </div>

              <div className="rounded-xl border border-stone-200/80 bg-stone-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/60">
                <span className="block text-[11px] font-extrabold text-stone-700 dark:text-slate-300">
                  2. البروتوكول والشروط التجريبية:
                </span>
                <p className="mt-1 whitespace-pre-line text-xs font-medium leading-relaxed text-stone-800 dark:text-slate-200">
                  {activeExperiment.protocolAr}
                </p>
              </div>

              <div className="rounded-xl border border-stone-200/80 bg-stone-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/60">
                <span className="block text-[11px] font-extrabold text-amber-800 dark:text-amber-300">
                  3. النتائج التجريبية الملاحظة:
                </span>
                <p className="mt-1 whitespace-pre-line text-xs font-medium leading-relaxed text-stone-800 dark:text-slate-200">
                  {activeExperiment.observationAr}
                </p>
              </div>

              <div className="rounded-xl border border-teal-200/80 bg-teal-50/60 p-3 dark:border-teal-500/30 dark:bg-teal-950/30">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-teal-900 dark:text-teal-200">
                  <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>4. الاستنتاج العلمي المنهجي للبكالوريا:</span>
                </span>
                <p className="mt-1 text-xs font-bold leading-relaxed text-stone-900 dark:text-slate-100">
                  {activeExperiment.conclusionAr}
                </p>
              </div>
            </div>

            {/* Interactive Assimilation Self-Check */}
            <div className="rounded-xl border border-amber-200/80 bg-amber-50/50 p-3 dark:border-amber-500/30 dark:bg-amber-950/20">
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-amber-900 dark:text-amber-300">
                    <HelpCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>اختبر استيعابك للتجربة قبل الانتقال:</span>
                  </span>
                  <p className="mt-1 text-xs font-extrabold leading-relaxed text-stone-950 dark:text-white">
                    {activeExperiment.assimilationCheckAr.questionAr}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="visual-aide-exp-check-btn"
                    aria-expanded={revealedCheckIds.includes(activeExperiment.id)}
                    onClick={() => toggleRevealCheck(activeExperiment.id)}
                    className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-stone-900 px-3 py-1 text-xs font-extrabold text-white hover:bg-stone-800 dark:bg-teal-500 dark:text-slate-950"
                  >
                    {revealedCheckIds.includes(activeExperiment.id) ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>إخفاء الإجابة</span>
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>تحقّق من الإجابة</span>
                      </>
                    )}
                  </button>
                  <BoutonMorchid
                    origine={`exp-${activeExperiment.id}`}
                    label="اسأل كوتش سينا عن التجربة"
                    question={`اشرح لي بالتفصيل ${activeExperiment.titleAr} (${activeExperiment.pageRef}) وكيف تُوظّف في البكالوريا`}
                  />
                </div>
              </div>

              {revealedCheckIds.includes(activeExperiment.id) && (
                <div
                  data-testid="visual-aide-exp-check-answer"
                  className="mt-2.5 rounded-lg border border-emerald-200 bg-white p-2.5 text-xs font-bold leading-relaxed text-emerald-950 dark:border-emerald-500/30 dark:bg-slate-900 dark:text-emerald-200"
                >
                  {activeExperiment.assimilationCheckAr.answerAr}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Lightbox */}
      {zoomOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`تكبير: ${lightboxTitle}`}
          data-testid="visual-aide-lightbox"
          onClick={() => setZoomOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/80 p-3 sm:p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-2xl border border-stone-200 bg-white p-4 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-stone-200 pb-2.5 dark:border-slate-800">
              <div className="min-w-0">
                <h4 className="text-sm font-extrabold text-stone-950 sm:text-base dark:text-white">
                  {lightboxTitle}
                </h4>
                <p className="text-xs font-bold text-teal-700 dark:text-teal-300">
                  {activeSection?.titleAr} · {activePlate.pageRef}
                  {conceptPool.length > 1
                    ? ` · وثيقة ${globalConceptIdx + 1} من ${conceptPool.length}`
                    : ''}
                  {conceptPlates.length > 1
                    ? ` · صورة ${subPlateIdx + 1}/${conceptPlates.length}`
                    : ''}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {conceptPool.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        jumpToConceptByGlobalIndex(
                          (globalConceptIdx - 1 + conceptPool.length) %
                            conceptPool.length,
                        )
                      }
                      aria-label="الوثيقة السابقة"
                      className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-stone-300 bg-stone-50 text-stone-800 hover:bg-stone-100 dark:hover:bg-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        jumpToConceptByGlobalIndex(
                          (globalConceptIdx + 1) % conceptPool.length,
                        )
                      }
                      aria-label="الوثيقة التالية"
                      className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-stone-300 bg-stone-50 text-stone-800 hover:bg-stone-100 dark:hover:bg-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setZoomOpen(false)}
                  aria-label="إغلاق المعاينة المكبرة"
                  className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-stone-300 bg-stone-50 text-stone-800 hover:bg-stone-100 dark:hover:bg-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {conceptPlates.length > 1 && !showingGraph && (
              <div className="mb-3 flex flex-wrap items-center gap-1.5">
                {conceptPlates.map((pl, pIdx) => (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => setSubPlateIdx(pIdx)}
                    className={`cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-extrabold transition-colors ${
                      pIdx === subPlateIdx
                        ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-400 dark:text-slate-950'
                        : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100 dark:hover:bg-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {pIdx + 1}. {pl.pageRef}
                  </button>
                ))}
              </div>
            )}

            {showingGraph && concept.linkedGraphId ? (
              <div className="rounded-xl border border-stone-200 bg-white p-2 dark:border-slate-800 dark:bg-slate-950">
                <DrillSvgGraphs
                  graphId={concept.linkedGraphId}
                  titleAr={concept.linkedGraphTitleAr ?? activePlate.titleAr}
                />
              </div>
            ) : (
              <div className="rounded-xl border border-stone-200 bg-white p-2 dark:border-slate-700 dark:bg-slate-900">
                <img
                  src={activePlate.url}
                  alt={lightboxTitle}
                  referrerPolicy="no-referrer"
                  className="mx-auto max-h-[75vh] w-full rounded-lg object-contain dark:brightness-95 dark:contrast-[1.03]"
                />
              </div>
            )}

            <p className="mt-3 rounded-xl bg-stone-50 p-3 text-xs font-bold leading-relaxed text-stone-800 dark:bg-slate-800 dark:text-slate-200">
              {activePlate.captionAr}
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
