// src/components/OfflineStorageManagerPanel.tsx
// 3-Layer Offline Storage & Download Manager (Web + Android APK ready):
//   - Layer 1: Free Core (u1..u3 built-in) vs Premium Core Pack (u4..u11, < 1 MB resumable + SHA-256 + encrypted)
//   - Layer 2: Scientific Plates & Diagrams downloaded on-demand per unit into Cache API
//   - Layer 3: Captain Audio Voice-Over (optional per pack, never forced during activation)

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Database,
  Download,
  HardDrive,
  Image as ImageIcon,
  KeyRound,
  Layers,
  Loader2,
  Lock,
  Pause,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Volume2,
  Wifi,
} from 'lucide-react';
import { useAppSession } from '../context/AppSessionContext';
import type { MethodologyUnitId } from '../lib/methodologyPackEngine';
import type { PremiumLessonPackId } from '../lib/premiumLessonPackEngine';
import { NATIONAL_DOMAINS, type DomainId, type ProgramChapterId } from '../data/nationalProgramData';
import {
  clearLayer2UnitPlates,
  clearLayer3AudioPack,
  downloadLayer2UnitPlates,
  downloadLayer3AudioPack,
  fetchServerPacksManifest,
  getAllLayer2PlatesCacheStatuses,
  getAllLayer3AudioCacheStatuses,
  getBrowserStorageQuotaEstimate,
  getLayer1PackStatus,
  wipeLayer1PremiumCorePack,
  type Layer1DownloadProgress,
  type Layer1PackStatus,
  type MediaCacheStatus,
  type MediaDownloadProgress,
  type ServerPacksManifest,
} from '../lib/contentStorageAdapter';
import {
  buildLayer2UnitPlatesCatalog,
  buildLayer3AudioPacksCatalog,
  estimateAlgerian3gDurationAr,
  formatBytesAr,
  type AudioPackId,
} from '../lib/threeLayerContent';

interface OfflineStorageManagerPanelProps {
  isSubscriptionActive: boolean;
  onGoToSubscriptionTab: () => void;
}

function formatArabicPlatesCount(count: number): string {
  if (count === 1) return 'لوحة علمية واحدة';
  if (count === 2) return 'لوحتان علميتان';
  if (count >= 3 && count <= 10) return `${count} لوحات علمية`;
  return `${count} لوحة علمية`;
}

function formatArabicClipsCount(count: number): string {
  if (count === 1) return 'مقطع صوتي واحد';
  if (count === 2) return 'مقطعان صوتيان';
  if (count >= 3 && count <= 10) return `${count} مقاطع صوتية`;
  return `${count} مقطع صوتي`;
}

