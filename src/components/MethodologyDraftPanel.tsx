// src/components/MethodologyDraftPanel.tsx
// Structured 4-quadrant analysis draft organizer for ManhadjiyaView:
// - 4 @dnd-kit/core droppable & editable quadrants (أفعال، معطيات، سندات، قيود)
// - Per-dropped-item document reference tagger (شكل 1، جدول 2...) + visual side summary panel
// - Interactive SVG Connectors tool (أداة التوصيل المنطقي) linking extracted المعطيات to الاستنتاج النهائي
// - Export as PNG Summary Card via html2canvas (الأفعال، المعطيات، الاستنتاج)
// - InstructionsGuide explaining action verbs vs scientific resources
// - Persistent WCAG AAA High Contrast Mode for long-paragraph readability

import { useMemo, useRef, useState } from 'react';
import { useDroppable } from '@dnd-kit/core';
import html2canvas from 'html2canvas';
import { useModalEscape } from '../hooks/useModalEscape';
import {
  ArrowUpLeft,
  Award,
  BookOpen,
  Camera,
  Check,
  ChevronDown,
  Contrast,
  Copy,
  Eraser,
  ImageDown,
  LayoutGrid,
  Loader2,
  Sparkles,
  Trash2,
  Wand2,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  DRAFT_BUCKETS,
  addCapturedDocumentPhoto,
  appendKeywordToDraftBucket,
  assignDocumentToEntry,
  buildSummaryCardData,
  composeOrganizedAnalysisDraft,
  countDraftEntries,
  createEmptyMethodologyDraft,
  extractBucketEntries,
  loadMethodologyHighContrast,
  removeCapturedDocumentPhoto,
  saveMethodologyHighContrast,
  updateDraftBucketText,
  type CapturedDocumentPhoto,
  type DraftBucketId,
  type DraftBucketMeta,
  type MethodologyDraftState,
} from '../lib/methodologyDraftEngine';
import type { DraggableKeywordItem } from '../lib/textSelectionHighlights';
import {
  DraggableKeywordChip,
  useManhadjiyaDndHub,
} from './KeywordDragDropWorkspace';
import { KEYWORD_GLOW_CLASS, KeywordTypeIcon } from './KeywordTypeIcon';
import {
  DocumentSummarySidebar,
  DroppedItemDocumentTagger,
} from './MethodologyDocumentSummary';
import { MethodologyConnectorsBoard } from './MethodologyConnectorsBoard';
import { InstructionsGuide } from './InstructionsGuide';
import {
  MethodologyExportPreviewModal,
  MethodologySummaryExportCard,
} from './MethodologySummaryExportModal';
import { TakePhotoModal } from './TakePhotoModal';
import { IdealAnswerPanel } from './IdealAnswerPanel';

const BUCKET_VISUALS: Record<
  DraftBucketMeta['id'],
  {
    cardIdle: string;
    cardOver: string;
    headerText: string;
    badgeBg: string;
    textareaFocus: string;
    dropBanner: string;
  }
> = {
  verb: {
    cardIdle:
      'border-rose-200/80 bg-rose-50/35 dark:border-rose-500/30 dark:bg-rose-500/8',
    cardOver:
      'border-rose-500 bg-rose-50/90 ring-2 ring-rose-500/40 dark:border-rose-400 dark:bg-rose-500/20 dark:ring-rose-400/40',
    headerText: 'text-rose-900 dark:text-rose-200',
    badgeBg: 'text-rose-700 dark:text-rose-300',
    textareaFocus: 'focus:border-rose-500 dark:focus:border-rose-400',
    dropBanner:
      'bg-rose-100/90 text-rose-900 dark:bg-rose-500/25 dark:text-rose-100',
  },
  data: {
    cardIdle:
      'border-sky-200/80 bg-sky-50/35 dark:border-sky-500/30 dark:bg-sky-500/8',
    cardOver:
      'border-sky-500 bg-sky-50/90 ring-2 ring-sky-500/40 dark:border-sky-400 dark:bg-sky-500/20 dark:ring-sky-400/40',
    headerText: 'text-sky-900 dark:text-sky-200',
    badgeBg: 'text-sky-700 dark:text-sky-300',
    textareaFocus: 'focus:border-sky-500 dark:focus:border-sky-400',
    dropBanner:
      'bg-sky-100/90 text-sky-900 dark:bg-sky-500/25 dark:text-sky-100',
  },
  subject: {
    cardIdle:
      'border-amber-200/80 bg-amber-50/35 dark:border-amber-500/30 dark:bg-amber-500/8',
    cardOver:
      'border-amber-500 bg-amber-50/90 ring-2 ring-amber-500/40 dark:border-amber-400 dark:bg-amber-500/20 dark:ring-amber-400/40',
    headerText: 'text-amber-900 dark:text-amber-200',
    badgeBg: 'text-amber-700 dark:text-amber-300',
    textareaFocus: 'focus:border-amber-500 dark:focus:border-amber-400',
    dropBanner:
      'bg-amber-100/90 text-amber-900 dark:bg-amber-500/25 dark:text-amber-100',
  },
  constraint: {
    cardIdle:
      'border-emerald-200/80 bg-emerald-50/35 dark:border-emerald-500/30 dark:bg-emerald-500/8',
    cardOver:
      'border-emerald-500 bg-emerald-50/90 ring-2 ring-emerald-500/40 dark:border-emerald-400 dark:bg-emerald-500/20 dark:ring-emerald-400/40',
    headerText: 'text-emerald-900 dark:text-emerald-200',
    badgeBg: 'text-emerald-700 dark:text-emerald-300',
    textareaFocus: 'focus:border-emerald-500 dark:focus:border-emerald-400',
    dropBanner:
      'bg-emerald-100/90 text-emerald-900 dark:bg-emerald-500/25 dark:text-emerald-100',
  },
};

