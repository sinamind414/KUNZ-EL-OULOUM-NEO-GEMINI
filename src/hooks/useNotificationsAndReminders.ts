// src/hooks/useNotificationsAndReminders.ts
// Encapsulates daily preferred-time Push/Service Worker notification scheduling,
// cross-tab storage sync, ?dailyReview=1 deep-link & SW notificationclick bridge,
// 24-hour inactivity reminders, floating Captain bubble, and Morchid chat bridge.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MORCHID_ASK_EVENT, type MorchidAskDetail } from '../lib/morchidBridge';
import { playRevisionAlertSound } from '../lib/revisionAlertSound';
import { ROADMAP_DAYS, todayIsoLocal, type ChecklistId } from '../lib/methodoEngine';
import {
  buildInactivityReminderMessage,
  getHoursInactive,
  isInactiveFor24Hours,
  loadInactivityState,
  recordUserActivity,
} from '../lib/inactivityReminder';
import {
  DAILY_NOTIFICATION_STORAGE_KEY,
  buildDailyReviewNotificationContent,
  computeSmartReminderRecommendation,
  dispatchDailyReviewNotificationAsync,
  getEffectiveNotificationTime,
  getMsUntilNextPreferredTime,
  loadActivityPaceSamples,
  loadDailyNotificationPref,
  saveDailyNotificationPref,
  shouldTriggerDailyNotification,
  snoozeDailyNotification,
  type DailyNotificationPreference,
} from '../lib/dailyNotificationScheduler';
import {
  SMART_ALERTS_ENABLED_STORAGE_KEY,
  SMART_VERB_ERRORS_STORAGE_KEY,
  clearVerbErrorsForChecklist,
  detectSmartMethodoAlert,
  dismissSmartAlertForChecklist,
  listTrackedVerbErrors,
  loadSmartAlertsEnabled,
  loadSmartVerbErrorStore,
  recordVerbErrorInStore,
  saveSmartAlertsEnabled,
  saveSmartVerbErrorStore,
  type ActionVerbErrorEntry,
  type SmartMethodoAlert,
  type SmartVerbErrorStore,
} from '../lib/smartMethodoAlerts';

export interface FloatingBubblePayload {
  message: string;
  isTrap: boolean;
  label?: string;
  isInactivityReminder?: boolean;
  isSmartMethodoAlert?: boolean;
  smartAlert?: SmartMethodoAlert;
}

interface UseNotificationsAndRemindersOptions {
  currentDay: number;
  lastActiveDate: string | null;
  streakDays: number;
  completedDaysCount?: number;
  frequentTrapsHit?: ReadonlyArray<{ trap_code: string; count: number }>;
  onShowFloatingBubble: (bubble: FloatingBubblePayload | null) => void;
  onLaunchDaily3MinFromNotification: () => void;
  onOpenSmartMethodoCard?: (checklistId: ChecklistId) => void;
}

