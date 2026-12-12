// src/components/BacPredictionsPanel.tsx
// "توقّعات الباك (2013–2026)" panel inside ManhadjiyaView.
// Pairs instant local search across the curated 2013–2026 recurring BAC SVT
// methodological questions archive with live Google Search Grounding via
// POST /api/bac-predictions/search (server-side Gemini).

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Globe,
  Loader2,
  Search,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  BAC_PREDICTIONS_2013_2026,
  BAC_PREDICTION_QUICK_QUERIES,
  filterBacPredictions,
  type BacPredictionQuestion,
  type PredictionDomainId,
  type PredictionExerciseRank,
} from '../data/bacPredictions2013_2026';
import BoutonMorchid from './BoutonMorchid';
import { resolveLicenseApiUrl } from '../lib/apkNetworkUtils';

interface LiveSearchSource {
  title: string;
  uri: string;
}

interface LiveSearchResult {
  query: string;
  summary: string;
  sources: LiveSearchSource[];
  searchQueries: string[];
  searchedAtIso: string;
}

const DOMAIN_OPTIONS: readonly { id: PredictionDomainId; labelAr: string }[] = [
  { id: 'all', labelAr: 'كل المجالات' },
  { id: 'd1', labelAr: 'المجال 1 · البروتينات' },
  { id: 'd2', labelAr: 'المجال 2 · الطاقة' },
  { id: 'd3', labelAr: 'المجال 3 · التكتونية' },
];

const EXERCISE_OPTIONS: readonly { id: PredictionExerciseRank; labelAr: string }[] = [
  { id: 'all', labelAr: 'كل التمارين' },
  { id: 'ex1', labelAr: 'التمرين 1 (5 ن)' },
  { id: 'ex2', labelAr: 'التمرين 2 (7 ن)' },
  { id: 'ex3', labelAr: 'التمرين 3 (8 ن)' },
];

function getLikelihoodBadgeClass(likelihood: BacPredictionQuestion['likelihood']): string {
  switch (likelihood) {
    case 'certain':
      return 'border-emerald-300/80 bg-emerald-50 text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300';
    case 'very_high':
      return 'border-teal-300/80 bg-teal-50 text-teal-900 dark:border-teal-500/40 dark:bg-teal-500/15 dark:text-teal-300';
    case 'high':
      return 'border-amber-300/80 bg-amber-50 text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300';
    default:
      return 'border-stone-300 bg-stone-100 text-stone-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300';
  }
}

