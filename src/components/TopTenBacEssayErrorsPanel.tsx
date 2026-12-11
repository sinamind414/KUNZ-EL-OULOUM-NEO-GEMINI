// src/components/TopTenBacEssayErrorsPanel.tsx
// Dedicated diagnostic section highlighting the Top 10 recurrent student errors
// in Algerian SVT BAC essays (ONEC grading rubric), with personal self-audit,
// automatic trap matching, side-by-side wrong vs model excerpts, and direct drill launch.

import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  FileWarning,
  Play,
  ShieldAlert,
  Target,
  XCircle,
} from 'lucide-react';
import type { ChecklistId } from '../lib/methodoEngine';
import {
  BAC_ESSAY_ERROR_CATEGORIES,
  computeEssayErrorsAuditSummary,
  filterTopTenEssayErrors,
  loadFlaggedEssayErrorIds,
  toggleFlaggedEssayErrorId,
  type BacEssayErrorCategory,
  type TopBacEssayError,
} from '../lib/topTenBacEssayErrors';

interface TopTenBacEssayErrorsPanelProps {
  frequentTrapsHit?: ReadonlyArray<{ trap_code: string; count: number }>;
  onStartTargetedChecklist: (checklistId: ChecklistId) => void;
}

function getSeverityMeta(severity: TopBacEssayError['severity']) {
  if (severity === 'critical') {
    return {
      labelAr: 'تأثير حرج',
      textClass: 'text-rose-700 dark:text-rose-400',
      barClass: 'bg-rose-600 dark:bg-rose-400',
    };
  }
  if (severity === 'high') {
    return {
      labelAr: 'تكرار مرتفع',
      textClass: 'text-amber-700 dark:text-amber-400',
      barClass: 'bg-amber-600 dark:bg-amber-400',
    };
  }
  return {
    labelAr: 'خصم متكرر',
    textClass: 'text-teal-700 dark:text-teal-400',
    barClass: 'bg-teal-600 dark:bg-teal-400',
  };
}

