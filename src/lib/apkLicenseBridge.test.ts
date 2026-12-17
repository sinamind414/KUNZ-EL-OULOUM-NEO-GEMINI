// src/lib/apkLicenseBridge.test.ts
// Unit tests for Jour 4 security hardening of apkLicenseBridge & apkNetworkUtils:
// 1. Absolute HTTPS URL resolution (zero relative /api/... calls from APK)
// 2. Strict 8–10 s AbortController timeouts with finally clearTimeout & non-blocking offline access
// 3. Beta code security: asymmetric Ed25519 public-key verification (Option B),
//    explicit 2027-01-31T23:59:59Z expiration at open, zero hardcoded secrets/backdoors,
//    and native Android device ID priority

import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  APK_MAX_NETWORK_TIMEOUT_MS,
  APK_MIN_NETWORK_TIMEOUT_MS,
  APK_NETWORK_TIMEOUT_MS,
  ApkLicenseNetworkError,
  BETA_ACCESS_EXPIRES_AT_ISO,
  BETA_ACCESS_EXPIRES_AT_MS,
  activateApkLicenseOnServer,
  activateOfflineSignedLicenseToken,
  clearApkBridgeMemoryState,
  computeOfflineDeviceBindingHash,
  fetchApkSecurityConfig,
  fetchWithApkTimeout,
  getActiveApkLicenseSnapshot,
  isApkLicenseSnapshotValid,
  resolveApkApiUrl,
  resolveApkDeviceId,
  resolveLicenseApiUrl,
  transferApkLicenseOnServer,
  verifyActiveApkLicenseOnOpen,
  verifyOfflineSignedLicenseToken,
} from './apkLicenseBridge';

function signEd25519Token(
  payload: Record<string, unknown>,
  privateKey: crypto.KeyObject,
): string {
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .sign(null, Buffer.from(encodedPayload, 'utf8'), privateKey)
    .toString('base64url');
  return `${encodedPayload}.${signature}`;
}

const originalWindow = (globalThis as unknown as { window?: unknown }).window;

function setMockWindow(mockWin: Record<string, unknown> | undefined): void {
  if (mockWin === undefined) {
    delete (globalThis as unknown as { window?: unknown }).window;
  } else {
    (globalThis as unknown as { window?: unknown }).window = mockWin;
  }
}

beforeEach(() => {
  clearApkBridgeMemoryState();
  setMockWindow(undefined);
});

afterEach(() => {
  clearApkBridgeMemoryState();
  setMockWindow(originalWindow as Record<string, unknown> | undefined);
});

