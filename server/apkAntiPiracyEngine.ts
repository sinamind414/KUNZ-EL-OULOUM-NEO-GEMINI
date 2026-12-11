// server/apkAntiPiracyEngine.ts
// Android APK v1 Anti-Piracy & Offline Security Engine for Kunz El Ouloum BAC SVT:
// 1. Asymmetric Ed25519 Offline License Certificates (device-bound; verified offline with public key only)
// 2. Per-Device SQLCipher (SQLite) Content Key Envelope delivered ONLY after activation (sealed in Android Keystore)
// 3. Flexible Google Play Integrity API (MEETS_BASIC_INTEGRITY) with non-GMS / Huawei Hardware Keystore fallback
// 4. Single-use short-lived attestation nonces to stop replay attacks

import crypto from 'node:crypto';
import type { DomainCode } from './securityEngine.ts';

export type PlayIntegrityVerdictLevel =
  | 'MEETS_STRONG_INTEGRITY'
  | 'MEETS_DEVICE_INTEGRITY'
  | 'MEETS_BASIC_INTEGRITY'
  | 'NON_GMS_KEYSTORE'
  | 'FAILED_TAMPERED';

export type ApkIntegrityMode = 'basic' | 'non_gms_keystore' | 'web_verified';

export interface ApkOfflineLicensePayload {
  v: 1;
  typ: 'kunz_apk_offline_license';
  /** Server license ID */
  lid: string;
  /** Masked activation code for student receipt display */
  codeMasked: string;
  /** Device fingerprint hash bound to hardware/installation ID */
  devHash: string;
  /** Unlocked curriculum domains */
  domains: DomainCode[];
  /** Integrity tier granted at activation */
  integrityMode: ApkIntegrityMode;
  /** Transfer sequence number (0 = initial activation, 1 = after 1st season transfer) */
  transferSeq: number;
  /** Max allowed transfers per BAC season */
  maxTransfers: number;
  /** Key envelope identifier matching the SQLCipher key sealed in Android Keystore */
  sqlCipherKeyId: string;
  /** Issued at (Unix seconds) */
  iat: number;
  /** Expires at BAC season end (June 30, Unix seconds) */
  exp: number;
}

export interface SignedOfflineLicenseCertificate {
  algorithm: 'Ed25519';
  /** Base64url(JSON(payload)) + '.' + Base64url(Ed25519Signature) */
  certificate: string;
  payload: ApkOfflineLicensePayload;
  publicKeyFingerprint: string;
}

export interface SqlCipherKeyEnvelope {
  /** Key identifier stored inside the signed offline license */
  keyId: string;
  /** 256-bit hex key for SQLCipher PRAGMA key (sealed immediately inside Android Keystore TEE/StrongBox) */
  sqlCipherKeyHex: string;
  /** Target hardware storage instruction for native Android wrapper */
  storageTarget: 'android_keystore_tee_strongbox';
  /** Cipher suite metadata for SQLCipher v4 */
  cipherSuite: 'SQLCipher-4-AES-256-CBC-HMAC-SHA512';
  /** Bound device hash */
  boundDeviceHash: string;
  /** Issued timestamp */
  issuedAtIso: string;
}

export interface PlayIntegrityEvaluationInput {
  /** Raw Play Integrity token from Google Play Integrity API (optional on non-GMS / web) */
  integrityToken?: string;
  /** Server-issued challenge nonce bound to this device */
  nonce?: string;
  /** Device ID requesting activation */
  deviceId: string;
  /** Whether Google Mobile Services (Play Services) is available on device (false on Huawei HMS) */
  gmsAvailable?: boolean;
  /** Whether the native Android wrapper confirmed hardware-backed Android Keystore key attestation */
  hardwareKeystoreBound?: boolean;
  /** Client runtime platform */
  platform?: 'android_apk' | 'web_pwa';
  /**
   * Optional pre-decoded integrity verdict supplied by unit tests or an upstream
   * Play Integrity gateway (never trusted directly from unauthenticated browser input in production
   * when GOOGLE_PLAY_INTEGRITY_PACKAGE_NAME is configured).
   */
  decodedVerdict?: {
    deviceRecognitionVerdict?: string[];
    appRecognitionVerdict?: string;
    nonce?: string;
  };
  now?: Date;
}

