// src/components/DeviceLicenseManager.tsx
// Checks Android Keystore license status on startup (via AppSessionContext) and activates
// Recovery Mode whenever the license is missing or expired, allowing the student to:
//   1. Enter a new activation code (binds SQLCipher key asymmetrically via RSA-OAEP Android Keystore)
//   2. Request license restoration / transfer from an old device via our server (`/api/apk/transfer`)

import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { useAppSession } from '../context/AppSessionContext';

type RecoveryTab = 'activate' | 'recover_old_device';

interface LegacyDeviceLicenseHandle {
  recoveryModalOpen: boolean;
  recoveryModeActive: boolean;
  recoveryBannerDismissed: boolean;
  startupCheck: { status: string; reasonAr?: string; deviceId?: string };
  closeRecoveryModal: () => void;
  openRecoveryModal: () => void;
  dismissRecoveryBanner: () => void;
  recheckStartupLicense: () => Promise<void> | void;
  recheckKeystoreOnStartup: () => Promise<void> | void;
  activateWithCode: (code: string) => Promise<{ ok: boolean; error?: string }>;
  requestRestoreFromOldDevice: (code: string) => Promise<{ ok: boolean; error?: string }>;
}

interface LegacySqlCipherKeystoreHandle {
  isReady: boolean;
  status: { bound?: boolean; hardwareBacked?: boolean };
  keyAlias?: string;
  wrappedKeyPresent?: boolean;
  storageMode?: string;
  rebindKeystore?: () => Promise<void> | void;
}

