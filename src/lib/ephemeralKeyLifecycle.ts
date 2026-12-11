// src/lib/ephemeralKeyLifecycle.ts
// Ephemeral in-memory encryption key lifecycle & zeroization controller.
//
// Security goals:
//   1. Never leave AES-256-GCM CryptoKey handles or transient plaintext/download buffers
//      resident in JS heap longer than needed.
//   2. Purge encryption keys from RAM + native Android Keystore session cache immediately
//      after a download session finishes (with reference counting for concurrent downloads).
//   3. Purge encryption keys synchronously on app close / unload / backgrounding / freeze /
//      Capacitor appStateChange(isActive: false) / provider unmount.
//   4. Prevent async race conditions via a monotonic epoch counter so a late-resolving
//      key acquisition can NEVER re-populate RAM after a purge occurred.

import type { ActiveLessonCryptoKeyState } from './keystoreCryptoLayer.ts';

export type KeyMemoryPurgeReason =
  | 'app_closing'
  | 'app_hidden_background'
  | 'provider_unmount'
  | 'download_session_ended'
  | 'crypto_operation_completed'
  | 'entitlement_revoked'
  | 'manual_purge';

export interface KeyMemoryAuditSnapshot {
  hasKeyInMemory: boolean;
  activeDownloadSessionIds: string[];
  trackedBufferCount: number;
  purgeCount: number;
  lastPurgeReason: KeyMemoryPurgeReason | null;
  lastPurgedAtIso: string | null;
  epoch: number;
}

/**
 * Overwrites every byte of a `Uint8Array` or `ArrayBuffer` with zeros in-place
 * to reduce sensitive plaintext/key residue in memory before garbage collection.
 */
export function zeroizeSensitiveBytes(
  buffer: Uint8Array | ArrayBuffer | null | undefined,
): void {
  if (!buffer) return;
  try {
    if (buffer instanceof Uint8Array) {
      buffer.fill(0);
    } else if (buffer instanceof ArrayBuffer) {
      new Uint8Array(buffer).fill(0);
    }
  } catch {
    // Detached ArrayBuffer — already unusable and reclaimed
  }
}

export interface EphemeralKeyGuardCallbacks {
  onStateCleared?: (snapshot: KeyMemoryAuditSnapshot) => void;
  onClearNativeKeystore?: () => Promise<void> | void;
  onClearValidationCache?: () => void;
}

export class EphemeralKeyMemoryGuard<
  THandle extends { cryptoKey: CryptoKey; state: ActiveLessonCryptoKeyState },
> {
  private keyHandle: THandle | null = null;
  private trackedBuffers = new Set<Uint8Array>();
  private activeDownloadSessions = new Set<string>();
  private epoch = 0;
  private purgeCount = 0;
  private lastPurgeReason: KeyMemoryPurgeReason | null = null;
  private lastPurgedAtIso: string | null = null;
  private readonly callbacks: EphemeralKeyGuardCallbacks;

  constructor(callbacks: EphemeralKeyGuardCallbacks = {}) {
    this.callbacks = callbacks;
  }

  getEpoch(): number {
    return this.epoch;
  }

  getKeyHandle(): THandle | null {
    return this.keyHandle;
  }

  hasActiveDownloadSessions(): boolean {
    return this.activeDownloadSessions.size > 0;
  }

  /**
   * Stores a freshly acquired key handle ONLY if no memory purge occurred while
   * the async acquisition was in flight (`expectedEpoch === this.epoch`).
   */
  storeKeyHandle(handle: THandle, expectedEpoch: number): boolean {
    if (expectedEpoch !== this.epoch) {
      return false;
    }
    this.keyHandle = handle;
    return true;
  }

  /**
   * Tracks a sensitive transient byte buffer (e.g. downloaded plaintext payload)
   * so that an abrupt app-close purge immediately zeroes it in-place.
   */
  trackTransientBuffer(bytes: Uint8Array | null | undefined): void {
    if (!bytes || bytes.byteLength === 0) return;
    this.trackedBuffers.add(bytes);
  }

  /**
   * Immediately zeroizes a transient byte buffer and stops tracking it.
   */
  releaseTransientBuffer(bytes: Uint8Array | null | undefined): void {
    if (!bytes) return;
    zeroizeSensitiveBytes(bytes);
    this.trackedBuffers.delete(bytes);
  }

  /**
   * Marks the start of a chunked download session. Returns the current purge epoch.
   */
  beginDownloadSession(sessionId: string): number {
    this.activeDownloadSessions.add(sessionId);
    return this.epoch;
  }

  /**
   * Marks the end of a download session. Once the last concurrent download session
   * finishes, immediately wipes all encryption keys and transient buffers from memory.
   */
  async endDownloadSession(sessionId: string): Promise<boolean> {
    this.activeDownloadSessions.delete(sessionId);
    if (this.activeDownloadSessions.size === 0) {
      await this.purge('download_session_ended', {
        clearValidationCache: false,
      });
      return true;
    }
    return false;
  }

  /**
   * Synchronously drops all JS key references and zeroizes tracked buffers,
   * increments the epoch to reject any in-flight key loads, clears RAM receipt
   * caches when requested, and triggers native Android Keystore session cleanup.
   */
  async purge(
    reason: KeyMemoryPurgeReason,
    options?: { clearValidationCache?: boolean },
  ): Promise<KeyMemoryAuditSnapshot> {
    // 1. Synchronous wipe first (critical for pagehide/beforeunload)
    this.epoch += 1;
    this.keyHandle = null;

    for (const buf of this.trackedBuffers) {
      zeroizeSensitiveBytes(buf);
    }
    this.trackedBuffers.clear();

    if (
      reason === 'app_closing' ||
      reason === 'app_hidden_background' ||
      reason === 'provider_unmount' ||
      reason === 'entitlement_revoked'
    ) {
      this.activeDownloadSessions.clear();
    }

    const shouldClearValidationCache =
      options?.clearValidationCache ??
      reason !== 'download_session_ended';

    if (shouldClearValidationCache) {
      try {
        this.callbacks.onClearValidationCache?.();
      } catch {
        // Never block key wipe on secondary cache clear errors
      }
    }

    this.purgeCount += 1;
    this.lastPurgeReason = reason;
    this.lastPurgedAtIso = new Date().toISOString();

    const snapshot = this.getSnapshot();
    try {
      this.callbacks.onStateCleared?.(snapshot);
    } catch {
      // Ignore UI callback exceptions during teardown
    }

    // 2. Best-effort native Android Keystore session key wipe
    if (this.callbacks.onClearNativeKeystore) {
      try {
        await this.callbacks.onClearNativeKeystore();
      } catch {
        // JS heap references are already cleared
      }
    }

    return snapshot;
  }

  getSnapshot(): KeyMemoryAuditSnapshot {
    return {
      hasKeyInMemory: this.keyHandle !== null,
      activeDownloadSessionIds: Array.from(this.activeDownloadSessions),
      trackedBufferCount: this.trackedBuffers.size,
      purgeCount: this.purgeCount,
      lastPurgeReason: this.lastPurgeReason,
      lastPurgedAtIso: this.lastPurgedAtIso,
      epoch: this.epoch,
    };
  }
}

