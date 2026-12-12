// public/sw-notifications.js
// Imported by the Workbox-generated Service Worker to support:
//   1. Browser Push & System Notification click handling for daily 3-minute reviews.
//   2. Same-origin URL & client validation (prevents open-redirect / prefix spoofing).
//   3. Client message bridge (SKIP_WAITING, offline cache warm-up, health ping).

const DEFAULT_DAILY_REVIEW_URL = '/?dailyReview=1';
const NOTIFICATION_ICON_URL = '/icons/icon-192.png';
const NOTIFICATION_BADGE_URL = '/icons/icon-192.png';
const DEFAULT_NOTIFICATION_TAG = 'kunz-daily-3min-reminder';
const OFFLINE_WARM_CACHE_NAME = 'kunz-offline-runtime-v1';

/**
 * Validates that a candidate navigation URL resolves strictly to the current
 * Service Worker origin (blocking external origins, protocol-relative // URLs,
 * javascript:, data:, and malformed inputs).
 */
function resolveSafeSameOriginUrl(rawUrl, fallbackUrl = DEFAULT_DAILY_REVIEW_URL) {
  if (typeof rawUrl !== 'string') return fallbackUrl;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.startsWith('//') || /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
    // Allow full same-origin http(s) URLs only after strict URL parsing below;
    // immediately reject protocol-relative or non-http(s) schemes.
    if (!/^https?:\/\//i.test(trimmed)) {
      return fallbackUrl;
    }
  }
  try {
    const parsed = new URL(trimmed, self.location.origin);
    if (parsed.origin !== self.location.origin) {
      return fallbackUrl;
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return fallbackUrl;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallbackUrl;
  }
}

/**
 * Checks whether a WindowClient URL strictly belongs to self.location.origin
 * (immune to prefix-spoofing like https://origin.attacker.com).
 */
function isSameOriginClient(clientUrl) {
  if (typeof clientUrl !== 'string' || !clientUrl) return false;
  try {
    return new URL(clientUrl).origin === self.location.origin;
  } catch {
    return false;
  }
}

/**
 * Verifies a fetched response is safe to store in CacheStorage and does not
 * poison non-HTML asset keys (e.g. .json/.png/.svg/.woff2/.mp3) with SPA HTML.
 */
function isSafeCacheableAssetResponse(pathname, response) {
  if (!response || !response.ok || response.status !== 200) {
    return false;
  }
  const contentType = (response.headers && response.headers.get('content-type')) || '';
  const isHtmlAsset = pathname === '/' || /\.html?$/i.test(pathname);
  if (!isHtmlAsset && /text\/html/i.test(contentType)) {
    return false;
  }
  return true;
}

self.addEventListener('push', (event) => {
  let title = 'كوتش سينا · حان وقت مراجعة الـ 15 دقيقة!';
  let body =
    'تحدّيك اليومي في علوم الطبيعة والحياة بانتظارك — 3 دقائق فقط للحفاظ على سلسلتك.';
  let tag = DEFAULT_NOTIFICATION_TAG;
  let url = DEFAULT_DAILY_REVIEW_URL;

  if (event.data) {
    try {
      const payload = event.data.json();
      if (typeof payload?.title === 'string' && payload.title.trim()) {
        title = payload.title.trim().slice(0, 140);
      }
      if (typeof payload?.body === 'string' && payload.body.trim()) {
        body = payload.body.trim().slice(0, 320);
      }
      if (typeof payload?.tag === 'string' && payload.tag.trim()) {
        tag = payload.tag.trim().slice(0, 64);
      }
      if (typeof payload?.url === 'string') {
        url = resolveSafeSameOriginUrl(payload.url, DEFAULT_DAILY_REVIEW_URL);
      }
    } catch {
      try {
        const text = event.data.text?.();
        if (typeof text === 'string' && text.trim()) {
          body = text.trim().slice(0, 320);
        }
      } catch {
        // Keep safe default Arabic reminder copy
      }
    }
  }

  event.waitUntil(
    self.registration
      .showNotification(title, {
        body,
        icon: NOTIFICATION_ICON_URL,
        badge: NOTIFICATION_BADGE_URL,
        tag,
        dir: 'rtl',
        lang: 'ar',
        renotify: true,
        data: { url },
      })
      .catch(() => undefined),
  );
});

