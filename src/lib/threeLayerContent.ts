// src/lib/threeLayerContent.ts
// Pure 3-Layer Content & Storage Architecture for Kunz El Ouloum (Web + Android APK ready):
//   - Layer 1 (Core Text Pack < 1 MB): Free u1..u3 built-in; Premium u4..u11 delivered on activation
//     with SHA-256 verification, HTTP Range resumable download, and local encrypted storage.
//   - Layer 2 (Scientific Plates & Diagrams): On-demand per-unit download & Cache API storage.
//   - Layer 3 (Captain Audio Voice-Over, 44 MB total): Never downloaded on activation; optional per-pack download.
// Also provides a monotonic clock anti-rollback check for offline seasonal licenses.

import {
  NATIONAL_DOMAINS,
  PROGRAM_CHAPTERS,
  type DomainId,
  type ProgramChapter,
  type ProgramChapterId,
} from '../data/nationalProgramData.ts';
import {
  OFFLINE_TTS_BY_HASH,
  OFFLINE_TTS_PACK_STATS,
} from '../data/offlineTtsManifest.ts';
import { SCIENTIFIC_PLATES, type PlateImageSpec } from './drillVisuals.ts';
import { FREE_TIER_CHAPTER_IDS } from './subscriptionEngine.ts';

export const LAYER1_PACK_VERSION = '2026.1-bac-svt-3l';
export const LAYER1_MAX_SIZE_BYTES = 1_048_576; // Strict < 1 MB target for Algerian 3G activation

export const FREE_CORE_CHAPTER_IDS: readonly ProgramChapterId[] = [
  ...FREE_TIER_CHAPTER_IDS,
] as const;

export const PREMIUM_CORE_CHAPTER_IDS: readonly ProgramChapterId[] =
  PROGRAM_CHAPTERS.map((ch) => ch.id).filter(
    (id) => !FREE_CORE_CHAPTER_IDS.includes(id),
  );

export function isFreeCoreChapter(chapterId: ProgramChapterId): boolean {
  return FREE_CORE_CHAPTER_IDS.includes(chapterId);
}

export function isPremiumCoreChapter(chapterId: ProgramChapterId): boolean {
  return PREMIUM_CORE_CHAPTER_IDS.includes(chapterId);
}

/* ============================================================================
 * LAYER 1: PREMIUM CORE PACK (u4..u11, strictly < 1 MB)
 * ========================================================================== */

export interface Layer1PremiumChapterEntry {
  id: ProgramChapterId;
  domainId: DomainId;
  officialUnitNum: string;
  code: string;
  titleAr: string;
  shortAr: string;
  hours: number;
  periodAr: string;
  textbookPages: string;
  inspectorNoteAr?: string;
  learningObjectivesAr: string[];
  activities: ProgramChapter['activities'];
  summaryDarija: string;
  chainSteps: ProgramChapter['chainSteps'];
  keyTerms: ProgramChapter['keyTerms'];
  fatalTrapAr: string;
  bacBlueprint: ProgramChapter['bacBlueprint'];
  bacStatusBadgeAr?: string;
}

export interface Layer1PremiumCorePack {
  schemaVersion: 1;
  packVersion: string;
  tier: 'premium_core';
  freeChapterIds: ProgramChapterId[];
  premiumChapterIds: ProgramChapterId[];
  chapterCount: number;
  chapters: Record<string, Layer1PremiumChapterEntry>;
}

/**
 * Builds the compact Layer 1 Premium Core Pack containing ONLY u4..u11 text data.
 * Free units (u1..u3) remain built-in so the free APK/Web bundle is usable immediately
 * while containing zero premium payload until verified activation.
 */
export function buildLayer1PremiumCorePack(): Layer1PremiumCorePack {
  const chapters: Record<string, Layer1PremiumChapterEntry> = {};

  for (const ch of PROGRAM_CHAPTERS) {
    if (!isPremiumCoreChapter(ch.id)) continue;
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
    tier: 'premium_core',
    freeChapterIds: [...FREE_CORE_CHAPTER_IDS],
    premiumChapterIds: [...PREMIUM_CORE_CHAPTER_IDS],
    chapterCount: Object.keys(chapters).length,
    chapters,
  };
}

export function serializeLayer1PremiumCorePack(): string {
  return JSON.stringify(buildLayer1PremiumCorePack());
}

/* ============================================================================
 * LAYER 2: PER-UNIT SCIENTIFIC PLATES & DIAGRAMS CATALOG
 * ========================================================================== */

