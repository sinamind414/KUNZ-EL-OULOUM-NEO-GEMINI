// src/lib/ephemeralKeyLifecycle.test.ts
// Unit tests for in-memory encryption key purging on app close, backgrounding,
// download session completion, concurrent download sessions, and async race safety.

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EphemeralKeyMemoryGuard,
  attachAppLifecycleKeyPurgeListeners,
  zeroizeSensitiveBytes,
  type CapacitorAppPluginLike,
  type DocumentLifecycleLike,
  type EventTargetLike,
  type KeyMemoryPurgeReason,
} from './ephemeralKeyLifecycle';
import {
  acquireLessonEncryptionKey,
  type ImportedLessonKeyHandle,
} from './keystoreCryptoLayer';

async function createTestKeyHandle(deviceId = 'test-device-01'): Promise<ImportedLessonKeyHandle> {
  return acquireLessonEncryptionKey({
    entitlementId: 'lic-test-2027',
    validationSeal: 'seal-xyz',
    deviceId,
    isSubscriptionActive: true,
    keystorePluginOverride: null,
  });
}

function createMockEventTarget(): EventTargetLike & {
  emit: (type: string) => void;
  listenerCount: (type: string) => number;
} {
  const listeners = new Map<string, Set<() => void>>();
  return {
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(fn);
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn);
    },
    emit(type) {
      for (const fn of listeners.get(type) ?? []) fn();
    },
    listenerCount(type) {
      return listeners.get(type)?.size ?? 0;
    },
  };
}

test('zeroizeSensitiveBytes overwrites Uint8Array and ArrayBuffer with zeros in-place', () => {
  const bytes = new Uint8Array([0xde, 0xad, 0xbe, 0xef, 0x42]);
  zeroizeSensitiveBytes(bytes);
  assert.deepEqual(Array.from(bytes), [0, 0, 0, 0, 0]);

  const rawBuf = new ArrayBuffer(4);
  new Uint8Array(rawBuf).set([1, 2, 3, 4]);
  zeroizeSensitiveBytes(rawBuf);
  assert.deepEqual(Array.from(new Uint8Array(rawBuf)), [0, 0, 0, 0]);
});

test('EphemeralKeyMemoryGuard purges encryption keys and tracked buffers immediately after download session finishes', async () => {
  let nativeClearCalls = 0;
  let uiClearedCount = 0;

  const guard = new EphemeralKeyMemoryGuard<ImportedLessonKeyHandle>({
    onClearNativeKeystore: async () => {
      nativeClearCalls += 1;
    },
    onStateCleared: () => {
      uiClearedCount += 1;
    },
  });

  const handle = await createTestKeyHandle();
  const epoch = guard.beginDownloadSession('lesson-pack-d1-immunity');
  assert.equal(guard.storeKeyHandle(handle, epoch), true);

  const transientPlaintext = new TextEncoder().encode('{"secret":"svt-lesson-payload"}');
  guard.trackTransientBuffer(transientPlaintext);

  assert.equal(guard.getKeyHandle(), handle);
  assert.equal(guard.getSnapshot().hasKeyInMemory, true);

  // Ending the download session immediately wipes RAM key handle + transient buffer + native keystore
  const purged = await guard.endDownloadSession('lesson-pack-d1-immunity');
  assert.equal(purged, true);
  assert.equal(guard.getKeyHandle(), null);
  assert.equal(guard.getSnapshot().hasKeyInMemory, false);
  assert.equal(guard.getSnapshot().lastPurgeReason, 'download_session_ended');
  assert.equal(nativeClearCalls, 1);
  assert.equal(uiClearedCount, 1);
  assert.ok(
    transientPlaintext.every((b) => b === 0),
    'Tracked transient plaintext buffer must be zeroized in-place',
  );
});

