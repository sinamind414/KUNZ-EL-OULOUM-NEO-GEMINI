// src/components/TakadoumiView.tsx
// Rubrique 4: "تقدّمي" — Clean zero-scroll Icon Hub leading to 4 focused sub-views:
//   1. حسب المجال (Domains & Chapters progress)
//   2. حسب المنهجية (7-Skill Radar, Evolution Curve, Decomposition & Skill Breakdown)
//   3. المسار والانضباط (100-Day Plan, Streak, Weekly Activity & Captain Diagnostic)
//   4. المكافآت والولاية (BAC Rank, Mystery Chest & Wilaya Arena)

import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Circle,
  Compass,
  FileWarning,
  Flame,
  Layers,
  Play,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Stethoscope,
  Target,
  Trophy,
  X,
} from 'lucide-react';
import { loadSavedWeakGradePrescription } from '../lib/weakGradeDiagnosticEngine';
import {
  loadSprint10DoneIds,
  loadStreakShieldState,
  saveStreakShieldState,
  toggleStreakShieldArmed,
  type StreakShieldState,
} from '../lib/algerianSeasonsEngine';
import type { CurriculumProgress, UnitId } from '../lib/curriculumEngine';
import {
  CHECKLISTS,
  CHECKLIST_MAP,
  ROADMAP_DAYS,
  TOTAL_BAC_DAYS,
  computeRadarAverageScore,
  getFadingModeForDay,
  getWeeklyCheckpointProgress,
  hasRecordedSession,
  todayIsoLocal,
  type ChecklistId,
  type RoadmapDay,
  type UserMethodoState,
} from '../lib/methodoEngine';
import {
  buildTodayChecklistItems,
  getTodayChecklistSummary,
  isTodayChecklistItemDone,
  loadTodayChecklistChecked,
  saveTodayChecklistChecked,
  toggleTodayChecklistItem,
} from '../lib/todayChecklist';
import {
  BAC_MASTERY_TARGET,
  computeSkillProgressRows,
  formatShortArabicDate,
  getFocusColorHex,
  getFocusLabelAr,
  type EvolutionFocus,
  type MasteryTier,
  type StatsTimeRange,
} from '../lib/radarStats';
import type { DomainId, ProgramChapterId } from '../data/nationalProgramData';
import type { StudentLevelId } from '../lib/guidedFlow';
import type { SubscriptionState } from '../lib/subscriptionEngine';
import { isSubscriptionActive } from '../lib/subscriptionEngine';
import type { FontScaleLevel } from '../lib/fontScaleMode';
import { computeDomainProgressReport } from '../lib/takadoumiDomainProgress';
import { TakadoumiDomainProgressPanel } from './TakadoumiDomainProgressPanel';
import { CaptainSpeech } from './CaptainCoach';
// VAGUE 4 (v4-3) — Chargement paresseux des sous-vues lourdes (exports nommés)
// pour alléger le chunk principal du hub تقدّمي (coupe mobile 360/390 px).
const InteractiveMethodoRadarChart = lazy(() =>
  import('./InteractiveMethodoRadarChart').then((m) => ({ default: m.InteractiveMethodoRadarChart })),
);
const InstructionDecompositionChartCard = lazy(() =>
  import('./InstructionDecompositionChartCard').then((m) => ({ default: m.InstructionDecompositionChartCard })),
);
const WeeklyReviewChartCard = lazy(() =>
  import('./WeeklyReviewChartCard').then((m) => ({ default: m.WeeklyReviewChartCard })),
);
const MethodoPerformanceDashboard = lazy(() =>
  import('./MethodoPerformanceDashboard').then((m) => ({ default: m.MethodoPerformanceDashboard })),
);
const WilayaLeagueLeaderboardCard = lazy(() =>
  import('./WilayaLeagueLeaderboardCard').then((m) => ({ default: m.WilayaLeagueLeaderboardCard })),
);
const TopTenBacEssayErrorsPanel = lazy(() =>
  import('./TopTenBacEssayErrorsPanel').then((m) => ({ default: m.TopTenBacEssayErrorsPanel })),
);

// VAGUE 4 (v4-3) — Fallback commun pendant le chargement paresseux.
// Skeleton neutre (pas de chiffre fictif), hauteur stable pour éviter le saut.
/**
 * VAGUE 4 (v4-2.1) — Scores « non mesurés » (tout à 0).
 *
 * L'état initial de `methodoState` pré-remplit le radar à 25–30 % : ce sont
 * des valeurs de départ, PAS des mesures de maîtrise. Tant qu'aucune session
 * réelle n'est enregistrée, le hub doit donc traiter ces axes comme non
 * mesurés pour n'afficher aucun pourcentage fictif.
 */
const UNMEASURED_RADAR_SCORES: Record<ChecklistId, number> = Object.freeze(
  Object.fromEntries(CHECKLISTS.map((c) => [c.id, 0])) as Record<ChecklistId, number>,
);

function LazyPanelFallback({ labelAr }: { labelAr: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="space-y-2.5 rounded-2xl border border-stone-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
    >
      <p className="text-xs font-extrabold text-stone-500 dark:text-slate-400">
        {labelAr}
      </p>
      <div className="h-3 w-2/3 animate-pulse rounded-full bg-stone-200 dark:bg-slate-800" />
      <div className="h-3 w-1/2 animate-pulse rounded-full bg-stone-200 dark:bg-slate-800" />
    </div>
  );
}
import { BacRankHeroCard } from './BacRankHeroCard';
import { WeeklyMysteryChestCard } from './WeeklyMysteryChestCard';
import { AlmostFullNudgeBanner } from './AlmostFullNudgeBanner';
import { CaptainEmotionalPulseBar } from './CaptainEmotionalPulseBar';
import BoutonMorchid from './BoutonMorchid';
import {
  computeEssayErrorsAuditSummary,
  loadFlaggedEssayErrorIds,
} from '../lib/topTenBacEssayErrors';
import {
  SEVEN_BAC_ACTION_VERBS,
  buildCompactMiniRadarGeometry,
  computeAdvancedRadarAnalytics,
} from '../lib/advancedMethodoRadarEngine';
import type { LessonSm2Store } from '../lib/lessonSm2Schedule';
import type { ManhadjiyaDecompositionSession } from '../lib/instructionDecompositionAnalytics';
import type { SmartMethodoAlert } from '../lib/smartMethodoAlerts';
import {
  computeAlmostFullNudges,
  createInitialGamificationState,
  getRankForXp,
  getWeeklyChestStatus,
  type GamificationState,
  type MysteryChestReward,
} from '../lib/gamificationEngine';
import { buildCaptainEmotionalPulse } from '../lib/captainEmotionalEngine';
import { useTakadoumiDashboardWorker } from '../hooks/useWorkerAnalytics';
import { getStudentLevelInfo } from '../lib/studentLevel';
import { StudentLevelRoadmapCard } from './StudentLevelRoadmapCard';
import { TakadoumiSettingsDrawer } from './TakadoumiSettingsDrawer';

export type TakadoumiSection =
  | 'hub'
  | 'domains'
  | 'methodology'
  | 'top10_errors'
  | 'roadmap'
  | 'arena';

type MethodologySubTab = 'radar' | 'decomposition' | 'skills';

interface TakadoumiViewProps {
  levelId?: StudentLevelId;
  subscriptionState?: SubscriptionState;
  methodoState: UserMethodoState;
  decompositionSessions?: readonly ManhadjiyaDecompositionSession[];
  activeSmartAlert?: SmartMethodoAlert | null;
  onOpenSmartAlertCard?: (checklistId: ChecklistId) => void;
  onDismissSmartAlert?: (checklistId: ChecklistId) => void;
  curriculumProgress: CurriculumProgress;
  lessonSm2Store?: LessonSm2Store;
  extraReviewedChapters?: ProgramChapterId[];
  gamificationState?: GamificationState;
  latestRevealedReward?: MysteryChestReward | null;
  onClaimMysteryChest?: () => void;
  onChangeWilaya?: (code: string) => void;
  onChangeStudentName?: (name: string) => void;
  onToggleSound?: () => void;
  onOpenShareCard?: () => void;
  onJumpToUnitFlashcards?: (unitId: UnitId) => void;
  onOpenLessonChapter?: (domainId: DomainId, chapterId: ProgramChapterId) => void;
  onRequestUnlockChapter?: (chapterId: ProgramChapterId) => void;
  onStartTargetedChecklist: (checklistId: ChecklistId) => void;
  onStartDailyDrill?: () => void;
  onStartRoadmapDay?: (day: RoadmapDay) => void;
  onGoToRoadmap: () => void;
  onOpenManhadjiya?: () => void;
  onOpenWeakGradeDiagnostic?: () => void;
  onOpenSeasonalSprint?: (tab?: 'seasons' | 'sprint10') => void;
  onSetManualCurrentDay?: (day: number, syncCompletedDays: boolean) => void;
  /** Passe 2 — tiroir Paramètres de تقدّمي (thème, police, série, accès). */
  theme?: 'light' | 'dark';
  onToggleTheme?: () => void;
  fontScaleLevel?: FontScaleLevel;
  onSetFontScaleLevel?: (level: FontScaleLevel) => void;
  streakVisible?: boolean;
  onSetStreakVisible?: (visible: boolean) => void;
  onOpenSubscriptionSettings?: () => void;
  onOpenStorageSettings?: () => void;
  onOpenReminderSettings?: () => void;
  nightOwlEnabled?: boolean;
  onToggleNightOwl?: () => void;
  absoluteFocusEnabled?: boolean;
  onToggleAbsoluteFocus?: () => void;
}

const TIME_RANGES: { id: StatsTimeRange; labelAr: string }[] = [
  { id: 'all', labelAr: 'كل السجل' },
  { id: '30d', labelAr: 'آخر 30 يوماً' },
  { id: '7d', labelAr: 'آخر 7 أيام' },
];

