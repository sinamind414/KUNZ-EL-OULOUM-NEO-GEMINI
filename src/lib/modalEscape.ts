// src/lib/modalEscape.ts
// Pure foreground-modal detection helper so pressing Escape only closes
// the topmost open dialog when multiple modals/lightboxes are stacked.

export interface DialogLike {
  readonly id?: string;
}

/**
 * Determines whether `target` is the foreground (topmost) dialog among all
 * currently mounted dialogs. Highest z-index wins; ties break by DOM order
 * (the last mounted dialog is in front).
 */
export function isTopmostDialogElement<T extends DialogLike>(
  target: T | null,
  openDialogs: readonly T[],
  getZIndex: (el: T) => number,
): boolean {
  if (!target || openDialogs.length === 0) return false;
  if (openDialogs.length === 1) return openDialogs[0] === target;

  let topDialog: T | null = null;
  let topZ = -Infinity;

  for (const dialog of openDialogs) {
    const z = getZIndex(dialog);
    const safeZ = Number.isFinite(z) ? z : 0;
    if (safeZ >= topZ) {
      topZ = safeZ;
      topDialog = dialog;
    }
  }

  return topDialog === target;
}

/**
 * Browser helper: reads computed z-index for an HTMLElement (non-numeric -> 0).
 */
export function readElementZIndex(el: HTMLElement): number {
  if (typeof window === 'undefined' || typeof window.getComputedStyle !== 'function') {
    return 0;
  }
  const raw = window.getComputedStyle(el).zIndex;
  const parsed = Number.parseInt(raw, 10);
  return Number.isNaN(parsed) ? 0 : parsed;
}
