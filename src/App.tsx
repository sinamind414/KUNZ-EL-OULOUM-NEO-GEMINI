// src/App.tsx
// Slim, modular root shell for the 4-Rubrique BAC SVT Algérie App:
// Complex state & side effects are delegated to AppSessionContext + custom hooks,
// and every heavy non-startup screen, modal, drawer, and overlay is code-split
// with React.lazy() and dedicated RTL Arabic Suspense fallbacks.

import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard } from 'lucide-react';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import { AppHeader } from './components/AppHeader';
import { DailyCoachGuideCard } from './components/DailyCoachGuideCard';
import {
  GuidedBottomActionBar,
  GuidedBreadcrumbBar,
  LevelSelectionScreen,
  RubriqueSelectionScreen,
} from './components/GuidedFlowScreens';
import {
  DrawerChunkFallback,
  FloatingBubbleFallback,
  ModalChunkFallback,
  OverlayChunkFallback,
  WorkspaceChunkFallback,
} from './components/LazyFallbacks';
import { OfflineIndicator } from './components/OfflineIndicator';
import { AppSessionProvider, useAppSession } from './context/AppSessionContext';
import { useCoachDailyPlan } from './hooks/useCoachDailyPlan';
import { useFocusModes } from './hooks/useFocusModes';
import { useGamificationAndVictory } from './hooks/useGamificationAndVictory';
import { useGuidedNavigation } from './hooks/useGuidedNavigation';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { useLearningProgress } from './hooks/useLearningProgress';
import { useNotificationsAndReminders } from './hooks/useNotificationsAndReminders';
import { getAbsoluteFocusLabelAr } from './lib/absoluteFocusMode';
import {
  getCoachStepTaalamMode,
  toTaalamUnitId,
  type CoachPlanStep,
} from './lib/coachProfile';
import { recordActivityPaceSample } from './lib/dailyNotificationScheduler';
import type { KeyboardShortcutAction } from './lib/keyboardShortcuts';
import { getNightOwlSpotlightLabelAr } from './lib/nightOwlFocus';
import { ROADMAP_DAYS, getNextDayToPlay } from './lib/methodoEngine';
import { isChapterUnlocked, isSubscriptionActive } from './lib/subscriptionEngine';

import {
  loadAppSplashScreen,
  loadCapitaineChatDrawer,
  loadCapitaineKunz,
  loadCoachOnboardingWizard,
  loadCompletedUnitsSprintModal,
  loadDomainSelectionScreen,
  loadKeyboardShortcutsModal,
  loadLessonsView,
  loadManhadjiyaView,
  loadMicroGameModal,
  loadNightOwlFocusOverlay,
  loadShareScoreCardModal,
  loadSubscriptionSettingsModal,
  loadTaalamView,
  loadTakadoumiView,
  loadVictoryBurstOverlay,
  scheduleCoreScreensIdlePrefetch,
} from './lib/lazyScreenLoaders';

// Lazy-loaded heavy screens, modals, drawers, and overlays (prefetched on hover & idle)
const DomainSelectionScreen = lazy(loadDomainSelectionScreen);
const LessonsView = lazy(loadLessonsView);
const TaalamView = lazy(loadTaalamView);
const ManhadjiyaView = lazy(loadManhadjiyaView);
const TakadoumiView = lazy(loadTakadoumiView);
const MicroGameModal = lazy(loadMicroGameModal);
const CompletedUnitsSprintModal = lazy(loadCompletedUnitsSprintModal);
const SubscriptionSettingsModal = lazy(loadSubscriptionSettingsModal);
const ShareScoreCardModal = lazy(loadShareScoreCardModal);
const CapitaineChatDrawer = lazy(loadCapitaineChatDrawer);
const CapitaineKunz = lazy(loadCapitaineKunz);
const NightOwlFocusOverlay = lazy(loadNightOwlFocusOverlay);
const VictoryBurstOverlay = lazy(loadVictoryBurstOverlay);
const AppSplashScreen = lazy(loadAppSplashScreen);
const KeyboardShortcutsModal = lazy(loadKeyboardShortcutsModal);
const CoachOnboardingWizard = lazy(loadCoachOnboardingWizard);
const ActiveSession15MinModal = lazy(() =>
  import('./components/ActiveSession15MinModal').then((m) => ({
    default: m.ActiveSession15MinModal,
  })),
);
const PaperChallengeModal = lazy(() =>
  import('./components/PaperChallengeModal').then((m) => ({
    default: m.PaperChallengeModal,
  })),
);
const WeakGradeDiagnosticModal = lazy(() =>
  import('./components/WeakGradeDiagnosticModal').then((m) => ({
    default: m.WeakGradeDiagnosticModal,
  })),
);
const SeasonalSprintModal = lazy(() =>
  import('./components/SeasonalSprintModal').then((m) => ({
    default: m.SeasonalSprintModal,
  })),
);
const SubjectChoiceSimulatorModal = lazy(() =>
  import('./components/SubjectChoiceSimulatorModal').then((m) => ({
    default: m.SubjectChoiceSimulatorModal,
  })),
);

const WORKSPACE_LOADING_LABELS: Record<
  'lessons' | 'taalam' | 'manhadjiya' | 'takadoumi',
  string
> = {
  lessons: 'جاري تحميل فضاء الدروس والملخصات...',
  taalam: 'جاري تحميل فضاء التدريب والبطاقات...',
  manhadjiya: 'جاري تحميل فضاء المنهجية والتدريب...',
  takadoumi: 'جاري تحميل لوحة التقدّم والرادار...',
};

export default function App() {
  return (
    <AppSessionProvider>
      <KunzAppShell />
    </AppSessionProvider>
  );
}

