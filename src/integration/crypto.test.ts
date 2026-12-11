// src/integration/crypto.test.ts
// End-to-end integration tests for the Web Crypto API AES-256-GCM encryption layer:
// 1. Automatic AES-256-GCM localStorage encryption & async hydration across app stores
//    (methodoEngine, curriculumEngine, historiqueChat, sessionManager) with zero plaintext leakage.
// 2. Transparent migration of legacy `kunz_enc_v1:` and legacy JSON entries to `kunz_gcm_v2:`.
// 3. Semantic security (unique IVs), AAD cross-key swap rejection, bit-flip tamper scrubbing,
//    and zero raw key/secret persistence in browser storage.
// 4. Full logout flow (`performSecureLogout` / `revokeServerSession`) immediately wiping all
//    non-extractable in-memory AES-GCM keys, legacy subkeys, custom secrets, and session vault data.
// 5. Race-condition safety: in-flight async AES-GCM writes abort cleanly on logout without
//    re-deriving keys or writing stale ciphertext.
// 6. Cross-session cryptographic isolation after logout + fresh session login.

import { afterEach, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  AES_GCM_ENVELOPE_PREFIX,
  SESSION_VAULT_KEY_PREFIX,
  decryptWithAesGcm,
  getActiveEncryptionKeyStatus,
  isAesGcmEnvelope,
  readAesGcmStorage,
  registerKeyWipeListener,
  wipeAllEncryptionKeys,
  writeAesGcmStorage,
  type StorageLike,
} from '../lib/webCryptoVault';
import {
  encryptLocalPayload,
  getStorageTamperEventsCount,
  hasCustomStorageSecret,
  readEncryptedStorage,
  readEncryptedStorageAsync,
  resetStorageTamperEventsCount,
  setCustomStorageSecret,
  writeEncryptedStorageAsync,
} from '../lib/secureLocalStorage';
import {
  hasInMemoryAdminToken,
  hasInMemoryEntitlementToken,
  hasInMemoryStudentSessionToken,
  initServerSession,
  performSecureLogout,
} from '../lib/entitlementClient';
import {
  createInitialUserState,
  loadUserStateAsync,
  recordDayCompletion,
  saveUserState,
} from '../lib/methodoEngine';
import {
  createInitialCurriculumProgress,
  loadCurriculumProgressAsync,
  saveCurriculumProgress,
  toggleLessonMastered,
} from '../lib/curriculumEngine';
import {
  chargerHistoriqueAsync,
  persisterHistorique,
  type MessageHistorique,
} from '../utils/historiqueChat';
import {
  getDefaultSession,
  loadSessionAsync,
  saveSession,
} from '../utils/sessionManager';

const METHODO_KEY = 'meftah_genz_dz_v2';
const CURRICULUM_KEY = 'kunz_genz_curriculum_v1';
const CHAT_KEY = 'capitaine_chat_history_v1';
const TUTOR_SESSION_KEY = 'smart_tutor_session';

interface MemoryBrowserStorage extends StorageLike {
  readonly map: Map<string, string>;
  clear: () => void;
  dump: () => Record<string, string>;
}

function createMemoryBrowserStorage(
  initial: Record<string, string> = {},
): MemoryBrowserStorage {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    map,
    get length() {
      return map.size;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
    removeItem(key: string) {
      map.delete(key);
    },
    clear() {
      map.clear();
    },
    dump() {
      return Object.fromEntries(map.entries());
    },
  };
}

async function waitForCondition(
  predicate: () => boolean,
  timeoutMs = 3_000,
  stepMs = 15,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (predicate()) return;
    await new Promise((resolve) => setTimeout(resolve, stepMs));
  }
  assert.fail(`Timed out after ${timeoutMs}ms waiting for async AES-GCM condition`);
}

let originalWindowDescriptor: PropertyDescriptor | undefined;
let originalFetchDescriptor: PropertyDescriptor | undefined;
let localStorageMock: MemoryBrowserStorage;
let sessionStorageMock: MemoryBrowserStorage;