export function OfflineStorageManagerPanel({
  isSubscriptionActive,
  onGoToSubscriptionTab,
}: OfflineStorageManagerPanelProps) {
  const layer2Catalog = useMemo(() => buildLayer2UnitPlatesCatalog(), []);
  const layer3Catalog = useMemo(() => buildLayer3AudioPacksCatalog(), []);

  const [manifest, setManifest] = useState<ServerPacksManifest | null>(null);
  const [layer1Status, setLayer1Status] = useState<Layer1PackStatus | null>(null);
  const [layer2Statuses, setLayer2Statuses] = useState<
    Partial<Record<ProgramChapterId, MediaCacheStatus>>
  >({});
  const [layer3Statuses, setLayer3Statuses] = useState<
    Partial<Record<AudioPackId, MediaCacheStatus>>
  >({});
  const [quota, setQuota] = useState<{ usageBytes: number; quotaBytes: number } | null>(null);
  const [selectedDomainFilter, setSelectedDomainFilter] = useState<DomainId | 'all'>('all');

  // Active download states & abort controllers
  const [layer1Downloading, setLayer1Downloading] = useState(false);
  const [layer1Progress, setLayer1Progress] = useState<Layer1DownloadProgress | null>(null);
  const [layer1Message, setLayer1Message] = useState<{
    tone: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);
  const layer1AbortRef = useRef<AbortController | null>(null);

  const [activePlateDownloads, setActivePlateDownloads] = useState<
    Partial<Record<ProgramChapterId, MediaDownloadProgress>>
  >({});
  const plateAbortRefs = useRef<Partial<Record<ProgramChapterId, AbortController>>>({});

  const [activeAudioDownloads, setActiveAudioDownloads] = useState<
    Partial<Record<AudioPackId, MediaDownloadProgress>>
  >({});
  const audioAbortRefs = useRef<Partial<Record<AudioPackId, AbortController>>>({});

  const { methodologySync, premiumLessonsSync } = useAppSession();
  const { refreshManifestAndVault } = methodologySync;
  const { refreshManifestAndVault: refreshPremiumLessonsManifestAndVault } =
    premiumLessonsSync;
  const [verifyingMethodoId, setVerifyingMethodoId] =
    useState<MethodologyUnitId | null>(null);
  const [methodoVerifyFeedback, setMethodoVerifyFeedback] = useState<
    Partial<Record<MethodologyUnitId, { ok: boolean; text: string }>>
  >({});
  const [verifyingLessonPackId, setVerifyingLessonPackId] =
    useState<PremiumLessonPackId | null>(null);
  const [lessonPackVerifyFeedback, setLessonPackVerifyFeedback] = useState<
    Partial<Record<PremiumLessonPackId, { ok: boolean; text: string }>>
  >({});

  const refreshAllStatuses = useCallback(async () => {
    const [m, l1, l2, l3, q] = await Promise.all([
      fetchServerPacksManifest(),
      getLayer1PackStatus(),
      getAllLayer2PlatesCacheStatuses(),
      getAllLayer3AudioCacheStatuses(),
      getBrowserStorageQuotaEstimate(),
      refreshManifestAndVault(),
      refreshPremiumLessonsManifestAndVault(),
    ]);
    if (m) setManifest(m);
    setLayer1Status(l1);
    setLayer2Statuses(l2);
    setLayer3Statuses(l3);
    setQuota(q);
  }, [refreshManifestAndVault, refreshPremiumLessonsManifestAndVault]);

  const handleVerifyDecryptedPremiumPack = async (packId: PremiumLessonPackId) => {
    setVerifyingLessonPackId(packId);
    const res = await premiumLessonsSync.readDecryptedPremiumLessonPack(packId);
    setVerifyingLessonPackId(null);
    if (!res.ok) {
      setLessonPackVerifyFeedback((prev) => ({
        ...prev,
        [packId]: { ok: false, text: res.error },
      }));
      return;
    }
    setLessonPackVerifyFeedback((prev) => ({
      ...prev,
      [packId]: {
        ok: true,
        text: `تم فك تشفير الحزمة محلياً بـ AES-256-GCM بنجاح (${res.payload.chapterCount} وحدة دراسية مرتبطة بهذا الجهاز).`,
      },
    }));
  };

  const handleVerifyDecryptedMethodoUnit = async (unitId: MethodologyUnitId) => {
    setVerifyingMethodoId(unitId);
    const res = await methodologySync.readDecryptedMethodologyUnit(unitId);
    setVerifyingMethodoId(null);
    if (!res.ok) {
      setMethodoVerifyFeedback((prev) => ({
        ...prev,
        [unitId]: { ok: false, text: res.error },
      }));
      return;
    }
    setMethodoVerifyFeedback((prev) => ({
      ...prev,
      [unitId]: {
        ok: true,
        text: `تم فك تشفير الوحدة بنجاح عبر crypto.subtle (${res.payload.itemCount} عنصر منهجي سليم).`,
      },
    }));
  };

  useEffect(() => {
    void refreshAllStatuses();
    return () => {
      layer1AbortRef.current?.abort();
      for (const ctrl of Object.values(plateAbortRefs.current)) {
        ctrl?.abort();
      }
      for (const ctrl of Object.values(audioAbortRefs.current)) {
        ctrl?.abort();
      }
    };
  }, [refreshAllStatuses]);

  // Layer 1 actions (routed via AppSessionContext chunked Range + Keystore AES-256-GCM)
  const fullCore = premiumLessonsSync.fullCorePack;
  const isLayer1Busy =
    layer1Downloading ||
    fullCore.status === 'downloading' ||
    fullCore.status === 'verifying' ||
    fullCore.status === 'encrypting';
  const isLayer1Installed = Boolean(
    fullCore.isEncryptedLocally || layer1Status?.installed,
  );
  const layer1PartialResumeBytes =
    fullCore.status === 'paused'
      ? fullCore.receivedBytes
      : (layer1Status?.partialResumeBytes ?? 0);

  const handleDownloadLayer1 = async () => {
    if (isLayer1Busy) return;
    if (!isSubscriptionActive) {
      setLayer1Message({
        tone: 'info',
        text: 'فعّل اشتراكك السنوي أولاً لتحميل الحزمة الأساسية المتميزة (و4–و11).',
      });
      return;
    }

    setLayer1Downloading(true);
    setLayer1Message(null);

    const res = await premiumLessonsSync.downloadFullPremiumCorePack();
    setLayer1Downloading(false);

    if (!res.ok) {
      setLayer1Message({
        tone: 'error',
        text: res.error ?? 'تعذّر تحميل الحزمة الأساسية.',
      });
      await refreshAllStatuses();
      return;
    }

    setLayer1Message({
      tone: 'success',
      text: 'تم التحميل المقسّم عبر Range والتحقق من SHA-256 وتشفير الحزمة (و4–و11) بـ AES-256-GCM المرتبط بجهازك بنجاح.',
    });
    await refreshAllStatuses();
  };

  const handleAbortLayer1 = () => {
    layer1AbortRef.current?.abort();
    premiumLessonsSync.pauseFullPremiumCorePackDownload();
  };

  const handleWipeLayer1 = async () => {
    await Promise.all([
      wipeLayer1PremiumCorePack(),
      premiumLessonsSync.deleteFullPremiumCorePack(),
    ]);
    setLayer1Progress(null);
    setLayer1Message({
      tone: 'info',
      text: 'تم مسح الحزمة الأساسية المتميزة من التخزين المحلي المشفّر.',
    });
    await refreshAllStatuses();
  };

  // Layer 2 actions (per-unit plates)
  const handleDownloadUnitPlates = async (chapterId: ProgramChapterId) => {
    if (activePlateDownloads[chapterId]) return;
    const controller = new AbortController();
    plateAbortRefs.current[chapterId] = controller;

    setActivePlateDownloads((prev) => ({
      ...prev,
      [chapterId]: { completed: 0, total: 1, skippedCached: 0, failed: 0, percent: 0 },
    }));

    await downloadLayer2UnitPlates(chapterId, {
      signal: controller.signal,
      onProgress: (p) => {
        setActivePlateDownloads((prev) => ({ ...prev, [chapterId]: p }));
      },
    });

    delete plateAbortRefs.current[chapterId];
    setActivePlateDownloads((prev) => {
      const next = { ...prev };
      delete next[chapterId];
      return next;
    });
    await refreshAllStatuses();
  };

  const handleCancelUnitPlates = (chapterId: ProgramChapterId) => {
    plateAbortRefs.current[chapterId]?.abort();
  };

  const handleClearUnitPlates = async (chapterId: ProgramChapterId) => {
    await clearLayer2UnitPlates(chapterId);
    await refreshAllStatuses();
  };

  // Layer 3 actions (per-pack audio)
  const handleDownloadAudioPack = async (packId: AudioPackId) => {
    if (activeAudioDownloads[packId]) return;
    const controller = new AbortController();
    audioAbortRefs.current[packId] = controller;

    setActiveAudioDownloads((prev) => ({
      ...prev,
      [packId]: { completed: 0, total: 1, skippedCached: 0, failed: 0, percent: 0 },
    }));

    await downloadLayer3AudioPack(packId, {
      signal: controller.signal,
      onProgress: (p) => {
        setActiveAudioDownloads((prev) => ({ ...prev, [packId]: p }));
      },
    });

    delete audioAbortRefs.current[packId];
    setActiveAudioDownloads((prev) => {
      const next = { ...prev };
      delete next[packId];
      return next;
    });
    await refreshAllStatuses();
  };

  const handleCancelAudioPack = (packId: AudioPackId) => {
    audioAbortRefs.current[packId]?.abort();
  };

  const handleClearAudioPack = async (packId: AudioPackId) => {
    await clearLayer3AudioPack(packId);
    await refreshAllStatuses();
  };

  // Aggregated offline summary
  const totalPlatesCached = useMemo(
    () =>
      Object.values(layer2Statuses).reduce(
        (sum, st) => sum + (st?.cachedCount ?? 0),
        0,
      ),
    [layer2Statuses],
  );
  const totalPlatesAvailable = useMemo(
    () => layer2Catalog.reduce((sum, item) => sum + item.plateCount, 0),
    [layer2Catalog],
  );
  const totalAudioCached = useMemo(
    () =>
      Object.values(layer3Statuses).reduce(
        (sum, st) => sum + (st?.cachedCount ?? 0),
        0,
      ),
    [layer3Statuses],
  );
  const totalAudioAvailable = useMemo(
    () => layer3Catalog.reduce((sum, item) => sum + item.clipCount, 0),
    [layer3Catalog],
  );

  const filteredLayer2 = useMemo(
    () =>
      selectedDomainFilter === 'all'
        ? layer2Catalog
        : layer2Catalog.filter((item) => item.domainId === selectedDomainFilter),
    [layer2Catalog, selectedDomainFilter],
  );

  const layer1RawBytes = manifest?.layer1.rawBytes ?? 48 * 1024;
  const layer1GzipBytes = manifest?.layer1.gzipBytes ?? 18 * 1024;

  return (
    <div data-testid="offline-storage-manager-panel" className="space-y-4">
      {/* Architecture Overview & Storage Meter */}
      <section
        aria-label="ملخص بنية التخزين ذات 3 طبقات"
        className="rounded-2xl border border-stone-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex flex-wrap items-start justify-between gap-2.5">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-teal-800 dark:text-teal-300">
              <Layers className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>بنية التخزين الذكي ذات 3 طبقات (جاهزة للـ 3G والأوفلاين)</span>
            </div>
            <p className="text-xs leading-relaxed text-stone-600 dark:text-slate-300">
              الوحدات المجانية (و1–و3) مدمجة مجاناً. عند التفعيل لا تُحمَّل إلا الحزمة النصية
              الأساسية (أقل من 1 م.ب)، بينما تبقى اللوحات العلمية والصوتيات اختيارية حسب الوحدة لتوفير الإنترنت.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void refreshAllStatuses()}
            aria-label="تحديث حالة التخزين المحلي"
            className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-stone-200 bg-stone-50 px-2.5 text-[11px] font-bold text-stone-700 transition-colors hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>تحديث</span>
          </button>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2">
          <div className="rounded-xl border border-stone-200/80 bg-[#FAFAF9] p-2.5 dark:border-slate-800 dark:bg-slate-950/70">
            <div className="text-[10px] font-bold text-stone-500 dark:text-slate-400">
              طبقة 1 · النصوص
            </div>
            <div className="mt-0.5 text-xs font-extrabold text-stone-900 tabular-nums dark:text-white">
              {layer1Status?.installed ? 'مفعّلة أوفلاين' : 'و1–و3 مدمجة'}
            </div>
            <div className="text-[10px] font-semibold text-teal-700 tabular-nums dark:text-teal-400">
              حزمة و4–و11: {formatBytesAr(layer1GzipBytes)}
            </div>
          </div>

          <div className="rounded-xl border border-stone-200/80 bg-[#FAFAF9] p-2.5 dark:border-slate-800 dark:bg-slate-950/70">
            <div className="text-[10px] font-bold text-stone-500 dark:text-slate-400">
              طبقة 2 · اللوحات
            </div>
            <div className="mt-0.5 text-xs font-extrabold text-stone-900 tabular-nums dark:text-white">
              {totalPlatesCached} / {totalPlatesAvailable}
            </div>
            <div className="text-[10px] font-semibold text-stone-500 dark:text-slate-400">
              محفوظة بالوحدة
            </div>
          </div>

          <div className="rounded-xl border border-stone-200/80 bg-[#FAFAF9] p-2.5 dark:border-slate-800 dark:bg-slate-950/70">
            <div className="text-[10px] font-bold text-stone-500 dark:text-slate-400">
              طبقة 3 · الصوتيات
            </div>
            <div className="mt-0.5 text-xs font-extrabold text-stone-900 tabular-nums dark:text-white">
              {totalAudioCached} / {totalAudioAvailable}
            </div>
            <div className="text-[10px] font-semibold text-stone-500 dark:text-slate-400">
              {quota ? `مستخدم: ${formatBytesAr(quota.usageBytes)}` : 'اختياري'}
            </div>
          </div>
        </div>

        {layer1Status?.clockRollbackDetected && (
          <div
            role="alert"
            className="mt-3 flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 p-2.5 text-xs font-semibold text-rose-900 dark:border-rose-500/40 dark:bg-rose-950/40 dark:text-rose-200"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
            <span>
              تم رصد تراجع غير طبيعي في تاريخ الجهاز. أعد ضبط التاريخ التلقائي لتفادي توقف الرخصة الأوفلاين.
            </span>
          </div>
        )}
      </section>

      {/* ====================================================================
       * LAYER 1: CORE TEXT PACK (FREE u1..u3 BUILT-IN vs PREMIUM u4..u11 < 1 MB)
       * ==================================================================== */}
      <section
        aria-label="الطبقة 1: الحزمة الأساسية المتميزة"
        data-testid="layer1-core-pack-section"
        className="rounded-2xl border border-stone-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-xs font-extrabold text-stone-950 dark:text-white">
                <Database className="h-4 w-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                <span>الطبقة 1 · الحزمة الأساسية المتميزة (و4 – و11)</span>
              </span>
              <span className="rounded-md bg-teal-50 px-1.5 py-0.5 text-[10px] font-extrabold text-teal-800 tabular-nums dark:bg-teal-500/15 dark:text-teal-300">
                {formatBytesAr(layer1RawBytes)} · {estimateAlgerian3gDurationAr(layer1RawBytes)}
              </span>
            </div>
            <p className="text-[11px] leading-relaxed text-stone-500 dark:text-slate-400">
              تحميل واحد سريع وقابل للاستئناف (HTTP Range) مع تحقق SHA-256 وتشفير محلي (
              {layer1Status?.storageEngine === 'android_sqlcipher_keystore'
                ? 'SQLCipher + Android Keystore'
                : 'IndexedDB + AES-256-GCM'}
              ).
            </p>
          </div>

          {isLayer1Installed ? (
            <span
              data-testid="layer1-installed-badge"
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1 text-[11px] font-extrabold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300"
            >
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>محفوظة ومشفّرة</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-lg bg-stone-100 px-2 py-1 text-[11px] font-bold text-stone-600 dark:bg-slate-800 dark:text-slate-300">
              {isSubscriptionActive ? 'جاهزة للتحميل' : 'مقفلة (و1–و3 مجانية)'}
            </span>
          )}
        </div>

        {/* Free vs Premium split chips + Android Keystore device binding badge */}
        <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
          <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50/70 px-2 py-1 font-bold text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-950/30 dark:text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>مجاني مدمج: و1 · و2 · و3</span>
          </span>
          <span
            data-testid="premium-lessons-keystore-badge"
            className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50/70 px-2 py-1 font-bold text-teal-900 dark:border-teal-500/30 dark:bg-teal-950/30 dark:text-teal-200"
          >
            <KeyRound className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {premiumLessonsSync.keystoreState.source === 'android_keystore_capacitor'
                ? 'AES-256-GCM · Android Keystore (مرتبط بالجهاز)'
                : 'AES-256-GCM · Web Crypto مرتبط ببصمة الجهاز'}
            </span>
            {premiumLessonsSync.keystoreState.deviceFingerprint && (
              <span className="font-mono text-[10px] opacity-80" dir="ltr">
                ({premiumLessonsSync.keystoreState.deviceFingerprint.slice(0, 8)})
              </span>
            )}
          </span>
        </div>

        {/* Live chunked Range download progress bar */}
        {(isLayer1Busy || fullCore.status === 'paused') && (
          <div className="mt-3 space-y-1.5 rounded-xl border border-teal-200 bg-teal-50/50 p-3 dark:border-teal-500/30 dark:bg-teal-950/30">
            <div className="flex items-center justify-between text-[11px] font-bold text-teal-900 dark:text-teal-200">
              <span>
                {fullCore.status === 'verifying' || layer1Progress?.phase === 'verifying'
                  ? 'جاري التحقق من سلامة SHA-256...'
                  : fullCore.status === 'encrypting' || layer1Progress?.phase === 'encrypting'
                    ? 'جاري التشفير بـ AES-256-GCM المرتبط بالجهاز...'
                    : fullCore.status === 'paused'
                      ? `متوقف مؤقتاً (${formatBytesAr(fullCore.receivedBytes)} / ${formatBytesAr(fullCore.totalBytes)}) · جاهز للاستئناف عبر Range`
                      : `تحميل مقسّم عبر Range (${fullCore.chunksCompleted} مقاطع)...`}
              </span>
              <span className="tabular-nums">
                {fullCore.percent || layer1Progress?.percent || 0}%
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-teal-100 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-teal-600 transition-all duration-200 dark:bg-teal-400"
                style={{ width: `${fullCore.percent || layer1Progress?.percent || 0}%` }}
              />
            </div>
          </div>
        )}

        {isLayer1Installed && (fullCore.sha256Hex || layer1Status?.sha256Hex) && (
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-stone-50 px-3 py-2 text-[11px] text-stone-600 dark:bg-slate-950/70 dark:text-slate-400">
            <span className="font-mono text-[10px]" dir="ltr">
              SHA-256: {(fullCore.sha256Hex ?? layer1Status?.sha256Hex ?? '').slice(0, 16)}…
            </span>
            <span className="font-bold tabular-nums">
              {fullCore.isEncryptedLocally ? fullCore.chapterCount : (layer1Status?.chapterCount ?? 8)} وحدات ·{' '}
              {formatBytesAr(
                fullCore.isEncryptedLocally ? fullCore.rawBytes : (layer1Status?.bytes ?? 0),
              )}
            </span>
          </div>
        )}

        {layer1Message && (
          <div
            role="status"
            className={`mt-2.5 rounded-xl px-3 py-2 text-xs font-semibold ${
              layer1Message.tone === 'success'
                ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200'
                : layer1Message.tone === 'error'
                  ? 'bg-rose-50 text-rose-900 dark:bg-rose-950/40 dark:text-rose-200'
                  : 'bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200'
            }`}
          >
            {layer1Message.text}
          </div>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {!isSubscriptionActive ? (
            <button
              type="button"
              data-testid="layer1-unlock-cta"
              onClick={onGoToSubscriptionTab}
              className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl bg-stone-900 px-3.5 py-2 text-xs font-extrabold text-white transition-colors hover:bg-stone-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>فعّل اشتراكك لتحميل الحزمة (أقل من 1 م.ب)</span>
            </button>
          ) : isLayer1Busy ? (
            <button
              type="button"
              onClick={handleAbortLayer1}
              className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-extrabold text-amber-900 transition-colors hover:bg-amber-100 dark:border-amber-500/40 dark:bg-amber-950/40 dark:text-amber-200"
            >
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
              <span>إيقاف مؤقت (قابل للاستئناف)</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                data-testid="layer1-download-btn"
                onClick={() => void handleDownloadLayer1()}
                className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {isLayer1Installed
                    ? 'إعادة التحقق وتحديث الحزمة'
                    : layer1PartialResumeBytes > 0
                      ? 'استئناف تحميل الحزمة الأساسية (Range)'
                      : 'تحميل كل الدروس البريميوم (مقسّم Range)'}
                </span>
              </button>
              {isLayer1Installed && (
                <button
                  type="button"
                  data-testid="layer1-wipe-btn"
                  onClick={() => void handleWipeLayer1()}
                  className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-bold text-stone-700 transition-colors hover:bg-rose-50 hover:text-rose-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>حذف النسخة المحلية</span>
                </button>
              )}
            </>
          )}
        </div>

        {/* Modular Premium Lesson Packs (Chunked Range per Pack + AES-GCM Keystore Binding) */}
        <div
          data-testid="premium-lessons-chunked-section"
          className="mt-4 border-t border-stone-100 pt-3.5 dark:border-slate-800"
        >
          <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5">
            <span className="text-[11px] font-extrabold text-stone-800 dark:text-slate-200">
              أو حمّل حزم الدروس البريميوم بشكل مقسّم حسب المجال (مقاطع Range 16 ك.ب)
            </span>
            <span className="text-[10px] font-bold text-teal-700 dark:text-teal-400">
              لا تُقرأ خارج الجهاز المرخّص
            </span>
          </div>

          <ul className="divide-y divide-stone-100 rounded-xl border border-stone-200/80 dark:divide-slate-800 dark:border-slate-800">
            {premiumLessonsSync.packs.map((pack) => {
              const isLocked = !isSubscriptionActive;
              const isBusy =
                pack.status === 'downloading' ||
                pack.status === 'verifying' ||
                pack.status === 'encrypting';
              const isEncrypted = pack.status === 'encrypted_offline';
              const isPaused = pack.status === 'paused';
              const verifyMsg = lessonPackVerifyFeedback[pack.id];

              return (
                <li
                  key={pack.id}
                  data-testid={`premium-lesson-pack-row-${pack.id}`}
                  className="flex flex-col gap-2 px-3 py-2.5"
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-extrabold text-teal-700 dark:text-teal-400">
                          {pack.codeAr}
                        </span>
                        <span className="truncate text-xs font-extrabold text-stone-900 dark:text-white">
                          {pack.titleAr}
                        </span>
                        {isEncrypted && (
                          <span
                            data-testid={`premium-lesson-encrypted-badge-${pack.id}`}
                            className="inline-flex items-center gap-0.5 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-extrabold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300"
                          >
                            <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                            <span>مشفّرة AES-GCM</span>
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] text-stone-500 dark:text-slate-400">
                        {pack.subtitleAr}
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-stone-500 tabular-nums dark:text-slate-400">
                        <span>
                          {pack.rawBytes > 0 ? formatBytesAr(pack.rawBytes) : 'أقل من 1 م.ب'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{pack.chapterCount} وحدة</span>
                        {pack.chunksCompleted > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{pack.chunksCompleted} مقاطع Range</span>
                          </>
                        )}
                        {isPaused && pack.totalBytes > 0 && (
                          <span className="font-bold text-amber-700 dark:text-amber-400">
                            (متوقف عند {formatBytesAr(pack.receivedBytes)} / {formatBytesAr(pack.totalBytes)})
                          </span>
                        )}
                      </div>

                      {(isBusy || isPaused) && (
                        <div className="mt-1.5 flex items-center gap-2">
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-stone-200 dark:bg-slate-800">
                            <div
                              className={`h-full rounded-full transition-all duration-150 ${
                                isPaused
                                  ? 'bg-amber-500 dark:bg-amber-400'
                                  : 'bg-teal-600 dark:bg-teal-400'
                              }`}
                              style={{ width: `${pack.percent}%` }}
                            />
                          </div>
                          <span className="text-[10px] font-extrabold text-teal-700 tabular-nums dark:text-teal-300">
                            {pack.status === 'verifying'
                              ? 'SHA-256'
                              : pack.status === 'encrypting'
                                ? 'AES-GCM'
                                : `${pack.percent}%`}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      {isLocked ? (
                        <button
                          type="button"
                          onClick={onGoToSubscriptionTab}
                          className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-amber-300/80 bg-amber-50 px-2.5 text-[11px] font-bold text-amber-900 hover:bg-amber-100 dark:border-amber-500/35 dark:bg-amber-950/30 dark:text-amber-200"
                        >
                          <Lock className="h-3 w-3" aria-hidden="true" />
                          <span>بالاشتراك</span>
                        </button>
                      ) : isBusy ? (
                        <button
                          type="button"
                          onClick={() =>
                            premiumLessonsSync.pausePremiumLessonPackDownload(pack.id)
                          }
                          className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 text-[11px] font-bold text-amber-900 dark:border-amber-500/40 dark:bg-amber-950/30 dark:text-amber-200"
                        >
                          <Pause className="h-3 w-3" aria-hidden="true" />
                          <span>إيقاف مؤقت</span>
                        </button>
                      ) : isEncrypted ? (
                        <>
                          <button
                            type="button"
                            data-testid={`premium-lesson-verify-${pack.id}`}
                            disabled={verifyingLessonPackId === pack.id}
                            onClick={() => void handleVerifyDecryptedPremiumPack(pack.id)}
                            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-teal-700/20 bg-teal-50 px-2.5 text-[11px] font-extrabold text-teal-800 transition-colors hover:bg-teal-100 disabled:opacity-60 dark:border-teal-500/30 dark:bg-teal-500/15 dark:text-teal-300"
                          >
                            {verifyingLessonPackId === pack.id ? (
                              <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                            ) : (
                              <KeyRound className="h-3 w-3" aria-hidden="true" />
                            )}
                            <span>تحقق من فك التشفير</span>
                          </button>
                          <button
                            type="button"
                            data-testid={`premium-lesson-delete-${pack.id}`}
                            onClick={() => {
                              setLessonPackVerifyFeedback((prev) => {
                                const next = { ...prev };
                                delete next[pack.id];
                                return next;
                              });
                              void premiumLessonsSync.deletePremiumLessonPack(pack.id);
                            }}
                            aria-label={`حذف حزمة ${pack.titleAr}`}
                            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-stone-200 bg-white px-2 text-[11px] font-bold text-stone-600 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
                          >
                            <Trash2 className="h-3 w-3" aria-hidden="true" />
                            <span>حذف</span>
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          data-testid={`premium-lesson-download-${pack.id}`}
                          onClick={() => {
                            setLessonPackVerifyFeedback((prev) => {
                              const next = { ...prev };
                              delete next[pack.id];
                              return next;
                            });
                            void premiumLessonsSync.downloadPremiumLessonPack(pack.id);
                          }}
                          className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-teal-700/20 bg-teal-50 px-2.5 text-[11px] font-extrabold text-teal-800 transition-colors hover:bg-teal-100 dark:border-teal-500/30 dark:bg-teal-500/15 dark:text-teal-300 dark:hover:bg-teal-500/25"
                        >
                          <Download className="h-3 w-3" aria-hidden="true" />
                          <span>{isPaused ? 'استئناف Range' : 'تحميل وتشفير'}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {pack.errorAr && (
                    <p
                      role="status"
                      className="rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-900 dark:bg-amber-950/40 dark:text-amber-200"
                    >
                      {pack.errorAr}
                    </p>
                  )}

                  {verifyMsg && (
                    <p
                      role="status"
                      data-testid={`premium-lesson-verify-result-${pack.id}`}
                      className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold ${
                        verifyMsg.ok
                          ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200'
                          : 'bg-rose-50 text-rose-900 dark:bg-rose-950/40 dark:text-rose-200'
                      }`}
                    >
                      {verifyMsg.text}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* ====================================================================
       * MODULAR METHODOLOGY UNITS (< 1 MB EACH · HTTP RANGE RESUME + CRYPTO.SUBTLE)
       * ==================================================================== */}
      <section
        aria-label="وحدات المنهجية المجزّأة القابلة للاستئناف والمشفّرة محلياً"
        data-testid="methodology-range-sync-section"
        className="rounded-2xl border border-stone-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-xs font-extrabold text-stone-950 dark:text-white">
                <BookOpen className="h-4 w-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                <span>وحدات المنهجية المجزّأة (أقل من 1 م.ب للوحدة)</span>
              </span>
              <span className="rounded-md bg-teal-50 px-1.5 py-0.5 text-[10px] font-extrabold text-teal-800 dark:bg-teal-500/15 dark:text-teal-300">
                HTTP Range · استئناف تلقائي
              </span>
            </div>
            <p className="text-[11px] leading-relaxed text-stone-500 dark:text-slate-400">
              محتوى المنهجية مقسّم إلى 5 وحدات خفيفة تُحمَّل بمقاطع Range (32 ك.ب) لاستئناف التحميل عند انقطاع الشبكة، وتُشفَّر محلياً بـ crypto.subtle (AES-256-GCM) بمفتاح غير قابل للاستخراج.
            </p>
          </div>

          <span
            data-testid="keystore-crypto-status-badge"
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-extrabold ${
              methodologySync.keystoreState.source === 'android_keystore_capacitor'
                ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300'
                : methodologySync.keystoreState.ready
                  ? 'bg-teal-50 text-teal-800 dark:bg-teal-500/15 dark:text-teal-300'
                  : 'bg-stone-100 text-stone-600 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            <KeyRound className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>
              {methodologySync.keystoreState.source === 'android_keystore_capacitor'
                ? 'Android Keystore (عتادي · غير قابل للاستخراج)'
                : methodologySync.keystoreState.ready
                  ? 'crypto.subtle AES-256-GCM · جاهز'
                  : 'بانتظار مفتاح التشفير'}
            </span>
          </span>
        </div>

        <ul className="mt-3 divide-y divide-stone-100 rounded-xl border border-stone-200/80 dark:divide-slate-800 dark:border-slate-800">
          {methodologySync.units.map((unit) => {
            const isLocked = !unit.isFreeTier && !isSubscriptionActive;
            const isBusy =
              unit.status === 'downloading' ||
              unit.status === 'verifying' ||
              unit.status === 'encrypting';
            const isEncrypted = unit.status === 'encrypted_offline';
            const isPaused = unit.status === 'paused';
            const verifyMsg = methodoVerifyFeedback[unit.id];

            return (
              <li
                key={unit.id}
                data-testid={`methodo-unit-row-${unit.id}`}
                className="flex flex-col gap-2 px-3 py-2.5"
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-extrabold text-teal-700 tabular-nums dark:text-teal-400">
                        م{unit.order}
                      </span>
                      <span className="truncate text-xs font-extrabold text-stone-900 dark:text-white">
                        {unit.titleAr}
                      </span>
                      {unit.isFreeTier ? (
                        <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                          مجاني
                        </span>
                      ) : (
                        <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
                          اشتراك
                        </span>
                      )}
                      {isEncrypted && (
                        <span
                          data-testid={`methodo-encrypted-badge-${unit.id}`}
                          className="inline-flex items-center gap-0.5 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-extrabold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300"
                        >
                          <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                          <span>مشفّرة أوفلاين</span>
                        </span>
                      )}
                    </div>

                    <p className="mt-0.5 text-[11px] text-stone-500 dark:text-slate-400">
                      {unit.subtitleAr}
                    </p>

                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-stone-500 tabular-nums dark:text-slate-400">
                      <span>{unit.rawBytes > 0 ? formatBytesAr(unit.rawBytes) : 'أقل من 1 م.ب'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{unit.itemCount} عنصر</span>
                      {unit.chunksCompleted > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{unit.chunksCompleted} مقاطع Range</span>
                        </>
                      )}
                      {isPaused && unit.totalBytes > 0 && (
                        <span className="font-bold text-amber-700 dark:text-amber-400">
                          (متوقف عند {formatBytesAr(unit.receivedBytes)} / {formatBytesAr(unit.totalBytes)})
                        </span>
                      )}
                    </div>

                    {(isBusy || isPaused) && (
                      <div className="mt-1.5 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-stone-200 dark:bg-slate-800">
                          <div
                            className={`h-full rounded-full transition-all duration-150 ${
                              isPaused
                                ? 'bg-amber-500 dark:bg-amber-400'
                                : 'bg-teal-600 dark:bg-teal-400'
                            }`}
                            style={{ width: `${unit.percent}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-extrabold text-teal-700 tabular-nums dark:text-teal-300">
                          {unit.status === 'verifying'
                            ? 'SHA-256'
                            : unit.status === 'encrypting'
                              ? 'تشفير'
                              : `${unit.percent}%`}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                    {isLocked ? (
                      <button
                        type="button"
                        onClick={onGoToSubscriptionTab}
                        className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-amber-300/80 bg-amber-50 px-2.5 text-[11px] font-bold text-amber-900 hover:bg-amber-100 dark:border-amber-500/35 dark:bg-amber-950/30 dark:text-amber-200"
                      >
                        <Lock className="h-3 w-3" aria-hidden="true" />
                        <span>بالاشتراك</span>
                      </button>
                    ) : isBusy ? (
                      <button
                        type="button"
                        onClick={() => methodologySync.pauseMethodologyUnitDownload(unit.id)}
                        className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 text-[11px] font-bold text-amber-900 dark:border-amber-500/40 dark:bg-amber-950/30 dark:text-amber-200"
                      >
                        <Pause className="h-3 w-3" aria-hidden="true" />
                        <span>إيقاف مؤقت</span>
                      </button>
                    ) : isEncrypted ? (
                      <>
                        <button
                          type="button"
                          data-testid={`methodo-verify-${unit.id}`}
                          disabled={verifyingMethodoId === unit.id}
                          onClick={() => void handleVerifyDecryptedMethodoUnit(unit.id)}
                          className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-teal-700/20 bg-teal-50 px-2.5 text-[11px] font-extrabold text-teal-800 transition-colors hover:bg-teal-100 disabled:opacity-60 dark:border-teal-500/30 dark:bg-teal-500/15 dark:text-teal-300"
                        >
                          {verifyingMethodoId === unit.id ? (
                            <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                          ) : (
                            <KeyRound className="h-3 w-3" aria-hidden="true" />
                          )}
                          <span>تحقق من فك التشفير</span>
                        </button>
                        <button
                          type="button"
                          data-testid={`methodo-delete-${unit.id}`}
                          onClick={() => {
                            setMethodoVerifyFeedback((prev) => {
                              const next = { ...prev };
                              delete next[unit.id];
                              return next;
                            });
                            void methodologySync.deleteMethodologyUnit(unit.id);
                          }}
                          aria-label={`حذف وحدة ${unit.titleAr}`}
                          className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-stone-200 bg-white px-2 text-[11px] font-bold text-stone-600 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
                        >
                          <Trash2 className="h-3 w-3" aria-hidden="true" />
                          <span>حذف</span>
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        data-testid={`methodo-download-${unit.id}`}
                        onClick={() => {
                          setMethodoVerifyFeedback((prev) => {
                            const next = { ...prev };
                            delete next[unit.id];
                            return next;
                          });
                          void methodologySync.downloadMethodologyUnit(unit.id);
                        }}
                        className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-teal-700/20 bg-teal-50 px-2.5 text-[11px] font-extrabold text-teal-800 transition-colors hover:bg-teal-100 dark:border-teal-500/30 dark:bg-teal-500/15 dark:text-teal-300 dark:hover:bg-teal-500/25"
                      >
                        <Download className="h-3 w-3" aria-hidden="true" />
                        <span>{isPaused ? 'استئناف Range' : 'تحميل وتشفير'}</span>
                      </button>
                    )}
                  </div>
                </div>

                {unit.errorAr && (
                  <p
                    role="status"
                    className="rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-900 dark:bg-amber-950/40 dark:text-amber-200"
                  >
                    {unit.errorAr}
                  </p>
                )}

                {verifyMsg && (
                  <p
                    role="status"
                    data-testid={`methodo-verify-result-${unit.id}`}
                    className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold ${
                      verifyMsg.ok
                        ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200'
                        : 'bg-rose-50 text-rose-900 dark:bg-rose-950/40 dark:text-rose-200'
                    }`}
                  >
                    {verifyMsg.text}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {/* ====================================================================
       * LAYER 2: PER-UNIT SCIENTIFIC PLATES & DIAGRAMS
       * ==================================================================== */}
      <section
        aria-label="الطبقة 2: اللوحات والمخططات العلمية حسب الوحدة"
        data-testid="layer2-plates-section"
        className="rounded-2xl border border-stone-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-stone-950 dark:text-white">
              <ImageIcon className="h-4 w-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
              <span>الطبقة 2 · اللوحات والمخططات العلمية (حسب الوحدة)</span>
            </div>
            <p className="mt-0.5 text-[11px] text-stone-500 dark:text-slate-400">
              حمّل رسومات ومخططات الوحدة التي تراجعها الآن لتعمل بدون إنترنت، واحذفها لاحقاً لتوفير المساحة.
            </p>
          </div>
        </div>

        {/* Domain Filter Pills */}
        <div
          role="group"
          aria-label="تصفية الوحدات حسب المجال"
          className="mt-3 flex flex-wrap gap-1.5"
        >
          <button
            type="button"
            onClick={() => setSelectedDomainFilter('all')}
            className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
              selectedDomainFilter === 'all'
                ? 'bg-stone-900 text-white dark:bg-teal-500 dark:text-slate-950'
                : 'bg-stone-100 text-stone-600 hover:bg-stone-200 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            كل الوحدات ({layer2Catalog.length})
          </button>
          {NATIONAL_DOMAINS.map((dom) => (
            <button
              key={dom.id}
              type="button"
              onClick={() => setSelectedDomainFilter(dom.id)}
              className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
                selectedDomainFilter === dom.id
                  ? 'bg-stone-900 text-white dark:bg-teal-500 dark:text-slate-950'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {dom.codeAr}
            </button>
          ))}
        </div>

        <ul className="mt-3 divide-y divide-stone-100 rounded-xl border border-stone-200/80 dark:divide-slate-800 dark:border-slate-800">
          {filteredLayer2.map((unit) => {
            const cacheStatus = layer2Statuses[unit.chapterId];
            const activeProgress = activePlateDownloads[unit.chapterId];
            const isLocked = !unit.isFreeTier && !isSubscriptionActive;
            const isComplete = Boolean(cacheStatus?.isComplete);
            const hasPartial =
              (cacheStatus?.cachedCount ?? 0) > 0 && !isComplete;

            return (
              <li
                key={unit.chapterId}
                data-testid={`layer2-unit-row-${unit.chapterId}`}
                className="flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-extrabold text-teal-700 dark:text-teal-400">
                      {unit.code}
                    </span>
                    <span className="truncate text-xs font-extrabold text-stone-900 dark:text-white">
                      {unit.shortAr}
                    </span>
                    {unit.isFreeTier && (
                      <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                        مجاني
                      </span>
                    )}
                    {isComplete && (
                      <span
                        data-testid={`layer2-cached-badge-${unit.chapterId}`}
                        className="inline-flex items-center gap-0.5 rounded bg-teal-50 px-1.5 py-0.5 text-[10px] font-extrabold text-teal-800 dark:bg-teal-500/15 dark:text-teal-300"
                      >
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        <span>متوفّر أوفلاين</span>
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-stone-500 tabular-nums dark:text-slate-400">
                    <span>{formatArabicPlatesCount(unit.plateCount)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatBytesAr(unit.estimatedBytes)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{estimateAlgerian3gDurationAr(unit.estimatedBytes)}</span>
                    {hasPartial && cacheStatus && (
                      <span className="font-bold text-amber-700 dark:text-amber-400">
                        ({cacheStatus.cachedCount}/{cacheStatus.totalCount} محفوظة)
                      </span>
                    )}
                  </div>

                  {activeProgress && (
                    <div className="mt-1.5 flex items-center gap-2">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-stone-200 dark:bg-slate-800">
                        <div
                          className="h-full rounded-full bg-teal-600 transition-all duration-150 dark:bg-teal-400"
                          style={{ width: `${activeProgress.percent}%` }}
                        />
                      </div>
                      <span className="text-[10px] font-extrabold text-teal-700 tabular-nums dark:text-teal-300">
                        {activeProgress.completed}/{activeProgress.total}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {isLocked ? (
                    <button
                      type="button"
                      onClick={onGoToSubscriptionTab}
                      className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-amber-300/80 bg-amber-50 px-2.5 text-[11px] font-bold text-amber-900 hover:bg-amber-100 dark:border-amber-500/35 dark:bg-amber-950/30 dark:text-amber-200"
                    >
                      <Lock className="h-3 w-3" aria-hidden="true" />
                      <span>بالاشتراك</span>
                    </button>
                  ) : activeProgress ? (
                    <button
                      type="button"
                      onClick={() => handleCancelUnitPlates(unit.chapterId)}
                      className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 text-[11px] font-bold text-amber-900 dark:border-amber-500/40 dark:bg-amber-950/30 dark:text-amber-200"
                    >
                      <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                      <span>إيقاف</span>
                    </button>
                  ) : isComplete ? (
                    <button
                      type="button"
                      data-testid={`layer2-clear-${unit.chapterId}`}
                      onClick={() => void handleClearUnitPlates(unit.chapterId)}
                      className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 text-[11px] font-bold text-stone-600 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                      <span>حذف</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      data-testid={`layer2-download-${unit.chapterId}`}
                      onClick={() => void handleDownloadUnitPlates(unit.chapterId)}
                      className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-teal-700/20 bg-teal-50 px-2.5 text-[11px] font-extrabold text-teal-800 transition-colors hover:bg-teal-100 dark:border-teal-500/30 dark:bg-teal-500/15 dark:text-teal-300 dark:hover:bg-teal-500/25"
                    >
                      <Download className="h-3 w-3" aria-hidden="true" />
                      <span>{hasPartial ? 'استئناف' : 'تحميل'}</span>
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {/* ====================================================================
       * LAYER 3: OPTIONAL CAPTAIN AUDIO PACKS (NEVER DOWNLOADED AT ACTIVATION)
       * ==================================================================== */}
      <section
        aria-label="الطبقة 3: صوتيات كوتش سينا الاختيارية"
        data-testid="layer3-audio-section"
        className="rounded-2xl border border-stone-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-stone-950 dark:text-white">
              <Volume2 className="h-4 w-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
              <span>الطبقة 3 · صوتيات كوتش سينا (اختياري بالكامل)</span>
            </div>
            <p className="mt-0.5 text-[11px] text-stone-500 dark:text-slate-400">
              لا تُحمَّل أبداً عند التفعيل حتى لا تستهلك رصيد الـ 3G. يمكنك الاستماع مباشرة أو تحميل حزم معينة للمراجعة بدون إنترنت.
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-lg bg-stone-100 px-2 py-1 text-[10px] font-bold text-stone-600 dark:bg-slate-800 dark:text-slate-300">
            <Wifi className="h-3 w-3" aria-hidden="true" />
            <span>يُفضّل Wi-Fi للحزم الكبيرة</span>
          </span>
        </div>

        <ul className="mt-3 divide-y divide-stone-100 rounded-xl border border-stone-200/80 dark:divide-slate-800 dark:border-slate-800">
          {layer3Catalog.map((pack) => {
            const cacheStatus = layer3Statuses[pack.id];
            const activeProgress = activeAudioDownloads[pack.id];
            const isLocked = !pack.isFreeTier && !isSubscriptionActive;
            const isComplete = Boolean(cacheStatus?.isComplete);
            const hasPartial =
              (cacheStatus?.cachedCount ?? 0) > 0 && !isComplete;

            return (
              <li
                key={pack.id}
                data-testid={`layer3-audio-row-${pack.id}`}
                className="flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-extrabold text-stone-900 dark:text-white">
                      {pack.titleAr}
                    </span>
                    {pack.isFreeTier && (
                      <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                        مجاني
                      </span>
                    )}
                    {isComplete && (
                      <span
                        data-testid={`layer3-cached-badge-${pack.id}`}
                        className="inline-flex items-center gap-0.5 rounded bg-teal-50 px-1.5 py-0.5 text-[10px] font-extrabold text-teal-800 dark:bg-teal-500/15 dark:text-teal-300"
                      >
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        <span>متوفّر أوفلاين</span>
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] text-stone-500 dark:text-slate-400">
                    {pack.subtitleAr}
                  </p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-stone-500 tabular-nums dark:text-slate-400">
                    <span>{formatArabicClipsCount(pack.clipCount)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatBytesAr(pack.estimatedBytes)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{estimateAlgerian3gDurationAr(pack.estimatedBytes)}</span>
                    {hasPartial && cacheStatus && (
                      <span className="font-bold text-amber-700 dark:text-amber-400">
                        ({cacheStatus.cachedCount}/{cacheStatus.totalCount} محفوظة)
                      </span>
                    )}
                  </div>

                  {activeProgress && (
                    <div className="mt-1.5 flex items-center gap-2">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-stone-200 dark:bg-slate-800">
                        <div
                          className="h-full rounded-full bg-teal-600 transition-all duration-150 dark:bg-teal-400"
                          style={{ width: `${activeProgress.percent}%` }}
                        />
                      </div>
                      <span className="text-[10px] font-extrabold text-teal-700 tabular-nums dark:text-teal-300">
                        {activeProgress.completed}/{activeProgress.total}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {isLocked ? (
                    <button
                      type="button"
                      onClick={onGoToSubscriptionTab}
                      className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-amber-300/80 bg-amber-50 px-2.5 text-[11px] font-bold text-amber-900 hover:bg-amber-100 dark:border-amber-500/35 dark:bg-amber-950/30 dark:text-amber-200"
                    >
                      <Lock className="h-3 w-3" aria-hidden="true" />
                      <span>بالاشتراك</span>
                    </button>
                  ) : activeProgress ? (
                    <button
                      type="button"
                      onClick={() => handleCancelAudioPack(pack.id)}
                      className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 text-[11px] font-bold text-amber-900 dark:border-amber-500/40 dark:bg-amber-950/30 dark:text-amber-200"
                    >
                      <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                      <span>إيقاف</span>
                    </button>
                  ) : isComplete ? (
                    <button
                      type="button"
                      data-testid={`layer3-clear-${pack.id}`}
                      onClick={() => void handleClearAudioPack(pack.id)}
                      className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 text-[11px] font-bold text-stone-600 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                      <span>تفريغ</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      data-testid={`layer3-download-${pack.id}`}
                      onClick={() => void handleDownloadAudioPack(pack.id)}
                      className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-teal-700/20 bg-teal-50 px-2.5 text-[11px] font-extrabold text-teal-800 transition-colors hover:bg-teal-100 dark:border-teal-500/30 dark:bg-teal-500/15 dark:text-teal-300 dark:hover:bg-teal-500/25"
                    >
                      <Download className="h-3 w-3" aria-hidden="true" />
                      <span>{hasPartial ? 'استئناف' : 'تحميل'}</span>
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Capacitor / Android APK Readiness Footer Note */}
      <div className="flex items-start gap-2 rounded-2xl border border-stone-200/80 bg-stone-50/80 p-3 text-[11px] leading-relaxed text-stone-600 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
        <HardDrive className="mt-0.5 h-4 w-4 shrink-0 text-stone-500 dark:text-slate-400" aria-hidden="true" />
        <span>
          نفس محوّل التخزين يعمل على الويب عبر IndexedDB + Cache API، ويتحول تلقائياً إلى SQLCipher + Android Keystore داخل نسخة APK دون تغيير الواجهة.
        </span>
      </div>
    </div>
  );
}
