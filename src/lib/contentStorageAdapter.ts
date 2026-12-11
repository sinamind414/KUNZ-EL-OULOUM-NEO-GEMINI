// src/lib/contentStorageAdapter.ts
// Unified Web + Android Capacitor/Kotlin Storage Adapter for the 3-Layer Architecture:
//   - Layer 1 (Premium Core Pack < 1 MB): Resumable HTTP Range download + SHA-256 verification
//     + AES-256-GCM encrypted local vault (IndexedDB on Web, SQLCipher + Keystore on Android APK).
//   - Layer 2 (Scientific Plates per Unit): Resumable per-unit download into Cache API ('kunz-media-assets').
//   - Layer 3 (Captain Audio per Pack): Resumable optional download into Cache API ('kunz-audio-clips').

import type { ProgramChapterId } from '../data/nationalProgramData';
import { getClientDeviceId, getInMemoryEntitlementToken } from './entitlementClient';
import {
  buildLayer2UnitPlatesCatalog,
  buildLayer3AudioPacksCatalog,
  evaluateMonotonicClock,
  type AudioPackId,
  type Layer1PremiumChapterEntry,
  type Layer1PremiumCorePack,
} from './threeLayerContent';
import {
  decryptWithAesGcm,
  encryptWithAesGcm,
  isWebCryptoAesGcmSupported,
} from './webCryptoVault';
import {
  INTERACTIVE_CHUNK_TIMEOUT_MS,
  INTERACTIVE_NETWORK_TIMEOUT_MS,
  fetchWithInteractiveTimeout,
} from './clickLatencyBudget';

export const LAYER2_PLATES_CACHE_NAME = 'kunz-media-assets';
export const LAYER3_AUDIO_CACHE_NAME = 'kunz-audio-clips';
const LAYER1_IDB_NAME = 'kunz_layer1_vault_v1';
const LAYER1_IDB_STORE = 'packs';
const LAYER1_PACK_RECORD_KEY = 'premium_core_v1';
const LAYER1_PARTIAL_RECORD_KEY = 'premium_core_partial_v1';
const CLOCK_WATERMARK_STORAGE_KEY = 'kunz_monotonic_clock_watermark_v1';

/** Extended native Android Capacitor/Kotlin bridge contract for v1 APK */
export interface NativeThreeLayerStorageBridge {
  installEncryptedCorePack?: (payload: {
    packVersion: string;
    sha256Hex: string;
    packJson: string;
  }) => Promise<{ installed: boolean; storageEngine: 'android_sqlcipher_keystore' }>;
  getCorePackStatus?: () => Promise<{
    installed: boolean;
    packVersion: string | null;
    sha256Hex: string | null;
    bytes: number;
    chapterCount: number;
    installedAtIso: string | null;
  }>;
  readPremiumChapter?: (
    chapterId: ProgramChapterId,
  ) => Promise<Layer1PremiumChapterEntry | null>;
  wipeEncryptedCorePack?: () => Promise<void>;
}

declare global {
  interface Window {
    KunzNativeContentStore?: NativeThreeLayerStorageBridge;
  }
}

export interface Layer1PackStatus {
  installed: boolean;
  storageEngine: 'android_sqlcipher_keystore' | 'web_indexeddb_aes_gcm';
  packVersion: string | null;
  sha256Hex: string | null;
  bytes: number;
  chapterCount: number;
  installedAtIso: string | null;
  clockRollbackDetected: boolean;
  partialResumeBytes: number;
}

export interface Layer1DownloadProgress {
  phase: 'connecting' | 'downloading' | 'verifying' | 'encrypting' | 'done';
  receivedBytes: number;
  totalBytes: number;
  percent: number;
  resumedFromBytes: number;
}

export interface MediaCacheStatus {
  cachedCount: number;
  totalCount: number;
  cachedBytes: number;
  isComplete: boolean;
}

export interface MediaDownloadProgress {
  completed: number;
  total: number;
  skippedCached: number;
  failed: number;
  percent: number;
}

