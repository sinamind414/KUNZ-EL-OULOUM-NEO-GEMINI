import test from 'node:test';
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { PROGRAM_CHAPTERS } from '../data/nationalProgramData';
import { OFFLINE_TTS_BY_HASH } from '../data/offlineTtsManifest';
import { SCIENTIFIC_PLATES, type PlateImageSpec } from './drillVisuals';
import {
  CLOCK_ROLLBACK_TOLERANCE_MS,
  FREE_CORE_CHAPTER_IDS,
  LAYER1_MAX_SIZE_BYTES,
  PREMIUM_CORE_CHAPTER_IDS,
  buildLayer1PremiumCorePack,
  buildLayer2UnitPlatesCatalog,
  buildLayer3AudioPacksCatalog,
  classifyAudioClipPack,
  classifyPlateChapterId,
  estimateAlgerian3gDurationAr,
  evaluateMonotonicClock,
  formatBytesAr,
  isFreeCoreChapter,
  isPremiumCoreChapter,
  parseSingleByteRange,
  serializeLayer1PremiumCorePack,
} from './threeLayerContent';

test('strictly partitions u1..u3 as free core and u4..u11 as premium core', () => {
  assert.deepEqual([...FREE_CORE_CHAPTER_IDS], ['u1', 'u2', 'u3']);
  assert.equal(
    FREE_CORE_CHAPTER_IDS.length + PREMIUM_CORE_CHAPTER_IDS.length,
    PROGRAM_CHAPTERS.length,
  );

  for (const id of FREE_CORE_CHAPTER_IDS) {
    assert.equal(isFreeCoreChapter(id), true);
    assert.equal(isPremiumCoreChapter(id), false);
  }
  for (const id of PREMIUM_CORE_CHAPTER_IDS) {
    assert.equal(isFreeCoreChapter(id), false);
    assert.equal(isPremiumCoreChapter(id), true);
  }
});

test('Layer 1 Premium Core Pack is strictly under 1 MB and contains zero free chapters', () => {
  const pack = buildLayer1PremiumCorePack();
  assert.equal(pack.tier, 'premium_core');
  assert.equal(pack.chapterCount, PREMIUM_CORE_CHAPTER_IDS.length);

  for (const freeId of FREE_CORE_CHAPTER_IDS) {
    assert.equal(pack.chapters[freeId], undefined, `Free chapter ${freeId} must not be in premium pack`);
  }
  for (const premiumId of PREMIUM_CORE_CHAPTER_IDS) {
    assert.ok(pack.chapters[premiumId], `Premium chapter ${premiumId} must be present`);
    assert.ok(pack.chapters[premiumId].titleAr.length > 0);
  }

  const rawBytes = Buffer.byteLength(serializeLayer1PremiumCorePack(), 'utf8');
  const gzipBytes = gzipSync(Buffer.from(serializeLayer1PremiumCorePack(), 'utf8')).byteLength;

  assert.ok(rawBytes > 1000, 'Pack should have real curriculum payload');
  assert.ok(rawBytes < LAYER1_MAX_SIZE_BYTES, `Raw pack (${rawBytes} B) must stay < 1 MB`);
  assert.ok(gzipBytes < 200_000, `Gzipped pack (${gzipBytes} B) must be lightweight for 3G`);
});

test('Layer 2 classifies every scientific plate into its owning unit across all 11 chapters', () => {
  const catalog = buildLayer2UnitPlatesCatalog();
  assert.equal(catalog.length, PROGRAM_CHAPTERS.length);

  const u1 = catalog.find((c) => c.chapterId === 'u1');
  const u3 = catalog.find((c) => c.chapterId === 'u3');
  const u4 = catalog.find((c) => c.chapterId === 'u4');
  const d2Photo = catalog.find((c) => c.chapterId === 'd2-photo');
  const d3Struct = catalog.find((c) => c.chapterId === 'd3-struct');

  assert.ok(u1 && u1.isFreeTier && u1.plateCount >= 20);
  assert.ok(u3 && u3.isFreeTier && u3.plateCount >= 6);
  assert.ok(u4 && !u4.isFreeTier && u4.plateCount >= 20);
  assert.ok(d2Photo && !d2Photo.isFreeTier && d2Photo.plateCount >= 10);
  assert.ok(d3Struct && !d3Struct.isFreeTier && d3Struct.plateCount >= 8);

  const validChapterIds = new Set(PROGRAM_CHAPTERS.map((ch) => ch.id));
  for (const plate of Object.values(SCIENTIFIC_PLATES) as PlateImageSpec[]) {
    const mapped = classifyPlateChapterId(plate.id);
    assert.ok(validChapterIds.has(mapped), `Invalid chapter mapping ${mapped} for ${plate.id}`);
  }
});

