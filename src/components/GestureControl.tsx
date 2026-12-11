// src/components/GestureControl.tsx
// Touch-first Long-Press GestureControl overlay for SmartTextHighlighter:
// - Displays a tactile hold-progress ring while pressing a word token
// - Opens a viewport-clamped floating color palette (44x44px+ touch targets)
//   so mobile students can long-press any word and pick Red / Yellow / Blue / Green
//   or erase an existing highlight with one thumb tap.

import { useEffect, useRef } from 'react';
import { Check, Eraser, Hand, X } from 'lucide-react';
import {
  SMART_HIGHLIGHT_TOOLS,
  type SmartHighlightCategory,
} from '../lib/smartTextHighlighterEngine';
import {
  computeGestureMenuPosition,
  type GestureHighlightAction,
  type RectLike,
} from '../lib/gestureControlEngine';

export interface GestureTargetToken {
  start: number;
  end: number;
  text: string;
  currentCategory: SmartHighlightCategory | null;
  anchorRect: RectLike;
}

const GESTURE_BUTTON_STYLES: Record<
  SmartHighlightCategory,
  {
    bg: string;
    swatch: string;
    activeRing: string;
  }
> = {
  verb: {
    bg: 'border-rose-200 bg-rose-50 text-rose-950 hover:bg-rose-100 active:scale-95 dark:border-rose-500/40 dark:bg-rose-500/18 dark:text-rose-100',
    swatch: 'bg-rose-600 dark:bg-rose-400',
    activeRing: 'ring-2 ring-rose-600 dark:ring-rose-400',
  },
  concept: {
    bg: 'border-amber-300 bg-amber-50 text-amber-950 hover:bg-amber-100 active:scale-95 dark:border-amber-500/40 dark:bg-amber-500/18 dark:text-amber-100',
    swatch: 'bg-amber-400 dark:bg-amber-400',
    activeRing: 'ring-2 ring-amber-500 dark:ring-amber-400',
  },
  context: {
    bg: 'border-sky-200 bg-sky-50 text-sky-950 hover:bg-sky-100 active:scale-95 dark:border-sky-500/40 dark:bg-sky-500/18 dark:text-sky-100',
    swatch: 'bg-sky-600 dark:bg-sky-400',
    activeRing: 'ring-2 ring-sky-600 dark:ring-sky-400',
  },
  constraint: {
    bg: 'border-emerald-200 bg-emerald-50 text-emerald-950 hover:bg-emerald-100 active:scale-95 dark:border-emerald-500/40 dark:bg-emerald-500/18 dark:text-emerald-100',
    swatch: 'bg-emerald-600 dark:bg-emerald-400',
    activeRing: 'ring-2 ring-emerald-600 dark:ring-emerald-400',
  },
};

export interface LongPressFeedbackRingProps {
  x: number;
  y: number;
  progress: number;
}

/**
 * Lightweight fixed-position SVG progress ring shown at the finger/cursor point
 * during a long-press gesture (compositor-friendly transform & stroke-dashoffset).
 */
export function LongPressFeedbackRing({
  x,
  y,
  progress,
}: LongPressFeedbackRingProps) {
  const radius = 18;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(1, progress));
  const dashOffset = circumference * (1 - clamped);

  return (
    <div
      data-testid="gesture-longpress-ring"
      aria-hidden="true"
      style={{
        transform: `translate3d(${Math.round(x - 24)}px, ${Math.round(y - 24)}px, 0)`,
      }}
      className="pointer-events-none fixed top-0 left-0 z-50 h-12 w-12"
    >
      <svg className="h-12 w-12 -rotate-90" viewBox="0 0 48 48">
        <circle
          cx="24"
          cy="24"
          r={radius}
          fill="rgba(15, 23, 42, 0.14)"
          stroke="rgba(13, 148, 136, 0.25)"
          strokeWidth="3.5"
        />
        <circle
          cx="24"
          cy="24"
          r={radius}
          fill="none"
          stroke="#0d9488"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
        />
      </svg>
    </div>
  );
}

const GESTURE_COMPACT_LABELS: Record<SmartHighlightCategory, string> = {
  verb: 'أحمر · فعل',
  concept: 'أصفر · مفهوم',
  context: 'أزرق · سياق',
  constraint: 'أخضر · قيد',
};

export interface GestureControlProps {
  target: GestureTargetToken | null;
  onSelectAction: (action: GestureHighlightAction) => void;
  onClose: () => void;
}

/**
 * Floating mobile-friendly GestureControl color-highlighting palette triggered by
 * a long-press gesture on any word inside SmartTextHighlighter.
 */