function installBrowserCryptoSandbox() {
  localStorageMock = createMemoryBrowserStorage();
  sessionStorageMock = createMemoryBrowserStorage();

  originalWindowDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'window');
  originalFetchDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'fetch');

  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    writable: true,
    value: {
      localStorage: localStorageMock,
      sessionStorage: sessionStorageMock,
      crypto: globalThis.crypto,
      location: { origin: 'http://localhost:3000', href: 'http://localhost:3000/' },
      navigator: {
        userAgent: 'KunzCryptoIntegrationRunner/2.0',
        language: 'ar-DZ',
        hardwareConcurrency: 8,
      },
      screen: { width: 1440, height: 900, colorDepth: 24 },
    },
  });

  wipeAllEncryptionKeys({ purgeSessionVaultKeys: true, storage: localStorageMock });
  resetStorageTamperEventsCount();
}

function teardownBrowserCryptoSandbox() {
  wipeAllEncryptionKeys({ purgeSessionVaultKeys: true, storage: localStorageMock });
  resetStorageTamperEventsCount();

  if (originalWindowDescriptor) {
    Object.defineProperty(globalThis, 'window', originalWindowDescriptor);
  } else {
    delete (globalThis as { window?: unknown }).window;
  }

  if (originalFetchDescriptor) {
    Object.defineProperty(globalThis, 'fetch', originalFetchDescriptor);
  } else {
    delete (globalThis as { fetch?: unknown }).fetch;
  }
}

