// src/lib/gestureControlEngine.ts
// Pure, deterministic logic for GestureControl inside SmartTextHighlighter:
// - Long-press threshold presets (سريع / عادي / مريح) for mobile & touch ergonomics
// - Movement tolerance checks so vertical scrolling never triggers accidental highlights
// - Viewport-clamped floating palette positioning (never clips on 390px mobile or desktop)
// - Color highlight & erase application helpers bridged to smartTextHighlighterEngine

import {
  applySmartSpan,
  removeSmartSpan,
  type SmartHighlightCategory,
  type SmartHighlightSpan,
} from './smartTextHighlighterEngine';

export type GestureSensitivityId = 'fast' | 'normal' | 'relaxed';

export interface GestureSensitivityPreset {
  id: GestureSensitivityId;
  labelAr: string;
  delayMs: number;
  tolerancePx: number;
}

export const GESTURE_SENSITIVITY_PRESETS: readonly GestureSensitivityPreset[] = [
  { id: 'fast', labelAr: 'سريع (300ms)', delayMs: 300, tolerancePx: 10 },
  { id: 'normal', labelAr: 'متوازن (420ms)', delayMs: 420, tolerancePx: 10 },
  { id: 'relaxed', labelAr: 'مريح (600ms)', delayMs: 600, tolerancePx: 12 },
] as const;

export const DEFAULT_LONG_PRESS_DELAY_MS = 420;
export const DEFAULT_LONG_PRESS_TOLERANCE_PX = 10;

export function getGestureSensitivityPreset(
  id: GestureSensitivityId,
): GestureSensitivityPreset {
  return (
    GESTURE_SENSITIVITY_PRESETS.find((p) => p.id === id) ??
    GESTURE_SENSITIVITY_PRESETS[1]
  );
}

/**
 * Checks whether finger/pointer drift during a long-press remains within the
 * allowable radius. Exceeding tolerance cancels the hold so normal mobile scroll works.
 */
export function isGestureMoveWithinTolerance(
  startX: number,
  startY: number,
  currentX: number,
  currentY: number,
  tolerancePx: number = DEFAULT_LONG_PRESS_TOLERANCE_PX,
): boolean {
  const dx = currentX - startX;
  const dy = currentY - startY;
  return Math.hypot(dx, dy) <= Math.max(0, tolerancePx);
}

/**
 * Computes normalized 0..1 progress for the visual hold indicator ring.
 */
export function computeLongPressProgress(
  elapsedMs: number,
  delayMs: number = DEFAULT_LONG_PRESS_DELAY_MS,
): number {
  if (delayMs <= 0) return 1;
  const ratio = elapsedMs / delayMs;
  if (!Number.isFinite(ratio)) return 0;
  return Math.max(0, Math.min(1, ratio));
}

export interface RectLike {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface GestureMenuPlacement {
  left: number;
  top: number;
  placement: 'above' | 'below';
  arrowLeftPx: number;
}

/**
 * Computes viewport-safe fixed coordinates for the floating GestureControl palette
 * anchored to the pressed word token. Automatically flips below when near the top edge
 * and clamps horizontally with a safety margin so it never overflows 390px mobile screens.
 */
export function computeGestureMenuPosition(params: {
  anchorRect: RectLike;
  viewportWidth: number;
  viewportHeight: number;
  menuWidth?: number;
  menuHeight?: number;
  margin?: number;
  gap?: number;
}): GestureMenuPlacement {
  const margin = params.margin ?? 12;
  const gap = params.gap ?? 10;
  const maxAvailableWidth = Math.max(220, params.viewportWidth - margin * 2);
  const menuWidth = Math.min(params.menuWidth ?? 316, maxAvailableWidth);
  const menuHeight = params.menuHeight ?? 148;

  const anchorCenterX = params.anchorRect.left + params.anchorRect.width / 2;
  const rawLeft = anchorCenterX - menuWidth / 2;
  const clampedLeft = Math.max(
    margin,
    Math.min(rawLeft, params.viewportWidth - menuWidth - margin),
  );

  const spaceAbove = params.anchorRect.top - margin;
  const spaceBelow =
    params.viewportHeight - (params.anchorRect.top + params.anchorRect.height) - margin;

  let placement: 'above' | 'below' = 'above';
  let top = params.anchorRect.top - menuHeight - gap;

  if (spaceAbove < menuHeight + gap && spaceBelow >= spaceAbove) {
    placement = 'below';
    top = params.anchorRect.top + params.anchorRect.height + gap;
  }

  const clampedTop = Math.max(
    margin,
    Math.min(top, params.viewportHeight - menuHeight - margin),
  );

  const arrowLeftPx = Math.max(
    20,
    Math.min(menuWidth - 20, Math.round(anchorCenterX - clampedLeft)),
  );

  return {
    left: Math.round(clampedLeft),
    top: Math.round(clampedTop),
    placement,
    arrowLeftPx,
  };
}

export type GestureHighlightAction = SmartHighlightCategory | 'erase';

/**
 * Applies a color selection or erase action chosen from the GestureControl floating palette.
 */
export function resolveGestureHighlightAction(
  spans: readonly SmartHighlightSpan[],
  start: number,
  end: number,
  action: GestureHighlightAction,
): SmartHighlightSpan[] {
  if (action === 'erase') {
    return removeSmartSpan(spans, start, end);
  }
  return applySmartSpan(spans, start, end, action);
}
