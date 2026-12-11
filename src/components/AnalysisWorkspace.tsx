// src/components/AnalysisWorkspace.tsx
// Interactive BAC SVT Analysis Workspace ("مساحة عمل التحليل المنهجي")
// Mounted inside ManhadjiyaView and connected to the unified ManhadjiyaDndHub:
// - Automatically receives methodology cards extracted from exercise texts (SmartTextHighlighter / HighlightableExerciseText)
// - Drag-and-drop cards across the tray & 3 BAC methodology stages (mouse + long-press touch via @dnd-kit/core)
// - Accessible 1-tap stage movers, within-column reordering, inline reasoning notes, custom idea creation,
//   1-click smart auto-organization, and direct export to MethodologyDraftPanel or clipboard.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDraggable, useDroppable } from '@dnd-kit/core';
import {
  ArrowDown,
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Copy,
  GripVertical,
  LayoutGrid,
  MessageSquarePlus,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  WORKSPACE_STAGES,
  WORKSPACE_TRAY_DROPPABLE_ID,
  composeWorkspaceOutlineAr,
  countWorkspaceStats,
  createEmptyAnalysisWorkspace,
  loadAnalysisWorkspace,
  moveWorkspaceCard,
  removeWorkspaceCard,
  reorderWorkspaceCardInLocation,
  resolveWorkspaceDroppableLocation,
  saveAnalysisWorkspace,
  syncExtractedKeywordsToWorkspace,
  updateWorkspaceCardNote,
  upsertWorkspaceCard,
  type AnalysisWorkspaceState,
  type WorkspaceCardCategory,
  type WorkspaceIdeaCard,
  type WorkspaceLocationId,
  type WorkspaceStageMeta,
} from '../lib/analysisWorkspaceEngine';
import {
  KEYWORD_SELECTION_MAP,
  type DraggableKeywordItem,
} from '../lib/textSelectionHighlights';
import { useManhadjiyaDndHub } from './KeywordDragDropWorkspace';
import { KeywordTypeIcon } from './KeywordTypeIcon';
import type { DraftBucketId } from '../lib/methodologyDraftEngine';

const CATEGORY_CARD_STYLES: Record<
  WorkspaceCardCategory,
  {
    borderBg: string;
    labelText: string;
  }
> = {
  verb: {
    borderBg:
      'border-rose-200/90 bg-rose-50/55 dark:border-rose-500/35 dark:bg-rose-500/12',
    labelText: 'text-rose-700 dark:text-rose-300',
  },
  data: {
    borderBg:
      'border-sky-200/90 bg-sky-50/55 dark:border-sky-500/35 dark:bg-sky-500/12',
    labelText: 'text-sky-800 dark:text-sky-300',
  },
  subject: {
    borderBg:
      'border-amber-200/90 bg-amber-50/55 dark:border-amber-500/35 dark:bg-amber-500/12',
    labelText: 'text-amber-800 dark:text-amber-300',
  },
  constraint: {
    borderBg:
      'border-emerald-200/90 bg-emerald-50/55 dark:border-emerald-500/35 dark:bg-emerald-500/12',
    labelText: 'text-emerald-800 dark:text-emerald-300',
  },
};

const CATEGORY_OPTIONS: readonly {
  id: WorkspaceCardCategory;
  labelAr: string;
}[] = [
  { id: 'verb', labelAr: 'فعل أدائي' },
  { id: 'data', labelAr: 'معطى / مفهوم' },
  { id: 'subject', labelAr: 'سند / سياق' },
  { id: 'constraint', labelAr: 'قيد / شرط' },
];

interface DraggableWorkspaceCardProps {
  card: WorkspaceIdeaCard;
  indexInStage: number;
  totalInStage: number;
  onMoveTo: (cardId: string, target: WorkspaceLocationId) => void;
  onReorder: (cardId: string, dir: 'up' | 'down') => void;
  onUpdateNote: (cardId: string, noteAr: string) => void;
  onRemove: (cardId: string) => void;
}

