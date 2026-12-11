// src/lib/victoryEffects.ts
// Self-contained short Victory Sound Effects Library (Web Audio API — zero external MP3 dependencies)
// for QCM Combos (x1 soft sparkle, x3 triad, x5 fanfare, x7+ legend), Full Sprint Completion,
// Perfect Sprint Triumph, BAC Rank Up, Mystery Chest open, and Drill victory.

export type VictorySoundKind =
  | 'correct_soft'
  | 'combo3'
  | 'combo5'
  | 'combo_legend'
  | 'sprint_complete'
  | 'sprint_perfect'
  | 'drill_win'
  | 'rank_up'
  | 'chest_open';

export type VictorySoundCategory = 'combo' | 'sprint' | 'milestone';

export interface VictorySoundNote {
  freq: number;
  delay: number;
  dur: number;
  wave?: OscillatorType;
  gain?: number;
  /** Optional harmonic overtone frequency ratio (e.g. 2 = octave shimmer) */
  harmonicRatio?: number;
}

export interface VictorySoundDefinition {
  id: VictorySoundKind;
  nameAr: string;
  subtitleAr: string;
  category: VictorySoundCategory;
  durationMs: number;
  notes: readonly VictorySoundNote[];
}

export const VICTORY_SOUND_LIBRARY: readonly VictorySoundDefinition[] = [
  {
    id: 'correct_soft',
    nameAr: 'ومضة إجابة صحيحة',
    subtitleAr: 'نغمة خفيفة سريعة لتأكيد الإجابة الصحيحة وبناء الإيقاع',
    category: 'combo',
    durationMs: 170,
    notes: [
      { freq: 587.33, delay: 0, dur: 0.08, wave: 'sine', gain: 0.085 }, // D5
      { freq: 880.0, delay: 0.055, dur: 0.11, wave: 'triangle', gain: 0.08 }, // A5
    ],
  },
  {
    id: 'combo3',
    nameAr: 'كومبو ×3 مشتعل',
    subtitleAr: 'ثلاثية نغمات صاعدة عند 3 إجابات صحيحة متتالية في QCM',
    category: 'combo',
    durationMs: 360,
    notes: [
      { freq: 523.25, delay: 0, dur: 0.1, wave: 'triangle', gain: 0.1 }, // C5
      { freq: 659.25, delay: 0.075, dur: 0.11, wave: 'triangle', gain: 0.11 }, // E5
      { freq: 783.99, delay: 0.15, dur: 0.2, wave: 'triangle', gain: 0.12, harmonicRatio: 2 }, // G5
    ],
  },
  {
    id: 'combo5',
    nameAr: 'كومبو ×5 أسطوري',
    subtitleAr: 'فانفار حماسية بأربع نغمات وتوافق أوكتاف عند 5 إجابات متتالية',
    category: 'combo',
    durationMs: 520,
    notes: [
      { freq: 523.25, delay: 0, dur: 0.085, wave: 'triangle', gain: 0.1 }, // C5
      { freq: 659.25, delay: 0.07, dur: 0.09, wave: 'triangle', gain: 0.11 }, // E5
      { freq: 783.99, delay: 0.14, dur: 0.11, wave: 'triangle', gain: 0.12 }, // G5
      { freq: 1046.5, delay: 0.22, dur: 0.28, wave: 'triangle', gain: 0.13, harmonicRatio: 1.5 }, // C6 + G6 shimmer
    ],
  },
  {
    id: 'combo_legend',
    nameAr: 'سلسلة نارية ×7+',
    subtitleAr: 'نغمة انتصار متصاعدة عند الوصول إلى سلسلة 7 إجابات متتالية أو أكثر',
    category: 'combo',
    durationMs: 640,
    notes: [
      { freq: 523.25, delay: 0, dur: 0.08, wave: 'triangle', gain: 0.1 }, // C5
      { freq: 659.25, delay: 0.065, dur: 0.08, wave: 'triangle', gain: 0.11 }, // E5
      { freq: 783.99, delay: 0.13, dur: 0.09, wave: 'triangle', gain: 0.11 }, // G5
      { freq: 987.77, delay: 0.195, dur: 0.1, wave: 'triangle', gain: 0.12 }, // B5
      { freq: 1046.5, delay: 0.27, dur: 0.14, wave: 'triangle', gain: 0.13 }, // C6
      { freq: 1318.51, delay: 0.36, dur: 0.26, wave: 'sine', gain: 0.13, harmonicRatio: 2 }, // E6
    ],
  },
  {
    id: 'sprint_complete',
    nameAr: 'إتمام سبرنت كامل',
    subtitleAr: 'مقطوعة تتويج قصيرة عند إنهاء سبرنت QCM أو سبرنت الوحدات المكتملة',
    category: 'sprint',
    durationMs: 620,
    notes: [
      { freq: 440.0, delay: 0, dur: 0.09, wave: 'triangle', gain: 0.1 }, // A4
      { freq: 554.37, delay: 0.085, dur: 0.09, wave: 'triangle', gain: 0.11 }, // C#5
      { freq: 659.25, delay: 0.17, dur: 0.11, wave: 'triangle', gain: 0.12 }, // E5
      { freq: 880.0, delay: 0.27, dur: 0.32, wave: 'triangle', gain: 0.13, harmonicRatio: 1.5 }, // A5
    ],
  },
  {
    id: 'sprint_perfect',
    nameAr: 'تتويج سبرنت ممتاز (90%+)',
    subtitleAr: 'فانفار التميّز الكامل عند تحقيق 90% فأكثر في سبرنت كامل',
    category: 'sprint',
    durationMs: 760,
    notes: [
      { freq: 523.25, delay: 0, dur: 0.085, wave: 'triangle', gain: 0.11 }, // C5
      { freq: 659.25, delay: 0.075, dur: 0.085, wave: 'triangle', gain: 0.11 }, // E5
      { freq: 783.99, delay: 0.15, dur: 0.095, wave: 'triangle', gain: 0.12 }, // G5
      { freq: 1046.5, delay: 0.23, dur: 0.14, wave: 'triangle', gain: 0.13 }, // C6
      { freq: 783.99, delay: 0.35, dur: 0.09, wave: 'sine', gain: 0.1 }, // G5 pickup
      { freq: 1046.5, delay: 0.44, dur: 0.3, wave: 'triangle', gain: 0.14, harmonicRatio: 1.5 }, // C6 grand resolve
    ],
  },
  {
    id: 'drill_win',
    nameAr: 'نجاح التمرين التطبيقي',
    subtitleAr: 'نغمة دافئة عند إنهاء تمرين منهجي أو تحدي اليوم',
    category: 'milestone',
    durationMs: 400,
    notes: [
      { freq: 440.0, delay: 0, dur: 0.1, wave: 'sine', gain: 0.1 },
      { freq: 554.37, delay: 0.09, dur: 0.12, wave: 'sine', gain: 0.11 },
      { freq: 659.25, delay: 0.18, dur: 0.21, wave: 'triangle', gain: 0.11 },
    ],
  },
  {
    id: 'rank_up',
    nameAr: 'ترقية رتبة البكالوريا',
    subtitleAr: 'إعلان صوتي احتفالي عند الانتقال لرتبة جديدة في المسار',
    category: 'milestone',
    durationMs: 600,
    notes: [
      { freq: 523.25, delay: 0, dur: 0.1, wave: 'triangle', gain: 0.11 },
      { freq: 659.25, delay: 0.09, dur: 0.1, wave: 'triangle', gain: 0.11 },
      { freq: 783.99, delay: 0.18, dur: 0.12, wave: 'triangle', gain: 0.12 },
      { freq: 1046.5, delay: 0.28, dur: 0.3, wave: 'triangle', gain: 0.13, harmonicRatio: 1.5 },
    ],
  },
  {
    id: 'chest_open',
    nameAr: 'فتح صندوق الجمعة الغامض',
    subtitleAr: 'تدرّج سحري قصير عند فتح مكافأة نهاية الأسبوع',
    category: 'milestone',
    durationMs: 700,
    notes: [
      { freq: 392.0, delay: 0, dur: 0.1, wave: 'triangle', gain: 0.1 },
      { freq: 523.25, delay: 0.09, dur: 0.11, wave: 'triangle', gain: 0.11 },
      { freq: 659.25, delay: 0.18, dur: 0.12, wave: 'triangle', gain: 0.11 },
      { freq: 783.99, delay: 0.27, dur: 0.14, wave: 'triangle', gain: 0.12 },
      { freq: 1046.5, delay: 0.38, dur: 0.3, wave: 'triangle', gain: 0.13, harmonicRatio: 2 },
    ],
  },
];