export function GestureControl({
  target,
  onSelectAction,
  onClose,
}: GestureControlProps) {
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!target) return;

    const handlePointerDownOutside = (event: PointerEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(event.target as Node)
      ) {
        onClose();
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    const handleScroll = () => {
      onClose();
    };

    // Delay outside-pointer listener slightly so the releasing finger does not immediately dismiss
    const attachTimer = window.setTimeout(() => {
      document.addEventListener('pointerdown', handlePointerDownOutside);
    }, 60);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      window.clearTimeout(attachTimer);
      document.removeEventListener('pointerdown', handlePointerDownOutside);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleScroll);
    };
  }, [target, onClose]);

  if (!target) return null;

  const viewportWidth =
    typeof window !== 'undefined' ? window.innerWidth : 390;
  const viewportHeight =
    typeof window !== 'undefined' ? window.innerHeight : 844;

  const menuHeight = target.currentCategory ? 208 : 156;
  const maxWidth = Math.min(340, Math.max(260, viewportWidth - 20));
  const pos = computeGestureMenuPosition({
    anchorRect: target.anchorRect,
    viewportWidth,
    viewportHeight,
    menuWidth: maxWidth,
    menuHeight,
    margin: 10,
    gap: 12,
  });

  return (
    <div
      ref={popoverRef}
      role="dialog"
      aria-modal="false"
      aria-label={`خيارات التظليل باللمس الطويل لكلمة ${target.text}`}
      data-testid="gesture-control-popover"
      data-placement={pos.placement}
      data-no-swipe="true"
      dir="rtl"
      style={{
        left: `${pos.left}px`,
        top: `${pos.top}px`,
        width: `${maxWidth}px`,
      }}
      className="fixed z-50 rounded-2xl border border-stone-200/95 bg-white/95 p-3 shadow-2xl backdrop-blur-md transition-opacity duration-150 dark:border-slate-700 dark:bg-slate-900/95"
    >
      {/* Pointer arrow anchored toward pressed word */}
      <span
        aria-hidden="true"
        style={{ left: `${pos.arrowLeftPx - 6}px` }}
        className={`pointer-events-none absolute h-3 w-3 rotate-45 border-stone-200/95 bg-white dark:border-slate-700 dark:bg-slate-900 ${
          pos.placement === 'above'
            ? '-bottom-1.5 border-r border-b'
            : '-top-1.5 border-t border-l'
        }`}
      />

      {/* Popover Header */}
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <Hand
            className="h-3.5 w-3.5 shrink-0 text-teal-700 dark:text-teal-400"
            aria-hidden="true"
          />
          <span className="truncate text-xs font-extrabold text-stone-950 dark:text-white">
            تظليل «{target.text}»
          </span>
        </div>

        <button
          type="button"
          data-testid="gesture-control-close-btn"
          aria-label="إغلاق قائمة التظليل باللمس الطويل"
          onClick={onClose}
          className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-teal-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* 4 Color Highlighting Touch Buttons (>= 44px mobile touch targets, zero truncation) */}
      <div
        role="group"
        aria-label="ألوان التظليل السريع"
        className="grid grid-cols-2 gap-1.5"
      >
        {SMART_HIGHLIGHT_TOOLS.map((tool) => {
          const isCurrent = target.currentCategory === tool.id;
          const style = GESTURE_BUTTON_STYLES[tool.id];
          return (
            <button
              key={tool.id}
              type="button"
              data-testid={`gesture-color-${tool.id}`}
              aria-pressed={isCurrent}
              aria-label={`تظليل «${target.text}» بلون ${tool.colorNameAr} (${tool.labelAr})`}
              onClick={() => onSelectAction(tool.id)}
              className={`flex min-h-[44px] cursor-pointer items-center justify-between gap-1.5 rounded-xl border px-2.5 py-2 text-right transition-transform focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-600 ${
                style.bg
              } ${isCurrent ? style.activeRing : ''}`}
            >
              <span className="flex min-w-0 items-center gap-1.5">
                <span
                  className={`h-3 w-3 shrink-0 rounded-full ring-1 ring-black/15 ${style.swatch}`}
                  aria-hidden="true"
                />
                <span className="whitespace-nowrap text-xs font-extrabold">
                  {GESTURE_COMPACT_LABELS[tool.id]}
                </span>
              </span>
              {isCurrent ? (
                <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <span
                  aria-hidden="true"
                  className="shrink-0 text-[10px] font-black opacity-65"
                >
                  {tool.symbol}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Erase option shown when token is already highlighted */}
      {target.currentCategory && (
        <button
          type="button"
          data-testid="gesture-color-erase"
          aria-label={`إزالة التظليل عن «${target.text}»`}
          onClick={() => onSelectAction('erase')}
          className="mt-1.5 flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-extrabold text-stone-700 transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-800 focus-visible:outline-2 focus-visible:outline-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-rose-500/40 dark:hover:text-rose-300"
        >
          <Eraser className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>إزالة التظليل عن هذه الكلمة</span>
        </button>
      )}
    </div>
  );
}
