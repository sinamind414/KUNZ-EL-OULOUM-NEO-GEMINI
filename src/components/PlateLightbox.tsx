// src/components/PlateLightbox.tsx
// Reusable compact scientific plate card + accessible fullscreen HD Lightbox modal
// used across Lessons (VisualAide), Manhadjiya, and Taalam views.
// The modal delegates to the unified ScientificZoomLightbox (1x -> 5x, pan/pinch/rotate).

import { useEffect, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  Maximize2,
} from 'lucide-react';
import type { PlateImageSpec } from '../lib/drillVisuals';
import { ScientificZoomLightbox } from './ScientificZoomLightbox';

interface PlateLightboxModalProps {
  plates: PlateImageSpec[];
  initialIndex?: number;
  open: boolean;
  onClose: () => void;
}

export function PlateLightboxModal({
  plates,
  initialIndex = 0,
  open,
  onClose,
}: PlateLightboxModalProps) {
  const [idx, setIdx] = useState(initialIndex);

  useEffect(() => {
    setIdx(initialIndex);
  }, [initialIndex, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (plates.length <= 1) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setIdx((i) => (i + 1) % plates.length);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setIdx((i) => (i - 1 + plates.length) % plates.length);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, plates.length]);

  if (!open || plates.length === 0) return null;

  const safeIdx = ((idx % plates.length) + plates.length) % plates.length;
  const plate = plates[safeIdx];

  return (
    <ScientificZoomLightbox
      open={open}
      onClose={onClose}
      titleAr={plate.titleAr}
      subtitleAr={plate.pageRef}
      captionAr={plate.captionAr}
      source={{ kind: 'image', src: plate.url, alt: plate.altAr }}
      testId="plate-lightbox-modal"
      onPrev={plates.length > 1 ? () => setIdx((i) => (i - 1 + plates.length) % plates.length) : undefined}
      onNext={plates.length > 1 ? () => setIdx((i) => (i + 1) % plates.length) : undefined}
      navLabel={plates.length > 1 ? `${safeIdx + 1}/${plates.length}` : undefined}
    />
  );
}

interface CompactPlateStripProps {
  plate: PlateImageSpec;
  extraPlates?: PlateImageSpec[];
  labelAr?: string;
  compact?: boolean;
  testId?: string;
}

export function CompactPlateStrip({
  plate,
  extraPlates = [],
  labelAr = 'الوثيقة العلمية المرجعية',
  compact = false,
  testId = 'compact-plate-strip',
}: CompactPlateStripProps) {
  const allPlates = [plate, ...extraPlates.filter((p) => p.id !== plate.id)];
  const [activeIdx, setActiveIdx] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    setActiveIdx(0);
    setBroken(false);
  }, [plate.id]);

  const current = allPlates[activeIdx] ?? plate;

  return (
    <div
      data-testid={testId}
      data-no-swipe="true"
      className="min-w-0 max-w-full overflow-hidden rounded-xl border border-stone-200/90 bg-stone-50/80 p-2 dark:border-slate-800 dark:bg-slate-800/50"
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <button
          type="button"
          onClick={() => setZoomOpen(true)}
          aria-label={`تكبير ${current.titleAr}`}
          data-testid={`${testId}-thumb`}
          className={`group relative shrink-0 cursor-pointer overflow-hidden rounded-lg border border-stone-200 bg-white dark:border-slate-700 ${
            compact ? 'h-14 w-20 sm:h-16 sm:w-24' : 'h-20 w-28 sm:h-24 sm:w-36'
          }`}
        >
          {!broken ? (
            <img
              src={current.url}
              alt={current.altAr}
              referrerPolicy="no-referrer"
              loading="eager"
              onError={() => setBroken(true)}
              className="h-full w-full object-contain p-0.5 transition-transform duration-150 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-teal-600">
              <ImageIcon className="h-5 w-5" aria-hidden="true" />
            </div>
          )}
          <span className="pointer-events-none absolute bottom-0.5 left-0.5 rounded bg-stone-900/75 p-0.5 text-white">
            <Maximize2 className="h-2.5 w-2.5" aria-hidden="true" />
          </span>
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-1">
            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-teal-800 dark:text-teal-300">
              <BookOpen className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>{labelAr}</span>
            </span>

            {allPlates.length > 1 && (
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    setActiveIdx((i) => (i - 1 + allPlates.length) % allPlates.length)
                  }
                  aria-label="الوثيقة السابقة"
                  className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border border-stone-200 bg-white text-stone-700 hover:bg-stone-100 dark:hover:bg-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                >
                  <ChevronRight className="h-3 w-3" aria-hidden="true" />
                </button>
                <span className="text-[10px] font-bold text-stone-500 tabular-nums dark:text-slate-400">
                  {activeIdx + 1}/{allPlates.length}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveIdx((i) => (i + 1) % allPlates.length)}
                  aria-label="الوثيقة التالية"
                  className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border border-stone-200 bg-white text-stone-700 hover:bg-stone-100 dark:hover:bg-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                >
                  <ChevronLeft className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>

          <p className="mt-0.5 line-clamp-1 break-words text-xs font-extrabold text-stone-900 dark:text-white">
            {current.titleAr}
          </p>

          <div className="mt-1 flex min-w-0 flex-wrap items-center justify-between gap-1.5">
            <span className="min-w-0 truncate text-[10px] font-semibold text-stone-500 dark:text-slate-400">
              {current.pageRef}
            </span>
            <button
              type="button"
              data-testid={`${testId}-zoom-btn`}
              onClick={() => setZoomOpen(true)}
              aria-label={`تكبير الوثيقة: ${current.titleAr}`}
              className="inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center gap-1 rounded-md border border-teal-200 bg-white px-2 py-0.5 text-[10px] font-extrabold text-teal-800 hover:bg-teal-50 dark:hover:bg-teal-500/20 dark:border-teal-500/40 dark:bg-slate-900 dark:text-teal-300"
            >
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>تكبير</span>
            </button>
          </div>
        </div>
      </div>

      <PlateLightboxModal
        plates={allPlates}
        initialIndex={activeIdx}
        open={zoomOpen}
        onClose={() => setZoomOpen(false)}
      />
    </div>
  );
}
