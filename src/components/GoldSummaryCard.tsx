// src/components/GoldSummaryCard.tsx
// Verbatim renderer for a single Résumé d'or du Capitaine (Kunz El Ouloum).
// Preserves every field word-for-word and displays the honest Kunz editorial status.

import {
  AlertTriangle,
  ArrowUpLeft,
  BookOpen,
  CheckCircle2,
  FileText,
  HelpCircle,
  KeyRound,
  SearchCheck,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import {
  getGoldSummaryEditorialStatusAr,
  type GoldSummaryCatalogEntry,
} from '../lib/goldSummariesBridge';
import BoutonMorchid from './BoutonMorchid';

interface GoldSummaryCardProps {
  entry: GoldSummaryCatalogEntry;
  /** Highlight banner when navigated directly from the Capitaine Chatbot */
  fromChatbot?: boolean;
  /** Optional button to jump straight to this lesson in Rubrique 1 (used inside Chatbot) */
  onOpenInLesson?: (entry: GoldSummaryCatalogEntry) => void;
  /** Optional close/collapse handler (used inside LessonsView) */
  onClose?: () => void;
  testId?: string;
}

export function GoldSummaryCard({
  entry,
  fromChatbot = false,
  onOpenInLesson,
  onClose,
  testId,
}: GoldSummaryCardProps) {
  const { summary } = entry;
  const editorial = getGoldSummaryEditorialStatusAr(summary);

  return (
    <article
      data-testid={testId ?? `gold-summary-card-${entry.lessonId}`}
      data-gold-summary-id={entry.lessonId}
      className={`rounded-2xl border p-3.5 shadow-xs transition-colors ${
        fromChatbot
          ? 'border-amber-400 bg-amber-50/45 ring-2 ring-amber-300/60 dark:border-amber-500/70 dark:bg-amber-950/20 dark:ring-amber-500/25'
          : 'border-stone-200 bg-white dark:border-slate-800 dark:bg-slate-900'
      }`}
    >
      {/* Header: Chapter badge + Title + Primary Action */}
      <div className="flex flex-col gap-2.5 border-b border-stone-200/80 pb-2.5 sm:flex-row sm:items-start sm:justify-between dark:border-slate-800">
        <div className="min-w-0 space-y-1 sm:flex-1">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
            <span className="inline-flex items-center gap-1 rounded-md bg-teal-100 px-2 py-0.5 font-extrabold text-teal-900 dark:bg-teal-500/20 dark:text-teal-200">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              <span>ملخص كوتش سينا الذهبي</span>
            </span>
            <span className="rounded-md bg-stone-100 px-2 py-0.5 text-stone-700 dark:bg-slate-800 dark:text-slate-300">
              الوحدة {entry.unitNumber} · {entry.chapterShortAr}
            </span>
            {fromChatbot && (
              <span className="rounded-md bg-amber-200/80 px-2 py-0.5 font-extrabold text-amber-950 dark:bg-amber-500/30 dark:text-amber-100">
                مفتوح من كوتش سينا
              </span>
            )}
          </div>
          <h3 className="text-sm font-extrabold leading-snug text-stone-950 sm:text-base dark:text-white">
            {entry.titleAr}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0">
          {onOpenInLesson && (
            <button
              type="button"
              data-testid={`open-summary-in-lesson-${entry.lessonId}`}
              onClick={() => onOpenInLesson(entry)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-teal-700 px-3 py-1.5 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400 cursor-pointer"
            >
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>اعرض في الدرس</span>
              <ArrowUpLeft className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
          {!onOpenInLesson && (
            <BoutonMorchid
              question={`اشرح لي أكثر هذا الملخص الذهبي: ${entry.titleAr}`}
              origine={`gold-summary-${entry.lessonId}`}
              label="اسأل كوتش سينا"
            />
          )}
          {onClose && (
            <button
              type="button"
              data-testid="close-lesson-gold-summary"
              onClick={onClose}
              aria-label="إغلاق الملخص الذهبي"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-600 transition-colors hover:bg-stone-100 dark:hover:bg-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Verbatim Pedagogical Grid */}
      <div className="mt-2.5 space-y-2.5 text-xs leading-relaxed sm:text-[13px]">
        {/* Mission */}
        <div className="rounded-xl border border-teal-200/70 bg-teal-50/60 px-3 py-2 dark:border-teal-500/25 dark:bg-teal-500/10">
          <div className="mb-0.5 flex items-center gap-1.5 font-extrabold text-teal-900 dark:text-teal-200">
            <Target className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>المهمة (الإشكالية):</span>
          </div>
          <p className="font-semibold text-stone-900 dark:text-slate-100">
            {summary.missionAr}
          </p>
        </div>

        {/* Mechanism Steps */}
        <div>
          <div className="mb-1 font-extrabold text-stone-700 dark:text-slate-300">
            الآلية خطوة بخطوة (خطوات سببية):
          </div>
          <ol className="space-y-1">
            {summary.mechanismAr.map((step, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2 rounded-xl border border-stone-200/80 bg-stone-50/70 px-2.5 py-1.5 dark:border-slate-800 dark:bg-slate-950/60"
              >
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-stone-900 text-[11px] font-extrabold text-white tabular-nums dark:bg-teal-500 dark:text-slate-950">
                  {idx + 1}
                </span>
                <span className="font-medium text-stone-800 dark:text-slate-200">
                  {step}
                </span>
              </li>
            ))}
          </ol>
        </div>

        {/* Evidence + Vocabulary */}
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          <div className="min-w-0 rounded-xl border border-emerald-200/80 bg-emerald-50/60 p-3 dark:border-emerald-500/25 dark:bg-emerald-500/10">
            <div className="mb-1 flex items-center gap-1.5 font-extrabold text-emerald-900 dark:text-emerald-200">
              <SearchCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>الدليل الذي يجب التعرّف عليه:</span>
            </div>
            <p className="font-medium text-stone-800 dark:text-slate-200">
              {summary.evidenceAr}
            </p>
          </div>

          <div className="min-w-0 rounded-xl border border-stone-200 bg-stone-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="mb-1.5 flex items-center gap-1.5 font-extrabold text-stone-700 dark:text-slate-300">
              <KeyRound className="h-3.5 w-3.5 shrink-0 text-teal-700 dark:text-teal-400" aria-hidden="true" />
              <span>المفردات الأساسية:</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {summary.vocabulary.map((term) => (
                <span
                  key={term}
                  className="rounded-md border border-stone-200 bg-white px-2 py-0.5 text-[11px] font-extrabold text-teal-900 dark:border-slate-700 dark:bg-slate-800 dark:text-teal-200"
                >
                  {term}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* BAC Sentence Frame */}
        {summary.bacSentenceFrameAr && (
          <div className="rounded-xl border border-violet-200/80 bg-violet-50/60 p-3 dark:border-violet-500/25 dark:bg-violet-500/10">
            <div className="mb-1 flex items-center gap-1.5 font-extrabold text-violet-900 dark:text-violet-200">
              <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>قالب الجواب (بنية تحريرية لا تصحيح):</span>
            </div>
            <p className="font-semibold text-violet-950 dark:text-violet-100">
              {summary.bacSentenceFrameAr}
            </p>
          </div>
        )}

        {/* Common Error + Recall Question */}
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          <div className="min-w-0 rounded-xl border border-rose-200 bg-rose-50/70 p-3 dark:border-rose-500/30 dark:bg-rose-500/10">
            <div className="mb-1 flex items-center gap-1.5 font-extrabold text-rose-800 dark:text-rose-300">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>الخطأ الشائع يجب تجنّبه:</span>
            </div>
            <p className="font-medium text-rose-950 dark:text-rose-100">
              {summary.commonErrorAr}
            </p>
          </div>

          <div className="min-w-0 rounded-xl border border-amber-200 bg-amber-50/70 p-3 dark:border-amber-500/30 dark:bg-amber-500/10">
            <div className="mb-1 flex items-center gap-1.5 font-extrabold text-amber-900 dark:text-amber-200">
              <HelpCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>سؤال الاسترجاع (أجب دون النظر):</span>
            </div>
            <p className="font-semibold text-amber-950 dark:text-amber-100">
              {summary.recallQuestionAr}
            </p>
          </div>
        </div>

        {/* Editorial Honesty Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-200/70 pt-2.5 text-[11px] text-stone-500 dark:border-slate-800 dark:text-slate-400">
          <span className="inline-flex items-center gap-1 font-bold">
            <CheckCircle2
              className={`h-3.5 w-3.5 shrink-0 ${
                editorial.isReviewed ? 'text-emerald-600' : 'text-amber-600'
              }`}
              aria-hidden="true"
            />
            <span>{editorial.detailAr}</span>
          </span>
          {summary.source?.sourceLabel && (
            <span className="font-semibold">{summary.source.sourceLabel}</span>
          )}
        </div>
      </div>
    </article>
  );
}
