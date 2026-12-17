// src/components/ScientificZoomLightbox.tsx
// Unified, portal-mounted scientific zoom lightbox + reusable zoomable wrapper.
// - Supports both raster images (<img>) and inline React SVGs (vector-native, sharp at 5x).
// - Real zoom range 1x -> 5x with pan/pinch/rotate on mobile (no max-w-full / object-contain clamp).
// - Mounted via createPortal(document.body) with z-[9999] so it escapes every overflow-hidden / z-index parent.
// - Namespaces internal SVG ids (defs / marker / linearGradient / clipPath) on the cloned copy so the
//   inline SVG already present in the page never collides with the zoomed copy.

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { Maximize2, Minus, Plus, RotateCw, X } from 'lucide-react';

export const ZOOM_MIN = 1;
export const ZOOM_MAX = 5;
export const ZOOM_STEP = 0.5;
export const ZOOM_DOUBLE_TAP = 2.5;

export type ZoomSource =
  | { kind: 'image'; src: string; alt: string }
  | { kind: 'svg'; node: SVGSVGElement };

function clampZoom(value: number): number {
  const rounded = Math.round(value * 100) / 100;
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, rounded));
}

export function formatZoomLabel(value: number): string {
  if (Number.isInteger(value)) return `${value}×`;
  return `${value.toFixed(value * 10 === Math.round(value * 10) ? 1 : 2)}×`;
}

/** Serialize the currently-rendered visual inside a DOM root into a zoom source. */
export function captureZoomSource(root: HTMLElement | null): ZoomSource | null {
  if (!root) return null;
  const img = root.querySelector('img');
  if (img) {
    const src = img.currentSrc || img.src;
    if (src) {
      return { kind: 'image', src, alt: img.alt || '' };
    }
  }
  const svg = root.querySelector('svg');
  if (svg) {
    return { kind: 'svg', node: svg };
  }
  return null;
}

/**
 * Clone-safe id namespacing: rewrites every id inside the cloned SVG and every local
 * reference (#id, url(#id)) so the zoomed copy is fully independent from the inline original.
 */
export function namespaceSvgIds(root: SVGSVGElement): void {
  const prefix = `z${Math.random().toString(36).slice(2, 8)}-`;
  const idMap = new Map<string, string>();
  const withIds = [root, ...Array.from(root.querySelectorAll('[id]'))];
  for (const el of withIds) {
    const old = el.getAttribute('id');
    if (!old) continue;
    if (idMap.has(old)) continue;
    const next = `${prefix}${old}`;
    idMap.set(old, next);
    el.setAttribute('id', next);
  }
  if (idMap.size === 0) return;

  const fix = (value: string): string => {
    let out = value;
    idMap.forEach((next, old) => {
      out = out.split(`#${old}`).join(`#${next}`);
    });
    return out;
  };

  const all = [root, ...Array.from(root.querySelectorAll('*'))];
  for (const el of all) {
    const attrs = Array.from(el.attributes);
    for (const attr of attrs) {
      if (!attr.value.includes('#')) continue;
      const fixed = fix(attr.value);
      if (fixed !== attr.value) el.setAttribute(attr.name, fixed);
    }
  }
}

/**
 * Force light rendering on the cloned SVG: drops every Tailwind `dark:` utility so the
 * white zoom surface never shows white text (dark:fill-white) on a white background.
 */
export function stripDarkClasses(root: Element): void {
  const all = [root, ...Array.from(root.querySelectorAll('*'))];
  for (const el of all) {
    const cls = el.getAttribute('class');
    if (!cls || !cls.includes('dark:')) continue;
    const next = cls
      .split(/\s+/)
      .filter((token) => token.length > 0 && !token.startsWith('dark:'))
      .join(' ');
    if (next) el.setAttribute('class', next);
    else el.removeAttribute('class');
  }
}

function getSvgAspectRatio(node: SVGSVGElement): number {
  const vb = node.viewBox?.baseVal;
  if (vb && vb.width > 0 && vb.height > 0) return vb.height / vb.width;
  const w = Number(node.getAttribute('width'));
  const h = Number(node.getAttribute('height'));
  if (Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0) return h / w;
  return 245 / 640;
}

interface ScientificZoomLightboxProps {
  open: boolean;
  onClose: () => void;
  titleAr: string;
  subtitleAr?: string;
  captionAr?: string;
  source: ZoomSource | null;
  testId?: string;
  /** Optional multi-plate navigation shown in the top bar. */
  onPrev?: () => void;
  onNext?: () => void;
  navLabel?: string;
}

