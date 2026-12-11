// src/lib/methodologyDraftEngine.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DOCUMENT_PRESETS,
  DRAFT_BUCKETS,
  addConclusionPoint,
  addConnector,
  appendKeywordToDraftBucket,
  assignDocumentToEntry,
  buildDocumentSummary,
  buildSummaryCardData,
  composeOrganizedAnalysisDraft,
  countDraftEntries,
  createEmptyMethodologyDraft,
  getActiveConnectors,
  getDocumentForEntry,
  removeConclusionPoint,
  removeConnector,
  resolveDraftBucketFromDroppableId,
  updateConnectorRelation,
  updateDraftBucketText,
} from './methodologyDraftEngine';

test('DRAFT_BUCKETS defines all 4 organized Arabic quadrants in exact order (أفعال، معطيات، سندات، قيود)', () => {
  assert.deepEqual(
    DRAFT_BUCKETS.map((b) => b.titleAr),
    ['أفعال', 'معطيات', 'سندات', 'قيود'],
  );
  assert.equal(resolveDraftBucketFromDroppableId('draft-bucket-verb'), 'verb');
  assert.equal(resolveDraftBucketFromDroppableId('draft-bucket-data'), 'data');
  assert.equal(resolveDraftBucketFromDroppableId('draft-bucket-subject'), 'subject');
  assert.equal(resolveDraftBucketFromDroppableId('draft-bucket-constraint'), 'constraint');
  assert.equal(resolveDraftBucketFromDroppableId('lab-answer-textarea'), null);
});

test('appendKeywordToDraftBucket appends cleanly, skips exact duplicates, and updates counts accurately', () => {
  let draft = createEmptyMethodologyDraft();
  draft = appendKeywordToDraftBucket(draft, 'verb', 'فسّر');
  draft = appendKeywordToDraftBucket(draft, 'verb', 'استنتج');
  draft = appendKeywordToDraftBucket(draft, 'verb', 'فسّر'); // duplicate ignored
  draft = appendKeywordToDraftBucket(draft, 'data', 'نسبة الدمج 5% عند 8 µg/mL');
  draft = appendKeywordToDraftBucket(draft, 'constraint', 'باستغلالك للوثيقة 1');

  assert.equal(draft.verb, '• فسّر\n• استنتج');
  assert.equal(draft.data, '• نسبة الدمج 5% عند 8 µg/mL');

  const counts = countDraftEntries(draft);
  assert.equal(counts.total, 4);
  assert.equal(counts.filledBuckets, 3);
  assert.equal(counts.byBucket.verb, 2);
  assert.equal(counts.byBucket.data, 1);
  assert.equal(counts.byBucket.subject, 0);
  assert.equal(counts.byBucket.constraint, 1);
});

test('assignDocumentToEntry tags dropped entries with شكل 1 / جدول 2 and buildDocumentSummary groups them visually', () => {
  assert.ok(DOCUMENT_PRESETS.some((d) => d.labelAr === 'شكل 1'));
  assert.ok(DOCUMENT_PRESETS.some((d) => d.labelAr === 'جدول 2'));

  let draft = createEmptyMethodologyDraft();
  draft = appendKeywordToDraftBucket(draft, 'data', 'تثبيط دمج اليوريدين المشع إلى 5%');
  draft = appendKeywordToDraftBucket(draft, 'data', 'ثبات نشاط الإنزيم في الغياب عند 100%');
  draft = appendKeywordToDraftBucket(draft, 'subject', 'تأثير المضاد الحيوي ريفاميسين');
  draft = appendKeywordToDraftBucket(draft, 'constraint', 'دون ذكر مراحل الترجمة');

  draft = assignDocumentToEntry(draft, 'data', 'تثبيط دمج اليوريدين المشع إلى 5%', 'شكل 1');
  draft = assignDocumentToEntry(draft, 'subject', 'تأثير المضاد الحيوي ريفاميسين', 'شكل 1');
  draft = assignDocumentToEntry(draft, 'data', 'ثبات نشاط الإنزيم في الغياب عند 100%', 'جدول 2');

  assert.equal(
    getDocumentForEntry(draft, 'data', 'تثبيط دمج اليوريدين المشع إلى 5%'),
    'شكل 1',
  );
  assert.equal(
    getDocumentForEntry(draft, 'data', 'ثبات نشاط الإنزيم في الغياب عند 100%'),
    'جدول 2',
  );

  const summary = buildDocumentSummary(draft);
  assert.equal(summary.totalEntries, 4);
  assert.equal(summary.assignedCount, 3);
  assert.equal(summary.unassignedCount, 1);
  assert.equal(summary.groups.length, 2);
  assert.equal(summary.groups[0].documentLabel, 'شكل 1');
  assert.equal(summary.groups[0].total, 2);
  assert.equal(summary.groups[0].countsByBucket.data, 1);
  assert.equal(summary.groups[0].countsByBucket.subject, 1);
  assert.equal(summary.groups[0].sharePercent, 67);
  assert.equal(summary.groups[1].documentLabel, 'جدول 2');
  assert.equal(summary.groups[1].kind, 'table');
  assert.equal(summary.groups[1].total, 1);

  // Clearing a document tag moves the item back to unassigned
  draft = assignDocumentToEntry(draft, 'data', 'ثبات نشاط الإنزيم في الغياب عند 100%', null);
  assert.equal(
    getDocumentForEntry(draft, 'data', 'ثبات نشاط الإنزيم في الغياب عند 100%'),
    null,
  );
  assert.equal(buildDocumentSummary(draft).groups.length, 1);
});

