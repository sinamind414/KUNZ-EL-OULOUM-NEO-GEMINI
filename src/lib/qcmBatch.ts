// src/lib/qcmBatch.ts
// Pure deterministic/random batch sampler shared by the corpus and lightweight
// worker-safe sprint builders (no corpus payload imported here).

/**
 * Draws a batch of up to `count` unique items.
 * Uses a deterministic Fisher-Yates shuffle when `seed` is provided (for reproducible tests),
 * or `Math.random` when omitted (for interactive "اسحب 10 أسئلة").
 */
export function drawQcmBatch<T>(pool: readonly T[], count = 10, seed?: number): T[] {
  if (pool.length <= count) return [...pool];
  const copy = [...pool];
  let state = typeof seed === 'number' ? seed >>> 0 : null;
  const nextRand = (): number => {
    if (state === null) return Math.random();
    // Mulberry32 deterministic PRNG
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(nextRand() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy.slice(0, count);
}
