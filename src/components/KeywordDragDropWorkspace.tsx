// src/components/KeywordDragDropWorkspace.tsx
// Unified @dnd-kit/core drag-and-drop workspace for the Manhadjiya module:
// - Supports desktop mouse drag (distance: 5) and mobile long-press touch drag (delay: 250ms, tolerance: 8px).
// - ManhadjiyaDndHub provides a single top-level DndContext + shared keyword/drop registry across ManhadjiyaView
//   so any highlighted word can be dropped into MethodologyDraftPanel's 4 quadrants OR any exercise analysis field.
// - KeywordDndProvider delegates seamlessly to ManhadjiyaDndHub when nested inside it, or runs standalone otherwise.

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  pointerWithin,
  rectIntersection,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { GripVertical, Plus, Sparkles } from 'lucide-react';
import {
  KEYWORD_SELECTION_MAP,
  type DraggableKeywordItem,
  type KeywordSelectionType,
} from '../lib/textSelectionHighlights';
import { KEYWORD_GLOW_CLASS, KeywordTypeIcon } from './KeywordTypeIcon';

const CHIP_STYLES: Record<KeywordSelectionType, string> = {
  verb: 'border-rose-200/90 bg-rose-50/90 text-rose-950 hover:border-rose-400 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-100',
  subject:
    'border-amber-200/90 bg-amber-50/90 text-amber-950 hover:border-amber-400 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-100',
  data: 'border-sky-200/90 bg-sky-50/90 text-sky-950 hover:border-sky-400 dark:border-sky-500/40 dark:bg-sky-500/15 dark:text-sky-100',
  constraint:
    'border-emerald-200/90 bg-emerald-50/90 text-emerald-950 hover:border-emerald-400 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-100',
};

export interface DropHandlerMeta {
  workspaceCardId?: string;
}

type DropHandler = (
  keyword: DraggableKeywordItem,
  droppableId: string,
  meta?: DropHandlerMeta,
) => void;

interface ManhadjiyaDndHubContextValue {
  activeKeyword: DraggableKeywordItem | null;
  sharedKeywords: readonly DraggableKeywordItem[];
  publishKeywords: (sourceId: string, items: readonly DraggableKeywordItem[]) => void;
  unpublishKeywords: (sourceId: string) => void;
  registerDropListener: (listenerId: string, handler: DropHandler) => () => void;
}

const ManhadjiyaDndHubContext = createContext<ManhadjiyaDndHubContextValue | null>(null);

export function useManhadjiyaDndHub() {
  return useContext(ManhadjiyaDndHubContext);
}

/**
 * Publishes a component's highlighted keywords to the parent ManhadjiyaDndHub (if present)
 * so MethodologyDraftPanel automatically mirrors all selected words in ManhadjiyaView.
 */
export function usePublishManhadjiyaKeywords(
  sourceId: string,
  items: readonly DraggableKeywordItem[],
) {
  const hub = useManhadjiyaDndHub();
  const signature = useMemo(
    () => items.map((i) => `${i.id}|${i.type}|${i.text}`).join(';;'),
    [items],
  );
  const itemsRef = useRef(items);
  itemsRef.current = items;

  const publishKeywords = hub?.publishKeywords;
  const unpublishKeywords = hub?.unpublishKeywords;

  useEffect(() => {
    if (!publishKeywords) return;
    publishKeywords(sourceId, itemsRef.current);
  }, [publishKeywords, sourceId, signature]);

  useEffect(() => {
    if (!unpublishKeywords) return;
    return () => {
      unpublishKeywords(sourceId);
    };
  }, [unpublishKeywords, sourceId]);
}

const manhadjiyaCollisionDetection: CollisionDetection = (args) => {
  const pointerCollisions = pointerWithin(args);
  if (pointerCollisions.length > 0) {
    return pointerCollisions;
  }
  return rectIntersection(args);
};

function useManhadjiyaDndSensors() {
  return useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 5 },
    }),
    // Long-press touch drag (لمسة طويلة ~250ms) so mobile scroll & short tap stay effortless
    useSensor(TouchSensor, {
      activationConstraint: { delay: 250, tolerance: 8 },
    }),
    useSensor(KeyboardSensor),
  );
}

