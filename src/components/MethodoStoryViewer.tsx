// src/components/MethodoStoryViewer.tsx
// Passe 2 (Concepts 1 & 2) — Story Méthodo finie en 4 cartes plein écran :
//   1. القاعدة الذهبية → 2. الخطوات العملية → 3. الفخ القاتل → 4. مثال تطبيقي موجز
// Barres de progression fines, dénominateur unique « X / 4 », corps des cartes
// plafonné à 85 mots (« عرض الكل » pour le texte complet), conteneur de corps
// `min-h-0 overflow-y-auto` (anti-troncature à 21 px, CRITIQUE), reprise de
// position persistée par le parent, Échap + ✕ 44 px + restitution du focus.

import { useEffect, useId, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, RotateCcw, X } from 'lucide-react';
import type { SilverActionVerb } from '../data/silverMethodologyGuideData';
import {
  METHOD_STORY_TOTAL_CARDS,
  formatStoryCounter,
  type MethodoStoryCard,
} from '../lib/methodoStories';
import { FontSizeStepper } from './FontSizeStepper';
import type { FontScaleLevel } from '../lib/fontScaleMode';

export interface MethodoStoryViewerProps {
  verb: SilverActionVerb;
  cards: MethodoStoryCard[];
  initialCardIndex: number;
  onCardChange: (cardIndex: number) => void;
  onClose: () => void;
  /** Appelé quand l'élève termine la 4e carte (« إنهاء »). */
  onFinish: () => void;
  fontScaleLevel?: FontScaleLevel;
  onStepFontScale?: (delta: 1 | -1) => void;
}

const NAV_BTN =
  'inline-flex min-h-[52px] cursor-pointer items-center justify-center gap-1.5 rounded-2xl px-5 text-sm font-black transition-colors';

export function MethodoStoryViewer({
  verb,
  cards,
  initialCardIndex,
  onCardChange,
  onClose,
  onFinish,
  fontScaleLevel,
  onStepFontScale,
}: MethodoStoryViewerProps) {
  const titleId = useId();
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const [cardIndex, setCardIndex] = useState(() =>
    Math.min(
      METHOD_STORY_TOTAL_CARDS - 1,
      Math.max(0, Math.floor(initialCardIndex)),
    ),
  );
  const [showFull, setShowFull] = useState(false);

  const card = cards[cardIndex];
  const isFirst = cardIndex === 0;
  const isLast = cardIndex === METHOD_STORY_TOTAL_CARDS - 1;

  // Focus : entrée dans le dialogue + restitution au déclencheur à la sortie.
  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    closeBtnRef.current?.focus();
    return () => {
      previouslyFocused?.focus?.();
    };
  }, []);

  // Échap ferme la Story (dialogue modal).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const goTo = (next: number) => {
    const clamped = Math.min(
      METHOD_STORY_TOTAL_CARDS - 1,
      Math.max(0, next),
    );
    setCardIndex(clamped);
    setShowFull(false);
    onCardChange(clamped);
  };

  const handleFinish = () => {
    onFinish();
    onClose();
  };

  const bodyText = showFull ? card.fullBodyAr : card.bodyAr;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-testid="methodo-story-viewer"
      className="fixed inset-0 z-[70] flex flex-col bg-[#FAFAF9] dark:bg-slate-950"
    >
      {/* Barres de progression fines (4 segments) */}
      <div className="flex shrink-0 gap-1.5 px-3 pt-3 sm:px-5" aria-hidden="true">
        {cards.map((c, i) => (
          <span
            key={c.kind}
            className={`h-1 flex-1 rounded-full transition-colors ${
              i <= cardIndex
                ? 'bg-teal-600 dark:bg-teal-400'
                : 'bg-stone-300 dark:bg-slate-700'
            }`}
          />
        ))}
      </div>

      {/* En-tête : verbe + compteur unique + fermeture 44 px */}
      <div className="flex shrink-0 items-center justify-between gap-2 px-3 py-2.5 sm:px-5">
        <div className="min-w-0">
          <p className="truncate text-sm font-black text-stone-950 dark:text-white">
            {verb.verbAr}
          </p>
          <p className="text-xs font-bold text-stone-600 tabular-nums dark:text-slate-300">
            {formatStoryCounter(cardIndex)} · {card.titleAr}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {fontScaleLevel && onStepFontScale && (
            <FontSizeStepper
              fontScaleLevel={fontScaleLevel}
              onStepFontScale={onStepFontScale}
              contextLabelAr="في بطاقة المنهجية"
            />
          )}
          <button
            type="button"
            ref={closeBtnRef}
            data-testid="methodo-story-close-btn"
            onClick={onClose}
            aria-label="إغلاق البطاقة المنهجية"
            className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-700 transition-colors hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Corps de la carte — CRITIQUE : min-h-0 overflow-y-auto (jamais de
          hauteur figée qui tronquerait le texte à « كبير جداً » 21 px). */}
      <div className="flex min-h-0 flex-1 flex-col px-3 pb-3 sm:px-5">
        <div className="flex min-h-0 flex-1 flex-col rounded-3xl border border-stone-200 bg-white p-4 shadow-2xs sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2
            id={titleId}
            className="shrink-0 text-lg font-black text-stone-950 sm:text-xl dark:text-white"
          >
            {card.titleAr}
          </h2>
          <div className="min-h-0 overflow-y-auto mt-3 flex-1">
            <p className="text-base leading-relaxed font-semibold whitespace-pre-line text-stone-800 sm:text-lg dark:text-slate-100">
              {bodyText}
            </p>
            {card.truncated && !showFull && (
              <button
                type="button"
                data-testid="methodo-story-show-all-btn"
                onClick={() => setShowFull(true)}
                className="mt-3 inline-flex min-h-[44px] cursor-pointer items-center rounded-xl px-2 text-sm font-extrabold text-teal-700 underline-offset-4 hover:underline dark:text-teal-300"
              >
                عرض الكل
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Navigation précédent / suivant (≥ 44 px, zones pleines) */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-t border-stone-200 bg-white px-3 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5 dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          data-testid="methodo-story-prev-btn"
          disabled={isFirst}
          onClick={() => goTo(cardIndex - 1)}
          className={`${NAV_BTN} ${
            isFirst
              ? 'cursor-not-allowed border border-stone-200 bg-stone-50 text-stone-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
              : 'border border-stone-300 bg-white text-stone-800 hover:bg-stone-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700'
          }`}
        >
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
          <span>السابق</span>
        </button>

        {!isFirst && (
          <button
            type="button"
            data-testid="methodo-story-restart-btn"
            onClick={() => goTo(0)}
            aria-label="إعادة البطاقة المنهجية من البداية"
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl px-2.5 text-xs font-extrabold text-stone-600 transition-colors hover:bg-stone-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>من البداية</span>
          </button>
        )}

        {isLast ? (
          <button
            type="button"
            data-testid="methodo-story-finish-btn"
            onClick={handleFinish}
            className={`${NAV_BTN} bg-teal-700 text-white hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400`}
          >
            <span>إنهاء</span>
          </button>
        ) : (
          <button
            type="button"
            data-testid="methodo-story-next-btn"
            onClick={() => goTo(cardIndex + 1)}
            className={`${NAV_BTN} bg-teal-700 text-white hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400`}
          >
            <span>التالي</span>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
