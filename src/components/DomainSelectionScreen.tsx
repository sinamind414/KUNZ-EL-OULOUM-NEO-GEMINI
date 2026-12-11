// src/components/DomainSelectionScreen.tsx
// Lazy-loaded Screen 3 (Domain / Chapter / Mode drill-down) split from GuidedFlowScreens
// to reduce initial startup bundle size.

import {
  ArrowLeft,
  BookCheck,
  BookOpen,
  Brain,
  Bug,
  CheckCircle2,
  Clock,
  Compass,
  FileSearch,
  FlaskConical,
  GitMerge,
  Layers,
  Lock,
  LockOpen,
  Play,
  RotateCcw,
  Scissors,
  Star,
  Target,
  Zap,
} from 'lucide-react';
import {
  getLessonUnderstandingRating,
  getSuggestedReviewLessons,
  type AppRubrique,
  type CurriculumProgress,
  type TaalamMode,
  type UnitId,
} from '../lib/curriculumEngine';
import { CAHIER_METHODOLOGIE } from '../lib/cahierCorpus';
import {
  DOMAIN_MAP,
  NATIONAL_DOMAINS,
  PROGRAM_CHAPTERS,
  getChaptersByDomain,
  getProgramChapter,
  type DomainId,
  type ProgramChapterId,
} from '../data/nationalProgramData';
import {
  META_MANTRA,
  ROADMAP_DAYS,
  TOTAL_BAC_DAYS,
  computeRadarAverageScore,
  type ChecklistId,
  type RoadmapDay,
  type UserMethodoState,
} from '../lib/methodoEngine';
import { SILVER_METHODO_ACTIVE_EXERCISES } from '../data/silverMethodoExercises';
import {
  getAllowedDomainsForLevel,
  getAllowedUnitsForLevel,
  getLevelConfig,
  type DomainDrillStep,
  type ManhadjiyaStep,
  type StudentLevelId,
} from '../lib/guidedFlow';
import {
  getPhaseResourceCounts,
  getScopeBadgeLabelAr,
  type ProgramPhaseScope,
} from '../lib/programPhases';
import {
  getLessonSm2Schedule,
  type LessonSm2Store,
} from '../lib/lessonSm2Schedule';
import type { QualiteSm2 } from '../lib/sm2';
import { LessonSm2Bell } from './LessonSm2Bell';
import { ProgramPhaseSelector } from './ProgramPhaseSelector';
import {
  ANNUAL_PLAN_PRICE_DZD,
  FREE_TIER_CHAPTER_IDS,
  formatDzd,
  isChapterUnlocked,
  isDomainUnlocked,
  type SubscriptionState,
} from '../lib/subscriptionEngine';
import {
  GEOLOGY_ANNUAL_PROGRESSION_ALERT,
  getAllowedChaptersForLevel,
} from '../lib/bacStreamAndMastery';
import { ZERO_IMPASSE_PEDAGOGICAL_ALERT } from '../lib/methodologyLibraryConfig';


/* ============================================================================
 * SCREEN 3: DOMAIN / AXIS SELECTION (Tailored per Rubrique, Zero Scroll)
 * ========================================================================== */
interface DomainSelectionScreenProps {
  levelId: StudentLevelId;
  onChangeLevel?: (nextLevel: StudentLevelId) => void;
  rubrique: AppRubrique;
  domainDrillStep: DomainDrillStep;
  methodoState: UserMethodoState;
  curriculumProgress: CurriculumProgress;
  extraReviewedChapters?: ProgramChapterId[];
  lessonSm2Store?: LessonSm2Store;
  onRecordLessonSm2Review?: (chapterId: ProgramChapterId, quality: QualiteSm2) => void;
  selectedLessonDomain: DomainId;
  selectedTaalamUnit: UnitId | 'all';
  programScope: ProgramPhaseScope;
  onChangeProgramScope: (scope: ProgramPhaseScope) => void;
  onChangeLessonDomain: (domainId: DomainId) => void;
  onEnterLessonDomain: (domainId: DomainId) => void;
  onEnterTaalamDomain: (domainId: DomainId) => void;
  onEnterTaalamChapter: (
    domainId: DomainId,
    chapterId: ProgramChapterId | 'all_in_domain',
  ) => void;
  onChangeTaalamUnit: (unit: UnitId | 'all') => void;
  onSelectLessonChapter: (domainId: DomainId, chapterId: ProgramChapterId) => void;
  onSelectTaalamLaunch: (unit: UnitId | 'all', mode: TaalamMode) => void;
  onStartTodayMethodo: (day: RoadmapDay) => void;
  onStartTargetedChecklist: (checklistId: ChecklistId) => void;
  onOpenManhadjiyaWorkspace: (
    step: ManhadjiyaStep,
    options?: {
      showCompass?: boolean;
      showRoadmap?: boolean;
      showTimedSim?: boolean;
    },
  ) => void;
  subscriptionState?: SubscriptionState;
  onRequestUnlockChapter?: (chapterId: ProgramChapterId) => void;
}