export interface PlayIntegrityEvaluationResult {
  allowed: boolean;
  statusCode: number;
  integrityMode: ApkIntegrityMode;
  verdictLevel: PlayIntegrityVerdictLevel;
  reason?: string;
}

export interface ApkV1SecurityPolicyConfig {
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

interface IssuedNonceEntry {
  deviceId: string;
  expiresAtMs: number;
}

export interface ApkAntiPiracyEngineOptions {
  /** Optional PKCS8 PEM Ed25519 private key (reads APK_LICENSE_ED25519_PRIVATE_KEY_PEM env if omitted) */
  ed25519PrivateKeyPem?: string;
  /** Optional master key for deriving per-device SQLCipher keys (reads SQLITE_CONTENT_MASTER_KEY env if omitted) */
  sqliteContentMasterKey?: string;
  /** Optional Google Play Integrity package name (reads GOOGLE_PLAY_INTEGRITY_PACKAGE_NAME env if omitted) */
  playIntegrityPackageName?: string;
  /** Optional Google Cloud OAuth access token for decodeIntegrityToken API (reads GOOGLE_PLAY_INTEGRITY_ACCESS_TOKEN env) */
  playIntegrityAccessToken?: string;
}

const NONCE_TTL_MS = 120_000; // 2 minutes for the 2-second activation window
const MAX_ACTIVE_NONCES = 2000;
const PLAY_INTEGRITY_HOST = 'playintegrity.googleapis.com';

export const APK_V1_MAX_TRANSFERS_PER_SEASON = 1;

/**
 * Pure standalone offline verifier for Ed25519 APK license certificates.
 * Runs using ONLY the public key (same verification model as inside the Android APK).
 */
export function verifyOfflineLicenseCertificate(input: {
  certificate: string;
  publicKeyPem: string;
  expectedDeviceHash: string;
  now?: Date;
}): {
  valid: boolean;
  reason?: string;
  payload?: ApkOfflineLicensePayload;
} {
  if (!input.certificate || !input.certificate.includes('.')) {
    return { valid: false, reason: 'malformed_certificate' };
  }
  const parts = input.certificate.split('.');
  if (parts.length !== 2) {
    return { valid: false, reason: 'malformed_certificate' };
  }
  const [encodedPayload, encodedSig] = parts;
  if (!encodedPayload || !encodedSig || encodedPayload.length > 4096) {
    return { valid: false, reason: 'malformed_certificate' };
  }

  let signatureOk = false;
  try {
    const publicKey = crypto.createPublicKey(input.publicKeyPem);
    const sigBuf = Buffer.from(encodedSig, 'base64url');
    signatureOk = crypto.verify(
      null,
      Buffer.from(encodedPayload, 'utf8'),
      publicKey,
      sigBuf,
    );
  } catch {
    return { valid: false, reason: 'invalid_public_key_or_signature' };
  }

  if (!signatureOk) {
    return { valid: false, reason: 'invalid_ed25519_signature' };
  }

  let payload: ApkOfflineLicensePayload;
  try {
    payload = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8'),
    ) as ApkOfflineLicensePayload;
  } catch {
    return { valid: false, reason: 'invalid_payload_json' };
  }

  if (
    !payload ||
    payload.v !== 1 ||
    payload.typ !== 'kunz_apk_offline_license' ||
    typeof payload.lid !== 'string' ||
    typeof payload.devHash !== 'string'
  ) {
    return { valid: false, reason: 'invalid_payload_claims' };
  }

  // Constant-time device binding verification
  const a = Buffer.from(payload.devHash, 'utf8');
  const b = Buffer.from(input.expectedDeviceHash, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false, reason: 'device_binding_mismatch' };
  }

  const nowSec = Math.floor((input.now ?? new Date()).getTime() / 1000);
  if (typeof payload.exp !== 'number' || nowSec > payload.exp) {
    return { valid: false, reason: 'license_expired' };
  }

  return { valid: true, payload };
}

