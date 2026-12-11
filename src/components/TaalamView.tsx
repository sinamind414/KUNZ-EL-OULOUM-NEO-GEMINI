// src/components/TaalamView.tsx
// Rubrique 2: "تعلّم" — Gen-Z Active Recall Hub (SM-2 Spaced Repetition · Smart Flashcards · 60s Rapid Quiz · Spot the Scientific Bug).
// Zero long scrolling: focused single-card tactile arena filtered by unit.

import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Brain,
  Bug,
  Layers,
  Lock,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import {
  BUG_HUNTERS,
  UNIT_MAP,
  type CurriculumProgress,
  type TaalamMode,
  type UnitId,
} from '../lib/curriculumEngine';
import { CAHIER_FLASHCARDS } from '../lib/cahierCorpus';
import type { QualiteSm2 } from '../lib/sm2';
import { CaptainSpeech } from './CaptainCoach';
import { unlockCaptainAudioGesture } from '../lib/arabicTts';
import BoutonMorchid from './BoutonMorchid';
import { CompactPlateStrip } from './PlateLightbox';
import { getTaalamItemPlate } from '../lib/drillVisuals';
import { CahierFlashcardsArena } from './CahierFlashcardsArena';
import { CahierQcmArena } from './CahierQcmArena';
import { SpacedRecallArena } from './SpacedRecallArena';
import {
  mapLegacyUnitToOfficialNumber,
  recordKnowledgeSprintError,
} from '../lib/methodoGapAnalyzer';

import {
  DEFAULT_PROGRAM_SCOPE,
  filterBugHuntersByPhase,
  filterFlashcardsByPhase,
  getPhaseResourceCounts,
  getScopeBadgeLabelAr,
  type DomainId,
  type ProgramPhaseScope,
} from '../lib/programPhases';
import { ProgramPhaseSelector } from './ProgramPhaseSelector';
import { DOMAIN_MAP, type ProgramChapterId } from '../data/nationalProgramData';
import {
  ANNUAL_PLAN_PRICE_DZD,
  formatDzd,
  isChapterUnlocked,
  isDomainUnlocked,
  isUnitUnlocked,
  type SubscriptionState,
} from '../lib/subscriptionEngine';
import {
  computeAlmostFullNudges,
  type GamificationState,
} from '../lib/gamificationEngine';
import { AlmostFullNudgeBanner } from './AlmostFullNudgeBanner';

interface TaalamViewProps {
  unitFilter: UnitId | 'all';
  onChangeUnitFilter: (unit: UnitId | 'all') => void;
  phaseScope?: ProgramPhaseScope;
  onChangePhaseScope?: (next: ProgramPhaseScope) => void;
  allowedDomains?: DomainId[];
  progress: CurriculumProgress;
  onSetFlashcardMastered: (cardId: string, mastered: boolean) => void;
  onReviewFlashcardSm2?: (cardId: string, quality: QualiteSm2) => void;
  onMarkBugSolved: (bugId: string) => void;
  onFinishQuiz: (correct: number, total: number) => void;
  initialMode?: TaalamMode;
  focusMode?: boolean;
  onChangeDomain?: () => void;
  subscriptionState?: SubscriptionState;
  onRequestUnlockChapter?: (chapterId: ProgramChapterId) => void;
  gamificationState?: GamificationState;
  onToggleSound?: () => void;
  onQcmAnswerFeedback?: (result: {
    isCorrect: boolean;
    comboCount: number;
    xpEarned: number;
    milestone: 'combo3' | 'combo5' | null;
  }) => void;
  onOpenLessons?: () => void;
}

