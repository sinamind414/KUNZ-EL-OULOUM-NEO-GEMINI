// src/lib/apkLicenseBridge.ts
// Client/Native-Android Bridge for Kunz El Ouloum v1 Android APK Anti-Piracy Architecture:
// - Supports BOTH Option A (server activation with Play Integrity + SQLCipher key sealing)
//   and Option B (zero-server offline Ed25519 signed token verified strictly via public key)
// - Enforces absolute https:// URLs in APK/production (never relative /api/... from APK)
// - Enforces strict 9-second AbortController timeouts with clearTimeout in finally,
//   never blocking offline access of an already valid license on network loss/timeout
// - Enforces explicit expiration on beta access (2027-01-31T23:59:59Z) and native Android ID priority

import {
  getClientDeviceId,
  setInMemoryEntitlementTokenFromBridge,
} from './entitlementClient';
import { verify as nobleEd25519Verify, hashes as nobleEd25519Hashes } from '@noble/ed25519';
import { sha512 as nobleSha512 } from '@noble/hashes/sha2.js';

// @noble/ed25519 v3: le hash SHA-512 doit être injecté explicitement.
(nobleEd25519Hashes as { sha512?: unknown }).sha512 = nobleSha512;
import {
  validateSubscriptionTokenOnServer,
  type SubscriptionState,
} from './subscriptionEngine';
import {
  bindSqlCipherKeyAsymmetrically,
  enforceZeroSqlCipherKeysInWebStorage,
  type SqlCipherKeystoreBindingStatus,
} from './sqlCipherKeystoreLayer';
import {
  APK_MAX_NETWORK_TIMEOUT_MS,
  APK_MIN_NETWORK_TIMEOUT_MS,
  APK_NETWORK_TIMEOUT_MS,
  ApkLicenseNetworkError,
  fetchWithApkTimeout,
  isNativeApkRuntime,
  isProductionEnvironment,
  resolveLicenseApiUrl,
  resolveNativeAndroidDeviceId,
  type ApiUrlResolutionOptions,
  type ApkDeviceIdResolution,
  type ApkFetchTimeoutOptions,
  type ApkLicenseErrorCode,
  type ResolvedLicenseApiUrl,
} from './apkNetworkUtils';

export {
  APK_MAX_NETWORK_TIMEOUT_MS,
  APK_MIN_NETWORK_TIMEOUT_MS,
  APK_NETWORK_TIMEOUT_MS,
  ApkLicenseNetworkError,
  fetchWithApkTimeout,
  isNativeApkRuntime,
  isProductionEnvironment,
  resolveLicenseApiUrl,
  resolveNativeAndroidDeviceId,
  type ApiUrlResolutionOptions,
  type ApkDeviceIdResolution,
  type ApkFetchTimeoutOptions,
  type ApkLicenseErrorCode,
  type ResolvedLicenseApiUrl,
};

/**
 * Explicit hard ceiling for any beta license/token.
 * Beta access is NEVER permanent and MUST expire cleanly at open/runtime.
 */
export const BETA_ACCESS_EXPIRES_AT_ISO = '2027-01-31T23:59:59Z';
export const BETA_ACCESS_EXPIRES_AT_MS = Date.parse(BETA_ACCESS_EXPIRES_AT_ISO);

/** Libellé arabe de l'expiration bêta (« 31 جانفي 2027 »), dérivé de la constante
 *  ci-dessus — jamais codé en dur ailleurs (mois au format maghrébin). */
const BETA_MONTHS_AR_DZ = [
  'جانفي', 'فيفري', 'مارس', 'أفريل', 'ماي', 'جوان',
  'جويلية', 'أوت', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
] as const;
const BETA_EXPIRY_DATE = new Date(BETA_ACCESS_EXPIRES_AT_MS);
const BETA_ACCESS_EXPIRES_LABEL_AR =
  `${BETA_EXPIRY_DATE.getUTCDate()} ${BETA_MONTHS_AR_DZ[BETA_EXPIRY_DATE.getUTCMonth()]} ${BETA_EXPIRY_DATE.getUTCFullYear()}`;

// Strict 8–10 s network budgets for APK license requests (never clamped to 2.9s)
export const APK_ACTIVATION_TIMEOUT_MS = APK_NETWORK_TIMEOUT_MS; // 9000 ms
export const APK_NONCE_TIMEOUT_MS = APK_NETWORK_TIMEOUT_MS; // 9000 ms
export const APK_ACTIVATE_MIN_REMAINING_TIMEOUT_MS = APK_MIN_NETWORK_TIMEOUT_MS; // 8000 ms

export interface NativeAndroidSecurityBridge {
  /** Remote backend origin (e.g. https://api.kunz.dz) for embedded WebView/Capacitor APK builds */
  apiBaseUrl?: string;
  /** Durable native Android device ID (e.g. Settings.Secure.ANDROID_ID / Keystore App Set ID) */
  androidDeviceId?: string;
  /** Synchronous getter for durable native Android device ID */
  getAndroidDeviceId?: () => string | null | undefined;
  /** Optional Ed25519 SPKI public key PEM embedded in APK (public key ONLY — never private) */
  ed25519PublicKeyPem?: string;
  /** Requests a Play Integrity API token (MEETS_BASIC_INTEGRITY) bound to server nonce */
  requestPlayIntegrityToken?: (nonce: string) => Promise<{
    integrityToken?: string;
    gmsAvailable: boolean;
    hardwareKeystoreBound: boolean;
  }>;
  /** Seals the server-delivered SQLCipher 256-bit key inside Android Keystore (TEE / StrongBox) */
  sealSqlCipherKey?: (envelope: {
    keyId: string;
    sqlCipherKeyHex: string;
    boundDeviceHash: string;
  }) => Promise<{ sealed: boolean }>;
  /** Persists the signed Ed25519 offline license certificate in private app storage */
  saveOfflineLicenseCertificate?: (certificate: string) => Promise<void>;
  /** Loads a previously saved Ed25519 offline license certificate from private app storage */
  loadOfflineLicenseCertificate?: () => Promise<string | null> | string | null;
}

declare global {
  interface Window {
    KunzAndroidSecurity?: NativeAndroidSecurityBridge;
  }
}

