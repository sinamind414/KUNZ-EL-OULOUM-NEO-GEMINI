// src/lib/programUnitMap.ts
// Lightweight chapter <-> official unit number mapping, free of textbooks and
// corpus payloads so Web Workers can resolve phases without heavy imports.

import type { DomainId, ProgramChapterId } from '../data/nationalProgramData';

/** Maps every official ProgramChapterId to its official curriculum unit number (1..11). */
export const CHAPTER_TO_OFFICIAL_UNIT_NUM: Record<ProgramChapterId, number> = {
  u1: 1,
  u2: 2,
  u3: 3,
  u4: 4,
  u5: 5,
  'd2-photo': 6,
  'd2-resp': 7,
  'd2-bilan': 8,
  'd3-plates': 9,
  'd3-earth': 10,
  'd3-struct': 11,
};

/** Reverse map from official unit number (1..11) to ProgramChapterId. */
export const OFFICIAL_UNIT_NUM_TO_CHAPTER: Record<number, ProgramChapterId> = {
  1: 'u1',
  2: 'u2',
  3: 'u3',
  4: 'u4',
  5: 'u5',
  6: 'd2-photo',
  7: 'd2-resp',
  8: 'd2-bilan',
  9: 'd3-plates',
  10: 'd3-earth',
  11: 'd3-struct',
};

/** Official unit numbers per National Domain (Phase 1, 2, 3). */
export const DOMAIN_OFFICIAL_UNIT_NUMS: Record<DomainId, number[]> = {
  d1: [1, 2, 3, 4, 5],
  d2: [6, 7, 8],
  d3: [9, 10, 11],
};
