// src/lib/pwaRuntime.ts
// Centralized Service Worker lifecycle manager for Kunz El Ouloum PWA:
// - Smart startup check: inspects existing ServiceWorker registration and activates immediately if absent
// - Warms essential offline assets (tutor JSON bases, icons, brand logos) with live progress tracking
// - Exposes a lightweight subscription store for AppSessionContext & OfflineIndicator precache UI

import { registerSW } from 'virtual:pwa-register';

export type SwPrecachePhase =
  | 'idle'
  | 'checking'
  | 'registering'
  | 'caching'
  | 'ready'
  | 'partial'
  | 'unsupported'
  | 'error';

export interface PwaLifecycleSnapshot {
  swRegistered: boolean;
  swControlling: boolean;
  offlineReady: boolean;
  needRefresh: boolean;
  registrationError: string | null;
  precachePhase: SwPrecachePhase;
  /** Number of core assets ACTUALLY present in the cache (never a guess). */
  precacheCachedCount: number;
  precacheTotalCount: number;
  /** Number of core assets whose caching FAILED (network error or bad HTTP status). */
  precacheFailedCount: number;
  precachePercent: number;
  precacheCompletedAtIso: string | null;
  precacheIndicatorDismissed: boolean;
}

export const CORE_OFFLINE_WARM_URLS: readonly string[] = [
  '/manifest.webmanifest',
  '/tutor/lesson-index.json',
  '/tutor/knowledge.json',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/apple-touch-icon.png',
  '/assets/coach-sina/coach-avatar.png',
  '/assets/coach-sina/coach-portrait-square.png',
  '/assets/images/mascot-512.png',
];

const CLIENT_FALLBACK_WARM_CACHE_NAME = 'kunz-offline-runtime-v1';

type PwaListener = (snapshot: PwaLifecycleSnapshot) => void;

const listeners = new Set<PwaListener>();

let snapshot: PwaLifecycleSnapshot = {
  swRegistered: false,
  swControlling: false,
  offlineReady: false,
  needRefresh: false,
  registrationError: null,
  precachePhase: 'idle',
  precacheCachedCount: 0,
  precacheTotalCount: CORE_OFFLINE_WARM_URLS.length,
  precacheFailedCount: 0,
  precachePercent: 0,
  precacheCompletedAtIso: null,
  precacheIndicatorDismissed: false,
};

let updateSwFn: ((reloadPage?: boolean) => Promise<void>) | null = null;
let initialized = false;
let swMessageListenerBound = false;
let warmFallbackInFlight: Promise<void> | null = null;
let updateCheckIntervalId: number | null = null;

function emit(patch: Partial<PwaLifecycleSnapshot>): void {
  snapshot = { ...snapshot, ...patch };
  for (const listener of listeners) {
    try {
      listener(snapshot);
    } catch {
      // Keep other subscribers unaffected
    }
  }
}

export function getPwaLifecycleSnapshot(): PwaLifecycleSnapshot {
  return snapshot;
}