export interface ApkSecurityPublicConfig {
  version: 'v1-android-apk';
  signatureAlgorithm: 'Ed25519';
  ed25519PublicKeyPem: string;
  publicKeyFingerprint: string;
  playIntegrityPolicy: {
    minimumVerdict: 'MEETS_BASIC_INTEGRITY';
    allowNonGmsHuaweiKeystoreFallback: true;
    onlineCheckTargetSec: 2;
    serverDecodeConfigured: boolean;
  };
  sqliteEncryptionPolicy: {
    engine: 'SQLCipher';
    keyDelivery: 'post_activation_only';
    localStorage: 'android_keystore_hardware_backed';
    hardcodedApkKeyAllowed: false;
  };
  transferPolicy: {
    maxTransfersPerSeason: 1;
    revokesPreviousDeviceImmediately: true;
  };
}

export interface OfflineSignedLicensePayload {
  v: 1;
  typ: 'kunz_apk_offline_license' | 'kunz_apk_beta_license';
  lid: string;
  codeMasked?: string;
  devHash?: string;
  deviceId?: string;
  domains: Array<'d1' | 'd2' | 'd3'>;
  integrityMode?: 'basic' | 'non_gms_keystore' | 'web_verified';
  transferSeq?: number;
  maxTransfers?: number;
  sqlCipherKeyId?: string;
  tier?: 'annual' | 'beta';
  isBeta?: boolean;
  iat: number;
  exp: number;
}

export interface ActiveApkLicenseSnapshot {
  algorithm: 'Ed25519';
  publicKeyFingerprint: string;
  sqlCipherKeyId: string;
  storageTarget: 'android_keystore_tee_strongbox' | 'ephemeral_memory_web';
  integrityMode: 'basic' | 'non_gms_keystore' | 'web_verified';
  transfersUsed: number;
  maxTransfers: number;
  expiresAtIso: string;
  sealedAtIso: string;
  activationMode?: 'server_option_a' | 'offline_token_option_b';
  isBeta?: boolean;
  deviceIdSource?: 'native_android_id' | 'web_dev_fallback';
  asymmetricBinding?: SqlCipherKeystoreBindingStatus;
}

export interface ApkBridgeRequestOptions extends ApiUrlResolutionOptions {
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  nativeAndroidIdOverride?: string | null;
  nowMs?: number;
}

// Held strictly in JS module memory (NEVER persisted to localStorage/sessionStorage)
let activeApkLicenseSnapshot: ActiveApkLicenseSnapshot | null = null;
let activeOfflineSignedCertificate: string | null = null;
let cachedPublicKeyPem: string | null = null;
let ephemeralSqlCipherKeyHex: string | null = null;

/**
 * Validates whether an APK license snapshot is still within its explicit validity window.
 * Beta snapshots are ALWAYS capped at `BETA_ACCESS_EXPIRES_AT_ISO` (2027-01-31T23:59:59Z)
 * and never grant permanent access.
 */
export function isApkLicenseSnapshotValid(
  snapshot: ActiveApkLicenseSnapshot | null | undefined,
  nowMs: number = Date.now(),
): boolean {
  if (!snapshot || typeof snapshot.expiresAtIso !== 'string' || !snapshot.expiresAtIso.trim()) {
    return false;
  }
  const expMs = Date.parse(snapshot.expiresAtIso);
  if (!Number.isFinite(expMs)) return false;
  const effectiveCeilingMs = snapshot.isBeta
    ? Math.min(expMs, BETA_ACCESS_EXPIRES_AT_MS)
    : expMs;
  return nowMs <= effectiveCeilingMs;
}

/**
 * Returns the currently active APK license snapshot ONLY if it has not expired.
 * Expired beta/annual licenses are rejected immediately instead of unlocking permanently.
 */
export function getActiveApkLicenseSnapshot(
  nowMs: number = Date.now(),
): ActiveApkLicenseSnapshot | null {
  if (!activeApkLicenseSnapshot) return null;
  if (!isApkLicenseSnapshotValid(activeApkLicenseSnapshot, nowMs)) {
    return null;
  }
  return activeApkLicenseSnapshot;
}

export function clearApkBridgeMemoryState(): void {
  activeApkLicenseSnapshot = null;
  activeOfflineSignedCertificate = null;
  cachedPublicKeyPem = null;
  ephemeralSqlCipherKeyHex = null;
}

export function isAndroidApkBridgeAvailable(): boolean {
  return typeof window !== 'undefined' && Boolean(window.KunzAndroidSecurity);
}

/**
 * Resolves the device identifier used by the bridge:
 * strictly prioritizes the native Android ID (`KunzAndroidSecurity.getAndroidDeviceId()` /
 * `androidDeviceId` / `window.Android.getAndroidId()`), with explicit fallback ONLY in web/dev.
 */
export function resolveApkDeviceId(options?: {
  nativeAndroidIdOverride?: string | null;
  isApkRuntime?: boolean;
  isProduction?: boolean;
  webFallbackDeviceId?: string;
}): ApkDeviceIdResolution {
  return resolveNativeAndroidDeviceId({
    ...options,
    fallbackDeviceIdProvider: getClientDeviceId,
  });
}

/**
 * Resolves `/api/apk/*` paths to a validated URL:
 * - In APK runtime: strictly resolves an absolute `https://` URL via `window.KunzAndroidSecurity.apiBaseUrl`
 *   or `VITE_API_BASE_URL`, and throws `ApkLicenseNetworkError` if unconfigured or insecure
 *   (NEVER falls back to a relative `/api/...` URL from an APK).
 * - In Web/PWA same-origin hosting without a configured base URL: returns the normalized relative path.
 */
export function resolveApkApiUrl(
  path: string,
  options: ApiUrlResolutionOptions = {},
): string {
  const resolved = resolveLicenseApiUrl(path, options);
  if (!resolved.ok) {
    throw new ApkLicenseNetworkError(resolved.code, resolved.error);
  }
  return resolved.url;
}

function buildApkHeaders(deviceId: string): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    'X-Requested-With': 'KunzApp',
    'X-Kunz-Device-Id': deviceId,
  };
}

function readConfiguredEd25519PublicKeyPem(overridePem?: string): string | null {
  if (overridePem && overridePem.trim()) {
    return overridePem.trim().replace(/\\n/g, '\n');
  }
  if (typeof window !== 'undefined' && window.KunzAndroidSecurity?.ed25519PublicKeyPem) {
    const nativePem = window.KunzAndroidSecurity.ed25519PublicKeyPem.trim();
    if (nativePem) return nativePem.replace(/\\n/g, '\n');
  }
  if (cachedPublicKeyPem) {
    return cachedPublicKeyPem;
  }
  try {
    const metaEnv =
      typeof import.meta !== 'undefined'
        ? (import.meta as unknown as { env?: Record<string, string | undefined> }).env
        : undefined;
    const envPem =
      metaEnv?.VITE_APK_ED25519_PUBLIC_KEY_PEM ??
      (typeof process !== 'undefined' ? process.env?.VITE_APK_ED25519_PUBLIC_KEY_PEM : undefined);
    if (envPem && envPem.trim()) {
      return envPem.trim().replace(/\\n/g, '\n');
    }
  } catch {
    // Ignore env read errors
  }
  return null;
}

