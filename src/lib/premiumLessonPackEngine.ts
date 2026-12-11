// src/lib/premiumLessonPackEngine.ts
// Partitions Premium Lesson Packs (u4..u11) into compact modular packs (< 1 MB each)
// designed for resumable HTTP `Range` chunked downloads over Algerian 3G and local
// AES-256-GCM encryption bound to the licensed device's Android Keystore.

import {
  PROGRAM_CHAPTERS,
  type DomainId,
  type ProgramChapterId,
} from '../data/nationalProgramData.ts';
import {
  LAYER1_PACK_VERSION,
  isPremiumCoreChapter,
  type Layer1PremiumChapterEntry,
} from './threeLayerContent.ts';

export type PremiumLessonPackId =
  | 'lesson-pack-d1-immunity'
  | 'lesson-pack-d1-nervous'
  | 'lesson-pack-d2-energy'
  | 'lesson-pack-d3-geology';

export const PREMIUM_LESSON_PACK_MAX_BYTES = 1_048_576; // Strictly < 1 MB per pack
export const PREMIUM_LESSON_CHUNK_BYTES = 16 * 1024; // 16 KB Range chunks for 3G drop resilience

export interface PremiumLessonPackDescriptor {
  id: PremiumLessonPackId;
  order: number;
  domainId: DomainId;
  codeAr: string;
  titleAr: string;
  subtitleAr: string;
  chapterIds: readonly ProgramChapterId[];
  endpoint: string;
}

export interface PremiumLessonPackPayload {
  schemaVersion: 1;
  packVersion: string;
  packId: PremiumLessonPackId;
  domainId: DomainId;
  titleAr: string;
  chapterIds: ProgramChapterId[];
  chapterCount: number;
  chapters: Record<string, Layer1PremiumChapterEntry>;
}

export const PREMIUM_LESSON_PACK_DESCRIPTORS: readonly PremiumLessonPackDescriptor[] = [
  {
    id: 'lesson-pack-d1-immunity',
    order: 1,
    domainId: 'd1',
    codeAr: 'و4',
    titleAr: 'الوحدة 4 · المناعة (الدفاع عن الذات)',
    subtitleAr: 'الذات واللاذات، الاستجابة الخلطية والخلوية، وفيروس VIH',
    chapterIds: ['u4'],
    endpoint: '/api/packs/lessons/lesson-pack-d1-immunity',
  },
  {
    id: 'lesson-pack-d1-nervous',
    order: 2,
    domainId: 'd1',
    codeAr: 'و5',
    titleAr: 'الوحدة 5 · الاتصال العصبي والمشابك',
    subtitleAr: 'آليات النقل المشبكي، كمونات العمل والراحة، والإدماج العصبي',
    chapterIds: ['u5'],
    endpoint: '/api/packs/lessons/lesson-pack-d1-nervous',
  },
  {
    id: 'lesson-pack-d2-energy',
    order: 3,
    domainId: 'd2',
    codeAr: 'م2',
    titleAr: 'المجال 2 · التحولات الطاقوية (3 وحدات)',
    subtitleAr: 'التركيب الضوئي، التنفس الخلوي والتخمر، والحصيلة الطاقوية',
    chapterIds: ['d2-photo', 'd2-resp', 'd2-bilan'],
    endpoint: '/api/packs/lessons/lesson-pack-d2-energy',
  },
  {
    id: 'lesson-pack-d3-geology',
    order: 4,
    domainId: 'd3',
    codeAr: 'م3',
    titleAr: 'المجال 3 · التكتونية العامة (3 وحدات)',
    subtitleAr: 'حركة الصفائح، البنية الداخلية للأرض، والنشاط التكتوني',
    chapterIds: ['d3-plates', 'd3-earth', 'd3-struct'],
    endpoint: '/api/packs/lessons/lesson-pack-d3-geology',
  },
] as const;

const PACK_DESCRIPTOR_MAP = new Map<PremiumLessonPackId, PremiumLessonPackDescriptor>(
  PREMIUM_LESSON_PACK_DESCRIPTORS.map((d) => [d.id, d]),
);

export function isValidPremiumLessonPackId(id: string): id is PremiumLessonPackId {
  return PACK_DESCRIPTOR_MAP.has(id as PremiumLessonPackId);
}

export function getPremiumLessonPackDescriptor(
  packId: PremiumLessonPackId,
): PremiumLessonPackDescriptor {
  const desc = PACK_DESCRIPTOR_MAP.get(packId);
  if (!desc) {
    throw new Error(`Unknown premium lesson pack: ${packId}`);
  }
  return desc;
}

export function findPremiumPackForChapter(
  chapterId: ProgramChapterId,
): PremiumLessonPackId | null {
  for (const desc of PREMIUM_LESSON_PACK_DESCRIPTORS) {
    if (desc.chapterIds.includes(chapterId)) {
      return desc.id;
    }
  }
  return null;
}

export function buildPremiumLessonPackPayload(
  packId: PremiumLessonPackId,
): PremiumLessonPackPayload {
  const desc = getPremiumLessonPackDescriptor(packId);
  const chapters: Record<string, Layer1PremiumChapterEntry> = {};

  for (const chapterId of desc.chapterIds) {
    if (!isPremiumCoreChapter(chapterId)) continue;
    const ch = PROGRAM_CHAPTERS.find((c) => c.id === chapterId);
    if (!ch) continue;
    chapters[ch.id] = {
      id: ch.id,
      domainId: ch.domainId,
      officialUnitNum: ch.officialUnitNum,
      code: ch.code,
      titleAr: ch.titleAr,
      shortAr: ch.shortAr,
      hours: ch.hours,
      periodAr: ch.periodAr,
      textbookPages: ch.textbookPages,
      inspectorNoteAr: ch.inspectorNoteAr,
      learningObjectivesAr: ch.learningObjectivesAr,
      activities: ch.activities,
      summaryDarija: ch.summaryDarija,
      chainSteps: ch.chainSteps,
      keyTerms: ch.keyTerms,
      fatalTrapAr: ch.fatalTrapAr,
      bacBlueprint: ch.bacBlueprint,
      bacStatusBadgeAr: ch.bacStatusBadgeAr,
    };
  }

  return {
    schemaVersion: 1,
    packVersion: LAYER1_PACK_VERSION,
    packId: desc.id,
    domainId: desc.domainId,
    titleAr: desc.titleAr,
    chapterIds: [...desc.chapterIds],
    chapterCount: Object.keys(chapters).length,
    chapters,
  };
}

export function serializePremiumLessonPackPayload(
  packId: PremiumLessonPackId,
): string {
  return JSON.stringify(buildPremiumLessonPackPayload(packId));
}