function DraggableWorkspaceCard({
  card,
  indexInStage,
  totalInStage,
  onMoveTo,
  onReorder,
  onUpdateNote,
  onRemove,
}: DraggableWorkspaceCardProps) {
  const [editingNote, setEditingNote] = useState(false);
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `ws-card:${card.id}`,
    data: {
      keyword: {
        id: card.id,
        text: card.text,
        type: card.category,
      } satisfies DraggableKeywordItem,
      workspaceCardId: card.id,
    },
  });

  const meta = KEYWORD_SELECTION_MAP[card.category];
  const style = CATEGORY_CARD_STYLES[card.category];

  const stageOrder: WorkspaceLocationId[] = [
    'stage_problem',
    'stage_evidence',
    'stage_synthesis',
  ];
  const currentStageIdx = stageOrder.indexOf(card.location);
  const prevLocation: WorkspaceLocationId | null =
    currentStageIdx > 0 ? stageOrder[currentStageIdx - 1] : null;
  const nextLocation: WorkspaceLocationId | null =
    currentStageIdx >= 0 && currentStageIdx < stageOrder.length - 1
      ? stageOrder[currentStageIdx + 1]
      : null;

  return (
    <article
      data-testid={`workspace-card-${card.id}`}
      data-card-location={card.location}
      data-card-category={card.category}
      data-no-swipe="true"
      className={`rounded-xl border p-2.5 transition-all ${style.borderBg} ${
        isDragging ? 'opacity-40 shadow-none' : 'opacity-100 shadow-2xs'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        {/* Drag Handle + Card Text */}
        <button
          ref={setNodeRef}
          type="button"
          data-testid={`workspace-card-drag-${card.id}`}
          data-no-swipe="true"
          aria-label={`اسحب بطاقة «${card.text}» (${meta.shortLabelAr}) لنقلها بين مراحل التحليل`}
          title="اسحب بالماوس أو بلمسة طويلة لنقل البطاقة إلى مرحلة أخرى"
          {...listeners}
          {...attributes}
          className="flex min-h-[34px] min-w-0 flex-1 cursor-grab touch-none items-start gap-1.5 text-right active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-600"
        >
          <GripVertical
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-stone-400 dark:text-slate-500"
            aria-hidden="true"
          />
          <div className="min-w-0 flex-1">
            <p className="text-xs leading-snug font-extrabold text-stone-950 break-words dark:text-white">
              {card.text}
            </p>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[10px] font-bold text-stone-500 dark:text-slate-400">
              <span className={`inline-flex items-center gap-0.5 ${style.labelText}`}>
                <KeywordTypeIcon type={card.category} className="h-2.5 w-2.5" />
                <span>{meta.shortLabelAr}</span>
              </span>
              <span aria-hidden="true">·</span>
              <span>{card.source === 'extracted' ? 'مستخرجة من النص' : 'فكرة مضافة'}</span>
            </p>
          </div>
        </button>

        {/* Delete Card */}
        <button
          type="button"
          data-testid={`workspace-card-delete-${card.id}`}
          aria-label={`حذف بطاقة «${card.text}»`}
          onClick={() => onRemove(card.id)}
          className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-stone-400 transition-colors hover:bg-white/80 hover:text-rose-700 focus-visible:outline-2 focus-visible:outline-teal-600 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-rose-300"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Saved Reasoning Note Display */}
      {card.noteAr.trim() && !editingNote && (
        <p className="mt-1.5 rounded-lg bg-white/80 px-2 py-1 text-[11px] leading-relaxed font-semibold text-stone-700 dark:bg-slate-900/70 dark:text-slate-200">
          {card.noteAr}
        </p>
      )}

      {/* Inline Note Editor */}
      {editingNote && (
        <div className="mt-2 space-y-1.5">
          <label htmlFor={`ws-note-${card.id}`} className="sr-only">
            ملاحظة الربط العلمي لبطاقة {card.text}
          </label>
          <input
            id={`ws-note-${card.id}`}
            type="text"
            data-testid={`workspace-card-note-input-${card.id}`}
            data-no-swipe="true"
            value={card.noteAr}
            onChange={(e) => onUpdateNote(card.id, e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === 'Escape') {
                setEditingNote(false);
              }
            }}
            placeholder="أضف تعليقك أو دلالة هذه البطاقة في الحل..."
            className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
          <button
            type="button"
            onClick={() => setEditingNote(false)}
            className="inline-flex min-h-[28px] cursor-pointer items-center gap-1 rounded-md bg-teal-700 px-2.5 py-0.5 text-[11px] font-extrabold text-white hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950"
          >
            <Check className="h-3 w-3" aria-hidden="true" />
            <span>حفظ الملاحظة</span>
          </button>
        </div>
      )}

      {/* Accessible Move & Order Controls (great for mobile 1-tap & keyboard users) */}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-1 border-t border-black/5 pt-1.5 dark:border-white/10">
        {card.location === 'tray' ? (
          <div className="flex flex-wrap items-center gap-1">
            {WORKSPACE_STAGES.map((st) => (
              <button
                key={st.id}
                type="button"
                data-testid={`workspace-quick-move-${card.id}-${st.id}`}
                aria-label={`نقل «${card.text}» إلى المرحلة ${st.stepNum}: ${st.titleAr}`}
                onClick={() => onMoveTo(card.id, st.id)}
                className="inline-flex min-h-[30px] cursor-pointer items-center gap-0.5 whitespace-nowrap rounded-md border border-stone-200/90 bg-white px-2 py-0.5 text-[10px] font-extrabold text-stone-700 transition-colors hover:border-teal-400 hover:bg-teal-50 hover:text-teal-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-teal-400 dark:hover:text-teal-200"
              >
                <span>← م{st.stepNum}</span>
              </button>
            ))}
          </div>
        ) : (
          <div className="flex items-center gap-1">
            {prevLocation && (
              <button
                type="button"
                data-testid={`workspace-move-prev-${card.id}`}
                aria-label={`إرجاع «${card.text}» إلى المرحلة السابقة`}
                onClick={() => onMoveTo(card.id, prevLocation)}
                className="inline-flex h-7 min-w-[28px] cursor-pointer items-center justify-center rounded-md border border-stone-200/90 bg-white px-1.5 text-stone-700 transition-colors hover:border-teal-400 hover:text-teal-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </button>
            )}
            {nextLocation && (
              <button
                type="button"
                data-testid={`workspace-move-next-${card.id}`}
                aria-label={`تقديم «${card.text}» إلى المرحلة التالية`}
                onClick={() => onMoveTo(card.id, nextLocation)}
                className="inline-flex h-7 min-w-[28px] cursor-pointer items-center justify-center rounded-md border border-stone-200/90 bg-white px-1.5 text-stone-700 transition-colors hover:border-teal-400 hover:text-teal-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <ArrowLeft className="h-3 w-3" aria-hidden="true" />
              </button>
            )}
            {totalInStage > 1 && (
              <>
                <button
                  type="button"
                  disabled={indexInStage === 0}
                  aria-label={`رفع ترتيب بطاقة «${card.text}» للأعلى`}
                  onClick={() => onReorder(card.id, 'up')}
                  className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-stone-200/90 bg-white text-stone-600 transition-colors hover:border-teal-400 disabled:cursor-not-allowed disabled:opacity-35 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                >
                  <ArrowUp className="h-3 w-3" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled={indexInStage === totalInStage - 1}
                  aria-label={`خفض ترتيب بطاقة «${card.text}» للأسفل`}
                  onClick={() => onReorder(card.id, 'down')}
                  className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-stone-200/90 bg-white text-stone-600 transition-colors hover:border-teal-400 disabled:cursor-not-allowed disabled:opacity-35 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                >
                  <ArrowDown className="h-3 w-3" aria-hidden="true" />
                </button>
              </>
            )}
          </div>
        )}

        <button
          type="button"
          data-testid={`workspace-card-note-btn-${card.id}`}
          aria-expanded={editingNote}
          aria-label={`إضافة أو تعديل ملاحظة لبطاقة «${card.text}»`}
          onClick={() => setEditingNote((v) => !v)}
          className="inline-flex min-h-[28px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[10px] font-bold text-stone-600 transition-colors hover:bg-white/80 hover:text-teal-800 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-teal-300"
        >
          <MessageSquarePlus className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>{card.noteAr.trim() ? 'تعديل الربط' : 'ربط / ملاحظة'}</span>
        </button>
      </div>
    </article>
  );
}

interface WorkspaceStageColumnProps {
  stage: WorkspaceStageMeta;
  cards: readonly WorkspaceIdeaCard[];
  onMoveTo: (cardId: string, target: WorkspaceLocationId) => void;
  onReorder: (cardId: string, dir: 'up' | 'down') => void;
  onUpdateNote: (cardId: string, noteAr: string) => void;
  onRemove: (cardId: string) => void;
}

function WorkspaceStageColumn({
  stage,
  cards,
  onMoveTo,
  onReorder,
  onUpdateNote,
  onRemove,
}: WorkspaceStageColumnProps) {
  const { isOver, setNodeRef, active } = useDroppable({
    id: stage.droppableId,
  });

  const isDraggingAnything = Boolean(active);

  return (
    <div
      ref={setNodeRef}
      data-testid={`workspace-stage-${stage.id}`}
      data-drop-over={isOver ? 'true' : 'false'}
      data-no-swipe="true"
      className={`flex min-h-[210px] min-w-0 flex-col rounded-xl border p-3 transition-all ${
        isOver
          ? 'border-teal-500 bg-teal-50/75 ring-2 ring-teal-500/40 dark:border-teal-400 dark:bg-teal-950/35'
          : isDraggingAnything
            ? 'border-dashed border-teal-400/70 bg-stone-50/85 dark:border-teal-500/50 dark:bg-slate-950/60'
            : 'border-stone-200/90 bg-stone-50/70 dark:border-slate-800 dark:bg-slate-950/55'
      }`}
    >
      {/* Column Header (Clean editorial numbering, zero pill boxes) */}
      <div className="mb-2.5 flex items-start justify-between gap-2 border-b border-stone-200/80 pb-2 dark:border-slate-800">
        <div className="min-w-0">
          <h3 className="text-xs font-extrabold text-stone-950 dark:text-white">
            {stage.stepNum}. {stage.titleAr}
          </h3>
          <p className="mt-0.5 text-[11px] leading-snug text-stone-500 dark:text-slate-400">
            {stage.subtitleAr}
          </p>
        </div>
        <span
          data-testid={`workspace-stage-count-${stage.id}`}
          className="shrink-0 text-xs font-black text-teal-700 tabular-nums dark:text-teal-400"
        >
          {cards.length}
        </span>
      </div>

      {/* Cards List or Empty Drop Target */}
      <div className="flex flex-1 flex-col gap-2">
        {cards.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-stone-300/80 px-3 py-5 text-center dark:border-slate-700/80">
            <p className="text-[11px] leading-relaxed font-semibold text-stone-500 dark:text-slate-400">
              {isOver ? 'أفلت البطاقة هنا لإضافتها إلى هذه المرحلة' : stage.emptyHintAr}
            </p>
          </div>
        ) : (
          cards.map((card, idx) => (
            <DraggableWorkspaceCard
              key={card.id}
              card={card}
              indexInStage={idx}
              totalInStage={cards.length}
              onMoveTo={onMoveTo}
              onReorder={onReorder}
              onUpdateNote={onUpdateNote}
              onRemove={onRemove}
            />
          ))
        )}
      </div>
    </div>
  );
}

export interface AnalysisWorkspaceProps {
  /** Sends organized cards & synthesis conclusions directly into MethodologyDraftPanel */
  onSendPlanToDraft?: (payload: {
    items: { bucket: DraftBucketId; text: string }[];
    conclusions: string[];
  }) => void;
}

export function AnalysisWorkspace({ onSendPlanToDraft }: AnalysisWorkspaceProps) {
  const hub = useManhadjiyaDndHub();
  const [workspace, setWorkspace] = useState<AnalysisWorkspaceState>(() =>
    loadAnalysisWorkspace(),
  );
  const [newIdeaText, setNewIdeaText] = useState('');
  const [newIdeaCategory, setNewIdeaCategory] =
    useState<WorkspaceCardCategory>('data');
  const [newIdeaTarget, setNewIdeaTarget] =
    useState<WorkspaceLocationId>('stage_evidence');
  const [formError, setFormError] = useState<string | null>(null);
  const [copiedOutline, setCopiedOutline] = useState(false);
  const [sentToDraft, setSentToDraft] = useState(false);

  const listenerIdRef = useRef(
    `analysis-workspace-${Math.random().toString(36).slice(2, 9)}`,
  );

  const updateWorkspace = useCallback(
    (updater: (prev: AnalysisWorkspaceState) => AnalysisWorkspaceState) => {
      setWorkspace((prev) => {
        const next = updater(prev);
        if (next !== prev) {
          saveAnalysisWorkspace(next);
        }
        return next;
      });
    },
    [],
  );

  // Automatically mirror methodology cards extracted from SmartTextHighlighter & HighlightableExerciseText
  const sharedKeywords = hub?.sharedKeywords ?? [];
  const sharedSignature = useMemo(
    () => sharedKeywords.map((k) => `${k.type}:${k.text}`).join('|'),
    [sharedKeywords],
  );

  useEffect(() => {
    if (sharedKeywords.length === 0) return;
    updateWorkspace((prev) =>
      syncExtractedKeywordsToWorkspace(prev, sharedKeywords),
    );
  }, [sharedSignature, sharedKeywords, updateWorkspace]);

  // Register unified @dnd-kit/core drop listener on ManhadjiyaDndHub
  const registerDropListener = hub?.registerDropListener;
  useEffect(() => {
    if (!registerDropListener) return;
    return registerDropListener(listenerIdRef.current, (keyword, droppableId, meta) => {
      const targetLocation = resolveWorkspaceDroppableLocation(droppableId);
      if (!targetLocation) return;

      updateWorkspace((prev) => {
        if (meta?.workspaceCardId) {
          return moveWorkspaceCard(prev, meta.workspaceCardId, targetLocation);
        }
        return upsertWorkspaceCard(prev, {
          text: keyword.text,
          category: keyword.type,
          location: targetLocation,
          source: 'extracted',
        });
      });
    });
  }, [registerDropListener, updateWorkspace]);

  const { isOver: isTrayOver, setNodeRef: setTrayRef } = useDroppable({
    id: WORKSPACE_TRAY_DROPPABLE_ID,
  });

  const stats = useMemo(() => countWorkspaceStats(workspace), [workspace]);
  const trayCards = useMemo(
    () => workspace.cards.filter((c) => c.location === 'tray'),
    [workspace.cards],
  );
  const outlineText = useMemo(
    () => composeWorkspaceOutlineAr(workspace),
    [workspace],
  );

  const handleMoveCard = useCallback(
    (cardId: string, target: WorkspaceLocationId) => {
      updateWorkspace((prev) => moveWorkspaceCard(prev, cardId, target));
    },
    [updateWorkspace],
  );

  const handleReorderCard = useCallback(
    (cardId: string, dir: 'up' | 'down') => {
      updateWorkspace((prev) => reorderWorkspaceCardInLocation(prev, cardId, dir));
    },
    [updateWorkspace],
  );

  const handleUpdateNote = useCallback(
    (cardId: string, noteAr: string) => {
      updateWorkspace((prev) => updateWorkspaceCardNote(prev, cardId, noteAr));
    },
    [updateWorkspace],
  );

  const handleRemoveCard = useCallback(
    (cardId: string) => {
      updateWorkspace((prev) => removeWorkspaceCard(prev, cardId));
    },
    [updateWorkspace],
  );

  const handleAddIdeaSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const clean = newIdeaText.trim();
    if (!clean) {
      setFormError('اكتب فكرة أو معطى علمياً قبل الإضافة.');
      return;
    }
    setFormError(null);
    updateWorkspace((prev) =>
      upsertWorkspaceCard(prev, {
        text: clean,
        category: newIdeaCategory,
        location: newIdeaTarget,
        source: 'custom',
      }),
    );
    setNewIdeaText('');
  };

  const handleCopyOutline = async () => {
    if (!outlineText) return;
    try {
      await navigator.clipboard.writeText(outlineText);
      setCopiedOutline(true);
      window.setTimeout(() => setCopiedOutline(false), 1800);
    } catch {
      // Clipboard blocked in restricted contexts
    }
  };

  const handleSendToDraft = () => {
    if (!onSendPlanToDraft || stats.organizedCount === 0) return;
    const organized = workspace.cards.filter((c) => c.location !== 'tray');
    const items = organized.map((c) => ({
      bucket: c.category as DraftBucketId,
      text: c.noteAr.trim() ? `${c.text} (${c.noteAr.trim()})` : c.text,
    }));
    const conclusions = organized
      .filter((c) => c.location === 'stage_synthesis')
      .map((c) => (c.noteAr.trim() ? `${c.text}: ${c.noteAr.trim()}` : c.text));

    onSendPlanToDraft({ items, conclusions });
    setSentToDraft(true);
    window.setTimeout(() => setSentToDraft(false), 1800);
  };

  return (
    <section
      data-testid="analysis-workspace"
      data-night-owl-card="true"
      data-no-swipe="true"
      aria-label="مساحة عمل التحليل المنهجي التفاعلية"
      className="min-w-0 max-w-full overflow-hidden rounded-2xl border border-stone-200 bg-white p-3.5 shadow-2xs sm:p-4 dark:border-slate-800 dark:bg-slate-900"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-2.5 border-b border-stone-200/80 pb-3 dark:border-slate-800">
        <div className="flex min-w-0 items-start gap-2">
          <LayoutGrid
            className="mt-0.5 h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400"
            aria-hidden="true"
          />
          <div className="min-w-0">
            <h2 className="text-sm font-extrabold text-stone-950 dark:text-white">
              مساحة عمل التحليل المنهجي التفاعلية
            </h2>
            <p className="mt-0.5 text-[11px] font-medium text-stone-500 dark:text-slate-400">
              رتّب البطاقات بنفسك حسب التسلسل السببي والمنهجي في مراحل الحل الثلاث (بدون تنظيم آلي) لبناء استقلالية كاملة يوم الباك.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {stats.totalCards > 0 && (
            <button
              type="button"
              data-testid="workspace-clear-btn"
              onClick={() => updateWorkspace(() => createEmptyAnalysisWorkspace())}
              className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-bold text-stone-600 transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-rose-500/40 dark:hover:text-rose-300"
            >
              <RotateCcw className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>إعادة ضبط ({stats.totalCards})</span>
            </button>
          )}
        </div>
      </div>

      {/* Compact Unboxed Workspace Telemetry Line */}
      <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-bold text-stone-500 tabular-nums dark:text-slate-400">
        <span>إجمالي البطاقات: {stats.totalCards}</span>
        <span aria-hidden="true">·</span>
        <span>في الحافظة: {stats.trayCount}</span>
        <span aria-hidden="true">·</span>
        <span className="text-teal-700 dark:text-teal-400">
          منظّمة في الخطة: {stats.organizedCount}
        </span>
      </div>

      {/* Add Custom Methodology Idea Form */}
      <form
        onSubmit={handleAddIdeaSubmit}
        data-testid="workspace-add-idea-form"
        className="mt-3 flex flex-col gap-2 rounded-xl border border-stone-200/80 bg-stone-50/75 p-2.5 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-950/60"
      >
        <div className="min-w-0 flex-1">
          <label htmlFor="workspace-new-idea-input" className="sr-only">
            أضف فكرة أو بطاقة منهجية جديدة
          </label>
          <input
            id="workspace-new-idea-input"
            type="text"
            data-testid="workspace-new-idea-input"
            data-no-swipe="true"
            value={newIdeaText}
            onChange={(e) => {
              setNewIdeaText(e.target.value);
              if (formError) setFormError(null);
            }}
            placeholder="أضف فكرة مستخلصة من التمرين (مثال: يثبّط السارين إنزيم AChE فتتراكم الأستيل كولين)..."
            className="min-h-[40px] w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0">
          <label htmlFor="workspace-new-idea-category" className="sr-only">
            تصنيف البطاقة
          </label>
          <select
            id="workspace-new-idea-category"
            data-testid="workspace-new-idea-category"
            value={newIdeaCategory}
            onChange={(e) =>
              setNewIdeaCategory(e.target.value as WorkspaceCardCategory)
            }
            className="min-h-[40px] max-w-full min-w-0 cursor-pointer rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-bold text-stone-800 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            {CATEGORY_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.labelAr}
              </option>
            ))}
          </select>

          <label htmlFor="workspace-new-idea-stage" className="sr-only">
            المرحلة المستهدفة
          </label>
          <select
            id="workspace-new-idea-stage"
            data-testid="workspace-new-idea-stage"
            value={newIdeaTarget}
            onChange={(e) =>
              setNewIdeaTarget(e.target.value as WorkspaceLocationId)
            }
            className="min-h-[40px] max-w-full min-w-0 cursor-pointer rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-bold text-stone-800 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <option value="tray">حافظة البطاقات</option>
            {WORKSPACE_STAGES.map((st) => (
              <option key={st.id} value={st.id}>
                {st.stepNum}. {st.titleAr}
              </option>
            ))}
          </select>

          <button
            type="submit"
            data-testid="workspace-add-idea-btn"
            className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-lg bg-teal-700 px-3.5 py-1.5 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
          >
            <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>إضافة بطاقة</span>
          </button>
        </div>
      </form>

      {formError && (
        <p
          role="alert"
          data-testid="workspace-add-idea-error"
          className="mt-1.5 text-xs font-bold text-rose-700 dark:text-rose-300"
        >
          {formError}
        </p>
      )}

      {/* Extracted Methodology Cards Pool (Droppable Tray) */}
      <div
        ref={setTrayRef}
        data-testid="workspace-extracted-tray"
        data-drop-over={isTrayOver ? 'true' : 'false'}
        className={`mt-3 rounded-xl border p-3 transition-colors ${
          isTrayOver
            ? 'border-teal-500 bg-teal-50/70 dark:border-teal-400 dark:bg-teal-950/30'
            : 'border-stone-200/85 bg-[#FAFAF9] dark:border-slate-800 dark:bg-slate-950/45'
        }`}
      >
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Sparkles
              className="h-3.5 w-3.5 shrink-0 text-teal-700 dark:text-teal-400"
              aria-hidden="true"
            />
            <h3 className="text-xs font-extrabold text-stone-900 dark:text-slate-100">
              حافظة البطاقات المنهجية المستخرجة من النصوص
            </h3>
          </div>
          <span className="text-[11px] font-bold text-stone-500 tabular-nums dark:text-slate-400">
            {trayCards.length} جاهزة للسحب والتنظيم
          </span>
        </div>

        {trayCards.length === 0 ? (
          <p className="text-xs leading-relaxed text-stone-500 dark:text-slate-400">
            {stats.organizedCount > 0
              ? 'تم تنظيم جميع البطاقات المستخرجة في المراحل أدناه — يمكنك سحب أي بطاقة إلى هنا لإرجاعها للحافظة أو إضافة أفكار جديدة.'
              : 'ظلّل كلمات في «المظلّل الذكي» أعلاه (بالضغط أو باللمس الطويل) أو اضغط «تظليل ذكي تلقائي» لتظهر البطاقات المنهجية هنا فوراً وتبدأ بسحبها وإفلاتها في المراحل الثلاث.'}
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {trayCards.map((card, idx) => (
              <DraggableWorkspaceCard
                key={card.id}
                card={card}
                indexInStage={idx}
                totalInStage={trayCards.length}
                onMoveTo={handleMoveCard}
                onReorder={handleReorderCard}
                onUpdateNote={handleUpdateNote}
                onRemove={handleRemoveCard}
              />
            ))}
          </div>
        )}
      </div>

      {/* 3-Column Interactive Drag-and-Drop Analysis Board */}
      <div
        data-testid="workspace-stages-board"
        className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-3"
      >
        {WORKSPACE_STAGES.map((stage) => {
          const stageCards = workspace.cards.filter(
            (c) => c.location === stage.id,
          );
          return (
            <WorkspaceStageColumn
              key={stage.id}
              stage={stage}
              cards={stageCards}
              onMoveTo={handleMoveCard}
              onReorder={handleReorderCard}
              onUpdateNote={handleUpdateNote}
              onRemove={handleRemoveCard}
            />
          );
        })}
      </div>

      {/* Live Organized Outline Footer + Transfer to Draft */}
      {stats.organizedCount > 0 && (
        <div
          data-testid="workspace-outline-preview"
          className="mt-3 rounded-xl border border-teal-200/80 bg-teal-50/45 p-3 dark:border-teal-500/30 dark:bg-teal-950/25"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-extrabold text-teal-950 dark:text-teal-200">
              ملخص خطة التحليل المنظّمة ({stats.organizedCount} بطاقات)
            </h3>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                data-testid="workspace-copy-outline-btn"
                onClick={handleCopyOutline}
                className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs font-extrabold text-stone-800 transition-colors hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
              >
                {copiedOutline ? (
                  <>
                    <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                    <span>تم النسخ</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>نسخ الخطة</span>
                  </>
                )}
              </button>

              {onSendPlanToDraft && (
                <button
                  type="button"
                  data-testid="workspace-send-draft-btn"
                  onClick={handleSendToDraft}
                  className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-teal-700 px-3 py-1 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
                >
                  {sentToDraft ? (
                    <>
                      <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>تم الإرسال إلى المسوّدة</span>
                    </>
                  ) : (
                    <>
                      <ArrowDownToLine className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>إرسال الخطة إلى المسوّدة</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          <pre className="mt-2 max-h-40 overflow-y-auto whitespace-pre-wrap rounded-lg border border-stone-200/80 bg-white/90 p-2.5 font-sans text-xs leading-relaxed font-semibold text-stone-800 dark:border-slate-800 dark:bg-slate-900/90 dark:text-slate-200">
            {outlineText}
          </pre>
        </div>
      )}
    </section>
  );
}
