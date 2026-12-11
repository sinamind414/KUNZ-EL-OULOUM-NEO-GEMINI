// src/components/HighlightableExerciseText.tsx
// Renders plain-text Manhadjiya exercise passages with native text-selection detection,
// floating KeywordSelectionMenu (verb, subject, data, constraint), inline dual-coded <mark>
// rendering, and safe offline persistence per exercise.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDraggable } from '@dnd-kit/core';
import { RotateCcw } from 'lucide-react';
import {
  KEYWORD_SELECTION_MAP,
  applyTextHighlight,
  extractSelectedKeywordsFromSpans,
  findOverlappingHighlightType,
  loadStoredTextHighlights,
  removeTextHighlight,
  saveStoredTextHighlights,
  sliceTextWithHighlights,
  type DraggableKeywordItem,
  type KeywordSelectionType,
  type RectLike,
  type TextHighlightSpan,
} from '../lib/textSelectionHighlights';
import {
  KEYWORD_MARK_STYLES,
  KeywordSelectionMenu,
} from './KeywordSelectionMenu';
import { KeywordTypeIcon } from './KeywordTypeIcon';
import { usePublishManhadjiyaKeywords } from './KeywordDragDropWorkspace';

interface PendingSelection {
  start: number;
  end: number;
  rect: RectLike;
}

/**
 * Computes [start, end) character offsets of a DOM Range relative to the
 * raw exercise string by walking only `[data-text-slice="true"]` nodes
 * (ignoring decorative aria-hidden glyphs so offsets stay 100% exact).
 */
function resolveRangeOffsetsInContainer(
  container: HTMLElement,
  range: Range,
): { start: number; end: number } | null {
  const sliceEls = container.querySelectorAll<HTMLElement>('[data-text-slice="true"]');
  let start: number | null = null;
  let end: number | null = null;

  for (const el of Array.from(sliceEls)) {
    const sliceStart = Number(el.dataset.sliceStart ?? '0');
    const sliceEnd = Number(el.dataset.sliceEnd ?? '0');
    if (!Number.isFinite(sliceStart) || !Number.isFinite(sliceEnd)) continue;

    if (!range.intersectsNode(el)) continue;

    const textNode = el.firstChild;
    const textLen = sliceEnd - sliceStart;

    let localStart = 0;
    let localEnd = textLen;

    if (textNode && range.startContainer === textNode) {
      localStart = Math.max(0, Math.min(textLen, range.startOffset));
    } else if (range.startContainer === el) {
      localStart = range.startOffset === 0 ? 0 : textLen;
    }

    if (textNode && range.endContainer === textNode) {
      localEnd = Math.max(0, Math.min(textLen, range.endOffset));
    } else if (range.endContainer === el) {
      localEnd = range.endOffset === 0 ? 0 : textLen;
    }

    const absStart = sliceStart + localStart;
    const absEnd = sliceStart + localEnd;
    if (absEnd <= absStart) continue;

    start = start === null ? absStart : Math.min(start, absStart);
    end = end === null ? absEnd : Math.max(end, absEnd);
  }

  if (start === null || end === null || end <= start) return null;
  return { start, end };
}

