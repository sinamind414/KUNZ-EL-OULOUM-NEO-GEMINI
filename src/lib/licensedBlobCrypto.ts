// src/lib/licensedBlobCrypto.ts
// Server-gated `crypto.subtle` AES-256-GCM blob decryption wrapper + Android Keystore bridge
// integration + persistent `< 1 MB` chunked download checkpoints in localStorage/IndexedDB.
//
// Security invariant:
//   Encrypted premium lesson blobs are NEVER decrypted locally until the backend validates
//   the device's activation license (`/api/entitlement/validate`) and the encryption key
//   is bound to the licensed device via the Android Keystore bridge (or Web Crypto fallback).

import {
  ANDROID_KEYSTORE_LESSON_ALIAS,
  acquireLessonEncryptionKey,
  decryptLessonPayloadWithSubtle,
  encryptLessonPayloadWithSubtle,
  resolveCapacitorKeystorePlugin,
  type CapacitorKunzKeystorePlugin,
  type EncryptedLessonEnvelope,
  type ImportedLessonKeyHandle,
  type KeystoreKeySource,
} from './keystoreCryptoLayer.ts';
import {
  APK_NETWORK_TIMEOUT_MS,
  fetchWithApkTimeout,
  resolveLicenseApiUrl,
} from './apkNetworkUtils.ts';

export const ONE_MEGABYTE_BYTES = 1_048_576;
export const MAX_SAFE_CHUNK_BYTES = 512 * 1024; // Strictly < 1 MB (512 KB hard ceiling)
export const DEFAULT_CONTENT_UNIT_CHUNK_BYTES = 32 * 1024; // 32 KB default chunk for 3G stability
export const RESUMABLE_CHECKPOINT_STORAGE_KEY = 'kunz_content_unit_checkpoints_v1';

const SERVER_VALIDATION_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes in-memory receipt cache

/**
 * Clamps any requested chunk size to strictly `< 1 MB` (minimum 4 KB, maximum 512 KB).
 */
export function clampChunkSizeUnder1MB(
  requestedBytes?: number | null,
  fallbackBytes: number = DEFAULT_CONTENT_UNIT_CHUNK_BYTES,
): number {
  const candidate =
    typeof requestedBytes === 'number' && Number.isFinite(requestedBytes) && requestedBytes > 0
      ? Math.floor(requestedBytes)
      : fallbackBytes;
  return Math.max(4 * 1024, Math.min(candidate, MAX_SAFE_CHUNK_BYTES));
}

/* ============================================================================
 * RESUMABLE DOWNLOAD CHECKPOINT PERSISTENCE (localStorage)
 * ========================================================================== */

