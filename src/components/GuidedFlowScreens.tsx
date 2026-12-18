// src/components/GuidedFlowScreens.tsx
// 4-Screen Mechanical Guided Flow ("Zéro Scroll inutile"):
// Screen 1: Level Selection -> Screen 2: Rubrique Selection (El Manhadjia #1 Priority) -> Screen 3: Domain/Axis Selection -> Screen 4: Focused Workspace.

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  ChevronDown,
  GraduationCap,
  Home,
  KeyRound,
  Lock,
  Play,
  ShieldCheck,
  Target,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { loadActiveAlgerianSeason } from '../lib/algerianSeasonsEngine';
import { BacDiagnosticModal } from './BacDiagnosticModal';
import { ZeroIllusionTrainerModal } from './ZeroIllusionTrainerModal';
import { VeilleDevoirModal } from './VeilleDevoirModal';
import { ParentsWhatsappPitchCard } from './ParentsWhatsappPitchCard';
import {
  loadBacDiagnosticResult,
  type BacDiagnosticResult,
} from '../lib/bacDiagnosticEngine';
import {
  YOUTUBE_BRIDGE_CHECKS,
  loadZeroIllusionProgress,
  saveZeroIllusionProgress,
} from '../lib/zeroIllusionEngine';
import { computeSevenDayFunnel } from '../lib/sevenDayFunnelEngine';
import { getAllowedChaptersForLevel } from '../lib/bacStreamAndMastery';
import type {
  AppRubrique,
  CurriculumProgress,
  UnitId,
} from '../lib/curriculumEngine';
import {
  PROGRAM_CHAPTERS,
  type ProgramChapterId,
} from '../data/nationalProgramData';
import type { ProgramPhaseScope } from '../lib/programPhases';
import {
  ROADMAP_DAYS,
  TOTAL_BAC_DAYS,
  computeRadarAverageScore,
  todayIsoLocal,
  type RoadmapDay,
  type UserMethodoState,
} from '../lib/methodoEngine';
import {
  computeAlmostFullNudges,
  computeEstimatedBacGrade,
  type GamificationState,
} from '../lib/gamificationEngine';
import { buildCaptainEmotionalPulse } from '../lib/captainEmotionalEngine';
import {
  STUDENT_LEVELS,
  getAllowedDomainsForLevel,
  getDrillStepLabelAr,
  getLevelConfig,
  getRubriqueTitleAr,
  getStepNumber,
  rubriqueNeedsDomainStep,
  type DomainDrillStep,
  type FlowStep,
  type StudentLevelId,
} from '../lib/guidedFlow';
import { getCompletedUnitsSummary } from '../lib/completedUnitsSprint';
import type { DailyNotificationPreference } from '../lib/dailyNotificationScheduler';
import { HomeSmartReminderBanner } from './HomeSmartReminderBanner';
import {
  isChapterUnlocked,
  isSubscriptionActive,
  type SubscriptionState,
} from '../lib/subscriptionEngine';
import { prefetchRubrique, prefetchScreen } from '../lib/lazyScreenLoaders';
import { COACH_SINA_BRAND_AR, COACH_SINA_ICONS } from '../lib/coachSinaIcons';
import {
  COACH_FOCUS_ALTERNATIVES,
  buildCoachSinaMissionPlan,
  type CoachFocusAlternativeId,
} from '../lib/coachSinaMissionEngine';

/* ============================================================================
 * PERSISTENT 4-STEP MECHANICAL BREADCRUMB BAR
 * ========================================================================== */
interface GuidedBreadcrumbBarProps {
  step: FlowStep;
  domainDrillStep?: DomainDrillStep;
  levelId: StudentLevelId;
  rubrique: AppRubrique;
  activeDomainLabel?: string;
  activeDomainNameAr?: string;
  onGoBack: () => void;
  onJumpToStep: (target: FlowStep, drillStep?: DomainDrillStep) => void;
  onChangeLevel?: (nextLevel: StudentLevelId) => void;
}

