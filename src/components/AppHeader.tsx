// src/components/AppHeader.tsx
// Clean 3-zone top bar + mobile fixed 4-rubrique bottom thumb bar (<= 14% viewport height).
// 4 Gen-Z rubriques: الدروس · تعلّم · المنهجية · تقدّمي.
// Passe 2 (Concept 4) : l'engrenage Paramètres et la bascule thème ont quitté
// ce bandeau — ils vivent désormais dans le tiroir Paramètres de تقدّمي
// (TakadoumiSettingsDrawer), pour maximiser l'espace de lecture.

import { useEffect, useState } from 'react';
import {
  BookOpen,
  Flame,
  Focus,
  Home,
  KeyRound,
  Minimize2,
  TrendingUp,
  Zap,
} from 'lucide-react';
import type { AppRubrique } from '../lib/curriculumEngine';
import { COACH_SINA_BRAND_AR } from '../lib/coachSinaIcons';
import { CaptainAvatar } from './CaptainCoach';
import { BacCountdownWidget } from './BacCountdownWidget';
import { LevelXpPill } from './LevelXpPill';
import {
  getStudentLevelInfo,
  STUDENT_LEVEL_TIERS,
} from '../lib/studentLevel';
import {
  CORE_LOOP_PROGRESS_EVENT,
  CORE_LOOP_TOTAL_SKILLS,
  loadMasteredSkillCount,
} from '../lib/manhadjiyaCoreLoop';
import { prefetchRubrique } from '../lib/lazyScreenLoaders';

interface AppHeaderProps {
  activeRubrique: AppRubrique | null;
  onSelectRubrique: (rubrique: AppRubrique) => void;
  onGoHome?: () => void;
  hideMobileBottomNav?: boolean;
  streakDays: number;
  /** Passe 2 — false = flamme de série masquée (réglage de تقدّمي). */
  streakVisible?: boolean;
  totalXp?: number;
  theme: 'light' | 'dark';
  absoluteFocusEnabled?: boolean;
  absoluteFocusLabelAr?: string;
  onToggleAbsoluteFocus?: () => void;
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
  streakVisible = true,
  totalXp = 0,
  theme,
  absoluteFocusEnabled = false,
  absoluteFocusLabelAr = 'بطاقة الدراسة النشطة',
  onToggleAbsoluteFocus,
}: AppHeaderProps) {
  const levelInfo = getStudentLevelInfo(totalXp);
  const isManhadjiya = activeRubrique === 'manhadjiya';
  const [masteredSkills, setMasteredSkills] = useState<number>(() =>
    loadMasteredSkillCount(),
  );

  useEffect(() => {
    if (!isManhadjiya) return;
    const refresh = () => setMasteredSkills(loadMasteredSkillCount());
    refresh();
    window.addEventListener(CORE_LOOP_PROGRESS_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(CORE_LOOP_PROGRESS_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, [isManhadjiya]);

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
        className="sticky top-0 z-40 h-11 border-b border-teal-500/25 bg-[#F6F8F7]/95 backdrop-blur-md max-lg:static dark:border-teal-400/20 dark:bg-[#0B1215]/95"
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
      <header className="sticky top-0 z-40 border-b border-[#E2E8F0] bg-[#F6F8F7]/95 backdrop-blur-md max-lg:static dark:border-[#1F2E35] dark:bg-[#0B1215]/95">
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

          {/* Zone 3: série (masquable) — Paramètres/thème vivent dans تقدّمي (Passe 2) */}
          {streakVisible && (
            <span
              className="inline-flex items-center gap-1 px-1 text-xs font-extrabold text-orange-700 tabular-nums sm:text-sm dark:text-orange-300"
              aria-label={`السلسلة الحالية ${streakDays} يوم`}
            >
              <Flame className="h-4 w-4 text-orange-500" aria-hidden="true" />
              <span>{streakDays}</span>
            </span>
          )}
        </div>

        {/* Persistent Top Strip — mastery gauge only in المنهجية, global XP elsewhere */}
        <div
          data-testid="header-level-bar"
          className="border-t border-[#E2E8F0] bg-white/90 dark:border-[#1F2E35] dark:bg-[#111C21]/90"
        >
          {isManhadjiya ? (
            <div className="mx-auto flex max-w-5xl items-center justify-between gap-2.5 px-3 py-1 sm:px-5">
              <button
                type="button"
                onClick={() => handleSelectTab('takadoumi')}
                title="تقدّمي — تفاصيل التقدّم"
                className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-[11px] font-extrabold text-teal-900 transition-transform active:scale-[0.98] dark:border-teal-500/30 dark:bg-teal-500/15 dark:text-teal-200"
              >
                <span className="tabular-nums" data-testid="header-mastered-skills-count">
                  {masteredSkills} / {CORE_LOOP_TOTAL_SKILLS}
                </span>
                <span>مهارات مُتقنة</span>
              </button>

              <div className="min-w-0 flex-1 sm:max-w-xs">
                <div
                  data-testid="student-level-progress-bar"
                  role="progressbar"
                  aria-label="المهارات المُتقنة في المنهجية"
                  aria-valuemin={0}
                  aria-valuemax={CORE_LOOP_TOTAL_SKILLS}
                  aria-valuenow={masteredSkills}
                  className="flex gap-0.5"
                >
                  {Array.from({ length: CORE_LOOP_TOTAL_SKILLS }, (_, i) => (
                    <div
                      key={i}
                      className="h-1 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
                    >
                      <div
                        className="h-full rounded-full bg-teal-600 transition-all duration-300 dark:bg-teal-400"
                        style={{ width: i < masteredSkills ? '100%' : '0%' }}
                      />
                    </div>
                  ))}
                </div>
                <p
                  data-testid="student-level-progress-caption"
                  className="mt-1 truncate text-xs font-bold leading-tight text-stone-600 tabular-nums dark:text-slate-300"
                >
                  {masteredSkills === CORE_LOOP_TOTAL_SKILLS
                    ? 'أتقنت المهارات الثماني كلها'
                    : `بقي ${CORE_LOOP_TOTAL_SKILLS - masteredSkills} من المهارات · تدرّب في المنهجية`}
                </p>
              </div>
            </div>
          ) : (
            <div className="mx-auto flex max-w-5xl items-center justify-between gap-2.5 px-3 py-1 sm:px-5">
              <button
                type="button"
                onClick={() => handleSelectTab('takadoumi')}
                title="تقدّمي — تفاصيل المستوى ونقاط الخبرة"
                className="shrink-0 cursor-pointer rounded-full text-[11px] transition-transform active:scale-[0.98]"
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
                  className="grid grid-cols-5 gap-0.5"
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
                        className="h-1 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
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
                  className="mt-1 truncate text-xs font-bold leading-tight text-stone-600 tabular-nums dark:text-slate-300"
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
          )}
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
          className="relative z-10 border-t border-[#E2E8F0] bg-white/95 pb-safe backdrop-blur-md md:hidden dark:border-[#1F2E35] dark:bg-[#111C21]/95"
        >
          <div className="no-scrollbar mx-auto flex min-h-[50px] max-w-full flex-nowrap items-center gap-1 overflow-x-auto px-2 py-1">
            {PRIMARY_TABS.map((item) => {
              const Icon = item.icon;
              const isActive = isTabActive(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex min-h-[42px] shrink-0 flex-row items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap transition-colors ${
                    isActive
                      ? 'text-teal-700 dark:text-teal-300'
                      : 'text-stone-600 hover:text-stone-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors ${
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