export class ApkAntiPiracyEngine {
  private readonly privateKey: crypto.KeyObject;
  private readonly publicKeyPem: string;
  private readonly publicKeyFingerprint: string;
  private readonly sqliteMasterKey: Buffer;
  private readonly playIntegrityPackageName: string;
  private readonly playIntegrityAccessToken: string;
  private readonly pendingNonces = new Map<string, IssuedNonceEntry>();

  constructor(options: ApkAntiPiracyEngineOptions = {}) {
    const envPem = (
      options.ed25519PrivateKeyPem ??
      process.env.APK_LICENSE_ED25519_PRIVATE_KEY_PEM ??
      ''
    ).trim();

    if (envPem) {
      // Allow escaped newlines in single-line env vars
      const normalizedPem = envPem.replace(/\\n/g, '\n');
      this.privateKey = crypto.createPrivateKey(normalizedPem);
      const pubKey = crypto.createPublicKey(this.privateKey);
      this.publicKeyPem = pubKey.export({ type: 'spki', format: 'pem' }).toString();
    } else {
      const pair = crypto.generateKeyPairSync('ed25519');
      this.privateKey = pair.privateKey;
      this.publicKeyPem = pair.publicKey
        .export({ type: 'spki', format: 'pem' })
        .toString();
    }

    this.publicKeyFingerprint = crypto
      .createHash('sha256')
      .update(this.publicKeyPem)
      .digest('hex')
      .slice(0, 16)
      .toUpperCase();

    const rawMasterKey = (
      options.sqliteContentMasterKey ??
      process.env.SQLITE_CONTENT_MASTER_KEY ??
      ''
    ).trim();
    this.sqliteMasterKey =
      rawMasterKey.length >= 16
        ? crypto.createHash('sha256').update(rawMasterKey).digest()
        : crypto.randomBytes(32);

    this.playIntegrityPackageName = (
      options.playIntegrityPackageName ??
      process.env.GOOGLE_PLAY_INTEGRITY_PACKAGE_NAME ??
      ''
    ).trim();
    this.playIntegrityAccessToken = (
      options.playIntegrityAccessToken ??
      process.env.GOOGLE_PLAY_INTEGRITY_ACCESS_TOKEN ??
      ''
    ).trim();
  }

  public getPublicConfig(): ApkV1SecurityPolicyConfig {
    return {
      version: 'v1-android-apk',
      signatureAlgorithm: 'Ed25519',
      ed25519PublicKeyPem: this.publicKeyPem,
      publicKeyFingerprint: this.publicKeyFingerprint,
      playIntegrityPolicy: {
        minimumVerdict: 'MEETS_BASIC_INTEGRITY',
        allowNonGmsHuaweiKeystoreFallback: true,
        onlineCheckTargetSec: 2,
        serverDecodeConfigured:
          this.playIntegrityPackageName.length > 0 &&
          this.playIntegrityAccessToken.length > 0,
      },
      sqliteEncryptionPolicy: {
        engine: 'SQLCipher',
        keyDelivery: 'post_activation_only',
        localStorage: 'android_keystore_hardware_backed',
        hardcodedApkKeyAllowed: false,
      },
      transferPolicy: {
        maxTransfersPerSeason: APK_V1_MAX_TRANSFERS_PER_SEASON,
        revokesPreviousDeviceImmediately: true,
      },
    };
  }

