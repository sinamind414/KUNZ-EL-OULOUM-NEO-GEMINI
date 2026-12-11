// src/components/TakadoumiDomainProgressPanel.tsx
// Focused "التقدّم حسب المجال والوحدات" panel for TakadoumiView.
// Shows compact domain selector cards + ONLY the selected domain's chapter list
// so students never scroll through a giant vertical wall on mobile.

import { useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  FlaskConical,
  Layers,
  Lock,
  Mountain,
  Star,
} from 'lucide-react';
import type { DomainId, ProgramChapterId } from '../data/nationalProgramData';
import type { OverallDomainProgressReport } from '../lib/takadoumiDomainProgress';

interface TakadoumiDomainProgressPanelProps {
  report: OverallDomainProgressReport;
  onOpenLessonChapter?: (domainId: DomainId, chapterId: ProgramChapterId) => void;
  onRequestUnlockChapter?: (chapterId: ProgramChapterId) => void;
}

function getDomainIcon(domainId: DomainId) {
  if (domainId === 'd1') return FlaskConical;
  if (domainId === 'd2') return Layers;
  return Mountain;
}

export function TakadoumiDomainProgressPanel({
  report,
  onOpenLessonChapter,
  onRequestUnlockChapter,
}: TakadoumiDomainProgressPanelProps) {
  const [selectedDomainId, setSelectedDomainId] = useState<DomainId>(
    report.domains[0]?.domain.id ?? 'd1',
  );

  const activeDomain =
    report.domains.find((d) => d.domain.id === selectedDomainId) ??
    report.domains[0];

  if (!activeDomain) {
    return null;
  }

  return (
    <section
      data-testid="takadoumi-domains-panel"
      aria-label="التقدّم حسب المجال والوحدات"
      className="space-y-4"
    >
      {/* Compact Overall Curriculum Progress Bar */}
      <div className="rounded-2xl border border-stone-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-stone-950 dark:text-white">
              التقدّم العام في المنهاج
            </h2>
            <p className="mt-0.5 text-xs text-stone-500 tabular-nums dark:text-slate-400">
              {report.reviewedChaptersCount} / {report.totalChaptersCount} وحدة مراجَعة
              <span aria-hidden="true" className="mx-1.5">
                ·
              </span>
              {report.masteredFlashcardsCount} / {report.totalFlashcardsCount} بطاقة متقنة
            </p>
          </div>
          <span
            data-testid="takadoumi-domains-overall-pct"
            className="text-2xl font-extrabold text-teal-700 tabular-nums dark:text-teal-400"
          >
            {report.overallPct}%
          </span>
        </div>

        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-stone-100 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-teal-600 transition-all duration-300 dark:bg-teal-400"
            style={{ width: `${report.overallPct}%` }}
          />
        </div>
      </div>

      {/* Domain Icon Switcher (Tap a Domain to inspect ONLY its units) */}
      <div
        role="tablist"
        aria-label="اختر المجال الدراسي"
        className={`grid gap-2.5 ${
          report.domains.length === 1
            ? 'grid-cols-1'
            : report.domains.length === 2
              ? 'grid-cols-2'
              : 'grid-cols-1 sm:grid-cols-3'
        }`}
      >
        {report.domains.map((dom) => {
          const isSelected = dom.domain.id === activeDomain.domain.id;
          const Icon = getDomainIcon(dom.domain.id);
          return (
            <button
              key={dom.domain.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              data-testid={`takadoumi-domain-tab-${dom.domain.id}`}
              onClick={() => setSelectedDomainId(dom.domain.id)}
              className={`flex min-h-[76px] cursor-pointer flex-col justify-between gap-2 rounded-2xl border p-3.5 text-right transition-colors ${
                isSelected
                  ? 'border-teal-700 bg-teal-50/75 dark:border-teal-400 dark:bg-teal-950/35'
                  : 'border-stone-200 bg-white hover:border-stone-300 hover:bg-stone-50/70 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                      isSelected
                        ? 'bg-teal-700 text-white dark:bg-teal-500 dark:text-slate-950'
                        : 'bg-stone-100 text-stone-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <span className="block truncate text-xs font-extrabold text-stone-950 dark:text-white">
                      {dom.domain.codeAr}
                    </span>
                    <span className="block truncate text-[11px] font-semibold text-stone-500 dark:text-slate-400">
                      {dom.domain.titleAr}
                    </span>
                  </div>
                </div>
                <span className="shrink-0 text-sm font-extrabold text-teal-700 tabular-nums dark:text-teal-300">
                  {dom.progressPct}%
                </span>
              </div>

              <div className="space-y-1">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-200/80 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-teal-600 transition-all duration-300 dark:bg-teal-400"
                    style={{ width: `${dom.progressPct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] font-bold text-stone-500 tabular-nums dark:text-slate-400">
                  <span>
                    {dom.reviewedChaptersCount} / {dom.totalChaptersCount} وحدات
                  </span>
                  <span>{dom.domain.trimesterAr}</span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Domain Units List (Single clean container with hairline rows) */}
      <div
        data-testid={`takadoumi-domain-detail-${activeDomain.domain.id}`}
        className="rounded-2xl border border-stone-200 bg-white dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 px-4 py-3.5 dark:border-slate-800">
          <div className="min-w-0">
            <h3 className="text-sm font-extrabold text-stone-950 sm:text-base dark:text-white">
              {activeDomain.domain.codeAr} · {activeDomain.domain.titleAr}
            </h3>
            <p className="mt-0.5 text-xs text-stone-500 tabular-nums dark:text-slate-400">
              {activeDomain.domain.trimesterAr}
              <span aria-hidden="true" className="mx-1.5">
                ·
              </span>
              {activeDomain.domain.hours} ساعة
              {activeDomain.averageUnderstanding !== null && (
                <>
                  <span aria-hidden="true" className="mx-1.5">
                    ·
                  </span>
                  متوسط الفهم {activeDomain.averageUnderstanding}/5
                </>
              )}
            </p>
          </div>
          <span className="text-sm font-extrabold text-teal-700 tabular-nums dark:text-teal-300">
            {activeDomain.progressPct}%
          </span>
        </div>

        <ul className="divide-y divide-stone-100 dark:divide-slate-800">
          {activeDomain.chapters.map((row) => {
            const handleOpen = () => {
              if (!row.unlocked) {
                onRequestUnlockChapter?.(row.chapter.id);
                return;
              }
              onOpenLessonChapter?.(activeDomain.domain.id, row.chapter.id);
            };

            return (
              <li
                key={row.chapter.id}
                data-testid={`takadoumi-chapter-row-${row.chapter.id}`}
                className="flex items-center justify-between gap-3 px-4 py-3.5"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="text-sm font-extrabold text-stone-950 dark:text-white">
                      {row.chapter.code} · {row.chapter.titleAr}
                    </span>
                    {row.reviewed && (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>مراجَعة</span>
                      </span>
                    )}
                    {!row.unlocked && (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 dark:text-amber-400">
                        <Lock className="h-3 w-3" aria-hidden="true" />
                        <span>مقفلة</span>
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-stone-500 tabular-nums dark:text-slate-400">
                    {row.totalFlashcards > 0 && (
                      <span>
                        بطاقات: {row.masteredFlashcards}/{row.totalFlashcards}
                      </span>
                    )}
                    {row.totalBugs > 0 && (
                      <>
                        {row.totalFlashcards > 0 && <span aria-hidden="true">·</span>}
                        <span>أخطاء مصحّحة: {row.solvedBugs}/{row.totalBugs}</span>
                      </>
                    )}
                    {row.understandingRating !== null && (
                      <>
                        {(row.totalFlashcards > 0 || row.totalBugs > 0) && (
                          <span aria-hidden="true">·</span>
                        )}
                        <span className="inline-flex items-center gap-0.5 font-bold text-amber-700 dark:text-amber-300">
                          <Star className="h-3 w-3 fill-current" aria-hidden="true" />
                          <span dir="ltr">{row.understandingRating}/5</span>
                        </span>
                      </>
                    )}
                    {row.totalFlashcards === 0 &&
                      row.totalBugs === 0 &&
                      row.understandingRating === null && (
                        <span>{row.reviewed ? 'تمت المراجعة' : 'لم تُراجع بعد'}</span>
                      )}
                  </div>

                  <div className="flex items-center gap-2.5">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-stone-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-teal-600 transition-all duration-300 dark:bg-teal-400"
                        style={{ width: `${row.progressPct}%` }}
                      />
                    </div>
                    <span className="w-9 text-left text-xs font-extrabold text-stone-800 tabular-nums dark:text-slate-200">
                      {row.progressPct}%
                    </span>
                  </div>
                </div>

                {(onOpenLessonChapter || onRequestUnlockChapter) && (
                  <button
                    type="button"
                    data-testid={`takadoumi-open-chapter-${row.chapter.id}`}
                    onClick={handleOpen}
                    className={`inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-extrabold transition-colors ${
                      row.unlocked
                        ? 'border border-teal-600/30 bg-teal-50 text-teal-900 hover:bg-teal-100 dark:border-teal-400/30 dark:bg-teal-500/15 dark:text-teal-200 dark:hover:bg-teal-500/25'
                        : 'border border-amber-300/80 bg-amber-50 text-amber-900 hover:bg-amber-100 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-200'
                    }`}
                  >
                    {row.unlocked ? (
                      <>
                        <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{row.reviewed ? 'راجع' : 'افتح'}</span>
                        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      </>
                    ) : (
                      <>
                        <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>فتح</span>
                      </>
                    )}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
