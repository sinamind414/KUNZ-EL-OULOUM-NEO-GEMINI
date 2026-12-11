// src/lib/revisionAlertSound.ts
// Pure preference model, curated sound catalog, and Web Audio synthesizer for
// customizable revision-session completion alert tones (100% offline, zero MP3 deps).

export type RevisionAlertSoundId =
  | 'zen_bell'
  | 'bac_chime'
  | 'crystal_drop'
  | 'calm_marimba'
  | 'study_pulse'
  | 'silent';

export interface AlertToneNote {
  /** Frequency in Hz. */
  freqHz: number;
  /** Start offset in seconds relative to trigger time. */
  startSec: number;
  /** Total duration in seconds. */
  durationSec: number;
  /** Oscillator waveform shape. */
  waveform: OscillatorType;
  /** Relative gain multiplier (0..1), scaled by user volume. */
  gain: number;
  /** Optional smooth attack time in seconds (defaults to 0.015s). */
  attackSec?: number;
}

export interface RevisionAlertSoundDefinition {
  id: RevisionAlertSoundId;
  nameAr: string;
  subtitleAr: string;
  tagAr: string;
  durationLabelAr: string;
  isSilent?: boolean;
  notes: readonly AlertToneNote[];
}

export interface RevisionAlertSoundPreference {
  soundId: RevisionAlertSoundId;
  /** Normalized volume between 0.15 and 1.0 (default 0.7). */
  volume: number;
}

export const REVISION_ALERT_SOUND_STORAGE_KEY = 'kunz_revision_alert_sound_v1';

export const DEFAULT_REVISION_ALERT_SOUND_PREFERENCE: RevisionAlertSoundPreference = {
  soundId: 'zen_bell',
  volume: 0.7,
};

export const ALERT_VOLUME_PRESETS: ReadonlyArray<{
  value: number;
  labelAr: string;
  percentLabel: string;
}> = [
  { value: 0.35, labelAr: 'هادئ', percentLabel: '35%' },
  { value: 0.7, labelAr: 'متوسط', percentLabel: '70%' },
  { value: 1.0, labelAr: 'مرتفع', percentLabel: '100%' },
];

