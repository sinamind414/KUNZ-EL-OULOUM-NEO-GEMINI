// src/lib/scientificVizEngine.ts
// Pure responsive SVG-engine utilities for ScientificViz:
// preset mapping (protein synthesis schema, metabolic/enzyme graphs),
// zoom scale clamping, and coordinate projection math.

import type { UnitId } from './curriculumEngine';

export type ScientificVizPreset =
  | 'protein-synthesis'
  | 'metabolic-graph'
  | 'metabolic-schema'
  | 'enzyme-kinetics';

export interface ResolvedVizConfig {
  unitId: UnitId;
  mode: 'schema' | 'graph';
  subMode: string;
}

export const VIZ_ZOOM_MIN = 1;
export const VIZ_ZOOM_MAX = 1.75;
export const VIZ_ZOOM_STEP = 0.25;

export function clampVizZoom(scale: number): number {
  if (!Number.isFinite(scale)) return VIZ_ZOOM_MIN;
  const clamped = Math.min(VIZ_ZOOM_MAX, Math.max(VIZ_ZOOM_MIN, scale));
  return Math.round(clamped * 100) / 100;
}

export function stepVizZoom(currentScale: number, direction: 'in' | 'out' | 'reset'): number {
  if (direction === 'reset') return VIZ_ZOOM_MIN;
  const delta = direction === 'in' ? VIZ_ZOOM_STEP : -VIZ_ZOOM_STEP;
  return clampVizZoom(currentScale + delta);
}

export function formatZoomPercent(scale: number): string {
  return `${Math.round(clampVizZoom(scale) * 100)}%`;
}

/**
 * Resolves ergonomic presets (e.g., 'protein-synthesis' or 'metabolic-graph')
 * to the corresponding official 3AS BAC SVT unit, mode, and sub-mode.
 */
export function resolveVizPreset(
  preset?: ScientificVizPreset,
  unitId?: UnitId,
  mode?: 'schema' | 'graph',
  subMode?: string,
): ResolvedVizConfig {
  if (preset === 'protein-synthesis') {
    return { unitId: 'u1', mode: 'schema', subMode: subMode ?? 'default' };
  }
  if (preset === 'metabolic-graph') {
    return { unitId: 'u6', mode: 'graph', subMode: subMode ?? 'fermentation' };
  }
  if (preset === 'metabolic-schema') {
    return { unitId: 'u6', mode: 'schema', subMode: subMode ?? 'atp38' };
  }
  if (preset === 'enzyme-kinetics') {
    return { unitId: 'u3', mode: 'graph', subMode: subMode ?? 'substrate' };
  }
  return {
    unitId: unitId ?? 'u1',
    mode: mode ?? 'schema',
    subMode: subMode ?? 'default',
  };
}

/**
 * Projects a scientific value cleanly onto an SVG axis range [pixelStart, pixelEnd].
 */
export function mapValueToSvgCoord(
  value: number,
  domainMin: number,
  domainMax: number,
  pixelStart: number,
  pixelEnd: number,
): number {
  if (domainMax === domainMin) return pixelStart;
  const ratio = (value - domainMin) / (domainMax - domainMin);
  return Math.round((pixelStart + ratio * (pixelEnd - pixelStart)) * 10) / 10;
}