export function useNotificationsAndReminders({
  currentDay,
  lastActiveDate,
  streakDays,
  completedDaysCount = 0,
  frequentTrapsHit = [],
  onShowFloatingBubble,
  onLaunchDaily3MinFromNotification,
  onOpenSmartMethodoCard,
}: UseNotificationsAndRemindersOptions) {
  const [dailyNotificationPref, setDailyNotificationPref] =
    useState<DailyNotificationPreference>(() => loadDailyNotificationPref());

  const [smartAlertsEnabled, setSmartAlertsEnabledState] = useState<boolean>(
    () => loadSmartAlertsEnabled(),
  );
  const [verbErrorStore, setVerbErrorStore] = useState<SmartVerbErrorStore>(
    () => loadSmartVerbErrorStore(),
  );

  const [capitaineOpen, setCapitaineOpen] = useState(false);
  const [capitaineGlossaryOpen, setCapitaineGlossaryOpen] = useState(false);
  const [capitaineQuestion, setCapitaineQuestion] = useState<string | null>(null);
  const [capitaineQuestionOrigine, setCapitaineQuestionOrigine] = useState<
    string | null
  >(null);

  const launchDailyRef = useRef(onLaunchDaily3MinFromNotification);
  launchDailyRef.current = onLaunchDaily3MinFromNotification;
  const openSmartCardRef = useRef(onOpenSmartMethodoCard);
  openSmartCardRef.current = onOpenSmartMethodoCard;
  const lastDispatchedSmartAlertIdRef = useRef<string | null>(null);
  const setFloatingBubble = onShowFloatingBubble;

  const activeSmartAlert = useMemo<SmartMethodoAlert | null>(() => {
    if (!smartAlertsEnabled) return null;
    return detectSmartMethodoAlert(verbErrorStore, frequentTrapsHit);
  }, [smartAlertsEnabled, verbErrorStore, frequentTrapsHit]);

  const verbErrorSummary = useMemo<ActionVerbErrorEntry[]>(
    () => listTrackedVerbErrors(verbErrorStore),
    [verbErrorStore],
  );

  // Persist daily preferred notification settings
  useEffect(() => {
    saveDailyNotificationPref(dailyNotificationPref);
  }, [dailyNotificationPref]);

  // Persist smart alert settings & action-verb error log
  useEffect(() => {
    saveSmartAlertsEnabled(smartAlertsEnabled);
  }, [smartAlertsEnabled]);

  useEffect(() => {
    saveSmartVerbErrorStore(verbErrorStore);
  }, [verbErrorStore]);

  // Automatically dispatch (or clear) the floating Smart Alert bubble when repeated action-verb errors change
  useEffect(() => {
    if (!smartAlertsEnabled || !activeSmartAlert) {
      if (lastDispatchedSmartAlertIdRef.current) {
        lastDispatchedSmartAlertIdRef.current = null;
        setFloatingBubble(null);
      }
      return;
    }
    if (lastDispatchedSmartAlertIdRef.current === activeSmartAlert.id) return;

    lastDispatchedSmartAlertIdRef.current = activeSmartAlert.id;
    if (dailyNotificationPref.soundEnabled !== false) {
      playRevisionAlertSound({ context: 'daily_reminder' });
    }
    const countLabelAr =
      activeSmartAlert.errorCount === 2
        ? 'مرتين'
        : `${activeSmartAlert.errorCount} مرات`;
    setFloatingBubble({
      isTrap: true,
      isSmartMethodoAlert: true,
      smartAlert: activeSmartAlert,
      label: `تنبيه ذكي · الفعل الأدائي «${activeSmartAlert.verbAr}»`,
      message: `تكرّر الخطأ ${countLabelAr} في «${activeSmartAlert.verbAr}». نقترح مراجعة ${activeSmartAlert.cardTitleAr}.`,
    });
  }, [
    smartAlertsEnabled,
    activeSmartAlert,
    dailyNotificationPref.soundEnabled,
    setFloatingBubble,
  ]);

  // Sync daily notification preferences & smart verb errors across open browser tabs
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onStorage = (event: StorageEvent) => {
      if (event.key === DAILY_NOTIFICATION_STORAGE_KEY) {
        setDailyNotificationPref(loadDailyNotificationPref());
      } else if (event.key === SMART_VERB_ERRORS_STORAGE_KEY) {
        setVerbErrorStore(loadSmartVerbErrorStore());
      } else if (event.key === SMART_ALERTS_ENABLED_STORAGE_KEY) {
        setSmartAlertsEnabledState(loadSmartAlertsEnabled());
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Contextual bridge: any BoutonMorchid in Lessons/Drills opens Capitaine chat
  useEffect(() => {
    const onMorchidAsk = (event: Event) => {
      const detail = (event as CustomEvent<MorchidAskDetail>).detail;
      if (detail?.question) {
        setCapitaineQuestion(detail.question);
        setCapitaineQuestionOrigine(detail.origine ?? null);
      }
      setCapitaineGlossaryOpen(false);
      setCapitaineOpen(true);
    };
    window.addEventListener(MORCHID_ASK_EVENT, onMorchidAsk);
    return () => window.removeEventListener(MORCHID_ASK_EVENT, onMorchidAsk);
  }, []);

  // Handle ?dailyReview=1 deep link & Service Worker postMessage notification click
  useEffect(() => {
    if (typeof window === 'undefined') return;

    try {
      const url = new URL(window.location.href);
      if (url.searchParams.get('dailyReview') === '1') {
        url.searchParams.delete('dailyReview');
        window.history.replaceState(
          {},
          '',
          `${url.pathname}${url.search}${url.hash}`,
        );
        launchDailyRef.current();
      }
    } catch {
      // Ignore malformed URLs
    }

    if (!('serviceWorker' in navigator)) return;
    const onSwMessage = (event: MessageEvent) => {
      const payload = event.data as { type?: string } | null;
      if (payload?.type === 'KUNZ_START_DAILY_REVIEW') {
        launchDailyRef.current();
      }
    };
    navigator.serviceWorker.addEventListener('message', onSwMessage);
    return () => {
      navigator.serviceWorker.removeEventListener('message', onSwMessage);
    };
  }, []);

  // LocalStorage 24-hour inactivity notification service
  useEffect(() => {
    const checkInactivity = () => {
      const now = Date.now();
      const stored = loadInactivityState();
      if (!stored) {
        recordUserActivity(now);
        return;
      }
      if (isInactiveFor24Hours(stored, now)) {
        const hours = getHoursInactive(stored.last_activity_at, now);
        const todayChallenge =
          ROADMAP_DAYS.find((d) => d.day === currentDay) ?? ROADMAP_DAYS[0];
        setFloatingBubble({
          isTrap: false,
          isInactivityReminder: true,
          label: 'تذكير كوتش سينا · تحدّي 15 دقيقة',
          message: buildInactivityReminderMessage(
            hours,
            todayChallenge.day,
            todayChallenge.title_ar,
          ),
        });
      }
    };

    checkInactivity();

    const onVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        checkInactivity();
      }
    };

    window.addEventListener('focus', onVisibilityOrFocus);
    document.addEventListener('visibilitychange', onVisibilityOrFocus);
    const interval = window.setInterval(checkInactivity, 60_000);

    return () => {
      window.removeEventListener('focus', onVisibilityOrFocus);
      document.removeEventListener('visibilitychange', onVisibilityOrFocus);
      window.clearInterval(interval);
    };
  }, [currentDay]);

  // Preferred-time & adaptive Smart Reminder Browser + Service Worker Push Notifications scheduler
  useEffect(() => {
    if (!dailyNotificationPref.enabled) return;

    const resolveEffectiveTime = (pref: DailyNotificationPreference) => {
      const smartRec = computeSmartReminderRecommendation({
        samples: loadActivityPaceSamples(),
        streakDays,
        completedDaysCount,
        fallbackTime: pref.preferredTime,
      });
      return getEffectiveNotificationTime(pref, smartRec);
    };

    const checkAndNotify = () => {
      const now = new Date();
      // Re-read storage to prevent duplicate alerts across multiple open tabs
      const latestPref = loadDailyNotificationPref();
      const effectiveTime = resolveEffectiveTime(latestPref);
      if (
        !shouldTriggerDailyNotification({
          pref: latestPref,
          lastActiveDate,
          now,
          effectiveTimeOverride: effectiveTime,
        })
      ) {
        return;
      }

      const todayIso = todayIsoLocal(now);
      const todayChallenge =
        ROADMAP_DAYS.find((d) => d.day === currentDay) ?? ROADMAP_DAYS[0];
      const content = buildDailyReviewNotificationContent({
        currentDay: todayChallenge.day,
        dayTitleAr: todayChallenge.title_ar,
        streakDays,
        isSmartMode: Boolean(latestPref.smartReminderEnabled),
      });

      const updated = saveDailyNotificationPref({
        ...latestPref,
        lastNotifiedDate: todayIso,
        snoozeUntilMs: null,
      });
      setDailyNotificationPref(updated);

      if (latestPref.soundEnabled !== false) {
        playRevisionAlertSound({ context: 'daily_reminder' });
      }

      void dispatchDailyReviewNotificationAsync({
        title: content.title,
        body: content.body,
        tag: content.tag,
        icon: content.icon,
        url: '/?dailyReview=1',
        onClick: () => launchDailyRef.current(),
      });

      setFloatingBubble({
        isTrap: false,
        isInactivityReminder: true,
        label: latestPref.smartReminderEnabled
          ? `تذكير ذكي · تحدّي الـ 15 دقيقة · ${effectiveTime}`
          : `تذكير تحدّي الـ 15 دقيقة · ${effectiveTime}`,
        message: content.body,
      });
    };

    checkAndNotify();

    const scheduledTargetTime = resolveEffectiveTime(dailyNotificationPref);
    const msUntilTarget = Math.min(
      getMsUntilNextPreferredTime(
        scheduledTargetTime,
        new Date(),
        dailyNotificationPref.daysOfWeek,
        dailyNotificationPref.snoozeUntilMs,
      ),
      2_147_483_647,
    );
    const exactTimeout = window.setTimeout(checkAndNotify, msUntilTarget);
    const interval = window.setInterval(checkAndNotify, 30_000);
    const onWake = () => {
      if (document.visibilityState === 'visible') {
        checkAndNotify();
      }
    };
    window.addEventListener('focus', onWake);
    document.addEventListener('visibilitychange', onWake);

    return () => {
      window.clearTimeout(exactTimeout);
      window.clearInterval(interval);
      window.removeEventListener('focus', onWake);
      document.removeEventListener('visibilitychange', onWake);
    };
  }, [dailyNotificationPref, lastActiveDate, currentDay, streakDays, completedDaysCount]);

  const updateDailyNotificationPref = useCallback(
    (next: DailyNotificationPreference) => {
      setDailyNotificationPref(saveDailyNotificationPref(next));
    },
    [],
  );

  const setSmartAlertsEnabled = useCallback((enabled: boolean) => {
    setSmartAlertsEnabledState(saveSmartAlertsEnabled(enabled));
  }, []);

  /**
   * Smart Alert engine hook: records an action-verb evaluation outcome
   * (e.g. 'فسّر' or 'حلّل'). On repeated mistakes (>= 2), immediately raises
   * a Smart Alert suggesting the corresponding methodology card.
   */
  const recordActionVerbOutcome = useCallback(
    (params: {
      checklistId: ChecklistId;
      verbAr?: string;
      hadError: boolean;
      contextAr?: string;
    }): SmartMethodoAlert | null => {
      let computedAlert: SmartMethodoAlert | null = null;
      setVerbErrorStore((prev) => {
        const nextStore = params.hadError
          ? recordVerbErrorInStore(prev, {
              checklistId: params.checklistId,
              verbAr: params.verbAr,
              contextAr: params.contextAr,
            })
          : clearVerbErrorsForChecklist(prev, params.checklistId);

        saveSmartVerbErrorStore(nextStore);
        computedAlert = smartAlertsEnabled
          ? detectSmartMethodoAlert(nextStore, frequentTrapsHit)
          : null;
        return nextStore;
      });
      return computedAlert;
    },
    [smartAlertsEnabled, frequentTrapsHit],
  );

  const dismissSmartAlert = useCallback(
    (checklistId?: ChecklistId) => {
      const targetId = checklistId ?? activeSmartAlert?.checklistId;
      if (targetId) {
        setVerbErrorStore((prev) => {
          const nextStore = dismissSmartAlertForChecklist(
            prev,
            targetId,
            activeSmartAlert?.checklistId === targetId
              ? activeSmartAlert.errorCount
              : undefined,
          );
          saveSmartVerbErrorStore(nextStore);
          return nextStore;
        });
      }
      setFloatingBubble(null);
    },
    [activeSmartAlert, setFloatingBubble],
  );

  const openSmartAlertCard = useCallback(
    (checklistId?: ChecklistId) => {
      const targetId = checklistId ?? activeSmartAlert?.checklistId;
      if (!targetId) return;
      dismissSmartAlert(targetId);
      openSmartCardRef.current?.(targetId);
    },
    [activeSmartAlert, dismissSmartAlert],
  );

  const snoozeDailyReminder = useCallback(
    (minutes = 15) => {
      setDailyNotificationPref((prev) =>
        saveDailyNotificationPref(snoozeDailyNotification(prev, minutes)),
      );
      setFloatingBubble(null);
    },
    [setFloatingBubble],
  );

  const openCapitaine = useCallback(() => {
    setCapitaineGlossaryOpen(false);
    setCapitaineOpen(true);
  }, []);

  const openCapitaineGlossary = useCallback(() => {
    setCapitaineGlossaryOpen((prev) => !prev);
  }, []);

  const closeCapitaine = useCallback(() => {
    setCapitaineOpen(false);
  }, []);

  const closeCapitaineGlossary = useCallback(() => {
    setCapitaineGlossaryOpen(false);
  }, []);

  const consumeCapitaineQuestion = useCallback(() => {
    setCapitaineQuestion(null);
    setCapitaineQuestionOrigine(null);
  }, []);

  return {
    dailyNotificationPref,
    smartAlertsEnabled,
    activeSmartAlert,
    verbErrorSummary,
    capitaineOpen,
    capitaineGlossaryOpen,
    capitaineQuestion,
    capitaineQuestionOrigine,
    updateDailyNotificationPref,
    setSmartAlertsEnabled,
    recordActionVerbOutcome,
    dismissSmartAlert,
    openSmartAlertCard,
    snoozeDailyReminder,
    openCapitaine,
    openCapitaineGlossary,
    closeCapitaine,
    closeCapitaineGlossary,
    consumeCapitaineQuestion,
  };
}
