// src/components/ScientificVisualStudio.tsx
// Interactive Scientific Graphs & Functional Schemas Studio for all 6 Algerian 3AS BAC SVT units.
// Features textbook-faithful SVG plates, Hide-Labels active recall quiz mode, zoom lightbox, and SVG download.

import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  BookOpen,
  Download,
  Eye,
  EyeOff,
  Maximize2,
  Network,
  RotateCcw,
  X,
} from 'lucide-react';
import type { UnitId } from '../lib/curriculumEngine';
import {
  computeRecallProgress,
  getUnitScientificVisual,
} from '../data/scientificVisualsData';
import { ScientificViz } from './ScientificViz';
import { CaptainAvatar } from './CaptainCoach';

interface ScientificVisualStudioProps {
  unitId: UnitId;
  initialSchemaSubMode?: string;
  initialGraphSubMode?: string;
  embedded?: boolean;
}

type VisualTab = 'schema' | 'graph';

export function ScientificVisualStudio({
  unitId,
  initialSchemaSubMode,
  initialGraphSubMode,
  embedded = false,
}: ScientificVisualStudioProps) {
  const spec = getUnitScientificVisual(unitId);
  const [activeTab, setActiveTab] = useState<VisualTab>('schema');
  const [graphSubMode, setGraphSubMode] = useState<string>(
    initialGraphSubMode ?? spec.graph.subOptions?.[0]?.id ?? 'default',
  );
  const [schemaSubMode, setSchemaSubMode] = useState<string>(
    initialSchemaSubMode ?? spec.schema.subOptions?.[0]?.id ?? 'default',
  );
  const [hideLabels, setHideLabels] = useState(false);
  const [revealedIds, setRevealedIds] = useState<number[]>([]);
  const [isZoomOpen, setIsZoomOpen] = useState(false);
  const [downloadedNotice, setDownloadedNotice] = useState(false);
  const activeSvgRef = useRef<SVGSVGElement | null>(null);

  // Sync default sub-modes and reset recall state when switching units or sub-modes
  useEffect(() => {
    const nextSpec = getUnitScientificVisual(unitId);
    setGraphSubMode(
      initialGraphSubMode ?? nextSpec.graph.subOptions?.[0]?.id ?? 'default',
    );
    setSchemaSubMode(
      initialSchemaSubMode ?? nextSpec.schema.subOptions?.[0]?.id ?? 'default',
    );
    setHideLabels(false);
    setRevealedIds([]);
    setIsZoomOpen(false);
  }, [unitId, initialGraphSubMode, initialSchemaSubMode]);

  // Close zoom lightbox on Escape
  useEffect(() => {
    if (!isZoomOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsZoomOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isZoomOpen]);

  const activeSubOption =
    activeTab === 'graph'
      ? spec.graph.subOptions?.find((o) => o.id === graphSubMode)
      : spec.schema.subOptions?.find((o) => o.id === schemaSubMode);

  const currentTitle =
    activeTab === 'graph' ? spec.graph.titleAr : spec.schema.titleAr;
  const currentSubtitle =
    activeTab === 'graph' ? spec.graph.subtitleAr : spec.schema.subtitleAr;
  const currentPageRef =
    activeSubOption?.pageRef ??
    (activeTab === 'graph' ? spec.graph.pageRef : spec.schema.pageRef);
  const currentTakeaway =
    activeSubOption?.takeawayAr ??
    (activeTab === 'graph' ? spec.graph.takeawayAr : spec.schema.takeawayAr);
  const currentCaptainTip =
    activeSubOption?.captainTipDarija ??
    (activeTab === 'graph'
      ? spec.graph.captainTipDarija
      : spec.schema.captainTipDarija);

  const recallProgress = computeRecallProgress(
    spec.schema.recallLabels.length,
    revealedIds,
  );

  const handleRevealId = (id: number) => {
    setRevealedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const handleToggleHideLabels = () => {
    setHideLabels((prev) => {
      const next = !prev;
      if (next) setRevealedIds([]);
      return next;
    });
  };

  const handleDownloadSvg = () => {
    const svgEl = activeSvgRef.current;
    if (!svgEl) return;
    const serializer = new XMLSerializer();
    let source = serializer.serializeToString(svgEl);
    if (!source.includes('xmlns="http://www.w3.org/2000/svg"')) {
      source = source.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    }
    const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `kunz-bac-svt-${unitId}-${activeTab}.svg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setDownloadedNotice(true);
    window.setTimeout(() => setDownloadedNotice(false), 2000);
  };

  const activeSubOptions =
    activeTab === 'graph' ? spec.graph.subOptions : spec.schema.subOptions;

  return (
    <div
      data-testid="scientific-visual-studio"
      className={`${embedded ? '' : 'mt-4 '}min-w-0 max-w-full overflow-hidden rounded-2xl border border-stone-200 bg-stone-50/70 p-3.5 sm:p-4 dark:border-slate-800 dark:bg-slate-950/60`}
    >
      {/* Top Bar: Visual Mode Tabs + Recall / Zoom / Export Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-stone-200 pb-3 dark:border-slate-800">
        <div
          role="tablist"
          aria-label="الوثائق العلمية الرسمية للوحدة"
          className="inline-flex rounded-xl border border-stone-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'schema'}
            onClick={() => setActiveTab('schema')}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold transition-colors ${
              activeTab === 'schema'
                ? 'bg-teal-700 text-white dark:bg-teal-500 dark:text-slate-950'
                : 'text-stone-700 hover:bg-stone-100 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <Network className="h-3.5 w-3.5" aria-hidden="true" />
            <span>المخطط التحصيلي</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'graph'}
            onClick={() => setActiveTab('graph')}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold transition-colors ${
              activeTab === 'graph'
                ? 'bg-teal-700 text-white dark:bg-teal-500 dark:text-slate-950'
                : 'text-stone-700 hover:bg-stone-100 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <Activity className="h-3.5 w-3.5" aria-hidden="true" />
            <span>المنحنى الرسمي</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {activeTab === 'schema' && (
            <button
              type="button"
              onClick={handleToggleHideLabels}
              aria-pressed={hideLabels}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition-colors ${
                hideLabels
                  ? 'border-amber-500 bg-amber-100 text-amber-950 dark:border-amber-400 dark:bg-amber-500/20 dark:text-amber-200'
                  : 'border-stone-300 bg-white text-stone-800 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              {hideLabels ? (
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                {hideLabels
                  ? `أظهر الكل (${recallProgress.revealedCount}/${recallProgress.totalCount})`
                  : 'أخفِ البيانات (اختبر نفسك)'}
              </span>
            </button>
          )}

          {activeTab === 'schema' && hideLabels && revealedIds.length > 0 && (
            <button
              type="button"
              onClick={() => setRevealedIds([])}
              aria-label="إعادة إخفاء البيانات"
              className="inline-flex min-h-[36px] items-center justify-center rounded-xl border border-stone-300 bg-white px-2.5 text-stone-700 transition-colors hover:bg-stone-100 dark:hover:bg-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsZoomOpen(true)}
            aria-label="تكبير الوثيقة العلمية"
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-extrabold text-stone-800 transition-colors hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>تكبير</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadSvg}
            aria-label="حفظ الصورة العلمية بصيغة SVG"
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-extrabold text-stone-800 transition-colors hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{downloadedNotice ? 'تم الحفظ ✓' : 'حفظ SVG'}</span>
          </button>
        </div>
      </div>

      {/* Title, Textbook Citation & Multi-Figure Sub-Switcher */}
      <div className="mt-3 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-sm font-extrabold text-stone-950 sm:text-base dark:text-white">
            {currentTitle}
          </h3>
          <p className="mt-0.5 text-xs font-medium text-stone-600 dark:text-slate-400">
            {currentSubtitle}
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-bold text-stone-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
          <BookOpen className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
          <span>{currentPageRef}</span>
        </span>
      </div>

      {activeSubOptions && activeSubOptions.length > 1 && (
        <div
          role="group"
          aria-label="اختيار الوثيقة الفرعية"
          className="mt-2.5 flex flex-wrap gap-1.5"
        >
          {activeSubOptions.map((opt) => {
            const selected =
              activeTab === 'graph'
                ? graphSubMode === opt.id
                : schemaSubMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={selected}
                onClick={() =>
                  activeTab === 'graph'
                    ? setGraphSubMode(opt.id)
                    : setSchemaSubMode(opt.id)
                }
                className={`min-h-[34px] rounded-lg border px-3 py-1 text-xs font-extrabold transition-colors ${
                  selected
                    ? 'border-stone-900 bg-stone-900 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                    : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {opt.labelAr}
              </button>
            );
          })}
        </div>
      )}

      {/* Main Scientific SVG Plate rendered via ScientificViz */}
      <ScientificViz
        unitId={unitId}
        mode={activeTab}
        subMode={activeTab === 'graph' ? graphSubMode : schemaSubMode}
        hideLabels={hideLabels}
        revealedIds={revealedIds}
        onRevealId={handleRevealId}
        svgRef={activeSvgRef}
        className="mt-3"
      />

      {/* Active Recall Masked Cards Deck (shown during Hide-Labels Quiz Mode) */}
      {activeTab === 'schema' && hideLabels && (
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {spec.schema.recallLabels.map((item) => {
            const isMasked = hideLabels && !revealedIds.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => (isMasked ? handleRevealId(item.id) : undefined)}
                disabled={!isMasked}
                className={`flex items-start gap-2.5 rounded-xl border p-2.5 text-right transition-colors ${
                  isMasked
                    ? 'cursor-pointer border-amber-400 bg-amber-50/80 hover:bg-amber-100/80 dark:border-amber-500/60 dark:bg-amber-950/40 dark:hover:bg-amber-950/70'
                    : 'cursor-default border-stone-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                }`}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold text-white tabular-nums ${
                    isMasked ? 'bg-amber-600' : 'bg-teal-700 dark:bg-teal-500 dark:text-slate-950'
                  }`}
                >
                  {item.id}
                </span>
                <span className="min-w-0 flex-1">
                  <span
                    className={`block text-xs font-extrabold ${
                      isMasked
                        ? 'text-amber-900 dark:text-amber-200'
                        : 'text-stone-950 dark:text-white'
                    }`}
                  >
                    {isMasked ? '؟ — اضغط لاختبار وكشف البيان' : item.termAr}
                  </span>
                  <span className="mt-0.5 block text-[11px] leading-snug text-stone-600 dark:text-slate-400">
                    {isMasked ? item.roleAr : item.roleAr}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Official BAC Takeaway + Capitaine Kunz Darija Reading Tip */}
      <div className="mt-3 grid grid-cols-1 gap-2.5 lg:grid-cols-12">
        <div className="min-w-0 rounded-xl border border-stone-200 bg-white p-3 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900">
          <span className="block text-[11px] font-extrabold text-stone-500 dark:text-slate-400">
            الخلاصة العلمية الرسمية (بلغة الباك):
          </span>
          <p className="mt-1 text-xs font-bold leading-relaxed text-stone-900 dark:text-slate-100">
            {currentTakeaway}
          </p>
        </div>

        <div className="min-w-0 flex items-start gap-2.5 rounded-xl border border-teal-200/80 bg-teal-50/70 p-3 lg:col-span-6 dark:border-teal-500/30 dark:bg-teal-500/10">
          <CaptainAvatar size="sm" className="mt-0.5 shrink-0" />
          <div className="min-w-0 flex-1">
            <span className="block text-[11px] font-extrabold text-teal-800 dark:text-teal-300">
              نصيحة كوتش سينا: كيفاش تستغل هاد الوثيقة في الباك؟
            </span>
            <p className="mt-1 text-xs font-medium leading-relaxed text-stone-900 dark:text-slate-100">
              {currentCaptainTip}
            </p>
          </div>
        </div>
      </div>

      {/* Accessible Fullscreen Zoom Lightbox Modal */}
      {isZoomOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`تكبير: ${currentTitle}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/75 p-3 backdrop-blur-xs sm:p-6"
          onClick={() => setIsZoomOpen(false)}
        >
          <div
            className="max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-2xl border border-stone-200 bg-white p-4 shadow-2xl sm:p-5 dark:border-slate-700 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between gap-3 border-b border-stone-200 pb-3 dark:border-slate-800">
              <div className="min-w-0">
                <h4 className="text-sm font-extrabold text-stone-950 sm:text-base dark:text-white">
                  {currentTitle}
                </h4>
                <p className="text-xs font-medium text-stone-500 dark:text-slate-400">
                  {currentPageRef}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsZoomOpen(false)}
                aria-label="إغلاق نافذة التكبير"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-stone-300 bg-stone-50 text-stone-800 hover:bg-stone-100 dark:hover:bg-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <ScientificViz
              unitId={unitId}
              mode={activeTab}
              subMode={activeTab === 'graph' ? graphSubMode : schemaSubMode}
              hideLabels={hideLabels}
              revealedIds={revealedIds}
              onRevealId={handleRevealId}
              compact
            />
          </div>
        </div>
      )}
    </div>
  );
}
