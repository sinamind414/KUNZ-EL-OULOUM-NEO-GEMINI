// src/workers/workers.test.ts
// Unit and RPC contract tests for the SM-2 and Performance Analytics Web Workers.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialCurriculumProgress,
  getSm2FlashcardsSummary,
  reviewFlashcardSm2,
} from '../lib/curriculumEngine';
import { recordLessonSm2Review } from '../lib/lessonSm2Schedule';
import {
  createInitialUserState,
  recordDayCompletion,
} from '../lib/methodoEngine';
import { analyzeMethodologicalGaps } from '../lib/methodoGapAnalyzer';
import { buildMethodoPerformanceAnalytics } from '../lib/methodoPerformanceAnalytics';
import { buildLast7DaysReviewAnalytics } from '../lib/weeklyReviewAnalytics';
import { handleAnalyticsWorkerRequest } from './analyticsWorkerHandler';
import { handleSm2WorkerRequest } from './sm2WorkerHandler';
import {
  callAnalyticsWorker,
  callSm2Worker,
  createWorkerRpcChannel,
  type WorkerLike,
} from './workerClient';
import type {
  Sm2WorkerRequest,
  Sm2WorkerResultMap,
  WorkerRpcRequestEnvelope,
  WorkerRpcResponseEnvelope,
} from './workerProtocol';

