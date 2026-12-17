// src/components/DrillVisualCard.tsx
// Compact scientific document & biological illustration viewer embedded inside MicroGameModal.
// Lets students inspect the exact experimental curve AND/OR textbook cell/schema plate with 1-click HD zoom.

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  Maximize2,
} from 'lucide-react';
import { getDrillVisual } from '../lib/drillVisuals';
import { DrillSvgGraphs } from './DrillSvgGraphs';
import {
  ScientificZoomLightbox,
  captureZoomSource,
  type ZoomSource,
} from './ScientificZoomLightbox';

interface DrillVisualCardProps {
  drillId: string;
}

export function DrillVisualCard({ drillId }: DrillVisualCardProps) {
  const spec = getDrillVisual(drillId);
  const [view, setView] = useState<'graph' | 'plate'>(spec?.defaultView ?? 'graph');
  const [plateIdx, setPlateIdx] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [zoomSource, setZoomSource] = useState<ZoomSource | null>(null);
  const [brokenIds, setBrokenIds] = useState<string[]>([]);
  const canvasRef = useRef<HTMLDivElement>(null);

  const allPlates = useMemo(() => {
    if (!spec?.plate) return [];
    const extras = (spec.extraPlates ?? []).filter((p) => p.id !== spec.plate?.id);
    return [spec.plate, ...extras];
  }, [spec]);

  useEffect(() => {
    setView(spec?.defaultView ?? 'graph');
    setPlateIdx(0);
    setZoomOpen(false);
    setZoomSource(null);
    setBrokenIds([]);
  }, [drillId, spec?.defaultView]);

  useEffect(() => {
    if (!zoomOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (view === 'plate' && allPlates.length > 1) {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          setPlateIdx((i) => (i + 1) % allPlates.length);
        }
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          setPlateIdx((i) => (i - 1 + allPlates.length) % allPlates.length);
        }
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [zoomOpen, view, allPlates.length]);

  const activePlate = allPlates.length > 0 ? allPlates[plateIdx % allPlates.length] : undefined;
  const showingGraph = view === 'graph' && Boolean(spec?.graphId);

  // Keep the lightbox source synced when switching plates inside the zoom view.
  useEffect(() => {
    if (!zoomOpen) return;
    if (!showingGraph && activePlate) {
      setZoomSource({
        kind: 'image',
        src: activePlate.url,
        alt: activePlate.altAr,
      });
    }
  }, [zoomOpen, showingGraph, activePlate]);

  if (!spec) return null;

  const hasGraph = Boolean(spec.graphId);
  const hasPlate = allPlates.length > 0;
  const imgError = activePlate ? brokenIds.includes(activePlate.id) : false;
  const activeTitle = showingGraph
    ? (spec.graphTitleAr ?? spec.badgeAr)
    : (activePlate?.titleAr ?? spec.badgeAr);
  const activeCaption = showingGraph ? spec.graphCaptionAr : activePlate?.captionAr;

  const openZoom = () => {
    if (showingGraph) {
      const captured = captureZoomSource(canvasRef.current);
      if (!captured) return;
      setZoomSource(captured);
      setZoomOpen(true);
    } else if (activePlate) {
      setZoomSource({ kind: 'image', src: activePlate.url, alt: activePlate.altAr });
      setZoomOpen(true);
    }
  };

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
                className="flex h-6 w-6 cursor-pointer items-center justify-center rounded text-stone-700 hover:bg-stone-200 dark:text-slate-300 dark:hover:bg-slate-700"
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
                className="flex h-6 w-6 cursor-pointer items-center justify-center rounded text-stone-700 hover:bg-stone-200 dark:text-slate-300 dark:hover:bg-slate-700"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          <button
            type="button"
            data-testid="drill-visual-zoom-btn"
            onClick={openZoom}
            aria-label="تكبير الوثيقة العلمية"
            className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-1 rounded-lg border border-stone-200 bg-stone-50 px-2 py-1 text-[11px] font-extrabold text-stone-700 hover:bg-stone-100 dark:hover:bg-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Maximize2 className="h-4 w-4" aria-hidden="true" />
            <span>تكبير</span>
          </button>
        </div>
      </div>

      {/* Main Visual Canvas (Compact so the question & choices fit comfortably below) */}
      <div
        ref={canvasRef}
        className="overflow-hidden rounded-xl border border-stone-200/80 bg-white dark:border-slate-800 dark:bg-slate-950"
      >
        {showingGraph && spec.graphId ? (
          <div className="p-1.5">
            <DrillSvgGraphs graphId={spec.graphId} titleAr={activeTitle} zoomable={false} />
          </div>
        ) : activePlate && !imgError ? (
          <button
            type="button"
            onClick={openZoom}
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
              className="w-full h-auto object-contain rounded-xl bg-white transition-transform duration-200 group-hover:scale-[1.01]"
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

      {/* Unified Fullscreen HD Lightbox (1x -> 5x, pan / pinch / rotate) */}
      <ScientificZoomLightbox
        open={zoomOpen}
        onClose={() => setZoomOpen(false)}
        titleAr={activeTitle}
        subtitleAr={
          !showingGraph && activePlate
            ? `${activePlate.pageRef}${
                allPlates.length > 1
                  ? ` · ${(plateIdx % allPlates.length) + 1}/${allPlates.length}`
                  : ''
              }`
            : undefined
        }
        captionAr={activeCaption}
        source={zoomSource}
        testId="drill-visual-lightbox"
        onPrev={
          !showingGraph && allPlates.length > 1
            ? () => setPlateIdx((i) => (i - 1 + allPlates.length) % allPlates.length)
            : undefined
        }
        onNext={
          !showingGraph && allPlates.length > 1
            ? () => setPlateIdx((i) => (i + 1) % allPlates.length)
            : undefined
        }
      />
    </section>
  );
}
