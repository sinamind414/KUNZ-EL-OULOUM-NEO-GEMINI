// src/lib/methodologyDraftEngine.ts
// Pure state, bucket mapping, document evidence tagging (شكل 1، جدول 2...),
// logical data-to-conclusion connectors, visual summary aggregation,
// persistence, and Arabic analysis composition helpers for MethodologyDraftPanel.

import type { KeywordSelectionType } from './textSelectionHighlights';

export type DraftBucketId = KeywordSelectionType; // 'verb' | 'subject' | 'data' | 'constraint'

export interface DraftBucketMeta {
  id: DraftBucketId;
  droppableId: string;
  titleAr: string;
  subtitleAr: string;
  placeholderAr: string;
}

/**
 * Ordered 4-quadrant structure for organized Manhadjiya analysis:
 * (أفعال، معطيات، سندات، قيود)
 */
export const DRAFT_BUCKETS: readonly DraftBucketMeta[] = [
  {
    id: 'verb',
    droppableId: 'draft-bucket-verb',
    titleAr: 'أفعال',
    subtitleAr: 'الأفعال الأدائية والمهمة المطلوبة',
    placeholderAr: 'أفلت الأفعال الأدائية هنا (حلّل، فسّر، استنتج، صادق...)',
  },
  {
    id: 'data',
    droppableId: 'draft-bucket-data',
    titleAr: 'معطيات',
    subtitleAr: 'النتائج والأرقام والجزيئات المفتاحية',
    placeholderAr: 'أفلت المعطيات والنتائج التجريبية هنا...',
  },
  {
    id: 'subject',
    droppableId: 'draft-bucket-subject',
    titleAr: 'سندات',
    subtitleAr: 'السياق العلمي والوثائق والظاهرة',
    placeholderAr: 'أفلت السندات وموضوع الوثيقة هنا...',
  },
  {
    id: 'constraint',
    droppableId: 'draft-bucket-constraint',
    titleAr: 'قيود',
    subtitleAr: 'الشروط الحاسمة والملحوظات الفخ',
    placeholderAr: 'أفلت القيود والشروط هنا (باستغلالك، دون تفسير، بدقة...)',
  },
] as const;

export const DRAFT_CONCLUSION_DROPPABLE_ID = 'draft-bucket-conclusion';

export type DocumentKind = 'figure' | 'table' | 'curve' | 'doc';

export interface DocumentPreset {
  id: string;
  labelAr: string;
  kind: DocumentKind;
}

export const DOCUMENT_PRESETS: readonly DocumentPreset[] = [
  { id: 'fig-1', labelAr: 'شكل 1', kind: 'figure' },
  { id: 'fig-2', labelAr: 'شكل 2', kind: 'figure' },
  { id: 'tbl-1', labelAr: 'جدول 1', kind: 'table' },
  { id: 'tbl-2', labelAr: 'جدول 2', kind: 'table' },
  { id: 'crv-1', labelAr: 'منحنى 1', kind: 'curve' },
  { id: 'doc-1', labelAr: 'وثيقة 1', kind: 'doc' },
  { id: 'doc-2', labelAr: 'وثيقة 2', kind: 'doc' },
] as const;

export type ConnectorRelationId = 'leads_to' | 'proves' | 'explains' | 'indicates';

export interface ConnectorRelationMeta {
  id: ConnectorRelationId;
  labelAr: string;
}

export const CONNECTOR_RELATIONS: readonly ConnectorRelationMeta[] = [
  { id: 'leads_to', labelAr: 'يؤدي إلى' },
  { id: 'proves', labelAr: 'يثبت أن' },
  { id: 'explains', labelAr: 'يفسّر' },
  { id: 'indicates', labelAr: 'يدل على' },
] as const;

export const CONNECTOR_RELATION_MAP: Record<ConnectorRelationId, ConnectorRelationMeta> = {
  leads_to: CONNECTOR_RELATIONS[0],
  proves: CONNECTOR_RELATIONS[1],
  explains: CONNECTOR_RELATIONS[2],
  indicates: CONNECTOR_RELATIONS[3],
};

export interface DraftConclusionItem {
  id: string;
  text: string;
}