function KunzAppShell() {
  const {
    floatingBubble,
    showFloatingBubble,
    dismissFloatingBubble,
    subscription,
    settingsModal,
    registerOnEntitlementDropped,
  } = useAppSession();

  // Bridge refs to coordinate independent domain hooks cleanly
  const grantXpRef = useRef<
    (
      amount: number,
      opts?: Parameters<ReturnType<typeof useGamificationAndVictory>['grantXp']>[1],
    ) => void
  >(() => {});
  const showVictoryRef = useRef<
    ReturnType<typeof useGamificationAndVictory>['showVictoryEvent']
  >(() => {});
  const launchDailyRef = useRef<() => void>(() => {});
  const closeCapitaineRef = useRef<() => void>(() => {});
  const recordVerbOutcomeRef = useRef<
    (params: {
      checklistId: Parameters<ReturnType<typeof useLearningProgress>['handleStartTargetedChecklist']>[0];
      verbAr?: string;
      hadError: boolean;
      contextAr?: string;
    }) => void
  >(() => {});
  const openSmartCardRef = useRef<
    (
      checklistId: Parameters<
        ReturnType<typeof useLearningProgress>['handleStartTargetedChecklist']
      >[0],
    ) => void
  >(() => {});

  const learning = useLearningProgress({
    onShowFloatingBubble: showFloatingBubble,
    onRecordVerbOutcome: useCallback(
      (params) => recordVerbOutcomeRef.current(params),
      [],
    ),
    onGrantXp: useCallback((amount, opts) => grantXpRef.current(amount, opts), []),
    onShowVictoryEvent: useCallback((event) => showVictoryRef.current(event), []),
    hasActiveSubscription: useCallback(
      () => isSubscriptionActive(subscription.subscriptionStateRef.current),
      [subscription.subscriptionStateRef],
    ),
    onGuardianViolation: subscription.handleGuardianViolation,
  });

  const gamification = useGamificationAndVictory(
    learning.methodoState,
    learning.curriculumProgress,
  );
  grantXpRef.current = gamification.grantXp;
  showVictoryRef.current = gamification.showVictoryEvent;

  const focus = useFocusModes(learning.methodoState.theme);

  const notifications = useNotificationsAndReminders({
    currentDay: learning.methodoState.current_day,
    lastActiveDate: learning.methodoState.last_active_date,
    streakDays: learning.methodoState.streak_days,
    completedDaysCount: learning.methodoState.completed_days.length,
    frequentTrapsHit: learning.methodoState.frequent_traps_hit,
    onShowFloatingBubble: showFloatingBubble,
    onLaunchDaily3MinFromNotification: useCallback(
      () => launchDailyRef.current(),
      [],
    ),
    onOpenSmartMethodoCard: useCallback(
      (checklistId) => openSmartCardRef.current(checklistId),
      [],
    ),
  });
  closeCapitaineRef.current = notifications.closeCapitaine;
  recordVerbOutcomeRef.current = notifications.recordActionVerbOutcome;
  openSmartCardRef.current = learning.handleStartTargetedChecklist;

  const handleClearActiveModals = useCallback(() => {
    learning.setActiveSession(null);
    learning.setCompletedSprintState(null);
  }, [learning.setActiveSession, learning.setCompletedSprintState]);

  const nav = useGuidedNavigation({
    subscriptionState: subscription.subscriptionState,
    onRequestUnlockChapter: subscription.handleRequestUnlockChapter,
    onGuardianViolation: subscription.handleGuardianViolation,
    onClearActiveModals: handleClearActiveModals,
    onCloseCapitaine: useCallback(() => closeCapitaineRef.current(), []),
    onSetLessonTarget: learning.setLessonTarget,
    onScreenTransition: learning.refreshExtraReviewedChapters,
  });

  // Coach Sina persistent profile + deterministic "مهمة اليوم" plan.
  const coach = useCoachDailyPlan({
    levelId: nav.studentLevel,
    curriculumProgress: learning.curriculumProgress,
    lessonSm2Store: learning.lessonSm2Store,
  });

  /**
   * Routes a daily mission micro-step to the real app screen with the exact
   * chapter preselected (lesson -> Lessons, methodo -> Manhadjiya loop,
   * flashcards/qcm/recall/bac drill -> Taalam scoped to that chapter).
   */
  const handleStartCoachStep = useCallback(
    (step: CoachPlanStep) => {
      const { chapterId, domainId, action } = step.target;
      if (!isChapterUnlocked(chapterId, subscription.subscriptionState)) {
        subscription.handleRequestUnlockChapter(chapterId);
        return;
      }
      if (action === 'lesson') {
        nav.handleSelectLessonChapter(domainId, chapterId);
        return;
      }
      if (action === 'methodo') {
        nav.handleOpenManhadjiyaWorkspace('understand');
        return;
      }
      const taalamMode = getCoachStepTaalamMode(action);
      if (!taalamMode) return;
      // Scope first so Taalam opens on the mission's unit, then launch the mode.
      nav.handleChangeProgramScope({ domainId, chapterId });
      nav.handleSelectTaalamLaunch(toTaalamUnitId(chapterId), taalamMode);
    },
    [
      nav.handleSelectLessonChapter,
      nav.handleOpenManhadjiyaWorkspace,
      nav.handleChangeProgramScope,
      nav.handleSelectTaalamLaunch,
      subscription.subscriptionState,
      subscription.handleRequestUnlockChapter,
    ],
  );

  useEffect(() => {
    registerOnEntitlementDropped(nav.clampToFreeScope);
  }, [registerOnEntitlementDropped, nav.clampToFreeScope]);

  // Warm up core screen chunks in idle time so every button click renders in < 100ms
  useEffect(() => {
    return scheduleCoreScreensIdlePrefetch();
  }, []);

  // Daily reminder challenge launches the unified 15-minute Active Session directly (see handleOpenActiveSession15m below)

  const handleToggleTheme = useCallback(() => {
    if (focus.nightOwlState.enabled) {
      focus.handleExitNightOwl();
    }
    learning.toggleThemeMode();
  }, [focus.nightOwlState.enabled, focus.handleExitNightOwl, learning.toggleThemeMode]);

  const handleJumpToUnitFlashcards = useCallback(
    (unitId: Parameters<typeof nav.handleSelectTaalamLaunch>[0]) => {
      nav.handleSelectTaalamLaunch(unitId, 'flashcards');
    },
    [nav.handleSelectTaalamLaunch],
  );

  const [shortcutsModalOpen, setShortcutsModalOpen] = useState(false);
  const [activeSession15mOpen, setActiveSession15mOpen] = useState(false);
  const [paperChallengeOpen, setPaperChallengeOpen] = useState(false);
  const [weakGradeModalOpen, setWeakGradeModalOpen] = useState(false);
  const [seasonalModalOpen, setSeasonalModalOpen] = useState(false);
  const [seasonalModalTab, setSeasonalModalTab] = useState<'seasons' | 'sprint10'>('seasons');
  const [jourJModalOpen, setJourJModalOpen] = useState(false);
  const [seasonRefreshNonce, setSeasonRefreshNonce] = useState(0);

  const activeSessionChapterId =
    nav.programScope.chapterId !== 'all_in_domain'
      ? nav.programScope.chapterId
      : 'u1';

  const handleOpenActiveSession15m = useCallback(() => {
    recordActivityPaceSample(new Date(), 'active_session_15m_start');
    focus.dismissSplash();
    subscription.handleCloseSettings();
    setActiveSession15mOpen(true);
  }, [focus.dismissSplash, subscription.handleCloseSettings]);
  launchDailyRef.current = handleOpenActiveSession15m;

  const handleOpenSeasonalSprint = useCallback(
    (tab: 'seasons' | 'sprint10' = 'seasons') => {
      setSeasonalModalTab(tab);
      setSeasonalModalOpen(true);
    },
    [],
  );

  const handleLaunchSeasonalAction = useCallback(
    (
      action:
        | 'active_session_15m'
        | 'veille_devoir'
        | 'paper_challenge_25m'
        | 'jour_j_simulator',
      chapterId: Parameters<typeof nav.handleChangeProgramScope>[0]['chapterId'],
    ) => {
      if (chapterId !== 'all_in_domain') {
        const domainId = chapterId.startsWith('d3')
          ? 'd3'
          : chapterId.startsWith('d2')
            ? 'd2'
            : 'd1';
        nav.handleChangeProgramScope({ domainId, chapterId });
      }
      if (action === 'jour_j_simulator') {
        setJourJModalOpen(true);
        return;
      }
      if (action === 'paper_challenge_25m') {
        setPaperChallengeOpen(true);
        return;
      }
      if (action === 'veille_devoir') {
        nav.handleGoHome();
        setActiveSession15mOpen(true);
        return;
      }
      setActiveSession15mOpen(true);
    },
    [nav],
  );

  const handleLaunchWeakGradePrescription = useCallback(
    (
      action:
        | 'active_session_15m'
        | 'paper_challenge_25m'
        | 'verb_duels'
        | 'decomposer'
        | 'taalam_bugs',
    ) => {
      setWeakGradeModalOpen(false);
      if (action === 'active_session_15m') {
        setActiveSession15mOpen(true);
        return;
      }
      if (action === 'paper_challenge_25m') {
        setPaperChallengeOpen(true);
        return;
      }
      if (action === 'decomposer') {
        nav.handleOpenManhadjiyaWorkspace('understand');
        return;
      }
      if (action === 'verb_duels') {
        nav.handleSelectRubrique('manhadjiya');
        return;
      }
      nav.handleSelectTaalamLaunch('u1', 'bugs');
    },
    [nav],
  );

  const anyModalOpen = Boolean(
    learning.activeSession ||
      learning.completedSprintState ||
      settingsModal.isOpen ||
      gamification.shareModalOpen ||
      shortcutsModalOpen ||
      activeSession15mOpen ||
      paperChallengeOpen ||
      weakGradeModalOpen ||
      seasonalModalOpen ||
      jourJModalOpen ||
      coach.onboardingOpen,
  );
  const chromeHidden = Boolean(
    focus.showSplash || focus.absoluteFocusState.enabled || anyModalOpen,
  );
  const capitaineDrawerActive =
    notifications.capitaineOpen || notifications.capitaineGlossaryOpen;
  const hasVisibleFloatingBubble = Boolean(
    !chromeHidden &&
      floatingBubble &&
      !(floatingBubble.isSmartMethodoAlert && nav.activeRubrique === 'takadoumi') &&
      !(floatingBubble.isInactivityReminder && nav.flowStep === 'rubrique'),
  );
  const currentRoadmapDay =
    ROADMAP_DAYS.find((d) => d.day === learning.methodoState.current_day) ??
    ROADMAP_DAYS[0];

  const handleKeyboardShortcut = useCallback(
    (action: KeyboardShortcutAction) => {
      switch (action) {
        case 'open_settings':
          subscription.handleOpenSettings();
          return;
        case 'open_reminders':
          subscription.handleOpenReminderSettings();
          return;
        case 'open_capitaine':
          notifications.openCapitaine();
          return;
        case 'go_lessons':
          nav.handleGoHome();
          return;
        case 'go_taalam':
          nav.handleSelectRubrique('taalam');
          return;
        case 'go_manhadjiya':
          nav.handleSelectRubrique('manhadjiya');
          return;
        case 'go_takadoumi':
          nav.handleSelectRubrique('takadoumi');
          return;
        case 'go_home':
          nav.handleGoHome();
          return;
        case 'toggle_focus':
          focus.handleToggleAbsoluteFocus();
          return;
        case 'toggle_night_owl':
          focus.handleToggleNightOwl();
          return;
        case 'toggle_help':
          setShortcutsModalOpen((prev) => !prev);
          return;
        case 'escape_back':
          if (coach.onboardingOpen) {
            coach.closeOnboarding();
            return;
          }
          if (jourJModalOpen) {
            setJourJModalOpen(false);
            return;
          }
          if (seasonalModalOpen) {
            setSeasonalModalOpen(false);
            return;
          }
          if (weakGradeModalOpen) {
            setWeakGradeModalOpen(false);
            return;
          }
          if (paperChallengeOpen) {
            setPaperChallengeOpen(false);
            return;
          }
          if (activeSession15mOpen) {
            setActiveSession15mOpen(false);
            return;
          }
          if (shortcutsModalOpen) {
            setShortcutsModalOpen(false);
            return;
          }
          if (settingsModal.isOpen) {
            subscription.handleCloseSettings();
            return;
          }
          if (gamification.shareModalOpen) {
            gamification.closeShareModal();
            return;
          }
          if (notifications.capitaineOpen) {
            notifications.closeCapitaine();
            return;
          }
          if (notifications.capitaineGlossaryOpen) {
            notifications.closeCapitaineGlossary();
            return;
          }
          if (learning.activeSession) {
            learning.setActiveSession(null);
            return;
          }
          if (learning.completedSprintState) {
            learning.setCompletedSprintState(null);
            return;
          }
          // useFocusModes already listens for Escape to exit absolute focus cleanly
          if (focus.absoluteFocusState.enabled) {
            return;
          }
          if (
            nav.flowStep !== 'level' &&
            !(nav.flowStep === 'rubrique' && nav.hasSavedLevel)
          ) {
            nav.handleGoBackStep();
          }
          return;
      }
    },
    [
      jourJModalOpen,
      seasonalModalOpen,
      weakGradeModalOpen,
      paperChallengeOpen,
      activeSession15mOpen,
      shortcutsModalOpen,
      coach.onboardingOpen,
      coach.closeOnboarding,
      settingsModal.isOpen,
      gamification.shareModalOpen,
      gamification.closeShareModal,
      notifications.capitaineOpen,
      notifications.capitaineGlossaryOpen,
      notifications.openCapitaine,
      notifications.closeCapitaine,
      notifications.closeCapitaineGlossary,
      learning.activeSession,
      learning.completedSprintState,
      learning.setActiveSession,
      learning.setCompletedSprintState,
      focus.absoluteFocusState.enabled,
      focus.handleToggleAbsoluteFocus,
      focus.handleToggleNightOwl,
      subscription.handleOpenSettings,
      subscription.handleOpenReminderSettings,
      subscription.handleCloseSettings,
      nav.flowStep,
      nav.hasSavedLevel,
      nav.handleSelectRubrique,
      nav.handleGoHome,
      nav.handleGoBackStep,
    ],
  );

  useKeyboardShortcuts({
    modalOpen: anyModalOpen || capitaineDrawerActive,
    splashVisible: focus.showSplash,
    onAction: handleKeyboardShortcut,
  });

  return (
    <div
      dir="rtl"
      className="min-h-screen overflow-x-clip bg-[#FAFAF9] text-stone-900 transition-colors dark:bg-slate-950 dark:text-slate-100"
    >
      <AppHeader
        activeRubrique={
          nav.flowStep === 'domain' || nav.flowStep === 'workspace'
            ? nav.activeRubrique
            : null
        }
        onSelectRubrique={nav.handleSelectRubrique}
        onGoHome={nav.handleGoHome}
        streakDays={learning.methodoState.streak_days}
        streakVisible={focus.streakVisible}
        totalXp={gamification.gamificationState.totalXp}
        theme={learning.methodoState.theme}
        absoluteFocusEnabled={focus.absoluteFocusState.enabled}
        absoluteFocusLabelAr={getAbsoluteFocusLabelAr(
          nav.activeRubrique,
          nav.flowStep,
        )}
        onToggleAbsoluteFocus={focus.handleToggleAbsoluteFocus}
        hideMobileBottomNav
      />

      <main className="mx-auto w-full max-w-5xl min-w-0 px-3 pt-3 pb-36 sm:px-5 sm:pb-24">
        {!focus.absoluteFocusState.enabled && (
          <GuidedBreadcrumbBar
            step={nav.flowStep}
            domainDrillStep={nav.domainDrillStep}
            levelId={nav.studentLevel}
            rubrique={nav.activeRubrique}
            activeDomainLabel={nav.activeDomainBreadcrumbLabel}
            activeDomainNameAr={nav.activeDomainNameAr}
            onGoBack={nav.handleGoBackStep}
            onJumpToStep={nav.handleJumpToStep}
            onChangeLevel={nav.handleChangeStreamInline}
          />
        )}

        {/* SCREEN 1: LEVEL SELECTION */}
        {nav.flowStep === 'level' && (
          <LevelSelectionScreen
            selectedLevel={nav.studentLevel}
            hasSavedLevel={nav.hasSavedLevel}
            onSelectLevel={nav.handleSelectLevel}
          />
        )}

        {/* SCREEN 2: RUBRIQUE SELECTION */}
        {nav.flowStep === 'rubrique' && (
          <RubriqueSelectionScreen
            headerSlot={
              <DailyCoachGuideCard
                plan={coach.plan}
                completedStepIds={coach.completedStepIds}
                onEditPlan={coach.openOnboarding}
                onStartStep={handleStartCoachStep}
                onToggleStep={coach.toggleStep}
                onStartOnboarding={coach.openOnboarding}
              />
            }
            levelId={nav.studentLevel}
            onChangeLevel={nav.handleChangeStreamInline}
            programScope={nav.programScope}
            onChangeProgramScope={nav.handleChangeProgramScope}
            methodoState={learning.methodoState}
            curriculumProgress={learning.curriculumProgress}
            extraReviewedChapters={learning.extraReviewedChapters}
            gamificationState={gamification.gamificationState}
            onSelectRubrique={nav.handleSelectRubrique}
            onQuickStartTodayChallenge={() => learning.handleStartDay(currentRoadmapDay)}
            onOpenActiveSession15m={handleOpenActiveSession15m}
            onStartCompletedUnitsSprint={() =>
              learning.handleStartCompletedUnitsSprint(nav.allowedDomainsForLevel)
            }
            onStartRoadmapDay={learning.handleStartDay}
            onOpenShareCard={gamification.openShareModal}
            onJumpToUnitFlashcards={handleJumpToUnitFlashcards}
            onOpenPaperChallenge={() => setPaperChallengeOpen(true)}
            onOpenLessons={() => nav.handleSelectRubrique('lessons')}
            onOpenSeasonalSprint={handleOpenSeasonalSprint}
            onOpenJourJSimulator={() => setJourJModalOpen(true)}
            seasonRefreshNonce={seasonRefreshNonce}
            onOpenSubscriptionOffer={subscription.handleOpenSettings}
            onRequestUnlockChapter={subscription.handleRequestUnlockChapter}
            onStartUnitPractice={(chId) => {
              const dId = chId.startsWith('d3')
                ? 'd3'
                : chId.startsWith('d2')
                  ? 'd2'
                  : 'd1';
              nav.handleChangeProgramScope({ domainId: dId, chapterId: chId });
              const legacyUnit = chId.startsWith('d2')
                ? 'u6'
                : chId.startsWith('d3')
                  ? 'all'
                  : (chId as 'u1' | 'u2' | 'u3' | 'u4' | 'u5');
              // Units 7–11 (d2-resp, d2-bilan, d3-*) use strictly unit-scoped flashcards
              // so Unit 7/8 students never land on Unit 6 (Photosynthesis) bug-hunter traps.
              const practiceMode =
                chId === 'd2-resp' || chId === 'd2-bilan' || chId.startsWith('d3')
                  ? 'flashcards'
                  : 'bugs';
              nav.handleSelectTaalamLaunch(legacyUnit, practiceMode);
            }}
            subscriptionState={subscription.subscriptionState}
            dailyNotificationPref={notifications.dailyNotificationPref}
            onOpenReminderSettings={subscription.handleOpenReminderSettings}
            onSnoozeDailyReminder={notifications.snoozeDailyReminder}
            onApplyDiagnosticResult={(res) =>
              learning.handleApplyDiagnosticRadarSeed(res.radarSeed, res.estimatedBac20)
            }
          />
        )}

        {/* SCREEN 3: LAZY-LOADED DOMAIN / CHAPTER / MODE DRILL-DOWN */}
        {nav.flowStep === 'domain' && (
          <AppErrorBoundary scopeLabelAr="اختيار المجال والوحدة">
            <Suspense
              fallback={
                <WorkspaceChunkFallback labelAr="جاري تحميل المجالات والوحدات..." />
              }
            >
              <DomainSelectionScreen
                levelId={nav.studentLevel}
                onChangeLevel={nav.handleChangeStreamInline}
                rubrique={nav.activeRubrique}
                domainDrillStep={nav.domainDrillStep}
                methodoState={learning.methodoState}
                curriculumProgress={learning.curriculumProgress}
                extraReviewedChapters={learning.extraReviewedChapters}
                lessonSm2Store={learning.lessonSm2Store}
                onRecordLessonSm2Review={learning.handleRecordLessonSm2Review}
                selectedLessonDomain={nav.selectedLessonDomain}
                selectedTaalamUnit={nav.taalamUnitFilter}
                programScope={nav.programScope}
                onChangeProgramScope={nav.handleChangeProgramScope}
                onChangeLessonDomain={nav.setSelectedLessonDomain}
                onEnterLessonDomain={nav.handleEnterLessonDomain}
                onEnterTaalamDomain={nav.handleEnterTaalamDomain}
                onEnterTaalamChapter={nav.handleEnterTaalamChapter}
                onChangeTaalamUnit={nav.setTaalamUnitFilter}
                onSelectLessonChapter={nav.handleSelectLessonChapter}
                onSelectTaalamLaunch={nav.handleSelectTaalamLaunch}
                onStartTodayMethodo={learning.handleStartDay}
                onStartTargetedChecklist={learning.handleStartTargetedChecklist}
                onOpenManhadjiyaWorkspace={nav.handleOpenManhadjiyaWorkspace}
                subscriptionState={subscription.subscriptionState}
                onRequestUnlockChapter={subscription.handleRequestUnlockChapter}
              />
            </Suspense>
          </AppErrorBoundary>
        )}

        {/* SCREEN 4: LAZY-LOADED FOCUSED WORKSPACE */}
        {nav.flowStep === 'workspace' && (
          <AppErrorBoundary scopeLabelAr="فضاء المراجعة">
            <Suspense
              fallback={
                <WorkspaceChunkFallback
                  labelAr={WORKSPACE_LOADING_LABELS[nav.activeRubrique]}
                />
              }
            >
              {nav.activeRubrique === 'lessons' && (
                <LessonsView
                  completedLessons={learning.curriculumProgress.completed_lessons}
                  flashcardReviews={learning.curriculumProgress.flashcard_reviews}
                  lessonSm2Store={learning.lessonSm2Store}
                  onRecordLessonSm2Review={learning.handleRecordLessonSm2Review}
                  onRemoveLessonSm2Record={learning.handleRemoveLessonSm2Record}
                  onToggleLesson={learning.handleToggleLesson}
                  onPracticeInTaalam={nav.handlePracticeInTaalam}
                  onLaunchUnitMethodo={learning.handleLaunchUnitMethodo}
                  externalTarget={learning.lessonTarget}
                  initialDomainId={nav.selectedLessonDomain}
                  initialChapterId={nav.selectedLessonChapter}
                  focusMode
                  onChangeDomain={() => {
                    nav.setDomainDrillStep('domains');
                    nav.setFlowStep('domain');
                  }}
                  subscriptionState={subscription.subscriptionState}
                  onRequestUnlockChapter={subscription.handleRequestUnlockChapter}
                  onSubscriptionInvalidated={
                    subscription.handleSubscriptionInvalidated
                  }
                  lessonUnderstandingRatings={
                    learning.curriculumProgress.lesson_understanding_ratings
                  }
                  onRateLessonUnderstanding={
                    learning.handleRateLessonUnderstanding
                  }
                  fontScaleLevel={focus.fontScaleLevel}
                  onStepFontScale={focus.handleStepFontScale}
                />
              )}

              {nav.activeRubrique === 'taalam' && (
                <TaalamView
                  unitFilter={nav.taalamUnitFilter}
                  onChangeUnitFilter={nav.setTaalamUnitFilter}
                  phaseScope={nav.programScope}
                  onChangePhaseScope={nav.handleChangeProgramScope}
                  allowedDomains={nav.allowedDomainsForLevel}
                  progress={learning.curriculumProgress}
                  onSetFlashcardMastered={learning.handleSetFlashcardMastered}
                  onReviewFlashcardSm2={learning.handleReviewFlashcardSm2}
                  onMarkBugSolved={learning.handleMarkBugSolved}
                  onFinishQuiz={learning.handleFinishQuiz}
                  initialMode={nav.taalamInitialMode}
                  focusMode
                  onChangeDomain={() => nav.setFlowStep('domain')}
                  onOpenLessons={() => nav.handleSelectRubrique('lessons')}
                  subscriptionState={subscription.subscriptionState}
                  onRequestUnlockChapter={subscription.handleRequestUnlockChapter}
                  gamificationState={gamification.gamificationState}
                  onToggleSound={gamification.handleToggleSound}
                  onQcmAnswerFeedback={gamification.handleQcmAnswerFeedback}
                />
              )}

              {nav.activeRubrique === 'manhadjiya' && (
                <ManhadjiyaView
                  key={nav.manhadjiyaLaunchOpts.nonce}
                  state={learning.methodoState}
                  curriculumProgress={learning.curriculumProgress}
                  phaseScope={nav.programScope}
                  onChangePhaseScope={nav.handleChangeProgramScope}
                  allowedDomains={nav.allowedDomainsForLevel}
                  levelId={nav.studentLevel}
                  onChangeLevel={nav.handleChangeStreamInline}
                  subscriptionState={subscription.subscriptionState}
                  onRequestUnlockChapter={subscription.handleRequestUnlockChapter}
                  onStartDay={learning.handleStartDay}
                  onStartTargetedChecklist={learning.handleStartTargetedChecklist}
                  onLaunchLabDrill={learning.handleLaunchLabDrill}
                  onCommitLabResult={learning.handleCommitLabResult}
                  onRecordDecompositionSession={
                    learning.recordDecompositionSession
                  }
                  onOpenKnowledgeSprint={() =>
                    nav.handleSelectTaalamLaunch('all', 'quiz')
                  }
                  onOpenLessons={() => nav.handleSelectRubrique('lessons')}
                  onOpenJourJSimulator={() => setJourJModalOpen(true)}
                  activeStep={nav.manhadjiyaStep}
                  onChangeStep={nav.setManhadjiyaStep}
                  initialShowCompass={nav.manhadjiyaLaunchOpts.showCompass}
                  initialShowRoadmap={nav.manhadjiyaLaunchOpts.showRoadmap}
                  initialShowTimedSim={nav.manhadjiyaLaunchOpts.showTimedSim}
                  fontScaleLevel={focus.fontScaleLevel}
                  onStepFontScale={focus.handleStepFontScale}
                />
              )}

              {nav.activeRubrique === 'takadoumi' && (
                <TakadoumiView
                  levelId={nav.studentLevel}
                  subscriptionState={subscription.subscriptionState}
                  methodoState={learning.methodoState}
                  decompositionSessions={learning.decompositionSessions}
                  activeSmartAlert={notifications.activeSmartAlert}
                  onOpenSmartAlertCard={notifications.openSmartAlertCard}
                  onDismissSmartAlert={notifications.dismissSmartAlert}
                  curriculumProgress={learning.curriculumProgress}
                  lessonSm2Store={learning.lessonSm2Store}
                  extraReviewedChapters={learning.extraReviewedChapters}
                  gamificationState={gamification.gamificationState}
                  latestRevealedReward={gamification.latestRevealedReward}
                  onClaimMysteryChest={gamification.handleClaimMysteryChest}
                  onChangeWilaya={gamification.handleChangeWilaya}
                  onChangeStudentName={gamification.handleChangeStudentName}
                  onToggleSound={gamification.handleToggleSound}
                  onOpenShareCard={gamification.openShareModal}
                  onJumpToUnitFlashcards={handleJumpToUnitFlashcards}
                  onOpenLessonChapter={nav.handleSelectLessonChapter}
                  onRequestUnlockChapter={subscription.handleRequestUnlockChapter}
                  onStartTargetedChecklist={learning.handleStartTargetedChecklist}
                  onStartRoadmapDay={learning.handleStartDay}
                  onStartDailyDrill={() =>
                    learning.handleStartDay(
                      getNextDayToPlay(learning.methodoState),
                    )
                  }
                  onGoToRoadmap={() =>
                    nav.handleOpenManhadjiyaWorkspace('apply', {
                      showRoadmap: true,
                    })
                  }
                  onOpenManhadjiya={() =>
                    nav.handleOpenManhadjiyaWorkspace('evaluate')
                  }
                  onOpenWeakGradeDiagnostic={() => setWeakGradeModalOpen(true)}
                  onOpenSeasonalSprint={handleOpenSeasonalSprint}
                  // VAGUE 4 (v4-2 · UX-01) : le panneau admin caché (raccourci
                  // Alt+Shift+D et 5 taps sur le titre) n'existe QUE en mode DEV.
                  // En production, la prop est `undefined` => tous les déclencheurs
                  // sont inertes et le panneau n'est jamais rendu.
                  onSetManualCurrentDay={
                    import.meta.env.DEV ? learning.handleSetManualCurrentDay : undefined
                  }
                  theme={learning.methodoState.theme}
                  onToggleTheme={handleToggleTheme}
                  fontScaleLevel={focus.fontScaleLevel}
                  onSetFontScaleLevel={focus.handleSetFontScaleLevel}
                  streakVisible={focus.streakVisible}
                  onSetStreakVisible={focus.handleSetStreakVisible}
                  onOpenSubscriptionSettings={subscription.handleOpenSettings}
                  onOpenStorageSettings={subscription.handleOpenStorageSettings}
                  onOpenReminderSettings={subscription.handleOpenReminderSettings}
                  nightOwlEnabled={focus.nightOwlState.enabled}
                  onToggleNightOwl={focus.handleToggleNightOwl}
                  absoluteFocusEnabled={focus.absoluteFocusState.enabled}
                  onToggleAbsoluteFocus={focus.handleToggleAbsoluteFocus}
                />
              )}
            </Suspense>
          </AppErrorBoundary>
        )}
        {!focus.absoluteFocusState.enabled && (
          <div
            data-testid="keyboard-shortcuts-hint-bar"
            className="mt-8 hidden items-center justify-between gap-3 rounded-2xl border border-stone-200/80 bg-white/80 px-4 py-2.5 text-xs text-stone-600 md:flex dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-300"
          >
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <span className="inline-flex items-center gap-1.5 font-extrabold text-stone-800 dark:text-slate-100">
                <Keyboard className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                <span>اختصارات سريعة:</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <kbd dir="ltr" className="rounded border border-stone-300 bg-stone-50 px-1.5 py-0.5 font-mono text-xs font-bold text-stone-800 dark:border-slate-700 dark:bg-slate-800 dark:text-teal-300">S</kbd>
                <span>الإعدادات</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <kbd dir="ltr" className="rounded border border-stone-300 bg-stone-50 px-1.5 py-0.5 font-mono text-xs font-bold text-stone-800 dark:border-slate-700 dark:bg-slate-800 dark:text-teal-300">Esc</kbd>
                <span>رجوع / إغلاق</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <kbd dir="ltr" className="rounded border border-stone-300 bg-stone-50 px-1.5 py-0.5 font-mono text-xs font-bold text-stone-800 dark:border-slate-700 dark:bg-slate-800 dark:text-teal-300">1–4</kbd>
                <span>الأقسام</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <kbd dir="ltr" className="rounded border border-stone-300 bg-stone-50 px-1.5 py-0.5 font-mono text-xs font-bold text-stone-800 dark:border-slate-700 dark:bg-slate-800 dark:text-teal-300">C</kbd>
                <span>كوتش سينا</span>
              </span>
            </div>

            <button
              type="button"
              data-testid="hint-bar-open-shortcuts"
              onClick={() => setShortcutsModalOpen(true)}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-extrabold text-teal-700 transition-colors hover:bg-teal-50 dark:text-teal-300 dark:hover:bg-teal-500/15"
            >
              <span>كل الاختصارات</span>
              <kbd dir="ltr" className="rounded border border-teal-500/30 bg-teal-50 px-1.5 py-0.5 font-mono text-xs font-bold text-teal-800 dark:bg-teal-500/20 dark:text-teal-200">?</kbd>
            </button>
          </div>
        )}
      </main>

      {!chromeHidden && (
        <GuidedBottomActionBar
          activeRubrique={
            nav.flowStep === 'domain' || nav.flowStep === 'workspace'
              ? nav.activeRubrique
              : null
          }
          onSelectRubrique={nav.handleSelectRubrique}
          onGoHome={nav.handleGoHome}
        />
      )}

      {hasVisibleFloatingBubble && floatingBubble && (
        <Suspense fallback={<FloatingBubbleFallback />}>
          <CapitaineKunz
            floating
            autoSpeakReaction={
              !floatingBubble.isInactivityReminder &&
              !floatingBubble.isSmartMethodoAlert
            }
            autoDismissMs={
              floatingBubble.isSmartMethodoAlert
                ? 14000
                : floatingBubble.isInactivityReminder
                  ? 12000
                  : 5500
            }
            testId={
              floatingBubble.isSmartMethodoAlert
                ? 'capitaine-smart-alert'
                : floatingBubble.isInactivityReminder
                  ? 'capitaine-inactivity-reminder'
                  : 'capitaine-floating-bubble'
            }
            label={floatingBubble.label}
            message={floatingBubble.message}
            isTrap={floatingBubble.isTrap}
            action={
              floatingBubble.isSmartMethodoAlert && floatingBubble.smartAlert ? (
                <div className="flex w-full items-center gap-2">
                  <button
                    type="button"
                    data-testid="smart-alert-review-card-btn"
                    onClick={() =>
                      notifications.openSmartAlertCard(
                        floatingBubble.smartAlert!.checklistId,
                      )
                    }
                    className="inline-flex min-h-[38px] flex-1 cursor-pointer items-center justify-center rounded-xl bg-amber-600 px-3 py-2 text-xs font-extrabold text-white transition-colors hover:bg-amber-700 dark:bg-amber-500 dark:text-slate-950 dark:hover:bg-amber-400"
                  >
                    {floatingBubble.smartAlert.ctaLabelAr} ←
                  </button>
                  <button
                    type="button"
                    data-testid="smart-alert-dismiss-btn"
                    onClick={() =>
                      notifications.dismissSmartAlert(
                        floatingBubble.smartAlert!.checklistId,
                      )
                    }
                    className="inline-flex min-h-[38px] shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    لاحقاً
                  </button>
                </div>
              ) : floatingBubble.isInactivityReminder ? (
                <div className="flex w-full items-center gap-2">
                  <button
                    type="button"
                    data-testid="inactivity-start-cta"
                    onClick={handleOpenActiveSession15m}
                    className="inline-flex min-h-[38px] flex-1 items-center justify-center rounded-xl bg-teal-700 px-3 py-2 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
                  >
                    ابدأ تحدّي 15 دقيقة الآن ←
                  </button>
                  <button
                    type="button"
                    data-testid="daily-reminder-snooze-btn"
                    onClick={() => notifications.snoozeDailyReminder(15)}
                    className="inline-flex min-h-[38px] shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    تأجيل 15 د
                  </button>
                </div>
              ) : undefined
            }
            onDismiss={dismissFloatingBubble}
          />
        </Suspense>
      )}

      {learning.activeSession && (
        <AppErrorBoundary scopeLabelAr="التدريب السريع">
          <Suspense
            fallback={<ModalChunkFallback labelAr="جاري تجهيز التدريب السريع..." />}
          >
            <MicroGameModal
              session={learning.activeSession}
              currentRadarScore={
                learning.methodoState.radar_scores[
                  learning.activeSession.drill.target_checklist
                ] ?? 30
              }
              onComplete={learning.handleCompleteSession}
              onClose={() => learning.setActiveSession(null)}
            />
          </Suspense>
        </AppErrorBoundary>
      )}

      {learning.completedSprintState && (
        <AppErrorBoundary scopeLabelAr="اختبار الوحدات">
          <Suspense
            fallback={<ModalChunkFallback labelAr="جاري تحضير اختبار الوحدات..." />}
          >
            <CompletedUnitsSprintModal
              sprint={learning.completedSprintState.payload}
              sprintNonce={learning.completedSprintState.nonce}
              soundEnabled={gamification.gamificationState.soundEnabled}
              onToggleSound={gamification.handleToggleSound}
              onReshuffle={() =>
                learning.handleReshuffleCompletedUnitsSprint(
                  nav.allowedDomainsForLevel,
                )
              }
              onFinish={learning.handleFinishQuiz}
              onGoToLessons={() => {
                learning.setCompletedSprintState(null);
                nav.handleSelectRubrique('lessons');
              }}
              onClose={() => learning.setCompletedSprintState(null)}
            />
          </Suspense>
        </AppErrorBoundary>
      )}

      {settingsModal.isOpen && (
        <AppErrorBoundary scopeLabelAr="الإعدادات والاشتراك">
          <Suspense
            fallback={
              <ModalChunkFallback labelAr="جاري فتح الإعدادات والتنبيهات..." />
            }
          >
            <SubscriptionSettingsModal
              isOpen={settingsModal.isOpen}
              initialView={settingsModal.initialView}
              requestedChapterId={settingsModal.requestedChapterId}
              subscription={subscription.subscriptionState}
              dailyNotificationPref={notifications.dailyNotificationPref}
              lastActiveDate={learning.methodoState.last_active_date}
              currentDay={learning.methodoState.current_day}
              dayTitleAr={currentRoadmapDay.title_ar}
              streakDays={learning.methodoState.streak_days}
              completedDaysCount={learning.methodoState.completed_days.length}
              onUpdateDailyNotificationPref={
                notifications.updateDailyNotificationPref
              }
              onStartDaily3MinReview={handleOpenActiveSession15m}
              onFallbackInAppReminder={(message) => {
                subscription.handleCloseSettings();
                showFloatingBubble({
                  isTrap: false,
                  isInactivityReminder: true,
                  label: notifications.dailyNotificationPref.smartReminderEnabled
                    ? 'تذكير ذكي · تحدّي الـ 15 دقيقة'
                    : `تذكير تحدّي الـ 15 دقيقة · ${notifications.dailyNotificationPref.preferredTime}`,
                  message,
                });
              }}
              onActivateSubscription={subscription.handleActivateSubscription}
              onCancelSubscription={subscription.handleCancelSubscription}
              onOpenUnlockedChapter={nav.handleSelectLessonChapter}
              onClose={subscription.handleCloseSettings}
            />
          </Suspense>
        </AppErrorBoundary>
      )}

      {/* Capitaine Chat Drawer mounts strictly when explicitly opened via header or contextual BoutonMorchid */}
      {notifications.capitaineOpen && (
        <AppErrorBoundary scopeLabelAr="كوتش سينا">
          <Suspense fallback={<DrawerChunkFallback />}>
            <CapitaineChatDrawer
              isOpen={notifications.capitaineOpen}
              onOpen={notifications.openCapitaine}
              onClose={() => {
                notifications.closeCapitaine();
              }}
              questionInitiale={notifications.capitaineQuestion}
              questionOrigine={notifications.capitaineQuestionOrigine}
              onQuestionInitialeConsumed={notifications.consumeCapitaineQuestion}
              methodoState={learning.methodoState}
              curriculumProgress={learning.curriculumProgress}
              onStartTargetedChecklist={learning.handleStartTargetedChecklist}
              onOpenLessonChapter={nav.handleSelectLessonChapter}
              onOpenPracticeUnit={nav.handlePracticeInTaalam}
              onOpenStats={() => nav.handleSelectRubrique('takadoumi')}
              onOpenGoldSummaryInLesson={nav.handleOpenGoldSummaryInLesson}
              isManhadjiyaMode={nav.activeRubrique === 'manhadjiya'}
              suppressed={Boolean(chromeHidden || focus.nightOwlState.enabled)}
            />
          </Suspense>
        </AppErrorBoundary>
      )}

      {focus.nightOwlState.enabled && (
        <Suspense
          fallback={<OverlayChunkFallback labelAr="جاري تفعيل الوضع الليلي..." />}
        >
          <NightOwlFocusOverlay
            state={focus.nightOwlState}
            spotlightLabelAr={getNightOwlSpotlightLabelAr(
              nav.activeRubrique,
              nav.flowStep,
            )}
            onToggleWarmth={focus.handleToggleNightOwlWarmth}
            onCycleDimLevel={focus.handleCycleNightOwlDimLevel}
            onExit={focus.handleExitNightOwl}
          />
        </Suspense>
      )}

      {gamification.shareModalOpen && gamification.shareCardPayload && (
        <AppErrorBoundary scopeLabelAr="مشاركة بطاقة الإنجاز">
          <Suspense
            fallback={
              <ModalChunkFallback labelAr="جاري تجهيز بطاقة الإنجاز..." />
            }
          >
            <ShareScoreCardModal
              isOpen={gamification.shareModalOpen}
              payload={gamification.shareCardPayload}
              onClose={gamification.closeShareModal}
            />
          </Suspense>
        </AppErrorBoundary>
      )}

      {gamification.victoryEvent && (
        <Suspense
          fallback={<OverlayChunkFallback labelAr="جاري عرض الإنجاز..." />}
        >
          <VictoryBurstOverlay
            event={gamification.victoryEvent}
            onDone={() => gamification.showVictoryEvent(null)}
          />
        </Suspense>
      )}

      {shortcutsModalOpen && (
        <AppErrorBoundary scopeLabelAr="اختصارات لوحة المفاتيح">
          <Suspense
            fallback={
              <ModalChunkFallback labelAr="جاري فتح دليل الاختصارات..." />
            }
          >
            <KeyboardShortcutsModal
              isOpen={shortcutsModalOpen}
              onClose={() => setShortcutsModalOpen(false)}
            />
          </Suspense>
        </AppErrorBoundary>
      )}

      {activeSession15mOpen && (
        <AppErrorBoundary scopeLabelAr="تحدي اليوم · 15 دقيقة">
          <Suspense
            fallback={
              <ModalChunkFallback labelAr="جاري تحضير جلسة التركيز النشط (15 دقيقة)..." />
            }
          >
            <ActiveSession15MinModal
              open={activeSession15mOpen}
              chapterId={activeSessionChapterId}
              dayNumber={learning.methodoState.current_day}
              streakDays={learning.methodoState.streak_days}
              hideStreak={!focus.streakVisible}
              onClose={() => setActiveSession15mOpen(false)}
              onCompleteSession={(summary) => {
                recordActivityPaceSample(new Date(), 'active_session_15m_done');
                gamification.grantXp(summary.xpEarned);
              }}
              onOpenShareCard={() => {
                setActiveSession15mOpen(false);
                gamification.openShareModal();
              }}
            />
          </Suspense>
        </AppErrorBoundary>
      )}

      {paperChallengeOpen && (
        <AppErrorBoundary scopeLabelAr="تحدّي الورقة (25 دقيقة)">
          <Suspense
            fallback={
              <ModalChunkFallback labelAr="جاري تحضير موضوع تحدّي الورقة..." />
            }
          >
            <PaperChallengeModal
              open={paperChallengeOpen}
              initialChapterId={activeSessionChapterId}
              onClose={() => setPaperChallengeOpen(false)}
              onCompletePaperAudit={(result) => {
                recordActivityPaceSample(new Date(), 'paper_challenge_25m_done');
                gamification.grantXp(Math.max(40, Math.round(result.pct * 0.8)));
              }}
            />
          </Suspense>
        </AppErrorBoundary>
      )}

      {weakGradeModalOpen && (
        <AppErrorBoundary scopeLabelAr="تشخيص سبب ضعف النقطة">
          <Suspense
            fallback={
              <ModalChunkFallback labelAr="جاري فتح التشخيص السريع..." />
            }
          >
            <WeakGradeDiagnosticModal
              open={weakGradeModalOpen}
              onClose={() => setWeakGradeModalOpen(false)}
              onLaunchPrescription={handleLaunchWeakGradePrescription}
            />
          </Suspense>
        </AppErrorBoundary>
      )}

      {seasonalModalOpen && (
        <AppErrorBoundary scopeLabelAr="مواسم البكالوريا والسبرينت النهائي">
          <Suspense
            fallback={
              <ModalChunkFallback labelAr="جاري تحميل المواسم الستة..." />
            }
          >
            <SeasonalSprintModal
              open={seasonalModalOpen}
              initialTab={seasonalModalTab}
              onClose={() => setSeasonalModalOpen(false)}
              onSeasonChanged={() => setSeasonRefreshNonce((n) => n + 1)}
              onLaunchSeasonalAction={handleLaunchSeasonalAction}
              onOpenShareCard={gamification.openShareModal}
            />
          </Suspense>
        </AppErrorBoundary>
      )}

      {jourJModalOpen && (
        <AppErrorBoundary scopeLabelAr="محاكي يوم الباك (الموضوع 1 مقابل 2)">
          <Suspense
            fallback={
              <ModalChunkFallback labelAr="جاري فتح محاكي يوم الباك..." />
            }
          >
            <SubjectChoiceSimulatorModal
              open={jourJModalOpen}
              onClose={() => setJourJModalOpen(false)}
              onCompleteSimulator={(hits) => {
                gamification.grantXp(Math.max(40, hits * 20));
              }}
              onOpenShareCard={gamification.openShareModal}
            />
          </Suspense>
        </AppErrorBoundary>
      )}

      <OfflineIndicator />

      {/* Coach Sina onboarding wizard — first run (or "تعديل خطتي") only,
          and only once the stream is chosen so the plan can be scoped. */}
      {coach.onboardingOpen && !focus.showSplash && nav.flowStep !== 'level' && (
        <AppErrorBoundary scopeLabelAr="إعداد خطة كوتش سينا">
          <Suspense fallback={<OverlayChunkFallback labelAr="جاري تجهيز خطتك..." />}>
            <CoachOnboardingWizard
              open={coach.onboardingOpen}
              initialProfile={coach.profile}
              onComplete={coach.completeOnboarding}
              onClose={coach.closeOnboarding}
            />
          </Suspense>
        </AppErrorBoundary>
      )}

      {focus.showSplash && (
        <Suspense
          fallback={<OverlayChunkFallback labelAr="مرحباً بك في كوتش سينا..." />}
        >
          <AppSplashScreen
            theme={learning.methodoState.theme}
            onComplete={focus.handleSplashComplete}
          />
        </Suspense>
      )}
    </div>
  );
}
