// src/integration/dailyReviewLifecycle.integration.test.ts
// End-to-end integration tests for the app's critical paths:
// 1. Full Daily Review (المراجعة اليومية) lifecycle: onboarding -> preferred-time
//    notification scheduling -> today's checklist & roadmap launch -> drill completion ->
//    XP & analytics update -> encrypted persistence -> reload + SHA-256 verification.
// 2. Multi-day Daily Review streak progression, snooze behavior, checklist rollover & inactivity gap.
// 3. Lesson Mastery -> SM-2 spaced repetition -> Completed Units Sprint -> Quiz persistence.
// 4. Subscription entitlement boundary & SHA-256 tamper detection / clean recovery.

import { afterEach, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CAHIER_FLASHCARDS,
} from '../lib/cahierCorpus';
import {
  DEFAULT_SPRINT_QUESTION_COUNT,
  buildCompletedUnitsSprint,
} from '../lib/completedUnitsSprint';
import {
  createInitialCurriculumProgress,
  loadCurriculumProgress,
  rateLessonUnderstanding,
  recordQuizSprint,
  reviewFlashcardSm2,
  saveCurriculumProgress,
  toggleLessonMastered,
} from '../lib/curriculumEngine';
import {
  buildDailyReviewNotificationContent,
  createDefaultNotificationPref,
  loadDailyNotificationPref,
  saveDailyNotificationPref,
  shouldTriggerDailyNotification,
  snoozeDailyNotification,
} from '../lib/dailyNotificationScheduler';
import {
  awardXp,
  createInitialGamificationState,
  loadGamificationState,
  saveGamificationState,
} from '../lib/gamificationEngine';
import {
  getAllowedDomainsForLevel,
  loadSavedStudentLevel,
  resolveInitialFlowState,
  saveStudentLevel,
} from '../lib/guidedFlow';
import {
  INACTIVITY_THRESHOLD_MS,
  buildInactivityReminderMessage,
  isInactiveFor24Hours,
  loadInactivityState,
  recordUserActivity,
} from '../lib/inactivityReminder';
import {
  loadLessonSm2Store,
  recordLessonSm2Review,
  saveLessonSm2Store,
} from '../lib/lessonSm2Schedule';
import {
  DRILL_MAP,
  ROADMAP_DAYS,
  createInitialUserState,
  getNextDayToPlay,
  loadUserState,
  recordDayCompletion,
  saveUserState,
} from '../lib/methodoEngine';
import {
  resetStorageTamperEventsCount,
} from '../lib/secureLocalStorage';
import {
  METHODO_STATE_STORAGE_KEY,
  recordStateConsistencySnapshot,
  verifyStateConsistencyOnLoad,
} from '../lib/stateConsistencyCheck';
import {
  FREE_TIER_CHAPTER_IDS,
  createDefaultSubscriptionState,
  isChapterUnlocked,
  isDomainUnlocked,
} from '../lib/subscriptionEngine';
import {
  buildTodayChecklistItems,
  getTodayChecklistSummary,
  loadTodayChecklistChecked,
  saveTodayChecklistChecked,
  toggleTodayChecklistItem,
} from '../lib/todayChecklist';
import {
  buildLast7DaysReviewAnalytics,
} from '../lib/weeklyReviewAnalytics';

interface MemoryLocalStorage {
  readonly map: Map<string, string>;
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
  clear: () => void;
  key: (index: number) => string | null;
  readonly length: number;
}

function createMemoryLocalStorage(): MemoryLocalStorage {
  const map = new Map<string, string>();
  return {
    map,
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
    removeItem(key: string) {
      map.delete(key);
    },
    clear() {
      map.clear();
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    get length() {
      return map.size;
    },
  };
}

let originalWindowDescriptor: PropertyDescriptor | undefined;
let storage: MemoryLocalStorage;

function installBrowserSandbox() {
  storage = createMemoryLocalStorage();
  originalWindowDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    writable: true,
    value: {
      localStorage: storage,
      location: { origin: 'http://localhost:3000', href: 'http://localhost:3000/' },
      navigator: {
        userAgent: 'KunzIntegrationTestRunner/1.0',
        language: 'ar-DZ',
      },
      screen: { width: 1440, height: 900, colorDepth: 24 },
    },
  });
  resetStorageTamperEventsCount();
}

function teardownBrowserSandbox() {
  resetStorageTamperEventsCount();
  if (originalWindowDescriptor) {
    Object.defineProperty(globalThis, 'window', originalWindowDescriptor);
  } else {
    delete (globalThis as { window?: unknown }).window;
  }
}