function DragOverlayPill({ keyword }: { keyword: DraggableKeywordItem }) {
  const meta = KEYWORD_SELECTION_MAP[keyword.type];
  return (
    <div
      dir="rtl"
      data-testid="dnd-active-drag-overlay"
      className={`inline-flex max-w-[260px] items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-extrabold shadow-xl backdrop-blur-xs ${CHIP_STYLES[keyword.type]} ${KEYWORD_GLOW_CLASS[keyword.type]}`}
    >
      <GripVertical className="h-3.5 w-3.5 shrink-0 opacity-60" aria-hidden="true" />
      <KeywordTypeIcon type={keyword.type} className="h-3.5 w-3.5" />
      <span className="truncate">{keyword.text}</span>
      <span className="shrink-0 text-[10px] font-bold opacity-75">{meta.shortLabelAr}</span>
    </div>
  );
}

export interface ManhadjiyaDndHubProps {
  onDropKeyword?: DropHandler;
  children: ReactNode;
}

/**
 * Top-level @dnd-kit/core provider mounted in ManhadjiyaView.
 * Unifies mouse drag + touch long-press drag from any highlighted word or chip
 * into MethodologyDraftPanel quadrants or any exercise analysis field.
 */
export function ManhadjiyaDndHub({ onDropKeyword, children }: ManhadjiyaDndHubProps) {
  const [activeKeyword, setActiveKeyword] = useState<DraggableKeywordItem | null>(null);
  const [keywordsBySource, setKeywordsBySource] = useState<
    Record<string, readonly DraggableKeywordItem[]>
  >({});
  const listenersRef = useRef<Map<string, DropHandler>>(new Map());
  const onDropKeywordRef = useRef(onDropKeyword);
  onDropKeywordRef.current = onDropKeyword;

  const sensors = useManhadjiyaDndSensors();

  const publishKeywords = useCallback(
    (sourceId: string, items: readonly DraggableKeywordItem[]) => {
      setKeywordsBySource((prev) => {
        const existing = prev[sourceId];
        if (
          existing &&
          existing.length === items.length &&
          existing.every(
            (e, idx) =>
              e.id === items[idx].id &&
              e.type === items[idx].type &&
              e.text === items[idx].text,
          )
        ) {
          return prev;
        }
        return { ...prev, [sourceId]: items };
      });
    },
    [],
  );

  const unpublishKeywords = useCallback((sourceId: string) => {
    setKeywordsBySource((prev) => {
      if (!(sourceId in prev)) return prev;
      const next = { ...prev };
      delete next[sourceId];
      return next;
    });
  }, []);

  const registerDropListener = useCallback((listenerId: string, handler: DropHandler) => {
    listenersRef.current.set(listenerId, handler);
    return () => {
      listenersRef.current.delete(listenerId);
    };
  }, []);

  const sharedKeywords = useMemo<DraggableKeywordItem[]>(() => {
    const seen = new Set<string>();
    const merged: DraggableKeywordItem[] = [];
    for (const list of Object.values(keywordsBySource)) {
      for (const item of list) {
        const key = `${item.type}:${item.text}`;
        if (seen.has(key)) continue;
        seen.add(key);
        merged.push(item);
      }
    }
    return merged;
  }, [keywordsBySource]);

  const handleDragStart = (event: DragStartEvent) => {
    const kw = event.active.data.current?.keyword as DraggableKeywordItem | undefined;
    if (kw) setActiveKeyword(kw);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const kw = event.active.data.current?.keyword as DraggableKeywordItem | undefined;
    const workspaceCardId =
      typeof event.active.data.current?.workspaceCardId === 'string'
        ? event.active.data.current.workspaceCardId
        : undefined;
    const overId = event.over ? String(event.over.id) : null;
    setActiveKeyword(null);
    if (!kw || !overId) return;

    const meta = workspaceCardId ? { workspaceCardId } : undefined;
    onDropKeywordRef.current?.(kw, overId, meta);
    for (const handler of listenersRef.current.values()) {
      handler(kw, overId, meta);
    }
  };

  const contextValue = useMemo<ManhadjiyaDndHubContextValue>(
    () => ({
      activeKeyword,
      sharedKeywords,
      publishKeywords,
      unpublishKeywords,
      registerDropListener,
    }),
    [activeKeyword, sharedKeywords, publishKeywords, unpublishKeywords, registerDropListener],
  );

  return (
    <ManhadjiyaDndHubContext.Provider value={contextValue}>
      <DndContext
        sensors={sensors}
        collisionDetection={manhadjiyaCollisionDetection}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDragCancel={() => setActiveKeyword(null)}
      >
        {children}
        <DragOverlay dropAnimation={null}>
          {activeKeyword ? <DragOverlayPill keyword={activeKeyword} /> : null}
        </DragOverlay>
      </DndContext>
    </ManhadjiyaDndHubContext.Provider>
  );
}