export function ScientificZoomLightbox({
  open,
  onClose,
  titleAr,
  subtitleAr,
  captionAr,
  source,
  testId = 'scientific-zoom-lightbox',
  onPrev,
  onNext,
  navLabel,
}: ScientificZoomLightboxProps) {
  const [zoom, setZoom] = useState(1);
  const [rotated, setRotated] = useState(false);
  const [baseFit, setBaseFit] = useState(() =>
    typeof window === 'undefined' ? 351 : Math.min(window.innerWidth - 24, 1400),
  );
  const [imgRatio, setImgRatio] = useState(0.75);

  const scrollRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const anchorRef = useRef<{ relX: number; relY: number; px: number; py: number } | null>(null);

  // Reset state on every open
  useEffect(() => {
    if (!open) return;
    setZoom(1);
    setRotated(false);
  }, [open, source]);

  // Recompute fit width on viewport changes
  useEffect(() => {
    if (!open) return;
    const update = () => setBaseFit(Math.min(window.innerWidth - 24, 1400));
    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, [open]);

  // Lock body scroll while open
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  // Escape / +/- keyboard shortcuts (capture phase so parent modals do not swallow it)
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      } else if (e.key === '+' || e.key === '=') {
        setZoom((z) => clampZoom(z + ZOOM_STEP));
      } else if (e.key === '-') {
        setZoom((z) => clampZoom(z - ZOOM_STEP));
      } else if (e.key === '0') {
        setZoom(1);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, onClose]);

  const ratio = useMemo(() => {
    if (!source) return 0.75;
    if (source.kind === 'svg') return getSvgAspectRatio(source.node);
    return imgRatio;
  }, [source, imgRatio]);

  // Mount the cloned SVG (or reset image ratio) when the source changes
  useEffect(() => {
    if (!open || !source) return;
    if (source.kind === 'svg') {
      const stage = stageRef.current;
      if (!stage) return;
      stage.innerHTML = '';
      const clone = source.node.cloneNode(true) as SVGSVGElement;
      namespaceSvgIds(clone);
      stripDarkClasses(clone);
      // Preserve the original inline text direction even though the scroll viewport is dir="ltr".
      let inheritedDirection = 'rtl';
      try {
        inheritedDirection = getComputedStyle(source.node).direction || 'rtl';
      } catch {
        /* ignore */
      }
      const prevStyle = clone.getAttribute('style') || '';
      clone.removeAttribute('class');
      clone.removeAttribute('style');
      clone.setAttribute('preserveAspectRatio', 'xMidYMid meet');
      clone.setAttribute('data-testid', 'scientific-zoom-content');
      clone.style.cssText = prevStyle;
      clone.style.display = 'block';
      clone.style.width = '100%';
      clone.style.height = '100%';
      clone.style.maxWidth = 'none';
      clone.style.maxHeight = 'none';
      if (!clone.style.direction) clone.style.direction = inheritedDirection;
      stage.appendChild(clone);
      return () => {
        stage.innerHTML = '';
      };
    }
    setImgRatio(0.75);
    return undefined;
  }, [open, source]);

  const contentW = Math.max(1, Math.round(baseFit * zoom));
  const contentH = Math.max(1, Math.round(contentW * ratio));

  // Keep the pinch/zoom focal point stable after the stage resizes
  useEffect(() => {
    if (!open) return;
    const el = scrollRef.current;
    const anchor = anchorRef.current;
    if (!el || !anchor) return;
    anchorRef.current = null;
    const maxX = Math.max(0, el.scrollWidth - el.clientWidth);
    const maxY = Math.max(0, el.scrollHeight - el.clientHeight);
    const rawX = anchor.relX * el.scrollWidth - anchor.px;
    const rawY = anchor.relY * el.scrollHeight - anchor.py;
    const rtl = getComputedStyle(el).direction === 'rtl';
    el.scrollLeft = rtl ? Math.max(-maxX, Math.min(0, rawX)) : Math.max(0, Math.min(maxX, rawX));
    el.scrollTop = Math.max(0, Math.min(maxY, rawY));
  }, [open, zoom, rotated, baseFit]);

  const rememberAnchor = useCallback((clientX: number, clientY: number) => {
    const el = scrollRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const sw = Math.max(1, el.scrollWidth);
    const sh = Math.max(1, el.scrollHeight);
    anchorRef.current = {
      relX: (el.scrollLeft + (clientX - rect.left)) / sw,
      relY: (el.scrollTop + (clientY - rect.top)) / sh,
      px: clientX - rect.left,
      py: clientY - rect.top,
    };
  }, []);

  // ---- Pointer gestures: 1-finger pan when zoomed, 2-finger pinch, double-tap toggle ----
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinchStart = useRef<{ dist: number; zoom: number } | null>(null);
  const panStart = useRef<{ x: number; y: number; scrollLeft: number; scrollTop: number } | null>(
    null,
  );
  const lastTap = useRef<{ t: number; x: number; y: number } | null>(null);

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    const el = scrollRef.current;
    if (!el) return;
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = Array.from(pointers.current.values());
      pinchStart.current = {
        dist: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
        zoom,
      };
      panStart.current = null;
      rememberAnchor((a.x + b.x) / 2, (a.y + b.y) / 2);
    } else if (pointers.current.size === 1) {
      panStart.current = {
        x: e.clientX,
        y: e.clientY,
        scrollLeft: el.scrollLeft,
        scrollTop: el.scrollTop,
      };
    }
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const el = scrollRef.current;
    if (!el || !pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.current.size >= 2 && pinchStart.current) {
      const [a, b] = Array.from(pointers.current.values());
      const dist = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
      const next = clampZoom(pinchStart.current.zoom * (dist / pinchStart.current.dist));
      rememberAnchor((a.x + b.x) / 2, (a.y + b.y) / 2);
      setZoom(next);
      return;
    }

    if (pointers.current.size === 1 && panStart.current) {
      const dx = e.clientX - panStart.current.x;
      const dy = e.clientY - panStart.current.y;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
        panStart.current.x = e.clientX;
        panStart.current.y = e.clientY;
        panStart.current.scrollLeft = el.scrollLeft;
        panStart.current.scrollTop = el.scrollTop;
        if (zoom > 1) {
          el.scrollLeft = panStart.current.scrollLeft - dx;
          el.scrollTop = panStart.current.scrollTop - dy;
        }
      }
    }
  };

  const endPointer = (e: ReactPointerEvent<HTMLDivElement>) => {
    const el = scrollRef.current;
    const wasSingle = pointers.current.size === 1;
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinchStart.current = null;
    if (pointers.current.size === 0) {
      panStart.current = null;
    } else if (pointers.current.size === 1 && el) {
      // Lifting one of two pinch fingers: resume 1-finger pan from the remaining pointer.
      const remaining = Array.from(pointers.current.values())[0];
      panStart.current = {
        x: remaining.x,
        y: remaining.y,
        scrollLeft: el.scrollLeft,
        scrollTop: el.scrollTop,
      };
    }

    if (wasSingle && el) {
      // Double-tap toggle 1x <-> 2.5x (touch only, mouse uses buttons/dblclick)
      if (e.pointerType !== 'mouse') {
        const now = Date.now();
        const prev = lastTap.current;
        if (prev && now - prev.t < 320 && Math.hypot(e.clientX - prev.x, e.clientY - prev.y) < 32) {
          lastTap.current = null;
          rememberAnchor(e.clientX, e.clientY);
          setZoom((z) => (z <= 1.05 ? ZOOM_DOUBLE_TAP : 1));
        } else {
          lastTap.current = { t: now, x: e.clientX, y: e.clientY };
        }
      }
    }
  };

  const onWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
    rememberAnchor(e.clientX, e.clientY);
    setZoom((z) => clampZoom(z * factor));
  };

  const onDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    rememberAnchor(e.clientX, e.clientY);
    setZoom((z) => (z <= 1.05 ? ZOOM_DOUBLE_TAP : 1));
  };

  if (!open || !source) return null;

  const boxW = rotated ? contentH : contentW;
  const boxH = rotated ? contentW : contentH;

  const stepZoom = (delta: number, clientX?: number, clientY?: number) => {
    if (clientX !== undefined && clientY !== undefined) rememberAnchor(clientX, clientY);
    setZoom((z) => clampZoom(z + delta));
  };

  const content = (
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label={`معاينة مكبّرة: ${titleAr}`}
      data-testid={testId}
      data-zoom={zoom}
      data-rotated={rotated ? 'true' : 'false'}
      onClick={() => {
        if (zoom <= 1.05) onClose();
      }}
      className="fixed inset-0 z-[9999] flex flex-col bg-slate-950/95 text-slate-100 backdrop-blur-sm"
    >
      {/* Top control bar (RTL, touch targets >= 44px) */}
      <div
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
        className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-slate-950/90 px-2 py-1.5 pt-[max(0.375rem,env(safe-area-inset-top))]"
      >
        <div className="min-w-0 flex-1">
          <h4 className="truncate text-xs font-extrabold text-white sm:text-sm">{titleAr}</h4>
          {subtitleAr && (
            <p className="truncate text-[10px] font-bold text-teal-300 sm:text-xs">{subtitleAr}</p>
          )}
        </div>
        {(onPrev || onNext) && (
          <div className="flex shrink-0 items-center gap-1">
            {onPrev && (
              <button
                type="button"
                onClick={onPrev}
                aria-label="الوثيقة السابقة"
                className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white text-lg font-black"
              >
                ›
              </button>
            )}
            {navLabel && (
              <span className="px-1 text-[11px] font-extrabold text-slate-200 tabular-nums">
                {navLabel}
              </span>
            )}
            {onNext && (
              <button
                type="button"
                onClick={onNext}
                aria-label="الوثيقة التالية"
                className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white text-lg font-black"
              >
                ‹
              </button>
            )}
          </div>
        )}
        <button
          type="button"
          data-testid="scientific-zoom-close-top"
          onClick={onClose}
          aria-label="إغلاق التكبير"
          className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white active:scale-95"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {/* Scrollable pan stage: real rendered size = baseFit * zoom, no max-w / max-h clamp */}
      <div
        ref={scrollRef}
        dir="ltr"
        data-testid="scientific-zoom-scroll"
        onClick={(e) => {
          e.stopPropagation();
          if (zoom > 1.05) return;
          const target = e.target as HTMLElement | null;
          if (
            target === e.currentTarget ||
            target?.getAttribute('data-zoom-backdrop') === 'true'
          ) {
            onClose();
          }
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endPointer}
        onPointerCancel={endPointer}
        onWheel={onWheel}
        onDoubleClick={onDoubleClick}
        style={{
          touchAction: 'none',
          overscrollBehavior: 'contain',
          cursor: zoom > 1 ? 'grab' : 'zoom-in',
        }}
        className="relative flex-1 overflow-auto bg-slate-950/60"
      >
        <div
          data-zoom-backdrop="true"
          style={{
            width: boxW,
            height: boxH,
            minWidth: boxW,
            minHeight: boxH,
          }}
          className="m-auto flex items-center justify-center p-0"
        >
          <div
            style={{
              width: contentW,
              height: contentH,
              transform: rotated ? 'rotate(90deg)' : undefined,
              transformOrigin: 'center center',
              flex: '0 0 auto',
            }}
          >
            {source.kind === 'image' ? (
              <img
                src={source.src}
                alt={source.alt || titleAr}
                referrerPolicy="no-referrer"
                draggable={false}
                data-testid="scientific-zoom-content"
                onLoad={(e) => {
                  const el = e.currentTarget;
                  if (el.naturalWidth > 0 && el.naturalHeight > 0) {
                    setImgRatio(el.naturalHeight / el.naturalWidth);
                  }
                }}
                style={{
                  display: 'block',
                  width: contentW,
                  height: contentH,
                  maxWidth: 'none',
                  maxHeight: 'none',
                  objectFit: 'fill',
                  userSelect: 'none',
                }}
                className="rounded-lg bg-white"
              />
            ) : (
              <div
                ref={stageRef}
                data-testid="scientific-zoom-svg-stage"
                style={{ width: contentW, height: contentH, backgroundColor: '#ffffff' }}
                className="overflow-hidden rounded-lg bg-white"
              />
            )}
          </div>
        </div>
      </div>

      {/* Bottom control bar (RTL, touch targets >= 44px) */}
      <div
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
        className="flex shrink-0 flex-wrap items-center justify-center gap-1.5 border-t border-white/10 bg-slate-950/95 px-2 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      >
        <button
          type="button"
          data-testid="scientific-zoom-out"
          onClick={() => stepZoom(-ZOOM_STEP)}
          disabled={zoom <= ZOOM_MIN}
          aria-label="تصغير"
          className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white disabled:cursor-not-allowed disabled:opacity-35"
        >
          <Minus className="h-5 w-5" aria-hidden="true" />
        </button>
        <span
          data-testid="scientific-zoom-level"
          dir="ltr"
          className="min-w-[60px] text-center text-sm font-black text-teal-300 tabular-nums"
        >
          {formatZoomLabel(zoom)}
        </span>
        <button
          type="button"
          data-testid="scientific-zoom-in"
          onClick={() => stepZoom(ZOOM_STEP)}
          disabled={zoom >= ZOOM_MAX}
          aria-label="تكبير"
          className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white disabled:cursor-not-allowed disabled:opacity-35"
        >
          <Plus className="h-5 w-5" aria-hidden="true" />
        </button>
        <button
          type="button"
          data-testid="scientific-zoom-reset"
          onClick={() => setZoom(1)}
          aria-label="إعادة المقياس إلى 1x"
          className="inline-flex h-11 min-w-11 cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-white/10 px-2.5 text-xs font-extrabold text-white"
        >
          1×
        </button>
        <button
          type="button"
          data-testid="scientific-zoom-rotate"
          onClick={() => setRotated((r) => !r)}
          aria-label="تدوير 90 درجة"
          className={`inline-flex h-11 cursor-pointer items-center gap-1 rounded-xl border px-2.5 text-xs font-extrabold ${
            rotated
              ? 'border-teal-400 bg-teal-500/25 text-teal-100'
              : 'border-white/15 bg-white/10 text-white'
          }`}
        >
          <RotateCw className="h-4 w-4" aria-hidden="true" />
          <span>تدوير</span>
        </button>
        <button
          type="button"
          data-testid="scientific-zoom-close"
          onClick={onClose}
          aria-label="إغلاق"
          className="inline-flex h-11 cursor-pointer items-center gap-1 rounded-xl border border-rose-400/40 bg-rose-500/20 px-3 text-xs font-extrabold text-rose-100"
        >
          <X className="h-4 w-4" aria-hidden="true" />
          <span>إغلاق</span>
        </button>
      </div>

      {/* Caption (non-blocking, only when zoomed out) */}
      {captionAr && zoom <= 1.05 && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="pointer-events-none absolute inset-x-0 bottom-20 mx-auto max-w-3xl px-3"
        >
          <p className="rounded-xl bg-slate-900/85 px-3 py-1.5 text-center text-[11px] font-bold leading-snug text-slate-100">
            {captionAr}
          </p>
        </div>
      )}
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(content, document.body) : content;
}

