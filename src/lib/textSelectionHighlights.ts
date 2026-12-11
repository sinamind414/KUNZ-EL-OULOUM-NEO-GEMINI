// src/lib/textSelectionHighlights.ts
// Pure logic for free-text keyword selection highlights and floating context menu positioning
// across Manhadjiya exercises (verb, subject, data, constraint).

import type { HighlightCategory } from './activeReadingEngine';

export type KeywordSelectionType = 'verb' | 'subject' | 'data' | 'constraint';

export interface KeywordSelectionOption {
  id: KeywordSelectionType;
  /** Maps 1:1 to ActiveReadingEngine HighlightCategory */
  activeReadingCategory: HighlightCategory;
  labelAr: string;
  shortLabelAr: string;
  labelEn: string;
  descAr: string;
  symbol: string;
}

export const KEYWORD_SELECTION_OPTIONS: readonly KeywordSelectionOption[] = [
  {
    id: 'verb',
    activeReadingCategory: 'verb',
    labelAr: 'فعل أدائي',
    shortLabelAr: 'فعل',
    labelEn: 'Verb',
    descAr: 'فعل التعليمة والمهمة المطلوبة (حلّل، فسّر، استنتج، اقترح...)',
    symbol: '▲',
  },
  {
    id: 'subject',
    activeReadingCategory: 'context',
    labelAr: 'سند وسياق',
    shortLabelAr: 'سند',
    labelEn: 'Subject / Context',
    descAr: 'السند العلمي أو الظاهرة أو المشكل المطروح في التمرين',
    symbol: '◆',
  },
  {
    id: 'data',
    activeReadingCategory: 'data',
    labelAr: 'معطيات',
    shortLabelAr: 'معطيات',
    labelEn: 'Data',
    descAr: 'المعلومات العلمية، الجزيئات، الوثائق والأرقام المفتاحية',
    symbol: '●',
  },
  {
    id: 'constraint',
    activeReadingCategory: 'constraint',
    labelAr: 'قيد وملحوظة',
    shortLabelAr: 'قيد',
    labelEn: 'Constraint',
    descAr: 'الشروط الحاسمة والملحوظات الفخ (باستغلالك، المصادقة، دقة...)',
    symbol: '■',
  },
] as const;

export const KEYWORD_SELECTION_MAP: Record<KeywordSelectionType, KeywordSelectionOption> =
  KEYWORD_SELECTION_OPTIONS.reduce(
    (acc, opt) => {
      acc[opt.id] = opt;
      return acc;
    },
    {} as Record<KeywordSelectionType, KeywordSelectionOption>,
  );

export function toHighlightCategory(type: KeywordSelectionType): HighlightCategory {
  return KEYWORD_SELECTION_MAP[type].activeReadingCategory;
}

export function fromHighlightCategory(category: HighlightCategory): KeywordSelectionType {
  if (category === 'context') return 'subject';
  return category;
}

export interface TextHighlightSpan {
  start: number;
  end: number;
  type: KeywordSelectionType;
}

export interface TextHighlightSlice {
  start: number;
  end: number;
  text: string;
  type: KeywordSelectionType | null;
}

/**
 * Normalizes, sorts, resolves overlaps (later span wins), and merges adjacent
 * spans of the same keyword type.
 */
export function applyTextHighlight(
  existing: readonly TextHighlightSpan[],
  rawStart: number,
  rawEnd: number,
  type: KeywordSelectionType,
): TextHighlightSpan[] {
  const start = Math.max(0, Math.min(rawStart, rawEnd));
  const end = Math.max(0, Math.max(rawStart, rawEnd));
  if (end <= start) return [...existing];

  const trimmed: TextHighlightSpan[] = [];

  for (const span of existing) {
    if (span.end <= span.start) continue;
    // Completely outside new selection
    if (span.end <= start || span.start >= end) {
      trimmed.push(span);
      continue;
    }
    // Left remainder before new selection
    if (span.start < start) {
      trimmed.push({ start: span.start, end: start, type: span.type });
    }
    // Right remainder after new selection
    if (span.end > end) {
      trimmed.push({ start: end, end: span.end, type: span.type });
    }
  }

  trimmed.push({ start, end, type });
  trimmed.sort((a, b) => a.start - b.start || a.end - b.end);

  return mergeAdjacentSpans(trimmed);
}

/**
 * Removes or splits any highlight spans overlapping [rawStart, rawEnd).
 */
