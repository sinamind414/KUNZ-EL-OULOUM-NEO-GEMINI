// src/lib/chunkedRangeDownloader.ts
// Pure, reusable HTTP `Range` chunked download engine used by AppSessionContext
// for both Premium Lesson Packs (u4..u11) and Methodology Units.
// Supports:
//   - Progressive `fetch` with `Range: bytes=start-end` + `If-Range: <etag>` -> `206 Partial Content`
//   - Immediate persistence of every received chunk so network drops resume from the exact byte
//   - Automatic transient network retry with bounded backoff before pausing
//   - Server ETag / SHA-256 drift detection & HTTP 416 automatic clean restart

import {
  computeNextRangeWindow,
  parseContentRangeHeader,
} from './methodologyPackEngine.ts';
import {
  INTERACTIVE_CHUNK_TIMEOUT_MS,
  INTERACTIVE_RETRY_DELAY_MS,
  fetchWithInteractiveTimeout,
} from './clickLatencyBudget.ts';
import { resolveLicenseApiUrl } from './apkNetworkUtils.ts';

export interface ChunkedPartialSnapshot {
  bytes: Uint8Array<ArrayBuffer>;
  totalBytes: number;
  expectedSha256Hex: string;
  etag: string | null;
}

export interface ChunkedRangeProgress {
  receivedBytes: number;
  totalBytes: number;
  percent: number;
  chunksCompleted: number;
  resumedFromBytes: number;
  retryCount: number;
}

export interface ChunkedRangeFetchOptions {
  url: string;
  headers: Record<string, string>;
  chunkSizeBytes: number;
  initialBuffer?: Uint8Array | null;
  initialTotalBytes?: number | null;
  initialExpectedSha256Hex?: string | null;
  initialEtag?: string | null;
  signal?: AbortSignal;
  maxChunkRetries?: number;
  retryBaseDelayMs?: number;
  chunkTimeoutMs?: number;
  fetchImpl?: typeof fetch;
  onChunkPersisted?: (snapshot: ChunkedPartialSnapshot) => Promise<void> | void;
  onResetPartial?: () => Promise<void> | void;
  onProgress?: (progress: ChunkedRangeProgress) => void;
}

export type ChunkedRangeFetchResult =
  | {
      ok: true;
      bytes: Uint8Array<ArrayBuffer>;
      totalBytes: number;
      expectedSha256Hex: string;
      etag: string | null;
      chunksCompleted: number;
      resumedFromBytes: number;
    }
  | {
      ok: false;
      reason: 'aborted' | 'network_error' | 'unauthorized' | 'http_error';
      httpStatus?: number;
      partial: ChunkedPartialSnapshot;
      chunksCompleted: number;
      resumedFromBytes: number;
    };

function concatStrictBuffers(
  a: Uint8Array,
  b: Uint8Array,
): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(new ArrayBuffer(a.byteLength + b.byteLength));
  out.set(a, 0);
  out.set(b, a.byteLength);
  return out;
}

