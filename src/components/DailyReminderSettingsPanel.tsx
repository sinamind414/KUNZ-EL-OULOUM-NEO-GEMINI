// src/components/DailyReminderSettingsPanel.tsx
// Daily preferred notification time settings + Adaptive Smart Reminder (based on
// past activity pace) + Browser & Service Worker Push Notifications controls for
// the daily 15-minute BAC SVT challenge («تحدّي الـ 15 دقيقة»).

import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Bell,
  BellOff,
  BellRing,
  CalendarDays,
  CheckCircle2,
  Clock,
  Play,
  ShieldAlert,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  ALL_WEEKDAYS,
  DAILY_TIME_PRESETS,
  SCHOOL_WEEKDAYS,
  WEEKDAY_OPTIONS_AR,
  buildDailyReviewNotificationContent,
  computeSmartReminderRecommendation,
  dispatchDailyReviewNotificationAsync,
  formatNextReminderStatusAr,
  getBrowserNotificationPermission,
  getEffectiveNotificationTime,
  hasCompletedDaily3MinReview,
  loadActivityPaceSamples,
  normalizeDaysOfWeek,
  normalizePreferredTime,
  requestBrowserNotificationPermission,
  type BrowserNotificationPermission,
  type DailyNotificationPreference,
} from '../lib/dailyNotificationScheduler';
import { todayIsoLocal } from '../lib/methodoEngine';
import { playRevisionAlertSound } from '../lib/revisionAlertSound';

interface DailyReminderSettingsPanelProps {
  preference: DailyNotificationPreference;
  lastActiveDate: string | null;
  currentDay: number;
  dayTitleAr: string;
  streakDays: number;
  completedDaysCount?: number;
  onUpdatePreference: (next: DailyNotificationPreference) => void;
  onStartDaily3MinReview: () => void;
  onFallbackInAppReminder?: (message: string) => void;
}