function normalizeStructuredError(
  err: unknown,
  fallbackMessage: string,
): { code: ApkLicenseErrorCode; error: string } {
  if (err instanceof ApkLicenseNetworkError) {
    return { code: err.code, error: err.message };
  }
  return { code: 'NETWORK_ERROR', error: fallbackMessage };
}

function hasValidOfflineLicenseAt(nowMs: number = Date.now()): boolean {
  return getActiveApkLicenseSnapshot(nowMs) !== null;
}

/* ============================================================================
 * OPTION B — ASYMMETRIC ED25519 PUBLIC-KEY OFFLINE LICENSE VERIFICATION
 * (Zero hardcoded secrets, zero private keys, explicit beta expiration)
 * ========================================================================== */

const utf8Encoder = new TextEncoder();

function base64UrlToUint8Array(input: string): Uint8Array {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(padded, 'base64'));
  }
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function spkiPemToDerBytes(pem: string): Uint8Array {
  const cleaned = pem
    .replace(/-----BEGIN PUBLIC KEY-----/g, '')
    .replace(/-----END PUBLIC KEY-----/g, '')
    .replace(/\s+/g, '');
  if (!cleaned) {
    throw new Error('Empty SPKI public key PEM');
  }
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(cleaned, 'base64'));
  }
  const binary = atob(cleaned);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * PATCH beta-rc2 · Lot 1 — Extrait la clé publique Ed25519 brute (32 octets)
 * depuis le DER SPKI (préfixe OID 1.3.101.112 : 30 2a 30 05 06 03 2b 65 70 03 21 00).
 * Lève si le format ne correspond pas à une clé publique Ed25519 SPKI valide.
 */
const ED25519_SPKI_PREFIX = [0x30, 0x2a, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65, 0x70, 0x03, 0x21, 0x00];

function rawEd25519PublicKeyFromSpki(der: Uint8Array): Uint8Array {
  if (der.length !== ED25519_SPKI_PREFIX.length + 32) {
    throw new Error('SPKI Ed25519 inattendu (longueur)');
  }
  for (let i = 0; i < ED25519_SPKI_PREFIX.length; i += 1) {
    if (der[i] !== ED25519_SPKI_PREFIX[i]) {
      throw new Error('SPKI Ed25519 inattendu (préfixe OID)');
    }
  }
  return der.slice(ED25519_SPKI_PREFIX.length);
}

function toStrictArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const buf = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buf).set(bytes);
  return buf;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function constantTimeStringEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function sha256Hex(input: string, subtle: SubtleCrypto): Promise<string> {
  const digest = await subtle.digest('SHA-256', toStrictArrayBuffer(utf8Encoder.encode(input)));
  return bytesToHex(new Uint8Array(digest));
}

/**
 * Deterministic public device-binding hash used for Option B offline signed tokens
 * (requires NO shared secret — bound to the native Android device ID).
 */
export async function computeOfflineDeviceBindingHash(
  deviceId: string,
  subtleOverride?: SubtleCrypto,
): Promise<string> {
  const subtle = subtleOverride ?? globalThis.crypto?.subtle;
  if (!subtle) {
    throw new ApkLicenseNetworkError(
      'CRYPTO_UNAVAILABLE',
      'واجهة التشفير (Web Crypto) غير متاحة للتحقق من بصمة الجهاز.',
    );
  }
  return sha256Hex(`kunz-apk-device-v1:${deviceId.trim()}`, subtle);
}

function isBetaLicensePayload(payload: OfflineSignedLicensePayload): boolean {
  return (
    payload.isBeta === true ||
    payload.tier === 'beta' ||
    payload.typ === 'kunz_apk_beta_license' ||
    payload.lid.toLowerCase().startsWith('beta') ||
    Boolean(payload.codeMasked && payload.codeMasked.toUpperCase().includes('BETA'))
  );
}

export interface OfflineTokenVerificationResult {
  valid: boolean;
  code?: ApkLicenseErrorCode;
  error?: string;
  isBeta?: boolean;
  expiresAtIso?: string;
  publicKeyFingerprint?: string;
  payload?: OfflineSignedLicensePayload;
}

/**
 * Verifies a signed Ed25519 offline license token (Option A certificate or Option B
 * WhatsApp signed token) using ONLY the asymmetric Ed25519 public key.
 * - Rejects malformed, forged, or wrong-device tokens.
 * - Rejects any token without a finite explicit expiration (`exp`).
 * - Strictly caps beta licenses at `BETA_ACCESS_EXPIRES_AT_ISO` (2027-01-31T23:59:59Z).
 */
