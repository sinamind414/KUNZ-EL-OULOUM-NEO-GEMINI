// src/components/ManhadjiyaVisualDocumentCard.tsx
// Clean, publication-grade scientific document stage used across Manhadjiya P0 screens:
// renders the exact SVG graph/oscilloscope/diagram AND the verified Arabic textbook plate
// with fullscreen HD zoom (PlateLightbox) — zero pill clutter, strict light/dark parity.

import { BarChart3 } from 'lucide-react';
import type { ResolvedP0VisualBundle } from '../lib/manhadjiyaP0Visuals';
import { DrillSvgGraphs } from './DrillSvgGraphs';
import { ManhadjiyaP0SvgGraphs } from './ManhadjiyaP0SvgGraphs';
import { CompactPlateStrip } from './PlateLightbox';

interface ManhadjiyaVisualDocumentCardProps {
  bundle: ResolvedP0VisualBundle | null;
  compact?: boolean;
  testId?: string;
}

export function ManhadjiyaVisualDocumentCard({
  bundle,
  compact = false,
  testId = 'manhadjiya-p0-visual-doc',
}: ManhadjiyaVisualDocumentCardProps) {
  if (!bundle) return null;

  const { spec, plates } = bundle;
  const primaryPlate = plates[0];
  const extraPlates = plates.slice(1);
  const hasGraph = Boolean(spec.drillGraphId || spec.customGraphId);

  return (
    <figure
      data-testid={testId}
      data-no-swipe="true"
      className="min-w-0 max-w-full space-y-2.5 overflow-hidden rounded-xl border border-stone-200 bg-white p-3 dark:border-slate-700/90 dark:bg-slate-900"
    >
      {/* Clean unboxed editorial header (no pill clutter) */}
      <figcaption className="min-w-0 space-y-0.5 border-b border-stone-100 pb-2 dark:border-slate-800">
        <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-teal-800 dark:text-teal-300">
          <BarChart3 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{spec.figureLabelAr}</span>
        </div>
        <p className="text-xs font-extrabold leading-snug text-stone-950 dark:text-white">
          {spec.titleAr}
        </p>
      </figcaption>

      {/* Primary Scientific SVG Curve / Oscilloscope / Gel / Bar Chart */}
      {hasGraph && (
        <div
          data-testid={`${testId}-graph`}
          className="overflow-hidden rounded-lg border border-stone-200/80 bg-stone-50/50 p-1.5 dark:border-slate-800 dark:bg-slate-950"
        >
          {spec.customGraphId ? (
            <ManhadjiyaP0SvgGraphs
              graphId={spec.customGraphId}
              titleAr={spec.titleAr}
            />
          ) : spec.drillGraphId ? (
            <DrillSvgGraphs
              graphId={spec.drillGraphId}
              titleAr={spec.titleAr}
            />
          ) : null}
        </div>
      )}

      {/* Verified Official Arabic Plate Thumbnail + Fullscreen HD Zoom Lightbox */}
      {primaryPlate && (
        <CompactPlateStrip
          plate={primaryPlate}
          extraPlates={extraPlates}
          labelAr="الصورة واللوحة المرجعية للوثيقة (اضغط للتكبير HD)"
          compact={compact}
          testId={`${testId}-plate`}
        />
      )}

      {/* Short non-spoiling reading cue */}
      <p className="text-[11px] font-semibold leading-relaxed text-stone-600 dark:text-slate-400">
        {spec.captionAr}
      </p>
    </figure>
  );
}