test('EphemeralKeyMemoryGuard waits until all concurrent download sessions finish before purging RAM keys', async () => {
  let nativeClearCalls = 0;
  const guard = new EphemeralKeyMemoryGuard<ImportedLessonKeyHandle>({
    onClearNativeKeystore: () => {
      nativeClearCalls += 1;
    },
  });

  const handle = await createTestKeyHandle();
  const epoch = guard.beginDownloadSession('pack-1');
  guard.beginDownloadSession('pack-2');
  assert.equal(guard.storeKeyHandle(handle, epoch), true);

  // Finishing first download while second is active does NOT drop the key yet
  const purgedFirst = await guard.endDownloadSession('pack-1');
  assert.equal(purgedFirst, false);
  assert.equal(guard.getKeyHandle(), handle);
  assert.equal(nativeClearCalls, 0);

  // Finishing the last active download immediately purges the key from RAM
  const purgedSecond = await guard.endDownloadSession('pack-2');
  assert.equal(purgedSecond, true);
  assert.equal(guard.getKeyHandle(), null);
  assert.equal(nativeClearCalls, 1);
});

test('epoch guard prevents late-resolving key acquisition from repopulating RAM after app-close purge', async () => {
  let validationCacheClears = 0;
  const guard = new EphemeralKeyMemoryGuard<ImportedLessonKeyHandle>({
    onClearValidationCache: () => {
      validationCacheClears += 1;
    },
  });

  const capturedEpoch = guard.getEpoch();
  const pendingKeyPromise = createTestKeyHandle();

  // App closes before key acquisition completes
  await guard.purge('app_closing');
  assert.equal(validationCacheClears, 1);

  const staleHandle = await pendingKeyPromise;
  const stored = guard.storeKeyHandle(staleHandle, capturedEpoch);
  assert.equal(stored, false, 'Stale key acquired before purge must be rejected');
  assert.equal(guard.getKeyHandle(), null);
});

test('attachAppLifecycleKeyPurgeListeners fires purge on pagehide, beforeunload, visibilitychange(hidden), freeze, and Capacitor background', async () => {
  const mockWindow = createMockEventTarget();
  const mockDocBase = createMockEventTarget();
  const mockDoc: DocumentLifecycleLike & {
    emit: (type: string) => void;
    listenerCount: (type: string) => number;
  } = {
    ...mockDocBase,
    visibilityState: 'visible',
  };

  const capHolder: {
    onAppStateChange: ((state: { isActive?: boolean }) => void) | null;
  } = { onAppStateChange: null };
  let capRemoved = 0;
  const mockCapApp: CapacitorAppPluginLike = {
    addListener(eventName, cb) {
      if (eventName === 'appStateChange') capHolder.onAppStateChange = cb;
      return {
        remove() {
          capRemoved += 1;
        },
      };
    },
  };

  const observedReasons: KeyMemoryPurgeReason[] = [];
  const detach = attachAppLifecycleKeyPurgeListeners({
    targetWindow: mockWindow,
    targetDocument: mockDoc,
    capacitorAppPlugin: mockCapApp,
    onPurge: (reason) => observedReasons.push(reason),
  });

  // Visible state change should NOT purge
  mockDoc.visibilityState = 'visible';
  mockDoc.emit('visibilitychange');
  assert.equal(observedReasons.length, 0);

  // Hidden state -> purge
  mockDoc.visibilityState = 'hidden';
  mockDoc.emit('visibilitychange');
  assert.equal(observedReasons.at(-1), 'app_hidden_background');

  // Freeze -> purge
  mockDoc.emit('freeze');
  assert.equal(observedReasons.at(-1), 'app_hidden_background');

  // Pagehide / beforeunload -> app_closing
  mockWindow.emit('pagehide');
  assert.equal(observedReasons.at(-1), 'app_closing');
  mockWindow.emit('beforeunload');
  assert.equal(observedReasons.at(-1), 'app_closing');

  // Capacitor native appStateChange -> background
  assert.ok(capHolder.onAppStateChange);
  capHolder.onAppStateChange({ isActive: true });
  assert.equal(observedReasons.length, 4);
  capHolder.onAppStateChange({ isActive: false });
  assert.equal(observedReasons.at(-1), 'app_hidden_background');

  // Wait microtask for Promise.resolve(res) listener registration, then detach cleanly
  await Promise.resolve();
  detach();
  assert.equal(mockWindow.listenerCount('pagehide'), 0);
  assert.equal(mockWindow.listenerCount('beforeunload'), 0);
  assert.equal(mockDoc.listenerCount('visibilitychange'), 0);
  assert.ok(capRemoved >= 1);
});
