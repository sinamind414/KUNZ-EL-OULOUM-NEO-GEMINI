// src/lib/shareCardBurstPhysics.ts
// Deterministic celebratory particle burst generator for the score sharing card
// preview when a student exports/downloads/shares their BAC SVT achievement card.

export type BurstParticleShape = 'ribbon' | 'diamond' | 'spark' | 'circle';

export interface CelebrationBurstParticle {
  id: string;
  /** Starting anchor X in percent (relative to card center overlay). */
  originX: number;
  /** Starting anchor Y in percent (relative to card center overlay). */
  originY: number;
  /** Radial translation delta in px (CSS custom property --burst-tx). */
  tx: number;
  /** Vertical translation delta in px (CSS custom property --burst-ty). */
  ty: number;
  /** Final rotation in degrees (CSS custom property --burst-rot). */
  rotationDeg: number;
  /** Width in px. */
  widthPx: number;
  /** Height in px. */
  heightPx: number;
  /** Staggered start delay in ms. */
  delayMs: number;
  /** Animation duration in ms. */
  durationMs: number;
  /** Curated palette color (teal, emerald, amber, gold, coral, sky). */
  color: string;
  /** Geometric shape of the celebratory confetti piece. */
  shape: BurstParticleShape;
}

const CELEBRATION_PALETTE: readonly string[] = [
  '#0d9488', // teal-600
  '#14b8a6', // teal-500
  '#10b981', // emerald-500
  '#f59e0b', // amber-500
  '#fbbf24', // amber-400
  '#eab308', // yellow-500
  '#0ea5e9', // sky-500
  '#f97316', // orange-500
];

const PARTICLE_SHAPES: readonly BurstParticleShape[] = [
  'ribbon',
  'diamond',
  'spark',
  'circle',
];

/**
 * Simple deterministic PRNG (Mulberry32) so every export burst feels energetic
 * and varied per nonce while remaining 100% deterministic in tests.
 */
function createSeededRng(seed: number): () => number {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates a balanced radial burst of celebratory particles distributed evenly
 * around the 360° perimeter of the score sharing card preview.
 */
export function generateCelebrationBurstParticles(
  seed: number,
  count = 32,
): CelebrationBurstParticle[] {
  const safeCount = Math.max(8, Math.min(48, Math.round(count)));
  const rand = createSeededRng(seed * 2654435761 + 17);
  const particles: CelebrationBurstParticle[] = [];

  for (let i = 0; i < safeCount; i += 1) {
    // Distribute across full 360° circle with organic angular jitter
    const baseAngle = (i / safeCount) * Math.PI * 2;
    const jitter = (rand() - 0.5) * ((Math.PI * 2) / safeCount) * 0.72;
    const angle = baseAngle + jitter;

    // Slight upward celebratory lift so particles arc naturally around the card
    const distance = 92 + rand() * 112;
    const tx = Math.round(Math.cos(angle) * distance);
    const ty = Math.round(Math.sin(angle) * distance - 18);

    const shape = PARTICLE_SHAPES[i % PARTICLE_SHAPES.length];
    const color = CELEBRATION_PALETTE[Math.floor(rand() * CELEBRATION_PALETTE.length)];

    const widthPx =
      shape === 'ribbon'
        ? Math.round(5 + rand() * 4)
        : shape === 'spark'
          ? Math.round(3 + rand() * 2)
          : Math.round(6 + rand() * 4);
    const heightPx =
      shape === 'ribbon'
        ? Math.round(11 + rand() * 7)
        : shape === 'spark'
          ? Math.round(10 + rand() * 6)
          : widthPx;

    // Anchor slightly offset near the card center for a fuller radial burst
    const originX = Math.round(50 + Math.cos(angle) * (8 + rand() * 14));
    const originY = Math.round(48 + Math.sin(angle) * (8 + rand() * 14));

    const spinDirection = rand() > 0.5 ? 1 : -1;
    const rotationDeg = Math.round(spinDirection * (180 + rand() * 340));
    const delayMs = Math.round(rand() * 120);
    const durationMs = Math.round(880 + rand() * 420);

    particles.push({
      id: `burst-${seed}-${i}`,
      originX,
      originY,
      tx,
      ty,
      rotationDeg,
      widthPx,
      heightPx,
      delayMs,
      durationMs,
      color,
      shape,
    });
  }

  return particles;
}

export const SHARE_BURST_TOTAL_DURATION_MS = 1450;
