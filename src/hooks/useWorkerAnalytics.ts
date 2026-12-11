// src/hooks/useWorkerAnalytics.ts
// Instant-first-frame + off-main-thread React hooks backed by `analytics.worker.ts`.
// Computes the initial snapshot immediately on Frame 1 (zero skeleton stall when clicking
// Takadoumi or Manhadjiya), then refreshes subsequent updates off-thread via the worker.

import { useEffect, useRef, useState } from 'react';
import type { ProgramChapterId } from '../data/nationalProgramData';
import type { CurriculumProgress } from '../lib/curriculumEngine';
import type { LessonSm2Store } from '../lib/lessonSm2Schedule';
import type { RadarHistoryEntry, UserMethodoState } from '../lib/methodoEngine';
import type {
  KnowledgeSprintError,
  MethodoGapReport,
} from '../lib/methodoGapAnalyzer';
import type { MethodoPerformanceAnalytics } from '../lib/methodoPerformanceAnalytics';
import type { EvolutionFocus, StatsTimeRange } from '../lib/radarStats';
import type { WeeklyReviewAnalytics } from '../lib/weeklyReviewAnalytics';
import { handleAnalyticsWorkerRequest } from '../workers/analyticsWorkerHandler';
import { callAnalyticsWorker } from '../workers/workerClient';
import type { TakadoumiDashboardReport } from '../workers/workerProtocol';

export function useWeeklyReviewAnalyticsWorker(params: {
  methodoState: UserMethodoState;
  curriculumProgress: CurriculumProgress;
  lessonSm2Store?: LessonSm2Store;
  extraReviewedChapters?: ProgramChapterId[];
}): { data: WeeklyReviewAnalytics | null; isComputing: boolean } {
  const {
    methodoState,
    curriculumProgress,
    lessonSm2Store,
    extraReviewedChapters,
  } = params;
  const [data, setData] = useState<WeeklyReviewAnalytics | null>(() =>
    handleAnalyticsWorkerRequest({
      type: 'weekly_review_analytics',
      methodoState,
      curriculumProgress,
      lessonSm2Store,
      extraReviewedChapters,
    }),
  );
  const [isComputing, setIsComputing] = useState(false);
  const requestSeqRef = useRef(0);
  const mountedRef = useRef(false);

  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    const seq = ++requestSeqRef.current;
    setIsComputing(true);
    void callAnalyticsWorker({
      type: 'weekly_review_analytics',
      methodoState,
      curriculumProgress,
      lessonSm2Store,
      extraReviewedChapters,
    }).then(
      (result) => {
        if (requestSeqRef.current !== seq) return;
        setData(result);
        setIsComputing(false);
      },
      () => {
        if (requestSeqRef.current !== seq) return;
        setIsComputing(false);
      },
    );
  }, [methodoState, curriculumProgress, lessonSm2Store, extraReviewedChapters]);

  return { data, isComputing };
}

export function useMethodoPerformanceAnalyticsWorker(
  radarHistory: RadarHistoryEntry[],
): { data: MethodoPerformanceAnalytics | null; isComputing: boolean } {
  const [data, setData] = useState<MethodoPerformanceAnalytics | null>(() =>
    handleAnalyticsWorkerRequest({
      type: 'methodo_performance_report',
      radarHistory,
    }),
  );
  const [isComputing, setIsComputing] = useState(false);
  const requestSeqRef = useRef(0);
  const mountedRef = useRef(false);

  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    const seq = ++requestSeqRef.current;
    setIsComputing(true);
    void callAnalyticsWorker({
      type: 'methodo_performance_report',
      radarHistory,
    }).then(
      (result) => {
        if (requestSeqRef.current !== seq) return;
        setData(result);
        setIsComputing(false);
      },
      () => {
        if (requestSeqRef.current !== seq) return;
        setIsComputing(false);
      },
    );
  }, [radarHistory]);

  return { data, isComputing };
}

export function useMethodoGapAnalysisWorker(params: {
  methodoState: UserMethodoState;
  sprintErrors: KnowledgeSprintError[];
  curriculumProgress?: CurriculumProgress;
  maxRecommendations?: number;
}): { data: MethodoGapReport | null; isComputing: boolean } {
  const { methodoState, sprintErrors, curriculumProgress, maxRecommendations = 3 } =
    params;
  const [data, setData] = useState<MethodoGapReport | null>(() =>
    handleAnalyticsWorkerRequest({
      type: 'methodo_gap_analysis',
      methodoState,
      sprintErrors,
      curriculumProgress,
      maxRecommendations,
    }),
  );
  const [isComputing, setIsComputing] = useState(false);
  const requestSeqRef = useRef(0);
  const mountedRef = useRef(false);

  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    const seq = ++requestSeqRef.current;
    setIsComputing(true);
    void callAnalyticsWorker({
      type: 'methodo_gap_analysis',
      methodoState,
      sprintErrors,
      curriculumProgress,
      maxRecommendations,
    }).then(
      (result) => {
        if (requestSeqRef.current !== seq) return;
        setData(result);
        setIsComputing(false);
      },
      () => {
        if (requestSeqRef.current !== seq) return;
        setIsComputing(false);
      },
    );
  }, [methodoState, sprintErrors, curriculumProgress, maxRecommendations]);

  return { data, isComputing };
}

export function useTakadoumiDashboardWorker(params: {
  methodoState: UserMethodoState;
  curriculumProgress: CurriculumProgress;
  timeRange: StatsTimeRange;
  focus: EvolutionFocus;
  totalXp: number;
  chartWidth?: number;
  chartHeight?: number;
}): { data: TakadoumiDashboardReport | null; isComputing: boolean } {
  const {
    methodoState,
    curriculumProgress,
    timeRange,
    focus,
    totalXp,
    chartWidth = 620,
    chartHeight = 250,
  } = params;
  const [data, setData] = useState<TakadoumiDashboardReport | null>(() =>
    handleAnalyticsWorkerRequest({
      type: 'takadoumi_dashboard_report',
      methodoState,
      curriculumProgress,
      timeRange,
      focus,
      totalXp,
      chartWidth,
      chartHeight,
    }),
  );
  const [isComputing, setIsComputing] = useState(false);
  const requestSeqRef = useRef(0);
  const mountedRef = useRef(false);

  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    const seq = ++requestSeqRef.current;
    setIsComputing(true);
    void callAnalyticsWorker({
      type: 'takadoumi_dashboard_report',
      methodoState,
      curriculumProgress,
      timeRange,
      focus,
      totalXp,
      chartWidth,
      chartHeight,
    }).then(
      (result) => {
        if (requestSeqRef.current !== seq) return;
        setData(result);
        setIsComputing(false);
      },
      () => {
        if (requestSeqRef.current !== seq) return;
        setIsComputing(false);
      },
    );
  }, [
    methodoState,
    curriculumProgress,
    timeRange,
    focus,
    totalXp,
    chartWidth,
    chartHeight,
  ]);

  return { data, isComputing };
}
