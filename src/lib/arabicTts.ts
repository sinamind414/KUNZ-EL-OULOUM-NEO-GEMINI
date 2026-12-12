// src/lib/arabicTts.ts
// Unified Offline-First Arabic Male Voice-Over TTS player for Kunz El Ouloum BAC SVT.
//
// Playback priority (Voice #1: pirate_cool) — VAGUE 3 (OFF-02) reordering:
//   1. Instant in-memory RAM cache (0 ms replay)
//   2. Persistent IndexedDB cache (previously generated clips stay offline
//      across reloads) — checked BEFORE any network call
//   3. Pre-generated & embedded MP3 audio pack (/audio/capitaine/*.mp3):
//      the local CacheStorage is inspected FIRST (no network), then a
//      short isolated fetch is attempted. Its timeout NEVER blocks the text,
//      the answer validation, nor the live TTS tier.
//   4. Server-side Gemini 3.8 male Arabic voice (/api/tts -> audio/wav,
//      auto-cached to IndexedDB)
//   5. Browser Web Speech API male Arabic voice fallback (if offline & uncached)
//
// HARD RULE (VAGUE 3 / OFF-02): an audio failure (missing clip, slow MP3,
// dead network) MUST NEVER block the lesson text display nor the answer
// validation. The audio pipeline always degrades silently to the next tier.

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_CAPITAINE_VOICE_ID,
  type CapitaineVoiceId,
} from '../data/capitaineVoices';
import { OFFLINE_TTS_BY_HASH } from '../data/offlineTtsManifest';
import {
  resolveCaptainReactionClip,
  type CaptainReactionInput,
} from '../data/captainVoiceReactions';
import { ttsTextHash } from './ttsKey';
import { readOfflineTtsClip, writeOfflineTtsClip } from './ttsOfflineDb';
import {
  INTERACTIVE_AUDIO_ASSET_TIMEOUT_MS,
  INTERACTIVE_TTS_TIMEOUT_MS,
} from './clickLatencyBudget';
import { resolveLicenseApiUrl } from './apkNetworkUtils';

/**
 * VAGUE 3b (APK WEBVIEW) — sentinel levé quand la synthèse vocale serveur ne
 * peut pas être sollicitée parce que l'appareil est hors ligne (ou parce que
 * l'URL `/api/tts` n'est pas résoluble). Il permet au `catch` de proposer un
 * message propre au lieu du message générique «Network Error».
 */
class TtsOfflineError extends Error {
  constructor() {
    super('TTS_OFFLINE');
    this.name = 'TtsOfflineError';
  }
}

export type ArabicTtsStatus = 'idle' | 'loading' | 'playing';

const AUTO_VOICE_STORAGE_KEY = 'kunz_captain_auto_voice_v1';
const autoVoiceListeners = new Set<(enabled: boolean) => void>();

export function isCaptainAutoVoiceEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(AUTO_VOICE_STORAGE_KEY);
    return raw === null ? true : raw === '1';
  } catch {
    return true;
  }
}

export function setCaptainAutoVoiceEnabled(enabled: boolean) {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(AUTO_VOICE_STORAGE_KEY, enabled ? '1' : '0');
    } catch {
      // Ignore storage errors
    }
  }
  if (!enabled) {
    stopGlobalArabicVoiceOver();
  }
  for (const listener of autoVoiceListeners) {
    listener(enabled);
  }
}

export function useCaptainAutoVoice() {
  const [enabled, setEnabled] = useState<boolean>(() => isCaptainAutoVoiceEnabled());

  useEffect(() => {
    const onChange = (next: boolean) => setEnabled(next);
    autoVoiceListeners.add(onChange);
    return () => {
      autoVoiceListeners.delete(onChange);
    };
  }, []);

  const toggleAutoVoice = useCallback(() => {
    const next = !isCaptainAutoVoiceEnabled();
    setCaptainAutoVoiceEnabled(next);
  }, []);

  return { enabled, setEnabled: setCaptainAutoVoiceEnabled, toggleAutoVoice };
}

const voiceListeners = new Set<(voiceId: CapitaineVoiceId) => void>();