self.addEventListener('notificationclick', (event) => {
  if (event.notification && typeof event.notification.close === 'function') {
    event.notification.close();
  }

  if (event.action === 'dismiss') {
    return;
  }

  const rawUrl =
    typeof event.notification?.data?.url === 'string'
      ? event.notification.data.url
      : DEFAULT_DAILY_REVIEW_URL;
  const safeUrl = resolveSafeSameOriginUrl(rawUrl, DEFAULT_DAILY_REVIEW_URL);

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if (isSameOriginClient(client.url) && typeof client.focus === 'function') {
            try {
              client.postMessage({
                type: 'KUNZ_START_DAILY_REVIEW',
                url: safeUrl,
              });
            } catch {
              // Ignore postMessage failures on closing tabs
            }
            return client.focus();
          }
        }
        if (self.clients && typeof self.clients.openWindow === 'function') {
          return self.clients.openWindow(safeUrl);
        }
        return undefined;
      })
      .catch(() => undefined),
  );
});

self.addEventListener('message', (event) => {
  const payload = event.data;
  if (!payload || typeof payload !== 'object') return;

  if (payload.type === 'KUNZ_SKIP_WAITING' || payload.type === 'SKIP_WAITING') {
    if (typeof self.skipWaiting === 'function') {
      self.skipWaiting();
    }
    return;
  }

  if (payload.type === 'KUNZ_PING') {
    if (event.ports && event.ports[0] && typeof event.ports[0].postMessage === 'function') {
      event.ports[0].postMessage({ ok: true, source: 'kunz-sw-notifications' });
    }
    return;
  }

  if (payload.type === 'KUNZ_WARM_OFFLINE_CACHE' && Array.isArray(payload.urls)) {
    const safeUrls = payload.urls
      .filter((u) => typeof u === 'string')
      .slice(0, 40)
      .map((u) => resolveSafeSameOriginUrl(u, ''))
      .filter((u) => Boolean(u) && !u.startsWith('/api/'));

    if (safeUrls.length === 0 || typeof caches === 'undefined') return;

    /**
     * VAGUE 3 (OFF-03): the progress report MUST be honest.
     * `cachedCount` counts ONLY the assets that are REALLY present in the
     * CacheStorage, and `failedCount` reports the assets that could not be
     * cached (network error, non-200, non-cacheable content type).
     * The UI uses `failedCount` to show a PARTIAL state + retry button instead
     * of a fake "100 % ready".
     */
    const notifyProgress = async (
      cachedCount,
      totalCount,
      done,
      currentUrl,
      failedCount = 0,
    ) => {
      try {
        const clientList = await self.clients.matchAll({
          type: 'window',
          includeUncontrolled: true,
        });
        const percent =
          totalCount > 0 ? Math.min(100, Math.round((cachedCount / totalCount) * 100)) : 100;
        for (const client of clientList) {
          if (isSameOriginClient(client.url)) {
            client.postMessage({
              type: 'KUNZ_WARM_PROGRESS',
              cachedCount,
              failedCount,
              totalCount,
              percent,
              done,
              currentUrl: currentUrl || null,
            });
          }
        }
      } catch {
        // Ignore transient client messaging errors
      }
    };

    event.waitUntil(
      caches
        .open(OFFLINE_WARM_CACHE_NAME)
        .then(async (cache) => {
          const totalCount = safeUrls.length;
          let cachedCount = 0;
          let failedCount = 0;
          await notifyProgress(0, totalCount, false, null, 0);

          for (const relativeUrl of safeUrls) {
            let cachedSuccessfully = false;
            try {
              const existing = await cache.match(relativeUrl);
              if (existing) {
                cachedSuccessfully = true;
              } else {
                const response = await fetch(relativeUrl, { credentials: 'same-origin' });
                const parsed = new URL(relativeUrl, self.location.origin);
                if (isSafeCacheableAssetResponse(parsed.pathname, response)) {
                  await cache.put(relativeUrl, response.clone());
                  // Re-verify the asset is REALLY readable from the cache.
                  const written = await cache.match(relativeUrl);
                  cachedSuccessfully = Boolean(written);
                }
              }
            } catch {
              // Offline or transient asset error: skip without aborting remaining assets
              cachedSuccessfully = false;
            }

            if (cachedSuccessfully) {
              cachedCount += 1;
            } else {
              failedCount += 1;
            }
            await notifyProgress(
              cachedCount,
              totalCount,
              false,
              relativeUrl,
              failedCount,
            );
          }

          // The final report carries the REAL counts — never a forced 100 %.
          await notifyProgress(
            cachedCount,
            totalCount,
            true,
            null,
            failedCount,
          );
        })
        .catch(() => undefined),
    );
  }
});
