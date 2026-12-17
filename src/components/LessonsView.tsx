// src/components/LessonsView.tsx
// Rubrique 1: "الدروس" — Official Algerian 3AS Sciences Expérimentales National SVT Program
// Organized by the 3 National Domains (3 Trimesters · 107h) with a Gen-Z Zero-Scroll 3-Lens Studio.

import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookMarked,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FlaskConical,
  Info,
  KeyRound,
  Lock,
  Network,
  Route,
  ShieldCheck,
  Sparkles,
  Star,
  WifiOff,
  Zap,
} from 'lucide-react';
import {
  type FlashcardSm2Record,
  type LessonUnderstandingRating,
  type UnderstandingRatingValue,
  type UnitId,
} from '../lib/curriculumEngine';
import { LessonUnderstandingModal } from './LessonUnderstandingModal';
import type { QualiteSm2 } from '../lib/sm2';
import {
  getLessonSm2Schedule,
  type LessonSm2Store,
} from '../lib/lessonSm2Schedule';
import { LessonSm2Bell } from './LessonSm2Bell';
import { getUnitBacPriority } from '../data/bacPriorities';
import {
  DOMAIN_MAP,
  NATIONAL_DOMAINS,
  PROGRAM_CHAPTERS,
  getChaptersByDomain,
  getProgramChapter,
  getTotalProgramHours,
  getUnitExamBlueprints,
  isGeologyChapter,
  type DomainId,
  type ProgramChapterId,
} from '../data/nationalProgramData';
import type { LessonGoldTarget } from '../lib/goldSummariesBridge';
import { CaptainAvatar } from './CaptainCoach';
import { FontSizeStepper } from './FontSizeStepper';
import type { FontScaleLevel } from '../lib/fontScaleMode';
import BoutonMorchid from './BoutonMorchid';
import { VisualAide } from './VisualAide';
import { CompactPlateStrip } from './PlateLightbox';
import { getChapterPlates } from '../lib/drillVisuals';
import { getTextbookUnit } from '../data/officialTextbookData';
import {
  Prereq2AsDiagnosticBanner,
  UnitPainPointDrillsPanel,
} from './UnitPainPointDrillsPanel';
import { getAnnualProgressionOverview } from '../data/ministryProgressionData';
import { buildConciseLessonSummary } from '../lib/lessonConciseSummary';
import { WorkspaceChunkFallback } from './LazyFallbacks';
import { DnaSpinner } from './DnaSpinner';
import { MobileStickyPicker } from './MobileStickyPicker';

const ScientificVisualStudio = lazy(() =>
  import('./ScientificVisualStudio').then((m) => ({
    default: m.ScientificVisualStudio,
  })),
);
const GeologySvgViz = lazy(() =>
  import('./GeologySvgViz').then((m) => ({ default: m.GeologySvgViz })),
);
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
const LessonBooksTreasurePanel = lazy(() =>
  import('./LessonBooksTreasurePanel').then((m) => ({
    default: m.LessonBooksTreasurePanel,
  })),
);
const MinistryProgressionStepper = lazy(() =>
  import('./MinistryProgressionStepper').then((m) => ({
    default: m.MinistryProgressionStepper,
  })),
);
import {
  ANNUAL_PLAN_PRICE_DZD,
  FREE_TIER_CHAPTER_IDS,
  formatDzd,
  isChapterUnlocked,
  isDomainUnlocked,
  type SubscriptionState,
} from '../lib/subscriptionEngine';
import { verifyPremiumChapterOnServer } from '../lib/entitlementClient';

interface LessonsViewProps {
  completedLessons: UnitId[];
  flashcardReviews?: Record<string, FlashcardSm2Record>;
  lessonSm2Store?: LessonSm2Store;
  onRecordLessonSm2Review?: (chapterId: ProgramChapterId, quality: QualiteSm2) => void;
  onRemoveLessonSm2Record?: (chapterId: ProgramChapterId) => void;
  onToggleLesson: (unitId: UnitId) => void;
  onPracticeInTaalam: (unitId: UnitId) => void;
  onLaunchUnitMethodo: (drillId: string, unitTitle: string) => void;
  /** Optional external deep-link target triggered when student clicks a Gold Summary in Capitaine Chat */
  externalTarget?: (LessonGoldTarget & { nonce: number }) | null;
  /** Optional Screen 3 -> Screen 4 focus mode props */
  initialDomainId?: DomainId;
  initialChapterId?: ProgramChapterId;
  focusMode?: boolean;
  onChangeDomain?: () => void;
  subscriptionState?: SubscriptionState;
  onRequestUnlockChapter?: (chapterId: ProgramChapterId) => void;
  onSubscriptionInvalidated?: () => void;
  lessonUnderstandingRatings?: Record<string, LessonUnderstandingRating>;
  onRateLessonUnderstanding?: (
    chapterId: ProgramChapterId,
    rating: UnderstandingRatingValue,
  ) => void;
  /** Passe 2 — taille de police persistante (أ- / أ+ dans la barre de lecture). */
  fontScaleLevel?: FontScaleLevel;
  onStepFontScale?: (delta: 1 | -1) => void;
}

type StudioLens = 'summary' | 'visuals' | 'treasure';
type VisualSubView = 'visual_aide' | 'svg_studio';
type BacReferenceSection = 'bac' | 'textbook' | 'annual';

const EXTRA_REVIEWED_STORAGE_KEY = 'kunz_national_program_extra_reviewed_v1';

const ACCENT_DOT: Record<string, string> = {
  teal: '#0D9488',
  blue: '#2563EB',
  amber: '#D97706',
  violet: '#7C3AED',
  rose: '#E11D48',
  emerald: '#059669',
};

function loadExtraReviewed(): ProgramChapterId[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(EXTRA_REVIEWED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ProgramChapterId[]) : [];
  } catch {
    return [];
  }
}

