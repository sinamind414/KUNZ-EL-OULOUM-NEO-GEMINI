// src/context/AppSessionContext.tsx
// React Context API centralizing cross-cutting application state without
// prop-drilling:
//   1. Floating Captain notifications
//   2. Annual Subscription & SecurityGuardian enforcement + Settings/Unlock modal
//   3. Chunked HTTP `Range` Downloader (`fetch` + `Range: bytes=start-end` -> 206 Partial Content)
//      with resumable IndexedDB persistence for BOTH:
//        - Premium Lesson Packs (`u4..u11` + consolidated Layer 1 core pack)
//        - Modular Methodology Units (< 1 MB each)
//   4. Device-bound Web Crypto (`crypto.subtle` AES-256-GCM) local encryption tied to
//      Android Keystore via Capacitor bridge (HKDF-SHA256 + device-bound AAD) so offline
//      lesson files cannot be decrypted outside the licensed device.

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  useSubscriptionGuard,
  type SettingsModalState,
} from '../hooks/useSubscriptionGuard';
import { markReminderShown } from '../lib/inactivityReminder';
import type { FloatingBubblePayload } from '../hooks/useNotificationsAndReminders';
import type { SubscriptionState } from '../lib/subscriptionEngine';
import type { DomainId, ProgramChapterId } from '../data/nationalProgramData';
import {
  isPremiumCoreChapter,
  type Layer1PremiumChapterEntry,
  type Layer1PremiumCorePack,
} from '../lib/threeLayerContent';
import {
  getClientDeviceId,
  getInMemoryEntitlementToken,
} from '../lib/entitlementClient';
import { resolveLicenseApiUrl } from '../lib/apkNetworkUtils';
import {
  DEFAULT_RANGE_CHUNK_BYTES,
  METHODOLOGY_UNIT_DESCRIPTORS,
  getMethodologyUnitDescriptor,
  isValidMethodologyUnitId,
  type MethodologyUnitId,
  type MethodologyUnitPayload,
} from '../lib/methodologyPackEngine';
import {
  PREMIUM_LESSON_CHUNK_BYTES,
  PREMIUM_LESSON_PACK_DESCRIPTORS,
  findPremiumPackForChapter,
  getPremiumLessonPackDescriptor,
  isValidPremiumLessonPackId,
  type PremiumLessonPackId,
  type PremiumLessonPackPayload,
} from '../lib/premiumLessonPackEngine';
import { executeChunkedRangeFetch } from '../lib/chunkedRangeDownloader';
import {
  INTERACTIVE_NETWORK_TIMEOUT_MS,
  fetchWithInteractiveTimeout,
} from '../lib/clickLatencyBudget';
import {
  ANDROID_KEYSTORE_LESSON_ALIAS,
  acquireLessonEncryptionKey,
  clearAllEncryptedSessionVaultData,
  computeSha256Hex,
  deleteEncryptedLessonEnvelope,
  deletePartialRangeBuffer,
  encryptLessonPayloadWithSubtle,
  listEncryptedLessonEnvelopes,
  listPartialRangeBuffers,
  readEncryptedLessonEnvelope,
  readPartialRangeBuffer,
  resolveCapacitorKeystorePlugin,
  saveEncryptedLessonEnvelope,
  savePartialRangeBuffer,
  type ActiveLessonCryptoKeyState,
  type EncryptedLessonEnvelope,
  type ImportedLessonKeyHandle,
  type KeystoreKeySource,
} from '../lib/keystoreCryptoLayer';
import {
  clampChunkSizeUnder1MB,
  clearAllResumableUnitCheckpoints,
  clearServerLicenseValidationCache,
  decryptBlobAfterServerValidation,
  deleteResumableUnitCheckpoint,
  readResumableUnitCheckpoint,
  saveResumableUnitCheckpoint,
  type DecryptLicensedBlobResult,
  type ResumableUnitCheckpoint,
} from '../lib/licensedBlobCrypto';
import {
  EphemeralKeyMemoryGuard,
  attachAppLifecycleKeyPurgeListeners,
  type KeyMemoryAuditSnapshot,
  type KeyMemoryPurgeReason,
} from '../lib/ephemeralKeyLifecycle';

export type ResumablePackSyncStatus =
  | 'idle'
  | 'downloading'
  | 'paused'
  | 'verifying'
  | 'encrypting'
  | 'encrypted_offline'
  | 'error';

export type MethodologyUnitSyncStatus = ResumablePackSyncStatus;

export interface MethodologyUnitSyncRecord {
  id: MethodologyUnitId;
  order: number;
  titleAr: string;
  subtitleAr: string;
  isFreeTier: boolean;
  itemCount: number;
  endpoint: string;
  rawBytes: number;
  gzipBytes: number;
  sha256Hex: string | null;
  recommendedChunkBytes: number;
  status: MethodologyUnitSyncStatus;
  receivedBytes: number;
  totalBytes: number;
  percent: number;
  resumedFromBytes: number;
  chunksCompleted: number;
  isEncryptedLocally: boolean;
  keySource: ActiveLessonCryptoKeyState['source'] | null;
  deviceFingerprint: string | null;
  encryptedAtIso: string | null;
  errorAr: string | null;
}

export interface PremiumLessonPackSyncRecord {
  id: PremiumLessonPackId;
  order: number;
  domainId: DomainId;
  codeAr: string;
  titleAr: string;
  subtitleAr: string;
  chapterIds: ProgramChapterId[];
  chapterCount: number;
  endpoint: string;
  rawBytes: number;
  gzipBytes: number;
  sha256Hex: string | null;
  recommendedChunkBytes: number;
  status: ResumablePackSyncStatus;
  receivedBytes: number;
  totalBytes: number;
  percent: number;
  resumedFromBytes: number;
  chunksCompleted: number;
  isEncryptedLocally: boolean;
  keySource: ActiveLessonCryptoKeyState['source'] | null;
  deviceFingerprint: string | null;
  encryptedAtIso: string | null;
  errorAr: string | null;
}

export interface FullPremiumCoreSyncRecord {
  resourceId: 'premium_core_full_pack';
  endpoint: '/api/packs/premium-core';
  rawBytes: number;
  gzipBytes: number;
  sha256Hex: string | null;
  chapterCount: number;
  status: ResumablePackSyncStatus;
  receivedBytes: number;
  totalBytes: number;
  percent: number;
  resumedFromBytes: number;
  chunksCompleted: number;
  isEncryptedLocally: boolean;
  keySource: ActiveLessonCryptoKeyState['source'] | null;
  deviceFingerprint: string | null;
  encryptedAtIso: string | null;
  errorAr: string | null;
}

export interface ServerMethodologyManifestUnit {
  id: MethodologyUnitId;
  order: number;
  titleAr: string;
  subtitleAr: string;
  isFreeTier: boolean;
  itemCount: number;
  rawBytes: number;
  gzipBytes: number;
  sha256Hex: string;
  supportsRangeResume: boolean;
  recommendedChunkBytes: number;
  endpoint: string;
}

export interface ServerPremiumLessonManifestPack {
  id: PremiumLessonPackId;
  order: number;
  domainId: DomainId;
  codeAr: string;
  titleAr: string;
  subtitleAr: string;
  chapterIds: ProgramChapterId[];
  chapterCount: number;
  rawBytes: number;
  gzipBytes: number;
  sha256Hex: string;
  supportsRangeResume: boolean;
  recommendedChunkBytes: number;
  endpoint: string;
}

export interface MethodologyResumableSyncApi {
  units: MethodologyUnitSyncRecord[];
  loadingManifest: boolean;
  keystoreState: ActiveLessonCryptoKeyState;
  refreshManifestAndVault: () => Promise<void>;
  syncKeystoreKeyAfterActivation: () => Promise<ActiveLessonCryptoKeyState>;
  downloadMethodologyUnit: (
    unitId: MethodologyUnitId,
  ) => Promise<{ ok: boolean; error?: string }>;
  pauseMethodologyUnitDownload: (unitId: MethodologyUnitId) => void;
  deleteMethodologyUnit: (unitId: MethodologyUnitId) => Promise<void>;
  readDecryptedMethodologyUnit: <T = MethodologyUnitPayload>(
    unitId: MethodologyUnitId,
  ) => Promise<{ ok: true; payload: T } | { ok: false; error: string }>;
  encryptAndStoreLessonOffline: (
    lessonId: string,
    payload: unknown,
  ) => Promise<{ ok: true; envelope: EncryptedLessonEnvelope } | { ok: false; error: string }>;
  readEncryptedLessonOffline: <T = unknown>(
    lessonId: string,
  ) => Promise<{ ok: true; data: T } | { ok: false; error: string }>;
  wipeEncryptedLessonVault: () => Promise<void>;
}

export interface PremiumLessonsChunkedSyncApi {
  packs: PremiumLessonPackSyncRecord[];
  fullCorePack: FullPremiumCoreSyncRecord;
  loadingManifest: boolean;
  keystoreState: ActiveLessonCryptoKeyState;
  refreshManifestAndVault: () => Promise<void>;
  downloadPremiumLessonPack: (
    packId: PremiumLessonPackId,
  ) => Promise<{ ok: boolean; error?: string }>;
  pausePremiumLessonPackDownload: (packId: PremiumLessonPackId) => void;
  deletePremiumLessonPack: (packId: PremiumLessonPackId) => Promise<void>;
  readDecryptedPremiumLessonPack: (
    packId: PremiumLessonPackId,
  ) => Promise<{ ok: true; payload: PremiumLessonPackPayload } | { ok: false; error: string }>;
  downloadFullPremiumCorePack: () => Promise<{ ok: boolean; error?: string }>;
  pauseFullPremiumCorePackDownload: () => void;
  deleteFullPremiumCorePack: () => Promise<void>;
  readDecryptedPremiumChapter: (
    chapterId: ProgramChapterId,
  ) => Promise<{ ok: true; chapter: Layer1PremiumChapterEntry } | { ok: false; error: string }>;
  wipeEncryptedLessonVault: () => Promise<void>;
}

export type ContentUnitId =
  | PremiumLessonPackId
  | MethodologyUnitId
  | ProgramChapterId
  | 'premium-core';

export interface DownloadPremiumPackOptions {
  chunkSizeBytes?: number;
  decryptAfterDownload?: boolean;
  forceServerValidation?: boolean;
}

export type DownloadPremiumPackResult =
  | {
      ok: true;
      packId: PremiumLessonPackId | 'premium-core';
      resourceId: string;
      chunkSizeBytes: number;
      decryptedBlob?: Blob;
      validatedByServer?: boolean;
      keySource?: KeystoreKeySource;
    }
  | {
      ok: false;
      packId: PremiumLessonPackId | 'premium-core';
      error: string;
    };

export interface LoadContentUnitOptions {
  chunkSizeBytes?: number;
  forceRefresh?: boolean;
  forceServerValidation?: boolean;
}