export function subscribePwaLifecycle(listener: PwaListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function bindSwProgressListener(): void {
  if (swMessageListenerBound) return;
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  swMessageListenerBound = true;

  navigator.serviceWorker.addEventListener('message', (event: MessageEvent) => {
    const data = event.data as
      | {
          type?: string;
          cachedCount?: number;
          failedCount?: number;
          totalCount?: number;
          percent?: number;
          done?: boolean;
        }
      | null
      | undefined;
    if (!data || data.type !== 'KUNZ_WARM_PROGRESS') return;

    const total =
      typeof data.totalCount === 'number' && data.totalCount > 0
        ? data.totalCount
        : CORE_OFFLINE_WARM_URLS.length;
    const cached = Math.max(0, Math.min(total, data.cachedCount ?? 0));
    const failed = Math.max(0, Math.min(total, data.failedCount ?? 0));
    const reportedPercent =
      typeof data.percent === 'number'
        ? Math.max(0, Math.min(100, Math.round(data.percent)))
        : Math.round((cached / total) * 100);
    const done = Boolean(data.done) || cached + failed >= total;

    // VAGUE 3 (OFF-03): the phase is derived from the REAL counts.
    // `ready` requires ZERO failure; anything else is `partial` and the
    // percentage shown to the student is the honest one (never a fake 100 %).
    const isFullyReady = done && failed === 0 && cached >= total;
    const phase: SwPrecachePhase = done
      ? failed > 0
        ? 'partial'
        : 'ready'
      : 'caching';
    const honestPercent = isFullyReady ? 100 : reportedPercent;

    emit({
      swRegistered: true,
      swControlling: Boolean(navigator.serviceWorker.controller),
      precachePhase: phase,
      precacheCachedCount: cached,
      precacheTotalCount: total,
      precacheFailedCount: failed,
      precachePercent: honestPercent,
      offlineReady: isFullyReady ? true : snapshot.offlineReady,
      precacheCompletedAtIso: done
        ? snapshot.precacheCompletedAtIso ?? new Date().toISOString()
        : null,
    });
  });
}

/**
 * Progressive client-side CacheStorage warm-up fallback so core offline assets
 * still complete with deterministic progress even if the active SW does not yet
 * respond to `KUNZ_WARM_OFFLINE_CACHE` messages (e.g., first load in dev mode).
 *
 * VAGUE 3 (OFF-03): the counter is incremented ONLY when the asset is REALLY
 * present in the cache. A failed fetch, a non-200 response or an HTML fallback
 * NEVER counts as "ready". When at least one asset failed, the phase becomes
 * `partial` (never `ready`) and `precacheFailedCount` is surfaced to the UI so
 * it can offer a retry instead of claiming a fake "100 % prêt".
 */
async function warmCoreAssetsInCacheStorageWithProgress(): Promise<void> {
  if (typeof window === 'undefined') return;
  if (snapshot.precachePhase === 'ready' && snapshot.precachePercent === 100) return;
  if (warmFallbackInFlight) return warmFallbackInFlight;

  warmFallbackInFlight = (async () => {
    const total = CORE_OFFLINE_WARM_URLS.length;
    emit({
      precachePhase: 'caching',
      precacheTotalCount: total,
      precacheCachedCount: Math.max(snapshot.precacheCachedCount, 0),
      precacheFailedCount: 0,
    });

    const hasCaches = typeof caches !== 'undefined';
    let cache: Cache | null = null;
    if (hasCaches) {
      try {
        cache = await caches.open(CLIENT_FALLBACK_WARM_CACHE_NAME);
      } catch {
        cache = null;
      }
    }

    let completed = 0;
    let failed = 0;
    for (const url of CORE_OFFLINE_WARM_URLS) {
      // Stop fallback loop early if the SW already reported 100% completion
      if (snapshot.precachePhase === 'ready' && snapshot.precachePercent === 100) {
        return;
      }
      // TRUE only when the asset is ACTUALLY in the cache after this iteration.
      let cachedSuccessfully = false;
      try {
        if (cache) {
          const existing = await cache.match(url);
          if (existing) {
            cachedSuccessfully = true;
          } else {
            const res = await fetch(url, { credentials: 'same-origin' });
            const contentType = res.headers.get('content-type') || '';
            if (res.ok && res.status === 200 && !/text\/html/i.test(contentType)) {
              await cache.put(url, res.clone());
              cachedSuccessfully = true;
            }
          }
        }
      } catch {
        // Offline or transient asset fetch error — continue warming remaining items
        cachedSuccessfully = false;
      }

      if (cachedSuccessfully) {
        completed += 1;
      } else {
        failed += 1;
      }

      const percent = Math.min(100, Math.round((completed / total) * 100));
      emit({
        precachePhase: 'caching',
        precacheCachedCount: completed,
        precacheTotalCount: total,
        precacheFailedCount: failed,
        precachePercent: percent,
      });
    }

    const isComplete = completed >= total;
    emit({
      // `ready` means "EVERY core asset is really cached". Anything else is
      // `partial`, never a fake 100 %.
      precachePhase: isComplete ? 'ready' : 'partial',
      precacheCachedCount: completed,
      precacheTotalCount: total,
      precacheFailedCount: failed,
      // VAGUE 3 (OFF-03): the honest percentage — the real number of cached
      // assets over the real total. NEVER forced to 100 %.
      precachePercent: isComplete
        ? 100
        : total > 0
          ? Math.min(100, Math.round((completed / total) * 100))
          : 0,
      offlineReady: isComplete ? true : snapshot.offlineReady,
      precacheCompletedAtIso: isComplete ? new Date().toISOString() : null,
    });
  })().finally(() => {
    warmFallbackInFlight = null;
  });

  return warmFallbackInFlight;
}

export function warmOfflineAssetsViaSw(registration?: ServiceWorkerRegistration | null): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  bindSwProgressListener();

  const dispatchWarmMessage = (worker: ServiceWorker | null | undefined) => {
    if (!worker) return false;
    try {
      worker.postMessage({
        type: 'KUNZ_WARM_OFFLINE_CACHE',
        urls: [...CORE_OFFLINE_WARM_URLS],
      });
      return true;
    } catch {
      return false;
    }
  };

  let dispatched = false;
  if (registration?.active) {
    dispatched = dispatchWarmMessage(registration.active);
  } else if (navigator.serviceWorker.controller) {
    dispatched = dispatchWarmMessage(navigator.serviceWorker.controller);
  }

  if (!dispatched) {
    void navigator.serviceWorker.ready
      .then((readyReg) => {
        dispatchWarmMessage(readyReg.active);
      })
      .catch(() => undefined);
  }

  // Run CacheStorage progressive verification so UI progress always advances reliably
  void warmCoreAssetsInCacheStorageWithProgress();
}