/** True when a ZoomableVisualFrame is rendered inside another one: inner frames stay passive. */
const ZoomableFrameNestingContext = createContext(false);

interface ZoomableVisualFrameProps {
  children: ReactNode;
  labelAr: string;
  subtitleAr?: string;
  captionAr?: string;
  className?: string;
  /** When true (default) clicking the figure itself opens the zoom lightbox. */
  clickToZoom?: boolean;
  showButton?: boolean;
  testId?: string;
  buttonTestId?: string;
}

/**
 * Reusable wrapper: wraps any image or inline SVG figure with a discreet 44x44 magnify button
 * (and optional click-on-figure) that opens the unified ScientificZoomLightbox.
 */
export function ZoomableVisualFrame({
  children,
  labelAr,
  subtitleAr,
  captionAr,
  className = '',
  clickToZoom = true,
  showButton = true,
  testId = 'zoomable-visual-frame',
  buttonTestId,
}: ZoomableVisualFrameProps) {
  const isNested = useContext(ZoomableFrameNestingContext);
  const contentRef = useRef<HTMLDivElement>(null);
  const [source, setSource] = useState<ZoomSource | null>(null);
  const [open, setOpen] = useState(false);

  const openZoom = useCallback(() => {
    const captured = captureZoomSource(contentRef.current);
    if (!captured) return;
    setSource(captured);
    setOpen(true);
  }, []);

  // Nested frame: render only the visual (no extra button, no second lightbox).
  if (isNested) {
    return (
      <div data-testid={testId} className={className}>
        {children}
      </div>
    );
  }

  return (
    <ZoomableFrameNestingContext.Provider value={true}>
    <div data-testid={testId} className={`relative ${className}`.trim()}>
      <div
        ref={contentRef}
        onClick={
          clickToZoom
            ? (e) => {
                // Do not hijack clicks on real buttons/links inside the figure
                const target = e.target as HTMLElement | null;
                if (target && target.closest('button, a, input, select, textarea')) return;
                openZoom();
              }
            : undefined
        }
        className={clickToZoom ? 'cursor-zoom-in' : undefined}
      >
        {children}
      </div>

      {showButton && (
        <button
          type="button"
          data-testid={buttonTestId ?? `${testId}-zoom-btn`}
          onClick={(e) => {
            e.stopPropagation();
            openZoom();
          }}
          aria-label={`تكبير: ${labelAr}`}
          title={labelAr}
          className="absolute bottom-1.5 left-1.5 z-20 inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-teal-500/40 bg-white/95 text-teal-800 shadow-md backdrop-blur-xs transition-transform active:scale-95 dark:border-teal-400/40 dark:bg-slate-900/95 dark:text-teal-300"
        >
          <Maximize2 className="h-5 w-5" aria-hidden="true" />
        </button>
      )}

      <ScientificZoomLightbox
        open={open}
        onClose={() => setOpen(false)}
        titleAr={labelAr}
        subtitleAr={subtitleAr}
        captionAr={captionAr}
        source={source}
        testId={`${testId}-lightbox`}
      />
    </div>
    </ZoomableFrameNestingContext.Provider>
  );
}