export function GuidedBreadcrumbBar({
  step,
  domainDrillStep = 'domains',
  levelId,
  rubrique,
  activeDomainLabel,
  activeDomainNameAr,
  onGoBack,
  onJumpToStep,
  onChangeLevel,
}: GuidedBreadcrumbBarProps) {
  const [streamMenuOpen, setStreamMenuOpen] = useState(false);
  const streamMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!streamMenuOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (
        streamMenuRef.current &&
        !streamMenuRef.current.contains(e.target as Node)
      ) {
        setStreamMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setStreamMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKey);
    };
  }, [streamMenuOpen]);

  // First-time stream selection screen is standalone — zero breadcrumb clutter
  if (step === 'level') {
    return null;
  }

  const stepNum = getStepNumber(step);
  const level = getLevelConfig(levelId);
  const hasDomainStep = rubriqueNeedsDomainStep(rubrique);

  type BreadcrumbEntry = {
    key: string;
    label: string;
    current: boolean;
    onClick?: () => void;
  };

  const items: BreadcrumbEntry[] = [
    {
      key: 'rubrique',
      label: stepNum > 2 ? getRubriqueTitleAr(rubrique) : 'الرئيسية',
      current: step === 'rubrique',
      onClick:
        stepNum > 2 ? () => onJumpToStep('rubrique', 'domains') : undefined,
    },
  ];

  if (hasDomainStep) {
    const pastDomains =
      step === 'workspace' ||
      (step === 'domain' && domainDrillStep !== 'domains');
    items.push({
      key: 'domains',
      label: pastDomains && activeDomainNameAr ? activeDomainNameAr : 'المجالات',
      current: step === 'domain' && domainDrillStep === 'domains',
      onClick: pastDomains
        ? () => onJumpToStep('domain', 'domains')
        : undefined,
    });

    if (pastDomains) {
      const pastChapters =
        step === 'workspace' ||
        (step === 'domain' && domainDrillStep === 'modes');
      items.push({
        key: 'chapters',
        label:
          pastChapters && activeDomainLabel ? activeDomainLabel : 'الوحدات',
        current: step === 'domain' && domainDrillStep === 'chapters',
        onClick: pastChapters
          ? () => onJumpToStep('domain', 'chapters')
          : undefined,
      });
    }

    if (
      rubrique === 'taalam' &&
      (step === 'workspace' || (step === 'domain' && domainDrillStep === 'modes'))
    ) {
      items.push({
        key: 'modes',
        label: 'التمارين',
        current: step === 'domain' && domainDrillStep === 'modes',
        onClick:
          step === 'workspace'
            ? () => onJumpToStep('domain', 'modes')
            : undefined,
      });
    }
  }

  if (step === 'workspace') {
    items.push({
      key: 'workspace',
      label: rubrique === 'lessons' ? 'الدرس' : 'التطبيق',
      current: true,
    });
  }

  const mobileCurrentLabel = (() => {
    if (step === 'rubrique') return 'الرئيسية';
    if (step === 'domain') {
      if (domainDrillStep === 'domains') {
        return `${getRubriqueTitleAr(rubrique)} · المجالات`;
      }
      if (domainDrillStep === 'chapters') {
        return activeDomainNameAr ?? getDrillStepLabelAr('chapters');
      }
      return activeDomainLabel
        ? `${activeDomainLabel} · التمارين`
        : getDrillStepLabelAr('modes');
    }
    return activeDomainLabel ?? getRubriqueTitleAr(rubrique);
  })();

  return (
    <div
      data-testid="guided-breadcrumb-bar"
      className="mb-2.5 flex items-center justify-between gap-2 border-b border-stone-200/80 pb-2 sm:mb-3.5 sm:pb-2.5 dark:border-slate-800"
    >
      <div className="flex min-w-0 items-center gap-1.5 text-xs">
        {step !== 'rubrique' && !(step === 'workspace' && rubrique === 'takadoumi') && (
          <button
            type="button"
            data-testid="guided-back-btn"
            onClick={onGoBack}
            className="ml-1 inline-flex min-h-[32px] shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs font-extrabold text-stone-800 transition-colors hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            <span>رجوع</span>
          </button>
        )}

        {/* Mobile: crisp single-line current label (zero 2-line wrap) */}
        <span className="truncate text-xs font-extrabold text-teal-800 sm:hidden dark:text-teal-300">
          {mobileCurrentLabel}
        </span>

        {/* Desktop: clean interactive trail */}
        <nav
          aria-label="مسار التنقل السريع"
          className="hidden flex-wrap items-center gap-1.5 sm:flex"
        >
          {items.map((item, idx) => (
            <span key={item.key} className="inline-flex items-center gap-1.5">
              {idx > 0 && (
                <span
                  aria-hidden="true"
                  className="text-stone-300 dark:text-slate-600"
                >
                  /
                </span>
              )}
              {item.onClick ? (
                <button
                  type="button"
                  data-testid={`breadcrumb-step-${item.key}`}
                  onClick={item.onClick}
                  className="cursor-pointer whitespace-nowrap font-bold text-stone-600 underline-offset-4 transition-colors hover:text-teal-700 hover:underline dark:text-slate-400 dark:hover:text-teal-300"
                >
                  {item.label}
                </button>
              ) : (
                <span
                  aria-current={item.current ? 'step' : undefined}
                  className={`whitespace-nowrap ${
                    item.current
                      ? 'font-extrabold text-teal-800 dark:text-teal-300'
                      : 'font-medium text-stone-400 dark:text-slate-600'
                  }`}
                >
                  {item.label}
                </span>
              )}
            </span>
          ))}
        </nav>
      </div>

      {/* Single discrete on-demand stream switcher (replaces all repeated stream banners) */}
      <div ref={streamMenuRef} className="relative shrink-0">
        {onChangeLevel ? (
          <>
            <button
              type="button"
              data-testid="breadcrumb-change-stream-btn"
              aria-haspopup="menu"
              aria-expanded={streamMenuOpen}
              aria-label={`الشعبة الحالية: ${level.shortAr} — اضغط لتغيير الشعبة`}
              onClick={() => setStreamMenuOpen((v) => !v)}
              className="inline-flex min-h-[30px] cursor-pointer items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs font-extrabold text-stone-700 transition-colors hover:border-teal-400 hover:text-teal-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-teal-500/60 dark:hover:text-teal-300"
            >
              <GraduationCap
                className="h-3.5 w-3.5 shrink-0 text-teal-700 dark:text-teal-400"
                aria-hidden="true"
              />
              <span className="whitespace-nowrap">{level.shortAr}</span>
              <ChevronDown
                className={`h-3 w-3 shrink-0 text-stone-400 transition-transform ${
                  streamMenuOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            {streamMenuOpen && (
              <div
                role="menu"
                aria-label="تغيير الشعبة"
                data-testid="breadcrumb-stream-menu"
                className="absolute left-0 top-full z-40 mt-1.5 w-64 rounded-xl border border-stone-200 bg-white p-1.5 shadow-lg dark:border-slate-700 dark:bg-slate-900"
              >
                <p className="px-2.5 py-1 text-xs font-extrabold text-stone-500 dark:text-slate-400">
                  تغيير الشعبة (يُحفظ تلقائياً)
                </p>
                {STUDENT_LEVELS.map((option) => {
                  const active = option.id === levelId;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={active}
                      data-testid={`breadcrumb-stream-option-${option.id}`}
                      onClick={() => {
                        setStreamMenuOpen(false);
                        if (!active) onChangeLevel(option.id);
                      }}
                      className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-right transition-colors ${
                        active
                          ? 'bg-teal-50 text-teal-900 dark:bg-teal-500/15 dark:text-teal-200'
                          : 'text-stone-700 hover:bg-stone-100 dark:text-slate-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      <div className="min-w-0">
                        <span className="block text-xs font-extrabold">
                          {option.shortAr}
                        </span>
                        <span className="block text-xs font-semibold text-stone-500 dark:text-slate-400">
                          {option.metaAr}
                        </span>
                      </div>
                      {active && (
                        <Check
                          className="h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          <span className="inline-flex items-center gap-1 text-xs font-extrabold text-stone-500 dark:text-slate-400">
            <GraduationCap className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            <span>{level.shortAr}</span>
          </span>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
 * SCREEN 1: LEVEL SELECTION (Eliminates irrelevant content immediately)
 * ========================================================================== */
interface LevelSelectionScreenProps {
  selectedLevel: StudentLevelId;
  hasSavedLevel?: boolean;
  onSelectLevel: (level: StudentLevelId) => void;
}

export function LevelSelectionScreen({
  selectedLevel,
  hasSavedLevel = false,
  onSelectLevel,
}: LevelSelectionScreenProps) {
  return (
    <section
      data-testid="screen-level-selection"
      aria-label="اختيار الشعبة الدراسية"
      className="mx-auto flex max-w-3xl flex-col justify-center py-2"
    >
      <div className="mb-4 space-y-1.5 text-right">
        <p className="text-xs font-extrabold text-teal-700 dark:text-teal-400">
          إعداد أول مرة · اختيار الشعبة
        </p>
        <h1 className="text-2xl font-extrabold tracking-tight text-stone-950 sm:text-3xl dark:text-white">
          اختر شعبتك في البكالوريا للبدء
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-stone-600 dark:text-slate-300">
          يُحفظ اختيارك تلقائياً وتُصفّى جميع الدروس والتمارين والامتحانات حسب شعبتك دون إعادة السؤال، ويمكنك تغييره لاحقاً في أي وقت من الشريط العلوي.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3">
        {STUDENT_LEVELS.map((lvl) => {
          const isPrimary = lvl.id === '3as_se';
          const isSavedCurrent = hasSavedLevel && lvl.id === selectedLevel;
          return (
            <button
              key={lvl.id}
              type="button"
              data-testid={`level-card-${lvl.id}`}
              onClick={() => onSelectLevel(lvl.id)}
              className={`group flex min-h-[92px] w-full cursor-pointer items-center justify-between gap-4 rounded-2xl border p-4 text-right transition-all active:scale-[0.995] sm:p-5 ${
                isPrimary
                  ? 'border-teal-700 bg-white shadow-xs hover:bg-teal-50/40 dark:border-teal-500/70 dark:bg-slate-900 dark:hover:bg-teal-950/25'
                  : 'border-stone-200 bg-white hover:border-stone-400 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-600'
              }`}
            >
              <div className="flex min-w-0 items-start gap-3.5">
                <span
                  className={`mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors ${
                    isPrimary
                      ? 'bg-teal-700 text-white dark:bg-teal-500 dark:text-slate-950'
                      : 'bg-stone-100 text-stone-700 group-hover:bg-stone-200 dark:group-hover:bg-slate-700 dark:bg-slate-800 dark:text-slate-200'
                  }`}
                >
                  <GraduationCap className="h-5 w-5" aria-hidden="true" />
                </span>

                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <span className="text-base font-extrabold text-stone-950 sm:text-lg dark:text-white">
                      {lvl.titleAr}
                    </span>
                    {isSavedCurrent ? (
                      <span className="text-xs font-extrabold text-teal-700 dark:text-teal-400">
                        · شعبتك الحالية
                      </span>
                    ) : isPrimary ? (
                      <span className="text-xs font-extrabold text-teal-700 dark:text-teal-400">
                        · البرنامج الكامل
                      </span>
                    ) : null}
                  </div>
                  <p className="text-xs leading-relaxed text-stone-600 sm:text-sm dark:text-slate-300">
                    {lvl.subtitleAr}
                  </p>
                  <p className="text-xs font-bold text-stone-500 dark:text-slate-400">
                    {lvl.metaAr}
                  </p>
                </div>
              </div>

              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-stone-700 transition-transform group-hover:-translate-x-0.5 group-hover:bg-teal-700 group-hover:text-white dark:bg-slate-800 dark:text-slate-200 dark:group-hover:bg-teal-500 dark:group-hover:text-slate-950">
                <ArrowLeft className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

/* ============================================================================
 * SCREEN 2: TODAY HOME ("اليوم" — 1 Mission = 1 Clic)
 * ========================================================================== */
interface RubriqueSelectionScreenProps {
  levelId: StudentLevelId;
  onChangeLevel?: (nextLevel: StudentLevelId) => void;
  programScope?: ProgramPhaseScope;
  onChangeProgramScope?: (next: ProgramPhaseScope) => void;
  methodoState: UserMethodoState;
  curriculumProgress: CurriculumProgress;
  extraReviewedChapters?: ProgramChapterId[];
  gamificationState?: GamificationState;
  onSelectRubrique: (rubrique: AppRubrique) => void;
  onQuickStartTodayChallenge: () => void;
  onOpenActiveSession15m?: () => void;
  onStartCompletedUnitsSprint: () => void;
  onStartRoadmapDay?: (day: RoadmapDay) => void;
  onOpenShareCard?: () => void;
  onJumpToUnitFlashcards?: (unitId: UnitId) => void;
  onOpenPaperChallenge?: () => void;
  onOpenLessons?: () => void;
  onOpenSeasonalSprint?: (tab?: 'seasons' | 'sprint10') => void;
  onOpenJourJSimulator?: () => void;
  seasonRefreshNonce?: number;
  onOpenSubscriptionOffer?: () => void;
  onRequestUnlockChapter?: (chapterId: ProgramChapterId) => void;
  onStartUnitPractice?: (chapterId: ProgramChapterId) => void;
  subscriptionState?: SubscriptionState;
  dailyNotificationPref?: DailyNotificationPreference;
  onOpenReminderSettings?: () => void;
  onSnoozeDailyReminder?: (minutes: number) => void;
  onApplyDiagnosticResult?: (result: BacDiagnosticResult) => void;
  /** Rendered above the status strip (e.g. Coach Sina "مهمة اليوم" card). */
  headerSlot?: ReactNode;
}

export function RubriqueSelectionScreen({
  levelId,
  programScope,
  onChangeProgramScope,
  methodoState,
  curriculumProgress,
  extraReviewedChapters = [],
  gamificationState,
  onSelectRubrique,
  onQuickStartTodayChallenge,
  onOpenActiveSession15m,
  onStartCompletedUnitsSprint,
  onStartRoadmapDay,
  onOpenShareCard,
  onJumpToUnitFlashcards,
  onOpenPaperChallenge,
  onOpenLessons,
  onOpenSeasonalSprint,
  onOpenJourJSimulator,
  seasonRefreshNonce = 0,
  onOpenSubscriptionOffer,
  onRequestUnlockChapter,
  onStartUnitPractice,
  subscriptionState,
  dailyNotificationPref,
  onOpenReminderSettings,
  onSnoozeDailyReminder,
  onApplyDiagnosticResult,
  headerSlot,
}: RubriqueSelectionScreenProps) {
  const level = getLevelConfig(levelId);
  const radarAvg = computeRadarAverageScore(methodoState.radar_scores);
  const activeSeasonSnap = useMemo(
    () => loadActiveAlgerianSeason(),
    [seasonRefreshNonce],
  );
  const [diagnosticResult, setDiagnosticResult] = useState<BacDiagnosticResult | null>(() =>
    loadBacDiagnosticResult(),
  );
  const [diagnosticModalOpen, setDiagnosticModalOpen] = useState(false);
  const [youtubeBridgeItemId, setYoutubeBridgeItemId] = useState<string | null>(null);
  const [veilleDevoirOpen, setVeilleDevoirOpen] = useState(false);
  const [parentsPitchExpanded, setParentsPitchExpanded] = useState(false);
  const [focusMenuOpen, setFocusMenuOpen] = useState(false);
  const [extraToolsOpen, setExtraToolsOpen] = useState(false);

  const todayDay =
    ROADMAP_DAYS.find((d) => d.day === methodoState.current_day) ??
    ROADMAP_DAYS[0];
  const allowedDomains = getAllowedDomainsForLevel(levelId);
  const allowedChapters = useMemo(
    () => getAllowedChaptersForLevel(levelId),
    [levelId],
  );
  const activeChapterId: ProgramChapterId =
    programScope && programScope.chapterId !== 'all_in_domain'
      ? programScope.chapterId
      : allowedChapters[0] ?? 'u1';
  const activeChapterMeta =
    PROGRAM_CHAPTERS.find((c) => c.id === activeChapterId) ?? PROGRAM_CHAPTERS[0];

  const completedSprintSummary = getCompletedUnitsSummary(
    curriculumProgress.completed_lessons,
    extraReviewedChapters,
    allowedDomains,
  );
  const completedUnitsCount = completedSprintSummary.completedUnitIds.length;

  const emotionalPulse = buildCaptainEmotionalPulse({
    streakDays: methodoState.streak_days,
    reviewedToday: methodoState.last_active_date === todayIsoLocal(),
    studentName: gamificationState?.studentName,
  });
  const estGrade = gamificationState
    ? computeEstimatedBacGrade(methodoState, curriculumProgress, gamificationState.totalXp)
    : undefined;
  const topNudge = gamificationState
    ? computeAlmostFullNudges(curriculumProgress, gamificationState)[0] ?? null
    : null;

  const hasEarnedActivity =
    Boolean(diagnosticResult) ||
    methodoState.completed_days.length > 0 ||
    curriculumProgress.completed_lessons.length > 0 ||
    (gamificationState?.totalXp ?? 0) > 0;
  const displayedRadarAvg = radarAvg;
  const displayedEstGrade = diagnosticResult
    ? diagnosticResult.estimatedBac20
    : hasEarnedActivity
      ? estGrade
      : undefined;

  const subActive = subscriptionState ? isSubscriptionActive(subscriptionState) : false;
  const funnelSnap = useMemo(
    () =>
      computeSevenDayFunnel({
        subscriptionActive: subActive,
        diagnosticDone: Boolean(diagnosticResult),
        activeSessionsCount:
          methodoState.completed_days.length +
          curriculumProgress.quiz_runs +
          curriculumProgress.solved_bugs.length,
        streakDays: methodoState.streak_days,
        hasWilayaOrErrorsReviewed: Boolean(
          (gamificationState?.wilayaCode && gamificationState.wilayaCode !== '16') ||
            methodoState.completed_days.length >= 2,
        ),
        estimatedBac20: displayedEstGrade,
        radarAvgPct: displayedRadarAvg,
      }),
    [
      subActive,
      diagnosticResult,
      methodoState.completed_days.length,
      curriculumProgress.quiz_runs,
      curriculumProgress.solved_bugs.length,
      methodoState.streak_days,
      gamificationState?.wilayaCode,
      displayedEstGrade,
      displayedRadarAvg,
    ],
  );

  const handleStartTodayRoadmapDrill = () => {
    if (onStartRoadmapDay) {
      onStartRoadmapDay(todayDay);
      return;
    }
    onQuickStartTodayChallenge();
  };

  const handleOpenQuickActiveSession15m = () => {
    if (onOpenActiveSession15m) {
      onOpenActiveSession15m();
      return;
    }
    onQuickStartTodayChallenge();
  };

  const todayDurationMin = Math.max(1, Math.round(todayDay.est_sec / 60));

  const handleFunnelCta = () => {
    switch (funnelSnap.ctaAction) {
      case 'diagnostic':
        setDiagnosticModalOpen(true);
        return;
      case 'today_mission':
        handleOpenQuickActiveSession15m();
        return;
      case 'takadoumi':
        onSelectRubrique('takadoumi');
        return;
      case 'open_offer':
        onOpenSubscriptionOffer?.();
        return;
    }
  };

  const coachPlan = useMemo(
    () =>
      buildCoachSinaMissionPlan({
        radarAveragePct: displayedRadarAvg,
        completedDaysCount: methodoState.completed_days.length,
        activeChapterShortAr: activeChapterMeta.shortAr,
        dayTitleAr: todayDay.title_ar,
        hasEarnedActivity,
        topNudgeTitleAr: hasEarnedActivity ? topNudge?.titleAr : null,
      }),
    [
      displayedRadarAvg,
      methodoState.completed_days.length,
      activeChapterMeta.shortAr,
      todayDay.title_ar,
      hasEarnedActivity,
      topNudge?.titleAr,
    ],
  );

  const handleSelectFocusAlternative = (altId: CoachFocusAlternativeId) => {
    setFocusMenuOpen(false);
    if (altId === 'veille_devoir') {
      setVeilleDevoirOpen(true);
      return;
    }
    if (altId === 'scientific_text') {
      if (onOpenPaperChallenge) {
        onOpenPaperChallenge();
      } else {
        onSelectRubrique('manhadjiya');
      }
      return;
    }
    if (onOpenLessons) {
      onOpenLessons();
    } else {
      onSelectRubrique('lessons');
    }
  };

  return (
    <section
      data-testid="screen-rubrique-selection"
      aria-label="اليوم — مهمة كوتش سينا اليومية"
      className="mx-auto max-w-3xl space-y-4 py-0.5"
    >
      {headerSlot}

      {/* 0. Clean Calm Home Status Strip + Discreet Lessons & Share Access */}
      <div
        data-focus-hide="true"
        className="flex flex-col gap-2.5 rounded-xl border border-stone-200 bg-white px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="w-full min-w-0 sm:flex-1">
          <p className="text-xs font-extrabold leading-snug text-stone-900 sm:text-sm dark:text-white">
            {emotionalPulse.greetingTitleAr}
          </p>
          <p
            data-testid="hub-honest-status-line"
            className="mt-0.5 text-xs font-bold leading-relaxed text-stone-500 tabular-nums dark:text-slate-400"
          >
            {hasEarnedActivity && typeof displayedEstGrade === 'number' ? (
              <>
                {level.shortAr} · تقدير الباك {displayedEstGrade}/20
              </>
            ) : (
              <>
                {level.shortAr} · خطة 100 يوم موجّهة بمعايير ONEC
              </>
            )}
          </p>
        </div>

        {(onOpenLessons || (hasEarnedActivity && onOpenShareCard)) && (
          <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0">
            {onOpenLessons && (
              <button
                type="button"
                data-testid="home-open-lessons-btn"
                onPointerEnter={() => prefetchRubrique('lessons')}
                onClick={onOpenLessons}
                className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs font-extrabold text-stone-700 transition-colors hover:border-teal-600/40 hover:bg-teal-50/50 hover:text-teal-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <img
                  src={COACH_SINA_ICONS.cours}
                  alt=""
                  aria-hidden="true"
                  className="h-5 w-5 shrink-0 rounded-md object-contain"
                />
                <span>ملخصات ولوحات الوحدات</span>
              </button>
            )}
            {hasEarnedActivity && onOpenShareCard && (
              <button
                type="button"
                data-testid="hub-share-score-btn"
                onClick={onOpenShareCard}
                className="inline-flex min-h-[34px] cursor-pointer items-center justify-center whitespace-nowrap rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs font-extrabold text-stone-700 transition-colors hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                شارك
              </button>
            )}
          </div>
        )}
      </div>

      {/* =====================================================================
       * BLOC 1 (DOMINANT FOCAL ANCHOR): Coach Sina Copilot Mission Card
       * =================================================================== */}
      <div
        data-testid="rubrique-hero-manhadjiya"
        data-night-owl-card="true"
        className="rounded-2xl border border-teal-700/25 bg-stone-950 p-5 text-white shadow-sm sm:p-6 dark:border-teal-400/35 dark:bg-slate-900"
      >
        {/* Coach Sina Copilot Header */}
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <img
              src={COACH_SINA_ICONS.coachPortrait}
              alt={COACH_SINA_BRAND_AR}
              className="h-10 w-10 shrink-0 rounded-full border-2 border-teal-400/70 object-cover shadow-xs"
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-extrabold leading-tight text-teal-300">
                {COACH_SINA_BRAND_AR} · خطوتك الآن
              </p>
              <p className="mt-0.5 text-xs font-semibold leading-snug text-stone-300">
                {coachPlan.priorityTagAr}
              </p>
            </div>
          </div>

          <div className="shrink-0 text-left tabular-nums">
            <p className="text-xs font-extrabold leading-tight text-teal-300">
              {hasEarnedActivity ? `رادار ${displayedRadarAvg}%` : 'رادار —'}
            </p>
            <p className="mt-0.5 text-xs font-bold leading-tight text-stone-400">
              اليوم {todayDay.day}/{TOTAL_BAC_DAYS}
            </p>
          </div>
        </div>

        {/* Mission Title + Concise ONEC Directive */}
        <div className="mt-3.5">
          <h1 className="text-xl font-extrabold tracking-tight text-white sm:text-2xl">
            {todayDay.title_ar}
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-stone-300 sm:text-sm">
            {hasEarnedActivity && topNudge?.titleAr
              ? coachPlan.directiveAr
              : `تحدّي اليوم (${todayDurationMin} د) في «${activeChapterMeta.shortAr}»: استغلال الوثيقة، تفادي الفخاخ الكلاسيكية، وتصحيح فوري على معايير ONEC.`}
          </p>
        </div>

        {/* Quick Unit Filter Row (single scrollable row with clean end-fade cue) */}
        {onChangeProgramScope && (
          <div className="relative mt-3.5">
            <div
              aria-label="وحدة المراجعة الحالية"
              className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5 pe-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {PROGRAM_CHAPTERS.filter((ch) => allowedChapters.includes(ch.id)).map((ch) => {
                const selected = ch.id === activeChapterId;
                const locked =
                  subscriptionState !== undefined &&
                  !isChapterUnlocked(ch.id, subscriptionState);
                return (
                  <button
                    key={ch.id}
                    type="button"
                    data-testid={`home-unit-pill-${ch.id}`}
                    onClick={() =>
                      onChangeProgramScope({ domainId: ch.domainId, chapterId: ch.id })
                    }
                    className={`inline-flex min-h-[32px] shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-extrabold transition-colors ${
                      selected
                        ? 'bg-teal-500 text-slate-950'
                        : 'bg-white/10 text-stone-200 hover:bg-white/15'
                    }`}
                  >
                    {locked && <Lock className="h-3 w-3 opacity-80" aria-hidden="true" />}
                    <span>{ch.shortAr}</span>
                  </button>
                );
              })}
            </div>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-stone-950 to-transparent dark:from-slate-900"
            />
          </div>
        )}

        {/* Single Clean Progress Bar */}
        <div className="mt-3.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-teal-400 transition-all duration-300"
            style={{ width: `${hasEarnedActivity ? Math.max(8, displayedRadarAvg) : 0}%` }}
          />
        </div>

        {/* Primary Launch (Today's 100-Day Roadmap Drill) + Discreet "تغيير الهدف" */}
        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
          <button
            type="button"
            data-testid="hub-continue-primary-btn"
            onClick={handleStartTodayRoadmapDrill}
            className="inline-flex min-h-[50px] flex-1 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-teal-500 px-4 py-3 text-sm font-extrabold text-slate-950 transition-colors hover:bg-teal-400 active:scale-[0.99] sm:px-5 sm:text-base"
          >
            <Play className="h-4 w-4 shrink-0 fill-current" aria-hidden="true" />
            <span>ابدأ تحدّي اليوم ({todayDurationMin} د)</span>
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>

          <button
            type="button"
            data-testid="coach-change-focus-btn"
            aria-expanded={focusMenuOpen}
            onClick={() => setFocusMenuOpen((v) => !v)}
            className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs font-extrabold text-stone-200 transition-colors hover:bg-white/10"
          >
            <span>تغيير الهدف</span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${focusMenuOpen ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>
        </div>

        {/* Discreet Secondary Access to the 15-Minute Fast Challenge Session */}
        <div className="mt-2.5 flex items-center justify-between gap-2">
          <button
            type="button"
            data-testid="hub-active-session-15m-btn"
            onClick={handleOpenQuickActiveSession15m}
            className="inline-flex min-h-[36px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-bold text-stone-200 transition-colors hover:border-teal-400/50 hover:bg-white/10 hover:text-white sm:w-auto sm:justify-start"
          >
            <Play className="h-3 w-3 shrink-0 text-teal-300" aria-hidden="true" />
            <span>جلسة التحدي السريع · 15 دقيقة</span>
          </button>
        </div>

        {/* Strictly 3 Focus Alternatives Panel (revealed only on demand) */}
        {focusMenuOpen && (
          <div
            data-testid="coach-change-focus-panel"
            className="mt-3 grid grid-cols-1 gap-2 rounded-xl border border-white/10 bg-white/5 p-2.5 sm:grid-cols-3"
          >
            {COACH_FOCUS_ALTERNATIVES.map((alt) => (
              <button
                key={alt.id}
                type="button"
                data-testid={`coach-focus-opt-${alt.id}`}
                onClick={() => handleSelectFocusAlternative(alt.id)}
                className="flex cursor-pointer flex-col justify-between gap-1 rounded-lg border border-white/10 bg-stone-900/90 p-2.5 text-right transition-colors hover:border-teal-400/60 hover:bg-stone-800/90"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-white">
                    {alt.titleAr}
                  </span>
                  <span className="shrink-0 rounded bg-teal-500/20 px-1.5 py-0.5 text-xs font-extrabold text-teal-300 tabular-nums">
                    {alt.durationBadgeAr}
                  </span>
                </div>
                <p className="text-xs leading-snug text-stone-400">
                  {alt.subtitleAr}
                </p>
              </button>
            ))}
          </div>
        )}

        {hasEarnedActivity &&
          topNudge &&
          topNudge.kind === 'unit_mastery' &&
          topNudge.targetLegacyUnit &&
          onJumpToUnitFlashcards && (
            <button
              type="button"
              data-testid="hub-almost-full-link"
              onClick={() => onJumpToUnitFlashcards(topNudge.targetLegacyUnit!)}
              className="mt-2.5 flex w-full cursor-pointer items-center justify-center gap-1.5 text-xs font-bold text-teal-300 hover:text-teal-200 hover:underline"
            >
              <span>أو {topNudge.ctaLabelAr}</span>
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
      </div>

      {/* =====================================================================
       * BLOC 1B: DIRECT 60-SECOND DIAGNOSTIC ACCESS (Visible Right Below Hero)
       * =================================================================== */}
      <div
        data-testid="home-diagnostic-card"
        className="flex flex-col gap-3 rounded-2xl border border-teal-700/20 bg-white px-4 py-3.5 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-teal-400/25 dark:bg-slate-900"
      >
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
            <Target className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-extrabold text-stone-950 dark:text-white">
              تشخيص 60 ثا
              {diagnosticResult ? (
                <span className="ms-2 text-xs font-bold text-teal-700 tabular-nums dark:text-teal-300">
                  · نتيجتك {diagnosticResult.methodoScore20}/20
                </span>
              ) : null}
            </p>
            <p className="mt-0.5 text-xs font-medium text-stone-600 dark:text-slate-300">
              اكتشف نقاط ضعفك المنهجية في دقيقة واحدة
            </p>
          </div>
        </div>

        <button
          type="button"
          data-testid={
            diagnosticResult ? 'bac-diagnostic-retake-btn' : 'bac-diagnostic-start-btn'
          }
          onClick={() => setDiagnosticModalOpen(true)}
          className="inline-flex min-h-[42px] shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-stone-900 px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-stone-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
        >
          <Target className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{diagnosticResult ? 'إعادة التشخيص (60 ثا)' : 'ابدأ تشخيص 60 ثا'}</span>
        </button>
      </div>

      {/* =====================================================================
       * BLOC 2: COMPACT 3 KEY WORKSHOPS (1-Click Direct Access)
       * =================================================================== */}
      <div className="space-y-2">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="text-xs font-extrabold text-stone-600 dark:text-slate-400">
            ورشات أساسية بضغطة واحدة
          </h2>
          <span className="text-xs font-semibold text-stone-400 dark:text-slate-500">
            {activeChapterMeta.shortAr}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <button
            type="button"
            data-testid="home-veille-devoir-btn"
            onClick={() => setVeilleDevoirOpen(true)}
            className="group flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-3.5 text-right transition-colors hover:border-amber-500/70 hover:bg-amber-50/30 sm:flex-col sm:items-start sm:justify-between dark:border-slate-800 dark:bg-slate-900 dark:hover:border-amber-400/60 dark:hover:bg-amber-950/20"
          >
            <div className="flex min-w-0 items-center gap-2.5 sm:w-full">
              <img
                src={COACH_SINA_ICONS.exercices}
                alt=""
                aria-hidden="true"
                className="h-10 w-10 shrink-0 rounded-xl object-contain shadow-xs"
              />
              <div className="min-w-0">
                <span className="block text-sm font-extrabold text-stone-950 dark:text-white">
                  وضع ما قبل الفرض
                </span>
                <p className="mt-0.5 line-clamp-1 text-xs font-medium text-stone-500 sm:line-clamp-2 dark:text-slate-400">
                  إنقاذ 10 د: فخاخ ONEC + وثيقة مفتاحية
                </p>
              </div>
            </div>
            <ArrowLeft
              className="h-4 w-4 shrink-0 text-stone-400 transition-transform group-hover:-translate-x-0.5 group-hover:text-amber-700 sm:hidden dark:group-hover:text-amber-300"
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            data-testid="home-paper-challenge-btn"
            onClick={() =>
              onOpenPaperChallenge
                ? onOpenPaperChallenge()
                : onSelectRubrique('manhadjiya')
            }
            className="group flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-3.5 text-right transition-colors hover:border-teal-600/70 hover:bg-teal-50/30 sm:flex-col sm:items-start sm:justify-between dark:border-slate-800 dark:bg-slate-900 dark:hover:border-teal-400/60 dark:hover:bg-teal-950/20"
          >
            <div className="flex min-w-0 items-center gap-2.5 sm:w-full">
              <img
                src={COACH_SINA_ICONS.methodologie}
                alt=""
                aria-hidden="true"
                className="h-10 w-10 shrink-0 rounded-xl object-contain shadow-xs"
              />
              <div className="min-w-0">
                <span className="block text-sm font-extrabold text-stone-950 dark:text-white">
                  تحرير وتفكيك التعليمات
                </span>
                <p className="mt-0.5 line-clamp-1 text-xs font-medium text-stone-500 sm:line-clamp-2 dark:text-slate-400">
                  ورشة المسوّدة والنص العلمي (25 د)
                </p>
              </div>
            </div>
            <ArrowLeft
              className="h-4 w-4 shrink-0 text-stone-400 transition-transform group-hover:-translate-x-0.5 group-hover:text-teal-700 sm:hidden dark:group-hover:text-teal-300"
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            data-testid="home-open-jourj-btn"
            onClick={() =>
              onOpenJourJSimulator
                ? onOpenJourJSimulator()
                : onSelectRubrique('taalam')
            }
            className="group flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-3.5 text-right transition-colors hover:border-emerald-600/70 hover:bg-emerald-50/30 sm:flex-col sm:items-start sm:justify-between dark:border-slate-800 dark:bg-slate-900 dark:hover:border-emerald-400/60 dark:hover:bg-emerald-950/20"
          >
            <div className="flex min-w-0 items-center gap-2.5 sm:w-full">
              <img
                src={COACH_SINA_ICONS.sujetsBac}
                alt=""
                aria-hidden="true"
                className="h-10 w-10 shrink-0 rounded-xl object-contain shadow-xs"
              />
              <div className="min-w-0">
                <span className="block text-sm font-extrabold text-stone-950 dark:text-white">
                  مواضيع ومحاكاة الباك
                </span>
                <p className="mt-0.5 line-clamp-1 text-xs font-medium text-stone-500 sm:line-clamp-2 dark:text-slate-400">
                  اختيار الموضوع والتدريب على الورقة (3 د)
                </p>
              </div>
            </div>
            <ArrowLeft
              className="h-4 w-4 shrink-0 text-stone-400 transition-transform group-hover:-translate-x-0.5 group-hover:text-emerald-700 sm:hidden dark:group-hover:text-emerald-300"
              aria-hidden="true"
            />
          </button>
        </div>
      </div>

      {/* =====================================================================
       * BLOC 3: DISCREET COLLAPSIBLE SECONDARY DRAWER (Zero Home Clutter)
       * =================================================================== */}
      <div className="rounded-2xl border border-stone-200/90 bg-white dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          data-testid="home-extra-tools-toggle"
          aria-expanded={extraToolsOpen}
          onClick={() => setExtraToolsOpen((v) => !v)}
          className="flex min-h-[52px] w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-right transition-colors hover:bg-stone-50/80 dark:hover:bg-slate-800/60"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src={COACH_SINA_ICONS.planningBac}
              alt=""
              aria-hidden="true"
              className="h-8 w-8 shrink-0 rounded-lg object-contain"
            />
            <div className="min-w-0">
              <span className="block text-xs font-extrabold text-stone-900 dark:text-white">
                أدوات ومواسم إضافية
              </span>
              <span className="block truncate text-xs font-semibold text-stone-500 dark:text-slate-400">
                اختبار بعد يوتيوب · {activeSeasonSnap.season.titleAr}
              </span>
            </div>
          </div>

          <ChevronDown
            className={`h-4 w-4 shrink-0 text-stone-500 transition-transform dark:text-slate-400 ${
              extraToolsOpen ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </button>

        {extraToolsOpen && (
          <div
            data-testid="home-extra-tools-content"
            className="space-y-3 border-t border-stone-200/80 p-3.5 dark:border-slate-800"
          >
            {/* 7-Day Onboarding Funnel (when unsubscribed; Diagnostic 60s CTA lives directly on Home) */}
            {funnelSnap.visible && (
              <div
                data-testid="seven-day-funnel-card"
                className="rounded-xl border border-stone-200 bg-stone-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/60"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-teal-800 dark:text-teal-300">
                    {funnelSnap.dayProgressLabelAr}
                  </span>
                </div>

                <div className="mt-2 grid grid-cols-4 gap-1.5">
                  {funnelSnap.milestones.map((m) => (
                    <div
                      key={m.id}
                      className={`rounded-lg border px-2 py-1.5 text-center ${
                        m.done
                          ? 'border-emerald-300/80 bg-emerald-50/70 text-emerald-900 dark:border-emerald-500/35 dark:bg-emerald-950/30 dark:text-emerald-200'
                          : m.active
                            ? 'border-teal-500/60 bg-teal-50/70 text-teal-950 dark:border-teal-400/50 dark:bg-teal-950/30 dark:text-teal-100'
                            : 'border-stone-200/80 bg-white text-stone-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400'
                      }`}
                    >
                      <p className="text-xs font-bold">{m.dayLabelAr}</p>
                      <p className="mt-0.5 flex items-center justify-center gap-1 truncate text-xs font-extrabold">
                        {m.done && <Check className="h-3 w-3 shrink-0" aria-hidden="true" />}
                        <span className="truncate">{m.titleAr}</span>
                      </p>
                    </div>
                  ))}
                </div>

                <div className="mt-3 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <img
                      src={COACH_SINA_ICONS.progression}
                      alt=""
                      aria-hidden="true"
                      className="h-9 w-9 shrink-0 rounded-xl object-contain shadow-xs"
                    />
                    <div className="min-w-0">
                      <h3 className="text-sm font-extrabold text-stone-950 dark:text-white">
                        {funnelSnap.headlineAr}
                      </h3>
                      <p className="mt-0.5 text-xs font-medium text-stone-600 dark:text-slate-300">
                        {funnelSnap.sublineAr}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {funnelSnap.ctaAction !== 'diagnostic' && (
                      <button
                        type="button"
                        data-testid="seven-day-funnel-cta-btn"
                        onClick={handleFunnelCta}
                        className="inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-stone-900 px-3.5 py-2 text-xs font-extrabold text-white transition-colors hover:bg-stone-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
                      >
                        <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{funnelSnap.ctaLabelAr}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      data-testid="home-parents-whatsapp-toggle"
                      onClick={() => setParentsPitchExpanded((v) => !v)}
                      className="inline-flex min-h-[38px] cursor-pointer items-center justify-center whitespace-nowrap rounded-xl border border-emerald-300 bg-emerald-50/70 px-3 py-2 text-xs font-extrabold text-emerald-900 transition-colors hover:bg-emerald-100 dark:border-emerald-500/40 dark:bg-emerald-950/30 dark:text-emerald-200"
                    >
                      رسالة للولي (890 دج)
                    </button>
                  </div>
                </div>

                {parentsPitchExpanded && (
                  <ParentsWhatsappPitchCard
                    offerId="individual"
                    requestedUnitTitleAr={activeChapterMeta.shortAr}
                  />
                )}
              </div>
            )}

            {/* Pont avec le réel (YouTube / Cours particuliers 3-min check) */}
            <div
              data-testid="home-youtube-bridge-card"
              className="rounded-xl border border-stone-200 bg-stone-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/60"
            >
              <p className="text-xs font-extrabold text-stone-950 dark:text-white">
                شفت فيديو الدرس في يوتيوب أو درت لي كور؟ اختبر منهجيتك في 3 دقائق
              </p>
              <div className="mt-2 flex flex-nowrap items-center gap-2 overflow-x-auto pb-1">
                {YOUTUBE_BRIDGE_CHECKS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`yt-bridge-btn-${item.id}`}
                    onClick={() => setYoutubeBridgeItemId(item.id)}
                    className={`inline-flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-extrabold transition-colors ${
                      item.isFreePreview
                        ? 'border-amber-300 bg-amber-50/75 text-amber-950 hover:bg-amber-100 dark:border-amber-500/35 dark:bg-amber-950/35 dark:text-amber-200'
                        : 'border-teal-200 bg-teal-50/70 text-teal-900 hover:bg-teal-100 dark:border-teal-500/35 dark:bg-teal-950/35 dark:text-teal-200'
                    }`}
                  >
                    <span>{item.unitTitleAr}</span>
                    {item.isFreePreview && (
                      <span className="text-xs font-bold opacity-80">· مجاني</span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Algerian Seasons & 10-Day Sprint */}
            {onOpenSeasonalSprint && (
              <div
                data-testid="home-algerian-season-bar"
                className="flex flex-col justify-between gap-2.5 rounded-xl border border-stone-200 bg-stone-50/70 px-3.5 py-3 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-950/60"
              >
                <div className="min-w-0">
                  <div className="truncate text-xs font-black text-stone-950 dark:text-white">
                    موسم الآن: {activeSeasonSnap.season.titleAr}
                  </div>
                  <div className="truncate text-xs font-semibold text-stone-500 dark:text-slate-400">
                    {activeSeasonSnap.season.windowLabelAr} · 6 مواسم + سبرينت آخر 10 أيام
                  </div>
                </div>
                <button
                  type="button"
                  data-testid="home-open-seasons-btn"
                  onClick={() => onOpenSeasonalSprint('seasons')}
                  className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-teal-200 bg-teal-50/75 px-3 py-1.5 text-xs font-extrabold text-teal-900 transition-colors hover:bg-teal-100 dark:border-teal-500/35 dark:bg-teal-950/35 dark:text-teal-200"
                >
                  <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>المواسم و10 أيام</span>
                </button>
              </div>
            )}

            {/* Completed Units Sprint strip (only when student finished >= 1 unit) */}
            {completedUnitsCount > 0 && (
              <button
                type="button"
                data-testid="rubrique-completed-sprint-btn"
                onPointerEnter={() => prefetchScreen('completedSprint')}
                onFocus={() => prefetchScreen('completedSprint')}
                onClick={onStartCompletedUnitsSprint}
                className="flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-teal-700/25 bg-teal-50/70 px-3.5 py-2.5 text-right text-xs font-extrabold text-teal-900 transition-colors hover:bg-teal-100/80 dark:border-teal-500/30 dark:bg-teal-950/35 dark:text-teal-200 dark:hover:bg-teal-950/55"
              >
                <span className="inline-flex items-center gap-2">
                  <img
                    src={COACH_SINA_ICONS.fichesRevision}
                    alt=""
                    aria-hidden="true"
                    className="h-6 w-6 shrink-0 rounded-md object-contain"
                  />
                  <span className="tabular-nums">
                    سبرنت تثبيت الوحدات المكتملة ({completedUnitsCount} وحدات · {completedSprintSummary.totalAvailableCount} سؤال)
                  </span>
                </span>
                <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            )}

            {/* Daily Reminder Banner */}
            {dailyNotificationPref && onOpenReminderSettings && onSnoozeDailyReminder && (
              <HomeSmartReminderBanner
                preference={dailyNotificationPref}
                lastActiveDate={methodoState.last_active_date}
                streakDays={methodoState.streak_days}
                onStartDailyReview={onQuickStartTodayChallenge}
                onSnooze={onSnoozeDailyReminder}
                onOpenSettings={onOpenReminderSettings}
              />
            )}
          </div>
        )}
      </div>

      {/* Modals */}
      <VeilleDevoirModal
        open={veilleDevoirOpen}
        initialChapterId={activeChapterId}
        allowedChapterIds={allowedChapters}
        subscriptionState={subscriptionState}
        onRequestUnlockChapter={onRequestUnlockChapter}
        onStartUnitPractice={onStartUnitPractice}
        onClose={() => setVeilleDevoirOpen(false)}
      />

      <BacDiagnosticModal
        open={diagnosticModalOpen}
        onClose={() => setDiagnosticModalOpen(false)}
        onComplete={(res) => {
          setDiagnosticResult(res);
          const z = loadZeroIllusionProgress();
          saveZeroIllusionProgress({ ...z, palier0DiagnosticDone: true });
          onApplyDiagnosticResult?.(res);
        }}
        onStartPriorityAction={(target) => onSelectRubrique(target)}
      />

      <ZeroIllusionTrainerModal
        key={youtubeBridgeItemId ?? 'closed'}
        mode={youtubeBridgeItemId ? 'youtube_bridge' : null}
        initialItemId={youtubeBridgeItemId ?? undefined}
        onClose={() => setYoutubeBridgeItemId(null)}
      />
    </section>
  );
}

type BottomTabId = 'today' | 'lessons' | 'taalam' | 'manhadjiya' | 'takadoumi';

const BOTTOM_TABS: {
  id: BottomTabId;
  label: string;
  icon: typeof Home;
}[] = [
  { id: 'today', label: 'اليوم', icon: Home },
  { id: 'lessons', label: 'الدروس', icon: BookOpen },
  { id: 'taalam', label: 'تدرّب', icon: Zap },
  { id: 'manhadjiya', label: 'المنهجية', icon: KeyRound },
  { id: 'takadoumi', label: 'تقدّمي', icon: TrendingUp },
];

interface GuidedBottomActionBarProps {
  activeRubrique: AppRubrique | null;
  onSelectRubrique: (rubrique: AppRubrique) => void;
  onGoHome?: () => void;
}

export function GuidedBottomActionBar({
  activeRubrique,
  onSelectRubrique,
  onGoHome,
}: GuidedBottomActionBarProps) {
  return (
    <nav
      dir="rtl"
      aria-label="التنقل السفلي بين الأقسام الرئيسية"
      data-testid="guided-bottom-bar"
      className="fixed inset-x-0 bottom-0 z-30 h-16 border-t border-stone-200/90 bg-white/95 pb-safe pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden dark:border-slate-800 dark:bg-slate-950/95"
    >
      <div
        data-testid="bottom-rubriques-nav"
        className="mx-auto grid h-full max-w-lg grid-cols-5 items-center gap-0.5 px-1 sm:gap-2 sm:px-4"
      >
        {BOTTOM_TABS.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.id === 'today'
              ? activeRubrique === null
              : activeRubrique === item.id;
          return (
            <button
              key={item.id}
              type="button"
              data-testid={`bottom-rubrique-${item.id}`}
              aria-current={isActive ? 'page' : undefined}
              onPointerEnter={() => {
                if (item.id !== 'today') prefetchRubrique(item.id);
              }}
              onFocus={() => {
                if (item.id !== 'today') prefetchRubrique(item.id);
              }}
              onClick={() => {
                if (item.id === 'today') {
                  if (onGoHome) onGoHome();
                  else onSelectRubrique('manhadjiya');
                } else {
                  onSelectRubrique(item.id);
                }
              }}
              className={`flex min-h-[54px] min-w-0 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-xs font-extrabold whitespace-nowrap transition-colors sm:px-3 ${
                isActive
                  ? 'text-teal-800 dark:text-teal-300'
                  : 'text-stone-600 hover:bg-stone-100/80 hover:text-stone-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white'
              }`}
            >
              <span
                className={`flex h-7 w-10 items-center justify-center rounded-lg transition-colors ${
                  isActive
                    ? 'bg-teal-100 text-teal-800 dark:bg-teal-500/20 dark:text-teal-300'
                    : ''
                }`}
              >
                <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
              </span>
              <span className="truncate leading-none">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