export function getSelectedCapitaineVoiceId(): CapitaineVoiceId {
  return DEFAULT_CAPITAINE_VOICE_ID;
}

export function setSelectedCapitaineVoiceId(_voiceId: CapitaineVoiceId) {
  for (const listener of voiceListeners) {
    listener(DEFAULT_CAPITAINE_VOICE_ID);
  }
}

export function useCapitaineVoice() {
  return {
    voiceId: DEFAULT_CAPITAINE_VOICE_ID,
    setVoiceId: setSelectedCapitaineVoiceId,
  };
}

interface MemoryAudioEntry {
  bytes: ArrayBuffer;
  mimeType: string;
}

// Client-side RAM cache of decoded audio buffers keyed by `${voiceId}::${textHash}`
const audioMemoryCache = new Map<string, MemoryAudioEntry>();
const MAX_CLIENT_CACHE = 72;
const MAX_CLIENT_CACHE_BYTES = 16 * 1024 * 1024; // 16 MiB cap
const LIVE_TTS_TIMEOUT_MS = INTERACTIVE_TTS_TIMEOUT_MS;
let audioMemoryCacheBytes = 0;

let sharedAudioCtx: AudioContext | null = null;
let activeSourceNode: AudioBufferSourceNode | null = null;
let activeHtmlAudio: HTMLAudioElement | null = null;
let activeHtmlAudioUrl: string | null = null;
let activeAbortController: AbortController | null = null;
/**
 * VAGUE 3 (OFF-02): the embedded-MP3 fetch runs on its OWN controller so its
 * short timeout can never cancel the live `/api/tts` request. It is tracked
 * separately only so `stopGlobalArabicVoiceOver()` can cancel it when the
 * student navigates away.
 */
let activeAssetAbortController: AbortController | null = null;
let activeStopListener: (() => void) | null = null;
let playbackGeneration = 0;

function readFromRam(cacheKey: string): MemoryAudioEntry | undefined {
  const existing = audioMemoryCache.get(cacheKey);
  if (!existing) return undefined;
  // Promote to most-recently-used position
  audioMemoryCache.delete(cacheKey);
  audioMemoryCache.set(cacheKey, existing);
  return existing;
}

function rememberInRam(cacheKey: string, bytes: ArrayBuffer, mimeType: string) {
  const byteLength = bytes.byteLength;
  if (byteLength > MAX_CLIENT_CACHE_BYTES) return;

  const existing = audioMemoryCache.get(cacheKey);
  if (existing) {
    audioMemoryCacheBytes -= existing.bytes.byteLength;
    audioMemoryCache.delete(cacheKey);
  }

  while (
    audioMemoryCache.size >= MAX_CLIENT_CACHE ||
    (audioMemoryCacheBytes + byteLength > MAX_CLIENT_CACHE_BYTES && audioMemoryCache.size > 0)
  ) {
    const oldest = audioMemoryCache.keys().next().value;
    if (!oldest) break;
    const evicted = audioMemoryCache.get(oldest);
    if (evicted) {
      audioMemoryCacheBytes -= evicted.bytes.byteLength;
    }
    audioMemoryCache.delete(oldest);
  }

  audioMemoryCache.set(cacheKey, { bytes, mimeType });
  audioMemoryCacheBytes += byteLength;
}

function getOrCreateAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => {
      // Ignored if browser suspends before gesture
    });
  }
  return sharedAudioCtx;
}

/** Call synchronously inside answer click handlers to unlock mobile/Safari Web Audio */
export function unlockCaptainAudioGesture() {
  getOrCreateAudioContext();
}

let lastReactionStamp = 0;
let lastReactionSignature = '';

/**
 * Plays a short 100% offline Captain voice reaction clip tailored to the bubble
 * (good answer, trap/wrong answer, specific methodology trap, or challenge complete).
 */