export async function verifyOfflineSignedLicenseToken(input: {
  certificate: string;
  publicKeyPem?: string;
  deviceId?: string;
  expectedDeviceHash?: string;
  nowMs?: number;
  subtleOverride?: SubtleCrypto;
  isApkRuntime?: boolean;
  isProduction?: boolean;
}): Promise<OfflineTokenVerificationResult> {
  const rawCert = typeof input.certificate === 'string' ? input.certificate.trim() : '';
  const parts = rawCert.split('.');
  if (!rawCert || parts.length !== 2 || !parts[0] || !parts[1] || parts[0].length > 4096) {
    return {
      valid: false,
      code: 'OFFLINE_TOKEN_MALFORMED',
      error: 'صيغة رمز الترخيص الموقّع غير صالحة.',
    };
  }
  const [encodedPayload, encodedSig] = parts;

  const publicKeyPem = readConfiguredEd25519PublicKeyPem(input.publicKeyPem);
  if (!publicKeyPem) {
    return {
      valid: false,
      code: 'OFFLINE_PUBLIC_KEY_MISSING',
      error: 'المفتاح العمومي (Ed25519) غير مضبوط للتحقق من الرخصة دون إنترنت.',
    };
  }
  // Defensive guard: never accept a private key PEM in client verification
  if (/PRIVATE KEY/i.test(publicKeyPem)) {
    return {
      valid: false,
      code: 'OFFLINE_PUBLIC_KEY_MISSING',
      error: 'يُسمح فقط بالمفتاح العمومي (SPKI Public Key) داخل التطبيق.',
    };
  }

  const subtle = input.subtleOverride ?? globalThis.crypto?.subtle;
  const messageBytes = utf8Encoder.encode(encodedPayload);

  let signatureValid = false;
  let publicKeyFingerprint = '';
  try {
    if (!subtle) {
      const unavailable = new Error('SubtleCrypto unavailable');
      unavailable.name = 'NotSupportedError';
      throw unavailable;
    }
    const spkiBytes = spkiPemToDerBytes(publicKeyPem);
    const cryptoPublicKey = await subtle.importKey(
      'spki',
      toStrictArrayBuffer(spkiBytes),
      { name: 'Ed25519' },
      false,
      ['verify'],
    );
    const sigBytes = base64UrlToUint8Array(encodedSig);
    signatureValid = await subtle.verify(
      { name: 'Ed25519' },
      cryptoPublicKey,
      toStrictArrayBuffer(sigBytes),
      toStrictArrayBuffer(messageBytes),
    );
    publicKeyFingerprint = (await sha256Hex(publicKeyPem, subtle)).slice(0, 16).toUpperCase();
  } catch (err) {
    const errName = err instanceof Error ? err.name : '';
    const subtleUnsupported = !subtle || errName === 'NotSupportedError';
    if (!subtleUnsupported) {
      return {
        valid: false,
        code: 'OFFLINE_SIGNATURE_INVALID',
        error: 'تعذّر التحقق من التوقيع الرقمي (Ed25519) لرمز الترخيص.',
      };
    }
    // PATCH beta-rc2 · Lot 1 — Fallback JS pur (@noble/ed25519) pour les
    // WebView Android < 137 sans Ed25519 natif dans SubtleCrypto.
    let fallbackSigBytes: Uint8Array | null = null;
    try {
      const rawPublicKey = rawEd25519PublicKeyFromSpki(spkiPemToDerBytes(publicKeyPem));
      fallbackSigBytes = base64UrlToUint8Array(encodedSig);
      signatureValid = nobleEd25519Verify(fallbackSigBytes, messageBytes, rawPublicKey);
      if (subtle) {
        publicKeyFingerprint = (await sha256Hex(publicKeyPem, subtle)).slice(0, 16).toUpperCase();
      }
    } catch {
      const malformedSignature = fallbackSigBytes !== null && fallbackSigBytes.length !== 64;
      return {
        valid: false,
        code: malformedSignature ? 'OFFLINE_SIGNATURE_INVALID' : 'CRYPTO_UNSUPPORTED',
        error: malformedSignature
          ? 'تعذّر التحقق من التوقيع الرقمي (Ed25519) لرمز الترخيص.'
          : 'التحقق التشفيري (Ed25519) غير مدعوم في هذه البيئة.',
      };
    }
  }

  if (!signatureValid) {
    return {
      valid: false,
      code: 'OFFLINE_SIGNATURE_INVALID',
      error: 'التوقيع الرقمي للرخصة غير صالح أو تم تعديله.',
    };
  }

  let payload: OfflineSignedLicensePayload;
  try {
    const decodedJson = new TextDecoder().decode(base64UrlToUint8Array(encodedPayload));
    payload = JSON.parse(decodedJson) as OfflineSignedLicensePayload;
  } catch {
    return {
      valid: false,
      code: 'OFFLINE_TOKEN_MALFORMED',
      error: 'محتوى شهادة الترخيص الموقّعة تالف.',
    };
  }

  if (
    !payload ||
    payload.v !== 1 ||
    (payload.typ !== 'kunz_apk_offline_license' && payload.typ !== 'kunz_apk_beta_license') ||
    typeof payload.lid !== 'string' ||
    !payload.lid.trim() ||
    !Array.isArray(payload.domains) ||
    typeof payload.exp !== 'number' ||
    !Number.isFinite(payload.exp) ||
    payload.exp <= 0
  ) {
    return {
      valid: false,
      code: 'OFFLINE_TOKEN_MALFORMED',
      error: 'حقول شهادة الترخيص ناقصة أو لا تحتوي على تاريخ انتهاء صريح.',
    };
  }

  // Device binding verification (strictly prioritizes native Android ID when deviceId not injected)
  let resolvedDeviceId = input.deviceId?.trim();
  if (!resolvedDeviceId && !input.expectedDeviceHash) {
    const devRes = resolveApkDeviceId({
      isApkRuntime: input.isApkRuntime,
      isProduction: input.isProduction,
    });
    if (!devRes.ok || !devRes.deviceId) {
      return {
        valid: false,
        code: devRes.code ?? 'NATIVE_ANDROID_ID_UNAVAILABLE',
        error: devRes.error ?? 'معرّف جهاز Android الأصلي غير متاح.',
      };
    }
    resolvedDeviceId = devRes.deviceId;
  }

  let deviceMatched = false;
  if (typeof payload.devHash === 'string' && payload.devHash.trim()) {
    const candidateHashes: string[] = [];
    if (input.expectedDeviceHash) {
      candidateHashes.push(input.expectedDeviceHash.trim());
    }
    if (resolvedDeviceId) {
      candidateHashes.push(await computeOfflineDeviceBindingHash(resolvedDeviceId, subtle));
      candidateHashes.push(await sha256Hex(resolvedDeviceId, subtle));
    }
    deviceMatched = candidateHashes.some((h) => constantTimeStringEqual(payload.devHash!, h));
  } else if (typeof payload.deviceId === 'string' && payload.deviceId.trim() && resolvedDeviceId) {
    deviceMatched = constantTimeStringEqual(payload.deviceId.trim(), resolvedDeviceId);
  }

  if (!deviceMatched) {
    return {
      valid: false,
      code: 'OFFLINE_DEVICE_MISMATCH',
      error: 'هذه الرخصة الموقّعة مرتبطة بجهاز آخر ولا يمكن تفعيلها على هذا الهاتف.',
    };
  }

  // Explicit expiration check (beta access strictly capped at BETA_ACCESS_EXPIRES_AT_ISO)
  const nowMs = input.nowMs ?? Date.now();
  const payloadExpMs = payload.exp * 1000;
  const beta = isBetaLicensePayload(payload);
  const effectiveExpMs = beta ? Math.min(payloadExpMs, BETA_ACCESS_EXPIRES_AT_MS) : payloadExpMs;
  const effectiveExpiresAtIso = new Date(effectiveExpMs).toISOString();

  if (nowMs > effectiveExpMs) {
    return {
      valid: false,
      code: beta ? 'BETA_LICENSE_EXPIRED' : 'OFFLINE_LICENSE_EXPIRED',
      isBeta: beta,
      expiresAtIso: effectiveExpiresAtIso,
      error: beta
        ? `انتهت صلاحية النسخة التجريبية (Beta) بتاريخ ${BETA_ACCESS_EXPIRES_LABEL_AR} — يرجى الترقية إلى اشتراك رسمي.`
        : 'انتهت صلاحية رخصة هذا الجهاز — يرجى تجديد الاشتراك.',
    };
  }

  return {
    valid: true,
    isBeta: beta,
    expiresAtIso: effectiveExpiresAtIso,
    publicKeyFingerprint,
    payload,
  };
}

