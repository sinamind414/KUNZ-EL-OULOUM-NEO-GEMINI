// src/components/AppHeader.tsx
// Clean 3-zone top bar + mobile fixed 4-rubrique bottom thumb bar (<= 14% viewport height).
// 4 Gen-Z rubriques: الدروس · تعلّم · المنهجية · تقدّمي.

import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  BellRing,
  BookOpen,
  Flame,
  Focus,
  Home,
  Keyboard,
  KeyRound,
  Minimize2,
  Moon,
  MoonStar,
  Settings,
  Sun,
  TrendingUp,
  Zap,
} from 'lucide-react';
import type { AppRubrique } from '../lib/curriculumEngine';
import { COACH_SINA_BRAND_AR, COACH_SINA_ICONS } from '../lib/coachSinaIcons';
import { CaptainAvatar } from './CaptainCoach';
import { BacCountdownWidget } from './BacCountdownWidget';
import { PWAInstallButton } from './PWAInstallButton';
import { LevelXpPill } from './LevelXpPill';
import {
  getStudentLevelInfo,
  STUDENT_LEVEL_TIERS,
} from '../lib/studentLevel';
import {
  prefetchCaptainDrawer,
  prefetchRubrique,
  prefetchScreen,
  prefetchSettingsModal,
} from '../lib/lazyScreenLoaders';

interface AppHeaderProps {
  activeRubrique: AppRubrique | null;
  onSelectRubrique: (rubrique: AppRubrique) => void;
  onGoHome?: () => void;
  hideMobileBottomNav?: boolean;
  streakDays: number;
  totalXp?: number;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  nightOwlEnabled?: boolean;
  onToggleNightOwl?: () => void;
  absoluteFocusEnabled?: boolean;
  absoluteFocusLabelAr?: string;
  onToggleAbsoluteFocus?: () => void;
  onOpenCapitaine?: () => void;
  subscriptionActive?: boolean;
  onOpenSettings?: () => void;
  dailyReminderEnabled?: boolean;
  dailyReminderTime?: string;
  onOpenReminderSettings?: () => void;
  onOpenShortcuts?: () => void;
}

type PrimaryTabId = 'today' | 'lessons' | 'taalam' | 'manhadjiya' | 'takadoumi';

const PRIMARY_TABS: {
  id: PrimaryTabId;
  label: string;
  shortcut: string;
  icon: typeof Home;
}[] = [
  { id: 'today', label: 'اليوم', shortcut: 'H', icon: Home },
  { id: 'lessons', label: 'الدروس', shortcut: '1', icon: BookOpen },
  { id: 'taalam', label: 'تدرّب', shortcut: '2', icon: Zap },
  { id: 'manhadjiya', label: 'المنهجية', shortcut: '3', icon: KeyRound },
  { id: 'takadoumi', label: 'تقدّمي', shortcut: '4', icon: TrendingUp },
];