export function DailyReminderSettingsPanel({
  preference,
  lastActiveDate,
  currentDay,
  dayTitleAr,
  streakDays,
  completedDaysCount = 0,
  onUpdatePreference,
  onStartDaily3MinReview,
  onFallbackInAppReminder,
}: DailyReminderSettingsPanelProps) {
  const [permission, setPermission] = useState<BrowserNotificationPermission>(() =>
    getBrowserNotificationPermission(),
  );
  const [isRequesting, setIsRequesting] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'info' | 'warning';
    text: string;
  } | null>(null);
  const [nowTick, setNowTick] = useState<Date>(() => new Date());

  // Refresh permission and countdown every 30s while panel is open
  useEffect(() => {
    setPermission(getBrowserNotificationPermission());
    const timer = window.setInterval(() => {
      setNowTick(new Date());
      setPermission(getBrowserNotificationPermission());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const smartEnabled = Boolean(preference.smartReminderEnabled);
  const activeDays = normalizeDaysOfWeek(preference.daysOfWeek);
  const soundEnabled = preference.soundEnabled !== false;
  const todayIso = todayIsoLocal(nowTick);
  const completedToday = hasCompletedDaily3MinReview(lastActiveDate, todayIso);

  const smartRecommendation = useMemo(() => {
    const samples = loadActivityPaceSamples();
    return computeSmartReminderRecommendation({
      samples,
      streakDays,
      completedDaysCount,
      fallbackTime: preference.preferredTime,
    });
  }, [streakDays, completedDaysCount, preference.preferredTime, nowTick]);

  const effectiveTime = getEffectiveNotificationTime(preference, smartRecommendation);

  const statusLine = formatNextReminderStatusAr({
    preferredTime: effectiveTime,
    completedToday,
    daysOfWeek: activeDays,
    snoozeUntilMs: preference.snoozeUntilMs,
    now: nowTick,
  });

  const isEveryDay = activeDays.length === 7;
  const isSchoolDays =
    activeDays.length === SCHOOL_WEEKDAYS.length &&
    SCHOOL_WEEKDAYS.every((d) => activeDays.includes(d));

  const enableWithPermission = async (nextPref: DailyNotificationPreference) => {
    let nextPerm = getBrowserNotificationPermission();
    if (nextPerm === 'default') {
      setIsRequesting(true);
      nextPerm = await requestBrowserNotificationPermission();
      setIsRequesting(false);
      setPermission(nextPerm);
    }

    const nextEffectiveTime = getEffectiveNotificationTime(nextPref, smartRecommendation);
    const modePrefix = nextPref.smartReminderEnabled
      ? 'التذكير الذكي'
      : 'وقتك المفضل';

    onUpdatePreference({
      ...nextPref,
      enabled: true,
      snoozeUntilMs: null,
      lastNotifiedDate:
        nextPref.lastNotifiedDate === todayIso ? null : nextPref.lastNotifiedDate,
    });

    if (nextPerm === 'granted') {
      setFeedback({
        tone: 'success',
        text: `تم تفعيل تنبيهات المتصفح! سنذكّرك عبر ${modePrefix} على الساعة ${nextEffectiveTime} إن لم تكمل تحدّي الـ 15 دقيقة.`,
      });
    } else if (nextPerm === 'denied') {
      setFeedback({
        tone: 'warning',
        text: `تم حفظ ${modePrefix} (${nextEffectiveTime})، لكن إشعارات المتصفح محظورة حالياً — اسمح بها من إعدادات الموقع أو اعتمد على التذكير داخل التطبيق.`,
      });
    } else if (nextPerm === 'unsupported') {
      setFeedback({
        tone: 'info',
        text: `تم حفظ ${modePrefix} (${nextEffectiveTime}). متصفحك الحالي لا يدعم إشعارات النظام (على iPhone أضف التطبيق للشاشة الرئيسية)، وسيصلك التذكير تلقائياً داخل التطبيق.`,
      });
    } else {
      setFeedback({
        tone: 'info',
        text: `تم تفعيل التذكير على ${nextEffectiveTime}. اضغط «منح إذن المتصفح» لتلقي تنبيهات النظام حتى خارج الصفحة.`,
      });
    }
  };

  const handleToggleEnabled = async () => {
    setFeedback(null);
    if (preference.enabled) {
      onUpdatePreference({
        ...preference,
        enabled: false,
        snoozeUntilMs: null,
      });
      setFeedback({
        tone: 'info',
        text: 'تم إيقاف تذكير تحدّي الـ 15 دقيقة مؤقتاً. يمكنك إعادة تفعيله في أي وقت.',
      });
      return;
    }

    await enableWithPermission(preference);
  };

  const handleToggleSmartReminder = () => {
    const nextSmart = !smartEnabled;
    onUpdatePreference({
      ...preference,
      smartReminderEnabled: nextSmart,
      snoozeUntilMs: null,
      lastNotifiedDate:
        preference.lastNotifiedDate === todayIso ? null : preference.lastNotifiedDate,
    });

    if (nextSmart) {
      setFeedback({
        tone: 'success',
        text: preference.enabled
          ? `تم تفعيل التذكير الذكي! سيُرسل إشعار تحدّي الـ 15 دقيقة تلقائياً على الساعة ${smartRecommendation.recommendedTime} حسب وتيرة نشاطك السابقة.`
          : `تم اختيار وضع التذكير الذكي (${smartRecommendation.recommendedTime}) — اضغط «تفعيل التذكير الذكي» بالأسفل لتشغيل الجدولة.`,
      });
    } else {
      setFeedback({
        tone: 'info',
        text: `تم العودة إلى الوقت اليدوي المفضل (${preference.preferredTime}). يمكنك تعديله بحرية من القائمة أدناه.`,
      });
    }
  };

  const handleChangeTime = (rawTime: string) => {
    const normalized = normalizePreferredTime(rawTime);
    const wasSmart = smartEnabled;
    onUpdatePreference({
      ...preference,
      preferredTime: normalized,
      smartReminderEnabled: false,
      snoozeUntilMs: null,
      lastNotifiedDate:
        preference.lastNotifiedDate === todayIso ? null : preference.lastNotifiedDate,
    });
    setFeedback({
      tone: 'success',
      text: preference.enabled
        ? wasSmart
          ? `تم التبديل إلى الوقت اليدوي وتحديث موعد إشعار تحدّي الـ 15 دقيقة إلى الساعة ${normalized}.`
          : `تم تحديث وقت إشعار تحدّي الـ 15 دقيقة اليومي إلى الساعة ${normalized}.`
        : `تم اختيار الساعة ${normalized} — اضغط «تفعيل التنبيه اليومي» لتشغيل الجدولة.`,
    });
  };

  const handleToggleDay = (day: number) => {
    const exists = activeDays.includes(day);
    // Prevent empty weekday selection (keep at least 1 day)
    if (exists && activeDays.length <= 1) return;
    const nextDays = exists
      ? activeDays.filter((d) => d !== day)
      : [...activeDays, day].sort((a, b) => a - b);
    onUpdatePreference({
      ...preference,
      daysOfWeek: nextDays,
    });
  };

  const handleSetDayPreset = (days: readonly number[]) => {
    onUpdatePreference({
      ...preference,
      daysOfWeek: [...days],
    });
  };

  const handleToggleSound = () => {
    const nextSound = !soundEnabled;
    onUpdatePreference({
      ...preference,
      soundEnabled: nextSound,
    });
    if (nextSound) {
      playRevisionAlertSound();
    }
  };

  const handleRequestPermissionOnly = async () => {
    setIsRequesting(true);
    const result = await requestBrowserNotificationPermission();
    setIsRequesting(false);
    setPermission(result);
    if (result === 'granted') {
      setFeedback({
        tone: 'success',
        text: 'ممتاز! تم منح إذن إشعارات المتصفح بنجاح.',
      });
    } else if (result === 'denied') {
      setFeedback({
        tone: 'warning',
        text: 'تم رفض إذن الإشعارات في المتصفح. يمكنك تغييره من أيقونة القفل في شريط العنوان.',
      });
    }
  };

  const handleSendTestNotification = async () => {
    setFeedback(null);
    let perm = getBrowserNotificationPermission();
    if (perm === 'default') {
      setIsRequesting(true);
      perm = await requestBrowserNotificationPermission();
      setIsRequesting(false);
      setPermission(perm);
    }

    const content = buildDailyReviewNotificationContent({
      currentDay,
      dayTitleAr,
      streakDays,
      isTest: true,
      isSmartMode: smartEnabled,
    });

    if (soundEnabled) {
      playRevisionAlertSound();
    }

    const result = await dispatchDailyReviewNotificationAsync({
      title: content.title,
      body: content.body,
      tag: content.tag,
      icon: content.icon,
      url: '/?dailyReview=1',
      onClick: onStartDaily3MinReview,
    });

    if (result.sent) {
      setFeedback({
        tone: 'success',
        text:
          result.channel === 'service_worker'
            ? 'تم إرسال إشعار متصفح (Push/SW) تجريبي الآن! اضغط عليه لبدء تحدّي الـ 15 دقيقة مباشرة.'
            : 'تم إرسال إشعار تجريبي عبر متصفحك الآن! اضغط عليه لبدء تحدّي الـ 15 دقيقة مباشرة.',
      });
      return;
    }

    // Graceful fallback when blocked or inside restricted iframe
    onFallbackInAppReminder?.(content.body);
    if (result.reason === 'denied') {
      setFeedback({
        tone: 'warning',
        text: 'إشعارات المتصفح محظورة حالياً في هذا المتصفح — تم عرض المعاينة البديلة داخل التطبيق.',
      });
    } else if (result.reason === 'unsupported') {
      setFeedback({
        tone: 'info',
        text: 'هذا المتصفح لا يدعم إشعارات النظام حالياً — سيتم تنبيهك تلقائياً داخل التطبيق في الموعد المحدد.',
      });
    } else {
      setFeedback({
        tone: 'info',
        text: 'يرجى قبول إذن الإشعارات في نافذة المتصفح لتلقي تنبيهات النظام (تم عرض تذكير داخل التطبيق).',
      });
    }
  };

  return (
    <div
      data-testid="daily-reminder-settings-panel"
      className="space-y-4"
    >
      {/* 1. Today's 15-Minute Challenge Status */}
      <section
        aria-label="حالة تحدّي الـ 15 دقيقة اليومي"
        data-testid="daily-3min-status-card"
        className={`rounded-2xl border p-4 ${
          completedToday
            ? 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-500/35 dark:bg-emerald-950/30'
            : 'border-teal-200 bg-teal-50/70 dark:border-teal-500/35 dark:bg-teal-950/25'
        }`}
      >
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5">
            {completedToday ? (
              <CheckCircle2
                className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400"
                aria-hidden="true"
              />
            ) : (
              <Sparkles
                className="mt-0.5 h-5 w-5 shrink-0 text-teal-700 dark:text-teal-400"
                aria-hidden="true"
              />
            )}
            <div className="min-w-0 space-y-0.5">
              <div className="text-xs font-extrabold text-stone-950 sm:text-sm dark:text-white">
                {completedToday
                  ? 'ممتاز! أنجزت تحدّي الـ 15 دقيقة اليوم'
                  : 'تحدّي الـ 15 دقيقة اليوم لم يُنجَز بعد'}
              </div>
              <p
                data-testid="daily-reminder-status-line"
                className="text-xs font-semibold text-stone-700 dark:text-slate-300"
              >
                {preference.enabled
                  ? `${smartEnabled ? 'التذكير الذكي مفعّل · ' : ''}${statusLine}`
                  : 'اختر وقتك المفضل أو فعّل التذكير الذكي أسفله لتلقي إشعار تحدّي الـ 15 دقيقة تلقائياً.'}
              </p>
            </div>
          </div>

          {!completedToday && (
            <button
              type="button"
              data-testid="daily-reminder-start-review-btn"
              onClick={onStartDaily3MinReview}
              className="inline-flex min-h-[38px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
            >
              <Play className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>ابدأ تحدّي الـ 15 دقيقة</span>
            </button>
          )}
        </div>
      </section>

      {/* 2. Master Toggle + Smart Reminder + Preferred Time Picker + Weekday Schedule */}
      <section
        aria-label="ضبط إشعار تحدّي الـ 15 دقيقة والتذكير الذكي"
        className="rounded-2xl border border-stone-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900"
      >
        {/* Master Enable / Disable Row */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-start gap-2.5">
            <span
              className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                preference.enabled
                  ? 'bg-teal-100 text-teal-800 dark:bg-teal-500/20 dark:text-teal-300'
                  : 'bg-stone-100 text-stone-500 dark:bg-slate-800 dark:text-slate-400'
              }`}
            >
              {preference.enabled ? (
                <BellRing className="h-4.5 w-4.5" aria-hidden="true" />
              ) : (
                <BellOff className="h-4.5 w-4.5" aria-hidden="true" />
              )}
            </span>
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold text-stone-950 sm:text-base dark:text-white">
                تذكير تحدّي الـ 15 دقيقة اليومي
              </h3>
              <p className="text-xs font-medium text-stone-500 dark:text-slate-400">
                يُرسل إشعاراً يومياً فقط إذا حلّ موعدك ولم تُنهِ تحدّي الـ 15 دقيقة بعد.
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={preference.enabled}
            data-testid="daily-reminder-toggle"
            disabled={isRequesting}
            onClick={handleToggleEnabled}
            className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border transition-colors disabled:opacity-60 ${
              preference.enabled
                ? 'border-teal-600 bg-teal-600 dark:border-teal-400 dark:bg-teal-500'
                : 'border-stone-300 bg-stone-200 dark:border-slate-700 dark:bg-slate-800'
            }`}
          >
            <span className="sr-only">تفعيل أو إيقاف التذكير اليومي</span>
            <span
              className={`inline-block h-5 w-5 rounded-full bg-white shadow-xs transition-transform dark:bg-slate-950 ${
                preference.enabled ? '-translate-x-6' : '-translate-x-1'
              }`}
            />
          </button>
        </div>

        {/* Smart Reminder (Adaptive to Previous Activity Pace) Card */}
        <div
          data-testid="smart-reminder-card"
          className={`mt-4 rounded-2xl border p-3.5 transition-colors sm:p-4 ${
            smartEnabled
              ? 'border-teal-500/70 bg-teal-50/75 dark:border-teal-400/50 dark:bg-teal-950/35'
              : 'border-stone-200 bg-[#FAFAF9] dark:border-slate-800 dark:bg-slate-950/60'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-2.5">
              <span
                className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                  smartEnabled
                    ? 'bg-teal-700 text-white dark:bg-teal-400 dark:text-slate-950'
                    : 'bg-stone-200/80 text-stone-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                <Activity className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="text-xs font-extrabold text-stone-950 sm:text-sm dark:text-white">
                    تذكير ذكي (حسب وتيرة نشاطك السابقة)
                  </span>
                  <span className="text-[11px] font-bold text-teal-800 dark:text-teal-300">
                    {smartRecommendation.paceLabelAr}
                  </span>
                </div>
                <p className="text-xs leading-relaxed font-medium text-stone-600 dark:text-slate-300">
                  يضبط توقيت إشعار تحدّي الـ 15 دقيقة تلقائياً قبل ذروة دراستك المعتادة بناءً على سجل جلساتك وسلسلتك.
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={smartEnabled}
              data-testid="smart-reminder-toggle"
              onClick={handleToggleSmartReminder}
              className={`relative mt-0.5 inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
                smartEnabled
                  ? 'border-teal-700 bg-teal-700 dark:border-teal-400 dark:bg-teal-400'
                  : 'border-stone-300 bg-stone-200 dark:border-slate-700 dark:bg-slate-800'
              }`}
            >
              <span className="sr-only">تفعيل أو إيقاف التذكير الذكي حسب وتيرة النشاط</span>
              <span
                className={`inline-block h-5 w-5 rounded-full bg-white shadow-xs transition-transform dark:bg-slate-950 ${
                  smartEnabled ? '-translate-x-6' : '-translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Adaptive Pace Summary Strip */}
          <div className="mt-3 grid grid-cols-1 gap-2 border-t border-stone-200/80 pt-3 sm:grid-cols-3 dark:border-slate-800/80">
            <div className="rounded-xl bg-white/85 px-3 py-2 dark:bg-slate-900/80">
              <div className="text-[10px] font-bold text-stone-500 dark:text-slate-400">
                الموعد الذكي المقترح
              </div>
              <div
                dir="ltr"
                data-testid="smart-reminder-computed-time"
                className="mt-0.5 text-right font-mono text-base font-extrabold text-teal-800 tabular-nums dark:text-teal-300"
              >
                {smartRecommendation.recommendedTime}
              </div>
            </div>

            <div className="rounded-xl bg-white/85 px-3 py-2 dark:bg-slate-900/80">
              <div className="text-[10px] font-bold text-stone-500 dark:text-slate-400">
                فترة نشاطك المعتادة
              </div>
              <div className="mt-0.5 truncate text-xs font-extrabold text-stone-900 dark:text-white">
                {smartRecommendation.habitualWindowAr}
              </div>
            </div>

            <div className="rounded-xl bg-white/85 px-3 py-2 dark:bg-slate-900/80">
              <div className="text-[10px] font-bold text-stone-500 dark:text-slate-400">
                الجلسات المحلّلة
              </div>
              <div className="mt-0.5 text-xs font-extrabold text-stone-900 tabular-nums dark:text-white">
                {smartRecommendation.sampleCount === 0
                  ? 'تعلّم تلقائي من الجلسة القادمة'
                  : `${smartRecommendation.sampleCount} جلسة مسجّلة`}
              </div>
            </div>
          </div>

          <p
            data-testid="smart-reminder-explanation"
            className="mt-2.5 text-[11px] leading-relaxed font-semibold text-stone-700 dark:text-slate-300"
          >
            {smartRecommendation.explanationAr}
          </p>
        </div>

        {/* Manual Preferred Time Input + 4 Presets */}
        <div
          className={`mt-4 space-y-3 border-t border-stone-200/80 pt-4 transition-opacity dark:border-slate-800 ${
            smartEnabled ? 'opacity-80' : 'opacity-100'
          }`}
        >
          <div className="flex flex-col justify-between gap-2.5 sm:flex-row sm:items-center">
            <div className="space-y-0.5">
              <label
                htmlFor="daily-reminder-time-input"
                className="flex items-center gap-1.5 text-xs font-extrabold text-stone-800 sm:text-sm dark:text-slate-200"
              >
                <Clock className="h-4 w-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                <span>الوقت اليومي المفضل لإشعار تحدّي الـ 15 دقيقة</span>
              </label>
              {smartEnabled && (
                <p className="text-[11px] font-semibold text-teal-800 dark:text-teal-300">
                  التذكير الذكي يتحكّم بالوقت حالياً ({smartRecommendation.recommendedTime}) — اختيار أي وقت أدناه يبدّل للوضع اليدوي.
                </p>
              )}
            </div>

            <input
              id="daily-reminder-time-input"
              data-testid="daily-reminder-time-input"
              type="time"
              dir="ltr"
              value={preference.preferredTime}
              onChange={(e) => handleChangeTime(e.target.value)}
              className="min-h-[42px] w-full rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2 text-center font-mono text-base font-extrabold text-stone-950 transition-colors focus:border-teal-600 focus:bg-white focus:outline-none sm:w-40 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:[color-scheme:dark] dark:focus:border-teal-400 dark:focus:bg-slate-900"
            />
          </div>

          {/* 4 Quick 1-Tap Time Presets */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {DAILY_TIME_PRESETS.map((preset) => {
              const active = !smartEnabled && preference.preferredTime === preset.time;
              return (
                <button
                  key={preset.time}
                  type="button"
                  data-testid={`daily-reminder-preset-${preset.time.replace(':', '')}`}
                  onClick={() => handleChangeTime(preset.time)}
                  className={`flex min-h-[54px] cursor-pointer flex-col items-center justify-center rounded-xl border px-2 py-2 text-center transition-colors ${
                    active
                      ? 'border-stone-900 bg-stone-900 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                      : 'border-stone-200 bg-stone-50 text-stone-800 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  <span dir="ltr" className="font-mono text-sm font-extrabold tabular-nums">
                    {preset.labelAr}
                  </span>
                  <span
                    className={`mt-0.5 text-[10px] font-bold ${
                      active
                        ? 'text-stone-300 dark:text-slate-900'
                        : 'text-stone-500 dark:text-slate-400'
                    }`}
                  >
                    {preset.hintAr}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Days of Week Selector + Sound Toggle */}
        <div className="mt-4 space-y-3 border-t border-stone-200/80 pt-4 dark:border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-extrabold text-stone-800 sm:text-sm dark:text-slate-200">
              <CalendarDays className="h-4 w-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
              <span>أيام التذكير الأسبوعية</span>
            </span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleSetDayPreset(ALL_WEEKDAYS)}
                className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
                  isEveryDay
                    ? 'border-teal-600 bg-teal-600 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                    : 'border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                كل يوم
              </button>
              <button
                type="button"
                onClick={() => handleSetDayPreset(SCHOOL_WEEKDAYS)}
                className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
                  isSchoolDays
                    ? 'border-teal-600 bg-teal-600 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                    : 'border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                أيام الدراسة
              </button>
            </div>
          </div>

          <div
            role="group"
            aria-label="اختيار أيام التذكير"
            className="grid grid-cols-7 gap-1.5"
          >
            {WEEKDAY_OPTIONS_AR.map((opt) => {
              const selected = activeDays.includes(opt.day);
              return (
                <button
                  key={opt.day}
                  type="button"
                  aria-pressed={selected}
                  data-testid={`daily-reminder-day-${opt.day}`}
                  onClick={() => handleToggleDay(opt.day)}
                  className={`flex min-h-[38px] cursor-pointer items-center justify-center rounded-xl border px-1 text-[11px] font-extrabold transition-colors ${
                    selected
                      ? 'border-teal-600/60 bg-teal-50 text-teal-900 dark:border-teal-400/60 dark:bg-teal-500/20 dark:text-teal-200'
                      : 'border-stone-200 bg-white text-stone-400 hover:bg-stone-50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-500'
                  }`}
                >
                  {opt.shortAr}
                </button>
              );
            })}
          </div>

          {/* Gentle Sound Alert Row */}
          <div className="flex items-center justify-between gap-2 rounded-xl border border-stone-200/80 bg-stone-50/70 px-3 py-2 dark:border-slate-800 dark:bg-slate-800/40">
            <span className="flex items-center gap-2 text-xs font-bold text-stone-700 dark:text-slate-200">
              {soundEnabled ? (
                <Volume2 className="h-4 w-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
              ) : (
                <VolumeX className="h-4 w-4 text-stone-400 dark:text-slate-500" aria-hidden="true" />
              )}
              <span>نغمة تنبيه هادئة عند حلول موعد تحدّي الـ 15 دقيقة</span>
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={soundEnabled}
              data-testid="daily-reminder-sound-toggle"
              onClick={handleToggleSound}
              className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
                soundEnabled
                  ? 'border-teal-600/40 bg-teal-100/80 text-teal-900 dark:border-teal-400/40 dark:bg-teal-500/20 dark:text-teal-200'
                  : 'border-stone-300 bg-white text-stone-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400'
              }`}
            >
              {soundEnabled ? 'مفعّل' : 'صامت'}
            </button>
          </div>
        </div>

        {/* One-Click Primary Activation CTA when currently disabled */}
        {!preference.enabled && (
          <div className="mt-4 border-t border-stone-200/80 pt-4 dark:border-slate-800">
            <button
              type="button"
              data-testid="daily-reminder-save-enable-btn"
              disabled={isRequesting}
              onClick={() => void enableWithPermission(preference)}
              className="inline-flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 disabled:opacity-60 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
            >
              <BellRing className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {smartEnabled
                  ? `تفعيل التذكير الذكي على الساعة ${effectiveTime}`
                  : `تفعيل التنبيه اليومي على الساعة ${effectiveTime}`}
              </span>
            </button>
          </div>
        )}

        {/* Browser Notification Permission & Test Action Bar */}
        <div className="mt-4 flex flex-col justify-between gap-3 border-t border-stone-200/80 pt-4 sm:flex-row sm:items-center dark:border-slate-800">
          <div className="flex items-center gap-2 text-xs font-bold">
            {permission === 'granted' ? (
              <span
                data-testid="notification-permission-status"
                className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>إذن المتصفح: ممنوح وجاهز (Push / SW)</span>
              </span>
            ) : permission === 'denied' ? (
              <span
                data-testid="notification-permission-status"
                className="inline-flex items-center gap-1.5 text-rose-700 dark:text-rose-400"
              >
                <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>إذن المتصفح: محظور (فعّله من إعدادات المتصفح)</span>
              </span>
            ) : permission === 'default' ? (
              <span
                data-testid="notification-permission-status"
                className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-400"
              >
                <Bell className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>إذن المتصفح: بانتظار موافقتك</span>
              </span>
            ) : (
              <span
                data-testid="notification-permission-status"
                className="inline-flex items-center gap-1.5 text-stone-600 dark:text-slate-400"
              >
                <BellOff className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>إشعارات النظام غير مدعومة (التذكير الداخلي مفعّل)</span>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {permission === 'default' && (
              <button
                type="button"
                data-testid="daily-reminder-grant-btn"
                disabled={isRequesting}
                onClick={handleRequestPermissionOnly}
                className="inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-teal-600/40 bg-teal-50 px-3 py-1.5 text-xs font-extrabold text-teal-900 transition-colors hover:bg-teal-100 disabled:opacity-50 dark:border-teal-400/40 dark:bg-teal-500/15 dark:text-teal-200 dark:hover:bg-teal-500/25"
              >
                <Bell className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>منح إذن المتصفح</span>
              </button>
            )}

            <button
              type="button"
              data-testid="daily-reminder-test-btn"
              disabled={isRequesting}
              onClick={handleSendTestNotification}
              className="inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-1.5 text-xs font-extrabold text-stone-800 transition-colors hover:bg-stone-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              <BellRing className="h-3.5 w-3.5 shrink-0 text-teal-700 dark:text-teal-400" aria-hidden="true" />
              <span>تجربة الإشعار الآن</span>
            </button>
          </div>
        </div>

        {/* Inline Feedback Notice */}
        {feedback && (
          <div
            role="status"
            data-testid="daily-reminder-feedback"
            className={`mt-3 rounded-xl border px-3.5 py-2.5 text-xs font-bold leading-relaxed ${
              feedback.tone === 'success'
                ? 'border-emerald-300/80 bg-emerald-50 text-emerald-900 dark:border-emerald-500/35 dark:bg-emerald-950/35 dark:text-emerald-200'
                : feedback.tone === 'warning'
                  ? 'border-amber-300/80 bg-amber-50 text-amber-950 dark:border-amber-500/35 dark:bg-amber-950/35 dark:text-amber-200'
                  : 'border-stone-200 bg-stone-50 text-stone-700 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200'
            }`}
          >
            {feedback.text}
          </div>
        )}
      </section>
    </div>
  );
}