export function DomainSelectionScreen({
  levelId,
  rubrique,
  domainDrillStep,
  methodoState,
  curriculumProgress,
  extraReviewedChapters = [],
  lessonSm2Store = {},
  onRecordLessonSm2Review,
  selectedLessonDomain,
  selectedTaalamUnit,
  programScope,
  onChangeProgramScope,
  onChangeLessonDomain,
  onEnterLessonDomain,
  onEnterTaalamDomain,
  onEnterTaalamChapter,
  onChangeTaalamUnit,
  onSelectLessonChapter,
  onSelectTaalamLaunch,
  onStartTodayMethodo,
  onStartTargetedChecklist,
  onOpenManhadjiyaWorkspace,
  subscriptionState,
  onRequestUnlockChapter,
}: DomainSelectionScreenProps) {

  const allowedDomainIds = getAllowedDomainsForLevel(levelId);
  const allowedChapterIds = getAllowedChaptersForLevel(levelId);
  const allowedDomains = NATIONAL_DOMAINS.filter((d) =>
    allowedDomainIds.includes(d.id),
  );
  const effectiveDomainId: DomainId = allowedDomainIds.includes(
    selectedLessonDomain,
  )
    ? selectedLessonDomain
    : allowedDomainIds[0] ?? 'd1';

  const allowedUnitIds = getAllowedUnitsForLevel(levelId);
  const phaseCounts = getPhaseResourceCounts(
    programScope.domainId,
    programScope.chapterId,
  );
  const activeScopeLabel = getScopeBadgeLabelAr(programScope);
  // Keep legacy props referenced cleanly
  void selectedTaalamUnit;
  void onChangeTaalamUnit;

  /* ------------------------------------------------------------------------
   * 3A. EL MANHADJIA (PRIORITY #1): Phase-by-Phase Methodology Launchpad (Domains 1 -> 3)
   * ---------------------------------------------------------------------- */
  if (rubrique === 'manhadjiya') {
    const todayDay =
      ROADMAP_DAYS.find((d) => d.day === methodoState.current_day) ??
      ROADMAP_DAYS[0];
    const radarAvg = computeRadarAverageScore(methodoState.radar_scores);

    return (
      <section
        data-testid="screen-domain-manhadjiya"
        aria-label="اختيار المجال والوحدة لمحور المنهجية"
        className="mx-auto max-w-4xl space-y-4 py-0.5"
      >
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div className="space-y-1">
            <p className="text-xs font-extrabold text-teal-700 dark:text-teal-400">
              الخطوة 3 من 4 · المنهجية حسب التدرّج المدرسي ({META_MANTRA.join(' ← ')})
            </p>
            <h1 className="text-2xl font-extrabold tracking-tight text-stone-950 sm:text-3xl dark:text-white">
              اختر المجال والوحدة التي تراجعها الآن
            </h1>
          </div>
          <span className="text-xs font-extrabold text-stone-500 tabular-nums dark:text-slate-400">
            رادارك الحالي: {radarAvg}% · اليوم {todayDay.day}/{TOTAL_BAC_DAYS}
          </span>
        </div>

        {/* Phase-by-Phase School Curriculum Picker (Domains 1 -> 2 -> 3 & Official Units) */}
        <ProgramPhaseSelector
          scope={programScope}
          onChangeScope={onChangeProgramScope}
          allowedDomains={allowedDomainIds}
          allowedChapterIds={allowedChapterIds}
          completedLessons={curriculumProgress.completed_lessons}
          subscriptionState={subscriptionState}
          onRequestUnlockChapter={onRequestUnlockChapter}
          context="manhadjiya"
          variant="card"
          testIdPrefix="manhadjiya-screen-phase"
        />

        {/* Primary Guided Step: Today's 3-Minute Challenge */}
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-teal-700/30 bg-teal-50/70 p-4 sm:flex-row sm:items-center sm:p-5 dark:border-teal-500/35 dark:bg-teal-950/30">
          <div className="min-w-0 space-y-1">
            <p className="text-xs font-extrabold text-teal-800 dark:text-teal-300">
              الموصى به الآن · اليوم {todayDay.day} من {TOTAL_BAC_DAYS} · 3 دقايق فقط
            </p>
            <h2 className="text-lg font-extrabold text-stone-950 sm:text-xl dark:text-white">
              {todayDay.title_ar}
            </h2>
            <p className="text-xs leading-relaxed text-stone-600 dark:text-slate-300">
              ابدأ التمرين التفاعلي مباشرة دون الحاجة لتصفح الجدول، أو افتح خطة الـ 100 يوم الكاملة.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="manhadjiya-start-today-btn"
              onClick={() => onStartTodayMethodo(todayDay)}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              <span>ابدأ تحدّي اليوم</span>
            </button>
            <button
              type="button"
              data-testid="manhadjiya-open-roadmap-btn"
              onClick={() =>
                onOpenManhadjiyaWorkspace('apply', { showRoadmap: true })
              }
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-4 py-2 text-xs font-extrabold text-stone-800 transition-colors hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <Target className="h-4 w-4" aria-hidden="true" />
              <span>خطة 100 يوم</span>
            </button>
          </div>
        </div>

        {/* 3 Core Mechanical Methodology Actions (اصطد ← استغل ← اربط) */}
        <div className="space-y-2.5">
          <h2 className="text-xs font-extrabold text-stone-500 dark:text-slate-400">
            المهارات الثلاث الحاسمة في ورقة البكالوريا
          </h2>

          <div
            data-testid="manhadjiya-domain-core-tools"
            className="grid grid-cols-1 gap-3 sm:grid-cols-3"
          >
            <button
              type="button"
              data-testid="domain-methodo-decompose"
              onClick={() => onOpenManhadjiyaWorkspace('understand')}
              className="group flex min-h-[128px] cursor-pointer flex-col justify-between rounded-2xl border border-stone-200 bg-white p-4 text-right transition-all hover:border-amber-500/70 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-amber-400/60"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                  <Scissors className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="text-xs font-extrabold text-stone-400 dark:text-slate-500">
                  1 · اصطد
                </span>
              </div>
              <div className="pt-3">
                <span className="block text-base font-extrabold text-stone-950 dark:text-white">
                  فكّك التعليمات
                </span>
                <span className="mt-1 block text-xs leading-relaxed text-stone-600 dark:text-slate-300">
                  الصق أي تعليمة باك لتحصل فوراً على الخطوات المطلوبة في التنقيط.
                </span>
              </div>
            </button>

            <button
              type="button"
              data-testid="domain-methodo-exploit"
              onClick={() => onStartTargetedChecklist('chk_analyse')}
              className="group flex min-h-[132px] cursor-pointer flex-col justify-between rounded-2xl border border-stone-200 bg-white p-4 text-right transition-all hover:border-teal-500/70 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-teal-400/60"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-100 text-teal-800 dark:bg-teal-500/20 dark:text-teal-300">
                  <FileSearch className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="text-xs font-extrabold text-stone-400 dark:text-slate-500">
                  2 · استغل
                </span>
              </div>
              <div className="pt-3">
                <span className="block text-base font-extrabold text-stone-950 dark:text-white">
                  استغل الوثائق
                </span>
                <span className="mt-1 block text-xs leading-relaxed text-stone-600 dark:text-slate-300">
                  تدريب فوري على قراءة المنحنيات والجداول واستخراج الدليل العلمي.
                </span>
              </div>
            </button>

            <button
              type="button"
              data-testid="domain-methodo-synthesize"
              onClick={() => onStartTargetedChecklist('chk_complex_validate')}
              className="group flex min-h-[132px] cursor-pointer flex-col justify-between rounded-2xl border border-stone-200 bg-white p-4 text-right transition-all hover:border-violet-500/70 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-violet-400/60"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-100 text-violet-800 dark:bg-violet-500/20 dark:text-violet-300">
                  <GitMerge className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="text-xs font-extrabold text-stone-400 dark:text-slate-500">
                  3 · اربط
                </span>
              </div>
              <div className="pt-3">
                <span className="block text-base font-extrabold text-stone-950 dark:text-white">
                  اربط النتائج
                </span>
                <span className="mt-1 block text-xs leading-relaxed text-stone-600 dark:text-slate-300">
                  تدرّب على التركيب والمصادقة على الفرضيات بإجابة نموذجية 18/20.
                </span>
              </div>
            </button>
          </div>
        </div>

        {/* Clean Secondary Access Strip: Timed BAC Exam Simulations, Exercises Notebook, Compass & 2-Layer Grader */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <button
            type="button"
            data-testid="domain-methodo-timed-sim"
            onClick={() =>
              onOpenManhadjiyaWorkspace('apply', { showTimedSim: true })
            }
            className="flex min-h-[54px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-teal-600/45 bg-teal-50/75 px-4 py-3 text-right transition-colors hover:border-teal-700 hover:bg-teal-50 dark:border-teal-400/45 dark:bg-teal-950/35 dark:hover:border-teal-300 dark:hover:bg-teal-950/55"
          >
            <span className="flex items-center gap-2.5">
              <Clock
                className="h-4.5 w-4.5 shrink-0 text-teal-700 dark:text-teal-300"
                aria-hidden="true"
              />
              <span>
                <span className="block text-sm font-extrabold text-stone-950 dark:text-white">
                  محاكاة الباك الزمنية (4سا30)
                </span>
                <span className="block text-xs text-stone-600 dark:text-slate-300">
                  30 د اختيار (ت3←ت2←ت1) + 45 د + 1سا15 + 2سا00
                </span>
              </span>
            </span>
            <ArrowLeft className="h-4 w-4 shrink-0 text-teal-700 dark:text-teal-300" aria-hidden="true" />
          </button>

          <button
            type="button"
            data-testid="domain-methodo-exercises"
            onClick={() => onOpenManhadjiyaWorkspace('apply')}
            className="flex min-h-[54px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-teal-700/35 bg-teal-50/40 px-4 py-3 text-right transition-colors hover:border-teal-700 dark:border-teal-500/35 dark:bg-teal-950/25 dark:hover:border-teal-400"
          >
            <span className="flex items-center gap-2.5">
              <BookCheck
                className="h-4.5 w-4.5 text-teal-700 dark:text-teal-400"
                aria-hidden="true"
              />
              <span>
                <span className="block text-sm font-extrabold text-stone-950 dark:text-white">
                  تمارين المنهجية لـ {activeScopeLabel}
                </span>
                <span className="block text-xs text-stone-600 dark:text-slate-300">
                  {phaseCounts.textbookExercises} تمرين كتاب · {phaseCounts.silverCases} حالة باك · {phaseCounts.recallPrompts} استرجاع · {CAHIER_METHODOLOGIE.length + SILVER_METHODO_ACTIVE_EXERCISES.length} قاعدة
                </span>
              </span>
            </span>
            <ArrowLeft className="h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400" aria-hidden="true" />
          </button>

          <button
            type="button"
            data-testid="domain-methodo-compass"
            onClick={() =>
              onOpenManhadjiyaWorkspace('understand', { showCompass: true })
            }
            className="flex min-h-[54px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white px-4 py-3 text-right transition-colors hover:border-stone-400 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-600"
          >
            <span className="flex items-center gap-2.5">
              <Compass
                className="h-4.5 w-4.5 text-teal-700 dark:text-teal-400"
                aria-hidden="true"
              />
              <span>
                <span className="block text-sm font-extrabold text-stone-950 dark:text-white">
                  قاموس أفعال الأداء
                </span>
                <span className="block text-xs text-stone-500 dark:text-slate-400">
                  حلّل، فسّر، قارن، فرضية وبروتوكولات الوثائق
                </span>
              </span>
            </span>
            <ArrowLeft className="h-4 w-4 shrink-0 text-stone-400" aria-hidden="true" />
          </button>

          <button
            type="button"
            data-testid="domain-methodo-grader"
            onClick={() => onOpenManhadjiyaWorkspace('evaluate')}
            className="flex min-h-[54px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white px-4 py-3 text-right transition-colors hover:border-stone-400 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-600"
          >
            <span className="flex items-center gap-2.5">
              <FlaskConical
                className="h-4.5 w-4.5 text-teal-700 dark:text-teal-400"
                aria-hidden="true"
              />
              <span>
                <span className="block text-sm font-extrabold text-stone-950 dark:text-white">
                  المصحّح الذكي (2 طبقات)
                </span>
                <span className="block text-xs text-stone-500 dark:text-slate-400">
                  قارن ورقة 12/20 وورقة 18/20
                </span>
              </span>
            </span>
            <ArrowLeft className="h-4 w-4 shrink-0 text-stone-400" aria-hidden="true" />
          </button>
        </div>

        {/* Mandatory Pedagogical Zero-Impasse Alert (Zero Predictions) */}
        <div
          data-testid="domain-methodo-zero-impasse-alert"
          className="rounded-xl border border-amber-300/80 bg-amber-50/75 px-4 py-3 text-right dark:border-amber-500/35 dark:bg-amber-950/30"
        >
          <p className="text-xs font-extrabold text-amber-950 dark:text-amber-200">
            {ZERO_IMPASSE_PEDAGOGICAL_ALERT.titleAr}
          </p>
          <p className="mt-1 text-xs leading-relaxed font-semibold text-amber-900/90 dark:text-amber-100/85">
            {ZERO_IMPASSE_PEDAGOGICAL_ALERT.bodyAr}
          </p>
        </div>
      </section>
    );
  }

  /* ------------------------------------------------------------------------
   * 3B. LESSONS (الدروس): Dedicated 1-Click-1-Screen Flow
   *     Screen A (domains): ONLY Domains (+ review suggestions)
   *     Screen B (chapters): ONLY Chapters of the chosen Domain -> Opens Lesson
   * ---------------------------------------------------------------------- */
  if (rubrique === 'lessons') {
    void onChangeLessonDomain;
    const activeDomain = DOMAIN_MAP[effectiveDomainId];
    const chapters = getChaptersByDomain(effectiveDomainId).filter((ch) =>
      allowedChapterIds.includes(ch.id),
    );
    const unlockedChapterIdsForLevel = PROGRAM_CHAPTERS.filter(
      (ch) =>
        allowedChapterIds.includes(ch.id) &&
        allowedDomains.some((dom) => dom.id === ch.domainId) &&
        (subscriptionState === undefined ||
          isChapterUnlocked(ch.id, subscriptionState)),
    ).map((ch) => ch.id);
    const suggestedReviewLessons = getSuggestedReviewLessons(curriculumProgress, {
      maxItems: 3,
      allowedChapterIds: unlockedChapterIdsForLevel,
    });

    // SCREEN A: Domains ONLY (zero chapters stacked below!)
    if (domainDrillStep === 'domains') {
      return (
        <section
          data-testid="screen-lessons-domains"
          aria-label="اختيار المجال الدراسي في الدروس"
          className="mx-auto max-w-3xl space-y-4 py-1"
        >
          <div className="space-y-1">
            <p className="text-xs font-extrabold text-teal-700 dark:text-teal-400">
              الدروس · {getLevelConfig(levelId).shortAr}
            </p>
            <h1 className="text-2xl font-extrabold tracking-tight text-stone-950 sm:text-3xl dark:text-white">
              اختر المجال الدراسي
            </h1>
            <p className="text-xs font-semibold text-stone-500 sm:text-sm dark:text-slate-400">
              اضغط على أي مجال للانتقال مباشرة إلى صفحة وحداته ودروسه.
            </p>
          </div>

          {/* Suggested Lessons for Review based on Student 1-5 Star Understanding Ratings */}
          {suggestedReviewLessons.length > 0 && (
            <div
              data-testid="suggested-review-lessons-card"
              className="rounded-2xl border border-amber-200 bg-amber-50/75 p-4 dark:border-amber-500/35 dark:bg-amber-950/20"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="text-sm font-extrabold text-stone-950 dark:text-white">
                      دروس مقترحة للمراجعة (حسب تقييم فهمك)
                    </h2>
                    <p className="text-[11px] font-semibold text-stone-600 dark:text-slate-300">
                      مرتّبة تلقائياً من الأقل فهماً إلى الأكثر حاجة للتثبيت
                    </p>
                  </div>
                </div>
                <span className="text-xs font-extrabold text-amber-800 tabular-nums dark:text-amber-300">
                  {suggestedReviewLessons.length}{' '}
                  {suggestedReviewLessons.length === 1 ? 'درس' : 'دروس'}
                </span>
              </div>

              <div
                className={`mt-3 grid gap-2 ${
                  suggestedReviewLessons.length === 1
                    ? 'grid-cols-1'
                    : suggestedReviewLessons.length === 2
                      ? 'grid-cols-1 sm:grid-cols-2'
                      : 'grid-cols-1 sm:grid-cols-3'
                }`}
              >
                {suggestedReviewLessons.map((item) => {
                  const targetChapter = getProgramChapter(
                    item.chapterId as ProgramChapterId,
                  );
                  return (
                    <button
                      key={item.chapterId}
                      type="button"
                      data-testid={`suggested-review-open-${item.chapterId}`}
                      onClick={() =>
                        onSelectLessonChapter(
                          targetChapter.domainId,
                          targetChapter.id,
                        )
                      }
                      className="group flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-amber-200/90 bg-white px-3.5 py-2.5 text-right transition-colors hover:border-amber-500 dark:border-amber-500/30 dark:bg-slate-900 dark:hover:border-amber-400"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-amber-700 dark:text-amber-300">
                          <Star className="h-3 w-3 shrink-0 fill-current" aria-hidden="true" />
                          <span dir="ltr" className="tabular-nums">
                            {item.rating}/5
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">
                            {item.priority === 'urgent'
                              ? 'يحتاج مراجعة عاجلة'
                              : 'للمراجعة وتثبيت الفهم'}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-xs font-extrabold text-stone-950 sm:text-sm dark:text-white">
                          {targetChapter.titleAr}
                        </p>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1 text-xs font-extrabold text-teal-700 group-hover:text-teal-800 dark:text-teal-300">
                        <span>راجع الآن</span>
                        <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" aria-hidden="true" />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Dedicated Domain List (1 click -> opens dedicated Chapters screen) */}
          <div className="grid grid-cols-1 gap-3">
            {allowedDomains.map((dom) => {
              const domainUnlocked =
                subscriptionState === undefined ||
                isDomainUnlocked(dom.id, subscriptionState);
              const isFreeHighlight =
                dom.id === 'd1' && subscriptionState?.status === 'free';
              return (
                <button
                  key={dom.id}
                  type="button"
                  data-testid={`select-lesson-domain-${dom.id}`}
                  data-locked={domainUnlocked ? 'false' : 'true'}
                  onClick={() =>
                    domainUnlocked
                      ? onEnterLessonDomain(dom.id)
                      : onRequestUnlockChapter?.(dom.chapterIds[0])
                  }
                  className={`group flex min-h-[96px] w-full cursor-pointer items-center justify-between gap-4 rounded-2xl border p-4 text-right transition-all active:scale-[0.995] sm:p-5 ${
                    domainUnlocked
                      ? 'border-stone-200 bg-white hover:border-teal-600/80 hover:bg-teal-50/30 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-teal-400/70 dark:hover:bg-teal-950/20'
                      : 'border-stone-200/90 bg-stone-50/90 hover:border-amber-500/70 dark:border-slate-800 dark:bg-slate-900/60 dark:hover:border-amber-400/60'
                  }`}
                >
                  <div className="flex min-w-0 items-start gap-3.5">
                    <span
                      className={`mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors ${
                        domainUnlocked
                          ? 'bg-teal-700 text-white dark:bg-teal-500 dark:text-slate-950'
                          : 'bg-stone-200/80 text-stone-600 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      <BookOpen className="h-5 w-5" aria-hidden="true" />
                    </span>

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-bold text-stone-500 dark:text-slate-400">
                        <span className="text-teal-700 dark:text-teal-400">
                          {dom.codeAr} · {dom.trimesterAr}
                        </span>
                        <span aria-hidden="true">·</span>
                        {domainUnlocked ? (
                          <span className="text-emerald-700 dark:text-emerald-400">
                            {(() => {
                              const visibleCount = dom.chapterIds.filter((chId) =>
                                allowedChapterIds.includes(chId),
                              ).length;
                              return isFreeHighlight
                                ? `و1–و3 مجانية · ${visibleCount} وحدات ذكية`
                                : `${visibleCount} وحدات ذكية`;
                            })()}
                          </span>
                        ) : (
                          <span className="text-amber-700 dark:text-amber-400">
                            {dom.chapterIds.length} وحدات · اشتراك سنوي ({formatDzd(ANNUAL_PLAN_PRICE_DZD)})
                          </span>
                        )}
                      </div>

                      <h2
                        className={`text-base font-extrabold sm:text-lg ${
                          domainUnlocked
                            ? 'text-stone-950 dark:text-white'
                            : 'text-stone-700 dark:text-slate-300'
                        }`}
                      >
                        {dom.titleAr}
                      </h2>
                      {dom.id === 'd3' && (
                        <p
                          data-testid="lessons-domain-d3-progression-hint"
                          className="text-[11px] font-bold text-amber-800 dark:text-amber-300"
                        >
                          تنبيه: تحقّق من التدرجات السنوية الرسمية للجيولوجيا قبل تخصيص حجم ساعي كبير.
                        </p>
                      )}
                    </div>
                  </div>

                  {domainUnlocked ? (
                    <ArrowLeft
                      className="h-5 w-5 shrink-0 text-stone-400 transition-transform group-hover:-translate-x-1 group-hover:text-teal-700 dark:group-hover:text-teal-300"
                      aria-hidden="true"
                    />
                  ) : (
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100/80 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
                      <Lock className="h-4 w-4" aria-hidden="true" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      );
    }

    // SCREEN B: Chapters ONLY for the chosen Domain (zero domain cards above!)
    return (
      <section
        data-testid="screen-lessons-chapters"
        aria-label={`وحدات ${activeDomain.titleAr}`}
        className="mx-auto max-w-3xl space-y-4 py-1"
      >
        <div className="space-y-1">
          <p className="text-xs font-extrabold text-teal-700 dark:text-teal-400">
            الدروس · {activeDomain.codeAr} · {activeDomain.trimesterAr} · {activeDomain.hours} سا
          </p>
          <h1 className="text-2xl font-extrabold tracking-tight text-stone-950 sm:text-3xl dark:text-white">
            {activeDomain.titleAr}
          </h1>
          <p className="text-xs font-semibold text-stone-500 sm:text-sm dark:text-slate-400">
            اختر الوحدة لعرضها بأسلوب موجز وهادف (العناوين الرئيسية + ملخص المنهجية).
          </p>
        </div>

        {levelId === '3as_math' && (
          <div
            data-testid="math-stream-chapters-notice"
            className="rounded-xl border border-teal-200 bg-teal-50/75 px-3.5 py-2.5 text-xs font-bold text-teal-950 dark:border-teal-500/35 dark:bg-teal-950/35 dark:text-teal-100"
          >
            وضع شعبة رياضيات مفعّل: تم إخفاء الوحدات خارج المنهاج (الاتصال العصبي، الطاقة، الجيولوجيا) والإبقاء على 4 وحدات الجذع المشترك (البروتينات + المناعة · تمرينان في الباك).
          </div>
        )}

        {effectiveDomainId === 'd3' && (
          <div
            data-testid="d3-chapters-geology-alert"
            className="rounded-xl border border-amber-300/80 bg-amber-50/85 px-3.5 py-3 text-right dark:border-amber-500/40 dark:bg-amber-950/35"
          >
            <p className="text-xs font-extrabold text-amber-950 dark:text-amber-200">
              {GEOLOGY_ANNUAL_PROGRESSION_ALERT.titleAr}
            </p>
            <p className="mt-1 text-[11px] font-semibold leading-relaxed text-amber-900/90 dark:text-amber-100/85">
              {GEOLOGY_ANNUAL_PROGRESSION_ALERT.bodyAr}
            </p>
          </div>
        )}

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {chapters.map((ch) => {
            const unlocked =
              subscriptionState === undefined ||
              isChapterUnlocked(ch.id, subscriptionState);
            const reviewed =
              ch.domainId === 'd1' && ch.linkedUnitId !== null
                ? curriculumProgress.completed_lessons.includes(ch.linkedUnitId)
                : extraReviewedChapters.includes(ch.id);
            const sm2Schedule =
              unlocked && reviewed
                ? getLessonSm2Schedule(ch.id, {
                    store: lessonSm2Store,
                    flashcardReviews: curriculumProgress.flashcard_reviews,
                  })
                : null;
            const understanding = unlocked
              ? getLessonUnderstandingRating(curriculumProgress, ch.id)
              : null;
            return (
              <div
                key={ch.id}
                data-testid={`lesson-chapter-card-${ch.id}`}
                data-locked={unlocked ? 'false' : 'true'}
                className={`group flex min-h-[82px] items-center justify-between gap-2 rounded-2xl border p-3.5 text-right transition-all sm:p-4 ${
                  unlocked
                    ? 'border-stone-200 bg-white hover:border-teal-600/70 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-teal-400/60'
                    : 'border-stone-200/90 bg-stone-50/90 hover:border-amber-500/70 dark:border-slate-800 dark:bg-slate-900/60 dark:hover:border-amber-400/60'
                }`}
              >
                <button
                  type="button"
                  data-testid={`select-lesson-chapter-${ch.id}`}
                  onClick={() =>
                    unlocked
                      ? onSelectLessonChapter(effectiveDomainId, ch.id)
                      : onRequestUnlockChapter?.(ch.id)
                  }
                  className="flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-2.5 text-right focus:outline-none"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-bold text-stone-500 dark:text-slate-400">
                      <span>{ch.code}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{ch.hours} سا</span>
                      <span aria-hidden="true">·</span>
                      {unlocked ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                          <LockOpen className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            {FREE_TIER_CHAPTER_IDS.includes(ch.id) &&
                            subscriptionState?.status !== 'active'
                              ? 'مفتوحة · مجانية'
                              : 'مفتوحة'}
                          </span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400">
                          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>مقفلة · اشتراك سنوي</span>
                        </span>
                      )}
                      {unlocked && reviewed && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>تمت المراجعة</span>
                          </span>
                        </>
                      )}
                      {understanding && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span
                            data-testid={`chapter-understanding-badge-${ch.id}`}
                            className={`inline-flex items-center gap-0.5 tabular-nums ${
                              understanding.rating <= 3
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-emerald-700 dark:text-emerald-400'
                            }`}
                          >
                            <Star className="h-3 w-3 fill-current" aria-hidden="true" />
                            <span dir="ltr">{understanding.rating}/5</span>
                          </span>
                        </>
                      )}
                    </div>
                    <span
                      className={`block text-sm font-extrabold sm:text-base ${
                        unlocked
                          ? 'text-stone-950 dark:text-white'
                          : 'text-stone-700 dark:text-slate-300'
                      }`}
                    >
                      {ch.titleAr}
                    </span>
                  </div>

                  {!sm2Schedule && (
                    unlocked ? (
                      <ArrowLeft
                        className="h-4.5 w-4.5 shrink-0 text-stone-400 transition-transform group-hover:-translate-x-0.5 group-hover:text-teal-700 dark:group-hover:text-teal-300"
                        aria-hidden="true"
                      />
                    ) : (
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100/80 text-amber-800 transition-colors group-hover:bg-amber-200/80 dark:bg-amber-500/15 dark:text-amber-300">
                        <Lock className="h-4 w-4" aria-hidden="true" />
                      </span>
                    )
                  )}
                </button>

                {sm2Schedule && (
                  <div className="flex shrink-0 items-center gap-1.5">
                    <LessonSm2Bell
                      schedule={sm2Schedule}
                      unitTitleAr={ch.titleAr}
                      onRecordReview={
                        onRecordLessonSm2Review
                          ? (q) => onRecordLessonSm2Review(ch.id, q)
                          : undefined
                      }
                      testId={`lesson-sm2-bell-${ch.id}`}
                    />
                    <button
                      type="button"
                      aria-label={`افتح درس ${ch.titleAr}`}
                      onClick={() => onSelectLessonChapter(effectiveDomainId, ch.id)}
                      className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-stone-400 transition-colors hover:bg-stone-100 hover:text-teal-700 dark:hover:bg-slate-800 dark:hover:text-teal-300"
                    >
                      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  /* ------------------------------------------------------------------------
   * 3C. TAALAM (تعلّم): Dedicated 3-Screen Drill-Down
   *     Screen A (domains):  ONLY Domains (1 -> 3)
   *     Screen B (chapters): ONLY Chapters of the chosen Domain
   *     Screen C (modes):    ONLY Exercise Modes for the chosen Chapter
   * ---------------------------------------------------------------------- */
  const taalamDomainId: DomainId = allowedDomainIds.includes(programScope.domainId)
    ? programScope.domainId
    : allowedDomainIds[0] ?? 'd1';
  const taalamDomain = DOMAIN_MAP[taalamDomainId];
  const taalamChapters = getChaptersByDomain(taalamDomainId).filter((ch) =>
    allowedChapterIds.includes(ch.id),
  );

  const effectiveLegacyUnit: UnitId | 'all' =
    programScope.chapterId !== 'all_in_domain' &&
    allowedUnitIds.includes(programScope.chapterId as UnitId)
      ? (programScope.chapterId as UnitId)
      : 'all';

  // SCREEN A: Domains ONLY (zero chapters & zero exercise cards below!)
  if (domainDrillStep === 'domains') {
    return (
      <section
        data-testid="screen-taalam-domains"
        aria-label="اختيار المجال الدراسي في تدرّب"
        className="mx-auto max-w-3xl space-y-4 py-1"
      >
        <div className="space-y-1">
          <p className="text-xs font-extrabold text-teal-700 dark:text-teal-400">
            تدرّب · {getLevelConfig(levelId).shortAr}
          </p>
          <h1 className="text-2xl font-extrabold tracking-tight text-stone-950 sm:text-3xl dark:text-white">
            اختر المجال للتدريب والتمارين
          </h1>
          <p className="text-xs font-semibold text-stone-500 sm:text-sm dark:text-slate-400">
            ثبّت معارفك واختبر فهمك قبل البكالوريا
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3">
          {allowedDomains.map((dom) => {
            const domainUnlocked =
              subscriptionState === undefined ||
              isDomainUnlocked(dom.id, subscriptionState);
            const domCounts = getPhaseResourceCounts(dom.id, 'all_in_domain');
            const isFreeHighlight =
              dom.id === 'd1' && subscriptionState?.status === 'free';
            return (
              <button
                key={dom.id}
                type="button"
                data-testid={`select-taalam-domain-${dom.id}`}
                data-locked={domainUnlocked ? 'false' : 'true'}
                onClick={() =>
                  domainUnlocked
                    ? onEnterTaalamDomain(dom.id)
                    : onRequestUnlockChapter?.(dom.chapterIds[0])
                }
                className={`group flex min-h-[96px] w-full cursor-pointer items-center justify-between gap-4 rounded-2xl border p-4 text-right transition-all active:scale-[0.995] sm:p-5 ${
                  domainUnlocked
                    ? 'border-stone-200 bg-white hover:border-teal-600/80 hover:bg-teal-50/30 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-teal-400/70 dark:hover:bg-teal-950/20'
                    : 'border-stone-200/90 bg-stone-50/90 hover:border-amber-500/70 dark:border-slate-800 dark:bg-slate-900/60 dark:hover:border-amber-400/60'
                }`}
              >
                <div className="flex min-w-0 items-start gap-3.5">
                  <span
                    className={`mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors ${
                      domainUnlocked
                        ? 'bg-teal-700 text-white dark:bg-teal-500 dark:text-slate-950'
                        : 'bg-stone-200/80 text-stone-600 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    <Zap className="h-5 w-5" aria-hidden="true" />
                  </span>

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-bold text-stone-500 dark:text-slate-400">
                      <span className="text-teal-700 dark:text-teal-400">
                        {dom.codeAr} · {dom.trimesterAr}
                      </span>
                      <span aria-hidden="true">·</span>
                      {domainUnlocked ? (
                        <span className="tabular-nums text-emerald-700 dark:text-emerald-400">
                          {isFreeHighlight
                            ? `و1–و3 مجانية · ${domCounts.flashcards} بطاقة · ${domCounts.bugHunters} فخ`
                            : `${domCounts.flashcards} بطاقة · ${domCounts.bugHunters} فخ`}
                        </span>
                      ) : (
                        <span className="text-amber-700 dark:text-amber-400">
                          اشتراك سنوي ({formatDzd(ANNUAL_PLAN_PRICE_DZD)})
                        </span>
                      )}
                    </div>

                    <h2
                      className={`text-base font-extrabold sm:text-lg ${
                        domainUnlocked
                          ? 'text-stone-950 dark:text-white'
                          : 'text-stone-700 dark:text-slate-300'
                      }`}
                    >
                      {dom.titleAr}
                    </h2>
                  </div>
                </div>

                {domainUnlocked ? (
                  <ArrowLeft
                    className="h-5 w-5 shrink-0 text-stone-400 transition-transform group-hover:-translate-x-1 group-hover:text-teal-700 dark:group-hover:text-teal-300"
                    aria-hidden="true"
                  />
                ) : (
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100/80 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
                    <Lock className="h-4 w-4" aria-hidden="true" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>
    );
  }

  // SCREEN B: Chapters ONLY for the chosen Domain (zero domains above & zero modes below!)
  if (domainDrillStep === 'chapters') {
    const allInDomainCounts = getPhaseResourceCounts(
      taalamDomainId,
      'all_in_domain',
    );
    return (
      <section
        data-testid="screen-taalam-chapters"
        aria-label={`وحدات ${taalamDomain.titleAr} للتمارين`}
        className="mx-auto max-w-3xl space-y-4 py-1"
      >
        <div className="space-y-1">
          <p className="text-xs font-extrabold text-teal-700 dark:text-teal-400">
            تدرّب · {taalamDomain.codeAr} · {taalamDomain.trimesterAr}
          </p>
          <h1 className="text-2xl font-extrabold tracking-tight text-stone-950 sm:text-3xl dark:text-white">
            {taalamDomain.titleAr}
          </h1>
          <p className="text-xs font-semibold text-stone-500 sm:text-sm dark:text-slate-400">
            ثبّت معارفك واختبر فهمك قبل البكالوريا
          </p>
        </div>

        {/* All chapters of domain quick card */}
        <button
          type="button"
          data-testid="select-taalam-chapter-all"
          onClick={() => onEnterTaalamChapter(taalamDomainId, 'all_in_domain')}
          className="group flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border border-teal-700/35 bg-teal-50/70 p-4 text-right transition-colors hover:border-teal-700 dark:border-teal-500/40 dark:bg-teal-950/30 dark:hover:border-teal-400"
        >
          <div className="min-w-0 space-y-0.5">
            <span className="block text-sm font-extrabold text-teal-950 sm:text-base dark:text-teal-100">
              مراجعة شاملة · كل وحدات {taalamDomain.shortAr}
            </span>
            <span className="block text-xs font-bold text-teal-800/90 tabular-nums dark:text-teal-300">
              {allInDomainCounts.flashcards} بطاقة · {allInDomainCounts.qcm} سؤال QCM · {allInDomainCounts.bugHunters} فخ علمي
            </span>
          </div>
          <ArrowLeft
            className="h-5 w-5 shrink-0 text-teal-700 transition-transform group-hover:-translate-x-1 dark:text-teal-300"
            aria-hidden="true"
          />
        </button>

        {/* Individual chapters of this Domain */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {taalamChapters.map((ch) => {
            const unlocked =
              subscriptionState === undefined ||
              isChapterUnlocked(ch.id, subscriptionState);
            const chCounts = getPhaseResourceCounts(taalamDomainId, ch.id);
            const understanding = unlocked
              ? getLessonUnderstandingRating(curriculumProgress, ch.id)
              : null;
            return (
              <button
                key={ch.id}
                type="button"
                data-testid={`select-taalam-chapter-${ch.id}`}
                data-locked={unlocked ? 'false' : 'true'}
                onClick={() =>
                  unlocked
                    ? onEnterTaalamChapter(taalamDomainId, ch.id)
                    : onRequestUnlockChapter?.(ch.id)
                }
                className={`group flex min-h-[84px] cursor-pointer items-center justify-between gap-3 rounded-2xl border p-4 text-right transition-all ${
                  unlocked
                    ? 'border-stone-200 bg-white hover:border-teal-600/70 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-teal-400/60'
                    : 'border-stone-200/90 bg-stone-50/90 hover:border-amber-500/70 dark:border-slate-800 dark:bg-slate-900/60 dark:hover:border-amber-400/60'
                }`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-bold text-stone-500 dark:text-slate-400">
                    <span>{ch.code}</span>
                    <span aria-hidden="true">·</span>
                    {unlocked ? (
                      <span className="tabular-nums text-teal-700 dark:text-teal-400">
                        {chCounts.flashcards} بطاقة · {chCounts.qcm} سؤال
                      </span>
                    ) : (
                      <span className="text-amber-700 dark:text-amber-400">
                        مقفلة · اشتراك سنوي
                      </span>
                    )}
                    {understanding && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`inline-flex items-center gap-0.5 tabular-nums ${
                            understanding.rating <= 3
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          <Star className="h-3 w-3 fill-current" aria-hidden="true" />
                          <span dir="ltr">{understanding.rating}/5</span>
                        </span>
                      </>
                    )}
                  </div>
                  <span
                    className={`block text-sm font-extrabold sm:text-base ${
                      unlocked
                        ? 'text-stone-950 dark:text-white'
                        : 'text-stone-700 dark:text-slate-300'
                    }`}
                  >
                    {ch.titleAr}
                  </span>
                </div>

                {unlocked ? (
                  <ArrowLeft
                    className="h-4.5 w-4.5 shrink-0 text-stone-400 transition-transform group-hover:-translate-x-0.5 group-hover:text-teal-700 dark:group-hover:text-teal-300"
                    aria-hidden="true"
                  />
                ) : (
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100/80 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
                    <Lock className="h-4 w-4" aria-hidden="true" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>
    );
  }

  // SCREEN C: Exercise Modes ONLY for the chosen Chapter (zero domains/chapters above!)
  return (
    <section
      data-testid="screen-taalam-modes"
      aria-label={`تمارين ${activeScopeLabel}`}
      className="mx-auto max-w-4xl space-y-4 py-1"
    >
      <div className="space-y-1">
        <p className="text-xs font-extrabold text-teal-700 dark:text-teal-400">
          تدرّب · {activeScopeLabel}
        </p>
        <h1 className="text-2xl font-extrabold tracking-tight text-stone-950 sm:text-3xl dark:text-white">
          اختر نمط التمرين للبدء الآن
        </h1>
        <p className="text-xs font-semibold text-stone-500 sm:text-sm dark:text-slate-400">
          ثبّت معارفك واختبر فهمك قبل البكالوريا
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {/* 1. Fastest & Highest-Engagement Game FIRST */}
        <button
          type="button"
          data-testid="taalam-launch-bugs"
          onClick={() => onSelectTaalamLaunch(effectiveLegacyUnit, 'bugs')}
          className="group flex min-h-[136px] cursor-pointer flex-col justify-between rounded-2xl border border-rose-500/45 bg-white p-4 text-right transition-all hover:border-rose-600 dark:border-rose-500/40 dark:bg-slate-900 dark:hover:border-rose-400"
        >
          <div className="flex items-center justify-between">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300">
              <Bug className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="text-xs font-extrabold text-rose-700 tabular-nums dark:text-rose-300">
              3 دقايق · {phaseCounts.bugHunters} فخ علمي
            </span>
          </div>
          <div className="pt-3">
            <span className="block text-base font-extrabold text-stone-950 dark:text-white">
              اصطد الخطأ العلمي
            </span>
            <span className="mt-1 block text-xs leading-relaxed text-stone-600 dark:text-slate-300">
              أسرع تمرين يومي: اكشف الفخاخ الشائعة لهذه الوحدة قبل امتحان البكالوريا.
            </span>
          </div>
        </button>

        {/* 2. Smart Flashcards */}
        <button
          type="button"
          data-testid="taalam-launch-flashcards"
          onClick={() => onSelectTaalamLaunch(effectiveLegacyUnit, 'flashcards')}
          className="group flex min-h-[136px] cursor-pointer flex-col justify-between rounded-2xl border border-teal-700/35 bg-white p-4 text-right transition-all hover:border-teal-700 dark:border-teal-500/35 dark:bg-slate-900 dark:hover:border-teal-400"
        >
          <div className="flex items-center justify-between">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-100 text-teal-800 dark:bg-teal-500/20 dark:text-teal-300">
              <Layers className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="text-xs font-extrabold text-teal-700 tabular-nums dark:text-teal-400">
              {phaseCounts.flashcards} بطاقة
            </span>
          </div>
          <div className="pt-3">
            <span className="block text-base font-extrabold text-stone-950 dark:text-white">
              فلاش كارد ذكية
            </span>
            <span className="mt-1 block text-xs leading-relaxed text-stone-600 dark:text-slate-300">
              بطاقات الحوصلة والمفاهيم الأساسية لتثبيت المصطلحات دون نسيان.
            </span>
          </div>
        </button>

        {/* 3. Smart Active Recall (human label instead of academic jargon) */}
        <button
          type="button"
          data-testid="taalam-launch-recall"
          onClick={() => onSelectTaalamLaunch(effectiveLegacyUnit, 'recall')}
          className="group flex min-h-[136px] cursor-pointer flex-col justify-between rounded-2xl border border-stone-200 bg-white p-4 text-right transition-all hover:border-violet-500/70 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-violet-400/60"
        >
          <div className="flex items-center justify-between">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-100 text-violet-800 dark:bg-violet-500/20 dark:text-violet-300">
              <Brain className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="text-xs font-extrabold text-violet-700 tabular-nums dark:text-violet-400">
              {phaseCounts.recallPrompts} تمرين
            </span>
          </div>
          <div className="pt-3">
            <span className="block text-base font-extrabold text-stone-950 dark:text-white">
              مراجعة ذكية سريعة
            </span>
            <span className="mt-1 block text-xs leading-relaxed text-stone-600 dark:text-slate-300">
              {phaseCounts.recallConcepts} مفاهيم محورية بمفاتيح التنقيط الرسمية للبكالوريا.
            </span>
          </div>
        </button>

        {/* 4. Focused QCM Bank (10-question quick draw) */}
        <button
          type="button"
          data-testid="taalam-launch-quiz"
          onClick={() => onSelectTaalamLaunch(effectiveLegacyUnit, 'quiz')}
          className="group flex min-h-[136px] cursor-pointer flex-col justify-between rounded-2xl border border-stone-200 bg-white p-4 text-right transition-all hover:border-amber-500/70 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-amber-400/60"
        >
          <div className="flex items-center justify-between">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
              <Zap className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="text-xs font-extrabold text-amber-700 tabular-nums dark:text-amber-400">
              اسحب 10 أسئلة · {phaseCounts.qcm}
            </span>
          </div>
          <div className="pt-3">
            <span className="block text-base font-extrabold text-stone-950 dark:text-white">
              بنك QCM الرسمي
            </span>
            <span className="mt-1 block text-xs leading-relaxed text-stone-600 dark:text-slate-300">
              جولة سريعة من 10 أسئلة اختيار من متعدد مع تصحيح وشرح فوري.
            </span>
          </div>
        </button>
      </div>
    </section>
  );
}

/* ============================================================================
 * FIXED BOTTOM RUBRIQUE NAVIGATION BAR
 * Always shows the 4 main Rubrique icons in the exact order:
 * الدروس · تعلّم · المنهجية · تقدّمي (no side arrows, 64px height, <=15% cap).
 * ========================================================================== */
