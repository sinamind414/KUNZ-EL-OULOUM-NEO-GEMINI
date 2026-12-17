// src/components/ActiveReadingHighlighter.tsx
// Reusable RTL interactive active-reading & keyword-underlining workbench («القراءة المنهجية النشطة»).
// Uses tap-to-underline segments (mobile RTL friendly), dual-coded 4-marker styling (color + stroke + icon),
// progressive single-clue hints, «لماذا سطّرناها؟» explanations, and a live-checking writing plan.

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useDraggable } from '@dnd-kit/core';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Circle,
  Highlighter,
  Lightbulb,
  RotateCcw,
  Target,
} from 'lucide-react';
import {
  HIGHLIGHT_MARKERS,
  HIGHLIGHT_MARKER_MAP,
  evaluateActiveReading,
  getAllExerciseSegments,
  getTargetSegments,
  isTargetCategory,
  pickNextHintSegment,
  type ActiveReadingEvaluation,
  type ActiveReadingExercise,
  type HighlightCategory,
  type PlanStepLiveStatus,
  type PromptSegment,
} from '../lib/activeReadingEngine';
import {
  fromHighlightCategory,
  toHighlightCategory,
  type KeywordSelectionType,
  type RectLike,
} from '../lib/textSelectionHighlights';
import {
  KEYWORD_MARK_STYLES,
  KeywordSelectionMenu,
} from './KeywordSelectionMenu';
import {
  KEYWORD_GLOW_CLASS,
  KEYWORD_TYPE_ICON_MAP,
  KeywordTypeIcon,
} from './KeywordTypeIcon';
import type { DraggableKeywordItem } from '../lib/textSelectionHighlights';

function DraggableReadingSegment({
  draggableId,
  keyword,
  children,
  className,
  onKeyDown,
  ...rest
}: {
  draggableId: string;
  keyword: DraggableKeywordItem;
  children: React.ReactNode;
  className: string;
} & Omit<React.HTMLAttributes<HTMLSpanElement>, 'className' | 'children'>) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: draggableId,
    data: { keyword },
  });

  return (
    <span
      ref={setNodeRef}
      {...attributes}
      {...rest}
      {...listeners}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        if (!e.defaultPrevented) {
          listeners?.onKeyDown?.(e);
        }
      }}
      data-draggable-mark="true"
      className={`${className.replace('select-text', 'select-none')} cursor-grab select-none touch-none active:cursor-grabbing ${isDragging ? 'opacity-45' : ''}`}
    >
      {children}
    </span>
  );
}

export type ActiveReadingStage = 'highlight' | 'decode' | 'write';

const MARKER_ICONS: Record<HighlightCategory, typeof KEYWORD_TYPE_ICON_MAP.verb> = {
  context: KEYWORD_TYPE_ICON_MAP.subject,
  data: KEYWORD_TYPE_ICON_MAP.data,
  verb: KEYWORD_TYPE_ICON_MAP.verb,
  constraint: KEYWORD_TYPE_ICON_MAP.constraint,
};

interface MarkerVisualTheme {
  toolbarActive: string;
  toolbarIdle: string;
  iconColor: string;
  segmentMarked: string;
  segmentMissed: string;
  swatchLine: string;
  calloutBorder: string;
}

