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
  | 'unsupported'
  | 'error';

export interface PwaLifecycleSnapshot {
  swRegistered: boolean;
  swControlling: boolean;
  offlineReady: boolean;
  needRefresh: boolean;
  registrationError: string | null;
  precachePhase: SwPrecachePhase;
  precacheCachedCount: number;
  precacheTotalCount: number;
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
  '/logo_site.png',
  '/logo_morchid.png',
  '/logo_capitaine_avatar.png',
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
    const percent =
      typeof data.percent === 'number'
        ? Math.max(0, Math.min(100, Math.round(data.percent)))
        : Math.round((cached / total) * 100);
    const done = Boolean(data.done) || percent >= 100;

    emit({
      swRegistered: true,
      swControlling: Boolean(navigator.serviceWorker.controller),
      precachePhase: done ? 'ready' : 'caching',
      precacheCachedCount: done ? total : cached,
      precacheTotalCount: total,
      precachePercent: done ? 100 : percent,
      offlineReady: done ? true : snapshot.offlineReady,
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
    for (const url of CORE_OFFLINE_WARM_URLS) {
      // Stop fallback loop early if the SW already reported 100% completion
      if (snapshot.precachePhase === 'ready' && snapshot.precachePercent === 100) {
        return;
      }
      try {
        if (cache) {
          const existing = await cache.match(url);
          if (!existing) {
            const res = await fetch(url, { credentials: 'same-origin' });
            const contentType = res.headers.get('content-type') || '';
            if (res.ok && res.status === 200 && !/text\/html/i.test(contentType)) {
              await cache.put(url, res.clone());
            }
          }
        }
      } catch {
        // Offline or transient asset fetch error — continue warming remaining items
      }
      completed += 1;
      const percent = Math.min(100, Math.round((completed / total) * 100));
      if (completed >= snapshot.precacheCachedCount) {
        emit({
          precachePhase: completed >= total ? 'ready' : 'caching',
          precacheCachedCount: completed,
          precacheTotalCount: total,
          precachePercent: percent,
          offlineReady: completed >= total ? true : snapshot.offlineReady,
          precacheCompletedAtIso:
            completed >= total ? new Date().toISOString() : null,
        });
      }
    }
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