export type LoadContentUnitResult<T = unknown> =
  | {
      ok: true;
      unitId: ContentUnitId;
      resourceId: string;
      data: T;
      blob: Blob;
      fromCache: boolean;
      chunkSizeBytes: number;
      validatedByServer: boolean;
      keySource: KeystoreKeySource;
      hardwareBacked: boolean;
    }
  | {
      ok: false;
      unitId: ContentUnitId;
      error: string;
    };

export interface AppSessionContextValue {
  floatingBubble: FloatingBubblePayload | null;
  showFloatingBubble: (bubble: FloatingBubblePayload | null) => void;
  dismissFloatingBubble: () => void;
  subscription: ReturnType<typeof useSubscriptionGuard>;
  settingsModal: SettingsModalState;
  registerOnEntitlementDropped: (
    handler: (resetState: SubscriptionState) => void,
  ) => void;
  methodologySync: MethodologyResumableSyncApi;
  premiumLessonsSync: PremiumLessonsChunkedSyncApi;
  downloadPremiumPack: (
    packId?: PremiumLessonPackId | 'premium-core',
    options?: DownloadPremiumPackOptions,
  ) => Promise<DownloadPremiumPackResult>;
  decryptPremiumPackBlob: (
    resourceId: string,
    options?: {
      requiresServerValidation?: boolean;
      targetDomainId?: DomainId;
      forceServerValidation?: boolean;
    },
  ) => Promise<DecryptLicensedBlobResult>;
  loadContentUnit: <T = unknown>(
    unitId: ContentUnitId,
    options?: LoadContentUnitOptions,
  ) => Promise<LoadContentUnitResult<T>>;
  getContentUnitCheckpoint: (unitId: string) => ResumableUnitCheckpoint | null;
  purgeEncryptionKeysFromMemory: (
    reason?: KeyMemoryPurgeReason,
  ) => Promise<KeyMemoryAuditSnapshot>;
  getKeyMemoryAudit: () => KeyMemoryAuditSnapshot;
}

const FULL_CORE_RESOURCE_ID = 'premium_core_full_pack' as const;

const INITIAL_KEYSTORE_STATE: ActiveLessonCryptoKeyState = {
  ready: false,
  source: 'locked',
  keyId: null,
  keystoreAlias: ANDROID_KEYSTORE_LESSON_ALIAS,
  deviceFingerprint: null,
  hardwareBacked: false,
  algorithm: 'AES-256-GCM',
  extractable: false,
  activatedAtIso: null,
};

function createInitialUnitRecords(): MethodologyUnitSyncRecord[] {
  return METHODOLOGY_UNIT_DESCRIPTORS.map((desc) => ({
    id: desc.id,
    order: desc.order,
    titleAr: desc.titleAr,
    subtitleAr: desc.subtitleAr,
    isFreeTier: desc.isFreeTier,
    itemCount: desc.itemCount,
    endpoint: desc.endpoint,
    rawBytes: 0,
    gzipBytes: 0,
    sha256Hex: null,
    recommendedChunkBytes: DEFAULT_RANGE_CHUNK_BYTES,
    status: 'idle',
    receivedBytes: 0,
    totalBytes: 0,
    percent: 0,
    resumedFromBytes: 0,
    chunksCompleted: 0,
    isEncryptedLocally: false,
    keySource: null,
    deviceFingerprint: null,
    encryptedAtIso: null,
    errorAr: null,
  }));
}

function createInitialPremiumLessonPacks(): PremiumLessonPackSyncRecord[] {
  return PREMIUM_LESSON_PACK_DESCRIPTORS.map((desc) => ({
    id: desc.id,
    order: desc.order,
    domainId: desc.domainId,
    codeAr: desc.codeAr,
    titleAr: desc.titleAr,
    subtitleAr: desc.subtitleAr,
    chapterIds: [...desc.chapterIds],
    chapterCount: desc.chapterIds.length,
    endpoint: desc.endpoint,
    rawBytes: 0,
    gzipBytes: 0,
    sha256Hex: null,
    recommendedChunkBytes: PREMIUM_LESSON_CHUNK_BYTES,
    status: 'idle',
    receivedBytes: 0,
    totalBytes: 0,
    percent: 0,
    resumedFromBytes: 0,
    chunksCompleted: 0,
    isEncryptedLocally: false,
    keySource: null,
    deviceFingerprint: null,
    encryptedAtIso: null,
    errorAr: null,
  }));
}

function createInitialFullCorePack(): FullPremiumCoreSyncRecord {
  return {
    resourceId: FULL_CORE_RESOURCE_ID,
    endpoint: '/api/packs/premium-core',
    rawBytes: 0,
    gzipBytes: 0,
    sha256Hex: null,
    chapterCount: 8,
    status: 'idle',
    receivedBytes: 0,
    totalBytes: 0,
    percent: 0,
    resumedFromBytes: 0,
    chunksCompleted: 0,
    isEncryptedLocally: false,
    keySource: null,
    deviceFingerprint: null,
    encryptedAtIso: null,
    errorAr: null,
  };
}

const AppSessionContext = createContext<AppSessionContextValue | null>(null);