describe('Integration: Daily Review Lifecycle & Critical App Paths', () => {
  beforeEach(() => {
    installBrowserSandbox();
  });

  afterEach(() => {
    teardownBrowserSandbox();
  });

  it('runs the full Daily Review lifecycle from onboarding and scheduled reminder through drill completion to encrypted persistence & reload integrity', () => {
    const todayDate = new Date(2026, 3, 10, 19, 35, 0); // 2026-04-10 19:35 local
    const todayIso = '2026-04-10';
    const beforeReminderTime = new Date(2026, 3, 10, 18, 55, 0);

    // 1. Fresh onboarding & initial flow resolution
    const bootFlow = resolveInitialFlowState(loadSavedStudentLevel(), '');
    assert.equal(bootFlow.step, 'level');

    saveStudentLevel('3as_se');
    assert.equal(loadSavedStudentLevel(), '3as_se');

    const postOnboardFlow = resolveInitialFlowState(
      loadSavedStudentLevel(),
      '?autostart=1',
    );
    assert.equal(postOnboardFlow.step, 'rubrique');
    assert.equal(postOnboardFlow.level, '3as_se');

    // Initialize core states & baseline SHA-256 snapshot (simulating useLearningProgress boot)
    let methodo = createInitialUserState(todayIso);
    const curriculum = createInitialCurriculumProgress();
    let gamification = createInitialGamificationState(todayDate);

    const bootIntegrity = verifyStateConsistencyOnLoad(methodo, curriculum);
    assert.equal(bootIntegrity.valid, true);
    assert.equal(bootIntegrity.status, 'initialized');

    // 2. Configure preferred daily reminder time (19:30) and verify trigger timing
    const savedPref = saveDailyNotificationPref({
      ...createDefaultNotificationPref(),
      enabled: true,
      preferredTime: '19:30',
      soundEnabled: true,
    });
    assert.equal(savedPref.enabled, true);
    assert.equal(savedPref.preferredTime, '19:30');

    // Before 19:30 -> must NOT trigger
    assert.equal(
      shouldTriggerDailyNotification({
        pref: loadDailyNotificationPref(),
        lastActiveDate: methodo.last_active_date,
        now: beforeReminderTime,
      }),
      false,
    );

    // At 19:35 before review -> MUST trigger
    assert.equal(
      shouldTriggerDailyNotification({
        pref: loadDailyNotificationPref(),
        lastActiveDate: methodo.last_active_date,
        now: todayDate,
      }),
      true,
    );

    const day1 = getNextDayToPlay(methodo);
    assert.equal(day1.day, 1);
    const notifContent = buildDailyReviewNotificationContent({
      currentDay: day1.day,
      dayTitleAr: day1.title_ar,
      streakDays: methodo.streak_days,
    });
    assert.ok(notifContent.title.includes('كوتش سينا'));
    assert.ok(notifContent.body.includes(`اليوم ${day1.day}`));

    // 3. Build Today's Checklist anchored at Day 1 & verify drill availability
    const freeSub = createDefaultSubscriptionState();
    const allowedDomains = getAllowedDomainsForLevel('3as_se');
    const checklistBefore = buildTodayChecklistItems(methodo, ROADMAP_DAYS, {
      allowedDomains,
      unlockedChapterIds: [...FREE_TIER_CHAPTER_IDS],
    });
    assert.equal(checklistBefore.length, 3);
    assert.equal(checklistBefore[0].dayNumber, 1);
    assert.equal(checklistBefore[0].completedByRoadmap, false);

    const day1Drill = DRILL_MAP[day1.drill_id];
    assert.ok(day1Drill, 'Day 1 drill must exist in DRILL_MAP');
    const radarBefore = methodo.radar_scores[day1Drill.target_checklist];

    // 4. Launch & complete Day 1 Daily 3-Minute Review
    recordUserActivity(todayDate.getTime());
    methodo = recordDayCompletion(
      methodo,
      day1.day,
      0.9,
      todayIso,
      undefined,
      175,
    );

    const xpOutcome = awardXp(gamification, 60, { now: todayDate });
    gamification = xpOutcome.nextState;

    let checkedIds = toggleTodayChecklistItem([], checklistBefore[0].id);

    // Persist every state exactly as hooks do on commit
    saveUserState(methodo);
    saveCurriculumProgress(curriculum);
    recordStateConsistencySnapshot(methodo, curriculum);
    saveGamificationState(gamification);
    saveTodayChecklistChecked(checkedIds, todayIso);
    saveDailyNotificationPref({
      ...loadDailyNotificationPref(),
      lastNotifiedDate: todayIso,
      snoozeUntilMs: null,
    });

    // Verify encrypted envelope was actually written (not plaintext JSON)
    const rawMethodoStored = storage.getItem(METHODO_STATE_STORAGE_KEY);
    assert.ok(rawMethodoStored?.startsWith('kunz_enc_v1:'));

    // 5. Post-completion domain invariants
    assert.deepEqual(methodo.completed_days, [1]);
    assert.equal(methodo.current_day, 2);
    assert.equal(methodo.streak_days, 1);
    assert.equal(methodo.total_active_days, 1);
    assert.equal(methodo.last_active_date, todayIso);
    assert.ok(
      methodo.radar_scores[day1Drill.target_checklist] > radarBefore,
      'Completing Day 1 drill must raise target radar skill score',
    );
    assert.equal(
      methodo.radar_history[methodo.radar_history.length - 1].kind,
      'day',
    );
    assert.equal(
      methodo.radar_history[methodo.radar_history.length - 1].duration_sec,
      175,
    );

    // Duplicate notification suppression once today's review is completed
    assert.equal(
      shouldTriggerDailyNotification({
        pref: loadDailyNotificationPref(),
        lastActiveDate: methodo.last_active_date,
        now: new Date(2026, 3, 10, 21, 0, 0),
      }),
      false,
    );

    // 6. Simulated Full App Reload & SHA-256 Consistency Verification
    const reloadedMethodo = loadUserState();
    const reloadedCurriculum = loadCurriculumProgress();
    const reloadedGamification = loadGamificationState(todayDate);
    const reloadedChecked = loadTodayChecklistChecked(todayIso);
    const reloadedPref = loadDailyNotificationPref();
    const reloadedInactivity = loadInactivityState();

    const reloadIntegrity = verifyStateConsistencyOnLoad(
      reloadedMethodo,
      reloadedCurriculum,
    );
    assert.equal(reloadIntegrity.valid, true);
    assert.equal(reloadIntegrity.status, 'verified');

    assert.equal(reloadedMethodo.current_day, 2);
    assert.deepEqual(reloadedMethodo.completed_days, [1]);
    assert.equal(reloadedMethodo.streak_days, 1);
    assert.equal(reloadedMethodo.last_active_date, todayIso);
    assert.equal(reloadedGamification.totalXp, 60);
    assert.equal(reloadedGamification.weeklyXp, 60);
    assert.deepEqual(reloadedChecked, [checklistBefore[0].id]);
    assert.equal(reloadedPref.preferredTime, '19:30');
    assert.equal(reloadedInactivity?.last_activity_at, todayDate.getTime());

    // Verify 7-day analytics picks up today's completed Daily Review session
    const weekly = buildLast7DaysReviewAnalytics({
      methodoState: reloadedMethodo,
      curriculumProgress: reloadedCurriculum,
      now: todayDate,
    });
    assert.equal(weekly.summary.activeDaysCount, 1);
    assert.equal(weekly.days[weekly.days.length - 1].isActiveDay, true);
    assert.ok(weekly.days[weekly.days.length - 1].sessionsCount >= 1);

    // Ensure free-tier entitlement remains intact on reload
    assert.equal(isChapterUnlocked('u1', freeSub), true);
    assert.equal(isDomainUnlocked('d2', freeSub), false);
  });

  it('handles multi-day Daily Review streak progression, snooze window, next-day checklist rollover, and missed-day inactivity recovery', () => {
    const day1Date = new Date(2026, 3, 1, 20, 0, 0);
    const day1Iso = '2026-04-01';
    const day2BeforeSnoozeEnd = new Date(2026, 3, 2, 19, 40, 0);
    const day2AfterSnoozeEnd = new Date(2026, 3, 2, 19, 55, 0);
    const day2Iso = '2026-04-02';
    const day5AfterGap = new Date(2026, 3, 5, 20, 10, 0);
    const day5Iso = '2026-04-05';

    // Day 1 completion
    let methodo = createInitialUserState(day1Iso);
    const curriculum = createInitialCurriculumProgress();
    methodo = recordDayCompletion(methodo, 1, 0.85, day1Iso, undefined, 160);
    recordUserActivity(day1Date.getTime());
    saveUserState(methodo);
    saveCurriculumProgress(curriculum);
    recordStateConsistencySnapshot(methodo, curriculum);
    saveTodayChecklistChecked(['roadmap-day-1'], day1Iso);

    const pref = saveDailyNotificationPref({
      ...createDefaultNotificationPref(),
      enabled: true,
      preferredTime: '19:30',
      lastNotifiedDate: day1Iso,
    });

    // Day 2: checklist manual check-offs reset automatically for new date
    assert.deepEqual(loadTodayChecklistChecked(day2Iso), []);

    // Day 2: at 19:35 reminder is eligible -> student snoozes 15 minutes
    const day2TriggerTime = new Date(2026, 3, 2, 19, 35, 0);
    assert.equal(
      shouldTriggerDailyNotification({
        pref,
        lastActiveDate: methodo.last_active_date,
        now: day2TriggerTime,
      }),
      true,
    );

    const snoozed = saveDailyNotificationPref(
      snoozeDailyNotification(pref, 15, day2TriggerTime.getTime()),
    );
    // During snooze (19:40 < 19:50) -> suppressed
    assert.equal(
      shouldTriggerDailyNotification({
        pref: snoozed,
        lastActiveDate: methodo.last_active_date,
        now: day2BeforeSnoozeEnd,
      }),
      false,
    );
    // After snooze expires (19:55 >= 19:50) -> eligible again
    assert.equal(
      shouldTriggerDailyNotification({
        pref: snoozed,
        lastActiveDate: methodo.last_active_date,
        now: day2AfterSnoozeEnd,
      }),
      true,
    );

    // Student completes Day 2 -> consecutive streak increments to 2
    methodo = recordDayCompletion(methodo, 2, 1.0, day2Iso, undefined, 140);
    recordUserActivity(day2AfterSnoozeEnd.getTime());
    saveUserState(methodo);
    recordStateConsistencySnapshot(methodo, curriculum);

    const reloadedDay2 = loadUserState();
    assert.equal(reloadedDay2.streak_days, 2);
    assert.equal(reloadedDay2.total_active_days, 2);
    assert.equal(reloadedDay2.current_day, 3);
    assert.deepEqual(reloadedDay2.completed_days, [1, 2]);
    assert.equal(
      verifyStateConsistencyOnLoad(reloadedDay2, curriculum).valid,
      true,
    );

    // 3-day inactivity gap -> inactivity reminder activates with Day 3 challenge
    const inactivityState = loadInactivityState();
    assert.ok(inactivityState);
    assert.equal(
      isInactiveFor24Hours(
        inactivityState,
        day5AfterGap.getTime(),
        INACTIVITY_THRESHOLD_MS,
      ),
      true,
    );
    const day3 = getNextDayToPlay(reloadedDay2);
    const reminderMsg = buildInactivityReminderMessage(72, day3.day, day3.title_ar);
    assert.ok(reminderMsg.includes(`اليوم ${day3.day}`));

    // Completing Day 3 after gap resets streak cleanly to 1 while preserving all progress
    const afterGapMethodo = recordDayCompletion(
      reloadedDay2,
      day3.day,
      0.8,
      day5Iso,
      undefined,
      190,
    );
    assert.equal(afterGapMethodo.streak_days, 1);
    assert.equal(afterGapMethodo.total_active_days, 3);
    assert.deepEqual(afterGapMethodo.completed_days, [1, 2, 3]);
    assert.equal(afterGapMethodo.current_day, 4);
  });

  it('integrates lesson mastery, SM-2 scheduling, flashcard review, completed-units sprint, and 7-day analytics across reload', () => {
    const now = new Date(2026, 3, 12, 15, 0, 0);
    const todayIso = '2026-04-12';

    const methodo = createInitialUserState(todayIso);
    let curriculum = createInitialCurriculumProgress();
    let sm2Store = loadLessonSm2Store();

    // 1. Master Unit 1 lesson, rate understanding, schedule SM-2 review, review a U1 flashcard
    curriculum = toggleLessonMastered(curriculum, 'u1');
    curriculum = rateLessonUnderstanding(curriculum, 'u1', 4);
    sm2Store = recordLessonSm2Review(sm2Store, 'u1', 4, now.getTime());

    const u1Card = CAHIER_FLASHCARDS.find((card) => card.unitId === 1);
    assert.ok(u1Card, 'Unit 1 flashcard must exist');
    curriculum = reviewFlashcardSm2(curriculum, u1Card.id, 5, now.getTime());

    // 2. Build a Completed Units Quick Sprint scoped strictly to mastered unit u1
    const sprint = buildCompletedUnitsSprint({
      completedLessons: curriculum.completed_lessons,
      extraReviewedChapters: [],
      allowedDomains: getAllowedDomainsForLevel('3as_se'),
      count: DEFAULT_SPRINT_QUESTION_COUNT,
    });
    assert.ok(sprint.questions.length > 0);
    assert.ok(
      sprint.questions.every((q) => q.unitId === 1),
      'Completed-units sprint must only draw questions from mastered unit 1',
    );

    // 3. Finish sprint quiz & persist all stores + SHA-256 consistency snapshot
    curriculum = recordQuizSprint(
      curriculum,
      sprint.questions.length - 1,
      sprint.questions.length,
    );
    saveUserState(methodo);
    saveCurriculumProgress(curriculum);
    saveLessonSm2Store(sm2Store);
    recordStateConsistencySnapshot(methodo, curriculum);

    // 4. Reload & verify persistence, integrity, and 7-day analytics
    const reloadedMethodo = loadUserState();
    const reloadedCurriculum = loadCurriculumProgress();
    const reloadedSm2 = loadLessonSm2Store();

    const integrity = verifyStateConsistencyOnLoad(
      reloadedMethodo,
      reloadedCurriculum,
    );
    assert.equal(integrity.valid, true);
    assert.equal(integrity.status, 'verified');

    assert.deepEqual(reloadedCurriculum.completed_lessons, ['u1']);
    assert.equal(reloadedCurriculum.lesson_understanding_ratings.u1?.rating, 4);
    assert.ok(reloadedCurriculum.flashcard_reviews[u1Card.id]);
    assert.equal(reloadedCurriculum.quiz_runs, 1);
    assert.ok(reloadedSm2.u1 && reloadedSm2.u1.interval_days >= 1);

    const analytics = buildLast7DaysReviewAnalytics({
      methodoState: reloadedMethodo,
      curriculumProgress: reloadedCurriculum,
      lessonSm2Store: reloadedSm2,
      now,
    });
    assert.ok(analytics.summary.completedUnitsIn7Days >= 1);
    assert.ok(analytics.summary.activeDaysCount >= 1);
  });

  it('enforces free-tier boundaries in Daily Review checklist and detects + recovers from localStorage tampering', () => {
    const todayIso = '2026-04-15';
    const initialMethodo = createInitialUserState(todayIso);
    const initialCurriculum = createInitialCurriculumProgress();

    // Free-tier checklist must never surface locked paid chapters (u4, u5, d2-*, d3-*)
    const freeChecklist = buildTodayChecklistItems(initialMethodo, ROADMAP_DAYS, {
      allowedDomains: getAllowedDomainsForLevel('3as_se'),
      unlockedChapterIds: [...FREE_TIER_CHAPTER_IDS],
    });
    assert.ok(freeChecklist.length > 0);
    for (const item of freeChecklist) {
      assert.ok(
        item.chapterId === 'all' ||
          FREE_TIER_CHAPTER_IDS.includes(item.chapterId as (typeof FREE_TIER_CHAPTER_IDS)[number]),
        `Free-tier checklist leaked locked chapter: ${item.chapterId}`,
      );
    }
    const summaryBefore = getTodayChecklistSummary(freeChecklist, []);
    assert.equal(summaryBefore.completed, 0);

    // Save clean baseline
    saveUserState(initialMethodo);
    saveCurriculumProgress(initialCurriculum);
    recordStateConsistencySnapshot(initialMethodo, initialCurriculum);

    // Simulate DevTools tampering: overwrite encrypted methodo payload directly
    storage.setItem(
      METHODO_STATE_STORAGE_KEY,
      JSON.stringify({ current_day: 99, streak_days: 999 }),
    );

    // Encrypted reader detects tamper -> loadUserState falls back safely & consistency check rejects
    const afterTamperMethodo = loadUserState();
    const afterTamperCurriculum = loadCurriculumProgress();
    const verdict = verifyStateConsistencyOnLoad(
      afterTamperMethodo,
      afterTamperCurriculum,
    );
    assert.equal(verdict.valid, false);
    assert.equal(verdict.status, 'tampered');

    // Clean recovery workflow (mirrors useLearningProgress boot recovery)
    const recoveredMethodo = createInitialUserState(todayIso);
    const recoveredCurriculum = createInitialCurriculumProgress();
    resetStorageTamperEventsCount();
    saveUserState(recoveredMethodo);
    saveCurriculumProgress(recoveredCurriculum);
    recordStateConsistencySnapshot(recoveredMethodo, recoveredCurriculum);

    const postRecovery = verifyStateConsistencyOnLoad(
      loadUserState(),
      loadCurriculumProgress(),
    );
    assert.equal(postRecovery.valid, true);
    assert.equal(postRecovery.status, 'verified');
  });
});