test('Layer 3 classifies all 555 Captain MP3 audio clips into modular packs with heavy QCM isolated', () => {
  const packs = buildLayer3AudioPacksCatalog();
  assert.equal(packs.length, 5);

  const uniqueSourceClips = new Set(Object.values(OFFLINE_TTS_BY_HASH));
  const totalPackClips = packs.reduce((sum, p) => sum + p.clipCount, 0);
  assert.equal(totalPackClips, uniqueSourceClips.size);

  const qcmPack = packs.find((p) => p.id === 'audio-qcm-bank');
  const freePack = packs.find((p) => p.id === 'audio-free-core');
  assert.ok(qcmPack && !qcmPack.recommendedOffline && qcmPack.clipCount > 400);
  assert.ok(freePack && freePack.isFreeTier && freePack.clipCount > 0);

  assert.equal(classifyAudioClipPack('/audio/capitaine/cahier_qcm_0123.mp3'), 'audio-qcm-bank');
  assert.equal(classifyAudioClipPack('/audio/capitaine/gold_immunity_hiv_aids.mp3'), 'audio-d1-premium');
  assert.equal(classifyAudioClipPack('/audio/capitaine/gold_d2-u7-l2-demarche-respiration.mp3'), 'audio-d2-energy');
  assert.equal(classifyAudioClipPack('/audio/capitaine/react_bravo_1.mp3'), 'audio-methodo-coach');
});

test('monotonic clock guard allows forward time and small NTP jitter, but flags clock rollback', () => {
  const t0 = Date.UTC(2027, 5, 25, 12, 0, 0);

  const first = evaluateMonotonicClock(t0, null);
  assert.equal(first.ok, true);
  assert.equal(first.rollbackDetected, false);
  assert.equal(first.highWatermarkMs, t0);

  // Small 2-minute NTP backward drift is tolerated
  const smallDrift = evaluateMonotonicClock(t0 - 2 * 60 * 1000, t0);
  assert.equal(smallDrift.ok, true);
  assert.equal(smallDrift.rollbackDetected, false);
  assert.equal(smallDrift.highWatermarkMs, t0);

  // Rolling clock backward by 10 days to bypass June 30 expiration is caught!
  const tampered = evaluateMonotonicClock(
    t0 - CLOCK_ROLLBACK_TOLERANCE_MS - 10_000,
    t0,
  );
  assert.equal(tampered.ok, false);
  assert.equal(tampered.rollbackDetected, true);
  assert.ok(tampered.rollbackDeltaMs > CLOCK_ROLLBACK_TOLERANCE_MS);
});

test('parseSingleByteRange handles open-ended, bounded, suffix, and invalid HTTP Range headers', () => {
  assert.deepEqual(parseSingleByteRange(undefined, 1000), { status: 'none' });

  assert.deepEqual(parseSingleByteRange('bytes=250-', 1000), {
    status: 'valid',
    range: { start: 250, end: 999, length: 750 },
  });

  assert.deepEqual(parseSingleByteRange('bytes=0-499', 1000), {
    status: 'valid',
    range: { start: 0, end: 499, length: 500 },
  });

  assert.deepEqual(parseSingleByteRange('bytes=-100', 1000), {
    status: 'valid',
    range: { start: 900, end: 999, length: 100 },
  });

  assert.deepEqual(parseSingleByteRange('bytes=1500-', 1000), {
    status: 'unsatisfiable',
  });
});

test('formatBytesAr and estimateAlgerian3gDurationAr produce clean Arabic metrics', () => {
  assert.equal(formatBytesAr(512), '512 بايت');
  assert.equal(formatBytesAr(50 * 1024), '50 ك.ب');
  assert.equal(formatBytesAr(2.5 * 1024 * 1024), '2.5 م.ب');
  assert.match(estimateAlgerian3gDurationAr(400 * 1024), /ثا \(3G\)/);
  assert.match(estimateAlgerian3gDurationAr(25 * 1024 * 1024), /Wi-Fi/);
});