export function initPwaServiceWorker(): void {
  if (initialized) return;
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    emit({ precachePhase: 'unsupported' });
    return;
  }
  initialized = true;
  bindSwProgressListener();
  emit({
    precachePhase: snapshot.precachePhase === 'ready' ? 'ready' : 'registering',
  });

  updateSwFn = registerSW({
    immediate: true,
    onOfflineReady() {
      emit({
        swRegistered: true,
        offlineReady: true,
        precachePhase: 'ready',
        precacheCachedCount: CORE_OFFLINE_WARM_URLS.length,
        precacheTotalCount: CORE_OFFLINE_WARM_URLS.length,
        precachePercent: 100,
        precacheCompletedAtIso: snapshot.precacheCompletedAtIso ?? new Date().toISOString(),
      });
    },
    onNeedRefresh() {
      emit({ needRefresh: true });
    },
    onRegisteredSW(_swUrl, registration) {
      emit({
        swRegistered: true,
        swControlling: Boolean(navigator.serviceWorker.controller),
        registrationError: null,
        precachePhase: snapshot.precachePhase === 'ready' ? 'ready' : 'caching',
      });
      warmOfflineAssetsViaSw(registration);

      if (registration && updateCheckIntervalId === null) {
        // Periodically check for updated lessons/assets while online
        updateCheckIntervalId = window.setInterval(() => {
          if (navigator.onLine) {
            void registration.update().catch(() => undefined);
          }
        }, 60 * 60 * 1000);
      }
    },
    onRegisterError(error: unknown) {
      const msg = error instanceof Error ? error.message : String(error);
      emit({
        registrationError: msg,
        precachePhase: 'error',
      });
      if (import.meta.env.DEV) {
        console.warn('[PWA] Service worker registration failed:', error);
      }
    },
  });
}

