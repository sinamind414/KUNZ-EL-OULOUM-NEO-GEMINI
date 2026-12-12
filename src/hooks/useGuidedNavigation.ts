// src/hooks/useGuidedNavigation.ts
// Encapsulates the 4-Screen Mechanical Guided Flow state (studentLevel, flowStep,
// domainDrillStep, activeRubrique, programScope, selectedLessonDomain/Chapter,
// taalam filters, manhadjiya workspace options), subscription-gated navigation,
// scroll-to-top synchronization, and breadcrumb label computation.

import { useCallback, useEffect, useState } from 'react';
import type { LessonGoldTarget } from '../lib/goldSummariesBridge';
import {
  DOMAIN_MAP,
  getProgramChapter,
  type DomainId,
  type ProgramChapterId,
} from '../data/nationalProgramData';
import type { AppRubrique, TaalamMode, UnitId } from '../lib/curriculumEngine';
import {
  getAllowedDomainsForLevel,
  getInitialDomainDrillStep,
  getManhadjiyaStepLabelAr,
  getNextStepAfterRubrique,
  getPreviousGuidedLocation,
  loadSavedStudentLevel,
  resolveInitialFlowState,
  saveStudentLevel,
  type DomainDrillStep,
  type FlowStep,
  type ManhadjiyaStep,
  type StudentLevelId,
} from '../lib/guidedFlow';
import { getAllowedChaptersForLevel } from '../lib/bacStreamAndMastery';
import {
  getScopeBadgeLabelAr,
  loadProgramScope,
  normalizeProgramScope,
  saveProgramScope,
  type ProgramPhaseScope,
} from '../lib/programPhases';
import {
  FREE_TIER_CHAPTER_IDS,
  isChapterUnlocked,
  isDomainUnlocked,
  isSubscriptionActive,
  isUnitUnlocked,
  type SubscriptionState,
} from '../lib/subscriptionEngine';
import {
  defaultSecurityGuardian,
  isGuardianNetworkFailureReason,
  type GuardianViolation,
} from '../lib/securityGuardian';

interface UseGuidedNavigationOptions {
  subscriptionState: SubscriptionState;
  onRequestUnlockChapter: (chapterId: ProgramChapterId) => void;
  onGuardianViolation: (violation: GuardianViolation) => void;
  onClearActiveModals: () => void;
  onCloseCapitaine: () => void;
  onSetLessonTarget: (target: LessonGoldTarget & { nonce: number }) => void;
  onScreenTransition?: () => void;
}

