// src/components/KeywordSelectionMenu.tsx
// Floating context menu that appears on text selection in Manhadjiya exercises,
// offering four color-coded buttons for keyword types: verb, subject, data, constraint.

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Eraser } from 'lucide-react';
import {
  KEYWORD_SELECTION_OPTIONS,
  computeFloatingMenuPosition,
  type FloatingMenuLayout,
  type KeywordSelectionType,
  type RectLike,
} from '../lib/textSelectionHighlights';
import { KEYWORD_GLOW_CLASS, KEYWORD_TYPE_ICON_MAP } from './KeywordTypeIcon';

const OPTION_BUTTON_STYLES: Record<
  KeywordSelectionType,
  {
    base: string;
    active: string;
    icon: string;
    underline: string;
  }
> = {
  verb: {
    base: 'border-rose-200/90 bg-rose-50/85 text-rose-900 hover:border-rose-400 hover:bg-rose-100 dark:border-rose-500/35 dark:bg-rose-500/15 dark:text-rose-100 dark:hover:border-rose-400 dark:hover:bg-rose-500/25',
    active:
      'border-rose-600 bg-rose-600 text-white ring-2 ring-rose-500/30 dark:border-rose-400 dark:bg-rose-500 dark:text-slate-950',
    icon: 'text-rose-600 dark:text-rose-400',
    underline: 'decoration-rose-600 decoration-double dark:decoration-rose-400',
  },
  subject: {
    base: 'border-amber-200/90 bg-amber-50/85 text-amber-950 hover:border-amber-400 hover:bg-amber-100 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-100 dark:hover:border-amber-400 dark:hover:bg-amber-500/25',
    active:
      'border-amber-600 bg-amber-600 text-white ring-2 ring-amber-500/30 dark:border-amber-400 dark:bg-amber-500 dark:text-slate-950',
    icon: 'text-amber-600 dark:text-amber-400',
    underline: 'decoration-amber-600 decoration-dashed dark:decoration-amber-400',
  },
  data: {
    base: 'border-sky-200/90 bg-sky-50/85 text-sky-950 hover:border-sky-400 hover:bg-sky-100 dark:border-sky-500/35 dark:bg-sky-500/15 dark:text-sky-100 dark:hover:border-sky-400 dark:hover:bg-sky-500/25',
    active:
      'border-sky-600 bg-sky-600 text-white ring-2 ring-sky-500/30 dark:border-sky-400 dark:bg-sky-500 dark:text-slate-950',
    icon: 'text-sky-600 dark:text-sky-400',
    underline: 'decoration-sky-600 decoration-solid dark:decoration-sky-400',
  },
  constraint: {
    base: 'border-emerald-200/90 bg-emerald-50/85 text-emerald-950 hover:border-emerald-400 hover:bg-emerald-100 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-100 dark:hover:border-emerald-400 dark:hover:bg-emerald-500/25',
    active:
      'border-emerald-600 bg-emerald-600 text-white ring-2 ring-emerald-500/30 dark:border-emerald-400 dark:bg-emerald-500 dark:text-slate-950',
    icon: 'text-emerald-600 dark:text-emerald-400',
    underline: 'decoration-emerald-600 decoration-solid dark:decoration-emerald-400',
  },
};

/** Dual-coded inline <mark> styles with subtle semantic glow shared across free-text highlights */
export const KEYWORD_MARK_STYLES: Record<KeywordSelectionType, string> = {
  verb: `rounded-xs px-0.5 font-bold bg-rose-100/85 text-rose-950 underline decoration-rose-600 decoration-double decoration-2 underline-offset-4 dark:bg-rose-500/20 dark:text-rose-100 dark:decoration-rose-400 ${KEYWORD_GLOW_CLASS.verb}`,
  subject: `rounded-xs px-0.5 font-bold bg-amber-100/85 text-amber-950 underline decoration-amber-600 decoration-dashed decoration-2 underline-offset-4 dark:bg-amber-500/20 dark:text-amber-100 dark:decoration-amber-400 ${KEYWORD_GLOW_CLASS.subject}`,
  data: `rounded-xs px-0.5 font-bold bg-sky-100/85 text-sky-950 underline decoration-sky-600 decoration-solid decoration-2 underline-offset-4 dark:bg-sky-500/20 dark:text-sky-100 dark:decoration-sky-400 ${KEYWORD_GLOW_CLASS.data}`,
  constraint: `rounded-xs px-0.5 font-bold bg-emerald-100/85 text-emerald-950 border-b-2 border-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-100 dark:border-emerald-400 ${KEYWORD_GLOW_CLASS.constraint}`,
};

export interface KeywordSelectionMenuProps {
  /** Viewport-relative bounding rect of the current selection */
  anchorRect: RectLike | null;
  /** Currently applied keyword type if the selection overlaps an existing highlight */
  activeType?: KeywordSelectionType | null;
  /** Shows a remove button when true */
  canRemove?: boolean;
  onSelectType: (type: KeywordSelectionType) => void;
  onRemove?: () => void;
  onClose: () => void;
}