/**
 * Smart startup ServiceWorker audit invoked by `AppSessionContext`:
 *   1. Inspects `navigator.serviceWorker.getRegistration()` on boot.
 *   2. If no active/registered ServiceWorker exists, triggers immediate registration.
 *   3. Warms core offline resources with real-time progress reported to `OfflineIndicator`.
 */
export async function ensureServiceWorkerRegisteredAndWarm(): Promise<PwaLifecycleSnapshot> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    emit({ precachePhase: 'unsupported', swRegistered: false, swControlling: false });
    return snapshot;
  }

  bindSwProgressListener();
  emit({
    precachePhase: snapshot.precachePhase === 'ready' ? 'ready' : 'checking',
    precacheIndicatorDismissed: false,
  });

  try {
    const existingReg = await navigator.serviceWorker.getRegistration();
    const hasActiveOrPending = Boolean(
      existingReg && (existingReg.active || existingReg.installing || existingReg.waiting),
    );

    if (!hasActiveOrPending) {
      emit({ precachePhase: 'registering', swRegistered: false });
      initPwaServiceWorker();
      // Give registration a brief window, then ensure core assets begin warming
      await warmCoreAssetsInCacheStorageWithProgress();
      return snapshot;
    }

    // Already registered — keep Workbox listeners hooked and verify core cache completeness
    if (!initialized) {
      initPwaServiceWorker();
    }
    emit({
      swRegistered: true,
      swControlling: Boolean(navigator.serviceWorker.controller),
      registrationError: null,
    });
    warmOfflineAssetsViaSw(existingReg);
    await warmCoreAssetsInCacheStorageWithProgress();
    return snapshot;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    emit({
      registrationError: msg,
      precachePhase: 'error',
    });
    return snapshot;
  }
}

export async function applyPwaUpdate(): Promise<void> {
  if (typeof window === 'undefined') return;
  if (updateSwFn) {
    emit({ needRefresh: false });
    await updateSwFn(true);
    return;
  }
  if ('serviceWorker' in navigator) {
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg?.waiting) {
        reg.waiting.postMessage({ type: 'KUNZ_SKIP_WAITING' });
      }
    } catch {
      // Fall through to reload
    }
  }
  window.location.reload();
}

export function dismissPwaRefreshPrompt(): void {
  emit({ needRefresh: false });
}

export function dismissPrecacheIndicator(): void {
  emit({ precacheIndicatorDismissed: true });
}

/**
 * VAGUE 3 (OFF-03) — Retry the offline core-asset warm-up.
 *
 * When the warm-up ended in a `partial` phase (some core assets could not be
 * cached because the network was unreachable), the student gets an explicit
 * "retry" action instead of a fake "100 % ready" badge.
 *
 * The retry resets the honest counters, re-asks the Service Worker to warm the
 * core URLs and re-runs the client-side CacheStorage verification. It NEVER
 * reports `ready` unless every core asset is REALLY readable from the cache.
 */
export async function retryOfflineAssetWarmup(): Promise<PwaLifecycleSnapshot> {
  if (typeof window === 'undefined') return snapshot;

  // Let any in-flight warm-up settle first so the counters are not interleaved.
  if (warmFallbackInFlight) {
    try {
      await warmFallbackInFlight;
    } catch {
      // Ignore transient failures — the retry below performs a fresh pass.
    }
  }

  emit({
    precachePhase: 'caching',
    precacheCachedCount: 0,
    precacheTotalCount: CORE_OFFLINE_WARM_URLS.length,
    precacheFailedCount: 0,
    precachePercent: 0,
    precacheCompletedAtIso: null,
    precacheIndicatorDismissed: false,
    offlineReady: false,
  });

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      warmOfflineAssetsViaSw(reg ?? null);
    }
  } catch {
    // The client-side fallback below is enough on its own.
  }

  await warmCoreAssetsInCacheStorageWithProgress();
  return snapshot;
}
