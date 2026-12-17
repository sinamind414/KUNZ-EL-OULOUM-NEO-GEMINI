// src/components/ManhadjiyaView.tsx
// Rubrique 3: "المنهجية" — Calm Hub-and-Spoke Architecture (1 screen = 1 tool):
// - Landing screen ("hub"): 1 primary Today's 3-min challenge + 6 crisp clickable tool cards + 1 lightweight roadmap link.
// - Zero permanently stacked bottom workspaces (SmartTextHighlighter, AnalysisWorkspace, MethodologyDraftPanel live ONLY inside "ورشة المسوّدة", one board at a time).
// - Practice ("تمارين وتدريبات") fuses Drills + Lab behind a single-panel 4-mode switcher.

import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookMarked,
  BookOpen,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ClipboardCheck,
  Clock,
  Compass,
  FileSearch,
  FlaskConical,
  GitMerge,
  Layers,
  Library,
  Lock,
  Play,
  Scale,
  Scissors,
  Square,
  Swords,
  Target,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import { ScientificTextPenaltyWorkshop } from './ScientificTextPenaltyWorkshop';
import { ManhadjiyaCoreLoop } from './ManhadjiyaCoreLoop';
import { FontSizeStepper } from './FontSizeStepper';
import type { FontScaleLevel } from '../lib/fontScaleMode';
import {
  ZeroIllusionTrainerModal,
  type ZeroIllusionModalMode,
} from './ZeroIllusionTrainerModal';
import {
  MIN_PRODUCTION_WORDS,
  computePalierSummary,
  evaluateProductionRedPen,
  loadZeroIllusionProgress,
  saveZeroIllusionProgress,
} from '../lib/zeroIllusionEngine';
import {
  CHECKLISTS,
  DRILL_MAP,
  LAB_EVALUATOR_PRESETS,
  ROADMAP_DAYS,
  TOTAL_BAC_DAYS,
  computeRadarAverageScore,
  decomposeBacInstruction,
  evaluateTwoLayerAnswer,
  hasRecordedSession,
  type ChecklistId,
  type DrillPayload,
  type RoadmapDay,
  type UserMethodoState,
} from '../lib/methodoEngine';
import type { ManhadjiyaStep, StudentLevelId } from '../lib/guidedFlow';
import {
  MANHADJIYA_HUB_CARDS,
  PRACTICE_MODE_TABS,
  TOOL_TITLES_AR,
  WORKSHOP_MODE_TABS,
  mapToolToManhadjiyaStep,
  resolveInitialManhadjiyaTool,
  type ManhadjiyaHubCardDef,
  type ManhadjiyaToolId,
  type PracticeSubModeId,
  type WorkshopSubModeId,
} from '../lib/manhadjiyaHub';
import { getAllowedChaptersForLevel } from '../lib/bacStreamAndMastery';
import { FAMILY_STYLES } from './familyStyles';
import { EXPLORE_PRINCIPLES } from './ManhadjiyaExploreCards';
import { DailyMethodoMicroDrillsCard } from './DailyMethodoMicroDrillsCard';
import {
  METHODOLOGY_LIBRARY_TABS,
  ZERO_IMPASSE_PEDAGOGICAL_ALERT,
  type MethodologyLibraryTabId,
} from '../lib/methodologyLibraryConfig';
import { HighlightableExerciseText } from './HighlightableExerciseText';
import { AnalysisDropZone, ManhadjiyaDndHub } from './KeywordDragDropWorkspace';
import {
  DRAFT_CONCLUSION_DROPPABLE_ID,
  addConclusionPoint,
  appendKeywordToDraftBucket,
  loadMethodologyDraft,
  resolveDraftBucketFromDroppableId,
  saveMethodologyDraft,
  type MethodologyDraftState,
} from '../lib/methodologyDraftEngine';
import {
  insertDroppedKeywordIntoDraft,
  type DraggableKeywordItem,
} from '../lib/textSelectionHighlights';
import { WorkspaceChunkFallback } from './LazyFallbacks';
import type {
  LabCommitOutcome,
  LabCommitPayload,
} from '../lib/methodologyLabEngine';
import {
  computeEvaluationDecompositionScores,
  type ManhadjiyaDecompositionSession,
} from '../lib/instructionDecompositionAnalytics';
import BoutonMorchid from './BoutonMorchid';
import { CapitaineKunz } from './CapitaineKunz';
import { ManhadjiyaCaptainActionBar } from './ManhadjiyaCaptainActionBar';
import { DecomposerCountdownBar } from './DecomposerCountdownBar';
import { MethodoProgressTimeline } from './MethodoProgressTimeline';
import {
  computeMethodoProgressTimeline,
  type MethodoTimelineStageId,
} from '../lib/methodoProgressTimeline';
import {
  DECOMPOSER_IDEAL_SECONDS,
  tickCountdown,
} from '../lib/decomposerTimerLogic';
import {
  analyzeManhadjiyaStudentResponse,
  detectWrittenMethodologyFlaw,
} from '../lib/manhadjiyaCaptainCoach';
import {
  applyCaptainQuickActionToDraft,
  buildActionVerbMethodoHint,
  buildGuidedStepAssistance,
  detectProactiveManhadjiyaNudge,
  type CaptainQuickActionId,
  type MethodoBubbleActionId,
} from '../lib/manhadjiyaProactiveNudges';
import {
  findWeakestRadarSkill,
  publishManhadjiyaCaptainContext,
  type ManhadjiyaVerdictKind,
} from '../lib/manhadjiyaCaptainBridge';
import { CompactPlateStrip } from './PlateLightbox';
import {
  getManhadjiyaConsignePlate,
  getManhadjiyaPresetPlate,
} from '../lib/drillVisuals';
import type { CurriculumProgress } from '../lib/curriculumEngine';
import {
  DEFAULT_PROGRAM_SCOPE,
  getManhadjiyaConsignesForPhase,
  getScopeBadgeLabelAr,
  type DomainId,
  type ProgramChapterId,
  type ProgramPhaseScope,
} from '../lib/programPhases';
import { ProgramPhaseSelector } from './ProgramPhaseSelector';
import {
  isChapterUnlocked,
  isDomainUnlocked,
  type SubscriptionState,
} from '../lib/subscriptionEngine';

// Lazy-loaded heavy secondary tools (Hub stays instant & light)
const CompassView = lazy(() =>
  import('./CompassView').then((m) => ({ default: m.CompassView })),
);
const ManhadjiyaExercisesPanel = lazy(() =>
  import('./ManhadjiyaExercisesPanel').then((m) => ({
    default: m.ManhadjiyaExercisesPanel,
  })),
);
const OfficialBacGuidePanel = lazy(() =>
  import('./OfficialBacGuidePanel').then((m) => ({
    default: m.OfficialBacGuidePanel,
  })),
);
const SilverMethodologyGuidePanel = lazy(() =>
  import('./SilverMethodologyGuidePanel').then((m) => ({
    default: m.SilverMethodologyGuidePanel,
  })),
);
const MethodoMasteryVaultPanel = lazy(() =>
  import('./MethodoMasteryVaultPanel').then((m) => ({
    default: m.MethodoMasteryVaultPanel,
  })),
);
const BeforeAfterCardsPanel = lazy(() =>
  import('./BeforeAfterCardsPanel').then((m) => ({
    default: m.BeforeAfterCardsPanel,
  })),
);
const MethodoGapAnalysisPanel = lazy(() =>
  import('./MethodoGapAnalysisPanel').then((m) => ({
    default: m.MethodoGapAnalysisPanel,
  })),
);
const ManhadjiyaBooksTreasurePanel = lazy(() =>
  import('./ManhadjiyaBooksTreasurePanel').then((m) => ({
    default: m.ManhadjiyaBooksTreasurePanel,
  })),
);
const MorafikMockExamsPanel = lazy(() =>
  import('./MorafikMockExamsPanel').then((m) => ({
    default: m.MorafikMockExamsPanel,
  })),
);
const MethodologyLabPanel = lazy(() =>
  import('./MethodologyLabPanel').then((m) => ({
    default: m.MethodologyLabPanel,
  })),
);
const Path21View = lazy(() =>
  import('./Path21View').then((m) => ({ default: m.Path21View })),
);
const SmartTextHighlighter = lazy(() =>
  import('./SmartTextHighlighter').then((m) => ({
    default: m.SmartTextHighlighter,
  })),
);
const AnalysisWorkspace = lazy(() =>
  import('./AnalysisWorkspace').then((m) => ({
    default: m.AnalysisWorkspace,
  })),
);
const MethodologyDraftPanel = lazy(() =>
  import('./MethodologyDraftPanel').then((m) => ({
    default: m.MethodologyDraftPanel,
  })),
);
const ExperimentalTechniquesLabPanel = lazy(() =>
  import('./ExperimentalTechniquesLabPanel').then((m) => ({
    default: m.ExperimentalTechniquesLabPanel,
  })),
);
// Advanced resources drawer — category 2 (exercise banks) and category 3 (recall)
const SilverSeriesCasesPanel = lazy(() =>
  import('./SilverSeriesCasesPanel').then((m) => ({
    default: m.SilverSeriesCasesPanel,
  })),
);
const TextbookAlignmentPanel = lazy(() =>
  import('./TextbookAlignmentPanel').then((m) => ({
    default: m.TextbookAlignmentPanel,
  })),
);
const ActiveScientificCasePanel = lazy(() =>
  import('./ActiveScientificCasePanel').then((m) => ({
    default: m.ActiveScientificCasePanel,
  })),
);
const SpacedRecallArena = lazy(() =>
  import('./SpacedRecallArena').then((m) => ({
    default: m.SpacedRecallArena,
  })),
);

interface ManhadjiyaViewProps {
  state: UserMethodoState;
  curriculumProgress?: CurriculumProgress;
  phaseScope?: ProgramPhaseScope;
  onChangePhaseScope?: (next: ProgramPhaseScope) => void;
  allowedDomains?: DomainId[];
  levelId?: StudentLevelId;
  onChangeLevel?: (nextLevel: StudentLevelId) => void;
  subscriptionState?: SubscriptionState;
  onRequestUnlockChapter?: (chapterId: ProgramChapterId) => void;
  onStartDay: (day: RoadmapDay) => void;
  onStartTargetedChecklist: (checklistId: ChecklistId) => void;
  onLaunchLabDrill: (drill: DrillPayload, titleAr: string) => void;
  onCommitLabResult?: (payload: LabCommitPayload) => LabCommitOutcome | void;
  onRecordDecompositionSession?: (
    session: Omit<ManhadjiyaDecompositionSession, 'id' | 'dateIso' | 'timestampMs'>,
  ) => void;
  onOpenKnowledgeSprint?: () => void;
  activeStep?: ManhadjiyaStep;
  onChangeStep?: (step: ManhadjiyaStep) => void;
  initialShowCompass?: boolean;
  initialShowRoadmap?: boolean;
  initialShowTimedSim?: boolean;
  initialShowExpLab?: boolean;
  onOpenLessons?: () => void;
  onOpenJourJSimulator?: () => void;
  /** Passe 2 — taille de police persistante (barre de lecture أ- / أ+). */
  fontScaleLevel?: FontScaleLevel;
  onStepFontScale?: (delta: 1 | -1) => void;
}

const HUB_CARD_ICONS: Record<ManhadjiyaHubCardDef['id'], typeof Scissors> = {
  decomposer: Scissors,
  guide: Library,
  exp_lab: FlaskConical,
  evaluate: ClipboardCheck,
};

const HUB_CARD_ACCENTS: Record<
  ManhadjiyaHubCardDef['accent'],
  { iconBox: string; badge: string; hoverBorder: string }
> = {
  teal: {
    iconBox: 'bg-teal-100 text-teal-800 dark:bg-teal-500/20 dark:text-teal-300',
    badge: 'text-teal-700 dark:text-teal-300',
    hoverBorder: 'hover:border-teal-500/70 dark:hover:border-teal-400/60',
  },
  sky: {
    iconBox: 'bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-300',
    badge: 'text-sky-700 dark:text-sky-300',
    hoverBorder: 'hover:border-sky-500/70 dark:hover:border-sky-400/60',
  },
  amber: {
    iconBox: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300',
    badge: 'text-amber-700 dark:text-amber-300',
    hoverBorder: 'hover:border-amber-500/70 dark:hover:border-amber-400/60',
  },
  rose: {
    iconBox: 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300',
    badge: 'text-rose-700 dark:text-rose-300',
    hoverBorder: 'hover:border-rose-500/70 dark:hover:border-rose-400/60',
  },
  emerald: {
    iconBox:
      'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300',
    badge: 'text-emerald-700 dark:text-emerald-300',
    hoverBorder: 'hover:border-emerald-500/70 dark:hover:border-emerald-400/60',
  },
  violet: {
    iconBox:
      'bg-violet-100 text-violet-800 dark:bg-violet-500/20 dark:text-violet-300',
    badge: 'text-violet-700 dark:text-violet-300',
    hoverBorder: 'hover:border-violet-500/70 dark:hover:border-violet-400/60',
  },
};