const QUICK_SECTIONS: {
  id: Exclude<TakadoumiSection, 'hub'>;
  shortAr: string;
  titleAr: string;
  icon: typeof Layers;
}[] = [
  { id: 'domains', shortAr: 'المجالات', titleAr: 'التقدّم حسب المجال', icon: Layers },
  { id: 'methodology', shortAr: 'المنهجية', titleAr: 'التقدّم حسب المنهجية', icon: Compass },
  { id: 'top10_errors', shortAr: '10 أخطاء', titleAr: 'أشهر 10 أخطاء في المقالات', icon: FileWarning },
  { id: 'roadmap', shortAr: 'المسار', titleAr: 'المسار والانضباط', icon: Target },
  { id: 'arena', shortAr: 'المكافآت', titleAr: 'المكافآت والولاية', icon: Trophy },
];

function getTierTextClass(tone: MasteryTier['tone']): string {
  if (tone === 'emerald') return 'text-emerald-700 dark:text-emerald-400';
  if (tone === 'amber') return 'text-amber-700 dark:text-amber-400';
  return 'text-rose-700 dark:text-rose-400';
}

export function TakadoumiView({
  levelId = '3as_se',
  subscriptionState,
  methodoState,
  decompositionSessions = [],
  activeSmartAlert = null,
  onOpenSmartAlertCard,
  onDismissSmartAlert,
  curriculumProgress,
  lessonSm2Store,
  extraReviewedChapters,
  gamificationState,
  latestRevealedReward = null,
  onClaimMysteryChest,
  onChangeWilaya,
  onChangeStudentName,
  onToggleSound,
  onOpenShareCard,
  onJumpToUnitFlashcards,
  onOpenLessonChapter,
  onRequestUnlockChapter,
  onStartTargetedChecklist,
  onStartDailyDrill,
  onStartRoadmapDay,
  onGoToRoadmap,
  onOpenManhadjiya,
  onOpenWeakGradeDiagnostic,
  onOpenSeasonalSprint,
  onSetManualCurrentDay,
  theme = 'light',
  onToggleTheme,
  fontScaleLevel = 'normal',
  onSetFontScaleLevel,
  streakVisible,
  onSetStreakVisible,
  onOpenSubscriptionSettings,
  onOpenStorageSettings,
  onOpenReminderSettings,
  nightOwlEnabled = false,
  onToggleNightOwl,
  absoluteFocusEnabled = false,
  onToggleAbsoluteFocus,
}: TakadoumiViewProps) {
  const [activeSection, setActiveSection] = useState<TakadoumiSection>('hub');
  const [progressTab, setProgressTab] = useState<'methodology' | 'domains'>('methodology');
  const [secondaryToolsOpen, setSecondaryToolsOpen] = useState(false);
  const [streakShield, setStreakShield] = useState<StreakShieldState>(() =>
    loadStreakShieldState(),
  );
  const [checklistCheckedIds, setChecklistCheckedIds] = useState<string[]>(() =>
    loadTodayChecklistChecked(),
  );
  const [methodoSubTab, setMethodoSubTab] = useState<MethodologySubTab>('radar');
  const [timeRange, setTimeRange] = useState<StatsTimeRange>('all');
  const [focus, setFocus] = useState<EvolutionFocus>('all');
  const [selectedPointIndex, setSelectedPointIndex] = useState<number | null>(null);
  const [adminOpen, setAdminOpen] = useState(false);
  const [draftDay, setDraftDay] = useState<number>(methodoState.current_day);
  const [syncCompletedDays, setSyncCompletedDays] = useState(true);
  const [adminFeedbackAr, setAdminFeedbackAr] = useState<string | null>(null);
  // VAGUE 4 (v4-3) — Coupe mobile : détails du hub repliés par défaut.
  const [hubDetailsOpen, setHubDetailsOpen] = useState(false);
  // Passe 2 — tiroir Paramètres (engrenage en haut du hub).
  const [settingsOpen, setSettingsOpen] = useState(false);
  const streakVisibleEffective = streakVisible ?? true;
  const settingsSubscriptionActive = subscriptionState
    ? isSubscriptionActive(subscriptionState)
    : false;
  const titleTapRef = useRef<{ count: number; lastAt: number }>({ count: 0, lastAt: 0 });

  // VAGUE 4 (v4-2.3) — Défense en profondeur : le panneau admin caché n'existe
  // qu'en DEV **et** si le parent a fourni la prop. Ce garde-fou local protège
  // les 3 déclencheurs (Alt+Shift+D, 5 taps sur le titre, rendu JSX) même si
  // App.tsx venait à régresser.
  const canUseAdminPanel = import.meta.env.DEV && Boolean(onSetManualCurrentDay);

  useEffect(() => {
    setDraftDay(methodoState.current_day);
  }, [methodoState.current_day]);

  useEffect(() => {
    if (!canUseAdminPanel) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && e.shiftKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        setAdminOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canUseAdminPanel]);

  const handleSecretTitleTap = () => {
    if (!canUseAdminPanel) return;
    const now = Date.now();
    if (now - titleTapRef.current.lastAt > 1600) {
      titleTapRef.current = { count: 1, lastAt: now };
      return;
    }
    titleTapRef.current = { count: titleTapRef.current.count + 1, lastAt: now };
    if (titleTapRef.current.count >= 5) {
      titleTapRef.current = { count: 0, lastAt: 0 };
      setAdminOpen((prev) => !prev);
    }
  };

  const applyManualDay = (targetDay: number) => {
    if (!onSetManualCurrentDay) return;
    const clamped = Math.max(1, Math.min(TOTAL_BAC_DAYS, Math.round(targetDay)));
    setDraftDay(clamped);
    onSetManualCurrentDay(clamped, syncCompletedDays);
    setAdminFeedbackAr(
      `تم تحديث اليوم الحالي إلى اليوم ${clamped} من ${TOTAL_BAC_DAYS}${syncCompletedDays ? ` (مع مزامنة ${Math.max(0, clamped - 1)} يوماً مكتملًا)` : ''}.`,
    );
  };

  const previewDayMeta =
    ROADMAP_DAYS.find((d) => d.day === draftDay) ?? ROADMAP_DAYS[0];
  const previewFadingMode = getFadingModeForDay(draftDay);

  const activeGamification = useMemo(
    () => gamificationState ?? createInitialGamificationState(),
    [gamificationState],
  );

  const domainReport = useMemo(
    () =>
      computeDomainProgressReport({
        levelId,
        curriculumProgress,
        extraReviewedChapters,
        subscriptionState,
      }),
    [levelId, curriculumProgress, extraReviewedChapters, subscriptionState],
  );

  const todayChecklistItems = useMemo(
    () =>
      buildTodayChecklistItems(methodoState, ROADMAP_DAYS, {
        maxItems: 3,
        allowedDomains: domainReport.domains.map((d) => d.domain.id),
      }),
    [methodoState, domainReport.domains],
  );

  const todayChecklistSummary = useMemo(
    () => getTodayChecklistSummary(todayChecklistItems, checklistCheckedIds),
    [todayChecklistItems, checklistCheckedIds],
  );

  const handleToggleChecklistItem = (itemId: string) => {
    setChecklistCheckedIds((prev) => {
      const next = toggleTodayChecklistItem(prev, itemId);
      saveTodayChecklistChecked(next);
      return next;
    });
  };

  const { data: workerReport } = useTakadoumiDashboardWorker({
    methodoState,
    curriculumProgress,
    timeRange,
    focus,
    totalXp: activeGamification.totalXp,
    chartWidth: 620,
    chartHeight: 250,
  });

  const fullHistory = methodoState.radar_history;
  const baselineScores = fullHistory[0]?.scores ?? methodoState.radar_scores;
  const currentAverage = computeRadarAverageScore(methodoState.radar_scores);
  const baselineAverage = computeRadarAverageScore(baselineScores);
  const overallDelta = currentAverage - baselineAverage;

  // VAGUE 4 (v4-2.1) — État vierge Jour 1 : aucune session réelle enregistrée.
  const hasSession = useMemo(() => hasRecordedSession(methodoState), [methodoState]);

  // VAGUE 4 (point 5) — Lectures localStorage sorties du corps JSX.
  // IMPORTANT : ces useMemo sont au niveau racine du composant (jamais dans une
  // branche conditionnelle), sinon le nombre de hooks changerait selon la
  // section active et React lèverait une erreur d'ordre de hooks.
  const savedDiag = useMemo(
    () => (onOpenWeakGradeDiagnostic ? loadSavedWeakGradePrescription() : null),
    [onOpenWeakGradeDiagnostic],
  );
  const top10Audit = useMemo(
    () =>
      computeEssayErrorsAuditSummary({
        flaggedIds: loadFlaggedEssayErrorIds(),
        frequentTrapsHit: methodoState.frequent_traps_hit,
      }),
    [methodoState.frequent_traps_hit],
  );
  const sprint10DoneIds = useMemo(() => loadSprint10DoneIds(), []);

  // VAGUE 4 (v4-2.1) — Aucun pourcentage / note fictif sur le hub avant une
  // vraie session : les scores d'amorçage (25–30 %) sont masqués (tout à 0)
  // jusqu'au premier enregistrement.
  const hubRadarScores = hasSession ? methodoState.radar_scores : UNMEASURED_RADAR_SCORES;
  const hubHistory = hasSession ? fullHistory : [];
  const hubAverage = hasSession ? currentAverage : 0;
  const hubOverallDelta = hasSession ? overallDelta : 0;

  const hubRadarAnalytics = useMemo(
    () =>
      computeAdvancedRadarAnalytics(
        hubRadarScores,
        hubHistory,
        'mastery_80',
      ),
    [hubRadarScores, hubHistory],
  );

  const hubMiniRadar = useMemo(
    () => buildCompactMiniRadarGeometry(hubRadarScores, 190, 80),
    [hubRadarScores],
  );

  const checkpointProgress = getWeeklyCheckpointProgress(methodoState);
  const sessionsRecordedCount = Math.max(0, fullHistory.length - 1);
  const focusColor = getFocusColorHex(focus);
  const focusLabel = getFocusLabelAr(focus);

  const recentSessions = useMemo(
    () => fullHistory.filter((entry) => entry.kind !== 'baseline').slice(-6).reverse(),
    [fullHistory],
  );

  const rankSnapshot = useMemo(
    () => getRankForXp(activeGamification.totalXp),
    [activeGamification.totalXp],
  );
  const chestStatus = useMemo(
    () => getWeeklyChestStatus(activeGamification, methodoState),
    [activeGamification, methodoState],
  );
  const almostFullNudges = useMemo(
    () => computeAlmostFullNudges(curriculumProgress, activeGamification),
    [curriculumProgress, activeGamification],
  );
  const emotionalPulse = useMemo(
    () =>
      buildCaptainEmotionalPulse({
        streakDays: methodoState.streak_days,
        reviewedToday: methodoState.last_active_date === todayIsoLocal(),
        studentName: activeGamification.studentName,
      }),
    [methodoState.streak_days, methodoState.last_active_date, activeGamification.studentName],
  );

  if (!workerReport) {
    return (
      <div className="space-y-4" data-testid="takadoumi-view">
        <div className="h-10 w-56 animate-pulse rounded-xl bg-stone-200 dark:bg-slate-800" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="h-36 animate-pulse rounded-2xl border border-stone-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            />
          ))}
        </div>
      </div>
    );
  }

  const {
    evolution,
    skillRows,
    strongest,
    weakest,
    coachDiagnostic,
    estimatedGrade,
  } = workerReport;

  const activePoint =
    selectedPointIndex !== null && evolution.points[selectedPointIndex]
      ? evolution.points[selectedPointIndex]
      : evolution.points[evolution.points.length - 1] ?? null;

  const masteredSkillsCount = skillRows.filter((r) => r.tier.id === 'mastered').length;

  // VAGUE 4 (v4-2.1) — Sur le hub, l'état vierge ne doit pas exposer les
  // scores d'amorçage (25–30 %) : on affiche des lignes « non mesurées ».
  const hubSkillRows = hasSession ? skillRows : computeSkillProgressRows(UNMEASURED_RADAR_SCORES, []);
  const hubMasteredSkillsCount = hubSkillRows.filter((r) => r.tier.id === 'mastered').length;

  // VAGUE 4 (v4-2.2) — Source de vérité UNIQUE de la compétence faible : le
  // diagnostic du coach. Le libellé affiché, le score affiché ET le drill
  // lancé au clic dérivent tous deux de ce même id (fin de la divergence
  // `weakest` (skillRows) vs `coachDiagnostic.weakestChecklistId`).
  const coachWeakId = coachDiagnostic.weakestChecklistId;
  const coachWeakChecklist = CHECKLIST_MAP[coachWeakId] ?? weakest.checklist;
  const coachWeakLabel = coachWeakChecklist.title_ar;
  // `weakestScore` du diagnostic correspond par construction à `coachWeakId`
  // (même objet source) : le pourcentage affiché ne peut plus diverger.
  const coachWeakScore = coachDiagnostic.weakestScore;

  const openSection = (next: TakadoumiSection) => {
    setActiveSection(next);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div className="space-y-4" data-testid="takadoumi-view">
      {/* =====================================================================
       * HUB VIEW (DEFAULT): Gen-Z Direct Visual Progress (Level -> Radar -> Quick Hub)
       * =================================================================== */}
      {activeSection === 'hub' && (() => {
        const studentLevelInfo = getStudentLevelInfo(activeGamification.totalXp);

        return (
          <section
            data-testid="takadoumi-hub"
            aria-label="تقدّمي — مسار المستوى والرادار"
            className="space-y-3.5"
          >
            {/* 1. FIRST THING: 5-Step Visual Level Roadmap + 3 Instant KPIs */}
            <StudentLevelRoadmapCard
              totalXp={activeGamification.totalXp}
              estimatedGrade={estimatedGrade}
              radarAverage={hubAverage}
              radarDelta={hubOverallDelta}
              streakDays={methodoState.streak_days}
              streakVisible={streakVisibleEffective}
              onOpenSettings={() => setSettingsOpen(true)}
              hasRecordedSession={hasSession}
              onShare={onOpenShareCard}
              onTitleTap={handleSecretTitleTap}
            />

            {/* VAGUE 4 (v4-2.1) — Mission courte Jour 1 (aucun faux chiffre) */}
            {!hasSession && (
              <div
                data-testid="takadoumi-fresh-mission"
                className="flex items-center justify-between gap-3 rounded-2xl border border-teal-200/80 bg-teal-50/70 px-3.5 py-3 dark:border-teal-500/35 dark:bg-teal-950/35"
              >
                <div className="min-w-0">
                  <p className="text-xs font-black text-stone-950 dark:text-white">
                    مهمة اليوم الأول
                  </p>
                  <p className="mt-0.5 text-xs font-bold leading-relaxed text-stone-600 dark:text-slate-300">
                    لا نسب ولا تقديرات بعد — ابدأ أول تمرين منهجي وسيبدأ رادارك بالتقدّم فعلياً.
                  </p>
                </div>
              </div>
            )}

            {/* VAGUE 4 (v4-3) — UN SEUL CTA primaire plein-largeur au-dessus du fold */}
            <button
              type="button"
              data-testid="takadoumi-hub-primary-cta"
              onClick={() => onStartTargetedChecklist(coachWeakId)}
              className="inline-flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-teal-700 px-4 text-sm font-black text-white shadow-sm transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              <span>درّب الآن</span>
              <span aria-hidden="true" className="text-teal-200 dark:text-teal-900">·</span>
              <span className="truncate">{coachWeakLabel}</span>
            </button>

            {/* VAGUE 4 (v4-3) — Détails repliés par défaut (coupe mobile) */}
            {!hubDetailsOpen ? (
              <button
                type="button"
                data-testid="takadoumi-hub-details-toggle"
                aria-expanded={hubDetailsOpen}
                onClick={() => setHubDetailsOpen(true)}
                className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-2xl border border-stone-200 bg-white text-xs font-extrabold text-stone-700 transition-colors hover:bg-stone-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
                <span>عرض التفاصيل</span>
              </button>
            ) : (
              <>
            {/* Compact Smart Alert Row (only if active) — VAGUE 4 (v4-3) :
                déplacé dans les détails pour tenir le fold mobile 360/390 px. */}
            {activeSmartAlert && (
              <div
                role="alert"
                data-testid="takadoumi-smart-alert-card"
                className="flex items-center justify-between gap-2.5 rounded-2xl border border-amber-300/90 bg-amber-50/85 px-3.5 py-2.5 dark:border-amber-500/40 dark:bg-amber-950/35"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <AlertTriangle
                    className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400"
                    aria-hidden="true"
                  />
                  <p className="truncate text-xs font-extrabold text-amber-950 dark:text-amber-100">
                    تنبيه «{activeSmartAlert.verbAr}»: {activeSmartAlert.cardTitleAr}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="takadoumi-smart-alert-review-btn"
                    onClick={() =>
                      onOpenSmartAlertCard
                        ? onOpenSmartAlertCard(activeSmartAlert.checklistId)
                        : onStartTargetedChecklist(activeSmartAlert.checklistId)
                    }
                    className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg bg-amber-600 px-2.5 py-1 text-xs font-extrabold text-white transition-colors hover:bg-amber-700 dark:bg-amber-500 dark:text-slate-950"
                  >
                    <span>راجع</span>
                  </button>
                  {onDismissSmartAlert && (
                    <button
                      type="button"
                      data-testid="takadoumi-smart-alert-dismiss-btn"
                      onClick={() => onDismissSmartAlert(activeSmartAlert.checklistId)}
                      aria-label="إخفاء التنبيه الذكي"
                      className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg text-amber-900 hover:bg-amber-200/60 dark:text-amber-200 dark:hover:bg-amber-900/50"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* 2. SECOND THING: Direct Visual Radar + Weakest Skill Action */}
            <div
              data-testid="takadoumi-unified-progress-card"
              className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs sm:p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-black text-stone-950 sm:text-base dark:text-white">
                  {progressTab === 'methodology' ? 'رادار المنهجية' : 'تغطية المجالات'}
                </h2>

                <div
                  role="tablist"
                  aria-label="نوع التقدّم"
                  className="inline-flex rounded-xl border border-stone-200 bg-stone-100 p-0.5 dark:border-slate-700 dark:bg-slate-800"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={progressTab === 'methodology'}
                    data-testid="takadoumi-tab-methodology"
                    onClick={() => setProgressTab('methodology')}
                    className={`inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-extrabold transition-colors ${
                      progressTab === 'methodology'
                        ? 'bg-white text-emerald-800 shadow-2xs dark:bg-slate-900 dark:text-emerald-300'
                        : 'text-stone-600 hover:text-stone-950 dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>الرادار</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={progressTab === 'domains'}
                    data-testid="takadoumi-tab-domains"
                    onClick={() => setProgressTab('domains')}
                    className={`inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-extrabold transition-colors ${
                      progressTab === 'domains'
                        ? 'bg-white text-teal-800 shadow-2xs dark:bg-slate-900 dark:text-teal-300'
                        : 'text-stone-600 hover:text-stone-950 dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>المجالات</span>
                  </button>
                </div>
              </div>

              {progressTab === 'methodology' ? (
                <div className="mt-3.5 space-y-3.5" data-testid="takadoumi-panel-methodology">
                  <div className="grid grid-cols-1 gap-3.5 md:grid-cols-12 md:items-center">
                    {/* Clean Visual 7-Axis Radar */}
                    <div className="flex flex-col items-center justify-center rounded-xl border border-stone-200/75 bg-stone-50/70 p-3 md:col-span-5 dark:border-slate-800 dark:bg-slate-950/60">
                      <div dir="ltr" className="w-full max-w-[178px]">
                        <svg
                          data-testid="takadoumi-hub-mini-radar"
                          viewBox={`0 0 ${hubMiniRadar.size} ${hubMiniRadar.size}`}
                          role="img"
                          aria-label={
                            hasSession
                              ? `رادار أفعال الأداء السبعة بنسبة إتقان ${hubRadarAnalytics.weightedMasteryPct}%`
                              : 'رادار أفعال الأداء السبعة — لم تُقيس أي مهارة بعد'
                          }
                          className="h-auto w-full overflow-visible"
                        >
                          {hubMiniRadar.ringPolygons.map((pts, idx) => (
                            <polygon
                              key={idx}
                              points={pts}
                              fill={idx === 2 ? 'var(--radar-ring-bg)' : 'none'}
                              stroke="var(--radar-ring)"
                              strokeWidth="1"
                            />
                          ))}
                          {hubMiniRadar.axes.map((axis) => (
                            <line
                              key={axis.checklistId}
                              x1={hubMiniRadar.center}
                              y1={hubMiniRadar.center}
                              x2={axis.outerX}
                              y2={axis.outerY}
                              stroke="var(--radar-spoke)"
                              strokeWidth="0.9"
                            />
                          ))}
                          <polygon
                            points={hubMiniRadar.targetPolygon}
                            fill="none"
                            stroke="#059669"
                            strokeWidth="1.25"
                            strokeDasharray="4 3"
                            opacity="0.85"
                          />
                          <polygon
                            points={hubMiniRadar.currentPolygon}
                            fill="rgba(13, 148, 136, 0.22)"
                            stroke="var(--radar-stroke)"
                            strokeWidth="2.2"
                            strokeLinejoin="round"
                          />
                          {hubMiniRadar.axes.map((axis) => (
                            <circle
                              key={`dot-${axis.checklistId}`}
                              cx={axis.x}
                              cy={axis.y}
                              r="3.2"
                              fill={axis.colorHex}
                              stroke="var(--radar-node-ring)"
                              strokeWidth="1.2"
                            />
                          ))}
                        </svg>
                      </div>

                      <div className="mt-1.5 flex items-center gap-2 text-xs font-extrabold tabular-nums">
                        {hasSession ? (
                          <span className="text-emerald-700 dark:text-emerald-300">
                            {hubRadarAnalytics.weightedMasteryPct}%
                          </span>
                        ) : (
                          <span className="text-stone-500 dark:text-slate-400">لم تُقَس بعد</span>
                        )}
                        <span aria-hidden="true" className="text-stone-300 dark:text-slate-700">·</span>
                        <span className="text-stone-500 dark:text-slate-400">
                          {hubMasteredSkillsCount}/{CHECKLISTS.length} متقن
                        </span>
                      </div>
                    </div>

                    {/* Scannable 7-Verb Mini Bars (Zero paragraphs) */}
                    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 md:col-span-7">
                      {hubSkillRows.map((row, idx) => {
                        const verb = SEVEN_BAC_ACTION_VERBS[row.checklist.id];
                        const isSeventhSpan =
                          idx === hubSkillRows.length - 1 && hubSkillRows.length % 2 === 1;
                        return (
                          <button
                            key={row.checklist.id}
                            type="button"
                            data-testid={`hub-verb-row-${row.checklist.id}`}
                            onClick={() => {
                              setFocus(row.checklist.id);
                              setMethodoSubTab('radar');
                              openSection('methodology');
                            }}
                            className={`group cursor-pointer space-y-1 rounded-xl border border-stone-200/80 bg-stone-50/50 px-2.5 py-2 text-right transition-colors hover:border-teal-500/60 hover:bg-teal-50/40 dark:border-slate-800 dark:bg-slate-950/40 dark:hover:border-teal-500/45 dark:hover:bg-teal-950/30 ${
                              isSeventhSpan ? 'sm:col-span-2' : ''
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 text-xs font-extrabold">
                              <span className="truncate text-stone-900 group-hover:text-teal-800 dark:text-slate-100 dark:group-hover:text-teal-300">
                                {verb.verbLabelAr}
                              </span>
                              <span className="shrink-0 tabular-nums text-stone-600 dark:text-slate-300">
                                {row.current}%
                              </span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-200 dark:bg-slate-800">
                              <div
                                className="h-full rounded-full transition-all"
                                style={{
                                  width: `${Math.min(100, Math.max(5, row.current))}%`,
                                  backgroundColor: row.checklist.color_hex,
                                }}
                              />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Direct 1-Line Next Action: Train Weakest Skill or Open Detailed Radar */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-3 dark:border-slate-800">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-stone-500 dark:text-slate-400">
                        نقطة الرفع الآن
                      </p>
                      <p className="truncate text-xs font-black text-stone-950 sm:text-sm dark:text-white">
                        {coachWeakLabel}
                        {hasSession ? ` (${coachWeakScore}%)` : ''}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        data-testid="takadoumi-coach-train-btn"
                        onClick={() => onStartTargetedChecklist(coachWeakId)}
                        className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl bg-teal-700 px-3.5 py-1.5 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                        <span>درّب الآن</span>
                      </button>

                      <button
                        type="button"
                        data-testid="takadoumi-card-methodology"
                        onClick={() => {
                          setMethodoSubTab('radar');
                          openSection('methodology');
                        }}
                        className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-extrabold text-stone-700 transition-colors hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                      >
                        <span>التفاصيل</span>
                        <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="mt-3.5 space-y-3" data-testid="takadoumi-panel-domains">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-2xl font-black text-teal-700 tabular-nums dark:text-teal-300">
                      {domainReport.overallPct}%
                    </p>
                    <p className="text-xs font-bold text-stone-500 tabular-nums dark:text-slate-400">
                      {domainReport.reviewedChaptersCount}/{domainReport.totalChaptersCount} وحدة
                    </p>
                  </div>

                  <div className="space-y-2">
                    {domainReport.domains.map((dom) => (
                      <div key={dom.domain.id} className="space-y-1">
                        <div className="flex items-center justify-between text-xs font-bold">
                          <span className="truncate text-stone-800 dark:text-slate-200">
                            {dom.domain.titleAr}
                          </span>
                          <span className="shrink-0 tabular-nums text-stone-600 dark:text-slate-300">
                            {dom.progressPct}%
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-200 dark:bg-slate-800">
                          <div
                            className="h-full rounded-full bg-teal-600 dark:bg-teal-400"
                            style={{ width: `${Math.min(100, Math.max(4, dom.progressPct))}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    data-testid="takadoumi-card-domains"
                    onClick={() => openSection('domains')}
                    className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50/70 px-3.5 py-1.5 text-xs font-extrabold text-teal-900 transition-colors hover:bg-teal-100/80 dark:border-teal-500/35 dark:bg-teal-950/35 dark:text-teal-200 dark:hover:bg-teal-950/60"
                  >
                    <span>عرض الوحدات</span>
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>

            {/* 3. COMPACT 4-TILE QUICK HUB (Icon + Title + 1 Stat, zero clutter) */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {/* Roadmap */}
              <button
                type="button"
                data-testid="takadoumi-card-roadmap"
                onClick={() => openSection('roadmap')}
                className="group flex cursor-pointer flex-col justify-between gap-2.5 rounded-2xl border border-stone-200 bg-white p-3.5 text-right transition-all hover:border-amber-500/70 active:scale-[0.99] dark:border-slate-800 dark:bg-slate-900 dark:hover:border-amber-400/60"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/15 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
                    <Target className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <ArrowLeft className="h-3.5 w-3.5 text-stone-400 transition-transform group-hover:-translate-x-0.5" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-xs font-extrabold text-stone-950 dark:text-white">
                    خطة 100 يوم
                  </p>
                  <p className="mt-0.5 text-sm font-black text-amber-700 tabular-nums dark:text-amber-300">
                    {methodoState.completed_days.length}/{TOTAL_BAC_DAYS}
                  </p>
                </div>
              </button>

              {/* Rewards & Wilaya Arena */}
              <button
                type="button"
                data-testid="takadoumi-card-arena"
                onClick={() => openSection('arena')}
                className="group flex cursor-pointer flex-col justify-between gap-2.5 rounded-2xl border border-stone-200 bg-white p-3.5 text-right transition-all hover:border-violet-500/70 active:scale-[0.99] dark:border-slate-800 dark:bg-slate-900 dark:hover:border-violet-400/60"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-violet-500/15 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300">
                    <Trophy className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <ArrowLeft className="h-3.5 w-3.5 text-stone-400 transition-transform group-hover:-translate-x-0.5" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-xs font-extrabold text-stone-950 dark:text-white">
                    المكافآت والولاية
                  </p>
                  <p className="mt-0.5 truncate text-xs font-black text-violet-700 tabular-nums dark:text-violet-300">
                    {chestStatus.canOpenNow ? 'صندوق جاهز!' : studentLevelInfo.labelAr}
                  </p>
                </div>
              </button>

              {/* Top 10 Essay Errors */}
              <button
                type="button"
                data-testid="takadoumi-open-top10-errors-btn"
                onClick={() => openSection('top10_errors')}
                className="group flex cursor-pointer flex-col justify-between gap-2.5 rounded-2xl border border-stone-200 bg-white p-3.5 text-right transition-all hover:border-rose-500/70 active:scale-[0.99] dark:border-slate-800 dark:bg-slate-900 dark:hover:border-rose-400/60"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-500/15 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300">
                    <FileWarning className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <ArrowLeft className="h-3.5 w-3.5 text-stone-400 transition-transform group-hover:-translate-x-0.5" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-xs font-extrabold text-stone-950 dark:text-white">
                    أشهر 10 أخطاء
                  </p>
                  <p className="mt-0.5 text-sm font-black text-rose-700 tabular-nums dark:text-rose-300">
                    {top10Audit.combinedRiskIds.length}/10
                  </p>
                </div>
              </button>

              {/* 60s Weak-Grade Diagnostic */}
              {onOpenWeakGradeDiagnostic && (
                <button
                  type="button"
                  data-testid="takadoumi-weak-grade-btn"
                  onClick={onOpenWeakGradeDiagnostic}
                  className="group flex cursor-pointer flex-col justify-between gap-2.5 rounded-2xl border border-stone-200 bg-white p-3.5 text-right transition-all hover:border-teal-500/70 active:scale-[0.99] dark:border-slate-800 dark:bg-slate-900 dark:hover:border-teal-400/60"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-500/15 text-teal-700 dark:bg-teal-500/20 dark:text-teal-300">
                      <Stethoscope className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <ArrowLeft className="h-3.5 w-3.5 text-stone-400 transition-transform group-hover:-translate-x-0.5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs font-extrabold text-stone-950 dark:text-white">
                      تشخيص 60 ثا
                    </p>
                    <p className="mt-0.5 truncate text-xs font-black text-teal-700 dark:text-teal-300">
                      {savedDiag ? 'أعد الاختبار' : 'كشف التسرب'}
                    </p>
                  </div>
                </button>
              )}
            </div>

            {/* 4. COLLAPSIBLE SECONDARY TOOLS (Shield, Sprint 10d, Today Checklist) */}
            <div className="rounded-2xl border border-stone-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <button
                type="button"
                data-testid="takadoumi-secondary-tools-toggle"
                aria-expanded={secondaryToolsOpen}
                onClick={() => setSecondaryToolsOpen((prev) => !prev)}
                className="flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 px-4 py-3 text-right text-xs font-extrabold text-stone-700 transition-colors hover:text-stone-950 dark:text-slate-300 dark:hover:text-white"
              >
                <span className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  <span>
                    مهام اليوم ودرع السلسلة
                    {todayChecklistItems.length > 0
                      ? ` (${todayChecklistSummary.completed}/${todayChecklistSummary.total})`
                      : ''}
                  </span>
                </span>
                <ChevronDown
                  className={`h-4 w-4 text-stone-400 transition-transform ${
                    secondaryToolsOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {secondaryToolsOpen && (
                <div className="space-y-3 border-t border-stone-100 p-4 dark:border-slate-800">
                  {/* Streak Shield + Sprint 10d — masqué si la série est cachée (Passe 2) */}
                  {streakVisibleEffective && (
                  <div
                    data-testid="takadoumi-streak-shield-card"
                    className="flex flex-wrap items-center justify-between gap-2"
                  >
                    <span className="text-xs font-bold text-stone-600 dark:text-slate-300">
                      درع السلسلة (1/أسبوع):{' '}
                      <strong className="text-stone-950 dark:text-white">
                        {streakShield.availableCount > 0
                          ? streakShield.armed
                            ? 'مفعّل'
                            : 'متاح'
                          : 'مُستخدم'}
                      </strong>
                    </span>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        data-testid="takadoumi-shield-toggle-btn"
                        disabled={streakShield.availableCount <= 0}
                        onClick={() => {
                          const next = toggleStreakShieldArmed(streakShield);
                          saveStreakShieldState(next);
                          setStreakShield(next);
                        }}
                        className={`inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1 text-xs font-extrabold transition-colors disabled:cursor-not-allowed disabled:border-stone-200 disabled:bg-stone-100 disabled:text-stone-500 dark:disabled:border-slate-700 dark:disabled:bg-slate-800 dark:disabled:text-slate-400 ${
                          streakShield.armed && streakShield.availableCount > 0
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-950/40 dark:text-emerald-200'
                            : 'border-stone-200 bg-stone-50 text-stone-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                        }`}
                      >
                        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{streakShield.armed ? 'الدرع مفعّل' : 'فعّل الدرع'}</span>
                      </button>

                      {onOpenSeasonalSprint && (
                        <button
                          type="button"
                          data-testid="takadoumi-open-sprint10-btn"
                          onClick={() => onOpenSeasonalSprint('sprint10')}
                          className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-1 text-xs font-extrabold text-amber-950 transition-colors hover:bg-amber-100 dark:border-amber-500/35 dark:bg-amber-950/35 dark:text-amber-200"
                        >
                          <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>سبرينت 10 أيام ({sprint10DoneIds.length}/10)</span>
                        </button>
                      )}
                    </div>
                  </div>
                  )}

                  {/* Today Checklist */}
                  {todayChecklistItems.length > 0 && (
                    <div
                      data-testid="today-checklist-card"
                      className="space-y-2 border-t border-stone-100 pt-3 dark:border-slate-800"
                    >
                      {todayChecklistItems.map((item) => {
                        const done = isTodayChecklistItemDone(item, checklistCheckedIds);
                        return (
                          <div
                            key={item.id}
                            className="flex items-center justify-between gap-2 rounded-xl border border-stone-200/80 bg-stone-50/70 px-3 py-2 dark:border-slate-800 dark:bg-slate-950/60"
                          >
                            <button
                              type="button"
                              onClick={() => handleToggleChecklistItem(item.id)}
                              aria-label={done ? `إلغاء إنجاز ${item.titleAr}` : `تحديد ${item.titleAr} كمُنجز`}
                              className="flex min-h-[44px] min-w-0 flex-1 cursor-pointer items-center gap-2 text-right"
                            >
                              {done ? (
                                <CheckCircle2
                                  className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                                  aria-hidden="true"
                                />
                              ) : (
                                <Circle
                                  className="h-4 w-4 shrink-0 text-stone-400 dark:text-slate-500"
                                  aria-hidden="true"
                                />
                              )}
                              <span
                                className={`truncate text-xs font-extrabold ${
                                  done
                                    ? 'text-stone-400 line-through dark:text-slate-500'
                                    : 'text-stone-900 dark:text-slate-100'
                                }`}
                              >
                                {item.titleAr}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                if (onStartRoadmapDay) {
                                  onStartRoadmapDay(item.roadmapDay);
                                } else {
                                  onStartDailyDrill?.();
                                }
                              }}
                              className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs font-extrabold text-teal-800 transition-colors hover:border-teal-500 dark:border-slate-700 dark:bg-slate-900 dark:text-teal-300"
                            >
                              <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                              <span>ابدأ</span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* VAGUE 4 (v4-3) — Replier les détails (retour au fold compact) */}
            <button
              type="button"
              data-testid="takadoumi-hub-details-collapse"
              aria-expanded={hubDetailsOpen}
              onClick={() => setHubDetailsOpen(false)}
              className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-2xl border border-stone-200 bg-white text-xs font-extrabold text-stone-700 transition-colors hover:bg-stone-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <ChevronDown
                className="h-4 w-4 rotate-180"
                aria-hidden="true"
              />
              <span>إخفاء التفاصيل</span>
            </button>
              </>
            )}
          </section>
        );
      })()}

      {/* =====================================================================
       * SUB-VIEW TOP BAR (Back to Hub + 4 Compact Quick-Switch Icons)
       * =================================================================== */}
      {activeSection !== 'hub' && (
        <div
          data-testid="takadoumi-subnav"
          className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between"
        >
          <button
            type="button"
            data-testid="takadoumi-back-to-hub"
            onClick={() => openSection('hub')}
            className="inline-flex min-h-[44px] w-fit cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-extrabold text-stone-800 transition-colors hover:bg-stone-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            <ArrowRight className="h-4 w-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            <span>كل أيقونات تقدّمي</span>
          </button>

          <nav
            aria-label="التبديل السريع بين أقسام تقدّمي"
            className="flex flex-wrap items-center gap-1 rounded-xl border border-stone-200 bg-stone-100 p-1 sm:inline-flex dark:border-slate-800 dark:bg-slate-900"
          >
            {QUICK_SECTIONS.map((item) => {
              const Icon = item.icon;
              const isSelected = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`takadoumi-quick-${item.id}`}
                  aria-current={isSelected ? 'page' : undefined}
                  onClick={() => openSection(item.id)}
                  className={`inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-extrabold transition-colors sm:flex-initial ${
                    isSelected
                      ? 'bg-stone-900 text-white dark:bg-teal-500 dark:text-slate-950'
                      : 'text-stone-600 hover:text-stone-950 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{item.shortAr}</span>
                </button>
              );
            })}
          </nav>
        </div>
      )}

      {/* =====================================================================
       * SUB-VIEW 0: DEDICATED TOP 10 BAC SVT ESSAY ERRORS DIAGNOSTIC
       * =================================================================== */}
      {activeSection === 'top10_errors' && (
        <Suspense fallback={<LazyPanelFallback labelAr="جارٍ تحميل تحليل الأخطاء..." />}>
          <TopTenBacEssayErrorsPanel
            frequentTrapsHit={methodoState.frequent_traps_hit}
            onStartTargetedChecklist={onStartTargetedChecklist}
          />
        </Suspense>
      )}

      {/* =====================================================================
       * SUB-VIEW 1: BY DOMAIN (التقدّم حسب المجال والوحدات)
       * =================================================================== */}
      {activeSection === 'domains' && (
        <TakadoumiDomainProgressPanel
          report={domainReport}
          onOpenLessonChapter={onOpenLessonChapter}
          onRequestUnlockChapter={onRequestUnlockChapter}
        />
      )}

      {/* =====================================================================
       * SUB-VIEW 2: BY METHODOLOGY (التقدّم حسب المنهجية — 3 focused inner tabs)
       * =================================================================== */}
      {activeSection === 'methodology' && (
        <div className="space-y-4" data-testid="takadoumi-methodology-panel">
          <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-0.5">
              <h2 className="text-lg font-extrabold text-stone-950 sm:text-xl dark:text-white">
                التقدّم حسب المنهجية
              </h2>
              <p className="text-xs text-stone-500 tabular-nums dark:text-slate-400">
                متوسط الرادار{' '}
                <strong
                  data-testid="kpi-radar-average"
                  className="text-stone-900 dark:text-white"
                >
                  {currentAverage}%
                </strong>
                <span aria-hidden="true" className="mx-1.5">
                  ·
                </span>
                {masteredSkillsCount}/{CHECKLISTS.length} مهارات بلغت هدف الباك ({BAC_MASTERY_TARGET}%)
                <span aria-hidden="true" className="mx-1.5">
                  ·
                </span>
                {sessionsRecordedCount} جلسة مسجّلة
              </p>
            </div>

            <div
              role="group"
              aria-label="تصفية الفترة الزمنية للإحصائيات"
              className="inline-flex w-fit items-center rounded-xl border border-stone-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900"
            >
              {TIME_RANGES.map((item) => {
                const active = timeRange === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setTimeRange(item.id);
                      setSelectedPointIndex(null);
                    }}
                    className={`min-h-[44px] cursor-pointer whitespace-nowrap rounded-lg px-3 py-1 text-xs font-extrabold transition-colors ${
                      active
                        ? 'bg-stone-900 text-white dark:bg-teal-500 dark:text-slate-950'
                        : 'text-stone-600 hover:text-stone-950 dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    {item.labelAr}
                  </button>
                );
              })}
            </div>
          </header>

          {/* Clean Inner Segmented Control so Methodology stays compact without endless stacking */}
          <div
            role="tablist"
            aria-label="عرض إحصائيات المنهجية"
            className="grid grid-cols-3 gap-1 rounded-xl border border-stone-200 bg-stone-100 p-1 sm:inline-flex dark:border-slate-700 dark:bg-slate-800"
          >
            <button
              type="button"
              role="tab"
              aria-selected={methodoSubTab === 'radar'}
              data-testid="takadoumi-tab-overview"
              onClick={() => setMethodoSubTab('radar')}
              className={`min-h-[44px] cursor-pointer whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-extrabold transition-colors ${
                methodoSubTab === 'radar'
                  ? 'bg-white text-stone-950 shadow-xs dark:bg-slate-950 dark:text-white'
                  : 'text-stone-600 hover:text-stone-950 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              الرادار والمنحنى
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={methodoSubTab === 'skills'}
              data-testid="takadoumi-tab-skills"
              onClick={() => setMethodoSubTab('skills')}
              className={`min-h-[44px] cursor-pointer whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-extrabold transition-colors ${
                methodoSubTab === 'skills'
                  ? 'bg-white text-stone-950 shadow-xs dark:bg-slate-950 dark:text-white'
                  : 'text-stone-600 hover:text-stone-950 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              المهارات السبع
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={methodoSubTab === 'decomposition'}
              data-testid="takadoumi-tab-decomposition"
              onClick={() => setMethodoSubTab('decomposition')}
              className={`min-h-[44px] cursor-pointer whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-extrabold transition-colors ${
                methodoSubTab === 'decomposition'
                  ? 'bg-white text-stone-950 shadow-xs dark:bg-slate-950 dark:text-white'
                  : 'text-stone-600 hover:text-stone-950 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              التفكيك والسرعة
            </button>
          </div>

          {methodoSubTab === 'radar' && (
            <div className="space-y-4">
              <Suspense fallback={<LazyPanelFallback labelAr="جارٍ تحميل الرادار التفاعلي..." />}>
                <InteractiveMethodoRadarChart
                  radarScores={methodoState.radar_scores}
                  radarHistory={fullHistory}
                  skillRows={skillRows}
                  strongest={strongest}
                  weakest={weakest}
                  focusedSkill={focus}
                  onSelectSkill={(checklistId) => {
                    setFocus(checklistId);
                    setSelectedPointIndex(null);
                  }}
                  onResetFocusAll={() => {
                    setFocus('all');
                    setSelectedPointIndex(null);
                  }}
                  onStartTargetedChecklist={onStartTargetedChecklist}
                />
              </Suspense>

              {/* Evolution Over Time Line/Area Chart */}
              <section
                data-night-owl-card="true"
                aria-label="منحنى تطور مستويات الرادار العلمي بمرور الوقت"
                className="flex flex-col rounded-2xl border border-stone-200 bg-white p-4 sm:p-5 dark:border-slate-700/80 dark:bg-slate-900"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-extrabold text-stone-950 dark:text-white">
                      تطور الرادار العلمي بمرور الوقت
                    </h3>
                    <p className="mt-0.5 text-xs text-stone-500 dark:text-slate-400">
                      المؤشر المعروض:{' '}
                      <span className="font-bold text-stone-800 dark:text-slate-200">
                        {focusLabel}
                      </span>
                      {' · '}
                      <span className="tabular-nums">
                        الحالي {evolution.latestValue}%
                        {evolution.delta > 0 ? ` (+${evolution.delta}%)` : ''}
                      </span>
                    </p>
                  </div>

                  {activePoint && (
                    <div
                      data-testid="evolution-point-readout"
                      className="text-left text-xs text-stone-600 tabular-nums dark:text-slate-300"
                    >
                      <div className="font-extrabold text-stone-950 dark:text-white">
                        {activePoint.labelAr} · {activePoint.value}%
                      </div>
                      <div className="text-xs text-stone-500 dark:text-slate-400">
                        {activePoint.shortDateAr}
                      </div>
                    </div>
                  )}
                </div>

                {/* Interactive Skill Focus Selector */}
                <div
                  role="group"
                  aria-label="اختر المهارة المنهجية للعرض في المنحنى"
                  className="mt-3 flex flex-wrap gap-1.5"
                >
                  <button
                    type="button"
                    aria-pressed={focus === 'all'}
                    onClick={() => {
                      setFocus('all');
                      setSelectedPointIndex(null);
                    }}
                    className={`inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors ${
                      focus === 'all'
                        ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                        : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: focus === 'all' ? 'currentColor' : '#0D9488' }}
                      aria-hidden="true"
                    />
                    <span>المتوسط العام</span>
                  </button>

                  {CHECKLISTS.map((chk) => {
                    const active = focus === chk.id;
                    return (
                      <button
                        key={chk.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          setFocus(chk.id);
                          setSelectedPointIndex(null);
                        }}
                        className={`inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors ${
                          active
                            ? 'border-stone-900 bg-stone-900 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                            : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                        }`}
                      >
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: chk.color_hex }}
                          aria-hidden="true"
                        />
                        <span>{chk.short_ar}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Responsive Evolution SVG */}
                <div dir="ltr" className="mt-4 flex-1">
                  <svg
                    data-testid="radar-evolution-svg"
                    viewBox={`0 0 ${evolution.width} ${evolution.height}`}
                    role="img"
                    aria-label={`رسم بياني يوضح تطور ${focusLabel} عبر ${evolution.points.length} نقطة`}
                    className="h-auto w-full"
                  >
                    <defs>
                      <linearGradient id="takadoumiAreaGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop
                          offset="0%"
                          style={{
                            stopColor: focus === 'all' ? 'var(--radar-evo-stroke)' : focusColor,
                            stopOpacity: 0.28,
                          }}
                        />
                        <stop
                          offset="100%"
                          style={{
                            stopColor: focus === 'all' ? 'var(--radar-evo-stroke)' : focusColor,
                            stopOpacity: 0.02,
                          }}
                        />
                      </linearGradient>
                    </defs>

                    {[0, 25, 50, 75, 100].map((tick) => {
                      const plotH =
                        evolution.height - evolution.padding.top - evolution.padding.bottom;
                      const y = evolution.padding.top + plotH * (1 - tick / 100);
                      return (
                        <g key={tick}>
                          <line
                            x1={evolution.padding.left}
                            y1={y}
                            x2={evolution.width - evolution.padding.right}
                            y2={y}
                            stroke="var(--radar-ring)"
                            strokeWidth="1.1"
                          />
                          <text
                            x={evolution.padding.left - 8}
                            y={y + 4}
                            textAnchor="end"
                            fill="var(--radar-tick-fill)"
                            className="text-xs font-bold tabular-nums"
                          >
                            {tick}%
                          </text>
                        </g>
                      );
                    })}

                    <line
                      x1={evolution.padding.left}
                      y1={evolution.targetY}
                      x2={evolution.width - evolution.padding.right}
                      y2={evolution.targetY}
                      stroke="var(--radar-target-stroke)"
                      strokeWidth="1.5"
                      strokeDasharray="5 4"
                      opacity="0.9"
                    />
                    <text
                      x={evolution.width - evolution.padding.right - 2}
                      y={evolution.targetY - 6}
                      textAnchor="end"
                      fill="var(--radar-target-label)"
                      className="radar-svg-text-halo text-[10.5px] font-extrabold"
                    >
                      هدف الباك ({BAC_MASTERY_TARGET}%)
                    </text>

                    {evolution.areaPathAttr && (
                      <path d={evolution.areaPathAttr} fill="url(#takadoumiAreaGrad)" />
                    )}

                    {evolution.points.length >= 2 && (
                      <polyline
                        fill="none"
                        stroke={focus === 'all' ? 'var(--radar-evo-stroke)' : focusColor}
                        strokeWidth="2.9"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points={evolution.polylineAttr}
                      />
                    )}

                    {evolution.points.map((pt, idx) => {
                      const isSelected = activePoint?.id === pt.id;
                      const curveColor =
                        focus === 'all' ? 'var(--radar-evo-stroke)' : focusColor;
                      const showXAxisLabel =
                        evolution.points.length <= 6 ||
                        idx === 0 ||
                        idx === evolution.points.length - 1 ||
                        idx % Math.ceil(evolution.points.length / 5) === 0;
                      return (
                        <g key={pt.id}>
                          {isSelected && (
                            <line
                              x1={pt.x}
                              y1={evolution.padding.top}
                              x2={pt.x}
                              y2={evolution.height - evolution.padding.bottom}
                              stroke={curveColor}
                              strokeWidth="1.2"
                              strokeDasharray="3 3"
                              opacity="0.6"
                            />
                          )}
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r={isSelected ? 6.2 : 4.5}
                            fill={isSelected ? curveColor : 'var(--radar-node-ring)'}
                            stroke={curveColor}
                            strokeWidth={isSelected ? 2.5 : 2.3}
                            className="cursor-pointer transition-all"
                            onMouseEnter={() => setSelectedPointIndex(idx)}
                            onClick={() => setSelectedPointIndex(idx)}
                          />
                          {showXAxisLabel && (
                            <text
                              x={pt.x}
                              y={evolution.height - 12}
                              textAnchor="middle"
                              fill="var(--radar-tick-fill)"
                              className="text-xs font-bold"
                            >
                              {pt.shortDateAr}
                            </text>
                          )}
                        </g>
                      );
                    })}
                  </svg>
                </div>

                {evolution.points.length <= 1 ? (
                  <div
                    data-testid="takadoumi-baseline-callout"
                    className="mt-3 flex flex-col gap-3 border-t border-stone-100 pt-3 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800"
                  >
                    <p className="text-xs leading-relaxed text-stone-600 dark:text-slate-300">
                      سجّلنا نقطة البداية لرادارك العلمي. أتمم أول تمرين منهجي ليبدأ منحنى تطورك
                      بالرسم تلقائياً بعد كل جلسة.
                    </p>
                    <button
                      type="button"
                      onClick={() => onStartTargetedChecklist(coachWeakId)}
                      className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                      <span>ابدأ تدريب {coachWeakChecklist.short_ar}</span>
                    </button>
                  </div>
                ) : (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-3 text-xs text-stone-500 tabular-nums dark:border-slate-800 dark:text-slate-400">
                    <span>
                      نقطة البداية:{' '}
                      <strong className="text-stone-800 dark:text-slate-200">
                        {evolution.startValue}%
                      </strong>
                      {' · '}
                      أعلى مستوى:{' '}
                      <strong className="text-stone-800 dark:text-slate-200">
                        {evolution.peakValue}%
                      </strong>
                    </span>
                    <span>اضغط على أي نقطة لمعاينة تفاصيل الجلسة</span>
                  </div>
                )}
              </section>
            </div>
          )}

          {methodoSubTab === 'decomposition' && (
            <div className="space-y-4">
              <Suspense fallback={<LazyPanelFallback labelAr="جارٍ تحميل تحليل تفكيك التعليمات..." />}>
                <InstructionDecompositionChartCard
                  radarHistory={fullHistory}
                  recordedSessions={decompositionSessions}
                  timeRange={timeRange}
                  isDark={methodoState.theme === 'dark'}
                  onStartTargetedChecklist={onStartTargetedChecklist}
                  onOpenManhadjiya={onOpenManhadjiya}
                />
              </Suspense>
              <Suspense fallback={<LazyPanelFallback labelAr="جارٍ تحميل لوحة الأداء..." />}>
                <MethodoPerformanceDashboard
                  methodoState={methodoState}
                  onStartDailyDrill={
                    onStartDailyDrill ?? (() => onStartTargetedChecklist(coachWeakId))
                  }
                />
              </Suspense>
            </div>
          )}

          {methodoSubTab === 'skills' && (
            <div className="space-y-4">
              <section
                aria-label="تفاصيل التقدم في المهارات المنهجية السبع"
                className="rounded-2xl border border-stone-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 px-4 py-3.5 sm:px-5 dark:border-slate-800">
                  <div>
                    <h3 className="text-base font-extrabold text-stone-950 dark:text-white">
                      تطور كل مهارة منهجية
                    </h3>
                    <p className="mt-0.5 text-xs text-stone-500 dark:text-slate-400">
                      اضغط على أي مهارة لعرض منحناها أو ابدأ تدريباً سريعاً لرفع نقاطها
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onGoToRoadmap}
                    className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-stone-200 px-3 py-1.5 text-xs font-extrabold text-stone-700 transition-colors hover:bg-stone-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <span>مسار الـ 100 يوم</span>
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                <ul className="divide-y divide-stone-100 dark:divide-slate-800">
                  {skillRows.map((row) => {
                    const isSelected = focus === row.checklist.id;
                    return (
                      <li
                        key={row.checklist.id}
                        data-testid={`skill-row-${row.checklist.id}`}
                        className={`flex flex-col gap-3 px-4 py-3.5 transition-colors sm:flex-row sm:items-center sm:justify-between sm:px-5 ${
                          isSelected ? 'bg-teal-50/50 dark:bg-teal-500/10' : ''
                        }`}
                      >
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                            <button
                              type="button"
                              onClick={() => {
                                setFocus(row.checklist.id);
                                setSelectedPointIndex(null);
                                setMethodoSubTab('radar');
                              }}
                              className="inline-flex cursor-pointer items-center gap-2 text-right font-extrabold text-stone-950 hover:text-teal-700 dark:text-white dark:hover:text-teal-300"
                            >
                              <span
                                className="h-2.5 w-2.5 shrink-0 rounded-full"
                                style={{ backgroundColor: row.checklist.color_hex }}
                                aria-hidden="true"
                              />
                              <span className="text-sm">{row.checklist.title_ar}</span>
                            </button>

                            <span className={`text-xs font-bold ${getTierTextClass(row.tier.tone)}`}>
                              {row.tier.labelAr}
                            </span>

                            <span className="text-xs font-bold text-stone-400 tabular-nums dark:text-slate-500">
                              · {row.delta > 0 ? `+${row.delta}% تطور` : `البداية ${row.baseline}%`}
                            </span>
                          </div>

                          <div className="flex items-center gap-3">
                            <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-stone-100 dark:bg-slate-800">
                              <div
                                className="h-full rounded-full transition-all duration-300"
                                style={{
                                  width: `${row.current}%`,
                                  backgroundColor: row.checklist.color_hex,
                                }}
                              />
                              <span
                                className="absolute inset-y-0 w-0.5 bg-stone-400/70 dark:bg-slate-500"
                                style={{ insetInlineStart: `${BAC_MASTERY_TARGET}%` }}
                                aria-hidden="true"
                              />
                            </div>
                            <span className="w-10 text-left text-sm font-extrabold text-stone-900 tabular-nums dark:text-slate-100">
                              {row.current}%
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          data-testid={`train-skill-${row.checklist.id}`}
                          onClick={() => onStartTargetedChecklist(row.checklist.id)}
                          className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-teal-600/30 bg-teal-50 px-3.5 py-2 text-xs font-extrabold text-teal-900 transition-colors hover:bg-teal-100 dark:border-teal-400/30 dark:bg-teal-500/15 dark:text-teal-200 dark:hover:bg-teal-500/25"
                        >
                          <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                          <span>درّب الآن</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>

              {recentSessions.length > 0 && (
                <section
                  aria-label="سجل آخر الجلسات المسجّلة"
                  className="rounded-2xl border border-stone-200 bg-white dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="border-b border-stone-200 px-4 py-3 sm:px-5 dark:border-slate-800">
                    <h3 className="text-sm font-extrabold text-stone-950 dark:text-white">
                      آخر الجلسات المسجّلة في الرادار
                    </h3>
                  </div>
                  <ul className="divide-y divide-stone-100 dark:divide-slate-800">
                    {recentSessions.map((entry) => (
                      <li
                        key={entry.id}
                        className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs sm:px-5"
                      >
                        <div className="min-w-0">
                          <span className="font-extrabold text-stone-900 dark:text-slate-100">
                            {entry.label_ar}
                          </span>
                          <span className="mx-2 text-stone-300 dark:text-slate-700">·</span>
                          <span className="text-stone-500 tabular-nums dark:text-slate-400">
                            {formatShortArabicDate(entry.date)}
                          </span>
                        </div>
                        <span className="shrink-0 font-extrabold text-teal-700 tabular-nums dark:text-teal-400">
                          المتوسط {entry.average}%
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
       * SUB-VIEW 3: ROADMAP, STREAK & COACH (المسار والانضباط)
       * =================================================================== */}
      {activeSection === 'roadmap' && (
        <div className="space-y-4" data-testid="takadoumi-roadmap-panel">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-stone-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between text-xs font-bold text-stone-500 dark:text-slate-400">
                <span>مسار الـ {TOTAL_BAC_DAYS} يوم</span>
                <Target className="h-4 w-4 text-teal-600 dark:text-teal-400" aria-hidden="true" />
              </div>
              <div className="mt-2 flex items-baseline gap-1.5">
                <span className="text-2xl font-extrabold text-stone-950 tabular-nums dark:text-white">
                  {methodoState.completed_days.length}
                </span>
                <span className="text-sm font-bold text-stone-400 tabular-nums dark:text-slate-500">
                  / {TOTAL_BAC_DAYS}
                </span>
              </div>
              <p className="mt-1 text-xs text-stone-500 tabular-nums dark:text-slate-400">
                نقاط التقييم الأسبوعية: {checkpointProgress.completed} / {checkpointProgress.total}
              </p>
            </div>

            {streakVisibleEffective && (
            <div className="rounded-2xl border border-stone-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between text-xs font-bold text-stone-600 dark:text-slate-300">
                <span>السلسلة والانضباط</span>
                <Flame className="h-4 w-4 text-orange-500" aria-hidden="true" />
              </div>
              <div className="mt-2 flex items-baseline gap-1.5">
                <span className="text-2xl font-extrabold text-stone-950 tabular-nums dark:text-white">
                  {methodoState.streak_days}
                </span>
                <span className="text-xs font-bold text-stone-500 dark:text-slate-400">
                  يوم متتالي
                </span>
              </div>
              <p className="mt-1 text-xs text-stone-600 tabular-nums dark:text-slate-300">
                مجموع الأيام النشطة: {methodoState.total_active_days}
              </p>
            </div>
            )}
          </div>

          <CaptainSpeech
            testId="takadoumi-captain-banner"
            tone={coachDiagnostic.tone}
            label={coachDiagnostic.label}
            message={coachDiagnostic.message}
            action={
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="takadoumi-coach-train-btn"
                  onClick={() => onStartTargetedChecklist(coachWeakId)}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
                >
                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>درّب {coachWeakChecklist.short_ar} الآن</span>
                </button>
                <BoutonMorchid
                  origine="takadoumi-plan"
                  label="اسأل كوتش سينا عن خطة التحسين"
                  question={coachDiagnostic.askQuestionAr}
                />
              </div>
            }
          />

          <Suspense fallback={<LazyPanelFallback labelAr="جارٍ تحميل المراجعة الأسبوعية..." />}>
            <WeeklyReviewChartCard
              methodoState={methodoState}
              curriculumProgress={curriculumProgress}
              lessonSm2Store={lessonSm2Store}
              extraReviewedChapters={extraReviewedChapters}
            />
          </Suspense>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={onGoToRoadmap}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-teal-600/35 bg-teal-50 px-4 py-2 text-xs font-extrabold text-teal-900 transition-colors hover:bg-teal-100 dark:border-teal-400/35 dark:bg-teal-500/15 dark:text-teal-200"
            >
              <span>فتح جدول مسار الـ {TOTAL_BAC_DAYS} يوم الكامل</span>
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* =====================================================================
       * SUB-VIEW 4: REWARDS & WILAYA ARENA (المكافآت والولاية)
       * =================================================================== */}
      {activeSection === 'arena' && (
        <div className="space-y-4" data-testid="takadoumi-arena-panel">
          <BacRankHeroCard
            rankSnapshot={rankSnapshot}
            weeklyXp={activeGamification.weeklyXp}
            estimatedGrade={estimatedGrade}
            bestCombo={activeGamification.bestCombo}
            soundEnabled={activeGamification.soundEnabled}
            onToggleSound={() => onToggleSound?.()}
            onOpenShareCard={() => onOpenShareCard?.()}
          />

          <CaptainEmotionalPulseBar
            pulse={emotionalPulse}
            rankTitleAr={rankSnapshot.currentRank.titleAr}
            estimatedGrade={estimatedGrade}
            onOpenShare={rankSnapshot.totalXp > 0 ? onOpenShareCard : undefined}
          />

          {almostFullNudges.length > 0 && (
            <div className="space-y-2.5">
              {almostFullNudges.map((nudge) => (
                <AlmostFullNudgeBanner
                  key={nudge.id}
                  nudge={nudge}
                  onAction={
                    nudge.kind === 'unit_mastery' &&
                    nudge.targetLegacyUnit &&
                    onJumpToUnitFlashcards
                      ? () => onJumpToUnitFlashcards(nudge.targetLegacyUnit!)
                      : onStartDailyDrill
                  }
                />
              ))}
            </div>
          )}

          <WeeklyMysteryChestCard
            chestStatus={chestStatus}
            unlockedRewardIds={activeGamification.unlockedRewardIds}
            latestRevealedReward={latestRevealedReward}
            onClaimChest={() => onClaimMysteryChest?.()}
            onStartDailyDrill={
              onStartDailyDrill ?? (() => onStartTargetedChecklist(coachWeakId))
            }
          />

          <Suspense fallback={<LazyPanelFallback labelAr="جارٍ تحميل ترتيب الولاية..." />}>
            <WilayaLeagueLeaderboardCard
              wilayaCode={activeGamification.wilayaCode}
              studentName={activeGamification.studentName}
              weeklyXp={activeGamification.weeklyXp}
              streakDays={methodoState.streak_days}
              hideStreak={!streakVisibleEffective}
              onChangeWilaya={(code) => onChangeWilaya?.(code)}
              onChangeStudentName={(name) => onChangeStudentName?.(name)}
            />
          </Suspense>
        </div>
      )}

      {/* =====================================================================
       * HIDDEN ADMINISTRATIVE CONTROL PANEL (100-Day Path Testing)
       * =================================================================== */}
      {canUseAdminPanel && (
        <div className="pt-1">
          {adminOpen && (
            <section
              aria-label="لوحة التحكم الإدارية المخفية لمسار الـ 100 يوم"
              data-testid="takadoumi-admin-panel"
              className="mb-3 rounded-2xl border border-amber-300 bg-amber-50/75 p-4 shadow-xs dark:border-amber-500/40 dark:bg-amber-950/25"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200/80 pb-2.5 dark:border-amber-500/25">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal
                    className="h-4 w-4 text-amber-800 dark:text-amber-300"
                    aria-hidden="true"
                  />
                  <div>
                    <h2 className="text-sm font-extrabold text-amber-950 dark:text-amber-100">
                      لوحة التحكم الإدارية المخفية · اختبار مسار الـ {TOTAL_BAC_DAYS} يوم
                    </h2>
                    <p className="text-xs font-semibold text-amber-900/80 dark:text-amber-200/80">
                      تعديل <code dir="ltr" className="font-mono font-bold">current_day</code> يدوياً
                      من 1 إلى {TOTAL_BAC_DAYS} لمعاينة التقدم والمراحل
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  data-testid="takadoumi-admin-close"
                  onClick={() => setAdminOpen(false)}
                  aria-label="إغلاق لوحة التحكم الإدارية"
                  className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg border border-amber-300 bg-white text-amber-900 transition-colors hover:bg-amber-100 dark:border-amber-500/40 dark:bg-slate-900 dark:text-amber-200 dark:hover:bg-amber-500/20"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-3 space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end">
                  <div className="min-w-0 sm:col-span-6">
                    <label
                      htmlFor="admin-current-day-range"
                      className="mb-1 flex items-center justify-between text-xs font-extrabold text-stone-800 dark:text-slate-200"
                    >
                      <span>اليوم المستهدف في المسار (1 – {TOTAL_BAC_DAYS})</span>
                      <span
                        data-testid="takadoumi-admin-current-badge"
                        className="rounded-md bg-amber-200/80 px-2 py-0.5 text-xs font-extrabold text-amber-950 tabular-nums dark:bg-amber-500/30 dark:text-amber-100"
                      >
                        الحالي: اليوم {methodoState.current_day} / {TOTAL_BAC_DAYS}
                      </span>
                    </label>
                    <input
                      id="admin-current-day-range"
                      data-testid="takadoumi-admin-day-range"
                      type="range"
                      min={1}
                      max={TOTAL_BAC_DAYS}
                      value={draftDay}
                      onChange={(e) => setDraftDay(Number(e.target.value))}
                      className="h-2 w-full cursor-pointer accent-teal-700"
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <label
                      htmlFor="admin-current-day-input"
                      className="mb-1 block text-xs font-extrabold text-stone-800 dark:text-slate-200"
                    >
                      رقم اليوم (1–{TOTAL_BAC_DAYS})
                    </label>
                    <input
                      id="admin-current-day-input"
                      data-testid="takadoumi-admin-day-input"
                      type="number"
                      min={1}
                      max={TOTAL_BAC_DAYS}
                      value={draftDay}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (!Number.isNaN(val)) {
                          setDraftDay(Math.max(1, Math.min(TOTAL_BAC_DAYS, Math.round(val))));
                        }
                      }}
                      className="h-10 w-full rounded-xl border border-amber-300 bg-white px-3 text-sm font-extrabold text-stone-950 tabular-nums focus:border-teal-600 focus:outline-none dark:border-amber-500/40 dark:bg-slate-900 dark:text-white"
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <button
                      type="button"
                      data-testid="takadoumi-admin-apply-btn"
                      onClick={() => applyManualDay(draftDay)}
                      className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-3 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950"
                    >
                      <span>تطبيق اليوم {draftDay}</span>
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200/80 bg-white/85 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900/80">
                  <div className="min-w-0 text-stone-700 dark:text-slate-300">
                    <span className="font-extrabold text-stone-950 dark:text-white">
                      معاينة اليوم {draftDay}:
                    </span>{' '}
                    <span>{previewDayMeta.title_ar}</span>
                    <span className="mx-1.5 text-stone-400">·</span>
                    <span className="font-bold text-teal-700 dark:text-teal-300">
                      النمط:{' '}
                      {previewFadingMode === 'gps'
                        ? 'موجّه بالكامل (GPS)'
                        : previewFadingMode === 'xray'
                          ? 'الأشعة — شبه مستقل (Rayons X)'
                          : 'محاكاة الباك الحقيقي (BAC)'}
                    </span>
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-stone-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      data-testid="takadoumi-admin-sync-checkbox"
                      checked={syncCompletedDays}
                      onChange={(e) => setSyncCompletedDays(e.target.checked)}
                      className="h-3.5 w-3.5 accent-teal-700"
                    />
                    <span>مزامنة الأيام المكتملة (1 ← {Math.max(0, draftDay - 1)})</span>
                  </label>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[1, 25, 50, 75, 100].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        data-testid={`takadoumi-admin-preset-${preset}`}
                        onClick={() => applyManualDay(preset)}
                        className={`inline-flex min-h-[44px] cursor-pointer items-center rounded-lg border px-2.5 py-1 text-xs font-extrabold tabular-nums transition-colors ${
                          methodoState.current_day === preset
                            ? 'border-stone-900 bg-stone-900 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                            : 'border-amber-300 bg-white text-amber-950 hover:bg-amber-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-amber-500/20'
                        }`}
                      >
                        اليوم {preset}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      data-testid="takadoumi-admin-reset-btn"
                      onClick={() => applyManualDay(1)}
                      className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-bold text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      <RotateCcw className="h-3 w-3" aria-hidden="true" />
                      <span>إعادة لليوم 1</span>
                    </button>
                    <button
                      type="button"
                      data-testid="takadoumi-admin-goto-roadmap"
                      onClick={onGoToRoadmap}
                      className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-lg border border-teal-300 bg-teal-50 px-2.5 py-1 text-xs font-extrabold text-teal-900 hover:bg-teal-100 dark:border-teal-500/40 dark:bg-teal-500/15 dark:text-teal-200 dark:hover:bg-teal-500/20"
                    >
                      <span>فتح مسار الـ {TOTAL_BAC_DAYS} يوم</span>
                      <ArrowLeft className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {adminFeedbackAr && (
                  <p
                    data-testid="takadoumi-admin-feedback"
                    className="text-xs font-extrabold text-teal-800 dark:text-teal-300"
                  >
                    {adminFeedbackAr}
                  </p>
                )}
              </div>
            </section>
          )}

        </div>
      )}

      {/* Passe 2 — tiroir Paramètres unifié (engrenage du hub تقدّمي) */}
      {settingsOpen && onToggleTheme && onSetFontScaleLevel && onSetStreakVisible && (
        <TakadoumiSettingsDrawer
          theme={theme}
          onToggleTheme={onToggleTheme}
          fontScaleLevel={fontScaleLevel}
          onSetFontScaleLevel={onSetFontScaleLevel}
          streakVisible={streakVisibleEffective}
          onSetStreakVisible={onSetStreakVisible}
          subscriptionActive={settingsSubscriptionActive}
          onOpenSubscription={onOpenSubscriptionSettings}
          onOpenStorage={onOpenStorageSettings}
          onOpenReminders={onOpenReminderSettings}
          nightOwlEnabled={nightOwlEnabled}
          onToggleNightOwl={onToggleNightOwl}
          absoluteFocusEnabled={absoluteFocusEnabled}
          onToggleAbsoluteFocus={onToggleAbsoluteFocus}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}