export const REVISION_ALERT_SOUNDS: readonly RevisionAlertSoundDefinition[] = [
  {
    id: 'zen_bell',
    nameAr: 'جرس التأمل الهادئ',
    subtitleAr: 'رنين دافئ وهادئ يريح العين والأذن بعد المراجعة',
    tagAr: 'موصى به',
    durationLabelAr: '1.3 ثا',
    notes: [
      { freqHz: 523.25, startSec: 0, durationSec: 1.25, waveform: 'sine', gain: 0.42, attackSec: 0.02 },
      { freqHz: 1046.5, startSec: 0, durationSec: 0.85, waveform: 'sine', gain: 0.16, attackSec: 0.02 },
      { freqHz: 783.99, startSec: 0.16, durationSec: 1.05, waveform: 'triangle', gain: 0.14, attackSec: 0.03 },
    ],
  },
  {
    id: 'bac_chime',
    nameAr: 'نغمة النجاح (البكالوريا)',
    subtitleAr: 'تدرّج موسيقي صاعد ومبهج للاحتفال بإنهاء الجلسة',
    tagAr: 'تحفيزي',
    durationLabelAr: '1.1 ثا',
    notes: [
      { freqHz: 523.25, startSec: 0, durationSec: 0.24, waveform: 'triangle', gain: 0.32, attackSec: 0.012 },
      { freqHz: 659.25, startSec: 0.12, durationSec: 0.26, waveform: 'triangle', gain: 0.34, attackSec: 0.012 },
      { freqHz: 783.99, startSec: 0.24, durationSec: 0.28, waveform: 'triangle', gain: 0.36, attackSec: 0.012 },
      { freqHz: 1046.5, startSec: 0.38, durationSec: 0.68, waveform: 'sine', gain: 0.4, attackSec: 0.015 },
    ],
  },
  {
    id: 'crystal_drop',
    nameAr: 'قطرة الكريستال',
    subtitleAr: 'نغمتان زجاجيتان نقيتان واضحتان ومختصرتان',
    tagAr: 'نقي',
    durationLabelAr: '0.9 ثا',
    notes: [
      { freqHz: 1318.51, startSec: 0, durationSec: 0.42, waveform: 'sine', gain: 0.3, attackSec: 0.008 },
      { freqHz: 1975.53, startSec: 0.18, durationSec: 0.66, waveform: 'sine', gain: 0.28, attackSec: 0.008 },
    ],
  },
  {
    id: 'calm_marimba',
    nameAr: 'ماريمبا هادئة',
    subtitleAr: 'إيقاع خشبي ناعم مثالي للمراجعة الليلية',
    tagAr: 'ليلي',
    durationLabelAr: '0.85 ثا',
    notes: [
      { freqHz: 587.33, startSec: 0, durationSec: 0.22, waveform: 'triangle', gain: 0.34, attackSec: 0.006 },
      { freqHz: 739.99, startSec: 0.14, durationSec: 0.24, waveform: 'triangle', gain: 0.34, attackSec: 0.006 },
      { freqHz: 880.0, startSec: 0.28, durationSec: 0.5, waveform: 'sine', gain: 0.36, attackSec: 0.008 },
    ],
  },
  {
    id: 'study_pulse',
    nameAr: 'نبض التركيز الحديث',
    subtitleAr: 'تنبيه رقمي مزدوج قصير وعملي مثل مؤقتات بومودورو',
    tagAr: 'عملي',
    durationLabelAr: '0.65 ثا',
    notes: [
      { freqHz: 880.0, startSec: 0, durationSec: 0.16, waveform: 'sine', gain: 0.32, attackSec: 0.008 },
      { freqHz: 1318.51, startSec: 0.2, durationSec: 0.38, waveform: 'sine', gain: 0.34, attackSec: 0.008 },
    ],
  },
  {
    id: 'silent',
    nameAr: 'صامت (بدون صوت)',
    subtitleAr: 'إيقاف التنبيه الصوتي عند إنهاء الجلسات والاكتفاء بالتنبيه البصري',
    tagAr: 'مكتوم',
    durationLabelAr: '0 ثا',
    isSilent: true,
    notes: [],
  },
];

export const REVISION_ALERT_SOUND_MAP: Record<
  RevisionAlertSoundId,
  RevisionAlertSoundDefinition
> = REVISION_ALERT_SOUNDS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<RevisionAlertSoundId, RevisionAlertSoundDefinition>,
);

export function isValidRevisionAlertSoundId(
  value: unknown,
): value is RevisionAlertSoundId {
  return (
    typeof value === 'string' &&
    Object.prototype.hasOwnProperty.call(REVISION_ALERT_SOUND_MAP, value)
  );
}

export function clampAlertVolume(raw: unknown): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return DEFAULT_REVISION_ALERT_SOUND_PREFERENCE.volume;
  }
  const clamped = Math.min(1, Math.max(0.15, raw));
  return Math.round(clamped * 100) / 100;
}

export function normalizeRevisionAlertSoundPreference(
  raw: unknown,
): RevisionAlertSoundPreference {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_REVISION_ALERT_SOUND_PREFERENCE };
  }
  const candidate = raw as Partial<RevisionAlertSoundPreference>;
  return {
    soundId: isValidRevisionAlertSoundId(candidate.soundId)
      ? candidate.soundId
      : DEFAULT_REVISION_ALERT_SOUND_PREFERENCE.soundId,
    volume: clampAlertVolume(candidate.volume),
  };
}

export function getRevisionAlertSoundById(
  soundId: RevisionAlertSoundId,
): RevisionAlertSoundDefinition {
  return (
    REVISION_ALERT_SOUND_MAP[soundId] ??
    REVISION_ALERT_SOUND_MAP[DEFAULT_REVISION_ALERT_SOUND_PREFERENCE.soundId]
  );
}

