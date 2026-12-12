// src/components/PlateLightbox.tsx
// Reusable compact scientific plate card + accessible fullscreen HD Lightbox modal
// used across Lessons (VisualAide), Manhadjiya, and Taalam views.

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  Maximize2,
  X,
} from 'lucide-react';
import type { PlateImageSpec } from '../lib/drillVisuals';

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
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      } else if (plates.length > 1 && e.key === 'ArrowLeft') {
        setIdx((i) => (i + 1) % plates.length);
      } else if (plates.length > 1 && e.key === 'ArrowRight') {
        setIdx((i) => (i - 1 + plates.length) % plates.length);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, plates.length, onClose]);

  if (!open || plates.length === 0) return null;

  const safeIdx = idx % plates.length;
  const plate = plates[safeIdx];

  const modalContent = (
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label={`معاينة مكبّرة: ${plate.titleAr}`}
      data-testid="plate-lightbox-modal"
      onClick={onClose}
      className="fixed inset-0 z-[70] flex items-center justify-center bg-stone-950/85 p-3 backdrop-blur-xs sm:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-2xl border border-stone-200 bg-white p-4 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
      >
        <div className="mb-3 flex items-center justify-between gap-2 border-b border-stone-200 pb-2.5 dark:border-slate-800">
          <div className="min-w-0">
            <h4 className="text-sm font-extrabold text-stone-950 sm:text-base dark:text-white">
              {plate.titleAr}
            </h4>
            <p className="text-xs font-bold text-teal-700 dark:text-teal-300">
              {plate.pageRef}
              {plates.length > 1 ? ` · وثيقة ${safeIdx + 1} من ${plates.length}` : ''}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {plates.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => setIdx((i) => (i - 1 + plates.length) % plates.length)}
                  aria-label="الوثيقة السابقة"
                  className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-stone-300 bg-stone-50 text-stone-800 hover:bg-stone-100 dark:hover:bg-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setIdx((i) => (i + 1) % plates.length)}
                  aria-label="الوثيقة التالية"
                  className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-stone-300 bg-stone-50 text-stone-800 hover:bg-stone-100 dark:hover:bg-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
              </>
            )}
            <button
              type="button"
              data-testid="plate-lightbox-close"
              onClick={onClose}
              aria-label="إغلاق المعاينة المكبرة"
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-stone-300 bg-stone-50 text-stone-800 hover:bg-stone-100 dark:hover:bg-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-stone-200 bg-white p-2 dark:border-slate-800">
          <img
            src={plate.url}
            alt={plate.altAr}
            referrerPolicy="no-referrer"
            className="w-full h-auto object-contain rounded-xl bg-white"
          />
        </div>

        <p className="mt-3 rounded-xl bg-stone-50 p-3 text-xs font-bold leading-relaxed text-stone-800 dark:bg-slate-800 dark:text-slate-200">
          {plate.captionAr}
        </p>
      </div>
    </div>
  );

  return typeof document !== 'undefined'
    ? createPortal(modalContent, document.body)
    : modalContent;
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
              className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-teal-200 bg-white px-2 py-0.5 text-[10px] font-extrabold text-teal-800 hover:bg-teal-50 dark:hover:bg-teal-500/20 dark:border-teal-500/40 dark:bg-slate-900 dark:text-teal-300"
            >
              <Maximize2 className="h-2.5 w-2.5" aria-hidden="true" />
              <span>تكبير الوثيقة</span>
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
