// src/components/CapitaineGoldSummariesPanel.tsx
// Searchable, domain-filterable catalog of all 74 verbatim Résumés d'or du Capitaine
// embedded inside CapitaineChatDrawer with 1-click jump to the exact lesson in LessonsView.

import { useMemo, useState } from 'react';
import {
  ArrowUpLeft,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Loader2,
  MessageSquare,
  Search,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { DomainId } from '../data/nationalProgramData';
import {
  GOLD_SUMMARY_CATALOG,
  searchGoldSummaries,
  type GoldSummaryCatalogEntry,
  type LessonGoldTarget,
} from '../lib/goldSummariesBridge';
import { useArabicVoiceOver } from '../lib/arabicTts';
import { buildGoldSummarySpeechText } from '../lib/ttsKey';
import { GoldSummaryCard } from './GoldSummaryCard';

interface CapitaineGoldSummariesPanelProps {
  onOpenInLesson: (target: LessonGoldTarget) => void;
  onAskAboutSummary: (question: string) => void;
}

const DOMAIN_FILTERS: Array<{ id: DomainId | 'all'; labelAr: string }> = [
  { id: 'all', labelAr: `الكل (${GOLD_SUMMARY_CATALOG.length})` },
  { id: 'd1', labelAr: 'المجال 1 · البروتينات' },
  { id: 'd2', labelAr: 'المجال 2 · الطاقة' },
  { id: 'd3', labelAr: 'المجال 3 · الجيولوجيا' },
];

export default function CapitaineGoldSummariesPanel({
  onOpenInLesson,
  onAskAboutSummary,
}: CapitaineGoldSummariesPanelProps) {
  const [query, setQuery] = useState('');
  const [domainFilter, setDomainFilter] = useState<DomainId | 'all'>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const tts = useArabicVoiceOver();

  const filtered = useMemo(
    () => searchGoldSummaries(query, domainFilter),
    [query, domainFilter],
  );

  const triggerOpenLesson = (entry: GoldSummaryCatalogEntry) => {
    onOpenInLesson({
      domainId: entry.domainId,
      chapterId: entry.chapterId,
      goldSummaryId: entry.lessonId,
    });
  };

  return (
    <div
      data-testid="capitaine-gold-summaries-panel"
      className="flex h-full min-h-0 flex-col overflow-hidden rounded-3xl border border-[#e2dabf]/70 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900"
    >
      {/* Header + Search + Domain Filter */}
      <div className="shrink-0 space-y-2.5 border-b border-stone-200 bg-amber-50/45 px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <h3 className="text-sm font-extrabold text-stone-950 dark:text-white">
              الملخصات الذهبية لكوتش سينا ({GOLD_SUMMARY_CATALOG.length} ملخصاً)
            </h3>
          </div>
          <span
            data-testid="gold-summaries-result-count"
            className="text-xs font-extrabold text-teal-800 tabular-nums dark:text-teal-300"
          >
            {filtered.length} ملخصاً · اضغط على أي ملخص للمراجعة السريعة هنا عند كوتش سينا
          </span>
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-stone-400"
            aria-hidden="true"
          />
          <input
            type="search"
            data-testid="gold-summaries-search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث بالكلمة المفتاحية (الاستنساخ، كالفن، بنيوف، VIH، المشبك، المغماتيت...)"
            aria-label="ابحث في الملخصات الذهبية لكوتش سينا"
            className="w-full rounded-xl border border-stone-300 bg-white py-2 pr-9 pl-3 text-xs font-semibold text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:outline-none sm:text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        {/* Domain Filter Chips */}
        <div className="flex flex-wrap gap-1.5">
          {DOMAIN_FILTERS.map((f) => {
            const active = domainFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                data-testid={`gold-filter-${f.id}`}
                onClick={() => setDomainFilter(f.id)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-extrabold transition-colors cursor-pointer ${
                  active
                    ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                    : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-100 dark:hover:bg-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                {f.labelAr}
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Catalog List */}
      <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto bg-[#FAFAF9] p-3 sm:p-4 dark:bg-slate-950">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
            <BookOpen className="mb-2 h-8 w-8 text-stone-400" aria-hidden="true" />
            <p className="text-sm font-extrabold text-stone-800 dark:text-slate-200">
              لم نجد ملخصاً مطابقاً لـ «{query}»
            </p>
            <p className="mt-1 text-xs text-stone-500 dark:text-slate-400">
              جرّب كلمة علمية أخرى مثل: الاستنساخ، الإنزيم، المناعة، كالفن، التنفس، بنيوف.
            </p>
          </div>
        ) : (
          filtered.map((entry) => {
            const isExpanded = expandedId === entry.lessonId;
            return (
              <div
                key={entry.lessonId}
                data-testid={`gold-summary-row-${entry.lessonId}`}
                className="rounded-2xl border border-stone-200 bg-white p-3 shadow-2xs transition-colors hover:border-teal-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-teal-500/50"
              >
                <div className="flex flex-col gap-2.5 md:flex-row md:items-start md:justify-between">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : entry.lessonId)}
                    aria-expanded={isExpanded}
                    className="w-full min-w-0 text-right cursor-pointer group md:flex-1"
                    data-testid={`gold-summary-title-btn-${entry.lessonId}`}
                  >
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-stone-500 dark:text-slate-400">
                      <span className="rounded-md bg-teal-50 px-2 py-0.5 font-extrabold text-teal-800 dark:bg-teal-500/15 dark:text-teal-300">
                        الوحدة {entry.unitNumber} · {entry.chapterShortAr}
                      </span>
                      <span className="truncate">{entry.summary.vocabulary.slice(0, 3).join(' · ')}</span>
                    </div>
                    <h4 className="mt-1 text-xs font-extrabold text-stone-950 group-hover:text-teal-700 sm:text-sm dark:text-white dark:group-hover:text-teal-300">
                      {entry.titleAr}
                    </h4>
                    <p className="mt-0.5 line-clamp-2 text-xs text-stone-600 dark:text-slate-400">
                      {entry.summary.missionAr}
                    </p>
                  </button>

                  <div className="flex flex-wrap items-center gap-1.5 md:shrink-0">
                    <button
                      type="button"
                      data-testid={`gold-preview-toggle-${entry.lessonId}`}
                      onClick={() => setExpandedId(isExpanded ? null : entry.lessonId)}
                      aria-expanded={isExpanded}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-xl bg-teal-700 px-2.5 py-1.5 text-[11px] font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 cursor-pointer"
                    >
                      <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isExpanded ? 'إخفاء الملخص' : 'فتح الملخص'}</span>
                      {isExpanded ? (
                        <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </button>

                    <button
                      type="button"
                      data-testid={`gold-open-lesson-${entry.lessonId}`}
                      onClick={() => triggerOpenLesson(entry)}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-stone-300 bg-stone-50 px-2.5 py-1.5 text-[11px] font-extrabold text-stone-700 transition-colors hover:bg-stone-100 dark:hover:bg-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                    >
                      <span>الوحدة</span>
                      <ArrowUpLeft className="h-3 w-3" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      data-testid={`gold-ask-capitaine-${entry.lessonId}`}
                      onClick={() =>
                        onAskAboutSummary(`ملخص ${entry.titleAr}`)
                      }
                      title="اسأل كوتش سينا عن هذا الملخص"
                      aria-label={`اسأل كوتش سينا عن ${entry.titleAr}`}
                      className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-xl border border-amber-300 bg-amber-50 text-amber-900 transition-colors hover:bg-amber-100 dark:hover:bg-amber-500/20 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200 cursor-pointer"
                    >
                      <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="mt-3 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {(() => {
                        const isThisLoading = tts.isLoading && tts.activeId === entry.lessonId;
                        const isThisPlaying = tts.isPlaying && tts.activeId === entry.lessonId;
                        const isThisError = Boolean(tts.error && tts.errorId === entry.lessonId);
                        const summarySpeech = buildGoldSummarySpeechText(entry);
                        return (
                          <>
                            <button
                              type="button"
                              data-testid={`gold-summary-tts-${entry.lessonId}`}
                              onClick={() => void tts.toggle(summarySpeech, entry.lessonId)}
                              aria-pressed={isThisPlaying}
                              className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1 text-xs font-extrabold transition-colors ${
                                isThisPlaying
                                  ? 'border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100 dark:hover:bg-rose-500/20 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200'
                                  : 'border-teal-300 bg-teal-50 text-teal-900 hover:bg-teal-100 dark:hover:bg-teal-500/20 dark:border-teal-500/40 dark:bg-teal-500/15 dark:text-teal-200'
                              }`}
                            >
                              {isThisLoading ? (
                                <>
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                                  <span>جاري تحضير الصوت...</span>
                                </>
                              ) : isThisPlaying ? (
                                <>
                                  <VolumeX className="h-3.5 w-3.5 text-rose-600 dark:text-rose-300" aria-hidden="true" />
                                  <span>إيقاف الصوت</span>
                                </>
                              ) : (
                                <>
                                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>استمع للتفسير</span>
                                </>
                              )}
                            </button>
                            {isThisError && (
                              <span className="text-[11px] font-bold text-rose-700 dark:text-rose-300">
                                {tts.error}
                              </span>
                            )}
                          </>
                        );
                      })()}
                    </div>
                    <GoldSummaryCard
                      entry={entry}
                      onOpenInLesson={triggerOpenLesson}
                      testId={`gold-summary-preview-${entry.lessonId}`}
                    />
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
