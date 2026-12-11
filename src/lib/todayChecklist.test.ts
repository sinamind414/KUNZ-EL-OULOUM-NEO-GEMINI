// src/lib/todayChecklist.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { ROADMAP_DAYS } from './methodoEngine';
import {
  buildTodayChecklistItems,
  getTodayChecklistSummary,
  hydrateTodayChecklistChecked,
  isTodayChecklistItemDone,
  toggleTodayChecklistItem,
} from './todayChecklist';

test('buildTodayChecklistItems pulls 3 sequential scheduled tasks anchored at current_day from ROADMAP_DAYS', () => {
  const items = buildTodayChecklistItems(
    { current_day: 5, completed_days: [1, 2, 3, 4] },
    ROADMAP_DAYS,
    { maxItems: 3 },
  );

  assert.equal(items.length, 3);
  assert.deepEqual(
    items.map((i) => i.dayNumber),
    [5, 6, 7],
  );
  assert.equal(items[0].titleAr, ROADMAP_DAYS[4].title_ar);
  assert.equal(items[0].completedByRoadmap, false);
  assert.ok(items[0].estMinutes >= 1);
});

test('buildTodayChecklistItems respects unlockedChapterIds and allowedDomains without returning locked chapters', () => {
  // Day 36 is u4 (locked for free tier)
  const items = buildTodayChecklistItems(
    { current_day: 36, completed_days: [] },
    ROADMAP_DAYS,
    {
      maxItems: 3,
      allowedDomains: ['d1'],
      unlockedChapterIds: ['u1', 'u2', 'u3'],
    },
  );

  assert.equal(items.length, 3);
  for (const item of items) {
    assert.ok(
      ['u1', 'u2', 'u3', 'all'].includes(item.chapterId),
      `Expected unlocked chapter, got ${item.chapterId}`,
    );
  }
});

test('toggleTodayChecklistItem and getTodayChecklistSummary track check/uncheck and roadmap completion accurately', () => {
  const items = buildTodayChecklistItems(
    { current_day: 1, completed_days: [1] },
    ROADMAP_DAYS,
    { maxItems: 3 },
  );

  // Day 1 is already completed via completed_days
  assert.equal(isTodayChecklistItemDone(items[0], []), true);
  assert.equal(isTodayChecklistItemDone(items[1], []), false);

  let checked: string[] = [];
  assert.deepEqual(getTodayChecklistSummary(items, checked), {
    total: 3,
    completed: 1,
    pct: 33,
    allCompleted: false,
  });

  checked = toggleTodayChecklistItem(checked, items[1].id);
  checked = toggleTodayChecklistItem(checked, items[2].id);
  assert.deepEqual(getTodayChecklistSummary(items, checked), {
    total: 3,
    completed: 3,
    pct: 100,
    allCompleted: true,
  });

  // Unchecking item 2 drops completed count to 2/3
  checked = toggleTodayChecklistItem(checked, items[1].id);
  assert.equal(getTodayChecklistSummary(items, checked).completed, 2);
  assert.equal(getTodayChecklistSummary(items, checked).allCompleted, false);
});

test('hydrateTodayChecklistChecked keeps same-day checked items and resets on a new day', () => {
  assert.deepEqual(
    hydrateTodayChecklistChecked(
      { dateIso: '2026-11-27', checkedIds: ['roadmap-day-1', 'roadmap-day-1', 'roadmap-day-2'] },
      '2026-11-27',
    ),
    ['roadmap-day-1', 'roadmap-day-2'],
  );

  assert.deepEqual(
    hydrateTodayChecklistChecked(
      { dateIso: '2026-11-26', checkedIds: ['roadmap-day-1'] },
      '2026-11-27',
    ),
    [],
  );
});