const SOUND_MAP: Record<VictorySoundKind, VictorySoundDefinition> = VICTORY_SOUND_LIBRARY.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<VictorySoundKind, VictorySoundDefinition>,
);

export function getVictorySoundById(kind: VictorySoundKind): VictorySoundDefinition {
  return SOUND_MAP[kind] ?? SOUND_MAP.combo3;
}

/**
 * Pure QCM Combo -> Victory Sound selector:
 * - combo <= 0 -> null
 * - combo 1..2 -> 'correct_soft'
 * - combo 3 -> 'combo3'
 * - combo 4 -> 'correct_soft'
 * - combo 5 -> 'combo5'
 * - combo >= 7 (at 7, 10, 15, ...) -> 'combo_legend'
 */
export function resolveQcmComboSound(comboCount: number): VictorySoundKind | null {
  if (!Number.isFinite(comboCount) || comboCount <= 0) return null;
  if (comboCount === 7 || (comboCount >= 10 && comboCount % 5 === 0)) {
    return 'combo_legend';
  }
  if (comboCount === 5) return 'combo5';
  if (comboCount === 3) return 'combo3';
  return 'correct_soft';
}

/**
 * Pure Full Sprint Completion -> Victory Sound selector:
 * - >= 90% -> 'sprint_perfect'
 * - >= 60% -> 'sprint_complete'
 * - < 60%  -> 'drill_win' (encouraging wrap-up)
 */
