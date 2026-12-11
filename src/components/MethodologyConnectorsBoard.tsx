// src/components/MethodologyConnectorsBoard.tsx
// Interactive visual Connectors board inside MethodologyDraftPanel:
// Allows users to draw curved SVG connector lines (خطوط ربط منطقية) between extracted
// 'المعطيات' (Data) and 'الاستنتاج النهائي' (Final Conclusion) via direct pointer drag
// OR accessible tap-to-connect, with customizable scientific relation verbs and instant
// persistence.

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { useDroppable } from '@dnd-kit/core';
import { GitBranch, Link2, Plus, Sparkles, Trash2, X } from 'lucide-react';
import {
  CONNECTOR_RELATIONS,
  CONNECTOR_RELATION_MAP,
  DRAFT_CONCLUSION_DROPPABLE_ID,
  addConclusionPoint,
  addConnector,
  extractBucketEntries,
  getActiveConnectors,
  getDocumentForEntry,
  removeConclusionPoint,
  removeConnector,
  updateConnectorRelation,
  type ConnectorRelationId,
  type MethodologyDraftState,
} from '../lib/methodologyDraftEngine';

interface Point {
  x: number;
  y: number;
}

interface MeasuredConnector {
  id: string;
  dataText: string;
  conclusionId: string;
  relation: ConnectorRelationId;
  from: Point;
  to: Point;
}

function buildCubicPath(from: Point, to: Point): string {
  const dx = to.x - from.x;
  const controlOffset = Math.max(28, Math.abs(dx) * 0.45);
  const c1x = dx >= 0 ? from.x + controlOffset : from.x - controlOffset;
  const c2x = dx >= 0 ? to.x - controlOffset : to.x + controlOffset;
  return `M ${from.x.toFixed(1)} ${from.y.toFixed(1)} C ${c1x.toFixed(1)} ${from.y.toFixed(1)}, ${c2x.toFixed(1)} ${to.y.toFixed(1)}, ${to.x.toFixed(1)} ${to.y.toFixed(1)}`;
}

function nextRelation(current: ConnectorRelationId): ConnectorRelationId {
  const idx = CONNECTOR_RELATIONS.findIndex((r) => r.id === current);
  return CONNECTOR_RELATIONS[(idx + 1) % CONNECTOR_RELATIONS.length].id;
}

export interface MethodologyConnectorsBoardProps {
  draft: MethodologyDraftState;
  onChangeDraft: (next: MethodologyDraftState) => void;
  activeFilterDoc?: string | null;
  highContrast?: boolean;
}

