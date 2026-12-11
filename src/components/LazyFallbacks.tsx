// src/components/LazyFallbacks.tsx
// Dedicated RTL Arabic Suspense fallbacks for every lazy-loaded view, modal,
// drawer, floating bubble, and focus overlay using our scientific rotating DNA helix.

import { DnaSpinner } from './DnaSpinner';

interface WorkspaceChunkFallbackProps {
  labelAr?: string;
}

export function WorkspaceChunkFallback({
  labelAr = 'جاري تحميل فضاء المراجعة...',
}: WorkspaceChunkFallbackProps) {
  return (
    <div
      dir="rtl"
      role="status"
      aria-live="polite"
      data-testid="workspace-chunk-fallback"
      className="flex min-h-[280px] flex-col items-center justify-center gap-3.5 rounded-2xl border border-stone-200/80 bg-white/85 p-8 text-center shadow-xs dark:border-slate-800 dark:bg-slate-900/85"
    >
      <DnaSpinner size="lg" />
      <p className="text-xs font-extrabold text-stone-700 dark:text-slate-200">
        {labelAr}
      </p>
      <div aria-hidden="true" className="mt-1 flex w-full max-w-xs flex-col gap-2">
        <div className="h-2.5 w-full animate-pulse rounded-full bg-stone-200/80 dark:bg-slate-800" />
        <div className="mx-auto h-2.5 w-3/4 animate-pulse rounded-full bg-stone-200/60 dark:bg-slate-800/70" />
      </div>
    </div>
  );
}

interface ModalChunkFallbackProps {
  labelAr?: string;
}

export function ModalChunkFallback({
  labelAr = 'جاري فتح النافذة...',
}: ModalChunkFallbackProps) {
  return (
    <div
      dir="rtl"
      role="status"
      aria-live="polite"
      data-testid="modal-chunk-fallback"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
    >
      <div className="flex w-full max-w-sm flex-col items-center gap-3 rounded-2xl border border-stone-200 bg-white px-6 py-7 text-center shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        <DnaSpinner size="lg" />
        <p className="text-sm font-extrabold text-stone-800 dark:text-slate-100">
          {labelAr}
        </p>
      </div>
    </div>
  );
}

export function DrawerChunkFallback({
  labelAr = 'جاري فتح كوتش سينا...',
}: {
  labelAr?: string;
}) {
  return (
    <div
      dir="rtl"
      role="status"
      aria-live="polite"
      data-testid="drawer-chunk-fallback"
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 p-0 backdrop-blur-xs sm:items-center sm:p-4"
    >
      <div className="flex h-[55vh] w-full max-w-2xl flex-col items-center justify-center gap-3 rounded-t-3xl border border-teal-200/80 bg-white px-6 py-8 text-center shadow-2xl sm:rounded-3xl dark:border-slate-700 dark:bg-slate-900">
        <DnaSpinner size="lg" />
        <p className="text-sm font-extrabold text-teal-800 dark:text-teal-300">
          {labelAr}
        </p>
      </div>
    </div>
  );
}

export function FloatingBubbleFallback() {
  return (
    <div
      dir="rtl"
      role="status"
      aria-live="polite"
      className="fixed right-4 bottom-20 z-40 flex items-center gap-2 rounded-2xl border border-teal-200/80 bg-white/95 px-3.5 py-2.5 text-xs font-bold text-teal-800 shadow-lg sm:bottom-5 dark:border-slate-700 dark:bg-slate-900/95 dark:text-teal-300"
    >
      <DnaSpinner size="sm" />
      <span>جاري التحميل...</span>
    </div>
  );
}

export function OverlayChunkFallback({
  labelAr = 'جاري تفعيل الوضع...',
}: {
  labelAr?: string;
}) {
  return (
    <div
      dir="rtl"
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed top-16 left-1/2 z-50 inline-flex -translate-x-1/2 items-center gap-2 rounded-full border border-stone-200/80 bg-white/90 px-3.5 py-1.5 text-[11px] font-bold text-stone-700 shadow-md backdrop-blur-xs dark:border-slate-700 dark:bg-slate-900/90 dark:text-slate-200"
    >
      <DnaSpinner size="sm" />
      <span>{labelAr}</span>
    </div>
  );
}