export function resolveSprintVictorySound(
  correct: number,
  total: number,
): VictorySoundKind | null {
  if (!Number.isFinite(total) || total <= 0) return null;
  const ratio = Math.max(0, Math.min(1, correct / total));
  if (ratio >= 0.9) return 'sprint_perfect';
  if (ratio >= 0.6) return 'sprint_complete';
  return 'drill_win';
}

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    try {
      sharedAudioCtx = new Ctx();
    } catch {
      return null;
    }
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function scheduleVoice(
  ctx: AudioContext,
  freq: number,
  startAt: number,
  dur: number,
  wave: OscillatorType,
  peakGain: number,
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = wave;
  osc.frequency.setValueAtTime(freq, startAt);

  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.001, peakGain), startAt + 0.018);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + dur);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startAt);
  osc.stop(startAt + dur + 0.03);
}

/**
 * Plays a short, crisp celebratory sound effect via Web Audio API.
 * Returns true if scheduled, false if muted or unavailable in current runtime.
 */
export function playVictoryChime(
  kind: VictorySoundKind,
  enabled = true,
  volumeScale = 0.85,
): boolean {
  if (!enabled) return false;
  const def = getVictorySoundById(kind);
  const clampedScale = Math.max(0.15, Math.min(1.2, volumeScale));

  if (typeof window !== 'undefined') {
    (
      window as unknown as {
        __kunzLastVictorySfx?: { kind: VictorySoundKind; nameAr: string; ts: number };
      }
    ).__kunzLastVictorySfx = {
      kind,
      nameAr: def.nameAr,
      ts: Date.now(),
    };
  }

  const ctx = getAudioContext();
  if (!ctx) return false;

  const baseTime = ctx.currentTime + 0.01;
  let scheduled = false;

  for (const note of def.notes) {
    try {
      const startAt = baseTime + note.delay;
      const peakGain = (note.gain ?? 0.11) * clampedScale;
      scheduleVoice(ctx, note.freq, startAt, note.dur, note.wave ?? 'triangle', peakGain);

      if (note.harmonicRatio && note.harmonicRatio > 1) {
        scheduleVoice(
          ctx,
          note.freq * note.harmonicRatio,
          startAt + 0.01,
          note.dur * 0.9,
          'sine',
          peakGain * 0.34,
        );
      }
      scheduled = true;
    } catch {
      // Ignore audio scheduling errors in restricted contexts
    }
  }
  return scheduled;
}
