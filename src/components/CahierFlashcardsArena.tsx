// src/components/CahierFlashcardsArena.tsx
// Official BAC SVT Flashcards Arena powered by SM-2 Spaced Repetition across active visible units.

import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Search,
  Shuffle,
} from 'lucide-react';
import {
  CAHIER_FLASHCARDS,
  OFFICIAL_UNITS,
  OFFICIAL_UNIT_MAP,
  getCahierSm2Summary,
  mapLegacyUnitIdToOfficial,
  mapOfficialUnitToPlateUnit,
  type FlashcardSource,
} from '../lib/cahierCorpus';
import {
  formatLastReviewedAr,
  formatSm2IntervalAr,
  type CurriculumProgress,
  type UnitId,
} from '../lib/curriculumEngine';
import type { QualiteSm2 } from '../lib/sm2';
import { getTaalamItemPlate } from '../lib/drillVisuals';
import { CaptainAvatar } from './CaptainCoach';
import BoutonMorchid from './BoutonMorchid';
import { CompactPlateStrip } from './PlateLightbox';
import { playRevisionAlertSound } from '../lib/revisionAlertSound';

import {
  DOMAIN_MAP,
  DOMAIN_OFFICIAL_UNIT_NUMS,
  getAllowedOfficialUnitNums,
  type ProgramPhaseScope,
} from '../lib/programPhases';

interface CahierFlashcardsArenaProps {
  initialLegacyUnit: UnitId | 'all';
  phaseScope?: ProgramPhaseScope;
  progress: CurriculumProgress;
  onReviewSm2: (cardId: string, quality: QualiteSm2) => void;
}

/**
 * Safely renders inline **bold** segments without raw HTML injection.
 */