describe('SM-2 & Analytics Web Workers', () => {
  it('computes lesson and flashcard SM-2 records with exact parity against synchronous engines', () => {
    const nowMs = Date.UTC(2026, 3, 10, 18, 0, 0);

    const directLesson = recordLessonSm2Review({}, 'u1', 4, nowMs).u1!;
    const workerLesson = handleSm2WorkerRequest({
      type: 'compute_lesson_sm2_record',
      chapterId: 'u1',
      existingRecord: null,
      quality: 4,
      nowMs,
    });
    assert.deepEqual(workerLesson.record, directLesson);
    assert.equal(workerLesson.chapterId, 'u1');

    const nextNow = nowMs + 86_400_000;
    const directLesson2 = recordLessonSm2Review(
      { u1: directLesson },
      'u1',
      5,
      nextNow,
    ).u1!;
    const workerLesson2 = handleSm2WorkerRequest({
      type: 'compute_lesson_sm2_record',
      chapterId: 'u1',
      existingRecord: workerLesson.record,
      quality: 5,
      nowMs: nextNow,
    });
    assert.deepEqual(workerLesson2.record, directLesson2);

    const baseProgress = createInitialCurriculumProgress();
    const directCardProgress = reviewFlashcardSm2(baseProgress, 'fc-u1-1', 5, nowMs);
    const workerCard = handleSm2WorkerRequest({
      type: 'compute_flashcard_sm2_record',
      cardId: 'fc-u1-1',
      existingRecord: null,
      quality: 5,
      nowMs,
    });
    assert.deepEqual(workerCard.record, directCardProgress.flashcard_reviews['fc-u1-1']);
    assert.equal(workerCard.mastered, true);

    const directSummary = getSm2FlashcardsSummary(directCardProgress, 'u1', nowMs);
    const workerSummary = handleSm2WorkerRequest({
      type: 'compute_sm2_flashcards_summary',
      progress: directCardProgress,
      unitFilter: 'u1',
      nowMs,
    });
    assert.equal(workerSummary.totalDueCount, directSummary.totalDueCount);
    assert.equal(workerSummary.scheduledCount, directSummary.scheduledCount);
  });

  it('generates Completed Units Sprint and all Performance Reports off-thread with exact parity', async () => {
    const nowMs = Date.UTC(2026, 3, 12, 16, 0, 0);
    const todayIso = '2026-04-12';
    let methodo = createInitialUserState(todayIso);
    methodo = recordDayCompletion(methodo, 1, 0.9, todayIso, undefined, 165);
    const curriculum = createInitialCurriculumProgress();
    curriculum.completed_lessons = ['u1'];

    const sprint = await callSm2Worker({
      type: 'build_completed_sprint',
      completedLessons: ['u1'],
      extraReviewedChapters: [],
      allowedDomains: ['d1', 'd2', 'd3'],
      count: 6,
    });
    assert.ok(sprint.questions.length > 0);
    assert.ok(sprint.questions.every((q) => q.unitId === 1));

    const directWeekly = buildLast7DaysReviewAnalytics({
      methodoState: methodo,
      curriculumProgress: curriculum,
      now: new Date(nowMs),
    });
    const workerWeekly = await callAnalyticsWorker({
      type: 'weekly_review_analytics',
      methodoState: methodo,
      curriculumProgress: curriculum,
      nowMs,
    });
    assert.deepEqual(workerWeekly, directWeekly);

    const directPerf = buildMethodoPerformanceAnalytics(methodo.radar_history);
    const workerPerf = await callAnalyticsWorker({
      type: 'methodo_performance_report',
      radarHistory: methodo.radar_history,
    });
    assert.deepEqual(workerPerf, directPerf);

    const directGap = analyzeMethodologicalGaps({
      methodoState: methodo,
      sprintErrors: [],
      curriculumProgress: curriculum,
      maxRecommendations: 3,
    });
    const workerGap = await callAnalyticsWorker({
      type: 'methodo_gap_analysis',
      methodoState: methodo,
      sprintErrors: [],
      curriculumProgress: curriculum,
      maxRecommendations: 3,
    });
    assert.deepEqual(workerGap, directGap);

    const dashboardReport = handleAnalyticsWorkerRequest({
      type: 'takadoumi_dashboard_report',
      methodoState: methodo,
      curriculumProgress: curriculum,
      timeRange: 'all',
      focus: 'all',
      totalXp: 120,
    });
    assert.ok(dashboardReport.skillRows.length === 7);
    assert.ok(dashboardReport.evolution.points.length >= 2);
    assert.ok(dashboardReport.estimatedGrade > 0);
  });

  it('multiplexes concurrent async worker messages and gracefully falls back on worker crash', async () => {
    const queuedReplies: Array<() => void> = [];
    let terminated = false;

    const fakeWorker: WorkerLike<Sm2WorkerRequest, unknown> = {
      onmessage: null,
      onerror: null,
      postMessage(envelope: WorkerRpcRequestEnvelope<Sm2WorkerRequest>) {
        queuedReplies.push(() => {
          const data = handleSm2WorkerRequest(envelope.request);
          fakeWorker.onmessage?.({
            data: { id: envelope.id, ok: true, data },
          } as MessageEvent<WorkerRpcResponseEnvelope<unknown>>);
        });
      },
      terminate() {
        terminated = true;
      },
    };

    const channel = createWorkerRpcChannel<Sm2WorkerRequest, Sm2WorkerResultMap>({
      createWorker: () => fakeWorker,
      fallbackHandler: handleSm2WorkerRequest,
    });

    const nowMs = Date.UTC(2026, 3, 14, 12, 0, 0);
    const p1 = channel.call({
      type: 'compute_lesson_sm2_record',
      chapterId: 'u1',
      existingRecord: null,
      quality: 4,
      nowMs,
    });
    const p2 = channel.call({
      type: 'compute_lesson_sm2_record',
      chapterId: 'u2',
      existingRecord: null,
      quality: 5,
      nowMs,
    });

    assert.equal(channel.isUsingRealWorker(), true);
    assert.equal(queuedReplies.length, 2);

    // Resolve out-of-order (p2 before p1) to verify request-ID multiplexing
    queuedReplies[1]();
    queuedReplies[0]();

    const [r1, r2] = await Promise.all([p1, p2]);
    assert.equal(r1.chapterId, 'u1');
    assert.equal(r1.record.last_quality, 4);
    assert.equal(r2.chapterId, 'u2');
    assert.equal(r2.record.last_quality, 5);

    // Trigger worker error -> in-flight request must seamlessly resolve via fallback
    const p3 = channel.call({
      type: 'compute_lesson_sm2_record',
      chapterId: 'u3',
      existingRecord: null,
      quality: 3,
      nowMs,
    });
    fakeWorker.onerror?.(new Event('error'));

    const r3 = await p3;
    assert.equal(r3.chapterId, 'u3');
    assert.equal(r3.record.last_quality, 3);
    assert.equal(terminated, true);
    assert.equal(channel.isUsingRealWorker(), false);
  });
});