export async function playCaptainReaction(
  input: CaptainReactionInput & { dedupeKey?: string },
): Promise<void> {
  if (typeof window === 'undefined') return;
  if (!isCaptainAutoVoiceEnabled()) return;

  const now = Date.now();
  const sig = input.dedupeKey ?? `${input.outcome}:${input.trapCode ?? ''}:${input.accuracy ?? ''}`;
  if (sig === lastReactionSignature && now - lastReactionStamp < 450) {
    return;
  }
  lastReactionSignature = sig;
  lastReactionStamp = now;

  const clip = resolveCaptainReactionClip(input);
  const cacheKey = `reaction::${clip.slug}`;

  stopGlobalArabicVoiceOver();
  const generation = playbackGeneration;
  getOrCreateAudioContext();

  const cached = readFromRam(cacheKey);
  if (cached) {
    try {
      await playAudioArrayBuffer(cached.bytes, cached.mimeType, generation, () => {});
      return;
    } catch {
      // Fall through to fetch
    }
  }

  const controller = new AbortController();
  activeAbortController = controller;

  const reactionTimeoutId = window.setTimeout(() => {
    controller.abort();
  }, INTERACTIVE_AUDIO_ASSET_TIMEOUT_MS);

  try {
    const res = await fetch(clip.url, { signal: controller.signal });
    window.clearTimeout(reactionTimeoutId);
    if (activeAbortController === controller) {
      activeAbortController = null;
    }
    if (controller.signal.aborted || generation !== playbackGeneration) return;
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.includes('audio')) {
      return;
    }
    const mp3Bytes = await res.arrayBuffer();
    if (controller.signal.aborted || generation !== playbackGeneration) return;
    if (mp3Bytes.byteLength < 512) return;
    rememberInRam(cacheKey, mp3Bytes, 'audio/mpeg');
    await playAudioArrayBuffer(mp3Bytes, 'audio/mpeg', generation, () => {});
  } catch {
    window.clearTimeout(reactionTimeoutId);
    // Silent graceful ignore on AbortError or autoplay restriction
  }
}

export function stopGlobalArabicVoiceOver() {
  playbackGeneration += 1;
  if (activeAbortController) {
    activeAbortController.abort();
    activeAbortController = null;
  }
  if (activeAssetAbortController) {
    activeAssetAbortController.abort();
    activeAssetAbortController = null;
  }
  if (activeSourceNode) {
    try {
      activeSourceNode.onended = null;
      activeSourceNode.stop();
      activeSourceNode.disconnect();
    } catch {
      // Ignore already-stopped node
    }
    activeSourceNode = null;
  }
  if (activeHtmlAudio) {
    try {
      activeHtmlAudio.onended = null;
      activeHtmlAudio.onerror = null;
      activeHtmlAudio.pause();
      activeHtmlAudio.currentTime = 0;
    } catch {
      // Ignore cleanup error
    }
    activeHtmlAudio = null;
  }
  if (activeHtmlAudioUrl) {
    try {
      URL.revokeObjectURL(activeHtmlAudioUrl);
    } catch {
      // Ignore revoke error
    }
    activeHtmlAudioUrl = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore
    }
  }
  if (activeStopListener) {
    const prevListener = activeStopListener;
    activeStopListener = null;
    prevListener();
  }
}

function pickMaleArabicBrowserVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return null;
  }
  const voices = window.speechSynthesis.getVoices();
  const arabicVoices = voices.filter((v) =>
    v.lang.toLowerCase().startsWith('ar'),
  );
  if (arabicVoices.length === 0) return null;

  const maleHints =
    /male|maged|tarik|naayf|hamed|shakir|bassel|omar|jamal|rami|hamza|majed|saad|youssef|karim/i;
  const femaleHints =
    /female|laila|salma|mariam|amina|zaynab|fatima|rana|sana|zira|hoda|naima/i;

  const explicitMale = arabicVoices.find((v) => maleHints.test(v.name));
  if (explicitMale) return explicitMale;

  const nonFemale = arabicVoices.find((v) => !femaleHints.test(v.name));
  return nonFemale ?? arabicVoices[0];
}