/**
 * Option B activation: activates and binds a zero-server Ed25519 signed offline token
 * (e.g. sent via WhatsApp), verifying signature, device binding, and explicit beta expiration.
 */
export async function activateOfflineSignedLicenseToken(
  certificate: string,
  options: {
    publicKeyPem?: string;
    expectedDeviceHash?: string;
    nativeAndroidIdOverride?: string | null;
    isApkRuntime?: boolean;
    isProduction?: boolean;
    nowMs?: number;
    subtleOverride?: SubtleCrypto;
  } = {},
): Promise<{
  ok: boolean;
  code?: ApkLicenseErrorCode;
  error?: string;
  isBeta?: boolean;
  expiresAtIso?: string;
  apkSnapshot?: ActiveApkLicenseSnapshot | null;
  payload?: OfflineSignedLicensePayload;
}> {
  const deviceRes = resolveApkDeviceId({
    nativeAndroidIdOverride: options.nativeAndroidIdOverride,
    isApkRuntime: options.isApkRuntime,
    isProduction: options.isProduction,
  });
  if (!deviceRes.ok || !deviceRes.deviceId) {
    return {
      ok: false,
      code: deviceRes.code ?? 'NATIVE_ANDROID_ID_UNAVAILABLE',
      error: deviceRes.error ?? 'تعذّر تحديد معرّف الجهاز.',
    };
  }

  const verification = await verifyOfflineSignedLicenseToken({
    certificate,
    publicKeyPem: options.publicKeyPem,
    deviceId: deviceRes.deviceId,
    expectedDeviceHash: options.expectedDeviceHash,
    nowMs: options.nowMs,
    subtleOverride: options.subtleOverride,
    isApkRuntime: options.isApkRuntime,
    isProduction: options.isProduction,
  });

  if (!verification.valid || !verification.payload || !verification.expiresAtIso) {
    return {
      ok: false,
      code: verification.code,
      error: verification.error ?? 'تعذّر التحقق من رمز التفعيل الموقّع.',
      isBeta: verification.isBeta,
      expiresAtIso: verification.expiresAtIso,
    };
  }

  const nativeBridge =
    typeof window !== 'undefined' ? window.KunzAndroidSecurity : undefined;
  if (nativeBridge?.saveOfflineLicenseCertificate) {
    try {
      await nativeBridge.saveOfflineLicenseCertificate(certificate.trim());
    } catch {
      // Non-fatal in preview/partial bridges
    }
  }

  const snapshot: ActiveApkLicenseSnapshot = {
    algorithm: 'Ed25519',
    publicKeyFingerprint: verification.publicKeyFingerprint ?? 'ED25519-OFFLINE',
    sqlCipherKeyId: verification.payload.sqlCipherKeyId ?? `offline_${verification.payload.lid}`,
    storageTarget: isNativeApkRuntime({ isApkRuntime: options.isApkRuntime })
      ? 'android_keystore_tee_strongbox'
      : 'ephemeral_memory_web',
    integrityMode: verification.payload.integrityMode ?? 'web_verified',
    transfersUsed: verification.payload.transferSeq ?? 0,
    maxTransfers: verification.payload.maxTransfers ?? 1,
    expiresAtIso: verification.expiresAtIso,
    sealedAtIso: new Date(options.nowMs ?? Date.now()).toISOString(),
    activationMode: 'offline_token_option_b',
    isBeta: verification.isBeta,
    deviceIdSource: deviceRes.source,
  };

  activeOfflineSignedCertificate = certificate.trim();
  activeApkLicenseSnapshot = snapshot;

  return {
    ok: true,
    isBeta: verification.isBeta,
    expiresAtIso: verification.expiresAtIso,
    apkSnapshot: snapshot,
    payload: verification.payload,
  };
}

/**
 * Startup / app-open verification of any active offline signed license or in-memory snapshot.
 * Runs 100% offline using only the Ed25519 public key and strictly rejects expired beta access.
 */
export async function verifyActiveApkLicenseOnOpen(options: {
  certificate?: string | null;
  publicKeyPem?: string;
  expectedDeviceHash?: string;
  nativeAndroidIdOverride?: string | null;
  isApkRuntime?: boolean;
  isProduction?: boolean;
  nowMs?: number;
  subtleOverride?: SubtleCrypto;
} = {}): Promise<{
  valid: boolean;
  code?: ApkLicenseErrorCode;
  error?: string;
  isBeta?: boolean;
  expiresAtIso?: string;
  /** Device-bound license id carried by the verified signed payload. */
  entitlementId?: string;
  apkSnapshot: ActiveApkLicenseSnapshot | null;
}> {
  const nowMs = options.nowMs ?? Date.now();
  const nativeBridge =
    typeof window !== 'undefined' ? window.KunzAndroidSecurity : undefined;

  let cert = options.certificate ?? activeOfflineSignedCertificate;
  if (!cert && nativeBridge?.loadOfflineLicenseCertificate) {
    try {
      cert = await nativeBridge.loadOfflineLicenseCertificate();
    } catch {
      cert = null;
    }
  }

  if (cert) {
    const activated = await activateOfflineSignedLicenseToken(cert, {
      publicKeyPem: options.publicKeyPem,
      expectedDeviceHash: options.expectedDeviceHash,
      nativeAndroidIdOverride: options.nativeAndroidIdOverride,
      isApkRuntime: options.isApkRuntime,
      isProduction: options.isProduction,
      nowMs,
      subtleOverride: options.subtleOverride,
    });
    if (!activated.ok) {
      // Clear expired/invalid snapshot so an expired beta license cannot stay unlocked
      activeApkLicenseSnapshot = null;
      return {
        valid: false,
        code: activated.code,
        error: activated.error,
        isBeta: activated.isBeta,
        expiresAtIso: activated.expiresAtIso,
        entitlementId: activated.payload?.lid,
        apkSnapshot: null,
      };
    }
    return {
      valid: true,
      isBeta: activated.isBeta,
      expiresAtIso: activated.expiresAtIso,
      entitlementId: activated.payload?.lid,
      apkSnapshot: activated.apkSnapshot ?? null,
    };
  }

  // No raw certificate stored: validate any in-memory snapshot against current clock & beta cap
  if (activeApkLicenseSnapshot) {
    if (!isApkLicenseSnapshotValid(activeApkLicenseSnapshot, nowMs)) {
      const wasBeta = Boolean(activeApkLicenseSnapshot.isBeta);
      const expIso = activeApkLicenseSnapshot.expiresAtIso;
      activeApkLicenseSnapshot = null;
      return {
        valid: false,
        code: wasBeta ? 'BETA_LICENSE_EXPIRED' : 'OFFLINE_LICENSE_EXPIRED',
        isBeta: wasBeta,
        expiresAtIso: expIso,
        error: wasBeta
          ? 'انتهت صلاحية النسخة التجريبية (Beta) — يرجى التفعيل برمز رسمي.'
          : 'انتهت صلاحية رخصة هذا الجهاز.',
        apkSnapshot: null,
      };
    }
    return {
      valid: true,
      isBeta: activeApkLicenseSnapshot.isBeta,
      expiresAtIso: activeApkLicenseSnapshot.expiresAtIso,
      entitlementId: activeApkLicenseSnapshot.sqlCipherKeyId,
      apkSnapshot: activeApkLicenseSnapshot,
    };
  }

  return {
    valid: false,
    code: 'OFFLINE_TOKEN_MALFORMED',
    error: 'لا توجد رخصة مفعّلة على هذا الجهاز حالياً.',
    apkSnapshot: null,
  };
}

