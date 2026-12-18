// src/hooks/useCoachDailyPlan.ts
// Boots the persistent Coach Sina profile, derives the deterministic daily
// mission plan from real learning progress, and persists the daily checklist.

import { useCallback, useMemo, useState } from 'react';
import {
  buildDailyCoachPlan,
  loadCoachProfile,
  loadDailyStepProgress,
  saveCoachProfile,
  saveDailyStepProgress,
  toggleDailyStepCompletion,
  type CoachDailyStepProgress,
  type CoachProfile,
  type CoachProgressStats,
  type DailyCoachPlan,
} from '../lib/coachProfile';
import type { CurriculumProgress } from '../lib/curriculumEngine';
import { PROGRAM_CHAPTERS } from '../data/nationalProgramData';
import type { ProgramChapterId } from '../data/nationalProgramData';
import { getAllowedChaptersForLevel } from '../lib/bacStreamAndMastery';
import type { LessonSm2Store } from '../lib/lessonSm2Schedule';
import type { StudentLevelId } from '../lib/guidedFlow';
import { JOUR_MS } from '../lib/sm2';

interface UseCoachDailyPlanOptions {
  levelId: StudentLevelId;
  curriculumProgress: CurriculumProgress;
  lessonSm2Store: LessonSm2Store;
}

export interface CoachDailyPlanState {
  profile: CoachProfile;
  plan: DailyCoachPlan;
  dailySteps: CoachDailyStepProgress;
  completedStepIds: string[];
  onboardingOpen: boolean;
  openOnboarding: () => void;
  closeOnboarding: () => void;
  completeOnboarding: (next: CoachProfile) => void;
  toggleStep: (stepId: string) => void;
}

/** Derives cheap, honest mastery/due signals from real local progress. */
export function buildCoachProgressStats({
  levelId,
  curriculumProgress,
  lessonSm2Store,
  now = Date.now(),
}: {
  levelId: StudentLevelId;
  curriculumProgress: CurriculumProgress;
  lessonSm2Store: LessonSm2Store;
  now?: number;
}): CoachProgressStats {
  const allowedUnitIds = getAllowedChaptersForLevel(levelId);
  const unitMasteryPct: Partial<Record<ProgramChapterId, number>> = {};
  const dueRecallUnitIds: ProgramChapterId[] = [];

  for (const chapter of PROGRAM_CHAPTERS) {
    const linkedUnitId = chapter.linkedUnitId;
    const lessonCompleted =
      linkedUnitId !== null &&
      curriculumProgress.completed_lessons.includes(linkedUnitId);

    let mastery = lessonCompleted ? 70 : 45;
    if (curriculumProgress.quiz_best_pct > 0) {
      mastery = Math.round(
        (mastery + Math.min(100, curriculumProgress.quiz_best_pct)) / 2,
      );
    }
    unitMasteryPct[chapter.id] = mastery;

    const record = lessonSm2Store[chapter.id];
    if (record) {
      const dueAt = record.last_reviewed_at + record.interval_days * JOUR_MS;
      if (dueAt <= now) dueRecallUnitIds.push(chapter.id);
    }
  }

  return {
    allowedUnitIds,
    unitMasteryPct,
    dueRecallUnitIds,
    quizBestPct: curriculumProgress.quiz_best_pct,
  };
}

export function useCoachDailyPlan({
  levelId,
  curriculumProgress,
  lessonSm2Store,
}: UseCoachDailyPlanOptions): CoachDailyPlanState {
  const [profile, setProfile] = useState<CoachProfile>(() => loadCoachProfile());
  const [onboardingOpen, setOnboardingOpen] = useState<boolean>(
    () => !profile.onboardingCompleted,
  );
  const [dailySteps, setDailySteps] = useState<CoachDailyStepProgress>(() =>
    loadDailyStepProgress(),
  );

  const stats = useMemo(
    () =>
      buildCoachProgressStats({
        levelId,
        curriculumProgress,
        lessonSm2Store,
      }),
    [levelId, curriculumProgress, lessonSm2Store],
  );

  const plan = useMemo(() => buildDailyCoachPlan(profile, stats), [profile, stats]);

  const openOnboarding = useCallback(() => setOnboardingOpen(true), []);

  /** Closing the wizard keeps the current plan but never re-prompts on reload. */
  const closeOnboarding = useCallback(() => {
    setProfile((prev) => {
      if (prev.onboardingCompleted) return prev;
      const saved: CoachProfile = { ...prev, onboardingCompleted: true };
      saveCoachProfile(saved);
      return saved;
    });
    setOnboardingOpen(false);
  }, []);

  const completeOnboarding = useCallback((next: CoachProfile) => {
    const saved: CoachProfile = { ...next, onboardingCompleted: true };
    saveCoachProfile(saved);
    setProfile(saved);
    setOnboardingOpen(false);
  }, []);

  const toggleStep = useCallback((stepId: string) => {
    setDailySteps((prev) => {
      const next = toggleDailyStepCompletion(prev, stepId);
      saveDailyStepProgress(next);
      return next;
    });
  }, []);

  return {
    profile,
    plan,
    dailySteps,
    completedStepIds: dailySteps.completedStepIds,
    onboardingOpen,
    openOnboarding,
    closeOnboarding,
    completeOnboarding,
    toggleStep,
  };
}
