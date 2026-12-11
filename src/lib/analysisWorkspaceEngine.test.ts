// src/lib/analysisWorkspaceEngine.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ANALYSIS_WORKSPACE_STORAGE_KEY,
  WORKSPACE_TRAY_DROPPABLE_ID,
  autoOrganizeTrayCards,
  composeWorkspaceOutlineAr,
  countWorkspaceStats,
  createEmptyAnalysisWorkspace,
  moveWorkspaceCard,
  removeWorkspaceCard,
  reorderWorkspaceCardInLocation,
  resolveWorkspaceDroppableLocation,
  syncExtractedKeywordsToWorkspace,
  updateWorkspaceCardNote,
  upsertWorkspaceCard,
} from './analysisWorkspaceEngine';
import { containsUnsafePaymentData } from './sensitivePaymentMasker';
import type { DraggableKeywordItem } from './textSelectionHighlights';

test('syncExtractedKeywordsToWorkspace imports methodology cards without duplicating or resetting organized ones', () => {
  const initial = createEmptyAnalysisWorkspace();
  const extracted: DraggableKeywordItem[] = [
    { id: 'k1', text: 'حلّل', type: 'verb' },
    { id: 'k2', text: 'إنزيم AChE', type: 'data' },
    { id: 'k3', text: 'الوثيقة (2)', type: 'subject' },
  ];

  const synced = syncExtractedKeywordsToWorkspace(initial, extracted, 1000);
  assert.equal(synced.cards.length, 3);
  assert.equal(countWorkspaceStats(synced).trayCount, 3);

  // Move 'حلّل' into stage_problem
  const moved = moveWorkspaceCard(synced, synced.cards[0].id, 'stage_problem', 1005);
  assert.equal(countWorkspaceStats(moved).byStage.stage_problem, 1);
  assert.equal(countWorkspaceStats(moved).trayCount, 2);

  // Sync again with duplicate + 1 new item
  const syncedAgain = syncExtractedKeywordsToWorkspace(
    moved,
    [...extracted, { id: 'k4', text: 'باستغلال الوثيقة', type: 'constraint' }],
    1010,
  );
  assert.equal(syncedAgain.cards.length, 4);
  const verbCard = syncedAgain.cards.find((c) => c.text === 'حلّل');
  assert.equal(verbCard?.location, 'stage_problem');
});

test('move, reorder, note editing, and outline composition work end-to-end', () => {
  let ws = createEmptyAnalysisWorkspace();
  ws = upsertWorkspaceCard(ws, {
    text: 'فسّر آلية السارين',
    category: 'verb',
    location: 'stage_problem',
    nowMs: 2000,
  });
  ws = upsertWorkspaceCard(ws, {
    text: 'باستغلال الوثيقة (2)',
    category: 'constraint',
    location: 'stage_problem',
    nowMs: 2001,
  });
  ws = upsertWorkspaceCard(ws, {
    text: 'تثبيط AChE وتراكم الأستيل كولين',
    category: 'data',
    location: 'stage_synthesis',
    noteAr: 'يؤدي إلى استمرار فتح قنوات Na+',
    nowMs: 2002,
  });

  // Reorder second card in stage_problem to move up
  const secondId = ws.cards[1].id;
  ws = reorderWorkspaceCardInLocation(ws, secondId, 'up', 2005);
  const stage1Cards = ws.cards.filter((c) => c.location === 'stage_problem');
  assert.equal(stage1Cards[0].text, 'باستغلال الوثيقة (2)');
  assert.equal(stage1Cards[1].text, 'فسّر آلية السارين');

  // Update note on first card
  ws = updateWorkspaceCardNote(ws, stage1Cards[0].id, 'شرط إلزامي', 2006);

  const outline = composeWorkspaceOutlineAr(ws);
  assert.match(outline, /1\. تفكيك التعليمة والمشكل:/);
  assert.match(outline, /باستغلال الوثيقة \(2\) ← شرط إلزامي/);
  assert.match(outline, /3\. الربط والتركيب والاستنتاج:/);
  assert.match(outline, /تثبيط AChE وتراكم الأستيل كولين ← يؤدي إلى استمرار فتح قنوات Na\+/);

  // Delete a card
  ws = removeWorkspaceCard(ws, secondId, 2007);
  assert.equal(ws.cards.length, 2);
});

test('autoOrganizeTrayCards sorts tray cards into recommended BAC stages', () => {
  let ws = createEmptyAnalysisWorkspace();
  ws = syncExtractedKeywordsToWorkspace(
    ws,
    [
      { id: 'a', text: 'قارن', type: 'verb' },
      { id: 'b', text: 'اليوريدين المشع', type: 'data' },
      { id: 'c', text: 'الشكل (أ)', type: 'subject' },
      { id: 'd', text: 'دون تفسير', type: 'constraint' },
    ],
    3000,
  );
  const organized = autoOrganizeTrayCards(ws, 3010);
  const stats = countWorkspaceStats(organized);
  assert.equal(stats.trayCount, 0);
  assert.equal(stats.byStage.stage_problem, 2);
  assert.equal(stats.byStage.stage_evidence, 2);
});

test('resolveWorkspaceDroppableLocation maps all workspace droppable IDs accurately', () => {
  assert.equal(resolveWorkspaceDroppableLocation(WORKSPACE_TRAY_DROPPABLE_ID), 'tray');
  assert.equal(resolveWorkspaceDroppableLocation('workspace-stage-problem'), 'stage_problem');
  assert.equal(resolveWorkspaceDroppableLocation('workspace-stage-evidence'), 'stage_evidence');
  assert.equal(resolveWorkspaceDroppableLocation('workspace-stage-synthesis'), 'stage_synthesis');
  assert.equal(resolveWorkspaceDroppableLocation('draft-bucket-verb'), null);
});

test('serialized workspace state never triggers sensitivePaymentMasker PAN purge', () => {
  let ws = createEmptyAnalysisWorkspace();
  const sampleNow = 1796042801234;
  ws = syncExtractedKeywordsToWorkspace(
    ws,
    Array.from({ length: 15 }, (_, i) => ({
      id: `k-${i}`,
      text: `فكرة علمية رقم ${i + 1}`,
      type: i % 2 === 0 ? 'verb' : 'data',
    })),
    sampleNow,
  );
  const organized = autoOrganizeTrayCards(ws, sampleNow + 20);
  const serialized = JSON.stringify({ default: organized });
  assert.equal(
    containsUnsafePaymentData(ANALYSIS_WORKSPACE_STORAGE_KEY, serialized),
    false,
  );
});