export interface DataConclusionConnector {
  id: string;
  /** Exact normalized text of a line in the `data` bucket */
  dataText: string;
  /** Target conclusion item ID */
  conclusionId: string;
  relation: ConnectorRelationId;
}

export interface CapturedDocumentPhoto {
  id: string;
  /** Document reference label, e.g. "شكل 1" or "جدول 2 (ص 165)" */
  labelAr: string;
  /** Optional student note about the photographed figure/table */
  noteAr: string;
  /** Compressed JPEG/WebP data URL stored offline-first */
  dataUrl: string;
  capturedAtIso: string;
  source: 'camera' | 'upload';
}

export interface MethodologyDraftState {
  verb: string;
  data: string;
  subject: string;
  constraint: string;
  /** Maps `${bucket}:${normalizedText}` -> document label (e.g. "شكل 1", "جدول 2") */
  documentTags: Record<string, string>;
  /** Final conclusion points that users link from extracted data */
  conclusions: DraftConclusionItem[];
  /** Logical arrows drawn from extracted `معطيات` to final `الاستنتاج` */
  connectors: DataConclusionConnector[];
  /** Additional user-defined document labels */
  customDocuments: string[];
  /** Textbook figures/tables captured via TakePhoto camera or device upload */
  capturedDocuments?: CapturedDocumentPhoto[];
}

export function createEmptyMethodologyDraft(): MethodologyDraftState {
  return {
    verb: '',
    data: '',
    subject: '',
    constraint: '',
    documentTags: {},
    conclusions: [],
    connectors: [],
    customDocuments: [],
    capturedDocuments: [],
  };
}

const DROPPABLE_PREFIX = 'draft-bucket-';
const VALID_BUCKETS = new Set<DraftBucketId>(['verb', 'data', 'subject', 'constraint']);
const VALID_RELATIONS = new Set<ConnectorRelationId>([
  'leads_to',
  'proves',
  'explains',
  'indicates',
]);

export function resolveDraftBucketFromDroppableId(
  droppableId: string,
): DraftBucketId | null {
  if (!droppableId.startsWith(DROPPABLE_PREFIX)) return null;
  const candidate = droppableId.slice(DROPPABLE_PREFIX.length) as DraftBucketId;
  return VALID_BUCKETS.has(candidate) ? candidate : null;
}

/**
 * Extracts normalized, non-empty bullet entries from a quadrant textarea.
 */
export function extractBucketEntries(rawText: string): string[] {
  const seen = new Set<string>();
  const entries: string[] = [];
  for (const rawLine of (rawText ?? '').split('\n')) {
    const clean = rawLine.replace(/^[-•·]\s*/, '').trim();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    entries.push(clean);
  }
  return entries;
}

export function makeEntryTagKey(bucket: DraftBucketId, entryText: string): string {
  return `${bucket}:${entryText.trim()}`;
}

export function inferDocumentKind(docLabel: string): DocumentKind {
  const normalized = docLabel.trim();
  if (normalized.includes('جدول')) return 'table';
  if (normalized.includes('منحنى') || normalized.includes('بيان')) return 'curve';
  if (normalized.includes('شكل')) return 'figure';
  return 'doc';
}

/**
 * Appends a dropped keyword cleanly into the target quadrant text area,
 * preventing exact duplicate bullet lines while preserving any manual notes.
 */
export function appendKeywordToDraftBucket(
  draft: MethodologyDraftState,
  bucket: DraftBucketId,
  rawKeywordText: string,
  defaultDocumentLabel?: string | null,
): MethodologyDraftState {
  const snippet = rawKeywordText.trim();
  if (!snippet) return draft;

  const existing = draft[bucket] ?? '';
  const lines = extractBucketEntries(existing);

  let nextTags = draft.documentTags;
  if (defaultDocumentLabel && defaultDocumentLabel.trim()) {
    const key = makeEntryTagKey(bucket, snippet);
    if (!nextTags[key]) {
      nextTags = { ...nextTags, [key]: defaultDocumentLabel.trim() };
    }
  }

  if (lines.includes(snippet)) {
    return nextTags === draft.documentTags ? draft : { ...draft, documentTags: nextTags };
  }

  const trimmedExisting = existing.replace(/\s+$/g, '');
  const nextValue = trimmedExisting
    ? `${trimmedExisting}\n• ${snippet}`
    : `• ${snippet}`;

  return {
    ...draft,
    [bucket]: nextValue,
    documentTags: nextTags,
  };
}