/* ============================================================================
 * OPTION A — HARDENED ONLINE SERVER ACTIVATION & TRANSFER
 * ========================================================================== */

export async function fetchApkSecurityConfig(
  options: ApkBridgeRequestOptions = {},
): Promise<ApkSecurityPublicConfig | null> {
  const urlRes = resolveLicenseApiUrl('/api/apk/security-config', options);
  if (!urlRes.ok) {
    return null;
  }

  const deviceRes = resolveApkDeviceId(options);
  if (!deviceRes.ok || !deviceRes.deviceId) {
    return null;
  }

  try {
    const res = await fetchWithApkTimeout(
      urlRes.url,
      {
        headers: buildApkHeaders(deviceRes.deviceId),
      },
      {
        timeoutMs: options.timeoutMs ?? APK_NETWORK_TIMEOUT_MS,
        fetchImpl: options.fetchImpl,
      },
    );
    if (!res.ok) return null;
    const config = (await res.json()) as ApkSecurityPublicConfig;
    if (
      config &&
      typeof config.ed25519PublicKeyPem === 'string' &&
      config.ed25519PublicKeyPem.includes('BEGIN PUBLIC KEY') &&
      !/PRIVATE KEY/i.test(config.ed25519PublicKeyPem)
    ) {
      cachedPublicKeyPem = config.ed25519PublicKeyPem;
    }
    return config;
  } catch {
    return null;
  }
}

async function gatherPlatformAttestation(
  deviceId: string,
  options: ApkBridgeRequestOptions = {},
): Promise<{
  platform: 'android_apk' | 'web_pwa';
  integrityNonce?: string;
  integrityToken?: string;
  gmsAvailable: boolean;
  hardwareKeystoreBound: boolean;
}> {
  const nativeBridge =
    typeof window !== 'undefined' ? window.KunzAndroidSecurity : undefined;

  let integrityNonce: string | undefined;
  const nonceUrl = resolveLicenseApiUrl('/api/apk/integrity-nonce', options);
  if (nonceUrl.ok) {
    try {
      const nonceRes = await fetchWithApkTimeout(
        nonceUrl.url,
        {
          method: 'POST',
          headers: buildApkHeaders(deviceId),
          body: JSON.stringify({}),
        },
        {
          timeoutMs: options.timeoutMs ?? APK_NETWORK_TIMEOUT_MS,
          fetchImpl: options.fetchImpl,
        },
      );
      const nonceData = await nonceRes.json().catch(() => null);
      if (nonceRes.ok && typeof nonceData?.nonce === 'string') {
        integrityNonce = nonceData.nonce;
      }
    } catch {
      // Allow graceful structured error surfacing on activation/transfer call
    }
  }

  if (nativeBridge?.requestPlayIntegrityToken && integrityNonce) {
    try {
      const att = await nativeBridge.requestPlayIntegrityToken(integrityNonce);
      return {
        platform: 'android_apk',
        integrityNonce,
        integrityToken: att.integrityToken,
        gmsAvailable: att.gmsAvailable,
        hardwareKeystoreBound: att.hardwareKeystoreBound,
      };
    } catch {
      // Native Play Integrity bridge unavailable or threw — fall back cleanly to web_pwa
    }
  }

  return {
    platform: isNativeApkRuntime(options) ? 'android_apk' : 'web_pwa',
    integrityNonce,
    gmsAvailable: true,
    hardwareKeystoreBound: false,
  };
}