function DraftQuadrantBox({
  bucket,
  value,
  entryCount,
  draft,
  activeFilterDoc,
  highContrast,
  onChange,
  onClear,
  onAssignDocument,
}: {
  bucket: DraftBucketMeta;
  value: string;
  entryCount: number;
  draft: MethodologyDraftState;
  activeFilterDoc: string | null;
  highContrast: boolean;
  onChange: (next: string) => void;
  onClear: () => void;
  onAssignDocument: (bucket: DraftBucketId, entryText: string, docLabel: string | null) => void;
}) {
  const { isOver, setNodeRef, active } = useDroppable({
    id: bucket.droppableId,
  });
  const style = BUCKET_VISUALS[bucket.id];
  const isDragging = Boolean(active);
  const entries = useMemo(() => extractBucketEntries(value), [value]);

  const cardSurfaceCls = highContrast
    ? isOver
      ? 'border-2 border-black bg-white ring-4 ring-black/25 dark:border-white dark:bg-black dark:ring-white/30'
      : isDragging
        ? 'border-2 border-dashed border-black bg-white dark:border-white dark:bg-black'
        : 'border-2 border-black bg-white dark:border-white dark:bg-black'
    : isOver
      ? `border ${style.cardOver} ${KEYWORD_GLOW_CLASS[bucket.id]}`
      : isDragging
        ? `border ${style.cardIdle} border-dashed`
        : `border ${style.cardIdle}`;

  return (
    <div
      ref={setNodeRef}
      data-testid={`methodology-draft-bucket-${bucket.id}`}
      data-drop-over={isOver ? 'true' : 'false'}
      data-no-swipe="true"
      className={`flex min-w-0 flex-col rounded-xl p-2.5 transition-all duration-150 ${cardSurfaceCls}`}
    >
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <KeywordTypeIcon type={bucket.id} className="h-3.5 w-3.5" />
          <label
            htmlFor={`methodology-draft-input-${bucket.id}`}
            className={`font-extrabold ${
              highContrast
                ? 'text-sm text-black dark:text-white'
                : `text-xs ${style.headerText}`
            }`}
          >
            {bucket.titleAr}
          </label>
          <span
            className={`hidden truncate xl:inline ${
              highContrast
                ? 'text-xs font-bold text-black dark:text-white'
                : 'text-[10px] font-semibold text-stone-500 dark:text-slate-400'
            }`}
          >
            · {bucket.subtitleAr}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 text-[11px] font-bold tabular-nums">
          <span
            className={
              highContrast
                ? 'text-xs font-black text-black dark:text-white'
                : style.badgeBg
            }
          >
            {entryCount}
          </span>
          {value.trim().length > 0 && (
            <button
              type="button"
              data-testid={`methodology-draft-clear-${bucket.id}`}
              aria-label={`مسح خانة ${bucket.titleAr}`}
              title={`مسح خانة ${bucket.titleAr}`}
              onClick={onClear}
              className={`inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-md transition-colors ${
                highContrast
                  ? 'border border-black bg-white text-black hover:bg-black hover:text-white dark:border-white dark:bg-black dark:text-white dark:hover:bg-white dark:hover:text-black'
                  : 'text-stone-400 hover:bg-white hover:text-rose-600 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-rose-400'
              }`}
            >
              <Eraser className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <textarea
        id={`methodology-draft-input-${bucket.id}`}
        data-testid={`methodology-draft-textarea-${bucket.id}`}
        data-no-swipe="true"
        spellCheck={false}
        rows={highContrast ? 3 : 2}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={bucket.placeholderAr}
        className={`w-full resize-y rounded-lg p-2 focus:outline-none ${
          highContrast
            ? 'border-2 border-black bg-white text-sm leading-[1.9] font-bold text-black placeholder:text-neutral-700 focus:ring-2 focus:ring-black dark:border-white dark:bg-black dark:text-white dark:placeholder:text-neutral-300 dark:focus:ring-white'
            : `border border-stone-200/90 bg-white/95 text-xs leading-relaxed font-medium text-stone-900 placeholder:text-stone-400 focus:bg-white dark:border-slate-700/80 dark:bg-slate-950/90 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-950 ${style.textareaFocus}`
        }`}
      />

      {/* Per-Dropped-Item Document Reference Selector (شكل 1، جدول 2...) */}
      <DroppedItemDocumentTagger
        bucket={bucket.id}
        entries={entries}
        draft={draft}
        activeFilterDoc={activeFilterDoc}
        onAssignDocument={onAssignDocument}
        highContrast={highContrast}
      />

      {(isDragging || isOver) && (
        <div
          aria-live="polite"
          className={`pointer-events-none mt-1.5 flex items-center justify-center gap-1 rounded-lg px-2 py-1 text-[11px] font-extrabold ${
            highContrast
              ? 'bg-black text-white dark:bg-white dark:text-black'
              : style.dropBanner
          }`}
        >
          <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>أفلت الكلمة هنا في خانة «{bucket.titleAr}»</span>
        </div>
      )}
    </div>
  );
}

export interface MethodologyDraftPanelProps {
  draft: MethodologyDraftState;
  onChangeDraft: (next: MethodologyDraftState) => void;
  /** Optional extra keywords in addition to those published via ManhadjiyaDndHub */
  selectedKeywords?: readonly DraggableKeywordItem[];
  /** Optional handler to push the composed 4-part analysis straight into the active exercise's answer field */
  onComposeToAnalysis?: (composedText: string) => void;
  composeLabelAr?: string;
  /** Optional active BAC exercise preset ID so IdealAnswerPanel opens synced to the current exercise */
  activePresetId?: string;
  /** Optional active written evaluation answer to include in IdealAnswerPanel's contrast diff */
  studentAnswerText?: string;
  defaultCollapsed?: boolean;
}

export function MethodologyDraftPanel({
  draft,
  onChangeDraft,
  selectedKeywords,
  onComposeToAnalysis,
  composeLabelAr = 'إدراج المسوّدة في حقل الإجابة',
  activePresetId,
  studentAnswerText = '',
  defaultCollapsed = false,
}: MethodologyDraftPanelProps) {
  const hub = useManhadjiyaDndHub();
  const exportCardRef = useRef<HTMLDivElement>(null);

  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const [copiedFeedback, setCopiedFeedback] = useState(false);
  const [activeFilterDoc, setActiveFilterDoc] = useState<string | null>(null);
  const [showInstructionsGuide, setShowInstructionsGuide] = useState(false);
  const [showIdealAnswer, setShowIdealAnswer] = useState(false);
  const [showTakePhotoModal, setShowTakePhotoModal] = useState(false);
  const [lightboxPhoto, setLightboxPhoto] = useState<CapturedDocumentPhoto | null>(null);
  const lightboxRef = useRef<HTMLDivElement>(null);
  useModalEscape(lightboxPhoto !== null, () => setLightboxPhoto(null), lightboxRef);
  const [highContrast, setHighContrast] = useState<boolean>(() =>
    loadMethodologyHighContrast(),
  );
  const [isExportingImage, setIsExportingImage] = useState(false);
  const [exportPreviewUrl, setExportPreviewUrl] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const availableKeywords = useMemo<DraggableKeywordItem[]>(() => {
    const merged = [
      ...(selectedKeywords ?? []),
      ...(hub?.sharedKeywords ?? []),
    ];
    const seen = new Set<string>();
    const unique: DraggableKeywordItem[] = [];
    for (const item of merged) {
      const key = `${item.type}:${item.text}`;
      if (seen.has(key)) continue;
      seen.add(key);
      unique.push(item);
    }
    return unique;
  }, [selectedKeywords, hub?.sharedKeywords]);

  const counts = useMemo(() => countDraftEntries(draft), [draft]);
  const composedText = useMemo(() => composeOrganizedAnalysisDraft(draft), [draft]);
  const summaryCardData = useMemo(() => buildSummaryCardData(draft), [draft]);

  const handleToggleHighContrast = () => {
    setHighContrast((prev) => {
      const next = !prev;
      saveMethodologyHighContrast(next);
      return next;
    });
  };

  const handleQuickAssign = (item: DraggableKeywordItem) => {
    onChangeDraft(appendKeywordToDraftBucket(draft, item.type, item.text, activeFilterDoc));
  };

  const handleAutoOrganizeAll = () => {
    let next = draft;
    for (const item of availableKeywords) {
      next = appendKeywordToDraftBucket(next, item.type, item.text, activeFilterDoc);
    }
    onChangeDraft(next);
  };

  const handleAssignDocument = (
    bucket: DraftBucketId,
    entryText: string,
    docLabel: string | null,
  ) => {
    onChangeDraft(assignDocumentToEntry(draft, bucket, entryText, docLabel));
  };

  const handleAddCustomDocument = (docLabel: string) => {
    const clean = docLabel.trim();
    if (!clean) return;
    if (draft.customDocuments.includes(clean)) return;
    onChangeDraft({
      ...draft,
      customDocuments: [...draft.customDocuments, clean],
    });
  };

  const handleConfirmCapturedPhoto = (result: {
    labelAr: string;
    noteAr: string;
    dataUrl: string;
    source: 'camera' | 'upload';
  }) => {
    const nextDraft = addCapturedDocumentPhoto(draft, result);
    onChangeDraft(nextDraft);
    setShowTakePhotoModal(false);
    if (collapsed) setCollapsed(false);
  };

  const handleRemoveCapturedPhoto = (photoId: string) => {
    onChangeDraft(removeCapturedDocumentPhoto(draft, photoId));
    if (lightboxPhoto?.id === photoId) {
      setLightboxPhoto(null);
    }
  };

  const handleAddMissingEntitiesToDraft = (missingEntities: string[]) => {
    let next = draft;
    for (const entity of missingEntities) {
      next = appendKeywordToDraftBucket(next, 'data', entity, activeFilterDoc);
    }
    onChangeDraft(next);
  };

  const handleCopyComposed = async () => {
    if (!composedText) return;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(composedText);
      }
      setCopiedFeedback(true);
      window.setTimeout(() => setCopiedFeedback(false), 1800);
    } catch {
      // Ignore clipboard permission denials in restricted iframes
    }
  };

  const triggerPngDownload = (dataUrl: string) => {
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = 'kunz-methodology-summary.png';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportAsImage = async () => {
    const cardEl = exportCardRef.current;
    if (!cardEl || isExportingImage) return;

    setExportError(null);
    setIsExportingImage(true);
    try {
      const canvas = await html2canvas(cardEl, {
        scale: 2,
        useCORS: true,
        backgroundColor: highContrast ? '#ffffff' : '#f8fafc',
        logging: false,
        onclone: (clonedDoc, clonedEl) => {
          // Strip app/Tailwind v4 stylesheets (which contain oklch() colors unsupported by html2canvas)
          // while preserving external font links so Arabic web fonts remain crisp.
          const styleNodes = clonedDoc.querySelectorAll('style, link[rel="stylesheet"]');
          styleNodes.forEach((node) => {
            if (
              node.tagName === 'LINK' &&
              (node.getAttribute('href') ?? '').includes('fonts.googleapis.com')
            ) {
              return;
            }
            node.remove();
          });
          clonedDoc.documentElement.style.cssText =
            'margin:0;padding:0;background:#ffffff;color:#0f172a;direction:rtl;';
          clonedDoc.body.style.cssText =
            'margin:0;padding:0;background:#ffffff;color:#0f172a;direction:rtl;';
          clonedEl.style.position = 'static';
          clonedEl.style.left = '0';
          clonedEl.style.top = '0';
        },
      });
      const dataUrl = canvas.toDataURL('image/png');
      setExportPreviewUrl(dataUrl);
      triggerPngDownload(dataUrl);
    } catch {
      setExportError('تعذّر تصدير البطاقة كصورة، يرجى المحاولة مرة أخرى.');
    } finally {
      setIsExportingImage(false);
    }
  };

  const hasAnyContent =
    counts.total > 0 || counts.conclusionsCount > 0 || counts.connectorsCount > 0;

  return (
    <section
      data-testid="methodology-draft-panel"
      data-high-contrast={highContrast ? 'true' : 'false'}
      data-night-owl-card="true"
      data-no-swipe="true"
      aria-label="مسوّدة تنظيم التحليل المنهجي"
      className={`min-w-0 max-w-full overflow-hidden rounded-2xl p-3.5 shadow-2xs transition-colors sm:p-4 ${
        highContrast
          ? 'border-2 border-black bg-white text-black dark:border-white dark:bg-black dark:text-white'
          : 'border border-stone-200 bg-white dark:border-slate-800 dark:bg-slate-900'
      }`}
    >
      {/* Compact Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <LayoutGrid
            className={`h-4 w-4 shrink-0 ${
              highContrast
                ? 'text-black dark:text-white'
                : 'text-teal-700 dark:text-teal-400'
            }`}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <h2
              className={`font-extrabold ${
                highContrast
                  ? 'text-base text-black dark:text-white'
                  : 'text-sm text-stone-950 dark:text-white'
              }`}
            >
              مسوّدة تنظيم التحليل (أفعال · معطيات · سندات · قيود)
            </h2>
            <p
              className={`font-medium ${
                highContrast
                  ? 'text-xs leading-[1.8] text-black dark:text-white'
                  : 'text-[11px] text-stone-500 dark:text-slate-400'
              }`}
            >
              أسقط الكلمات المحدّدة، اربط كل نص بسنده (شكل 1، جدول 2)، ثم ارسم خطوط الربط بين المعطيات والاستنتاج.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span
            data-testid="methodology-draft-counter"
            className={`font-extrabold tabular-nums ${
              highContrast
                ? 'text-xs text-black dark:text-white'
                : 'text-[11px] text-stone-500 dark:text-slate-400'
            }`}
          >
            {counts.total} عناصر · {counts.filledBuckets}/4 خانات
            {counts.connectorsCount > 0 ? ` · ${counts.connectorsCount} روابط` : ''}
          </span>

          {/* TakePhoto: Capture Textbook Figure/Table as Document (تحميل سند من الكاميرا) */}
          <button
            type="button"
            data-testid="methodology-take-photo-btn"
            onClick={() => {
              if (collapsed) setCollapsed(false);
              setShowTakePhotoModal(true);
            }}
            className={`inline-flex min-h-[32px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
              highContrast
                ? 'border-2 border-black bg-white text-black hover:bg-black hover:text-white dark:border-white dark:bg-black dark:text-white dark:hover:bg-white dark:hover:text-black'
                : 'border border-amber-300 bg-amber-50 text-amber-950 hover:bg-amber-100 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200 dark:hover:bg-amber-500/25'
            }`}
          >
            <Camera className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>تحميل سند من الكاميرا</span>
          </button>

          {/* IdealAnswerPanel Toggle (نموذج الإجابة المثالي) */}
          <button
            type="button"
            data-testid="methodology-ideal-answer-btn"
            aria-expanded={showIdealAnswer}
            onClick={() => {
              if (collapsed) setCollapsed(false);
              setShowIdealAnswer((v) => !v);
            }}
            className={`inline-flex min-h-[32px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
              highContrast
                ? showIdealAnswer
                  ? 'border-2 border-black bg-black text-white dark:border-white dark:bg-white dark:text-black'
                  : 'border-2 border-black bg-white text-black hover:bg-black hover:text-white dark:border-white dark:bg-black dark:text-white dark:hover:bg-white dark:hover:text-black'
                : showIdealAnswer
                  ? 'border border-teal-600 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                  : 'border border-teal-300 bg-teal-50 text-teal-950 hover:bg-teal-100 dark:border-teal-500/40 dark:bg-teal-500/15 dark:text-teal-200 dark:hover:bg-teal-500/25'
            }`}
          >
            <Award className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>النموذج المثالي</span>
          </button>

          {/* Instructions Guide Toggle (دليل التعليمات) */}
          <button
            type="button"
            data-testid="methodology-instructions-guide-btn"
            aria-expanded={showInstructionsGuide}
            onClick={() => {
              if (collapsed) setCollapsed(false);
              setShowInstructionsGuide((v) => !v);
            }}
            className={`inline-flex min-h-[32px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
              highContrast
                ? showInstructionsGuide
                  ? 'border-2 border-black bg-black text-white dark:border-white dark:bg-white dark:text-black'
                  : 'border-2 border-black bg-white text-black hover:bg-black hover:text-white dark:border-white dark:bg-black dark:text-white dark:hover:bg-white dark:hover:text-black'
                : showInstructionsGuide
                  ? 'border border-teal-500 bg-teal-50 text-teal-950 dark:border-teal-400 dark:bg-teal-500/20 dark:text-teal-100'
                  : 'border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>دليل التعليمات</span>
          </button>

          {/* High Contrast Mode Toggle (وضعية التباين العالي) */}
          <button
            type="button"
            data-testid="methodology-high-contrast-toggle"
            aria-pressed={highContrast}
            onClick={handleToggleHighContrast}
            className={`inline-flex min-h-[32px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
              highContrast
                ? 'border-2 border-black bg-black text-white dark:border-white dark:bg-white dark:text-black'
                : 'border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <Contrast className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>تباين عالٍ</span>
          </button>

          {/* Export Summary Card as PNG Image via html2canvas (تصدير كصورة) */}
          {!collapsed && (
            <button
              type="button"
              data-testid="methodology-draft-export-image-btn"
              disabled={!hasAnyContent || isExportingImage}
              onClick={() => void handleExportAsImage()}
              title={
                hasAnyContent
                  ? 'تصدير هيكل التحليل كبطاقة صورة PNG للحفظ والمشاركة'
                  : 'أضف عناصر للتحليل أولاً لتصدير البطاقة كصورة'
              }
              className={`inline-flex min-h-[32px] items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                highContrast
                  ? 'cursor-pointer border-2 border-black bg-black text-white hover:opacity-90 dark:border-white dark:bg-white dark:text-black'
                  : 'cursor-pointer border border-teal-300 bg-teal-50 text-teal-950 hover:bg-teal-100 dark:border-teal-500/40 dark:bg-teal-500/15 dark:text-teal-200 dark:hover:bg-teal-500/25'
              }`}
            >
              {isExportingImage ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />
                  <span>جارٍ التصدير...</span>
                </>
              ) : (
                <>
                  <ImageDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>تصدير كصورة</span>
                </>
              )}
            </button>
          )}

          {availableKeywords.length > 0 && !collapsed && (
            <button
              type="button"
              data-testid="methodology-draft-auto-sort-btn"
              onClick={handleAutoOrganizeAll}
              className={`inline-flex min-h-[32px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
                highContrast
                  ? 'border-2 border-black bg-white text-black hover:bg-black hover:text-white dark:border-white dark:bg-black dark:text-white dark:hover:bg-white dark:hover:text-black'
                  : 'border border-teal-200 bg-teal-50 text-teal-900 hover:bg-teal-100 dark:border-teal-500/35 dark:bg-teal-500/15 dark:text-teal-200 dark:hover:bg-teal-500/25'
              }`}
            >
              <Wand2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>فرز الكلمات تلقائياً</span>
            </button>
          )}

          {hasAnyContent && !collapsed && (
            <>
              {onComposeToAnalysis ? (
                <button
                  type="button"
                  data-testid="methodology-draft-compose-btn"
                  onClick={() => onComposeToAnalysis(composedText)}
                  className={`inline-flex min-h-[32px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
                    highContrast
                      ? 'border-2 border-black bg-black text-white dark:border-white dark:bg-white dark:text-black'
                      : 'bg-teal-700 text-white hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400'
                  }`}
                >
                  <span>{composeLabelAr}</span>
                  <ArrowUpLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="methodology-draft-copy-btn"
                  onClick={() => void handleCopyComposed()}
                  className={`inline-flex min-h-[32px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
                    highContrast
                      ? 'border-2 border-black bg-white text-black hover:bg-black hover:text-white dark:border-white dark:bg-black dark:text-white dark:hover:bg-white dark:hover:text-black'
                      : 'border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {copiedFeedback ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                      <span>تم النسخ</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>نسخ المسوّدة</span>
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                data-testid="methodology-draft-clear-all-btn"
                onClick={() => {
                  setActiveFilterDoc(null);
                  onChangeDraft(createEmptyMethodologyDraft());
                }}
                className={`inline-flex min-h-[32px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 text-[11px] font-bold transition-colors ${
                  highContrast
                    ? 'border-2 border-black bg-white text-black hover:bg-black hover:text-white dark:border-white dark:bg-black dark:text-white dark:hover:bg-white dark:hover:text-black'
                    : 'border border-stone-200 bg-white text-stone-600 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-rose-500/40 dark:hover:text-rose-300'
                }`}
              >
                <Eraser className="h-3 w-3" aria-hidden="true" />
                <span>مسح</span>
              </button>
            </>
          )}

          <button
            type="button"
            data-testid="methodology-draft-collapse-btn"
            aria-expanded={!collapsed}
            aria-label={collapsed ? 'فتح مسوّدة تنظيم التحليل' : 'طي مسوّدة تنظيم التحليل'}
            onClick={() => setCollapsed((v) => !v)}
            className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition-colors ${
              highContrast
                ? 'border-2 border-black bg-white text-black hover:bg-black hover:text-white dark:border-white dark:bg-black dark:text-white dark:hover:bg-white dark:hover:text-black'
                : 'border border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
            }`}
          >
            <ChevronDown
              className={`h-4 w-4 transition-transform ${collapsed ? '' : 'rotate-180'}`}
              aria-hidden="true"
            />
          </button>
        </div>
      </div>

      {exportError && (
        <div
          role="alert"
          className="mt-2 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-900 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200"
        >
          {exportError}
        </div>
      )}

      {/* Collapsible InstructionsGuide Panel */}
      {!collapsed && showInstructionsGuide && (
        <InstructionsGuide
          highContrast={highContrast}
          onClose={() => setShowInstructionsGuide(false)}
        />
      )}

      {/* Collapsible IdealAnswerPanel with Answer-vs-Model Contrast */}
      {!collapsed && showIdealAnswer && (
        <IdealAnswerPanel
          draft={draft}
          activePresetId={activePresetId}
          studentAnswerText={studentAnswerText}
          highContrast={highContrast}
          onAddMissingEntitiesToDraft={handleAddMissingEntitiesToDraft}
          onClose={() => setShowIdealAnswer(false)}
        />
      )}

      {!collapsed && (
        <div className="mt-3 grid grid-cols-1 items-start gap-3 lg:grid-cols-12">
          {/* Primary Workspace (8 cols on desktop): Keywords Dock + 4 Quadrants + Connectors Board */}
          <div className="min-w-0 space-y-3 lg:col-span-8">
            {/* Draggable Selected Keywords Dock */}
            <div
              data-testid="methodology-draft-keywords-dock"
              className={`rounded-xl px-3 py-2 ${
                highContrast
                  ? 'border-2 border-black bg-white text-black dark:border-white dark:bg-black dark:text-white'
                  : 'border border-stone-200/80 bg-stone-50/70 dark:border-slate-800 dark:bg-slate-950/60'
              }`}
            >
              {availableKeywords.length > 0 ? (
                <div className="space-y-1.5">
                  <div
                    className={`flex flex-wrap items-center justify-between gap-2 font-extrabold ${
                      highContrast
                        ? 'text-xs text-black dark:text-white'
                        : 'text-[11px] text-stone-600 dark:text-slate-300'
                    }`}
                  >
                    <span>الكلمات المحدّدة في التمرين (اسحب بلمسة طويلة أو اضغط + للتصنيف):</span>
                    <span
                      className={`tabular-nums ${
                        highContrast
                          ? 'text-black dark:text-white'
                          : 'text-teal-700 dark:text-teal-300'
                      }`}
                    >
                      {availableKeywords.length} كلمات
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {availableKeywords.map((item) => (
                      <DraggableKeywordChip
                        key={item.id}
                        item={item}
                        idPrefix="draft-dock"
                        onQuickInsert={handleQuickAssign}
                      />
                    ))}
                  </div>
                </div>
              ) : (
                <p
                  className={`font-semibold ${
                    highContrast
                      ? 'text-xs leading-[1.85] text-black dark:text-white'
                      : 'text-[11px] text-stone-500 dark:text-slate-400'
                  }`}
                >
                  ظلّل أي كلمة أو عبارة في نص التمرين أعلاه لتظهر هنا تلقائياً، ثم اسحبها (بالمؤشر أو بلمسة طويلة) إلى إحدى الخانات الأربع.
                </p>
              )}
            </div>

            {/* 4 Organized Droppable Text Quadrants: أفعال | معطيات | سندات | قيود */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {DRAFT_BUCKETS.map((bucket) => (
                <DraftQuadrantBox
                  key={bucket.id}
                  bucket={bucket}
                  value={draft[bucket.id]}
                  entryCount={counts.byBucket[bucket.id]}
                  draft={draft}
                  activeFilterDoc={activeFilterDoc}
                  highContrast={highContrast}
                  onChange={(nextVal) =>
                    onChangeDraft(updateDraftBucketText(draft, bucket.id, nextVal))
                  }
                  onClear={() =>
                    onChangeDraft(updateDraftBucketText(draft, bucket.id, ''))
                  }
                  onAssignDocument={handleAssignDocument}
                />
              ))}
            </div>

            {/* Photographed Textbook Documents Strip (السندات المصوّرة من الكتاب) */}
            {(draft.capturedDocuments?.length ?? 0) > 0 && (
              <div
                data-testid="captured-documents-gallery"
                className={`rounded-xl p-3 ${
                  highContrast
                    ? 'border-2 border-black bg-white text-black dark:border-white dark:bg-black dark:text-white'
                    : 'border border-amber-200/90 bg-amber-50/40 dark:border-amber-500/35 dark:bg-amber-950/15'
                }`}
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold">
                    <Camera className="h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden="true" />
                    <span>
                      السندات المصوّرة من الكتاب المدرسي ({draft.capturedDocuments!.length})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowTakePhotoModal(true)}
                    className="inline-flex min-h-[28px] cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-extrabold text-amber-900 hover:bg-amber-100 dark:text-amber-200 dark:hover:bg-amber-500/20"
                  >
                    <Camera className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>إضافة صورة أخرى</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {draft.capturedDocuments!.map((photo) => (
                    <div
                      key={photo.id}
                      data-testid={`captured-doc-card-${photo.id}`}
                      className={`flex items-center gap-2.5 rounded-lg p-2 ${
                        highContrast
                          ? 'border-2 border-black bg-white dark:border-white dark:bg-black'
                          : 'border border-stone-200 bg-white dark:border-slate-700 dark:bg-slate-900'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setLightboxPhoto(photo)}
                        aria-label={`تكبير السند المصوّر ${photo.labelAr}`}
                        className="group relative h-14 w-16 shrink-0 cursor-pointer overflow-hidden rounded-md border border-stone-200 bg-stone-100 dark:border-slate-700 dark:bg-slate-800"
                      >
                        <img
                          src={photo.dataUrl}
                          alt={photo.labelAr}
                          className="h-full w-full object-cover"
                        />
                        <span className="absolute inset-0 flex items-center justify-center bg-slate-950/0 text-white opacity-0 transition-opacity group-hover:bg-slate-950/45 group-hover:opacity-100">
                          <ZoomIn className="h-4 w-4" aria-hidden="true" />
                        </span>
                      </button>

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-extrabold text-stone-950 dark:text-white">
                          {photo.labelAr}
                        </p>
                        {photo.noteAr ? (
                          <p className="mt-0.5 line-clamp-2 text-[11px] text-stone-600 dark:text-slate-300">
                            {photo.noteAr}
                          </p>
                        ) : (
                          <p className="mt-0.5 text-[11px] text-stone-500 dark:text-slate-400">
                            مدرج تلقائياً في خانة «سندات»
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        data-testid={`remove-captured-doc-${photo.id}`}
                        aria-label={`حذف السند المصوّر ${photo.labelAr}`}
                        onClick={() => handleRemoveCapturedPhoto(photo.id)}
                        className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-stone-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:text-slate-500 dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Interactive SVG Connectors Tool: المعطيات ← الاستنتاج النهائي */}
            <MethodologyConnectorsBoard
              draft={draft}
              onChangeDraft={onChangeDraft}
              activeFilterDoc={activeFilterDoc}
              highContrast={highContrast}
            />
          </div>

          {/* Visual Document Summary Side Panel (4 cols on desktop) */}
          <div className="min-w-0 lg:col-span-4">
            <DocumentSummarySidebar
              draft={draft}
              activeFilterDoc={activeFilterDoc}
              onToggleFilterDoc={setActiveFilterDoc}
              onAddCustomDocument={handleAddCustomDocument}
              highContrast={highContrast}
            />
          </div>
        </div>
      )}

      {/* Off-screen hex-styled summary card captured by html2canvas */}
      <MethodologySummaryExportCard
        ref={exportCardRef}
        data={summaryCardData}
        highContrast={highContrast}
      />

      {/* Preview & Download/Share Modal after html2canvas capture */}
      {exportPreviewUrl && (
        <MethodologyExportPreviewModal
          imageDataUrl={exportPreviewUrl}
          highContrast={highContrast}
          onClose={() => setExportPreviewUrl(null)}
          onDownload={() => triggerPngDownload(exportPreviewUrl)}
        />
      )}

      {/* TakePhoto Device Camera / Upload Modal */}
      {showTakePhotoModal && (
        <TakePhotoModal
          highContrast={highContrast}
          onConfirm={handleConfirmCapturedPhoto}
          onClose={() => setShowTakePhotoModal(false)}
        />
      )}

      {/* Captured Textbook Photo Zoom Lightbox */}
      {lightboxPhoto && (
        <div
          ref={lightboxRef}
          role="dialog"
          aria-modal="true"
          aria-label={`معاينة مكبّرة للسند: ${lightboxPhoto.labelAr}`}
          data-testid="captured-doc-lightbox"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLightboxPhoto(null);
          }}
        >
          <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2 border-b border-stone-200 px-4 py-3 dark:border-slate-800">
              <div className="min-w-0">
                <p className="truncate text-sm font-extrabold text-stone-950 dark:text-white">
                  {lightboxPhoto.labelAr}
                </p>
                {lightboxPhoto.noteAr && (
                  <p className="truncate text-xs text-stone-500 dark:text-slate-400">
                    {lightboxPhoto.noteAr}
                  </p>
                )}
              </div>
              <button
                type="button"
                aria-label="إغلاق المعاينة المكبّرة"
                onClick={() => setLightboxPhoto(null)}
                className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="bg-stone-100 p-3 dark:bg-slate-950">
              <img
                src={lightboxPhoto.dataUrl}
                alt={lightboxPhoto.labelAr}
                className="max-h-[70vh] w-full rounded-lg object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