/** Safely renders inline **bold** segments without raw HTML injection. */
function renderInlineBold(text: string) {
  const segments = text.split(/(\*\*[^*]+\*\*)/g);
  return segments.map((seg, idx) => {
    if (seg.startsWith('**') && seg.endsWith('**') && seg.length > 4) {
      return (
        <strong key={idx} className="font-extrabold text-stone-950 dark:text-white">
          {seg.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{seg}</span>;
  });
}

function LiveSummaryMarkdown({ text }: { text: string }) {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  return (
    <div className="space-y-2 text-xs leading-relaxed text-stone-800 sm:text-sm dark:text-slate-200">
      {lines.map((line, i) => {
        const cleaned = line.replace(/^#{1,4}\s*/, '');
        const isBullet = /^[-*•]\s+/.test(cleaned);
        if (isBullet) {
          return (
            <div key={i} className="flex items-start gap-2 pr-1">
              <span
                className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-600 dark:bg-teal-400"
                aria-hidden="true"
              />
              <p className="min-w-0 flex-1">{renderInlineBold(cleaned.replace(/^[-*•]\s+/, ''))}</p>
            </div>
          );
        }
        return (
          <p key={i} className="leading-relaxed">
            {renderInlineBold(cleaned)}
          </p>
        );
      })}
    </div>
  );
}

export function BacPredictionsPanel() {
  const [query, setQuery] = useState('');
  const [domain, setDomain] = useState<PredictionDomainId>('all');
  const [exerciseRank, setExerciseRank] = useState<PredictionExerciseRank>('all');
  const [expandedId, setExpandedId] = useState<string | null>(
    BAC_PREDICTIONS_2013_2026[0]?.id ?? null,
  );

  const [isSearchingLive, setIsSearchingLive] = useState(false);
  const [liveResult, setLiveResult] = useState<LiveSearchResult | null>(null);
  const [liveError, setLiveError] = useState<string | null>(null);
  const searchAbortRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      searchAbortRef.current?.abort();
      searchAbortRef.current = null;
    };
  }, []);

  const filteredItems = useMemo(
    () => filterBacPredictions(BAC_PREDICTIONS_2013_2026, { query, domain, exerciseRank }),
    [query, domain, exerciseRank],
  );

  const runLiveSearch = async (overrideQuery?: string) => {
    const activeQuery = (overrideQuery ?? query).trim();
    if (activeQuery.length < 2) {
      setLiveError('اكتب موضوعاً أو كلمة مفتاحية (مثل: الإنزيمات، النص العلمي، LT4) ثم اضغط بحث.');
      return;
    }

    // Cancel any previous in-flight request before launching a fresh search
    searchAbortRef.current?.abort();
    const controller = new AbortController();
    searchAbortRef.current = controller;

    setLiveError(null);
    setIsSearchingLive(true);

    const domainMeta = DOMAIN_OPTIONS.find((d) => d.id === domain);
    const exerciseMeta = EXERCISE_OPTIONS.find((e) => e.id === exerciseRank);

    // VAGUE 3b (APK WEBVIEW) — la recherche en ligne exige le réseau.
    // Hors ligne : court-circuit IMMÉDIAT (aucun timeout de 25 s à attendre)
    // avec un message arabe clair ; l'archive locale 2013–2026 reste utilisable.
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setIsSearchingLive(false);
      setLiveError(
        'تعذّر إجراء البحث في التوقّعات عبر الإنترنت: لا يوجد اتصال بالإنترنت. استعمل البحث المحلي في الأرشيف 2013–2026.',
      );
      return;
    }
    const searchUrlRes = resolveLicenseApiUrl('/api/bac-predictions/search');
    if (!searchUrlRes.ok) {
      setIsSearchingLive(false);
      setLiveError(
        `تعذّر إجراء البحث في التوقّعات عبر الإنترنت: ${searchUrlRes.error}`,
      );
      return;
    }

    const timeoutId = window.setTimeout(() => controller.abort(), 25_000);

    try {
      const response = await fetch(searchUrlRes.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: activeQuery,
          domainAr: domain === 'all' ? '' : domainMeta?.labelAr ?? '',
          exerciseAr: exerciseRank === 'all' ? '' : exerciseMeta?.labelAr ?? '',
        }),
        signal: controller.signal,
      });

      const payload = (await response.json().catch(() => ({}))) as {
        summary?: string;
        sources?: LiveSearchSource[];
        searchQueries?: string[];
        searchedAtIso?: string;
        error?: string;
      };

      if (!mountedRef.current || searchAbortRef.current !== controller) return;

      if (!response.ok || !payload.summary) {
        setLiveResult(null);
        setLiveError(
          payload.error ||
            'تعذّر إتمام البحث المباشر الآن. يمكنك الاعتماد على نتائج الأرشيف أدناه.',
        );
        return;
      }

      setLiveResult({
        query: activeQuery,
        summary: payload.summary,
        sources: Array.isArray(payload.sources) ? payload.sources : [],
        searchQueries: Array.isArray(payload.searchQueries) ? payload.searchQueries : [],
        searchedAtIso: payload.searchedAtIso ?? new Date().toISOString(),
      });
    } catch (err) {
      if (!mountedRef.current || searchAbortRef.current !== controller) return;
      const isTimeoutOrAbort = err instanceof DOMException && err.name === 'AbortError';
      setLiveResult(null);
      setLiveError(
        isTimeoutOrAbort
          ? 'استغرق البحث المباشر وقتاً أطول من المعتاد. يمكنك التصفح الفوري داخل أرشيف 2013–2026 أدناه.'
          : 'تعذّر الاتصال بخادم البحث المباشر. تحقق من الاتصال أو تصفّح أرشيف 2013–2026 أدناه.',
      );
    } finally {
      window.clearTimeout(timeoutId);
      if (searchAbortRef.current === controller) {
        searchAbortRef.current = null;
      }
      if (mountedRef.current) {
        setIsSearchingLive(false);
      }
    }
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runLiveSearch();
  };

  const handlePickQuickQuery = (q: string) => {
    setQuery(q);
    setLiveError(null);
  };

  return (
    <div
      data-testid="bac-predictions-panel"
      className="space-y-4"
    >
      {/* Anti-Impasse Pedagogical Inspector Disclaimer Banner */}
      <div
        role="note"
        data-testid="bac-predictions-anti-impasse-banner"
        className="flex items-start gap-2.5 rounded-2xl border border-rose-300/80 bg-rose-50/80 p-3.5 text-xs leading-relaxed text-rose-950 dark:border-rose-500/35 dark:bg-rose-950/35 dark:text-rose-100"
      >
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700 dark:text-rose-400" aria-hidden="true" />
        <div className="min-w-0 space-y-0.5">
          <p className="font-extrabold">
            تنبيه بيداغوجي هام (ممنوع الإقصاء / Impasse): التوقّعات استئناسية فقط!
          </p>
          <p className="font-semibold">
            هذا الأرشيف يرصد الأنماط المنهجية المتكررة للتدريب فقط ولا يُغني إطلاقاً عن مراجعة كامل المنهاج الرسمي — إهمال أي وحدة (لا سيما التحولات الطاقوية أو التكتونية/الجيولوجيا) مجازفة خطيرة يوم البكالوريا.
          </p>
        </div>
      </div>

      {/* Top Banner + Search Bar (Instant Archive + Live Google Search Grounding) */}
      <div className="rounded-2xl border border-amber-300/60 bg-amber-50/40 p-3.5 sm:p-4 dark:border-amber-500/30 dark:bg-amber-950/20">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-800 dark:text-amber-300">
              <TrendingUp className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>توقّعات الباك · تحليل بكالوريات 2013–2026</span>
            </div>
            <h2 className="text-sm font-extrabold text-stone-950 sm:text-base dark:text-white">
              ابحث عن أي وحدة أو فعل أدائي للحصول على ملخص أهم الأسئلة المنهجية المتكررة
            </h2>
          </div>
          <span className="rounded-lg border border-amber-300/80 bg-white px-2.5 py-1 text-[11px] font-extrabold text-amber-900 tabular-nums dark:border-amber-500/35 dark:bg-slate-900 dark:text-amber-300">
            2013 — 2026 · {BAC_PREDICTIONS_2013_2026.length} نمط متكرر
          </span>
        </div>

        {/* Search Form */}
        <form onSubmit={handleSearchSubmit} className="mt-3 flex flex-col gap-2 sm:flex-row">
          <div className="relative min-w-0 flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-stone-400 dark:text-slate-500"
              aria-hidden="true"
            />
            <input
              type="text"
              data-testid="bac-predictions-search-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث بالموضوع أو السنة أو الفعل الأدائي (مثلاً: المثبطات، LT4، 2024، النص العلمي)..."
              aria-label="ابحث في توقعات الباك 2013–2026"
              className="min-h-[42px] w-full rounded-xl border border-stone-300 bg-white pr-9 pl-9 text-xs font-semibold text-stone-950 placeholder:text-stone-400 focus:border-teal-600 focus:bg-white focus:outline-none sm:text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-teal-400 dark:focus:bg-slate-900"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setLiveError(null);
                }}
                aria-label="مسح البحث"
                className="absolute top-1/2 left-2.5 flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <button
            type="submit"
            data-testid="bac-predictions-live-search-btn"
            disabled={isSearchingLive}
            className="inline-flex min-h-[42px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 disabled:opacity-60 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
          >
            {isSearchingLive ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>جاري البحث والتلخيص...</span>
              </>
            ) : (
              <>
                <Globe className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>بحث وتلخيص مباشر</span>
              </>
            )}
          </button>
        </form>

        {/* Quick Topic Chips */}
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold text-stone-500 dark:text-slate-400">
            بحث سريع:
          </span>
          {BAC_PREDICTION_QUICK_QUERIES.map((chip) => {
            const active = query.trim() === chip.query;
            return (
              <button
                key={chip.query}
                type="button"
                data-testid={`bac-pred-quick-${chip.query.slice(0, 10)}`}
                onClick={() => handlePickQuickQuery(chip.query)}
                className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
                  active
                    ? 'border-stone-900 bg-stone-900 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                    : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                {chip.labelAr}
              </button>
            );
          })}
        </div>

        {/* Domain & Exercise Type Filters */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-amber-200/70 pt-3 dark:border-amber-500/20">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="تصفية حسب المجال">
            {DOMAIN_OPTIONS.map((opt) => {
              const active = domain === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`bac-pred-domain-${opt.id}`}
                  aria-pressed={active}
                  onClick={() => setDomain(opt.id)}
                  className={`min-h-[30px] cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
                    active
                      ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                      : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {opt.labelAr}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1" role="group" aria-label="تصفية حسب نمط التمرين">
            {EXERCISE_OPTIONS.map((opt) => {
              const active = exerciseRank === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`bac-pred-ex-${opt.id}`}
                  aria-pressed={active}
                  onClick={() => setExerciseRank(opt.id)}
                  className={`min-h-[30px] cursor-pointer rounded-lg border px-2 py-1 text-[11px] font-bold transition-colors ${
                    active
                      ? 'border-stone-900 bg-stone-900 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                      : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {opt.labelAr}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Live Search Error Notice (honest error propagation, never faked) */}
      {liveError && (
        <div
          role="alert"
          data-testid="bac-predictions-live-error"
          className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-bold text-amber-950 dark:border-amber-500/40 dark:bg-amber-950/35 dark:text-amber-200"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden="true" />
          <span className="min-w-0 flex-1">{liveError}</span>
          <button
            type="button"
            onClick={() => setLiveError(null)}
            aria-label="إغلاق التنبيه"
            className="cursor-pointer rounded-md p-0.5 text-amber-800 hover:bg-amber-100 dark:text-amber-300 dark:hover:bg-amber-500/20"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Live Grounded Web Search Summary Card */}
      {liveResult && (
        <section
          aria-label="ملخص البحث المباشر في بكالوريات 2013–2026"
          data-testid="bac-predictions-live-result"
          className="rounded-2xl border border-teal-300/80 bg-teal-50/40 p-4 dark:border-teal-500/35 dark:bg-teal-950/25"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-teal-200/70 pb-2.5 dark:border-teal-500/25">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400" aria-hidden="true" />
              <h3 className="text-sm font-extrabold text-stone-950 dark:text-white">
                ملخص البحث المباشر حول «{liveResult.query}»
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setLiveResult(null)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-stone-200 bg-white px-2 py-1 text-[11px] font-bold text-stone-600 transition-colors hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <X className="h-3 w-3" aria-hidden="true" />
              <span>إغلاق الملخص</span>
            </button>
          </div>

          <LiveSummaryMarkdown text={liveResult.summary} />

          {liveResult.sources.length > 0 && (
            <div className="mt-3.5 border-t border-teal-200/70 pt-3 dark:border-teal-500/25">
              <div className="mb-1.5 text-[11px] font-extrabold text-teal-900 dark:text-teal-300">
                المصادر المستعملة في البحث المباشر:
              </div>
              <div className="flex flex-wrap gap-1.5">
                {liveResult.sources.map((src) => (
                  <a
                    key={src.uri}
                    href={src.uri}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex max-w-full items-center gap-1 rounded-lg border border-teal-300/70 bg-white px-2.5 py-1 text-[11px] font-bold text-teal-900 transition-colors hover:bg-teal-50 dark:border-teal-500/35 dark:bg-slate-900 dark:text-teal-300 dark:hover:bg-teal-500/20"
                  >
                    <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span className="truncate max-w-[220px]">{src.title}</span>
                  </a>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Matching Archive Count */}
      <div className="flex items-center justify-between gap-2 px-0.5 text-xs font-bold text-stone-500 dark:text-slate-400">
        <span data-testid="bac-predictions-count">
          النتائج المطابقة في أرشيف 2013–2026: {filteredItems.length} من{' '}
          {BAC_PREDICTIONS_2013_2026.length}
        </span>
        {(query || domain !== 'all' || exerciseRank !== 'all') && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setDomain('all');
              setExerciseRank('all');
            }}
            className="cursor-pointer font-extrabold text-teal-700 hover:underline dark:text-teal-400"
          >
            إعادة ضبط التصفية
          </button>
        )}
      </div>

      {/* Curated 2013-2026 Recurring Methodological Question Cards */}
      {filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-stone-50/70 p-5 text-center dark:border-slate-700 dark:bg-slate-900/50">
          <p className="text-sm font-extrabold text-stone-800 dark:text-slate-200">
            لا توجد بطاقة مطابقة في الأرشيف المدمج لعبارة «{query}».
          </p>
          <p className="mt-1 text-xs text-stone-500 dark:text-slate-400">
            اضغط على «بحث وتلخيص مباشر» أعلاه للبحث عبر الويب عن هذا السؤال في بكالوريات 2013–2026.
          </p>
          <button
            type="button"
            onClick={() => void runLiveSearch()}
            disabled={isSearchingLive}
            className="mt-3 inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
          >
            <Globe className="h-3.5 w-3.5" aria-hidden="true" />
            <span>بحث مباشر الآن عن «{query}»</span>
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredItems.map((item) => {
            const isOpen = expandedId === item.id;
            return (
              <article
                key={item.id}
                data-testid={`bac-prediction-card-${item.id}`}
                className="overflow-hidden rounded-2xl border border-stone-200 bg-white transition-colors dark:border-slate-800 dark:bg-slate-900"
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setExpandedId(isOpen ? null : item.id)}
                  className="flex w-full cursor-pointer items-start justify-between gap-3 p-3.5 text-right transition-colors hover:bg-stone-50 sm:p-4 dark:hover:bg-slate-800/70"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-extrabold">
                      <span
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 ${getLikelihoodBadgeClass(
                          item.likelihood,
                        )}`}
                      >
                        {item.likelihoodLabelAr}
                      </span>
                      <span className="rounded-md border border-stone-200 bg-stone-50 px-2 py-0.5 text-stone-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        {item.exerciseBadgeAr}
                      </span>
                      <span className="text-stone-500 dark:text-slate-400">
                        {item.unitLabelAr}
                      </span>
                    </div>

                    <h3 className="text-sm font-extrabold leading-snug text-stone-950 sm:text-base dark:text-white">
                      {item.titleAr}
                    </h3>

                    <p className="text-xs font-medium text-stone-600 dark:text-slate-400">
                      {item.recurrenceLabelAr}
                    </p>
                  </div>

                  <span className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-stone-200 bg-stone-50 text-stone-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-4 w-4" aria-hidden="true" />
                    )}
                  </span>
                </button>

                {isOpen && (
                  <div className="space-y-3 border-t border-stone-200/80 bg-stone-50/40 p-3.5 sm:p-4 dark:border-slate-800 dark:bg-slate-950/40">
                    {/* Years Appeared */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-extrabold text-stone-500 dark:text-slate-400">
                        الدورات (2013–2026):
                      </span>
                      {item.years.map((yr) => (
                        <span
                          key={yr}
                          dir="ltr"
                          className="rounded-md border border-stone-200 bg-white px-2 py-0.5 font-mono text-[11px] font-extrabold text-stone-800 tabular-nums dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                        >
                          {yr}
                        </span>
                      ))}
                    </div>

                    {/* Typical Consigne + Summary */}
                    <div className="rounded-xl border border-stone-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                      <div className="text-[11px] font-extrabold text-teal-800 dark:text-teal-300">
                        صيغة التعليمة المتكررة:
                      </div>
                      <p className="mt-1 text-xs font-bold leading-relaxed text-stone-900 sm:text-sm dark:text-white">
                        «{item.typicalConsigneAr}»
                      </p>
                      <p className="mt-1.5 text-xs leading-relaxed text-stone-600 dark:text-slate-300">
                        {item.summaryAr}
                      </p>
                    </div>

                    {/* 3 Official Scoring Steps */}
                    <div className="space-y-1.5">
                      <div className="text-xs font-extrabold text-stone-900 dark:text-white">
                        ملخص خطوات الإجابة النموذجية للتنقيط:
                      </div>
                      <ul className="space-y-1.5">
                        {item.scoringStepsAr.map((step, idx) => (
                          <li
                            key={idx}
                            className="flex items-start gap-2 rounded-xl border border-stone-200/80 bg-white px-3 py-2 text-xs leading-relaxed text-stone-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
                          >
                            <CheckCircle2
                              className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                              aria-hidden="true"
                            />
                            <span>{step}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Fatal Trap + Next BAC Prediction Angle */}
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div className="rounded-xl border border-rose-200/90 bg-rose-50/70 p-3 dark:border-rose-500/35 dark:bg-rose-950/30">
                        <div className="text-[11px] font-extrabold text-rose-800 dark:text-rose-300">
                          الفخ القاتل الذي يُضيّع النقاط
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-rose-950 dark:text-rose-100">
                          {item.fatalTrapAr}
                        </p>
                      </div>

                      <div className="rounded-xl border border-teal-200/90 bg-teal-50/70 p-3 dark:border-teal-500/35 dark:bg-teal-950/30">
                        <div className="text-[11px] font-extrabold text-teal-800 dark:text-teal-300">
                          زاوية التوقّع المقترحة للبكالوريا
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-teal-950 dark:text-teal-100">
                          {item.predictionAngleAr}
                        </p>
                      </div>
                    </div>

                    {/* Footer Actions: Deep Live Search + Ask Captain */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        disabled={isSearchingLive}
                        onClick={() => {
                          setQuery(item.titleAr);
                          void runLiveSearch(item.titleAr);
                        }}
                        className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg border border-teal-600/35 bg-teal-50 px-3 py-1.5 text-xs font-extrabold text-teal-900 transition-colors hover:bg-teal-100 disabled:opacity-60 dark:border-teal-400/35 dark:bg-teal-500/15 dark:text-teal-200 dark:hover:bg-teal-500/25"
                      >
                        <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>ملخص معمّق بالبحث المباشر</span>
                      </button>

                      <BoutonMorchid
                        origine={`bac-pred-${item.id}`}
                        label="اسأل كوتش سينا عن هذا النمط"
                        question={`اشرح لي منهجية الإجابة النموذجية في الباك حول: ${item.titleAr}`}
                      />
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