export function removeTextHighlight(
  existing: readonly TextHighlightSpan[],
  rawStart: number,
  rawEnd: number,
): TextHighlightSpan[] {
  const start = Math.max(0, Math.min(rawStart, rawEnd));
  const end = Math.max(0, Math.max(rawStart, rawEnd));
  if (end <= start) return [...existing];

  const result: TextHighlightSpan[] = [];

  for (const span of existing) {
    if (span.end <= span.start) continue;
    if (span.end <= start || span.start >= end) {
      result.push(span);
      continue;
    }
    if (span.start < start) {
      result.push({ start: span.start, end: start, type: span.type });
    }
    if (span.end > end) {
      result.push({ start: end, end: span.end, type: span.type });
    }
  }

  result.sort((a, b) => a.start - b.start || a.end - b.end);
  return mergeAdjacentSpans(result);
}

function mergeAdjacentSpans(sorted: readonly TextHighlightSpan[]): TextHighlightSpan[] {
  const merged: TextHighlightSpan[] = [];
  for (const span of sorted) {
    const prev = merged[merged.length - 1];
    if (prev && prev.type === span.type && prev.end >= span.start) {
      prev.end = Math.max(prev.end, span.end);
    } else {
      merged.push({ ...span });
    }
  }
  return merged;
}

/**
 * Finds the dominant keyword type overlapping [start, end), if any.
 */
export function findOverlappingHighlightType(
  existing: readonly TextHighlightSpan[],
  rawStart: number,
  rawEnd: number,
): KeywordSelectionType | null {
  const start = Math.max(0, Math.min(rawStart, rawEnd));
  const end = Math.max(0, Math.max(rawStart, rawEnd));
  if (end <= start) return null;

  let bestType: KeywordSelectionType | null = null;
  let bestOverlap = 0;

  for (const span of existing) {
    const overlap = Math.min(span.end, end) - Math.max(span.start, start);
    if (overlap > bestOverlap) {
      bestOverlap = overlap;
      bestType = span.type;
    }
  }
  return bestType;
}

/**
 * Slices plain text into contiguous JSX-ready ranges (highlighted or plain).
 * Guarantees every character of `text` is preserved in exact original order.
 */
export function sliceTextWithHighlights(
  text: string,
  spans: readonly TextHighlightSpan[],
): TextHighlightSlice[] {
  if (!text) return [];
  if (spans.length === 0) {
    return [{ start: 0, end: text.length, text, type: null }];
  }

  const normalized = [...spans]
    .map((s) => ({
      start: Math.max(0, Math.min(text.length, s.start)),
      end: Math.max(0, Math.min(text.length, s.end)),
      type: s.type,
    }))
    .filter((s) => s.end > s.start)
    .sort((a, b) => a.start - b.start || a.end - b.end);

  const slices: TextHighlightSlice[] = [];
  let cursor = 0;

  for (const span of normalized) {
    const safeStart = Math.max(cursor, span.start);
    if (safeStart >= span.end) continue;
    if (safeStart > cursor) {
      slices.push({
        start: cursor,
        end: safeStart,
        text: text.slice(cursor, safeStart),
        type: null,
      });
    }
    slices.push({
      start: safeStart,
      end: span.end,
      text: text.slice(safeStart, span.end),
      type: span.type,
    });
    cursor = span.end;
  }

  if (cursor < text.length) {
    slices.push({
      start: cursor,
      end: text.length,
      text: text.slice(cursor),
      type: null,
    });
  }

  return slices;
}

export interface RectLike {
  top: number;
  bottom: number;
  left: number;
  right: number;
  width: number;
  height: number;
}

export interface FloatingMenuLayout {
  top: number;
  left: number;
  placement: 'above' | 'below';
  arrowLeft: number;
}

/**
 * Computes fixed-viewport coordinates for the floating keyword menu so it
 * centers over the selected text, flips below when near the top edge,
 * and never overflows the viewport horizontally or vertically.
 */