export interface ServerPacksManifest {
  packVersion: string;
  freeChapterIds: ProgramChapterId[];
  premiumChapterIds: ProgramChapterId[];
  layer1: {
    rawBytes: number;
    gzipBytes: number;
    sha256Hex: string;
    chapterCount: number;
    supportsRangeResume: boolean;
    endpoint: string;
  };
  layer2: {
    totalPlates: number;
    estimatedTotalBytes: number;
  };
  layer3: {
    totalClips: number;
    totalBytes: number;
    downloadedAtActivation: false;
  };
}

interface StoredEncryptedCoreRecord {
  key: string;
  packVersion: string;
  sha256Hex: string;
  bytes: number;
  chapterCount: number;
  installedAtIso: string;
  encryptedEnvelope: string;
}

interface StoredPartialDownloadRecord {
  key: string;
  sha256Hex: string;
  totalBytes: number;
  bytes: Uint8Array;
  updatedAtIso: string;
}

/* ============================================================================
 * INDEXEDDB HELPERS FOR LAYER 1 ENCRYPTED VAULT & RESUMABLE PARTIAL BUFFER
 * ========================================================================== */

let vaultDbPromise: Promise<IDBDatabase | null> | null = null;

function openLayer1Db(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  if (vaultDbPromise) return vaultDbPromise;

  vaultDbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const req = window.indexedDB.open(LAYER1_IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(LAYER1_IDB_STORE)) {
          db.createObjectStore(LAYER1_IDB_STORE, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => {
          try {
            db.close();
          } catch {
            // Ignore
          }
          vaultDbPromise = null;
        };
        resolve(db);
      };
      req.onerror = () => {
        vaultDbPromise = null;
        resolve(null);
      };
      req.onblocked = () => {
        vaultDbPromise = null;
        resolve(null);
      };
    } catch {
      vaultDbPromise = null;
      resolve(null);
    }
  });

  return vaultDbPromise;
}

