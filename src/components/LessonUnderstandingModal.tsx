// src/components/LessonUnderstandingModal.tsx
// Simple 1-5 star self-assessment popup shown when the student clicks
// «تقييم فهمي» at the end of a lesson.

import { useEffect, useId, useState } from 'react';
import { CheckCircle2, Star, X } from 'lucide-react';
import {
  getUnderstandingRatingLabelAr,
  type UnderstandingRatingValue,
} from '../lib/curriculumEngine';

interface LessonUnderstandingModalProps {
  isOpen: boolean;
  chapterTitleAr: string;
  chapterCodeAr: string;
  initialRating: UnderstandingRatingValue | null;
  onSave: (rating: UnderstandingRatingValue) => void;
  onClose: () => void;
}

const STAR_VALUES: readonly UnderstandingRatingValue[] = [1, 2, 3, 4, 5];

export function LessonUnderstandingModal({
  isOpen,
  chapterTitleAr,
  chapterCodeAr,
  initialRating,
  onSave,
  onClose,
}: LessonUnderstandingModalProps) {
  const titleId = useId();
  const [selected, setSelected] = useState<UnderstandingRatingValue>(
    initialRating ?? 3,
  );
  const [hovered, setHovered] = useState<UnderstandingRatingValue | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setSelected(initialRating ?? 3);
    setHovered(null);
  }, [isOpen, initialRating]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const displayRating = hovered ?? selected;
  const ratingMeta = getUnderstandingRatingLabelAr(displayRating);
  const needsReview = displayRating <= 3;

  return (
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-testid="lesson-understanding-modal"
      className="fixed inset-0 z-[80] flex items-end justify-center bg-stone-950/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md overflow-hidden rounded-t-3xl border border-stone-200 bg-white text-stone-900 shadow-2xl sm:rounded-3xl dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100">
        {/* Header */}
        <header className="flex items-start justify-between gap-3 border-b border-stone-200/80 px-5 py-4 dark:border-slate-800">
          <div className="min-w-0">
            <p className="text-[11px] font-extrabold text-teal-700 dark:text-teal-400">
              {chapterCodeAr} · تقييم ذاتي سريع
            </p>
            <h2
              id={titleId}
              className="mt-0.5 text-base font-extrabold text-stone-950 sm:text-lg dark:text-white"
            >
              كيف تقيّم فهمك لهذا الدرس؟
            </h2>
            <p className="mt-0.5 truncate text-xs font-semibold text-stone-500 dark:text-slate-400">
              {chapterTitleAr}
            </p>
          </div>
          <button
            type="button"
            data-testid="understanding-modal-close"
            onClick={onClose}
            aria-label="إغلاق نافذة تقييم الفهم"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-stone-200 bg-stone-50 text-stone-600 transition-colors hover:bg-stone-100 hover:text-stone-950 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        {/* Body: 1-5 Star Selector */}
        <div className="space-y-4 px-5 py-5">
          <div
            role="radiogroup"
            aria-label="اختر مستوى فهمك من 1 إلى 5 نجوم"
            className="flex items-center justify-center gap-2 py-1"
            onMouseLeave={() => setHovered(null)}
          >
            {STAR_VALUES.map((star) => {
              const filled = star <= displayRating;
              const isSelected = star === selected;
              return (
                <button
                  key={star}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  aria-label={`${star} من 5 نجوم`}
                  data-testid={`understanding-star-${star}`}
                  onMouseEnter={() => setHovered(star)}
                  onFocus={() => setHovered(star)}
                  onBlur={() => setHovered(null)}
                  onClick={() => setSelected(star)}
                  className={`flex h-12 w-12 cursor-pointer items-center justify-center rounded-2xl border transition-colors duration-75 active:scale-95 ${
                    filled
                      ? 'border-amber-300 bg-amber-50 text-amber-500 dark:border-amber-500/50 dark:bg-amber-500/15 dark:text-amber-400'
                      : 'border-stone-200 bg-stone-50 text-stone-300 hover:border-amber-200 hover:text-amber-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-600'
                  }`}
                >
                  <Star
                    className={`h-6 w-6 transition-transform ${
                      filled ? 'scale-105 fill-current' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>

          {/* Dynamic Rating Feedback Box */}
          <div
            data-testid="understanding-rating-feedback"
            className={`rounded-2xl border p-3.5 text-center transition-colors ${
              needsReview
                ? 'border-amber-200 bg-amber-50/75 dark:border-amber-500/35 dark:bg-amber-950/25'
                : 'border-emerald-200 bg-emerald-50/75 dark:border-emerald-500/35 dark:bg-emerald-950/25'
            }`}
          >
            <div className="flex items-center justify-center gap-1.5 text-sm font-extrabold text-stone-950 dark:text-white">
              <span dir="ltr" className="font-mono tabular-nums">
                {displayRating}/5
              </span>
              <span aria-hidden="true">·</span>
              <span>{ratingMeta.labelAr}</span>
            </div>
            <p className="mt-1 text-xs font-semibold leading-relaxed text-stone-600 dark:text-slate-300">
              {ratingMeta.hintAr}
            </p>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              data-testid="understanding-save-btn"
              onClick={() => onSave(selected)}
              className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>حفظ التقييم ({selected}/5)</span>
            </button>
            <button
              type="button"
              data-testid="understanding-cancel-btn"
              onClick={onClose}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-xl border border-stone-200 bg-stone-50 px-4 py-2.5 text-xs font-extrabold text-stone-700 transition-colors hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              إلغاء
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
