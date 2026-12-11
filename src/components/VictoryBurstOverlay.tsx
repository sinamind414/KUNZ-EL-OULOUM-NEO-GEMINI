// src/components/VictoryBurstOverlay.tsx
// Discreet, non-blocking confetti burst + floating celebratory badge for
// QCM Combo x3/x5, BAC Rank Up, Mystery Chest open, and Drill Victory.

import { useEffect } from 'react';
import { Award, Flame, Gift, Sparkles, Trophy, Zap } from 'lucide-react';
import type { VictorySoundKind } from '../lib/victoryEffects';

export interface VictoryEvent {
  nonce: number;
  kind: VictorySoundKind;
  titleAr: string;
  subtitleAr?: string;
}

interface VictoryBurstOverlayProps {
  event: VictoryEvent | null;
  onDone: () => void;
}

const CONFETTI_PIECES = [
  { x: 12, color: '#0d9488', delay: 0, dx: -24 },
  { x: 22, color: '#f59e0b', delay: 0.05, dx: 18 },
  { x: 31, color: '#10b981', delay: 0.08, dx: -12 },
  { x: 40, color: '#8b5cf6', delay: 0.02, dx: 26 },
  { x: 49, color: '#f97316', delay: 0.1, dx: -20 },
  { x: 58, color: '#14b8a6', delay: 0.04, dx: 15 },
  { x: 67, color: '#eab308', delay: 0.07, dx: -16 },
  { x: 76, color: '#06b6d4', delay: 0.03, dx: 22 },
  { x: 85, color: '#ec4899', delay: 0.09, dx: -18 },
  { x: 28, color: '#2dd4bf', delay: 0.12, dx: 12 },
  { x: 54, color: '#fbbf24', delay: 0.06, dx: -10 },
  { x: 72, color: '#34d399', delay: 0.11, dx: 14 },
];

export function VictoryBurstOverlay({ event, onDone }: VictoryBurstOverlayProps) {
  useEffect(() => {
    if (!event) return;
    const timer = window.setTimeout(() => {
      onDone();
    }, 2400);
    return () => window.clearTimeout(timer);
  }, [event, onDone]);

  if (!event) return null;

  const Icon =
    event.kind === 'sprint_perfect' || event.kind === 'sprint_complete'
      ? Trophy
      : event.kind === 'combo5' || event.kind === 'combo_legend'
        ? Zap
        : event.kind === 'combo3'
          ? Flame
          : event.kind === 'rank_up'
            ? Award
            : event.kind === 'chest_open'
              ? Gift
              : Sparkles;

  const toneClass =
    event.kind === 'combo5' ||
    event.kind === 'combo_legend' ||
    event.kind === 'rank_up' ||
    event.kind === 'sprint_perfect'
      ? 'border-amber-400/70 bg-slate-950/92 text-amber-200'
      : event.kind === 'chest_open'
        ? 'border-violet-400/70 bg-slate-950/92 text-violet-200'
        : 'border-teal-400/70 bg-slate-950/92 text-teal-200';

  return (
    <div
      data-testid="victory-burst-overlay"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-16 z-50 flex flex-col items-center overflow-hidden px-4"
    >
      {/* Discreet Confetti Ribbon (hidden when user prefers reduced motion) */}
      <div className="relative h-24 w-full max-w-md motion-reduce:hidden" aria-hidden="true">
        {CONFETTI_PIECES.map((p, idx) => (
          <span
            key={`${event.nonce}-${idx}`}
            className="absolute top-0 h-2.5 w-1.5 rounded-xs opacity-90 animate-bounce motion-reduce:animate-none"
            style={{
              left: `${p.x}%`,
              backgroundColor: p.color,
              animationDelay: `${p.delay}s`,
              animationDuration: '0.85s',
              transform: `translate(${p.dx}px, ${12 + (idx % 4) * 14}px) rotate(${idx * 32}deg)`,
            }}
          />
        ))}
      </div>

      {/* Crisp Celebratory Toast Banner */}
      <div
        className={`-mt-14 flex items-center gap-2.5 rounded-2xl border px-4 py-2.5 shadow-xl backdrop-blur-md transition-all ${toneClass}`}
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/10">
          <Icon className="h-4.5 w-4.5" aria-hidden="true" />
        </span>
        <div className="text-right">
          <p className="text-sm font-extrabold text-white">{event.titleAr}</p>
          {event.subtitleAr && (
            <p className="text-[11px] font-bold opacity-90">{event.subtitleAr}</p>
          )}
        </div>
      </div>
    </div>
  );
}