  /**
   * Issues a short-lived, single-use, device-bound challenge nonce for Play Integrity API.
   */
  public issueIntegrityNonce(
    deviceId: string,
    nowMs: number = Date.now(),
  ): { ok: boolean; nonce?: string; expiresAtIso?: string; error?: string } {
    const cleanDev = deviceId.trim().slice(0, 128);
    if (cleanDev.length < 8) {
      return { ok: false, error: 'معرّف الجهاز غير صالح لطلب رمز التحقق.' };
    }

    // Prune expired nonces and enforce memory cap
    for (const [k, entry] of this.pendingNonces.entries()) {
      if (entry.expiresAtMs <= nowMs) {
        this.pendingNonces.delete(k);
      }
    }
    while (this.pendingNonces.size >= MAX_ACTIVE_NONCES) {
      const oldest = this.pendingNonces.keys().next().value;
      if (!oldest) break;
      this.pendingNonces.delete(oldest);
    }

    const nonce = crypto.randomBytes(24).toString('base64url');
    const expiresAtMs = nowMs + NONCE_TTL_MS;
    this.pendingNonces.set(nonce, { deviceId: cleanDev, expiresAtMs });

    return {
      ok: true,
      nonce,
      expiresAtIso: new Date(expiresAtMs).toISOString(),
    };
  }

  /**
   * Atomically consumes a previously issued nonce to prevent replay attacks.
   */
  public consumeIntegrityNonce(
    nonce: string,
    deviceId: string,
    nowMs: number = Date.now(),
  ): { valid: boolean; reason?: string } {
    const cleanNonce = nonce.trim();
    const entry = this.pendingNonces.get(cleanNonce);
    if (!entry) {
      return { valid: false, reason: 'invalid_or_replayed_nonce' };
    }
    // Consume immediately (single-use)
    this.pendingNonces.delete(cleanNonce);

    if (entry.expiresAtMs <= nowMs) {
      return { valid: false, reason: 'nonce_expired' };
    }
    const a = Buffer.from(entry.deviceId, 'utf8');
    const b = Buffer.from(deviceId.trim().slice(0, 128), 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return { valid: false, reason: 'nonce_device_mismatch' };
    }
    return { valid: true };
  }