export function useGuidedNavigation({
  subscriptionState,
  onRequestUnlockChapter,
  onGuardianViolation,
  onClearActiveModals,
  onCloseCapitaine,
  onSetLessonTarget,
  onScreenTransition,
}: UseGuidedNavigationOptions) {
  const [savedLevelAtBoot] = useState<StudentLevelId | null>(() =>
    loadSavedStudentLevel(),
  );
  const [initialFlow] = useState(() =>
    resolveInitialFlowState(
      savedLevelAtBoot,
      typeof window !== 'undefined' ? window.location.search : '',
    ),
  );
  const [studentLevel, setStudentLevel] = useState<StudentLevelId>(
    initialFlow.level,
  );
  const [hasSavedLevel, setHasSavedLevel] = useState<boolean>(
    savedLevelAtBoot !== null,
  );
  const [flowStep, setFlowStep] = useState<FlowStep>(initialFlow.step);
  const [domainDrillStep, setDomainDrillStep] =
    useState<DomainDrillStep>('domains');
  const [activeRubrique, setActiveRubrique] =
    useState<AppRubrique>('manhadjiya');

  const [programScope, setProgramScope] = useState<ProgramPhaseScope>(() => {
    const loaded = loadProgramScope(getAllowedDomainsForLevel(initialFlow.level));
    if (
      !isDomainUnlocked(loaded.domainId, subscriptionState) ||
      (loaded.chapterId !== 'all_in_domain' &&
        !isChapterUnlocked(loaded.chapterId, subscriptionState))
    ) {
      return { domainId: 'd1', chapterId: 'u1' };
    }
    return loaded;
  });

  const [selectedLessonDomain, setSelectedLessonDomain] = useState<DomainId>(
    () =>
      isDomainUnlocked(programScope.domainId, subscriptionState)
        ? programScope.domainId
        : 'd1',
  );

  const [selectedLessonChapter, setSelectedLessonChapter] =
    useState<ProgramChapterId>(() => {
      if (
        !isDomainUnlocked(programScope.domainId, subscriptionState) ||
        (programScope.chapterId !== 'all_in_domain' &&
          !isChapterUnlocked(programScope.chapterId, subscriptionState))
      ) {
        return 'u1';
      }
      return programScope.chapterId === 'all_in_domain'
        ? 'u1'
        : programScope.chapterId;
    });

  const [taalamUnitFilter, setTaalamUnitFilter] = useState<UnitId | 'all'>('u1');
  const [taalamInitialMode, setTaalamInitialMode] =
    useState<TaalamMode>('flashcards');
  const [manhadjiyaStep, setManhadjiyaStep] =
    useState<ManhadjiyaStep>('understand');
  const [manhadjiyaLaunchOpts, setManhadjiyaLaunchOpts] = useState<{
    showCompass: boolean;
    showRoadmap: boolean;
    showTimedSim: boolean;
    nonce: number;
  }>({
    showCompass: false,
    showRoadmap: false,
    showTimedSim: false,
    nonce: 0,
  });

  const allowedDomainsForLevel = getAllowedDomainsForLevel(studentLevel);

  // Start every dedicated screen cleanly at scroll top
  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [flowStep, domainDrillStep, activeRubrique, selectedLessonChapter]);

  // Refresh dependent data (e.g. extra reviewed chapters) on screen transitions
  useEffect(() => {
    onScreenTransition?.();
  }, [flowStep, activeRubrique, onScreenTransition]);

  // Clamp locked scopes whenever subscription entitlement is inactive
  const clampToFreeScope = useCallback((state: SubscriptionState) => {
    if (isSubscriptionActive(state)) return;
    setProgramScope((prev) => {
      const locked =
        !isDomainUnlocked(prev.domainId, state) ||
        (prev.chapterId !== 'all_in_domain' &&
          !isChapterUnlocked(prev.chapterId, state));
      if (!locked) return prev;
      const freeScope: ProgramPhaseScope = { domainId: 'd1', chapterId: 'u1' };
      saveProgramScope(freeScope);
      return freeScope;
    });
    setSelectedLessonDomain((prev) =>
      isDomainUnlocked(prev, state) ? prev : 'd1',
    );
    setSelectedLessonChapter((prev) =>
      isChapterUnlocked(prev, state) ? prev : 'u1',
    );
    setTaalamUnitFilter((prev) =>
      prev !== 'all' && !isUnitUnlocked(prev, state) ? 'u1' : prev,
    );
  }, []);

  useEffect(() => {
    clampToFreeScope(subscriptionState);
  }, [subscriptionState, clampToFreeScope]);

  const handleChangeProgramScope = useCallback(
    (next: ProgramPhaseScope) => {
      const normalized = normalizeProgramScope(next, allowedDomainsForLevel);
      const isLockedChapter =
        normalized.chapterId !== 'all_in_domain' &&
        !isChapterUnlocked(normalized.chapterId, subscriptionState);
      if (
        !isDomainUnlocked(normalized.domainId, subscriptionState) ||
        isLockedChapter
      ) {
        const requestedChapter: ProgramChapterId =
          normalized.chapterId === 'all_in_domain'
            ? DOMAIN_MAP[normalized.domainId].chapterIds[0]
            : normalized.chapterId;
        onRequestUnlockChapter(requestedChapter);
        return;
      }

      const applyScope = (scope: ProgramPhaseScope) => {
        setProgramScope(scope);
        saveProgramScope(scope);
        setSelectedLessonDomain(scope.domainId);
        if (scope.chapterId !== 'all_in_domain') {
          setSelectedLessonChapter(scope.chapterId);
        }
      };

      const requiresPaidScope =
        normalized.domainId !== 'd1' ||
        (normalized.chapterId !== 'all_in_domain' &&
          !FREE_TIER_CHAPTER_IDS.includes(normalized.chapterId));

      if (requiresPaidScope) {
        const targetChapter =
          normalized.chapterId === 'all_in_domain'
            ? DOMAIN_MAP[normalized.domainId].chapterIds[0]
            : normalized.chapterId;
        const guardedScopeChange = defaultSecurityGuardian.wrap(
          {
            actionName: 'handleChangeProgramScope',
            policy: 'require_paid_entitlement',
            targetDomainId: normalized.domainId,
            targetChapterId: targetChapter,
            onViolation: onGuardianViolation,
          },
          applyScope,
        );
        void guardedScopeChange(normalized);
        return;
      }

      applyScope(normalized);
    },
    [
      allowedDomainsForLevel,
      subscriptionState,
      onRequestUnlockChapter,
      onGuardianViolation,
    ],
  );

  const applyStudentLevelChange = useCallback(
    (level: StudentLevelId, advanceToRubrique: boolean) => {
      setStudentLevel(level);
      setHasSavedLevel(true);
      saveStudentLevel(level);
      const allowedDomains = getAllowedDomainsForLevel(level);
      const allowedChapters = getAllowedChaptersForLevel(level);
      let nextScope = normalizeProgramScope(programScope, allowedDomains);
      if (
        nextScope.chapterId !== 'all_in_domain' &&
        !allowedChapters.includes(nextScope.chapterId)
      ) {
        nextScope = { domainId: 'd1', chapterId: allowedChapters[0] ?? 'u1' };
      }
      setProgramScope(nextScope);
      saveProgramScope(nextScope);
      if (
        !allowedDomains.includes(selectedLessonDomain) ||
        !allowedChapters.includes(selectedLessonChapter)
      ) {
        const firstDomain = allowedDomains[0] ?? 'd1';
        setSelectedLessonDomain(firstDomain);
        setSelectedLessonChapter(
          allowedChapters[0] ?? DOMAIN_MAP[firstDomain].chapterIds[0],
        );
      }
      if (
        taalamUnitFilter !== 'all' &&
        !allowedChapters.includes(
          taalamUnitFilter === 'u6' ? 'd2-photo' : taalamUnitFilter,
        )
      ) {
        setTaalamUnitFilter('u1');
      }
      onClearActiveModals();
      if (advanceToRubrique) {
        setFlowStep('rubrique');
      }
    },
    [
      programScope,
      selectedLessonDomain,
      selectedLessonChapter,
      taalamUnitFilter,
      onClearActiveModals,
    ],
  );

  const handleSelectLevel = useCallback(
    (level: StudentLevelId) => applyStudentLevelChange(level, true),
    [applyStudentLevelChange],
  );

  const handleChangeStreamInline = useCallback(
    (level: StudentLevelId) => applyStudentLevelChange(level, false),
    [applyStudentLevelChange],
  );

  const handleSelectRubrique = useCallback((rubrique: AppRubrique) => {
    setActiveRubrique(rubrique);
    if (rubrique === 'manhadjiya') {
      setManhadjiyaStep('understand');
      setManhadjiyaLaunchOpts({
        showCompass: false,
        showRoadmap: false,
        showTimedSim: false,
        nonce: Date.now(),
      });
    }
    setDomainDrillStep(getInitialDomainDrillStep(rubrique));
    setFlowStep(getNextStepAfterRubrique(rubrique));
  }, []);

  const handleGoHome = useCallback(() => {
    setDomainDrillStep('domains');
    setFlowStep('rubrique');
  }, []);

  const handleGoBackStep = useCallback(() => {
    const prev = getPreviousGuidedLocation(
      { flowStep, domainDrillStep },
      activeRubrique,
    );
    setFlowStep(prev.flowStep);
    setDomainDrillStep(prev.domainDrillStep);
  }, [flowStep, domainDrillStep, activeRubrique]);

  const handleJumpToStep = useCallback(
    (target: FlowStep, drillStep: DomainDrillStep = 'domains') => {
      setFlowStep(target);
      setDomainDrillStep(drillStep);
    },
    [],
  );

  const handleEnterLessonDomain = useCallback(
    (domainId: DomainId) => {
      if (!isDomainUnlocked(domainId, subscriptionState)) {
        onRequestUnlockChapter(DOMAIN_MAP[domainId].chapterIds[0]);
        return;
      }
      setSelectedLessonDomain(domainId);
      const syncedScope: ProgramPhaseScope = {
        domainId,
        chapterId:
          programScope.domainId === domainId
            ? programScope.chapterId
            : DOMAIN_MAP[domainId].chapterIds[0],
      };
      setProgramScope(syncedScope);
      saveProgramScope(syncedScope);
      setDomainDrillStep('chapters');
    },
    [subscriptionState, programScope, onRequestUnlockChapter],
  );

  const handleEnterTaalamDomain = useCallback(
    (domainId: DomainId) => {
      if (!isDomainUnlocked(domainId, subscriptionState)) {
        onRequestUnlockChapter(DOMAIN_MAP[domainId].chapterIds[0]);
        return;
      }
      handleChangeProgramScope({ domainId, chapterId: 'all_in_domain' });
      setDomainDrillStep('chapters');
    },
    [subscriptionState, onRequestUnlockChapter, handleChangeProgramScope],
  );

  const handleEnterTaalamChapter = useCallback(
    (domainId: DomainId, chapterId: ProgramChapterId | 'all_in_domain') => {
      if (
        chapterId !== 'all_in_domain' &&
        !isChapterUnlocked(chapterId, subscriptionState)
      ) {
        onRequestUnlockChapter(chapterId);
        return;
      }
      handleChangeProgramScope({ domainId, chapterId });
      setDomainDrillStep('modes');
    },
    [subscriptionState, onRequestUnlockChapter, handleChangeProgramScope],
  );

  const handleSelectLessonChapter = useCallback(
    (domainId: DomainId, chapterId: ProgramChapterId) => {
      if (!isChapterUnlocked(chapterId, subscriptionState)) {
        onRequestUnlockChapter(chapterId);
        return;
      }
      const openChapter = (dId: DomainId, cId: ProgramChapterId) => {
        setSelectedLessonDomain(dId);
        setSelectedLessonChapter(cId);
        setProgramScope({ domainId: dId, chapterId: cId });
        saveProgramScope({ domainId: dId, chapterId: cId });
        setActiveRubrique('lessons');
        setDomainDrillStep('chapters');
        setFlowStep('workspace');
      };
      if (!FREE_TIER_CHAPTER_IDS.includes(chapterId)) {
        const guardedOpen = defaultSecurityGuardian.wrap(
          {
            actionName: 'handleSelectLessonChapter',
            policy: 'require_paid_entitlement',
            targetDomainId: domainId,
            targetChapterId: chapterId,
            onViolation: onGuardianViolation,
          },
          openChapter,
        );
        void guardedOpen(domainId, chapterId).then((result) => {
          // VAGUE 3 (OFF-01): a network outage must NOT block a chapter that is
          // already downloaded and covered by a valid LOCAL signed proof.
          // The entitlement is never invalidated on a network failure.
          if (
            !result.allowed &&
            isGuardianNetworkFailureReason(result.reason) &&
            subscriptionState.offlineProof === true &&
            isSubscriptionActive(subscriptionState)
          ) {
            openChapter(domainId, chapterId);
          }
        });
        return;
      }
      openChapter(domainId, chapterId);
    },
    [subscriptionState, onRequestUnlockChapter, onGuardianViolation],
  );

  const handleSelectTaalamLaunch = useCallback(
    (unit: UnitId | 'all', mode: TaalamMode) => {
      if (unit !== 'all' && !isUnitUnlocked(unit, subscriptionState)) {
        onRequestUnlockChapter(unit === 'u6' ? 'd2-photo' : unit);
        return;
      }
      setTaalamUnitFilter(unit);
      setTaalamInitialMode(mode);
      setActiveRubrique('taalam');
      setDomainDrillStep('modes');
      setFlowStep('workspace');
    },
    [subscriptionState, onRequestUnlockChapter],
  );

  const handleOpenManhadjiyaWorkspace = useCallback(
    (
      step: ManhadjiyaStep,
      options?: {
        showCompass?: boolean;
        showRoadmap?: boolean;
        showTimedSim?: boolean;
      },
    ) => {
      setActiveRubrique('manhadjiya');
      setManhadjiyaStep(step);
      setManhadjiyaLaunchOpts({
        showCompass: Boolean(options?.showCompass),
        showRoadmap: Boolean(options?.showRoadmap),
        showTimedSim: Boolean(options?.showTimedSim),
        nonce: Date.now(),
      });
      setFlowStep('workspace');
    },
    [],
  );

  const handlePracticeInTaalam = useCallback(
    (unitId: UnitId) => {
      const chapterId: ProgramChapterId = unitId === 'u6' ? 'd2-photo' : unitId;
      if (!isUnitUnlocked(unitId, subscriptionState)) {
        onRequestUnlockChapter(chapterId);
        return;
      }
      const domainId: DomainId = unitId === 'u6' ? 'd2' : 'd1';
      handleChangeProgramScope({ domainId, chapterId });
      setTaalamUnitFilter(unitId);
      setTaalamInitialMode('flashcards');
      setActiveRubrique('taalam');
      setFlowStep('workspace');
    },
    [subscriptionState, onRequestUnlockChapter, handleChangeProgramScope],
  );

  const handleOpenGoldSummaryInLesson = useCallback(
    (target: LessonGoldTarget) => {
      onCloseCapitaine();
      if (!isChapterUnlocked(target.chapterId, subscriptionState)) {
        onRequestUnlockChapter(target.chapterId);
        return;
      }
      const openGold = (nextTarget: LessonGoldTarget) => {
        setSelectedLessonDomain(nextTarget.domainId);
        setSelectedLessonChapter(nextTarget.chapterId);
        setActiveRubrique('lessons');
        setFlowStep('workspace');
        onSetLessonTarget({ ...nextTarget, nonce: Date.now() });
      };
      if (!FREE_TIER_CHAPTER_IDS.includes(target.chapterId)) {
        const guardedOpenGold = defaultSecurityGuardian.wrap(
          {
            actionName: 'handleOpenGoldSummaryInLesson',
            policy: 'require_paid_entitlement',
            targetDomainId: target.domainId,
            targetChapterId: target.chapterId,
            onViolation: onGuardianViolation,
          },
          openGold,
        );
        void guardedOpenGold(target);
        return;
      }
      openGold(target);
    },
    [
      onCloseCapitaine,
      subscriptionState,
      onRequestUnlockChapter,
      onSetLessonTarget,
      onGuardianViolation,
    ],
  );

  const openWorkspaceForDailyReview = useCallback(() => {
    setActiveRubrique('manhadjiya');
    setManhadjiyaStep('apply');
    setFlowStep('workspace');
  }, []);

  const activeDomainBreadcrumbLabel = (() => {
    if (activeRubrique === 'lessons') {
      return getProgramChapter(selectedLessonChapter).shortAr;
    }
    if (activeRubrique === 'taalam') {
      return getScopeBadgeLabelAr(programScope);
    }
    if (activeRubrique === 'manhadjiya') {
      return `${getScopeBadgeLabelAr(programScope)} · ${getManhadjiyaStepLabelAr(manhadjiyaStep)}`;
    }
    return undefined;
  })();

  const activeDomainNameAr = (() => {
    if (activeRubrique === 'lessons') {
      return DOMAIN_MAP[selectedLessonDomain].shortAr;
    }
    if (activeRubrique === 'taalam') {
      return DOMAIN_MAP[programScope.domainId].shortAr;
    }
    return undefined;
  })();

  return {
    studentLevel,
    hasSavedLevel,
    flowStep,
    domainDrillStep,
    activeRubrique,
    programScope,
    selectedLessonDomain,
    selectedLessonChapter,
    taalamUnitFilter,
    taalamInitialMode,
    manhadjiyaStep,
    manhadjiyaLaunchOpts,
    allowedDomainsForLevel,
    activeDomainBreadcrumbLabel,
    activeDomainNameAr,
    setFlowStep,
    setDomainDrillStep,
    setSelectedLessonDomain,
    setTaalamUnitFilter,
    setManhadjiyaStep,
    clampToFreeScope,
    handleChangeProgramScope,
    handleSelectLevel,
    handleChangeStreamInline,
    handleSelectRubrique,
    handleGoHome,
    handleGoBackStep,
    handleJumpToStep,
    handleEnterLessonDomain,
    handleEnterTaalamDomain,
    handleEnterTaalamChapter,
    handleSelectLessonChapter,
    handleSelectTaalamLaunch,
    handleOpenManhadjiyaWorkspace,
    handlePracticeInTaalam,
    handleOpenGoldSummaryInLesson,
    openWorkspaceForDailyReview,
  };
}