function DraggableHighlightMark({
  storageId,
  start,
  end,
  text,
  type,
  onMarkClick,
}: {
  storageId: string;
  start: number;
  end: number;
  text: string;
  type: KeywordSelectionType;
  onMarkClick: (event: React.MouseEvent<HTMLElement>, start: number, end: number) => void;
}) {
  const meta = KEYWORD_SELECTION_MAP[type];
  const keywordItem: DraggableKeywordItem = {
    id: `mark:${storageId}:${start}-${end}:${type}`,
    text: text.trim(),
    type,
  };
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: keywordItem.id,
    data: { keyword: keywordItem },
  });

  return (
    <mark
      ref={setNodeRef}
      data-testid={`text-highlight-${type}`}
      data-highlight-type={type}
      data-draggable-mark="true"
      data-no-swipe="true"
      onClick={(e) => onMarkClick(e, start, end)}
      title={`${meta.labelAr} — اضغط لتغيير التصنيف، أو اسحب (أو لمسة طويلة) لإسقاطها في حقول التحليل`}
      {...listeners}
      {...attributes}
      className={`cursor-grab select-none touch-none bg-transparent active:cursor-grabbing ${KEYWORD_MARK_STYLES[type]} ${
        isDragging ? 'opacity-45' : ''
      }`}
    >
      <span
        data-text-slice="true"
        data-slice-start={start}
        data-slice-end={end}
      >
        {text}
      </span>
      <KeywordTypeIcon type={type} inline className="h-3 w-3" />
    </mark>
  );
}

export interface HighlightableExerciseTextProps {
  /** Unique persistence key (e.g. `methodo23:ex_1:question`) */
  storageId: string;
  text: string;
  as?: 'p' | 'h3' | 'div' | 'span';
  className?: string;
  testId?: string;
  /** Optional prefix rendered inside the block before the highlightable text (e.g. "السياق العلمي: ") */
  prefix?: React.ReactNode;
  /** Optional inline clear button shown quietly below/beside when highlights exist */
  showClearAction?: boolean;
  /** Optional callback invoked whenever the stored highlight spans load or change */
  onHighlightsChange?: (spans: TextHighlightSpan[]) => void;
}

