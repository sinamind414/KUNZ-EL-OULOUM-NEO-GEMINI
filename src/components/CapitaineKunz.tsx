// src/components/CapitaineKunz.tsx
// Floating (or inline) Capitaine Kunz El Ouloum avatar & Darija speech bubble.
// Supports `message` (string), `isTrap` (boolean), `autoDismiss` (boolean | number),
// `autoDismissMs`, `floating`, and `onDismiss`, with teal success tones, amber/red trap tones,
// spring entrance/exit animation, gentle avatar float, and mobile-ready auto-dismiss.

import { useEffect, useState, type ReactNode } from 'react';
import { AlertTriangle, Sparkles, Volume2, VolumeX, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { ChecklistId } from '../lib/methodoEngine';
import {
  resolveAutoDismissMs,
  resolveCapitaineBubble,
  type CapitaineBubbleEvent,
  type CaptainTone,
} from '../lib/captainCoachLogic';
import { CaptainAvatar } from './CaptainCoach';
import { useMobileBubbleSession } from '../hooks/useMobileBubbleSession';
import {
  playCaptainReaction,
  useCaptainAutoVoice,
} from '../lib/arabicTts';

export interface CapitaineBubbleQuickAction {
  id: string;
  labelAr: string;
  onClick: () => void;
  highlighted?: boolean;
  icon?: ReactNode;
  testId?: string;
}

export interface CapitaineKunzProps {
  /** Darija feedback or trap-alert text displayed inside the speech bubble */
  message?: string;
  /** Uses red/amber trap tones when true, or teal positive feedback tones when false */
  isTrap?: boolean;
  /** Enables or sets duration (ms) for auto-dismiss (e.g. true = 5000ms, 4000 = 4s, false = off) */
  autoDismiss?: boolean | number;
  /** Explicit auto-dismiss delay in ms (takes precedence over `autoDismiss` if set) */
  autoDismissMs?: number;
  /** Renders as a floating avatar bubble (defaults to true in standalone `message`/`isTrap` mode, false when `event` is set) */
  floating?: boolean;
  /** Optional callback fired when dismissed via close button or auto-dismiss timer */
  onDismiss?: () => void;
  /** Optional structured event mode for embedded micro-game and 2-layer grader cards */
  event?: CapitaineBubbleEvent;
  checklistId?: ChecklistId;
  trapCode?: string;
  accuracy?: number;
  label?: string;
  officialRule?: string;
  fullBody?: boolean;
  /** Quick Action Bar buttons rendered directly inside the Captain speech bubble */
  quickActions?: CapitaineBubbleQuickAction[];
  /** Custom Action Bar component rendered natively inside Capitaine's speech bubble */
  actionBar?: ReactNode;
  action?: ReactNode;
  /** Automatically speaks a tailored Captain voice reaction when this bubble appears (defaults to true) */
  autoSpeakReaction?: boolean;
  testId?: string;
  className?: string;
}

const BUBBLE_SURFACE: Record<CaptainTone, string> = {
  success:
    'border-teal-300/90 bg-teal-50/95 text-teal-950 dark:border-teal-500/45 dark:bg-teal-950/90 dark:text-teal-50',
  trap: 'border-amber-400/90 bg-gradient-to-l from-amber-50/95 via-rose-50/95 to-red-50/95 text-red-950 dark:border-amber-500/50 dark:from-amber-950/90 dark:via-rose-950/90 dark:to-red-950/90 dark:text-amber-50',
  soft: 'border-teal-200/90 bg-teal-50/95 text-stone-900 dark:border-teal-500/35 dark:bg-teal-950/85 dark:text-slate-100',
  dark: 'border-stone-800 bg-stone-900 text-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100',
};

const TAIL_SURFACE: Record<CaptainTone, string> = {
  success:
    'border-teal-300/90 bg-teal-50 dark:border-teal-500/45 dark:bg-teal-950',
  trap: 'border-amber-400/90 bg-amber-50 dark:border-amber-500/50 dark:bg-amber-950',
  soft: 'border-teal-200/90 bg-teal-50 dark:border-teal-500/35 dark:bg-teal-950',
  dark: 'border-stone-800 bg-stone-900 dark:border-slate-700 dark:bg-slate-800',
};

const LABEL_COLOR: Record<CaptainTone, string> = {
  success: 'text-teal-800 dark:text-teal-300',
  trap: 'text-red-700 dark:text-amber-300',
  soft: 'text-teal-800 dark:text-teal-300',
  dark: 'text-teal-300',
};

const RULE_BADGE: Record<CaptainTone, string> = {
  success:
    'border-teal-200/80 bg-white/85 text-teal-900 dark:border-teal-500/30 dark:bg-slate-900/75 dark:text-teal-200',
  trap: 'border-amber-300/80 bg-white/85 text-red-900 dark:border-amber-500/35 dark:bg-slate-900/75 dark:text-amber-200',
  soft: 'border-teal-200/80 bg-white/85 text-teal-900 dark:border-teal-500/30 dark:bg-slate-900/75 dark:text-teal-200',
  dark: 'border-stone-700 bg-stone-800 text-stone-200 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200',
};

const AVATAR_RING: Record<CaptainTone, string> = {
  success: 'border-teal-500/80 dark:border-teal-400/80',
  trap: 'border-red-500/75 dark:border-amber-400/75',
  soft: 'border-teal-500/55 dark:border-teal-400/55',
  dark: 'border-teal-400/60',
};

export function CapitaineKunz({
  message,
  isTrap,
  autoDismiss,
  autoDismissMs,
  floating,
  onDismiss,
  event,
  checklistId,
  trapCode,
  accuracy,
  label,
  officialRule,
  fullBody = false,
  quickActions,
  actionBar,
  action,
  autoSpeakReaction = true,
  testId = 'capitaine-kunz-bubble',
  className = '',
}: CapitaineKunzProps) {
  const prefersReducedMotion = useReducedMotion();
  const [dismissed, setDismissed] = useState(false);
  const [paused, setPaused] = useState(false);
  const { enabled: autoVoiceEnabled, toggleAutoVoice } = useCaptainAutoVoice();
  const { isMobile, isDismissedOnMobile, dismissForSession } =
    useMobileBubbleSession('kunz_mobile_floating_bubble_dismissed_v1');

  const isFloating = floating ?? event === undefined;
  const suppressedByMobileSession = isFloating && isDismissedOnMobile;

  const resolved = resolveCapitaineBubble({
    event,
    isTrap,
    checklistId,
    trapCode,
    accuracy,
    customMessage: message,
    customLabel: label,
    officialRule,
  });

  const effectiveEvent: CapitaineBubbleEvent =
    event ?? (isTrap ? 'error' : 'tip');
  const resolvedIsTrap = Boolean(isTrap || resolved.tone === 'trap');
  const effectiveAutoDismissMs = resolveAutoDismissMs({
    floating: isFloating,
    autoDismiss,
    autoDismissMs,
  });
  const showCloseButton = isFloating || Boolean(onDismiss);
  const contentKey = `${effectiveEvent}-${String(resolvedIsTrap)}-${trapCode ?? 'none'}-${resolved.message}`;

  // Re-open automatically when a new message arrives (unless manually dismissed for this mobile session)
  useEffect(() => {
    if (!suppressedByMobileSession) {
      setDismissed(false);
    }
  }, [contentKey, suppressedByMobileSession]);

  // Speak a tailored offline Captain reaction clip matching the bubble (good answer vs trap/complete)
  useEffect(() => {
    if (!autoSpeakReaction || suppressedByMobileSession) return;
    const isReactionBubble =
      resolvedIsTrap ||
      resolved.tone === 'success' ||
      effectiveEvent === 'complete' ||
      effectiveEvent === 'error';
    if (!isReactionBubble) return;

    const outcome =
      effectiveEvent === 'complete'
        ? 'complete'
        : resolvedIsTrap
          ? 'trap'
          : 'success';

    void playCaptainReaction({
      outcome,
      trapCode,
      accuracy,
      dedupeKey: `kunz::${contentKey}`,
    });
  }, [
    autoSpeakReaction,
    suppressedByMobileSession,
    resolvedIsTrap,
    resolved.tone,
    effectiveEvent,
    trapCode,
    accuracy,
    contentKey,
  ]);

  // Prop-driven auto-dismiss timer (paused on hover or focus)
  useEffect(() => {
    if (dismissed || suppressedByMobileSession || paused || effectiveAutoDismissMs <= 0) return;
    const timer = window.setTimeout(() => {
      setDismissed(true);
      onDismiss?.();
    }, effectiveAutoDismissMs);
    return () => window.clearTimeout(timer);
  }, [dismissed, suppressedByMobileSession, paused, effectiveAutoDismissMs, contentKey, onDismiss]);

  const handleClose = () => {
    setDismissed(true);
    if (isFloating && isMobile) {
      dismissForSession();
    }
    onDismiss?.();
  };

  const isBubbleHidden = dismissed || suppressedByMobileSession;

  const floatingClasses = isFloating
    ? 'fixed inset-x-3 bottom-20 z-50 mx-auto max-w-sm md:inset-x-auto md:bottom-18 md:left-5 md:mx-0 md:w-[23rem]'
    : '';

  return (
    <AnimatePresence>
      {!isBubbleHidden && (
          <motion.div
            key={contentKey}
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: isFloating ? 12 : 4, scale: 0.96 }
            }
            transition={{ duration: 0.18, ease: 'easeIn' }}
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocus={() => setPaused(true)}
            onBlur={() => setPaused(false)}
            role={resolvedIsTrap ? 'alert' : 'status'}
            aria-live={resolvedIsTrap ? 'assertive' : 'polite'}
            data-testid={testId}
            data-event={effectiveEvent}
            data-tone={resolved.tone}
            data-trap={String(resolvedIsTrap)}
            data-floating={String(isFloating)}
            className={`flex items-start gap-2.5 motion-safe:animate-capitaine-bounce-in ${floatingClasses} ${className}`}
          >
            {/* Capitaine Kunz Mascot Avatar — crisp head-with-hat portrait so his face & hat stay clear */}
            <div
              className={`shrink-0 pt-0.5 ${
                isFloating || fullBody ? 'motion-safe:animate-capitaine-soft-bounce' : ''
              }`}
            >
              <CaptainAvatar
                size={isFloating ? 'md' : fullBody ? 'lg' : 'md'}
                portrait={!fullBody}
                fullBody={fullBody}
                tone={resolved.tone}
                className={`rounded-full ${AVATAR_RING[resolved.tone]}`}
              />
            </div>

            {/* Speech Bubble Container with directional tail pointing toward Capitaine's avatar */}
            <div
              className={`relative min-w-0 flex-1 rounded-2xl rounded-tr-md border px-3.5 py-2.5 backdrop-blur-md ${
                isFloating
                  ? 'shadow-lg motion-safe:animate-capitaine-mobile-pulse sm:animate-none'
                  : 'shadow-xs'
              } ${BUBBLE_SURFACE[resolved.tone]}`}
            >
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute top-4 -right-1.5 h-3 w-3 rotate-45 border-t border-r ${TAIL_SURFACE[resolved.tone]}`}
            />

            <div className="flex items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-extrabold tracking-tight ${LABEL_COLOR[resolved.tone]}`}
              >
                {resolvedIsTrap ? (
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>{resolved.label}</span>
              </span>

              <div className="flex shrink-0 items-center gap-1.5">
                {effectiveEvent === 'complete' && accuracy !== undefined && (
                  <span className="rounded-md bg-white/85 px-2 py-0.5 text-[11px] font-extrabold text-stone-800 tabular-nums dark:bg-slate-900/80 dark:text-slate-100">
                    دقة {Math.round(accuracy * 100)}%
                  </span>
                )}
                {autoSpeakReaction && (
                  <button
                    type="button"
                    data-testid="capitaine-auto-voice-toggle"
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
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-current/75 transition-colors hover:bg-black/5 hover:text-current active:scale-95 dark:hover:bg-white/10"
                  >
                    {autoVoiceEnabled ? (
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <VolumeX className="h-3.5 w-3.5 opacity-60" aria-hidden="true" />
                    )}
                  </button>
                )}
                {showCloseButton && (
                  <button
                    type="button"
                    onClick={handleClose}
                    aria-label="إغلاق رسالة كوتش سينا"
                    className="flex h-8 w-8 -my-1 -ml-1 items-center justify-center rounded-lg text-current/75 transition-colors hover:bg-black/5 hover:text-current active:scale-95 dark:hover:bg-white/10"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            <p className="mt-1 text-xs font-extrabold leading-relaxed sm:text-[13.5px]">
              {resolved.message}
            </p>

            {resolved.officialRule && resolvedIsTrap && (
              <p
                className={`mt-2 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold leading-snug ${RULE_BADGE[resolved.tone]}`}
              >
                قاعدة الباك: {resolved.officialRule}
              </p>
            )}

            {quickActions && quickActions.length > 0 && (
              <div
                data-testid="capitaine-action-bar"
                role="toolbar"
                aria-label="لوحة مفاتيح كوتش سينا المنهجية السريعة"
                className="mt-2.5 flex flex-wrap items-center gap-1.5"
              >
                {quickActions.map((qa) => (
                  <button
                    key={qa.id}
                    type="button"
                    data-testid={qa.testId ?? `capitaine-quick-action-${qa.id}`}
                    onClick={qa.onClick}
                    className={`inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-xl border px-2.5 py-1 text-[11px] font-extrabold transition-all active:scale-95 ${
                      qa.highlighted
                        ? 'border-teal-700 bg-teal-700 text-white shadow-xs hover:bg-teal-800 dark:border-teal-400 dark:bg-teal-400 dark:text-slate-950 dark:hover:bg-teal-300'
                        : 'border-stone-300/90 bg-white/95 text-stone-800 hover:border-teal-500 hover:bg-teal-50 hover:text-teal-900 dark:border-slate-700 dark:bg-slate-900/90 dark:text-slate-100 dark:hover:border-teal-400 dark:hover:bg-teal-500/15'
                    }`}
                  >
                    {qa.icon}
                    <span>{qa.labelAr}</span>
                  </button>
                ))}
              </div>
            )}

            {actionBar}

            {action && <div className="mt-2.5">{action}</div>}

            {/* Subtle auto-dismiss countdown bar (pauses on hover/focus) */}
            {effectiveAutoDismissMs > 0 && !prefersReducedMotion && (
              <div
                aria-hidden="true"
                className="mt-2.5 h-1 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/10"
              >
                <div
                  key={`bar-${contentKey}`}
                  className={`h-full w-full origin-right rounded-full ${
                    resolvedIsTrap
                      ? 'bg-gradient-to-l from-amber-500 to-red-500'
                      : 'bg-gradient-to-l from-teal-500 to-emerald-500'
                  }`}
                  style={{
                    animation: `capitaine-countdown ${effectiveAutoDismissMs}ms linear forwards`,
                    animationPlayState: paused ? 'paused' : 'running',
                  }}
                />
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default CapitaineKunz;