async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openLayer1Db();
  if (!db) return null;
  return new Promise<T | null>((resolve) => {
    try {
      const tx = db.transaction(LAYER1_IDB_STORE, 'readonly');
      const req = tx.objectStore(LAYER1_IDB_STORE).get(key);
      req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbPut<T>(record: T): Promise<void> {
  const db = await openLayer1Db();
  if (!db) return;
  return new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(LAYER1_IDB_STORE, 'readwrite');
      tx.objectStore(LAYER1_IDB_STORE).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function idbDelete(key: string): Promise<void> {
  const db = await openLayer1Db();
  if (!db) return;
  return new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(LAYER1_IDB_STORE, 'readwrite');
      tx.objectStore(LAYER1_IDB_STORE).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

/* ============================================================================
 * MONOTONIC CLOCK WATERMARK PERSISTENCE
 * ========================================================================== */

export function checkAndAdvanceLocalClockWatermark(nowMs: number = Date.now()) {
  let storedMs: number | null = null;
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(CLOCK_WATERMARK_STORAGE_KEY);
      if (raw) {
        const parsed = Number.parseInt(raw, 10);
        if (Number.isFinite(parsed) && parsed > 0) {
          storedMs = parsed;
        }
      }
    } catch {
      // Ignore storage failures
    }
  }

  const verdict = evaluateMonotonicClock(nowMs, storedMs);
  if (typeof window !== 'undefined' && verdict.ok) {
    try {
      window.localStorage.setItem(
        CLOCK_WATERMARK_STORAGE_KEY,
        String(verdict.highWatermarkMs),
      );
    } catch {
      // Ignore storage failures
    }
  }
  return verdict;
}

/* ============================================================================
 * CRYPTO SHA-256 INTEGRITY VERIFICATION
 * ========================================================================== */

async function sha256HexFromBytes(bytes: Uint8Array): Promise<string> {
  if (!globalThis.crypto?.subtle) {
    throw new Error('Web Crypto SHA-256 unavailable');
  }
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', copy.buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function concatUint8Arrays(
  a: Uint8Array,
  b: Uint8Array,
): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(new ArrayBuffer(a.byteLength + b.byteLength));
  out.set(a, 0);
  out.set(b, a.byteLength);
  return out;
}

/* ============================================================================
 * LAYER 1: MANIFEST, RESUMABLE DOWNLOAD, ENCRYPTED VAULT & NATIVE ADAPTER
 * ========================================================================== */

export async function fetchServerPacksManifest(): Promise<ServerPacksManifest | null> {
  try {
    const res = await fetchWithInteractiveTimeout(
      '/api/packs/manifest',
      {
        headers: {
          'X-Requested-With': 'KunzApp',
          'X-Kunz-Device-Id': getClientDeviceId(),
        },
      },
      { timeoutMs: INTERACTIVE_NETWORK_TIMEOUT_MS },
    );
    if (!res.ok) return null;
    return (await res.json()) as ServerPacksManifest;
  } catch {
    return null;
  }
}

export async function getLayer1PackStatus(): Promise<Layer1PackStatus> {
  const clock = checkAndAdvanceLocalClockWatermark();
  const nativeStore =
    typeof window !== 'undefined' ? window.KunzNativeContentStore : undefined;

  if (nativeStore?.getCorePackStatus) {
    const status = await nativeStore.getCorePackStatus();
    return {
      installed: status.installed,
      storageEngine: 'android_sqlcipher_keystore',
      packVersion: status.packVersion,
      sha256Hex: status.sha256Hex,
      bytes: status.bytes,
      chapterCount: status.chapterCount,
      installedAtIso: status.installedAtIso,
      clockRollbackDetected: clock.rollbackDetected,
      partialResumeBytes: 0,
    };
  }

  const [record, partial] = await Promise.all([
    idbGet<StoredEncryptedCoreRecord>(LAYER1_PACK_RECORD_KEY),
    idbGet<StoredPartialDownloadRecord>(LAYER1_PARTIAL_RECORD_KEY),
  ]);

  return {
    installed: Boolean(record?.encryptedEnvelope),
    storageEngine: 'web_indexeddb_aes_gcm',
    packVersion: record?.packVersion ?? null,
    sha256Hex: record?.sha256Hex ?? null,
    bytes: record?.bytes ?? 0,
    chapterCount: record?.chapterCount ?? 0,
    installedAtIso: record?.installedAtIso ?? null,
    clockRollbackDetected: clock.rollbackDetected,
    partialResumeBytes: partial?.bytes?.byteLength ?? 0,
  };
}

/**
 * Downloads the Layer 1 Premium Core Pack (< 1 MB) from `/api/packs/premium-core`
 * with genuine HTTP Range resumability (206 Partial Content), SHA-256 integrity
 * verification, and encrypted local storage (Web AES-256-GCM or Android SQLCipher).
 */
export async function downloadLayer1PremiumCorePack(options?: {
  onProgress?: (progress: Layer1DownloadProgress) => void;
  signal?: AbortSignal;
}): Promise<{ ok: boolean; status?: Layer1PackStatus; error?: string }> {
  const token = getInMemoryEntitlementToken();
  if (!token) {
    return {
      ok: false,
      error: 'يرجى تفعيل اشتراكك أولاً لتحميل الحزمة الأساسية المتميزة (و4–و11).',
    };
  }

  const onProgress = options?.onProgress;
  onProgress?.({
    phase: 'connecting',
    receivedBytes: 0,
    totalBytes: 0,
    percent: 0,
    resumedFromBytes: 0,
  });

  // Check if a partial download exists from an earlier interrupted 3G transfer
  const existingPartial = await idbGet<StoredPartialDownloadRecord>(
    LAYER1_PARTIAL_RECORD_KEY,
  );
  let accumulated =
    existingPartial?.bytes instanceof Uint8Array && existingPartial.bytes.byteLength > 0
      ? new Uint8Array(existingPartial.bytes)
      : new Uint8Array(0);
  const resumedFromBytes = accumulated.byteLength;

  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    'X-Requested-With': 'KunzApp',
    'X-Kunz-Device-Id': getClientDeviceId(),
  };

  if (resumedFromBytes > 0) {
    headers.Range = `bytes=${resumedFromBytes}-`;
  }

  let response: Response;
  try {
    response = await fetchWithInteractiveTimeout(
      '/api/packs/premium-core',
      {
        method: 'GET',
        headers,
        signal: options?.signal,
      },
      { timeoutMs: INTERACTIVE_CHUNK_TIMEOUT_MS },
    );
  } catch (err) {
    if (options?.signal?.aborted) {
      return {
        ok: false,
        error: 'تم إيقاف التحميل مؤقتاً — يمكنك الاستئناف من نفس النقطة لاحقاً.',
      };
    }
    return {
      ok: false,
      error: 'تعذّر الاتصال بالخادم. تحقق من شبكة الإنترنت ثم أعد المحاولة.',
    };
  }

  // If server returned 416 (range no longer valid because pack updated), restart cleanly
  if (response.status === 416) {
    await idbDelete(LAYER1_PARTIAL_RECORD_KEY);
    accumulated = new Uint8Array(0);
    delete headers.Range;
    try {
      response = await fetchWithInteractiveTimeout(
        '/api/packs/premium-core',
        {
          method: 'GET',
          headers,
          signal: options?.signal,
        },
        { timeoutMs: INTERACTIVE_CHUNK_TIMEOUT_MS },
      );
    } catch {
      return { ok: false, error: 'تعذّر استئناف التحميل. أعد المحاولة.' };
    }
  }

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      return {
        ok: false,
        error: 'الاشتراك غير مفعّل أو غير موثّق على هذا الجهاز.',
      };
    }
    return {
      ok: false,
      error: `تعذّر تحميل الحزمة الأساسية (رمز الخطأ ${response.status}).`,
    };
  }

  const expectedSha256 = (response.headers.get('X-Kunz-Pack-Sha256') ?? '').trim().toLowerCase();
  const packVersion = response.headers.get('X-Kunz-Pack-Version') ?? '2026.1';

  // If server returned 200 instead of 206, replace any stale partial buffer
  if (response.status === 200) {
    accumulated = new Uint8Array(0);
  }

  const contentLengthHeader = Number.parseInt(
    response.headers.get('Content-Length') ?? '0',
    10,
  );
  const contentRangeHeader = response.headers.get('Content-Range');
  let totalBytes = contentLengthHeader;
  if (contentRangeHeader) {
    const match = /\/(\d+)$/.exec(contentRangeHeader);
    if (match) {
      totalBytes = Number.parseInt(match[1], 10);
    }
  } else if (response.status === 206 && contentLengthHeader > 0) {
    totalBytes = accumulated.byteLength + contentLengthHeader;
  }

  try {
    if (response.body) {
      const reader = response.body.getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value && value.byteLength > 0) {
          accumulated = concatUint8Arrays(accumulated, value);
          const denom = totalBytes > 0 ? totalBytes : accumulated.byteLength;
          onProgress?.({
            phase: 'downloading',
            receivedBytes: accumulated.byteLength,
            totalBytes: denom,
            percent: Math.min(92, Math.round((accumulated.byteLength / denom) * 90)),
            resumedFromBytes,
          });
        }
      }
    } else {
      const buf = new Uint8Array(await response.arrayBuffer());
      accumulated = concatUint8Arrays(accumulated, buf);
    }
  } catch (err) {
    // Persist partial progress for true 3G resumability!
    if (accumulated.byteLength > 0) {
      await idbPut<StoredPartialDownloadRecord>({
        key: LAYER1_PARTIAL_RECORD_KEY,
        sha256Hex: expectedSha256,
        totalBytes,
        bytes: accumulated,
        updatedAtIso: new Date().toISOString(),
      });
    }
    if ((err as Error)?.name === 'AbortError') {
      return {
        ok: false,
        error: 'تم إيقاف التحميل مؤقتاً وحفظ الجزء المحمّل للاستئناف لاحقاً.',
      };
    }
    return {
      ok: false,
      error: 'انقطع الاتصال أثناء التحميل — تم حفظ التقدّم ويمكنك الاستئناف فوراً.',
    };
  }

  // Verify SHA-256 integrity before storing
  onProgress?.({
    phase: 'verifying',
    receivedBytes: accumulated.byteLength,
    totalBytes: accumulated.byteLength,
    percent: 94,
    resumedFromBytes,
  });

  const computedSha256 = await sha256HexFromBytes(accumulated);
  if (expectedSha256 && computedSha256 !== expectedSha256) {
    await idbDelete(LAYER1_PARTIAL_RECORD_KEY);
    return {
      ok: false,
      error: 'فشل التحقق من سلامة الحزمة (SHA-256). يرجى إعادة التحميل.',
    };
  }

  const decodedJson = new TextDecoder().decode(accumulated);
  let parsedPack: Layer1PremiumCorePack;
  try {
    parsedPack = JSON.parse(decodedJson) as Layer1PremiumCorePack;
    if (!parsedPack || !parsedPack.chapters || parsedPack.chapterCount <= 0) {
      throw new Error('Invalid pack structure');
    }
  } catch {
    await idbDelete(LAYER1_PARTIAL_RECORD_KEY);
    return {
      ok: false,
      error: 'بنية الحزمة المستلمة غير صالحة. أعد المحاولة.',
    };
  }

  // Encrypt & persist into Native Android SQLCipher bridge OR Web AES-256-GCM IndexedDB vault
  onProgress?.({
    phase: 'encrypting',
    receivedBytes: accumulated.byteLength,
    totalBytes: accumulated.byteLength,
    percent: 97,
    resumedFromBytes,
  });

  const nativeStore =
    typeof window !== 'undefined' ? window.KunzNativeContentStore : undefined;
  if (nativeStore?.installEncryptedCorePack) {
    const installed = await nativeStore.installEncryptedCorePack({
      packVersion,
      sha256Hex: computedSha256,
      packJson: decodedJson,
    });
    if (!installed.installed) {
      return { ok: false, error: 'تعذّر حفظ الحزمة المشفّرة في قاعدة SQLCipher.' };
    }
  } else {
    if (!isWebCryptoAesGcmSupported()) {
      return { ok: false, error: 'تشفير Web Crypto غير مدعوم في هذا المتصفح.' };
    }
    const encryptedEnvelope = await encryptWithAesGcm(
      'layer1_premium_core_pack',
      decodedJson,
      { mode: 'device' },
    );
    await idbPut<StoredEncryptedCoreRecord>({
      key: LAYER1_PACK_RECORD_KEY,
      packVersion,
      sha256Hex: computedSha256,
      bytes: accumulated.byteLength,
      chapterCount: parsedPack.chapterCount,
      installedAtIso: new Date().toISOString(),
      encryptedEnvelope,
    });
  }

  await idbDelete(LAYER1_PARTIAL_RECORD_KEY);
  checkAndAdvanceLocalClockWatermark();

  const finalStatus = await getLayer1PackStatus();
  onProgress?.({
    phase: 'done',
    receivedBytes: accumulated.byteLength,
    totalBytes: accumulated.byteLength,
    percent: 100,
    resumedFromBytes,
  });

  return { ok: true, status: finalStatus };
}

