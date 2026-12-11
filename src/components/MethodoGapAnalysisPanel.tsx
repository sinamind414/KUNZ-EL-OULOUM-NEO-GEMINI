// src/components/MethodoGapAnalysisPanel.tsx
// "تحليل الثغرات المنهجية" — Captain Kunz diagnoses recurring mistakes recorded in previous
// Knowledge Sprints (QCM sprints, Bug Hunter, SM-2 lapses, and methodology traps) and
// recommends specific remedial drills from DRILL_MAP.

import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Play,
  RotateCcw,
  Target,
  Zap,
} from 'lucide-react';
import type { DrillPayload, UserMethodoState } from '../lib/methodoEngine';
import type { CurriculumProgress } from '../lib/curriculumEngine';
import {
  clearKnowledgeSprintErrors,
  loadKnowledgeSprintErrors,
  type KnowledgeSprintError,
} from '../lib/methodoGapAnalyzer';
import { useMethodoGapAnalysisWorker } from '../hooks/useWorkerAnalytics';
import { CaptainSpeech } from './CaptainCoach';
import BoutonMorchid from './BoutonMorchid';

interface MethodoGapAnalysisPanelProps {
  methodoState: UserMethodoState;
  curriculumProgress?: CurriculumProgress;
  onLaunchLabDrill: (drill: DrillPayload, titleAr: string) => void;
  onOpenKnowledgeSprint?: () => void;
  compact?: boolean;
  embedded?: boolean;
}