async function sealDeliveredBundle(
  data: {
    offlineCertificate?: {
      publicKeyFingerprint?: string;
      certificate?: string;
      payload?: {
        transferSeq?: number;
        maxTransfers?: number;
        integrityMode?: 'basic' | 'non_gms_keystore' | 'web_verified';
        tier?: 'annual' | 'beta';
        isBeta?: boolean;
        lid?: string;
      };
    };
    sqlCipherEnvelope?: {
      keyId?: string;
      sqlCipherKeyHex?: string;
      boundDeviceHash?: string;
    };
    license?: {
      expiresAtIso?: string;
      transfersUsed?: number;
      maxTransfers?: number;
      isBeta?: boolean;
    };
  },
  deviceInfo: {
    deviceId: string;
    source?: 'native_android_id' | 'web_dev_fallback';
  },
  nowMs: number = Date.now(),
): Promise<ActiveApkLicenseSnapshot | null> {
  enforceZeroSqlCipherKeysInWebStorage();

  const nativeBridge =
    typeof window !== 'undefined' ? window.KunzAndroidSecurity : undefined;

  let storageTarget: 'android_keystore_tee_strongbox' | 'ephemeral_memory_web' =
    'ephemeral_memory_web';
  let asymmetricBinding: SqlCipherKeystoreBindingStatus | undefined;

  const isBeta = Boolean(
    data.license?.isBeta ||
      data.offlineCertificate?.payload?.isBeta ||
      data.offlineCertificate?.payload?.tier === 'beta' ||
      data.offlineCertificate?.payload?.lid?.toLowerCase().startsWith('beta'),
  );
  const rawExpiresAtIso = data.license?.expiresAtIso ?? '';
  let effectiveExpiresAtIso = rawExpiresAtIso;
  if (isBeta) {
    const parsedExp = Date.parse(rawExpiresAtIso);
    const cappedMs = Number.isFinite(parsedExp)
      ? Math.min(parsedExp, BETA_ACCESS_EXPIRES_AT_MS)
      : BETA_ACCESS_EXPIRES_AT_MS;
    effectiveExpiresAtIso = new Date(cappedMs).toISOString();
  }

  if (
    data.sqlCipherEnvelope?.keyId &&
    data.sqlCipherEnvelope?.sqlCipherKeyHex &&
    data.sqlCipherEnvelope?.boundDeviceHash
  ) {
    if (nativeBridge?.sealSqlCipherKey) {
      try {
        const sealed = await nativeBridge.sealSqlCipherKey({
          keyId: data.sqlCipherEnvelope.keyId,
          sqlCipherKeyHex: data.sqlCipherEnvelope.sqlCipherKeyHex,
          boundDeviceHash: data.sqlCipherEnvelope.boundDeviceHash,
        });
        if (sealed?.sealed) {
          storageTarget = 'android_keystore_tee_strongbox';
        }
      } catch {
        // Fall back to asymmetric Web Crypto / ephemeral memory binding without blocking activation
      }
    }

    // Always bind the SQLCipher key asymmetrically (RSA-OAEP-2048 non-exportable, NEVER localStorage)
    try {
      asymmetricBinding = await bindSqlCipherKeyAsymmetrically({
        keyId: data.sqlCipherEnvelope.keyId,
        sqlCipherKeyHex: data.sqlCipherEnvelope.sqlCipherKeyHex,
        deviceId: deviceInfo.deviceId,
        expiresAtIso: effectiveExpiresAtIso || null,
      });
      if (asymmetricBinding.hardwareBacked) {
        storageTarget = 'android_keystore_tee_strongbox';
      }
      // Never retain plaintext SQLCipher hex in JS memory once asymmetrically wrapped
      ephemeralSqlCipherKeyHex = null;
    } catch {
      ephemeralSqlCipherKeyHex = null;
    }
  }

  if (data.offlineCertificate?.certificate) {
    activeOfflineSignedCertificate = data.offlineCertificate.certificate;
    if (nativeBridge?.saveOfflineLicenseCertificate) {
      try {
        await nativeBridge.saveOfflineLicenseCertificate(data.offlineCertificate.certificate);
      } catch {
        // Non-fatal on browsers or partial native bridges
      }
    }
  }

  if (!data.offlineCertificate?.publicKeyFingerprint || !data.sqlCipherEnvelope?.keyId) {
    return null;
  }

  const snapshot: ActiveApkLicenseSnapshot = {
    algorithm: 'Ed25519',
    publicKeyFingerprint: data.offlineCertificate.publicKeyFingerprint,
    sqlCipherKeyId: data.sqlCipherEnvelope.keyId,
    storageTarget,
    integrityMode: data.offlineCertificate.payload?.integrityMode ?? 'web_verified',
    transfersUsed:
      data.license?.transfersUsed ?? data.offlineCertificate.payload?.transferSeq ?? 0,
    maxTransfers:
      data.license?.maxTransfers ?? data.offlineCertificate.payload?.maxTransfers ?? 1,
    expiresAtIso: effectiveExpiresAtIso,
    sealedAtIso: new Date(nowMs).toISOString(),
    activationMode: 'server_option_a',
    isBeta,
    deviceIdSource: deviceInfo.source,
    asymmetricBinding,
  };

  if (!isApkLicenseSnapshotValid(snapshot, nowMs)) {
    return null;
  }

  activeApkLicenseSnapshot = snapshot;
  return snapshot;
}

/**
 * Executes Option A online activation via `/api/apk/activate`:
 * - Resolves absolute https:// URL (never relative /api/... from APK)
 * - Uses strict 9-second AbortController timeouts with clearTimeout in finally
 * - Prioritizes native Android device ID
 * - Never invalidates an already valid offline license on timeout/network failure
 */
export async function activateApkLicenseOnServer(
  code: string,
  options: ApkBridgeRequestOptions = {},
): Promise<{
  ok: boolean;
  code?: ApkLicenseErrorCode;
  error?: string;
  offlineAccessPreserved?: boolean;
  subscription?: SubscriptionState;
  apkSnapshot?: ActiveApkLicenseSnapshot | null;
}> {
  const nowMs = options.nowMs ?? Date.now();
  const offlineAlreadyValid = hasValidOfflineLicenseAt(nowMs);

  const activateUrlRes = resolveLicenseApiUrl('/api/apk/activate', options);
  if (!activateUrlRes.ok) {
    return {
      ok: false,
      code: activateUrlRes.code,
      error: activateUrlRes.error,
      offlineAccessPreserved: offlineAlreadyValid,
    };
  }

  const validateUrlRes = resolveLicenseApiUrl('/api/entitlement/validate', options);
  if (!validateUrlRes.ok) {
    return {
      ok: false,
      code: validateUrlRes.code,
      error: validateUrlRes.error,
      offlineAccessPreserved: offlineAlreadyValid,
    };
  }

  const deviceRes = resolveApkDeviceId(options);
  if (!deviceRes.ok || !deviceRes.deviceId) {
    return {
      ok: false,
      code: deviceRes.code ?? 'NATIVE_ANDROID_ID_UNAVAILABLE',
      error: deviceRes.error ?? 'تعذّر قراءة معرّف الجهاز.',
      offlineAccessPreserved: offlineAlreadyValid,
    };
  }

  const timeoutMs = options.timeoutMs ?? APK_NETWORK_TIMEOUT_MS;

  try {
    const attestation = await gatherPlatformAttestation(deviceRes.deviceId, options);
    const res = await fetchWithApkTimeout(
      activateUrlRes.url,
      {
        method: 'POST',
        headers: buildApkHeaders(deviceRes.deviceId),
        body: JSON.stringify({
          code,
          ...attestation,
        }),
      },
      {
        timeoutMs,
        fetchImpl: options.fetchImpl,
      },
    );
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.ok || typeof data?.token !== 'string') {
      return {
        ok: false,
        code: 'HTTP_ERROR',
        error:
          typeof data?.error === 'string'
            ? data.error
            : 'تعذّر تفعيل الترخيص والتحقق من سلامة الجهاز.',
        offlineAccessPreserved: offlineAlreadyValid,
      };
    }

    const validated = await validateSubscriptionTokenOnServer({
      token: data.token,
      deviceId: deviceRes.deviceId,
      targetDomainId: 'd2',
      endpoint: validateUrlRes.url,
      timeoutMs,
      fetchImpl: options.fetchImpl,
      preserveOfflineGrantsOnNetworkError: offlineAlreadyValid,
    });
    if (!validated.valid) {
      if (!offlineAlreadyValid) {
        setInMemoryEntitlementTokenFromBridge(null);
      }
      const isTimeout = validated.reason === 'request_timeout';
      return {
        ok: false,
        code: isTimeout ? 'REQUEST_TIMEOUT' : 'INVALID_RESPONSE',
        error: isTimeout
          ? 'انتهت مهلة تأكيد التوقيع الرقمي من الخادم. يمكنك المحاولة مجدداً دون فقدان صلاحيتك المحلية.'
          : 'تعذّر تأكيد صلاحية التوقيع الرقمي من الخادم.',
        offlineAccessPreserved: offlineAlreadyValid,
      };
    }

    setInMemoryEntitlementTokenFromBridge(data.token);
    const apkSnapshot = await sealDeliveredBundle(
      data,
      { deviceId: deviceRes.deviceId, source: deviceRes.source },
      nowMs,
    );
    return {
      ok: true,
      subscription: validated.state,
      apkSnapshot,
    };
  } catch (err) {
    const structured = normalizeStructuredError(
      err,
      'تعذّر الاتصال بخادم التفعيل الآمن. تبقى رخصتك المفعّلة صالحة للعمل دون إنترنت.',
    );
    return {
      ok: false,
      code: structured.code,
      error: structured.error,
      offlineAccessPreserved: offlineAlreadyValid,
    };
  }
}

