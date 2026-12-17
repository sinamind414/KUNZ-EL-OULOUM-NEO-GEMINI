// src/lib/streakVisibility.ts
// Préférence persistante d'affichage de la série quotidienne (Passe 2) :
// l'élève peut masquer la streak (إخفاء السلسلة اليومية) pour la rendre
// 100 % optionnelle et non anxiogène. Défaut : visible (comportement actuel).

export const STREAK_VISIBILITY_STORAGE_KEY = 'kunz_streak_visible_v1';

export const DEFAULT_STREAK_VISIBLE = true;

export interface StreakVisibilityStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function resolveStorage(
  storage?: StreakVisibilityStorageLike,
): StreakVisibilityStorageLike | null {
  if (storage) return storage;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadStreakVisible(
  storage?: StreakVisibilityStorageLike,
): boolean {
  const store = resolveStorage(storage);
  if (!store) return DEFAULT_STREAK_VISIBLE;
  try {
    const raw = store.getItem(STREAK_VISIBILITY_STORAGE_KEY);
    if (!raw) return DEFAULT_STREAK_VISIBLE;
    const parsed = JSON.parse(raw) as { visible?: unknown } | boolean;
    if (typeof parsed === 'boolean') return parsed;
    return typeof parsed?.visible === 'boolean'
      ? parsed.visible
      : DEFAULT_STREAK_VISIBLE;
  } catch {
    return DEFAULT_STREAK_VISIBLE;
  }
}

export function saveStreakVisible(
  visible: boolean,
  storage?: StreakVisibilityStorageLike,
): void {
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    store.setItem(
      STREAK_VISIBILITY_STORAGE_KEY,
      JSON.stringify({ visible: Boolean(visible) }),
    );
  } catch {
    // Ignore storage quota or private-mode errors
  }
}
