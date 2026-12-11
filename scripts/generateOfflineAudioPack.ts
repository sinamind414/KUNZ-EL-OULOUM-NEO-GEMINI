// scripts/generateOfflineAudioPack.ts
// Generates the COMPLETE embedded 100% offline compressed MP3 audio pack (730 clips)
// covering every static voice-over & automatic Captain bubble reaction in Kunz El Ouloum SVT BAC:
//   - 1   Capitaine Welcome message
//   - 23  Methodology exercises
//   - 74  Résumés d'or du Capitaine
//   - 36  Key QCMs (24 Silver/ONEC + 12 Morafik/Geology)
//   - 23  Silver Series & Morafik Solved BAC Cases
//   - 18  Morafik Mock BAC Subject Exercises (6 subjects × 3 exercises)
//   - 531 Official Cahier BAC QCM explanations
//   - 24  Automatic Captain bubble reaction clips (6 bravo + 6 trap + 10 trapCode + 2 completion)
// Uses 24 kbps mono MP3 compression for ultra-compact offline size while preserving
// any already-generated priority MP3 clips on disk.

import { execFile } from 'node:child_process';
import { mkdir, rename, stat, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import { CAHIER_METHODOLOGIE, CAHIER_QCM } from '../src/lib/cahierCorpus';
import { GOLD_SUMMARY_CATALOG } from '../src/lib/goldSummariesBridge';
import {
  MORAFIK_BONUS_QUIZ,
  SILVER_BAC_CASES,
  SILVER_BONUS_QUIZ,
} from '../src/data/silverSeriesEnrichment';
import { MORAFIK_MOCK_SUBJECTS } from '../src/data/morafikBacSubjects';
import { CAPTAIN_REACTION_CLIPS } from '../src/data/captainVoiceReactions';
import {
  CAPITAINE_WELCOME_TEXT,
  buildGoldSummarySpeechText,
  buildMorafikExerciseSpeechText,
  normalizeTtsText,
  ttsTextHash,
} from '../src/lib/ttsKey';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const OUT_AUDIO_DIR = path.join(ROOT_DIR, 'public', 'audio', 'capitaine');
const OUT_MANIFEST_FILE = path.join(ROOT_DIR, 'src', 'data', 'offlineTtsManifest.ts');
const rawConcurrency = Number(process.env.TTS_CONCURRENCY ?? 14);
if (!Number.isInteger(rawConcurrency) || rawConcurrency < 1 || rawConcurrency > 32) {
  throw new Error(
    `Invalid TTS_CONCURRENCY="${process.env.TTS_CONCURRENCY}": must be an integer between 1 and 32.`,
  );
}
const CONCURRENCY = rawConcurrency;

const rawBitrate = (process.env.TTS_BITRATE || '24k').trim().toLowerCase();
const bitrateMatch = /^(\d{2,3})k$/.exec(rawBitrate);
if (!bitrateMatch) {
  throw new Error(`Invalid TTS_BITRATE="${process.env.TTS_BITRATE}": expected format like "24k" or "32k".`);
}
const MP3_BITRATE = rawBitrate;
const MP3_BITRATE_KBPS = Number(bitrateMatch[1]);

type PackCategory =
  | 'welcome'
  | 'methodo'
  | 'gold'
  | 'qcm'
  | 'cases'
  | 'morafik'
  | 'cahierQcm'
  | 'reactions';

interface PackItem {
  slug: string;
  category: PackCategory;
  text: string;
  hash: string;
}

function safeSlug(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function collectAllItems(): PackItem[] {
  const items: PackItem[] = [];

  // 1. Accueil du Capitaine (1)
  items.push({
    slug: 'welcome_capitaine',
    category: 'welcome',
    text: CAPITAINE_WELCOME_TEXT,
    hash: ttsTextHash(CAPITAINE_WELCOME_TEXT),
  });

  // 2. Exercices de méthodologie (23)
  for (const ex of CAHIER_METHODOLOGIE) {
    items.push({
      slug: `methodo_${String(ex.index).padStart(2, '0')}`,
      category: 'methodo',
      text: ex.reponse,
      hash: ttsTextHash(ex.reponse),
    });
  }

  // 3. Résumés d'or du Capitaine (74)
  for (const entry of GOLD_SUMMARY_CATALOG) {
    const speech = buildGoldSummarySpeechText(entry);
    items.push({
      slug: `gold_${safeSlug(entry.lessonId)}`,
      category: 'gold',
      text: speech,
      hash: ttsTextHash(speech),
    });
  }

  // 4. QCM clés (36 = 24 Silver/ONEC + 12 Morafik/Geology)
  for (const q of [...SILVER_BONUS_QUIZ, ...MORAFIK_BONUS_QUIZ]) {
    items.push({
      slug: `qcm_${safeSlug(q.id)}`,
      category: 'qcm',
      text: q.explanationAr,
      hash: ttsTextHash(q.explanationAr),
    });
  }

  // 5. Cas BAC corrigés Série d'argent & Morafik (23)
  for (const cs of SILVER_BAC_CASES) {
    items.push({
      slug: `case_${safeSlug(cs.id)}`,
      category: 'cases',
      text: cs.modelAnswerAr,
      hash: ttsTextHash(cs.modelAnswerAr),
    });
  }

  // 6. Exercices des 6 sujets BAC complets Morafik (18)
  for (const subj of MORAFIK_MOCK_SUBJECTS) {
    for (const ex of subj.exercises) {
      const speech = buildMorafikExerciseSpeechText(ex);
      items.push({
        slug: `morafik_${safeSlug(subj.id)}_e${ex.exerciseNumber}`,
        category: 'morafik',
        text: speech,
        hash: ttsTextHash(speech),
      });
    }
  }

  // 7. QCM officiels du Cahier (531)
  for (const q of CAHIER_QCM) {
    items.push({
      slug: `cahier_qcm_${String(q.id).padStart(4, '0')}`,
      category: 'cahierQcm',
      text: q.explication,
      hash: ttsTextHash(q.explication),
    });
  }

  // 8. Réactions vocales automatiques du Capitaine selon les bulles (24)
  for (const clip of CAPTAIN_REACTION_CLIPS) {
    items.push({
      slug: clip.slug,
      category: 'reactions',
      text: clip.textAr,
      hash: ttsTextHash(clip.textAr),
    });
  }

  return items;
}

function sanitizeForNeuralSsml(raw: string): string {
  return normalizeTtsText(raw)
    .replace(/&/g, ' و ')
    .replace(/</g, ' أقل من ')
    .replace(/>/g, ' أكبر من ')
    .replace(/["']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

class WorkerTtsSession {
  private tts: MsEdgeTTS | null = null;
  private uses = 0;

  private async ensureReady(): Promise<MsEdgeTTS> {
    if (this.tts && this.uses < 25) {
      return this.tts;
    }
    this.close();
    const fresh = new MsEdgeTTS();
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        try {
          fresh.close();
        } catch {
          // Ignore
        }
        reject(new Error('Edge TTS handshake timed out'));
      }, 15000);

      fresh
        .setMetadata(
          'ar-DZ-IsmaelNeural',
          OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3,
        )
        .then(() => {
          clearTimeout(timer);
          resolve();
        })
        .catch((err: unknown) => {
          clearTimeout(timer);
          reject(err instanceof Error ? err : new Error(String(err)));
        });
    });
    this.tts = fresh;
    this.uses = 0;
    return fresh;
  }

  async synthesize(rawText: string, maxAttempts = 4): Promise<Buffer> {
    const safeText = sanitizeForNeuralSsml(rawText);
    if (!safeText) throw new Error('Empty SSML text');

    let lastError: Error | null = null;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const tts = await this.ensureReady();
        const buf = await new Promise<Buffer>((resolve, reject) => {
          let settled = false;
          const done = (err: Error | null, out?: Buffer) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            if (err) reject(err);
            else resolve(out!);
          };

          const timer = setTimeout(() => {
            done(new Error('Edge TTS stream timed out'));
          }, 45000);

          const { audioStream } = tts.toStream(safeText, {
            rate: '+6%',
            pitch: '+3Hz',
          });
          const chunks: Buffer[] = [];
          audioStream.on('data', (chunk: Buffer) => {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
          });
          audioStream.on('end', () => done(null, Buffer.concat(chunks)));
          audioStream.on('error', (err: Error) => done(err));
        });

        if (buf.length < 1000) {
          throw new Error(`Synthesized MP3 too small (${buf.length} bytes)`);
        }
        this.uses++;
        return buf;
      } catch (err) {
        lastError = err instanceof Error ? err : new Error(String(err));
        this.close();
        if (attempt < maxAttempts) {
          await new Promise((r) => setTimeout(r, 500 * attempt));
        }
      }
    }
    throw lastError ?? new Error('Unknown synthesis error');
  }

  close() {
    if (this.tts) {
      try {
        this.tts.close();
      } catch {
        // Ignore
      }
      this.tts = null;
      this.uses = 0;
    }
  }
}