function waitDelay(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * VAGUE 3b (APK WEBVIEW) — `true` quand l'appareil est hors ligne.
 * Un téléchargement lancé hors ligne doit échouer TOUT DE SUITE, sans
 * attendre le timeout réseau du chunk.
 */
function isOfflineRuntime(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

/**
 * VAGUE 3b (APK WEBVIEW) — résout l'URL d'un pack vers une URL réellement
 * interrogeable dans l'APK WebView, via `resolveLicenseApiUrl()`.
 *
 *  · URL déjà ABSOLUE (`https://…`) → inchangée (déjà interrogeable) ;
 *  · chemin RELATIF (`/api/packs/premium-core`, `/api/packs/methodology/*`,
 *    `/api/packs/lessons/*`) → résolu vers l'hôte configuré
 *    (`VITE_API_BASE_URL` / pont Android). Hors APK et sans base configurée,
 *    `resolveLicenseApiUrl()` renvoie le chemin relatif : le comportement web
 *    (même origine) est donc INCHANGÉ ;
 *  · APK sans adresse de serveur → échec explicite (pas de fetch cassé).
 */
function resolvePackDownloadUrl(
  url: string,
): { ok: true; url: string } | { ok: false; error: string } {
  const trimmed = (url ?? '').trim();
  if (!trimmed) {
    return { ok: false, error: 'INVALID_API_URL' };
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return { ok: true, url: trimmed };
  }
  const resolved = resolveLicenseApiUrl(trimmed);
  if (!resolved.ok) {
    return { ok: false, error: resolved.error };
  }
  return { ok: true, url: resolved.url };
}

export async function executeChunkedRangeFetch(
  options: ChunkedRangeFetchOptions,
): Promise<ChunkedRangeFetchResult> {
  const fetchFn = options.fetchImpl ?? fetch;
  const maxChunkRetries = Math.max(0, options.maxChunkRetries ?? 1);
  const retryBaseDelayMs = Math.max(0, options.retryBaseDelayMs ?? INTERACTIVE_RETRY_DELAY_MS);
  const chunkTimeoutMs = options.chunkTimeoutMs ?? INTERACTIVE_CHUNK_TIMEOUT_MS;

  let accumulated: Uint8Array<ArrayBuffer> =
    options.initialBuffer && options.initialBuffer.byteLength > 0
      ? concatStrictBuffers(new Uint8Array(0), options.initialBuffer)
      : new Uint8Array(new ArrayBuffer(0));

  const resumedFromBytes = accumulated.byteLength;
  let totalBytes: number | null =
    options.initialTotalBytes && options.initialTotalBytes > 0
      ? options.initialTotalBytes
      : null;
  let expectedSha256 = (options.initialExpectedSha256Hex ?? '').trim().toLowerCase();
  let etag: string | null = options.initialEtag ?? null;
  let chunksCompleted = 0;
  let totalRetries = 0;

  // VAGUE 3b (APK WEBVIEW) — l'URL du pack est résolue vers une URL ABSOLUE
  // interrogeable dans l'APK WebView (`resolveLicenseApiUrl()`).
  // Hors ligne OU URL non résoluble → échec IMMÉDIAT : aucune requête n'est
  // émise et AUCUN timeout réseau n'est attendu.
  const resolvedTargetUrl = resolvePackDownloadUrl(options.url);
  if (!resolvedTargetUrl.ok || isOfflineRuntime()) {
    return {
      ok: false,
      reason: 'network_error',
      partial: {
        bytes: accumulated,
        totalBytes: totalBytes ?? accumulated.byteLength,
        expectedSha256Hex: expectedSha256,
        etag,
      },
      chunksCompleted,
      resumedFromBytes,
    };
  }
  const targetUrl = resolvedTargetUrl.url;

  while (true) {
    if (options.signal?.aborted) {
      return {
        ok: false,
        reason: 'aborted',
        partial: {
          bytes: accumulated,
          totalBytes: totalBytes ?? accumulated.byteLength,
          expectedSha256Hex: expectedSha256,
          etag,
        },
        chunksCompleted,
        resumedFromBytes,
      };
    }

    const windowSpec = computeNextRangeWindow(
      accumulated.byteLength,
      totalBytes,
      options.chunkSizeBytes,
    );
    if (!windowSpec) break;

    const reqHeaders: Record<string, string> = {
      ...options.headers,
      Range: windowSpec.rangeHeader,
    };
    if (etag) {
      reqHeaders['If-Range'] = etag;
    }

    let res: Response | null = null;
    let attempt = 0;

    // VAGUE 3b (APK WEBVIEW) — si la connexion tombe EN COURS de
    // téléchargement, on échoue tout de suite (pas d'attente du timeout
    // réseau du chunk). Le partial est persisté : la reprise se fera au
    // redémarrage, hors ligne ou non.
    if (isOfflineRuntime()) {
      if (accumulated.byteLength > 0) {
        await options.onChunkPersisted?.({
          bytes: accumulated,
          totalBytes: totalBytes ?? accumulated.byteLength,
          expectedSha256Hex: expectedSha256,
          etag,
        });
      }
      return {
        ok: false,
        reason: 'network_error',
        partial: {
          bytes: accumulated,
          totalBytes: totalBytes ?? accumulated.byteLength,
          expectedSha256Hex: expectedSha256,
          etag,
        },
        chunksCompleted,
        resumedFromBytes,
      };
    }

    while (attempt <= maxChunkRetries) {
      try {
        res = await fetchWithInteractiveTimeout(
          targetUrl,
          {
            method: 'GET',
            headers: reqHeaders,
            signal: options.signal,
          },
          {
            timeoutMs: chunkTimeoutMs,
            fetchImpl: fetchFn,
          },
        );
        break;
      } catch (err) {
        const isAborted = Boolean(options.signal?.aborted);
        if (isAborted) {
          if (accumulated.byteLength > 0) {
            await options.onChunkPersisted?.({
              bytes: accumulated,
              totalBytes: totalBytes ?? accumulated.byteLength,
              expectedSha256Hex: expectedSha256,
              etag,
            });
          }
          return {
            ok: false,
            reason: 'aborted',
            partial: {
              bytes: accumulated,
              totalBytes: totalBytes ?? accumulated.byteLength,
              expectedSha256Hex: expectedSha256,
              etag,
            },
            chunksCompleted,
            resumedFromBytes,
          };
        }

        if (attempt >= maxChunkRetries) {
          if (accumulated.byteLength > 0) {
            await options.onChunkPersisted?.({
              bytes: accumulated,
              totalBytes: totalBytes ?? accumulated.byteLength,
              expectedSha256Hex: expectedSha256,
              etag,
            });
          }
          return {
            ok: false,
            reason: 'network_error',
            partial: {
              bytes: accumulated,
              totalBytes: totalBytes ?? accumulated.byteLength,
              expectedSha256Hex: expectedSha256,
              etag,
            },
            chunksCompleted,
            resumedFromBytes,
          };
        }

        attempt += 1;
        totalRetries += 1;
        try {
          await waitDelay(retryBaseDelayMs * attempt, options.signal);
        } catch {
          return {
            ok: false,
            reason: 'aborted',
            partial: {
              bytes: accumulated,
              totalBytes: totalBytes ?? accumulated.byteLength,
              expectedSha256Hex: expectedSha256,
              etag,
            },
            chunksCompleted,
            resumedFromBytes,
          };
        }
      }
    }

    if (!res) {
      return {
        ok: false,
        reason: 'network_error',
        partial: {
          bytes: accumulated,
          totalBytes: totalBytes ?? accumulated.byteLength,
          expectedSha256Hex: expectedSha256,
          etag,
        },
        chunksCompleted,
        resumedFromBytes,
      };
    }

    // 416 Range Not Satisfiable (e.g. pack updated on server): reset cleanly from byte 0
    if (res.status === 416) {
      await options.onResetPartial?.();
      accumulated = new Uint8Array(new ArrayBuffer(0));
      totalBytes = null;
      etag = null;
      continue;
    }

    if (res.status === 401 || res.status === 403) {
      return {
        ok: false,
        reason: 'unauthorized',
        httpStatus: res.status,
        partial: {
          bytes: accumulated,
          totalBytes: totalBytes ?? accumulated.byteLength,
          expectedSha256Hex: expectedSha256,
          etag,
        },
        chunksCompleted,
        resumedFromBytes,
      };
    }

    if (!res.ok) {
      return {
        ok: false,
        reason: 'http_error',
        httpStatus: res.status,
        partial: {
          bytes: accumulated,
          totalBytes: totalBytes ?? accumulated.byteLength,
          expectedSha256Hex: expectedSha256,
          etag,
        },
        chunksCompleted,
        resumedFromBytes,
      };
    }

    const headerSha = (res.headers.get('X-Kunz-Pack-Sha256') ?? '')
      .trim()
      .toLowerCase();
    if (headerSha) {
      if (expectedSha256 && expectedSha256 !== headerSha && accumulated.byteLength > 0) {
        await options.onResetPartial?.();
        accumulated = new Uint8Array(new ArrayBuffer(0));
        totalBytes = null;
      }
      expectedSha256 = headerSha;
    }

    const headerEtag = res.headers.get('ETag');
    if (headerEtag) etag = headerEtag;

    let chunkBytes: Uint8Array;
    try {
      chunkBytes = new Uint8Array(await res.arrayBuffer());
    } catch (err) {
      const isAborted =
        options.signal?.aborted || (err as Error)?.name === 'AbortError';
      if (accumulated.byteLength > 0) {
        await options.onChunkPersisted?.({
          bytes: accumulated,
          totalBytes: totalBytes ?? accumulated.byteLength,
          expectedSha256Hex: expectedSha256,
          etag,
        });
      }
      return {
        ok: false,
        reason: isAborted ? 'aborted' : 'network_error',
        partial: {
          bytes: accumulated,
          totalBytes: totalBytes ?? accumulated.byteLength,
          expectedSha256Hex: expectedSha256,
          etag,
        },
        chunksCompleted,
        resumedFromBytes,
      };
    }

    if (res.status === 200) {
      // Server ignored Range (or If-Range failed and returned full representation)
      accumulated = concatStrictBuffers(new Uint8Array(0), chunkBytes);
      totalBytes = accumulated.byteLength;
      chunksCompleted += 1;
      options.onProgress?.({
        receivedBytes: accumulated.byteLength,
        totalBytes,
        percent: 90,
        chunksCompleted,
        resumedFromBytes,
        retryCount: totalRetries,
      });
      break;
    }

    // 206 Partial Content
    const parsedRange = parseContentRangeHeader(res.headers.get('Content-Range'));
    if (parsedRange) {
      totalBytes = parsedRange.total;
    } else if (totalBytes === null) {
      const cl = Number.parseInt(res.headers.get('Content-Length') ?? '0', 10);
      totalBytes =
        accumulated.byteLength + (Number.isFinite(cl) && cl > 0 ? cl : chunkBytes.byteLength);
    }

    accumulated = concatStrictBuffers(accumulated, chunkBytes);
    chunksCompleted += 1;

    const denom = Math.max(totalBytes ?? accumulated.byteLength, 1);
    await options.onChunkPersisted?.({
      bytes: accumulated,
      totalBytes: denom,
      expectedSha256Hex: expectedSha256,
      etag,
    });

    options.onProgress?.({
      receivedBytes: accumulated.byteLength,
      totalBytes: denom,
      percent: Math.min(92, Math.round((accumulated.byteLength / denom) * 90)),
      chunksCompleted,
      resumedFromBytes,
      retryCount: totalRetries,
    });

    if (totalBytes !== null && accumulated.byteLength >= totalBytes) {
      break;
    }
  }

  return {
    ok: true,
    bytes: accumulated,
    totalBytes: totalBytes ?? accumulated.byteLength,
    expectedSha256Hex: expectedSha256,
    etag,
    chunksCompleted,
    resumedFromBytes,
  };
}
