// src/components/OfflineIndicator.tsx
// Renders the offline connectivity badge alongside a compact Service Worker core-resource
// precaching progress indicator driven by AppSessionContext's smart SW startup check.

import { useEffect, useState, useSyncExternalStore } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CloudDownload,
  RefreshCw,
  WifiOff,
  X,
} from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import {
  applyPwaUpdate,
  dismissPrecacheIndicator,
  dismissPwaRefreshPrompt,
  getPwaLifecycleSnapshot,
  retryOfflineAssetWarmup,
  subscribePwaLifecycle,
} from '../lib/pwaRuntime';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  const pwaState = useSyncExternalStore(
    subscribePwaLifecycle,
    getPwaLifecycleSnapshot,
    getPwaLifecycleSnapshot,
  );
  const [retrying, setRetrying] = useState(false);

  // Keep cache notices transient on narrow screens; retain partial failures so retry stays available.
  useEffect(() => {
    if (
      pwaState.precacheIndicatorDismissed ||
      !['checking', 'registering', 'caching', 'ready'].includes(pwaState.precachePhase)
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      dismissPrecacheIndicator();
    }, pwaState.precachePhase === 'ready' ? 1800 : 2800);
    return () => window.clearTimeout(timer);
  }, [pwaState.precacheIndicatorDismissed, pwaState.precachePhase]);

  const showPrecacheProgress =
    !pwaState.precacheIndicatorDismissed &&
    (pwaState.precachePhase === 'checking' ||
      pwaState.precachePhase === 'registering' ||
      pwaState.precachePhase === 'caching' ||
      pwaState.precachePhase === 'ready' ||
      pwaState.precachePhase === 'partial');

  const showAny = !isOnline || pwaState.needRefresh || showPrecacheProgress;
  if (!showAny) return null;

  const isCachingComplete = pwaState.precachePhase === 'ready';
  const isCachingPartial = pwaState.precachePhase === 'partial';

  /**
   * VAGUE 3 (OFF-03): the partial state NEVER claims "100 % ready".
   * It states the real numbers (cached / total, plus the failure count) and
   * offers an explicit retry.
   */
  const precacheLabel = isCachingPartial
    ? `تخزين جزئي للموارد الأساسية (${pwaState.precacheCachedCount}/${pwaState.precacheTotalCount}) · فشل ${pwaState.precacheFailedCount}`
    : pwaState.precachePhase === 'checking'
      ? 'فحص Service Worker...'
      : pwaState.precachePhase === 'registering'
        ? 'تفعيل التخزين المؤقت...'
        : pwaState.precachePhase === 'caching'
          ? `تخزين الموارد الأساسية (${pwaState.precacheCachedCount}/${pwaState.precacheTotalCount})`
          : 'الموارد الأساسية محفوظة للعمل بدون نت';

  const handleRetryWarmup = async () => {
    if (retrying) return;
    setRetrying(true);
    try {
      await retryOfflineAssetWarmup();
    } finally {
      setRetrying(false);
    }
  };

  return (
    <div
      dir="rtl"
      className="pointer-events-none fixed top-[92px] left-1/2 z-30 flex max-w-[calc(100vw-24px)] -translate-x-1/2 flex-wrap items-center justify-center gap-1.5 md:top-[68px] md:left-24 md:translate-x-0 md:justify-start [&>*]:pointer-events-auto"
    >
      {!isOnline && (
        <div
          role="status"
          aria-live="polite"
          data-testid="offline-indicator"
          className="flex items-center gap-2 rounded-full border border-amber-300/60 bg-amber-50/95 px-3 py-1.5 text-[11px] font-bold text-amber-900 shadow-sm backdrop-blur-md dark:border-amber-500/40 dark:bg-amber-950/95 dark:text-amber-100"
        >
          <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden="true" />
          <span>وضع عدم الاتصال — الدروس والمنهجية محفوظة محلياً</span>
        </div>
      )}

      {showPrecacheProgress && (
        <div
          role="status"
          aria-live="polite"
          data-testid="sw-precache-progress-indicator"
          data-precache-phase={pwaState.precachePhase}
          className={`flex items-center gap-2 rounded-full border px-2.5 py-1.5 text-[10px] font-bold shadow-sm backdrop-blur-md transition-colors duration-150 ${
            isCachingComplete
              ? 'border-emerald-500/35 bg-emerald-950/95 text-emerald-50'
              : isCachingPartial
                ? 'border-amber-500/40 bg-amber-950/95 text-amber-50'
                : 'border-teal-500/35 bg-slate-900/95 text-teal-50'
          }`}
        >
          {isCachingComplete ? (
            <CheckCircle2
              className="h-3.5 w-3.5 shrink-0 text-emerald-300"
              aria-hidden="true"
            />
          ) : isCachingPartial ? (
            <AlertTriangle
              className="h-3.5 w-3.5 shrink-0 text-amber-300"
              aria-hidden="true"
            />
          ) : (
              <CloudDownload
              className="h-3.5 w-3.5 shrink-0 text-teal-300"
              aria-hidden="true"
            />
          )}

          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <span>{precacheLabel}</span>
              <span className="font-mono text-[10px] opacity-90" dir="ltr">
                {pwaState.precachePercent}%
              </span>
            </div>
            <div
              role="progressbar"
              aria-label="تقدّم التخزين المؤقت للموارد الأساسية"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={pwaState.precachePercent}
              className="h-1 w-24 overflow-hidden rounded-full bg-white/15"
            >
              <div
              className={`h-full rounded-full transition-all duration-150 ${
                  isCachingComplete
                    ? 'bg-emerald-400'
                    : isCachingPartial
                      ? 'bg-amber-400'
                      : 'bg-teal-400'
                }`}
                style={{ width: `${Math.max(6, pwaState.precachePercent)}%` }}
              />
            </div>
          </div>

          {isCachingPartial && (
            <button
              type="button"
              disabled={retrying}
              data-testid="sw-precache-retry-btn"
              onClick={() => void handleRetryWarmup()}
              className="inline-flex min-h-[30px] shrink-0 cursor-pointer items-center gap-1 rounded-lg bg-amber-400 px-2 py-1 text-[11px] font-black text-slate-950 transition-colors hover:bg-amber-300 disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3 w-3 ${retrying ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>إعادة المحاولة</span>
            </button>
          )}

          <button
            type="button"
            onClick={dismissPrecacheIndicator}
            aria-label="إغلاق مؤشر التخزين المؤقت"
            className="cursor-pointer rounded-md p-0.5 text-white/70 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {isOnline && pwaState.needRefresh && (
        <div
          role="status"
          aria-live="polite"
          data-testid="pwa-update-banner"
          className="flex items-center gap-2 rounded-xl border border-teal-500/40 bg-teal-950/95 px-3 py-2 text-xs font-extrabold text-teal-50 shadow-lg backdrop-blur-md"
        >
          <RefreshCw className="h-3.5 w-3.5 shrink-0 text-teal-300" aria-hidden="true" />
          <span>يتوفر تحديث جديد للتطبيق</span>
          <button
            type="button"
            onClick={() => void applyPwaUpdate()}
            className="cursor-pointer rounded-lg bg-teal-500 px-2.5 py-1 text-[11px] font-black text-slate-950 transition-colors hover:bg-teal-400"
          >
            تحديث الآن
          </button>
          <button
            type="button"
            onClick={dismissPwaRefreshPrompt}
            aria-label="إغلاق إشعار التحديث"
            className="cursor-pointer rounded-md p-0.5 text-teal-200/80 transition-colors hover:bg-teal-900 hover:text-white"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