describe('1. Absolute URL resolution & production HTTPS validation', () => {
  it('resolves clean absolute https:// URLs and strips trailing slashes', () => {
    const res = resolveLicenseApiUrl('/api/apk/activate', {
      apiBaseUrl: 'https://api.sinamind.dz///',
      isApkRuntime: true,
      isProduction: true,
    });
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.url, 'https://api.sinamind.dz/api/apk/activate');
      assert.equal(res.isAbsolute, true);
    }

    assert.equal(
      resolveApkApiUrl('api/apk/transfer', {
        apiBaseUrl: 'https://api.sinamind.dz/v1/',
        isApkRuntime: true,
        isProduction: true,
      }),
      'https://api.sinamind.dz/v1/api/apk/transfer',
    );
  });

  it('rejects missing API base URL in APK runtime and never attempts a relative /api/... fetch', async () => {
    let fetchCalls = 0;
    const spyFetch: typeof fetch = async () => {
      fetchCalls += 1;
      return new Response('{}', { status: 200 });
    };

    const resolved = resolveLicenseApiUrl('/api/apk/activate', {
      apiBaseUrl: '',
      isApkRuntime: true,
      isProduction: true,
    });
    assert.equal(resolved.ok, false);
    if (!resolved.ok) {
      assert.equal(resolved.code, 'API_BASE_URL_NOT_CONFIGURED');
    }

    assert.throws(
      () =>
        resolveApkApiUrl('/api/apk/activate', {
          apiBaseUrl: '',
          isApkRuntime: true,
          isProduction: true,
        }),
      (err: unknown) =>
        err instanceof ApkLicenseNetworkError && err.code === 'API_BASE_URL_NOT_CONFIGURED',
    );

    const actRes = await activateApkLicenseOnServer('KUNZ-AAAA-BBBB-CCCC', {
      apiBaseUrl: '',
      isApkRuntime: true,
      isProduction: true,
      nativeAndroidIdOverride: 'android-hw-id-0001',
      fetchImpl: spyFetch,
    });
    assert.equal(actRes.ok, false);
    assert.equal(actRes.code, 'API_BASE_URL_NOT_CONFIGURED');

    const transferRes = await transferApkLicenseOnServer('KUNZ-AAAA-BBBB-CCCC', {
      apiBaseUrl: '',
      isApkRuntime: true,
      isProduction: true,
      nativeAndroidIdOverride: 'android-hw-id-0001',
      fetchImpl: spyFetch,
    });
    assert.equal(transferRes.ok, false);
    assert.equal(transferRes.code, 'API_BASE_URL_NOT_CONFIGURED');

    const cfg = await fetchApkSecurityConfig({
      apiBaseUrl: '',
      isApkRuntime: true,
      isProduction: true,
      nativeAndroidIdOverride: 'android-hw-id-0001',
      fetchImpl: spyFetch,
    });
    assert.equal(cfg, null);
    assert.equal(fetchCalls, 0, 'No relative /api/... request should ever be issued from APK');
  });

  it('rejects non-HTTPS URLs in production and rejects malformed or credentialed URLs', () => {
    const prodHttp = resolveLicenseApiUrl('/api/apk/activate', {
      apiBaseUrl: 'http://api.sinamind.dz',
      isApkRuntime: true,
      isProduction: true,
    });
    assert.equal(prodHttp.ok, false);
    if (!prodHttp.ok) {
      assert.equal(prodHttp.code, 'INSECURE_API_URL');
    }

    const prodLocalHttp = resolveLicenseApiUrl('/api/apk/activate', {
      apiBaseUrl: 'http://localhost:3000',
      isApkRuntime: true,
      isProduction: true,
    });
    assert.equal(prodLocalHttp.ok, false);
    if (!prodLocalHttp.ok) {
      assert.equal(prodLocalHttp.code, 'INSECURE_API_URL');
    }

    // Local emulator loopback HTTP is allowed ONLY in non-production dev mode
    const devLocalHttp = resolveLicenseApiUrl('/api/apk/activate', {
      apiBaseUrl: 'http://10.0.2.2:3000',
      isApkRuntime: true,
      isProduction: false,
    });
    assert.equal(devLocalHttp.ok, true);
    if (devLocalHttp.ok) {
      assert.equal(devLocalHttp.url, 'http://10.0.2.2:3000/api/apk/activate');
    }

    // Protocol-relative injection, javascript:, and embedded credentials are rejected
    const protoRelative = resolveLicenseApiUrl('//evil.example/api', {
      apiBaseUrl: 'https://api.sinamind.dz',
      isApkRuntime: true,
      isProduction: true,
    });
    assert.equal(protoRelative.ok, false);

    const jsScheme = resolveLicenseApiUrl('/api/apk/activate', {
      apiBaseUrl: 'javascript:alert(1)',
      isApkRuntime: true,
      isProduction: true,
    });
    assert.equal(jsScheme.ok, false);

    const withCreds = resolveLicenseApiUrl('/api/apk/activate', {
      apiBaseUrl: 'https://user:pass@api.sinamind.dz',
      isApkRuntime: true,
      isProduction: true,
    });
    assert.equal(withCreds.ok, false);
  });

  it('uses absolute https:// URLs across nonce, activate, AND entitlement validation in Option A flow', async () => {
    const requestedUrls: string[] = [];
    const requestedDeviceIds: string[] = [];

    const mockFetch: typeof fetch = async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      requestedUrls.push(url);
      const headers = (init?.headers ?? {}) as Record<string, string>;
      if (headers['X-Kunz-Device-Id']) {
        requestedDeviceIds.push(headers['X-Kunz-Device-Id']);
      }

      if (url.endsWith('/api/apk/integrity-nonce')) {
        return new Response(JSON.stringify({ ok: true, nonce: 'nonce-123456' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.endsWith('/api/apk/activate')) {
        return new Response(
          JSON.stringify({
            ok: true,
            token: 'entitlement_payload.entitlement_sig',
            license: {
              expiresAtIso: '2027-06-30T23:59:59.000Z',
              transfersUsed: 0,
              maxTransfers: 1,
            },
            offlineCertificate: {
              publicKeyFingerprint: 'ABCD1234EFGH5678',
              certificate: 'cert_payload.cert_sig',
              payload: { integrityMode: 'basic', transferSeq: 0, maxTransfers: 1 },
            },
            sqlCipherEnvelope: {
              keyId: 'k_test_01',
              sqlCipherKeyHex: '0123456789abcdef'.repeat(4),
              boundDeviceHash: 'devhash_01',
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.endsWith('/api/entitlement/validate')) {
        return new Response(
          JSON.stringify({
            valid: true,
            domains: ['d1', 'd2', 'd3'],
            validatedAtIso: '2026-10-15T10:00:00.000Z',
            validationSeal: 'server_seal_12345678',
            license: {
              id: 'lic_option_a_01',
              activatedAtIso: '2026-10-15T10:00:00.000Z',
              expiresAtIso: '2027-06-30T23:59:59.000Z',
              paymentMethod: 'activation_code',
              devicesUsed: 1,
              maxDevices: 1,
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response('Not found', { status: 404 });
    };

    const res = await activateApkLicenseOnServer('KUNZ-1111-2222-3333', {
      apiBaseUrl: 'https://api.sinamind.dz',
      isApkRuntime: true,
      isProduction: true,
      nativeAndroidIdOverride: 'android-native-99887766',
      nowMs: Date.parse('2026-10-15T10:00:00.000Z'),
      fetchImpl: mockFetch,
    });

    assert.equal(res.ok, true);
    assert.deepEqual(requestedUrls, [
      'https://api.sinamind.dz/api/apk/integrity-nonce',
      'https://api.sinamind.dz/api/apk/activate',
      'https://api.sinamind.dz/api/entitlement/validate',
    ]);
    assert.ok(
      requestedUrls.every((u) => u.startsWith('https://api.sinamind.dz/api/')),
      'Every license call must be an absolute https:// URL',
    );
    assert.ok(
      requestedDeviceIds.every((id) => id === 'android-native-99887766'),
      'Native Android device ID must be sent on every license call',
    );
  });
});

describe('2. Strict 8–10 s AbortController timeouts & non-blocking offline license preservation', () => {
  it('configures default APK timeout strictly inside the 8–10 s window (9000 ms)', () => {
    assert.equal(APK_NETWORK_TIMEOUT_MS, 9_000);
    assert.ok(APK_NETWORK_TIMEOUT_MS >= APK_MIN_NETWORK_TIMEOUT_MS);
    assert.ok(APK_NETWORK_TIMEOUT_MS <= APK_MAX_NETWORK_TIMEOUT_MS);
  });

  it('aborts hung requests via AbortController, runs clearTimeout in finally, and returns REQUEST_TIMEOUT', async () => {
    let setCalls = 0;
    let clearCalls = 0;
    let signalWasAborted = false;

    const hangingFetch: typeof fetch = (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          signalWasAborted = true;
          reject(new DOMException('Aborted', 'AbortError'));
        });
      });

    const start = Date.now();
    await assert.rejects(
      () =>
        fetchWithApkTimeout(
          'https://api.sinamind.dz/api/apk/activate',
          { method: 'POST' },
          {
            timeoutMs: 80,
            fetchImpl: hangingFetch,
            setTimeoutImpl: ((fn: (...args: unknown[]) => void, ms?: number) => {
              setCalls += 1;
              return setTimeout(fn, ms);
            }) as unknown as typeof setTimeout,
            clearTimeoutImpl: ((id: ReturnType<typeof setTimeout>) => {
              clearCalls += 1;
              clearTimeout(id);
            }) as unknown as typeof clearTimeout,
          },
        ),
      (err: unknown) =>
        err instanceof ApkLicenseNetworkError &&
        err.code === 'REQUEST_TIMEOUT' &&
        err.timeoutMs === 80,
    );

    const elapsed = Date.now() - start;
    assert.equal(signalWasAborted, true);
    assert.equal(setCalls, 1);
    assert.equal(clearCalls, 1, 'clearTimeout MUST execute inside finally on timeout');
    assert.ok(elapsed < 1000);
  });

  it('clears timeout cleanly in finally on successful response', async () => {
    let clearCalls = 0;
    const fastFetch: typeof fetch = async () =>
      new Response(JSON.stringify({ ok: true }), { status: 200 });

    const res = await fetchWithApkTimeout(
      'https://api.sinamind.dz/api/apk/security-config',
      {},
      {
        timeoutMs: 9_000,
        fetchImpl: fastFetch,
        clearTimeoutImpl: ((id: ReturnType<typeof setTimeout>) => {
          clearCalls += 1;
          clearTimeout(id);
        }) as unknown as typeof clearTimeout,
      },
    );
    assert.equal(res.status, 200);
    assert.equal(clearCalls, 1, 'clearTimeout MUST execute inside finally on success');
  });

  it('preserves an already valid offline license when a subsequent network activation times out or drops', async () => {
    const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519');
    const publicKeyPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();
    const androidId = 'android-offline-valid-007';
    const devHash = await computeOfflineDeviceBindingHash(androidId);
    const nowMs = Date.parse('2026-10-20T12:00:00Z');

    const validOfflineCert = signEd25519Token(
      {
        v: 1,
        typ: 'kunz_apk_offline_license',
        lid: 'lic_offline_77',
        devHash,
        domains: ['d1', 'd2', 'd3'],
        iat: Math.floor(nowMs / 1000),
        exp: Math.floor(Date.parse('2027-06-30T23:59:59Z') / 1000),
      },
      privateKey,
    );

    const offlineActivated = await activateOfflineSignedLicenseToken(validOfflineCert, {
      publicKeyPem,
      nativeAndroidIdOverride: androidId,
      isApkRuntime: true,
      isProduction: true,
      nowMs,
    });
    assert.equal(offlineActivated.ok, true);
    assert.ok(getActiveApkLicenseSnapshot(nowMs));

    // Now simulate a hung server during a network call -> must timeout cleanly AND preserve offline access
    const hangingFetch: typeof fetch = (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('Aborted', 'AbortError'));
        });
      });

    const timeoutRes = await activateApkLicenseOnServer('KUNZ-9999-8888-7777', {
      apiBaseUrl: 'https://api.sinamind.dz',
      isApkRuntime: true,
      isProduction: true,
      nativeAndroidIdOverride: androidId,
      timeoutMs: 60,
      nowMs,
      fetchImpl: hangingFetch,
    });

    assert.equal(timeoutRes.ok, false);
    assert.equal(timeoutRes.code, 'REQUEST_TIMEOUT');
    assert.equal(timeoutRes.offlineAccessPreserved, true);
    assert.ok(timeoutRes.error && timeoutRes.error.length > 10);

    // The already valid offline license snapshot MUST remain intact & accessible!
    const snapshotAfterTimeout = getActiveApkLicenseSnapshot(nowMs);
    assert.ok(snapshotAfterTimeout);
    assert.equal(snapshotAfterTimeout?.activationMode, 'offline_token_option_b');

    // Same guarantee on offline network drop (TypeError: Failed to fetch)
    const offlineFetch: typeof fetch = async () => {
      throw new TypeError('Failed to fetch');
    };
    const netDropRes = await transferApkLicenseOnServer('KUNZ-9999-8888-7777', {
      apiBaseUrl: 'https://api.sinamind.dz',
      isApkRuntime: true,
      isProduction: true,
      nativeAndroidIdOverride: androidId,
      timeoutMs: 100,
      nowMs,
      fetchImpl: offlineFetch,
    });
    assert.equal(netDropRes.ok, false);
    assert.equal(netDropRes.code, 'NETWORK_ERROR');
    assert.equal(netDropRes.offlineAccessPreserved, true);
    assert.ok(getActiveApkLicenseSnapshot(nowMs));
  });
});

describe('3. Beta license security, explicit 2027-01-31 expiration, Ed25519 public-key verification & native Android ID', () => {
  it('verifies a signed Ed25519 beta token before 2027-01-31T23:59:59Z and rejects it after expiration at open', async () => {
    const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519');
    const publicKeyPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();
    const androidId = 'android-beta-student-42';
    const devHash = await computeOfflineDeviceBindingHash(androidId);

    // Even if a beta payload attempts to set exp in 2030, client strictly caps at 2027-01-31T23:59:59Z
    const betaCert = signEd25519Token(
      {
        v: 1,
        typ: 'kunz_apk_beta_license',
        lid: 'beta_cohort_01',
        tier: 'beta',
        isBeta: true,
        devHash,
        domains: ['d1', 'd2', 'd3'],
        iat: Math.floor(Date.parse('2026-10-01T00:00:00Z') / 1000),
        exp: Math.floor(Date.parse('2030-01-01T00:00:00Z') / 1000),
      },
      privateKey,
    );

    const beforeExpiryMs = Date.parse('2027-01-31T23:59:58Z');
    const validCheck = await verifyOfflineSignedLicenseToken({
      certificate: betaCert,
      publicKeyPem,
      deviceId: androidId,
      nowMs: beforeExpiryMs,
    });
    assert.equal(validCheck.valid, true);
    assert.equal(validCheck.isBeta, true);
    assert.equal(Date.parse(validCheck.expiresAtIso!), BETA_ACCESS_EXPIRES_AT_MS);
    assert.equal(BETA_ACCESS_EXPIRES_AT_ISO, '2027-01-31T23:59:59Z');

    // Activate Option B beta token before deadline
    const act = await activateOfflineSignedLicenseToken(betaCert, {
      publicKeyPem,
      nativeAndroidIdOverride: androidId,
      isApkRuntime: true,
      isProduction: true,
      nowMs: beforeExpiryMs,
    });
    assert.equal(act.ok, true);
    assert.equal(act.isBeta, true);
    assert.equal(isApkLicenseSnapshotValid(act.apkSnapshot, beforeExpiryMs), true);

    // At 2027-02-01T00:00:00Z (1 second past beta expiration): MUST expire cleanly at open
    const afterExpiryMs = Date.parse('2027-02-01T00:00:00Z');
    assert.equal(isApkLicenseSnapshotValid(act.apkSnapshot, afterExpiryMs), false);
    assert.equal(getActiveApkLicenseSnapshot(afterExpiryMs), null);

    const openCheck = await verifyActiveApkLicenseOnOpen({
      publicKeyPem,
      nativeAndroidIdOverride: androidId,
      isApkRuntime: true,
      isProduction: true,
      nowMs: afterExpiryMs,
    });
    assert.equal(openCheck.valid, false);
    assert.equal(openCheck.code, 'BETA_LICENSE_EXPIRED');
    assert.equal(openCheck.apkSnapshot, null);
  });

  it('PATCH beta-rc2 Lot 1: pure-JS Ed25519 fallback when SubtleCrypto throws NotSupportedError (old WebView)', async () => {
    const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519');
    const publicKeyPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();
    const androidId = 'android-legacy-webview-7';
    const devHash = await computeOfflineDeviceBindingHash(androidId);
    const nowMs = Date.parse('2026-12-01T10:00:00Z');

    const cert = signEd25519Token(
      {
        v: 1,
        typ: 'kunz_apk_beta_license',
        lid: 'beta_legacy_webview',
        isBeta: true,
        devHash,
        domains: ['d1', 'd2', 'd3'],
        iat: Math.floor(nowMs / 1000),
        exp: Math.floor(BETA_ACCESS_EXPIRES_AT_MS / 1000),
      },
      privateKey,
    );

    const realSubtle = globalThis.crypto.subtle;
    const notSupported = () => {
      throw new DOMException('Ed25519 is not supported in this WebView', 'NotSupportedError');
    };
    const brokenSubtle = {
      digest: (algorithm: string, data: BufferSource) => realSubtle.digest(algorithm, data),
      importKey: async () => notSupported(),
      verify: async () => notSupported(),
    } as unknown as SubtleCrypto;

    // Valid token must pass via the pure-JS fallback.
    const fallbackRes = await verifyOfflineSignedLicenseToken({
      certificate: cert,
      publicKeyPem,
      deviceId: androidId,
      nowMs,
      subtleOverride: brokenSubtle,
    });
    assert.equal(fallbackRes.valid, true);
    assert.equal(fallbackRes.isBeta, true);

    // Forged signature through the fallback stays OFFLINE_SIGNATURE_INVALID.
    const [payloadPart] = cert.split('.');
    const forgedRes = await verifyOfflineSignedLicenseToken({
      certificate: `${payloadPart}.${Buffer.alloc(64, 7).toString('base64url')}`,
      publicKeyPem,
      deviceId: androidId,
      nowMs,
      subtleOverride: brokenSubtle,
    });
    assert.equal(forgedRes.valid, false);
    assert.equal(forgedRes.code, 'OFFLINE_SIGNATURE_INVALID');

    // Malformed (short) signature through the fallback stays OFFLINE_SIGNATURE_INVALID.
    const shortRes = await verifyOfflineSignedLicenseToken({
      certificate: `${payloadPart}.${Buffer.alloc(10, 3).toString('base64url')}`,
      publicKeyPem,
      deviceId: androidId,
      nowMs,
      subtleOverride: brokenSubtle,
    });
    assert.equal(shortRes.valid, false);
    assert.equal(shortRes.code, 'OFFLINE_SIGNATURE_INVALID');

    // Broken SPKI through the fallback is CRYPTO_UNSUPPORTED, not a signature failure.
    const badPemRes = await verifyOfflineSignedLicenseToken({
      certificate: cert,
      publicKeyPem: '-----BEGIN PUBLIC KEY-----\nAAAA\n-----END PUBLIC KEY-----',
      deviceId: androidId,
      nowMs,
      subtleOverride: brokenSubtle,
    });
    assert.equal(badPemRes.valid, false);
    assert.equal(badPemRes.code, 'CRYPTO_UNSUPPORTED');
  });

  it('rejects forged signatures, tampered payloads, wrong device IDs, missing exp, and private keys in client verifier', async () => {
    const keyPairA = crypto.generateKeyPairSync('ed25519');
    const keyPairB = crypto.generateKeyPairSync('ed25519');
    const pubPemA = keyPairA.publicKey.export({ type: 'spki', format: 'pem' }).toString();
    const privPemA = keyPairA.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
    const pubPemB = keyPairB.publicKey.export({ type: 'spki', format: 'pem' }).toString();

    const androidId = 'android-device-real-001';
    const devHash = await computeOfflineDeviceBindingHash(androidId);
    const nowMs = Date.parse('2026-11-10T10:00:00Z');

    const validCert = signEd25519Token(
      {
        v: 1,
        typ: 'kunz_apk_beta_license',
        lid: 'beta_002',
        isBeta: true,
        devHash,
        domains: ['d1', 'd2', 'd3'],
        iat: Math.floor(nowMs / 1000),
        exp: Math.floor(BETA_ACCESS_EXPIRES_AT_MS / 1000),
      },
      keyPairA.privateKey,
    );

    // Wrong public key -> signature invalid
    const wrongKeyRes = await verifyOfflineSignedLicenseToken({
      certificate: validCert,
      publicKeyPem: pubPemB,
      deviceId: androidId,
      nowMs,
    });
    assert.equal(wrongKeyRes.valid, false);
    assert.equal(wrongKeyRes.code, 'OFFLINE_SIGNATURE_INVALID');

    // Tampered payload -> signature invalid
    const [origPayload, origSig] = validCert.split('.');
    const tamperedPayload = Buffer.from(
      JSON.stringify({
        v: 1,
        typ: 'kunz_apk_offline_license',
        lid: 'lic_hacked',
        devHash,
        domains: ['d1', 'd2', 'd3'],
        iat: Math.floor(nowMs / 1000),
        exp: Math.floor(Date.parse('2099-12-31T23:59:59Z') / 1000),
      }),
      'utf8',
    ).toString('base64url');
    assert.notEqual(origPayload, tamperedPayload);
    const tamperedRes = await verifyOfflineSignedLicenseToken({
      certificate: `${tamperedPayload}.${origSig}`,
      publicKeyPem: pubPemA,
      deviceId: androidId,
      nowMs,
    });
    assert.equal(tamperedRes.valid, false);
    assert.equal(tamperedRes.code, 'OFFLINE_SIGNATURE_INVALID');

    // Wrong device ID -> device binding mismatch
    const wrongDeviceRes = await verifyOfflineSignedLicenseToken({
      certificate: validCert,
      publicKeyPem: pubPemA,
      deviceId: 'android-stolen-phone-999',
      nowMs,
    });
    assert.equal(wrongDeviceRes.valid, false);
    assert.equal(wrongDeviceRes.code, 'OFFLINE_DEVICE_MISMATCH');

    // Missing expiration claim (permanent token attempt) -> rejected
    const noExpCert = signEd25519Token(
      {
        v: 1,
        typ: 'kunz_apk_beta_license',
        lid: 'beta_perm',
        isBeta: true,
        devHash,
        domains: ['d1', 'd2', 'd3'],
        iat: Math.floor(nowMs / 1000),
      },
      keyPairA.privateKey,
    );
    const noExpRes = await verifyOfflineSignedLicenseToken({
      certificate: noExpCert,
      publicKeyPem: pubPemA,
      deviceId: androidId,
      nowMs,
    });
    assert.equal(noExpRes.valid, false);
    assert.equal(noExpRes.code, 'OFFLINE_TOKEN_MALFORMED');

    // Private key PEM passed to client verifier -> rejected defensively
    const privateKeyRejected = await verifyOfflineSignedLicenseToken({
      certificate: validCert,
      publicKeyPem: privPemA,
      deviceId: androidId,
      nowMs,
    });
    assert.equal(privateKeyRejected.valid, false);
    assert.equal(privateKeyRejected.code, 'OFFLINE_PUBLIC_KEY_MISSING');
  });

  it('prioritizes native Android device ID and restricts fallback strictly to web/dev environments', () => {
    setMockWindow({
      KunzAndroidSecurity: {
        getAndroidDeviceId: () => 'android-secure-id-abcdef12',
      },
    });
    const nativeRes = resolveApkDeviceId({ isApkRuntime: true, isProduction: true });
    assert.equal(nativeRes.ok, true);
    assert.equal(nativeRes.deviceId, 'android-secure-id-abcdef12');
    assert.equal(nativeRes.source, 'native_android_id');

    // In production APK without native Android ID -> fail cleanly, do NOT silently use web storage
    setMockWindow({
      KunzAndroidSecurity: {},
    });
    const missingNativeProd = resolveApkDeviceId({ isApkRuntime: true, isProduction: true });
    assert.equal(missingNativeProd.ok, false);
    assert.equal(missingNativeProd.code, 'NATIVE_ANDROID_ID_UNAVAILABLE');

    // In web/dev environment -> explicit fallback allowed and clearly tagged
    setMockWindow(undefined);
    const webFallback = resolveApkDeviceId({
      isApkRuntime: false,
      isProduction: false,
      webFallbackDeviceId: 'web-browser-anchor-1234',
    });
    assert.equal(webFallback.ok, true);
    assert.equal(webFallback.deviceId, 'web-browser-anchor-1234');
    assert.equal(webFallback.source, 'web_dev_fallback');
  });

  it('contains zero hardcoded private keys, secrets, or permanent beta backdoors in client license modules', () => {
    const filesToAudit = [
      path.resolve('src/lib/apkLicenseBridge.ts'),
      path.resolve('src/lib/apkNetworkUtils.ts'),
    ];
    for (const filePath of filesToAudit) {
      const content = fs.readFileSync(filePath, 'utf8');
      assert.equal(
        /-----BEGIN (?:ENCRYPTED |EC |RSA )?PRIVATE KEY-----/.test(content),
        false,
        `No private key PEM allowed in ${filePath}`,
      );
      assert.equal(
        /KUNZ-BETA-[A-Z0-9-]+/i.test(content),
        false,
        `No hardcoded plaintext beta code allowed in ${filePath}`,
      );
    }
  });
});