export function TaalamView({
  unitFilter,
  onChangeUnitFilter,
  phaseScope = DEFAULT_PROGRAM_SCOPE,
  onChangePhaseScope,
  allowedDomains = ['d1', 'd2', 'd3'],
  progress,
  onSetFlashcardMastered,
  onReviewFlashcardSm2,
  onMarkBugSolved,
  onFinishQuiz,
  initialMode = 'flashcards',
  focusMode = false,
  onChangeDomain,
  subscriptionState,
  onRequestUnlockChapter,
  gamificationState,
  onToggleSound,
  onQcmAnswerFeedback,
  onOpenLessons,
}: TaalamViewProps) {
  const [mode, setMode] = useState<TaalamMode>(initialMode);
  const [localScope, setLocalScope] = useState<ProgramPhaseScope>(phaseScope);
  const activeScope = onChangePhaseScope ? phaseScope : localScope;
  const handleScopeChange = (next: ProgramPhaseScope) => {
    setLocalScope(next);
    onChangePhaseScope?.(next);
  };

  const phaseCounts = useMemo(
    () => getPhaseResourceCounts(activeScope.domainId, activeScope.chapterId),
    [activeScope.domainId, activeScope.chapterId],
  );

  const activeFlashcards = useMemo(
    () => filterFlashcardsByPhase(CAHIER_FLASHCARDS, activeScope.domainId, activeScope.chapterId),
    [activeScope.domainId, activeScope.chapterId],
  );

  const activeMasteredCount = useMemo(() => {
    const masteredIds = new Set(progress.mastered_flashcards);
    return activeFlashcards.filter((fc) => masteredIds.has(fc.id)).length;
  }, [activeFlashcards, progress.mastered_flashcards]);

  // Ordered strictly from quickest to deepest (no anxious large bank counters)
  const modes: { id: TaalamMode; label: string; icon: typeof Layers }[] = [
    { id: 'bugs', label: 'اصطد الخطأ (3 د)', icon: Bug },
    { id: 'flashcards', label: `فلاش كارد (${phaseCounts.flashcards})`, icon: Layers },
    { id: 'quiz', label: 'سحب 10 أسئلة', icon: Zap },
    { id: 'recall', label: `مراجعة ذكية (${phaseCounts.recallPrompts})`, icon: Brain },
  ];

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  const handleReviewCard = (cardId: string, quality: QualiteSm2) => {
    if (onReviewFlashcardSm2) {
      onReviewFlashcardSm2(cardId, quality);
    } else {
      onSetFlashcardMastered(cardId, quality >= 3);
    }
  };

  const activeUnitLabel = getScopeBadgeLabelAr(activeScope);

  const unitNudge = useMemo(() => {
    if (!gamificationState) return null;
    const list = computeAlmostFullNudges(progress, gamificationState);
    return list.find((n) => n.kind === 'unit_mastery') ?? null;
  }, [progress, gamificationState]);

  const isScopeLocked =
    subscriptionState !== undefined &&
    (!isDomainUnlocked(activeScope.domainId, subscriptionState) ||
      (activeScope.chapterId !== 'all_in_domain' &&
        !isChapterUnlocked(activeScope.chapterId, subscriptionState)) ||
      (unitFilter !== 'all' && !isUnitUnlocked(unitFilter, subscriptionState)));

  return (
    <div className="space-y-3" data-testid="taalam-workspace">
      {/* 0. Phase-by-Phase School Program Switcher (Domain 1 -> 2 -> 3 & Official Units) */}
      <ProgramPhaseSelector
        scope={activeScope}
        onChangeScope={handleScopeChange}
        allowedDomains={allowedDomains}
        completedLessons={progress.completed_lessons}
        subscriptionState={subscriptionState}
        onRequestUnlockChapter={onRequestUnlockChapter}
        context="taalam"
        variant="compact"
        testIdPrefix="taalam-phase"
      />

      {isScopeLocked ? (
        <section
          data-testid="taalam-locked-gate"
          className="rounded-2xl border border-amber-300/80 bg-white p-6 text-right shadow-xs sm:p-8 dark:border-amber-500/35 dark:bg-slate-900"
        >
          <div className="mx-auto max-w-xl space-y-4">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                <Lock className="h-6 w-6" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs font-extrabold text-amber-700 dark:text-amber-400">
                  تمارين هذه الوحدة محمية باشتراك موثّق من الخادم
                </p>
                <h2 className="text-lg font-extrabold text-stone-950 dark:text-white">
                  {activeUnitLabel}
                </h2>
              </div>
            </div>
            <p className="text-sm leading-relaxed text-stone-600 dark:text-slate-300">
              الوحدات 1 إلى 3 مجانية، بينما بطاقات الفلاش كارد وبنك QCM والاسترجاع المتباعد للوحدتين 4 (المناعة) و5 (الاتصال العصبي) والمجال 2 والمجال 3 متاحة حصرياً بعد تفعيل الاشتراك السنوي ({formatDzd(ANNUAL_PLAN_PRICE_DZD)}).
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                data-testid="taalam-locked-unlock-btn"
                onClick={() => {
                  const targetChapter: ProgramChapterId =
                    activeScope.chapterId !== 'all_in_domain'
                      ? activeScope.chapterId
                      : unitFilter !== 'all' && unitFilter !== 'u6'
                        ? unitFilter
                        : DOMAIN_MAP[activeScope.domainId].chapterIds[0];
                  onRequestUnlockChapter?.(targetChapter);
                }}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
              >
                <ShieldCheck className="h-4.5 w-4.5" aria-hidden="true" />
                <span>تفعيل الاشتراك السنوي ({formatDzd(ANNUAL_PLAN_PRICE_DZD)})</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onChangeUnitFilter('u1');
                  handleScopeChange({ domainId: 'd1', chapterId: 'u1' });
                }}
                className="inline-flex min-h-[44px] cursor-pointer items-center rounded-xl border border-stone-200 bg-stone-50 px-4 py-2 text-xs font-extrabold text-stone-800 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                العودة للمجال 1 المجاني
              </button>
            </div>
          </div>
        </section>
      ) : (
        <>
          {/* 1. Compact Header + Mode Switcher */}
          <section className="rounded-2xl border border-stone-200 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <h1 className="text-base font-extrabold text-stone-950 sm:text-lg dark:text-white">
                    {focusMode ? `تدرّب · ${activeUnitLabel}` : 'تدرّب بالتكرار النشط'}
                  </h1>
                  {focusMode && onChangeDomain && (
                    <button
                      type="button"
                      onClick={onChangeDomain}
                      className="cursor-pointer text-xs font-extrabold text-teal-700 hover:underline dark:text-teal-400"
                    >
                      تغيير المرحلة
                    </button>
                  )}
                  {onOpenLessons && (
                    <button
                      type="button"
                      data-testid="taalam-open-lessons-btn"
                      onClick={onOpenLessons}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-[11px] font-extrabold text-stone-700 transition-colors hover:border-teal-500/60 hover:text-teal-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-teal-400/60 dark:hover:text-teal-300"
                    >
                      <BookOpen className="h-3.5 w-3.5 shrink-0 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                      <span>ملخص ولوحات الوحدة</span>
                    </button>
                  )}
                </div>
                <p
                  data-testid="taalam-active-cards-summary"
                  className="mt-0.5 text-xs font-medium text-stone-500 tabular-nums dark:text-slate-400"
                >
                  جرعة سريعة بلا ضغط · متقَنة {activeMasteredCount}/{activeFlashcards.length} بطاقة
                  {progress.quiz_runs > 0 ? ` · أفضل كويز ${progress.quiz_best_pct}%` : ''}
                </p>
              </div>

              {/* 4-Mode Segmented Switcher */}
              <div
                role="tablist"
                aria-label="أنماط التدريب"
                className="flex flex-wrap rounded-xl border border-stone-200 bg-stone-100 p-1 dark:border-slate-700 dark:bg-slate-800"
              >
                {modes.map((m) => {
                  const Icon = m.icon;
                  const active = mode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      role="tab"
                      data-testid={`taalam-tab-${m.id}`}
                      aria-selected={active}
                      onClick={() => setMode(m.id)}
                      className={`flex min-h-[36px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-extrabold transition-colors ${
                        active
                          ? 'bg-white text-stone-950 shadow-xs dark:bg-slate-950 dark:text-white'
                          : 'text-stone-600 hover:text-stone-950 dark:text-slate-300 dark:hover:text-white'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{m.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Zeigarnik Almost-Full Bar Nudge */}
          {unitNudge && (
            <AlmostFullNudgeBanner
              nudge={unitNudge}
              compact
              onAction={
                unitNudge.targetLegacyUnit
                  ? () => {
                      onChangeUnitFilter(unitNudge.targetLegacyUnit!);
                      setMode('flashcards');
                    }
                  : undefined
              }
            />
          )}

          {/* 2. Active Learning Arena (Strictly Scoped to Active Domain 1..3 & Unit) */}
          {mode === 'flashcards' && (
            <CahierFlashcardsArena
              key={`cahier-fc-${activeScope.domainId}-${activeScope.chapterId}`}
              initialLegacyUnit={unitFilter}
              phaseScope={activeScope}
              progress={progress}
              onReviewSm2={handleReviewCard}
            />
          )}

          {mode === 'quiz' && (
            <CahierQcmArena
              key={`cahier-qcm-${activeScope.domainId}-${activeScope.chapterId}`}
              initialLegacyUnit={unitFilter}
              phaseScope={activeScope}
              soundEnabled={gamificationState?.soundEnabled ?? true}
              onToggleSound={onToggleSound}
              onFinish={onFinishQuiz}
              onAnswerFeedback={onQcmAnswerFeedback}
            />
          )}

          {mode === 'recall' && (
            <SpacedRecallArena
              key={`recall-${activeScope.domainId}-${activeScope.chapterId}`}
              phaseScope={activeScope}
            />
          )}

          {mode === 'bugs' && (
            <BugHunterArena
              key={`bg-${activeScope.domainId}-${activeScope.chapterId}`}
              phaseScope={activeScope}
              solvedIds={progress.solved_bugs}
              onSolve={onMarkBugSolved}
              onSwitchToQcm={() => setMode('quiz')}
            />
          )}
        </>
      )}
    </div>
  );
}

/* ============================================================================
 * MODE 4: SPOT & FIX THE SCIENTIFIC BUG ("اصطد الخطأ العلمي")
 * ========================================================================== */
function BugHunterArena({
  phaseScope,
  solvedIds,
  onSolve,
  onSwitchToQcm,
}: {
  phaseScope: ProgramPhaseScope;
  solvedIds: string[];
  onSolve: (bugId: string) => void;
  onSwitchToQcm: () => void;
}) {
  const items = useMemo(
    () => filterBugHuntersByPhase(BUG_HUNTERS, phaseScope.domainId, phaseScope.chapterId),
    [phaseScope.domainId, phaseScope.chapterId],
  );
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);

  if (items.length === 0) {
    return (
      <section
        aria-label="اصطد الخطأ العلمي"
        className="mx-auto max-w-2xl rounded-2xl border border-stone-200 bg-white p-6 text-center shadow-xs dark:border-slate-800 dark:bg-slate-900"
      >
        <p className="text-sm font-extrabold text-stone-900 dark:text-white">
          لا توجد بطاقات «اصطد الخطأ» خاصة بهذه الوحدة بعد
        </p>
        <p className="mt-1 text-xs text-stone-500 dark:text-slate-400">
          التزاماً بمبدأ التدرج المدرسي، لا نعرض لك أخطاء وحدات لم تدرسها. يمكنك التدرب فوراً على بنك QCM وفلاش كارد هذه الوحدة.
        </p>
        <button
          type="button"
          onClick={onSwitchToQcm}
          className="mt-4 inline-flex min-h-[40px] cursor-pointer items-center justify-center rounded-xl bg-teal-700 px-4 py-2 text-xs font-extrabold text-white hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950"
        >
          انتقل إلى بنك QCM لهذه الوحدة ←
        </button>
      </section>
    );
  }

  const safeIdx = idx % items.length;
  const item = items[safeIdx];
  const isSolved = solvedIds.includes(item.id);

  const handlePick = (optIdx: number) => {
    if (picked !== null) return;
    unlockCaptainAudioGesture();
    setPicked(optIdx);
    if (optIdx === item.correct_index) {
      onSolve(item.id);
    } else {
      recordKnowledgeSprintError({
        source: 'bug_hunter',
        officialUnitId: mapLegacyUnitToOfficialNumber(item.unit_id),
        notionAr: UNIT_MAP[item.unit_id]?.short_ar ?? item.unit_id,
        questionSnippetAr: item.wrong_statement_ar,
      });
    }
  };

  const nextBug = () => {
    setPicked(null);
    setIdx((i) => (i + 1) % items.length);
  };

  return (
    <section
      aria-label="اصطد الخطأ العلمي"
      className="mx-auto max-w-2xl space-y-3"
    >
      <div className="flex items-center justify-between text-xs font-extrabold text-stone-500 tabular-nums dark:text-slate-400">
        <span>
          خطأ {safeIdx + 1} / {items.length} · {UNIT_MAP[item.unit_id].short_ar}
        </span>
        <span>{isSolved ? 'تم التصحيح ✓' : 'أصلح جملة التلميذ'}</span>
      </div>

      <div
        data-night-owl-card="true"
        className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3.5 dark:border-rose-500/30 dark:bg-rose-500/10">
          <span className="block text-xs font-extrabold text-rose-700 dark:text-rose-300">
            عبارة خاطئة كتبها تلميذ في الباك ❌:
          </span>
          <p className="mt-1 text-base font-extrabold leading-relaxed text-rose-950 dark:text-rose-100">
            {item.wrong_statement_ar}
          </p>
        </div>

        <div className="mt-3">
          {(() => {
            const bugPlate = getTaalamItemPlate(item.id, item.unit_id);
            return (
              <CompactPlateStrip
                plate={bugPlate.plate}
                extraPlates={bugPlate.extraPlates}
                labelAr="استعن بالوثيقة لاكتشاف الخطأ"
                compact
                testId="taalam-bug-plate"
              />
            );
          })()}
        </div>

        <span className="mt-3.5 mb-2 block text-xs font-extrabold text-stone-600 dark:text-slate-400">
          اختر التصحيح العلمي الدقيق:
        </span>

        <div className="space-y-2">
          {item.options.map((opt, oIdx) => {
            const isPicked = picked === oIdx;
            const isRight = oIdx === item.correct_index;
            let cls =
              'border-stone-200 bg-stone-50 text-stone-900 hover:border-stone-400 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-100';
            if (picked !== null) {
              if (isRight) {
                cls =
                  'border-emerald-500 bg-emerald-50 text-emerald-950 dark:border-emerald-400 dark:bg-emerald-500/20 dark:text-emerald-100';
              } else if (isPicked) {
                cls =
                  'border-rose-500 bg-rose-50 text-rose-950 dark:border-rose-400 dark:bg-rose-500/20 dark:text-rose-100';
              }
            }
            return (
              <button
                key={opt}
                type="button"
                onClick={() => handlePick(oIdx)}
                className={`block min-h-[48px] w-full rounded-xl border px-4 py-3 text-right text-sm font-bold leading-relaxed transition-colors ${cls}`}
              >
                {opt}
              </button>
            );
          })}
        </div>

        {picked !== null && (
          <div className="mt-4 space-y-3">
            {(() => {
              const isRightPick = picked === item.correct_index;
              return (
                <CaptainSpeech
                  tone={isRightPick ? 'success' : 'trap'}
                  reactionKey={`taalam-bug-${item.id}-${picked}`}
                  label={
                    isRightPick
                      ? 'كوتش سينا · صيد رائع!'
                      : 'كوتش سينا · فخ قاتل! ما تقلقش'
                  }
                  message={
                    isRightPick
                      ? item.coach_darija
                      : `عادي يا بطل، هنا تتعلّم باش ما تطيحش في الفخ نهار الباك! ${item.coach_darija}`
                  }
                  action={
                    <BoutonMorchid
                      origine={`taalam-bug-${item.id}`}
                      label={isRightPick ? 'اسأل كوتش سينا للتعمّق' : 'اشرح لي هذا الفخ يا كوتش سينا'}
                      question={`في وحدة ${UNIT_MAP[item.unit_id].short_ar}، لماذا العبارة «${item.wrong_statement_ar}» خاطئة علمياً؟`}
                    />
                  }
                  testId="bug-feedback"
                />
              );
            })()}
            <button
              type="button"
              onClick={nextBug}
              className="min-h-[46px] w-full rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-extrabold text-white hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950"
            >
              الخطأ التالي ←
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