export interface KeywordDndProviderProps {
  /** Optional list of droppableIds owned by this sub-panel when nested inside ManhadjiyaDndHub */
  acceptedDroppableIds?: readonly string[];
  onDropKeyword: DropHandler;
  children: ReactNode;
}

export function KeywordDndProvider({
  acceptedDroppableIds,
  onDropKeyword,
  children,
}: KeywordDndProviderProps) {
  const parentHub = useManhadjiyaDndHub();
  const [activeKeyword, setActiveKeyword] = useState<DraggableKeywordItem | null>(null);
  const sensors = useManhadjiyaDndSensors();
  const listenerIdRef = useRef(`kdp-${Math.random().toString(36).slice(2, 9)}`);
  const onDropRef = useRef(onDropKeyword);
  onDropRef.current = onDropKeyword;

  const acceptedKey = acceptedDroppableIds?.join(',') ?? '';

  const registerDropListener = parentHub?.registerDropListener;

  useEffect(() => {
    if (!registerDropListener) return;
    const acceptedSet = acceptedDroppableIds ? new Set(acceptedDroppableIds) : null;
    return registerDropListener(listenerIdRef.current, (kw, droppableId) => {
      if (acceptedSet && !acceptedSet.has(droppableId)) return;
      if (!acceptedSet && droppableId.startsWith('draft-bucket-')) return;
      onDropRef.current(kw, droppableId);
    });
  }, [registerDropListener, acceptedKey]);

  // When inside ManhadjiyaDndHub, share the single unified DndContext so keywords can
  // drag freely between exercise passages, analysis fields, and MethodologyDraftPanel!
  if (parentHub) {
    return <>{children}</>;
  }

  const handleDragStart = (event: DragStartEvent) => {
    const kw = event.active.data.current?.keyword as DraggableKeywordItem | undefined;
    if (kw) setActiveKeyword(kw);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const kw = event.active.data.current?.keyword as DraggableKeywordItem | undefined;
    const overId = event.over ? String(event.over.id) : null;
    setActiveKeyword(null);
    if (kw && overId) {
      onDropKeyword(kw, overId);
    }
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={manhadjiyaCollisionDetection}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setActiveKeyword(null)}
    >
      {children}
      <DragOverlay dropAnimation={null}>
        {activeKeyword ? <DragOverlayPill keyword={activeKeyword} /> : null}
      </DragOverlay>
    </DndContext>
  );
}