export function MethodoGapAnalysisPanel({
  methodoState,
  curriculumProgress,
  onLaunchLabDrill,
  onOpenKnowledgeSprint,
  compact = false,
  embedded = false,
}: MethodoGapAnalysisPanelProps) {
  const [sprintErrors, setSprintErrors] = useState<KnowledgeSprintError[]>(() =>
    loadKnowledgeSprintErrors(),
  );

  const { data: report } = useMethodoGapAnalysisWorker({
    methodoState,
    sprintErrors,
    curriculumProgress,
    maxRecommendations: 3,
  });

  const handleClearErrors = () => {
    clearKnowledgeSprintErrors();
    setSprintErrors([]);
  };

  if (!report) {
    return (
      <section
        aria-label="تحليل الثغرات المنهجية"
        data-testid="methodo-gap-analysis-panel"
        className={
          embedded
            ? 'space-y-3 pt-1'
            : 'space-y-3 rounded-2xl border border-stone-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900'
        }
      >
        <div className="h-5 w-44 animate-pulse rounded-lg bg-stone-200 dark:bg-slate-800" />
        <div className="h-28 animate-pulse rounded-xl bg-stone-100 dark:bg-slate-800/60" />
      </section>
    );
  }

  return (
    <section
      aria-label="تحليل الثغرات المنهجية"
      data-testid="methodo-gap-analysis-panel"
      className={
        embedded
          ? 'space-y-3 pt-1'
          : 'space-y-3 rounded-2xl border border-stone-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900'
      }
    >
      {/* Header + Clean Unboxed Signal Summary */}
      <div className="flex flex-wrap items-start justify-between gap-2.5 border-b border-stone-100 pb-3 dark:border-slate-800">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <Target className="h-4 w-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            <h2 className="text-base font-extrabold text-stone-950 dark:text-white">
              تحليل الثغرات المنهجية
            </h2>
          </div>
          <p className="text-xs text-stone-500 tabular-nums dark:text-slate-400">
            أخطاء سبرنتات المعارف المسجّلة: <strong className="text-stone-800 dark:text-slate-200">{report.totalSprintErrors}</strong>
            {' · '}
            فخاخ منهجية متكرّرة: <strong className="text-stone-800 dark:text-slate-200">{report.totalTrapHits}</strong>
            {report.totalFlashcardLapses > 0 && (
              <>
                {' · '}
                بطاقات تحتاج تثبيتاً: <strong className="text-stone-800 dark:text-slate-200">{report.totalFlashcardLapses}</strong>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenKnowledgeSprint && (
            <button
              type="button"
              data-testid="gap-open-knowledge-sprint-btn"
              onClick={onOpenKnowledgeSprint}
              className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-extrabold text-stone-800 transition-colors hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              <Zap className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              <span>خض سبرنت معارف</span>
            </button>
          )}
          {report.totalSprintErrors > 0 && (
            <button
              type="button"
              data-testid="gap-clear-errors-btn"
              onClick={handleClearErrors}
              className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-bold text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>تصفير السجل</span>
            </button>
          )}
        </div>
      </div>

      {/* Captain Diagnosis Banner (silent informational tone — no unrequested auto-speech) */}
      <CaptainSpeech
        testId="gap-captain-diagnosis"
        tone="soft"
        autoSpeakReaction={false}
        label={report.captainHeadlineAr}
        message={report.captainMessageAr}
        action={
          <BoutonMorchid
            origine="methodo-gap-analysis"
            label="اطلب من كوتش سينا خطة علاج مفصّلة"
            question={
              report.topMissedUnits.length > 0
                ? `تكرّرت أخطائي في سبرنتات المعارف في الوحدات: ${report.topMissedUnits.map((u) => `${u.titleAr} (${u.count} أخطاء)`).join('، ')}. ما هي الخطة المنهجية السريعة لمعالجة هذه الثغرات قبل البكالوريا؟`
                : 'كيف أكتشف ثغراتي المنهجية وأحوّلها إلى نقاط مضمونة في امتحان علوم الطبيعة والحياة للبكالوريا؟'
            }
          />
        }
      />

      {/* Recurring Missed Units & Notions Summary (Clean unboxed typographic line) */}
      {report.topMissedUnits.length > 0 && (
        <div
          data-testid="gap-recurring-units"
          className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-600 dark:text-slate-300"
        >
          <span className="inline-flex items-center gap-1 font-extrabold text-rose-700 dark:text-rose-400">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>أكثر الوحدات تكراراً للأخطاء:</span>
          </span>
          {report.topMissedUnits.map((u, idx) => (
            <span key={u.unitId} className="tabular-nums">
              {idx > 0 && <span className="mx-1 text-stone-300 dark:text-slate-700">·</span>}
              <strong className="text-stone-900 dark:text-white">{u.titleAr}</strong> ({u.count}×)
            </span>
          ))}
        </div>
      )}

      {/* Captain's Specific Recommended Drills */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2 text-xs">
          <h3 className="font-extrabold text-stone-900 dark:text-slate-100">
            التمارين المحددة المقترحة لسدّ ثغراتك
          </h3>
          <span className="font-bold text-stone-500 tabular-nums dark:text-slate-400">
            {report.recommendations.length} تمارين ذات أولوية
          </span>
        </div>

        <ul
          data-testid="gap-recommendations-list"
          className="divide-y divide-stone-100 rounded-xl border border-stone-200 dark:divide-slate-800 dark:border-slate-800"
        >
          {report.recommendations.map((rec, idx) => (
            <li
              key={rec.id}
              data-testid={`gap-rec-item-${idx}`}
              className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: rec.checklist.color_hex }}
                    aria-hidden="true"
                  />
                  <span className="font-extrabold text-stone-950 dark:text-white">
                    {idx + 1}. {rec.drillTitleAr}
                  </span>
                  <span className="text-stone-400 dark:text-slate-600" aria-hidden="true">
                    ·
                  </span>
                  <span
                    className={`font-bold tabular-nums ${
                      rec.signalSource === 'sprint_error' || rec.signalSource === 'trap_history'
                        ? 'text-rose-700 dark:text-rose-400'
                        : 'text-teal-700 dark:text-teal-400'
                    }`}
                  >
                    {rec.evidenceAr}
                  </span>
                </div>

                <p className="text-xs leading-relaxed text-stone-600 dark:text-slate-300">
                  {rec.reasonAr}
                </p>

                {!compact && (
                  <p className="text-[11.5px] leading-relaxed text-stone-500 dark:text-slate-400">
                    <strong className="text-stone-700 dark:text-slate-200">توجيه كوتش سينا: </strong>
                    {rec.captainTipAr}
                  </p>
                )}
              </div>

              <button
                type="button"
                data-testid={`gap-launch-drill-${rec.drill.drill_id}`}
                onClick={() => onLaunchLabDrill(rec.drill, rec.drillTitleAr)}
                className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
              >
                <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                <span>ابدأ التمرين المقترح</span>
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
