// src/hooks/useLearningProgress.ts
// Encapsulates core BAC SVT learning state (methodoState, curriculumProgress,
// lessonSm2Store, extraReviewedChapters, activeSession, completedSprintState,
// lessonTarget), SHA-256 tamper verification on boot, and all study handlers.

import { useCallback, useEffect, useRef, useState } from 'react';
import type { ActiveSession } from '../components/MicroGameModal';
import type { VictoryEvent } from '../components/VictoryBurstOverlay';
import type { LessonGoldTarget } from '../lib/goldSummariesBridge';
import type { DomainId, ProgramChapterId } from '../data/nationalProgramData';
import { getProgramChapter } from '../data/nationalProgramData';
import {
  createInitialCurriculumProgress,
  loadCurriculumProgress,
  loadCurriculumProgressAsync,
  markBugSolved,
  rateLessonUnderstanding,
  recordQuizSprint,
  saveCurriculumProgress,
  toggleLessonMastered,
  type CurriculumProgress,
  type UnderstandingRatingValue,
  type UnitId,
} from '../lib/curriculumEngine';
import type { QualiteSm2 } from '../lib/sm2';
import {
  CHECKLIST_MAP,
  DRILLS,
  DRILL_MAP,
  createInitialUserState,
  loadUserState,
  loadUserStateAsync,
  recordDayCompletion,
  recordTargetedRadarBoost,
  saveUserState,
  setManualCurrentDay,
  todayIsoLocal,
  type ChecklistId,
  type DrillPayload,
  type RoadmapDay,
  type UserMethodoState,
} from '../lib/methodoEngine';
import {
  applyLabResultToMethodoState,
  type LabCommitOutcome,
  type LabCommitPayload,
} from '../lib/methodologyLabEngine';
import { recordUserActivity } from '../lib/inactivityReminder';
import {
  DEFAULT_SPRINT_QUESTION_COUNT,
  loadExtraReviewedChapters,
  type CompletedSprintPayload,
} from '../lib/completedUnitsSprint';
import {
  loadLessonSm2Store,
  removeLessonSm2Record,
  saveLessonSm2Store,
  type LessonSm2Store,
} from '../lib/lessonSm2Schedule';
import { callSm2Worker } from '../workers/workerClient';
import { initServerSession } from '../lib/entitlementClient';
import { resetStorageTamperEventsCount } from '../lib/secureLocalStorage';
import {
  defaultSecurityGuardian,
  type GuardianViolation,
} from '../lib/securityGuardian';
import {
  recordStateConsistencySnapshot,
  verifyStateConsistencyOnLoad,
} from '../lib/stateConsistencyCheck';
import { playRevisionAlertSound } from '../lib/revisionAlertSound';
import {
  resolveSprintVictorySound,
  type VictorySoundKind,
} from '../lib/victoryEffects';
import {
  appendDecompositionSession,
  computeDrillDecompositionScores,
  loadDecompositionSessions,
  type ManhadjiyaDecompositionSession,
} from '../lib/instructionDecompositionAnalytics';
import type { FloatingBubblePayload } from './useNotificationsAndReminders';

interface UseLearningProgressOptions {
  onShowFloatingBubble: (bubble: FloatingBubblePayload | null) => void;
  onRecordVerbOutcome?: (params: {
    checklistId: ChecklistId;
    verbAr?: string;
    hadError: boolean;
    contextAr?: string;
  }) => void;
  onGrantXp: (
    amount: number,
    opts?: {
      comboCount?: number;
      celebration?: {
        kind: VictorySoundKind;
        titleAr: string;
        subtitleAr?: string;
      };
    },
  ) => void;
  onShowVictoryEvent: (event: VictoryEvent | null) => void;
  hasActiveSubscription: () => boolean;
  onGuardianViolation: (violation: GuardianViolation) => void;
}