test('data-to-conclusion connectors link, update relation, deduplicate, prune on removal, and compose cleanly', () => {
  let draft = createEmptyMethodologyDraft();
  draft = appendKeywordToDraftBucket(draft, 'verb', 'فسّر');
  draft = appendKeywordToDraftBucket(draft, 'data', 'انخفاض دمج اليوريدين إلى 5%');
  draft = appendKeywordToDraftBucket(draft, 'data', 'توقف تركيب ARNm');
  draft = assignDocumentToEntry(draft, 'data', 'انخفاض دمج اليوريدين إلى 5%', 'شكل 1');

  draft = addConclusionPoint(draft, 'الريفاميسين يثبط عملية الاستنساخ على مستوى النواة');
  assert.equal(draft.conclusions.length, 1);
  const concId = draft.conclusions[0].id;

  draft = addConnector(draft, 'انخفاض دمج اليوريدين إلى 5%', concId, 'proves');
  // Duplicate connection is ignored
  draft = addConnector(draft, 'انخفاض دمج اليوريدين إلى 5%', concId, 'leads_to');
  assert.equal(draft.connectors.length, 1);

  draft = addConnector(draft, 'توقف تركيب ARNm', concId, 'leads_to');
  assert.equal(getActiveConnectors(draft).length, 2);

  // Update relation on second connector
  draft = updateConnectorRelation(draft, draft.connectors[1].id, 'explains');
  assert.equal(draft.connectors[1].relation, 'explains');

  // Compose includes [شكل 1] citation and logical connector chains
  const composed = composeOrganizedAnalysisDraft(draft);
  assert.ok(composed.includes('أفعال: فسّر.'));
  assert.ok(composed.includes('انخفاض دمج اليوريدين إلى 5% [شكل 1]'));
  assert.ok(composed.includes('الربط المنطقي (معطيات ← استنتاج):'));
  assert.ok(composed.includes('يثبت أن'));
  assert.ok(composed.includes('الريفاميسين يثبط عملية الاستنساخ على مستوى النواة'));

  // Removing a connector works cleanly
  draft = removeConnector(draft, draft.connectors[1].id);
  assert.equal(draft.connectors.length, 1);

  // Removing the conclusion prunes attached connectors
  draft = removeConclusionPoint(draft, concId);
  assert.equal(draft.conclusions.length, 0);
  assert.equal(draft.connectors.length, 0);

  // Editing data text to remove an entry prunes orphaned connectors
  draft = addConclusionPoint(draft, 'استنتاج نهائي');
  draft = addConnector(draft, 'توقف تركيب ARNm', draft.conclusions[0].id, 'indicates');
  assert.equal(draft.connectors.length, 1);
  draft = updateDraftBucketText(draft, 'data', '• معطى جديد');
  assert.equal(draft.connectors.length, 0);
});

test('buildSummaryCardData produces a structured card snapshot with verbs, tagged data, subjects, constraints, conclusions, and chains', () => {
  let draft = createEmptyMethodologyDraft();
  draft = appendKeywordToDraftBucket(draft, 'verb', 'فسّر');
  draft = appendKeywordToDraftBucket(draft, 'verb', 'استنتج');
  draft = appendKeywordToDraftBucket(draft, 'data', 'انخفاض دمج اليوريدين إلى 5% عند 8 µg/mL');
  draft = appendKeywordToDraftBucket(draft, 'subject', 'المضاد الحيوي ريفاميسين');
  draft = appendKeywordToDraftBucket(draft, 'constraint', 'باستغلالك للشكل 1 فقط');
  draft = assignDocumentToEntry(
    draft,
    'data',
    'انخفاض دمج اليوريدين إلى 5% عند 8 µg/mL',
    'شكل 1',
  );
  draft = addConclusionPoint(draft, 'الريفاميسين يثبط عملية الاستنساخ بتثبيط ARN بوليميراز');
  draft = addConnector(
    draft,
    'انخفاض دمج اليوريدين إلى 5% عند 8 µg/mL',
    draft.conclusions[0].id,
    'proves',
  );

  const card = buildSummaryCardData(draft);
  assert.equal(card.verbs.length, 2);
  assert.equal(card.dataItems.length, 1);
  assert.equal(card.dataItems[0].documentLabel, 'شكل 1');
  assert.equal(card.subjects.length, 1);
  assert.equal(card.constraints.length, 1);
  assert.equal(card.conclusions.length, 1);
  assert.equal(card.logicalChains.length, 1);
  assert.equal(card.logicalChains[0].relationLabelAr, 'يثبت أن');
  assert.equal(card.logicalChains[0].documentLabel, 'شكل 1');
  assert.equal(card.documentGroupsCount, 1);
  assert.equal(card.totalItems, 6);
});

