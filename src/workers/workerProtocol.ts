// src/workers/workerProtocol.ts
// Strictly-typed RPC request & response envelopes for the dedicated
// SM-2 and Performance Analytics Web Workers.

import type { DomainId, ProgramChapterId } from '../data/nationalProgramData';
import type { TakadoumiCoachDiagnostic } from '../lib/captainCoachLogic';
import type { CompletedSprintPayload } from '../lib/completedUnitsSprint';
import type { CahierQcmItem } from '../lib/cahierCorpus';
import type {
  CurriculumProgress,
  FlashcardSm2Record,
  Sm2ReviewSummary,
  UnitId,
} from '../lib/curriculumEngine';
import type { LessonSm2Record, LessonSm2Store } from '../lib/lessonSm2Schedule';
import type {
  RadarHistoryEntry,
  UserMethodoState,
} from '../lib/methodoEngine';
import type {
  KnowledgeSprintError,
  MethodoGapReport,
} from '../lib/methodoGapAnalyzer';
import type { MethodoPerformanceAnalytics } from '../lib/methodoPerformanceAnalytics';
import type {
  EvolutionChartGeometry,
  EvolutionFocus,
  SkillProgressRow,
  StatsTimeRange,
} from '../lib/radarStats';
import type { QualiteSm2 } from '../lib/sm2';
import type { WeeklyReviewAnalytics } from '../lib/weeklyReviewAnalytics';

/* --------------------------------------------------------------------------
 * Generic RPC Envelope
 * ------------------------------------------------------------------------ */

export interface WorkerRpcRequestEnvelope<TRequest> {
  id: number;
  request: TRequest;
}

export type WorkerRpcResponseEnvelope<TResult> =
  | { id: number; ok: true; data: TResult }
  | { id: number; ok: false; error: string };

/* --------------------------------------------------------------------------
 * SM-2 & Corpus Sprint Worker Protocol
 * ------------------------------------------------------------------------ */

export interface ComputeLessonSm2RecordRequest {
  type: 'compute_lesson_sm2_record';
  chapterId: ProgramChapterId;
  existingRecord: LessonSm2Record | null;
  quality: QualiteSm2;
  nowMs: number;
}

export interface ComputeLessonSm2RecordResult {
  chapterId: ProgramChapterId;
  record: LessonSm2Record;
}

export interface ComputeFlashcardSm2RecordRequest {
  type: 'compute_flashcard_sm2_record';
  cardId: string;
  existingRecord: FlashcardSm2Record | null;
  quality: QualiteSm2;
  nowMs: number;
}

export interface ComputeFlashcardSm2RecordResult {
  cardId: string;
  record: FlashcardSm2Record;
  mastered: boolean;
}

export interface BuildCompletedSprintRequest {
  type: 'build_completed_sprint';
  completedLessons: UnitId[];
  extraReviewedChapters: ProgramChapterId[];
  allowedDomains: DomainId[];
  count: number;
  /** QCM bank injected by the main thread so the worker stays free of the full corpus payload. */
  qcmBank?: CahierQcmItem[];
}

export interface ComputeSm2FlashcardsSummaryRequest {
  type: 'compute_sm2_flashcards_summary';
  progress: CurriculumProgress;
  unitFilter: UnitId | 'all';
  nowMs: number;
}

export type Sm2WorkerRequest =
  | ComputeLessonSm2RecordRequest
  | ComputeFlashcardSm2RecordRequest
  | BuildCompletedSprintRequest
  | ComputeSm2FlashcardsSummaryRequest;

export interface Sm2WorkerResultMap {
  compute_lesson_sm2_record: ComputeLessonSm2RecordResult;
  compute_flashcard_sm2_record: ComputeFlashcardSm2RecordResult;
  build_completed_sprint: CompletedSprintPayload;
  compute_sm2_flashcards_summary: Sm2ReviewSummary;
}

/* --------------------------------------------------------------------------
 * Performance Reports & Longitudinal Analytics Worker Protocol
 * ------------------------------------------------------------------------ */

export interface WeeklyReviewAnalyticsRequest {
  type: 'weekly_review_analytics';
  methodoState: UserMethodoState;
  curriculumProgress: CurriculumProgress;
  lessonSm2Store?: LessonSm2Store;
  extraReviewedChapters?: ProgramChapterId[];
  nowMs?: number;
}

export interface MethodoPerformanceReportRequest {
  type: 'methodo_performance_report';
  radarHistory: RadarHistoryEntry[];
}

export interface MethodoGapAnalysisRequest {
  type: 'methodo_gap_analysis';
  methodoState: UserMethodoState;
  sprintErrors: KnowledgeSprintError[];
  curriculumProgress?: CurriculumProgress;
  maxRecommendations?: number;
}

export interface TakadoumiDashboardReportRequest {
  type: 'takadoumi_dashboard_report';
  methodoState: UserMethodoState;
  curriculumProgress: CurriculumProgress;
  timeRange: StatsTimeRange;
  focus: EvolutionFocus;
  totalXp: number;
  chartWidth?: number;
  chartHeight?: number;
}

export interface TakadoumiDashboardReport {
  filteredHistory: RadarHistoryEntry[];
  evolution: EvolutionChartGeometry;
  skillRows: SkillProgressRow[];
  strongest: SkillProgressRow;
  weakest: SkillProgressRow;
  coachDiagnostic: TakadoumiCoachDiagnostic;
  estimatedGrade: number;
}

export type AnalyticsWorkerRequest =
  | WeeklyReviewAnalyticsRequest
  | MethodoPerformanceReportRequest
  | MethodoGapAnalysisRequest
  | TakadoumiDashboardReportRequest;

export interface AnalyticsWorkerResultMap {
  weekly_review_analytics: WeeklyReviewAnalytics;
  methodo_performance_report: MethodoPerformanceAnalytics;
  methodo_gap_analysis: MethodoGapReport;
  takadoumi_dashboard_report: TakadoumiDashboardReport;
}