function tryBrowserArabicFallback(
  text: string,
  onStart: () => void,
  onEnd: () => void,
): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return false;
  }
  const voice = pickMaleArabicBrowserVoice();
  if (!voice) {
    // No Arabic voice installed on OS -> do not pretend to speak silently
    return false;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang || 'ar-SA';
    utterance.rate = 0.96;
    utterance.pitch = 0.88;
    utterance.onend = () => onEnd();
    utterance.onerror = () => onEnd();
    onStart();
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

async function playAudioArrayBuffer(
  audioBytes: ArrayBuffer,
  mimeType: string,
  expectedGeneration: number,
  onEnded: () => void,
): Promise<void> {
  if (expectedGeneration !== playbackGeneration) return;

  // Prefer Web Audio API (already gesture-unlocked synchronously on click;
  // decodes both audio/mpeg MP3 and audio/wav natively)
  const ctx = getOrCreateAudioContext();
  if (ctx) {
    try {
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      if (expectedGeneration !== playbackGeneration) return;
      // Always clone buffer because decodeAudioData detaches the passed ArrayBuffer
      const cloned = audioBytes.slice(0);
      const audioBuffer = await ctx.decodeAudioData(cloned);
      // Guard against zombie playback if stop() or another clip fired during decodeAudioData
      if (expectedGeneration !== playbackGeneration) return;
      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(ctx.destination);
      activeSourceNode = source;
      source.onended = () => {
        if (activeSourceNode === source) {
          activeSourceNode = null;
        }
        onEnded();
      };
      source.start(0);
      return;
    } catch {
      if (expectedGeneration !== playbackGeneration) return;
      // Fall through to HTMLAudioElement below
    }
  }

  if (expectedGeneration !== playbackGeneration) return;

  // Fallback to HTMLAudioElement with Blob URL (strictly revoked on end, error, or stop)
  const blob = new Blob([audioBytes], { type: mimeType });
  const blobUrl = URL.createObjectURL(blob);
  const audio = new Audio(blobUrl);
  audio.volume = 1;
  activeHtmlAudio = audio;
  activeHtmlAudioUrl = blobUrl;

  const cleanup = () => {
    if (activeHtmlAudioUrl === blobUrl) {
      activeHtmlAudioUrl = null;
    }
    try {
      URL.revokeObjectURL(blobUrl);
    } catch {
      // Ignore
    }
    if (activeHtmlAudio === audio) {
      activeHtmlAudio = null;
    }
    onEnded();
  };
  audio.onended = cleanup;
  audio.onerror = cleanup;
  try {
    await audio.play();
  } catch (playErr) {
    cleanup();
    throw playErr;
  }
}

export function useArabicVoiceOver() {
  const [status, setStatus] = useState<ArabicTtsStatus>('idle');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [errorId, setErrorId] = useState<string | null>(null);
  const mountedRef = useRef(true);
  const activeKeyRef = useRef<string | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (activeKeyRef.current !== null) {
        activeKeyRef.current = null;
        stopGlobalArabicVoiceOver();
      }
    };
  }, []);

  const stop = useCallback(() => {
    activeKeyRef.current = null;
    stopGlobalArabicVoiceOver();
    if (mountedRef.current) {
      setStatus('idle');
      setActiveId(null);
      setError(null);
      setErrorId(null);
    }
  }, []);

  const toggle = useCallback(
    async (text: string, itemId?: string, overrideVoiceId?: CapitaineVoiceId) => {
      const trimmed = text.trim();
      if (!trimmed) return;

      const effectiveVoiceId = overrideVoiceId ?? getSelectedCapitaineVoiceId();
      const textHash = ttsTextHash(trimmed);
      const cacheKey = `${effectiveVoiceId}::${textHash}`;
      const key = itemId ?? cacheKey;

      // If this hook is already loading or playing the same item/text, stop it
      if (status !== 'idle' && activeKeyRef.current === key) {
        stop();
        return;
      }

      // Stop any other audio playing elsewhere in the app
      stopGlobalArabicVoiceOver();
      const generation = playbackGeneration;

      // Unlock Web Audio synchronously within user click gesture
      getOrCreateAudioContext();

      activeKeyRef.current = key;
      activeStopListener = () => {
        activeKeyRef.current = null;
        if (mountedRef.current) {
          setStatus('idle');
          setActiveId(null);
        }
      };

      setError(null);
      setErrorId(null);
      setActiveId(itemId ?? null);

      const finishPlayback = () => {
        if (activeKeyRef.current === key) {
          activeKeyRef.current = null;
          activeStopListener = null;
        }
        if (mountedRef.current) {
          setStatus('idle');
          setActiveId(null);
        }
      };

      // Tier 1: Instant RAM cache
      const ramCached = readFromRam(cacheKey);
      if (ramCached) {
        if (mountedRef.current) setStatus('playing');
        try {
          await playAudioArrayBuffer(ramCached.bytes, ramCached.mimeType, generation, finishPlayback);
          return;
        } catch {
          // Proceed to next tier
        }
      }

      if (mountedRef.current) setStatus('loading');
      const controller = new AbortController();
      activeAbortController = controller;

      try {
        // ---------------------------------------------------------------
        // TIER 2: Persistent IndexedDB offline cache.
        // Checked BEFORE any network call so a previously generated clip is
        // played instantly and offline (VAGUE 3 / OFF-02).
        // ---------------------------------------------------------------
        const idbClip = await readOfflineTtsClip(cacheKey);
        if (idbClip) {
          if (activeAbortController === controller) {
            activeAbortController = null;
          }
          if (
            generation !== playbackGeneration ||
            activeKeyRef.current !== key ||
            !mountedRef.current
          ) {
            return;
          }
          rememberInRam(cacheKey, idbClip.bytes, idbClip.mimeType);
          setStatus('playing');
          await playAudioArrayBuffer(idbClip.bytes, idbClip.mimeType, generation, finishPlayback);
          return;
        }

        // ---------------------------------------------------------------
        // TIER 3: Pre-generated embedded MP3 offline pack.
        //
        // VAGUE 3 (OFF-02) — two hard guarantees:
        //  1. The local CacheStorage is inspected FIRST (`caches.match`), so
        //     an APK/PWA-embedded asset is served WITHOUT any network call.
        //  2. The MP3 fetch uses its OWN AbortController and its OWN short
        //     timeout. A slow/unreachable MP3 can therefore NEVER abort the
        //     live TTS request nor block the text display and the answer
        //     validation: the chain simply moves on to the next tier.
        // ---------------------------------------------------------------
        const embeddedMp3Url =
          effectiveVoiceId === DEFAULT_CAPITAINE_VOICE_ID
            ? OFFLINE_TTS_BY_HASH[textHash]
            : undefined;

        if (embeddedMp3Url) {
          const mp3Controller = new AbortController();
          activeAssetAbortController = mp3Controller;
          const mp3TimeoutId = window.setTimeout(() => {
            mp3Controller.abort();
          }, INTERACTIVE_AUDIO_ASSET_TIMEOUT_MS);

          const playEmbeddedMp3 = async (bytes: ArrayBuffer) => {
            if (bytes.byteLength < 512) return false;
            if (
              generation !== playbackGeneration ||
              activeKeyRef.current !== key ||
              !mountedRef.current
            ) {
              return true;
            }
            rememberInRam(cacheKey, bytes, 'audio/mpeg');
            setStatus('playing');
            await playAudioArrayBuffer(bytes, 'audio/mpeg', generation, finishPlayback);
            return true;
          };

          try {
            // 3a. Pure local lookup (no network) — the APK/PWA-embedded asset.
            let localBytes: ArrayBuffer | null = null;
            if (typeof caches !== 'undefined') {
              try {
                const cachedResponse = await caches.match(embeddedMp3Url);
                if (cachedResponse && cachedResponse.ok) {
                  localBytes = await cachedResponse.arrayBuffer();
                }
              } catch {
                // CacheStorage unavailable — fall through to the network fetch.
                localBytes = null;
              }
            }

            if (!localBytes) {
              // 3b. Network fetch of the embedded asset (short, isolated).
              const mp3Res = await fetch(embeddedMp3Url, {
                signal: mp3Controller.signal,
              });
              const mp3ContentType = mp3Res.headers.get('content-type') || '';
              if (mp3Res.ok && mp3ContentType.includes('audio')) {
                localBytes = await mp3Res.arrayBuffer();
              }
            }

            if (localBytes && (await playEmbeddedMp3(localBytes))) {
              return;
            }
          } catch {
            // MP3 unavailable / timeout / abort: silently continue to the next
            // tier. The audio failure NEVER blocks the text nor the answers.
          } finally {
            window.clearTimeout(mp3TimeoutId);
            if (activeAssetAbortController === mp3Controller) {
              activeAssetAbortController = null;
            }
            if (activeAbortController === controller) {
              activeAbortController = null;
            }
          }
        }

        // ---------------------------------------------------------------
        // TIER 4: Live server-side Arabic TTS (/api/tts) with hard timeout.
        // A fresh controller is used so an earlier MP3 timeout can never
        // cancel this request.
        //
        // VAGUE 3b (APK WEBVIEW): l'URL `/api/tts` passe par
        // `resolveLicenseApiUrl()` (plus aucun appel `/api/` relatif brut).
        // Hors ligne — ou URL non résoluble — le réseau est court-circuité
        // IMMÉDIATEMENT : aucun timeout n'est attendu, et la Tier 5
        // (synthèse vocale locale du navigateur) prend le relais.
        // ---------------------------------------------------------------
        const isOffline =
          typeof navigator !== 'undefined' && navigator.onLine === false;
        const ttsUrlRes = isOffline ? null : resolveLicenseApiUrl('/api/tts');
        const liveController = new AbortController();
        if (activeAbortController === controller) {
          activeAbortController = null;
        }
        activeAbortController = liveController;
        let res: Response;
        if (!ttsUrlRes || !ttsUrlRes.ok) {
          liveController.abort();
          if (activeAbortController === liveController) {
            activeAbortController = null;
          }
          throw new TtsOfflineError();
        }
        const liveTimeoutId = window.setTimeout(() => {
          liveController.abort();
        }, LIVE_TTS_TIMEOUT_MS);
        try {
          res = await fetch(ttsUrlRes.url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: trimmed, voiceId: effectiveVoiceId }),
            signal: liveController.signal,
          });
        } finally {
          window.clearTimeout(liveTimeoutId);
        }

        if (activeAbortController === liveController) {
          activeAbortController = null;
        }

        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }

        const responseMime = res.headers.get('content-type')?.includes('mpeg')
          ? 'audio/mpeg'
          : 'audio/wav';
        const audioBytes = await res.arrayBuffer();
        if (audioBytes.byteLength < 64) {
          throw new Error('Empty audio payload');
        }

        // If user cancelled while fetching, abort silently
        if (
          generation !== playbackGeneration ||
          activeKeyRef.current !== key ||
          !mountedRef.current
        ) {
          return;
        }

        rememberInRam(cacheKey, audioBytes, responseMime);
        void writeOfflineTtsClip(cacheKey, audioBytes, responseMime);

        setStatus('playing');
        await playAudioArrayBuffer(audioBytes, responseMime, generation, finishPlayback);
      } catch (err) {
        if (
          err instanceof DOMException &&
          err.name === 'AbortError' &&
          generation !== playbackGeneration
        ) {
          return;
        }
        if (
          generation !== playbackGeneration ||
          activeKeyRef.current !== key ||
          !mountedRef.current
        ) {
          return;
        }

        // Tier 5: Graceful fallback to local OS male Arabic voice if installed
        const startedFallback = tryBrowserArabicFallback(
          trimmed,
          () => {
            if (mountedRef.current) setStatus('playing');
          },
          finishPlayback,
        );

        if (!startedFallback) {
          finishPlayback();
          if (mountedRef.current) {
            setError(
              err instanceof TtsOfflineError
                ? 'الصوت غير متوفر دون إنترنت لهذا المقطع.'
                : 'تعذّر تشغيل الصوت حالياً، حاول مرة أخرى.',
            );
            setErrorId(itemId ?? null);
          }
        }
      }
    },
    [status, stop],
  );

  return {
    status,
    activeId,
    isLoading: status === 'loading',
    isPlaying: status === 'playing',
    error,
    errorId,
    toggle,
    stop,
  };
}