export function AppHeader({
  activeRubrique,
  onSelectRubrique,
  onGoHome,
  hideMobileBottomNav = false,
  streakDays,
  totalXp = 0,
  theme,
  onToggleTheme,
  nightOwlEnabled = false,
  onToggleNightOwl,
  absoluteFocusEnabled = false,
  absoluteFocusLabelAr = 'بطاقة الدراسة النشطة',
  onToggleAbsoluteFocus,
  onOpenCapitaine,
  subscriptionActive = false,
  onOpenSettings,
  dailyReminderEnabled = false,
  dailyReminderTime,
  onOpenReminderSettings,
  onOpenShortcuts,
}: AppHeaderProps) {
  const [prefsOpen, setPrefsOpen] = useState(false);
  const prefsRef = useRef<HTMLDivElement | null>(null);
  const levelInfo = getStudentLevelInfo(totalXp);

  useEffect(() => {
    if (!prefsOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPrefsOpen(false);
    };
    const onPointerDown = (event: MouseEvent) => {
      if (prefsRef.current && !prefsRef.current.contains(event.target as Node)) {
        setPrefsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [prefsOpen]);

  const handleSelectTab = (tabId: PrimaryTabId) => {
    if (tabId === 'today') {
      if (onGoHome) {
        onGoHome();
      } else {
        onSelectRubrique('manhadjiya');
      }
      return;
    }
    onSelectRubrique(tabId);
  };

  const isTabActive = (tabId: PrimaryTabId): boolean => {
    if (tabId === 'today') return activeRubrique === null;
    return activeRubrique === tabId;
  };

  // Absolute Focus Mode: minimal slim top bar with 1-click Exit toggle.
  if (absoluteFocusEnabled && onToggleAbsoluteFocus) {
    return (
      <header
        data-testid="absolute-focus-header"
        className="sticky top-0 z-40 h-11 border-b border-teal-500/25 bg-[#FAFAF9]/95 backdrop-blur-md dark:border-teal-400/20 dark:bg-slate-950/95"
      >
        <div className="mx-auto flex h-full max-w-3xl items-center justify-between gap-2 px-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-teal-600/15 text-teal-700 dark:bg-teal-400/15 dark:text-teal-300">
              <Focus className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span className="truncate text-xs font-extrabold text-stone-800 dark:text-slate-100">
              وضع التركيز المطلق ·{' '}
              <span className="text-teal-700 dark:text-teal-300">
                {absoluteFocusLabelAr}
              </span>
            </span>
          </div>

          <button
            type="button"
            data-testid="header-toggle-absolute-focus"
            aria-pressed="true"
            onClick={onToggleAbsoluteFocus}
            aria-label="إنهاء وضع التركيز المطلق وإظهار التنقل"
            className="inline-flex min-h-[30px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-teal-600/40 bg-teal-700 px-2.5 py-1 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 dark:border-teal-400/40 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
          >
            <Minimize2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>إنهاء التركيز</span>
          </button>
        </div>
      </header>
    );
  }

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-stone-200/90 bg-[#FAFAF9]/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/95">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-3 sm:gap-6 sm:px-5">
          {/* Zone 1: Brand Wordmark + Single Progressive BAC Countdown */}
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => (onGoHome ? onGoHome() : onSelectRubrique('manhadjiya'))}
              title="اليوم · الصفحة الرئيسية (H)"
              className="flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap text-right sm:gap-2"
            >
              <CaptainAvatar size="sm" />
              <span className="text-sm font-extrabold tracking-tight text-stone-950 sm:text-base dark:text-white">
                {COACH_SINA_BRAND_AR}
              </span>
            </button>

            <BacCountdownWidget
              theme={theme}
              variant="inline"
              onStartRevision={() => handleSelectTab('today')}
            />
          </div>

          {/* Zone 2: Desktop 5-Tab Primary Navigation (اليوم · الدروس · تدرّب · المنهجية · تقدّمي) */}
          <nav
            aria-label="الأقسام الرئيسية"
            className="hidden items-center gap-1 md:flex"
          >
            {PRIMARY_TABS.map((item) => {
              const Icon = item.icon;
              const isActive = isTabActive(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`header-tab-${item.id}`}
                  onPointerEnter={() => {
                    if (item.id !== 'today') prefetchRubrique(item.id);
                  }}
                  onFocus={() => {
                    if (item.id !== 'today') prefetchRubrique(item.id);
                  }}
                  onClick={() => handleSelectTab(item.id)}
                  title={`${item.label} (${item.shortcut})`}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-2 text-sm font-extrabold transition-colors lg:px-3.5 ${
                    isActive
                      ? 'bg-stone-900 text-white dark:bg-teal-500 dark:text-slate-950'
                      : 'text-stone-600 hover:bg-stone-200/70 hover:text-stone-950 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Calm Utility Zone (Streak + Single Unified Settings/Preferences Menu) */}
          <div className="flex shrink-0 items-center gap-2">
            <span
              className="inline-flex items-center gap-1 px-1 text-xs font-extrabold text-orange-700 tabular-nums sm:text-sm dark:text-orange-300"
              aria-label={`السلسلة الحالية ${streakDays} يوم`}
            >
              <Flame className="h-4 w-4 text-orange-500" aria-hidden="true" />
              <span>{streakDays}</span>
            </span>

            <div ref={prefsRef} className="relative">
              <button
                type="button"
                data-testid="header-preferences-menu-btn"
                data-subscription-active={subscriptionActive ? 'true' : 'false'}
                aria-expanded={prefsOpen}
                aria-haspopup="menu"
                onClick={() => setPrefsOpen((v) => !v)}
                onPointerEnter={prefetchSettingsModal}
                title="الإعدادات والتفضيلات وكوتش سينا"
                aria-label="الإعدادات والتفضيلات وكوتش سينا"
                className={`inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border px-2.5 text-xs font-extrabold transition-colors ${
                  prefsOpen
                    ? 'border-teal-600/40 bg-teal-50 text-teal-800 dark:border-teal-400/40 dark:bg-teal-500/15 dark:text-teal-200'
                    : subscriptionActive
                      ? 'border-emerald-600/35 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-400/35 dark:bg-emerald-500/15 dark:text-emerald-200 dark:hover:bg-emerald-500/25'
                      : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                <Settings className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">الإعدادات</span>
              </button>

              {prefsOpen && (
                <div
                  role="menu"
                  data-testid="header-preferences-popover"
                  className="absolute top-full left-0 z-50 mt-2 w-64 rounded-2xl border border-stone-200/90 bg-white p-2 text-right shadow-xl dark:border-slate-700/90 dark:bg-slate-900"
                >
                  {onOpenSettings && (
                    <button
                      type="button"
                      role="menuitem"
                      data-testid="header-open-settings"
                      onPointerEnter={prefetchSettingsModal}
                      onClick={() => {
                        setPrefsOpen(false);
                        onOpenSettings();
                      }}
                      className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs font-extrabold text-stone-900 transition-colors hover:bg-stone-100 dark:text-white dark:hover:bg-slate-800"
                    >
                      <span className="flex items-center gap-2">
                        <img
                          src={COACH_SINA_ICONS.profil}
                          alt=""
                          aria-hidden="true"
                          className="h-5 w-5 shrink-0 rounded-md object-contain"
                        />
                        <span>الاشتراك السنوي (890 دج)</span>
                      </span>
                      <span className="text-[11px] font-extrabold text-teal-700 dark:text-teal-300">
                        {subscriptionActive ? 'مفعّل' : 'تفعيل'}
                      </span>
                    </button>
                  )}

                  {onOpenCapitaine && (
                    <button
                      type="button"
                      role="menuitem"
                      data-testid="header-open-capitaine"
                      onPointerEnter={prefetchCaptainDrawer}
                      onClick={() => {
                        setPrefsOpen(false);
                        onOpenCapitaine();
                      }}
                      className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs font-bold text-stone-800 transition-colors hover:bg-stone-100 dark:text-slate-100 dark:hover:bg-slate-800"
                    >
                      <span className="flex items-center gap-2">
                        <img
                          src={COACH_SINA_ICONS.coachAvatarUi}
                          alt=""
                          aria-hidden="true"
                          className="h-5 w-5 shrink-0 rounded-md object-contain"
                        />
                        <span>اسأل {COACH_SINA_BRAND_AR}</span>
                      </span>
                      <span className="font-mono text-[10px] text-stone-400">C</span>
                    </button>
                  )}

                  <div className="my-1.5 border-t border-stone-100 dark:border-slate-800" />
                  <p className="px-2.5 py-1 text-[11px] font-extrabold text-stone-500 dark:text-slate-400">
                    العرض والتركيز
                  </p>

                  <button
                    type="button"
                    role="menuitem"
                    data-testid="header-toggle-theme"
                    onClick={onToggleTheme}
                    className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs font-bold text-stone-800 transition-colors hover:bg-stone-100 dark:text-slate-100 dark:hover:bg-slate-800"
                  >
                    <span className="flex items-center gap-2">
                      {theme === 'dark' ? (
                        <Sun className="h-4 w-4 text-amber-500" aria-hidden="true" />
                      ) : (
                        <Moon className="h-4 w-4 text-stone-600 dark:text-slate-300" aria-hidden="true" />
                      )}
                      <span>{theme === 'dark' ? 'الوضع النهاري' : 'الوضع الليلي'}</span>
                    </span>
                    <span className="text-[11px] font-extrabold text-teal-700 dark:text-teal-300">
                      {theme === 'dark' ? 'مفعّل' : 'إيقاف'}
                    </span>
                  </button>

                  {onToggleNightOwl && (
                    <button
                      type="button"
                      role="menuitem"
                      data-testid="header-toggle-night-owl"
                      aria-pressed={nightOwlEnabled}
                      onClick={onToggleNightOwl}
                      className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs font-bold text-stone-800 transition-colors hover:bg-stone-100 dark:text-slate-100 dark:hover:bg-slate-800"
                    >
                      <span className="flex items-center gap-2">
                        <MoonStar className="h-4 w-4 text-amber-500" aria-hidden="true" />
                        <span>إضاءة ليلية دافئة</span>
                      </span>
                      <span className="text-[11px] font-extrabold text-amber-700 dark:text-amber-300">
                        {nightOwlEnabled ? 'مفعّل' : 'إيقاف'}
                      </span>
                    </button>
                  )}

                  {onToggleAbsoluteFocus && (
                    <button
                      type="button"
                      role="menuitem"
                      data-testid="header-toggle-absolute-focus"
                      aria-pressed={absoluteFocusEnabled}
                      onClick={() => {
                        setPrefsOpen(false);
                        onToggleAbsoluteFocus();
                      }}
                      className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs font-bold text-stone-800 transition-colors hover:bg-stone-100 dark:text-slate-100 dark:hover:bg-slate-800"
                    >
                      <span className="flex items-center gap-2">
                        <Focus className="h-4 w-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                        <span>وضع التركيز المطلق</span>
                      </span>
                      <span className="font-mono text-[10px] text-stone-400">F</span>
                    </button>
                  )}

                  {onOpenReminderSettings && (
                    <button
                      type="button"
                      role="menuitem"
                      data-testid="header-open-reminder"
                      onPointerEnter={prefetchSettingsModal}
                      onClick={() => {
                        setPrefsOpen(false);
                        onOpenReminderSettings();
                      }}
                      className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs font-bold text-stone-800 transition-colors hover:bg-stone-100 dark:text-slate-100 dark:hover:bg-slate-800"
                    >
                      <span className="flex items-center gap-2">
                        {dailyReminderEnabled ? (
                          <BellRing className="h-4 w-4 text-teal-700 dark:text-teal-300" aria-hidden="true" />
                        ) : (
                          <Bell className="h-4 w-4 text-stone-500 dark:text-slate-400" aria-hidden="true" />
                        )}
                        <span>إعدادات التنبيهات</span>
                      </span>
                      <span className="text-[11px] font-extrabold text-stone-500 tabular-nums dark:text-slate-400">
                        {dailyReminderEnabled && dailyReminderTime ? dailyReminderTime : 'ضبط'}
                      </span>
                    </button>
                  )}

                  {onOpenShortcuts && (
                    <button
                      type="button"
                      role="menuitem"
                      data-testid="header-open-shortcuts"
                      onPointerEnter={() => prefetchScreen('shortcuts')}
                      onClick={() => {
                        setPrefsOpen(false);
                        onOpenShortcuts();
                      }}
                      className="hidden w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs font-bold text-stone-800 transition-colors hover:bg-stone-100 md:flex dark:text-slate-100 dark:hover:bg-slate-800"
                    >
                      <span className="flex items-center gap-2">
                        <Keyboard className="h-4 w-4 text-stone-500 dark:text-slate-400" aria-hidden="true" />
                        <span>اختصارات لوحة المفاتيح</span>
                      </span>
                      <span className="font-mono text-[10px] text-stone-400">?</span>
                    </button>
                  )}

                  <div className="mt-1 border-t border-stone-100 pt-1.5 dark:border-slate-800">
                    <PWAInstallButton />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Persistent Top Level + XP Motivation Strip (always visible at top of app) */}
        <div
          data-testid="header-level-bar"
          className="border-t border-stone-200/75 bg-white/85 dark:border-slate-800/80 dark:bg-slate-900/80"
        >
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-2.5 px-3 py-1.5 sm:px-5">
            <button
              type="button"
              onClick={() => handleSelectTab('takadoumi')}
              title="تقدّمي — تفاصيل المستوى ونقاط الخبرة"
              className="shrink-0 cursor-pointer rounded-full transition-transform active:scale-[0.98]"
            >
              <LevelXpPill xp={totalXp} />
            </button>

            <div className="min-w-0 flex-1 sm:max-w-xs">
              <div
                data-testid="student-level-progress-bar"
                role="progressbar"
                aria-label={`التقدّم نحو المستوى التالي: ${levelInfo.labelAr}`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={levelInfo.progressPercent}
                className="grid grid-cols-5 gap-1"
              >
                {STUDENT_LEVEL_TIERS.map((tier) => {
                  const isCompleted = tier.level < levelInfo.level;
                  const isCurrent = tier.level === levelInfo.level;
                  const fillPct = isCompleted
                    ? 100
                    : isCurrent
                      ? levelInfo.level === 5
                        ? 100
                        : levelInfo.progressPercent
                      : 0;
                  return (
                    <div
                      key={tier.level}
                      className="h-1.5 w-full overflow-hidden rounded-full bg-stone-200 dark:bg-slate-800"
                    >
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${fillPct}%`,
                          backgroundColor: levelInfo.color,
                        }}
                      />
                    </div>
                  );
                })}
              </div>
              <p
                data-testid="student-level-progress-caption"
                className="mt-1 truncate text-[10px] font-bold leading-tight text-stone-500 tabular-nums sm:text-[11px] dark:text-slate-400"
              >
                {levelInfo.level < 5 && levelInfo.nextLabelAr ? (
                  <>
                    تبقّى <span dir="ltr">{levelInfo.remainingXp} XP</span> لـ «{levelInfo.nextLabelAr}»
                  </>
                ) : (
                  'وصلت إلى أعلى مستوى (ممتاز)'
                )}
              </p>
            </div>
          </div>
        </div>

        {/* Mobile Slim BAC Countdown Sub-bar (hidden on sm+ where inline chip renders) */}
        <BacCountdownWidget
          theme={theme}
          variant="ribbon"
          onStartRevision={() => handleSelectTab('today')}
        />
      </header>

      {/* Optional Mobile Fixed Bottom Bar (hidden when GuidedBottomActionBar occupies bottom-0) */}
      {!hideMobileBottomNav && (
        <nav
          aria-label="التنقل السفلي"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-stone-200/90 bg-white/95 backdrop-blur-md md:hidden pb-safe dark:border-slate-800 dark:bg-slate-950/95"
        >
          <div className="mx-auto grid h-[58px] max-w-md grid-cols-5 px-1">
            {PRIMARY_TABS.map((item) => {
              const Icon = item.icon;
              const isActive = isTabActive(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex flex-col items-center justify-center gap-0.5 whitespace-nowrap rounded-xl text-[11px] font-extrabold transition-colors ${
                    isActive
                      ? 'text-teal-700 dark:text-teal-300'
                      : 'text-stone-500 hover:text-stone-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  <span
                    className={`flex h-7 w-10 items-center justify-center rounded-lg transition-colors ${
                      isActive ? 'bg-teal-100 dark:bg-teal-500/20' : ''
                    }`}
                  >
                    <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                  </span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </>
  );
}