export async function readPremiumChapterFromLayer1Vault(
  chapterId: ProgramChapterId,
): Promise<Layer1PremiumChapterEntry | null> {
  const clock = checkAndAdvanceLocalClockWatermark();
  if (clock.rollbackDetected) {
    return null;
  }

  const nativeStore =
    typeof window !== 'undefined' ? window.KunzNativeContentStore : undefined;
  if (nativeStore?.readPremiumChapter) {
    return nativeStore.readPremiumChapter(chapterId);
  }

  const record = await idbGet<StoredEncryptedCoreRecord>(LAYER1_PACK_RECORD_KEY);
  if (!record?.encryptedEnvelope) return null;

  const decrypted = await decryptWithAesGcm(
    'layer1_premium_core_pack',
    record.encryptedEnvelope,
    { mode: 'device' },
  );
  if (!decrypted.ok) return null;

  try {
    const pack = JSON.parse(decrypted.plaintext) as Layer1PremiumCorePack;
    return pack.chapters?.[chapterId] ?? null;
  } catch {
    return null;
  }
}

export async function wipeLayer1PremiumCorePack(): Promise<void> {
  const nativeStore =
    typeof window !== 'undefined' ? window.KunzNativeContentStore : undefined;
  if (nativeStore?.wipeEncryptedCorePack) {
    await nativeStore.wipeEncryptedCorePack();
  }
  await Promise.all([
    idbDelete(LAYER1_PACK_RECORD_KEY),
    idbDelete(LAYER1_PARTIAL_RECORD_KEY),
  ]);
}