export function AppSessionProvider({ children }: { children: ReactNode }) {
  const [floatingBubble, setFloatingBubble] =
    useState<FloatingBubblePayload | null>(null);

  const onEntitlementDroppedRef = useRef<
    ((resetState: SubscriptionState) => void) | null
  >(null);

  const [keystoreState, setKeystoreState] =
    useState<ActiveLessonCryptoKeyState>(INITIAL_KEYSTORE_STATE);

  // Ephemeral RAM-only key lifecycle guard: zeroizes buffers and purges CryptoKey handles
  // immediately on app close / backgrounding / provider unmount or after download sessions finish.
  const keyMemoryGuardRef =
    useRef<EphemeralKeyMemoryGuard<ImportedLessonKeyHandle> | null>(null);
  if (!keyMemoryGuardRef.current) {
    keyMemoryGuardRef.current = new EphemeralKeyMemoryGuard<ImportedLessonKeyHandle>({
      onStateCleared: () => {
        setKeystoreState(INITIAL_KEYSTORE_STATE);
      },
      onClearValidationCache: () => {
        clearServerLicenseValidationCache();
      },
      onClearNativeKeystore: async () => {
        const nativeKeystore = resolveCapacitorKeystorePlugin();
        if (nativeKeystore?.clearSessionKey) {
          await nativeKeystore.clearSessionKey();
        }
      },
    });
  }
  const keyMemoryGuard = keyMemoryGuardRef.current;

  const [units, setUnits] = useState<MethodologyUnitSyncRecord[]>(() =>
    createInitialUnitRecords(),
  );
  const [loadingManifest, setLoadingManifest] = useState(false);

  const [premiumPacks, setPremiumPacks] = useState<PremiumLessonPackSyncRecord[]>(
    () => createInitialPremiumLessonPacks(),
  );
  const [fullCorePack, setFullCorePack] = useState<FullPremiumCoreSyncRecord>(
    () => createInitialFullCorePack(),
  );
  const [loadingPremiumManifest, setLoadingPremiumManifest] = useState(false);

  // Per-resource AbortControllers for clean pause/resume on individual Range streams
  const abortControllersRef = useRef<Record<string, AbortController | undefined>>({});
  const unitsRef = useRef<MethodologyUnitSyncRecord[]>(units);
  unitsRef.current = units;
  const premiumPacksRef = useRef<PremiumLessonPackSyncRecord[]>(premiumPacks);
  premiumPacksRef.current = premiumPacks;
  const fullCorePackRef = useRef<FullPremiumCoreSyncRecord>(fullCorePack);
  fullCorePackRef.current = fullCorePack;

  const abortAllActiveDownloads = useCallback(() => {
    for (const ctrl of Object.values(abortControllersRef.current)) {
      ctrl?.abort();
    }
    abortControllersRef.current = {};
  }, []);

  /**
   * Immediately purges encryption keys and transient plaintext buffers from JS memory
   * and clears the native Android Keystore session cache, while preserving encrypted
   * offline envelopes in IndexedDB for future verified sessions.
   */
  const purgeEncryptionKeysFromMemory = useCallback(
    async (
      reason: KeyMemoryPurgeReason = 'manual_purge',
    ): Promise<KeyMemoryAuditSnapshot> => {
      if (
        reason === 'app_closing' ||
        reason === 'provider_unmount' ||
        reason === 'entitlement_revoked'
      ) {
        abortAllActiveDownloads();
      }
      return keyMemoryGuard.purge(reason);
    },
    [abortAllActiveDownloads, keyMemoryGuard],
  );

  const getKeyMemoryAudit = useCallback((): KeyMemoryAuditSnapshot => {
    return keyMemoryGuard.getSnapshot();
  }, [keyMemoryGuard]);

  // Attach app-close, tab-hide, Android WebView freeze, Capacitor background, and unmount hooks
  useEffect(() => {
    const detachLifecycleListeners = attachAppLifecycleKeyPurgeListeners({
      onPurge: (reason) => {
        void purgeEncryptionKeysFromMemory(reason);
      },
    });
    return () => {
      detachLifecycleListeners();
      void purgeEncryptionKeysFromMemory('provider_unmount');
    };
  }, [purgeEncryptionKeysFromMemory]);

  const showFloatingBubble = useCallback(
    (bubble: FloatingBubblePayload | null) => {
      setFloatingBubble(bubble);
    },
    [],
  );

  const dismissFloatingBubble = useCallback(() => {
    setFloatingBubble((prev) => {
      if (prev?.isInactivityReminder) {
        markReminderShown();
      }
      return null;
    });
  }, []);

  const wipeEncryptedLessonVault = useCallback(async () => {
    await purgeEncryptionKeysFromMemory('entitlement_revoked');
    clearAllResumableUnitCheckpoints();
    await clearAllEncryptedSessionVaultData();
    setUnits((prev) =>
      prev.map((u) => ({
        ...u,
        status: 'idle',
        receivedBytes: 0,
        percent: 0,
        resumedFromBytes: 0,
        chunksCompleted: 0,
        isEncryptedLocally: false,
        keySource: null,
        deviceFingerprint: null,
        encryptedAtIso: null,
        errorAr: null,
      })),
    );
    setPremiumPacks((prev) =>
      prev.map((p) => ({
        ...p,
        status: 'idle',
        receivedBytes: 0,
        percent: 0,
        resumedFromBytes: 0,
        chunksCompleted: 0,
        isEncryptedLocally: false,
        keySource: null,
        deviceFingerprint: null,
        encryptedAtIso: null,
        errorAr: null,
      })),
    );
    setFullCorePack((prev) => ({
      ...prev,
      status: 'idle',
      receivedBytes: 0,
      percent: 0,
      resumedFromBytes: 0,
      chunksCompleted: 0,
      isEncryptedLocally: false,
      keySource: null,
      deviceFingerprint: null,
      encryptedAtIso: null,
      errorAr: null,
    }));
  }, [purgeEncryptionKeysFromMemory]);

  const handleEntitlementDropped = useCallback(
    (resetState: SubscriptionState) => {
      void wipeEncryptedLessonVault();
      onEntitlementDroppedRef.current?.(resetState);
    },
    [wipeEncryptedLessonVault],
  );

  const registerOnEntitlementDropped = useCallback(
    (handler: (resetState: SubscriptionState) => void) => {
      onEntitlementDroppedRef.current = handler;
    },
    [],
  );

  const subscription = useSubscriptionGuard({
    onShowFloatingBubble: showFloatingBubble,
    onEntitlementDropped: handleEntitlementDropped,
  });

  const subIsActive = subscription.subscriptionActive;
  const subEntitlementId = subscription.subscriptionState.entitlementId;
  const subValidationSeal = subscription.subscriptionState.validationSeal ?? null;
  const subBootStatus = subscription.bootStatus;

  /**
   * Evict key material from memory ONLY when the backend EXPLICITLY confirmed
   * a revocation.
   *
   * VAGUE 3 (OFF-01): a student booting in airplane mode, hitting a network
   * timeout, or reaching the natural end of the season must NEVER lose the
   * encrypted lesson vault, the progress, the XP or the settings.
   */
  useEffect(() => {
    if (subBootStatus === 'revoked') {
      void purgeEncryptionKeysFromMemory('entitlement_revoked');
    }
  }, [purgeEncryptionKeysFromMemory, subBootStatus]);

  /**
   * Acquires the device-bound non-extractable `crypto.subtle` AES-256-GCM key on-demand
   * from Android Keystore (via Capacitor bridge + HKDF-SHA256) or Web Crypto fallback.
   * Uses a monotonic epoch guard so a late-resolving key can never repopulate RAM after a purge.
   */
  const syncKeystoreKeyAfterActivation = useCallback(async (): Promise<ActiveLessonCryptoKeyState> => {
    const capturedEpoch = keyMemoryGuard.getEpoch();
    try {
      const handle = await acquireLessonEncryptionKey({
        entitlementId: subEntitlementId,
        validationSeal: subValidationSeal,
        deviceId: getClientDeviceId(),
        isSubscriptionActive: subIsActive,
      });
      const accepted = keyMemoryGuard.storeKeyHandle(handle, capturedEpoch);
      if (!accepted) {
        setKeystoreState(INITIAL_KEYSTORE_STATE);
        return INITIAL_KEYSTORE_STATE;
      }
      setKeystoreState(handle.state);
      return handle.state;
    } catch {
      await keyMemoryGuard.purge('crypto_operation_completed', {
        clearValidationCache: false,
      });
      return INITIAL_KEYSTORE_STATE;
    }
  }, [keyMemoryGuard, subEntitlementId, subIsActive, subValidationSeal]);

  const ensureKeyHandle = useCallback(async (): Promise<ImportedLessonKeyHandle> => {
    const existing = keyMemoryGuard.getKeyHandle();
    if (existing) return existing;
    await syncKeystoreKeyAfterActivation();
    const acquired = keyMemoryGuard.getKeyHandle();
    if (!acquired) {
      throw new Error('تعذّر تهيئة مفتاح التشفير المحلي (AES-GCM / Android Keystore).');
    }
    return acquired;
  }, [keyMemoryGuard, syncKeystoreKeyAfterActivation]);

  const buildAuthHeaders = useCallback((): Record<string, string> => {
    const token = getInMemoryEntitlementToken();
    const headers: Record<string, string> = {
      'X-Requested-With': 'KunzApp',
      'X-Kunz-Device-Id': getClientDeviceId(),
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    return headers;
  }, []);

  /**
   * VAGUE 3b (APK WEBVIEW) — résout une URL `/api/packs/*` vers l'hôte ABSOLU
   * configuré (`VITE_API_BASE_URL` / pont Android) via `resolveLicenseApiUrl()`.
   *
   * Retourne `null` — donc AUCUNE requête réseau n'est émise — quand :
   *  · l'appareil est hors ligne (`navigator.onLine === false`) ;
   *  · l'URL ne peut pas être résolue (ex. APK sans adresse de serveur).
   *
   * @returns l'URL absolue à interroger, ou `null` pour court-circuiter.
   */
  const resolvePackApiUrl = useCallback((path: string): string | null => {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return null;
    }
    const resolved = resolveLicenseApiUrl(path);
    return resolved.ok ? resolved.url : null;
  }, []);

  /**
   * Fetches the modular methodology manifest (< 1 MB units) and reconciles with IndexedDB.
   *
   * VAGUE 3 (OFF-03): in airplane mode the network call is SKIPPED entirely
   * (no timeout to wait for) and the local IndexedDB reconciliation runs
   * immediately, so the boot never blocks the UI.
   *
   * VAGUE 3b (APK WEBVIEW): l'URL `/api/packs/*` passe par
   * `resolveLicenseApiUrl()` — plus aucun appel `/api/` relatif brut.
   */
  const refreshManifestAndVault = useCallback(async () => {
    setLoadingManifest(true);
    try {
      const isOffline =
        typeof navigator !== 'undefined' && navigator.onLine === false;
      const manifestUrl = isOffline
        ? null
        : resolvePackApiUrl('/api/packs/methodology/manifest');
      const [manifestRes, envelopes, partials] = await Promise.all([
        manifestUrl
          ? fetchWithInteractiveTimeout(
              manifestUrl,
              {
                headers: {
                  'X-Requested-With': 'KunzApp',
                  'X-Kunz-Device-Id': getClientDeviceId(),
                },
              },
              { timeoutMs: INTERACTIVE_NETWORK_TIMEOUT_MS },
            ).catch(() => null)
          : Promise.resolve(null),
        listEncryptedLessonEnvelopes(),
        listPartialRangeBuffers(),
      ]);

      let serverUnits: ServerMethodologyManifestUnit[] | null = null;
      if (manifestRes && manifestRes.ok) {
        const json = (await manifestRes.json().catch(() => null)) as {
          units?: ServerMethodologyManifestUnit[];
        } | null;
        if (Array.isArray(json?.units)) {
          serverUnits = json.units;
        }
      }

      const envelopeMap = new Map(envelopes.map((e) => [e.resourceId, e]));
      const partialMap = new Map(partials.map((p) => [p.resourceId, p]));

      setUnits((prev) =>
        prev.map((existing) => {
          if (existing.status === 'downloading') return existing;

          const srv = serverUnits?.find((s) => s.id === existing.id);
          const env = envelopeMap.get(existing.id);
          const partial = partialMap.get(existing.id);

          const rawBytes = srv?.rawBytes ?? existing.rawBytes;
          const totalBytes = rawBytes || partial?.totalBytes || env?.plainBytes || 0;

          if (env) {
            return {
              ...existing,
              rawBytes,
              gzipBytes: srv?.gzipBytes ?? existing.gzipBytes,
              sha256Hex: srv?.sha256Hex ?? env.sha256Hex,
              recommendedChunkBytes:
                srv?.recommendedChunkBytes ?? existing.recommendedChunkBytes,
              status: 'encrypted_offline',
              receivedBytes: env.plainBytes,
              totalBytes: env.plainBytes,
              percent: 100,
              isEncryptedLocally: true,
              keySource: env.keySource,
              deviceFingerprint: env.deviceFingerprint ?? null,
              encryptedAtIso: env.encryptedAtIso,
              errorAr: null,
            };
          }

          if (partial && partial.bytes.byteLength > 0) {
            const denom = Math.max(totalBytes, partial.bytes.byteLength);
            return {
              ...existing,
              rawBytes,
              gzipBytes: srv?.gzipBytes ?? existing.gzipBytes,
              sha256Hex: srv?.sha256Hex ?? (partial.expectedSha256Hex || null),
              recommendedChunkBytes:
                srv?.recommendedChunkBytes ?? existing.recommendedChunkBytes,
              status: 'paused',
              receivedBytes: partial.bytes.byteLength,
              totalBytes: denom,
              percent: Math.min(99, Math.round((partial.bytes.byteLength / denom) * 100)),
              resumedFromBytes: partial.bytes.byteLength,
              isEncryptedLocally: false,
              keySource: null,
              deviceFingerprint: null,
              encryptedAtIso: null,
              errorAr: null,
            };
          }

          return {
            ...existing,
            rawBytes,
            gzipBytes: srv?.gzipBytes ?? existing.gzipBytes,
            sha256Hex: srv?.sha256Hex ?? existing.sha256Hex,
            recommendedChunkBytes:
              srv?.recommendedChunkBytes ?? existing.recommendedChunkBytes,
            status: 'idle',
            receivedBytes: 0,
            totalBytes,
            percent: 0,
            resumedFromBytes: 0,
            isEncryptedLocally: false,
            keySource: null,
            deviceFingerprint: null,
            encryptedAtIso: null,
          };
        }),
      );
    } finally {
      setLoadingManifest(false);
    }
  }, [resolvePackApiUrl]);

  /**
   * Fetches the modular Premium Lesson Packs manifest (u4..u11) + Layer 1 core pack metadata
   * and reconciles with locally encrypted AES-256-GCM envelopes & partial Range buffers.
   *
   * VAGUE 3 (OFF-03): same offline fast-path — no network call at all in
   * airplane mode, so the boot never waits on an unreachable server.
   *
   * VAGUE 3b (APK WEBVIEW): les 2 URL `/api/packs/*` passent par
   * `resolveLicenseApiUrl()` — plus aucun appel `/api/` relatif brut.
   */
  const refreshPremiumLessonsManifestAndVault = useCallback(async () => {
    setLoadingPremiumManifest(true);
    try {
      const isOffline =
        typeof navigator !== 'undefined' && navigator.onLine === false;
      const lessonsManifestUrl = isOffline
        ? null
        : resolvePackApiUrl('/api/packs/lessons/manifest');
      const coreManifestUrl = isOffline
        ? null
        : resolvePackApiUrl('/api/packs/manifest');
      const [lessonsManifestRes, coreManifestRes, envelopes, partials] =
        await Promise.all([
          lessonsManifestUrl
            ? fetchWithInteractiveTimeout(
                lessonsManifestUrl,
                {
                  headers: {
                    'X-Requested-With': 'KunzApp',
                    'X-Kunz-Device-Id': getClientDeviceId(),
                  },
                },
                { timeoutMs: INTERACTIVE_NETWORK_TIMEOUT_MS },
              ).catch(() => null)
            : Promise.resolve(null),
          coreManifestUrl
            ? fetchWithInteractiveTimeout(
                coreManifestUrl,
                {
                  headers: {
                    'X-Requested-With': 'KunzApp',
                    'X-Kunz-Device-Id': getClientDeviceId(),
                  },
                },
                { timeoutMs: INTERACTIVE_NETWORK_TIMEOUT_MS },
              ).catch(() => null)
            : Promise.resolve(null),
          listEncryptedLessonEnvelopes(),
          listPartialRangeBuffers(),
        ]);

      let serverPacks: ServerPremiumLessonManifestPack[] | null = null;
      if (lessonsManifestRes && lessonsManifestRes.ok) {
        const json = (await lessonsManifestRes.json().catch(() => null)) as {
          packs?: ServerPremiumLessonManifestPack[];
        } | null;
        if (Array.isArray(json?.packs)) {
          serverPacks = json.packs;
        }
      }

      let serverCoreLayer1: {
        rawBytes: number;
        gzipBytes: number;
        sha256Hex: string;
        chapterCount: number;
      } | null = null;
      if (coreManifestRes && coreManifestRes.ok) {
        const json = (await coreManifestRes.json().catch(() => null)) as {
          layer1?: {
            rawBytes: number;
            gzipBytes: number;
            sha256Hex: string;
            chapterCount: number;
          };
        } | null;
        if (json?.layer1) {
          serverCoreLayer1 = json.layer1;
        }
      }

      const envelopeMap = new Map(envelopes.map((e) => [e.resourceId, e]));
      const partialMap = new Map(partials.map((p) => [p.resourceId, p]));

      setPremiumPacks((prev) =>
        prev.map((existing) => {
          if (existing.status === 'downloading') return existing;

          const srv = serverPacks?.find((s) => s.id === existing.id);
          const env = envelopeMap.get(existing.id);
          const partial = partialMap.get(existing.id);

          const rawBytes = srv?.rawBytes ?? existing.rawBytes;
          const totalBytes = rawBytes || partial?.totalBytes || env?.plainBytes || 0;

          if (env) {
            return {
              ...existing,
              rawBytes,
              gzipBytes: srv?.gzipBytes ?? existing.gzipBytes,
              sha256Hex: srv?.sha256Hex ?? env.sha256Hex,
              recommendedChunkBytes:
                srv?.recommendedChunkBytes ?? existing.recommendedChunkBytes,
              status: 'encrypted_offline',
              receivedBytes: env.plainBytes,
              totalBytes: env.plainBytes,
              percent: 100,
              isEncryptedLocally: true,
              keySource: env.keySource,
              deviceFingerprint: env.deviceFingerprint ?? null,
              encryptedAtIso: env.encryptedAtIso,
              errorAr: null,
            };
          }

          if (partial && partial.bytes.byteLength > 0) {
            const denom = Math.max(totalBytes, partial.bytes.byteLength);
            return {
              ...existing,
              rawBytes,
              gzipBytes: srv?.gzipBytes ?? existing.gzipBytes,
              sha256Hex: srv?.sha256Hex ?? (partial.expectedSha256Hex || null),
              recommendedChunkBytes:
                srv?.recommendedChunkBytes ?? existing.recommendedChunkBytes,
              status: 'paused',
              receivedBytes: partial.bytes.byteLength,
              totalBytes: denom,
              percent: Math.min(99, Math.round((partial.bytes.byteLength / denom) * 100)),
              resumedFromBytes: partial.bytes.byteLength,
              isEncryptedLocally: false,
              keySource: null,
              deviceFingerprint: null,
              encryptedAtIso: null,
              errorAr: null,
            };
          }

          return {
            ...existing,
            rawBytes,
            gzipBytes: srv?.gzipBytes ?? existing.gzipBytes,
            sha256Hex: srv?.sha256Hex ?? existing.sha256Hex,
            recommendedChunkBytes:
              srv?.recommendedChunkBytes ?? existing.recommendedChunkBytes,
            status: 'idle',
            receivedBytes: 0,
            totalBytes,
            percent: 0,
            resumedFromBytes: 0,
            isEncryptedLocally: false,
            keySource: null,
            deviceFingerprint: null,
            encryptedAtIso: null,
          };
        }),
      );

      setFullCorePack((existing) => {
        if (existing.status === 'downloading') return existing;
        const env = envelopeMap.get(FULL_CORE_RESOURCE_ID);
        const partial = partialMap.get(FULL_CORE_RESOURCE_ID);
        const rawBytes = serverCoreLayer1?.rawBytes ?? existing.rawBytes;
        const totalBytes = rawBytes || partial?.totalBytes || env?.plainBytes || 0;

        if (env) {
          return {
            ...existing,
            rawBytes,
            gzipBytes: serverCoreLayer1?.gzipBytes ?? existing.gzipBytes,
            sha256Hex: serverCoreLayer1?.sha256Hex ?? env.sha256Hex,
            chapterCount: serverCoreLayer1?.chapterCount ?? existing.chapterCount,
            status: 'encrypted_offline',
            receivedBytes: env.plainBytes,
            totalBytes: env.plainBytes,
            percent: 100,
            isEncryptedLocally: true,
            keySource: env.keySource,
            deviceFingerprint: env.deviceFingerprint ?? null,
            encryptedAtIso: env.encryptedAtIso,
            errorAr: null,
          };
        }

        if (partial && partial.bytes.byteLength > 0) {
          const denom = Math.max(totalBytes, partial.bytes.byteLength);
          return {
            ...existing,
            rawBytes,
            gzipBytes: serverCoreLayer1?.gzipBytes ?? existing.gzipBytes,
            sha256Hex: serverCoreLayer1?.sha256Hex ?? (partial.expectedSha256Hex || null),
            chapterCount: serverCoreLayer1?.chapterCount ?? existing.chapterCount,
            status: 'paused',
            receivedBytes: partial.bytes.byteLength,
            totalBytes: denom,
            percent: Math.min(99, Math.round((partial.bytes.byteLength / denom) * 100)),
            resumedFromBytes: partial.bytes.byteLength,
            isEncryptedLocally: false,
            keySource: null,
            deviceFingerprint: null,
            encryptedAtIso: null,
            errorAr: null,
          };
        }

        return {
          ...existing,
          rawBytes,
          gzipBytes: serverCoreLayer1?.gzipBytes ?? existing.gzipBytes,
          sha256Hex: serverCoreLayer1?.sha256Hex ?? existing.sha256Hex,
          chapterCount: serverCoreLayer1?.chapterCount ?? existing.chapterCount,
          status: 'idle',
          receivedBytes: 0,
          totalBytes,
          percent: 0,
          resumedFromBytes: 0,
          isEncryptedLocally: false,
          keySource: null,
          deviceFingerprint: null,
          encryptedAtIso: null,
        };
      });
    } finally {
      setLoadingPremiumManifest(false);
    }
  }, [resolvePackApiUrl]);

  useEffect(() => {
    void refreshManifestAndVault();
    void refreshPremiumLessonsManifestAndVault();
    return () => {
      for (const ctrl of Object.values(abortControllersRef.current)) {
        ctrl?.abort();
      }
    };
  }, [refreshManifestAndVault, refreshPremiumLessonsManifestAndVault]);

  const updateUnitRecord = useCallback(
    (
      unitId: MethodologyUnitId,
      updater: (u: MethodologyUnitSyncRecord) => MethodologyUnitSyncRecord,
    ) => {
      setUnits((prev) => prev.map((u) => (u.id === unitId ? updater(u) : u)));
    },
    [],
  );

  const updatePremiumPackRecord = useCallback(
    (
      packId: PremiumLessonPackId,
      updater: (p: PremiumLessonPackSyncRecord) => PremiumLessonPackSyncRecord,
    ) => {
      setPremiumPacks((prev) => prev.map((p) => (p.id === packId ? updater(p) : p)));
    },
    [],
  );

  const pauseResourceDownload = useCallback((resourceId: string) => {
    abortControllersRef.current[resourceId]?.abort();
    delete abortControllersRef.current[resourceId];
  }, []);

  const pauseMethodologyUnitDownload = useCallback(
    (unitId: MethodologyUnitId) => {
      pauseResourceDownload(unitId);
    },
    [pauseResourceDownload],
  );

  const pausePremiumLessonPackDownload = useCallback(
    (packId: PremiumLessonPackId) => {
      pauseResourceDownload(packId);
    },
    [pauseResourceDownload],
  );

  const pauseFullPremiumCorePackDownload = useCallback(() => {
    pauseResourceDownload(FULL_CORE_RESOURCE_ID);
  }, [pauseResourceDownload]);

  /**
   * Downloads a modular (< 1 MB) methodology unit via chunked HTTP `Range` requests,
   * verifies SHA-256, and encrypts locally with device-bound `crypto.subtle` AES-256-GCM.
   */
  const downloadMethodologyUnit = useCallback(
    async (
      unitId: MethodologyUnitId,
      options?: { chunkSizeBytes?: number },
    ): Promise<{ ok: boolean; error?: string }> => {
      const current = unitsRef.current.find((u) => u.id === unitId);
      if (!current) {
        return { ok: false, error: 'الوحدة المنهجية المطلوبة غير موجودة.' };
      }
      if (abortControllersRef.current[unitId]) {
        return { ok: false, error: 'التحميل جارٍ حالياً لهذه الوحدة.' };
      }
      if (!current.isFreeTier && !subIsActive) {
        const error = 'هذه الوحدة المنهجية تتطلب تفعيل اشتراكك السنوي أولاً.';
        updateUnitRecord(unitId, (u) => ({ ...u, status: 'error', errorAr: error }));
        return { ok: false, error };
      }

      const controller = new AbortController();
      abortControllersRef.current[unitId] = controller;
      keyMemoryGuard.beginDownloadSession(unitId);
      let downloadedPlainBytes: Uint8Array | null = null;

      const chunkSizeBytes = clampChunkSizeUnder1MB(
        options?.chunkSizeBytes ?? current.recommendedChunkBytes,
        DEFAULT_RANGE_CHUNK_BYTES,
      );
      const savedPartial = await readPartialRangeBuffer(unitId);
      const savedCheckpoint = readResumableUnitCheckpoint(unitId);
      const resumedFromBytes = savedPartial?.bytes?.byteLength ?? 0;

      updateUnitRecord(unitId, (u) => ({
        ...u,
        status: 'downloading',
        receivedBytes: resumedFromBytes,
        totalBytes:
          savedPartial?.totalBytes ||
          savedCheckpoint?.totalBytes ||
          u.rawBytes ||
          u.totalBytes,
        resumedFromBytes,
        chunksCompleted: savedCheckpoint?.chunksCompleted ?? 0,
        errorAr: null,
      }));

      try {
        const transfer = await executeChunkedRangeFetch({
          url: current.endpoint,
          headers: buildAuthHeaders(),
          chunkSizeBytes,
          initialBuffer: savedPartial?.bytes ?? null,
          initialTotalBytes:
            savedPartial?.totalBytes || savedCheckpoint?.totalBytes || current.rawBytes || null,
          initialExpectedSha256Hex:
            savedPartial?.expectedSha256Hex ||
            savedCheckpoint?.expectedSha256Hex ||
            current.sha256Hex,
          initialEtag: savedPartial?.etag ?? savedCheckpoint?.etag ?? null,
          signal: controller.signal,
          onResetPartial: async () => {
            deleteResumableUnitCheckpoint(unitId);
            await deletePartialRangeBuffer(unitId);
          },
          onChunkPersisted: async (snap) => {
            const nowIso = new Date().toISOString();
            saveResumableUnitCheckpoint({
              unitId,
              endpoint: current.endpoint,
              receivedBytes: snap.bytes.byteLength,
              totalBytes: snap.totalBytes,
              chunksCompleted: Math.ceil(snap.bytes.byteLength / chunkSizeBytes),
              chunkSizeBytes,
              etag: snap.etag,
              expectedSha256Hex: snap.expectedSha256Hex,
              status: 'in_progress',
              updatedAtIso: nowIso,
            });
            await savePartialRangeBuffer({
              resourceId: unitId,
              bytes: snap.bytes,
              totalBytes: snap.totalBytes,
              expectedSha256Hex: snap.expectedSha256Hex,
              etag: snap.etag,
              updatedAtIso: nowIso,
            });
          },
          onProgress: (p) => {
            updateUnitRecord(unitId, (u) => ({
              ...u,
              status: 'downloading',
              receivedBytes: p.receivedBytes,
              totalBytes: p.totalBytes,
              percent: p.percent,
              chunksCompleted: p.chunksCompleted,
            }));
          },
        });

        if (!transfer.ok) {
          const partialBytes = transfer.partial.bytes.byteLength;
          const denom = Math.max(transfer.partial.totalBytes || partialBytes, 1);
          if (partialBytes > 0) {
            saveResumableUnitCheckpoint({
              unitId,
              endpoint: current.endpoint,
              receivedBytes: partialBytes,
              totalBytes: transfer.partial.totalBytes || denom,
              chunksCompleted: transfer.chunksCompleted,
              chunkSizeBytes,
              etag: transfer.partial.etag,
              expectedSha256Hex: transfer.partial.expectedSha256Hex,
              status: 'paused',
              updatedAtIso: new Date().toISOString(),
            });
          } else {
            deleteResumableUnitCheckpoint(unitId);
          }

          const errorAr =
            transfer.reason === 'unauthorized'
              ? 'الاشتراك غير مفعّل أو غير موثّق لتحميل هذه الوحدة المنهجية.'
              : transfer.reason === 'aborted'
                ? 'تم إيقاف التحميل مؤقتاً — يمكنك الاستئناف من نفس البايت عبر Range.'
                : transfer.reason === 'network_error'
                  ? 'انقطع الاتصال بالشبكة — تم حفظ التقدّم ويمكنك الاستئناف فوراً.'
                  : `تعذّر تحميل جزء من الوحدة (رمز الخطأ ${transfer.httpStatus ?? 500}).`;

          updateUnitRecord(unitId, (u) => ({
            ...u,
            status: partialBytes > 0 ? 'paused' : 'error',
            receivedBytes: partialBytes,
            totalBytes: transfer.partial.totalBytes || u.totalBytes,
            percent:
              partialBytes > 0 ? Math.min(99, Math.round((partialBytes / denom) * 100)) : 0,
            resumedFromBytes: partialBytes,
            chunksCompleted: transfer.chunksCompleted,
            errorAr,
          }));
          return { ok: false, error: errorAr };
        }

        // 1. Verify SHA-256 integrity
        downloadedPlainBytes = transfer.bytes;
        keyMemoryGuard.trackTransientBuffer(downloadedPlainBytes);
        const downloadedByteLength = transfer.bytes.byteLength;

        updateUnitRecord(unitId, (u) => ({
          ...u,
          status: 'verifying',
          percent: 94,
        }));

        const actualSha256 = await computeSha256Hex(transfer.bytes);
        if (transfer.expectedSha256Hex && actualSha256 !== transfer.expectedSha256Hex) {
          deleteResumableUnitCheckpoint(unitId);
          await deletePartialRangeBuffer(unitId);
          const msg = 'فشل التحقق من بصمة SHA-256 للوحدة المحمّلة. أعد المحاولة.';
          updateUnitRecord(unitId, (u) => ({
            ...u,
            status: 'error',
            receivedBytes: 0,
            percent: 0,
            errorAr: msg,
          }));
          return { ok: false, error: msg };
        }

        const plaintextJson = new TextDecoder().decode(transfer.bytes);
        JSON.parse(plaintextJson);

        // 2. Encrypt locally via device-bound Web Crypto AES-256-GCM
        updateUnitRecord(unitId, (u) => ({
          ...u,
          status: 'encrypting',
          percent: 97,
        }));

        const keyHandle = await ensureKeyHandle();
        const envelope = await encryptLessonPayloadWithSubtle({
          resourceId: unitId,
          plaintextJson,
          keyHandle,
          sha256Hex: actualSha256,
        });

        await saveEncryptedLessonEnvelope(envelope);
        await deletePartialRangeBuffer(unitId);
        deleteResumableUnitCheckpoint(unitId);

        updateUnitRecord(unitId, (u) => ({
          ...u,
          status: 'encrypted_offline',
          receivedBytes: downloadedByteLength,
          totalBytes: downloadedByteLength,
          rawBytes: downloadedByteLength,
          sha256Hex: actualSha256,
          percent: 100,
          chunksCompleted: transfer.chunksCompleted,
          isEncryptedLocally: true,
          keySource: envelope.keySource,
          deviceFingerprint: envelope.deviceFingerprint ?? null,
          encryptedAtIso: envelope.encryptedAtIso,
          errorAr: null,
        }));

        return { ok: true };
      } catch {
        const msg = 'حدث خطأ غير متوقع أثناء تشفير الوحدة محلياً. أعد المحاولة.';
        updateUnitRecord(unitId, (u) => ({ ...u, status: 'error', errorAr: msg }));
        return { ok: false, error: msg };
      } finally {
        keyMemoryGuard.releaseTransientBuffer(downloadedPlainBytes);
        delete abortControllersRef.current[unitId];
        await keyMemoryGuard.endDownloadSession(unitId);
      }
    },
    [buildAuthHeaders, ensureKeyHandle, keyMemoryGuard, subIsActive, updateUnitRecord],
  );

  /**
   * Downloads a single Premium Lesson Pack (u4..u11) via chunked HTTP `Range` requests
   * (`Range: bytes=start-end` -> `206 Partial Content`), persists each chunk to IndexedDB
   * for seamless resume after network drops, verifies SHA-256, and encrypts locally using
   * device-bound Web Crypto AES-256-GCM tied to Android Keystore.
   */
  const downloadPremiumLessonPack = useCallback(
    async (
      packId: PremiumLessonPackId,
      options?: { chunkSizeBytes?: number },
    ): Promise<{ ok: boolean; error?: string }> => {
      const current = premiumPacksRef.current.find((p) => p.id === packId);
      if (!current) {
        return { ok: false, error: 'حزمة الدروس البريميوم المطلوبة غير موجودة.' };
      }
      if (abortControllersRef.current[packId]) {
        return { ok: false, error: 'التحميل جارٍ حالياً لهذه الحزمة.' };
      }
      if (!subIsActive) {
        const error = 'يرجى تفعيل اشتراكك السنوي أولاً لتحميل حزم الدروس البريميوم.';
        updatePremiumPackRecord(packId, (p) => ({ ...p, status: 'error', errorAr: error }));
        return { ok: false, error };
      }

      const controller = new AbortController();
      abortControllersRef.current[packId] = controller;
      keyMemoryGuard.beginDownloadSession(packId);
      let downloadedPlainBytes: Uint8Array | null = null;

      const chunkSizeBytes = clampChunkSizeUnder1MB(
        options?.chunkSizeBytes ?? current.recommendedChunkBytes,
        PREMIUM_LESSON_CHUNK_BYTES,
      );
      const savedPartial = await readPartialRangeBuffer(packId);
      const savedCheckpoint = readResumableUnitCheckpoint(packId);
      const resumedFromBytes = savedPartial?.bytes?.byteLength ?? 0;

      updatePremiumPackRecord(packId, (p) => ({
        ...p,
        status: 'downloading',
        receivedBytes: resumedFromBytes,
        totalBytes:
          savedPartial?.totalBytes ||
          savedCheckpoint?.totalBytes ||
          p.rawBytes ||
          p.totalBytes,
        resumedFromBytes,
        chunksCompleted: savedCheckpoint?.chunksCompleted ?? 0,
        errorAr: null,
      }));

      try {
        const transfer = await executeChunkedRangeFetch({
          url: current.endpoint,
          headers: buildAuthHeaders(),
          chunkSizeBytes,
          initialBuffer: savedPartial?.bytes ?? null,
          initialTotalBytes:
            savedPartial?.totalBytes || savedCheckpoint?.totalBytes || current.rawBytes || null,
          initialExpectedSha256Hex:
            savedPartial?.expectedSha256Hex ||
            savedCheckpoint?.expectedSha256Hex ||
            current.sha256Hex,
          initialEtag: savedPartial?.etag ?? savedCheckpoint?.etag ?? null,
          signal: controller.signal,
          onResetPartial: async () => {
            deleteResumableUnitCheckpoint(packId);
            await deletePartialRangeBuffer(packId);
          },
          onChunkPersisted: async (snap) => {
            const nowIso = new Date().toISOString();
            saveResumableUnitCheckpoint({
              unitId: packId,
              endpoint: current.endpoint,
              receivedBytes: snap.bytes.byteLength,
              totalBytes: snap.totalBytes,
              chunksCompleted: Math.ceil(snap.bytes.byteLength / chunkSizeBytes),
              chunkSizeBytes,
              etag: snap.etag,
              expectedSha256Hex: snap.expectedSha256Hex,
              status: 'in_progress',
              updatedAtIso: nowIso,
            });
            await savePartialRangeBuffer({
              resourceId: packId,
              bytes: snap.bytes,
              totalBytes: snap.totalBytes,
              expectedSha256Hex: snap.expectedSha256Hex,
              etag: snap.etag,
              updatedAtIso: nowIso,
            });
          },
          onProgress: (prog) => {
            updatePremiumPackRecord(packId, (p) => ({
              ...p,
              status: 'downloading',
              receivedBytes: prog.receivedBytes,
              totalBytes: prog.totalBytes,
              percent: prog.percent,
              chunksCompleted: prog.chunksCompleted,
            }));
          },
        });

        if (!transfer.ok) {
          const partialBytes = transfer.partial.bytes.byteLength;
          const denom = Math.max(transfer.partial.totalBytes || partialBytes, 1);
          if (partialBytes > 0) {
            saveResumableUnitCheckpoint({
              unitId: packId,
              endpoint: current.endpoint,
              receivedBytes: partialBytes,
              totalBytes: transfer.partial.totalBytes || denom,
              chunksCompleted: transfer.chunksCompleted,
              chunkSizeBytes,
              etag: transfer.partial.etag,
              expectedSha256Hex: transfer.partial.expectedSha256Hex,
              status: 'paused',
              updatedAtIso: new Date().toISOString(),
            });
          } else {
            deleteResumableUnitCheckpoint(packId);
          }

          const errorAr =
            transfer.reason === 'unauthorized'
              ? 'الاشتراك غير مفعّل أو غير موثّق على هذا الجهاز لتحميل حزمة الدروس.'
              : transfer.reason === 'aborted'
                ? 'تم إيقاف التحميل مؤقتاً — تم حفظ المقاطع ويمكنك الاستئناف عبر Range.'
                : transfer.reason === 'network_error'
                  ? 'انقطع الاتصال بالشبكة — تم حفظ ما تم تحميله ويمكنك الاستئناف من نفس النقطة.'
                  : `تعذّر تحميل جزء من الحزمة (رمز الخطأ ${transfer.httpStatus ?? 500}).`;

          updatePremiumPackRecord(packId, (p) => ({
            ...p,
            status: partialBytes > 0 ? 'paused' : 'error',
            receivedBytes: partialBytes,
            totalBytes: transfer.partial.totalBytes || p.totalBytes,
            percent:
              partialBytes > 0 ? Math.min(99, Math.round((partialBytes / denom) * 100)) : 0,
            resumedFromBytes: partialBytes,
            chunksCompleted: transfer.chunksCompleted,
            errorAr,
          }));
          return { ok: false, error: errorAr };
        }

        // 1. Verify SHA-256
        downloadedPlainBytes = transfer.bytes;
        keyMemoryGuard.trackTransientBuffer(downloadedPlainBytes);
        const downloadedByteLength = transfer.bytes.byteLength;

        updatePremiumPackRecord(packId, (p) => ({
          ...p,
          status: 'verifying',
          percent: 94,
        }));

        const actualSha256 = await computeSha256Hex(transfer.bytes);
        if (transfer.expectedSha256Hex && actualSha256 !== transfer.expectedSha256Hex) {
          deleteResumableUnitCheckpoint(packId);
          await deletePartialRangeBuffer(packId);
          const msg = 'فشل التحقق من سلامة حزمة الدروس (SHA-256). أعد المحاولة.';
          updatePremiumPackRecord(packId, (p) => ({
            ...p,
            status: 'error',
            receivedBytes: 0,
            percent: 0,
            errorAr: msg,
          }));
          return { ok: false, error: msg };
        }

        const plaintextJson = new TextDecoder().decode(transfer.bytes);
        const parsed = JSON.parse(plaintextJson) as PremiumLessonPackPayload;
        if (!parsed || !parsed.chapters || parsed.chapterCount <= 0) {
          deleteResumableUnitCheckpoint(packId);
          await deletePartialRangeBuffer(packId);
          const msg = 'بنية حزمة الدروس المستلمة غير صالحة.';
          updatePremiumPackRecord(packId, (p) => ({
            ...p,
            status: 'error',
            errorAr: msg,
          }));
          return { ok: false, error: msg };
        }

        // 2. Encrypt locally via device-bound AES-256-GCM (Android Keystore / Web Crypto)
        updatePremiumPackRecord(packId, (p) => ({
          ...p,
          status: 'encrypting',
          percent: 97,
        }));

        const keyHandle = await ensureKeyHandle();
        const envelope = await encryptLessonPayloadWithSubtle({
          resourceId: packId,
          plaintextJson,
          keyHandle,
          sha256Hex: actualSha256,
        });

        await saveEncryptedLessonEnvelope(envelope);
        await deletePartialRangeBuffer(packId);
        deleteResumableUnitCheckpoint(packId);

        updatePremiumPackRecord(packId, (p) => ({
          ...p,
          status: 'encrypted_offline',
          receivedBytes: downloadedByteLength,
          totalBytes: downloadedByteLength,
          rawBytes: downloadedByteLength,
          sha256Hex: actualSha256,
          percent: 100,
          chunksCompleted: transfer.chunksCompleted,
          isEncryptedLocally: true,
          keySource: envelope.keySource,
          deviceFingerprint: envelope.deviceFingerprint ?? null,
          encryptedAtIso: envelope.encryptedAtIso,
          errorAr: null,
        }));

        return { ok: true };
      } catch {
        const msg = 'حدث خطأ أثناء تشفير حزمة الدروس البريميوم محلياً.';
        updatePremiumPackRecord(packId, (p) => ({ ...p, status: 'error', errorAr: msg }));
        return { ok: false, error: msg };
      } finally {
        keyMemoryGuard.releaseTransientBuffer(downloadedPlainBytes);
        delete abortControllersRef.current[packId];
        await keyMemoryGuard.endDownloadSession(packId);
      }
    },
    [buildAuthHeaders, ensureKeyHandle, keyMemoryGuard, subIsActive, updatePremiumPackRecord],
  );

  /**
   * Downloads the full Layer 1 Premium Core Pack (u4..u11) via chunked HTTP `Range`
   * headers inside AppSessionContext and encrypts it with device-bound Keystore AES-256-GCM.
   */
  const downloadFullPremiumCorePack = useCallback(
    async (options?: {
      chunkSizeBytes?: number;
    }): Promise<{
      ok: boolean;
      error?: string;
    }> => {
      if (abortControllersRef.current[FULL_CORE_RESOURCE_ID]) {
        return { ok: false, error: 'تحميل الحزمة الشاملة جارٍ حالياً.' };
      }
      if (!subIsActive) {
        const error = 'فعّل اشتراكك السنوي أولاً لتحميل الحزمة الأساسية المتميزة (و4–و11).';
        setFullCorePack((prev) => ({ ...prev, status: 'error', errorAr: error }));
        return { ok: false, error };
      }

      const controller = new AbortController();
      abortControllersRef.current[FULL_CORE_RESOURCE_ID] = controller;
      keyMemoryGuard.beginDownloadSession(FULL_CORE_RESOURCE_ID);
      let downloadedPlainBytes: Uint8Array | null = null;

      const chunkSizeBytes = clampChunkSizeUnder1MB(
        options?.chunkSizeBytes,
        PREMIUM_LESSON_CHUNK_BYTES,
      );
      const current = fullCorePackRef.current;
      const savedPartial = await readPartialRangeBuffer(FULL_CORE_RESOURCE_ID);
      const savedCheckpoint = readResumableUnitCheckpoint(FULL_CORE_RESOURCE_ID);
      const resumedFromBytes = savedPartial?.bytes?.byteLength ?? 0;

      setFullCorePack((prev) => ({
        ...prev,
        status: 'downloading',
        receivedBytes: resumedFromBytes,
        totalBytes:
          savedPartial?.totalBytes ||
          savedCheckpoint?.totalBytes ||
          prev.rawBytes ||
          prev.totalBytes,
        resumedFromBytes,
        chunksCompleted: savedCheckpoint?.chunksCompleted ?? 0,
        errorAr: null,
      }));

      try {
        const transfer = await executeChunkedRangeFetch({
          url: current.endpoint,
          headers: buildAuthHeaders(),
          chunkSizeBytes,
          initialBuffer: savedPartial?.bytes ?? null,
          initialTotalBytes:
            savedPartial?.totalBytes || savedCheckpoint?.totalBytes || current.rawBytes || null,
          initialExpectedSha256Hex:
            savedPartial?.expectedSha256Hex ||
            savedCheckpoint?.expectedSha256Hex ||
            current.sha256Hex,
          initialEtag: savedPartial?.etag ?? savedCheckpoint?.etag ?? null,
          signal: controller.signal,
          onResetPartial: async () => {
            deleteResumableUnitCheckpoint(FULL_CORE_RESOURCE_ID);
            await deletePartialRangeBuffer(FULL_CORE_RESOURCE_ID);
          },
          onChunkPersisted: async (snap) => {
            const nowIso = new Date().toISOString();
            saveResumableUnitCheckpoint({
              unitId: FULL_CORE_RESOURCE_ID,
              endpoint: current.endpoint,
              receivedBytes: snap.bytes.byteLength,
              totalBytes: snap.totalBytes,
              chunksCompleted: Math.ceil(snap.bytes.byteLength / chunkSizeBytes),
              chunkSizeBytes,
              etag: snap.etag,
              expectedSha256Hex: snap.expectedSha256Hex,
              status: 'in_progress',
              updatedAtIso: nowIso,
            });
            await savePartialRangeBuffer({
              resourceId: FULL_CORE_RESOURCE_ID,
              bytes: snap.bytes,
              totalBytes: snap.totalBytes,
              expectedSha256Hex: snap.expectedSha256Hex,
              etag: snap.etag,
              updatedAtIso: nowIso,
            });
          },
          onProgress: (prog) => {
            setFullCorePack((prev) => ({
              ...prev,
              status: 'downloading',
              receivedBytes: prog.receivedBytes,
              totalBytes: prog.totalBytes,
              percent: prog.percent,
              chunksCompleted: prog.chunksCompleted,
            }));
          },
        });

        if (!transfer.ok) {
          const partialBytes = transfer.partial.bytes.byteLength;
          const denom = Math.max(transfer.partial.totalBytes || partialBytes, 1);
          if (partialBytes > 0) {
            saveResumableUnitCheckpoint({
              unitId: FULL_CORE_RESOURCE_ID,
              endpoint: current.endpoint,
              receivedBytes: partialBytes,
              totalBytes: transfer.partial.totalBytes || denom,
              chunksCompleted: transfer.chunksCompleted,
              chunkSizeBytes,
              etag: transfer.partial.etag,
              expectedSha256Hex: transfer.partial.expectedSha256Hex,
              status: 'paused',
              updatedAtIso: new Date().toISOString(),
            });
          } else {
            deleteResumableUnitCheckpoint(FULL_CORE_RESOURCE_ID);
          }

          const errorAr =
            transfer.reason === 'unauthorized'
              ? 'الاشتراك غير مفعّل أو غير موثّق على هذا الجهاز.'
              : transfer.reason === 'aborted'
                ? 'تم إيقاف التحميل مؤقتاً — يمكنك الاستئناف من نفس البايت عبر Range.'
                : transfer.reason === 'network_error'
                  ? 'انقطع الاتصال أثناء التحميل — تم حفظ المقاطع ويمكنك الاستئناف فوراً.'
                  : `تعذّر تحميل الحزمة الأساسية (رمز الخطأ ${transfer.httpStatus ?? 500}).`;

          setFullCorePack((prev) => ({
            ...prev,
            status: partialBytes > 0 ? 'paused' : 'error',
            receivedBytes: partialBytes,
            totalBytes: transfer.partial.totalBytes || prev.totalBytes,
            percent:
              partialBytes > 0 ? Math.min(99, Math.round((partialBytes / denom) * 100)) : 0,
            resumedFromBytes: partialBytes,
            chunksCompleted: transfer.chunksCompleted,
            errorAr,
          }));
          return { ok: false, error: errorAr };
        }

        downloadedPlainBytes = transfer.bytes;
        keyMemoryGuard.trackTransientBuffer(downloadedPlainBytes);
        const downloadedByteLength = transfer.bytes.byteLength;

        setFullCorePack((prev) => ({ ...prev, status: 'verifying', percent: 94 }));
        const actualSha256 = await computeSha256Hex(transfer.bytes);
        if (transfer.expectedSha256Hex && actualSha256 !== transfer.expectedSha256Hex) {
          deleteResumableUnitCheckpoint(FULL_CORE_RESOURCE_ID);
          await deletePartialRangeBuffer(FULL_CORE_RESOURCE_ID);
          const msg = 'فشل التحقق من سلامة الحزمة الأساسية (SHA-256). أعد المحاولة.';
          setFullCorePack((prev) => ({
            ...prev,
            status: 'error',
            receivedBytes: 0,
            percent: 0,
            errorAr: msg,
          }));
          return { ok: false, error: msg };
        }

        const plaintextJson = new TextDecoder().decode(transfer.bytes);
        const parsed = JSON.parse(plaintextJson) as Layer1PremiumCorePack;
        if (!parsed || !parsed.chapters || parsed.chapterCount <= 0) {
          deleteResumableUnitCheckpoint(FULL_CORE_RESOURCE_ID);
          await deletePartialRangeBuffer(FULL_CORE_RESOURCE_ID);
          const msg = 'بنية الحزمة المستلمة غير صالحة.';
          setFullCorePack((prev) => ({ ...prev, status: 'error', errorAr: msg }));
          return { ok: false, error: msg };
        }

        setFullCorePack((prev) => ({ ...prev, status: 'encrypting', percent: 97 }));
        const keyHandle = await ensureKeyHandle();
        const envelope = await encryptLessonPayloadWithSubtle({
          resourceId: FULL_CORE_RESOURCE_ID,
          plaintextJson,
          keyHandle,
          sha256Hex: actualSha256,
        });

        await saveEncryptedLessonEnvelope(envelope);
        await deletePartialRangeBuffer(FULL_CORE_RESOURCE_ID);
        deleteResumableUnitCheckpoint(FULL_CORE_RESOURCE_ID);

        setFullCorePack((prev) => ({
          ...prev,
          status: 'encrypted_offline',
          receivedBytes: downloadedByteLength,
          totalBytes: downloadedByteLength,
          rawBytes: downloadedByteLength,
          sha256Hex: actualSha256,
          chapterCount: parsed.chapterCount,
          percent: 100,
          chunksCompleted: transfer.chunksCompleted,
          isEncryptedLocally: true,
          keySource: envelope.keySource,
          deviceFingerprint: envelope.deviceFingerprint ?? null,
          encryptedAtIso: envelope.encryptedAtIso,
          errorAr: null,
        }));

        return { ok: true };
      } catch {
        const msg = 'تعذّر تشفير وحفظ الحزمة الأساسية محلياً.';
        setFullCorePack((prev) => ({ ...prev, status: 'error', errorAr: msg }));
        return { ok: false, error: msg };
      } finally {
        keyMemoryGuard.releaseTransientBuffer(downloadedPlainBytes);
        delete abortControllersRef.current[FULL_CORE_RESOURCE_ID];
        await keyMemoryGuard.endDownloadSession(FULL_CORE_RESOURCE_ID);
      }
    },
    [buildAuthHeaders, ensureKeyHandle, keyMemoryGuard, subIsActive],
  );

  const deleteMethodologyUnit = useCallback(
    async (unitId: MethodologyUnitId) => {
      pauseResourceDownload(unitId);
      deleteResumableUnitCheckpoint(unitId);
      await Promise.all([
        deleteEncryptedLessonEnvelope(unitId),
        deletePartialRangeBuffer(unitId),
      ]);
      updateUnitRecord(unitId, (u) => ({
        ...u,
        status: 'idle',
        receivedBytes: 0,
        percent: 0,
        resumedFromBytes: 0,
        chunksCompleted: 0,
        isEncryptedLocally: false,
        keySource: null,
        deviceFingerprint: null,
        encryptedAtIso: null,
        errorAr: null,
      }));
    },
    [pauseResourceDownload, updateUnitRecord],
  );

  const deletePremiumLessonPack = useCallback(
    async (packId: PremiumLessonPackId) => {
      pauseResourceDownload(packId);
      deleteResumableUnitCheckpoint(packId);
      await Promise.all([
        deleteEncryptedLessonEnvelope(packId),
        deletePartialRangeBuffer(packId),
      ]);
      updatePremiumPackRecord(packId, (p) => ({
        ...p,
        status: 'idle',
        receivedBytes: 0,
        percent: 0,
        resumedFromBytes: 0,
        chunksCompleted: 0,
        isEncryptedLocally: false,
        keySource: null,
        deviceFingerprint: null,
        encryptedAtIso: null,
        errorAr: null,
      }));
    },
    [pauseResourceDownload, updatePremiumPackRecord],
  );

  const deleteFullPremiumCorePack = useCallback(async () => {
    pauseResourceDownload(FULL_CORE_RESOURCE_ID);
    deleteResumableUnitCheckpoint(FULL_CORE_RESOURCE_ID);
    await Promise.all([
      deleteEncryptedLessonEnvelope(FULL_CORE_RESOURCE_ID),
      deletePartialRangeBuffer(FULL_CORE_RESOURCE_ID),
    ]);
    setFullCorePack((prev) => ({
      ...prev,
      status: 'idle',
      receivedBytes: 0,
      percent: 0,
      resumedFromBytes: 0,
      chunksCompleted: 0,
      isEncryptedLocally: false,
      keySource: null,
      deviceFingerprint: null,
      encryptedAtIso: null,
      errorAr: null,
    }));
  }, [pauseResourceDownload]);

  const encryptAndStoreLessonOffline = useCallback(
    async (
      lessonId: string,
      payload: unknown,
    ): Promise<
      { ok: true; envelope: EncryptedLessonEnvelope } | { ok: false; error: string }
    > => {
      try {
        const keyHandle = await ensureKeyHandle();
        const envelope = await encryptLessonPayloadWithSubtle({
          resourceId: lessonId,
          plaintextJson: JSON.stringify(payload),
          keyHandle,
        });
        await saveEncryptedLessonEnvelope(envelope);
        return { ok: true, envelope };
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof Error
              ? err.message
              : 'تعذّر تشفير بيانات الدرس محلياً.',
        };
      } finally {
        if (!keyMemoryGuard.hasActiveDownloadSessions()) {
          await keyMemoryGuard.purge('crypto_operation_completed', {
            clearValidationCache: false,
          });
        }
      }
    },
    [ensureKeyHandle, keyMemoryGuard],
  );

  /**
   * `crypto.subtle` decryption wrapper that decrypts locally stored encrypted blobs
   * ONLY AFTER the server validates the device's activation license (`/api/entitlement/validate`)
   * and acquires the device-bound AES-256-GCM key via the Android Keystore Capacitor bridge.
   * Immediately purges key references from RAM once decryption finishes when idle.
   */
  const decryptPremiumPackBlob = useCallback(
    async (
      resourceId: string,
      options?: {
        requiresServerValidation?: boolean;
        targetDomainId?: DomainId;
        forceServerValidation?: boolean;
      },
    ): Promise<DecryptLicensedBlobResult> => {
      const envelope = await readEncryptedLessonEnvelope(resourceId);
      if (!envelope) {
        return {
          ok: false,
          reason: 'invalid_envelope',
          error: 'هذه الحزمة غير محفوظة محلياً بعد.',
        };
      }

      const methodoDesc = isValidMethodologyUnitId(resourceId)
        ? getMethodologyUnitDescriptor(resourceId)
        : null;
      const premiumPackDesc = isValidPremiumLessonPackId(resourceId)
        ? getPremiumLessonPackDescriptor(resourceId)
        : null;

      const defaultRequiresServerValidation =
        resourceId === FULL_CORE_RESOURCE_ID ||
        Boolean(premiumPackDesc) ||
        (methodoDesc ? !methodoDesc.isFreeTier : false);

      const requiresServerLicenseValidation =
        options?.requiresServerValidation ?? defaultRequiresServerValidation;
      const targetDomainId = options?.targetDomainId ?? premiumPackDesc?.domainId;

      try {
        return await decryptBlobAfterServerValidation({
          envelope,
          expectedResourceId: resourceId,
          requiresServerLicenseValidation,
          token: getInMemoryEntitlementToken(),
          deviceId: getClientDeviceId(),
          targetDomainId,
          forceServerRevalidation: options?.forceServerValidation,
          existingKeyHandle: keyMemoryGuard.getKeyHandle(),
        });
      } finally {
        if (!keyMemoryGuard.hasActiveDownloadSessions()) {
          await keyMemoryGuard.purge('crypto_operation_completed', {
            clearValidationCache: false,
          });
        }
      }
    },
    [keyMemoryGuard],
  );

  const readEncryptedLessonOffline = useCallback(
    async <T = unknown,>(
      lessonId: string,
    ): Promise<{ ok: true; data: T } | { ok: false; error: string }> => {
      try {
        const decrypted = await decryptPremiumPackBlob(lessonId);
        if (!decrypted.ok) {
          return { ok: false, error: decrypted.error };
        }
        return { ok: true, data: JSON.parse(decrypted.text) as T };
      } catch {
        return { ok: false, error: 'حدث خطأ أثناء قراءة الدرس المشفّر.' };
      }
    },
    [decryptPremiumPackBlob],
  );

  const readDecryptedMethodologyUnit = useCallback(
    async <T = MethodologyUnitPayload,>(
      unitId: MethodologyUnitId,
    ): Promise<{ ok: true; payload: T } | { ok: false; error: string }> => {
      const res = await readEncryptedLessonOffline<T>(unitId);
      if (!res.ok) return res;
      return { ok: true, payload: res.data };
    },
    [readEncryptedLessonOffline],
  );

  const readDecryptedPremiumLessonPack = useCallback(
    async (
      packId: PremiumLessonPackId,
    ): Promise<
      { ok: true; payload: PremiumLessonPackPayload } | { ok: false; error: string }
    > => {
      const res = await readEncryptedLessonOffline<PremiumLessonPackPayload>(packId);
      if (!res.ok) return res;
      return { ok: true, payload: res.data };
    },
    [readEncryptedLessonOffline],
  );

  const readDecryptedPremiumChapter = useCallback(
    async (
      chapterId: ProgramChapterId,
    ): Promise<
      { ok: true; chapter: Layer1PremiumChapterEntry } | { ok: false; error: string }
    > => {
      // 1. Try modular pack containing this chapter first
      const packId = findPremiumPackForChapter(chapterId);
      if (packId) {
        const packRes = await readDecryptedPremiumLessonPack(packId);
        if (packRes.ok && packRes.payload.chapters[chapterId]) {
          return { ok: true, chapter: packRes.payload.chapters[chapterId] };
        }
      }
      // 2. Fallback to full Layer 1 encrypted core pack
      const coreRes =
        await readEncryptedLessonOffline<Layer1PremiumCorePack>(FULL_CORE_RESOURCE_ID);
      if (coreRes.ok && coreRes.data.chapters?.[chapterId]) {
        return { ok: true, chapter: coreRes.data.chapters[chapterId] };
      }
      return {
        ok: false,
        error: 'هذا الدرس البريميوم غير محمّل محلياً بعد أو لم يُفكّ تشفيره على هذا الجهاز.',
      };
    },
    [readDecryptedPremiumLessonPack, readEncryptedLessonOffline],
  );

  /**
   * Top-level resumable premium pack downloader exposed on `AppSessionContext`.
   * Uses `fetch` with HTTP `Range` headers (`< 1 MB` chunks) and persists progress
   * in `localStorage` + `IndexedDB`. When `decryptAfterDownload` is enabled, locally
   * decrypts the blob via `crypto.subtle` ONLY after server license validation via
   * the Android Keystore bridge succeeds.
   */
  const downloadPremiumPack = useCallback(
    async (
      packId: PremiumLessonPackId | 'premium-core' = 'premium-core',
      options?: DownloadPremiumPackOptions,
    ): Promise<DownloadPremiumPackResult> => {
      const chunkSizeBytes = clampChunkSizeUnder1MB(
        options?.chunkSizeBytes,
        PREMIUM_LESSON_CHUNK_BYTES,
      );
      const resourceId =
        packId === 'premium-core' ? FULL_CORE_RESOURCE_ID : packId;

      const dlResult =
        packId === 'premium-core'
          ? await downloadFullPremiumCorePack({ chunkSizeBytes })
          : await downloadPremiumLessonPack(packId, { chunkSizeBytes });

      if (!dlResult.ok) {
        return {
          ok: false,
          packId,
          error: dlResult.error ?? 'تعذّر تحميل حزمة الدروس البريميوم.',
        };
      }

      if (options?.decryptAfterDownload) {
        const decrypted = await decryptPremiumPackBlob(resourceId, {
          requiresServerValidation: true,
          forceServerValidation: options.forceServerValidation,
        });
        if (!decrypted.ok) {
          return {
            ok: false,
            packId,
            error: decrypted.error,
          };
        }
        return {
          ok: true,
          packId,
          resourceId,
          chunkSizeBytes,
          decryptedBlob: decrypted.blob,
          validatedByServer: decrypted.validatedByServer,
          keySource: decrypted.keySource,
        };
      }

      return {
        ok: true,
        packId,
        resourceId,
        chunkSizeBytes,
      };
    },
    [decryptPremiumPackBlob, downloadFullPremiumCorePack, downloadPremiumLessonPack],
  );

  /**
   * Fetches lesson or methodology content units in chunks strictly smaller than 1 MB,
   * persisting resumable checkpoints in `localStorage` and partial buffers in `IndexedDB`
   * so network drops recover cleanly without restarting from byte 0. Decrypts locally via
   * `crypto.subtle` after server license validation (for premium units).
   */
  const loadContentUnit = useCallback(
    async <T = unknown,>(
      unitId: ContentUnitId,
      options?: LoadContentUnitOptions,
    ): Promise<LoadContentUnitResult<T>> => {
      const chunkSizeBytes = clampChunkSizeUnder1MB(options?.chunkSizeBytes);

      // 1. Modular methodology unit (< 1 MB)
      if (isValidMethodologyUnitId(unitId)) {
        const desc = getMethodologyUnitDescriptor(unitId);
        const requiresServerValidation = desc ? !desc.isFreeTier : true;
        const existingEnvelope = options?.forceRefresh
          ? null
          : await readEncryptedLessonEnvelope(unitId);
        let fromCache = Boolean(existingEnvelope);

        if (!existingEnvelope) {
          const dl = await downloadMethodologyUnit(unitId, { chunkSizeBytes });
          if (!dl.ok) {
            return {
              ok: false,
              unitId,
              error: dl.error ?? 'تعذّر تحميل وحدة المنهجية.',
            };
          }
          fromCache = false;
        }

        const decrypted = await decryptPremiumPackBlob(unitId, {
          requiresServerValidation,
          forceServerValidation: options?.forceServerValidation,
        });
        if (!decrypted.ok) {
          return { ok: false, unitId, error: decrypted.error };
        }

        return {
          ok: true,
          unitId,
          resourceId: unitId,
          data: JSON.parse(decrypted.text) as T,
          blob: decrypted.blob,
          fromCache,
          chunkSizeBytes,
          validatedByServer: decrypted.validatedByServer,
          keySource: decrypted.keySource,
          hardwareBacked: decrypted.hardwareBacked,
        };
      }

      // 2. Modular premium lesson pack (< 1 MB) or consolidated Layer 1 core pack
      if (unitId === 'premium-core' || isValidPremiumLessonPackId(unitId)) {
        const resourceId =
          unitId === 'premium-core' ? FULL_CORE_RESOURCE_ID : unitId;
        const existingEnvelope = options?.forceRefresh
          ? null
          : await readEncryptedLessonEnvelope(resourceId);
        let fromCache = Boolean(existingEnvelope);

        if (!existingEnvelope) {
          const dl = await downloadPremiumPack(unitId, { chunkSizeBytes });
          if (!dl.ok) {
            return { ok: false, unitId, error: dl.error };
          }
          fromCache = false;
        }

        const decrypted = await decryptPremiumPackBlob(resourceId, {
          requiresServerValidation: true,
          forceServerValidation: options?.forceServerValidation,
        });
        if (!decrypted.ok) {
          return { ok: false, unitId, error: decrypted.error };
        }

        return {
          ok: true,
          unitId,
          resourceId,
          data: JSON.parse(decrypted.text) as T,
          blob: decrypted.blob,
          fromCache,
          chunkSizeBytes,
          validatedByServer: decrypted.validatedByServer,
          keySource: decrypted.keySource,
          hardwareBacked: decrypted.hardwareBacked,
        };
      }

      // 3. Individual premium chapter (`u4..u11`) -> resolves owning `< 1 MB` modular pack
      if (isPremiumCoreChapter(unitId)) {
        const owningPackId = findPremiumPackForChapter(unitId);
        if (!owningPackId) {
          return {
            ok: false,
            unitId,
            error: 'تعذّر تحديد حزمة الدروس الخاصة بهذه الوحدة.',
          };
        }

        const existingEnvelope = options?.forceRefresh
          ? null
          : await readEncryptedLessonEnvelope(owningPackId);
        let fromCache = Boolean(existingEnvelope);

        if (!existingEnvelope) {
          const dl = await downloadPremiumPack(owningPackId, { chunkSizeBytes });
          if (!dl.ok) {
            return { ok: false, unitId, error: dl.error };
          }
          fromCache = false;
        }

        const decrypted = await decryptPremiumPackBlob(owningPackId, {
          requiresServerValidation: true,
          forceServerValidation: options?.forceServerValidation,
        });
        if (!decrypted.ok) {
          return { ok: false, unitId, error: decrypted.error };
        }

        const packPayload = JSON.parse(decrypted.text) as PremiumLessonPackPayload;
        const chapter = packPayload.chapters?.[unitId];
        if (!chapter) {
          return {
            ok: false,
            unitId,
            error: 'محتوى هذه الوحدة غير موجود داخل الحزمة المحمّلة.',
          };
        }

        const chapterBlob = new Blob([JSON.stringify(chapter)], {
          type: 'application/json; charset=utf-8',
        });

        return {
          ok: true,
          unitId,
          resourceId: owningPackId,
          data: chapter as unknown as T,
          blob: chapterBlob,
          fromCache,
          chunkSizeBytes,
          validatedByServer: decrypted.validatedByServer,
          keySource: decrypted.keySource,
          hardwareBacked: decrypted.hardwareBacked,
        };
      }

      return {
        ok: false,
        unitId,
        error: 'معرّف وحدة المحتوى غير صالح أو غير مدعوم.',
      };
    },
    [decryptPremiumPackBlob, downloadMethodologyUnit, downloadPremiumPack],
  );

  const getContentUnitCheckpoint = useCallback(
    (unitId: string): ResumableUnitCheckpoint | null => {
      const resourceId =
        unitId === 'premium-core' ? FULL_CORE_RESOURCE_ID : unitId;
      return readResumableUnitCheckpoint(resourceId);
    },
    [],
  );

  const methodologySync = useMemo<MethodologyResumableSyncApi>(
    () => ({
      units,
      loadingManifest,
      keystoreState,
      refreshManifestAndVault,
      syncKeystoreKeyAfterActivation,
      downloadMethodologyUnit,
      pauseMethodologyUnitDownload,
      deleteMethodologyUnit,
      readDecryptedMethodologyUnit,
      encryptAndStoreLessonOffline,
      readEncryptedLessonOffline,
      wipeEncryptedLessonVault,
    }),
    [
      units,
      loadingManifest,
      keystoreState,
      refreshManifestAndVault,
      syncKeystoreKeyAfterActivation,
      downloadMethodologyUnit,
      pauseMethodologyUnitDownload,
      deleteMethodologyUnit,
      readDecryptedMethodologyUnit,
      encryptAndStoreLessonOffline,
      readEncryptedLessonOffline,
      wipeEncryptedLessonVault,
    ],
  );

  const premiumLessonsSync = useMemo<PremiumLessonsChunkedSyncApi>(
    () => ({
      packs: premiumPacks,
      fullCorePack,
      loadingManifest: loadingPremiumManifest,
      keystoreState,
      refreshManifestAndVault: refreshPremiumLessonsManifestAndVault,
      downloadPremiumLessonPack,
      pausePremiumLessonPackDownload,
      deletePremiumLessonPack,
      readDecryptedPremiumLessonPack,
      downloadFullPremiumCorePack,
      pauseFullPremiumCorePackDownload,
      deleteFullPremiumCorePack,
      readDecryptedPremiumChapter,
      wipeEncryptedLessonVault,
    }),
    [
      premiumPacks,
      fullCorePack,
      loadingPremiumManifest,
      keystoreState,
      refreshPremiumLessonsManifestAndVault,
      downloadPremiumLessonPack,
      pausePremiumLessonPackDownload,
      deletePremiumLessonPack,
      readDecryptedPremiumLessonPack,
      downloadFullPremiumCorePack,
      pauseFullPremiumCorePackDownload,
      deleteFullPremiumCorePack,
      readDecryptedPremiumChapter,
      wipeEncryptedLessonVault,
    ],
  );

  const value = useMemo<AppSessionContextValue>(
    () => ({
      floatingBubble,
      showFloatingBubble,
      dismissFloatingBubble,
      subscription,
      settingsModal: subscription.settingsModal,
      registerOnEntitlementDropped,
      methodologySync,
      premiumLessonsSync,
      downloadPremiumPack,
      decryptPremiumPackBlob,
      loadContentUnit,
      getContentUnitCheckpoint,
      purgeEncryptionKeysFromMemory,
      getKeyMemoryAudit,
    }),
    [
      floatingBubble,
      showFloatingBubble,
      dismissFloatingBubble,
      subscription,
      registerOnEntitlementDropped,
      methodologySync,
      premiumLessonsSync,
      downloadPremiumPack,
      decryptPremiumPackBlob,
      loadContentUnit,
      getContentUnitCheckpoint,
      purgeEncryptionKeysFromMemory,
      getKeyMemoryAudit,
    ],
  );

  return (
    <AppSessionContext.Provider value={value}>
      {children}
    </AppSessionContext.Provider>
  );
}

export function useAppSession(): AppSessionContextValue {
  const ctx = useContext(AppSessionContext);
  if (!ctx) {
    throw new Error('useAppSession must be used inside <AppSessionProvider>.');
  }
  return ctx;
}