export interface ResumableUnitCheckpoint {
  unitId: string;
  endpoint: string;
  receivedBytes: number;
  totalBytes: number;
  chunksCompleted: number;
  chunkSizeBytes: number;
  etag: string | null;
  expectedSha256Hex: string;
  status: 'in_progress' | 'paused' | 'completed';
  updatedAtIso: string;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function resolveStorage(override?: StorageLike | null): StorageLike | null {
  if (override !== undefined) return override;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function readCheckpointMap(
  storageOverride?: StorageLike | null,
): Record<string, ResumableUnitCheckpoint> {
  const storage = resolveStorage(storageOverride);
  if (!storage) return {};
  try {
    const raw = storage.getItem(RESUMABLE_CHECKPOINT_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as Record<string, ResumableUnitCheckpoint>;
  } catch {
    return {};
  }
}

function writeCheckpointMap(
  map: Record<string, ResumableUnitCheckpoint>,
  storageOverride?: StorageLike | null,
): void {
  const storage = resolveStorage(storageOverride);
  if (!storage) return;
  try {
    if (Object.keys(map).length === 0) {
      storage.removeItem(RESUMABLE_CHECKPOINT_STORAGE_KEY);
    } else {
      storage.setItem(RESUMABLE_CHECKPOINT_STORAGE_KEY, JSON.stringify(map));
    }
  } catch {
    // Ignore quota / privacy mode storage exceptions
  }
}

export function saveResumableUnitCheckpoint(
  checkpoint: ResumableUnitCheckpoint,
  storageOverride?: StorageLike | null,
): void {
  const map = readCheckpointMap(storageOverride);
  map[checkpoint.unitId] = {
    ...checkpoint,
    chunkSizeBytes: clampChunkSizeUnder1MB(checkpoint.chunkSizeBytes),
  };
  writeCheckpointMap(map, storageOverride);
}

export function readResumableUnitCheckpoint(
  unitId: string,
  storageOverride?: StorageLike | null,
): ResumableUnitCheckpoint | null {
  const map = readCheckpointMap(storageOverride);
  return map[unitId] ?? null;
}

export function listResumableUnitCheckpoints(
  storageOverride?: StorageLike | null,
): ResumableUnitCheckpoint[] {
  return Object.values(readCheckpointMap(storageOverride));
}

export function deleteResumableUnitCheckpoint(
  unitId: string,
  storageOverride?: StorageLike | null,
): void {
  const map = readCheckpointMap(storageOverride);
  if (!(unitId in map)) return;
  delete map[unitId];
  writeCheckpointMap(map, storageOverride);
}

export function clearAllResumableUnitCheckpoints(
  storageOverride?: StorageLike | null,
): void {
  writeCheckpointMap({}, storageOverride);
}

/* ============================================================================
 * SERVER LICENSE VALIDATION GATE FOR ANDROID KEYSTORE + CRYPTO.SUBTLE DECRYPT
 * ========================================================================== */

export interface ServerLicenseValidationReceipt {
  valid: true;
  entitlementId: string;
  deviceId: string;
  validationSeal: string;
  validatedAtIso: string;
  expiresAtMs: number;
  domains: string[];
  keystoreHardwareAttested: boolean;
}

export type ServerLicenseValidationOutcome =
  | ServerLicenseValidationReceipt
  | {
      valid: false;
      reason:
        | 'missing_token'
        | 'server_rejected'
        | 'network_unavailable'
        | 'invalid_response';
      statusCode?: number;
      error: string;
    };

// Strictly RAM-only short-lived receipt cache (cleared on logout / entitlement drop)
const serverValidationReceiptCache = new Map<string, ServerLicenseValidationReceipt>();

export function clearServerLicenseValidationCache(): void {
  serverValidationReceiptCache.clear();
}

export async function verifyDeviceActivationLicenseWithServer(params: {
  token: string | null;
  deviceId: string;
  targetDomainId?: 'd1' | 'd2' | 'd3';
  forceRefresh?: boolean;
  keystorePluginOverride?: CapacitorKunzKeystorePlugin | null;
  fetchImpl?: typeof fetch;
}): Promise<ServerLicenseValidationOutcome> {
  const token = (params.token ?? '').trim();
  if (!token) {
    return {
      valid: false,
      reason: 'missing_token',
      statusCode: 401,
      error: 'لا يوجد رمز تفعيل صالح للتحقق من رخصة الجهاز لدى الخادم.',
    };
  }

  const cacheKey = `${params.deviceId}::${params.targetDomainId ?? 'all'}`;
  if (!params.forceRefresh) {
    const cached = serverValidationReceiptCache.get(cacheKey);
    if (cached && Date.now() < cached.expiresAtMs) {
      return cached;
    }
  }

  const fetchFn = params.fetchImpl ?? fetch;
  const nativeKeystore = resolveCapacitorKeystorePlugin(params.keystorePluginOverride);
  const query = params.targetDomainId
    ? `?domain=${encodeURIComponent(params.targetDomainId)}`
    : '';

  const resolvedUrl = resolveLicenseApiUrl(`/api/entitlement/validate${query}`);
  if (!resolvedUrl.ok) {
    return {
      valid: false,
      reason: 'network_unavailable',
      error: resolvedUrl.error,
    };
  }

  try {
    const res = await fetchWithApkTimeout(
      resolvedUrl.url,
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          'X-Requested-With': 'KunzApp',
          'X-Kunz-Device-Id': params.deviceId,
          'X-Kunz-Keystore-Alias': ANDROID_KEYSTORE_LESSON_ALIAS,
          'X-Kunz-Keystore-Bridge': nativeKeystore ? 'capacitor_android_keystore' : 'web_subtle',
        },
      },
      {
        timeoutMs: APK_NETWORK_TIMEOUT_MS,
        fetchImpl: fetchFn,
      },
    );

    const data = (await res.json().catch(() => null)) as {
      valid?: boolean;
      domains?: string[];
      validatedAtIso?: string;
      validationSeal?: string;
      license?: { id?: string; expiresAtIso?: string };
      error?: string;
    } | null;

    if (!res.ok || !data || data.valid !== true || !data.license?.id) {
      serverValidationReceiptCache.delete(cacheKey);
      return {
        valid: false,
        reason: 'server_rejected',
        statusCode: res.status,
        error:
          data?.error ??
          'رفض الخادم التحقق من رخصة تفعيل هذا الجهاز — تم منع فك تشفير المحتوى.',
      };
    }

    const receipt: ServerLicenseValidationReceipt = {
      valid: true,
      entitlementId: data.license.id,
      deviceId: params.deviceId,
      validationSeal:
        typeof data.validationSeal === 'string' && data.validationSeal
          ? data.validationSeal
          : `seal-${data.license.id}`,
      validatedAtIso:
        typeof data.validatedAtIso === 'string'
          ? data.validatedAtIso
          : new Date().toISOString(),
      expiresAtMs: Date.now() + SERVER_VALIDATION_CACHE_TTL_MS,
      domains: Array.isArray(data.domains) ? data.domains : ['d1'],
      keystoreHardwareAttested: Boolean(nativeKeystore),
    };

    serverValidationReceiptCache.set(cacheKey, receipt);
    return receipt;
  } catch {
    return {
      valid: false,
      reason: 'network_unavailable',
      error: 'تعذّر الاتصال بالخادم للتحقق من رخصة التفعيل على هذا الجهاز.',
    };
  }
}

/* ============================================================================
 * CRYPTO.SUBTLE BLOB ENCRYPTION & SERVER-VALIDATED LOCAL DECRYPTION WRAPPER
 * ========================================================================== */

export type DecryptLicensedBlobResult =
  | {
      ok: true;
      blob: Blob;
      bytes: Uint8Array;
      text: string;
      keySource: KeystoreKeySource;
      hardwareBacked: boolean;
      validatedByServer: boolean;
      validationSeal: string | null;
    }
  | {
      ok: false;
      reason:
        | 'license_not_validated'
        | 'keystore_unavailable'
        | 'resource_mismatch'
        | 'device_mismatch'
        | 'auth_failed'
        | 'invalid_envelope';
      error: string;
    };

export async function encryptBlobWithSubtle(params: {
  resourceId: string;
  blob: Blob | Uint8Array | string;
  keyHandle: ImportedLessonKeyHandle;
  sha256Hex?: string;
  subtleOverride?: SubtleCrypto;
}): Promise<EncryptedLessonEnvelope> {
  let plaintextJson: string;
  if (typeof params.blob === 'string') {
    plaintextJson = params.blob;
  } else if (params.blob instanceof Uint8Array) {
    plaintextJson = new TextDecoder().decode(params.blob);
  } else {
    plaintextJson = await params.blob.text();
  }

  return encryptLessonPayloadWithSubtle({
    resourceId: params.resourceId,
    plaintextJson,
    keyHandle: params.keyHandle,
    sha256Hex: params.sha256Hex,
    subtleOverride: params.subtleOverride,
  });
}

/**
 * `crypto.subtle` decryption wrapper that decrypts locally stored encrypted blobs
 * ONLY AFTER the server validates the device's activation license (for premium resources)
 * and acquires the device-bound AES-256-GCM key via the Android Keystore Capacitor bridge.
 */
export async function decryptBlobAfterServerValidation(params: {
  envelope: EncryptedLessonEnvelope;
  expectedResourceId: string;
  requiresServerLicenseValidation: boolean;
  token: string | null;
  deviceId: string;
  targetDomainId?: 'd1' | 'd2' | 'd3';
  forceServerRevalidation?: boolean;
  existingKeyHandle?: ImportedLessonKeyHandle | null;
  keystorePluginOverride?: CapacitorKunzKeystorePlugin | null;
  fetchImpl?: typeof fetch;
  subtleOverride?: SubtleCrypto;
  mimeType?: string;
  /**
   * VAGUE 3 (OFF-01): TRUE when the device holds a valid, locally verified
   * (Ed25519, device-bound) offline license. It authorizes decryption of the
   * ALREADY DOWNLOADED blob when the backend is unreachable, so a student in
   * airplane mode keeps reading their lessons. It NEVER authorizes a download
   * and NEVER bypasses the anti-piracy gate on a server rejection.
   */
  offlineDeviceProofValid?: boolean;
}): Promise<DecryptLicensedBlobResult> {
  let validatedByServer = false;
  let validationSeal: string | null = null;
  let validatedEntitlementId: string | null = null;

  // GATE 1: Server MUST validate the device's activation license BEFORE key retrieval or decryption!
  if (params.requiresServerLicenseValidation) {
    const verdict = await verifyDeviceActivationLicenseWithServer({
      token: params.token,
      deviceId: params.deviceId,
      targetDomainId: params.targetDomainId,
      forceRefresh: params.forceServerRevalidation,
      keystorePluginOverride: params.keystorePluginOverride,
      fetchImpl: params.fetchImpl,
    });

    if (!verdict.valid) {
      // NETWORK FAILURE (not a revocation): when the device holds a valid
      // offline proof, the already downloaded blob can still be decrypted
      // locally with the device-bound Keystore key.
      if (
        verdict.reason === 'network_unavailable' &&
        params.offlineDeviceProofValid === true
      ) {
        validatedByServer = false;
      } else {
        return {
          ok: false,
          reason: 'license_not_validated',
          error: verdict.error,
        };
      }
    } else {
      validatedByServer = true;
      validationSeal = verdict.validationSeal;
      validatedEntitlementId = verdict.entitlementId;
    }
  }

  // GATE 2: Acquire device-bound non-extractable AES-256-GCM CryptoKey via Android Keystore bridge
  let keyHandle: ImportedLessonKeyHandle;
  try {
    if (!params.requiresServerLicenseValidation && params.existingKeyHandle) {
      keyHandle = params.existingKeyHandle;
    } else {
      keyHandle = await acquireLessonEncryptionKey({
        entitlementId: validatedEntitlementId,
        validationSeal,
        deviceId: params.deviceId,
        isSubscriptionActive:
          params.requiresServerLicenseValidation ||
          params.offlineDeviceProofValid === true,
        keystorePluginOverride: params.keystorePluginOverride,
        subtleOverride: params.subtleOverride,
      });
    }
  } catch (err) {
    return {
      ok: false,
      reason: 'keystore_unavailable',
      error:
        err instanceof Error
          ? err.message
          : 'تعذّر استرجاع مفتاح التشفير من Android Keystore.',
    };
  }

  // GATE 3: Decrypt locally using `crypto.subtle` AES-256-GCM with device-bound AAD
  const decrypted = await decryptLessonPayloadWithSubtle({
    envelope: params.envelope,
    keyHandle,
    expectedResourceId: params.expectedResourceId,
    subtleOverride: params.subtleOverride,
  });

  if (!decrypted.ok) {
    return {
      ok: false,
      reason: decrypted.reason,
      error:
        decrypted.reason === 'device_mismatch'
          ? 'تم رفض فك التشفير — هذا الملف مرتبط ببصمة جهاز مرخّص آخر (Android Keystore).'
          : 'تعذّر فك تشفير الملف محلياً عبر crypto.subtle — المفتاح غير مطابق أو البيانات تالفة.',
    };
  }

  const bytes = new TextEncoder().encode(decrypted.plaintextJson);
  const blob = new Blob([bytes], {
    type: params.mimeType ?? 'application/json; charset=utf-8',
  });

  return {
    ok: true,
    blob,
    bytes,
    text: decrypted.plaintextJson,
    keySource: keyHandle.state.source,
    hardwareBacked: keyHandle.state.hardwareBacked,
    validatedByServer,
    validationSeal,
  };
}
