// src/lib/offlineAudioPack.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import path from 'node:path';
import { CAHIER_METHODOLOGIE, CAHIER_QCM } from './cahierCorpus';
import { GOLD_SUMMARY_CATALOG } from './goldSummariesBridge';
import {
  MORAFIK_BONUS_QUIZ,
  SILVER_BAC_CASES,
  SILVER_BONUS_QUIZ,
} from '../data/silverSeriesEnrichment';
import { MORAFIK_MOCK_SUBJECTS } from '../data/morafikBacSubjects';
import {
  CAPITAINE_WELCOME_TEXT,
  buildGoldSummarySpeechText,
  buildMorafikExerciseSpeechText,
  ttsTextHash,
} from './ttsKey';
import {
  OFFLINE_TTS_BY_HASH,
  OFFLINE_TTS_PACK_STATS,
} from '../data/offlineTtsManifest';
import {
  CAPTAIN_REACTION_CLIPS,
  resolveCaptainReactionClip,
} from '../data/captainVoiceReactions';

const PUBLIC_DIR = path.resolve(process.cwd(), 'public');

function assertEmbeddedClip(label: string, text: string) {
  const hash = ttsTextHash(text);
  const url = OFFLINE_TTS_BY_HASH[hash];
  assert.ok(url, `Missing offline MP3 entry for ${label} (hash=${hash})`);
  assert.ok(
    url.startsWith('/audio/capitaine/') && url.endsWith('.mp3'),
    `Unexpected MP3 URL for ${label}: ${url}`,
  );
  const diskPath = path.join(PUBLIC_DIR, url.replace(/^\//, ''));
  const info = statSync(diskPath);
  assert.ok(
    info.size >= 1500,
    `MP3 file too small for ${label}: ${diskPath} (${info.size} bytes)`,
  );
}

test('All static voice-over & reaction texts produce unique deterministic 16-char hashes with zero collisions', () => {
  const allTexts: Array<{ label: string; text: string }> = [
    { label: 'welcome_capitaine', text: CAPITAINE_WELCOME_TEXT },
    ...CAHIER_METHODOLOGIE.map((ex) => ({
      label: `methodo_${ex.index}`,
      text: ex.reponse,
    })),
    ...GOLD_SUMMARY_CATALOG.map((entry) => ({
      label: `gold_${entry.lessonId}`,
      text: buildGoldSummarySpeechText(entry),
    })),
    ...[...SILVER_BONUS_QUIZ, ...MORAFIK_BONUS_QUIZ].map((q) => ({
      label: `qcm_${q.id}`,
      text: q.explanationAr,
    })),
    ...SILVER_BAC_CASES.map((cs) => ({
      label: `case_${cs.id}`,
      text: cs.modelAnswerAr,
    })),
    ...MORAFIK_MOCK_SUBJECTS.flatMap((subj) =>
      subj.exercises.map((ex) => ({
        label: `morafik_${subj.id}_e${ex.exerciseNumber}`,
        text: buildMorafikExerciseSpeechText(ex),
      })),
    ),
    ...CAHIER_QCM.map((q) => ({
      label: `cahier_qcm_${q.id}`,
      text: q.explication,
    })),
    ...CAPTAIN_REACTION_CLIPS.map((clip) => ({
      label: `reaction_${clip.id}`,
      text: clip.textAr,
    })),
  ];

  assert.equal(allTexts.length, OFFLINE_TTS_PACK_STATS.totalCatalogTexts);
  const seen = new Map<string, string>();
  for (const item of allTexts) {
    const hash = ttsTextHash(item.text);
    assert.match(hash, /^[0-9a-f]{16}$/, `Invalid hash format for ${item.label}`);
    assert.ok(
      !seen.has(hash),
      `Hash collision between ${seen.get(hash)} and ${item.label}: ${hash}`,
    );
    seen.set(hash, item.label);
  }
});

test('Embedded offline MP3 pack matches disk 100% with zero broken URLs and complete core categories', () => {
  assert.equal(OFFLINE_TTS_PACK_STATS.voiceId, 'pirate_cool');
  assert.equal(OFFLINE_TTS_PACK_STATS.format, 'audio/mpeg');
  assert.equal(OFFLINE_TTS_PACK_STATS.categories.welcome, 1);
  assert.equal(OFFLINE_TTS_PACK_STATS.categories.methodo, CAHIER_METHODOLOGIE.length);
  assert.equal(
    OFFLINE_TTS_PACK_STATS.categories.qcm,
    SILVER_BONUS_QUIZ.length + MORAFIK_BONUS_QUIZ.length,
  );
  assert.equal(OFFLINE_TTS_PACK_STATS.categories.reactions, CAPTAIN_REACTION_CLIPS.length);

  const entries = Object.entries(OFFLINE_TTS_BY_HASH);
  assert.equal(entries.length, OFFLINE_TTS_PACK_STATS.totalClips);
  assert.ok(entries.length >= 555, 'Expected at least 555 embedded offline MP3 clips');

  // Core always-offline categories must be 100% embedded on disk
  assertEmbeddedClip('welcome_capitaine', CAPITAINE_WELCOME_TEXT);
  for (const ex of CAHIER_METHODOLOGIE) {
    assertEmbeddedClip(`methodo_${ex.index}`, ex.reponse);
  }
  for (const q of [...SILVER_BONUS_QUIZ, ...MORAFIK_BONUS_QUIZ]) {
    assertEmbeddedClip(`qcm_${q.id}`, q.explanationAr);
  }
  for (const clip of CAPTAIN_REACTION_CLIPS) {
    assertEmbeddedClip(`reaction_${clip.id}`, clip.textAr);
    const directPath = path.join(PUBLIC_DIR, clip.url.replace(/^\//, ''));
    assert.ok(
      statSync(directPath).size >= 1500,
      `Reaction MP3 missing or too small: ${directPath}`,
    );
  }

  // Every single URL in OFFLINE_TTS_BY_HASH must exist physically on disk with exact totalBytes
  let summedBytes = 0;
  for (const [hash, url] of entries) {
    assert.match(hash, /^[0-9a-f]{16}$/);
    assert.ok(url.startsWith('/audio/capitaine/') && url.endsWith('.mp3'));
    const diskPath = path.join(PUBLIC_DIR, url.replace(/^\//, ''));
    const info = statSync(diskPath);
    assert.ok(info.size >= 1500, `Embedded MP3 too small: ${diskPath}`);
    summedBytes += info.size;
  }
  assert.equal(OFFLINE_TTS_PACK_STATS.totalBytes, summedBytes);
});

test('Captain bubble voice reaction router matches success, generic traps, all 10 trapCodes, and completion', () => {
  // 1. Success rotates across all 6 distinct bravo clips
  const successIds = new Set(
    Array.from({ length: 6 }, () => resolveCaptainReactionClip({ outcome: 'success' }).id),
  );
  assert.equal(successIds.size, 6);

  // 2. Generic trap rotates across all 6 distinct trap clips
  const trapIds = new Set(
    Array.from({ length: 6 }, () => resolveCaptainReactionClip({ outcome: 'trap' }).id),
  );
  assert.equal(trapIds.size, 6);

  // 3. All 10 specific trapCodes route directly to their specialized bubble clip
  const expectedTrapCodes = [
    'INTRUDER_TRAP',
    'LEGO_ORDER_SLIP',
    'COPY_DOCTOR_TRAP',
    'SPRINT_TRAP',
    'DECOMPOSER_TRAP',
    'BOSS_INCOMPLETE',
    'CONTEXT_NEUTRAL_TRAP',
    'SUBJECT_TRAP',
    'INTERPRET_IN_ANALYSE',
    'NUMBERS_IN_CONCLUSION',
  ];
  for (const code of expectedTrapCodes) {
    const clip = resolveCaptainReactionClip({ outcome: 'trap', trapCode: code });
    assert.equal(clip.category, 'trap_specific');
    assert.equal(clip.trapCode, code);
  }

  // 4. Completion differentiates high accuracy (>= 0.75) vs retry (< 0.75)
  assert.equal(
    resolveCaptainReactionClip({ outcome: 'complete', accuracy: 0.9 }).id,
    'complete_win',
  );
  assert.equal(
    resolveCaptainReactionClip({ outcome: 'complete', accuracy: 0.5 }).id,
    'complete_retry',
  );
});