export function updateDraftBucketText(
  draft: MethodologyDraftState,
  bucket: DraftBucketId,
  nextText: string,
): MethodologyDraftState {
  const nextDraft: MethodologyDraftState = {
    ...draft,
    [bucket]: nextText,
  };

  // Prune connectors whose source data item was deleted when editing `data`
  if (bucket === 'data') {
    const validData = new Set(extractBucketEntries(nextText));
    const keptConnectors = draft.connectors.filter((c) => validData.has(c.dataText));
    if (keptConnectors.length !== draft.connectors.length) {
      nextDraft.connectors = keptConnectors;
    }
  }

  return nextDraft;
}

/**
 * Assigns (or clears when docLabel is empty/null) a document reference (e.g. "شكل 1", "جدول 2")
 * for a specific dropped/extracted text item in a bucket.
 */
export function assignDocumentToEntry(
  draft: MethodologyDraftState,
  bucket: DraftBucketId,
  entryText: string,
  docLabel: string | null,
): MethodologyDraftState {
  const cleanEntry = entryText.trim();
  if (!cleanEntry) return draft;
  const key = makeEntryTagKey(bucket, cleanEntry);
  const cleanDoc = docLabel?.trim() ?? '';

  if (!cleanDoc) {
    if (!(key in draft.documentTags)) return draft;
    const nextTags = { ...draft.documentTags };
    delete nextTags[key];
    return { ...draft, documentTags: nextTags };
  }

  const isPreset = DOCUMENT_PRESETS.some((p) => p.labelAr === cleanDoc);
  const nextCustomDocs =
    !isPreset && !draft.customDocuments.includes(cleanDoc)
      ? [...draft.customDocuments, cleanDoc]
      : draft.customDocuments;

  return {
    ...draft,
    documentTags: {
      ...draft.documentTags,
      [key]: cleanDoc,
    },
    customDocuments: nextCustomDocs,
  };
}

export function getDocumentForEntry(
  draft: MethodologyDraftState,
  bucket: DraftBucketId,
  entryText: string,
): string | null {
  const key = makeEntryTagKey(bucket, entryText);
  return draft.documentTags[key] ?? null;
}

export function getAllAvailableDocuments(draft: MethodologyDraftState): DocumentPreset[] {
  const presets: DocumentPreset[] = [...DOCUMENT_PRESETS];
  const seen = new Set(presets.map((p) => p.labelAr));
  for (const label of draft.customDocuments) {
    const clean = label.trim();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    presets.push({
      id: `custom-${clean}`,
      labelAr: clean,
      kind: inferDocumentKind(clean),
    });
  }
  for (const label of Object.values(draft.documentTags)) {
    const clean = label.trim();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    presets.push({
      id: `custom-${clean}`,
      labelAr: clean,
      kind: inferDocumentKind(clean),
    });
  }
  for (const photo of draft.capturedDocuments ?? []) {
    const clean = photo.labelAr.trim();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    presets.push({
      id: `photo-${photo.id}`,
      labelAr: clean,
      kind: inferDocumentKind(clean),
    });
  }
  return presets;
}

/**
 * Adds a photographed textbook figure/table into the draft as a visual سند,
 * registers its label in customDocuments if needed, and appends a tagged reference
 * inside the `subject` (سندات) quadrant so it flows into the document summary & export.
 */