/** Average plate file size in bytes (~195 KB based on measured public/assets JPGs) */
export const AVG_PLATE_BYTES_ESTIMATE = 195 * 1024;
/** Target WebP optimization ratio (~45% of original JPG size for APK production build) */
export const WEBP_OPTIMIZED_RATIO = 0.45;

export interface UnitPlatesPackSpec {
  chapterId: ProgramChapterId;
  domainId: DomainId;
  code: string;
  titleAr: string;
  shortAr: string;
  isFreeTier: boolean;
  plateCount: number;
  urls: string[];
  estimatedBytes: number;
  estimatedWebpBytes: number;
}

/**
 * Maps any SCIENTIFIC_PLATES id to its owning ProgramChapterId.
 */
export function classifyPlateChapterId(plateId: string): ProgramChapterId {
  const id = plateId.toLowerCase();
  if (id.startsWith('u1-')) return 'u1';
  if (id.startsWith('u2-')) return 'u2';
  if (id.startsWith('u3-')) return 'u3';
  if (id.startsWith('u4-')) return 'u4';
  if (id.startsWith('u5-')) return 'u5';
  if (id.startsWith('d2-photo') || id === 'd2-chloroplast') return 'd2-photo';
  if (id.startsWith('d2-resp') || id === 'd2-mitochondria') return 'd2-resp';
  if (id.startsWith('d2-bilan')) return 'd2-bilan';
  if (id.startsWith('d3-plates') || id === 'd3-lithosphere-plate') return 'd3-plates';
  if (id.startsWith('d3-earth')) return 'd3-earth';
  if (id.startsWith('d3-struct')) return 'd3-struct';
  // Domain 2 balance uses key chloroplast + mitochondria overview plates if unmatched
  if (id.startsWith('d2-')) return 'd2-bilan';
  if (id.startsWith('d3-')) return 'd3-plates';
  return 'u1';
}

export function buildLayer2UnitPlatesCatalog(): UnitPlatesPackSpec[] {
  const urlMap = new Map<ProgramChapterId, Set<string>>();
  for (const ch of PROGRAM_CHAPTERS) {
    urlMap.set(ch.id, new Set<string>());
  }

  const allPlates = Object.values(SCIENTIFIC_PLATES) as PlateImageSpec[];
  for (const plate of allPlates) {
    if (!plate?.url) continue;
    const chapterId = classifyPlateChapterId(plate.id);
    const set = urlMap.get(chapterId);
    if (set) {
      set.add(plate.url);
    }
  }

  // Ensure d2-bilan (energy synthesis) includes the 2 core summary plates (chloroplast + mitochondria)
  const bilanSet = urlMap.get('d2-bilan');
  if (bilanSet && bilanSet.size === 0) {
    bilanSet.add('/assets/generated/diagram_chloroplast_photosynthesis.jpg');
    bilanSet.add('/assets/generated/diagram_mitochondria_respiration.jpg');
  }

  return PROGRAM_CHAPTERS.map((ch) => {
    const urls = Array.from(urlMap.get(ch.id) ?? []);
    const estimatedBytes = urls.length * AVG_PLATE_BYTES_ESTIMATE;
    return {
      chapterId: ch.id,
      domainId: ch.domainId,
      code: ch.code,
      titleAr: ch.titleAr,
      shortAr: ch.shortAr,
      isFreeTier: isFreeCoreChapter(ch.id),
      plateCount: urls.length,
      urls,
      estimatedBytes,
      estimatedWebpBytes: Math.round(estimatedBytes * WEBP_OPTIMIZED_RATIO),
    };
  });
}

/* ============================================================================
 * LAYER 3: ON-DEMAND CAPTAIN AUDIO PACKS (NEVER DOWNLOADED AT ACTIVATION)
 * ========================================================================== */

export type AudioPackId =
  | 'audio-free-core'
  | 'audio-d1-premium'
  | 'audio-d2-energy'
  | 'audio-methodo-coach'
  | 'audio-qcm-bank';

export interface Layer3AudioPackSpec {
  id: AudioPackId;
  titleAr: string;
  subtitleAr: string;
  isFreeTier: boolean;
  clipCount: number;
  urls: string[];
  estimatedBytes: number;
  recommendedOffline: boolean;
}

/**
 * Classifies every `/audio/capitaine/*.mp3` clip into a modular downloadable pack
 * so students never download 44 MB during activation on Algerian 3G.
 */
