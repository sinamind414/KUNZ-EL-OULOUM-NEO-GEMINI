// src/components/NightOwlFocusOverlay.tsx
// Night Owl Focus Mode overlay:
// - Full-viewport blackout veil (z-40) dimming everything outside [data-night-owl-card="true"] (z-45)
// - Optional warm amber eye-shield tint (low blue-light filter) for late-night study comfort
// - Minimal, single-row floating control strip (z-55) + Escape key exit

import { useEffect, useState } from 'react';
import { Eye, MoonStar, SunDim, X } from 'lucide-react';
import {
  formatDimPercentLabelAr,
  type NightOwlState,
} from '../lib/nightOwlFocus';

interface NightOwlFocusOverlayProps {
  state: NightOwlState;
  spotlightLabelAr: string;
  onToggleWarmth: () => void;
  onCycleDimLevel: () => void;
  onExit: () => void;
}

export function NightOwlFocusOverlay({
  state,
  spotlightLabelAr,
  onToggleWarmth,
  onCycleDimLevel,
  onExit,
}: NightOwlFocusOverlayProps) {
  const [hasSpotlightCard, setHasSpotlightCard] = useState(false);

  useEffect(() => {
    if (!state.enabled) {
      setHasSpotlightCard(false);
      return;
    }

    let rafId: number | null = null;
    const detectSpotlightCard = () => {
      rafId = null;
      const cards = document.querySelectorAll('[data-night-owl-card="true"]');
      let foundVisible = false;
      for (const el of cards) {
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          foundVisible = true;
          break;
        }
      }
      setHasSpotlightCard((prev) => (prev === foundVisible ? prev : foundVisible));
    };

    const scheduleDetect = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(detectSpotlightCard);
    };

    scheduleDetect();
    const rootNode = document.getElementById('root') ?? document.body;
    const observer = new MutationObserver(scheduleDetect);
    observer.observe(rootNode, { childList: true, subtree: true });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onExit();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      observer.disconnect();
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [state.enabled, onExit]);

  if (!state.enabled) return null;

  const isAmber = state.warmth === 'amber';
  // Keep ambient dimming strictly readable (max ~0.58) and ONLY when an elevated spotlight card exists,
  // so domain/chapter lists and navigation screens never turn into an unreadable black screen.
  const safeAmbientAlpha = Math.round(Math.min(0.58, Math.max(0.32, state.dimLevel * 0.56)) * 100) / 100;

  return (
    <>
      {/* Gentle focus dimming veil ONLY when an active [data-night-owl-card="true"] (z-45) is mounted */}
      {hasSpotlightCard && (
        <div
          aria-hidden="true"
          data-testid="night-owl-backdrop"
          style={{
            backgroundColor: isAmber
              ? `rgba(10, 8, 4, ${safeAmbientAlpha})`
              : `rgba(2, 4, 8, ${safeAmbientAlpha})`,
          }}
          className="pointer-events-none fixed inset-0 z-[35] transition-opacity duration-200"
        />
      )}

      {/* Subtle Warm Amber Eye-Shield without mix-blend-multiply so dark-mode text stays crisp & legible */}
      {isAmber && (
        <div
          aria-hidden="true"
          data-testid="night-owl-amber-shield"
          className="pointer-events-none fixed inset-0 z-[48] bg-amber-400/[0.035]"
        />
      )}

      {/* Minimal Floating Night Owl Control Bar */}
      <div
        role="region"
        aria-label="شريط التحكم في وضع التركيز الليلي Night Owl"
        data-testid="night-owl-control-bar"
        className="fixed bottom-[68px] left-1/2 z-[55] flex max-w-[calc(100vw-1.5rem)] -translate-x-1/2 items-center gap-1.5 rounded-2xl border border-amber-400/25 bg-[#0b0d12]/95 px-2.5 py-1.5 text-stone-200 shadow-2xl backdrop-blur-md md:bottom-4"
      >
        <span className="hidden items-center gap-1.5 pl-1 text-[11px] font-extrabold whitespace-nowrap text-amber-300/95 sm:inline-flex">
          <MoonStar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Night Owl · {spotlightLabelAr}</span>
        </span>

        <button
          type="button"
          data-testid="night-owl-warmth-btn"
          onClick={onToggleWarmth}
          aria-label={
            isAmber
              ? 'التبديل إلى وضع أسود OLED نقي'
              : 'التبديل إلى فلتر الضوء الدافئ لحماية العين'
          }
          className={`inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-xl border px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
            isAmber
              ? 'border-amber-400/35 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
              : 'border-teal-400/35 bg-teal-500/15 text-teal-200 hover:bg-teal-500/25'
          }`}
        >
          <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{isAmber ? 'فلتر دافئ' : 'أسود OLED'}</span>
        </button>

        <button
          type="button"
          data-testid="night-owl-dim-btn"
          onClick={onCycleDimLevel}
          aria-label="تغيير شدة تعتيم الخلفية"
          className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-xl border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-extrabold text-stone-300 tabular-nums transition-colors hover:bg-white/10 hover:text-white"
        >
          <SunDim className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{formatDimPercentLabelAr(state.dimLevel)}</span>
        </button>

        <button
          type="button"
          data-testid="night-owl-exit-btn"
          onClick={onExit}
          aria-label="إيقاف وضع التركيز الليلي"
          className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-xl border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-extrabold text-stone-100 transition-colors hover:bg-rose-500/25 hover:border-rose-400/40 hover:text-rose-100"
        >
          <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>خروج</span>
        </button>
      </div>
    </>
  );
}