const MARKER_THEMES: Record<HighlightCategory, MarkerVisualTheme> = {
  context: {
    toolbarActive:
      'border-amber-600 bg-amber-50 text-amber-950 ring-1 ring-amber-500/30 dark:border-amber-400 dark:bg-amber-500/15 dark:text-amber-100',
    toolbarIdle:
      'border-stone-200 bg-white text-stone-700 hover:border-amber-400 hover:bg-amber-50/40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-amber-500/50',
    iconColor: 'text-amber-600 dark:text-amber-400',
    segmentMarked: `bg-amber-100/80 text-amber-950 underline decoration-amber-600 decoration-dashed decoration-2 underline-offset-4 dark:bg-amber-500/20 dark:text-amber-100 dark:decoration-amber-400 ${KEYWORD_GLOW_CLASS.subject}`,
    segmentMissed:
      'bg-amber-50/60 text-stone-900 underline decoration-amber-500/70 decoration-dotted decoration-2 underline-offset-4 dark:bg-amber-500/10 dark:text-amber-100',
    swatchLine: 'border-b-2 border-dashed border-amber-600 dark:border-amber-400',
    calloutBorder:
      'border-amber-300 bg-amber-50/70 text-amber-950 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-100',
  },
  data: {
    toolbarActive:
      'border-sky-600 bg-sky-50 text-sky-950 ring-1 ring-sky-500/30 dark:border-sky-400 dark:bg-sky-500/15 dark:text-sky-100',
    toolbarIdle:
      'border-stone-200 bg-white text-stone-700 hover:border-sky-400 hover:bg-sky-50/40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-sky-500/50',
    iconColor: 'text-sky-600 dark:text-sky-400',
    segmentMarked: `bg-sky-100/80 text-sky-950 underline decoration-sky-600 decoration-solid decoration-2 underline-offset-4 dark:bg-sky-500/20 dark:text-sky-100 dark:decoration-sky-400 ${KEYWORD_GLOW_CLASS.data}`,
    segmentMissed:
      'bg-sky-50/60 text-stone-900 underline decoration-sky-500/70 decoration-dotted decoration-2 underline-offset-4 dark:bg-sky-500/10 dark:text-sky-100',
    swatchLine: 'border-b-2 border-solid border-sky-600 dark:border-sky-400',
    calloutBorder:
      'border-sky-300 bg-sky-50/70 text-sky-950 dark:border-sky-500/40 dark:bg-sky-500/10 dark:text-sky-100',
  },
  verb: {
    toolbarActive:
      'border-rose-600 bg-rose-50 text-rose-950 ring-1 ring-rose-500/30 dark:border-rose-400 dark:bg-rose-500/15 dark:text-rose-100',
    toolbarIdle:
      'border-stone-200 bg-white text-stone-700 hover:border-rose-400 hover:bg-rose-50/40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-rose-500/50',
    iconColor: 'text-rose-600 dark:text-rose-400',
    segmentMarked: `bg-rose-100/80 text-rose-950 underline decoration-rose-600 decoration-double decoration-2 underline-offset-4 dark:bg-rose-500/20 dark:text-rose-100 dark:decoration-rose-400 ${KEYWORD_GLOW_CLASS.verb}`,
    segmentMissed:
      'bg-rose-50/60 text-stone-900 underline decoration-rose-500/70 decoration-dotted decoration-2 underline-offset-4 dark:bg-rose-500/10 dark:text-rose-100',
    swatchLine: 'border-b-[3px] border-double border-rose-600 dark:border-rose-400',
    calloutBorder:
      'border-rose-300 bg-rose-50/70 text-rose-950 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-100',
  },
  constraint: {
    toolbarActive:
      'border-emerald-600 bg-emerald-50 text-emerald-950 ring-1 ring-emerald-500/30 dark:border-emerald-400 dark:bg-emerald-500/15 dark:text-emerald-100',
    toolbarIdle:
      'border-stone-200 bg-white text-stone-700 hover:border-emerald-400 hover:bg-emerald-50/40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-emerald-500/50',
    iconColor: 'text-emerald-600 dark:text-emerald-400',
    segmentMarked: `bg-emerald-100/85 text-emerald-950 border-b-2 border-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-100 dark:border-emerald-400 ${KEYWORD_GLOW_CLASS.constraint}`,
    segmentMissed:
      'bg-emerald-50/60 text-stone-900 border-b-2 border-dotted border-emerald-500/80 dark:bg-emerald-500/10 dark:text-emerald-100',
    swatchLine: 'border-b-2 border-emerald-600 bg-emerald-100/70 dark:border-emerald-400 dark:bg-emerald-500/20',
    calloutBorder:
      'border-emerald-300 bg-emerald-50/70 text-emerald-950 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-100',
  },
};

export interface ActiveReadingHighlighterProps {
  exercise: ActiveReadingExercise;
  stage: ActiveReadingStage;
  selections: Record<string, HighlightCategory>;
  assistedIds: ReadonlySet<string>;
  bestScorePct?: number;
  onChangeSelections: (next: Record<string, HighlightCategory>) => void;
  onAddAssisted: (segmentId: string) => void;
  onValidate: (evaluation: ActiveReadingEvaluation) => void;
  onProceedToWrite: () => void;
  onReset: () => void;
  /** Optional key data strip shown in compact mode (e.g. MethodologyLab numerical strip) */
  keyDataPointsAr?: readonly string[];
  /** Preserves existing test id on short text paragraph when mounted in MethodologyLabPanel */
  textTestId?: string;
  /** Optional scientific visual slot rendered after the context/statement and before the consigne */
  betweenPromptAndConsigne?: ReactNode;
}