async function transcodeMp3Bitrate(
  srcMp3: Buffer,
  outFile: string,
  bitrate: string,
): Promise<void> {
  const tmpFile = `${outFile}.${process.pid}.tmp`;
  try {
    await new Promise<void>((resolve, reject) => {
      const child = execFile(
        'ffmpeg',
        [
          '-hide_banner',
          '-loglevel',
          'error',
          '-y',
          '-f',
          'mp3',
          '-i',
          'pipe:0',
          '-ac',
          '1',
          '-ar',
          '22050',
          '-c:a',
          'libmp3lame',
          '-b:a',
          bitrate,
          tmpFile,
        ],
        { timeout: 30_000 },
        (err) => {
          if (err) reject(err);
          else resolve();
        },
      );
      if (!child.stdin) {
        reject(new Error('ffmpeg stdin unavailable'));
        return;
      }
      child.stdin.on('error', () => {
        // Handled by execFile callback
      });
      child.stdin.end(srcMp3);
    });
    await rename(tmpFile, outFile);
  } catch (err) {
    await unlink(tmpFile).catch(() => {});
    throw err;
  }
}

async function fileReady(filePath: string): Promise<number> {
  try {
    const info = await stat(filePath);
    return info.size >= 1500 ? info.size : 0;
  } catch {
    return 0;
  }
}