export function classifyAudioClipPack(audioUrl: string): AudioPackId {
  const filename = audioUrl.split('/').pop()?.toLowerCase() ?? '';

  // Large QCM voice-over bank (426 clips, ~28 MB) -> dedicated optional pack
  if (filename.startsWith('cahier_qcm_') || filename.startsWith('qcm_')) {
    return 'audio-qcm-bank';
  }

  // Methodology, Morafik BAC coaching, Captain reactions & welcome
  if (
    filename.startsWith('methodo_') ||
    filename.startsWith('morafik_') ||
    filename.startsWith('react_') ||
    filename.startsWith('welcome')
  ) {
    return 'audio-methodo-coach';
  }

  // Domain 2 Energy (photosynthesis / respiration / phases 17-22)
  if (
    filename.includes('d2-') ||
    filename.includes('photo') ||
    filename.includes('respiration') ||
    /^gold_phase(1[7-9]|2[0-9])_/.test(filename)
  ) {
    return 'audio-d2-energy';
  }

  // Domain 1 Premium (Unit 4 Immunity & Unit 5 Nervous / phases 10-16)
  if (
    filename.includes('immunity') ||
    filename.includes('d1-u4') ||
    filename.includes('d1-u5') ||
    filename.includes('synapse') ||
    filename.includes('nerv') ||
    /^gold_phase(1[0-6])_/.test(filename)
  ) {
    return 'audio-d1-premium';
  }

  // Free Core (Units 1-3: Protein synthesis, structure, enzymes, phases 1-9, prerequisites)
  return 'audio-free-core';
}

const AUDIO_PACK_META: Record<
  AudioPackId,
  {
    titleAr: string;
    subtitleAr: string;
    isFreeTier: boolean;
    recommendedOffline: boolean;
  }
> = {
  'audio-free-core': {
    titleAr: 'صوتيات الوحدات المجانية (و1 – و3)',
    subtitleAr: 'ملخصات كوتش سينا لتركيب البروتين، البنية الفراغية، والإنزيمات',
    isFreeTier: true,
    recommendedOffline: true,
  },
  'audio-methodo-coach': {
    titleAr: 'صوتيات المنهجية وتوجيهات كوتش سينا',
    subtitleAr: 'ردود الفعل التفاعلية وتوجيهات تفكيك تعليمات البكالوريا',
    isFreeTier: true,
    recommendedOffline: true,
  },
  'audio-d1-premium': {
    titleAr: 'صوتيات المناعة والاتصال العصبي (و4 – و5)',
    subtitleAr: 'ملخصات ذهبية صوتية للدفاع عن الذات والمشابك العصبية',
    isFreeTier: false,
    recommendedOffline: true,
  },
  'audio-d2-energy': {
    titleAr: 'صوتيات المجال 2 · التحولات الطاقوية',
    subtitleAr: 'التركيب الضوئي، التنفس الخلوي، والتخمر',
    isFreeTier: false,
    recommendedOffline: false,
  },
  'audio-qcm-bank': {
    titleAr: 'بنك صوتيات QCM الكامل (اختياري)',
    subtitleAr: 'قراءة صوتية لأسئلة التدريب — يُنصح بتحميله عبر Wi-Fi فقط',
    isFreeTier: false,
    recommendedOffline: false,
  },
};

export function buildLayer3AudioPacksCatalog(): Layer3AudioPackSpec[] {
  const grouped = new Map<AudioPackId, Set<string>>();
  const orderedIds: AudioPackId[] = [
    'audio-free-core',
    'audio-methodo-coach',
    'audio-d1-premium',
    'audio-d2-energy',
    'audio-qcm-bank',
  ];

  for (const id of orderedIds) {
    grouped.set(id, new Set<string>());
  }

  const allClipUrls = Array.from(new Set(Object.values(OFFLINE_TTS_BY_HASH)));
  for (const url of allClipUrls) {
    const packId = classifyAudioClipPack(url);
    grouped.get(packId)?.add(url);
  }

  const avgClipBytes =
    OFFLINE_TTS_PACK_STATS.totalClips > 0
      ? Math.round(OFFLINE_TTS_PACK_STATS.totalBytes / OFFLINE_TTS_PACK_STATS.totalClips)
      : 82 * 1024;

  return orderedIds.map((id) => {
    const urls = Array.from(grouped.get(id) ?? []);
    const meta = AUDIO_PACK_META[id];
    // Gold lesson clips are ~300 KB whereas QCM clips are ~60 KB
    const clipAvg =
      id === 'audio-qcm-bank'
        ? 62 * 1024
        : id === 'audio-methodo-coach'
          ? 70 * 1024
          : Math.max(avgClipBytes, 240 * 1024);
    return {
      id,
      titleAr: meta.titleAr,
      subtitleAr: meta.subtitleAr,
      isFreeTier: meta.isFreeTier,
      clipCount: urls.length,
      urls,
      estimatedBytes: urls.length * clipAvg,
      recommendedOffline: meta.recommendedOffline,
    };
  });
}