export function ActiveReadingHighlighter({
  exercise,
  stage,
  selections,
  assistedIds,
  bestScorePct,
  onChangeSelections,
  onAddAssisted,
  onValidate,
  onProceedToWrite,
  onReset,
  keyDataPointsAr,
  textTestId,
  betweenPromptAndConsigne,
}: ActiveReadingHighlighterProps) {
  const [activeMarker, setActiveMarker] = useState<HighlightCategory>('data');
  const [focusedSegmentId, setFocusedSegmentId] = useState<string | null>(null);
  const [neutralMarks, setNeutralMarks] = useState<Record<string, KeywordSelectionType>>({});
  const readingZoneRef = useRef<HTMLDivElement>(null);
  const [floatingSelection, setFloatingSelection] = useState<{
    rect: RectLike;
    interactiveIds: string[];
    neutralIds: string[];
  } | null>(null);

  // Clear inspected callout & floating selection when switching exercises
  useEffect(() => {
    setFocusedSegmentId(null);
    setNeutralMarks({});
    setFloatingSelection(null);
  }, [exercise.id]);

  // Dismiss floating selection menu if stage changes away from highlight
  useEffect(() => {
    if (stage !== 'highlight') {
      setFloatingSelection(null);
    }
  }, [stage]);

  const captureReadingSelection = useCallback(() => {
    if (stage !== 'highlight') return;
    const container = readingZoneRef.current;
    if (!container || typeof window === 'undefined') return;
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) return;

    const range = sel.getRangeAt(0);
    if (!container.contains(range.commonAncestorContainer)) return;
    if (!sel.toString().trim()) return;

    const rect = range.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return;

    const interactiveIds: string[] = [];
    const neutralIds: string[] = [];
    const segEls = container.querySelectorAll<HTMLElement>('[data-ar-seg-id]');
    for (const el of Array.from(segEls)) {
      if (!range.intersectsNode(el)) continue;
      const segId = el.dataset.arSegId;
      const role = el.dataset.arSegRole;
      if (!segId) continue;
      if (role === 'neutral') {
        neutralIds.push(segId);
      } else {
        interactiveIds.push(segId);
      }
    }

    if (interactiveIds.length === 0 && neutralIds.length === 0) return;

    setFloatingSelection({
      rect: {
        top: rect.top,
        bottom: rect.bottom,
        left: rect.left,
        right: rect.right,
        width: rect.width,
        height: rect.height,
      },
      interactiveIds,
      neutralIds,
    });
  }, [stage]);

  useEffect(() => {
    if (stage !== 'highlight') return;
    let timerId: number | null = null;
    const onSelectionChange = () => {
      if (timerId !== null) window.clearTimeout(timerId);
      timerId = window.setTimeout(() => {
        const container = readingZoneRef.current;
        if (!container) return;
        const sel = window.getSelection();
        if (!sel || sel.isCollapsed || sel.rangeCount === 0) return;
        const range = sel.getRangeAt(0);
        if (!container.contains(range.commonAncestorContainer)) return;
        captureReadingSelection();
      }, 60);
    };

    document.addEventListener('selectionchange', onSelectionChange);
    return () => {
      if (timerId !== null) window.clearTimeout(timerId);
      document.removeEventListener('selectionchange', onSelectionChange);
    };
  }, [stage, captureReadingSelection]);

  const handleFloatingMenuSelect = useCallback(
    (type: KeywordSelectionType) => {
      if (!floatingSelection) return;
      const mappedCategory = toHighlightCategory(type);
      setActiveMarker(mappedCategory);

      if (floatingSelection.interactiveIds.length > 0) {
        const next = { ...selections };
        for (const id of floatingSelection.interactiveIds) {
          next[id] = mappedCategory;
        }
        onChangeSelections(next);
      } else if (floatingSelection.neutralIds.length > 0) {
        setNeutralMarks((prev) => {
          const next = { ...prev };
          for (const id of floatingSelection.neutralIds) {
            next[id] = type;
          }
          return next;
        });
      }

      setFloatingSelection(null);
      window.getSelection()?.removeAllRanges();
    },
    [floatingSelection, selections, onChangeSelections],
  );

  const handleFloatingMenuRemove = useCallback(() => {
    if (!floatingSelection) return;
    if (floatingSelection.interactiveIds.length > 0) {
      const next = { ...selections };
      for (const id of floatingSelection.interactiveIds) {
        delete next[id];
      }
      onChangeSelections(next);
    }
    if (floatingSelection.neutralIds.length > 0) {
      setNeutralMarks((prev) => {
        const next = { ...prev };
        for (const id of floatingSelection.neutralIds) {
          delete next[id];
        }
        return next;
      });
    }
    setFloatingSelection(null);
    window.getSelection()?.removeAllRanges();
  }, [floatingSelection, selections, onChangeSelections]);

  const floatingActiveType = useMemo<KeywordSelectionType | null>(() => {
    if (!floatingSelection) return null;
    for (const id of floatingSelection.interactiveIds) {
      const cat = selections[id];
      if (cat) return fromHighlightCategory(cat);
    }
    for (const id of floatingSelection.neutralIds) {
      const mark = neutralMarks[id];
      if (mark) return mark;
    }
    return null;
  }, [floatingSelection, selections, neutralMarks]);

  const targetCount = useMemo(
    () => getTargetSegments(exercise).length,
    [exercise],
  );
  const selectedCount = Object.keys(selections).length;

  const evaluation = useMemo(
    () => evaluateActiveReading(exercise, selections, assistedIds),
    [exercise, selections, assistedIds],
  );

  const isDecoded = stage === 'decode' || stage === 'write';
  const allSegmentsById = useMemo(() => {
    const map: Record<string, PromptSegment> = {};
    for (const seg of getAllExerciseSegments(exercise)) {
      map[seg.id] = seg;
    }
    return map;
  }, [exercise]);

  const activeCalloutDetail = useMemo(() => {
    if (!focusedSegmentId) return null;
    if (isDecoded) {
      return evaluation.segmentDetails[focusedSegmentId] ?? null;
    }
    // During highlight stage, show callout only for hint-assisted segments
    if (assistedIds.has(focusedSegmentId)) {
      return evaluation.segmentDetails[focusedSegmentId] ?? null;
    }
    return null;
  }, [focusedSegmentId, isDecoded, assistedIds, evaluation]);

  const handleSegmentTap = (seg: PromptSegment) => {
    if (seg.role === 'neutral') return;

    // Ignore tap when the user just finished dragging a text selection
    if (typeof window !== 'undefined') {
      const sel = window.getSelection();
      if (sel && !sel.isCollapsed && sel.toString().trim().length > 0) {
        return;
      }
    }

    if (isDecoded) {
      setFocusedSegmentId((prev) => (prev === seg.id ? null : seg.id));
      return;
    }

    const existing = selections[seg.id];
    const next = { ...selections };
    if (existing === activeMarker) {
      delete next[seg.id];
    } else {
      next[seg.id] = activeMarker;
    }
    onChangeSelections(next);
  };

  const handleHintClick = () => {
    const nextTarget = pickNextHintSegment(exercise, selections);
    if (!nextTarget || !isTargetCategory(nextTarget.role)) return;
    setActiveMarker(nextTarget.role);
    onChangeSelections({
      ...selections,
      [nextTarget.id]: nextTarget.role,
    });
    onAddAssisted(nextTarget.id);
    setFocusedSegmentId(nextTarget.id);
  };

  const handleValidateClick = () => {
    setFloatingSelection(null);
    onValidate(evaluation);
    const firstInteresting =
      evaluation.orderedHighlights.find((h) => h.status === 'missed') ??
      evaluation.orderedHighlights.find((h) => h.status === 'wrong_category') ??
      evaluation.orderedHighlights[0];
    if (firstInteresting) {
      setFocusedSegmentId(firstInteresting.segmentId);
    }
  };

  const renderSegments = (segments: readonly PromptSegment[]) =>
    segments.map((seg) => {
      if (seg.role === 'neutral') {
        const neutralType = !isDecoded ? neutralMarks[seg.id] : undefined;
        if (neutralType) {
          return (
            <mark
              key={seg.id}
              data-ar-seg-id={seg.id}
              data-ar-seg-role="neutral"
              data-highlight-type={neutralType}
              className={`bg-transparent ${KEYWORD_MARK_STYLES[neutralType]}`}
            >
              {seg.text}
              <KeywordTypeIcon type={neutralType} inline className="h-3 w-3" />
            </mark>
          );
        }
        return (
          <span
            key={seg.id}
            data-ar-seg-id={seg.id}
            data-ar-seg-role="neutral"
          >
            {seg.text}
          </span>
        );
      }

      const chosen = selections[seg.id];
      const detail = evaluation.segmentDetails[seg.id];
      const isFocused = focusedSegmentId === seg.id;

      let styleClass =
        'rounded-xs transition-colors hover:bg-teal-50/80 dark:hover:bg-teal-500/15';
      let iconType: KeywordSelectionType | null = null;
      let statusGlyph: string | null = null;

      if (!isDecoded) {
        if (chosen) {
          styleClass = `rounded-xs px-0.5 font-bold transition-colors ${MARKER_THEMES[chosen].segmentMarked}`;
          iconType = fromHighlightCategory(chosen);
        }
      } else if (detail) {
        if (detail.status === 'exact' && isTargetCategory(detail.expected)) {
          styleClass = `rounded-xs px-0.5 font-bold transition-colors ${MARKER_THEMES[detail.expected].segmentMarked}`;
          iconType = fromHighlightCategory(detail.expected);
          statusGlyph = '✓';
        } else if (
          detail.status === 'wrong_category' &&
          isTargetCategory(detail.expected)
        ) {
          styleClass = `rounded-xs px-0.5 font-bold transition-colors ${MARKER_THEMES[detail.expected].segmentMarked}`;
          iconType = fromHighlightCategory(detail.expected);
          statusGlyph = '◐';
        } else if (
          detail.status === 'missed' &&
          isTargetCategory(detail.expected)
        ) {
          styleClass = `rounded-xs px-0.5 font-bold transition-colors ${MARKER_THEMES[detail.expected].segmentMissed}`;
          iconType = fromHighlightCategory(detail.expected);
          statusGlyph = '○';
        } else if (detail.status === 'distractor_clicked') {
          styleClass =
            'rounded-xs bg-stone-200/80 px-0.5 text-stone-500 line-through decoration-rose-500 dark:bg-slate-800 dark:text-slate-400';
          statusGlyph = '×';
        }
      }

      const segClassName = `inline cursor-pointer select-text focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-600 ${styleClass} ${
        isFocused
          ? 'ring-2 ring-teal-600/70 ring-offset-1 dark:ring-teal-400/70 dark:ring-offset-slate-900'
          : ''
      }`;
      const segChildren = (
        <>
          {seg.text}
          {iconType && (
            <KeywordTypeIcon type={iconType} inline className="h-3 w-3" />
          )}
          {statusGlyph && (
            <span
              aria-hidden="true"
              className="mr-0.5 inline select-none text-[10px] font-black opacity-80"
            >
              {statusGlyph}
            </span>
          )}
        </>
      );

      if (iconType) {
        return (
          <DraggableReadingSegment
            key={seg.id}
            draggableId={`ar-seg-drag:${exercise.id}:${seg.id}:${iconType}`}
            keyword={{
              id: `ar-seg-kw:${exercise.id}:${seg.id}`,
              text: seg.text.trim(),
              type: iconType,
            }}
            role="button"
            tabIndex={0}
            data-testid={`ar-seg-${seg.id}`}
            data-ar-seg-id={seg.id}
            data-ar-seg-role={seg.role}
            data-highlight-type={iconType}
            data-no-swipe="true"
            aria-pressed={Boolean(chosen)}
            onClick={() => handleSegmentTap(seg)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleSegmentTap(seg);
              }
            }}
            className={segClassName}
          >
            {segChildren}
          </DraggableReadingSegment>
        );
      }

      return (
        <span
          key={seg.id}
          role="button"
          tabIndex={0}
          data-testid={`ar-seg-${seg.id}`}
          data-ar-seg-id={seg.id}
          data-ar-seg-role={seg.role}
          data-no-swipe="true"
          aria-pressed={Boolean(chosen)}
          onClick={() => handleSegmentTap(seg)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleSegmentTap(seg);
            }
          }}
          className={segClassName}
        >
          {segChildren}
        </span>
      );
    });

  const nextHintAvailable = pickNextHintSegment(exercise, selections) !== null;

  return (
    <div data-testid="active-reading-workbench" className="space-y-2.5">
      {/* 1. Compact 4-Marker Toolbar (single sleek row, minimal vertical footprint) */}
      {stage === 'highlight' ? (
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1.5 font-extrabold text-stone-700 dark:text-slate-200">
              <Highlighter
                className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400"
                aria-hidden="true"
              />
              <span>اختر القلم أو ظلّل أي عبارة</span>
            </span>

            {/* Unboxed metadata line (Zero-Pill discipline) */}
            <div
              data-testid="ar-progress-meta"
              className="flex items-center gap-1.5 font-bold text-stone-500 tabular-nums dark:text-slate-400"
            >
              <span>محدّد: {selectedCount}/{targetCount}</span>
              {typeof bestScorePct === 'number' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-teal-700 dark:text-teal-300">
                    أفضل دقة: {bestScorePct}%
                  </span>
                </>
              )}
            </div>
          </div>

          <div
            role="group"
            aria-label="أقلام التسطير المنهجي الأربعة"
            className="grid grid-cols-2 gap-1.5 sm:grid-cols-4"
          >
            {HIGHLIGHT_MARKERS.map((marker) => {
              const Icon = MARKER_ICONS[marker.id];
              const theme = MARKER_THEMES[marker.id];
              const selected = activeMarker === marker.id;
              const compactLabel =
                marker.id === 'context'
                  ? 'سند'
                  : marker.id === 'data'
                    ? 'معطيات'
                    : marker.id === 'verb'
                      ? 'فعل'
                      : 'قيد';
              return (
                <button
                  key={marker.id}
                  type="button"
                  data-testid={`ar-marker-${marker.id}`}
                  aria-pressed={selected}
                  title={`${marker.labelAr}: ${marker.descAr}`}
                  onClick={() => setActiveMarker(marker.id)}
                  className={`flex min-h-[38px] cursor-pointer items-center justify-between gap-1.5 rounded-xl border px-2.5 py-1.5 text-right transition-colors ${
                    selected ? theme.toolbarActive : theme.toolbarIdle
                  }`}
                >
                  <span className="inline-flex min-w-0 items-center gap-1.5 text-xs font-extrabold whitespace-nowrap">
                    <Icon
                      className={`h-3.5 w-3.5 shrink-0 ${theme.iconColor}`}
                      aria-hidden="true"
                    />
                    <span>{compactLabel}</span>
                  </span>
                  <span
                    aria-hidden="true"
                    className={`h-1.5 w-3.5 shrink-0 rounded-xs ${theme.swatchLine}`}
                  />
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-stone-500 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-extrabold text-stone-700 dark:text-slate-200">
              دليل الأيقونات:
            </span>
            {HIGHLIGHT_MARKERS.map((marker) => {
              const kwType = fromHighlightCategory(marker.id);
              const shortAr =
                marker.id === 'context'
                  ? 'سند'
                  : marker.id === 'data'
                    ? 'معطيات'
                    : marker.id === 'verb'
                      ? 'فعل'
                      : 'قيد';
              return (
                <span
                  key={marker.id}
                  className="inline-flex items-center gap-1"
                >
                  <KeywordTypeIcon type={kwType} className="h-3 w-3" />
                  <span>{shortAr}</span>
                </span>
              );
            })}
          </div>
          <span>اضغط على أي عبارة مسطّرة لمعرفة دورها</span>
        </div>
      )}

      {/* 2 & 3. Selectable Interactive Scientific Prompt + Consigne Zone */}
      <div
        ref={readingZoneRef}
        data-no-swipe="true"
        onMouseUp={captureReadingSelection}
        onKeyUp={captureReadingSelection}
        onTouchEnd={captureReadingSelection}
        className="methodo-select-zone space-y-2.5 select-text"
      >
      <div className="rounded-xl border border-stone-200 bg-stone-50/80 px-3.5 py-3 dark:border-slate-700/80 dark:bg-slate-950/60">
        <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px] font-extrabold text-stone-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <BookOpen
              className="h-3.5 w-3.5 shrink-0 text-teal-700 dark:text-teal-400"
              aria-hidden="true"
            />
            <span>السياق والمعطيات</span>
          </span>
          {stage === 'highlight' && (
            <span className="truncate font-semibold text-teal-700 dark:text-teal-300">
              اضغط أو ظلّل عبارة
            </span>
          )}
        </div>

        <p
          data-testid={textTestId ?? 'ar-context-text'}
          className="text-sm leading-[1.8] font-medium text-stone-900 dark:text-slate-100"
        >
          {renderSegments(exercise.contextSegments)}
        </p>

        {/* Optional Note (ملحوظة) */}
        {exercise.noteSegments && exercise.noteSegments.length > 0 && (
          <p className="mt-2 border-t border-stone-200/80 pt-2 text-xs leading-[1.75] font-semibold text-stone-800 dark:border-slate-800 dark:text-slate-200">
            {renderSegments(exercise.noteSegments)}
          </p>
        )}

        {/* Optional Compact Document Reference Table */}
        {exercise.documentTable && (
          <div className="mt-3 overflow-x-auto rounded-lg border border-stone-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="border-b border-stone-200 bg-stone-100/70 px-3 py-1.5 text-[11px] font-extrabold text-stone-700 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-200">
              {exercise.documentTable.titleAr}
            </div>
            <table className="w-full min-w-[320px] border-collapse text-right text-xs">
              <thead>
                <tr className="border-b border-stone-200 text-[11px] font-extrabold text-stone-600 dark:border-slate-800 dark:text-slate-300">
                  <th className="px-2.5 py-1.5">{exercise.documentTable.col1Ar}</th>
                  <th className="px-2.5 py-1.5 text-emerald-800 dark:text-emerald-300">
                    {exercise.documentTable.col2Ar}
                  </th>
                  <th className="px-2.5 py-1.5 text-rose-800 dark:text-rose-300">
                    {exercise.documentTable.col3Ar}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-slate-800">
                {exercise.documentTable.rows.map((row) => (
                  <tr key={row.criterionAr}>
                    <td className="px-2.5 py-1.5 font-bold text-stone-800 dark:text-slate-200">
                      {row.criterionAr}
                    </td>
                    <td className="px-2.5 py-1.5 font-medium text-stone-700 dark:text-slate-300">
                      {row.healthyAr}
                    </td>
                    <td className="px-2.5 py-1.5 font-medium text-stone-700 dark:text-slate-300">
                      {row.affectedAr}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Optional Key Numerical Strip (unboxed clean inline items) */}
        {keyDataPointsAr && keyDataPointsAr.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 border-t border-stone-200/80 pt-1.5 text-[11px] text-stone-600 tabular-nums dark:border-slate-800 dark:text-slate-300">
            <span className="font-extrabold text-stone-500 dark:text-slate-400">
              أرقام مرجعية:
            </span>
            {keyDataPointsAr.map((pt, idx) => (
              <span key={pt} className="inline-flex items-center gap-1.5 font-bold">
                <span dir="auto">{pt}</span>
                {idx < keyDataPointsAr.length - 1 && (
                  <span aria-hidden="true" className="text-stone-300 dark:text-slate-600">
                    ·
                  </span>
                )}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* 2b. Optional Scientific Document / Visual (always after prompt, before consigne) */}
      {betweenPromptAndConsigne}

      {/* 3. Interactive BAC Consigne Box */}
      <div className="flex items-start gap-2 rounded-xl border border-teal-200/80 bg-teal-50/60 px-3 py-2 dark:border-teal-500/30 dark:bg-teal-500/10">
        <Target
          className="mt-0.5 h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400"
          aria-hidden="true"
        />
        <p className="text-xs leading-[1.8] font-extrabold text-teal-950 sm:text-sm dark:text-teal-100">
          <span className="ml-1">التعليمة:</span>
          {renderSegments(exercise.consigneSegments)}
        </p>
      </div>
      </div>

      {/* Floating Context Menu on Text Selection (verb, subject, data, constraint) */}
      <KeywordSelectionMenu
        anchorRect={floatingSelection?.rect ?? null}
        activeType={floatingActiveType}
        canRemove={floatingActiveType !== null}
        onSelectType={handleFloatingMenuSelect}
        onRemove={handleFloatingMenuRemove}
        onClose={() => setFloatingSelection(null)}
      />

      {/* 4. Contextual «لماذا سطّرنا هذه الكلمة؟» Callout */}
      {activeCalloutDetail && (
        <div
          data-testid="ar-why-callout"
          role="status"
          className={`rounded-xl border px-3 py-2.5 text-xs leading-relaxed ${
            isTargetCategory(activeCalloutDetail.expected)
              ? MARKER_THEMES[activeCalloutDetail.expected].calloutBorder
              : 'border-stone-300 bg-stone-100 text-stone-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-extrabold">
              لماذا سطّرنا «{activeCalloutDetail.text}»؟
            </span>
            <span className="text-[11px] font-bold opacity-85">
              {activeCalloutDetail.status === 'exact' &&
                isTargetCategory(activeCalloutDetail.expected) &&
                `✓ ${HIGHLIGHT_MARKER_MAP[activeCalloutDetail.expected].labelAr}`}
              {activeCalloutDetail.status === 'wrong_category' &&
                isTargetCategory(activeCalloutDetail.expected) &&
                `◐ التصنيف الأدق: ${HIGHLIGHT_MARKER_MAP[activeCalloutDetail.expected].labelAr}`}
              {activeCalloutDetail.status === 'missed' &&
                isTargetCategory(activeCalloutDetail.expected) &&
                `○ مؤشّر فائت · ${HIGHLIGHT_MARKER_MAP[activeCalloutDetail.expected].labelAr}`}
              {activeCalloutDetail.status === 'distractor_clicked' &&
                '× عبارة ثانوية (غير مفتاحية)'}
            </span>
          </div>
          {activeCalloutDetail.whyAr && (
            <p className="mt-1 font-semibold">{activeCalloutDetail.whyAr}</p>
          )}
        </div>
      )}

      {/* 5. Stage 2 Decoding Summary Banner */}
      {stage === 'decode' && (
        <div
          data-testid="ar-decode-summary"
          className="rounded-xl border border-stone-200 bg-white p-3 text-xs dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="block text-[11px] font-bold text-stone-500 dark:text-slate-400">
                نتيجة القراءة المنهجية النشطة
              </span>
              <span
                data-testid="ar-accuracy-score"
                className="text-base font-black text-teal-800 tabular-nums dark:text-teal-300"
              >
                {evaluation.accuracyPct}% · {evaluation.tierLabelAr}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-stone-600 tabular-nums dark:text-slate-300">
              <span className="text-emerald-700 dark:text-emerald-400">
                ✓ دقيق: {evaluation.exactCount}
              </span>
              {evaluation.wrongCategoryCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-700 dark:text-amber-400">
                    ◐ تصنيف قريب: {evaluation.wrongCategoryCount}
                  </span>
                </>
              )}
              {evaluation.missedCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-rose-700 dark:text-rose-400">
                    ○ فائت: {evaluation.missedCount}
                  </span>
                </>
              )}
              {evaluation.distractorCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-stone-500 dark:text-slate-400">
                    × ثانوي: {evaluation.distractorCount}
                  </span>
                </>
              )}
            </div>
          </div>
          <p className="mt-1.5 font-semibold text-stone-700 dark:text-slate-300">
            {evaluation.summaryAr}
          </p>

          {/* Compact clickable keyword pills-free list for quick review */}
          <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-stone-100 pt-2 dark:border-slate-800">
            {evaluation.orderedHighlights
              .filter((item) => item.status !== 'unmarked_neutral')
              .map((item) => {
                const seg = allSegmentsById[item.segmentId];
                if (!seg) return null;
                const active = focusedSegmentId === item.segmentId;
                return (
                  <button
                    key={item.segmentId}
                    type="button"
                    onClick={() => setFocusedSegmentId(item.segmentId)}
                    className={`cursor-pointer rounded-lg border px-2 py-1 text-[11px] font-bold transition-colors ${
                      active
                        ? 'border-teal-600 bg-teal-50 text-teal-900 dark:border-teal-400 dark:bg-teal-500/15 dark:text-teal-100'
                        : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-teal-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {item.status === 'exact'
                      ? '✓ '
                      : item.status === 'wrong_category'
                        ? '◐ '
                        : item.status === 'missed'
                          ? '○ '
                          : '× '}
                    {seg.text.length > 32 ? `${seg.text.slice(0, 32)}…` : seg.text}
                  </button>
                );
              })}
          </div>
        </div>
      )}

      {/* 6. Action Row */}
      {stage !== 'write' && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {stage === 'highlight' && (
              <button
                type="button"
                data-testid="ar-hint-btn"
                disabled={!nextHintAvailable}
                onClick={handleHintClick}
                className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-extrabold text-amber-900 transition-colors hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200 dark:hover:bg-amber-500/25"
              >
                <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
                <span>تلميح (مؤشّر واحد)</span>
              </button>
            )}

            <button
              type="button"
              data-testid="ar-reset-btn"
              onClick={() => {
                setFocusedSegmentId(null);
                setNeutralMarks({});
                setFloatingSelection(null);
                onReset();
              }}
              className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-bold text-stone-600 transition-colors hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>إعادة التسطير</span>
            </button>
          </div>

          {stage === 'highlight' ? (
            <button
              type="button"
              data-testid="ar-validate-btn"
              onClick={handleValidateClick}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-extrabold text-white shadow-2xs transition-colors hover:bg-teal-800 sm:text-sm dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>تحقّق من تسطيرك وفكّك المهمة</span>
            </button>
          ) : (
            <button
              type="button"
              data-testid="ar-proceed-write-btn"
              onClick={onProceedToWrite}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-extrabold text-white shadow-2xs transition-colors hover:bg-teal-800 sm:text-sm dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
            >
              <span>انتقل إلى التحرير وفق الخطة</span>
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Dynamic auto-checking writing plan derived from the exercise's underlined keywords.
 * Ticks off each methodology step live as the student writes.
 */
export function ActiveReadingPlanChecklist({
  steps,
  compact = false,
}: {
  steps: readonly PlanStepLiveStatus[];
  compact?: boolean;
}) {
  const completedCount = steps.filter((s) => s.satisfied).length;

  return (
    <div
      data-testid="ar-live-plan-checklist"
      className="rounded-xl border border-stone-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-950/60"
    >
      <div className="mb-2 flex items-center justify-between gap-2 text-xs">
        <span className="font-extrabold text-stone-900 dark:text-white">
          خطة التحرير المستخلصة من التسطير
        </span>
        <span
          data-testid="ar-plan-progress"
          className="text-[11px] font-extrabold text-teal-700 tabular-nums dark:text-teal-300"
        >
          {completedCount} / {steps.length} خطوات محقّقة
        </span>
      </div>

      <ol className={compact ? 'space-y-1.5' : 'space-y-2'}>
        {steps.map((step) => (
          <li
            key={step.id}
            data-testid={`ar-plan-step-${step.id}`}
            className={`flex items-start gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition-colors ${
              step.satisfied
                ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950 dark:border-emerald-500/35 dark:bg-emerald-500/10 dark:text-emerald-100'
                : 'border-stone-200/80 bg-stone-50/60 text-stone-700 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-300'
            }`}
          >
            {step.satisfied ? (
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                aria-hidden="true"
              />
            ) : (
              <Circle
                className="mt-0.5 h-4 w-4 shrink-0 text-stone-400 dark:text-slate-500"
                aria-hidden="true"
              />
            )}
            <div className="min-w-0">
              <span className="font-extrabold">
                {step.order}. {step.titleAr}
              </span>
              {!compact && (
                <p className="mt-0.5 text-[11px] font-medium opacity-85">
                  {step.hintAr}
                </p>
              )}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
