// src/lib/todayChecklist.ts
// Pure logic for "قائمة مهام اليوم" (Today's Checklist) in RubriqueSelectionScreen.
// Pulls scheduled daily tasks directly from ROADMAP_DAYS anchored on methodoState.current_day
// and persists same-day manual check-offs via encrypted localStorage.

import {
  ROADMAP_DAYS,
  todayIsoLocal,
  type RoadmapDay,
  type UserMethodoState,
} from './methodoEngine';
import { readEncryptedStorage, writeEncryptedStorage } from './secureLocalStorage';
import type { DomainId } from './programPhases';

const STORAGE_KEY = 'meftah_today_checklist_v1';

export interface TodayChecklistItem {
  id: string;
  dayNumber: number;
  titleAr: string;
  chapterLabelAr: string;
  chapterId: string;
  estMinutes: number;
  completedByRoadmap: boolean;
  roadmapDay: RoadmapDay;
}

export interface TodayChecklistSummary {
  total: number;
  completed: number;
  pct: number;
  allCompleted: boolean;
}

interface StoredChecklistPayload {
  dateIso: string;
  checkedIds: string[];
}

export interface BuildTodayChecklistOptions {
  maxItems?: number;
  allowedDomains?: DomainId[];
  unlockedChapterIds?: string[];
}

/**
 * Selects scheduled tasks from ROADMAP_DAYS anchored on the student's current_day.
 * Prioritizes today's scheduled day plus the next sequential unlocked tasks so the student
 * always has a crisp, actionable 3-task checklist before launching into deep revision.
 */
export function buildTodayChecklistItems(
  methodoState: Pick<UserMethodoState, 'current_day' | 'completed_days'>,
  roadmapDays: ReadonlyArray<RoadmapDay> = ROADMAP_DAYS,
  options: BuildTodayChecklistOptions = {},
): TodayChecklistItem[] {
  const { maxItems = 3, allowedDomains, unlockedChapterIds } = options;
  if (roadmapDays.length === 0 || maxItems <= 0) return [];

  const allowedDomainSet = allowedDomains ? new Set(allowedDomains) : null;
  const unlockedChapterSet = unlockedChapterIds ? new Set(unlockedChapterIds) : null;
  const completedDaySet = new Set(methodoState.completed_days);

  const isEligible = (day: RoadmapDay): boolean => {
    if (allowedDomainSet && day.domainId !== 'all' && !allowedDomainSet.has(day.domainId)) {
      return false;
    }
    if (
      unlockedChapterSet &&
      day.chapterId !== 'all' &&
      !unlockedChapterSet.has(day.chapterId)
    ) {
      return false;
    }
    return true;
  };

  const eligibleDays = roadmapDays.filter(isEligible);
  const pool = eligibleDays.length > 0 ? eligibleDays : [...roadmapDays];

  const startDay = Math.max(1, methodoState.current_day);
  const startIdx = pool.findIndex((d) => d.day >= startDay);
  const ordered: RoadmapDay[] =
    startIdx >= 0
      ? [...pool.slice(startIdx), ...pool.slice(0, startIdx)]
      : [...pool];

  // Put current_day or earliest upcoming uncompleted items first, keeping deterministic order
  const selected: RoadmapDay[] = [];
  const seenDays = new Set<number>();

  for (const day of ordered) {
    if (selected.length >= maxItems) break;
    if (seenDays.has(day.day)) continue;
    seenDays.add(day.day);
    selected.push(day);
  }

  return selected.map((d) => ({
    id: `roadmap-day-${d.day}`,
    dayNumber: d.day,
    titleAr: d.title_ar,
    chapterLabelAr: d.chapterLabelAr,
    chapterId: d.chapterId,
    estMinutes: Math.max(1, Math.round(d.est_sec / 60)),
    completedByRoadmap: completedDaySet.has(d.day),
    roadmapDay: d,
  }));
}

export function isTodayChecklistItemDone(
  item: TodayChecklistItem,
  checkedIds: ReadonlyArray<string>,
): boolean {
  return item.completedByRoadmap || checkedIds.includes(item.id);
}

export function toggleTodayChecklistItem(
  checkedIds: ReadonlyArray<string>,
  itemId: string,
): string[] {
  if (checkedIds.includes(itemId)) {
    return checkedIds.filter((id) => id !== itemId);
  }
  return [...checkedIds, itemId];
}

export function getTodayChecklistSummary(
  items: ReadonlyArray<TodayChecklistItem>,
  checkedIds: ReadonlyArray<string>,
): TodayChecklistSummary {
  const total = items.length;
  if (total === 0) {
    return { total: 0, completed: 0, pct: 0, allCompleted: false };
  }
  const completed = items.filter((item) => isTodayChecklistItemDone(item, checkedIds)).length;
  const pct = Math.round((completed / total) * 100);
  return {
    total,
    completed,
    pct,
    allCompleted: completed === total,
  };
}

export function hydrateTodayChecklistChecked(
  payload: Partial<StoredChecklistPayload> | null | undefined,
  todayIso = todayIsoLocal(),
): string[] {
  if (!payload || typeof payload !== 'object') return [];
  if (payload.dateIso !== todayIso) return [];
  if (!Array.isArray(payload.checkedIds)) return [];
  return Array.from(
    new Set(payload.checkedIds.filter((id): id is string => typeof id === 'string' && id.length > 0)),
  );
}

export function loadTodayChecklistChecked(todayIso = todayIsoLocal()): string[] {
  if (typeof window === 'undefined') return [];
  const result = readEncryptedStorage<Partial<StoredChecklistPayload>>(STORAGE_KEY);
  if (!result.ok) return [];
  return hydrateTodayChecklistChecked(result.data, todayIso);
}

export function saveTodayChecklistChecked(
  checkedIds: ReadonlyArray<string>,
  todayIso = todayIsoLocal(),
): void {
  if (typeof window === 'undefined') return;
  const payload: StoredChecklistPayload = {
    dateIso: todayIso,
    checkedIds: Array.from(new Set(checkedIds)),
  };
  writeEncryptedStorage(STORAGE_KEY, payload);
}