export function addCapturedDocumentPhoto(
  draft: MethodologyDraftState,
  params: {
    labelAr: string;
    noteAr?: string;
    dataUrl: string;
    source: 'camera' | 'upload';
    nowIso?: string;
  },
): MethodologyDraftState {
  const cleanLabel = params.labelAr.trim() || 'سند مصوّر';
  const cleanNote = (params.noteAr ?? '').trim();
  const dataUrl = params.dataUrl.trim();
  if (!dataUrl) return draft;

  const existingPhotos = draft.capturedDocuments ?? [];
  const photo: CapturedDocumentPhoto = {
    id: `docphoto-${Date.now().toString(36)}-${existingPhotos.length + 1}`,
    labelAr: cleanLabel,
    noteAr: cleanNote,
    dataUrl,
    capturedAtIso: params.nowIso ?? new Date().toISOString(),
    source: params.source,
  };

  const isPreset = DOCUMENT_PRESETS.some((p) => p.labelAr === cleanLabel);
  const nextCustomDocuments =
    !isPreset && !draft.customDocuments.includes(cleanLabel)
      ? [...draft.customDocuments, cleanLabel]
      : draft.customDocuments;

  const subjectSnippet = cleanNote
    ? `${cleanLabel}: ${cleanNote}`
    : `${cleanLabel} (صورة من الكتاب المدرسي)`;

  const withSubjectEntry = appendKeywordToDraftBucket(
    {
      ...draft,
      customDocuments: nextCustomDocuments,
      capturedDocuments: [...existingPhotos, photo],
    },
    'subject',
    subjectSnippet,
    cleanLabel,
  );

  return withSubjectEntry;
}

export function removeCapturedDocumentPhoto(
  draft: MethodologyDraftState,
  photoId: string,
): MethodologyDraftState {
  const existingPhotos = draft.capturedDocuments ?? [];
  const nextPhotos = existingPhotos.filter((p) => p.id !== photoId);
  if (nextPhotos.length === existingPhotos.length) return draft;
  return {
    ...draft,
    capturedDocuments: nextPhotos,
  };
}

export function addConclusionPoint(
  draft: MethodologyDraftState,
  rawText: string,
): MethodologyDraftState {
  const text = rawText.trim();
  if (!text) return draft;
  if (draft.conclusions.some((c) => c.text.trim() === text)) {
    return draft;
  }
  const id = `conc-${Date.now().toString(36)}-${draft.conclusions.length + 1}`;
  return {
    ...draft,
    conclusions: [...draft.conclusions, { id, text }],
  };
}

export function updateConclusionPoint(
  draft: MethodologyDraftState,
  conclusionId: string,
  nextText: string,
): MethodologyDraftState {
  return {
    ...draft,
    conclusions: draft.conclusions.map((c) =>
      c.id === conclusionId ? { ...c, text: nextText } : c,
    ),
  };
}

export function removeConclusionPoint(
  draft: MethodologyDraftState,
  conclusionId: string,
): MethodologyDraftState {
  return {
    ...draft,
    conclusions: draft.conclusions.filter((c) => c.id !== conclusionId),
    connectors: draft.connectors.filter((conn) => conn.conclusionId !== conclusionId),
  };
}

export function addConnector(
  draft: MethodologyDraftState,
  dataText: string,
  conclusionId: string,
  relation: ConnectorRelationId = 'leads_to',
): MethodologyDraftState {
  const cleanData = dataText.trim();
  if (!cleanData) return draft;
  const hasConclusion = draft.conclusions.some((c) => c.id === conclusionId);
  if (!hasConclusion) return draft;

  const exists = draft.connectors.some(
    (c) => c.dataText === cleanData && c.conclusionId === conclusionId,
  );
  if (exists) return draft;

  const id = `conn-${Date.now().toString(36)}-${draft.connectors.length + 1}`;
  return {
    ...draft,
    connectors: [
      ...draft.connectors,
      { id, dataText: cleanData, conclusionId, relation },
    ],
  };
}

export function updateConnectorRelation(
  draft: MethodologyDraftState,
  connectorId: string,
  relation: ConnectorRelationId,
): MethodologyDraftState {
  return {
    ...draft,
    connectors: draft.connectors.map((c) =>
      c.id === connectorId ? { ...c, relation } : c,
    ),
  };
}

export function removeConnector(
  draft: MethodologyDraftState,
  connectorId: string,
): MethodologyDraftState {
  return {
    ...draft,
    connectors: draft.connectors.filter((c) => c.id !== connectorId),
  };
}

/**
 * Returns only connectors whose source data item currently exists in `draft.data`
 * and whose target conclusion currently exists in `draft.conclusions`.
 */
export function getActiveConnectors(
  draft: MethodologyDraftState,
): DataConclusionConnector[] {
  const dataSet = new Set(extractBucketEntries(draft.data));
  const concSet = new Set(draft.conclusions.map((c) => c.id));
  return draft.connectors.filter(
    (c) => dataSet.has(c.dataText) && concSet.has(c.conclusionId),
  );
}