/**
 * Executes the 1 allowed device transfer per BAC season via `/api/apk/transfer`:
 * - Resolves absolute https:// URL (never relative /api/... from APK)
 * - Uses strict 9-second AbortController timeouts with clearTimeout in finally
 * - Never invalidates an already valid offline license on timeout/network failure
 */
export async function transferApkLicenseOnServer(
  code: string,
  options: ApkBridgeRequestOptions = {},
): Promise<{
  ok: boolean;
  code?: ApkLicenseErrorCode;
  error?: string;
  reason?: string;
  offlineAccessPreserved?: boolean;
  revokedDeviceCount?: number;
  subscription?: SubscriptionState;
  apkSnapshot?: ActiveApkLicenseSnapshot | null;
}> {
  const nowMs = options.nowMs ?? Date.now();
  const offlineAlreadyValid = hasValidOfflineLicenseAt(nowMs);

  const transferUrlRes = resolveLicenseApiUrl('/api/apk/transfer', options);
  if (!transferUrlRes.ok) {
    return {
      ok: false,
      code: transferUrlRes.code,
      error: transferUrlRes.error,
      offlineAccessPreserved: offlineAlreadyValid,
    };
  }

  const validateUrlRes = resolveLicenseApiUrl('/api/entitlement/validate', options);
  if (!validateUrlRes.ok) {
    return {
      ok: false,
      code: validateUrlRes.code,
      error: validateUrlRes.error,
      offlineAccessPreserved: offlineAlreadyValid,
    };
  }

  const deviceRes = resolveApkDeviceId(options);
  if (!deviceRes.ok || !deviceRes.deviceId) {
    return {
      ok: false,
      code: deviceRes.code ?? 'NATIVE_ANDROID_ID_UNAVAILABLE',
      error: deviceRes.error ?? 'تعذّر قراءة معرّف الجهاز.',
      offlineAccessPreserved: offlineAlreadyValid,
    };
  }

  const timeoutMs = options.timeoutMs ?? APK_NETWORK_TIMEOUT_MS;

  try {
    const attestation = await gatherPlatformAttestation(deviceRes.deviceId, options);
    const res = await fetchWithApkTimeout(
      transferUrlRes.url,
      {
        method: 'POST',
        headers: buildApkHeaders(deviceRes.deviceId),
        body: JSON.stringify({
          code,
          ...attestation,
        }),
      },
      {
        timeoutMs,
        fetchImpl: options.fetchImpl,
      },
    );
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.ok || typeof data?.token !== 'string') {
      return {
        ok: false,
        code: 'HTTP_ERROR',
        reason: typeof data?.reason === 'string' ? data.reason : undefined,
        error:
          typeof data?.error === 'string'
            ? data.error
            : 'تعذّر نقل الاشتراك إلى هذا الجهاز.',
        offlineAccessPreserved: offlineAlreadyValid,
      };
    }

    const validated = await validateSubscriptionTokenOnServer({
      token: data.token,
      deviceId: deviceRes.deviceId,
      targetDomainId: 'd2',
      endpoint: validateUrlRes.url,
      timeoutMs,
      fetchImpl: options.fetchImpl,
      preserveOfflineGrantsOnNetworkError: offlineAlreadyValid,
    });
    if (!validated.valid) {
      if (!offlineAlreadyValid) {
        setInMemoryEntitlementTokenFromBridge(null);
      }
      const isTimeout = validated.reason === 'request_timeout';
      return {
        ok: false,
        code: isTimeout ? 'REQUEST_TIMEOUT' : 'INVALID_RESPONSE',
        error: isTimeout
          ? 'انتهت مهلة تأكيد صلاحية الترخيص بعد النقل. حاول مجدداً عند تحسّن الشبكة.'
          : 'تعذّر تأكيد صلاحية الترخيص بعد النقل.',
        offlineAccessPreserved: offlineAlreadyValid,
      };
    }

    setInMemoryEntitlementTokenFromBridge(data.token);
    const apkSnapshot = await sealDeliveredBundle(
      data,
      { deviceId: deviceRes.deviceId, source: deviceRes.source },
      nowMs,
    );
    return {
      ok: true,
      revokedDeviceCount:
        typeof data.revokedDeviceCount === 'number' ? data.revokedDeviceCount : 1,
      subscription: validated.state,
      apkSnapshot,
    };
  } catch (err) {
    const structured = normalizeStructuredError(
      err,
      'تعذّر الاتصال بخادم النقل الآمن. تبقى رخصتك المفعّلة صالحة للعمل دون إنترنت.',
    );
    return {
      ok: false,
      code: structured.code,
      error: structured.error,
      offlineAccessPreserved: offlineAlreadyValid,
    };
  }
}

/** Exposes whether a session-scoped SQLCipher key is currently held in memory (for diagnostics/tests). */
export function hasEphemeralSqlCipherKey(): boolean {
  return Boolean(ephemeralSqlCipherKeyHex);
}
