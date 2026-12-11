// src/components/BeforeAfterCardsPanel.tsx
// Interactive catalog of 30 authentic Algerian BAC SVT ONEC "Avant / Après" cards:
// Covers the 5 Document Analysis Modes, 26 Verbs & ban on « ربما », Scientific Text/Schemas,
// Domain 1 (Proteins/Enzymes/Immunity/Nervous), Domain 2 (Energy), and full Domain 3 Geology.

import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  CircleCheck,
  Search,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  BEFORE_AFTER_CARDS,
  BEFORE_AFTER_CATEGORIES,
  filterBeforeAfterCards,
  type BeforeAfterCategoryId,
} from '../lib/beforeAfterCards';
import { readEncryptedStorage, writeEncryptedStorage } from '../lib/secureLocalStorage';

const MASTERED_STORAGE_KEY = 'kunz_before_after_mastered_v1';

function loadMasteredIds(): string[] {
  if (typeof window === 'undefined') return [];
  const res = readEncryptedStorage<string[]>(MASTERED_STORAGE_KEY);
  return res.ok && Array.isArray(res.data) ? res.data : [];
}

export function BeforeAfterCardsPanel() {
  const [category, setCategory] = useState<BeforeAfterCategoryId | 'all'>('all');
  const [query, setQuery] = useState('');
  const [masteredIds, setMasteredIds] = useState<string[]>(() => loadMasteredIds());

  const filteredCards = useMemo(
    () => filterBeforeAfterCards(category, query),
    [category, query],
  );

  const masteredSet = useMemo(() => new Set(masteredIds), [masteredIds]);
  const masteredCount = masteredIds.length;
  const totalCount = BEFORE_AFTER_CARDS.length;

  const toggleMastered = (cardId: string) => {
    setMasteredIds((prev) => {
      const next = prev.includes(cardId)
        ? prev.filter((id) => id !== cardId)
        : [...prev, cardId];
      if (typeof window !== 'undefined') {
        writeEncryptedStorage(MASTERED_STORAGE_KEY, next);
      }
      return next;
    });
  };

  return (
    <section
      dir="rtl"
      data-testid="before-after-cards-panel"
      className="space-y-4"
    >
      {/* HEADER + PROGRESS SUMMARY */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900">
        <div>
          <div className="flex items-center gap-2 text-xs font-extrabold text-teal-800 dark:text-teal-300">
            <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>خزينة المقارنة البصرية الصادمة · باريم ONEC الرسمي</span>
          </div>
          <h3 className="mt-0.5 text-lg font-black text-stone-900 dark:text-white">
            30 بطاقة «قبل / بعد» (أنماط التحليل الخمسة + الجيولوجيا الكاملة)
          </h3>
          <p className="mt-0.5 text-xs font-medium text-stone-600 dark:text-slate-400">
            قارن إجابة التلميذ التي تُسقط العلامة بالإجابة النموذجية المصحَّحة، واضغط «أتقنتها» بعد حفظ القاعدة.
          </p>
        </div>

        <div className="flex items-center gap-3 self-start rounded-2xl border border-teal-200 bg-teal-50/80 px-4 py-2.5 sm:self-center dark:border-teal-500/30 dark:bg-teal-950/35">
          <div className="text-right">
            <div className="text-[11px] font-bold text-teal-800 dark:text-teal-300">
              البطاقات المتقنة
            </div>
            <div
              data-testid="before-after-mastered-count"
              className="text-base font-black tabular-nums text-teal-950 dark:text-teal-100"
            >
              {masteredCount} / {totalCount}
            </div>
          </div>
        </div>
      </div>

      {/* CATEGORY FILTER TABS + SEARCH */}
      <div className="space-y-2.5">
        <div
          className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-stone-200 bg-stone-50 p-1.5 dark:border-slate-800 dark:bg-slate-950/60"
          role="tablist"
          aria-label="تصنيفات بطاقات قبل وبعد"
        >
          <button
            type="button"
            role="tab"
            aria-selected={category === 'all'}
            data-testid="ba-filter-all"
            onClick={() => setCategory('all')}
            className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-extrabold transition-colors ${
              category === 'all'
                ? 'bg-teal-700 text-white dark:bg-teal-500 dark:text-slate-950'
                : 'text-stone-700 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            الكل ({totalCount})
          </button>
          {BEFORE_AFTER_CATEGORIES.map((cat) => {
            const active = category === cat.id;
            const catCount = BEFORE_AFTER_CARDS.filter((c) => c.category === cat.id).length;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`ba-filter-${cat.id}`}
                onClick={() => setCategory(cat.id)}
                className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-extrabold transition-colors ${
                  active
                    ? 'bg-teal-700 text-white dark:bg-teal-500 dark:text-slate-950'
                    : 'text-stone-700 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {cat.shortAr} ({catCount})
              </button>
            );
          })}
        </div>

        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-stone-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            data-testid="before-after-search-input"
            placeholder="ابحث داخل الـ 30 بطاقة (مثال: ربما، غوص، أوفيوليت، منحنى، جدول، ماربروك)..."
            className="w-full rounded-2xl border border-stone-200 bg-white py-2.5 pr-10 pl-4 text-sm font-medium text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
          />
        </div>
      </div>

      {/* CARDS LIST */}
      {filteredCards.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 bg-stone-50 p-8 text-center text-sm font-bold text-stone-600 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-400">
          لا توجد بطاقة مطابقة لبحثك. جرّب كلمة أخرى أو اختر «الكل».
        </div>
      ) : (
        <div className="space-y-3" data-testid="before-after-cards-grid">
          {filteredCards.map((card) => {
            const isMastered = masteredSet.has(card.id);
            return (
              <article
                key={card.id}
                data-testid={`before-after-card-${card.id}`}
                className={`rounded-2xl border p-4 transition-colors ${
                  isMastered
                    ? 'border-emerald-300 bg-emerald-50/35 dark:border-emerald-500/40 dark:bg-emerald-950/20'
                    : 'border-stone-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                }`}
              >
                {/* CARD HEADER */}
                <div className="flex flex-wrap items-start justify-between gap-2 pb-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold text-teal-800 dark:text-teal-300">
                      <span className="tabular-nums">بطاقة #{card.number}</span>
                      {card.docModeAr && (
                        <>
                          <span className="text-stone-300 dark:text-slate-700">·</span>
                          <span>{card.docModeAr}</span>
                        </>
                      )}
                      <span className="text-stone-300 dark:text-slate-700">·</span>
                      <span className="text-emerald-700 dark:text-emerald-300">
                        تُنقذ {card.pointsSavedAr}
                      </span>
                    </div>
                    <h4 className="mt-1 text-sm font-black text-stone-900 sm:text-base dark:text-white">
                      {card.titleAr}
                    </h4>
                  </div>

                  <button
                    type="button"
                    data-testid={`ba-master-toggle-${card.id}`}
                    onClick={() => toggleMastered(card.id)}
                    className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition-colors ${
                      isMastered
                        ? 'border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700'
                        : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-teal-500 hover:text-teal-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-teal-400'
                    }`}
                  >
                    {isMastered ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>متقَنة</span>
                      </>
                    ) : (
                      <>
                        <CircleCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>أتقنتها</span>
                      </>
                    )}
                  </button>
                </div>

                {/* ROUGE VS VERT SIDE-BY-SIDE */}
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div className="rounded-xl border border-rose-200 bg-rose-50/75 p-3.5 dark:border-rose-500/30 dark:bg-rose-950/30">
                    <div className="mb-1.5 flex items-center gap-1.5 text-xs font-black text-rose-800 dark:text-rose-300">
                      <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>قبل · إجابة تُسقط العلامة</span>
                    </div>
                    <p className="text-sm leading-relaxed font-semibold text-rose-950 dark:text-rose-100">
                      {card.beforeWrongAr}
                    </p>
                  </div>

                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/75 p-3.5 dark:border-emerald-500/30 dark:bg-emerald-950/30">
                    <div className="mb-1.5 flex items-center gap-1.5 text-xs font-black text-emerald-800 dark:text-emerald-300">
                      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>بعد · صياغة ONEC الكاملة</span>
                    </div>
                    <p className="text-sm leading-relaxed font-semibold text-emerald-950 dark:text-emerald-100">
                      {card.afterOnecAr}
                    </p>
                  </div>
                </div>

                {/* GOLDEN 1-LINE RULE */}
                <div className="mt-3 rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-xs font-extrabold text-stone-800 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-200">
                  <span className="text-teal-700 dark:text-teal-300">القاعدة في سطر: </span>
                  {card.oneLineRuleAr}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