export interface DocumentSummaryEntry {
  bucket: DraftBucketId;
  text: string;
}

export interface DocumentSummaryGroup {
  documentLabel: string;
  kind: DocumentKind;
  entries: DocumentSummaryEntry[];
  countsByBucket: Record<DraftBucketId, number>;
  total: number;
  sharePercent: number;
}

export interface DocumentSummaryReport {
  groups: DocumentSummaryGroup[];
  unassignedCount: number;
  totalEntries: number;
  assignedCount: number;
}

/**
 * Aggregates all extracted items across the 4 quadrants grouped by assigned document
 * (شكل 1، جدول 2...) for the visual side summary panel.
 */
export function buildDocumentSummary(
  draft: MethodologyDraftState,
): DocumentSummaryReport {
  const byDoc = new Map<string, DocumentSummaryEntry[]>();
  let totalEntries = 0;
  let unassignedCount = 0;

  for (const meta of DRAFT_BUCKETS) {
    const entries = extractBucketEntries(draft[meta.id]);
    for (const text of entries) {
      totalEntries += 1;
      const doc = getDocumentForEntry(draft, meta.id, text);
      if (!doc) {
        unassignedCount += 1;
        continue;
      }
      const list = byDoc.get(doc) ?? [];
      list.push({ bucket: meta.id, text });
      byDoc.set(doc, list);
    }
  }

  const assignedCount = totalEntries - unassignedCount;
  const presetOrder = new Map<string, number>(
    DOCUMENT_PRESETS.map((p, idx) => [p.labelAr, idx]),
  );

  const groups: DocumentSummaryGroup[] = Array.from(byDoc.entries())
    .map(([documentLabel, entries]) => {
      const countsByBucket: Record<DraftBucketId, number> = {
        verb: 0,
        data: 0,
        subject: 0,
        constraint: 0,
      };
      for (const item of entries) {
        countsByBucket[item.bucket] += 1;
      }
      const sharePercent =
        assignedCount > 0 ? Math.round((entries.length / assignedCount) * 100) : 0;

      return {
        documentLabel,
        kind: inferDocumentKind(documentLabel),
        entries,
        countsByBucket,
        total: entries.length,
        sharePercent,
      };
    })
    .sort((a, b) => {
      const ia = presetOrder.get(a.documentLabel) ?? 999;
      const ib = presetOrder.get(b.documentLabel) ?? 999;
      if (ia !== ib) return ia - ib;
      return b.total - a.total;
    });

  return {
    groups,
    unassignedCount,
    totalEntries,
    assignedCount,
  };
}

export function countDraftEntries(draft: MethodologyDraftState): {
  total: number;
  filledBuckets: number;
  byBucket: Record<DraftBucketId, number>;
  conclusionsCount: number;
  connectorsCount: number;
} {
  const byBucket: Record<DraftBucketId, number> = {
    verb: 0,
    data: 0,
    subject: 0,
    constraint: 0,
  };
  let total = 0;
  let filledBuckets = 0;

  for (const meta of DRAFT_BUCKETS) {
    const entries = extractBucketEntries(draft[meta.id]);
    byBucket[meta.id] = entries.length;
    total += entries.length;
    if (entries.length > 0) filledBuckets += 1;
  }

  const conclusionsCount = draft.conclusions.filter((c) => c.text.trim().length > 0).length;
  const connectorsCount = getActiveConnectors(draft).length;

  return {
    total,
    filledBuckets,
    byBucket,
    conclusionsCount,
    connectorsCount,
  };
}

/**
 * Composes the 4 organized quadrants, document citations ([شكل 1]),
 * and logical data-to-conclusion connectors into a clean Arabic analysis scaffold.
 */
