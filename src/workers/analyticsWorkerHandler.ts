// src/workers/analyticsWorkerHandler.ts
// Pure request dispatcher for the Performance Reports & Longitudinal Analytics Web Worker.
// Runs heavy chart geometry, 7-day aggregation, gap diagnosis, and pacing calculations off-thread.

import { getTakadoumiCoachDiagnostic } from '../lib/captainCoachLogic';
import { computeEstimatedBacGrade } from '../lib/gamificationEngine';
import { analyzeMethodologicalGaps } from '../lib/methodoGapAnalyzer';
import { buildMethodoPerformanceAnalytics } from '../lib/methodoPerformanceAnalytics';
import {
  buildEvolutionChartGeometry,
  computeSkillProgressRows,
  filterHistoryByRange,
  getStrongestAndWeakestSkills,
} from '../lib/radarStats';
import { buildLast7DaysReviewAnalytics } from '../lib/weeklyReviewAnalytics';
import type {
  AnalyticsWorkerRequest,
  AnalyticsWorkerResultMap,
  TakadoumiDashboardReport,
} from './workerProtocol';

export function handleAnalyticsWorkerRequest<TReq extends AnalyticsWorkerRequest>(
  request: TReq,
): AnalyticsWorkerResultMap[TReq['type']] {
  switch (request.type) {
    case 'weekly_review_analytics': {
      return buildLast7DaysReviewAnalytics({
        methodoState: request.methodoState,
        curriculumProgress: request.curriculumProgress,
        lessonSm2Store: request.lessonSm2Store,
        extraReviewedChapters: request.extraReviewedChapters,
        now: typeof request.nowMs === 'number' ? new Date(request.nowMs) : undefined,
      }) as AnalyticsWorkerResultMap[TReq['type']];
    }

    case 'methodo_performance_report': {
      return buildMethodoPerformanceAnalytics(
        request.radarHistory,
      ) as AnalyticsWorkerResultMap[TReq['type']];
    }

    case 'methodo_gap_analysis': {
      return analyzeMethodologicalGaps({
        methodoState: request.methodoState,
        sprintErrors: request.sprintErrors,
        curriculumProgress: request.curriculumProgress,
        maxRecommendations: request.maxRecommendations,
      }) as AnalyticsWorkerResultMap[TReq['type']];
    }

    case 'takadoumi_dashboard_report': {
      const fullHistory = request.methodoState.radar_history;
      const filteredHistory = filterHistoryByRange(fullHistory, request.timeRange);
      const evolution = buildEvolutionChartGeometry(
        filteredHistory,
        request.focus,
        request.chartWidth ?? 620,
        request.chartHeight ?? 250,
      );
      const skillRows = computeSkillProgressRows(
        request.methodoState.radar_scores,
        fullHistory,
      );
      const { strongest, weakest } = getStrongestAndWeakestSkills(skillRows);
      const coachDiagnostic = getTakadoumiCoachDiagnostic(
        request.methodoState,
        request.curriculumProgress,
      );
      const estimatedGrade = computeEstimatedBacGrade(
        request.methodoState,
        request.curriculumProgress,
        request.totalXp,
      );

      const report: TakadoumiDashboardReport = {
        filteredHistory,
        evolution,
        skillRows,
        strongest,
        weakest,
        coachDiagnostic,
        estimatedGrade,
      };
      return report as AnalyticsWorkerResultMap[TReq['type']];
    }
  }
}
