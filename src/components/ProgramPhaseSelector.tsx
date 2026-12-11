// src/components/ProgramPhaseSelector.tsx
// Reusable, school-curriculum Phase-by-Phase Selector (المجال 1 -> 2 -> 3 & Official Units 1..11)
// Shared across Taalam (تعلّم) and Manhadjiya (المنهجية) so the student revises strictly
// what they have studied so far in the Algerian 3AS BAC SVT program.

import { useMemo } from 'react';
import { CheckCircle2, Layers, Lock } from 'lucide-react';
import {
  DOMAIN_MAP,
  NATIONAL_DOMAINS,
  getChaptersByDomain,
  getPhaseResourceCounts,
  type ChapterScope,
  type DomainId,
  type ProgramPhaseScope,
} from '../lib/programPhases';
import type { ProgramChapterId } from '../data/nationalProgramData';
import type { UnitId } from '../lib/curriculumEngine';
import {
  ANNUAL_PLAN_PRICE_DZD,
  formatDzd,
  isChapterUnlocked,
  isDomainUnlocked,
  type SubscriptionState,
} from '../lib/subscriptionEngine';

interface ProgramPhaseSelectorProps {
  scope: ProgramPhaseScope;
  onChangeScope: (next: ProgramPhaseScope) => void;
  allowedDomains?: DomainId[];
  allowedChapterIds?: ProgramChapterId[];
  completedLessons?: UnitId[];
  subscriptionState?: SubscriptionState;
  onRequestUnlockChapter?: (chapterId: ProgramChapterId) => void;
  context: 'taalam' | 'manhadjiya';
  variant?: 'card' | 'compact';
  testIdPrefix?: string;
}

