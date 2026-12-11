// src/components/DrillVisualCard.tsx
// Compact scientific document & biological illustration viewer embedded inside MicroGameModal.
// Lets students inspect the exact experimental curve AND/OR textbook cell/schema plate with 1-click HD zoom.

import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  Maximize2,
  X,
} from 'lucide-react';
import { getDrillVisual } from '../lib/drillVisuals';
import { DrillSvgGraphs } from './DrillSvgGraphs';

interface DrillVisualCardProps {
  drillId: string;
}

export function DrillVisualCard({ drillId }: DrillVisualCardProps) {
  const spec = getDrillVisual(drillId);
  const [view, setView] = useState<'graph' | 'plate'>(spec?.defaultView ?? 'graph');
  const [plateIdx, setPlateIdx] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [brokenIds, setBrokenIds] = useState<string[]>([]);

  const allPlates = useMemo(() => {
    if (!spec?.plate) return [];
    const extras = (spec.extraPlates ?? []).filter((p) => p.id !== spec.plate?.id);
    return [spec.plate, ...extras];
  }, [spec]);

  useEffect(() => {
    setView(spec?.defaultView ?? 'graph');
    setPlateIdx(0);
    setZoomOpen(false);
    setBrokenIds([]);
  }, [drillId, spec?.defaultView]);

  useEffect(() => {
    if (!zoomOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setZoomOpen(false);
      } else if (view === 'plate' && allPlates.length > 1) {
        if (e.key === 'ArrowLeft') setPlateIdx((i) => (i + 1) % allPlates.length);
        if (e.key === 'ArrowRight') setPlateIdx((i) => (i - 1 + allPlates.length) % allPlates.length);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [zoomOpen, view, allPlates.length]);

  if (!spec) return null;

  const hasGraph = Boolean(spec.graphId);
  const hasPlate = allPlates.length > 0;
  const activePlate = hasPlate ? allPlates[plateIdx % allPlates.length] : undefined;
  const imgError = activePlate ? brokenIds.includes(activePlate.id) : false;
  const showingGraph = view === 'graph' && hasGraph;
  const activeTitle = showingGraph
    ? (spec.graphTitleAr ?? spec.badgeAr)
    : (activePlate?.titleAr ?? spec.badgeAr);
  const activeCaption = showingGraph
    ? spec.graphCaptionAr
    : activePlate?.captionAr;

  return (
    <section
      data-testid="drill-visual-card"
      aria-label={`الوثيقة العلمية: ${activeTitle}`}
      className="mb-3 rounded-2xl border border-stone-200 bg-white p-2.5 shadow-2xs sm:p-3 dark:border-slate-800 dark:bg-slate-900"
    >
      {/* Compact Top Strip: Badge + Graph/Plate Toggle + Multi-Plate Switcher + HD Zoom */}
      <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-teal-800 dark:text-teal-300">
          <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{spec.badgeAr}</span>
        </span>

        <div className="flex flex-wrap items-center gap-1">
          {hasGraph && hasPlate && (
            <div
              role="tablist"
              aria-label="تبديل نوع الوثيقة العلمية"
              className="inline-flex rounded-lg border border-stone-200 bg-stone-100 p-0.5 dark:border-slate-700 dark:bg-slate-800"
            >
              <button
                type="button"
                role="tab"
                aria-selected={showingGraph}
                data-testid="drill-visual-tab-graph"
                onClick={() => setView('graph')}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-[11px] font-extrabold transition-colors ${
                  showingGraph
                    ? 'bg-teal-700 text-white dark:bg-teal-500 dark:text-slate-950'
                    : 'text-stone-700 hover:text-stone-950 dark:hover:text-white dark:text-slate-300'
                }`}
              >
                <Activity className="h-3 w-3" aria-hidden="true" />
                <span>المنحنى</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={!showingGraph}
                data-testid="drill-visual-tab-plate"
                onClick={() => setView('plate')}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-[11px] font-extrabold transition-colors ${
                  !showingGraph
                    ? 'bg-teal-700 text-white dark:bg-teal-500 dark:text-slate-950'
                    : 'text-stone-700 hover:text-stone-950 dark:hover:text-white dark:text-slate-300'
                }`}
              >
                <ImageIcon className="h-3 w-3" aria-hidden="true" />
                <span>
                  الوثيقة{allPlates.length > 1 ? ` (${allPlates.length})` : ''}
                </span>
              </button>
            </div>
          )}

          {!showingGraph && allPlates.length > 1 && (
            <div className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-stone-50 px-1 py-0.5 dark:border-slate-700 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setPlateIdx((i) => (i - 1 + allPlates.length) % allPlates.length)}
                aria-label="الوثيقة السابقة"
                className="flex h-5 w-5 cursor-pointer items-center justify-center rounded text-stone-700 hover:bg-stone-200 dark:text-slate-300 dark:hover:bg-slate-700"
              >
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <span className="text-[10px] font-extrabold text-stone-600 tabular-nums dark:text-slate-300">
                {(plateIdx % allPlates.length) + 1}/{allPlates.length}
              </span>
              <button
                type="button"
                onClick={() => setPlateIdx((i) => (i + 1) % allPlates.length)}
                aria-label="الوثيقة التالية"
                className="flex h-5 w-5 cursor-pointer items-center justify-center rounded text-stone-700 hover:bg-stone-200 dark:text-slate-300 dark:hover:bg-slate-700"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          <button
            type="button"
            data-testid="drill-visual-zoom-btn"
            onClick={() => setZoomOpen(true)}
            aria-label="تكبير الوثيقة العلمية"
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-stone-200 bg-stone-50 px-2 py-1 text-[11px] font-extrabold text-stone-700 hover:bg-stone-100 dark:hover:bg-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Maximize2 className="h-3 w-3" aria-hidden="true" />
            <span>تكبير</span>
          </button>
        </div>
      </div>

      {/* Main Visual Canvas (Compact so the question & choices fit comfortably below) */}
      <div className="overflow-hidden rounded-xl border border-stone-200/80 bg-white dark:border-slate-800 dark:bg-slate-950">
        {showingGraph && spec.graphId ? (
          <div className="p-1.5">
            <DrillSvgGraphs graphId={spec.graphId} titleAr={activeTitle} />
          </div>
        ) : activePlate && !imgError ? (
          <button
            type="button"
            onClick={() => setZoomOpen(true)}
            aria-label={`تكبير: ${activePlate.titleAr}`}
            className="group relative block w-full cursor-pointer bg-white text-center"
          >
            <img
              src={activePlate.url}
              alt={activePlate.altAr}
              referrerPolicy="no-referrer"
              loading="eager"
              onError={() =>
                setBrokenIds((prev) =>
                  prev.includes(activePlate.id) ? prev : [...prev, activePlate.id],
                )
              }
              className="mx-auto h-[180px] w-full object-contain p-1.5 transition-transform duration-200 group-hover:scale-[1.01] sm:h-[210px]"
            />
            <span className="pointer-events-none absolute bottom-2 left-2 rounded-md bg-stone-900/75 px-2 py-0.5 text-[10px] font-bold text-white">
              {activePlate.pageRef} · اضغط للتكبير
            </span>
          </button>
        ) : (
          <div className="flex h-[150px] flex-col items-center justify-center gap-1.5 bg-stone-50 px-4 text-center dark:bg-slate-900">
            <ImageIcon className="h-6 w-6 text-teal-600 dark:text-teal-400" aria-hidden="true" />
            <span className="text-xs font-extrabold text-stone-800 dark:text-slate-200">
              {activeTitle}
            </span>
            {activeCaption && (
              <span className="text-[11px] font-medium text-stone-500 dark:text-slate-400">
                {activeCaption}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Concise 1-Line Caption */}
      {activeCaption && (
        <p className="mt-1.5 text-[11px] font-semibold leading-snug text-stone-600 dark:text-slate-400">
          {activeCaption}
        </p>
      )}

      {/* Fullscreen HD Lightbox */}
      {zoomOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`معاينة مكبّرة: ${activeTitle}`}
          data-testid="drill-visual-lightbox"
          onClick={() => setZoomOpen(false)}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-stone-950/80 p-3 backdrop-blur-xs sm:p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-stone-200 bg-white p-4 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-stone-200 pb-2.5 dark:border-slate-800">
              <div className="min-w-0">
                <h4 className="text-sm font-extrabold text-stone-950 sm:text-base dark:text-white">
                  {activeTitle}
                </h4>
                {!showingGraph && activePlate && (
                  <span className="text-xs font-bold text-teal-700 dark:text-teal-300">
                    {activePlate.pageRef}
                    {allPlates.length > 1
                      ? ` · وثيقة ${(plateIdx % allPlates.length) + 1} من ${allPlates.length}`
                      : ''}
                  </span>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {!showingGraph && allPlates.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setPlateIdx((i) => (i - 1 + allPlates.length) % allPlates.length)
                      }
                      aria-label="الوثيقة السابقة"
                      className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-stone-300 bg-stone-50 text-stone-800 hover:bg-stone-100 dark:hover:bg-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPlateIdx((i) => (i + 1) % allPlates.length)}
                      aria-label="الوثيقة التالية"
                      className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-stone-300 bg-stone-50 text-stone-800 hover:bg-stone-100 dark:hover:bg-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setZoomOpen(false)}
                  aria-label="إغلاق المعاينة المكبرة"
                  className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-stone-300 bg-stone-50 text-stone-800 hover:bg-stone-100 dark:hover:bg-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {showingGraph && spec.graphId ? (
              <div className="rounded-xl border border-stone-200 bg-white p-2 dark:border-slate-800 dark:bg-slate-950">
                <DrillSvgGraphs graphId={spec.graphId} titleAr={activeTitle} />
              </div>
            ) : activePlate ? (
              <div className="rounded-xl border border-stone-200 bg-white p-2">
                <img
                  src={activePlate.url}
                  alt={activePlate.altAr}
                  referrerPolicy="no-referrer"
                  className="mx-auto max-h-[72vh] w-full object-contain"
                />
              </div>
            ) : null}

            {activeCaption && (
              <p className="mt-3 rounded-xl bg-stone-50 p-3 text-xs font-bold leading-relaxed text-stone-800 dark:bg-slate-800 dark:text-slate-200">
                {activeCaption}
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