export function LessonsView({
  completedLessons,
  flashcardReviews,
  lessonSm2Store = {},
  onRecordLessonSm2Review,
  onRemoveLessonSm2Record,
  onToggleLesson,
  onPracticeInTaalam,
  onLaunchUnitMethodo,
  externalTarget,
  initialDomainId = 'd1',
  initialChapterId = 'u1',
  focusMode = false,
  onChangeDomain,
  subscriptionState,
  onRequestUnlockChapter,
  onSubscriptionInvalidated,
  lessonUnderstandingRatings = {},
  onRateLessonUnderstanding,
  fontScaleLevel,
  onStepFontScale,
}: LessonsViewProps) {
  const [activeDomainId, setActiveDomainId] = useState<DomainId>(initialDomainId);
  const [activeChapterId, setActiveChapterId] =
    useState<ProgramChapterId>(initialChapterId);
  const [activeLens, setActiveLens] = useState<StudioLens>('summary');
  const [showOfficialProgression, setShowOfficialProgression] = useState(false);
  const [showDetailedNotes, setShowDetailedNotes] = useState(false);
  const [showBacReferenceDrawer, setShowBacReferenceDrawer] = useState(false);
  const [bacRefSection, setBacRefSection] = useState<BacReferenceSection>('bac');
  const [visualSubView, setVisualSubView] = useState<VisualSubView>('visual_aide');
  const [extraReviewed, setExtraReviewed] = useState<ProgramChapterId[]>(() =>
    loadExtraReviewed(),
  );
  const [selectedTextbookActivityNum, setSelectedTextbookActivityNum] =
    useState<string | null>(null);
  const [understandingModalOpen, setUnderstandingModalOpen] = useState(false);
  const annualOverview = useMemo(() => getAnnualProgressionOverview(), []);
  const [serverGateStatus, setServerGateStatus] = useState<
    'free' | 'checking' | 'authorized' | 'denied' | 'offline'
  >('free');
  const [serverLicenseSeal, setServerLicenseSeal] = useState<string | null>(null);
  const lessonContentRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    setActiveDomainId(initialDomainId);
    setActiveChapterId(initialChapterId);
  }, [initialDomainId, initialChapterId]);

  useEffect(() => {
    setUnderstandingModalOpen(false);
    setShowDetailedNotes(false);
    setShowOfficialProgression(false);
  }, [activeChapterId]);

  // Sync navigation whenever the student jumps to a unit from Capitaine Chatbot
  useEffect(() => {
    if (!externalTarget) return;
    setActiveDomainId(externalTarget.domainId);
    setActiveChapterId(externalTarget.chapterId);
    setActiveLens('summary');
  }, [externalTarget]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        EXTRA_REVIEWED_STORAGE_KEY,
        JSON.stringify(extraReviewed),
      );
    } catch {
      // Ignore storage errors in restricted environments
    }
  }, [extraReviewed]);

  const activeDomain = DOMAIN_MAP[activeDomainId];
  const domainChapters = getChaptersByDomain(activeDomainId);
  const chapter = getProgramChapter(activeChapterId);

  // Live server-authoritative entitlement check for every paid chapter (u4, u5, Domain 2 & Domain 3)
  useEffect(() => {
    if (FREE_TIER_CHAPTER_IDS.includes(chapter.id)) {
      setServerGateStatus('free');
      setServerLicenseSeal(null);
      return;
    }

    const locallyUnlocked =
      subscriptionState !== undefined &&
      isChapterUnlocked(chapter.id, subscriptionState);

    if (!locallyUnlocked) {
      setServerGateStatus('denied');
      setServerLicenseSeal(null);
      return;
    }

    let cancelled = false;
    setServerGateStatus('checking');
    setServerLicenseSeal(null);

    void verifyPremiumChapterOnServer(chapter.id).then((res) => {
      if (cancelled) return;
      if (res.authorized) {
        setServerGateStatus('authorized');
        setServerLicenseSeal(res.licenseSeal ?? null);
      } else if (res.networkUnavailable) {
        // VAGUE 3 (OFF-01): a network outage is NOT a revocation.
        // The entitlement stays intact and the vault is NEVER invalidated.
        setServerGateStatus('offline');
        setServerLicenseSeal(null);
      } else {
        setServerGateStatus('denied');
        setServerLicenseSeal(null);
        onSubscriptionInvalidated?.();
      }
    });

    return () => {
      cancelled = true;
    };
  }, [
    chapter.id,
    chapter.domainId,
    subscriptionState?.status,
    subscriptionState?.serverVerified,
    subscriptionState?.entitlementId,
    onSubscriptionInvalidated,
  ]);
  const chapterPlates = useMemo(
    () => getChapterPlates(activeChapterId),
    [activeChapterId],
  );
  const priority = chapter.linkedUnitId
    ? getUnitBacPriority(chapter.linkedUnitId)
    : null;
  const examBlueprints = getUnitExamBlueprints(chapter.id);
  const chapterTextbook = useMemo(
    () => getTextbookUnit(activeChapterId),
    [activeChapterId],
  );
  const conciseSummary = useMemo(
    () => buildConciseLessonSummary(chapter),
    [chapter],
  );

  const isChapterReviewed = (chId: ProgramChapterId): boolean => {
    const ch = getProgramChapter(chId);
    if (ch.domainId === 'd1' && ch.linkedUnitId) {
      return completedLessons.includes(ch.linkedUnitId);
    }
    return extraReviewed.includes(chId);
  };

  const handleToggleChapterReviewed = (chId: ProgramChapterId) => {
    const ch = getProgramChapter(chId);
    if (ch.domainId === 'd1' && ch.linkedUnitId) {
      onToggleLesson(ch.linkedUnitId);
      return;
    }
    const alreadyDone = extraReviewed.includes(chId);
    const nextExtra = alreadyDone
      ? extraReviewed.filter((id) => id !== chId)
      : [...extraReviewed, chId];
    setExtraReviewed(nextExtra);

    if (!alreadyDone) {
      onRecordLessonSm2Review?.(chId, 4);
    } else {
      onRemoveLessonSm2Record?.(chId);
    }

    // Keep core u6 completion in sync whenever any Domain 2 chapter is marked reviewed
    if (ch.domainId === 'd2' && ch.linkedUnitId) {
      const anyD2Done =
        nextExtra.includes('d2-photo') ||
        nextExtra.includes('d2-resp') ||
        nextExtra.includes('d2-bilan');
      const u6Marked = completedLessons.includes('u6');
      if (anyD2Done !== u6Marked) {
        onToggleLesson('u6');
      }
    }
  };

  const handleSelectDomain = (domainId: DomainId) => {
    if (
      subscriptionState &&
      !isDomainUnlocked(domainId, subscriptionState) &&
      onRequestUnlockChapter
    ) {
      onRequestUnlockChapter(DOMAIN_MAP[domainId].chapterIds[0]);
      return;
    }
    setActiveDomainId(domainId);
    const firstChapter = DOMAIN_MAP[domainId].chapterIds[0];
    setActiveChapterId(firstChapter);
    setSelectedTextbookActivityNum(null);
  };

  const handleSelectChapter = (chId: ProgramChapterId) => {
    if (
      subscriptionState &&
      !isChapterUnlocked(chId, subscriptionState) &&
      onRequestUnlockChapter
    ) {
      onRequestUnlockChapter(chId);
      return;
    }
    const targetChapter = getProgramChapter(chId);
    setActiveDomainId(targetChapter.domainId);
    setActiveChapterId(chId);
    setShowOfficialProgression(false);
    setSelectedTextbookActivityNum(null);
  };

  const handleMobileChapterSelect = (chapterId: string) => {
    handleSelectChapter(chapterId as ProgramChapterId);
    window.requestAnimationFrame(() => {
      const top = lessonContentRef.current?.getBoundingClientRect().top;
      if (top !== undefined) window.scrollTo({ top: window.scrollY + top, behavior: 'smooth' });
    });
  };

  const totalReviewedCount = PROGRAM_CHAPTERS.filter((ch) =>
    isChapterReviewed(ch.id),
  ).length;
  const isCurrentReviewed = isChapterReviewed(chapter.id);
  const isPaidChapter = !FREE_TIER_CHAPTER_IDS.includes(chapter.id);
  const isVerifyingServerGate = isPaidChapter && serverGateStatus === 'checking';
  const isCurrentChapterLocked =
    (subscriptionState !== undefined &&
      !isChapterUnlocked(chapter.id, subscriptionState)) ||
    (isPaidChapter && serverGateStatus === 'denied');

  return (
    <div className="space-y-3">
      {/* 1. Ultra-Slim 1-Line Focus Strip (Mobile horizontal scroll, zero multi-row chrome!) */}
      {focusMode ? (
        <div
          data-testid="lessons-focus-bar"
          className="hidden items-center justify-between gap-2 rounded-xl border border-stone-200 bg-white px-2.5 py-1.5 dark:border-slate-800 dark:bg-slate-900 lg:flex"
        >
          <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto py-0.5 [scrollbar-width:none]">
            {domainChapters.map((ch) => {
              const active = ch.id === activeChapterId;
              const locked =
                subscriptionState !== undefined &&
                !isChapterUnlocked(ch.id, subscriptionState);
              const done = isChapterReviewed(ch.id);
              return (
                <button
                  key={ch.id}
                  type="button"
                  data-testid={`chapter-tab-${ch.id}`}
                  data-locked={locked ? 'true' : 'false'}
                  onClick={() => handleSelectChapter(ch.id)}
                  className={`inline-flex min-h-[32px] shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-extrabold transition-colors ${
                    locked
                      ? 'text-stone-400 hover:bg-amber-50 hover:text-amber-800 dark:text-slate-500 dark:hover:bg-amber-950/30 dark:hover:text-amber-300'
                      : active
                        ? 'bg-stone-900 text-white dark:bg-teal-500 dark:text-slate-950'
                        : 'text-stone-600 hover:bg-stone-100 hover:text-stone-950 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                  }`}
                >
                  {locked && (
                    <Lock className="h-3 w-3 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                  )}
                  <span>{ch.shortAr}</span>
                  {done && !locked && (
                    <Check
                      className={`h-3 w-3 shrink-0 ${
                        active
                          ? 'text-emerald-400 dark:text-emerald-800'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>
          {onChangeDomain && (
            <button
              type="button"
              onClick={onChangeDomain}
              className="shrink-0 cursor-pointer whitespace-nowrap border-r border-stone-200 pr-2 text-xs font-extrabold text-teal-700 hover:underline dark:border-slate-800 dark:text-teal-400"
            >
              المجالات
            </button>
          )}
        </div>
      ) : (
      <section className="rounded-2xl border border-stone-200 bg-white p-3.5 shadow-xs sm:p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            <h1 className="text-base font-extrabold text-stone-950 sm:text-lg dark:text-white">
              المنهاج الوطني · 3 ثانوي علوم تجريبية
            </h1>
            <span className="text-xs font-semibold text-stone-500 dark:text-slate-400">
              3 مجالات رسمية · {getTotalProgramHours()} سا سنوياً
            </span>
          </div>
          <span
            data-testid="lessons-progress-count"
            className="text-xs font-extrabold text-teal-700 tabular-nums dark:text-teal-300"
          >
            {totalReviewedCount} / {PROGRAM_CHAPTERS.length} وحدات مراجعة
          </span>
        </div>

        {/* Row 1: 3 Official Ministry Domains (Trimesters 1, 2, 3) — Single row on mobile & desktop */}
        <div
          role="tablist"
          aria-label="المجالات الثلاثة الرسمية لمنهاج العلوم 3 ثانوي"
          className="grid grid-cols-3 gap-1.5"
        >
          {NATIONAL_DOMAINS.map((dom) => {
            const active = dom.id === activeDomainId;
            const domainLocked =
              subscriptionState !== undefined &&
              !isDomainUnlocked(dom.id, subscriptionState);
            const doneInDomain = dom.chapterIds.filter((id) =>
              isChapterReviewed(id),
            ).length;
            return (
              <button
                key={dom.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`domain-tab-${dom.id}`}
                data-locked={domainLocked ? 'true' : 'false'}
                onClick={() => handleSelectDomain(dom.id)}
                className={`flex min-h-[44px] cursor-pointer items-center justify-between gap-1.5 rounded-xl border px-2.5 py-1.5 text-right transition-colors sm:px-3 sm:py-2 ${
                  domainLocked
                    ? 'border-stone-200 bg-stone-50/80 text-stone-600 hover:border-amber-500/70 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400'
                    : active
                      ? 'border-teal-700 bg-teal-700 text-white shadow-xs dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                      : 'border-stone-200 bg-stone-50 text-stone-800 hover:bg-stone-100 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                <span className="min-w-0">
                  <span className="flex items-center gap-1 text-xs font-bold opacity-85 sm:gap-1.5 sm:text-xs">
                    {domainLocked && (
                      <Lock className="h-3 w-3 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                    )}
                    <span>{dom.codeAr}</span>
                    <span className="hidden sm:inline">·</span>
                    <span className="hidden sm:inline">{dom.trimesterAr}</span>
                    <span>·</span>
                    <span className="tabular-nums">{dom.hours}سا</span>
                  </span>
                  <span className="block truncate text-xs font-extrabold sm:hidden">
                    {dom.shortAr}
                  </span>
                  <span className="hidden truncate text-xs font-extrabold sm:block sm:text-sm">
                    {dom.titleAr}
                  </span>
                </span>
                <span
                  className={`hidden shrink-0 rounded-lg px-2 py-0.5 text-xs font-extrabold tabular-nums sm:inline-block ${
                    domainLocked
                      ? 'bg-amber-100/80 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                      : active
                        ? 'bg-white/20 text-white dark:bg-slate-950/20 dark:text-slate-950'
                        : 'bg-stone-200/80 text-stone-700 dark:bg-slate-700 dark:text-slate-200'
                  }`}
                >
                  {domainLocked ? 'مقفل' : `${doneInDomain}/${dom.chapterIds.length}`}
                </span>
              </button>
            );
          })}
        </div>

        {/* Row 2: Active Domain Units ONLY (2 to 5 clean pills — zero crowding!) */}
        <div
          role="tablist"
          aria-label={`وحدات ${activeDomain.titleAr}`}
          className={`mt-2 hidden gap-1.5 lg:grid ${
            domainChapters.length === 5
              ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5'
              : domainChapters.length === 3
                ? 'grid-cols-1 sm:grid-cols-3'
                : 'grid-cols-1 sm:grid-cols-2'
          }`}
        >
          {domainChapters.map((ch) => {
            const active = ch.id === activeChapterId;
            const done = isChapterReviewed(ch.id);
            const schedule = done
              ? getLessonSm2Schedule(ch.id, {
                  store: lessonSm2Store,
                  flashcardReviews,
                })
              : null;
            return (
              <div
                key={ch.id}
                className={`flex min-h-[42px] items-center justify-between gap-1.5 rounded-xl border px-2.5 py-1.5 text-right text-xs font-extrabold transition-colors ${
                  active
                    ? 'border-stone-900 bg-stone-900 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                    : 'border-stone-200 bg-white text-stone-800 hover:bg-stone-100 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`chapter-tab-${ch.id}`}
                  onClick={() => handleSelectChapter(ch.id)}
                  className="flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-1.5 text-right"
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: ACCENT_DOT[ch.accent] }}
                      aria-hidden="true"
                    />
                    <span className="truncate">{ch.shortAr}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1">
                    <span
                      className={`text-xs font-bold tabular-nums ${
                        active
                          ? 'text-stone-300 dark:text-slate-900'
                          : 'text-stone-400 dark:text-slate-500'
                      }`}
                    >
                      {ch.hours}سا
                    </span>
                    {done && (
                      <Check
                        className={`h-3.5 w-3.5 shrink-0 ${
                          active
                            ? 'text-emerald-400 dark:text-emerald-700'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                        aria-hidden="true"
                      />
                    )}
                  </span>
                </button>
                {schedule && (
                  <LessonSm2Bell
                    schedule={schedule}
                    unitTitleAr={ch.titleAr}
                    compact
                    onRecordReview={
                      onRecordLessonSm2Review
                        ? (q) => onRecordLessonSm2Review(ch.id, q)
                        : undefined
                    }
                    testId={`nav-lesson-sm2-bell-${ch.id}`}
                  />
                )}
              </div>
            );
          })}
        </div>
      </section>
      )}

      <MobileStickyPicker
        items={domainChapters.map((item, index) => ({
          id: item.id,
          shortLabel: item.shortAr,
          prefix: `${index + 1}.`,
          searchText: item.titleAr,
        }))}
        selectedId={activeChapterId}
        onSelect={handleMobileChapterSelect}
        ariaLabel={`وحدات ${activeDomain.titleAr}`}
        testIdPrefix="lesson-chapter"
        onNavigateToContent={() => {
          const top = lessonContentRef.current?.getBoundingClientRect().top;
          if (top !== undefined) window.scrollTo({ top: window.scrollY + top, behavior: 'smooth' });
        }}
      />

      {/* 2. Single-Viewport Active Unit Studio: 1 Clean 3-Step Path (1. افهم -> 2. شوف -> 3. تدرّب) */}
      {isVerifyingServerGate ? (
        <section
          data-testid="lesson-server-verifying"
          aria-live="polite"
          className="rounded-2xl border border-stone-200 bg-white p-8 text-center shadow-xs dark:border-slate-800 dark:bg-slate-900"
        >
          <DnaSpinner size="lg" className="mx-auto" />
          <p className="mt-3 text-sm font-extrabold text-stone-900 dark:text-white">
            جاري التحقق الآمن من صلاحية الاشتراك على الخادم...
          </p>
          <p className="mt-1 text-xs text-stone-500 dark:text-slate-400">
            يتم فحص التوقيع الرقمي وربط الجهاز قبل فتح {chapter.titleAr}.
          </p>
        </section>
      ) : isCurrentChapterLocked ? (
        <section
          ref={(node) => { lessonContentRef.current = node; }}
          data-testid="lesson-locked-gate"
          aria-label={`الوحدة المقفلة: ${chapter.titleAr}`}
          className="rounded-2xl border border-amber-300/80 bg-white p-6 text-right shadow-xs sm:p-8 dark:border-amber-500/35 dark:bg-slate-900"
        >
          <div className="mx-auto max-w-xl space-y-4">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                <Lock className="h-6 w-6" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs font-extrabold text-amber-700 dark:text-amber-400">
                  {chapter.code} · {chapter.officialUnitNum} · محمية باشتراك موثّق من الخادم
                </p>
                <h2 className="text-lg font-extrabold text-stone-950 sm:text-xl dark:text-white">
                  {chapter.titleAr}
                </h2>
              </div>
            </div>
            <p className="text-sm leading-relaxed text-stone-600 dark:text-slate-300">
              الوحدات 1 إلى 3 من المجال 1 (و1–و3) مجانية دائماً. فعّل اشتراكك
              السنوي ({formatDzd(ANNUAL_PLAN_PRICE_DZD)}) عبر رمز التفعيل الرسمي أو
              إرسال وصل بريدي موب / البطاقة الذهبية / CCP لفتح و4 (المناعة) و و5
              (الاتصال العصبي) والمجال 2 والمجال 3 بأمان.
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                data-testid="lesson-locked-unlock-btn"
                onClick={() => onRequestUnlockChapter?.(chapter.id)}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
              >
                <ShieldCheck className="h-4.5 w-4.5" aria-hidden="true" />
                <span>تفعيل الاشتراك السنوي ({formatDzd(ANNUAL_PLAN_PRICE_DZD)})</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveDomainId('d1');
                  setActiveChapterId('u1');
                }}
                className="inline-flex min-h-[44px] cursor-pointer items-center rounded-xl border border-stone-200 bg-stone-50 px-4 py-2 text-xs font-extrabold text-stone-800 hover:bg-stone-100 dark:hover:bg-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                العودة للمجال 1 المجاني
              </button>
            </div>
          </div>
        </section>
      ) : (
      <section
        ref={(node) => { lessonContentRef.current = node; }}
        aria-label={`درس ${chapter.titleAr}`}
        data-night-owl-card="true"
        className="min-w-0 max-w-full overflow-x-clip rounded-2xl border border-[#E2E8F0] bg-white p-3.5 shadow-sm sm:p-4 dark:border-[#1F2E35] dark:bg-[#111C21]"
      >
        {/* Compact Header: Title + Done Check + Discreet "مرجع الباك" + ONE 3-Step Tab Bar */}
        <div className="mb-3 space-y-2.5 border-b border-stone-100 pb-2.5 dark:border-slate-800">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-stone-600 dark:text-slate-300">
                <span className="font-extrabold text-stone-700 dark:text-slate-300">
                  {chapter.code} · {activeDomain.trimesterAr}
                </span>
                {priority && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span data-testid="unit-bac-weight" className="font-extrabold text-amber-800 tabular-nums dark:text-amber-300">
                      وزن الباك {priority.weightPct}%
                    </span>
                  </>
                )}
                {isPaidChapter && serverGateStatus === 'authorized' && serverLicenseSeal && (
                  <span
                    data-testid="lesson-server-verified-badge"
                    className="inline-flex items-center gap-1 font-extrabold text-emerald-700 dark:text-emerald-300"
                  >
                    <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                    <span>مرخّص</span>
                  </span>
                )}
                {isPaidChapter && serverGateStatus === 'offline' && (
                  <span
                    data-testid="lesson-offline-gate-badge"
                    className="inline-flex items-center gap-1 font-extrabold text-amber-700 dark:text-amber-300"
                  >
                    <WifiOff className="h-3 w-3" aria-hidden="true" />
                    <span>دون اتصال — تحقّق محلي</span>
                  </span>
                )}
              </div>
              <h2 className="mt-0.5 text-xl leading-[1.55] font-extrabold text-slate-950 sm:text-2xl dark:text-[#E6EEF0]">
                {chapter.titleAr}
              </h2>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-1.5">
              {fontScaleLevel && onStepFontScale && (
                <FontSizeStepper
                  fontScaleLevel={fontScaleLevel}
                  onStepFontScale={onStepFontScale}
                  contextLabelAr="في شريط قراءة الدرس"
                />
              )}
              <button
                type="button"
                data-testid="lesson-bac-reference-toggle"
                aria-expanded={showBacReferenceDrawer}
                onClick={() => setShowBacReferenceDrawer((v) => !v)}
                className={`inline-flex min-h-[44px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-extrabold transition-colors ${
                  showBacReferenceDrawer
                    ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                    : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <BookMarked className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>مرجع الباك</span>
                {showBacReferenceDrawer ? (
                  <ChevronUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                data-testid="lesson-toggle-reviewed-btn"
                aria-pressed={isCurrentReviewed}
                onClick={() => handleToggleChapterReviewed(chapter.id)}
                className={`inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-extrabold transition-colors ${
                  isCurrentReviewed
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-900 dark:border-emerald-400 dark:bg-emerald-500/15 dark:text-emerald-200'
                    : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isCurrentReviewed ? 'راجعتها ✓' : 'أتممتها'}</span>
              </button>
            </div>
          </div>

          {/* Discreet Closed-by-Default Drawer: مرجع الباك (Radar + Textbook + Annual Map) */}
          {showBacReferenceDrawer && (
            <div
              data-testid="lesson-bac-reference-drawer"
              className="space-y-3 rounded-xl border border-stone-200 bg-stone-50/80 p-3 dark:border-slate-800 dark:bg-slate-950/70"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-2 dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="bac-ref-btn-bac"
                    onClick={() => setBacRefSection('bac')}
                    className={`min-h-[32px] cursor-pointer whitespace-nowrap rounded-lg border px-2.5 py-1 text-xs font-extrabold transition-colors ${
                      bacRefSection === 'bac'
                        ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                        : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                    }`}
                  >
                    رادار الباك (5/7/8 ن)
                  </button>
                  <button
                    type="button"
                    data-testid="bac-ref-btn-textbook"
                    onClick={() => setBacRefSection('textbook')}
                    className={`min-h-[32px] cursor-pointer whitespace-nowrap rounded-lg border px-2.5 py-1 text-xs font-extrabold transition-colors ${
                      bacRefSection === 'textbook'
                        ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                        : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                    }`}
                  >
                    الكتاب المدرسي ({chapterTextbook.exercises.length} ت)
                  </button>
                  <button
                    type="button"
                    data-testid="bac-ref-btn-annual"
                    onClick={() => setBacRefSection('annual')}
                    className={`min-h-[32px] cursor-pointer whitespace-nowrap rounded-lg border px-2.5 py-1 text-xs font-extrabold transition-colors ${
                      bacRefSection === 'annual'
                        ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                        : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                    }`}
                  >
                    التدرج السنوي (3 فصول)
                  </button>
                </div>
                {isCurrentReviewed && (
                  <LessonSm2Bell
                    schedule={getLessonSm2Schedule(chapter.id, {
                      store: lessonSm2Store,
                      flashcardReviews,
                    })}
                    unitTitleAr={chapter.titleAr}
                    compact
                    onRecordReview={
                      onRecordLessonSm2Review
                        ? (q) => onRecordLessonSm2Review(chapter.id, q)
                        : undefined
                    }
                    testId="active-lesson-sm2-bell"
                  />
                )}
              </div>

              {bacRefSection === 'bac' && (
                <div data-testid="lens-panel-bac" className="space-y-3">
                  <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
                    {examBlueprints.map((ex) => (
                      <div
                        key={ex.exNumber}
                        className="rounded-xl border border-stone-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-stone-950 dark:text-white">
                            {ex.labelAr}
                          </span>
                          <span className="text-xs font-extrabold text-amber-800 tabular-nums dark:text-amber-300">
                            {ex.points} ن
                          </span>
                        </div>
                        <p className="mt-1 text-xs font-medium leading-snug text-stone-700 dark:text-slate-300">
                          {ex.exampleForUnitAr}
                        </p>
                      </div>
                    ))}
                  </div>
                  {chapter.inspectorNoteAr && (
                    <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/80 px-3 py-2 dark:border-amber-500/30 dark:bg-amber-500/10">
                      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden="true" />
                      <p className="text-xs font-bold leading-snug text-amber-950 dark:text-amber-100">
                        {chapter.inspectorNoteAr}
                      </p>
                    </div>
                  )}
                  <Suspense fallback={<WorkspaceChunkFallback labelAr="جاري تحميل السلسلة الفضية..." />}>
                    <SilverSeriesCasesPanel chapterId={chapter.id} compact />
                  </Suspense>
                </div>
              )}

              {bacRefSection === 'textbook' && (
                <div data-testid="lens-panel-textbook" className="min-w-0 max-w-full">
                  <Suspense fallback={<WorkspaceChunkFallback labelAr="جاري فتح أنشطة الكتاب المدرسي..." />}>
                    <TextbookAlignmentPanel
                      chapterId={chapter.id}
                      initialActivityNum={selectedTextbookActivityNum}
                    />
                  </Suspense>
                </div>
              )}

              {bacRefSection === 'annual' && (
                <div data-testid="annual-progression-panel" className="grid grid-cols-1 gap-2.5 lg:grid-cols-3">
                  {annualOverview.trimesters.map((trim) => {
                    const domainLocked =
                      subscriptionState !== undefined &&
                      !isDomainUnlocked(trim.domainId, subscriptionState);
                    return (
                      <div
                        key={trim.domainId}
                        className="rounded-xl border border-stone-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900"
                      >
                        <div className="flex items-center justify-between gap-2 border-b border-stone-100 pb-1.5 dark:border-slate-800">
                          <span className="text-xs font-extrabold text-teal-700 tabular-nums dark:text-teal-400">
                            {trim.trimesterAr} · {trim.totalHours} سا · {trim.domainTitleAr}
                          </span>
                          {domainLocked && (
                            <Lock className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                          )}
                        </div>
                        <div className="mt-2 space-y-1">
                          {trim.chapters.map((ch) => (
                            <button
                              key={ch.chapterId}
                              type="button"
                              data-testid={`annual-map-ch-${ch.chapterId}`}
                              onClick={() => {
                                handleSelectChapter(ch.chapterId);
                                if (!domainLocked) {
                                  setActiveLens('summary');
                                  setShowOfficialProgression(true);
                                  setShowBacReferenceDrawer(false);
                                }
                              }}
                              className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-stone-200 bg-stone-50/70 px-2.5 py-1.5 text-right text-xs font-bold text-stone-800 hover:bg-stone-100 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-200 dark:hover:bg-slate-800"
                            >
                              <span className="truncate">{ch.officialUnitNum}: {ch.shortAr}</span>
                              <span className="shrink-0 text-xs font-extrabold text-stone-500 tabular-nums dark:text-slate-400">
                                {ch.officialHours}سا
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ONE SINGLE 3-STEP LINEAR PATH: 1. موجز وهادف -> 2. المخطط -> 3. تدرّب */}
          <div
            role="tablist"
            aria-label="مسار الدرس في 3 خطوات"
            className="grid grid-cols-3 gap-1 rounded-xl border border-stone-200 bg-stone-100/80 p-1 dark:border-slate-800 dark:bg-slate-950/70"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeLens === 'summary'}
              data-testid="lens-tab-summary"
              onClick={() => setActiveLens('summary')}
              className={`inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-extrabold whitespace-nowrap transition-colors ${
                activeLens === 'summary'
                  ? 'bg-teal-700 text-white shadow-xs dark:bg-teal-500 dark:text-slate-950'
                  : 'text-stone-600 hover:text-stone-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>1. الموجز</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeLens === 'visuals'}
              data-testid="lens-tab-visuals"
              onClick={() => setActiveLens('visuals')}
              className={`inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-extrabold whitespace-nowrap transition-colors ${
                activeLens === 'visuals'
                  ? 'bg-teal-700 text-white shadow-xs dark:bg-teal-500 dark:text-slate-950'
                  : 'text-stone-600 hover:text-stone-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Network className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>2. المخطط</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeLens === 'treasure'}
              data-testid="lens-tab-treasure"
              onClick={() => setActiveLens('treasure')}
              className={`inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-extrabold whitespace-nowrap transition-colors ${
                activeLens === 'treasure'
                  ? 'bg-teal-700 text-white shadow-xs dark:bg-teal-500 dark:text-slate-950'
                  : 'text-stone-600 hover:text-stone-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <FlaskConical className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>3. تدرّب</span>
            </button>
          </div>
        </div>

        {/* ==================== STEP 1: موجز وهادف (Main Headings + Methodology Summary ONLY by default) ==================== */}
        {activeLens === 'summary' && (
          <div data-testid="lens-panel-summary" className="space-y-3">
            {showOfficialProgression ? (
              <div className="space-y-2.5">
                <button
                  type="button"
                  data-testid="summary-back-to-quick"
                  onClick={() => setShowOfficialProgression(false)}
                  className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg border border-stone-200 bg-stone-50 px-3 py-1 text-xs font-extrabold text-stone-800 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <span>← العودة للموجز الهادف</span>
                </button>
                <Suspense fallback={<WorkspaceChunkFallback labelAr="جاري فتح التدرج الوزاري..." />}>
                  <MinistryProgressionStepper
                    chapterId={chapter.id}
                    chapterTitleAr={chapter.titleAr}
                    onOpenVisualAide={() => {
                      setActiveLens('visuals');
                      setVisualSubView('visual_aide');
                    }}
                    onOpenTreasure={() => setActiveLens('treasure')}
                    onOpenTextbook={() => {
                      setBacRefSection('textbook');
                      setShowBacReferenceDrawer(true);
                    }}
                    onLaunchMethodoDrill={() =>
                      onLaunchUnitMethodo(chapter.relatedDrillId, chapter.titleAr)
                    }
                  />
                </Suspense>
              </div>
            ) : (
            <>
              {/* Focused 2-Block Concise Layout: ONLY Main Headings + Methodology Summary */}
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
                {/* Block 1 (5 cols): Main Lesson Headings ONLY — Clean scannable skeleton */}
                <div
                  data-testid="lesson-main-headings"
                  className="min-w-0 rounded-xl border border-stone-200 bg-stone-50/70 p-3.5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-950/60"
                >
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <h3 className="text-xs font-extrabold text-stone-800 sm:text-sm dark:text-slate-100">
                      العناوين الرئيسية للدرس
                    </h3>
                    <span className="text-xs font-bold text-stone-500 tabular-nums dark:text-slate-400">
                      {conciseSummary.mainHeadingsAr.length} محاور
                    </span>
                  </div>
                  <ol className="space-y-2">
                    {conciseSummary.mainHeadingsAr.map((heading, idx) => (
                      <li
                        key={heading}
                        className="flex items-center gap-2.5 rounded-lg border border-stone-200/80 bg-white px-3 py-2.5 dark:border-slate-800 dark:bg-slate-900"
                      >
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-stone-900 text-xs font-extrabold text-white tabular-nums dark:bg-teal-500 dark:text-slate-950">
                          {idx + 1}
                        </span>
                        <span className="text-xs font-extrabold leading-snug text-stone-950 sm:text-sm dark:text-white">
                          {heading}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>

                {/* Block 2 (7 cols): Focused Methodology Summary ONLY */}
                <div
                  data-testid="lesson-methodology-summary"
                  className="min-w-0 flex flex-col justify-between gap-3 rounded-xl border border-teal-200/80 bg-teal-50/40 p-3.5 lg:col-span-7 dark:border-teal-500/30 dark:bg-teal-950/20"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="flex items-center gap-1.5 text-xs font-extrabold text-teal-900 sm:text-sm dark:text-teal-200">
                        <KeyRound className="h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                        <span>ملخص المنهجية في الباك</span>
                      </h3>
                      <span className="text-xs font-bold text-teal-700 dark:text-teal-300">
                        موجز وهادف
                      </span>
                    </div>

                    <p className="text-xs font-bold leading-relaxed text-stone-900 sm:text-sm dark:text-slate-100">
                      {conciseSummary.methodologySummary.examApproachAr}
                    </p>

                    <div className="space-y-1.5">
                      <span className="block text-xs font-extrabold text-stone-600 dark:text-slate-400">
                        الكلمات المفتاحية للمصحّح:
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {conciseSummary.methodologySummary.keywordsAr.map((kw) => (
                          <span
                            key={kw}
                            className="inline-flex items-center rounded-lg border border-teal-200 bg-white px-2.5 py-1 text-xs font-extrabold text-teal-900 dark:border-teal-500/35 dark:bg-slate-900 dark:text-teal-200"
                          >
                            {kw}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-start gap-2 rounded-lg border border-rose-200/90 bg-rose-50/80 px-3 py-2 dark:border-rose-500/30 dark:bg-rose-950/30">
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400"
                      aria-hidden="true"
                    />
                    <p className="text-xs font-bold leading-snug text-rose-950 dark:text-rose-100">
                      <span className="font-extrabold text-rose-700 dark:text-rose-300">
                        تجنّب هذا الفخ:{' '}
                      </span>
                      {conciseSummary.methodologySummary.trapToAvoidAr}
                    </p>
                  </div>
                </div>
              </div>

              {/* Optional Progressive Disclosure + Direct Capitaine Lesson Link */}
              <div className="border-t border-stone-100 pt-2.5 dark:border-slate-800">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    data-testid="lesson-toggle-details-btn"
                    aria-expanded={showDetailedNotes}
                    onClick={() => setShowDetailedNotes((v) => !v)}
                    className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-extrabold text-stone-700 transition-colors hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <span>
                      {showDetailedNotes
                        ? 'إخفاء الشرح المفصّل'
                        : 'عرض الشرح المفصّل والتدرج الرسمي (اختياري)'}
                    </span>
                    {showDetailedNotes ? (
                      <ChevronUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    )}
                  </button>

                  <BoutonMorchid
                    origine={`lesson-${chapter.id}`}
                    label="اسأل كوتش سينا عن هذا الدرس"
                    question={`اشرح لي وحدة ${chapter.titleAr} بأسلوب موجز وهادف للبكالوريا`}
                  />
                </div>

                {showDetailedNotes && (
                  <div
                    data-testid="lesson-detailed-notes-panel"
                    className="mt-3 space-y-3 rounded-xl border border-stone-200 bg-stone-50/60 p-3 dark:border-slate-800 dark:bg-slate-950/60"
                  >
                    <Prereq2AsDiagnosticBanner chapterId={chapter.id} />

                    <div className="flex items-start gap-2.5 rounded-xl border border-teal-200/70 bg-teal-50/50 p-3 dark:border-teal-500/25 dark:bg-teal-500/10">
                      <CaptainAvatar size="sm" className="mt-0.5 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <span className="block text-xs font-extrabold text-teal-800 dark:text-teal-300">
                          الزبدة بالدارجة
                        </span>
                        <p className="mt-0.5 text-xs font-medium leading-relaxed text-stone-900 sm:text-sm dark:text-slate-100">
                          {chapter.summaryDarija}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                      <div className="space-y-1.5">
                        <span className="block text-xs font-extrabold text-stone-600 dark:text-slate-400">
                          شرح كل محور بالتفصيل:
                        </span>
                        {chapter.chainSteps.map((step, i) => (
                          <div
                            key={step.title}
                            className="rounded-lg border border-stone-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-900"
                          >
                            <span className="block text-xs font-extrabold text-stone-950 dark:text-white">
                              {i + 1}. {step.title.replace(/^\d+\.\s*/, '')}
                            </span>
                            <p className="mt-0.5 text-xs leading-relaxed text-stone-700 dark:text-slate-300">
                              {step.detail}
                            </p>
                          </div>
                        ))}
                      </div>

                      <div className="space-y-1.5">
                        <span className="block text-xs font-extrabold text-stone-600 dark:text-slate-400">
                          تعريف المصطلحات المفتاحية:
                        </span>
                        <div className="divide-y divide-stone-200 rounded-lg border border-stone-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
                          {chapter.keyTerms.map((item) => (
                            <div key={item.term} className="p-2.5">
                              <span className="block text-xs font-extrabold text-teal-800 dark:text-teal-300">
                                {item.term}
                              </span>
                              <p className="mt-0.5 text-xs leading-snug text-stone-700 dark:text-slate-300">
                                {item.def}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="flex justify-end pt-1">
                      <button
                        type="button"
                        data-testid="summary-mode-progression"
                        onClick={() => setShowOfficialProgression(true)}
                        className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-extrabold text-stone-800 transition-colors hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <Route className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                        <span>فتح التدرج الرسمي والمنهاج</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
            )}
          </div>
        )}

        {/* ==================== STEP 2: شوف (Visual Diagram + Interactive SVG, Zero Nested Tablist) ==================== */}
        {activeLens === 'visuals' && (
          <div data-testid="lens-panel-visuals" className="min-w-0 max-w-full space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-stone-700 dark:text-slate-300">
                {visualSubView === 'visual_aide' ? 'رسم ومخطط الدرس المركّز' : 'المخطط والمنحنى التفاعلي'}
              </span>
              <button
                type="button"
                data-testid="visual-toggle-mode-btn"
                onClick={() =>
                  setVisualSubView((v) => (v === 'visual_aide' ? 'svg_studio' : 'visual_aide'))
                }
                className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-stone-200 bg-stone-50 px-3 py-1 text-xs font-extrabold text-stone-800 transition-colors hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <span>
                  {visualSubView === 'visual_aide'
                    ? 'بدّل للمخطط التفاعلي'
                    : 'العودة للرسم المركّز'}
                </span>
              </button>
            </div>

            {visualSubView === 'visual_aide' ? (
              <VisualAide chapterId={chapter.id} chapterTitleAr={chapter.titleAr} />
            ) : (
              <Suspense fallback={<WorkspaceChunkFallback labelAr="جاري تجهيز المخطط التفاعلي..." />}>
                {isGeologyChapter(chapter.id) ? (
                  <GeologySvgViz chapterId={chapter.id} />
                ) : chapter.linkedUnitId ? (
                  <ScientificVisualStudio
                    unitId={chapter.linkedUnitId}
                    initialSchemaSubMode={chapter.defaultSchemaSubMode}
                    initialGraphSubMode={chapter.defaultGraphSubMode}
                    embedded
                  />
                ) : null}
              </Suspense>
            )}

            {chapterPlates.length > 0 && (
              <CompactPlateStrip
                plate={chapterPlates[0]}
                extraPlates={chapterPlates.slice(1)}
                labelAr={`وثائق الوحدة العلمية (${chapterPlates.length})`}
                compact
                testId="lesson-summary-plate"
              />
            )}

            <div className="flex justify-end border-t border-stone-100 pt-2.5 dark:border-slate-800">
              <button
                type="button"
                data-testid="lesson-next-to-practice"
                onClick={() => setActiveLens('treasure')}
                className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
              >
                <span>الخطوة التالية: 3. تدرّب الآن</span>
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* ==================== STEP 3: تدرّب (Direct Practice from Treasure + High-ROI Pain-Point Drills) ==================== */}
        {activeLens === 'treasure' && (
          <div data-testid="lens-panel-treasure" className="min-w-0 max-w-full space-y-3">
            <UnitPainPointDrillsPanel chapterId={chapter.id} />
            <Suspense fallback={<WorkspaceChunkFallback labelAr="جاري تحميل تمارين الوحدة..." />}>
              <LessonBooksTreasurePanel
                chapterId={chapter.id}
                chapterTitleAr={chapter.titleAr}
              />
            </Suspense>
          </div>
        )}

        {/* Bottom Cross-Rubrique Action Bar + Self-Understanding Rating */}
        <div className="mt-3.5 flex flex-col gap-2 border-t border-stone-100 pt-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between dark:border-slate-800">
          {(() => {
            const currentRating = lessonUnderstandingRatings[chapter.id] ?? null;
            const needsReview = currentRating !== null && currentRating.rating <= 3;
            return (
              <button
                type="button"
                data-testid="lesson-rate-understanding-btn"
                onClick={() => setUnderstandingModalOpen(true)}
                className={`inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 py-2 text-sm font-extrabold transition-colors ${
                  currentRating === null
                    ? 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 dark:border-amber-500/45 dark:bg-amber-500/15 dark:text-amber-200 dark:hover:bg-amber-500/25'
                    : needsReview
                      ? 'border-amber-400 bg-amber-100/90 text-amber-950 hover:bg-amber-200/80 dark:border-amber-500/60 dark:bg-amber-500/20 dark:text-amber-100'
                      : 'border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100 dark:border-emerald-500/45 dark:bg-emerald-500/15 dark:text-emerald-200'
                }`}
              >
                <Star
                  className={`h-4 w-4 shrink-0 ${
                    currentRating !== null ? 'fill-current' : ''
                  }`}
                  aria-hidden="true"
                />
                <span>
                  {currentRating === null
                    ? 'تقييم فهمي'
                    : `تقييم فهمي (${currentRating.rating}/5)`}
                </span>
              </button>
            );
          })()}

          <button
            type="button"
            onClick={() => onPracticeInTaalam(chapter.linkedUnitId ?? 'u1')}
            className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-2 text-sm font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
          >
            <Zap className="h-4 w-4" aria-hidden="true" />
            <span>
              {chapter.linkedUnitId
                ? `اختبر روحك في «تدرّب» (${chapter.shortAr})`
                : 'تدرّب الآن (مراجعة الباك الشاملة)'}
            </span>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onLaunchUnitMethodo(chapter.relatedDrillId, chapter.titleAr)}
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm font-extrabold text-stone-900 transition-colors hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            <KeyRound className="h-4 w-4 text-teal-700 dark:text-teal-300" aria-hidden="true" />
            <span>طبّق المنهجية عليها</span>
          </button>
        </div>
      </section>
      )}

      <LessonUnderstandingModal
        isOpen={understandingModalOpen && !isCurrentChapterLocked}
        chapterTitleAr={chapter.titleAr}
        chapterCodeAr={chapter.code}
        initialRating={lessonUnderstandingRatings[chapter.id]?.rating ?? null}
        onSave={(rating) => {
          onRateLessonUnderstanding?.(chapter.id, rating);
          setUnderstandingModalOpen(false);
        }}
        onClose={() => setUnderstandingModalOpen(false)}
      />
    </div>
  );
}