export function ManhadjiyaView({
  state,
  curriculumProgress,
  phaseScope = DEFAULT_PROGRAM_SCOPE,
  onChangePhaseScope,
  allowedDomains = ['d1', 'd2', 'd3'],
  levelId,
  onChangeLevel,
  subscriptionState,
  onRequestUnlockChapter,
  onStartDay,
  onStartTargetedChecklist,
  onLaunchLabDrill,
  onCommitLabResult,
  onRecordDecompositionSession,
  onOpenKnowledgeSprint,
  activeStep,
  onChangeStep,
  initialShowCompass = false,
  initialShowRoadmap = false,
  initialShowTimedSim = false,
  initialShowExpLab = false,
  onOpenLessons,
  onOpenJourJSimulator,
  fontScaleLevel,
  onStepFontScale,
}: ManhadjiyaViewProps) {
  const [localScope, setLocalScope] = useState<ProgramPhaseScope>(phaseScope);
  const rawScope = onChangePhaseScope ? phaseScope : localScope;
  const activeScope: ProgramPhaseScope =
    subscriptionState !== undefined &&
    (!isDomainUnlocked(rawScope.domainId, subscriptionState) ||
      (rawScope.chapterId !== 'all_in_domain' &&
        !isChapterUnlocked(rawScope.chapterId, subscriptionState)))
      ? DEFAULT_PROGRAM_SCOPE
      : rawScope;
  const handleScopeChange = (next: ProgramPhaseScope) => {
    setLocalScope(next);
    onChangePhaseScope?.(next);
  };

  // Hub-and-spoke active screen (always starts on calm 1-screen Hub unless explicitly deep-linked)
  const [activeTool, setActiveTool] = useState<ManhadjiyaToolId>(() =>
    resolveInitialManhadjiyaTool({
      initialShowCompass,
      initialShowRoadmap,
      initialShowTimedSim,
      initialShowExpLab,
      activeStep,
    }),
  );
  const [showScopeDrawer, setShowScopeDrawer] = useState(false);
  // Advanced resources drawer (all secondary panels, 3 categories, one at a time)
  const [showAdvancedResources, setShowAdvancedResources] = useState(false);
  const [advancedCategory, setAdvancedCategory] = useState<
    'guide' | 'banks' | 'lab'
  >('guide');

  // Guide (دليل المنهجية) internal tabs
  const [activeGuideTab, setActiveGuideTab] = useState<MethodologyLibraryTabId>(
    initialShowCompass ? 'action_verbs' : 'action_verbs',
  );
  const [bacStructureSubTab, setBacStructureSubTab] = useState<
    'official_guide' | 'gap_analysis'
  >('official_guide');
  const [actionVerbsSubTab, setActionVerbsSubTab] = useState<
    'silver_verbs' | 'before_after_30' | 'compass' | 'mastery_vault'
  >(initialShowCompass ? 'compass' : 'silver_verbs');
  const [showZeroImpasseAlert, setShowZeroImpasseAlert] = useState(false);

  // Practice (تمارين وتدريبات) single-panel mode selector
  const [practiceMode, setPracticeMode] = useState<PracticeSubModeId>('micro');

  // Workshop (ورشة المسوّدة) single-board mode selector
  const [workshopMode, setWorkshopMode] =
    useState<WorkshopSubModeId>('highlighter');

  const openTool = (nextTool: ManhadjiyaToolId) => {
    setActiveTool(nextTool);
    setShowScopeDrawer(false);
    onChangeStep?.(mapToolToManhadjiyaStep(nextTool));
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  };

  // Tool 1 (فكّك تعليمة): Phase-scoped BAC Consignes + Consigne Decomposer state
  const phaseConsignes = useMemo(
    () =>
      getManhadjiyaConsignesForPhase(activeScope.domainId, activeScope.chapterId),
    [activeScope.domainId, activeScope.chapterId],
  );
  const [instructionText, setInstructionText] = useState<string>(
    () => phaseConsignes[0]?.text ?? EXPLORE_PRINCIPLES[2].sampleConsigneAr,
  );
  const [docAlreadyExploited, setDocAlreadyExploited] = useState<boolean>(false);

  useEffect(() => {
    if (phaseConsignes.length > 0) {
      setInstructionText(phaseConsignes[0].text);
      setDocAlreadyExploited(false);
    }
  }, [phaseConsignes]);

  const decomposed = useMemo(
    () => decomposeBacInstruction(instructionText, { docAlreadyExploited }),
    [instructionText, docAlreadyExploited],
  );
  const decomposedFamily = FAMILY_STYLES[decomposed.detected_checklist.family];

  const consignePlateBundle = useMemo(
    () => getManhadjiyaConsignePlate(instructionText),
    [instructionText],
  );

  // Today's challenge
  const todayDay =
    ROADMAP_DAYS.find((d) => d.day === state.current_day) ?? ROADMAP_DAYS[0];

  // Tool 5 (قيّم إجابتك): 2-Layer Automated Grader & Official Indicator Self-Check Rubric
  const [presetIdx, setPresetIdx] = useState<number>(0);
  const currentPreset = LAB_EVALUATOR_PRESETS[presetIdx];
  const presetPlateBundle = useMemo(
    () => getManhadjiyaPresetPlate(currentPreset.id),
    [currentPreset.id],
  );
  const [answerDraft, setAnswerDraft] = useState<string>('');
  const [showModelAnswer, setShowModelAnswer] = useState<boolean>(false);
  const [decomposerPickedFamily, setDecomposerPickedFamily] = useState<
    keyof typeof FAMILY_STYLES | null
  >(null);
  const [graderCheckNonce, setGraderCheckNonce] = useState<number>(0);
  const [decomposedPresetIds, setDecomposedPresetIds] = useState<Record<string, boolean>>({});
  const [quickActionNoticeAr, setQuickActionNoticeAr] = useState<string | null>(null);
  const [showActionVerbHint, setShowActionVerbHint] = useState<boolean>(false);
  const [decomposeModeInEvaluate, setDecomposeModeInEvaluate] =
    useState<boolean>(false);
  const [decomposeSecondsLeft, setDecomposeSecondsLeft] = useState<number>(
    DECOMPOSER_IDEAL_SECONDS,
  );
  const [decomposeTimerPaused, setDecomposeTimerPaused] =
    useState<boolean>(false);
  const [decomposePauseReasonAr, setDecomposePauseReasonAr] = useState<
    string | null
  >(null);
  const [zeroModalMode, setZeroModalMode] = useState<ZeroIllusionModalMode | null>(null);
  const [zeroProgress, setZeroProgress] = useState(() => loadZeroIllusionProgress());
  const palierSummary = useMemo(() => computePalierSummary(zeroProgress), [zeroProgress]);
  const [checkedIndicators, setCheckedIndicators] = useState<
    Record<string, boolean>
  >({});

  const isDecomposeTimerActive =
    activeTool === 'decomposer' ||
    (activeTool === 'evaluate' && decomposeModeInEvaluate);

  const hasDecomposeTimeRemaining = decomposeSecondsLeft > 0;

  useEffect(() => {
    if (
      !isDecomposeTimerActive ||
      decomposeTimerPaused ||
      !hasDecomposeTimeRemaining
    ) {
      return;
    }
    const timerId = window.setInterval(() => {
      setDecomposeSecondsLeft((prev) => tickCountdown(prev, true));
    }, 1000);
    return () => window.clearInterval(timerId);
  }, [isDecomposeTimerActive, decomposeTimerPaused, hasDecomposeTimeRemaining]);

  useEffect(() => {
    if (activeTool === 'decomposer') {
      setDecomposeSecondsLeft(DECOMPOSER_IDEAL_SECONDS);
      setDecomposeTimerPaused(false);
      setDecomposePauseReasonAr(null);
      setDecomposerPickedFamily(null);
    }
  }, [activeTool, instructionText]);

  useEffect(() => {
    if (activeTool === 'decomposer' && decomposerPickedFamily) {
      setDecomposeTimerPaused(true);
      setDecomposePauseReasonAr(
        'أوقف كوتش سينا المؤقت لتقرأ التصحيح المنهجي — اضغط «استئناف» عند جاهزيتك.',
      );
    }
  }, [activeTool, decomposerPickedFamily]);

  useEffect(() => {
    if (activeTool !== 'evaluate' || !decomposeModeInEvaluate) return;
    if (showActionVerbHint) {
      setDecomposeTimerPaused(true);
      setDecomposePauseReasonAr(
        'أوقف كوتش سينا المؤقت لتراجع تلميح الفعل الإجرائي بهدوء — استأنف عند العودة للتحليل.',
      );
    } else {
      setDecomposeTimerPaused(false);
      setDecomposePauseReasonAr(null);
    }
  }, [activeTool, decomposeModeInEvaluate, showActionVerbHint]);

  const handleToggleCaptainTimer = () => {
    setDecomposeTimerPaused((prev) => {
      const nextPaused = !prev;
      setDecomposePauseReasonAr(
        nextPaused
          ? 'أوقف كوتش سينا المؤقت مؤقتاً لتفكّك التعليمة بهدوء — اضغط «استئناف» للمتابعة.'
          : null,
      );
      return nextPaused;
    });
  };

  const handleResetCaptainTimer = () => {
    setDecomposeSecondsLeft(DECOMPOSER_IDEAL_SECONDS);
    setDecomposeTimerPaused(false);
    setDecomposePauseReasonAr(null);
  };

  const handleToggleEvaluateDecomposeMode = () => {
    setDecomposeModeInEvaluate((prev) => {
      const next = !prev;
      if (next) {
        setDecomposeSecondsLeft(DECOMPOSER_IDEAL_SECONDS);
        setDecomposeTimerPaused(false);
        setDecomposePauseReasonAr(null);
      }
      return next;
    });
  };

  const hasDecomposedCurrentPreset = Boolean(decomposedPresetIds[currentPreset.id]);

  const proactiveNudge = useMemo(
    () =>
      detectProactiveManhadjiyaNudge({
        draftText: answerDraft,
        consigneTextAr: currentPreset.question_ar,
        hasDecomposedConsigne: hasDecomposedCurrentPreset,
        taskTypeId: currentPreset.checklist_id,
      }),
    [
      answerDraft,
      currentPreset.question_ar,
      currentPreset.checklist_id,
      hasDecomposedCurrentPreset,
    ],
  );

  const [activeGuidedStepId, setActiveGuidedStepId] =
    useState<MethodoBubbleActionId | null>(null);

  const actionVerbMethodoHint = useMemo(
    () => buildActionVerbMethodoHint(currentPreset.question_ar),
    [currentPreset.question_ar],
  );

  const activeGuidedStepHelp = useMemo(
    () =>
      activeGuidedStepId
        ? buildGuidedStepAssistance({
            actionId: activeGuidedStepId,
            consigneTextAr: currentPreset.question_ar,
            presetTitleAr: currentPreset.title_ar,
            expectedKeywordsAr: currentPreset.expected_entities.map(
              (entity) => entity.label_ar,
            ),
          })
        : null,
    [
      activeGuidedStepId,
      currentPreset.question_ar,
      currentPreset.title_ar,
      currentPreset.expected_entities,
    ],
  );

  const handleApplyCaptainQuickAction = (actionId: CaptainQuickActionId) => {
    const applied = applyCaptainQuickActionToDraft({
      currentDraft: answerDraft,
      actionId,
      consigneTextAr: currentPreset.question_ar,
    });
    setAnswerDraft(applied.nextDraft);
    setQuickActionNoticeAr(applied.appliedNoticeAr);
    setGraderCheckNonce(0);
    if (actionId === 'decompose_verb') {
      setDecomposedPresetIds((prev) => ({ ...prev, [currentPreset.id]: true }));
      if (!decomposeModeInEvaluate) {
        setDecomposeModeInEvaluate(true);
        setDecomposeSecondsLeft(DECOMPOSER_IDEAL_SECONDS);
        setDecomposeTimerPaused(false);
        setDecomposePauseReasonAr(null);
      }
    }
  };

  const handleSelectBubbleActionStep = (actionId: MethodoBubbleActionId) => {
    setActiveGuidedStepId((prev) => (prev === actionId ? null : actionId));
    if (actionId === 'decompose_instructions' && !decomposeModeInEvaluate) {
      setDecomposeModeInEvaluate(true);
      setDecomposeSecondsLeft(DECOMPOSER_IDEAL_SECONDS);
      setDecomposeTimerPaused(false);
      setDecomposePauseReasonAr(null);
    }
  };

  const captainBubbleActionBarNode = (
    <ManhadjiyaCaptainActionBar
      recommendedActionId={proactiveNudge.recommendedBubbleActionId}
      activeStepHelp={activeGuidedStepHelp}
      onSelectStep={handleSelectBubbleActionStep}
      onCloseStepHelp={() => setActiveGuidedStepId(null)}
      onApplyStepScaffold={handleApplyCaptainQuickAction}
      showReviewActionVerbBtn={Boolean(proactiveNudge.showReviewActionVerbBtn)}
      onToggleActionVerbHint={() => setShowActionVerbHint((prev) => !prev)}
      showTimerControl={decomposeModeInEvaluate}
      isTimerPaused={decomposeTimerPaused}
      onToggleTimer={handleToggleCaptainTimer}
    />
  );
  const [methodologyDraft, setMethodologyDraft] =
    useState<MethodologyDraftState>(() => loadMethodologyDraft());

  const handleChangeMethodologyDraft = (next: MethodologyDraftState) => {
    setMethodologyDraft(next);
    saveMethodologyDraft(next);
  };

  const handleManhadjiyaDrop = (
    keyword: DraggableKeywordItem,
    droppableId: string,
  ) => {
    const bucket = resolveDraftBucketFromDroppableId(droppableId);
    if (bucket) {
      setMethodologyDraft((prev) => {
        const updated = appendKeywordToDraftBucket(prev, bucket, keyword.text);
        saveMethodologyDraft(updated);
        return updated;
      });
      return;
    }

    if (droppableId === DRAFT_CONCLUSION_DROPPABLE_ID) {
      setMethodologyDraft((prev) => {
        const updated = addConclusionPoint(prev, keyword.text);
        saveMethodologyDraft(updated);
        return updated;
      });
      return;
    }

    if (droppableId === 'manhadjiya-eval-textarea') {
      setAnswerDraft((prev) => insertDroppedKeywordIntoDraft(prev, keyword));
    }
  };

  const [evalRecordedFeedback, setEvalRecordedFeedback] = useState<
    string | null
  >(null);

  const evaluation = useMemo(
    () =>
      evaluateTwoLayerAnswer(
        answerDraft,
        currentPreset.checklist_id,
        currentPreset.expected_entities,
      ),
    [answerDraft, currentPreset],
  );

  const redPen = useMemo(
    () =>
      evaluateProductionRedPen(
        answerDraft,
        currentPreset.expected_entities.map((entity) => entity.label_ar),
        evaluation.methodology_score_10,
        evaluation.science_score_10,
      ),
    [answerDraft, currentPreset.expected_entities, evaluation.methodology_score_10, evaluation.science_score_10],
  );

  const handleRecordEvaluationSession = () => {
    const scores = computeEvaluationDecompositionScores(
      evaluation,
      currentPreset.checklist_id,
      methodologyDraft,
    );
    onRecordDecompositionSession?.({
      labelAr: `تقييم · ${currentPreset.title_ar}`,
      source: 'grader',
      checklistId: currentPreset.checklist_id,
      actionVerbAr: scores.actionVerbAr,
      verbAnalysis: scores.verbAnalysis,
      dataExtraction: scores.dataExtraction,
      synthesisLinking: scores.synthesisLinking,
      hadVerbError: scores.hadVerbError,
      trapCode: evaluation.traps_detected[0] ?? undefined,
    });
    setGraderCheckNonce((n) => n + 1);
    setEvalRecordedFeedback(
      `تم تسجيل الجلسة في منحنى التفكيك: الأفعال ${scores.verbAnalysis}% · المعطيات ${scores.dataExtraction}% · الربط ${scores.synthesisLinking}%`,
    );
  };

  // PATCH beta-rc2 Lot 4 — Cohérence Jour 1 avec TakadoumiView : sur un profil
  // vierge (aucune session), les scores d'amorçage (25–30 %) ne sont PAS des
  // mesures — l'état non mesuré s'affiche « لم تُقَس بعد », jamais un % fictif.
  const hasSession = hasRecordedSession(state);
  const radarAvg = hasSession ? computeRadarAverageScore(state.radar_scores) : 0;
  const weakestChecklist = useMemo(() => {
    return CHECKLISTS.reduce((weakest, chk) => {
      const score = state.radar_scores[chk.id] ?? 0;
      const weakestScore = state.radar_scores[weakest.id] ?? 0;
      return score < weakestScore ? chk : weakest;
    }, CHECKLISTS[0]);
  }, [state.radar_scores]);

  // Reset decomposer reflex check whenever the consigne changes
  useEffect(() => {
    setDecomposerPickedFamily(null);
  }, [instructionText]);

  // Publish live Manhadjiya context to the Capitaine Coach engine so every
  // methodology question opens with tailored, student-specific BAC SVT advice.
  useEffect(() => {
    const weakest = findWeakestRadarSkill(state.radar_scores);
    const firstFailedStep = evaluation.step_results.find((st) => !st.passed);
    let lastVerdict: ManhadjiyaVerdictKind = 'neutral';
    let lastMistakeSummaryAr: string | undefined;

    if (activeTool === 'decomposer' && decomposerPickedFamily) {
      const isRight = decomposerPickedFamily === decomposed.detected_checklist.family;
      lastVerdict = isRight ? 'correct' : 'wrong';
      if (!isRight) {
        lastMistakeSummaryAr = `اخترتَ «${FAMILY_STYLES[decomposerPickedFamily].labelAr}» بينما المطلوب هو «${decomposedFamily.labelAr}» (${decomposed.detected_checklist.title_ar}).`;
      }
    } else if (activeTool === 'evaluate' && answerDraft.trim().length > 0) {
      const writtenFlaw = detectWrittenMethodologyFlaw({
        answerText: answerDraft,
        consigneTextAr: currentPreset.question_ar,
        taskTypeId: currentPreset.checklist_id,
      });
      const isRight =
        !writtenFlaw &&
        evaluation.methodology_score_10 >= 7 &&
        evaluation.science_score_10 >= 7;
      lastVerdict = isRight
        ? 'correct'
        : evaluation.methodology_score_10 >= 5 && !writtenFlaw
          ? 'partial'
          : 'wrong';
      if (writtenFlaw) {
        lastMistakeSummaryAr = writtenFlaw.alertAr;
      } else if (firstFailedStep) {
        lastMistakeSummaryAr = `${firstFailedStep.label_ar}: ${firstFailedStep.reason_ar}`;
      }
    }

    publishManhadjiyaCaptainContext({
      activeTool,
      exerciseTitleAr: currentPreset.title_ar,
      consigneTextAr:
        activeTool === 'evaluate'
          ? currentPreset.question_ar
          : instructionText.trim(),
      detectedVerbAr: decomposed.detected_verbs[0]?.verb_ar,
      detectedChecklistId: decomposed.detected_checklist.id,
      weakestSkillId: weakest?.id ?? weakestChecklist.id,
      weakestSkillLabelAr: weakest?.labelAr ?? weakestChecklist.title_ar,
      weakestSkillScorePct: hasSession
        ? (weakest?.scorePct ?? (state.radar_scores[weakestChecklist.id] ?? 0))
        : undefined,
      lastVerdict,
      lastScoreLabelAr:
        activeTool === 'evaluate'
          ? `${redPen.estimatedOnFive}/5 (تقدير تدريبي مستوحى من ONEC) · منهجية ${evaluation.methodology_score_10}/10`
          : undefined,
      missingKeywords: activeTool === 'evaluate' ? redPen.missingKeywords : [],
      foundKeywords: activeTool === 'evaluate' ? redPen.foundKeywords : [],
      lastMistakeSummaryAr,
    });
  }, [
    activeTool,
    answerDraft,
    currentPreset.checklist_id,
    currentPreset.question_ar,
    currentPreset.title_ar,
    decomposed.detected_checklist.family,
    decomposed.detected_checklist.id,
    decomposed.detected_checklist.title_ar,
    decomposed.detected_verbs,
    decomposedFamily.labelAr,
    decomposerPickedFamily,
    evaluation.methodology_score_10,
    evaluation.science_score_10,
    evaluation.step_results,
    instructionText,
    redPen.estimatedOnFive,
    redPen.foundKeywords,
    redPen.missingKeywords,
    state.radar_scores,
    weakestChecklist.id,
    weakestChecklist.title_ar,
  ]);

  const draftItemCount =
    methodologyDraft.verb.length +
    methodologyDraft.data.length +
    methodologyDraft.subject.length +
    methodologyDraft.constraint.length +
    methodologyDraft.conclusions.length;

  const liveExerciseTimelineSnapshot = useMemo(
    () =>
      computeMethodoProgressTimeline({
        answerText: answerDraft,
        hasDecomposed:
          activeTool === 'decomposer'
            ? Boolean(decomposerPickedFamily) || instructionText.trim().length >= 12
            : decomposeModeInEvaluate ||
              Boolean(decomposerPickedFamily) ||
              methodologyDraft.verb.length > 0,
        preferredFocusStage: activeTool === 'decomposer' ? 'decompose' : undefined,
      }),
    [
      activeTool,
      answerDraft,
      decomposeModeInEvaluate,
      decomposerPickedFamily,
      instructionText,
      methodologyDraft.verb.length,
    ],
  );

  const handleSelectTimelineStage = (stageId: MethodoTimelineStageId) => {
    if (activeTool === 'hub') {
      if (stageId === 'decompose') {
        openTool('decomposer');
      } else {
        openTool('evaluate');
      }
      return;
    }
    if (activeTool === 'evaluate' && stageId === 'decompose') {
      setDecomposeModeInEvaluate(true);
    } else if (activeTool === 'decomposer' && stageId !== 'decompose') {
      openTool('evaluate');
    }
  };

  const showScopeToggle =
    activeTool === 'hub' ||
    activeTool === 'decomposer' ||
    activeTool === 'guide' ||
    activeTool === 'practice';

  return (
    <div className="min-w-0 max-w-full space-y-3 overflow-x-clip" data-testid="manhadjiya-3step-view">
      {/* ====================================================================
       * SHARED TOP BAR: Hub header OR Back-to-Hub bar when inside a tool
       * ================================================================== */}
      {activeTool === 'hub' ? (
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h1 className="text-base font-extrabold text-stone-950 sm:text-lg dark:text-white">
              المنهجية
            </h1>
            <p className="hidden text-xs font-medium text-stone-500 sm:block dark:text-slate-400">
              أداة واحدة في كل مرة · بدون تشتيت ولا تمرير طويل
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              data-testid="manhadjiya-open-advanced-resources"
              onClick={() => setShowAdvancedResources(true)}
              className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs font-extrabold text-stone-600 transition-colors hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              مصادر متقدمة
            </button>
            <button
              type="button"
              data-testid="manhadjiya-toggle-scope-btn"
              aria-expanded={showScopeDrawer}
              onClick={() => setShowScopeDrawer((v) => !v)}
              className="inline-flex min-h-[34px] max-w-[68%] cursor-pointer items-center justify-between gap-1.5 whitespace-nowrap rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs font-extrabold text-stone-700 transition-colors hover:bg-stone-100 sm:max-w-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <span className="truncate sm:max-w-[260px]">
                {getScopeBadgeLabelAr(activeScope)}
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 shrink-0 transition-transform ${showScopeDrawer ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>
          </div>
        </div>
      ) : (
        <div
          data-testid="manhadjiya-tool-topbar"
          className="flex items-center justify-between gap-2 rounded-xl border border-stone-200 bg-white px-2.5 py-2 sm:px-3 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              data-testid="manhadjiya-back-to-hub-btn"
              onClick={() => openTool('hub')}
              className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs font-extrabold text-stone-800 transition-colors hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>المنهجية</span>
            </button>
            <h1 className="truncate text-xs font-extrabold text-stone-950 sm:text-base dark:text-white">
              {TOOL_TITLES_AR[activeTool]}
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              data-testid="manhadjiya-open-advanced-resources"
              onClick={() => setShowAdvancedResources(true)}
              title="مصادر متقدمة"
              className="inline-flex min-h-[32px] shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border border-stone-200 bg-stone-50 px-2 py-1 text-xs font-extrabold text-stone-600 transition-colors hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              <Library className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">مصادر متقدمة</span>
            </button>

            {showScopeToggle && (
              <button
                type="button"
                data-testid="manhadjiya-toggle-scope-btn"
                aria-expanded={showScopeDrawer}
                title={getScopeBadgeLabelAr(activeScope)}
                onClick={() => setShowScopeDrawer((v) => !v)}
                className="inline-flex min-h-[32px] shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border border-stone-200 bg-stone-50 px-2 py-1 text-xs font-extrabold text-stone-700 transition-colors hover:bg-stone-100 sm:px-2.5 sm:text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <span className="max-w-[96px] truncate sm:max-w-[220px]">
                  {getScopeBadgeLabelAr(activeScope)}
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 shrink-0 transition-transform ${showScopeDrawer ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Optional Collapsible Scope Selector (hidden by default) */}
      {showScopeDrawer && (
        <div data-testid="manhadjiya-scope-drawer">
          <ProgramPhaseSelector
            scope={activeScope}
            onChangeScope={(next) => {
              handleScopeChange(next);
              setShowScopeDrawer(false);
            }}
            allowedDomains={allowedDomains}
            allowedChapterIds={
              levelId ? getAllowedChaptersForLevel(levelId) : undefined
            }
            completedLessons={curriculumProgress?.completed_lessons}
            subscriptionState={subscriptionState}
            onRequestUnlockChapter={onRequestUnlockChapter}
            context="manhadjiya"
            variant="compact"
            testIdPrefix="manhadjiya-phase"
          />
        </div>
      )}

      {/* ====================================================================
       * SCREEN 0: CALM 1-SCREEN HUB (Slim 100-Day Bar + 4 Core Cards + Secondary Strip)
       * ================================================================== */}
      {activeTool === 'hub' && (
        <section
          data-testid="manhadjiya-hub"
          aria-label="قائمة أدوات المنهجية"
          className="space-y-3"
        >
          {/* THE ONE PRIMARY LOOP: 8 skills × 3 steps (Règle 1 min → Exercice → Auto-évaluation) */}
          <ManhadjiyaCoreLoop />

          <details
            data-testid="manhadjiya-hub-more-tools"
            className="rounded-2xl border border-stone-200 bg-white/70 p-3 dark:border-slate-800 dark:bg-slate-900/60"
          >
            <summary className="cursor-pointer list-none text-xs font-extrabold text-stone-700 dark:text-slate-200">
              أدوات إضافية (اختيارية)
            </summary>
            <div className="mt-3 space-y-3">
          {/* Slim 100-Day Plan Progress Bar + Today's Action */}
          <div
            data-night-owl-card="true"
            className="rounded-2xl border border-teal-700/20 bg-white p-3.5 shadow-2xs sm:p-4 dark:border-teal-500/30 dark:bg-slate-900"
          >
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-extrabold text-teal-800 dark:text-teal-300">
                  <Target className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    خطة 100 يوم · اليوم {todayDay.day}/{TOTAL_BAC_DAYS}
                  </span>
                  <span aria-hidden="true" className="opacity-40">
                    ·
                  </span>
                  <span className="tabular-nums">رادارك: {radarAvg}%</span>
                </div>
                <h2 className="truncate text-sm font-extrabold text-stone-950 sm:text-base dark:text-white">
                  {todayDay.title_ar}
                </h2>
                <div className="flex items-center gap-2">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-stone-200 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-teal-600 transition-all dark:bg-teal-400"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.max(4, Math.round((state.completed_days.length / TOTAL_BAC_DAYS) * 100)),
                        )}%`,
                      }}
                    />
                  </div>
                  <span className="text-xs font-bold text-stone-500 tabular-nums dark:text-slate-400">
                    {state.completed_days.length}/{TOTAL_BAC_DAYS}
                  </span>
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="apply-start-today-btn"
                  onClick={() => onStartDay(todayDay)}
                  className="inline-flex min-h-[42px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 sm:flex-none sm:text-sm dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
                >
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                  <span>ابدأ تحدّي اليوم</span>
                </button>
                <button
                  type="button"
                  data-testid="manhadjiya-hub-roadmap-link"
                  onClick={() => openTool('roadmap')}
                  className="inline-flex min-h-[42px] cursor-pointer items-center justify-center rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2 text-xs font-extrabold text-stone-700 transition-colors hover:border-teal-500/60 hover:text-teal-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-teal-400/60 dark:hover:text-teal-300"
                >
                  خطة 100 يوم
                </button>
              </div>
            </div>
          </div>

          {/* 4 Core Methodology Pillars (2x2 clean grid, zero clutter) */}
          <div
            data-testid="manhadjiya-hub-grid"
            className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3"
          >
            {MANHADJIYA_HUB_CARDS.map((card) => {
              const Icon = HUB_CARD_ICONS[card.id];
              const accent = HUB_CARD_ACCENTS[card.accent];
              return (
                <button
                  key={card.id}
                  type="button"
                  data-testid={`manhadjiya-hub-card-${card.id}`}
                  onClick={() => openTool(card.id)}
                  className={`group flex min-h-[124px] cursor-pointer flex-col justify-between rounded-2xl border border-stone-200 bg-white p-4 text-right shadow-2xs transition-all hover:shadow-sm active:scale-[0.99] dark:border-slate-800 dark:bg-slate-900 ${accent.hoverBorder}`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${accent.iconBox}`}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className={`text-xs font-extrabold ${accent.badge}`}>
                      {card.badgeAr}
                    </span>
                  </div>

                  <div className="pt-3">
                    <span className="block text-sm font-extrabold text-stone-950 sm:text-base dark:text-white">
                      {card.titleAr}
                    </span>
                    <span className="mt-1 line-clamp-2 block text-xs leading-relaxed text-stone-500 dark:text-slate-400">
                      {card.subtitleAr}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Compact Secondary Shortcuts Strip (All deep tools remain 1 tap away) */}
          <div
            data-testid="manhadjiya-secondary-strip"
            className="rounded-2xl border border-stone-200/90 bg-stone-50/75 p-3 dark:border-slate-800 dark:bg-slate-900/60"
          >
            <p className="mb-2 text-xs font-extrabold text-stone-500 dark:text-slate-400">
              أدوات ومراجع سريعة
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="manhadjiya-secondary-practice"
                onClick={() => openTool('practice')}
                className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-extrabold text-stone-800 transition-colors hover:border-teal-500/60 hover:text-teal-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-teal-400/60 dark:hover:text-teal-300"
              >
                <Play className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                <span>تمارين وتدريبات</span>
              </button>

              <button
                type="button"
                data-testid="manhadjiya-secondary-timed-sim"
                onClick={() => openTool('timed_sim')}
                className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-extrabold text-stone-800 transition-colors hover:border-rose-500/60 hover:text-rose-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-rose-400/60 dark:hover:text-rose-300"
              >
                <Clock className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" aria-hidden="true" />
                <span>محاكاة الباك (4سا30)</span>
              </button>

              <button
                type="button"
                data-testid="manhadjiya-secondary-workshop"
                onClick={() => {
                  setWorkshopMode('scientific_text');
                  openTool('workshop');
                }}
                className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-extrabold text-stone-800 transition-colors hover:border-violet-500/60 hover:text-violet-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-violet-400/60 dark:hover:text-violet-300"
              >
                <Layers className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" aria-hidden="true" />
                <span>ورشة المسوّدة والنص العلمي</span>
              </button>

              <button
                type="button"
                data-testid="palier1-verb-duels-btn"
                onClick={() => setZeroModalMode('verb_duels')}
                className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-extrabold text-stone-800 transition-colors hover:border-amber-500/60 hover:text-amber-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-amber-400/60 dark:hover:text-amber-300"
              >
                <Swords className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                <span>مبارزات الأفعال ({palierSummary.completedCount}/4)</span>
              </button>

              <button
                type="button"
                data-testid="palier3-chameleon-btn"
                onClick={() => setZeroModalMode('chameleon')}
                className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-extrabold text-stone-800 transition-colors hover:border-emerald-500/60 hover:text-emerald-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-emerald-400/60 dark:hover:text-emerald-300"
              >
                <FlaskConical className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                <span>وضعيات كاميليون</span>
              </button>

              <button
                type="button"
                data-testid="manhadjiya-open-before-after-30-btn"
                onClick={() => {
                  setActiveGuideTab('action_verbs');
                  setActionVerbsSubTab('before_after_30');
                  openTool('guide');
                }}
                className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/75 px-3 py-1.5 text-xs font-extrabold text-emerald-900 transition-colors hover:bg-emerald-100/80 dark:border-emerald-500/35 dark:bg-emerald-950/35 dark:text-emerald-200 dark:hover:bg-emerald-950/60"
              >
                <BookMarked className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-300" aria-hidden="true" />
                <span>30 بطاقة قبل/بعد (ONEC)</span>
              </button>

              {onOpenJourJSimulator && (
                <button
                  type="button"
                  data-testid="manhadjiya-open-jourj-btn"
                  onClick={onOpenJourJSimulator}
                  className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50/75 px-3 py-1.5 text-xs font-extrabold text-amber-950 transition-colors hover:bg-amber-100/80 dark:border-amber-500/35 dark:bg-amber-950/35 dark:text-amber-200 dark:hover:bg-amber-950/60"
                >
                  <Scale className="h-3.5 w-3.5 text-amber-700 dark:text-amber-300" aria-hidden="true" />
                  <span>محاكي يوم الباك (الموضوع 1 مقابل 2)</span>
                </button>
              )}

              {onOpenLessons && (
                <button
                  type="button"
                  data-testid="manhadjiya-open-lessons-btn"
                  onClick={onOpenLessons}
                  className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50/70 px-3 py-1.5 text-xs font-extrabold text-teal-900 transition-colors hover:bg-teal-100/80 dark:border-teal-500/35 dark:bg-teal-950/35 dark:text-teal-200 dark:hover:bg-teal-950/60"
                >
                  <BookOpen className="h-3.5 w-3.5 text-teal-700 dark:text-teal-300" aria-hidden="true" />
                  <span>ملخصات ولوحات الدروس</span>
                </button>
              )}
            </div>
          </div>
            </div>
          </details>
        </section>
      )}

      {/* ====================================================================
       * TOOL 1: فكّك تعليمة (Clean Decomposer — NO duplicate text box!)
       * ================================================================== */}
      {activeTool === 'decomposer' && (
        <section
          data-testid="manhadjiya-tool-decomposer"
          aria-label="فكّك تعليمة الباك"
          className="min-w-0 max-w-full overflow-hidden rounded-2xl border border-stone-200 bg-white p-3.5 sm:p-4 dark:border-slate-800 dark:bg-slate-900"
        >
          <p className="mb-3 text-xs font-medium text-stone-500 dark:text-slate-400">
            الصق أي تعليمة من موضوع الباك أو اختر مثالاً لتحصل فوراً على خطوات التنقيط المستوحاة من معايير البكالوريا (ONEC).
          </p>

          <div className="mb-3 space-y-2.5">
            <MethodoProgressTimeline
              snapshot={liveExerciseTimelineSnapshot}
              onSelectStage={handleSelectTimelineStage}
              compact
              testId="manhadjiya-decomposer-progress-timeline"
            />
            <DecomposerCountdownBar
              testId="decomposer-countdown-timer"
              remainingSeconds={decomposeSecondsLeft}
              isPaused={decomposeTimerPaused}
              pauseReasonAr={decomposePauseReasonAr}
              onTogglePause={handleToggleCaptainTimer}
              onReset={handleResetCaptainTimer}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Input Column (Single clean textarea, zero duplicate highlight box) */}
            <div className="min-w-0 space-y-2.5 lg:col-span-5">
              <div
                className="flex flex-wrap gap-1.5"
                data-testid="manhadjiya-phase-consignes"
              >
                {phaseConsignes.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setInstructionText(preset.text)}
                    className={`cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors ${
                      instructionText === preset.text
                        ? 'border-teal-700 bg-teal-50 text-teal-900 dark:border-teal-400 dark:bg-teal-950/50 dark:text-teal-200'
                        : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div>
                <label
                  htmlFor="consigne-input"
                  className="mb-1 block text-xs font-extrabold text-stone-700 dark:text-slate-300"
                >
                  نص التعليمة:
                </label>
                <textarea
                  id="consigne-input"
                  rows={3}
                  spellCheck={false}
                  value={instructionText}
                  onChange={(e) => setInstructionText(e.target.value)}
                  placeholder="مثال: باستغلال الوثيقة 2، اشرح آلية تأثير الدواء وصادق على الفرضية..."
                  className="w-full rounded-xl border border-stone-300 bg-stone-50 p-3 text-sm leading-relaxed text-stone-900 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:border-teal-400 dark:focus:bg-slate-900"
                />
              </div>

              <CompactPlateStrip
                plate={consignePlateBundle.plate}
                extraPlates={consignePlateBundle.extraPlates}
                labelAr="الوثيقة العلمية المرافقة للتعليمة"
                compact
                testId="manhadjiya-understand-plate"
              />

              <p className="rounded-xl border border-stone-200/80 bg-stone-50 px-3 py-2 text-xs leading-relaxed text-stone-700 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
                <strong className="text-teal-800 dark:text-teal-300">
                  سرّ كوتش سينا:{' '}
                </strong>
                {decomposed.darija_secret}
              </p>
            </div>

            {/* Instant Decoded Steps Column */}
            <div className="min-w-0 space-y-2.5 rounded-xl border border-stone-200 bg-stone-50/70 p-3.5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-800/40">
              {/* Instant Right/Wrong Captain Reflex Check inside Decomposer */}
              <div
                data-testid="decomposer-captain-reflex-check"
                className="space-y-2 rounded-xl border border-teal-200/80 bg-white p-3 dark:border-teal-500/30 dark:bg-slate-900"
              >
                <p className="text-xs font-black text-stone-900 dark:text-white">
                  🎯 اختبر ردّ فعلك قبل قراءة الحل: ما نوع المهمة المطلوبة في هذه التعليمة؟
                </p>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                  {(Object.keys(FAMILY_STYLES) as Array<keyof typeof FAMILY_STYLES>).map(
                    (famKey) => {
                      const fam = FAMILY_STYLES[famKey];
                      const isPicked = decomposerPickedFamily === famKey;
                      const isRight = famKey === decomposed.detected_checklist.family;
                      const btnTone = !decomposerPickedFamily
                        ? 'border-stone-200 bg-stone-50 text-stone-800 hover:border-teal-500 hover:bg-teal-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
                        : isRight
                          ? 'border-emerald-500 bg-emerald-50 text-emerald-950 dark:border-emerald-400 dark:bg-emerald-950/50 dark:text-emerald-100'
                          : isPicked
                            ? 'border-rose-500 bg-rose-50 text-rose-950 dark:border-rose-400 dark:bg-rose-950/50 dark:text-rose-100'
                            : 'border-stone-200 bg-stone-50/70 text-stone-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-500';
                      return (
                        <button
                          key={famKey}
                          type="button"
                          data-testid={`decomposer-reflex-opt-${famKey}`}
                          onClick={() => setDecomposerPickedFamily(famKey)}
                          className={`flex min-h-[38px] cursor-pointer items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-extrabold transition-all ${btnTone}`}
                        >
                          {decomposerPickedFamily && isRight && (
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                          )}
                          {decomposerPickedFamily && isPicked && !isRight && (
                            <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-600" aria-hidden="true" />
                          )}
                          <span>{fam.labelAr}</span>
                        </button>
                      );
                    },
                  )}
                </div>

                {decomposerPickedFamily && (() => {
                  const isCorrect =
                    decomposerPickedFamily === decomposed.detected_checklist.family;
                  const reaction = analyzeManhadjiyaStudentResponse({
                    kind: 'qcm',
                    exerciseTitleAr: decomposed.detected_checklist.title_ar,
                    chosenLabelAr: FAMILY_STYLES[decomposerPickedFamily].labelAr,
                    expectedLabelAr: decomposedFamily.labelAr,
                    isCorrect,
                    methodologyTipAr: decomposed.darija_secret,
                    officialRuleAr: `المطلوب في المنهجية العلمية: «${decomposedFamily.labelAr}» (${decomposed.detected_checklist.title_ar})`,
                    origine: 'manhadjiya-decomposer-check',
                  });
                  return (
                    <CapitaineKunz
                      floating={false}
                      testId="manhadjiya-decomposer-captain-reaction"
                      event={isCorrect ? 'complete' : 'error'}
                      isTrap={!isCorrect}
                      label={reaction.labelAr}
                      message={reaction.messageAr}
                      officialRule={reaction.officialRuleAr}
                      trapCode={reaction.trapCode}
                      quickActions={[
                        {
                          id: 'toggle_timer',
                          labelAr: decomposeTimerPaused
                            ? 'استئناف المؤقت ▶'
                            : 'إيقاف المؤقت ⏸',
                          highlighted: decomposeTimerPaused,
                          onClick: handleToggleCaptainTimer,
                        },
                        {
                          id: 'reset_timer',
                          labelAr: 'إعادة 00:45 ↺',
                          onClick: handleResetCaptainTimer,
                        },
                      ]}
                      action={
                        <BoutonMorchid
                          origine={reaction.askOrigine}
                          label="اشرح لي يا كوتش سينا"
                          question={reaction.askQuestionAr}
                        />
                      }
                    />
                  );
                })()}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-extrabold text-stone-950 dark:text-white">
                  {decomposedFamily.labelAr} ·{' '}
                  {decomposed.detected_checklist.title_ar}
                </span>
                <span
                  data-testid="decomposer-task-status"
                  className="rounded-md bg-white px-2 py-0.5 font-extrabold text-teal-800 dark:bg-slate-900 dark:text-teal-300"
                >
                  {decomposed.task_status_label_ar}
                </span>
              </div>

              {decomposed.detected_verbs.length > 0 && (
                <div
                  data-testid="decomposer-dual-verbs"
                  className="flex flex-wrap items-center gap-1.5"
                >
                  {decomposed.detected_verbs.map((clause, idx) => (
                    <span
                      key={`${clause.verb_id}-${idx}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-white px-2 py-0.5 text-xs font-extrabold text-stone-800 dark:border-teal-500/35 dark:bg-slate-900 dark:text-slate-200"
                    >
                      {decomposed.is_dual_consigne && (
                        <span className="text-teal-700 dark:text-teal-400">
                          الشق {idx + 1}:
                        </span>
                      )}
                      <span>{clause.verb_ar}</span>
                      <span className="text-xs font-bold text-stone-500 dark:text-slate-400">
                        ({clause.category_ar})
                      </span>
                    </span>
                  ))}
                </div>
              )}

              {decomposed.is_context_dependent && (
                <div
                  data-testid="decomposer-doc-exploited-toggle"
                  className="space-y-1.5 rounded-lg border border-amber-300/80 bg-amber-50/75 p-2.5 dark:border-amber-500/35 dark:bg-amber-950/25"
                >
                  <p className="text-xs font-extrabold text-amber-950 dark:text-amber-200">
                    فعل متلوّن حسب السياق: هل سَبق استغلال الوثيقة في تعليمة سابقة؟
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      data-testid="decomposer-doc-new-btn"
                      onClick={() => setDocAlreadyExploited(false)}
                      className={`cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-extrabold transition-colors ${
                        !docAlreadyExploited
                          ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                          : 'border-amber-300 bg-white text-stone-700 hover:bg-amber-100/60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                      }`}
                    >
                      لا — وثيقة جديدة (مهمة مركّبة)
                    </button>
                    <button
                      type="button"
                      data-testid="decomposer-doc-exploited-btn"
                      onClick={() => setDocAlreadyExploited(true)}
                      className={`cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-extrabold transition-colors ${
                        docAlreadyExploited
                          ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                          : 'border-amber-300 bg-white text-stone-700 hover:bg-amber-100/60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                      }`}
                    >
                      نعم — سَبق استغلالها (مهمة بسيطة)
                    </button>
                  </div>
                </div>
              )}

              {decomposed.non_repetition_note_ar && (
                <p
                  data-testid="decomposer-non-repetition-note"
                  className="rounded-lg border border-teal-200 bg-teal-50/70 px-2.5 py-1.5 text-xs font-bold leading-relaxed text-teal-900 dark:border-teal-500/35 dark:bg-teal-950/35 dark:text-teal-200"
                >
                  {decomposed.non_repetition_note_ar}
                </p>
              )}

              <ol className="space-y-1.5">
                {decomposed.steps_to_execute.map((line, idx) => (
                  <li
                    key={idx}
                    className="rounded-lg bg-white px-3 py-2 text-xs font-semibold leading-relaxed text-stone-800 sm:text-sm dark:bg-slate-900 dark:text-slate-100"
                  >
                    {line}
                  </li>
                ))}
              </ol>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <BoutonMorchid
                  origine="manhadjiya-understand"
                  label="اسأل كوتش سينا عن هذه التعليمة"
                  question={`كيف أطبق منهجية «${decomposed.detected_checklist.title_ar}» على هذه التعليمة: ${instructionText.trim()}`}
                />
                <button
                  type="button"
                  onClick={() => openTool('practice')}
                  className="cursor-pointer text-xs font-extrabold text-teal-700 hover:underline dark:text-teal-400"
                >
                  انتقل للتمارين التطبيقية ←
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ====================================================================
       * TOOL 2: دليل المنهجية (3 Clean Pillars: أفعال · هيكلة · تقنيات)
       * ================================================================== */}
      {activeTool === 'guide' && (
        <section
          data-testid="manhadjiya-tool-guide"
          aria-label="دليل المنهجية الشامل"
          className="space-y-3 rounded-2xl border border-stone-200 bg-white p-3.5 sm:p-4 dark:border-slate-800 dark:bg-slate-900"
        >
          {/* Passe 2 (Concept 3) — barre de lecture : أ- / أ+ (44 px, persistant) */}
          {fontScaleLevel && onStepFontScale && (
            <div className="flex min-h-[44px] flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-stone-600 dark:text-slate-300">
                حجم الخط في القراءة
              </span>
              <FontSizeStepper
                fontScaleLevel={fontScaleLevel}
                onStepFontScale={onStepFontScale}
                contextLabelAr="في شريط قراءة المنهجية"
              />
            </div>
          )}

          {/* 3 Clean Primary Pillar Tabs */}
          <div
            role="tablist"
            aria-label="أقسام دليل المنهجية"
            className="grid grid-cols-1 gap-1.5 sm:grid-cols-3"
          >
            {METHODOLOGY_LIBRARY_TABS.map((tab) => {
              const isSelected = activeGuideTab === tab.id;
              const Icon =
                tab.id === 'bac_structure'
                  ? Scale
                  : tab.id === 'action_verbs'
                    ? BookMarked
                    : FlaskConical;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  data-testid={`library-tab-${tab.id}`}
                  onClick={() => setActiveGuideTab(tab.id)}
                  className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-right transition-colors ${
                    isSelected
                      ? 'border-teal-700 bg-teal-700 text-white shadow-2xs dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                      : 'border-stone-200 bg-stone-50/80 text-stone-900 hover:border-teal-400 hover:bg-white dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isSelected
                        ? 'text-white dark:text-slate-950'
                        : 'text-teal-600 dark:text-teal-400'
                    }`}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <span className="block truncate text-xs font-extrabold sm:text-sm">
                      {tab.titleAr}
                    </span>
                    <span
                      className={`block truncate text-xs ${
                        isSelected
                          ? 'text-teal-50/90 dark:text-slate-900/80'
                          : 'text-stone-500 dark:text-slate-400'
                      }`}
                    >
                      {tab.subtitleAr}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {activeGuideTab === 'bac_structure' && (
            <div className="space-y-3" data-testid="library-tab-view-bac_structure">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 bg-stone-50 p-1.5 dark:border-slate-800 dark:bg-slate-950/60">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="toggle-official-guide-btn"
                    onClick={() => setBacStructureSubTab('official_guide')}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold transition-colors ${
                      bacStructureSubTab === 'official_guide'
                        ? 'bg-teal-700 text-white dark:bg-teal-500 dark:text-slate-950'
                        : 'text-stone-700 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Scale className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>هيكلة التمارين (5/7/8 ن)</span>
                  </button>
                  <button
                    type="button"
                    data-testid="toggle-gap-analysis-btn"
                    onClick={() => setBacStructureSubTab('gap_analysis')}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold transition-colors ${
                      bacStructureSubTab === 'gap_analysis'
                        ? 'bg-teal-700 text-white dark:bg-teal-500 dark:text-slate-950'
                        : 'text-stone-700 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Target className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>تشخيص الثغرات</span>
                  </button>
                </div>

                {/* Compact Collapsible Zero-Impasse Alert */}
                <button
                  type="button"
                  aria-expanded={showZeroImpasseAlert}
                  onClick={() => setShowZeroImpasseAlert((v) => !v)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-amber-300/80 bg-amber-50 px-2.5 py-1 text-xs font-extrabold text-amber-900 dark:border-amber-500/40 dark:bg-amber-950/40 dark:text-amber-200"
                >
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>تنبيه: صفر مقترحات</span>
                  <ChevronDown
                    className={`h-3 w-3 transition-transform ${showZeroImpasseAlert ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </button>
              </div>

              {showZeroImpasseAlert && (
                <div
                  data-testid="methodo-zero-impasse-alert"
                  className="space-y-2 rounded-xl border border-amber-300/85 bg-amber-50/85 p-3 dark:border-amber-500/40 dark:bg-amber-950/35"
                >
                  <p className="text-xs font-extrabold text-amber-950 dark:text-amber-100">
                    {ZERO_IMPASSE_PEDAGOGICAL_ALERT.titleAr}
                  </p>
                  <p className="text-xs leading-relaxed font-semibold text-amber-950/90 dark:text-amber-100/85">
                    {ZERO_IMPASSE_PEDAGOGICAL_ALERT.bodyAr}
                  </p>
                </div>
              )}

              <Suspense
                fallback={
                  <WorkspaceChunkFallback labelAr="جاري فتح الدليل المنهجي..." />
                }
              >
                {bacStructureSubTab === 'official_guide' ? (
                  <OfficialBacGuidePanel />
                ) : (
                  <MethodoGapAnalysisPanel
                    methodoState={state}
                    curriculumProgress={curriculumProgress}
                    onLaunchLabDrill={onLaunchLabDrill}
                    onOpenKnowledgeSprint={onOpenKnowledgeSprint}
                    embedded
                  />
                )}
              </Suspense>
            </div>
          )}

          {activeGuideTab === 'action_verbs' && (
            <div className="space-y-3" data-testid="library-tab-view-action_verbs">
              <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 p-1.5 dark:border-slate-800 dark:bg-slate-950/60">
                <button
                  type="button"
                  data-testid="toggle-silver-methodo-guide"
                  onClick={() => setActionVerbsSubTab('silver_verbs')}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold transition-colors ${
                    actionVerbsSubTab === 'silver_verbs'
                      ? 'bg-teal-700 text-white dark:bg-teal-500 dark:text-slate-950'
                      : 'text-stone-700 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <BookMarked className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>قاموس 26 فعل</span>
                </button>
                <button
                  type="button"
                  data-testid="toggle-before-after-30-btn"
                  onClick={() => setActionVerbsSubTab('before_after_30')}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold transition-colors ${
                    actionVerbsSubTab === 'before_after_30'
                      ? 'bg-teal-700 text-white dark:bg-teal-500 dark:text-slate-950'
                      : 'text-stone-700 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <CheckSquare className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>30 بطاقة قبل/بعد (ONEC)</span>
                </button>
                <button
                  type="button"
                  data-testid="toggle-compass-btn"
                  onClick={() => setActionVerbsSubTab('compass')}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold transition-colors ${
                    actionVerbsSubTab === 'compass'
                      ? 'bg-teal-700 text-white dark:bg-teal-500 dark:text-slate-950'
                      : 'text-stone-700 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <Compass className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>البوصلة السريعة</span>
                </button>
                <button
                  type="button"
                  data-testid="toggle-mastery-vault-btn"
                  onClick={() => setActionVerbsSubTab('mastery_vault')}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold transition-colors ${
                    actionVerbsSubTab === 'mastery_vault'
                      ? 'bg-teal-700 text-white dark:bg-teal-500 dark:text-slate-950'
                      : 'text-stone-700 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <FlaskConical className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>بروتوكولات الوثائق</span>
                </button>
              </div>

              <Suspense
                fallback={
                  <WorkspaceChunkFallback labelAr="جاري فتح قاموس أفعال الأداء..." />
                }
              >
                {actionVerbsSubTab === 'silver_verbs' ? (
                  <SilverMethodologyGuidePanel
                    fontScaleLevel={fontScaleLevel}
                    onStepFontScale={onStepFontScale}
                  />
                ) : actionVerbsSubTab === 'before_after_30' ? (
                  <BeforeAfterCardsPanel />
                ) : actionVerbsSubTab === 'compass' ? (
                  <CompassView
                    onStartTargetedChecklist={onStartTargetedChecklist}
                  />
                ) : (
                  <MethodoMasteryVaultPanel />
                )}
              </Suspense>
            </div>
          )}

          {activeGuideTab === 'practice_techniques' && (
            <div data-testid="library-tab-view-practice_techniques">
              <Suspense
                fallback={
                  <WorkspaceChunkFallback labelAr="جاري فتح تقنيات الممارسة..." />
                }
              >
                <ManhadjiyaBooksTreasurePanel
                  activeDomainId={activeScope.domainId}
                  onTryConsigneInDecomposer={(consigne) => {
                    setInstructionText(consigne);
                    setDocAlreadyExploited(false);
                    openTool('decomposer');
                  }}
                />
              </Suspense>
            </div>
          )}
        </section>
      )}

      {/* ====================================================================
       * TOOL 3: تمارين وتدريبات (Unified Drills + Lab — STRICTLY 1 panel at a time!)
       * ================================================================== */}
      {activeTool === 'practice' && (
        <section
          data-testid="manhadjiya-tool-practice"
          aria-label="تمارين وتدريبات المنهجية"
          className="space-y-3"
        >
          <div
            role="tablist"
            aria-label="أنماط التدريب المنهجي"
            className="grid grid-cols-2 gap-1.5 rounded-xl border border-stone-200 bg-white p-1.5 sm:grid-cols-4 dark:border-slate-800 dark:bg-slate-900"
          >
            {PRACTICE_MODE_TABS.map((tab) => {
              const selected = practiceMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  data-testid={`practice-mode-tab-${tab.id}`}
                  onClick={() => setPracticeMode(tab.id)}
                  className={`flex min-h-[40px] cursor-pointer flex-col items-center justify-center rounded-lg px-2 py-1.5 text-center transition-colors ${
                    selected
                      ? 'bg-teal-700 text-white shadow-2xs dark:bg-teal-500 dark:text-slate-950'
                      : 'text-stone-700 hover:bg-stone-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="text-xs font-extrabold">{tab.labelAr}</span>
                </button>
              );
            })}
          </div>

          {practiceMode === 'micro' && <DailyMethodoMicroDrillsCard />}

          {practiceMode === 'reflexes' && (
            <div
              data-testid="manhadjiya-extra-tools"
              className="rounded-2xl border border-stone-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold text-stone-950 dark:text-white">
                  أهم 3 مهارات تطبيقية (اصطد · استغل · اربط)
                </h2>
                <span className="text-xs font-bold text-stone-500 dark:text-slate-400">
                  كل تدريب دقيقتان
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <button
                  type="button"
                  data-testid="methodo-tool-decompose"
                  onClick={() => {
                    const drill = DRILL_MAP['d_01_context'];
                    if (drill) {
                      onLaunchLabDrill(drill, 'تطبيق · فكّك التعليمات');
                    } else {
                      openTool('decomposer');
                    }
                  }}
                  className="flex min-h-[104px] cursor-pointer flex-col justify-between rounded-xl border border-stone-200 bg-stone-50/70 p-3.5 text-right transition-all hover:border-amber-500/70 hover:bg-white dark:border-slate-800 dark:bg-slate-800/50 dark:hover:border-amber-400/60 dark:hover:bg-slate-800"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                      <Scissors className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="text-xs font-extrabold text-stone-400">
                      1 · اصطد
                    </span>
                  </div>
                  <div className="pt-2">
                    <span className="block text-sm font-extrabold text-stone-950 dark:text-white">
                      فكّك التعليمات
                    </span>
                    <span className="mt-0.5 block text-xs leading-snug text-stone-600 dark:text-slate-300">
                      اصطد الهدف والكلمة المفتاحية في السياق
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  data-testid="methodo-tool-exploit"
                  onClick={() => onStartTargetedChecklist('chk_analyse')}
                  className="flex min-h-[104px] cursor-pointer flex-col justify-between rounded-xl border border-stone-200 bg-stone-50/70 p-3.5 text-right transition-all hover:border-teal-500/70 hover:bg-white dark:border-slate-800 dark:bg-slate-800/50 dark:hover:border-teal-400/60 dark:hover:bg-slate-800"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-100 text-teal-800 dark:bg-teal-500/20 dark:text-teal-300">
                      <FileSearch className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="text-xs font-extrabold text-stone-400">
                      2 · استغل
                    </span>
                  </div>
                  <div className="pt-2">
                    <span className="block text-sm font-extrabold text-stone-950 dark:text-white">
                      استغل الوثائق
                    </span>
                    <span className="mt-0.5 block text-xs leading-snug text-stone-600 dark:text-slate-300">
                      تحليل المنحنيات واستخراج الدليل العلمي
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  data-testid="methodo-tool-synthesize"
                  onClick={() => onStartTargetedChecklist('chk_complex_validate')}
                  className="flex min-h-[104px] cursor-pointer flex-col justify-between rounded-xl border border-stone-200 bg-stone-50/70 p-3.5 text-right transition-all hover:border-violet-500/70 hover:bg-white dark:border-slate-800 dark:bg-slate-800/50 dark:hover:border-violet-400/60 dark:hover:bg-slate-800"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-100 text-violet-800 dark:bg-violet-500/20 dark:text-violet-300">
                      <GitMerge className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="text-xs font-extrabold text-stone-400">
                      3 · اربط
                    </span>
                  </div>
                  <div className="pt-2">
                    <span className="block text-sm font-extrabold text-stone-950 dark:text-white">
                      اربط النتائج
                    </span>
                    <span className="mt-0.5 block text-xs leading-snug text-stone-600 dark:text-slate-300">
                      التركيب والمصادقة على الفرضيات بدقة
                    </span>
                  </div>
                </button>
              </div>
            </div>
          )}

          {practiceMode === 'notebook' && (
            <Suspense
              fallback={
                <WorkspaceChunkFallback labelAr="جاري فتح دفتر التمارين..." />
              }
            >
              <ManhadjiyaExercisesPanel
                phaseScope={activeScope}
                levelId={levelId}
                onChangeLevel={onChangeLevel}
              />
            </Suspense>
          )}

          {practiceMode === 'lab' && (
            <Suspense
              fallback={
                <WorkspaceChunkFallback labelAr="جاري فتح مختبر المنهجية..." />
              }
            >
              <MethodologyLabPanel
                state={state}
                onStartDay={onStartDay}
                onCommitLabResult={onCommitLabResult}
              />
            </Suspense>
          )}
        </section>
      )}

      {/* ====================================================================
       * TOOL 4: محاكاة الباك الزمنية (4سا30) — Direct 1-click access
       * ================================================================== */}
      {activeTool === 'timed_sim' && (
        <section
          data-testid="manhadjiya-step2-timed-sim"
          aria-label="محاكاة إمتحان البكالوريا الزمنية"
          className="space-y-2.5 rounded-2xl border border-teal-200/90 bg-white p-3.5 sm:p-4 dark:border-teal-500/35 dark:bg-slate-900"
        >
          <p className="text-xs font-semibold text-stone-500 dark:text-slate-400">
            قراءة إلزامية للموضوعين في 30 د ثم تحرير بالترتيب الأمثل (ت1 أولاً) مع إنذار آخر 25 د لإتمام الجزء الثالث.
          </p>
          <Suspense
            fallback={
              <WorkspaceChunkFallback labelAr="جاري تجهيز محاكاة البكالوريا..." />
            }
          >
            <MorafikMockExamsPanel
              levelId={levelId}
              onChangeLevel={onChangeLevel}
              initialSimMode="full_bac_4h30"
            />
          </Suspense>
        </section>
      )}

      {/* ====================================================================
       * TOOL 5: قيّم إجابتك (Focused Smart Grader ONLY — NO duplicate gap panel or bottom boards!)
       * ================================================================== */}
      {activeTool === 'evaluate' && (
        <ManhadjiyaDndHub onDropKeyword={handleManhadjiyaDrop}>
          <section
            data-testid="manhadjiya-step-evaluate"
            data-night-owl-card="true"
            aria-label="المصحّح الذكي والتقييم الذاتي"
            className="space-y-3"
          >
            {/* Compact 1-Line Live Radar Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-stone-200 bg-white px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                <span className="font-bold text-stone-600 tabular-nums dark:text-slate-300">
                  متوسط الرادار:{' '}
                  <strong className="text-teal-700 dark:text-teal-400">
                    {hasSession ? `${radarAvg}%` : 'لم تُقَس بعد'}
                  </strong>
                </span>
                <span
                  aria-hidden="true"
                  className="text-stone-300 dark:text-slate-700"
                >
                  ·
                </span>
                <span className="font-bold text-stone-600 tabular-nums dark:text-slate-300">
                  أضعف مهارة: {weakestChecklist.short_ar} (
                  {hasSession ? `${state.radar_scores[weakestChecklist.id] ?? 0}%` : 'لم تُقَس بعد'})
                </span>
              </div>

              <button
                type="button"
                onClick={() => onStartTargetedChecklist(weakestChecklist.id)}
                className="cursor-pointer whitespace-nowrap text-xs font-extrabold text-teal-700 hover:underline dark:text-teal-400"
              >
                درّب {weakestChecklist.short_ar} ←
              </button>
            </div>

            {/* Live Methodological Progress Timeline reacting to student's analysis text */}
            <MethodoProgressTimeline
              snapshot={liveExerciseTimelineSnapshot}
              onSelectStage={handleSelectTimelineStage}
              compact
              testId="manhadjiya-evaluate-progress-timeline"
            />

            {/* 2-Layer Automated Smart Grader */}
            <div className="min-w-0 max-w-full overflow-hidden rounded-2xl border border-stone-200 bg-white p-3.5 sm:p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                {/* Input Column */}
                <div className="min-w-0 space-y-2.5 lg:col-span-6">
                  {/* Mobile-compact exercise selector so التعليمة sits immediately above the fold */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="manhadjiya-eval-preset-select"
                      className="block text-xs font-extrabold text-stone-500 dark:text-slate-400"
                    >
                      اختر تمرين التصحيح الذكي ({LAB_EVALUATOR_PRESETS.length} تمريناً):
                    </label>
                    <select
                      id="manhadjiya-eval-preset-select"
                      data-testid="manhadjiya-eval-preset-select"
                      value={presetIdx}
                      onChange={(e) => {
                        const idx = Number(e.target.value);
                        if (!Number.isFinite(idx) || !LAB_EVALUATOR_PRESETS[idx]) return;
                        setPresetIdx(idx);
                        setAnswerDraft('');
                        setShowModelAnswer(false);
                        setCheckedIndicators({});
                      }}
                      className="w-full max-w-full cursor-pointer rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-xs font-extrabold text-stone-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    >
                      {LAB_EVALUATOR_PRESETS.map((preset, idx) => (
                        <option key={preset.id} value={idx}>
                          {idx + 1}. {preset.title_ar}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="rounded-xl bg-stone-100 px-3 py-2 dark:bg-slate-800">
                    <HighlightableExerciseText
                      storageId={`manhadjiya:eval:${currentPreset.id}:question`}
                      text={currentPreset.question_ar}
                      as="p"
                      testId="manhadjiya-eval-question"
                      prefix={
                        <span className="ml-1 font-extrabold">التعليمة:</span>
                      }
                      showClearAction
                      className="text-xs leading-[1.9] font-bold text-stone-800 dark:text-slate-200"
                    />
                  </div>

                  <CompactPlateStrip
                    plate={presetPlateBundle.plate}
                    extraPlates={presetPlateBundle.extraPlates}
                    labelAr="وثيقة التمرين المرفقة"
                    compact
                    testId="manhadjiya-eval-plate"
                  />

                  {/* Anti-Auto-Illusion 15-Word Production Lock Strip */}
                  <div
                    data-testid="grader-production-lock-bar"
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-extrabold ${
                      redPen.unlocked
                        ? 'border-emerald-300 bg-emerald-50/80 text-emerald-900 dark:border-emerald-500/35 dark:bg-emerald-950/35 dark:text-emerald-200'
                        : 'border-amber-300 bg-amber-50/80 text-amber-950 dark:border-amber-500/35 dark:bg-amber-950/35 dark:text-amber-200'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      {redPen.unlocked ? (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      ) : (
                        <Lock className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                      )}
                      {redPen.unlocked
                        ? 'تم فتح التصحيح النموذجي والقلم الأحمر (ONEC)!'
                        : `قفل ضد الوهم الذاتي: اكتب ${redPen.remainingWords} كلمة إضافية لفتح النموذج`}
                    </span>
                    <span className="tabular-nums">
                      {redPen.wordCount}/{MIN_PRODUCTION_WORDS} كلمة
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      disabled={!redPen.unlocked}
                      data-testid="grader-unlock-model-btn"
                      onClick={() => {
                        setShowModelAnswer((prev) => {
                          const nextVal = !prev;
                          if (nextVal) {
                            const z = loadZeroIllusionProgress();
                            const next = {
                              ...z,
                              productionUnlockedCount: z.productionUnlockedCount + 1,
                            };
                            saveZeroIllusionProgress(next);
                            setZeroProgress(next);
                          }
                          return nextVal;
                        });
                      }}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-extrabold text-emerald-800 hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-200 dark:hover:bg-emerald-500/20"
                    >
                      {!redPen.unlocked && <Lock className="h-3 w-3" aria-hidden="true" />}
                      <span>
                        {showModelAnswer
                          ? 'إخفاء النموذج التدريبي (ONEC)'
                          : 'قارن مع النموذج التدريبي (ONEC)'}
                      </span>
                    </button>
                    <button
                      type="button"
                      data-testid="manhadjiya-grader-verify-btn"
                      disabled={answerDraft.trim().length < 5}
                      onClick={() => setGraderCheckNonce((n) => n + 1)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-teal-700 px-3 py-1 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>تحقّق كوتش سينا (صحيح / خطأ)</span>
                    </button>
                    <button
                      type="button"
                      data-testid="evaluate-toggle-decompose-mode"
                      aria-pressed={decomposeModeInEvaluate}
                      onClick={handleToggleEvaluateDecomposeMode}
                      className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-extrabold transition-colors active:scale-95 ${
                        decomposeModeInEvaluate
                          ? 'border-teal-700 bg-teal-700 text-white hover:bg-teal-800 dark:border-teal-400 dark:bg-teal-400 dark:text-slate-950 dark:hover:bg-teal-300'
                          : 'border-teal-300 bg-teal-50 text-teal-900 hover:bg-teal-100 dark:border-teal-500/40 dark:bg-teal-950/40 dark:text-teal-200 dark:hover:bg-teal-900/50'
                      }`}
                    >
                      <Scissors className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {decomposeModeInEvaluate
                          ? 'إغلاق تفكيك التعليمات'
                          : 'وضع تفكيك التعليمات'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAnswerDraft('');
                        setShowModelAnswer(false);
                        setGraderCheckNonce(0);
                        setQuickActionNoticeAr(null);
                        setActiveGuidedStepId(null);
                      }}
                      className="cursor-pointer rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs font-bold text-stone-600 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                    >
                      امسح واكتب
                    </button>
                  </div>

                  {/* Live Text-Sequence Monitor (Decompose -> Analysis -> Interpretation -> Conclusion) */}
                  {proactiveNudge.sequenceReport && (
                    <div
                      data-testid="manhadjiya-sequence-monitor"
                      data-violation={proactiveNudge.sequenceReport.sequenceViolation ?? 'none'}
                      aria-label="مراقب تسلسل أفعال المنهجية العلمية"
                      className="flex flex-wrap items-center gap-1.5 rounded-xl border border-stone-200/90 bg-stone-50/90 px-2.5 py-1.5 dark:border-slate-800 dark:bg-slate-900/70"
                    >
                      <span className="text-xs font-black text-stone-500 dark:text-slate-400">
                        تسلسل المنهجية:
                      </span>
                      {proactiveNudge.sequenceReport.stages.map((stage) => (
                        <span
                          key={stage.id}
                          data-testid={`sequence-stage-${stage.id}`}
                          data-status={stage.status}
                          className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-extrabold transition-colors ${
                            stage.status === 'done'
                              ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200'
                              : stage.status === 'skipped_alert'
                                ? 'border border-amber-400 bg-amber-100 text-amber-950 dark:border-amber-500/50 dark:bg-amber-950/60 dark:text-amber-100'
                                : 'bg-white text-stone-500 dark:bg-slate-800 dark:text-slate-400'
                          }`}
                        >
                          {stage.status === 'done' && '✓ '}
                          {stage.status === 'skipped_alert' && '⚠ '}
                          {stage.labelAr}
                        </span>
                      ))}
                    </div>
                  )}

                  {proactiveNudge.sequenceReport?.sequenceViolation && (
                    <div
                      data-testid="manhadjiya-inline-methodo-nudge"
                      data-violation={proactiveNudge.sequenceReport.sequenceViolation}
                      role="alert"
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/90 bg-amber-50/95 px-3 py-2 text-xs font-extrabold text-amber-950 shadow-2xs dark:border-amber-500/45 dark:bg-amber-950/45 dark:text-amber-100"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <AlertTriangle
                          className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
                          aria-hidden="true"
                        />
                        <span>
                          {proactiveNudge.sequenceReport.nudgeHeadlineAr ??
                            'تنبيه منهجية: بدأتَ في التفسير قبل التحليل!'}
                        </span>
                      </span>
                      <button
                        type="button"
                        data-testid="nudge-review-action-verb-btn"
                        onClick={() => setShowActionVerbHint((prev) => !prev)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1 text-xs font-black text-white transition-colors hover:bg-amber-700 active:scale-95 dark:bg-amber-400 dark:text-slate-950 dark:hover:bg-amber-300"
                      >
                        <span>راجع الفعل الإجرائي</span>
                      </button>
                    </div>
                  )}

                  {showActionVerbHint && (
                    <div
                      data-testid="action-verb-methodo-hint"
                      className="space-y-2 rounded-xl border border-teal-300/90 bg-teal-50/90 p-3 text-right text-xs leading-relaxed text-teal-950 shadow-xs dark:border-teal-500/40 dark:bg-teal-950/45 dark:text-teal-50"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-black text-teal-900 dark:text-teal-200">
                          🧭 {actionVerbMethodoHint.titleAr}
                        </p>
                        <button
                          type="button"
                          onClick={() => setShowActionVerbHint(false)}
                          className="cursor-pointer rounded-md px-1.5 py-0.5 text-xs font-extrabold text-teal-700 hover:bg-teal-100 dark:text-teal-300 dark:hover:bg-teal-900/50"
                        >
                          إغلاق ✕
                        </button>
                      </div>
                      <p className="font-extrabold">
                        {actionVerbMethodoHint.goldenRuleAr}
                      </p>
                      <ul className="space-y-1 font-semibold">
                        {actionVerbMethodoHint.stepsAr.map((step) => (
                          <li key={step}>{step}</li>
                        ))}
                      </ul>
                      <p className="rounded-lg border border-amber-300/80 bg-amber-50/90 px-2.5 py-1.5 text-xs font-extrabold text-amber-950 dark:border-amber-500/35 dark:bg-amber-950/40 dark:text-amber-200">
                        ⚠️ فخ يجب تجنّبه: {actionVerbMethodoHint.trapToAvoidAr}
                      </p>
                    </div>
                  )}

                  {decomposeModeInEvaluate && (
                    <DecomposerCountdownBar
                      testId="evaluate-decomposer-countdown-timer"
                      remainingSeconds={decomposeSecondsLeft}
                      isPaused={decomposeTimerPaused}
                      pauseReasonAr={decomposePauseReasonAr}
                      onTogglePause={handleToggleCaptainTimer}
                      onReset={handleResetCaptainTimer}
                    />
                  )}

                  <AnalysisDropZone
                    droppableId="manhadjiya-eval-textarea"
                    dropHintAr="أفلت الكلمة المفتاحية هنا لإدراجها في إجابتك"
                  >
                    <textarea
                      id="grader-textarea"
                      data-testid="grader-textarea"
                      aria-label="إجابتك للتقييم المنهجي"
                      spellCheck={false}
                      placeholder="اكتب محاولتك أولاً (15 كلمة على الأقل) دون النظر للحل — ثم شاهد القلم الأحمر (ONEC) يقيّمك على 5 و7..."
                      rows={4}
                      value={answerDraft}
                      onChange={(e) => {
                        setAnswerDraft(e.target.value);
                        setQuickActionNoticeAr(null);
                        if (graderCheckNonce > 0) setGraderCheckNonce(0);
                      }}
                      className="w-full rounded-xl border border-stone-300 bg-stone-50 p-3 text-sm leading-relaxed text-stone-900 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:border-teal-400 dark:focus:bg-slate-900"
                    />
                  </AnalysisDropZone>

                  {graderCheckNonce > 0 && answerDraft.trim().length >= 5 ? (
                    (() => {
                      const firstFailed = evaluation.step_results.find((st) => !st.passed);
                      const instantReaction = analyzeManhadjiyaStudentResponse({
                        kind: 'written',
                        presetTitleAr: currentPreset.title_ar,
                        answerText: answerDraft,
                        consigneTextAr: currentPreset.question_ar,
                        taskTypeId: currentPreset.checklist_id,
                        methodologyScore10: evaluation.methodology_score_10,
                        scienceScore10: evaluation.science_score_10,
                        firstFailedStepLabelAr: firstFailed?.label_ar,
                        firstFailedStepReasonAr: firstFailed?.reason_ar,
                        missingKeywords: redPen.missingKeywords,
                        estimatedOnFive: redPen.estimatedOnFive,
                      });
                      const isRight = Boolean(instantReaction.isCorrect);
                      return (
                        <CapitaineKunz
                          floating={false}
                          testId="manhadjiya-instant-captain-verdict"
                          event={isRight ? 'complete' : 'error'}
                          isTrap={!isRight}
                          label={instantReaction.labelAr}
                          message={instantReaction.messageAr}
                          trapCode={instantReaction.trapCode}
                          officialRule={instantReaction.officialRuleAr}
                          actionBar={captainBubbleActionBarNode}
                          autoSpeakReaction
                          action={
                            <BoutonMorchid
                              origine={instantReaction.askOrigine}
                              label="نصيحة كوتش سينا المخصّصة"
                              question={instantReaction.askQuestionAr}
                            />
                          }
                        />
                      );
                    })()
                  ) : (
                    <CapitaineKunz
                      floating={false}
                      testId="manhadjiya-proactive-nudge-bubble"
                      event={
                        proactiveNudge.tone === 'trap'
                          ? 'error'
                          : proactiveNudge.tone === 'success'
                            ? 'complete'
                            : 'tip'
                      }
                      isTrap={proactiveNudge.tone === 'trap'}
                      label={proactiveNudge.labelAr}
                      message={
                        quickActionNoticeAr
                          ? `${quickActionNoticeAr} ${proactiveNudge.messageAr}`
                          : proactiveNudge.messageAr
                      }
                      officialRule={proactiveNudge.officialRuleAr}
                      actionBar={captainBubbleActionBarNode}
                      autoSpeakReaction={false}
                    />
                  )}

                  {showModelAnswer && redPen.unlocked && (
                    <div
                      data-testid="grader-model-comparison-card"
                      className="rounded-xl border border-emerald-300 bg-emerald-50/90 p-3 text-xs leading-relaxed dark:border-emerald-500/40 dark:bg-emerald-950/35"
                    >
                      <p className="mb-1 font-black text-emerald-900 dark:text-emerald-200">
                        ✓ الإجابة النموذجية (ONEC) — قارنها مع محاولتك:
                      </p>
                      <p className="font-medium text-emerald-950 dark:text-emerald-100">
                        {currentPreset.sample_strong_ar}
                      </p>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setWorkshopMode('draft');
                      openTool('workshop');
                    }}
                    className="cursor-pointer text-xs font-extrabold text-violet-700 hover:underline dark:text-violet-300"
                  >
                    تحتاج مسوّدة منظّمة قبل الكتابة؟ افتح ورشة المسوّدة ←
                  </button>
                </div>

                {/* Live Structural Feedback & ONEC Self-Check Column */}
                <div className="min-w-0 space-y-2.5 rounded-xl border border-stone-200 bg-stone-50/70 p-3.5 lg:col-span-6 dark:border-slate-800 dark:bg-slate-800/40">
                  <div
                    data-testid="grader-honest-disclaimer"
                    className={`rounded-xl border px-3 py-2 text-xs leading-relaxed font-bold ${
                      evaluation.is_paper_schema_mode
                        ? 'border-indigo-300 bg-indigo-50/85 text-indigo-950 dark:border-indigo-500/40 dark:bg-indigo-950/40 dark:text-indigo-200'
                        : 'border-amber-300/80 bg-amber-50/75 text-amber-950 dark:border-amber-500/35 dark:bg-amber-950/30 dark:text-amber-200'
                    }`}
                  >
                    {evaluation.is_paper_schema_mode && (
                      <span className="mb-0.5 block text-xs font-extrabold">
                        وضع التحقق الورقي للمخطط / الرسم التخطيطي
                      </span>
                    )}
                    <span>{evaluation.honest_disclaimer_ar}</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-xl border border-stone-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-900">
                      <span className="block text-xs font-bold text-stone-500 dark:text-slate-400">
                        تقدير القلم الأحمر (ONEC)
                      </span>
                      <span
                        data-testid="grader-methodology-score"
                        className={`mt-0.5 block text-xl font-extrabold tabular-nums ${
                          redPen.estimatedOnFive >= 3.5
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                        dir="ltr"
                      >
                        {redPen.estimatedOnFive} / 5{' '}
                        <span className="text-xs font-bold text-stone-400">
                          ({redPen.estimatedOnSeven}/7)
                        </span>
                      </span>
                    </div>

                    <div className="rounded-xl border border-stone-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-900">
                      <span className="block text-xs font-bold text-stone-500 dark:text-slate-400">
                        الكلمات المفتاحية المرصودة
                      </span>
                      <span
                        data-testid="grader-science-score"
                        className={`mt-0.5 block text-xl font-extrabold tabular-nums ${
                          redPen.foundKeywords.length >= Math.ceil(currentPreset.expected_entities.length / 2)
                            ? 'text-teal-700 dark:text-teal-300'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {redPen.foundKeywords.length} / {currentPreset.expected_entities.length}
                      </span>
                    </div>
                  </div>

                  {/* ONEC Red-Pen Auto Keyword Highlight Strip */}
                  <div
                    data-testid="grader-redpen-keywords"
                    className="rounded-xl border border-stone-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-900"
                  >
                    <p className="mb-1.5 text-xs font-black text-stone-600 dark:text-slate-300">
                      🖍️ القلم الأحمر (ONEC) (الموجودة بالأخضر · الناقصة بالأحمر):
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {redPen.foundKeywords.map((kw) => (
                        <span
                          key={`found-${kw}`}
                          className="rounded-md border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-xs font-extrabold text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-950/40 dark:text-emerald-200"
                        >
                          ✓ {kw}
                        </span>
                      ))}
                      {redPen.missingKeywords.map((kw) => (
                        <span
                          key={`miss-${kw}`}
                          className="rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-xs font-extrabold text-rose-700 dark:border-rose-500/35 dark:bg-rose-950/35 dark:text-rose-200"
                        >
                          ✗ {kw}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    {evaluation.step_results.map((st) => (
                      <div
                        key={st.step_id}
                        className="flex items-start gap-2 rounded-lg bg-white px-2.5 py-1.5 text-xs dark:bg-slate-900"
                      >
                        {st.passed ? (
                          <CheckCircle2
                            className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                            aria-hidden="true"
                          />
                        ) : (
                          <XCircle
                            className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400"
                            aria-hidden="true"
                          />
                        )}
                        <div className="min-w-0">
                          <span className="font-extrabold text-stone-900 dark:text-white">
                            {st.label_ar}:{' '}
                          </span>
                          <span
                            className={
                              st.passed
                                ? 'text-stone-600 dark:text-slate-300'
                                : 'font-semibold text-rose-700 dark:text-rose-300'
                            }
                          >
                            {st.reason_ar}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {evaluation.official_indicators.length > 0 && (
                    <div
                      data-testid="grader-official-indicators"
                      className="space-y-1.5 rounded-xl border border-teal-200/80 bg-white p-3 dark:border-teal-500/30 dark:bg-slate-900"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-teal-900 dark:text-teal-200">
                          شبكة تدريبية مستوحاة من معايير البكالوريا (ONEC) — التحقق الذاتي
                        </span>
                        <span className="text-xs font-extrabold text-stone-500 tabular-nums dark:text-slate-400">
                          {
                            evaluation.official_indicators.filter(
                              (ind) => checkedIndicators[ind.id],
                            ).length
                          }{' '}
                          / {evaluation.official_indicators.length}
                        </span>
                      </div>
                      <div className="space-y-1">
                        {evaluation.official_indicators.map((ind) => {
                          const checked = Boolean(checkedIndicators[ind.id]);
                          return (
                            <button
                              key={ind.id}
                              type="button"
                              data-testid={`grader-indicator-${ind.id}`}
                              aria-pressed={checked}
                              onClick={() =>
                                setCheckedIndicators((prev) => ({
                                  ...prev,
                                  [ind.id]: !prev[ind.id],
                                }))
                              }
                              className={`flex w-full cursor-pointer items-start justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-right text-xs leading-relaxed transition-colors ${
                                checked
                                  ? 'border-emerald-300 bg-emerald-50/75 text-emerald-950 dark:border-emerald-500/40 dark:bg-emerald-950/35 dark:text-emerald-100'
                                  : 'border-stone-200 bg-stone-50/70 text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200 dark:hover:bg-slate-800'
                              }`}
                            >
                              <span className="flex items-start gap-1.5">
                                {checked ? (
                                  <CheckSquare
                                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <Square
                                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-stone-400 dark:text-slate-500"
                                    aria-hidden="true"
                                  />
                                )}
                                <span className="font-semibold">
                                  {ind.label_ar}
                                </span>
                              </span>
                              <span className="shrink-0 rounded bg-white px-1.5 py-0.5 text-xs font-extrabold text-teal-800 dark:bg-slate-900 dark:text-teal-300">
                                {ind.points_hint_ar}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    {onRecordDecompositionSession && (
                      <button
                        type="button"
                        data-testid="manhadjiya-record-eval-session-btn"
                        onClick={handleRecordEvaluationSession}
                        className="inline-flex min-h-[36px] cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-teal-700 px-3.5 py-1.5 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
                      >
                        <TrendingUp
                          className="h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>تسجيل النتيجة</span>
                      </button>
                    )}
                    <BoutonMorchid
                      origine="manhadjiya-evaluate"
                      label="اسأل كوتش سينا كيف أرفع النقطة"
                      question={`في تمرين «${currentPreset.title_ar}»، حصلت على ${evaluation.methodology_score_10}/10 في المنهجية. كيف أُحسّن صياغتي؟`}
                    />
                  </div>
                  {evalRecordedFeedback && (
                    <p
                      role="status"
                      data-testid="manhadjiya-eval-recorded-feedback"
                      className="rounded-lg border border-teal-200 bg-teal-50/80 px-3 py-2 text-xs font-bold text-teal-900 tabular-nums dark:border-teal-500/35 dark:bg-teal-950/35 dark:text-teal-200"
                    >
                      {evalRecordedFeedback}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </section>
        </ManhadjiyaDndHub>
      )}

      {/* ====================================================================
       * TOOL 6: ورشة التحليل والمسوّدة (On-demand ONLY — 1 board at a time!)
       * ================================================================== */}
      {activeTool === 'workshop' && (
        <ManhadjiyaDndHub onDropKeyword={handleManhadjiyaDrop}>
          <section
            data-testid="manhadjiya-tool-workshop"
            aria-label="ورشة التحليل والمسوّدة"
            className="space-y-3"
          >
            <div
              role="tablist"
              aria-label="أدوات ورشة المسوّدة"
              className="grid grid-cols-2 gap-1.5 rounded-xl border border-stone-200 bg-white p-1.5 sm:grid-cols-4 dark:border-slate-800 dark:bg-slate-900"
            >
              {WORKSHOP_MODE_TABS.map((tab) => {
                const selected = workshopMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    data-testid={`workshop-mode-tab-${tab.id}`}
                    onClick={() => setWorkshopMode(tab.id)}
                    className={`flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-center text-xs font-extrabold transition-colors ${
                      selected
                        ? 'bg-violet-700 text-white shadow-2xs dark:bg-violet-500 dark:text-slate-950'
                        : 'text-stone-700 hover:bg-stone-100 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span>{tab.labelAr}</span>
                    {tab.id === 'draft' && draftItemCount > 0 && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-xs tabular-nums ${
                          selected
                            ? 'bg-white/20 text-white dark:bg-slate-950/20 dark:text-slate-950'
                            : 'bg-violet-100 text-violet-800 dark:bg-violet-500/20 dark:text-violet-300'
                        }`}
                      >
                        {draftItemCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <Suspense
              fallback={
                <WorkspaceChunkFallback labelAr="جاري فتح أداة التحليل..." />
              }
            >
              {workshopMode === 'highlighter' && (
                <SmartTextHighlighter
                  onSendHighlightsToDraft={(items) => {
                    let nextDraft = methodologyDraft;
                    for (const item of items) {
                      nextDraft = appendKeywordToDraftBucket(
                        nextDraft,
                        item.bucket,
                        item.text,
                      );
                    }
                    handleChangeMethodologyDraft(nextDraft);
                    setWorkshopMode('draft');
                  }}
                  onPracticeVerbChecklist={onStartTargetedChecklist}
                />
              )}

              {workshopMode === 'board' && (
                <AnalysisWorkspace
                  onSendPlanToDraft={({ items, conclusions }) => {
                    let nextDraft = methodologyDraft;
                    for (const item of items) {
                      nextDraft = appendKeywordToDraftBucket(
                        nextDraft,
                        item.bucket,
                        item.text,
                      );
                    }
                    for (const conclusion of conclusions) {
                      nextDraft = addConclusionPoint(nextDraft, conclusion);
                    }
                    handleChangeMethodologyDraft(nextDraft);
                    setWorkshopMode('draft');
                  }}
                />
              )}

              {workshopMode === 'draft' && (
                <MethodologyDraftPanel
                  draft={methodologyDraft}
                  onChangeDraft={handleChangeMethodologyDraft}
                  activePresetId={currentPreset.id}
                  studentAnswerText={answerDraft}
                  onComposeToAnalysis={(composedText) => {
                    setAnswerDraft((prev) =>
                      prev.trim()
                        ? `${prev.trim()}\n${composedText}`
                        : composedText,
                    );
                    openTool('evaluate');
                  }}
                  composeLabelAr="إدراج المسوّدة في قيّم إجابتك ←"
                />
              )}

              {workshopMode === 'scientific_text' && (
                <ScientificTextPenaltyWorkshop />
              )}
            </Suspense>
          </section>
        </ManhadjiyaDndHub>
      )}

      {/* ====================================================================
       * TOOL 7: مختبر التقنيات التجريبية التفاعلي (4 Simulators + Challenge + 14 Ref)
       * ================================================================== */}
      {activeTool === 'exp_lab' && (
        <Suspense
          fallback={
            <WorkspaceChunkFallback labelAr="جاري تجهيز مختبر التقنيات التجريبية..." />
          }
        >
          <ExperimentalTechniquesLabPanel />
        </Suspense>
      )}

      {/* ====================================================================
       * TOOL 8: خطة 100 يوم للمنهجية (Secondary Roadmap View)
       * ================================================================== */}
      {activeTool === 'roadmap' && (
        <section
          data-testid="manhadjiya-tool-roadmap"
          aria-label="خطة 100 يوم للمنهجية"
        >
          <Suspense
            fallback={
              <WorkspaceChunkFallback labelAr="جاري فتح خريطة الطريق..." />
            }
          >
            <Path21View
              state={state}
              onStartDay={onStartDay}
              onStartTargetedChecklist={onStartTargetedChecklist}
            />
          </Suspense>
        </section>
      )}

      {/* ====================================================================
       * ADVANCED RESOURCES DRAWER — every secondary panel, 3 categories.
       * Never deletes anything: each existing panel is rendered unchanged.
       * ================================================================== */}
      {showAdvancedResources && (
        <div
          data-testid="manhadjiya-advanced-resources-overlay"
          className="fixed inset-0 z-[80] flex flex-col bg-slate-950/55 backdrop-blur-[2px]"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setShowAdvancedResources(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="مصادر متقدمة"
            data-testid="manhadjiya-advanced-resources-drawer"
            className="mx-auto flex h-full w-full max-w-5xl flex-col overflow-hidden bg-[#FAFAF9] shadow-2xl dark:bg-slate-950"
          >
            <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 bg-white px-3 py-2.5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-sm font-extrabold text-stone-950 dark:text-white">
                مصادر متقدمة
              </h2>
              <button
                type="button"
                data-testid="manhadjiya-advanced-back-to-loop"
                onClick={() => setShowAdvancedResources(false)}
                className="inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-teal-700 px-3 py-1.5 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
              >
                <span dir="rtl">→ العودة إلى التدريب السريع</span>
              </button>
            </div>

            <div
              role="tablist"
              aria-label="أقسام المصادر المتقدمة"
              className="flex gap-1.5 overflow-x-auto border-b border-stone-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900"
            >
              {(
                [
                  { id: 'guide' as const, labelAr: 'الدليل الشامل والـ 26 فعلاً' },
                  { id: 'banks' as const, labelAr: 'بنوك التمارين ومواضيع الباك' },
                  { id: 'lab' as const, labelAr: 'المختبر والمراجع الإضافية' },
                ]
              ).map((cat) => {
                const active = advancedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    data-testid={`manhadjiya-advanced-category-${cat.id}`}
                    onClick={() => setAdvancedCategory(cat.id)}
                    className={`min-h-[38px] shrink-0 cursor-pointer whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-extrabold transition-colors ${
                      active
                        ? 'bg-teal-700 text-white dark:bg-teal-500 dark:text-slate-950'
                        : 'text-stone-700 hover:bg-stone-100 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    {cat.labelAr}
                  </button>
                );
              })}
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3">
              <Suspense
                fallback={
                  <WorkspaceChunkFallback labelAr="جاري فتح المصادر المتقدمة..." />
                }
              >
                {advancedCategory === 'guide' && (
                  <div className="space-y-3">
                    <SilverMethodologyGuidePanel
                      fontScaleLevel={fontScaleLevel}
                      onStepFontScale={onStepFontScale}
                    />
                    <ManhadjiyaExercisesPanel
                      initialTab="methodo23"
                      phaseScope={activeScope}
                      levelId={levelId}
                      onChangeLevel={onChangeLevel}
                    />
                  </div>
                )}

                {advancedCategory === 'banks' && (
                  <div className="space-y-3">
                    <SilverSeriesCasesPanel phaseScope={activeScope} />
                    <ManhadjiyaBooksTreasurePanel
                      activeDomainId={activeScope.domainId}
                      onTryConsigneInDecomposer={(consigne) => {
                        setInstructionText(consigne);
                        setDocAlreadyExploited(false);
                        setShowAdvancedResources(false);
                        openTool('decomposer');
                      }}
                    />
                    <TextbookAlignmentPanel phaseScope={activeScope} />
                    <ActiveScientificCasePanel />
                  </div>
                )}

                {advancedCategory === 'lab' && (
                  <div className="space-y-3">
                    <MethodologyLabPanel
                      state={state}
                      onStartDay={onStartDay}
                      onCommitLabResult={onCommitLabResult}
                    />
                    <MethodoMasteryVaultPanel />
                    <OfficialBacGuidePanel />
                    <SpacedRecallArena phaseScope={activeScope} />
                  </div>
                )}
              </Suspense>
            </div>
          </div>
        </div>
      )}

      <ZeroIllusionTrainerModal
        mode={zeroModalMode}
        onClose={() => setZeroModalMode(null)}
        onProgressChanged={() => setZeroProgress(loadZeroIllusionProgress())}
      />
    </div>
  );
}