export function composeOrganizedAnalysisDraft(draft: MethodologyDraftState): string {
  const sections: string[] = [];

  for (const meta of DRAFT_BUCKETS) {
    const items = extractBucketEntries(draft[meta.id]);
    if (items.length === 0) continue;
    const formattedItems = items.map((text) => {
      const doc = getDocumentForEntry(draft, meta.id, text);
      return doc ? `${text} [${doc}]` : text;
    });
    sections.push(`${meta.titleAr}: ${formattedItems.join('، ')}.`);
  }

  const activeConnectors = getActiveConnectors(draft);
  const conclusionMap = new Map(draft.conclusions.map((c) => [c.id, c.text.trim()]));

  if (activeConnectors.length > 0) {
    const chains = activeConnectors
      .map((conn) => {
        const concText = conclusionMap.get(conn.conclusionId);
        if (!concText) return null;
        const doc = getDocumentForEntry(draft, 'data', conn.dataText);
        const rel = CONNECTOR_RELATION_MAP[conn.relation]?.labelAr ?? 'يؤدي إلى';
        const dataLabel = doc ? `${conn.dataText} [${doc}]` : conn.dataText;
        return `(${dataLabel}) ← ${rel} ← ${concText}`;
      })
      .filter((v): v is string => Boolean(v));

    if (chains.length > 0) {
      sections.push(`الربط المنطقي (معطيات ← استنتاج): ${chains.join('؛ ')}.`);
    }
  } else {
    const nonEmptyConclusions = draft.conclusions
      .map((c) => c.text.trim())
      .filter(Boolean);
    if (nonEmptyConclusions.length > 0) {
      sections.push(`الاستنتاج النهائي: ${nonEmptyConclusions.join('، ')}.`);
    }
  }

  return sections.join('\n');
}

export const METHODOLOGY_DRAFT_STORAGE_KEY = 'kunz_methodology_draft_v1';

function sanitizeLoadedDraft(obj: Record<string, unknown>): MethodologyDraftState {
  const documentTags: Record<string, string> = {};
  if (obj.documentTags && typeof obj.documentTags === 'object') {
    for (const [k, v] of Object.entries(obj.documentTags as Record<string, unknown>)) {
      if (typeof v === 'string' && v.trim()) {
        documentTags[k] = v.trim();
      }
    }
  }

  const conclusions: DraftConclusionItem[] = Array.isArray(obj.conclusions)
    ? obj.conclusions
        .filter(
          (item): item is DraftConclusionItem =>
            Boolean(item) &&
            typeof item === 'object' &&
            typeof (item as DraftConclusionItem).id === 'string' &&
            typeof (item as DraftConclusionItem).text === 'string',
        )
        .map((c) => ({ id: c.id, text: c.text }))
    : [];

  const connectors: DataConclusionConnector[] = Array.isArray(obj.connectors)
    ? obj.connectors
        .filter(
          (item): item is DataConclusionConnector =>
            Boolean(item) &&
            typeof item === 'object' &&
            typeof (item as DataConclusionConnector).id === 'string' &&
            typeof (item as DataConclusionConnector).dataText === 'string' &&
            typeof (item as DataConclusionConnector).conclusionId === 'string',
        )
        .map((c) => ({
          id: c.id,
          dataText: c.dataText,
          conclusionId: c.conclusionId,
          relation: VALID_RELATIONS.has(c.relation) ? c.relation : 'leads_to',
        }))
    : [];

  const customDocuments: string[] = Array.isArray(obj.customDocuments)
    ? obj.customDocuments.filter((d): d is string => typeof d === 'string' && d.trim().length > 0)
    : [];

  const capturedDocuments: CapturedDocumentPhoto[] = Array.isArray(obj.capturedDocuments)
    ? obj.capturedDocuments
        .filter(
          (item): item is CapturedDocumentPhoto =>
            Boolean(item) &&
            typeof item === 'object' &&
            typeof (item as CapturedDocumentPhoto).id === 'string' &&
            typeof (item as CapturedDocumentPhoto).labelAr === 'string' &&
            typeof (item as CapturedDocumentPhoto).dataUrl === 'string' &&
            (item as CapturedDocumentPhoto).dataUrl.startsWith('data:image/'),
        )
        .map((p) => ({
          id: p.id,
          labelAr: p.labelAr.trim() || 'سند مصوّر',
          noteAr: typeof p.noteAr === 'string' ? p.noteAr : '',
          dataUrl: p.dataUrl,
          capturedAtIso:
            typeof p.capturedAtIso === 'string'
              ? p.capturedAtIso
              : new Date().toISOString(),
          source: p.source === 'camera' ? 'camera' : 'upload',
        }))
    : [];

  return {
    verb: typeof obj.verb === 'string' ? obj.verb : '',
    data: typeof obj.data === 'string' ? obj.data : '',
    subject: typeof obj.subject === 'string' ? obj.subject : '',
    constraint: typeof obj.constraint === 'string' ? obj.constraint : '',
    documentTags,
    conclusions,
    connectors,
    customDocuments,
    capturedDocuments,
  };
}