/* ============================================================================
 * MONOTONIC CLOCK ANTI-ROLLBACK GUARD (OFFLINE SEASONAL LICENSE)
 * ========================================================================== */

export const CLOCK_ROLLBACK_TOLERANCE_MS = 5 * 60 * 1000; // 5 minutes for NTP drift

export interface MonotonicClockCheck {
  ok: boolean;
  rollbackDetected: boolean;
  rollbackDeltaMs: number;
  highWatermarkMs: number;
}

/**
 * Detects device clock tampering (e.g. rolling date backward before June 30 to
 * extend an expired offline license) while tolerating minor NTP adjustments (<= 5 min).
 */
export function evaluateMonotonicClock(
  nowMs: number,
  lastObservedMs: number | null,
): MonotonicClockCheck {
  if (
    lastObservedMs === null ||
    !Number.isFinite(lastObservedMs) ||
    lastObservedMs <= 0
  ) {
    return {
      ok: true,
      rollbackDetected: false,
      rollbackDeltaMs: 0,
      highWatermarkMs: nowMs,
    };
  }

  const delta = lastObservedMs - nowMs;
  if (delta > CLOCK_ROLLBACK_TOLERANCE_MS) {
    return {
      ok: false,
      rollbackDetected: true,
      rollbackDeltaMs: delta,
      highWatermarkMs: lastObservedMs,
    };
  }

  return {
    ok: true,
    rollbackDetected: false,
    rollbackDeltaMs: 0,
    highWatermarkMs: Math.max(nowMs, lastObservedMs),
  };
}

/* ============================================================================
 * HTTP RANGE & ALGERIAN 3G DISPLAY HELPERS
 * ========================================================================== */

export interface ParsedByteRange {
  start: number;
  end: number;
  length: number;
}

/**
 * Parses a single HTTP `Range: bytes=start-end` header against a buffer of `totalBytes`.
 * Returns null if the header is missing or invalid (caller falls back to 200 or 416).
 */
export function parseSingleByteRange(
  rangeHeader: string | undefined | null,
  totalBytes: number,
): { status: 'none' } | { status: 'valid'; range: ParsedByteRange } | { status: 'unsatisfiable' } {
  if (!rangeHeader || !rangeHeader.trim()) {
    return { status: 'none' };
  }
  const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
  if (!match || totalBytes <= 0) {
    return { status: 'unsatisfiable' };
  }

  const [, rawStart, rawEnd] = match;
  if (!rawStart && !rawEnd) {
    return { status: 'unsatisfiable' };
  }

  let start: number;
  let end: number;

  if (!rawStart && rawEnd) {
    // Suffix byte range: bytes=-500
    const suffix = Number.parseInt(rawEnd, 10);
    if (!Number.isFinite(suffix) || suffix <= 0) {
      return { status: 'unsatisfiable' };
    }
    start = Math.max(0, totalBytes - suffix);
    end = totalBytes - 1;
  } else {
    start = Number.parseInt(rawStart, 10);
    end = rawEnd ? Number.parseInt(rawEnd, 10) : totalBytes - 1;
    if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start >= totalBytes) {
      return { status: 'unsatisfiable' };
    }
    end = Math.min(end, totalBytes - 1);
    if (end < start) {
      return { status: 'unsatisfiable' };
    }
  }

  return {
    status: 'valid',
    range: {
      start,
      end,
      length: end - start + 1,
    },
  };
}

export function formatBytesAr(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 ك.ب';
  if (bytes < 1024) return `${Math.round(bytes)} بايت`;
  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)} ك.ب`;
  }
  const mb = kb / 1024;
  return `${mb < 10 ? mb.toFixed(1) : Math.round(mb)} م.ب`;
}

/**
 * Realistic Algerian mobile 3G throughput estimate (~800 kbps ≈ 100 KB/s effective)
 * so we never over-promise "2 seconds" for multi-megabyte media packs.
 */
export function estimateAlgerian3gDurationAr(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return 'فوري';
  const effectiveBytesPerSec = 100 * 1024; // ~0.8 Mbps real-world 3G
  const seconds = Math.max(1, Math.ceil(bytes / effectiveBytesPerSec));
  if (seconds < 60) {
    return `~${seconds} ثا (3G)`;
  }
  const minutes = Math.ceil(seconds / 60);
  return `~${minutes} د (يُفضّل Wi-Fi)`;
}

export function getDomainLabelAr(domainId: DomainId): string {
  return NATIONAL_DOMAINS.find((d) => d.id === domainId)?.codeAr ?? domainId;
}