/* ============================================================================
 * LAYER 2 & LAYER 3: RESUMABLE CACHE API STORAGE FOR PLATES & AUDIO
 * ========================================================================== */

function isCacheApiAvailable(): boolean {
  return typeof window !== 'undefined' && 'caches' in window;
}

async function inspectUrlListCacheStatus(
  cacheName: string,
  urls: string[],
): Promise<MediaCacheStatus> {
  if (!isCacheApiAvailable() || urls.length === 0) {
    return {
      cachedCount: 0,
      totalCount: urls.length,
      cachedBytes: 0,
      isComplete: false,
    };
  }

  try {
    const cache = await window.caches.open(cacheName);
    let cachedCount = 0;
    let cachedBytes = 0;

    await Promise.all(
      urls.map(async (url) => {
        const match = await cache.match(url);
        if (match) {
          cachedCount += 1;
          const cl = Number.parseInt(match.headers.get('Content-Length') ?? '0', 10);
          if (Number.isFinite(cl) && cl > 0) {
            cachedBytes += cl;
          }
        }
      }),
    );

    return {
      cachedCount,
      totalCount: urls.length,
      cachedBytes,
      isComplete: cachedCount >= urls.length && urls.length > 0,
    };
  } catch {
    return {
      cachedCount: 0,
      totalCount: urls.length,
      cachedBytes: 0,
      isComplete: false,
    };
  }
}

