// src/components/MethodologyDocumentSummary.tsx
// Sub-components inside MethodologyDraftPanel:
// 1. DroppedItemDocumentTagger — assigns a document reference (شكل 1، جدول 2...) to each dropped/extracted text item.
// 2. DocumentSummarySidebar — visual side panel summarizing extracted information grouped by each assigned document.

import { useState } from 'react';
import {
  BarChart3,
  FileText,
  Filter,
  FolderOpen,
  LineChart,
  Plus,
  Table2,
  X,
} from 'lucide-react';
import {
  DRAFT_BUCKETS,
  buildDocumentSummary,
  getAllAvailableDocuments,
  getDocumentForEntry,
  type DocumentKind,
  type DraftBucketId,
  type MethodologyDraftState,
} from '../lib/methodologyDraftEngine';
import { KeywordTypeIcon } from './KeywordTypeIcon';

const BUCKET_BAR_COLORS: Record<DraftBucketId, string> = {
  verb: 'bg-rose-500 dark:bg-rose-400',
  data: 'bg-sky-500 dark:bg-sky-400',
  subject: 'bg-amber-500 dark:bg-amber-400',
  constraint: 'bg-emerald-500 dark:bg-emerald-400',
};

const BUCKET_SHORT_AR: Record<DraftBucketId, string> = {
  verb: 'أفعال',
  data: 'معطيات',
  subject: 'سندات',
  constraint: 'قيود',
};

export function DocumentKindIcon({
  kind,
  className = 'h-3.5 w-3.5',
}: {
  kind: DocumentKind;
  className?: string;
}) {
  if (kind === 'table') {
    return <Table2 className={`${className} shrink-0 text-sky-700 dark:text-sky-400`} aria-hidden="true" />;
  }
  if (kind === 'curve') {
    return <LineChart className={`${className} shrink-0 text-teal-700 dark:text-teal-400`} aria-hidden="true" />;
  }
  if (kind === 'figure') {
    return <BarChart3 className={`${className} shrink-0 text-amber-700 dark:text-amber-400`} aria-hidden="true" />;
  }
  return <FileText className={`${className} shrink-0 text-stone-600 dark:text-slate-300`} aria-hidden="true" />;
}

export interface DroppedItemDocumentTaggerProps {
  bucket: DraftBucketId;
  entries: readonly string[];
  draft: MethodologyDraftState;
  activeFilterDoc: string | null;
  onAssignDocument: (bucket: DraftBucketId, entryText: string, docLabel: string | null) => void;
  highContrast?: boolean;
}

/**
 * Renders a compact per-item document tagger beneath a quadrant's textarea so every dropped
 * or typed item can be explicitly linked to a BAC document (شكل 1، جدول 2، منحنى 1...).
 */