export function DeviceLicenseManager() {
  const session = useAppSession() as unknown as {
    deviceLicense?: LegacyDeviceLicenseHandle;
    sqlCipherKeystore?: LegacySqlCipherKeystoreHandle;
  };
  const deviceLicense = session.deviceLicense;
  const sqlCipherKeystore = session.sqlCipherKeystore;

  const [activeTab, setActiveTab] = useState<RecoveryTab>('activate');
  const [activationCode, setActivationCode] = useState('');
  const [oldDeviceCode, setOldDeviceCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const isModalOpen = Boolean(deviceLicense?.recoveryModalOpen);
  const status = deviceLicense?.startupCheck.status ?? 'ok';

  useEffect(() => {
    if (!isModalOpen || !deviceLicense) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        deviceLicense.closeRecoveryModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deviceLicense, isModalOpen]);

  if (!deviceLicense || !sqlCipherKeystore) {
    return null;
  }

  const handleActivateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = activationCode.trim();
    if (cleaned.length < 6) {
      setFeedback({
        type: 'error',
        message: 'يرجى إدخال رمز تفعيل صالح (مثال: KUNZ-XXXX-XXXX-XXXX).',
      });
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    const res = await deviceLicense.activateWithCode(cleaned);
    setSubmitting(false);

    if (!res.ok) {
      setFeedback({
        type: 'error',
        message: res.error ?? 'تعذّر تفعيل الرمز. تحقق من الكود وحاول مجدداً.',
      });
      return;
    }

    setActivationCode('');
    setFeedback({
      type: 'success',
      message:
        'تم تفعيل رخصة الجهاز بنجاح وربط مفتاح SQLCipher بالتشفير غير المتماثل داخل Android Keystore.',
    });
  };

  const handleRecoverOldDeviceSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = oldDeviceCode.trim();
    if (cleaned.length < 6) {
      setFeedback({
        type: 'error',
        message: 'أدخل رمز التفعيل المرتبط بجهازك القديم لطلب استعادة الرخصة من الخادم.',
      });
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    const res = await deviceLicense.requestRestoreFromOldDevice(cleaned);
    setSubmitting(false);

    if (!res.ok) {
      setFeedback({
        type: 'error',
        message:
          res.error ??
          'تعذّر استعادة الرخصة من الجهاز القديم. تحقق من الرمز أو عدد عمليات النقل المتاحة.',
      });
      return;
    }

    setOldDeviceCode('');
    setFeedback({
      type: 'success',
      message:
        'تمت استعادة رخصتك من الجهاز القديم بنجاح وإلغاء الجلسة السابقة وتجديد مفتاح SQLCipher لهذا الجهاز.',
    });
  };

  // Non-intrusive Recovery Mode launcher pill when recovery mode is active & modal is closed
  if (!isModalOpen) {
    if (!deviceLicense.recoveryModeActive || deviceLicense.recoveryBannerDismissed) {
      return null;
    }

    const isExpired = status === 'expired';
    return (
      <div
        dir="rtl"
        role="region"
        aria-label="وضع استعادة رخصة الجهاز"
        data-testid="device-license-recovery-bar"
        className="fixed bottom-18 right-3 z-40 flex max-w-[calc(100vw-1.5rem)] items-center gap-2 rounded-xl border border-amber-500/40 bg-white/95 px-3 py-2 text-xs shadow-lg backdrop-blur-md dark:border-amber-400/30 dark:bg-slate-900/95 md:bottom-4"
      >
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
          {isExpired ? (
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          ) : (
            <KeyRound className="h-4 w-4" aria-hidden="true" />
          )}
        </div>
        <div className="min-w-0">
          <p className="truncate font-extrabold text-slate-900 dark:text-slate-100">
            {isExpired ? 'انتهت رخصة الجهاز (Keystore)' : 'وضع الاستعادة · رخصة الجهاز'}
          </p>
          <p className="truncate text-[11px] font-medium text-slate-600 dark:text-slate-400">
            فعّل رمزك أو استعد رخصتك من جهاز قديم
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setFeedback(null);
            deviceLicense.openRecoveryModal();
          }}
          className="cursor-pointer shrink-0 rounded-lg bg-teal-600 px-2.5 py-1.5 text-[11px] font-black text-white transition-colors hover:bg-teal-700"
        >
          استعادة / تفعيل
        </button>
        <button
          type="button"
          onClick={deviceLicense.dismissRecoveryBanner}
          aria-label="إخفاء شريط استعادة الرخصة"
          className="cursor-pointer rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-labelledby="device-license-manager-title"
      data-testid="device-license-manager-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
    >
      <div className="relative w-full max-w-lg overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Top header */}
        <div className="flex items-start justify-between gap-3 border-b border-stone-200/80 bg-stone-50/80 px-5 py-4 dark:border-slate-800 dark:bg-slate-950/60">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white shadow-sm">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="device-license-manager-title"
                className="text-base font-black text-slate-900 dark:text-white"
              >
                مدير رخصة الجهاز · وضع الاستعادة
              </h2>
              <p className="mt-0.5 text-xs font-medium text-slate-600 dark:text-slate-400">
                فحص Android Keystore وربط مفتاح SQLCipher غير القابل للتصدير
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={deviceLicense.closeRecoveryModal}
            aria-label="إغلاق نافذة استعادة الرخصة"
            className="cursor-pointer rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-stone-200/70 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Status diagnostics summary */}
        <div className="space-y-3 px-5 pt-4">
          <div className="rounded-xl border border-amber-200/90 bg-amber-50/70 p-3 text-xs dark:border-amber-500/30 dark:bg-amber-950/25">
            <div className="flex items-center justify-between gap-2">
              <span className="font-extrabold text-amber-900 dark:text-amber-200">
                {status === 'expired'
                  ? 'حالة Android Keystore: الرخصة منتهية الصلاحية'
                  : status === 'valid'
                    ? 'حالة Android Keystore: الرخصة صالحة ومربوطة بالجهاز'
                    : 'حالة Android Keystore: لا توجد رخصة مفعّلة على هذا الجهاز'}
              </span>
              <button
                type="button"
                onClick={() => void deviceLicense.recheckKeystoreOnStartup()}
                className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-amber-300 bg-white px-2 py-0.5 text-[11px] font-bold text-amber-900 hover:bg-amber-100/60 dark:border-amber-500/40 dark:bg-slate-900 dark:text-amber-200"
              >
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                <span>إعادة الفحص</span>
              </button>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-amber-800/90 dark:text-amber-200/80">
              {deviceLicense.startupCheck.reasonAr}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-[11px] dark:border-slate-800 dark:bg-slate-950/60">
            <span className="font-bold text-slate-700 dark:text-slate-300">
              طبقة SQLCipher: <strong className="font-mono" dir="ltr">RSA-OAEP-2048</strong> (غير قابل للتصدير)
            </span>
            <span className="font-bold text-teal-700 dark:text-teal-300">
              {sqlCipherKeystore.status.bound
                ? sqlCipherKeystore.status.hardwareBacked
                  ? 'مغلق داخل Android Keystore العتادي'
                  : 'مغلق بمفتاح غير قابل للتصدير (صفر localStorage)'
                : 'بانتظار الربط · صفر تخزين في localStorage'}
            </span>
          </div>

          {/* Mode tabs */}
          <div
            role="tablist"
            aria-label="خيارات استعادة رخصة الجهاز"
            className="grid grid-cols-2 gap-2 rounded-xl bg-stone-100 p-1 dark:bg-slate-800/80"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'activate'}
              onClick={() => {
                setActiveTab('activate');
                setFeedback(null);
              }}
              className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-extrabold transition-all ${
                activeTab === 'activate'
                  ? 'bg-white text-teal-800 shadow-sm dark:bg-slate-900 dark:text-teal-300'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
              }`}
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              <span>إدخال رمز التفعيل</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'recover_old_device'}
              onClick={() => {
                setActiveTab('recover_old_device');
                setFeedback(null);
              }}
              className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-extrabold transition-all ${
                activeTab === 'recover_old_device'
                  ? 'bg-white text-teal-800 shadow-sm dark:bg-slate-900 dark:text-teal-300'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
              <span>استعادة من جهاز قديم</span>
            </button>
          </div>
        </div>

        {/* Tab body */}
        <div className="px-5 py-4">
          {activeTab === 'activate' ? (
            <form onSubmit={handleActivateSubmit} className="space-y-3">
              <div>
                <label
                  htmlFor="kunz-recovery-activation-code"
                  className="mb-1.5 block text-xs font-extrabold text-slate-700 dark:text-slate-200"
                >
                  رمز التفعيل السنوي (890 دج)
                </label>
                <input
                  id="kunz-recovery-activation-code"
                  type="text"
                  dir="ltr"
                  autoComplete="off"
                  value={activationCode}
                  onChange={(e) => setActivationCode(e.target.value)}
                  placeholder="KUNZ-XXXX-XXXX-XXXX"
                  className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-center font-mono text-sm font-bold tracking-wider text-slate-900 uppercase outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
                <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  يتصل التطبيق بخادم التحقق لمدة ثانيتين لتسليم مفتاح SQLCipher وتغليفه غير المتماثل داخل جهازك فقط.
                </p>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-black text-white shadow-sm transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>جاري التحقق وتغليف المفتاح...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    <span>تفعيل الرخصة وربط الجهاز</span>
                  </>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={handleRecoverOldDeviceSubmit} className="space-y-3">
              <div className="rounded-xl border border-teal-200/80 bg-teal-50/60 p-3 text-[11px] leading-relaxed text-teal-900 dark:border-teal-500/30 dark:bg-teal-950/30 dark:text-teal-200">
                في حال ضياع هاتفك القديم أو إعادة تهيئته، يسمح الخادم بعملية{' '}
                <strong>استعادة ونقل واحدة لكل موسم بكالوريا</strong> مع إلغاء تفعيل الجهاز القديم تلقائياً وتوليد مفتاح SQLCipher جديد مرتبط بهذا الجهاز.
              </div>

              <div>
                <label
                  htmlFor="kunz-recovery-old-device-code"
                  className="mb-1.5 block text-xs font-extrabold text-slate-700 dark:text-slate-200"
                >
                  رمز التفعيل المسجّل سابقاً على جهازك القديم
                </label>
                <input
                  id="kunz-recovery-old-device-code"
                  type="text"
                  dir="ltr"
                  autoComplete="off"
                  value={oldDeviceCode}
                  onChange={(e) => setOldDeviceCode(e.target.value)}
                  placeholder="KUNZ-XXXX-XXXX-XXXX"
                  className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-center font-mono text-sm font-bold tracking-wider text-slate-900 uppercase outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-black text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-teal-600 dark:hover:bg-teal-500"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>جاري طلب الاستعادة من الخادم...</span>
                  </>
                ) : (
                  <>
                    <Smartphone className="h-4 w-4" aria-hidden="true" />
                    <span>طلب استعادة الرخصة من الجهاز القديم</span>
                  </>
                )}
              </button>
            </form>
          )}

          {feedback && (
            <div
              role="status"
              aria-live="polite"
              className={`mt-3 flex items-start gap-2 rounded-xl border p-3 text-xs font-bold ${
                feedback.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-950/30 dark:text-emerald-200'
                  : 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-500/30 dark:bg-rose-950/30 dark:text-rose-200'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              ) : (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}

          <div className="mt-4 flex items-center justify-between border-t border-stone-100 pt-3 dark:border-slate-800">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              الوحدات المجانية (و1 · و2 · و3) متاحة دائماً بدون تفعيل
            </span>
            <button
              type="button"
              onClick={deviceLicense.closeRecoveryModal}
              className="cursor-pointer rounded-lg px-2.5 py-1 text-xs font-extrabold text-slate-600 transition-colors hover:bg-stone-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              متابعة مجاناً
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