export function MethodologyConnectorsBoard({
  draft,
  onChangeDraft,
  activeFilterDoc = null,
  highContrast = false,
}: MethodologyConnectorsBoardProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const sourcePortRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const targetPortRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const targetCardRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  const [newConclusionText, setNewConclusionText] = useState('');
  const [activeRelation, setActiveRelation] = useState<ConnectorRelationId>('leads_to');
  const [armedDataText, setArmedDataText] = useState<string | null>(null);
  const [dragLine, setDragLine] = useState<{
    dataText: string;
    from: Point;
    current: Point;
    hoverConclusionId: string | null;
  } | null>(null);
  const [measuredLines, setMeasuredLines] = useState<MeasuredConnector[]>([]);
  const [stageSize, setStageSize] = useState<{ width: number; height: number }>({
    width: 0,
    height: 0,
  });

  const dataEntries = useMemo(() => extractBucketEntries(draft.data), [draft.data]);
  const activeConnectors = useMemo(
    () => getActiveConnectors(draft),
    [draft.data, draft.conclusions, draft.connectors],
  );

  const { isOver: isOverConclusionDrop, setNodeRef: setConclusionDropRef, active: activeDnd } =
    useDroppable({
      id: DRAFT_CONCLUSION_DROPPABLE_ID,
    });

  const measureConnectors = useCallback(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const stageRect = stage.getBoundingClientRect();
    setStageSize((prev) =>
      Math.abs(prev.width - stageRect.width) < 0.5 &&
      Math.abs(prev.height - stageRect.height) < 0.5
        ? prev
        : { width: stageRect.width, height: stageRect.height },
    );

    const nextLines: MeasuredConnector[] = [];
    for (const conn of activeConnectors) {
      const srcEl = sourcePortRefs.current.get(conn.dataText);
      const dstEl = targetPortRefs.current.get(conn.conclusionId);
      if (!srcEl || !dstEl) continue;
      const sr = srcEl.getBoundingClientRect();
      const dr = dstEl.getBoundingClientRect();
      nextLines.push({
        id: conn.id,
        dataText: conn.dataText,
        conclusionId: conn.conclusionId,
        relation: conn.relation,
        from: {
          x: sr.left - stageRect.left + sr.width / 2,
          y: sr.top - stageRect.top + sr.height / 2,
        },
        to: {
          x: dr.left - stageRect.left + dr.width / 2,
          y: dr.top - stageRect.top + dr.height / 2,
        },
      });
    }
    setMeasuredLines((prev) => {
      if (
        prev.length === nextLines.length &&
        prev.every((p, idx) => {
          const n = nextLines[idx];
          return (
            p.id === n.id &&
            p.relation === n.relation &&
            Math.abs(p.from.x - n.from.x) < 0.5 &&
            Math.abs(p.from.y - n.from.y) < 0.5 &&
            Math.abs(p.to.x - n.to.x) < 0.5 &&
            Math.abs(p.to.y - n.to.y) < 0.5
          );
        })
      ) {
        return prev;
      }
      return nextLines;
    });
  }, [activeConnectors]);

  useLayoutEffect(() => {
    measureConnectors();
  }, [measureConnectors, dataEntries.length, draft.conclusions.length, draft.data]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => measureConnectors());
    ro.observe(stage);
    window.addEventListener('resize', measureConnectors);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measureConnectors);
    };
  }, [measureConnectors]);

  // Resolve pointer drag-to-connect across the SVG stage
  useEffect(() => {
    if (!dragLine) return;

    const findConclusionAtPoint = (clientX: number, clientY: number): string | null => {
      for (const [concId, cardEl] of targetCardRefs.current.entries()) {
        const rect = cardEl.getBoundingClientRect();
        if (
          clientX >= rect.left - 18 &&
          clientX <= rect.right + 18 &&
          clientY >= rect.top - 10 &&
          clientY <= rect.bottom + 10
        ) {
          return concId;
        }
      }
      return null;
    };

    const handlePointerMove = (e: PointerEvent) => {
      const stage = stageRef.current;
      if (!stage) return;
      const stageRect = stage.getBoundingClientRect();
      const hoverConclusionId = findConclusionAtPoint(e.clientX, e.clientY);
      setDragLine((prev) =>
        prev
          ? {
              ...prev,
              current: {
                x: e.clientX - stageRect.left,
                y: e.clientY - stageRect.top,
              },
              hoverConclusionId,
            }
          : null,
      );
    };

    const handlePointerUp = (e: PointerEvent) => {
      const targetConcId = findConclusionAtPoint(e.clientX, e.clientY);
      if (targetConcId) {
        onChangeDraft(addConnector(draft, dragLine.dataText, targetConcId, activeRelation));
        setArmedDataText(null);
      }
      setDragLine(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [dragLine, draft, activeRelation, onChangeDraft]);

  const handleSourcePortPointerDown = (
    e: ReactPointerEvent<HTMLButtonElement>,
    dataText: string,
  ) => {
    const stage = stageRef.current;
    if (!stage) return;
    e.stopPropagation();
    const stageRect = stage.getBoundingClientRect();
    const portRect = e.currentTarget.getBoundingClientRect();
    const origin: Point = {
      x: portRect.left - stageRect.left + portRect.width / 2,
      y: portRect.top - stageRect.top + portRect.height / 2,
    };
    setDragLine({
      dataText,
      from: origin,
      current: {
        x: e.clientX - stageRect.left,
        y: e.clientY - stageRect.top,
      },
      hoverConclusionId: null,
    });
  };

  const handleSourcePortClick = (dataText: string) => {
    setArmedDataText((prev) => (prev === dataText ? null : dataText));
  };

  const handleTargetPortClick = (conclusionId: string) => {
    if (!armedDataText) return;
    onChangeDraft(addConnector(draft, armedDataText, conclusionId, activeRelation));
    setArmedDataText(null);
  };

  const handleAddConclusion = () => {
    const clean = newConclusionText.trim();
    if (!clean) return;
    onChangeDraft(addConclusionPoint(draft, clean));
    setNewConclusionText('');
  };

  const conclusionTextById = new Map(draft.conclusions.map((c) => [c.id, c.text]));

  return (
    <div
      data-testid="methodology-connectors-board"
      data-no-swipe="true"
      className={`rounded-xl p-3 ${
        highContrast
          ? 'border-2 border-black bg-white text-black dark:border-white dark:bg-black dark:text-white'
          : 'border border-stone-200/90 bg-stone-50/60 dark:border-slate-800 dark:bg-slate-950/55'
      }`}
    >
      {/* Header & Relation Selector */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 pb-2.5 ${
          highContrast
            ? 'border-b-2 border-black dark:border-white'
            : 'border-b border-stone-200/80 dark:border-slate-800'
        }`}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <GitBranch
              className={`h-4 w-4 shrink-0 ${
                highContrast
                  ? 'text-black dark:text-white'
                  : 'text-teal-700 dark:text-teal-400'
              }`}
              aria-hidden="true"
            />
            <h3
              className={`font-extrabold ${
                highContrast
                  ? 'text-sm text-black dark:text-white'
                  : 'text-xs text-stone-950 dark:text-white'
              }`}
            >
              أداة التوصيل المنطقي (المعطيات ← الاستنتاج النهائي)
            </h3>
          </div>
          <p
            className={`mt-0.5 font-medium ${
              highContrast
                ? 'text-xs leading-[1.8] text-black dark:text-white'
                : 'text-[11px] text-stone-500 dark:text-slate-400'
            }`}
          >
            اسحب خطاً من دائرة معطى إلى الاستنتاج أو اضغط على النقطتين للربط بينهما.
          </p>
        </div>

        <div
          role="group"
          aria-label="نوع العلاقة المنطقية"
          className={`flex flex-wrap items-center gap-1 rounded-lg p-0.5 ${
            highContrast
              ? 'border-2 border-black bg-white dark:border-white dark:bg-black'
              : 'bg-stone-200/65 dark:bg-slate-800'
          }`}
        >
          {CONNECTOR_RELATIONS.map((rel) => {
            const isSelected = activeRelation === rel.id;
            return (
              <button
                key={rel.id}
                type="button"
                data-testid={`connector-relation-btn-${rel.id}`}
                aria-pressed={isSelected}
                onClick={() => setActiveRelation(rel.id)}
                className={`cursor-pointer whitespace-nowrap rounded-md px-2 py-1 font-extrabold transition-colors ${
                  highContrast
                    ? isSelected
                      ? 'bg-black text-xs text-white dark:bg-white dark:text-black'
                      : 'text-xs text-black hover:underline dark:text-white'
                    : isSelected
                      ? 'bg-white text-[11px] text-teal-900 shadow-2xs dark:bg-slate-950 dark:text-teal-300'
                      : 'text-[11px] text-stone-600 hover:text-stone-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {rel.labelAr}
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Armed Hint */}
      {armedDataText && (
        <div
          role="status"
          data-testid="connector-armed-banner"
          className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-teal-50 px-2.5 py-1.5 text-[11px] font-extrabold text-teal-900 dark:bg-teal-500/15 dark:text-teal-200"
        >
          <span className="truncate">
            تم تحديد «{armedDataText}» — اضغط الآن على نقطة استنتاج لإكمال خط الربط
          </span>
          <button
            type="button"
            onClick={() => setArmedDataText(null)}
            className="shrink-0 cursor-pointer text-teal-700 underline dark:text-teal-300"
          >
            إلغاء
          </button>
        </div>
      )}

      {/* 2-Column Visual Connector Stage + Live SVG Layer */}
      <div
        ref={stageRef}
        data-testid="methodology-connectors-stage"
        className="relative mt-3 grid grid-cols-[minmax(0,1fr)_40px_minmax(0,1fr)] items-start gap-0 sm:grid-cols-[minmax(0,1fr)_96px_minmax(0,1fr)]"
      >
        {/* SVG Overlay for Curved Logical Connector Lines */}
        <svg
          data-testid="methodology-connectors-svg"
          width={stageSize.width || '100%'}
          height={stageSize.height || '100%'}
          className="pointer-events-none absolute inset-0 z-10 overflow-visible"
          aria-hidden="true"
        >
          <defs>
            <marker
              id="methodo-connector-arrow"
              markerWidth="8"
              markerHeight="8"
              refX="6.5"
              refY="4"
              orient="auto"
            >
              <path
                d="M 0 1 L 7 4 L 0 7 z"
                className={
                  highContrast
                    ? 'fill-black dark:fill-white'
                    : 'fill-teal-600 dark:fill-teal-400'
                }
              />
            </marker>
            <marker
              id="methodo-connector-arrow-preview"
              markerWidth="8"
              markerHeight="8"
              refX="6.5"
              refY="4"
              orient="auto"
            >
              <path
                d="M 0 1 L 7 4 L 0 7 z"
                className={
                  highContrast
                    ? 'fill-black dark:fill-white'
                    : 'fill-sky-500 dark:fill-sky-400'
                }
              />
            </marker>
          </defs>

          {measuredLines.map((line) => {
            const d = buildCubicPath(line.from, line.to);
            const midX = (line.from.x + line.to.x) / 2;
            const midY = (line.from.y + line.to.y) / 2;
            const relLabel = CONNECTOR_RELATION_MAP[line.relation]?.labelAr ?? 'يؤدي إلى';

            return (
              <g key={line.id} data-testid={`connector-svg-edge-${line.id}`}>
                <path
                  d={d}
                  fill="none"
                  strokeWidth={highContrast ? 3 : 2.25}
                  markerEnd="url(#methodo-connector-arrow)"
                  className={
                    highContrast
                      ? 'stroke-black transition-colors dark:stroke-white'
                      : 'stroke-teal-600 transition-colors dark:stroke-teal-400'
                  }
                />
                {stageSize.width >= 440 && (
                  <g
                    transform={`translate(${midX.toFixed(1)}, ${midY.toFixed(1)})`}
                    className="pointer-events-auto cursor-pointer"
                    onClick={() =>
                      onChangeDraft(
                        updateConnectorRelation(draft, line.id, nextRelation(line.relation)),
                      )
                    }
                  >
                    <rect
                      x={-30}
                      y={-11}
                      width={60}
                      height={22}
                      rx={6}
                      className={
                        highContrast
                          ? 'fill-white stroke-black dark:fill-black dark:stroke-white'
                          : 'fill-white stroke-teal-300 dark:fill-slate-900 dark:stroke-teal-500/60'
                      }
                      strokeWidth={highContrast ? 2 : 1}
                    />
                    <text
                      textAnchor="middle"
                      dominantBaseline="central"
                      className={
                        highContrast
                          ? 'fill-black text-[11px] font-black dark:fill-white'
                          : 'fill-teal-900 text-[10px] font-extrabold dark:fill-teal-200'
                      }
                    >
                      {relLabel}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {dragLine && (
            <path
              data-testid="connector-preview-line"
              d={buildCubicPath(dragLine.from, dragLine.current)}
              fill="none"
              strokeWidth={2.25}
              strokeDasharray="5 4"
              markerEnd="url(#methodo-connector-arrow-preview)"
              className="stroke-sky-500 dark:stroke-sky-400"
            />
          )}
        </svg>

        {/* RTL Right Column (Grid Col 1): Extracted Data Nodes (المعطيات) */}
        <div className="z-20 min-w-0 space-y-2">
          <div className="flex items-center justify-between gap-1 px-0.5 text-[11px] font-extrabold text-sky-900 dark:text-sky-200">
            <span>المعطيات المستخرجة</span>
            <span className="tabular-nums opacity-75">{dataEntries.length}</span>
          </div>

          {dataEntries.length === 0 ? (
            <div className="rounded-xl border border-dashed border-sky-200 bg-white/80 p-2.5 text-[11px] leading-relaxed font-medium text-stone-500 dark:border-sky-500/30 dark:bg-slate-900/60 dark:text-slate-400">
              أسقط أو اكتب معطيات في خانة «معطيات» أعلاه لتظهر هنا كعقد قابلة للربط.
            </div>
          ) : (
            dataEntries.map((entry, idx) => {
              const docTag = getDocumentForEntry(draft, 'data', entry);
              const isArmed = armedDataText === entry;
              const isDraggingThis = dragLine?.dataText === entry;
              const linkCount = activeConnectors.filter((c) => c.dataText === entry).length;
              const isHighlighted =
                activeFilterDoc !== null && docTag === activeFilterDoc;

              return (
                <div
                  key={entry}
                  data-testid={`connector-data-node-${idx}`}
                  className={`relative flex items-center justify-between gap-1.5 rounded-xl py-2 pr-2.5 pl-1.5 transition-colors ${
                    highContrast
                      ? isArmed || isDraggingThis
                        ? 'border-2 border-black bg-black text-white dark:border-white dark:bg-white dark:text-black'
                        : 'border-2 border-black bg-white text-black dark:border-white dark:bg-black dark:text-white'
                      : isArmed || isDraggingThis
                        ? 'border border-sky-500 bg-white ring-2 ring-sky-500/30 dark:border-sky-400 dark:bg-slate-900'
                        : isHighlighted
                          ? 'border border-teal-500 bg-teal-50/40 dark:border-teal-400 dark:bg-teal-500/10'
                          : 'border border-sky-200/90 bg-white dark:border-sky-500/35 dark:bg-slate-900'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <p
                      className={`break-words font-bold ${
                        highContrast
                          ? 'text-xs leading-[1.75]'
                          : 'text-[11px] leading-snug text-stone-900 dark:text-slate-100'
                      }`}
                    >
                      {entry}
                    </p>
                    {(docTag || linkCount > 0) && (
                      <p
                        className={`mt-0.5 font-bold tabular-nums ${
                          highContrast
                            ? 'text-[11px] opacity-90'
                            : 'text-[10px] text-stone-500 dark:text-slate-400'
                        }`}
                      >
                        {docTag ? docTag : ''}
                        {docTag && linkCount > 0 ? ' · ' : ''}
                        {linkCount > 0 ? `${linkCount} ربط` : ''}
                      </p>
                    )}
                  </div>

                  {/* Interactive Output Port on the inner (left in RTL) edge */}
                  <button
                    ref={(el) => {
                      if (el) sourcePortRefs.current.set(entry, el);
                      else sourcePortRefs.current.delete(entry);
                    }}
                    type="button"
                    data-testid={`connector-source-port-${idx}`}
                    data-no-swipe="true"
                    aria-label={`اسحب أو اضغط لربط المعطى «${entry}» بالاستنتاج`}
                    title="اسحب نحو الاستنتاج أو اضغط للربط"
                    onPointerDown={(e) => handleSourcePortPointerDown(e, entry)}
                    onClick={() => handleSourcePortClick(entry)}
                    className={`flex h-7 w-7 shrink-0 cursor-crosshair touch-none items-center justify-center rounded-full border-2 transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
                      isArmed || isDraggingThis
                        ? 'border-sky-600 bg-sky-500 text-white shadow-sm'
                        : linkCount > 0
                          ? 'border-teal-600 bg-teal-50 text-teal-700 dark:border-teal-400 dark:bg-teal-500/20 dark:text-teal-200'
                          : 'border-sky-400 bg-sky-50 text-sky-700 dark:border-sky-500 dark:bg-sky-500/15 dark:text-sky-300'
                    }`}
                  >
                    <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Center Spacer Column for Curved SVG Connectors */}
        <div aria-hidden="true" className="min-h-[80px]" />

        {/* RTL Left Column (Grid Col 3): Final Conclusion Nodes (الاستنتاج النهائي) */}
        <div
          ref={setConclusionDropRef}
          data-testid="methodology-conclusion-column"
          className={`z-20 min-w-0 space-y-2 rounded-xl transition-colors ${
            isOverConclusionDrop
              ? 'bg-emerald-50/70 ring-2 ring-emerald-500/50 dark:bg-emerald-500/15'
              : activeDnd
                ? 'ring-1 ring-dashed ring-emerald-400/60'
                : ''
          }`}
        >
          <div className="flex items-center justify-between gap-1 px-0.5 text-[11px] font-extrabold text-emerald-900 dark:text-emerald-200">
            <span>الاستنتاج النهائي</span>
            <span className="tabular-nums opacity-75">{draft.conclusions.length}</span>
          </div>

          {draft.conclusions.map((conc, idx) => {
            const isDropHover = dragLine?.hoverConclusionId === conc.id;
            const incomingCount = activeConnectors.filter(
              (c) => c.conclusionId === conc.id,
            ).length;

            return (
              <div
                key={conc.id}
                ref={(el) => {
                  if (el) targetCardRefs.current.set(conc.id, el);
                  else targetCardRefs.current.delete(conc.id);
                }}
                data-testid={`connector-conclusion-node-${idx}`}
                data-conclusion-id={conc.id}
                onClick={() => {
                  if (armedDataText) handleTargetPortClick(conc.id);
                }}
                className={`relative flex items-center gap-1.5 rounded-xl py-2 pr-1.5 pl-2 transition-colors ${
                  highContrast
                    ? isDropHover
                      ? 'border-2 border-black bg-black text-white dark:border-white dark:bg-white dark:text-black'
                      : 'border-2 border-black bg-white text-black dark:border-white dark:bg-black dark:text-white'
                    : isDropHover
                      ? 'border border-teal-600 bg-teal-50/60 ring-2 ring-teal-500/40 dark:border-teal-400 dark:bg-teal-500/15'
                      : armedDataText
                        ? 'cursor-pointer border border-emerald-400 bg-white hover:border-teal-500 dark:border-emerald-500/50 dark:bg-slate-900'
                        : 'border border-emerald-200/90 bg-white dark:border-emerald-500/35 dark:bg-slate-900'
                }`}
              >
                {/* Interactive Input Port on the inner (right in RTL) edge */}
                <button
                  ref={(el) => {
                    if (el) targetPortRefs.current.set(conc.id, el);
                    else targetPortRefs.current.delete(conc.id);
                  }}
                  type="button"
                  data-testid={`connector-target-port-${idx}`}
                  data-no-swipe="true"
                  aria-label={`ربط بالاستنتاج «${conc.text}»`}
                  title={
                    armedDataText
                      ? 'اضغط هنا لإكمال خط الربط'
                      : 'نقطة استقبال خطوط الربط من المعطيات'
                  }
                  onClick={(e) => {
                    e.stopPropagation();
                    handleTargetPortClick(conc.id);
                  }}
                  className={`flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
                    highContrast
                      ? isDropHover || armedDataText
                        ? 'border-black bg-black text-white dark:border-white dark:bg-white dark:text-black'
                        : 'border-black bg-white text-black dark:border-white dark:bg-black dark:text-white'
                      : isDropHover || armedDataText
                        ? 'border-teal-600 bg-teal-500 text-white shadow-sm'
                        : incomingCount > 0
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-700 dark:border-emerald-400 dark:bg-emerald-500/20 dark:text-emerald-200'
                          : 'border-emerald-300 bg-emerald-50/70 text-emerald-700 dark:border-emerald-500/60 dark:bg-emerald-500/10 dark:text-emerald-300'
                  }`}
                >
                  <span
                    className="h-2 w-2 rounded-full bg-current"
                    aria-hidden="true"
                  />
                </button>

                <div className="min-w-0 flex-1">
                  <p
                    className={`break-words font-bold ${
                      highContrast
                        ? 'text-xs leading-[1.75]'
                        : 'text-[11px] leading-snug text-stone-900 dark:text-slate-100'
                    }`}
                  >
                    {conc.text}
                  </p>
                  {incomingCount > 0 && (
                    <p
                      className={`mt-0.5 font-bold tabular-nums ${
                        highContrast
                          ? 'text-[11px] underline underline-offset-2'
                          : 'text-[10px] text-emerald-700 dark:text-emerald-300'
                      }`}
                    >
                      مدعوم بـ {incomingCount} معطى
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  data-testid={`connector-remove-conclusion-${idx}`}
                  aria-label={`حذف الاستنتاج «${conc.text}»`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onChangeDraft(removeConclusionPoint(draft, conc.id));
                  }}
                  className={`inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md transition-colors ${
                    highContrast
                      ? 'text-black hover:bg-black hover:text-white dark:text-white dark:hover:bg-white dark:hover:text-black'
                      : 'text-stone-400 hover:bg-rose-50 hover:text-rose-600 dark:text-slate-500 dark:hover:bg-rose-500/15 dark:hover:text-rose-400'
                  }`}
                >
                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>
            );
          })}

          {/* Add New Conclusion Input */}
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              data-testid="methodology-conclusion-input"
              data-no-swipe="true"
              aria-label="أضف استنتاجاً نهائياً"
              value={newConclusionText}
              onChange={(e) => setNewConclusionText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddConclusion();
                }
              }}
              placeholder="اكتب الاستنتاج النهائي..."
              className={`h-8 min-w-0 flex-1 rounded-lg px-2 text-xs font-medium focus:outline-none ${
                highContrast
                  ? 'border-2 border-black bg-white text-black placeholder:text-neutral-700 dark:border-white dark:bg-black dark:text-white dark:placeholder:text-neutral-300'
                  : 'border border-emerald-200/90 bg-white text-stone-900 placeholder:text-stone-400 focus:border-emerald-600 dark:border-emerald-500/35 dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-500'
              }`}
            />
            <button
              type="button"
              data-testid="methodology-conclusion-add-btn"
              onClick={handleAddConclusion}
              aria-label="إضافة استنتاج نهائي"
              className={`inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-lg px-2.5 text-[11px] font-extrabold transition-colors ${
                highContrast
                  ? 'border-2 border-black bg-black text-white dark:border-white dark:bg-white dark:text-black'
                  : 'bg-emerald-700 text-white hover:bg-emerald-800 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400'
              }`}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">إضافة</span>
            </button>
          </div>

          {isOverConclusionDrop && (
            <div className="flex items-center justify-center gap-1 rounded-lg bg-emerald-100/90 px-2 py-1 text-[10px] font-extrabold text-emerald-900 dark:bg-emerald-500/25 dark:text-emerald-100">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              <span>أفلت لإضافته كاستنتاج نهائي</span>
            </div>
          )}
        </div>
      </div>

      {/* Active Logical Chains Ledger (accessible view + one-click edit/remove on all viewports) */}
      {activeConnectors.length > 0 && (
        <div
          data-testid="methodology-connectors-list"
          className="mt-3 space-y-1 border-t border-stone-200/80 pt-2.5 dark:border-slate-800"
        >
          <div className="flex items-center justify-between text-[11px] font-extrabold text-stone-600 dark:text-slate-300">
            <span>الروابط المنطقية المرسومة</span>
            <span className="tabular-nums text-teal-700 dark:text-teal-300">
              {activeConnectors.length} روابط
            </span>
          </div>

          {activeConnectors.map((conn, idx) => {
            const concText = conclusionTextById.get(conn.conclusionId) ?? '';
            const relLabel = CONNECTOR_RELATION_MAP[conn.relation]?.labelAr ?? 'يؤدي إلى';
            const docTag = getDocumentForEntry(draft, 'data', conn.dataText);

            return (
              <div
                key={conn.id}
                data-testid={`connector-chain-row-${idx}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-stone-200/80 bg-white px-2.5 py-1.5 text-[11px] dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5 font-semibold text-stone-800 dark:text-slate-200">
                  <span className="truncate font-bold text-sky-900 dark:text-sky-200">
                    {conn.dataText}
                    {docTag ? ` [${docTag}]` : ''}
                  </span>
                  <button
                    type="button"
                    data-testid={`connector-cycle-relation-${idx}`}
                    onClick={() =>
                      onChangeDraft(
                        updateConnectorRelation(draft, conn.id, nextRelation(conn.relation)),
                      )
                    }
                    title="اضغط لتغيير أداة الربط المنطقي"
                    className="cursor-pointer rounded-md border border-teal-200 bg-teal-50 px-1.5 py-0.5 text-[10px] font-extrabold text-teal-900 transition-colors hover:bg-teal-100 dark:border-teal-500/35 dark:bg-teal-500/15 dark:text-teal-200"
                  >
                    ← {relLabel} ←
                  </button>
                  <span className="truncate font-bold text-emerald-900 dark:text-emerald-200">
                    {concText}
                  </span>
                </div>

                <button
                  type="button"
                  data-testid={`connector-delete-${idx}`}
                  aria-label="حذف خط الربط"
                  onClick={() => onChangeDraft(removeConnector(draft, conn.id))}
                  className="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-stone-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:text-slate-500 dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