export function loadMethodologyDraft(scopeKey = 'default'): MethodologyDraftState {
  const fallback = createEmptyMethodologyDraft();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(METHODOLOGY_DRAFT_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return fallback;
    const rec = (parsed as Record<string, unknown>)[scopeKey];
    if (!rec || typeof rec !== 'object') return fallback;
    return sanitizeLoadedDraft(rec as Record<string, unknown>);
  } catch {
    return fallback;
  }
}

export function saveMethodologyDraft(
  draft: MethodologyDraftState,
  scopeKey = 'default',
): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(METHODOLOGY_DRAFT_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : null;
    const store: Record<string, MethodologyDraftState> =
      parsed && typeof parsed === 'object'
        ? (parsed as Record<string, MethodologyDraftState>)
        : {};
    store[scopeKey] = draft;
    window.localStorage.setItem(METHODOLOGY_DRAFT_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore private mode / storage quota errors
  }
}

export interface SummaryCardEntry {
  text: string;
  documentLabel: string | null;
}

export interface SummaryCardChain {
  dataText: string;
  documentLabel: string | null;
  relationLabelAr: string;
  conclusionText: string;
}

export interface MethodologySummaryCardData {
  verbs: SummaryCardEntry[];
  dataItems: SummaryCardEntry[];
  subjects: SummaryCardEntry[];
  constraints: SummaryCardEntry[];
  conclusions: string[];
  logicalChains: SummaryCardChain[];
  documentGroupsCount: number;
  totalItems: number;
}

/**
 * Prepares a clean, structured snapshot of the user's analysis draft
 * (verbs, data + document citations, subjects, constraints, conclusions, and logical chains)
 * for rendering & exporting as a summary card image via html2canvas.
 */
export function buildSummaryCardData(
  draft: MethodologyDraftState,
): MethodologySummaryCardData {
  const mapEntries = (bucket: DraftBucketId): SummaryCardEntry[] =>
    extractBucketEntries(draft[bucket]).map((text) => ({
      text,
      documentLabel: getDocumentForEntry(draft, bucket, text),
    }));

  const verbs = mapEntries('verb');
  const dataItems = mapEntries('data');
  const subjects = mapEntries('subject');
  const constraints = mapEntries('constraint');
  const conclusions = draft.conclusions
    .map((c) => c.text.trim())
    .filter(Boolean);

  const concById = new Map(draft.conclusions.map((c) => [c.id, c.text.trim()]));
  const logicalChains: SummaryCardChain[] = getActiveConnectors(draft)
    .map((conn) => {
      const conclusionText = concById.get(conn.conclusionId) ?? '';
      if (!conclusionText) return null;
      return {
        dataText: conn.dataText,
        documentLabel: getDocumentForEntry(draft, 'data', conn.dataText),
        relationLabelAr: CONNECTOR_RELATION_MAP[conn.relation]?.labelAr ?? 'يؤدي إلى',
        conclusionText,
      };
    })
    .filter((v): v is SummaryCardChain => v !== null);

  const summaryReport = buildDocumentSummary(draft);

  return {
    verbs,
    dataItems,
    subjects,
    constraints,
    conclusions,
    logicalChains,
    documentGroupsCount: summaryReport.groups.length,
    totalItems:
      verbs.length +
      dataItems.length +
      subjects.length +
      constraints.length +
      conclusions.length,
  };
}

export const METHODOLOGY_HIGH_CONTRAST_KEY = 'kunz_methodology_high_contrast_v1';

export function loadMethodologyHighContrast(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(METHODOLOGY_HIGH_CONTRAST_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveMethodologyHighContrast(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      METHODOLOGY_HIGH_CONTRAST_KEY,
      enabled ? 'true' : 'false',
    );
  } catch {
    // Ignore private mode / storage quota errors
  }
}