export function formatAlertVolumePercentAr(volume: number): string {
  return `${Math.round(clampAlertVolume(volume) * 100)}%`;
}

export function loadRevisionAlertSoundPreference(): RevisionAlertSoundPreference {
  // Built-in default alert sound — no manual user configuration needed.
  return { ...DEFAULT_REVISION_ALERT_SOUND_PREFERENCE };
}

export function saveRevisionAlertSoundPreference(
  pref: RevisionAlertSoundPreference,
): RevisionAlertSoundPreference {
  return normalizeRevisionAlertSoundPreference(pref);
}

// ============================================================================
// Web Audio API Synthesizer (lazy shared AudioContext, zero external assets)
// ============================================================================

let sharedAudioCtx: AudioContext | null = null;

function getOrCreateAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtxCtor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtxCtor) return null;
  try {
    if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
      sharedAudioCtx = new AudioCtxCtor();
    }
    if (sharedAudioCtx.state === 'suspended') {
      void sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

export interface PlayAlertSoundResult {
  played: boolean;
  soundId: RevisionAlertSoundId;
  volume: number;
  reason?: 'silent' | 'unsupported' | 'ok';
}

declare global {
  interface Window {
    __kunzLastAlertSound?: {
      soundId: RevisionAlertSoundId;
      volume: number;
      played: boolean;
      context?: string;
      playedAtMs: number;
    };
  }
}

/**
 * Plays the built-in default (or explicitly requested) revision completion alert tone
 * via Web Audio API. Safe to call from any revision session completion handler.
 */
export function playRevisionAlertSound(options?: {
  soundId?: RevisionAlertSoundId;
  volume?: number;
  context?: string;
}): PlayAlertSoundResult {
  const defaults = DEFAULT_REVISION_ALERT_SOUND_PREFERENCE;
  const soundId =
    options?.soundId && isValidRevisionAlertSoundId(options.soundId)
      ? options.soundId
      : defaults.soundId;
  const volume =
    typeof options?.volume === 'number'
      ? clampAlertVolume(options.volume)
      : defaults.volume;

  const def = getRevisionAlertSoundById(soundId);

  const recordDebugTrace = (played: boolean) => {
    if (typeof window !== 'undefined') {
      window.__kunzLastAlertSound = {
        soundId: def.id,
        volume,
        played,
        context: options?.context,
        playedAtMs: Date.now(),
      };
    }
  };

  if (def.isSilent || def.notes.length === 0) {
    recordDebugTrace(false);
    return { played: false, soundId: def.id, volume, reason: 'silent' };
  }

  const ctx = getOrCreateAudioContext();
  if (!ctx) {
    recordDebugTrace(false);
    return { played: false, soundId: def.id, volume, reason: 'unsupported' };
  }

  try {
    const now = ctx.currentTime + 0.015;
    for (const note of def.notes) {
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();

      osc.type = note.waveform;
      osc.frequency.setValueAtTime(note.freqHz, now + note.startSec);

      const peakGain = Math.max(0.001, Math.min(0.6, note.gain * volume));
      const attack = Math.min(note.attackSec ?? 0.015, note.durationSec * 0.4);
      const startTime = now + note.startSec;
      const endTime = startTime + note.durationSec;

      gainNode.gain.setValueAtTime(0.0001, startTime);
      gainNode.gain.linearRampToValueAtTime(peakGain, startTime + attack);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, endTime);

      osc.connect(gainNode);
      gainNode.connect(ctx.destination);

      osc.start(startTime);
      osc.stop(endTime + 0.02);
    }

    recordDebugTrace(true);
    return { played: true, soundId: def.id, volume, reason: 'ok' };
  } catch {
    recordDebugTrace(false);
    return { played: false, soundId: def.id, volume, reason: 'unsupported' };
  }
}
