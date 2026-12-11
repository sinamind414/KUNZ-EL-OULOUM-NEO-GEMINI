// src/components/CaptainCoach.tsx
// Official Capitaine Kunz El Ouloum mascot avatar & Darija speech callout.

import { useEffect, useState, type ReactNode } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import type { CaptainTone } from '../lib/captainCoachLogic';
import {
  playCaptainReaction,
  useCaptainAutoVoice,
} from '../lib/arabicTts';

export const CAPITAINE_AVATAR_SRC =
  '/assets/coach-sina/coach-portrait-square.png';

interface CaptainAvatarProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  fullBody?: boolean;
  /** Zooms cleanly onto Capitaine's head & pirate hat instead of showing his full body */
  portrait?: boolean;
  tone?: CaptainTone;
  className?: string;
}

const SIZE_CLASSES: Record<'xs' | 'sm' | 'md' | 'lg', string> = {
  xs: 'h-7 w-7 rounded-full',
  sm: 'h-9 w-9 rounded-full',
  md: 'h-12 w-12 rounded-2xl',
  lg: 'h-16 w-16 rounded-2xl',
};

const TONE_FRAME: Record<CaptainTone, string> = {
  dark: 'border-teal-400/70 bg-slate-900/90 shadow-teal-500/20',
  soft: 'border-teal-300/90 bg-gradient-to-br from-teal-50 to-emerald-100/80 dark:border-teal-400/50 dark:from-teal-950 dark:to-slate-900',
  trap: 'border-amber-400/90 bg-gradient-to-br from-amber-50 via-orange-50 to-red-100/90 dark:border-amber-400/60 dark:from-amber-950 dark:to-red-950',
  success:
    'border-teal-400/90 bg-gradient-to-br from-teal-50 via-emerald-50 to-teal-100/90 dark:border-teal-400/60 dark:from-teal-950 dark:to-emerald-950',
};

export function CaptainAvatar({
  size = 'sm',
  fullBody = false,
  portrait = false,
  tone = 'soft',
  className = '',
}: CaptainAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const effectiveSize = fullBody && size === 'md' ? 'lg' : size;

  const hasCustomDisplay = /\b(hidden|block|flex|inline-flex|grid)\b/.test(className);

  return (
    <span
      className={`${hasCustomDisplay ? '' : 'inline-flex '}shrink-0 select-none items-center justify-center overflow-hidden border-2 p-0 shadow-sm ${SIZE_CLASSES[effectiveSize]} ${TONE_FRAME[tone]} ${className}`}
    >
      {!imgFailed ? (
        <img
          src={CAPITAINE_AVATAR_SRC}
          alt="كوتش سينا"
          loading="eager"
          decoding="async"
          onError={() => setImgFailed(true)}
          className={
            portrait
              ? 'h-full w-full object-cover object-top'
              : 'h-full w-full object-cover object-center'
          }
        />
      ) : (
        <span
          aria-hidden="true"
          className="text-sm font-black tracking-tight text-teal-800 dark:text-teal-200"
        >
          س
        </span>
      )}
    </span>
  );
}

interface CaptainSpeechProps {
  label?: string;
  message: string;
  /** Optional rich formatted rendering of message (e.g. LTR <bdi> isolation for formulas) */
  messageNode?: ReactNode;
  tone?: CaptainTone;
  testId?: string;
  className?: string;
  action?: ReactNode;
  /** Auto-speaks a Captain bravo/trap reaction when tone is 'success' or 'trap' */
  autoSpeakReaction?: boolean;
  /** Unique key per answer event so the reaction fires once per answer bubble */
  reactionKey?: string;
  /** Optional specialized methodology trap code */
  trapCode?: string;
}

const TONE_BOX: Record<CaptainTone, string> = {
  dark: 'bg-stone-900 text-white dark:bg-slate-800 dark:text-slate-100',
  soft: 'border border-teal-200/80 bg-teal-50/75 text-stone-900 dark:border-teal-500/30 dark:bg-teal-500/10 dark:text-slate-100',
  trap: 'border border-rose-300/90 bg-rose-50/90 text-rose-950 dark:border-rose-500/40 dark:bg-rose-950/45 dark:text-rose-100',
  success:
    'border border-emerald-300/90 bg-emerald-50/90 text-emerald-950 dark:border-emerald-500/40 dark:bg-emerald-950/40 dark:text-emerald-100',
};

const TONE_LABEL: Record<CaptainTone, string> = {
  dark: 'text-teal-300',
  soft: 'text-teal-800 dark:text-teal-300',
  trap: 'text-rose-800 dark:text-rose-300',
  success: 'text-emerald-800 dark:text-emerald-300',
};

export function CaptainSpeech({
  label = 'كوتش سينا',
  message,
  messageNode,
  tone = 'dark',
  testId,
  className = '',
  action,
  autoSpeakReaction,
  reactionKey,
  trapCode,
}: CaptainSpeechProps) {
  const { enabled: autoVoiceEnabled, toggleAutoVoice } = useCaptainAutoVoice();
  const isReactionTone = tone === 'success' || tone === 'trap';
  const shouldAutoSpeak = autoSpeakReaction ?? isReactionTone;
  const effectiveKey = reactionKey ?? `${tone}::${label}::${message}`;

  useEffect(() => {
    if (!shouldAutoSpeak || !isReactionTone) return;
    void playCaptainReaction({
      outcome: tone === 'success' ? 'success' : 'trap',
      trapCode,
      dedupeKey: `speech::${effectiveKey}`,
    });
  }, [shouldAutoSpeak, isReactionTone, tone, trapCode, effectiveKey]);

  return (
    <div
      data-testid={testId}
      data-tone={tone}
      className={`flex flex-col gap-2.5 overflow-hidden rounded-xl px-3.5 py-2.5 lg:flex-row lg:items-center lg:justify-between ${TONE_BOX[tone]} ${className}`}
    >
      <div className="flex min-w-0 flex-1 items-start gap-2.5">
        <CaptainAvatar size="sm" portrait tone={tone} className="mt-0.5 shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className={`block text-[11px] font-extrabold ${TONE_LABEL[tone]}`}>
              {label}
            </span>
            {isReactionTone && shouldAutoSpeak && (
              <button
                type="button"
                data-testid="speech-auto-voice-toggle"
                onClick={toggleAutoVoice}
                title={
                  autoVoiceEnabled
                    ? 'كتم صوت ردود كوتش سينا التلقائية'
                    : 'تفعيل صوت ردود كوتش سينا التلقائية'
                }
                aria-label={
                  autoVoiceEnabled
                    ? 'كتم صوت ردود كوتش سينا التلقائية'
                    : 'تفعيل صوت ردود كوتش سينا التلقائية'
                }
                aria-pressed={autoVoiceEnabled}
                className="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-current/70 transition-colors hover:bg-black/5 hover:text-current dark:hover:bg-white/10"
              >
                {autoVoiceEnabled ? (
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5 opacity-60" aria-hidden="true" />
                )}
              </button>
            )}
          </div>
          <p className="mt-0.5 break-words text-xs font-bold leading-relaxed sm:text-[13px]">
            {messageNode ?? message}
          </p>
        </div>
      </div>
      {action && (
        <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
          {action}
        </div>
      )}
    </div>
  );
}