export function HighlightableExerciseText({
  storageId,
  text,
  as = 'p',
  className = '',
  testId,
  prefix,
  showClearAction = false,
  onHighlightsChange,
}: HighlightableExerciseTextProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const onHighlightsChangeRef = useRef(onHighlightsChange);
  onHighlightsChangeRef.current = onHighlightsChange;

  const [spans, setSpans] = useState<TextHighlightSpan[]>(() =>
    loadStoredTextHighlights(storageId),
  );
  const [pending, setPending] = useState<PendingSelection | null>(null);

  // Sync persisted highlights when switching exercises
  useEffect(() => {
    const loaded = loadStoredTextHighlights(storageId);
    setSpans(loaded);
    setPending(null);
    onHighlightsChangeRef.current?.(loaded);
  }, [storageId]);

  const slices = useMemo(() => sliceTextWithHighlights(text, spans), [text, spans]);

  const extractedKeywords = useMemo(
    () => extractSelectedKeywordsFromSpans(text, spans, `het:${storageId}`),
    [text, spans, storageId],
  );
  usePublishManhadjiyaKeywords(`het:${storageId}`, extractedKeywords);

  const closeMenu = useCallback(() => {
    setPending(null);
  }, []);

  const captureCurrentSelection = useCallback(() => {
    const container = containerRef.current;
    if (!container || typeof window === 'undefined') return;
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) return;

    const range = sel.getRangeAt(0);
    if (!container.contains(range.commonAncestorContainer)) return;

    const selectedText = sel.toString().trim();
    if (!selectedText) return;

    const offsets = resolveRangeOffsetsInContainer(container, range);
    if (!offsets) return;

    const rect = range.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return;

    setPending({
      start: offsets.start,
      end: offsets.end,
      rect: {
        top: rect.top,
        bottom: rect.bottom,
        left: rect.left,
        right: rect.right,
        width: rect.width,
        height: rect.height,
      },
    });
  }, []);

  // Also respond to mobile touch selection handles via selectionchange
  useEffect(() => {
    let timerId: number | null = null;
    const handleSelectionChange = () => {
      if (timerId !== null) window.clearTimeout(timerId);
      timerId = window.setTimeout(() => {
        const container = containerRef.current;
        if (!container) return;
        const sel = window.getSelection();
        if (!sel || sel.isCollapsed || sel.rangeCount === 0) return;
        const range = sel.getRangeAt(0);
        if (!container.contains(range.commonAncestorContainer)) return;
        captureCurrentSelection();
      }, 60);
    };

    document.addEventListener('selectionchange', handleSelectionChange);
    return () => {
      if (timerId !== null) window.clearTimeout(timerId);
      document.removeEventListener('selectionchange', handleSelectionChange);
    };
  }, [captureCurrentSelection]);

  const updateSpans = useCallback(
    (next: TextHighlightSpan[]) => {
      setSpans(next);
      saveStoredTextHighlights(storageId, next);
      onHighlightsChangeRef.current?.(next);
    },
    [storageId],
  );

  const handleSelectType = useCallback(
    (type: KeywordSelectionType) => {
      if (!pending) return;
      const next = applyTextHighlight(spans, pending.start, pending.end, type);
      updateSpans(next);
      setPending(null);
      window.getSelection()?.removeAllRanges();
    },
    [pending, spans, updateSpans],
  );

  const handleRemove = useCallback(() => {
    if (!pending) return;
    const next = removeTextHighlight(spans, pending.start, pending.end);
    updateSpans(next);
    setPending(null);
    window.getSelection()?.removeAllRanges();
  }, [pending, spans, updateSpans]);

  const handleMarkClick = (
    event: React.MouseEvent<HTMLElement>,
    start: number,
    end: number,
  ) => {
    // Only open the menu on a clean click (not immediately after dragging a selection)
    const sel = window.getSelection();
    if (sel && !sel.isCollapsed && sel.toString().trim().length > 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    setPending({
      start,
      end,
      rect: {
        top: rect.top,
        bottom: rect.bottom,
        left: rect.left,
        right: rect.right,
        width: rect.width,
        height: rect.height,
      },
    });
  };

  const overlappingType = pending
    ? findOverlappingHighlightType(spans, pending.start, pending.end)
    : null;

  const content = (
    <>
      {prefix}
      {slices.map((slice) => {
        if (!slice.type) {
          return (
            <span
              key={`${slice.start}-${slice.end}`}
              data-text-slice="true"
              data-slice-start={slice.start}
              data-slice-end={slice.end}
            >
              {slice.text}
            </span>
          );
        }

        return (
          <DraggableHighlightMark
            key={`${slice.start}-${slice.end}-${slice.type}`}
            storageId={storageId}
            start={slice.start}
            end={slice.end}
            text={slice.text}
            type={slice.type}
            onMarkClick={handleMarkClick}
          />
        );
      })}
    </>
  );

  const Tag = as;

  return (
    <div
      ref={containerRef}
      data-no-swipe="true"
      onMouseUp={captureCurrentSelection}
      onKeyUp={captureCurrentSelection}
      onTouchEnd={captureCurrentSelection}
      className={
        as === 'span'
          ? 'methodo-select-zone inline select-text'
          : 'methodo-select-zone select-text'
      }
    >
      <Tag data-testid={testId} className={className}>
        {content}
      </Tag>

      {showClearAction && spans.length > 0 && (
        <div className="mt-1.5 flex items-center justify-end gap-2 text-[11px] font-bold text-stone-500 tabular-nums dark:text-slate-400">
          <span>كلمات مسطّرة: {spans.length}</span>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            data-testid={`clear-highlights-${storageId}`}
            onClick={() => {
              updateSpans([]);
              setPending(null);
            }}
            className="inline-flex cursor-pointer items-center gap-1 font-extrabold text-stone-600 transition-colors hover:text-rose-700 dark:text-slate-300 dark:hover:text-rose-300"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            <span>مسح التسطير</span>
          </button>
        </div>
      )}

      <KeywordSelectionMenu
        anchorRect={pending?.rect ?? null}
        activeType={overlappingType}
        canRemove={overlappingType !== null}
        onSelectType={handleSelectType}
        onRemove={handleRemove}
        onClose={closeMenu}
      />
    </div>
  );
}
