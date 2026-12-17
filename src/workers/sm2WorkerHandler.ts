// src/workers/sm2WorkerHandler.ts
// Pure request dispatcher for the SM-2 & Completed Units Sprint Web Worker.
// Also serves as the deterministic fallback in SSR / Node test runtimes.

import { buildCompletedUnitsSprintFromBank } from '../lib/completedUnitsSprintCore';
import {
  createInitialCurriculumProgress,
  getSm2FlashcardsSummary,
  reviewFlashcardSm2,
} from '../lib/curriculumEngine';
import { recordLessonSm2Review, type LessonSm2Store } from '../lib/lessonSm2Schedule';
import type { Sm2WorkerRequest, Sm2WorkerResultMap } from './workerProtocol';

export function handleSm2WorkerRequest<TReq extends Sm2WorkerRequest>(
  request: TReq,
): Sm2WorkerResultMap[TReq['type']] {
  switch (request.type) {
    case 'compute_lesson_sm2_record': {
      const seedStore: LessonSm2Store = request.existingRecord
        ? { [request.chapterId]: request.existingRecord }
        : {};
      const updated = recordLessonSm2Review(
        seedStore,
        request.chapterId,
        request.quality,
        request.nowMs,
      );
      const record = updated[request.chapterId];
      if (!record) {
        throw new Error(`Failed to compute SM-2 lesson record for ${request.chapterId}`);
      }
      return {
        chapterId: request.chapterId,
        record,
      } as Sm2WorkerResultMap[TReq['type']];
    }

    case 'compute_flashcard_sm2_record': {
      const seedProgress = createInitialCurriculumProgress();
      if (request.existingRecord) {
        seedProgress.flashcard_reviews[request.cardId] = request.existingRecord;
      }
      const updated = reviewFlashcardSm2(
        seedProgress,
        request.cardId,
        request.quality,
        request.nowMs,
      );
      const record = updated.flashcard_reviews[request.cardId];
      if (!record) {
        throw new Error(`Failed to compute SM-2 flashcard record for ${request.cardId}`);
      }
      return {
        cardId: request.cardId,
        record,
        mastered: request.quality >= 3,
      } as Sm2WorkerResultMap[TReq['type']];
    }

    case 'build_completed_sprint': {
      return buildCompletedUnitsSprintFromBank({
        completedLessons: request.completedLessons,
        extraReviewedChapters: request.extraReviewedChapters,
        allowedDomains: request.allowedDomains,
        count: request.count,
        qcmBank: request.qcmBank ?? [],
      }) as Sm2WorkerResultMap[TReq['type']];
    }

    case 'compute_sm2_flashcards_summary': {
      return getSm2FlashcardsSummary(
        request.progress,
        request.unitFilter,
        request.nowMs,
      ) as Sm2WorkerResultMap[TReq['type']];
    }
  }
}