export function useLearningProgress({
  onShowFloatingBubble,
  onRecordVerbOutcome,
  onGrantXp,
  onShowVictoryEvent,
  hasActiveSubscription,
  onGuardianViolation,
}: UseLearningProgressOptions) {
  const [methodoState, setMethodoState] = useState<UserMethodoState>(() =>
    loadUserState(),
  );
  const [decompositionSessions, setDecompositionSessions] = useState<
    ManhadjiyaDecompositionSession[]
  >(() => loadDecompositionSessions());
  const [curriculumProgress, setCurriculumProgress] =
    useState<CurriculumProgress>(() => loadCurriculumProgress());
  const [extraReviewedChapters, setExtraReviewedChapters] = useState<
    ProgramChapterId[]
  >(() => loadExtraReviewedChapters());
  const [lessonSm2Store, setLessonSm2Store] = useState<LessonSm2Store>(() =>
    loadLessonSm2Store(),
  );
  const [activeSession, setActiveSession] = useState<ActiveSession | null>(null);
  const [completedSprintState, setCompletedSprintState] = useState<{
    payload: CompletedSprintPayload;
    nonce: number;
  } | null>(null);
  const [lessonTarget, setLessonTarget] = useState<
    (LessonGoldTarget & { nonce: number }) | null
  >(null);

  const consistencyCheckedRef = useRef<boolean>(false);
  const initialBootStatesRef = useRef<{
    methodoState: UserMethodoState;
    curriculumProgress: CurriculumProgress;
  }>({ methodoState, curriculumProgress });
  const curriculumProgressRef = useRef<CurriculumProgress>(curriculumProgress);
  curriculumProgressRef.current = curriculumProgress;
  const lessonSm2StoreRef = useRef<LessonSm2Store>(lessonSm2Store);
  lessonSm2StoreRef.current = lessonSm2Store;
  const sprintRequestSeqRef = useRef<number>(0);

  const onShowBubbleRef = useRef(onShowFloatingBubble);
  onShowBubbleRef.current = onShowFloatingBubble;

  // On-app-load Web Crypto AES-256-GCM hydration + SHA-256 State Consistency Check + session bootstrap
  useEffect(() => {
    let active = true;
    void initServerSession();

    if (consistencyCheckedRef.current) return;

    const hydrateAndVerify = async () => {
      let bootMethodo = initialBootStatesRef.current.methodoState;
      let bootCurriculum = initialBootStatesRef.current.curriculumProgress;
      let hydratedFromAesGcm = false;

      const [aesMethodo, aesCurriculum] = await Promise.all([
        loadUserStateAsync(),
        loadCurriculumProgressAsync(),
      ]);

      if (!active) return;

      if (aesMethodo.found) {
        bootMethodo = aesMethodo.state;
        hydratedFromAesGcm = true;
      }

      if (aesCurriculum.found) {
        bootCurriculum = aesCurriculum.progress;
        hydratedFromAesGcm = true;
      }

      const consistency = verifyStateConsistencyOnLoad(bootMethodo, bootCurriculum);
      consistencyCheckedRef.current = true;

      if (!consistency.valid) {
        const cleanMethodo = createInitialUserState();
        const cleanCurriculum = createInitialCurriculumProgress();
        resetStorageTamperEventsCount();
        saveUserState(cleanMethodo);
        saveCurriculumProgress(cleanCurriculum);
        recordStateConsistencySnapshot(cleanMethodo, cleanCurriculum);
        initialBootStatesRef.current = {
          methodoState: cleanMethodo,
          curriculumProgress: cleanCurriculum,
        };
        setMethodoState(cleanMethodo);
        setCurriculumProgress(cleanCurriculum);
        onShowBubbleRef.current({
          isTrap: true,
          label: 'فحص سلامة البيانات (SHA-256)',
          message:
            'تم اكتشاف تعديل يدوي غير مصرّح به في بيانات التقدّم المحفوظة محلياً. تمت إعادة ضبط الحالة تلقائياً لحماية نزاهة بياناتك.',
        });
        return;
      }

      if (hydratedFromAesGcm) {
        initialBootStatesRef.current = {
          methodoState: bootMethodo,
          curriculumProgress: bootCurriculum,
        };
        setMethodoState(bootMethodo);
        setCurriculumProgress(bootCurriculum);
      } else {
        // Fresh boot: persist initial state encrypted with Web Crypto API AES-256-GCM
        saveUserState(bootMethodo);
        saveCurriculumProgress(bootCurriculum);
      }
    };

    void hydrateAndVerify();
    return () => {
      active = false;
    };
  }, []);

  // Persist methodology & curriculum states + refresh SHA-256 consistency hashes
  useEffect(() => {
    if (!consistencyCheckedRef.current) return;
    saveUserState(methodoState);
    saveCurriculumProgress(curriculumProgress);
    recordStateConsistencySnapshot(methodoState, curriculumProgress);
  }, [methodoState, curriculumProgress]);

  // Persist SM-2 lesson review schedules
  useEffect(() => {
    saveLessonSm2Store(lessonSm2Store);
  }, [lessonSm2Store]);

  const refreshExtraReviewedChapters = useCallback(() => {
    setExtraReviewedChapters(loadExtraReviewedChapters());
  }, []);

  const bumpDailyStreak = useCallback(() => {
    recordUserActivity();
    const today = todayIsoLocal();
    setMethodoState((prev) => {
      if (prev.last_active_date === today) return prev;
      return {
        ...prev,
        streak_days: prev.streak_days === 0 ? 1 : prev.streak_days + 1,
        total_active_days: prev.total_active_days + 1,
        last_active_date: today,
      };
    });
  }, []);

  const toggleThemeMode = useCallback(() => {
    setMethodoState((prev) => ({
      ...prev,
      theme: prev.theme === 'dark' ? 'light' : 'dark',
    }));
  }, []);

  const recordDecompositionSession = useCallback(
    (
      input: Omit<
        ManhadjiyaDecompositionSession,
        'id' | 'dateIso' | 'timestampMs'
      >,
    ) => {
      setDecompositionSessions((prev) => {
        const { sessions } = appendDecompositionSession(prev, input);
        return sessions;
      });
      onRecordVerbOutcome?.({
        checklistId: input.checklistId,
        verbAr: input.actionVerbAr,
        hadError: input.hadVerbError,
        contextAr: input.labelAr,
      });
    },
    [onRecordVerbOutcome],
  );

  const handleCommitLabResult = useCallback(
    (payload: LabCommitPayload): LabCommitOutcome => {
      const outcome = applyLabResultToMethodoState(
        methodoState,
        payload,
        todayIsoLocal(),
      );
      setMethodoState(outcome.nextState);
      const accuracyPct = Math.round((payload.totalScore20 / 20) * 100);
      const decomp = computeDrillDecompositionScores({
        checklistId: payload.checklistId,
        accuracy: accuracyPct,
        trapCode: payload.trapCode,
      });
      recordDecompositionSession({
        labelAr: `مختبر المنهجية · ${CHECKLIST_MAP[payload.checklistId]?.short_ar ?? 'تمرين'}`,
        source: 'lab',
        checklistId: payload.checklistId,
        actionVerbAr: decomp.actionVerbAr,
        verbAnalysis: decomp.verbAnalysis,
        dataExtraction: decomp.dataExtraction,
        synthesisLinking: decomp.synthesisLinking,
        hadVerbError: decomp.hadVerbError || !payload.passedMilestone,
        trapCode: payload.trapCode,
      });
      onGrantXp(outcome.xpEarned);
      bumpDailyStreak();
      return outcome;
    },
    [methodoState, recordDecompositionSession, onGrantXp, bumpDailyStreak],
  );

  const scheduleLessonSm2InWorker = useCallback(
    (chapterId: ProgramChapterId, quality: QualiteSm2 = 4) => {
      const existingRecord = lessonSm2StoreRef.current[chapterId] ?? null;
      const nowMs = Date.now();
      void callSm2Worker({
        type: 'compute_lesson_sm2_record',
        chapterId,
        existingRecord,
        quality,
        nowMs,
      }).then(({ record }) => {
        setLessonSm2Store((prev) => ({
          ...prev,
          [chapterId]: record,
        }));
      });
    },
    [],
  );

  const handleRecordLessonSm2Review = useCallback(
    (chapterId: ProgramChapterId, quality: QualiteSm2 = 4) => {
      scheduleLessonSm2InWorker(chapterId, quality);
      bumpDailyStreak();
    },
    [scheduleLessonSm2InWorker, bumpDailyStreak],
  );

  const handleRemoveLessonSm2Record = useCallback(
    (chapterId: ProgramChapterId) => {
      setLessonSm2Store((prev) => removeLessonSm2Record(prev, chapterId));
    },
    [],
  );

  const handleToggleLesson = useCallback(
    (unitId: UnitId) => {
      const wasMastered = curriculumProgress.completed_lessons.includes(unitId);
      setCurriculumProgress((prev) => toggleLessonMastered(prev, unitId));
      const chapterId: ProgramChapterId = unitId === 'u6' ? 'd2-photo' : unitId;
      if (!wasMastered) {
        scheduleLessonSm2InWorker(chapterId, 4);
      } else {
        setLessonSm2Store((prev) => removeLessonSm2Record(prev, chapterId));
      }
      bumpDailyStreak();
      if (!wasMastered) {
        onGrantXp(40);
        onShowFloatingBubble({
          isTrap: false,
          message:
            'أحسنت! راك في الطريق الصح — كمّلت ملخّص الوحدة (+40 XP)، وجدولنا لك موعد المراجعة القادم بـ SM-2!',
        });
      }
    },
    [
      curriculumProgress.completed_lessons,
      scheduleLessonSm2InWorker,
      bumpDailyStreak,
      onGrantXp,
      onShowFloatingBubble,
    ],
  );

  const handleRateLessonUnderstanding = useCallback(
    (chapterId: ProgramChapterId, rating: UnderstandingRatingValue) => {
      setCurriculumProgress((prev) =>
        rateLessonUnderstanding(prev, chapterId, rating),
      );
      recordUserActivity();
      const ch = getProgramChapter(chapterId);
      onShowFloatingBubble({
        isTrap: false,
        message:
          rating <= 3
            ? `تم حفظ تقييمك (${rating}/5) لدرس «${ch.shortAr}» — أضفناه لقائمة الدروس المقترحة للمراجعة.`
            : `ممتاز (${rating}/5)! فهمك لدرس «${ch.shortAr}» قوي ومثبّت للباك.`,
      });
    },
    [onShowFloatingBubble],
  );

  const scheduleFlashcardSm2InWorker = useCallback(
    (cardId: string, quality: QualiteSm2) => {
      const existingRecord =
        curriculumProgressRef.current.flashcard_reviews?.[cardId] ?? null;
      const nowMs = Date.now();
      void callSm2Worker({
        type: 'compute_flashcard_sm2_record',
        cardId,
        existingRecord,
        quality,
        nowMs,
      }).then(({ record, mastered }) => {
        setCurriculumProgress((prev) => {
          const existsInMastered = prev.mastered_flashcards.includes(cardId);
          const nextMastered = mastered
            ? existsInMastered
              ? prev.mastered_flashcards
              : [...prev.mastered_flashcards, cardId]
            : prev.mastered_flashcards.filter((id) => id !== cardId);
          return {
            ...prev,
            mastered_flashcards: nextMastered,
            flashcard_reviews: {
              ...(prev.flashcard_reviews ?? {}),
              [cardId]: record,
            },
          };
        });
      });
    },
    [],
  );

  const handleSetFlashcardMastered = useCallback(
    (cardId: string, mastered: boolean) => {
      scheduleFlashcardSm2InWorker(cardId, mastered ? 4 : 1);
      if (mastered) {
        bumpDailyStreak();
        onGrantXp(10);
        onShowFloatingBubble({
          isTrap: false,
          message:
            'أحسنت! راك في الطريق الصح — هاد المفهوم العلمي تثبّت في راسك للباك (+10 XP)!',
        });
      }
    },
    [scheduleFlashcardSm2InWorker, bumpDailyStreak, onGrantXp, onShowFloatingBubble],
  );

  const handleReviewFlashcardSm2 = useCallback(
    (cardId: string, quality: QualiteSm2) => {
      scheduleFlashcardSm2InWorker(cardId, quality);
      if (quality >= 3) {
        bumpDailyStreak();
        onGrantXp(10);
        onShowFloatingBubble({
          isTrap: false,
          message:
            quality === 5
              ? 'ممتاز يا بطل! (+10 XP) جدولتلك البطاقة في SM-2 لفترة أطول لأنك متمكّن منها!'
              : 'أحسنت! راك في الطريق الصح (+10 XP) — تم تحديث موعد المراجعة القادمة حسب SM-2!',
        });
      }
    },
    [scheduleFlashcardSm2InWorker, bumpDailyStreak, onGrantXp, onShowFloatingBubble],
  );

  const handleMarkBugSolved = useCallback(
    (bugId: string) => {
      setCurriculumProgress((prev) => markBugSolved(prev, bugId));
      bumpDailyStreak();
      onGrantXp(25);
      onShowFloatingBubble({
        isTrap: false,
        message:
          'يعطيك الصحة! (+25 XP) صدّت الفخ العلمي قبل ما يطيّحك نهار الباك!',
      });
    },
    [bumpDailyStreak, onGrantXp, onShowFloatingBubble],
  );

  const handleFinishQuiz = useCallback(
    (correct: number, total: number) => {
      setCurriculumProgress((prev) => recordQuizSprint(prev, correct, total));
      bumpDailyStreak();
      const pct = total > 0 ? correct / total : 1;
      const sprintSound = resolveSprintVictorySound(correct, total);
      if (sprintSound) {
        const pctInt = Math.round(pct * 100);
        onShowVictoryEvent({
          nonce: Date.now() + Math.random(),
          kind: sprintSound,
          titleAr:
            sprintSound === 'sprint_perfect'
              ? `تتويج سبرنت ممتاز (${pctInt}%)!`
              : sprintSound === 'sprint_complete'
                ? `أتممت السبرنت بنجاح (${correct}/${total})!`
                : `أكملت السبرنت (${correct}/${total}) — واصل!`,
          subtitleAr:
            sprintSound === 'sprint_perfect'
              ? 'سيطرة كاملة على المعارف — جاهز للبكالوريا!'
              : 'كل سبرنت مكتمل يرفع جاهزيتك في رادار الباك',
        });
      }
      onShowFloatingBubble(
        pct < 0.65
          ? {
              isTrap: true,
              message:
                'ركّز شوية يا بطل! طحت في بعض الفخاخ، عاود السبرنت باش تثبّت المعارف.',
            }
          : {
              isTrap: false,
              message: `أحسنت! راك في الطريق الصح — جبت ${correct}/${total} في سبرنت المعارف!`,
            },
      );
    },
    [bumpDailyStreak, onShowVictoryEvent, onShowFloatingBubble],
  );

  const handleStartCompletedUnitsSprint = useCallback(
    (allowedDomains: DomainId[]) => {
      const freshExtra = loadExtraReviewedChapters();
      setExtraReviewedChapters(freshExtra);
      onShowFloatingBubble(null);
      const seq = ++sprintRequestSeqRef.current;
      void callSm2Worker({
        type: 'build_completed_sprint',
        completedLessons: curriculumProgressRef.current.completed_lessons,
        extraReviewedChapters: freshExtra,
        allowedDomains,
        count: DEFAULT_SPRINT_QUESTION_COUNT,
      }).then((payload) => {
        if (sprintRequestSeqRef.current !== seq) return;
        setCompletedSprintState({ payload, nonce: Date.now() });
      });
    },
    [onShowFloatingBubble],
  );

  const handleReshuffleCompletedUnitsSprint = useCallback(
    (allowedDomains: DomainId[]) => {
      const freshExtra = loadExtraReviewedChapters();
      setExtraReviewedChapters(freshExtra);
      const seq = ++sprintRequestSeqRef.current;
      void callSm2Worker({
        type: 'build_completed_sprint',
        completedLessons: curriculumProgressRef.current.completed_lessons,
        extraReviewedChapters: freshExtra,
        allowedDomains,
        count: DEFAULT_SPRINT_QUESTION_COUNT,
      }).then((payload) => {
        if (sprintRequestSeqRef.current !== seq) return;
        setCompletedSprintState((prev) => ({
          payload,
          nonce: (prev?.nonce ?? 0) + 1,
        }));
      });
    },
    [],
  );

  const handleStartDay = useCallback(
    (day: RoadmapDay) => {
      const drill = DRILL_MAP[day.drill_id];
      if (!drill) return;
      recordUserActivity();
      onShowFloatingBubble(null);
      setActiveSession({
        drill,
        titleAr: `اليوم ${day.day} · ${day.title_ar}`,
        mode: day.mode,
        dayNumber: day.day,
      });
    },
    [onShowFloatingBubble],
  );

  const handleLaunchUnitMethodo = useCallback(
    (drillId: string, unitTitle: string) => {
      const drill = DRILL_MAP[drillId];
      if (!drill) return;
      setActiveSession({
        drill,
        titleAr: `تطبيق منهجية · ${unitTitle}`,
        mode: methodoState.active_fading_mode,
      });
    },
    [methodoState.active_fading_mode],
  );

  const handleStartTargetedChecklist = useCallback(
    (checklistId: ChecklistId) => {
      const matching =
        DRILLS.find(
          (d) => d.target_checklist === checklistId && d.type !== 'weekly_boss',
        ) ?? DRILLS[0];
      if (!matching) return;
      recordUserActivity();
      const chk = CHECKLIST_MAP[checklistId];
      setActiveSession({
        drill: matching,
        titleAr: `تدريب سريع · ${chk.short_ar}`,
        mode: methodoState.active_fading_mode,
      });
    },
    [methodoState.active_fading_mode],
  );

  const handleLaunchLabDrill = useCallback(
    (drill: DrillPayload, titleAr: string) => {
      recordUserActivity();
      setActiveSession({
        drill,
        titleAr,
        mode: methodoState.active_fading_mode,
      });
    },
    [methodoState.active_fading_mode],
  );

  const handleSetManualCurrentDay = useCallback(
    (day: number, syncCompletedDays: boolean) => {
      const guardedSetDay = defaultSecurityGuardian.wrap(
        {
          actionName: 'handleSetManualCurrentDay',
          policy: 'require_valid_session',
          hasActiveSubscription,
          onViolation: onGuardianViolation,
        },
        (targetDay: number, syncCompleted: boolean) => {
          setMethodoState((prev) =>
            setManualCurrentDay(prev, targetDay, {
              syncCompletedDays: syncCompleted,
            }),
          );
        },
      );
      void guardedSetDay(day, syncCompletedDays);
    },
    [hasActiveSubscription, onGuardianViolation],
  );

  const handleCompleteSession = useCallback(
    ({
      accuracy,
      dayNumber,
      checklistId,
      trapCode,
      durationSec,
    }: {
      accuracy: number;
      dayNumber?: number;
      checklistId: ChecklistId;
      trapCode?: string;
      durationSec?: number;
    }) => {
      recordUserActivity();
      playRevisionAlertSound({ context: 'methodo_session' });
      const today = todayIsoLocal();
      setMethodoState((prev) => {
        if (typeof dayNumber === 'number') {
          return recordDayCompletion(
            prev,
            dayNumber,
            accuracy,
            today,
            trapCode,
            durationSec,
          );
        }
        return recordTargetedRadarBoost(
          prev,
          checklistId,
          accuracy,
          today,
          trapCode,
          durationSec,
        );
      });
      const decomp = computeDrillDecompositionScores({
        checklistId,
        accuracy,
        trapCode,
      });
      recordDecompositionSession({
        labelAr:
          typeof dayNumber === 'number'
            ? `اليوم ${dayNumber} · ${CHECKLIST_MAP[checklistId]?.short_ar ?? 'منهجية'}`
            : `تدريب · ${CHECKLIST_MAP[checklistId]?.short_ar ?? 'منهجية'}`,
        source: 'drill',
        checklistId,
        actionVerbAr: decomp.actionVerbAr,
        verbAnalysis: decomp.verbAnalysis,
        dataExtraction: decomp.dataExtraction,
        synthesisLinking: decomp.synthesisLinking,
        hadVerbError: decomp.hadVerbError,
        trapCode,
      });
      const earnedXp = typeof dayNumber === 'number' ? 60 : 45;
      onGrantXp(earnedXp, {
        celebration: {
          kind: 'drill_win',
          titleAr: `أحسنت! +${earnedXp} XP في المنهجية`,
          subtitleAr:
            typeof dayNumber === 'number'
              ? 'أتممت تمرين 3 دقائق بنجاح ورفعت رادار الباك'
              : 'تدريب منهجي مكتمل · خطوة أقرب لـ 20/20',
        },
      });
      onShowFloatingBubble(
        trapCode
          ? {
              isTrap: true,
              message:
                'ما تقلقش يا بطل! فقت بالفخ القاتل هنا خير ما تطيح فيه نهار الباك.',
            }
          : {
              isTrap: false,
              message: `أحسنت! راك في الطريق الصح (+${earnedXp} XP) — زاد الرادار تاعك في المنهجية!`,
            },
      );
    },
    [recordDecompositionSession, onGrantXp, onShowFloatingBubble],
  );

  const handleApplyDiagnosticRadarSeed = useCallback(
    (radarSeed: Record<ChecklistId, number>, estimatedBac20: number) => {
      setMethodoState((prev) => ({
        ...prev,
        radar_scores: {
          ...prev.radar_scores,
          ...radarSeed,
        },
        last_active_date: todayIsoLocal(),
      }));
      onGrantXp(25, {
        celebration: {
          kind: 'drill_win',
          titleAr: `تم تحديد مستواك الحقيقي (${estimatedBac20}/20)`,
          subtitleAr: 'الرادار الآن يعكس نقاط قوتك وفخاخ المنهجية بدقّة · +25 XP',
        },
      });
    },
    [onGrantXp],
  );

  return {
    methodoState,
    decompositionSessions,
    curriculumProgress,
    extraReviewedChapters,
    lessonSm2Store,
    activeSession,
    completedSprintState,
    lessonTarget,
    setActiveSession,
    setCompletedSprintState,
    setLessonTarget,
    refreshExtraReviewedChapters,
    toggleThemeMode,
    recordDecompositionSession,
    handleCommitLabResult,
    handleRecordLessonSm2Review,
    handleRemoveLessonSm2Record,
    handleToggleLesson,
    handleRateLessonUnderstanding,
    handleSetFlashcardMastered,
    handleReviewFlashcardSm2,
    handleMarkBugSolved,
    handleFinishQuiz,
    handleStartCompletedUnitsSprint,
    handleReshuffleCompletedUnitsSprint,
    handleStartDay,
    handleLaunchUnitMethodo,
    handleStartTargetedChecklist,
    handleLaunchLabDrill,
    handleSetManualCurrentDay,
    handleCompleteSession,
    handleApplyDiagnosticRadarSeed,
  };
}