export function TopTenBacEssayErrorsPanel({
  frequentTrapsHit = [],
  onStartTargetedChecklist,
}: TopTenBacEssayErrorsPanelProps) {
  const [selectedCategory, setSelectedCategory] =
    useState<BacEssayErrorCategory>('all');
  const [flaggedIds, setFlaggedIds] = useState<string[]>(() =>
    loadFlaggedEssayErrorIds(),
  );
  const [expandedId, setExpandedId] = useState<string>(
    'err_01_missing_problem_sci_text',
  );

  const visibleErrors = useMemo(
    () => filterTopTenEssayErrors(selectedCategory),
    [selectedCategory],
  );

  const auditSummary = useMemo(
    () =>
      computeEssayErrorsAuditSummary({
        flaggedIds,
        frequentTrapsHit,
      }),
    [flaggedIds, frequentTrapsHit],
  );

  const autoDetectedSet = useMemo(
    () => new Set(auditSummary.autoDetectedIds),
    [auditSummary.autoDetectedIds],
  );

  const handleToggleFlag = (errorId: string) => {
    setFlaggedIds((prev) => toggleFlaggedEssayErrorId(prev, errorId));
  };

  return (
    <section
      aria-label="تشخيص أشهر 10 أخطاء متكررة في تحرير مقالات باك العلوم الطبيعية"
      data-testid="top10-bac-essay-errors-section"
      className="space-y-4"
    >
      {/* Top Diagnostic Audit Overview Card */}
      <div
        data-testid="top10-audit-summary-card"
        className="rounded-2xl border border-stone-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-extrabold text-stone-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5 text-rose-700 dark:text-rose-400">
                <FileWarning className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>تشخيص تحرير مقالات البكالوريا (ONEC)</span>
              </span>
              <span aria-hidden="true">·</span>
              <span>علوم الطبيعة والحياة 3AS</span>
            </div>

            <h2 className="text-lg font-extrabold text-stone-950 sm:text-xl dark:text-white">
              أشهر 10 أخطاء متكررة تُفقد التلاميذ نقاطاً في مقالات الباك
            </h2>

            <p
              data-testid="top10-audit-risk-label"
              className="text-xs leading-relaxed font-semibold text-stone-600 sm:text-sm dark:text-slate-300"
            >
              {auditSummary.riskLabelAr}
            </p>
          </div>

          <button
            type="button"
            data-testid="top10-train-priority-btn"
            onClick={() =>
              onStartTargetedChecklist(auditSummary.priorityError.checklistId)
            }
            className="inline-flex min-h-[42px] shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-teal-700 px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
          >
            <Play className="h-3.5 w-3.5 shrink-0 fill-current" aria-hidden="true" />
            <span>
              درّب أولويتك (خطأ #{String(auditSummary.priorityError.rank).padStart(2, '0')})
            </span>
          </button>
        </div>

        {/* Clean 3-Metric Diagnostic Strip */}
        <div className="mt-4 grid grid-cols-1 gap-3 border-t border-stone-200/80 pt-4 sm:grid-cols-3 dark:border-slate-800">
          <div className="rounded-xl bg-stone-50 px-3.5 py-2.5 dark:bg-slate-950/60">
            <div className="text-[11px] font-bold text-stone-500 dark:text-slate-400">
              أخطاء محدّدة في تشخيصك
            </div>
            <div
              data-testid="top10-audit-flagged-count"
              className="mt-0.5 text-xl font-black text-stone-950 tabular-nums dark:text-white"
            >
              {auditSummary.combinedRiskIds.length} / {auditSummary.totalCatalogCount}
            </div>
          </div>

          <div className="rounded-xl bg-stone-50 px-3.5 py-2.5 dark:bg-slate-950/60">
            <div className="text-[11px] font-bold text-stone-500 dark:text-slate-400">
              النقاط القابلة للإنقاذ في الموضوع
            </div>
            <div
              data-testid="top10-audit-recoverable-pts"
              className="mt-0.5 text-xl font-black text-emerald-700 tabular-nums dark:text-emerald-400"
            >
              +{auditSummary.estimatedRecoverablePoints.toFixed(2)} ن
            </div>
          </div>

          <div className="rounded-xl bg-stone-50 px-3.5 py-2.5 dark:bg-slate-950/60">
            <div className="text-[11px] font-bold text-stone-500 dark:text-slate-400">
              مرصودة تلقائياً من تمارينك
            </div>
            <div className="mt-0.5 text-xl font-black text-amber-700 tabular-nums dark:text-amber-400">
              {auditSummary.autoDetectedIds.length}
            </div>
          </div>
        </div>

        {/* Category Filter Segmented Controls */}
        <div
          role="tablist"
          aria-label="تصفية أخطاء التحرير حسب المهارة"
          className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-stone-200/80 pt-4 dark:border-slate-800"
        >
          {BAC_ESSAY_ERROR_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`top10-filter-${cat.id}`}
                onClick={() => setSelectedCategory(cat.id)}
                className={`inline-flex min-h-[38px] cursor-pointer items-center justify-center whitespace-nowrap rounded-xl px-3.5 py-1.5 text-xs font-extrabold transition-colors ${
                  active
                    ? 'bg-stone-900 text-white dark:bg-teal-500 dark:text-slate-950'
                    : 'bg-stone-100 text-stone-700 hover:bg-stone-200/80 hover:text-stone-950 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white'
                }`}
              >
                {cat.labelAr}
              </button>
            );
          })}
        </div>
      </div>

      {/* Ranked Top 10 Essay Errors List */}
      <div className="space-y-3" data-testid="top10-errors-list">
        {visibleErrors.map((err) => {
          const isExpanded = expandedId === err.id;
          const isFlagged = flaggedIds.includes(err.id);
          const isAutoDetected = autoDetectedSet.has(err.id);
          const severityMeta = getSeverityMeta(err.severity);
          const rankLabel = String(err.rank).padStart(2, '0');

          return (
            <article
              key={err.id}
              data-testid={`top10-error-card-${err.rank}`}
              className={`overflow-hidden rounded-2xl border transition-colors ${
                isFlagged || isAutoDetected
                  ? 'border-amber-300/90 bg-white dark:border-amber-500/45 dark:bg-slate-900'
                  : 'border-stone-200 bg-white dark:border-slate-800 dark:bg-slate-900'
              }`}
            >
              {/* Card Header Row */}
              <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between">
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  data-testid={`top10-expand-btn-${err.rank}`}
                  onClick={() => setExpandedId(isExpanded ? '' : err.id)}
                  className="flex min-w-0 flex-1 cursor-pointer items-start gap-3 text-right"
                >
                  <span
                    dir="ltr"
                    className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-stone-100 font-mono text-sm font-black text-stone-900 tabular-nums dark:bg-slate-800 dark:text-white"
                  >
                    {rankLabel}
                  </span>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-bold text-stone-500 dark:text-slate-400">
                      <span className={severityMeta.textClass}>
                        {severityMeta.labelAr}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{err.exerciseScopeAr}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums text-rose-700 dark:text-rose-400">
                        خصم {err.avgPointLossLabelAr}
                      </span>
                      {isAutoDetected && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300">
                            <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                            <span>مرصود في تمارينك</span>
                          </span>
                        </>
                      )}
                    </div>

                    <h3 className="text-sm font-extrabold leading-snug text-stone-950 sm:text-base dark:text-white">
                      {err.titleAr}
                    </h3>

                    {/* Recurrence Frequency Meter */}
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-0.5">
                      <div className="h-1.5 w-16 shrink-0 overflow-hidden rounded-full bg-stone-200 sm:w-32 dark:bg-slate-800">
                        <div
                          className={`h-full rounded-full ${severityMeta.barClass}`}
                          style={{ width: `${err.recurrencePct}%` }}
                        />
                      </div>
                      <span className="whitespace-nowrap text-[11px] font-bold text-stone-500 tabular-nums dark:text-slate-400">
                        يتكرر في {err.recurrencePct}% من أوراق الباك
                      </span>
                    </div>
                  </div>

                  <ChevronDown
                    className={`mt-1 h-4.5 w-4.5 shrink-0 text-stone-400 transition-transform ${
                      isExpanded ? 'rotate-180 text-teal-700 dark:text-teal-400' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {/* Personal Self-Audit Toggle */}
                <button
                  type="button"
                  aria-pressed={isFlagged}
                  data-testid={`top10-flag-btn-${err.rank}`}
                  onClick={() => handleToggleFlag(err.id)}
                  className={`inline-flex min-h-[38px] shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-extrabold transition-colors ${
                    isFlagged
                      ? 'border-amber-400 bg-amber-50 text-amber-950 dark:border-amber-400/60 dark:bg-amber-950/40 dark:text-amber-200'
                      : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {isFlagged ? (
                    <>
                      <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                      <span>مُضاف لتشخيصي</span>
                    </>
                  ) : (
                    <>
                      <Target className="h-3.5 w-3.5 shrink-0 text-stone-500 dark:text-slate-400" aria-hidden="true" />
                      <span>أقع فيه</span>
                    </>
                  )}
                </button>
              </div>

              {/* Expanded Before/After Diagnostic Details */}
              {isExpanded && (
                <div
                  data-testid={`top10-error-detail-${err.rank}`}
                  className="space-y-3.5 border-t border-stone-200/80 bg-stone-50/60 p-4 dark:border-slate-800 dark:bg-slate-950/45"
                >
                  <p className="text-xs leading-relaxed font-semibold text-stone-700 sm:text-sm dark:text-slate-300">
                    {err.symptomAr}
                  </p>

                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {/* Wrong Essay Excerpt */}
                    <div className="space-y-1.5 rounded-xl border border-rose-200/90 bg-rose-50/60 p-3.5 dark:border-rose-500/35 dark:bg-rose-950/25">
                      <div className="flex items-center gap-1.5 text-xs font-extrabold text-rose-800 dark:text-rose-300">
                        <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>صياغة تلميذ تُفقد النقاط</span>
                      </div>
                      <p className="text-xs leading-relaxed font-medium text-stone-800 dark:text-slate-200">
                        {err.wrongExcerptAr}
                      </p>
                    </div>

                    {/* ONEC Model Correction */}
                    <div className="space-y-1.5 rounded-xl border border-emerald-200/90 bg-emerald-50/60 p-3.5 dark:border-emerald-500/35 dark:bg-emerald-950/25">
                      <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-800 dark:text-emerald-300">
                        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>الصياغة النموذجية (باريم ONEC)</span>
                      </div>
                      <p className="text-xs leading-relaxed font-medium text-stone-800 dark:text-slate-200">
                        {err.modelFixAr}
                      </p>
                    </div>
                  </div>

                  {/* Official ONEC Rubric Rule + Direct Remediation Action */}
                  <div className="flex flex-col justify-between gap-3 rounded-xl border border-stone-200 bg-white p-3.5 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900">
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-[11px] font-extrabold text-teal-800 dark:text-teal-300">
                        قاعدة التصحيح الرسمي (ONEC)
                      </div>
                      <p className="text-xs leading-relaxed font-semibold text-stone-700 dark:text-slate-300">
                        {err.onecRuleAr}
                      </p>
                    </div>

                    <button
                      type="button"
                      data-testid={`top10-drill-btn-${err.rank}`}
                      onClick={() => onStartTargetedChecklist(err.checklistId)}
                      className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
                    >
                      <Play className="h-3.5 w-3.5 shrink-0 fill-current" aria-hidden="true" />
                      <span>تدرّب على تفادي هذا الخطأ</span>
                    </button>
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
