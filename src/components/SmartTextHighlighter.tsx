// src/components/SmartTextHighlighter.tsx
// Interactive BAC SVT Smart Text Highlighter ("المظلّل الذكي لنصوص تمارين البكالوريا")
// Mounted inside ManhadjiyaView:
// - Custom color markers: Red (أفعال الأداء), Yellow (المفاهيم والكلمات المفتاحية),
//   Blue (السياق العلمي والسندات), Green (القيود والشروط الحاسمة)
// - Both 1-click word highlighting and drag-select phrase highlighting
// - Instant pedagogical semantic hints for every highlighted or inspected action verb
// - Auto-syncs highlighted items to ManhadjiyaDndHub & MethodologyDraftPanel

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  BookOpenCheck,
  Check,
  Edit3,
  Hand,
  Highlighter,
  Info,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import type { ChecklistId } from '../lib/methodoEngine';
import {
  ACTION_VERB_DICTIONARY,
  BAC_HIGHLIGHTER_PASSAGES,
  SMART_HIGHLIGHT_TOOLS,
  SMART_HIGHLIGHT_TOOL_MAP,
  applySmartSpan,
  autoDetectSmartHighlights,
  getTokenHighlightCategory,
  loadSmartHighlights,
  lookupActionVerbHint,
  saveSmartHighlights,
  summarizeSmartHighlights,
  toDraggableKeywords,
  toggleTokenHighlight,
  tokenizePassageForHighlighting,
  type ActionVerbSemanticHint,
  type SmartHighlightCategory,
  type SmartHighlightSpan,
} from '../lib/smartTextHighlighterEngine';
import { usePublishManhadjiyaKeywords } from './KeywordDragDropWorkspace';
import type { DraftBucketId } from '../lib/methodologyDraftEngine';
import {
  GestureControl,
  LongPressFeedbackRing,
  type GestureTargetToken,
} from './GestureControl';
import {
  GESTURE_SENSITIVITY_PRESETS,
  computeLongPressProgress,
  getGestureSensitivityPreset,
  isGestureMoveWithinTolerance,
  resolveGestureHighlightAction,
  type GestureHighlightAction,
  type GestureSensitivityId,
} from '../lib/gestureControlEngine';
import { ManhadjiyaVisualDocumentCard } from './ManhadjiyaVisualDocumentCard';
import { getHighlighterPassageVisual } from '../lib/manhadjiyaP0Visuals';

const TOOL_STYLES: Record<
  SmartHighlightCategory,
  {
    activeBtn: string;
    idleBtn: string;
    swatch: string;
    tokenMark: string;
    tagText: string;
  }
> = {
  verb: {
    activeBtn:
      'border-rose-600 bg-rose-600 text-white shadow-2xs dark:border-rose-400 dark:bg-rose-500 dark:text-slate-950',
    idleBtn:
      'border-rose-200 bg-rose-50/75 text-rose-950 hover:bg-rose-100 dark:border-rose-500/35 dark:bg-rose-500/12 dark:text-rose-200 dark:hover:bg-rose-500/20',
    swatch: 'bg-rose-600 dark:bg-rose-400',
    tokenMark:
      'bg-rose-100/95 border-b-2 border-rose-500 py-0.5 text-rose-950 dark:bg-rose-500/28 dark:border-rose-400 dark:text-rose-100',
    tagText: 'text-rose-700 dark:text-rose-300',
  },
  concept: {
    activeBtn:
      'border-amber-500 bg-amber-400 text-stone-950 shadow-2xs dark:border-amber-400 dark:bg-amber-400 dark:text-slate-950',
    idleBtn:
      'border-amber-200 bg-amber-50/85 text-amber-950 hover:bg-amber-100 dark:border-amber-500/35 dark:bg-amber-500/12 dark:text-amber-200 dark:hover:bg-amber-500/20',
    swatch: 'bg-amber-400 dark:bg-amber-400',
    tokenMark:
      'bg-amber-100/95 border-b-2 border-amber-500 py-0.5 text-amber-950 dark:bg-amber-500/28 dark:border-amber-400 dark:text-amber-100',
    tagText: 'text-amber-800 dark:text-amber-300',
  },
  context: {
    activeBtn:
      'border-sky-600 bg-sky-600 text-white shadow-2xs dark:border-sky-400 dark:bg-sky-500 dark:text-slate-950',
    idleBtn:
      'border-sky-200 bg-sky-50/80 text-sky-950 hover:bg-sky-100 dark:border-sky-500/35 dark:bg-sky-500/12 dark:text-sky-200 dark:hover:bg-sky-500/20',
    swatch: 'bg-sky-600 dark:bg-sky-400',
    tokenMark:
      'bg-sky-100/95 border-b-2 border-sky-500 py-0.5 text-sky-950 dark:bg-sky-500/28 dark:border-sky-400 dark:text-sky-100',
    tagText: 'text-sky-800 dark:text-sky-300',
  },
  constraint: {
    activeBtn:
      'border-emerald-600 bg-emerald-600 text-white shadow-2xs dark:border-emerald-400 dark:bg-emerald-500 dark:text-slate-950',
    idleBtn:
      'border-emerald-200 bg-emerald-50/80 text-emerald-950 hover:bg-emerald-100 dark:border-emerald-500/35 dark:bg-emerald-500/12 dark:text-emerald-200 dark:hover:bg-emerald-500/20',
    swatch: 'bg-emerald-600 dark:bg-emerald-400',
    tokenMark:
      'bg-emerald-100/95 border-b-2 border-emerald-500 py-0.5 text-emerald-950 dark:bg-emerald-500/28 dark:border-emerald-400 dark:text-emerald-100',
    tagText: 'text-emerald-800 dark:text-emerald-300',
  },
};