/**
 * Downloads a list of asset URLs into a named Cache Storage bucket with:
 * - Automatic resume (skips URLs already cached)
 * - Bounded concurrency (3 parallel requests to stay friendly on Algerian 3G)
 * - Clean AbortSignal pause/cancel support
 */
async function downloadUrlListToCache(
  cacheName: string,
  urls: string[],
  options?: {
    concurrency?: number;
    onProgress?: (progress: MediaDownloadProgress) => void;
    signal?: AbortSignal;
  },
): Promise<MediaDownloadProgress> {
  const total = urls.length;
  if (!isCacheApiAvailable() || total === 0) {
    return { completed: 0, total, skippedCached: 0, failed: 0, percent: 100 };
  }

  const cache = await window.caches.open(cacheName);
  let completed = 0;
  let skippedCached = 0;
  let failed = 0;

  const report = () => {
    options?.onProgress?.({
      completed,
      total,
      skippedCached,
      failed,
      percent: total > 0 ? Math.round((completed / total) * 100) : 100,
    });
  };

  report();

  const queue = [...urls];
  const concurrency = Math.max(1, Math.min(options?.concurrency ?? 3, 4));

  const worker = async () => {
    while (queue.length > 0) {
      if (options?.signal?.aborted) return;
      const url = queue.shift();
      if (!url) continue;

      try {
        const existing = await cache.match(url);
        if (existing) {
          skippedCached += 1;
          completed += 1;
          report();
          continue;
        }

        const res = await fetchWithInteractiveTimeout(
          url,
          { signal: options?.signal },
          { timeoutMs: INTERACTIVE_CHUNK_TIMEOUT_MS },
        );
        if (res.ok) {
          await cache.put(url, res.clone());
          completed += 1;
        } else {
          failed += 1;
        }
      } catch {
        if (options?.signal?.aborted) return;
        failed += 1;
      }
      report();
    }
  };

  await Promise.all(Array.from({ length: concurrency }, () => worker()));

  return {
    completed,
    total,
    skippedCached,
    failed,
    percent: total > 0 ? Math.round((completed / total) * 100) : 100,
  };
}