describe('Integration: AES-256-GCM Encryption Layer & Logout Key Erasure', () => {
  beforeEach(() => {
    installBrowserCryptoSandbox();
  });

  afterEach(() => {
    teardownBrowserCryptoSandbox();
  });

  it('encrypts sensitive app stores with Web Crypto AES-256-GCM and hydrates them cleanly on reload without false tamper alerts', async () => {
    // 1. Persist sensitive student progress, curriculum, tutor chat, and diagnostic session
    let methodo = createInitialUserState('2026-04-20');
    methodo = recordDayCompletion(methodo, 1, 0.95, '2026-04-20', undefined, 165);
    saveUserState(methodo);

    let curriculum = createInitialCurriculumProgress();
    curriculum = toggleLessonMastered(curriculum, 'u1');
    curriculum = toggleLessonMastered(curriculum, 'u2');
    saveCurriculumProgress(curriculum);

    const chatMessages: MessageHistorique[] = [
      {
        id: 'msg-1',
        sender: 'user',
        text: 'اشرح لي آلية الاستنساخ والترجمة في تركيب البروتين',
        timestamp: '19:40',
        pinned: true,
      },
      {
        id: 'msg-2',
        sender: 'ai',
        text: 'تتم عملية الاستنساخ داخل النواة بإنزيم ARN بوليميراز لتشكيل ARNm.',
        timestamp: '19:41',
      },
    ];
    persisterHistorique(chatMessages);

    const tutorSession = {
      ...getDefaultSession(),
      activeDomainId: 1,
      activeUnitId: 1,
      mode: 'lesson' as const,
      mistakes: ['u1_translation_codons'],
    };
    saveSession(tutorSession);

    // 2. Wait for automatic browser AES-256-GCM upgrade queue to commit all 4 stores
    const sensitiveKeys = [METHODO_KEY, CURRICULUM_KEY, CHAT_KEY, TUTOR_SESSION_KEY];
    await waitForCondition(() =>
      sensitiveKeys.every((k) => isAesGcmEnvelope(localStorageMock.getItem(k))),
    );

    // 3. Verify opaque AES-GCM envelopes and zero plaintext leakage in localStorage
    const storageDump = JSON.stringify(localStorageMock.dump());
    for (const key of sensitiveKeys) {
      const raw = localStorageMock.getItem(key);
      assert.ok(raw && raw.startsWith(AES_GCM_ENVELOPE_PREFIX), `${key} must use kunz_gcm_v2:`);
    }
    assert.equal(storageDump.includes('radar_scores'), false);
    assert.equal(storageDump.includes('completed_lessons'), false);
    assert.equal(storageDump.includes('الاستنساخ'), false);
    assert.equal(storageDump.includes('u1_translation_codons'), false);

    // 4. Synchronous readEncryptedStorage must return 'async_required' and NEVER delete or flag tamper
    const syncCheck = readEncryptedStorage(METHODO_KEY);
    assert.equal(syncCheck.ok, false);
    if (!syncCheck.ok) {
      assert.equal(syncCheck.reason, 'async_required');
    }
    assert.equal(getStorageTamperEventsCount(), 0);
    assert.ok(isAesGcmEnvelope(localStorageMock.getItem(METHODO_KEY)));

    // 5. Async reload hydration decrypts every store accurately
    const hydratedMethodo = await loadUserStateAsync();
    const hydratedCurriculum = await loadCurriculumProgressAsync();
    const hydratedChat = await chargerHistoriqueAsync();
    const hydratedSession = await loadSessionAsync();

    assert.equal(hydratedMethodo.found, true);
    assert.deepEqual(hydratedMethodo.state.completed_days, [1]);
    assert.equal(hydratedMethodo.state.current_day, 2);
    assert.equal(hydratedMethodo.state.streak_days, 1);

    assert.equal(hydratedCurriculum.found, true);
    assert.deepEqual(hydratedCurriculum.progress.completed_lessons, ['u1', 'u2']);

    assert.equal(hydratedChat.length, 2);
    assert.equal(hydratedChat[0].pinned, true);
    assert.ok(hydratedChat[0].text.includes('الاستنساخ'));

    assert.equal(hydratedSession.activeDomainId, 1);
    assert.deepEqual(hydratedSession.mistakes, ['u1_translation_codons']);
    assert.equal(getStorageTamperEventsCount(), 0);
  });

  it('transparently migrates legacy kunz_enc_v1 envelopes and legacy plaintext JSON records to AES-256-GCM', async () => {
    // 1. Seed a legacy v1 encrypted record
    const legacyPayload = { current_day: 7, streak_days: 5 };
    const legacyV1Envelope = encryptLocalPayload(
      METHODO_KEY,
      JSON.stringify(legacyPayload),
    );
    assert.ok(legacyV1Envelope.startsWith('kunz_enc_v1:'));
    localStorageMock.setItem(METHODO_KEY, legacyV1Envelope);

    // 2. Seed a legacy plaintext JSON chat history
    const legacyChat: MessageHistorique[] = [
      { id: 'old-1', sender: 'user', text: 'ما هو دور الإنزيم؟', timestamp: '10:00' },
    ];
    localStorageMock.setItem(CHAT_KEY, JSON.stringify(legacyChat));

    // 3. Async readers decrypt/parse legacy formats AND transparently upgrade storage to AES-256-GCM
    const migratedMethodo = await readEncryptedStorageAsync<typeof legacyPayload>(METHODO_KEY);
    assert.equal(migratedMethodo.ok, true);
    if (migratedMethodo.ok) {
      assert.deepEqual(migratedMethodo.data, legacyPayload);
    }

    const migratedChat = await chargerHistoriqueAsync();
    assert.equal(migratedChat.length, 1);
    assert.equal(migratedChat[0].text, 'ما هو دور الإنزيم؟');

    await waitForCondition(
      () =>
        isAesGcmEnvelope(localStorageMock.getItem(METHODO_KEY)) &&
        isAesGcmEnvelope(localStorageMock.getItem(CHAT_KEY)),
    );

    assert.equal(localStorageMock.getItem(CHAT_KEY)?.includes('الإنزيم'), false);
  });

  it('enforces unique IVs, rejects cross-key AAD swaps and GCM tag tampering, and never persists raw keys', async () => {
    setCustomStorageSecret('SecretVaultPass#2026');

    const payloadA = { secretScore: 98, studentTag: 'bac-alpha' };
    const payloadB = { masteredUnits: ['u1', 'u3'] };

    // Write same payload twice -> unique 96-bit IVs must produce distinct ciphertexts
    assert.equal(await writeEncryptedStorageAsync(METHODO_KEY, payloadA), true);
    const firstCipher = localStorageMock.getItem(METHODO_KEY)!;

    assert.equal(await writeEncryptedStorageAsync(METHODO_KEY, payloadA), true);
    const secondCipher = localStorageMock.getItem(METHODO_KEY)!;

    assert.ok(isAesGcmEnvelope(firstCipher));
    assert.ok(isAesGcmEnvelope(secondCipher));
    assert.notEqual(firstCipher, secondCipher);

    assert.equal(await writeEncryptedStorageAsync(CURRICULUM_KEY, payloadB), true);
    const curriculumCipher = localStorageMock.getItem(CURRICULUM_KEY)!;

    // Verify zero raw keys, JWK fragments, or custom secret exist in browser storage
    const fullDump = `${JSON.stringify(localStorageMock.dump())}|${JSON.stringify(sessionStorageMock.dump())}`;
    assert.equal(fullDump.includes('SecretVaultPass'), false);
    assert.equal(fullDump.includes('"kty"'), false);
    assert.equal(fullDump.includes('"oct"'), false);

    // Attack 1: Cross-key ciphertext swap (AAD binding must block it and scrub entry)
    localStorageMock.setItem(METHODO_KEY, curriculumCipher);
    const swapResult = await readEncryptedStorageAsync(METHODO_KEY);
    assert.equal(swapResult.ok, false);
    if (!swapResult.ok) {
      assert.equal(swapResult.reason, 'tampered');
    }
    assert.equal(localStorageMock.getItem(METHODO_KEY), null);
    assert.equal(getStorageTamperEventsCount(), 1);

    // Attack 2: Flip a single bit in the 128-bit GCM authentication tag
    const body = Buffer.from(
      curriculumCipher.slice(AES_GCM_ENVELOPE_PREFIX.length),
      'base64',
    );
    body[body.length - 1] ^= 0x80;
    localStorageMock.setItem(
      CURRICULUM_KEY,
      `${AES_GCM_ENVELOPE_PREFIX}${body.toString('base64')}`,
    );

    const bitFlipResult = await readEncryptedStorageAsync(CURRICULUM_KEY);
    assert.equal(bitFlipResult.ok, false);
    if (!bitFlipResult.ok) {
      assert.equal(bitFlipResult.reason, 'tampered');
    }
    assert.equal(localStorageMock.getItem(CURRICULUM_KEY), null);
    assert.equal(getStorageTamperEventsCount(), 2);
  });

  it('wipes all in-memory AES-GCM keys, session tokens, custom secrets, and session vault entries immediately on logout', async () => {
    const fetchCalls: Array<{ url: string; authHeader: string | null }> = [];
    Object.defineProperty(globalThis, 'fetch', {
      configurable: true,
      writable: true,
      value: async (input: string | URL, init?: RequestInit) => {
        const url = String(input);
        const headers = (init?.headers ?? {}) as Record<string, string>;
        fetchCalls.push({ url, authHeader: headers.Authorization ?? null });

        if (url === '/api/session/init') {
          return new Response(
            JSON.stringify({
              ok: true,
              token: 'signed-session-token-xyz-999',
              sessionId: 'sess_integration_01',
              expiresAtIso: '2026-12-31T23:59:59.000Z',
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        if (url === '/api/session/revoke') {
          return new Response(JSON.stringify({ ok: true }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        return new Response(JSON.stringify({ ok: false }), { status: 404 });
      },
    });

    // 1. Establish active authenticated session + custom vault secret + active device & session AES-GCM keys
    const initRes = await initServerSession();
    assert.equal(initRes.ok, true);
    assert.equal(hasInMemoryStudentSessionToken(), true);

    setCustomStorageSecret('StudentSessionSecret!99');
    assert.equal(hasCustomStorageSecret(), true);

    localStorageMock.setItem('kunz_bac_svt_theme', 'dark');
    // Simulate an unsafe leftover payment artifact to confirm logout scrubs it too
    localStorageMock.setItem('kunz_payment_card_draft', '4532123456789012');

    const deviceWriteOk = await writeAesGcmStorage(
      METHODO_KEY,
      { current_day: 12, streak_days: 4 },
      { mode: 'device', storage: localStorageMock },
    );
    assert.equal(deviceWriteOk, true);

    const sessionVaultKey = `${SESSION_VAULT_KEY_PREFIX}private_exam_notes`;
    const sessionSecretPayload = {
      examDraft: 'إجابة تجريبية خاصة بالجلسة النشطة',
      privateMarker: 'ephemeral-token-4421',
    };
    const sessionWriteOk = await writeAesGcmStorage(sessionVaultKey, sessionSecretPayload, {
      mode: 'session',
      storage: localStorageMock,
    });
    assert.equal(sessionWriteOk, true);

    // Verify active non-extractable keys in RAM before logout
    const statusBefore = getActiveEncryptionKeyStatus();
    assert.equal(statusBefore.webCryptoSupported, true);
    assert.equal(statusBefore.algorithm, 'AES-256-GCM');
    assert.equal(statusBefore.extractableKeys, false);
    assert.equal(statusBefore.hasSessionKey, true);
    assert.equal(statusBefore.hasCustomSecret, true);
    assert.ok(
      statusBefore.cachedKeyCount >= 2,
      `Expected at least 2 cached keys (device + session), got ${statusBefore.cachedKeyCount}`,
    );

    const beforeLogoutRead = await readAesGcmStorage<typeof sessionSecretPayload>(
      sessionVaultKey,
      { storage: localStorageMock },
    );
    assert.equal(beforeLogoutRead.ok, true);
    if (beforeLogoutRead.ok) {
      assert.deepEqual(beforeLogoutRead.data, sessionSecretPayload);
    }

    // Snapshot ciphertext before logout to test cryptographic unrecoverability after key erasure
    const capturedSessionCiphertext = localStorageMock.getItem(sessionVaultKey)!;
    assert.ok(isAesGcmEnvelope(capturedSessionCiphertext));

    // Register a listener to verify sibling key-erasure hooks fire on logout
    let wipeListenerInvoked = 0;
    const unregister = registerKeyWipeListener(() => {
      wipeListenerInvoked += 1;
    });

    try {
      // 2. TRIGGER LOGOUT via production logout orchestrator
      const logoutResult = await performSecureLogout();

      assert.equal(logoutResult.ok, true);
      assert.ok(logoutResult.keyWipe.wipedKeyCount >= 2);
      assert.ok(logoutResult.keyWipe.purgedStorageKeys.includes(sessionVaultKey));
      assert.ok(logoutResult.keyWipe.purgedStorageKeys.includes('kunz_payment_card_draft'));
      assert.equal(wipeListenerInvoked, 1);

      // 3. Verify server session revocation request carried the Bearer token
      const revokeCall = fetchCalls.find((c) => c.url === '/api/session/revoke');
      assert.ok(revokeCall, 'Logout must revoke the server session token');
      assert.equal(revokeCall.authHeader, 'Bearer signed-session-token-xyz-999');

      // 4. Verify ALL in-memory tokens, secrets, and encryption keys are IMMEDIATELY zeroed/erased
      assert.equal(hasInMemoryStudentSessionToken(), false);
      assert.equal(hasInMemoryEntitlementToken(), false);
      assert.equal(hasInMemoryAdminToken(), false);
      assert.equal(hasCustomStorageSecret(), false);

      const statusAfter = getActiveEncryptionKeyStatus();
      assert.equal(statusAfter.cachedKeyCount, 0);
      assert.equal(statusAfter.hasSessionKey, false);
      assert.equal(statusAfter.hasCustomSecret, false);
      assert.ok(statusAfter.keyEpoch > statusBefore.keyEpoch);
      assert.ok(statusAfter.lastWipedAtIso);

      // 5. Session vault key and unsafe payment draft are purged, while benign UI prefs survive
      assert.equal(localStorageMock.getItem(sessionVaultKey), null);
      assert.equal(localStorageMock.getItem('kunz_payment_card_draft'), null);
      assert.equal(localStorageMock.getItem('kunz_bac_svt_theme'), 'dark');

      // 6. Previously captured session ciphertext is now permanently undecryptable
      const decryptAfterLogout = await decryptWithAesGcm(
        sessionVaultKey,
        capturedSessionCiphertext,
      );
      assert.equal(decryptAfterLogout.ok, false);
      if (!decryptAfterLogout.ok) {
        assert.equal(decryptAfterLogout.reason, 'key_wiped');
      }
    } finally {
      unregister();
    }
  });

  it('aborts in-flight async AES-GCM writes cleanly if logout wipes keys mid-encryption', async () => {
    let releaseEncrypt!: () => void;
    let encryptStarted!: () => void;
    const startedPromise = new Promise<void>((resolve) => {
      encryptStarted = resolve;
    });
    const gatePromise = new Promise<void>((resolve) => {
      releaseEncrypt = resolve;
    });

    const realSubtle = globalThis.crypto.subtle;
    const controlledSubtle = new Proxy(realSubtle, {
      get(target, prop, receiver) {
        if (prop === 'encrypt') {
          return async (...args: Parameters<SubtleCrypto['encrypt']>) => {
            encryptStarted();
            await gatePromise;
            return target.encrypt(...args);
          };
        }
        const value = Reflect.get(target, prop, receiver);
        return typeof value === 'function' ? value.bind(target) : value;
      },
    });

    const targetKey = `${SESSION_VAULT_KEY_PREFIX}inflight_race`;

    // Start async write that pauses inside subtle.encrypt
    const inflightWritePromise = writeAesGcmStorage(
      targetKey,
      { sensitive: 'must-not-commit-after-logout' },
      { mode: 'session', storage: localStorageMock, subtle: controlledSubtle },
    );

    // Wait until subtle.encrypt is actively executing
    await startedPromise;

    // Trigger logout while encryption is in-flight
    const logoutOutcome = await performSecureLogout();
    assert.equal(logoutOutcome.ok, true);

    // Release paused encryption promise
    releaseEncrypt();
    const writeCommitted = await inflightWritePromise;

    // In-flight write must abort without committing to storage or resurrecting keys
    assert.equal(writeCommitted, false);
    assert.equal(localStorageMock.getItem(targetKey), null);

    const status = getActiveEncryptionKeyStatus();
    assert.equal(status.cachedKeyCount, 0);
    assert.equal(status.hasSessionKey, false);
  });

  it('isolates ephemeral session keys across logins so a new session cannot decrypt prior-session ciphertext', async () => {
    const keyName = `${SESSION_VAULT_KEY_PREFIX}cross_session_check`;

    // Session 1: encrypt data and snapshot ciphertext
    const session1Ok = await writeAesGcmStorage(
      keyName,
      { user: 'student_1', score: 18 },
      { mode: 'session', storage: localStorageMock },
    );
    assert.equal(session1Ok, true);
    const session1Ciphertext = localStorageMock.getItem(keyName)!;
    assert.ok(isAesGcmEnvelope(session1Ciphertext));

    // Logout wipes Session 1's ephemeral key
    await performSecureLogout();
    assert.equal(getActiveEncryptionKeyStatus().hasSessionKey, false);

    // Session 2: new write generates a brand-new random non-extractable 256-bit AES-GCM key
    const session2Ok = await writeAesGcmStorage(
      keyName,
      { user: 'student_2', score: 15 },
      { mode: 'session', storage: localStorageMock },
    );
    assert.equal(session2Ok, true);
    assert.equal(getActiveEncryptionKeyStatus().hasSessionKey, true);

    // Session 2's own data decrypts normally
    const session2Read = await readAesGcmStorage<{ user: string; score: number }>(
      keyName,
      { storage: localStorageMock },
    );
    assert.equal(session2Read.ok, true);
    if (session2Read.ok) {
      assert.deepEqual(session2Read.data, { user: 'student_2', score: 15 });
    }

    // Session 1's ciphertext MUST fail GCM authentication under Session 2's fresh key
    const crossSessionDecrypt = await decryptWithAesGcm(keyName, session1Ciphertext);
    assert.equal(crossSessionDecrypt.ok, false);
    if (!crossSessionDecrypt.ok) {
      assert.equal(crossSessionDecrypt.reason, 'auth_failed');
    }
  });
});