export function ProgramPhaseSelector({
  scope,
  onChangeScope,
  allowedDomains = ['d1', 'd2', 'd3'],
  allowedChapterIds,
  completedLessons = [],
  subscriptionState,
  onRequestUnlockChapter,
  context,
  variant = 'card',
  testIdPrefix = 'phase-selector',
}: ProgramPhaseSelectorProps) {
  const visibleDomains = useMemo(
    () => NATIONAL_DOMAINS.filter((d) => allowedDomains.includes(d.id)),
    [allowedDomains],
  );

  const activeDomain = DOMAIN_MAP[scope.domainId] ?? visibleDomains[0] ?? NATIONAL_DOMAINS[0];
  const domainChapters = useMemo(() => {
    const all = getChaptersByDomain(activeDomain.id);
    if (!allowedChapterIds || allowedChapterIds.length === 0) return all;
    const filtered = all.filter((ch) => allowedChapterIds.includes(ch.id));
    return filtered.length > 0 ? filtered : all;
  }, [activeDomain.id, allowedChapterIds]);

  const domainCounts = useMemo(
    () => getPhaseResourceCounts(activeDomain.id, 'all_in_domain'),
    [activeDomain.id],
  );

  const chapterCountsMap = useMemo(() => {
    const map: Record<string, ReturnType<typeof getPhaseResourceCounts>> = {};
    for (const ch of domainChapters) {
      map[ch.id] = getPhaseResourceCounts(activeDomain.id, ch.id);
    }
    return map;
  }, [activeDomain.id, domainChapters]);

  const handleSelectDomain = (nextDomainId: DomainId) => {
    if (
      subscriptionState &&
      !isDomainUnlocked(nextDomainId, subscriptionState) &&
      onRequestUnlockChapter
    ) {
      onRequestUnlockChapter(DOMAIN_MAP[nextDomainId].chapterIds[0]);
      return;
    }
    if (nextDomainId === scope.domainId) return;
    const firstChapter = DOMAIN_MAP[nextDomainId].chapterIds[0];
    onChangeScope({ domainId: nextDomainId, chapterId: firstChapter });
  };

  const handleSelectChapter = (chapterId: ChapterScope) => {
    if (
      chapterId === 'all_in_domain' &&
      subscriptionState &&
      !isDomainUnlocked(activeDomain.id, subscriptionState) &&
      onRequestUnlockChapter
    ) {
      onRequestUnlockChapter(activeDomain.chapterIds[0]);
      return;
    }
    if (
      chapterId !== 'all_in_domain' &&
      subscriptionState &&
      !isChapterUnlocked(chapterId, subscriptionState) &&
      onRequestUnlockChapter
    ) {
      onRequestUnlockChapter(chapterId);
      return;
    }
    onChangeScope({ domainId: activeDomain.id, chapterId });
  };

  if (variant === 'compact') {
    return (
      <section
        data-testid={`${testIdPrefix}-compact`}
        aria-label="اختيار المجال والوحدة حسب التدرج المدرسي"
        className="rounded-2xl border border-stone-200 bg-white p-3 shadow-xs dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-stone-700 dark:text-slate-200">
            <Layers className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            <span>المراجعة حسب التدرّج المدرسي (المجال 1 ← 3):</span>
          </div>

          {/* 3-Domain Phase Switcher */}
          <div
            role="tablist"
            aria-label="المجالات الدراسية الثلاثة"
            className="inline-flex max-w-full flex-wrap rounded-xl border border-stone-200 bg-stone-100 p-0.5 dark:border-slate-700 dark:bg-slate-800"
          >
            {visibleDomains.map((dom) => {
              const active = dom.id === activeDomain.id;
              const domainLocked =
                subscriptionState !== undefined &&
                !isDomainUnlocked(dom.id, subscriptionState);
              return (
                <button
                  key={dom.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`${testIdPrefix}-domain-${dom.id}`}
                  data-locked={domainLocked ? 'true' : 'false'}
                  onClick={() => handleSelectDomain(dom.id)}
                  className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-extrabold transition-colors ${
                    domainLocked
                      ? 'text-stone-500 hover:bg-amber-50 hover:text-amber-800 dark:text-slate-400 dark:hover:bg-amber-950/30 dark:hover:text-amber-300'
                      : active
                        ? 'bg-teal-700 text-white shadow-2xs dark:bg-teal-500 dark:text-slate-950'
                        : 'text-stone-600 hover:text-stone-950 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {domainLocked && (
                    <Lock className="h-3 w-3 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                  )}
                  <span>{dom.codeAr} · {dom.shortAr}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Ordered Units of the Selected Domain */}
        <div
          role="radiogroup"
          aria-label={`وحدات ${activeDomain.titleAr}`}
          className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-stone-100 pt-2.5 dark:border-slate-800"
        >
          {domainChapters.map((ch) => {
            const active = scope.chapterId === ch.id;
            const locked =
              subscriptionState !== undefined &&
              !isChapterUnlocked(ch.id, subscriptionState);
            const counts = chapterCountsMap[ch.id];
            const statHint =
              context === 'taalam'
                ? `${counts.flashcards} بطاقة · ${counts.qcm} QCM`
                : `${counts.textbookExercises + counts.silverCases} تمرين`;
            return (
              <button
                key={ch.id}
                type="button"
                role="radio"
                aria-checked={active}
                data-testid={`${testIdPrefix}-unit-${ch.id}`}
                data-locked={locked ? 'true' : 'false'}
                onClick={() => handleSelectChapter(ch.id)}
                className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-extrabold transition-colors ${
                  locked
                    ? 'border-amber-300/70 bg-amber-50/40 text-stone-600 hover:border-amber-500 dark:border-amber-500/30 dark:bg-amber-950/20 dark:text-slate-300'
                    : active
                      ? 'border-teal-700 bg-teal-50 text-teal-900 dark:border-teal-400 dark:bg-teal-950/50 dark:text-teal-200'
                      : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {locked && (
                  <Lock className="h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden="true" />
                )}
                <span>{ch.officialUnitNum}: {ch.shortAr}</span>
                <span className="text-[10px] font-bold opacity-75 tabular-nums">
                  {locked ? '(مقفلة)' : `(${statHint})`}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            role="radio"
            aria-checked={scope.chapterId === 'all_in_domain'}
            data-testid={`${testIdPrefix}-unit-all_in_domain`}
            onClick={() => handleSelectChapter('all_in_domain')}
            className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-xl border px-2.5 py-1 text-xs font-extrabold transition-colors ${
              scope.chapterId === 'all_in_domain'
                ? 'border-stone-900 bg-stone-900 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-100 dark:hover:bg-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            <span>كل {activeDomain.codeAr}</span>
            <span className="text-[10px] font-bold opacity-80 tabular-nums">
              ({domainChapters.length} وحدات)
            </span>
          </button>
        </div>
      </section>
    );
  }

  /* CARD VARIANT (Screen 3: Domain & Unit Selection before entering Workspace) */
  return (
    <div data-testid={`${testIdPrefix}-card`} className="space-y-3">
      {/* Step A: Pick School Program Domain (1 -> 2 -> 3) */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-1">
          <h2 className="text-xs font-extrabold text-stone-500 dark:text-slate-400">
            أولاً · اختر المجال (حسب تقدّمك في القسم من 1 إلى 3)
          </h2>
          <span className="text-[11px] font-bold text-teal-700 dark:text-teal-400">
            لا نعرض لك إلا ما درسته في هذا المجال
          </span>
        </div>

        <div
          role="tablist"
          aria-label="المجالات الدراسية من 1 إلى 3"
          className={`grid gap-2 ${
            visibleDomains.length === 3
              ? 'grid-cols-1 sm:grid-cols-3'
              : visibleDomains.length === 2
                ? 'grid-cols-1 sm:grid-cols-2'
                : 'grid-cols-1'
          }`}
        >
          {visibleDomains.map((dom) => {
            const active = dom.id === activeDomain.id;
            const domainLocked =
              subscriptionState !== undefined &&
              !isDomainUnlocked(dom.id, subscriptionState);
            const isFreeHighlight =
              dom.id === 'd1' && subscriptionState?.status === 'free';
            const counts = getPhaseResourceCounts(dom.id, 'all_in_domain');
            return (
              <button
                key={dom.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`${testIdPrefix}-domain-${dom.id}`}
                data-locked={domainLocked ? 'true' : 'false'}
                onClick={() => handleSelectDomain(dom.id)}
                className={`flex min-h-[72px] cursor-pointer flex-col justify-between rounded-2xl border p-3.5 text-right transition-colors ${
                  domainLocked
                    ? 'border-stone-200 bg-stone-50/90 text-stone-700 hover:border-amber-500/70 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-300 dark:hover:border-amber-400/60'
                    : active
                      ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                      : 'border-stone-200 bg-white text-stone-900 hover:border-stone-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px] font-bold opacity-90">
                  <span>{dom.codeAr} · {dom.trimesterAr}</span>
                  {domainLocked ? (
                    <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400">
                      <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span>مقفل · اشتراك</span>
                    </span>
                  ) : (
                    <span className="tabular-nums">
                      {isFreeHighlight
                        ? `مجاني · ${dom.chapterIds.length} وحدات`
                        : `${dom.chapterIds.length} وحدات`}
                    </span>
                  )}
                </div>
                <span className="mt-1 text-sm font-extrabold">{dom.titleAr}</span>
                <span className="mt-1 text-[11px] font-semibold opacity-80 tabular-nums">
                  {domainLocked
                    ? `اشتراك سنوي (${formatDzd(ANNUAL_PLAN_PRICE_DZD)}) · ${dom.chapterIds.length} وحدات`
                    : context === 'taalam'
                      ? `${counts.flashcards} بطاقة · ${counts.qcm} سؤال QCM`
                      : `${counts.textbookExercises} تمرين كتاب · ${counts.silverCases} حالة باك`}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Step B: Pick Exact Unit inside the Chosen Domain */}
      <div className="space-y-1.5">
        <h2 className="text-xs font-extrabold text-stone-500 dark:text-slate-400">
          ثانياً · اختر الوحدة التي وصلت إليها في {activeDomain.titleAr}
        </h2>
        <div
          role="radiogroup"
          aria-label={`وحدات ${activeDomain.titleAr}`}
          className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3"
        >
          {domainChapters.map((ch) => {
            const active = scope.chapterId === ch.id;
            const locked =
              subscriptionState !== undefined &&
              !isChapterUnlocked(ch.id, subscriptionState);
            const counts = chapterCountsMap[ch.id];
            const isMastered =
              ch.linkedUnitId !== null && completedLessons.includes(ch.linkedUnitId);
            return (
              <button
                key={ch.id}
                type="button"
                role="radio"
                aria-checked={active}
                data-testid={`${testIdPrefix}-unit-${ch.id}`}
                data-locked={locked ? 'true' : 'false'}
                onClick={() => handleSelectChapter(ch.id)}
                className={`flex min-h-[66px] cursor-pointer flex-col justify-between rounded-xl border px-3.5 py-2.5 text-right transition-colors ${
                  locked
                    ? 'border-stone-200 bg-stone-50/80 text-stone-700 hover:border-amber-500/70 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-300 dark:hover:border-amber-400/60'
                    : active
                      ? 'border-teal-700 bg-teal-50 text-teal-950 ring-1 ring-teal-700/30 dark:border-teal-400 dark:bg-teal-950/50 dark:text-teal-100'
                      : 'border-stone-200 bg-white text-stone-800 hover:border-stone-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-stone-500 dark:text-slate-400">
                  <span>{ch.code} · {ch.officialUnitNum}</span>
                  {locked ? (
                    <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400">
                      <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>مقفلة</span>
                    </span>
                  ) : isMastered ? (
                    <span className="inline-flex items-center gap-0.5 text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>تمت المراجعة</span>
                    </span>
                  ) : null}
                </div>
                <span className="mt-0.5 text-sm font-extrabold text-stone-950 dark:text-white">
                  {ch.titleAr}
                </span>
                <span className="mt-1 text-[11px] font-bold text-teal-800 tabular-nums dark:text-teal-300">
                  {locked
                    ? 'اضغط لتفعيل الاشتراك السنوي وفتح الوحدة'
                    : context === 'taalam'
                      ? `${counts.flashcards} بطاقة · ${counts.qcm} QCM · ${counts.recallPrompts} استرجاع`
                      : `${counts.textbookExercises} تمرين كتاب · ${counts.silverCases} حالة باك`}
                </span>
              </button>
            );
          })}

          {/* Option to review ALL units of THIS Domain only (never leaking other Domains) */}
          <button
            type="button"
            role="radio"
            aria-checked={scope.chapterId === 'all_in_domain'}
            data-testid={`${testIdPrefix}-unit-all_in_domain`}
            onClick={() => handleSelectChapter('all_in_domain')}
            className={`flex min-h-[66px] cursor-pointer flex-col justify-between rounded-xl border px-3.5 py-2.5 text-right transition-colors ${
              scope.chapterId === 'all_in_domain'
                ? 'border-stone-900 bg-stone-900 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                : 'border-dashed border-stone-300 bg-stone-50/70 text-stone-800 hover:border-stone-500 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-100'
            }`}
          >
            <span className="text-[11px] font-bold opacity-80">
              مراجعة مرحلة كاملة · {activeDomain.trimesterAr}
            </span>
            <span className="mt-0.5 text-sm font-extrabold">
              كل وحدات {activeDomain.codeAr} ({domainChapters.length})
            </span>
            <span className="mt-1 text-[11px] font-bold opacity-85 tabular-nums">
              {context === 'taalam'
                ? `${domainCounts.flashcards} بطاقة · ${domainCounts.qcm} QCM`
                : `${domainCounts.textbookExercises} تمرين كتاب · ${domainCounts.silverCases} حالة باك`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