/* ============================================================================
 * APP CLOSE / BACKGROUND / CAPACITOR LIFECYCLE LISTENER ATTACHMENT
 * ========================================================================== */

export interface EventTargetLike {
  addEventListener(type: string, listener: () => void): void;
  removeEventListener(type: string, listener: () => void): void;
}

export interface DocumentLifecycleLike extends EventTargetLike {
  visibilityState?: string;
}

export interface CapacitorPluginListenerHandle {
  remove: () => Promise<void> | void;
}

export interface CapacitorAppPluginLike {
  addListener?: (
    eventName: 'appStateChange' | 'pause',
    listenerFunc: (state: { isActive?: boolean }) => void,
  ) => Promise<CapacitorPluginListenerHandle> | CapacitorPluginListenerHandle;
}

/**
 * Attaches browser, Page Lifecycle (`freeze`, `visibilitychange`, `pagehide`,
 * `beforeunload`, `unload`), and Capacitor native Android `App` lifecycle listeners
 * to wipe encryption keys from volatile memory immediately when the app closes
 * or enters the background.
 */
export function attachAppLifecycleKeyPurgeListeners(params: {
  targetWindow?: EventTargetLike | null;
  targetDocument?: DocumentLifecycleLike | null;
  capacitorAppPlugin?: CapacitorAppPluginLike | null;
  onPurge: (reason: KeyMemoryPurgeReason) => void;
}): () => void {
  const win =
    params.targetWindow !== undefined
      ? params.targetWindow
      : typeof window !== 'undefined'
        ? (window as unknown as EventTargetLike)
        : null;
  const doc =
    params.targetDocument !== undefined
      ? params.targetDocument
      : typeof document !== 'undefined'
        ? (document as unknown as DocumentLifecycleLike)
        : null;

  const capApp: CapacitorAppPluginLike | null =
    params.capacitorAppPlugin !== undefined
      ? params.capacitorAppPlugin
      : typeof window !== 'undefined'
        ? ((
            window as unknown as {
              Capacitor?: { Plugins?: { App?: CapacitorAppPluginLike } };
            }
          ).Capacitor?.Plugins?.App ?? null)
        : null;

  const handleAppClose = () => {
    params.onPurge('app_closing');
  };

  const handleVisibilityChange = () => {
    if (doc?.visibilityState === 'hidden') {
      params.onPurge('app_hidden_background');
    }
  };

  const handleFreeze = () => {
    params.onPurge('app_hidden_background');
  };

  if (win) {
    win.addEventListener('pagehide', handleAppClose);
    win.addEventListener('beforeunload', handleAppClose);
    win.addEventListener('unload', handleAppClose);
  }

  if (doc) {
    doc.addEventListener('visibilitychange', handleVisibilityChange);
    doc.addEventListener('freeze', handleFreeze);
  }

  const nativeHandles: CapacitorPluginListenerHandle[] = [];
  let disposed = false;

  if (capApp?.addListener) {
    const registerNative = (
      eventName: 'appStateChange' | 'pause',
      cb: (state: { isActive?: boolean }) => void,
    ) => {
      try {
        const res = capApp.addListener?.(eventName, cb);
        if (!res) return;
        Promise.resolve(res)
          .then((handle) => {
            if (disposed) {
              void handle?.remove?.();
            } else if (handle) {
              nativeHandles.push(handle);
            }
          })
          .catch(() => {
            // Ignore optional plugin errors
          });
      } catch {
        // Ignore optional plugin errors
      }
    };

    registerNative('appStateChange', (state) => {
      if (state && state.isActive === false) {
        params.onPurge('app_hidden_background');
      }
    });
    registerNative('pause', () => {
      params.onPurge('app_hidden_background');
    });
  }

  return () => {
    disposed = true;
    if (win) {
      win.removeEventListener('pagehide', handleAppClose);
      win.removeEventListener('beforeunload', handleAppClose);
      win.removeEventListener('unload', handleAppClose);
    }
    if (doc) {
      doc.removeEventListener('visibilitychange', handleVisibilityChange);
      doc.removeEventListener('freeze', handleFreeze);
    }
    for (const handle of nativeHandles) {
      try {
        void handle.remove();
      } catch {
        // Ignore teardown errors
      }
    }
    nativeHandles.length = 0;
  };
}
