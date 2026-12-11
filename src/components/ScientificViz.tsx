// src/components/ScientificViz.tsx
// Responsive, scalable SVG engine for interactive biological diagrams (protein synthesis,
// protein structure, enzyme induced-fit, immunity, synapse, chloroplast/38 ATP) and
// metabolic/physiological graphs across all 6 Algerian 3AS BAC SVT units.

import { useEffect, useId, useState, type RefObject } from 'react';
import {
  ChevronDown,
  Info,
  RotateCcw,
  Table2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { UnitId } from '../lib/curriculumEngine';
import {
  getGraphInteractivePoints,
  getUnitScientificVisual,
} from '../data/scientificVisualsData';
import {
  VIZ_ZOOM_MAX,
  VIZ_ZOOM_MIN,
  formatZoomPercent,
  resolveVizPreset,
  stepVizZoom,
  type ScientificVizPreset,
} from '../lib/scientificVizEngine';
import { ScientificSvgGraphs } from './ScientificSvgGraphs';
import { ScientificSvgSchemas } from './ScientificSvgSchemas';

export type ScientificVizMode = 'schema' | 'graph';

export interface ScientificVizProps {
  /** Optional ergonomic preset such as 'protein-synthesis' or 'metabolic-graph' */
  preset?: ScientificVizPreset;
  unitId?: UnitId;
  mode?: ScientificVizMode;
  subMode?: string;
  hideLabels?: boolean;
  revealedIds?: readonly number[];
  onRevealId?: (id: number) => void;
  svgRef?: RefObject<SVGSVGElement | null>;
  compact?: boolean;
  className?: string;
}

export function ScientificViz({
  preset,
  unitId,
  mode,
  subMode,
  hideLabels = false,
  revealedIds = [],
  onRevealId,
  svgRef,
  compact = false,
  className = '',
}: ScientificVizProps) {
  const resolved = resolveVizPreset(preset, unitId, mode, subMode);
  const spec = getUnitScientificVisual(resolved.unitId);
  const captionId = useId();
  const descId = useId();

  const points = getGraphInteractivePoints(resolved.unitId, resolved.subMode);
  const [selectedPointId, setSelectedPointId] = useState<string>(points[0]?.id ?? '');
  const [selectedSchemaStepId, setSelectedSchemaStepId] = useState<number>(1);
  const [zoomScale, setZoomScale] = useState<number>(VIZ_ZOOM_MIN);
  const [showAccessibleTable, setShowAccessibleTable] = useState(false);

  // Reset interactive inspection & zoom cleanly when unit, mode, or sub-mode changes
  useEffect(() => {
    const nextPoints = getGraphInteractivePoints(resolved.unitId, resolved.subMode);
    setSelectedPointId(nextPoints[0]?.id ?? '');
    setSelectedSchemaStepId(1);
    setZoomScale(VIZ_ZOOM_MIN);
    setShowAccessibleTable(false);
  }, [resolved.unitId, resolved.mode, resolved.subMode]);

  const activePoint =
    points.find((p) => p.id === selectedPointId) ?? points[0] ?? null;

  const activeSchemaLabel =
    spec.schema.recallLabels.find((item) => item.id === selectedSchemaStepId) ??
    spec.schema.recallLabels[0] ??
    null;

  const isActiveSchemaStepMasked =
    hideLabels &&
    activeSchemaLabel !== null &&
    !revealedIds.includes(activeSchemaLabel.id);

  const titleAr =
    resolved.mode === 'graph' ? spec.graph.titleAr : spec.schema.titleAr;
  const descAr =
    resolved.mode === 'graph' ? spec.graph.takeawayAr : spec.schema.takeawayAr;

  const handleSchemaNodeInteract = (id: number) => {
    setSelectedSchemaStepId(id);
    if (hideLabels && onRevealId) {
      onRevealId(id);
    }
  };

  return (
    <figure
      data-testid="scientific-viz"
      aria-labelledby={captionId}
      aria-describedby={descId}
      className={`w-full max-w-full ${className}`.trim()}
    >
      {/* Screen-reader accessible title & long description */}
      <figcaption id={captionId} className="sr-only">
        {titleAr}
      </figcaption>
      <p id={descId} className="sr-only">
        {descAr}
      </p>

      {/* Responsive, Scalable SVG Viewport Engine */}
      <div
        data-testid="scientific-visual-stage"
        className="w-full overflow-hidden rounded-xl border border-stone-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-950"
      >
        {/* Inline Scalable SVG Zoom Controls Bar */}
        {!compact && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 bg-stone-50/70 px-2.5 py-1.5 dark:border-slate-800/80 dark:bg-slate-900/60">
            <span className="text-[11px] font-bold text-stone-600 dark:text-slate-400">
              {resolved.mode === 'graph'
                ? 'منحنى تفاعلي متجهي (SVG)'
                : 'مخطط بيولوجي تفاعلي (SVG)'}
            </span>
            <div
              role="group"
              aria-label="التحكم في مقياس الرسم المتجهي"
              className="inline-flex items-center gap-1"
            >
              <button
                type="button"
                aria-label="تصغير الرسم"
                disabled={zoomScale <= VIZ_ZOOM_MIN}
                onClick={() => setZoomScale((z) => stepVizZoom(z, 'out'))}
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-700 transition-colors hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <span
                data-testid="scientific-viz-zoom-level"
                dir="ltr"
                className="min-w-[44px] text-center text-[11px] font-extrabold text-stone-700 tabular-nums dark:text-slate-300"
              >
                {formatZoomPercent(zoomScale)}
              </span>
              <button
                type="button"
                aria-label="تكبير الرسم"
                disabled={zoomScale >= VIZ_ZOOM_MAX}
                onClick={() => setZoomScale((z) => stepVizZoom(z, 'in'))}
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-700 transition-colors hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              {zoomScale > VIZ_ZOOM_MIN && (
                <button
                  type="button"
                  aria-label="إعادة المقياس إلى 100%"
                  onClick={() => setZoomScale(stepVizZoom(zoomScale, 'reset'))}
                  className="inline-flex h-7 items-center gap-1 rounded-lg border border-stone-200 bg-white px-2 text-[10.5px] font-extrabold text-stone-700 transition-colors hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  <span dir="ltr">100%</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Vector-sharp scalable canvas (scrolls cleanly inside container when zoomed > 100%) */}
        <div className="w-full overflow-x-auto p-1.5 sm:p-2.5">
          <div
            className="mx-auto transition-[width] duration-150 ease-out"
            style={{ width: `${Math.round(zoomScale * 100)}%` }}
          >
            {resolved.mode === 'graph' ? (
              <ScientificSvgGraphs
                unitId={resolved.unitId}
                subMode={resolved.subMode}
                svgRef={svgRef}
              />
            ) : (
              <ScientificSvgSchemas
                unitId={resolved.unitId}
                subMode={resolved.subMode}
                hideLabels={hideLabels}
                revealedIds={revealedIds}
                onRevealId={handleSchemaNodeInteract}
                svgRef={svgRef}
              />
            )}
          </div>
        </div>
      </div>

      {/* Interactive Schema Step Inspector (Schema mode, non-compact, when not masked) */}
      {resolved.mode === 'schema' && !compact && activeSchemaLabel && (
        <div className="mt-2.5 space-y-2">
          <div
            role="group"
            aria-label="خطوات المخطط التفاعلية"
            className="flex flex-wrap items-center gap-1.5"
          >
            <span className="text-[11px] font-extrabold text-stone-600 dark:text-slate-400">
              استكشف العناصر:
            </span>
            {spec.schema.recallLabels.map((item) => {
              const isSelected = selectedSchemaStepId === item.id;
              const isMasked = hideLabels && !revealedIds.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleSchemaNodeInteract(item.id)}
                  className={`min-h-[32px] rounded-lg border px-2.5 py-1 text-[11px] font-extrabold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
                    isSelected
                      ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                      : isMasked
                        ? 'border-amber-400 bg-amber-50 text-amber-900 hover:bg-amber-100 dark:hover:bg-amber-500/20 dark:border-amber-500/60 dark:bg-amber-950/40 dark:text-amber-200'
                        : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {isMasked ? `بيان ${item.id} ؟` : `${item.id}. ${item.termAr}`}
                </button>
              );
            })}
          </div>

          <div
            role="status"
            aria-live="polite"
            data-testid="scientific-viz-schema-readout"
            className="flex items-start gap-2 rounded-xl border border-teal-200/80 bg-white px-3 py-2 text-xs dark:border-teal-500/30 dark:bg-slate-900"
          >
            <Info
              className="mt-0.5 h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400"
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <span className="font-extrabold text-teal-800 dark:text-teal-300">
                {isActiveSchemaStepMasked
                  ? `العنصر (${activeSchemaLabel.id}) مخفي — اضغط عليه للكشف: `
                  : `${activeSchemaLabel.id}. ${activeSchemaLabel.termAr}: `}
              </span>
              <span className="font-medium text-stone-800 dark:text-slate-200">
                {activeSchemaLabel.roleAr}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Graph Point Inspector + Accessible Data Table (Graph mode, non-compact) */}
      {resolved.mode === 'graph' && !compact && points.length > 0 && (
        <div className="mt-2.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              role="group"
              aria-label="نقاط المنحنى التفاعلية"
              className="flex flex-wrap gap-1.5"
            >
              {points.map((pt) => {
                const isSelected = activePoint?.id === pt.id;
                return (
                  <button
                    key={pt.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setSelectedPointId(pt.id)}
                    className={`min-h-[34px] rounded-lg border px-2.5 py-1 text-[11px] font-extrabold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
                      isSelected
                        ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                        : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span dir="ltr">{pt.xLabel}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              aria-expanded={showAccessibleTable}
              onClick={() => setShowAccessibleTable((v) => !v)}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-extrabold text-stone-700 transition-colors hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Table2 className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
              <span>جدول القيم</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${showAccessibleTable ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>
          </div>

          {activePoint && (
            <div
              role="status"
              aria-live="polite"
              data-testid="scientific-viz-point-readout"
              className="flex items-start gap-2 rounded-xl border border-teal-200/80 bg-white px-3 py-2 text-xs dark:border-teal-500/30 dark:bg-slate-900"
            >
              <Info
                className="mt-0.5 h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400"
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <span className="font-extrabold text-teal-800 dark:text-teal-300">
                  <span dir="ltr">{activePoint.xLabel}</span> ←{' '}
                  <span dir="ltr">{activePoint.yLabel}</span>:{' '}
                </span>
                <span className="font-medium text-stone-800 dark:text-slate-200">
                  {activePoint.noteAr}
                </span>
              </div>
            </div>
          )}

          {showAccessibleTable && (
            <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <table className="w-full border-collapse text-right text-xs">
                <caption className="sr-only">جدول معطيات {titleAr}</caption>
                <thead>
                  <tr className="border-b border-stone-200 bg-stone-50 text-stone-700 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                    <th scope="col" className="px-3 py-2 font-extrabold">
                      المحور الأفقي
                    </th>
                    <th scope="col" className="px-3 py-2 font-extrabold">
                      القيمة المقاسة
                    </th>
                    <th scope="col" className="px-3 py-2 font-extrabold">
                      الدلالة العلمية
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 dark:divide-slate-800">
                  {points.map((pt) => (
                    <tr key={pt.id} className="text-stone-800 dark:text-slate-200">
                      <td className="whitespace-nowrap px-3 py-2 font-bold" dir="ltr">
                        {pt.xLabel}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 font-extrabold text-teal-800 dark:text-teal-300" dir="ltr">
                        {pt.yLabel}
                      </td>
                      <td className="px-3 py-2 leading-relaxed">{pt.noteAr}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </figure>
  );
}

export default ScientificViz;