export function computeFloatingMenuPosition(
  selectionRect: RectLike,
  menuSize: { width: number; height: number },
  viewport: { width: number; height: number },
  margin = 10,
  gap = 10,
): FloatingMenuLayout {
  const anchorCenterX = selectionRect.left + selectionRect.width / 2;
  const maxLeft = Math.max(margin, viewport.width - menuSize.width - margin);
  const left = Math.round(
    Math.min(maxLeft, Math.max(margin, anchorCenterX - menuSize.width / 2)),
  );

  const spaceAbove = selectionRect.top - margin;
  const spaceBelow = viewport.height - selectionRect.bottom - margin;

  let placement: 'above' | 'below' = 'above';
  if (spaceAbove < menuSize.height + gap && spaceBelow >= spaceAbove) {
    placement = 'below';
  }

  const rawTop =
    placement === 'above'
      ? selectionRect.top - menuSize.height - gap
      : selectionRect.bottom + gap;

  const maxTop = Math.max(margin, viewport.height - menuSize.height - margin);
  const top = Math.round(Math.min(maxTop, Math.max(margin, rawTop)));

  // Clamp arrow indicator inside the menu's horizontal bounds
  const arrowPadding = 16;
  const arrowLeft = Math.round(
    Math.min(
      Math.max(arrowPadding, anchorCenterX - left),
      Math.max(arrowPadding, menuSize.width - arrowPadding),
    ),
  );

  return { top, left, placement, arrowLeft };
}

export const TEXT_HIGHLIGHTS_STORAGE_KEY = 'kunz_text_highlights_v1';

const VALID_TYPES = new Set<KeywordSelectionType>([
  'verb',
  'subject',
  'data',
  'constraint',
]);

export function loadStoredTextHighlights(storageKeyId: string): TextHighlightSpan[] {
  if (typeof window === 'undefined' || !storageKeyId) return [];
  try {
    const raw = window.localStorage.getItem(TEXT_HIGHLIGHTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return [];
    const list = (parsed as Record<string, unknown>)[storageKeyId];
    if (!Array.isArray(list)) return [];
    return list
      .filter((item): item is TextHighlightSpan => {
        if (!item || typeof item !== 'object') return false;
        const rec = item as Record<string, unknown>;
        return (
          typeof rec.start === 'number' &&
          typeof rec.end === 'number' &&
          Number.isFinite(rec.start) &&
          Number.isFinite(rec.end) &&
          rec.end > rec.start &&
          typeof rec.type === 'string' &&
          VALID_TYPES.has(rec.type as KeywordSelectionType)
        );
      })
      .map((s) => ({
        start: Math.max(0, Math.floor(s.start)),
        end: Math.max(0, Math.floor(s.end)),
        type: s.type,
      }));
  } catch {
    return [];
  }
}

export function saveStoredTextHighlights(
  storageKeyId: string,
  spans: readonly TextHighlightSpan[],
): void {
  if (typeof window === 'undefined' || !storageKeyId) return;
  try {
    const raw = window.localStorage.getItem(TEXT_HIGHLIGHTS_STORAGE_KEY);
    const store: Record<string, TextHighlightSpan[]> =
      raw && typeof JSON.parse(raw) === 'object' && JSON.parse(raw) !== null
        ? (JSON.parse(raw) as Record<string, TextHighlightSpan[]>)
        : {};
    if (spans.length === 0) {
      delete store[storageKeyId];
    } else {
      store[storageKeyId] = [...spans];
    }
    window.localStorage.setItem(TEXT_HIGHLIGHTS_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore private mode / storage quota errors
  }
}

export interface DraggableKeywordItem {
  id: string;
  text: string;
  type: KeywordSelectionType;
}

/**
 * Extracts clean, deduplicated draggable keyword chips from free-text spans.
 */
export function extractSelectedKeywordsFromSpans(
  text: string,
  spans: readonly TextHighlightSpan[],
  prefixId = 'kw',
): DraggableKeywordItem[] {
  const seen = new Set<string>();
  const items: DraggableKeywordItem[] = [];

  for (const span of spans) {
    const snippet = text.slice(span.start, span.end).trim();
    if (!snippet) continue;
    const dedupKey = `${span.type}:${snippet}`;
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);
    items.push({
      id: `${prefixId}:${span.start}-${span.end}:${span.type}`,
      text: snippet,
      type: span.type,
    });
  }
  return items;
}

/**
 * Inserts a dropped classified keyword into an analysis textarea draft cleanly,
 * avoiding duplicate trailing spaces and connecting naturally to existing prose.
 */
export function insertDroppedKeywordIntoDraft(
  currentDraft: string,
  keyword: Pick<DraggableKeywordItem, 'text' | 'type'>,
): string {
  const cleanSnippet = keyword.text.trim();
  if (!cleanSnippet) return currentDraft;

  const trimmedRight = currentDraft.replace(/[ \t]+$/g, '');
  if (!trimmedRight) {
    return cleanSnippet;
  }

  const endsWithNewline = /\n$/.test(trimmedRight);
  if (endsWithNewline) {
    return `${trimmedRight}${cleanSnippet}`;
  }

  return `${trimmedRight} ${cleanSnippet}`;
}

