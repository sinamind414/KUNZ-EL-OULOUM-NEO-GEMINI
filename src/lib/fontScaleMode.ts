// src/lib/fontScaleMode.ts
// Réglage persistant de la taille de police (Passe 2 — Confort visuel) :
// 3 niveaux appliqués via `html[data-font-scale]` (voir index.css) :
//   عادي = 16px · كبير = 18px · كبير جداً = 21px (taille racine rem).
// Patron aligné sur src/lib/absoluteFocusMode.ts (load/save localStorage).

export type FontScaleLevel = 'normal' | 'large' | 'xlarge';

export const FONT_SCALE_STORAGE_KEY = 'kunz_font_scale_v1';

export const FONT_SCALE_ORDER: readonly FontScaleLevel[] = [
  'normal',
  'large',
  'xlarge',
];

export const FONT_SCALE_LABELS_AR: Record<FontScaleLevel, string> = {
  normal: 'عادي',
  large: 'كبير',
  xlarge: 'كبير جداً',
};

/** Taille de police racine (px) appliquée sur <html> pour chaque niveau. */
export const FONT_SCALE_ROOT_PX: Record<FontScaleLevel, number> = {
  normal: 16,
  large: 18,
  xlarge: 21,
};

export const DEFAULT_FONT_SCALE_LEVEL: FontScaleLevel = 'normal';

export interface FontScaleStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function resolveStorage(
  storage?: FontScaleStorageLike,
): FontScaleStorageLike | null {
  if (storage) return storage;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function isFontScaleLevel(value: unknown): value is FontScaleLevel {
  return value === 'normal' || value === 'large' || value === 'xlarge';
}

export function loadFontScaleLevel(
  storage?: FontScaleStorageLike,
): FontScaleLevel {
  const store = resolveStorage(storage);
  if (!store) return DEFAULT_FONT_SCALE_LEVEL;
  try {
    const raw = store.getItem(FONT_SCALE_STORAGE_KEY);
    if (!raw) return DEFAULT_FONT_SCALE_LEVEL;
    const parsed = JSON.parse(raw) as { level?: unknown } | string;
    const candidate =
      typeof parsed === 'string' ? parsed : parsed?.level;
    return isFontScaleLevel(candidate)
      ? candidate
      : DEFAULT_FONT_SCALE_LEVEL;
  } catch {
    return DEFAULT_FONT_SCALE_LEVEL;
  }
}

export function saveFontScaleLevel(
  level: FontScaleLevel,
  storage?: FontScaleStorageLike,
): void {
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    store.setItem(
      FONT_SCALE_STORAGE_KEY,
      JSON.stringify({ level, savedAtIso: new Date().toISOString() }),
    );
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

/** أ- / أ+ : déplace le niveau d'un cran, borné aux extrémités. */
export function stepFontScaleLevel(
  level: FontScaleLevel,
  delta: 1 | -1,
): FontScaleLevel {
  const idx = FONT_SCALE_ORDER.indexOf(level);
  const next = Math.min(
    FONT_SCALE_ORDER.length - 1,
    Math.max(0, (idx < 0 ? 0 : idx) + delta),
  );
  return FONT_SCALE_ORDER[next];
}

/** Pose `data-font-scale` sur la racine (document.documentElement par défaut). */
export function applyFontScaleLevelToRoot(
  level: FontScaleLevel,
  root?: { dataset: Record<string, string | undefined> } | null,
): void {
  const target =
    root ??
    (typeof document !== 'undefined' ? document.documentElement : null);
  if (!target) return;
  target.dataset.fontScale = level;
}