function renderBoldLine(line: string) {
  const parts = line.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-extrabold text-teal-800 dark:text-teal-300">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function CahierFlashcardsArena({
  initialLegacyUnit,
  phaseScope,
  progress,
  onReviewSm2,
}: CahierFlashcardsArenaProps) {
  const resolveUnitFromScope = (): number | 'all' => {
    if (phaseScope) {
      const nums = getAllowedOfficialUnitNums(phaseScope.domainId, phaseScope.chapterId);
      return nums.length === 1 ? nums[0] : 'all';
    }
    return mapLegacyUnitIdToOfficial(initialLegacyUnit);
  };

  const [unitId, setUnitId] = useState<number | 'all'>(resolveUnitFromScope);
  const [sourceFilter, setSourceFilter] = useState<FlashcardSource | 'all'>('all');
  const [dueOnly, setDueOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const allowedDomainUnits = useMemo(
    () => (phaseScope ? DOMAIN_OFFICIAL_UNIT_NUMS[phaseScope.domainId] : undefined),
    [phaseScope],
  );

  const visibleUnits = useMemo(
    () =>
      allowedDomainUnits
        ? OFFICIAL_UNITS.filter((u) => allowedDomainUnits.includes(u.unitId))
        : OFFICIAL_UNITS,
    [allowedDomainUnits],
  );

  useEffect(() => {
    setUnitId(resolveUnitFromScope());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialLegacyUnit, phaseScope?.domainId, phaseScope?.chapterId]);

  const unitCounts = useMemo(() => {
    const map: Record<number, number> = {};
    for (const fc of CAHIER_FLASHCARDS) {
      map[fc.unitId] = (map[fc.unitId] ?? 0) + 1;
    }
    return map;
  }, []);

  const visibleUnitsCardCount = useMemo(
    () => visibleUnits.reduce((sum, u) => sum + (unitCounts[u.unitId] ?? 0), 0),
    [visibleUnits, unitCounts],
  );

  const scopedTotalCounts = useMemo(() => {
    const allInScope = getCahierSm2Summary(progress, {
      unitId,
      allowedUnitIds: allowedDomainUnits,
      search,
    }).allItems;
    const hosilaCount = allInScope.filter((item) => item.card.source === 'hosila').length;
    return { total: allInScope.length, hosila: hosilaCount };
  }, [progress, unitId, allowedDomainUnits, search]);

  const sm2Summary = useMemo(
    () =>
      getCahierSm2Summary(progress, {
        unitId,
        allowedUnitIds: allowedDomainUnits,
        source: sourceFilter,
        search,
      }),
    [progress, unitId, allowedDomainUnits, sourceFilter, search],
  );

  const pool = dueOnly ? sm2Summary.dueItems : sm2Summary.allItems;

  useEffect(() => {
    setIndex(0);
    setFlipped(false);
  }, [unitId, allowedDomainUnits, sourceFilter, dueOnly, search]);

  const safeIdx = pool.length > 0 ? index % pool.length : 0;
  const currentEntry = pool[safeIdx];

  const goStep = (delta: number) => {
    if (pool.length === 0) return;
    setFlipped(false);
    setIndex((prev) => (prev + delta + pool.length) % pool.length);
  };

  const jumpRandom = () => {
    if (pool.length <= 1) return;
    setFlipped(false);
    const next = Math.floor(Math.random() * pool.length);
    setIndex(next);
  };

  const handleGrade = (quality: QualiteSm2) => {
    if (!currentEntry) return;
    const isCompletingDueQueue = dueOnly && pool.length === 1 && quality >= 3;
    const isCompletingDeckCycle = !dueOnly && pool.length > 0 && safeIdx === pool.length - 1;
    onReviewSm2(currentEntry.card.id, quality);
    setFlipped(false);
    if (isCompletingDueQueue || isCompletingDeckCycle) {
      playRevisionAlertSound({ context: 'flashcards_deck' });
    }
    if (!dueOnly) {
      setIndex((prev) => (prev + 1) % pool.length);
    } else if (quality < 3 && pool.length > 1) {
      setIndex((prev) => (prev + 1) % pool.length);
    }
  };

  return (
    <section
      aria-label="فلاش كارد التكرار النشط SM-2"
      data-testid="cahier-flashcards-arena"
      className="w-full space-y-3"
    >
      {/* Compact Unit, Source & SM-2 Filter Bar */}
      <div className="rounded-2xl border border-stone-200 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <label htmlFor="fc-unit-select" className="sr-only">
              تصفية البطاقات حسب الوحدة
            </label>
            <select
              id="fc-unit-select"
              data-testid="flashcards-unit-select"
              value={unitId === 'all' ? 'all' : String(unitId)}
              onChange={(e) =>
                setUnitId(e.target.value === 'all' ? 'all' : Number(e.target.value))
              }
              className="min-h-[38px] w-full cursor-pointer truncate rounded-xl border border-stone-300 bg-stone-50 px-3 py-1.5 text-xs font-extrabold text-stone-900 focus:border-teal-600 focus:outline-none sm:w-[245px] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value="all">
                {phaseScope
                  ? `كل وحدات ${DOMAIN_MAP[phaseScope.domainId].codeAr} (${visibleUnitsCardCount} بطاقة)`
                  : `كل الوحدات (${visibleUnitsCardCount} بطاقة)`}
              </option>
              {visibleUnits.map((u) => (
                <option key={u.unitId} value={String(u.unitId)}>
                  و{u.unitId} · {u.titre} ({unitCounts[u.unitId] ?? 0})
                </option>
              ))}
            </select>

            <div
              role="group"
              aria-label="مصدر البطاقات"
              className="inline-flex max-w-full flex-wrap rounded-xl border border-stone-200 bg-stone-100 p-0.5 dark:border-slate-700 dark:bg-slate-800"
            >
              <button
                type="button"
                data-testid="fc-source-all"
                aria-pressed={sourceFilter === 'all'}
                onClick={() => setSourceFilter('all')}
                className={`min-h-[32px] cursor-pointer rounded-lg px-2.5 py-1 text-xs font-extrabold transition-colors ${
                  sourceFilter === 'all'
                    ? 'bg-white text-stone-950 shadow-2xs dark:bg-slate-950 dark:text-white'
                    : 'text-stone-600 hover:text-stone-950 dark:hover:text-white dark:text-slate-300'
                }`}
              >
                الكل ({scopedTotalCounts.total})
              </button>
              <button
                type="button"
                data-testid="fc-source-hosila"
                aria-pressed={sourceFilter === 'hosila'}
                onClick={() => setSourceFilter('hosila')}
                className={`inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-extrabold transition-colors ${
                  sourceFilter === 'hosila'
                    ? 'bg-white text-stone-950 shadow-2xs dark:bg-slate-950 dark:text-white'
                    : 'text-stone-600 hover:text-stone-950 dark:hover:text-white dark:text-slate-300'
                }`}
              >
                <BookOpen className="h-3 w-3" aria-hidden="true" />
                <span>حوصلة الكتاب ({scopedTotalCounts.hosila})</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="flashcard-due-only-toggle"
              aria-pressed={dueOnly}
              onClick={() => setDueOnly((v) => !v)}
              className={`min-h-[36px] cursor-pointer rounded-xl border px-3 py-1 text-xs font-extrabold transition-colors ${
                dueOnly
                  ? 'border-amber-400 bg-amber-50 text-amber-900 dark:border-amber-500/50 dark:bg-amber-500/15 dark:text-amber-200'
                  : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100 dark:hover:bg-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              {dueOnly
                ? sm2Summary.totalDueCount > 15
                  ? `جرعة اليوم SM-2 (15 من ${sm2Summary.totalDueCount})`
                  : `المستحقة SM-2 فقط (${sm2Summary.totalDueCount})`
                : sm2Summary.totalDueCount > 15
                  ? 'جرعة اليوم الذكية (15 بطاقة)'
                  : `مستحقة SM-2 (${sm2Summary.totalDueCount})`}
            </button>
          </div>
        </div>

        {/* Search + SM-2 Status Strip */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-2.5 dark:border-slate-800">
          <div className="relative min-w-[200px] flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 right-3 h-3.5 w-3.5 -translate-y-1/2 text-stone-400"
              aria-hidden="true"
            />
            <label htmlFor="fc-search-input" className="sr-only">
              بحث في البطاقات
            </label>
            <input
              id="fc-search-input"
              data-testid="flashcards-search-input"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث بكلمة مفتاحية (مثلاً: ARNm، إنزيم، CMH، غوص...)"
              className="min-h-[34px] w-full rounded-xl border border-stone-200 bg-stone-50 pr-8 pl-3 text-xs font-semibold text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:bg-white dark:focus:bg-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div className="flex items-center gap-2 text-xs font-bold text-stone-500 tabular-nums dark:text-slate-400">
            <span data-testid="flashcards-pool-count">
              المطابق: <strong className="text-stone-900 dark:text-white">{pool.length}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              مثبّتة: <strong className="text-emerald-700 dark:text-emerald-400">{sm2Summary.scheduledCount}</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Empty / All Caught Up State */}
      {!currentEntry && (
        <div className="rounded-2xl border border-emerald-200 bg-white p-6 text-center shadow-xs dark:border-emerald-500/30 dark:bg-slate-900">
          <div className="flex justify-center">
            <CaptainAvatar size="lg" fullBody />
          </div>
          <h3 className="mt-2 text-lg font-extrabold text-stone-950 dark:text-white">
            {dueOnly
              ? 'أنهيت كل البطاقات المستحقة في هذا النطاق!'
              : 'لا توجد بطاقات مطابقة للبحث'}
          </h3>
          <p className="mt-1 text-sm font-medium text-stone-600 dark:text-slate-300">
            {dueOnly && sm2Summary.nextScheduledInDays !== null
              ? `أقرب مراجعة مجدولة حسب SM-2 بعد ${formatSm2IntervalAr(sm2Summary.nextScheduledInDays)}.`
              : 'جرّب تغيير الوحدة أو مسح كلمة البحث.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setDueOnly(false);
              setSearch('');
              setSourceFilter('all');
            }}
            className="mt-4 min-h-[42px] cursor-pointer rounded-xl bg-teal-700 px-5 py-2 text-xs font-extrabold text-white hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950"
          >
            عرض كل البطاقات المتاحة
          </button>
        </div>
      )}

      {/* Active Flashcard */}
      {currentEntry && (
        <div
          data-night-owl-card="true"
          className="space-y-3 rounded-2xl border border-transparent p-0 transition-all [[data-night-owl=true]_&]:p-3.5 sm:[[data-night-owl=true]_&]:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold text-stone-500 tabular-nums dark:text-slate-400">
            <span>
              بطاقة {safeIdx + 1} / {pool.length} · و{currentEntry.card.unitId}:{' '}
              {OFFICIAL_UNIT_MAP[currentEntry.card.unitId]?.titre ?? `الوحدة ${currentEntry.card.unitId}`}
            </span>
            <span className="inline-flex items-center gap-1.5 text-stone-500 dark:text-slate-400">
              <span className="font-bold text-stone-700 dark:text-slate-300">
                {currentEntry.card.source === 'hosila'
                  ? 'حوصلة الكتاب المدرسي'
                  : currentEntry.card.source === 'classic'
                    ? 'بطاقة تلخيص شاملة'
                    : 'بطاقة بنك البكالوريا'}
              </span>
              {currentEntry.record && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    آخر مراجعة: {formatLastReviewedAr(currentEntry.record.last_reviewed_at)}
                  </span>
                </>
              )}
            </span>
          </div>

          {/* Tap-to-Flip Card Surface */}
          <button
            type="button"
            data-testid="flashcard-flip-surface"
            onClick={() => setFlipped((f) => !f)}
            aria-label={
              flipped
                ? 'اقلب البطاقة لعرض السؤال'
                : 'اقلب البطاقة لعرض الجواب الرسمي'
            }
            className={`flex min-h-[220px] w-full cursor-pointer flex-col justify-between rounded-2xl border p-5 text-right shadow-xs transition-colors ${
              flipped
                ? 'border-teal-500 bg-teal-50/50 dark:border-teal-400 dark:bg-teal-950/30'
                : 'border-stone-200 bg-white hover:border-teal-500/50 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
            }`}
          >
            <div className="flex w-full items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-teal-700 dark:text-teal-300">
                {flipped
                  ? 'الجواب الرسمي (قارن بما استرجعته ذهنياً)'
                  : 'السؤال — أجب بصوت عالٍ أو ذهنياً ثم اضغط لكشف الجواب'}
              </span>
              {currentEntry.record && (
                <span className="text-[11px] font-bold text-stone-400 tabular-nums dark:text-slate-500">
                  EF {currentEntry.record.ease.toFixed(2)} · تكرار {currentEntry.record.reps}
                </span>
              )}
            </div>

            {!flipped ? (
              <p className="my-5 text-lg font-extrabold leading-relaxed text-stone-950 sm:text-xl dark:text-white">
                {currentEntry.card.question}
              </p>
            ) : (
              <div className="my-4 space-y-2.5" data-testid="flashcard-answer-content">
                {currentEntry.card.reponses.map((bullet, idx) => (
                  <p
                    key={idx}
                    className={`leading-relaxed ${
                      idx === 0
                        ? 'text-base font-extrabold text-stone-950 sm:text-lg dark:text-white'
                        : 'rounded-xl border border-stone-200/80 bg-white/80 px-3.5 py-2.5 text-sm font-semibold text-stone-700 dark:border-slate-700/80 dark:bg-slate-900/70 dark:text-slate-200'
                    }`}
                  >
                    {renderBoldLine(bullet)}
                  </p>
                ))}
              </div>
            )}

            <span className="text-xs font-bold text-stone-500 dark:text-slate-400">
              {flipped
                ? 'قيّم تذكّرك بالأسفل لتحديد موعد المراجعة القادمة (SM-2)'
                : 'اضغط في أي مكان لكشف الجواب ↻'}
            </span>
          </button>

          {/* Synced Scientific Plate Strip (shown after the question/context) */}
          {(() => {
            const plateUnit = mapOfficialUnitToPlateUnit(currentEntry.card.unitId);
            const cardPlate = getTaalamItemPlate(currentEntry.card.id, plateUnit);
            return (
              <CompactPlateStrip
                plate={cardPlate.plate}
                extraPlates={cardPlate.extraPlates}
                labelAr="الوثيقة العلمية المرافقة للوحدة"
                compact
                testId="taalam-flashcard-plate"
              />
            );
          })()}

          {/* Bottom Tactile Navigation + SM-2 Quality Grading Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => goStep(-1)}
                aria-label="البطاقة السابقة"
                className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-700 hover:bg-stone-100 dark:hover:bg-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <ChevronRight className="h-5 w-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => goStep(1)}
                aria-label="البطاقة التالية"
                className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-700 hover:bg-stone-100 dark:hover:bg-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={jumpRandom}
                aria-label="بطاقة عشوائية"
                title="بطاقة عشوائية"
                className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-700 hover:bg-stone-100 dark:hover:bg-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <Shuffle className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid flex-1 grid-cols-2 gap-1.5 sm:grid-cols-4">
              <button
                type="button"
                data-testid="sm2-grade-1"
                onClick={() => handleGrade(1)}
                className="flex min-h-[46px] cursor-pointer flex-col items-center justify-center rounded-xl border border-rose-200 bg-rose-50/70 px-2.5 py-1.5 text-rose-900 transition-colors hover:bg-rose-100 dark:hover:bg-rose-500/20 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-200"
              >
                <span className="inline-flex items-center gap-1 text-xs font-extrabold">
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  نسيتها
                </span>
                <span className="text-[10px] font-bold opacity-80 tabular-nums">
                  {formatSm2IntervalAr(currentEntry.nextIntervals.again)}
                </span>
              </button>

              <button
                type="button"
                data-testid="sm2-grade-3"
                onClick={() => handleGrade(3)}
                className="flex min-h-[46px] cursor-pointer flex-col items-center justify-center rounded-xl border border-amber-200 bg-amber-50/70 px-2.5 py-1.5 text-amber-950 transition-colors hover:bg-amber-100 dark:hover:bg-amber-500/20 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200"
              >
                <span className="text-xs font-extrabold">صعبة</span>
                <span className="text-[10px] font-bold opacity-80 tabular-nums">
                  بعد {formatSm2IntervalAr(currentEntry.nextIntervals.hard)}
                </span>
              </button>

              <button
                type="button"
                data-testid="sm2-grade-4"
                onClick={() => handleGrade(4)}
                className="flex min-h-[46px] cursor-pointer flex-col items-center justify-center rounded-xl bg-teal-700 px-2.5 py-1.5 text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950"
              >
                <span className="inline-flex items-center gap-1 text-xs font-extrabold">
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  جيدة
                </span>
                <span className="text-[10px] font-bold opacity-90 tabular-nums">
                  بعد {formatSm2IntervalAr(currentEntry.nextIntervals.good)}
                </span>
              </button>

              <button
                type="button"
                data-testid="sm2-grade-5"
                onClick={() => handleGrade(5)}
                className="flex min-h-[46px] cursor-pointer flex-col items-center justify-center rounded-xl border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-emerald-950 transition-colors hover:bg-emerald-100 dark:hover:bg-emerald-500/20 dark:border-emerald-500/40 dark:bg-emerald-500/20 dark:text-emerald-100"
              >
                <span className="text-xs font-extrabold">سهلة جداً</span>
                <span className="text-[10px] font-bold opacity-85 tabular-nums">
                  بعد {formatSm2IntervalAr(currentEntry.nextIntervals.easy)}
                </span>
              </button>
            </div>
          </div>

          {flipped && (
            <div className="flex justify-end">
              <BoutonMorchid
                origine={`cahier-fc-${currentEntry.card.id}`}
                label="اشرح لي هذا المفهوم أكثر يا كوتش سينا"
                question={`في الوحدة ${currentEntry.card.unitId}، اشرح لي: ${currentEntry.card.question}`}
              />
            </div>
          )}
        </div>
      )}
    </section>
  );
}