async function deleteUrlListFromCache(
  cacheName: string,
  urls: string[],
): Promise<void> {
  if (!isCacheApiAvailable() || urls.length === 0) return;
  try {
    const cache = await window.caches.open(cacheName);
    await Promise.all(urls.map((url) => cache.delete(url)));
  } catch {
    // Ignore cache clear failures
  }
}

export async function getAllLayer2PlatesCacheStatuses(): Promise<
  Record<ProgramChapterId, MediaCacheStatus>
> {
  const catalog = buildLayer2UnitPlatesCatalog();
  const entries = await Promise.all(
    catalog.map(async (item) => [
      item.chapterId,
      await inspectUrlListCacheStatus(LAYER2_PLATES_CACHE_NAME, item.urls),
    ] as const),
  );
  return Object.fromEntries(entries) as Record<ProgramChapterId, MediaCacheStatus>;
}

export async function downloadLayer2UnitPlates(
  chapterId: ProgramChapterId,
  options?: {
    onProgress?: (progress: MediaDownloadProgress) => void;
    signal?: AbortSignal;
  },
): Promise<MediaDownloadProgress> {
  const spec = buildLayer2UnitPlatesCatalog().find((u) => u.chapterId === chapterId);
  if (!spec) {
    return { completed: 0, total: 0, skippedCached: 0, failed: 0, percent: 100 };
  }
  return downloadUrlListToCache(LAYER2_PLATES_CACHE_NAME, spec.urls, {
    concurrency: 3,
    ...options,
  });
}

export async function clearLayer2UnitPlates(
  chapterId: ProgramChapterId,
): Promise<void> {
  const spec = buildLayer2UnitPlatesCatalog().find((u) => u.chapterId === chapterId);
  if (!spec) return;
  await deleteUrlListFromCache(LAYER2_PLATES_CACHE_NAME, spec.urls);
}

export async function getAllLayer3AudioCacheStatuses(): Promise<
  Record<AudioPackId, MediaCacheStatus>
> {
  const catalog = buildLayer3AudioPacksCatalog();
  const entries = await Promise.all(
    catalog.map(async (item) => [
      item.id,
      await inspectUrlListCacheStatus(LAYER3_AUDIO_CACHE_NAME, item.urls),
    ] as const),
  );
  return Object.fromEntries(entries) as Record<AudioPackId, MediaCacheStatus>;
}

export async function downloadLayer3AudioPack(
  packId: AudioPackId,
  options?: {
    onProgress?: (progress: MediaDownloadProgress) => void;
    signal?: AbortSignal;
  },
): Promise<MediaDownloadProgress> {
  const spec = buildLayer3AudioPacksCatalog().find((p) => p.id === packId);
  if (!spec) {
    return { completed: 0, total: 0, skippedCached: 0, failed: 0, percent: 100 };
  }
  return downloadUrlListToCache(LAYER3_AUDIO_CACHE_NAME, spec.urls, {
    concurrency: 3,
    ...options,
  });
}

export async function clearLayer3AudioPack(packId: AudioPackId): Promise<void> {
  const spec = buildLayer3AudioPacksCatalog().find((p) => p.id === packId);
  if (!spec) return;
  await deleteUrlListFromCache(LAYER3_AUDIO_CACHE_NAME, spec.urls);
}

export async function getBrowserStorageQuotaEstimate(): Promise<{
  usageBytes: number;
  quotaBytes: number;
} | null> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.storage ||
    typeof navigator.storage.estimate !== 'function'
  ) {
    return null;
  }
  try {
    const est = await navigator.storage.estimate();
    return {
      usageBytes: est.usage ?? 0,
      quotaBytes: est.quota ?? 0,
    };
  } catch {
    return null;
  }
}