export function DroppedItemDocumentTagger({
  bucket,
  entries,
  draft,
  activeFilterDoc,
  onAssignDocument,
  highContrast = false,
}: DroppedItemDocumentTaggerProps) {
  if (entries.length === 0) return null;

  const availableDocs = getAllAvailableDocuments(draft);

  return (
    <div
      data-testid={`bucket-doc-tagger-${bucket}`}
      className={`mt-2 space-y-1.5 pt-2 ${
        highContrast
          ? 'border-t-2 border-black dark:border-white'
          : 'border-t border-stone-200/70 dark:border-slate-800/80'
      }`}
    >
      {entries.map((entry, idx) => {
        const assignedDoc = getDocumentForEntry(draft, bucket, entry);
        const isHighlightedByFilter =
          activeFilterDoc !== null && assignedDoc === activeFilterDoc;
        const isDimmedByFilter =
          activeFilterDoc !== null && assignedDoc !== activeFilterDoc;

        return (
          <div
            key={`${bucket}-${entry}`}
            data-testid={`dropped-item-row-${bucket}-${idx}`}
            data-assigned-doc={assignedDoc ?? ''}
            className={`flex items-center justify-between gap-2 rounded-lg px-2 py-1 transition-opacity ${
              highContrast
                ? isHighlightedByFilter
                  ? 'border-2 border-black bg-black text-white text-xs dark:border-white dark:bg-white dark:text-black'
                  : 'border border-black bg-white text-black text-xs dark:border-white dark:bg-black dark:text-white'
                : isHighlightedByFilter
                  ? 'bg-teal-100/85 ring-1 ring-teal-500/60 text-[11px] dark:bg-teal-500/20 dark:ring-teal-400/50'
                  : 'bg-white/80 text-[11px] dark:bg-slate-900/70'
            } ${isDimmedByFilter ? 'opacity-45' : 'opacity-100'}`}
          >
            <span
              title={entry}
              className={`min-w-0 flex-1 truncate ${
                highContrast
                  ? 'font-extrabold'
                  : 'font-semibold text-stone-800 dark:text-slate-200'
              }`}
            >
              {entry}
            </span>

            <select
              data-testid={`doc-tag-select-${bucket}-${idx}`}
              data-no-swipe="true"
              aria-label={`تعيين السند للنص «${entry}»`}
              value={assignedDoc ?? ''}
              onChange={(e) =>
                onAssignDocument(bucket, entry, e.target.value || null)
              }
              className={`h-7 max-w-[116px] shrink-0 cursor-pointer rounded-md px-1.5 font-extrabold transition-colors focus:outline-none focus:ring-2 ${
                highContrast
                  ? 'border-2 border-black bg-white text-xs text-black focus:ring-black dark:border-white dark:bg-black dark:text-white dark:focus:ring-white'
                  : assignedDoc
                    ? 'border border-teal-300 bg-teal-50 text-[11px] text-teal-900 focus:ring-teal-500/50 dark:border-teal-500/45 dark:bg-teal-500/15 dark:text-teal-200'
                    : 'border border-stone-200 bg-stone-50 text-[11px] text-stone-600 focus:ring-teal-500/50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              <option value="">بدون سند</option>
              {availableDocs.map((doc) => (
                <option key={doc.id} value={doc.labelAr}>
                  {doc.labelAr}
                </option>
              ))}
            </select>
          </div>
        );
      })}
    </div>
  );
}

export interface DocumentSummarySidebarProps {
  draft: MethodologyDraftState;
  activeFilterDoc: string | null;
  onToggleFilterDoc: (docLabel: string | null) => void;
  onAddCustomDocument: (docLabel: string) => void;
  highContrast?: boolean;
}

/**
 * Visual side panel inside MethodologyDraftPanel displaying extracted insights grouped
 * by each assigned document (شكل 1، جدول 2...) with proportional category bars & filter toggle.
 */
export function DocumentSummarySidebar({
  draft,
  activeFilterDoc,
  onToggleFilterDoc,
  onAddCustomDocument,
  highContrast = false,
}: DocumentSummarySidebarProps) {
  const [addingCustom, setAddingCustom] = useState(false);
  const [customDocName, setCustomDocName] = useState('');

  const report = buildDocumentSummary(draft);

  const handleSaveCustomDoc = () => {
    const clean = customDocName.trim();
    if (!clean) return;
    onAddCustomDocument(clean);
    setCustomDocName('');
    setAddingCustom(false);
  };

  return (
    <aside
      data-testid="methodology-document-summary-sidebar"
      aria-label="الملخص المرئي للسندات المستخرجة"
      className={`flex min-w-0 flex-col rounded-xl p-3 ${
        highContrast
          ? 'border-2 border-black bg-white text-black dark:border-white dark:bg-black dark:text-white'
          : 'border border-stone-200/90 bg-stone-50/75 dark:border-slate-800 dark:bg-slate-950/60'
      }`}
    >
      {/* Sidebar Header */}
      <div
        className={`flex items-start justify-between gap-2 pb-2.5 ${
          highContrast
            ? 'border-b-2 border-black dark:border-white'
            : 'border-b border-stone-200/80 dark:border-slate-800'
        }`}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <FolderOpen
              className={`h-4 w-4 shrink-0 ${
                highContrast
                  ? 'text-black dark:text-white'
                  : 'text-teal-700 dark:text-teal-400'
              }`}
              aria-hidden="true"
            />
            <h3
              className={`font-extrabold ${
                highContrast
                  ? 'text-sm text-black dark:text-white'
                  : 'text-xs text-stone-950 dark:text-white'
              }`}
            >
              ملخص السندات المرئي
            </h3>
          </div>
          <p
            data-testid="doc-summary-stats"
            className={`mt-0.5 font-semibold tabular-nums ${
              highContrast
                ? 'text-xs text-black dark:text-white'
                : 'text-[11px] text-stone-500 dark:text-slate-400'
            }`}
          >
            {report.assignedCount}/{report.totalEntries} مصنّف · {report.groups.length} سندات
          </p>
        </div>

        <button
          type="button"
          data-testid="doc-summary-add-custom-btn"
          onClick={() => setAddingCustom((v) => !v)}
          aria-label="إضافة سند مخصّص"
          className={`inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-lg px-2 font-extrabold transition-colors ${
            highContrast
              ? 'border-2 border-black bg-white text-xs text-black hover:bg-black hover:text-white dark:border-white dark:bg-black dark:text-white dark:hover:bg-white dark:hover:text-black'
              : 'border border-stone-200 bg-white text-[11px] text-stone-700 hover:border-teal-400 hover:text-teal-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-teal-500 dark:hover:text-teal-300'
          }`}
        >
          <Plus className="h-3 w-3" aria-hidden="true" />
          <span>سند</span>
        </button>
      </div>

      {/* Inline Custom Document Creator */}
      {addingCustom && (
        <div className="mt-2 flex items-center gap-1.5">
          <input
            type="text"
            data-testid="doc-summary-custom-input"
            data-no-swipe="true"
            value={customDocName}
            onChange={(e) => setCustomDocName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleSaveCustomDoc();
              }
            }}
            placeholder="مثال: الشكل (ب) أو جدول 3"
            className="h-8 min-w-0 flex-1 rounded-lg border border-stone-300 bg-white px-2 text-xs font-medium text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
          <button
            type="button"
            data-testid="doc-summary-custom-save-btn"
            onClick={handleSaveCustomDoc}
            className="h-8 shrink-0 cursor-pointer rounded-lg bg-teal-700 px-2.5 text-[11px] font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950"
          >
            حفظ
          </button>
        </div>
      )}

      {/* Active Filter Indicator */}
      {activeFilterDoc && (
        <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-teal-50 px-2.5 py-1.5 text-[11px] font-extrabold text-teal-900 dark:bg-teal-500/15 dark:text-teal-200">
          <span className="inline-flex min-w-0 items-center gap-1 truncate">
            <Filter className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>تمييز: {activeFilterDoc}</span>
          </span>
          <button
            type="button"
            data-testid="doc-summary-clear-filter-btn"
            onClick={() => onToggleFilterDoc(null)}
            aria-label="إلغاء التمييز"
            className="inline-flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-md hover:bg-teal-200/60 dark:hover:bg-teal-500/30"
          >
            <X className="h-3 w-3" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Visual Document Groups */}
      <div className="mt-2.5 space-y-2">
        {report.groups.length === 0 ? (
          <div
            data-testid="doc-summary-empty"
            className={`rounded-xl p-3 text-center ${
              highContrast
                ? 'border-2 border-dashed border-black bg-white text-black dark:border-white dark:bg-black dark:text-white'
                : 'border border-dashed border-stone-300/90 bg-white/70 dark:border-slate-700 dark:bg-slate-900/50'
            }`}
          >
            <p
              className={`font-extrabold ${
                highContrast
                  ? 'text-sm text-black dark:text-white'
                  : 'text-xs text-stone-700 dark:text-slate-200'
              }`}
            >
              لم يتم ربط أي نص بسند بعد
            </p>
            <p
              className={`mt-1 font-medium ${
                highContrast
                  ? 'text-xs leading-[1.85] text-black dark:text-white'
                  : 'text-[11px] leading-relaxed text-stone-500 dark:text-slate-400'
              }`}
            >
              أسقط الكلمات في الخانات الأربع ثم اختر «شكل 1» أو «جدول 2» بجانب كل نص ليظهر ملخصه المرئي هنا.
            </p>
          </div>
        ) : (
          report.groups.map((group) => {
            const isSelected = activeFilterDoc === group.documentLabel;
            const nonZeroBuckets = DRAFT_BUCKETS.filter(
              (b) => group.countsByBucket[b.id] > 0,
            );

            return (
              <div
                key={group.documentLabel}
                data-testid={`doc-summary-card-${group.documentLabel}`}
                className={`rounded-xl p-2.5 transition-colors ${
                  highContrast
                    ? isSelected
                      ? 'border-2 border-black bg-white ring-2 ring-black dark:border-white dark:bg-black dark:ring-white'
                      : 'border-2 border-black bg-white dark:border-white dark:bg-black'
                    : isSelected
                      ? 'border border-teal-500 bg-white ring-2 ring-teal-500/20 dark:border-teal-400 dark:bg-slate-900'
                      : 'border border-stone-200/90 bg-white hover:border-stone-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
                }`}
              >
                <button
                  type="button"
                  onClick={() =>
                    onToggleFilterDoc(isSelected ? null : group.documentLabel)
                  }
                  aria-pressed={isSelected}
                  className="flex w-full cursor-pointer items-center justify-between gap-2 text-right focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
                >
                  <span className="inline-flex min-w-0 items-center gap-1.5">
                    <DocumentKindIcon kind={group.kind} className="h-3.5 w-3.5" />
                    <span
                      className={`truncate font-extrabold ${
                        highContrast
                          ? 'text-sm text-black dark:text-white'
                          : 'text-xs text-stone-900 dark:text-white'
                      }`}
                    >
                      {group.documentLabel}
                    </span>
                  </span>
                  <span
                    className={`shrink-0 font-extrabold tabular-nums ${
                      highContrast
                        ? 'text-xs text-black dark:text-white'
                        : 'text-[11px] text-stone-500 dark:text-slate-400'
                    }`}
                  >
                    {group.total} · {group.sharePercent}%
                  </span>
                </button>

                {/* Proportional Visual Bar across the 4 analytical categories */}
                <div
                  aria-hidden="true"
                  className={`mt-2 flex h-2 w-full overflow-hidden rounded-full ${
                    highContrast
                      ? 'border border-black bg-white dark:border-white dark:bg-black'
                      : 'bg-stone-100 dark:bg-slate-800'
                  }`}
                >
                  {nonZeroBuckets.map((b) => {
                    const widthPct = Math.max(
                      12,
                      Math.round((group.countsByBucket[b.id] / group.total) * 100),
                    );
                    return (
                      <div
                        key={b.id}
                        style={{ width: `${widthPct}%` }}
                        className={`h-full ${
                          highContrast
                            ? 'bg-black dark:bg-white'
                            : BUCKET_BAR_COLORS[b.id]
                        }`}
                      />
                    );
                  })}
                </div>

                {/* Clean Unboxed Category Metadata */}
                <div
                  className={`mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-bold tabular-nums ${
                    highContrast
                      ? 'text-xs text-black dark:text-white'
                      : 'text-[10px] text-stone-500 dark:text-slate-400'
                  }`}
                >
                  {nonZeroBuckets.map((b, i) => (
                    <span key={b.id} className="inline-flex items-center gap-1">
                      {i > 0 && <span aria-hidden="true">·</span>}
                      <span>
                        {BUCKET_SHORT_AR[b.id]} {group.countsByBucket[b.id]}
                      </span>
                    </span>
                  ))}
                </div>

                {/* Compact Extracted Insights Preview */}
                <ul
                  className={`mt-2 space-y-1.5 pt-2 ${
                    highContrast
                      ? 'border-t border-black dark:border-white'
                      : 'border-t border-stone-100 dark:border-slate-800'
                  }`}
                >
                  {group.entries.map((entry, idx) => (
                    <li
                      key={`${entry.bucket}-${idx}`}
                      className={`flex items-start gap-1.5 ${
                        highContrast
                          ? 'text-xs leading-[1.8] font-bold text-black dark:text-white'
                          : 'text-[11px] leading-snug font-medium text-stone-700 dark:text-slate-300'
                      }`}
                    >
                      <KeywordTypeIcon
                        type={entry.bucket}
                        className="mt-0.5 h-3.5 w-3.5 shrink-0"
                      />
                      <span className="min-w-0 break-words">{entry.text}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })
        )}
      </div>

      {/* Quiet Unassigned Reminder */}
      {report.unassignedCount > 0 && (
        <p
          data-testid="doc-summary-unassigned-note"
          className={`mt-2.5 pt-2 font-semibold tabular-nums ${
            highContrast
              ? 'border-t-2 border-black text-xs text-black dark:border-white dark:text-white'
              : 'border-t border-stone-200/70 text-[11px] text-stone-500 dark:border-slate-800 dark:text-slate-400'
          }`}
        >
          {report.unassignedCount} عناصر بدون سند — اختر «شكل 1» أو «جدول 2» من القائمة بجانب كل نص.
        </p>
      )}
    </aside>
  );
}
