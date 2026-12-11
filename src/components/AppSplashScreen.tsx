// src/components/AppSplashScreen.tsx
// Theme-synchronized full-viewport Splash Screen for Kunz El Ouloum (BAC SVT Algérie).
// Features the official Captain Kunz mascot inside a concentric rotating compass reticle,
// DNA double-helix viewport margins & organic floating particles on HTML5 Canvas,
// exact 0%->100% GPU-composited progress bar, Light/Dark parity, prefers-reduced-motion,
// and immediate Skip access.

import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Compass } from 'lucide-react';
import {
  SPLASH_DURATION_MS,
  SPLASH_EXIT_MS,
  SPLASH_LOGO_SRC,
  computeSplashFrame,
  getSplashCanvasPalette,
  type SplashFrameState,
  type SplashTheme,
} from '../lib/splashConfig';

interface AppSplashScreenProps {
  theme: SplashTheme;
  onComplete: () => void;
}

interface FloatingParticle {
  x: number;
  y: number;
  radius: number;
  speedY: number;
  speedX: number;
  phase: number;
  isGold: boolean;
}

function hashUnit(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function createParticles(width: number, height: number): FloatingParticle[] {
  const count = width < 640 ? 14 : 26;
  const items: FloatingParticle[] = [];
  for (let i = 0; i < count; i += 1) {
    const rx = hashUnit(i * 3.17 + 1.1);
    const ry = hashUnit(i * 5.73 + 9.4);
    const rs = hashUnit(i * 7.31 + 2.7);
    items.push({
      x: rx * width,
      y: ry * height,
      radius: 1.35 + rs * 1.9,
      speedY: -(0.14 + rs * 0.22),
      speedX: (i % 2 === 0 ? 1 : -1) * (0.04 + rs * 0.08),
      phase: i * 0.85,
      isGold: i % 3 === 0,
    });
  }
  return items;
}

const COMPASS_TICKS = Array.from({ length: 36 }, (_, i) => i);

export function AppSplashScreen({ theme, onComplete }: AppSplashScreenProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const completedRef = useRef(false);
  const exitTimerRef = useRef<number | null>(null);

  const [exiting, setExiting] = useState(false);
  const [logoError, setLogoError] = useState(false);
  const [frame, setFrame] = useState<SplashFrameState>(() =>
    computeSplashFrame(0, SPLASH_DURATION_MS),
  );

  const triggerExit = useCallback(
    (fast = false) => {
      if (completedRef.current) return;
      completedRef.current = true;
      setExiting(true);
      exitTimerRef.current = window.setTimeout(
        () => {
          onComplete();
        },
        fast ? 60 : SPLASH_EXIT_MS,
      );
    },
    [onComplete],
  );

  // Progress timer + keyboard accessibility (Escape / Enter / Space to skip)
  useEffect(() => {
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const effectiveDuration = reducedMotion ? 900 : SPLASH_DURATION_MS;
    const startTs = performance.now();
    let rafId = 0;
    let lastPercent = -1;

    const step = (now: number) => {
      if (completedRef.current) return;
      const elapsed = now - startTs;
      const next = computeSplashFrame(elapsed, effectiveDuration);

      if (next.percent !== lastPercent || next.isDone) {
        lastPercent = next.percent;
        setFrame(next);
      }

      if (next.isDone) {
        triggerExit();
        return;
      }
      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        triggerExit(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
      }
    };
  }, [triggerExit]);

  // Lightweight HTML5 Canvas: DNA double-helix viewport margins + organic floating particles
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const palette = getSplashCanvasPalette(theme);
    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let particles = createParticles(width, height);
    let rafId = 0;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      particles = createParticles(width, height);
    };

    resize();
    window.addEventListener('resize', resize);

    const drawDnaMargin = (centerX: number, timeSec: number, phaseOffset: number) => {
      const isCompact = width < 640;
      const amp = isCompact ? 6.5 : 19;
      const stepY = isCompact ? 28 : 26;
      const startY = -stepY;
      const endY = height + stepY;

      ctx.save();
      if (isCompact) {
        ctx.globalAlpha = 0.6;
      }

      // Base-pair rungs & nodes
      ctx.strokeStyle = palette.dnaRung;
      ctx.lineWidth = isCompact ? 1 : 1.25;
      for (let y = startY; y <= endY; y += stepY) {
        const angle = y * 0.017 + timeSec * 1.05 + phaseOffset;
        const x1 = centerX + Math.sin(angle) * amp;
        const x2 = centerX - Math.sin(angle) * amp;
        ctx.beginPath();
        ctx.moveTo(x1, y);
        ctx.lineTo(x2, y);
        ctx.stroke();

        const nodeR = isCompact ? 1.6 : 2.3;
        ctx.fillStyle = palette.dnaNodeA;
        ctx.beginPath();
        ctx.arc(x1, y, nodeR, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = palette.dnaNodeB;
        ctx.beginPath();
        ctx.arc(x2, y, nodeR, 0, Math.PI * 2);
        ctx.fill();
      }

      // Strand A
      ctx.strokeStyle = palette.dnaStrandA;
      ctx.lineWidth = isCompact ? 1.2 : 1.6;
      ctx.beginPath();
      for (let y = startY; y <= endY; y += 8) {
        const x = centerX + Math.sin(y * 0.017 + timeSec * 1.05 + phaseOffset) * amp;
        if (y === startY) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Strand B
      ctx.strokeStyle = palette.dnaStrandB;
      ctx.lineWidth = isCompact ? 1.2 : 1.6;
      ctx.beginPath();
      for (let y = startY; y <= endY; y += 8) {
        const x = centerX - Math.sin(y * 0.017 + timeSec * 1.05 + phaseOffset) * amp;
        if (y === startY) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      ctx.restore();
    };

    const renderFrame = (timeMs: number) => {
      const timeSec = timeMs * 0.001;
      ctx.clearRect(0, 0, width, height);

      // DNA helices tucked gracefully into viewport margins
      const marginInset = width < 640 ? 11 : Math.min(92, width * 0.075);
      drawDnaMargin(marginInset, timeSec, 0);
      drawDnaMargin(width - marginInset, timeSec, Math.PI);

      // Organic drifting scientific particles
      for (const p of particles) {
        if (!reducedMotion) {
          p.y += p.speedY;
          p.x += p.speedX + Math.sin(timeSec + p.phase) * 0.07;
          if (p.y < -10) p.y = height + 10;
          if (p.x < -10) p.x = width + 10;
          if (p.x > width + 10) p.x = -10;
        }
        ctx.fillStyle = p.isGold ? palette.particleGold : palette.particleTeal;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!reducedMotion && !exiting) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    if (reducedMotion) {
      renderFrame(0);
    } else {
      rafId = window.requestAnimationFrame(renderFrame);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [theme, exiting]);

  return (
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label="شاشة الترحيب — كوتش سينا"
      data-testid="app-splash-screen"
      data-splash-theme={theme}
      className={`fixed inset-0 z-50 flex h-[100dvh] w-full flex-col justify-between overflow-hidden select-none bg-[#FAFAF9] text-stone-950 transition-[opacity,transform] duration-300 ease-out dark:bg-slate-950 dark:text-slate-50 ${
        exiting ? 'pointer-events-none scale-[1.015] opacity-0' : 'scale-100 opacity-100'
      }`}
    >
      {/* Subtle Theme-Matched Atmospheric Radial Wash (no backdrop-blur for 60fps clarity) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_38%,rgba(13,148,136,0.10)_0%,rgba(217,119,6,0.045)_34%,rgba(250,250,249,0)_70%)] dark:bg-[radial-gradient(circle_at_50%_38%,rgba(20,184,166,0.18)_0%,rgba(245,158,11,0.07)_34%,rgba(2,6,23,0)_72%)]"
      />

      {/* Lightweight Scientific Canvas (DNA margins + organic particles) */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
      />

      {/* Top Bar: Unboxed Brand Tag + Accessible Skip Button */}
      <header className="relative z-10 mx-auto flex w-full max-w-5xl items-center justify-between px-6 pt-4 sm:px-8 sm:pt-6">
        <div className="flex items-center gap-2 text-xs font-extrabold tracking-[0.16em] text-teal-800 uppercase dark:text-teal-300">
          <Compass className="h-4 w-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          <span dir="ltr">SVT · BAC DZ</span>
        </div>

        <button
          type="button"
          data-testid="splash-skip-btn"
          onClick={() => triggerExit(true)}
          className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-4 py-2 text-xs font-extrabold text-stone-700 shadow-xs transition-colors hover:border-teal-600 hover:text-teal-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-teal-400 dark:hover:text-teal-300"
        >
          <span>تخطّي</span>
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </header>

      {/* Centerpiece Hero Stage */}
      <main className="relative z-10 mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-7 text-center sm:px-6">
        {/* Mascot Focal Stage with Perfectly Concentric Rotating Compass Reticle */}
        <div className="relative mb-5 flex h-56 w-56 items-center justify-center sm:mb-6 sm:h-72 sm:w-72">
          {/* Soft Theme-Matched Radial Aura */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-3 rounded-full bg-[radial-gradient(circle,rgba(13,148,136,0.18)_0%,rgba(245,158,11,0.11)_48%,transparent_72%)] dark:bg-[radial-gradient(circle,rgba(45,212,191,0.24)_0%,rgba(251,191,36,0.13)_48%,transparent_72%)]"
          />

          {/* Outer Rotating Compass Graduations (100% concentric with mascot) */}
          <svg
            aria-hidden="true"
            viewBox="0 0 280 280"
            className="splash-orbit-cw pointer-events-none absolute inset-0 h-full w-full"
          >
            <circle
              cx="140"
              cy="140"
              r="130"
              fill="none"
              className="stroke-teal-700/15 dark:stroke-teal-400/20"
              strokeWidth="1.25"
            />
            {COMPASS_TICKS.map((tick) => {
              const angle = (tick * Math.PI * 2) / 36;
              const isCardinal = tick % 9 === 0;
              const innerR = isCardinal ? 119 : 124;
              const x1 = 140 + Math.cos(angle) * innerR;
              const y1 = 140 + Math.sin(angle) * innerR;
              const x2 = 140 + Math.cos(angle) * 130;
              const y2 = 140 + Math.sin(angle) * 130;
              return (
                <line
                  key={tick}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  strokeWidth={isCardinal ? 2 : 1}
                  strokeLinecap="round"
                  className={
                    isCardinal
                      ? 'stroke-amber-600/50 dark:stroke-amber-400/60'
                      : 'stroke-teal-700/25 dark:stroke-teal-400/30'
                  }
                />
              );
            })}
          </svg>

          {/* Inner Counter-Rotating Dashed Scientific Orbit */}
          <svg
            aria-hidden="true"
            viewBox="0 0 280 280"
            className="splash-orbit-ccw pointer-events-none absolute inset-0 h-full w-full"
          >
            <circle
              cx="140"
              cy="140"
              r="102"
              fill="none"
              className="stroke-amber-600/22 dark:stroke-amber-400/25"
              strokeWidth="1.2"
              strokeDasharray="6 10"
            />
          </svg>

          {!logoError ? (
            <img
              src={SPLASH_LOGO_SRC}
              alt="شعار كوتش سينا"
              referrerPolicy="no-referrer"
              data-testid="splash-mascot-img"
              onError={() => setLogoError(true)}
              className="splash-mascot-anim relative z-10 h-40 w-40 rounded-[28px] object-contain drop-shadow-[0_14px_24px_rgba(15,118,110,0.22)] sm:h-52 sm:w-52 dark:drop-shadow-[0_16px_30px_rgba(20,184,166,0.32)]"
            />
          ) : (
            <div
              data-testid="splash-mascot-fallback"
              className="splash-mascot-anim relative z-10 flex h-36 w-36 items-center justify-center rounded-3xl border border-teal-700/20 bg-white shadow-md dark:border-teal-400/25 dark:bg-slate-900"
            >
              <Compass className="h-16 w-16 text-teal-700 dark:text-teal-400" />
            </div>
          )}
        </div>

        {/* Brand Title Stack (Strict Zero-Pill Discipline) */}
        <div className="splash-fade-up-anim flex flex-col items-center">
          <h1 className="text-4xl font-black tracking-tight text-stone-950 sm:text-5xl md:text-[3.35rem] dark:text-white">
            كوتش سينا
          </h1>

          {/* Signature Accent Divider */}
          <div
            aria-hidden="true"
            className="mt-3 h-1 w-20 rounded-full bg-gradient-to-l from-teal-700 via-emerald-500 to-amber-500 dark:from-teal-400 dark:via-emerald-400 dark:to-amber-400"
          />

          <p className="mt-3 text-xs font-extrabold tracking-wide text-teal-700 sm:text-sm dark:text-teal-400">
            مرشدك الذكي في منهجية البكالوريا
          </p>

          <p className="mt-2 text-sm font-bold text-stone-700 sm:text-base dark:text-slate-200">
            علوم الطبيعة والحياة · بكالوريا الجزائر · 3 ثانوي
          </p>

          <p
            data-testid="splash-slogan"
            className="mt-2.5 min-h-[24px] max-w-md text-xs font-medium text-stone-500 sm:text-sm dark:text-slate-400"
          >
            {frame.slogan}
          </p>
        </div>
      </main>

      {/* Bottom Progress Dock */}
      <footer className="relative z-10 mx-auto w-full max-w-md px-7 pb-6 sm:px-5 sm:pb-8">
        <div className="mb-2 flex items-center justify-between gap-3 text-xs">
          <span
            data-testid="splash-step-label"
            className="truncate font-semibold text-stone-600 dark:text-slate-300"
          >
            {frame.stepLabel}
          </span>
          <span
            data-testid="splash-percent"
            dir="ltr"
            className="shrink-0 font-extrabold text-teal-700 tabular-nums dark:text-teal-400"
          >
            {frame.percent}%
          </span>
        </div>

        <div
          role="progressbar"
          aria-valuenow={frame.percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="تقدّم تحميل التطبيق"
          className="h-2 w-full overflow-hidden rounded-full bg-stone-200 dark:bg-slate-800"
        >
          <div
            data-testid="splash-progress-fill"
            className="h-full w-full origin-right rounded-full bg-gradient-to-l from-teal-700 via-emerald-500 to-amber-500 will-change-transform dark:from-teal-400 dark:via-emerald-400 dark:to-amber-400"
            style={{ transform: `scaleX(${frame.percent / 100})` }}
          />
        </div>

        <p className="mt-3 text-center text-[11px] font-bold tracking-wide text-stone-400 dark:text-slate-500">
          منهجية البكالوريا: اصطد ← استغل ← اربط
        </p>
      </footer>
    </div>
  );
}
