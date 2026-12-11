// src/components/AdminSecurityPanel.tsx
// Server-authenticated Admin Panel for issuing single-use device-bound activation codes,
// approving/rejecting BaridiMob/Edahabia/CCP payment receipts, and instantly revoking pirated licenses.

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Ban,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Loader2,
  LogOut,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  approveAdminPaymentOnServer,
  claimAdminFirstRunOnServer,
  clearInMemoryAdminToken,
  fetchAdminDashboardFromServer,
  generateAdminCodeOnServer,
  getAdminBootstrapStatusFromServer,
  hasInMemoryAdminToken,
  loginAdminOnServer,
  rejectAdminPaymentOnServer,
  revokeAdminLicenseOnServer,
  type AdminDashboardData,
} from '../lib/entitlementClient';
import { formatArabicShortDate } from '../lib/subscriptionEngine';
import { wipeAllEncryptionKeys } from '../lib/webCryptoVault';

interface AdminSecurityPanelProps {
  onLicenseRevoked?: () => void;
}

export function AdminSecurityPanel({ onLicenseRevoked }: AdminSecurityPanelProps) {
  const [bootstrapMode, setBootstrapMode] = useState<
    'loading' | 'env_configured' | 'claimed' | 'claim_required'
  >('loading');
  const [authenticated, setAuthenticated] = useState<boolean>(() =>
    hasInMemoryAdminToken(),
  );
  const [passcodeInput, setPasscodeInput] = useState('');
  const [confirmPasscodeInput, setConfirmPasscodeInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [dashboard, setDashboard] = useState<AdminDashboardData | null>(null);
  const [dashError, setDashError] = useState<string | null>(null);

  const [codeNote, setCodeNote] = useState('');
  const [codePayerLabel, setCodePayerLabel] = useState('');
  const [maxDevices, setMaxDevices] = useState<number>(2);
  const [lastIssuedCode, setLastIssuedCode] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const loadDashboard = useCallback(async () => {
    setBusy(true);
    setDashError(null);
    const res = await fetchAdminDashboardFromServer();
    setBusy(false);
    if (!res.ok || !res.data) {
      setAuthenticated(false);
      setDashboard(null);
      setDashError(res.error ?? 'تعذّر تحميل لوحة الإدارة.');
      return;
    }
    setDashboard(res.data);
  }, []);

  useEffect(() => {
    let active = true;
    getAdminBootstrapStatusFromServer()
      .then((res) => {
        if (!active) return;
        setBootstrapMode(res.mode);
        if (hasInMemoryAdminToken()) {
          setAuthenticated(true);
          void loadDashboard();
        }
      })
      .catch(() => {
        if (active) setBootstrapMode('claimed');
      });
    return () => {
      active = false;
    };
  }, [loadDashboard]);

  const handleFirstRunClaim = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (passcodeInput.trim().length < 8) {
      setAuthError('كلمة مرور الإدارة يجب أن تتكوّن من 8 رموز على الأقل.');
      return;
    }
    if (passcodeInput !== confirmPasscodeInput) {
      setAuthError('كلمتا المرور غير متطابقتين.');
      return;
    }
    setBusy(true);
    const res = await claimAdminFirstRunOnServer(passcodeInput);
    setBusy(false);
    if (!res.ok) {
      setAuthError(res.error ?? 'تعذّر إعداد كلمة مرور الإدارة.');
      return;
    }
    setPasscodeInput('');
    setConfirmPasscodeInput('');
    setBootstrapMode('claimed');
    setAuthenticated(true);
    void loadDashboard();
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setBusy(true);
    const res = await loginAdminOnServer(passcodeInput);
    setBusy(false);
    if (!res.ok) {
      setAuthError(res.error ?? 'كلمة مرور غير صحيحة.');
      return;
    }
    setPasscodeInput('');
    setAuthenticated(true);
    void loadDashboard();
  };

  const handleLogout = () => {
    clearInMemoryAdminToken();
    wipeAllEncryptionKeys({ purgeSessionVaultKeys: true });
    setAuthenticated(false);
    setDashboard(null);
    setLastIssuedCode(null);
  };

  const handleGenerateCode = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setDashError(null);
    const res = await generateAdminCodeOnServer({
      note: codeNote,
      payerLabel: codePayerLabel || 'كود تفعيل رسمي',
      maxDevices,
    });
    setBusy(false);
    if (!res.ok || !res.plainCode) {
      setDashError(res.error ?? 'تعذّر توليد الكود.');
      return;
    }
    setLastIssuedCode(res.plainCode);
    setCopiedCode(false);
    setCodeNote('');
    setCodePayerLabel('');
    void loadDashboard();
  };

  const handleCopyIssuedCode = async () => {
    if (!lastIssuedCode) return;
    try {
      await navigator.clipboard.writeText(lastIssuedCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Ignore clipboard restriction
    }
  };

  const handleApprovePayment = async (requestId: string) => {
    setBusy(true);
    setDashError(null);
    const res = await approveAdminPaymentOnServer(requestId);
    setBusy(false);
    if (!res.ok) {
      setDashError(res.error ?? 'تعذّر قبول الطلب.');
      return;
    }
    if (res.plainCode) {
      setLastIssuedCode(res.plainCode);
    }
    void loadDashboard();
  };

  const handleRejectPayment = async (requestId: string) => {
    setBusy(true);
    setDashError(null);
    const res = await rejectAdminPaymentOnServer(
      requestId,
      'تعذّر مطابقة مرجع الدفع في كشف بريدي موب/CCP.',
    );
    setBusy(false);
    if (!res.ok) {
      setDashError(res.error ?? 'تعذّر رفض الطلب.');
      return;
    }
    void loadDashboard();
  };

  const handleRevokeLicense = async (licenseId: string) => {
    setBusy(true);
    setDashError(null);
    const res = await revokeAdminLicenseOnServer(licenseId);
    setBusy(false);
    if (!res.ok) {
      setDashError(res.error ?? 'تعذّر إلغاء الصلاحية.');
      return;
    }
    onLicenseRevoked?.();
    void loadDashboard();
  };

  if (bootstrapMode === 'loading') {
    return (
      <div className="flex items-center justify-center gap-2 rounded-2xl border border-stone-200 bg-white p-8 text-xs font-bold text-stone-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
        <Loader2 className="h-4 w-4 animate-spin text-teal-600" aria-hidden="true" />
        <span>جارٍ التحقق من حالة الحماية...</span>
      </div>
    );
  }

  if (!authenticated) {
    if (bootstrapMode === 'claim_required') {
      return (
        <form
          onSubmit={handleFirstRunClaim}
          data-testid="admin-claim-form"
          className="space-y-4 rounded-2xl border border-amber-300/80 bg-white p-5 dark:border-amber-500/35 dark:bg-slate-900"
        >
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
              <KeyRound className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <h3 className="text-sm font-extrabold text-stone-950 dark:text-white">
                إعداد كلمة مرور صاحب التطبيق لأول مرة
              </h3>
              <p className="text-xs leading-relaxed text-stone-600 dark:text-slate-300">
                لحماية لوحة توليد أكواد التفعيل والموافقة على وصولات الدفع، أنشئ كلمة مرور قوية (8 رموز على الأقل). يتم تشفيرها على الخادم بخوارزمية scrypt ولا تُحفظ كنص مكشوف أبداً.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label
                htmlFor="admin-claim-pass"
                className="mb-1 block text-xs font-extrabold text-stone-700 dark:text-slate-200"
              >
                كلمة مرور الإدارة الجديدة
              </label>
              <input
                id="admin-claim-pass"
                type="password"
                dir="ltr"
                data-testid="admin-claim-input"
                value={passcodeInput}
                onChange={(e) => setPasscodeInput(e.target.value)}
                placeholder="8 رموز على الأقل..."
                className="min-h-[42px] w-full rounded-xl border border-stone-300 bg-[#FAFAF9] px-3.5 py-2 text-left text-sm font-bold text-stone-950 outline-none focus:border-teal-700 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:border-teal-400"
              />
            </div>
            <div>
              <label
                htmlFor="admin-claim-confirm"
                className="mb-1 block text-xs font-extrabold text-stone-700 dark:text-slate-200"
              >
                تأكيد كلمة المرور
              </label>
              <input
                id="admin-claim-confirm"
                type="password"
                dir="ltr"
                data-testid="admin-claim-confirm-input"
                value={confirmPasscodeInput}
                onChange={(e) => setConfirmPasscodeInput(e.target.value)}
                placeholder="أعد كتابة كلمة المرور"
                className="min-h-[42px] w-full rounded-xl border border-stone-300 bg-[#FAFAF9] px-3.5 py-2 text-left text-sm font-bold text-stone-950 outline-none focus:border-teal-700 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:border-teal-400"
              />
            </div>
          </div>

          {authError && (
            <p
              role="alert"
              data-testid="admin-auth-error"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 dark:border-rose-500/35 dark:bg-rose-950/30 dark:text-rose-300"
            >
              {authError}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            data-testid="admin-claim-submit-btn"
            className="inline-flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 disabled:opacity-60 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            )}
            <span>حفظ كلمة المرور وفتح لوحة الإدارة</span>
          </button>
        </form>
      );
    }

    return (
      <form
        onSubmit={handleLogin}
        data-testid="admin-login-form"
        className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <h3 className="text-sm font-extrabold text-stone-950 dark:text-white">
              دخول الإدارة · إدارة الاشتراكات ومكافحة القرصنة
            </h3>
            <p className="text-xs leading-relaxed text-stone-600 dark:text-slate-300">
              مخصّص لصاحب التطبيق لتوليد أكواد التفعيل الرسمية، مراجعة وصولات بريدي موب وCCP، وإلغاء أي ترخيص مشبوه فوراً.
            </p>
          </div>
        </div>

        <div>
          <label
            htmlFor="admin-login-pass"
            className="mb-1 block text-xs font-extrabold text-stone-700 dark:text-slate-200"
          >
            كلمة مرور الإدارة
          </label>
          <input
            id="admin-login-pass"
            type="password"
            dir="ltr"
            data-testid="admin-login-input"
            value={passcodeInput}
            onChange={(e) => setPasscodeInput(e.target.value)}
            placeholder="أدخل كلمة المرور..."
            className="min-h-[42px] w-full rounded-xl border border-stone-300 bg-[#FAFAF9] px-3.5 py-2 text-left text-sm font-bold text-stone-950 outline-none focus:border-teal-700 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:border-teal-400"
          />
        </div>

        {authError && (
          <p
            role="alert"
            data-testid="admin-auth-error"
            className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 dark:border-rose-500/35 dark:bg-rose-950/30 dark:text-rose-300"
          >
            {authError}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          data-testid="admin-login-submit-btn"
          className="inline-flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-stone-900 px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-teal-700 disabled:opacity-60 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
        >
          {busy ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <KeyRound className="h-4 w-4" aria-hidden="true" />
          )}
          <span>دخول لوحة الإدارة</span>
        </button>
      </form>
    );
  }

  return (
    <div data-testid="admin-security-dashboard" className="space-y-4">
      {/* Admin Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 dark:border-emerald-500/35 dark:bg-emerald-950/25">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4.5 w-4.5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
          <span className="text-xs font-extrabold text-emerald-950 dark:text-emerald-200">
            جلسة إدارة موثّقة (مخزّنة في الذاكرة فقط · تنتهي تلقائياً)
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadDashboard()}
            className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-bold text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>تحديث</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-xs font-bold text-rose-700 hover:bg-rose-50 dark:border-rose-500/35 dark:bg-slate-900 dark:text-rose-300 dark:hover:bg-rose-950/30"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>خروج</span>
          </button>
        </div>
      </div>

      {dashError && (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 dark:border-rose-500/35 dark:bg-rose-950/30 dark:text-rose-300">
          {dashError}
        </p>
      )}

      {/* KPI Counters */}
      {dashboard && (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-xl border border-stone-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-[11px] font-bold text-stone-500 dark:text-slate-400">تراخيص نشطة</p>
            <p className="mt-0.5 text-lg font-extrabold text-emerald-700 tabular-nums dark:text-emerald-400">
              {dashboard.stats.activeLicenses}
            </p>
          </div>
          <div className="rounded-xl border border-stone-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-[11px] font-bold text-stone-500 dark:text-slate-400">أكواد جاهزة</p>
            <p className="mt-0.5 text-lg font-extrabold text-teal-700 tabular-nums dark:text-teal-400">
              {dashboard.stats.unusedCodes}
            </p>
          </div>
          <div className="rounded-xl border border-stone-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-[11px] font-bold text-stone-500 dark:text-slate-400">وصولات قيد المراجعة</p>
            <p className="mt-0.5 text-lg font-extrabold text-amber-700 tabular-nums dark:text-amber-400">
              {dashboard.stats.pendingPayments}
            </p>
          </div>
          <div className="rounded-xl border border-stone-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-[11px] font-bold text-stone-500 dark:text-slate-400">تراخيص ملغاة</p>
            <p className="mt-0.5 text-lg font-extrabold text-rose-700 tabular-nums dark:text-rose-400">
              {dashboard.stats.revokedLicenses}
            </p>
          </div>
        </div>
      )}

      {/* 1. Generate Single-Use Device-Bound Activation Code */}
      <form
        onSubmit={handleGenerateCode}
        className="space-y-3 rounded-2xl border border-stone-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
      >
        <h3 className="text-sm font-extrabold text-stone-950 dark:text-white">
          توليد كود تفعيل رسمي جديد (مشفّر ومقيّد بالأجهزة)
        </h3>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <input
            type="text"
            value={codePayerLabel}
            onChange={(e) => setCodePayerLabel(e.target.value)}
            placeholder="اسم/رقم التلميذ (اختياري)"
            className="min-h-[38px] rounded-xl border border-stone-300 bg-[#FAFAF9] px-3 py-1.5 text-xs font-bold text-stone-950 outline-none focus:border-teal-700 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
          <input
            type="text"
            value={codeNote}
            onChange={(e) => setCodeNote(e.target.value)}
            placeholder="ملاحظة (مثال: وصل بريدي موب)"
            className="min-h-[38px] rounded-xl border border-stone-300 bg-[#FAFAF9] px-3 py-1.5 text-xs font-bold text-stone-950 outline-none focus:border-teal-700 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
          <select
            value={maxDevices}
            onChange={(e) => setMaxDevices(Number(e.target.value))}
            aria-label="الحد الأقصى للأجهزة"
            className="min-h-[38px] rounded-xl border border-stone-300 bg-[#FAFAF9] px-3 py-1.5 text-xs font-bold text-stone-950 outline-none focus:border-teal-700 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            <option value={1}>جهاز واحد فقط (أقصى حماية)</option>
            <option value={2}>جهازان (هاتف + حاسوب)</option>
          </select>
        </div>

        <button
          type="submit"
          disabled={busy}
          data-testid="admin-generate-code-btn"
          className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 disabled:opacity-60 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>توليد كود تفعيل (890 دج · نقل واحد مسموح حتى نهاية جوان)</span>
        </button>

        {lastIssuedCode && (
          <div
            data-testid="admin-generated-code-banner"
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 dark:border-amber-500/40 dark:bg-amber-950/30"
          >
            <div>
              <p className="text-[11px] font-bold text-amber-900 dark:text-amber-200">
                يُعرض الكود مرة واحدة فقط (لا يُخزّن كنص مكشوف في الخادم):
              </p>
              <p
                dir="ltr"
                data-testid="admin-generated-code-value"
                className="mt-0.5 font-mono text-base font-extrabold tracking-wider text-stone-950 dark:text-white"
              >
                {lastIssuedCode}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyIssuedCode}
              className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-extrabold text-white hover:bg-stone-800 dark:bg-amber-400 dark:text-slate-950 dark:hover:bg-amber-300"
            >
              {copiedCode ? (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{copiedCode ? 'تم النسخ' : 'نسخ الكود'}</span>
            </button>
          </div>
        )}
      </form>

      {/* 2. Pending Payment Verification Queue */}
      <section
        data-testid="admin-pending-payments-list"
        className="space-y-2.5 rounded-2xl border border-stone-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
      >
        <h3 className="text-sm font-extrabold text-stone-950 dark:text-white">
          طابور مراجعة وصولات الدفع (BaridiMob / Edahabia / CCP)
        </h3>
        {!dashboard || dashboard.paymentRequests.length === 0 ? (
          <p className="text-xs font-medium text-stone-500 dark:text-slate-400">
            لا توجد وصولات دفع مرسلة حالياً.
          </p>
        ) : (
          <ul className="divide-y divide-stone-200/80 dark:divide-slate-800">
            {dashboard.paymentRequests.map((req) => (
              <li
                key={req.id}
                data-testid={`admin-payment-row-${req.id}`}
                className="flex flex-col justify-between gap-2.5 py-2.5 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span dir="ltr" className="font-mono font-extrabold text-stone-950 dark:text-white">
                      {req.id}
                    </span>
                    <span className="rounded-md bg-stone-100 px-2 py-0.5 text-[11px] font-bold text-stone-700 dark:bg-slate-800 dark:text-slate-300">
                      {req.method.toUpperCase()}
                    </span>
                    <span
                      className={`text-[11px] font-extrabold ${
                        req.status === 'approved'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : req.status === 'rejected'
                            ? 'text-rose-700 dark:text-rose-400'
                            : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {req.status === 'approved'
                        ? 'مقبول ومفعّل'
                        : req.status === 'rejected'
                          ? 'مرفوض'
                          : 'قيد التحقق'}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-stone-600 dark:text-slate-300">
                    {req.payerLabel} · {req.receiptSummary}
                  </p>
                </div>

                {req.status === 'pending' && (
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      disabled={busy}
                      data-testid={`admin-approve-payment-${req.id}`}
                      onClick={() => void handleApprovePayment(req.id)}
                      className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1 text-xs font-extrabold text-white hover:bg-emerald-800 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>قبول وتفعيل</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      data-testid={`admin-reject-payment-${req.id}`}
                      onClick={() => void handleRejectPayment(req.id)}
                      className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-xs font-extrabold text-rose-700 hover:bg-rose-50 dark:border-rose-500/35 dark:bg-slate-900 dark:text-rose-300 dark:hover:bg-rose-950/30"
                    >
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>رفض</span>
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 3. Active & Issued Licenses Registry + Instant Revocation */}
      <section
        data-testid="admin-licenses-list"
        className="space-y-2.5 rounded-2xl border border-stone-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-stone-950 dark:text-white">
            سجل التراخيص النشطة (حماية ضد مشاركة الحسابات)
          </h3>
          <ShieldAlert className="h-4 w-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
        </div>
        {!dashboard || dashboard.licenses.length === 0 ? (
          <p className="text-xs font-medium text-stone-500 dark:text-slate-400">
            لا توجد تراخيص صادرة بعد.
          </p>
        ) : (
          <ul className="divide-y divide-stone-200/80 dark:divide-slate-800">
            {dashboard.licenses.map((lic) => (
              <li
                key={lic.id}
                data-testid={`admin-license-row-${lic.id}`}
                className="flex flex-col justify-between gap-2 py-2.5 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span dir="ltr" className="font-mono font-extrabold text-stone-950 dark:text-white">
                      {lic.maskedCode}
                    </span>
                    <span className="text-[11px] font-bold text-stone-500 tabular-nums dark:text-slate-400">
                      الأجهزة: {lic.devicesUsed}/{lic.maxDevices}
                    </span>
                    <span className="text-[11px] font-bold text-teal-700 tabular-nums dark:text-teal-300">
                      النقل: {lic.transfersUsed ?? 0}/{lic.maxTransfers ?? 1}
                    </span>
                    <span
                      className={`text-[11px] font-extrabold ${
                        lic.status === 'active'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : lic.status === 'revoked'
                            ? 'text-rose-700 dark:text-rose-400'
                            : 'text-teal-700 dark:text-teal-400'
                      }`}
                    >
                      {lic.status === 'active'
                        ? 'نشط'
                        : lic.status === 'revoked'
                          ? 'ملغى'
                          : 'غير مستعمل'}
                    </span>
                  </div>
                  <p className="text-[11px] font-semibold text-stone-500 dark:text-slate-400">
                    {lic.payerLabel} · ينتهي {formatArabicShortDate(lic.expiresAtIso)}
                  </p>
                </div>

                {lic.status !== 'revoked' && (
                  <button
                    type="button"
                    disabled={busy}
                    data-testid={`admin-revoke-license-${lic.id}`}
                    onClick={() => void handleRevokeLicense(lic.id)}
                    className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-rose-200 bg-white px-3 py-1 text-xs font-extrabold text-rose-700 hover:bg-rose-50 dark:border-rose-500/35 dark:bg-slate-900 dark:text-rose-300 dark:hover:bg-rose-950/30"
                  >
                    <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>إلغاء الصلاحية فوراً</span>
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