async function main() {
  await mkdir(OUT_AUDIO_DIR, { recursive: true });
  const batchIdx = process.argv.indexOf('--batch');
  const batchLimit =
    batchIdx !== -1 && process.argv[batchIdx + 1]
      ? Math.max(1, Number(process.argv[batchIdx + 1]))
      : Infinity;

  const items = collectAllItems();
  const missingItems: PackItem[] = [];
  const manifestEntries: Array<{
    hash: string;
    url: string;
    bytes: number;
    category: PackCategory;
  }> = [];

  for (const item of items) {
    const fileName = `${item.slug}.mp3`;
    const outPath = path.join(OUT_AUDIO_DIR, fileName);
    const existingBytes = await fileReady(outPath);
    if (existingBytes > 0) {
      manifestEntries.push({
        hash: item.hash,
        url: `/audio/capitaine/${fileName}`,
        bytes: existingBytes,
        category: item.category,
      });
    } else {
      missingItems.push(item);
    }
  }

  const reused = manifestEntries.length;
  const toProcess = missingItems.slice(0, batchLimit);
  console.log(
    `[offline-audio] Existing: ${reused}/${items.length} · Generating batch: ${toProcess.length} (concurrency=${CONCURRENCY}, bitrate=${MP3_BITRATE})`,
  );

  let nextIdx = 0;
  let generated = 0;
  let failed = 0;

  async function worker() {
    const session = new WorkerTtsSession();
    try {
      while (true) {
        const idx = nextIdx++;
        if (idx >= toProcess.length) return;
        const item = toProcess[idx];
        const fileName = `${item.slug}.mp3`;
        const outPath = path.join(OUT_AUDIO_DIR, fileName);

        try {
          const mp3Buf = await session.synthesize(item.text);
          await transcodeMp3Bitrate(mp3Buf, outPath, MP3_BITRATE);
          const finalSize = await fileReady(outPath);
          if (finalSize === 0) {
            throw new Error('Generated MP3 file is empty');
          }
          generated++;
          manifestEntries.push({
            hash: item.hash,
            url: `/audio/capitaine/${fileName}`,
            bytes: finalSize,
            category: item.category,
          });
        } catch (err) {
          failed++;
          console.error(
            `[offline-audio] FAILED ${item.slug}:`,
            err instanceof Error ? err.message : err,
          );
        }
      }
    } finally {
      session.close();
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

  manifestEntries.sort((a, b) => a.url.localeCompare(b.url));

  const seenSlugs = new Set<string>();
  const hashToUrl: Record<string, string> = {};
  let totalBytes = 0;
  const counts: Record<PackCategory, number> = {
    welcome: 0,
    methodo: 0,
    gold: 0,
    qcm: 0,
    cases: 0,
    morafik: 0,
    cahierQcm: 0,
    reactions: 0,
  };

  for (const e of manifestEntries) {
    if (seenSlugs.has(e.url)) {
      throw new Error(`[offline-audio] Duplicate audio file URL detected: ${e.url}`);
    }
    if (hashToUrl[e.hash] && hashToUrl[e.hash] !== e.url) {
      throw new Error(
        `[offline-audio] Hash collision detected for ${e.hash}: ${hashToUrl[e.hash]} vs ${e.url}`,
      );
    }
    seenSlugs.add(e.url);
    hashToUrl[e.hash] = e.url;
    totalBytes += e.bytes;
    counts[e.category]++;
  }

  const tsContent = `// AUTO-GENERATED by scripts/generateOfflineAudioPack.ts — DO NOT EDIT MANUALLY.
// Synchronized embedded offline compressed MP3 voice-over pack (${Object.keys(hashToUrl).length}/${items.length} static app audio clips on disk).

export const OFFLINE_TTS_PACK_STATS = {
  voiceId: 'pirate_cool',
  format: 'audio/mpeg',
  bitrateKbps: ${MP3_BITRATE_KBPS},
  totalClips: ${Object.keys(hashToUrl).length},
  totalCatalogTexts: ${items.length},
  totalBytes: ${totalBytes},
  categories: {
    welcome: ${counts.welcome},
    methodo: ${counts.methodo},
    gold: ${counts.gold},
    qcm: ${counts.qcm},
    cases: ${counts.cases},
    morafik: ${counts.morafik},
    cahierQcm: ${counts.cahierQcm},
    reactions: ${counts.reactions},
  },
} as const;

export const OFFLINE_TTS_BY_HASH: Record<string, string> = ${JSON.stringify(hashToUrl, null, 2)};
`;

  const tmpManifest = `${OUT_MANIFEST_FILE}.${process.pid}.tmp`;
  await writeFile(tmpManifest, tsContent, 'utf8');
  await rename(tmpManifest, OUT_MANIFEST_FILE);

  const mb = (totalBytes / (1024 * 1024)).toFixed(2);
  const remaining = items.length - Object.keys(hashToUrl).length;
  console.log(
    `[offline-audio] Batch done! +${generated} new (${failed} failed) · Total ready: ${Object.keys(hashToUrl).length}/${items.length} (${remaining} remaining) · Size: ${mb} MB`,
  );
  if (failed > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error('[offline-audio] Fatal error:', err);
  process.exit(1);
});