export function DraggableKeywordChip({
  item,
  onQuickInsert,
  idPrefix = '',
}: {
  item: DraggableKeywordItem;
  onQuickInsert?: (item: DraggableKeywordItem) => void;
  idPrefix?: string;
}) {
  const draggableId = idPrefix ? `${idPrefix}:${item.id}` : item.id;
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: draggableId,
    data: { keyword: item },
  });

  const meta = KEYWORD_SELECTION_MAP[item.type];
  const displayLabel =
    item.text.length > 34 ? `${item.text.slice(0, 34).trim()}…` : item.text;

  return (
    <div
      data-no-swipe="true"
      className={`inline-flex max-w-full items-center rounded-xl border transition-all ${CHIP_STYLES[item.type]} ${KEYWORD_GLOW_CLASS[item.type]} ${
        isDragging ? 'opacity-40' : 'opacity-100'
      }`}
    >
      <button
        ref={setNodeRef}
        type="button"
        data-testid={`draggable-keyword-chip-${item.type}`}
        data-keyword-id={draggableId}
        data-no-swipe="true"
        aria-label={`اسحب الكلمة المفتاحية «${item.text}» (${meta.shortLabelAr}) وأفلتها في حقل التحليل`}
        title={`اسحب بالماوس أو بلمسة طويلة وأفلت في حقل التحليل · ${meta.labelAr}`}
        {...listeners}
        {...attributes}
        className="inline-flex min-h-[34px] max-w-[230px] cursor-grab touch-none items-center gap-1.5 px-2 py-1 text-right text-xs font-extrabold active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-600"
      >
        <GripVertical className="h-3 w-3 shrink-0 opacity-55" aria-hidden="true" />
        <KeywordTypeIcon type={item.type} className="h-3 w-3" />
        <span className="truncate">{displayLabel}</span>
        <span className="shrink-0 text-[10px] font-bold opacity-70">
          {meta.shortLabelAr}
        </span>
      </button>

      {onQuickInsert && (
        <button
          type="button"
          data-testid={`quick-insert-keyword-${item.type}`}
          data-no-swipe="true"
          aria-label={`إدراج «${item.text}» مباشرة في حقل التحليل`}
          title="إدراج سريع في حقل التحليل"
          onClick={() => onQuickInsert(item)}
          className="inline-flex min-h-[34px] min-w-[28px] cursor-pointer items-center justify-center border-r border-current/15 px-1.5 opacity-75 transition-opacity hover:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-600"
        >
          <Plus className="h-3 w-3" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

export interface DraggableKeywordsTrayProps {
  keywords: readonly DraggableKeywordItem[];
  onQuickInsert?: (item: DraggableKeywordItem) => void;
  hintTextAr?: string;
}

export function DraggableKeywordsTray({
  keywords,
  onQuickInsert,
  hintTextAr = 'اسحب الكلمات المحدّدة (بالماوس أو بلمسة طويلة) وأفلتها في حقل التحليل أو مسوّدة التنظيم:',
}: DraggableKeywordsTrayProps) {
  if (keywords.length === 0) return null;

  return (
    <div
      data-testid="draggable-keywords-tray"
      data-no-swipe="true"
      className="rounded-xl border border-teal-200/80 bg-teal-50/45 px-3 py-2 dark:border-teal-500/30 dark:bg-teal-500/10"
    >
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-extrabold text-teal-900 dark:text-teal-200">
        <span className="inline-flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 shrink-0 text-teal-700 dark:text-teal-400" aria-hidden="true" />
          <span>{hintTextAr}</span>
        </span>
        <span className="tabular-nums opacity-80">{keywords.length} مفاهيم جاهزة</span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {keywords.map((item) => (
          <DraggableKeywordChip
            key={item.id}
            item={item}
            onQuickInsert={onQuickInsert}
          />
        ))}
      </div>
    </div>
  );
}

export interface AnalysisDropZoneProps {
  droppableId: string;
  children: ReactNode;
  dropHintAr?: string;
  compact?: boolean;
}

export function AnalysisDropZone({
  droppableId,
  children,
  dropHintAr = 'أفلت الكلمة المفتاحية هنا لربطها بحقل التحليل',
  compact = false,
}: AnalysisDropZoneProps) {
  const { isOver, setNodeRef, active } = useDroppable({
    id: droppableId,
  });

  const isDraggingAnything = Boolean(active);

  return (
    <div
      ref={setNodeRef}
      data-testid={`analysis-dropzone-${droppableId}`}
      data-drop-over={isOver ? 'true' : 'false'}
      data-no-swipe="true"
      className={`relative rounded-xl transition-all duration-150 ${
        isOver
          ? 'ring-2 ring-teal-500 ring-offset-2 ring-offset-white bg-teal-50/40 dark:ring-teal-400 dark:ring-offset-slate-900 dark:bg-teal-500/10'
          : isDraggingAnything
            ? 'ring-2 ring-dashed ring-teal-400/60 ring-offset-1 ring-offset-white dark:ring-teal-500/50 dark:ring-offset-slate-900'
            : ''
      }`}
    >
      {children}

      {(isDraggingAnything || isOver) && (
        <div
          aria-live="polite"
          className={`pointer-events-none flex items-center justify-center gap-1.5 rounded-b-xl px-2.5 text-[11px] font-extrabold transition-colors ${
            compact ? 'py-1' : 'mt-1 py-1.5 rounded-lg border'
          } ${
            isOver
              ? 'border-teal-400 bg-teal-100/90 text-teal-950 dark:border-teal-400/60 dark:bg-teal-500/25 dark:text-teal-100'
              : 'border-teal-200/80 bg-teal-50/80 text-teal-800 dark:border-teal-500/30 dark:bg-teal-500/15 dark:text-teal-200'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{dropHintAr}</span>
        </div>
      )}
    </div>
  );
}