export function KeywordSelectionMenu({
  anchorRect,
  activeType = null,
  canRemove = false,
  onSelectType,
  onRemove,
  onClose,
}: KeywordSelectionMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<FloatingMenuLayout>(() =>
    anchorRect
      ? computeFloatingMenuPosition(
          anchorRect,
          { width: 320, height: 48 },
          {
            width: typeof window !== 'undefined' ? window.innerWidth : 1024,
            height: typeof window !== 'undefined' ? window.innerHeight : 768,
          },
        )
      : { top: 0, left: 0, placement: 'above', arrowLeft: 160 },
  );

  useLayoutEffect(() => {
    if (!anchorRect || !menuRef.current) return;
    const rect = menuRef.current.getBoundingClientRect();
    const next = computeFloatingMenuPosition(
      anchorRect,
      { width: rect.width || 320, height: rect.height || 48 },
      { width: window.innerWidth, height: window.innerHeight },
    );
    setLayout(next);
  }, [anchorRect, canRemove]);

  useEffect(() => {
    if (!anchorRect) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        onClose();
      }
    };

    const handlePointerDownOutside = (event: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        onClose();
      }
    };

    const initialScrollY = window.scrollY;
    const handleScroll = () => {
      if (Math.abs(window.scrollY - initialScrollY) > 8) {
        onClose();
      }
    };
    const handleResize = () => {
      onClose();
    };

    window.addEventListener('keydown', handleKeyDown, true);
    document.addEventListener('pointerdown', handlePointerDownOutside, true);
    window.addEventListener('scroll', handleScroll, true);
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      document.removeEventListener('pointerdown', handlePointerDownOutside, true);
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('resize', handleResize);
    };
  }, [anchorRect, onClose]);

  if (!anchorRect || typeof document === 'undefined') return null;

  return createPortal(
    <>
      {/* Subtle Ambient Selection Glow Halo around highlighted text */}
      <div
        aria-hidden="true"
        data-testid="selection-glow-halo"
        style={{
          top: `${Math.max(0, anchorRect.top - 3)}px`,
          left: `${Math.max(0, anchorRect.left - 4)}px`,
          width: `${Math.max(12, anchorRect.width + 8)}px`,
          height: `${Math.max(18, anchorRect.height + 6)}px`,
        }}
        className="methodo-selection-glow pointer-events-none fixed z-40"
      />

      <div
        ref={menuRef}
        dir="rtl"
        role="toolbar"
        aria-label="تصنيف الكلمة المفتاحية المحدّدة"
        data-testid="keyword-selection-menu"
        data-placement={layout.placement}
        data-no-swipe="true"
        onMouseDown={(e) => {
          // Prevent browser from collapsing the text selection before button onClick fires
          e.preventDefault();
        }}
        style={{
          top: `${layout.top}px`,
          left: `${layout.left}px`,
        }}
        className="fixed z-50 max-w-[calc(100vw-20px)] rounded-2xl border border-stone-200/95 bg-white/95 p-1.5 shadow-xl shadow-stone-900/12 backdrop-blur-xs transition-opacity duration-150 ease-out dark:border-slate-700 dark:bg-slate-900/95 dark:shadow-black/40"
      >
        {/* Directional Caret Pointer */}
        <span
          aria-hidden="true"
          style={{ left: `${layout.arrowLeft - 6}px` }}
          className={`pointer-events-none absolute h-3 w-3 rotate-45 border-stone-200/95 bg-white/95 dark:border-slate-700 dark:bg-slate-900/95 ${
            layout.placement === 'above'
              ? '-bottom-1.5 border-r border-b'
              : '-top-1.5 border-t border-l'
          }`}
        />

        <div className="relative flex flex-wrap items-center gap-1 sm:flex-nowrap">
          {KEYWORD_SELECTION_OPTIONS.map((option) => {
            const Icon = KEYWORD_TYPE_ICON_MAP[option.id];
            const style = OPTION_BUTTON_STYLES[option.id];
            const isActive = activeType === option.id;
            return (
              <button
                key={option.id}
                type="button"
                data-testid={`selection-menu-btn-${option.id}`}
                aria-pressed={isActive}
                aria-label={`${option.labelAr} (${option.labelEn})`}
                title={option.descAr}
                onClick={() => onSelectType(option.id)}
                className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border px-2.5 py-1.5 text-xs font-extrabold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 sm:min-h-[36px] ${
                  isActive ? style.active : style.base
                }`}
              >
                <Icon
                  className={`h-3.5 w-3.5 shrink-0 ${isActive ? 'text-current' : style.icon}`}
                  aria-hidden="true"
                />
                <span>{option.shortLabelAr}</span>
              </button>
            );
          })}

          {canRemove && onRemove && (
            <button
              type="button"
              data-testid="selection-menu-btn-remove"
              aria-label="إزالة التسطير"
              title="إزالة التسطير عن هذا المقطع"
              onClick={onRemove}
              className="inline-flex min-h-[38px] cursor-pointer items-center justify-center rounded-xl border border-stone-200 bg-stone-50 px-2 py-1.5 text-stone-600 transition-colors duration-150 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 sm:min-h-[36px] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-rose-500/40 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
            >
              <Eraser className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </>,
    document.body,
  );
}