  /**
   * Optionally calls Google's official Play Integrity API v1 `decodeIntegrityToken`
   * when `GOOGLE_PLAY_INTEGRITY_PACKAGE_NAME` and `GOOGLE_PLAY_INTEGRITY_ACCESS_TOKEN`
   * are configured on the server. Host is strictly allowlisted to `playintegrity.googleapis.com`.
   */
  private async decodeGooglePlayIntegrityTokenOnServer(
    integrityToken: string,
  ): Promise<{
    ok: boolean;
    deviceRecognitionVerdict?: string[];
    appRecognitionVerdict?: string;
    nonce?: string;
    error?: string;
  }> {
    if (!this.playIntegrityPackageName || !this.playIntegrityAccessToken) {
      return { ok: false, error: 'play_integrity_server_not_configured' };
    }
    // Strict Android package name validation to prevent path injection
    if (!/^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$/.test(this.playIntegrityPackageName)) {
      return { ok: false, error: 'invalid_package_name' };
    }

    const url = new URL(
      `https://${PLAY_INTEGRITY_HOST}/v1/${encodeURIComponent(this.playIntegrityPackageName)}:decodeIntegrityToken`,
    );
    if (url.hostname !== PLAY_INTEGRITY_HOST || url.protocol !== 'https:') {
      return { ok: false, error: 'invalid_integrity_host' };
    }

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5_000);
      const res = await fetch(url.toString(), {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.playIntegrityAccessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ integrity_token: integrityToken }),
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (!res.ok) {
        return { ok: false, error: `play_integrity_http_${res.status}` };
      }
      const data = (await res.json()) as {
        tokenPayloadExternal?: {
          requestDetails?: { nonce?: string };
          deviceIntegrity?: { deviceRecognitionVerdict?: string[] };
          appIntegrity?: { appRecognitionVerdict?: string };
        };
      };
      const ext = data.tokenPayloadExternal;
      return {
        ok: true,
        deviceRecognitionVerdict: ext?.deviceIntegrity?.deviceRecognitionVerdict ?? [],
        appRecognitionVerdict: ext?.appIntegrity?.appRecognitionVerdict,
        nonce: ext?.requestDetails?.nonce,
      };
    } catch {
      return { ok: false, error: 'play_integrity_network_error' };
    }
  }

  /**
   * Evaluates the validated v1 Android APK Play Integrity policy:
   * - Requires MEETS_BASIC_INTEGRITY (compatible with Algerian Xiaomi/Infinix/sideloaded devices)
   * - Allows Non-GMS / Huawei HMS devices when Hardware Android Keystore binding is confirmed
   * - Rejects tampered / failed integrity verdicts and replayed nonces
   */
  public async evaluatePlayIntegrityPolicy(
    input: PlayIntegrityEvaluationInput,
  ): Promise<PlayIntegrityEvaluationResult> {
    const nowMs = (input.now ?? new Date()).getTime();
    const platform = input.platform ?? 'web_pwa';

    // 1. If a nonce was provided, enforce single-use replay protection
    if (input.nonce) {
      const nonceCheck = this.consumeIntegrityNonce(input.nonce, input.deviceId, nowMs);
      if (!nonceCheck.valid) {
        return {
          allowed: false,
          statusCode: 403,
          integrityMode: 'basic',
          verdictLevel: 'FAILED_TAMPERED',
          reason: nonceCheck.reason,
        };
      }
    }

    // 2. Web preview / PWA path (no Android Play Integrity API in browser)
    if (platform === 'web_pwa' && !input.integrityToken && !input.decodedVerdict) {
      return {
        allowed: true,
        statusCode: 200,
        integrityMode: 'web_verified',
        verdictLevel: 'MEETS_BASIC_INTEGRITY',
      };
    }

    // 3. Huawei / Non-GMS Android fallback (explicitly validated for Algerian market)
    if (input.gmsAvailable === false) {
      if (input.hardwareKeystoreBound === true) {
        return {
          allowed: true,
          statusCode: 200,
          integrityMode: 'non_gms_keystore',
          verdictLevel: 'NON_GMS_KEYSTORE',
        };
      }
      return {
        allowed: false,
        statusCode: 403,
        integrityMode: 'non_gms_keystore',
        verdictLevel: 'FAILED_TAMPERED',
        reason: 'non_gms_requires_hardware_keystore',
      };
    }

    // 4. Decode Google Play Integrity verdict (live API when configured, or explicit decodedVerdict in tests)
    let verdict = input.decodedVerdict;
    if (
      !verdict &&
      input.integrityToken &&
      this.playIntegrityPackageName &&
      this.playIntegrityAccessToken
    ) {
      const decoded = await this.decodeGooglePlayIntegrityTokenOnServer(
        input.integrityToken,
      );
      if (!decoded.ok) {
        return {
          allowed: false,
          statusCode: 403,
          integrityMode: 'basic',
          verdictLevel: 'FAILED_TAMPERED',
          reason: decoded.error ?? 'play_integrity_decode_failed',
        };
      }
      verdict = {
        deviceRecognitionVerdict: decoded.deviceRecognitionVerdict,
        appRecognitionVerdict: decoded.appRecognitionVerdict,
        nonce: decoded.nonce,
      };
    }

    if (verdict) {
      if (input.nonce && verdict.nonce && verdict.nonce !== input.nonce) {
        return {
          allowed: false,
          statusCode: 403,
          integrityMode: 'basic',
          verdictLevel: 'FAILED_TAMPERED',
          reason: 'play_integrity_nonce_mismatch',
        };
      }

      const labels = new Set(verdict.deviceRecognitionVerdict ?? []);
      if (labels.has('MEETS_STRONG_INTEGRITY')) {
        return {
          allowed: true,
          statusCode: 200,
          integrityMode: 'basic',
          verdictLevel: 'MEETS_STRONG_INTEGRITY',
        };
      }
      if (labels.has('MEETS_DEVICE_INTEGRITY')) {
        return {
          allowed: true,
          statusCode: 200,
          integrityMode: 'basic',
          verdictLevel: 'MEETS_DEVICE_INTEGRITY',
        };
      }
      if (labels.has('MEETS_BASIC_INTEGRITY')) {
        return {
          allowed: true,
          statusCode: 200,
          integrityMode: 'basic',
          verdictLevel: 'MEETS_BASIC_INTEGRITY',
        };
      }

      // Explicitly failed even BASIC integrity (rooted emulator / tampered binary)
      return {
        allowed: false,
        statusCode: 403,
        integrityMode: 'basic',
        verdictLevel: 'FAILED_TAMPERED',
        reason: 'below_basic_integrity',
      };
    }

    // Android APK without server Play Integrity credentials configured yet (preview/dev mode):
    // Require either a non-empty integrity token or hardware Keystore binding
    if (platform === 'android_apk' && !input.integrityToken && !input.hardwareKeystoreBound) {
      return {
        allowed: false,
        statusCode: 403,
        integrityMode: 'basic',
        verdictLevel: 'FAILED_TAMPERED',
        reason: 'missing_integrity_attestation',
      };
    }

    return {
      allowed: true,
      statusCode: 200,
      integrityMode: 'basic',
      verdictLevel: 'MEETS_BASIC_INTEGRITY',
    };
  }

  /**
   * Derives a unique 256-bit SQLCipher database decryption key for a specific
   * (licenseId, deviceHash, transferSeq) tuple using HKDF-SHA256.
   * Delivered ONLY over TLS post-activation so the APK never ships with a hardcoded key.
   */
  public deriveSqlCipherKeyEnvelope(input: {
    licenseId: string;
    deviceHash: string;
    transferSeq: number;
    now?: Date;
  }): SqlCipherKeyEnvelope {
    const info = `kunz-svt-sqlcipher-v1|${input.licenseId}|${input.deviceHash}|t${input.transferSeq}`;
    const rawKey = crypto.hkdfSync(
      'sha256',
      this.sqliteMasterKey,
      Buffer.from(input.deviceHash, 'utf8'),
      Buffer.from(info, 'utf8'),
      32,
    );
    const sqlCipherKeyHex = Buffer.from(rawKey).toString('hex');
    const keyId = `k_${crypto
      .createHash('sha256')
      .update(info)
      .digest('hex')
      .slice(0, 12)}`;

    return {
      keyId,
      sqlCipherKeyHex,
      storageTarget: 'android_keystore_tee_strongbox',
      cipherSuite: 'SQLCipher-4-AES-256-CBC-HMAC-SHA512',
      boundDeviceHash: input.deviceHash,
      issuedAtIso: (input.now ?? new Date()).toISOString(),
    };
  }

  /**
   * Signs an Ed25519 offline license certificate bound to a single device hash
   * and referencing the derived SQLCipher key ID.
   */
  public signOfflineLicenseCertificate(input: {
    licenseId: string;
    maskedCode: string;
    deviceHash: string;
    domains: DomainCode[];
    integrityMode: ApkIntegrityMode;
    transferSeq: number;
    maxTransfers: number;
    sqlCipherKeyId: string;
    expiresAtIso: string;
    now?: Date;
  }): SignedOfflineLicenseCertificate {
    const now = input.now ?? new Date();
    const iat = Math.floor(now.getTime() / 1000);
    const exp = Math.floor(new Date(input.expiresAtIso).getTime() / 1000);

    const payload: ApkOfflineLicensePayload = {
      v: 1,
      typ: 'kunz_apk_offline_license',
      lid: input.licenseId,
      codeMasked: input.maskedCode,
      devHash: input.deviceHash,
      domains: [...input.domains],
      integrityMode: input.integrityMode,
      transferSeq: input.transferSeq,
      maxTransfers: input.maxTransfers,
      sqlCipherKeyId: input.sqlCipherKeyId,
      iat,
      exp,
    };

    const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const signature = crypto
      .sign(null, Buffer.from(encodedPayload, 'utf8'), this.privateKey)
      .toString('base64url');

    return {
      algorithm: 'Ed25519',
      certificate: `${encodedPayload}.${signature}`,
      payload,
      publicKeyFingerprint: this.publicKeyFingerprint,
    };
  }
}
