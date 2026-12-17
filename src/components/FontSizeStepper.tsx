// src/components/FontSizeStepper.tsx
// Passe 2 (Concept 3 — Confort visuel Youcef) : contrôle rapide أ- / أ+
// de la taille de police, cibles tactiles 44×44 px minimum, plancher
// typographique text-xs (12 px). État borné : désactivé aux extrémités
// (couleurs opaques sémantiques, jamais d'opacité réduite sur le texte).

import {
  FONT_SCALE_LABELS_AR,
  type FontScaleLevel,
} from '../lib/fontScaleMode';

export interface FontSizeStepperProps {
  fontScaleLevel: FontScaleLevel;
  onStepFontScale: (delta: 1 | -1) => void;
  /** Préfixe aria-label contextuel (ex. « من شريط قراءة المنهجية »). */
  contextLabelAr?: string;
}

const BTN_BASE =
  'inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-xl border px-2.5 text-sm font-black transition-colors';

export function FontSizeStepper({
  fontScaleLevel,
  onStepFontScale,
  contextLabelAr,
}: FontSizeStepperProps) {
  const atMin = fontScaleLevel === 'normal';
  const atMax = fontScaleLevel === 'xlarge';
  const suffix = contextLabelAr ? ` ${contextLabelAr}` : '';
  return (
    <div
      className="flex shrink-0 items-center gap-1.5"
      role="group"
      aria-label={`حجم الخط${suffix}`}
      data-testid="font-size-stepper"
    >
      <button
        type="button"
        data-testid="font-size-decrease-btn"
        disabled={atMin}
        onClick={() => onStepFontScale(-1)}
        aria-label={`تصغير الخط${suffix}`}
        className={`${BTN_BASE} ${
          atMin
            ? 'cursor-not-allowed border-stone-200 bg-stone-50 text-stone-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
            : 'border-stone-300 bg-white text-stone-800 hover:bg-stone-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700'
        }`}
      >
        <span aria-hidden="true">أ-</span>
      </button>
      <span
        className="min-w-[3.5rem] text-center text-xs font-extrabold text-stone-600 tabular-nums dark:text-slate-300"
        aria-live="polite"
      >
        {FONT_SCALE_LABELS_AR[fontScaleLevel]}
      </span>
      <button
        type="button"
        data-testid="font-size-increase-btn"
        disabled={atMax}
        onClick={() => onStepFontScale(1)}
        aria-label={`تكبير الخط${suffix}`}
        className={`${BTN_BASE} ${
          atMax
            ? 'cursor-not-allowed border-stone-200 bg-stone-50 text-stone-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
            : 'border-stone-300 bg-white text-stone-800 hover:bg-stone-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700'
        }`}
      >
        <span aria-hidden="true">أ+</span>
      </button>
    </div>
  );
}