function resolveDragSelectionOffsets(
  container: HTMLElement,
  range: Range,
): { start: number; end: number } | null {
  const nodes = container.querySelectorAll<HTMLElement>('[data-smart-token="true"]');
  let start: number | null = null;
  let end: number | null = null;

  for (const el of Array.from(nodes)) {
    const tStart = Number(el.dataset.tokenStart ?? 'NaN');
    const tEnd = Number(el.dataset.tokenEnd ?? 'NaN');
    if (!Number.isFinite(tStart) || !Number.isFinite(tEnd)) continue;
    if (!range.intersectsNode(el)) continue;

    start = start === null ? tStart : Math.min(start, tStart);
    end = end === null ? tEnd : Math.max(end, tEnd);
  }

  if (start === null || end === null || end <= start) return null;
  return { start, end };
}

export interface SmartTextHighlighterProps {
  /** Sends all highlighted items into MethodologyDraftPanel's 4 quadrants */
  onSendHighlightsToDraft?: (
    items: { bucket: DraftBucketId; text: string }[],
  ) => void;
  /** Optional CTA inside the instant verb hint card to launch a targeted drill */
  onPracticeVerbChecklist?: (checklistId: ChecklistId) => void;
}

export function SmartTextHighlighter({
  onSendHighlightsToDraft,
  onPracticeVerbChecklist,
}: SmartTextHighlighterProps) {
  const passageContainerRef = useRef<HTMLDivElement>(null);

  const [selectedPassageId, setSelectedPassageId] = useState<string>(
    BAC_HIGHLIGHTER_PASSAGES[0].id,
  );
  const [customMode, setCustomMode] = useState(false);
  const [customText, setCustomText] = useState(
    'باستغلال الوثيقة (1)، حلّل منحنى نشاط الإنزيم بدلالة درجة pH، ثم فسّر تغيّر النشاط عند القيم المتطرفة واستنتج طبيعة التأثير.',
  );

  const [activeTool, setActiveTool] = useState<SmartHighlightCategory>('verb');
  const [sentFeedback, setSentFeedback] = useState(false);

  // Mobile-friendly Long-Press GestureControl state
  const [gestureEnabled, setGestureEnabled] = useState(true);
  const [gestureSensitivity, setGestureSensitivity] =
    useState<GestureSensitivityId>('normal');
  const [gestureTarget, setGestureTarget] = useState<GestureTargetToken | null>(null);
  const [pressFeedback, setPressFeedback] = useState<{
    x: number;
    y: number;
    progress: number;
  } | null>(null);

  const longPressTimerRef = useRef<number | null>(null);
  const longPressRafRef = useRef<number | null>(null);
  const longPressOriginRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startTime: number;
  } | null>(null);
  const suppressNextClickRef = useRef(false);

  const activeStorageKey = customMode ? 'custom_bac_passage' : selectedPassageId;
  const activePassageMeta = useMemo(
    () =>
      BAC_HIGHLIGHTER_PASSAGES.find((p) => p.id === selectedPassageId) ??
      BAC_HIGHLIGHTER_PASSAGES[0],
    [selectedPassageId],
  );
  const activeText = customMode ? customText : activePassageMeta.text;

  const [spans, setSpans] = useState<SmartHighlightSpan[]>(() =>
    loadSmartHighlights(BAC_HIGHLIGHTER_PASSAGES[0].id),
  );
  const [activeVerbHint, setActiveVerbHint] = useState<ActionVerbSemanticHint | null>(
    ACTION_VERB_DICTIONARY[0],
  );
  const [activeVerbSourceText, setActiveVerbSourceText] = useState<string | null>(null);

  const cancelLongPress = useCallback(() => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    if (longPressRafRef.current !== null) {
      window.cancelAnimationFrame(longPressRafRef.current);
      longPressRafRef.current = null;
    }
    longPressOriginRef.current = null;
    setPressFeedback(null);
  }, []);

  useEffect(() => {
    return () => {
      cancelLongPress();
    };
  }, [cancelLongPress]);

  // Reload persisted highlights when switching passages
  useEffect(() => {
    const loaded = loadSmartHighlights(activeStorageKey);
    setSpans(loaded);
    setActiveVerbSourceText(null);
    setGestureTarget(null);
    cancelLongPress();
  }, [activeStorageKey, cancelLongPress]);

  const updateSpans = useCallback(
    (next: SmartHighlightSpan[]) => {
      setSpans(next);
      saveSmartHighlights(activeStorageKey, next);
    },
    [activeStorageKey],
  );

  const tokens = useMemo(
    () => tokenizePassageForHighlighting(activeText),
    [activeText],
  );

  const summary = useMemo(
    () => summarizeSmartHighlights(activeText, spans),
    [activeText, spans],
  );

  const draggableKeywords = useMemo(
    () => toDraggableKeywords(activeText, spans, activeStorageKey),
    [activeText, spans, activeStorageKey],
  );
  usePublishManhadjiyaKeywords(`smart-highlighter:${activeStorageKey}`, draggableKeywords);

  const inspectVerbText = useCallback((rawText: string) => {
    const hint = lookupActionVerbHint(rawText);
    if (hint) {
      setActiveVerbHint(hint);
      setActiveVerbSourceText(rawText.trim());
    }
  }, []);

  const handleTokenClick = (tokenStart: number, tokenEnd: number, tokenText: string) => {
    // Ignore synthetic click fired immediately after completing a long-press gesture
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }

    // Skip click-toggle if user just completed a multi-word drag selection
    const sel = typeof window !== 'undefined' ? window.getSelection() : null;
    if (sel && !sel.isCollapsed && sel.toString().trim().length > 0) {
      return;
    }

    const currentCat = getTokenHighlightCategory(spans, tokenStart, tokenEnd);
    const next = toggleTokenHighlight(spans, tokenStart, tokenEnd, activeTool);
    updateSpans(next);

    // Trigger instant semantic hint whenever highlighting or clicking an action verb
    if (activeTool === 'verb' && currentCat !== 'verb') {
      inspectVerbText(tokenText);
    } else if (currentCat === 'verb') {
      inspectVerbText(tokenText);
    }
  };

  const handleTokenPointerDown = (
    event: React.PointerEvent<HTMLButtonElement>,
    tokenStart: number,
    tokenEnd: number,
    tokenText: string,
  ) => {
    if (!gestureEnabled) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;

    cancelLongPress();
    const preset = getGestureSensitivityPreset(gestureSensitivity);
    const anchorEl = event.currentTarget;
    const startX = event.clientX;
    const startY = event.clientY;
    const startTime = Date.now();

    longPressOriginRef.current = {
      pointerId: event.pointerId,
      startX,
      startY,
      startTime,
    };

    const tickProgress = () => {
      if (!longPressOriginRef.current) return;
      const elapsed = Date.now() - startTime;
      const progress = computeLongPressProgress(elapsed, preset.delayMs);
      if (elapsed >= 90) {
        setPressFeedback({ x: startX, y: startY, progress });
      }
      if (progress < 1) {
        longPressRafRef.current = window.requestAnimationFrame(tickProgress);
      }
    };
    longPressRafRef.current = window.requestAnimationFrame(tickProgress);

    longPressTimerRef.current = window.setTimeout(() => {
      const rect = anchorEl.getBoundingClientRect();
      cancelLongPress();
      suppressNextClickRef.current = true;
      window.setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 450);

      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate(18);
        } catch {
          // Ignore vibrate denial
        }
      }

      const currentCat = getTokenHighlightCategory(spans, tokenStart, tokenEnd);
      setGestureTarget({
        start: tokenStart,
        end: tokenEnd,
        text: tokenText,
        currentCategory: currentCat,
        anchorRect: {
          left: rect.left,
          top: rect.top,
          width: rect.width,
          height: rect.height,
        },
      });
    }, preset.delayMs);
  };

  const handleTokenPointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    const origin = longPressOriginRef.current;
    if (!origin || origin.pointerId !== event.pointerId) return;
    const preset = getGestureSensitivityPreset(gestureSensitivity);
    if (
      !isGestureMoveWithinTolerance(
        origin.startX,
        origin.startY,
        event.clientX,
        event.clientY,
        preset.tolerancePx,
      )
    ) {
      cancelLongPress();
    }
  };

  const handleGestureSelectAction = useCallback(
    (action: GestureHighlightAction) => {
      if (!gestureTarget) return;
      const next = resolveGestureHighlightAction(
        spans,
        gestureTarget.start,
        gestureTarget.end,
        action,
      );
      updateSpans(next);
      if (action !== 'erase') {
        setActiveTool(action);
        if (action === 'verb') {
          inspectVerbText(gestureTarget.text);
        }
      }
      setGestureTarget(null);
    },
    [gestureTarget, spans, updateSpans, inspectVerbText],
  );

  const handlePassageMouseUp = () => {
    const container = passageContainerRef.current;
    if (!container || typeof window === 'undefined') return;
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) return;
    const selectedText = sel.toString().trim();
    if (selectedText.length < 2) return;

    const range = sel.getRangeAt(0);
    if (!container.contains(range.commonAncestorContainer)) return;

    const offsets = resolveDragSelectionOffsets(container, range);
    if (!offsets) return;

    const next = applySmartSpan(spans, offsets.start, offsets.end, activeTool);
    updateSpans(next);
    if (activeTool === 'verb') {
      inspectVerbText(activeText.slice(offsets.start, offsets.end));
    }
    sel.removeAllRanges();
  };

  const handleAutoDetect = () => {
    const detected = autoDetectSmartHighlights(activeText);
    updateSpans(detected);
    const firstVerb = detected.find((s) => s.category === 'verb');
    if (firstVerb) {
      inspectVerbText(activeText.slice(firstVerb.start, firstVerb.end));
    }
  };

  const handleSendToDraft = () => {
    if (!onSendHighlightsToDraft || summary.total === 0) return;
    const payload = summary.items.map((item) => ({
      bucket: SMART_HIGHLIGHT_TOOL_MAP[item.category].draftBucket,
      text: item.text,
    }));
    onSendHighlightsToDraft(payload);
    setSentFeedback(true);
    window.setTimeout(() => setSentFeedback(false), 1800);
  };

  return (
    <section
      data-testid="smart-text-highlighter"
      data-night-owl-card="true"
      data-no-swipe="true"
      aria-label="المظلّل الذكي لنصوص تمارين البكالوريا"
      className="min-w-0 max-w-full overflow-hidden rounded-2xl border border-stone-200 bg-white p-3.5 shadow-2xs sm:p-4 dark:border-slate-800 dark:bg-slate-900"
    >
      {/* Top Header */}
      <div className="flex flex-wrap items-start justify-between gap-2.5 border-b border-stone-200/80 pb-3 dark:border-slate-800">
        <div className="flex min-w-0 items-start gap-2">
          <Highlighter
            className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400"
            aria-hidden="true"
          />
          <div className="min-w-0">
            <h2 className="text-sm font-extrabold text-stone-950 dark:text-white">
              المظلّل الذكي لنصوص تمارين البكالوريا
            </h2>
            <p className="mt-0.5 text-[11px] font-medium text-stone-500 dark:text-slate-400">
              اختر لون القلم ثم اضغط على أي كلمة، أو استخدم <strong className="text-teal-800 dark:text-teal-300">اللمس الطويل</strong> على أي كلمة لفتح لوحة الألوان فوراً على الهاتف.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            data-testid="smart-highlighter-autoscan-btn"
            onClick={handleAutoDetect}
            className="inline-flex min-h-[32px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border border-teal-300 bg-teal-50 px-2.5 py-1 text-[11px] font-extrabold text-teal-950 transition-colors hover:bg-teal-100 dark:border-teal-500/40 dark:bg-teal-500/15 dark:text-teal-200 dark:hover:bg-teal-500/25"
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>تظليل ذكي تلقائي</span>
          </button>

          <button
            type="button"
            data-testid="smart-highlighter-custom-toggle"
            aria-pressed={customMode}
            onClick={() => setCustomMode((v) => !v)}
            className={`inline-flex min-h-[32px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
              customMode
                ? 'border-stone-900 bg-stone-900 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <Edit3 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{customMode ? 'العودة لتمارين الباك' : 'نص تمرينك الخاص'}</span>
          </button>

          {summary.total > 0 && (
            <button
              type="button"
              data-testid="smart-highlighter-clear-btn"
              onClick={() => updateSpans([])}
              className="inline-flex min-h-[32px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-bold text-stone-600 transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-rose-500/40 dark:hover:text-rose-300"
            >
              <RotateCcw className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>مسح ({summary.total})</span>
            </button>
          )}
        </div>
      </div>

      {/* 4-Color Interactive Highlighter Palette Bar */}
      <div
        role="group"
        aria-label="أقلام التظليل الملونة"
        className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-4"
      >
        {SMART_HIGHLIGHT_TOOLS.map((tool) => {
          const isActive = activeTool === tool.id;
          const style = TOOL_STYLES[tool.id];
          const count = summary.countsByCategory[tool.id];

          return (
            <button
              key={tool.id}
              type="button"
              data-testid={`smart-tool-${tool.id}`}
              aria-pressed={isActive}
              onClick={() => setActiveTool(tool.id)}
              title={tool.descriptionAr}
              className={`flex min-h-[40px] cursor-pointer items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-right transition-colors ${
                isActive ? style.activeBtn : style.idleBtn
              }`}
            >
              <span className="flex min-w-0 items-center gap-1.5">
                <span
                  className={`h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-black/15 ${
                    isActive ? 'bg-current' : style.swatch
                  }`}
                  aria-hidden="true"
                />
                <span className="truncate text-xs font-extrabold">
                  <span className="hidden sm:inline">{tool.colorNameAr}: </span>
                  {tool.shortAr}
                </span>
              </span>
              <span
                data-testid={`smart-tool-count-${tool.id}`}
                className="shrink-0 text-xs font-black tabular-nums opacity-85"
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* GestureControl Mobile Long-Press Control Strip */}
      <div
        data-testid="gesture-control-bar"
        className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200/80 bg-stone-50/75 px-3 py-2 dark:border-slate-800 dark:bg-slate-950/60"
      >
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            data-testid="gesture-control-toggle-btn"
            aria-pressed={gestureEnabled}
            onClick={() => {
              setGestureEnabled((v) => !v);
              setGestureTarget(null);
              cancelLongPress();
            }}
            className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
              gestureEnabled
                ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
            }`}
          >
            <Hand className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {gestureEnabled ? 'اللمس الطويل مفعّل' : 'تفعيل اللمس الطويل'}
            </span>
          </button>

          <span className="text-[11px] font-semibold text-stone-600 dark:text-slate-300">
            اضغط مطوّلاً على أي كلمة في النص لتفعيل خيارات التظليل الملونة
          </span>
        </div>

        {gestureEnabled && (
          <div
            role="group"
            aria-label="حساسية اللمس الطويل"
            className="flex flex-wrap items-center gap-1"
          >
            {GESTURE_SENSITIVITY_PRESETS.map((preset) => {
              const active = gestureSensitivity === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  data-testid={`gesture-sensitivity-${preset.id}`}
                  aria-pressed={active}
                  onClick={() => setGestureSensitivity(preset.id)}
                  className={`min-h-[30px] cursor-pointer whitespace-nowrap rounded-md border px-2 py-0.5 text-[10px] font-extrabold transition-colors ${
                    active
                      ? 'border-stone-900 bg-stone-900 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                      : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                  }`}
                >
                  {preset.labelAr}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Two-Zone Sandbox: Passage Canvas (7 cols) + Instant Verb Semantics Panel (5 cols) */}
      <div className="mt-3 grid grid-cols-1 items-start gap-3 lg:grid-cols-12">
        {/* Left/Right Primary Passage Stage */}
        <div className="min-w-0 space-y-2.5 lg:col-span-7">
          {!customMode ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {BAC_HIGHLIGHTER_PASSAGES.map((passage) => {
                const active = passage.id === selectedPassageId;
                return (
                  <button
                    key={passage.id}
                    type="button"
                    data-testid={`smart-passage-btn-${passage.id}`}
                    aria-pressed={active}
                    onClick={() => setSelectedPassageId(passage.id)}
                    className={`min-h-[30px] max-w-full cursor-pointer whitespace-normal rounded-lg border px-2.5 py-1 text-right text-[11px] leading-snug font-extrabold transition-colors ${
                      active
                        ? 'border-stone-900 bg-stone-900 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                        : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {passage.titleAr}
                  </button>
                );
              })}
            </div>
          ) : (
            <div>
              <label
                htmlFor="smart-highlighter-custom-input"
                className="mb-1 block text-xs font-extrabold text-stone-700 dark:text-slate-200"
              >
                الصق نص تمرين البكالوريا الذي تريد تفكيكه وتظليله:
              </label>
              <textarea
                id="smart-highlighter-custom-input"
                data-testid="smart-highlighter-custom-textarea"
                rows={3}
                value={customText}
                onChange={(e) => {
                  setCustomText(e.target.value);
                  updateSpans([]);
                }}
                placeholder="اكتب أو الصق نص التمرين هنا..."
                className="w-full rounded-xl border border-stone-300 bg-stone-50 p-2.5 text-xs leading-relaxed font-medium text-stone-900 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          )}

          {/* Exercise Metadata Line (Clean unboxed typography) */}
          {!customMode && (
            <p className="text-[11px] font-bold text-stone-500 dark:text-slate-400">
              <span>{activePassageMeta.unitAr}</span>
              <span className="mx-1.5" aria-hidden="true">
                ·
              </span>
              <span>{activePassageMeta.yearTagAr}</span>
              <span className="mx-1.5" aria-hidden="true">
                ·
              </span>
              <span className={TOOL_STYLES[activeTool].tagText}>
                القلم النشط: {SMART_HIGHLIGHT_TOOL_MAP[activeTool].labelAr}
              </span>
            </p>
          )}

          {/* Interactive Tokenized Highlightable BAC Passage */}
          <div
            ref={passageContainerRef}
            data-testid="smart-highlighter-passage"
            onMouseUp={handlePassageMouseUp}
            className="select-text rounded-xl border border-stone-200/90 bg-[#FAFAF9] p-3.5 text-sm leading-[2.35] font-semibold text-stone-900 sm:p-4 sm:text-[15px] dark:border-slate-800 dark:bg-slate-950/75 dark:text-slate-100"
          >
            {tokens.map((token, idx) => {
              const cat = getTokenHighlightCategory(spans, token.start, token.end);
              const prevToken = idx > 0 ? tokens[idx - 1] : null;
              const nextToken = idx < tokens.length - 1 ? tokens[idx + 1] : null;
              const prevCat = prevToken
                ? getTokenHighlightCategory(spans, prevToken.start, prevToken.end)
                : null;
              const nextCat = nextToken
                ? getTokenHighlightCategory(spans, nextToken.start, nextToken.end)
                : null;
              const isSpanStart = cat !== null && prevCat !== cat;
              const isSpanEnd = cat !== null && nextCat !== cat;
              const edgeClasses = cat
                ? `${isSpanStart ? 'rounded-r-[5px] pr-1' : ''} ${
                    isSpanEnd ? 'rounded-l-[5px] pl-1' : ''
                  }`
                : '';

              if (!token.isWord) {
                if (cat) {
                  return (
                    <span
                      key={token.index}
                      data-smart-token="true"
                      data-token-start={token.start}
                      data-token-end={token.end}
                      className={`${TOOL_STYLES[cat].tokenMark} ${edgeClasses}`}
                    >
                      {token.text}
                    </span>
                  );
                }
                return (
                  <span
                    key={token.index}
                    data-smart-token="true"
                    data-token-start={token.start}
                    data-token-end={token.end}
                  >
                    {token.text}
                  </span>
                );
              }

              const meta = cat ? SMART_HIGHLIGHT_TOOL_MAP[cat] : null;
              return (
                <button
                  key={token.index}
                  type="button"
                  data-smart-token="true"
                  data-token-start={token.start}
                  data-token-end={token.end}
                  data-highlight-category={cat ?? ''}
                  onClick={() => handleTokenClick(token.start, token.end, token.text)}
                  onPointerDown={(e) =>
                    handleTokenPointerDown(e, token.start, token.end, token.text)
                  }
                  onPointerMove={handleTokenPointerMove}
                  onPointerUp={cancelLongPress}
                  onPointerCancel={cancelLongPress}
                  onContextMenu={(e) => {
                    if (gestureEnabled) {
                      e.preventDefault();
                      const rect = e.currentTarget.getBoundingClientRect();
                      setGestureTarget({
                        start: token.start,
                        end: token.end,
                        text: token.text,
                        currentCategory: cat,
                        anchorRect: {
                          left: rect.left,
                          top: rect.top,
                          width: rect.width,
                          height: rect.height,
                        },
                      });
                    }
                  }}
                  onMouseEnter={() => {
                    if (cat === 'verb') inspectVerbText(token.text);
                  }}
                  onFocus={() => {
                    if (cat === 'verb') inspectVerbText(token.text);
                  }}
                  title={
                    meta
                      ? `${meta.labelAr} (${meta.colorNameAr}) — اضغط للتبديل أو المس مطوّلاً لتغيير اللون`
                      : `اضغط لتظليل «${token.text}» أو المس مطوّلاً لاختيار اللون`
                  }
                  className={`inline cursor-pointer align-baseline font-semibold transition-colors select-none sm:select-text focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-600 ${
                    cat
                      ? `${TOOL_STYLES[cat].tokenMark} ${edgeClasses} border-x-0 border-t-0 font-extrabold`
                      : 'rounded border-0 px-0.5 hover:bg-stone-200/75 dark:hover:bg-slate-800'
                  }`}
                >
                  {isSpanStart && meta && (
                    <span
                      aria-hidden="true"
                      className="ml-0.5 text-[9px] font-black opacity-75"
                    >
                      {meta.symbol}
                    </span>
                  )}
                  {token.text}
                </button>
              );
            })}
          </div>

          {/* Accompanying Scientific Curve & Zoomable Official Plate */}
          <ManhadjiyaVisualDocumentCard
            bundle={getHighlighterPassageVisual(selectedPassageId, customMode)}
            compact
            testId="smart-highlighter-visual-doc"
          />

          {/* Extracted Summary Strip & Direct Transfer to MethodologyDraftPanel */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-bold text-stone-600 tabular-nums dark:text-slate-300">
              <span>إجمالي المظلّلات: {summary.total}</span>
              <span aria-hidden="true">·</span>
              <span className="text-rose-700 dark:text-rose-300">
                أفعال {summary.countsByCategory.verb}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-amber-800 dark:text-amber-300">
                مفاهيم {summary.countsByCategory.concept}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-sky-800 dark:text-sky-300">
                سياق {summary.countsByCategory.context}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-800 dark:text-emerald-300">
                قيود {summary.countsByCategory.constraint}
              </span>
            </div>

            {onSendHighlightsToDraft && (
              <button
                type="button"
                data-testid="smart-highlighter-send-draft-btn"
                disabled={summary.total === 0}
                onClick={handleSendToDraft}
                className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-45 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
              >
                {sentFeedback ? (
                  <>
                    <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>تم الإرسال إلى المسوّدة</span>
                  </>
                ) : (
                  <>
                    <ArrowDownToLine className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>إرسال المظلّلات إلى المسوّدة</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Instant Pedagogical Action-Verb Semantics Panel */}
        <aside
          data-testid="smart-verb-hint-card"
          aria-label="تلميحات فورية حول دلالة أفعال الأداء"
          className="flex min-w-0 flex-col space-y-3 rounded-xl border border-stone-200/90 bg-stone-50/80 p-3.5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-950/65"
        >
          <div className="flex items-center justify-between gap-2 border-b border-stone-200/80 pb-2 dark:border-slate-800">
            <div className="flex items-center gap-1.5">
              <Info
                className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400"
                aria-hidden="true"
              />
              <h3 className="text-xs font-extrabold text-stone-950 dark:text-white">
                تلميح فوري لدلالة الفعل الأدائي
              </h3>
            </div>
            {activeVerbSourceText && (
              <span className="truncate text-[11px] font-extrabold text-rose-700 dark:text-rose-300">
                من النص: «{activeVerbSourceText}»
              </span>
            )}
          </div>

          {/* Quick Action-Verb Reference Selector */}
          <div className="flex flex-wrap gap-1" role="group" aria-label="اختر فعلاً أدائياً لعرض دلالته">
            {ACTION_VERB_DICTIONARY.slice(0, 8).map((entry) => {
              const selected = activeVerbHint?.id === entry.id;
              return (
                <button
                  key={entry.id}
                  type="button"
                  data-testid={`smart-verb-ref-${entry.id}`}
                  aria-pressed={selected}
                  onClick={() => {
                    setActiveVerbHint(entry);
                    setActiveVerbSourceText(null);
                  }}
                  className={`min-h-[28px] cursor-pointer whitespace-nowrap rounded-md border px-2 py-0.5 text-[11px] font-extrabold transition-colors ${
                    selected
                      ? 'border-rose-600 bg-rose-600 text-white dark:border-rose-400 dark:bg-rose-500 dark:text-slate-950'
                      : 'border-stone-200 bg-white text-stone-700 hover:border-rose-300 hover:text-rose-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-rose-400'
                  }`}
                >
                  {entry.canonicalVerbAr}
                </button>
              );
            })}
          </div>

          {activeVerbHint && (
            <div className="space-y-2.5" data-testid="smart-verb-hint-details">
              <div>
                <p className="text-sm font-extrabold text-stone-950 dark:text-white">
                  الفعل: «{activeVerbHint.canonicalVerbAr}»
                </p>
                <p className="text-[11px] font-bold text-rose-700 dark:text-rose-300">
                  {activeVerbHint.verbTypeAr}
                </p>
              </div>

              <p className="text-xs leading-relaxed font-medium text-stone-700 dark:text-slate-200">
                {activeVerbHint.meaningAr}
              </p>

              <div className="rounded-lg border border-stone-200/80 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-900">
                <p className="mb-1.5 flex items-center gap-1 text-[11px] font-extrabold text-teal-800 dark:text-teal-300">
                  <BookOpenCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>الخطوات الإجبارية في ورقة البكالوريا:</span>
                </p>
                <ol className="space-y-1 text-[11px] leading-relaxed font-semibold text-stone-700 dark:text-slate-200">
                  {activeVerbHint.requiredStepsAr.map((step, idx) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <span className="font-black text-teal-700 tabular-nums dark:text-teal-400">
                        {idx + 1}.
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="rounded-lg border border-rose-200/90 bg-rose-50/75 p-2.5 dark:border-rose-500/35 dark:bg-rose-950/25">
                <p className="flex items-center gap-1 text-[11px] font-extrabold text-rose-900 dark:text-rose-200">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>فخ قاتل يجب تجنّبه:</span>
                </p>
                <p className="mt-0.5 text-[11px] leading-relaxed font-semibold text-rose-900/90 dark:text-rose-100">
                  {activeVerbHint.fatalTrapAr}
                </p>
              </div>

              {onPracticeVerbChecklist && (
                <button
                  type="button"
                  data-testid="smart-verb-practice-btn"
                  onClick={() => onPracticeVerbChecklist(activeVerbHint.checklistId)}
                  className="inline-flex min-h-[36px] w-full cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-teal-300 bg-white px-3 py-1.5 text-xs font-extrabold text-teal-900 transition-colors hover:bg-teal-50 dark:border-teal-500/40 dark:bg-slate-900 dark:text-teal-200 dark:hover:bg-teal-500/15"
                >
                  <Play className="h-3.5 w-3.5 shrink-0 fill-current" aria-hidden="true" />
                  <span>تدرّب الآن على بطاقة «{activeVerbHint.canonicalVerbAr}»</span>
                </button>
              )}
            </div>
          )}
        </aside>
      </div>

      {/* Long-Press Visual Hold Progress Ring */}
      {pressFeedback && (
        <LongPressFeedbackRing
          x={pressFeedback.x}
          y={pressFeedback.y}
          progress={pressFeedback.progress}
        />
      )}

      {/* Floating GestureControl Color Highlighting Palette */}
      <GestureControl
        target={gestureTarget}
        onSelectAction={handleGestureSelectAction}
        onClose={() => setGestureTarget(null)}
      />
    </section>
  );
}
