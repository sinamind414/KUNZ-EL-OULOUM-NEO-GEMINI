// src/components/IdealAnswerPanel.tsx
// Ideal Answer Structure & Answer-vs-Model Contrast Component ("نموذج الإجابة المثالي")
// Mounted inside MethodologyDraftPanel so students can inspect the official BAC 20/20
// answer structure after their analysis attempt and visually contrast their draft/answer
// against the model (methodology steps, scientific concepts, and phrasing).

import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Columns2,
  Eye,
  FileCheck2,
  PlusCircle,
  X,
  XCircle,
} from 'lucide-react';
import { LAB_EVALUATOR_PRESETS } from '../lib/methodoEngine';
import {
  compareAttemptWithIdealAnswer,
  getPresetByIdOrDefault,
} from '../lib/idealAnswerComparison';
import type { MethodologyDraftState } from '../lib/methodologyDraftEngine';

export interface IdealAnswerPanelProps {
  draft: MethodologyDraftState;
  activePresetId?: string;
  studentAnswerText?: string;
  highContrast?: boolean;
  onAddMissingEntitiesToDraft?: (missingEntities: string[]) => void;
  onClose: () => void;
}

export function IdealAnswerPanel({
  draft,
  activePresetId,
  studentAnswerText = '',
  highContrast = false,
  onAddMissingEntitiesToDraft,
  onClose,
}: IdealAnswerPanelProps) {
  const [selectedPresetId, setSelectedPresetId] = useState<string>(
    () => getPresetByIdOrDefault(activePresetId).id,
  );
  const [viewMode, setViewMode] = useState<'contrast' | 'structure'>('contrast');
  const [revealedWithoutAttempt, setRevealedWithoutAttempt] = useState(false);
  const [addedMissingFeedback, setAddedMissingFeedback] = useState(false);

  useEffect(() => {
    if (activePresetId) {
      setSelectedPresetId(getPresetByIdOrDefault(activePresetId).id);
    }
  }, [activePresetId]);

  const activePreset = useMemo(
    () => getPresetByIdOrDefault(selectedPresetId),
    [selectedPresetId],
  );

  const report = useMemo(
    () =>
      compareAttemptWithIdealAnswer({
        preset: activePreset,
        draft,
        answerText: studentAnswerText,
      }),
    [activePreset, draft, studentAnswerText],
  );

  const isUnlocked = report.hasAttempt || revealedWithoutAttempt;

  const handleInsertMissing = () => {
    if (!onAddMissingEntitiesToDraft || report.missingEntitiesAr.length === 0) return;
    onAddMissingEntitiesToDraft(report.missingEntitiesAr);
    setAddedMissingFeedback(true);
    window.setTimeout(() => setAddedMissingFeedback(false), 2000);
  };

  return (
    <section
      data-testid="ideal-answer-panel"
      aria-label="نموذج الإجابة المثالي والمقارنة مع إجابتك"
      className={`mt-3 rounded-xl p-3.5 transition-colors sm:p-4 ${
        highContrast
          ? 'border-2 border-black bg-white text-black dark:border-white dark:bg-black dark:text-white'
          : 'border border-stone-200 bg-[#FAFAF9] text-stone-900 dark:border-slate-700 dark:bg-slate-950/70 dark:text-slate-100'
      }`}
    >
      {/* Top Header Row: Title + Exercise Selector + Close */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 pb-3 ${
          highContrast
            ? 'border-b-2 border-black dark:border-white'
            : 'border-b border-stone-200/80 dark:border-slate-800'
        }`}
      >
        <div className="flex min-w-0 items-center gap-2">
          <Award
            className={`h-4 w-4 shrink-0 ${
              highContrast
                ? 'text-black dark:text-white'
                : 'text-teal-700 dark:text-teal-400'
            }`}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <h3
              className={`font-extrabold ${
                highContrast
                  ? 'text-sm text-black dark:text-white'
                  : 'text-xs text-stone-950 sm:text-sm dark:text-white'
              }`}
            >
              نموذج الإجابة المثالي · التباين والمقارنة المنهجية
            </h3>
            <p
              className={`text-[11px] font-medium ${
                highContrast
                  ? 'text-black dark:text-white'
                  : 'text-stone-500 dark:text-slate-400'
              }`}
            >
              قارن هيكل تحليلك مع نموذج البكالوريا (18–20/20) لاكتشاف الخطوات والمفاهيم الناقصة فوراً.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="ideal-answer-exercise-select" className="sr-only">
            اختيار التمرين لعرض نموذجه المثالي
          </label>
          <select
            id="ideal-answer-exercise-select"
            data-testid="ideal-answer-exercise-select"
            data-no-swipe="true"
            value={selectedPresetId}
            onChange={(e) => setSelectedPresetId(e.target.value)}
            className={`h-8 max-w-[230px] cursor-pointer rounded-lg px-2 text-xs font-extrabold focus:outline-none ${
              highContrast
                ? 'border-2 border-black bg-white text-black dark:border-white dark:bg-black dark:text-white'
                : 'border border-stone-200 bg-white text-stone-800 focus:border-teal-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100'
            }`}
          >
            {LAB_EVALUATOR_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.title_ar}
              </option>
            ))}
          </select>

          <button
            type="button"
            data-testid="ideal-answer-close-btn"
            aria-label="إغلاق لوحة نموذج الإجابة المثالي"
            onClick={onClose}
            className={`inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg transition-colors ${
              highContrast
                ? 'border-2 border-black bg-white text-black hover:bg-black hover:text-white dark:border-white dark:bg-black dark:text-white dark:hover:bg-white dark:hover:text-black'
                : 'border border-stone-200 bg-white text-stone-600 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Selected Exercise Prompt Reference */}
      <div
        className={`mt-2.5 rounded-lg px-3 py-2 text-xs leading-relaxed ${
          highContrast
            ? 'border border-black bg-white font-bold text-black dark:border-white dark:bg-black dark:text-white'
            : 'bg-white text-stone-700 dark:bg-slate-900/90 dark:text-slate-200'
        }`}
      >
        <span className="font-extrabold text-stone-950 dark:text-white">
          التعليمة:{' '}
        </span>
        <span>{report.preset.question_ar}</span>
        <span className="mx-1.5 text-stone-300 dark:text-slate-600" aria-hidden="true">
          ·
        </span>
        <span className="font-extrabold text-teal-700 dark:text-teal-300">
          {report.checklist.short_ar}
        </span>
      </div>

      {!isUnlocked ? (
        /* Pedagogical Attempt-First Gate (with instant study reveal option) */
        <div
          data-testid="ideal-answer-attempt-gate"
          className={`mt-3 flex flex-col items-start justify-between gap-3 rounded-xl p-4 sm:flex-row sm:items-center ${
            highContrast
              ? 'border-2 border-black bg-white dark:border-white dark:bg-black'
              : 'border border-stone-200 bg-white dark:border-slate-800 dark:bg-slate-900'
          }`}
        >
          <div className="space-y-1">
            <p className="text-xs font-extrabold text-stone-950 dark:text-white">
              أنجز محاولتك الأولى في المسوّدة أو التقييم لتفعيل مقارنة التباين التلقائية
            </p>
            <p
              className={`text-xs leading-relaxed ${
                highContrast
                  ? 'text-black dark:text-white'
                  : 'text-stone-600 dark:text-slate-300'
              }`}
            >
              اكتب ولو سطراً واحداً في خانات «أفعال / معطيات / سندات» أو في حقل التقييم أعلاه، وسيقارن النظام إجابتك تلقائياً مع النموذج المثالي.
            </p>
          </div>
          <button
            type="button"
            data-testid="ideal-answer-reveal-anyway-btn"
            onClick={() => setRevealedWithoutAttempt(true)}
            className={`inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-extrabold transition-colors ${
              highContrast
                ? 'border-2 border-black bg-black text-white dark:border-white dark:bg-white dark:text-black'
                : 'border border-teal-300 bg-teal-50 text-teal-950 hover:bg-teal-100 dark:border-teal-500/40 dark:bg-teal-500/15 dark:text-teal-200 dark:hover:bg-teal-500/25'
            }`}
          >
            <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>عرض النموذج للمراجعة الآن</span>
          </button>
        </div>
      ) : (
        <div className="mt-3 space-y-3" data-testid="ideal-answer-content">
          {/* Score Strip & Mode Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              data-testid="ideal-answer-match-summary"
              className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-extrabold tabular-nums"
            >
              <span
                className={
                  highContrast
                    ? 'text-black dark:text-white'
                    : report.overallMatchPct >= 75
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : report.overallMatchPct >= 40
                        ? 'text-amber-700 dark:text-amber-300'
                        : 'text-rose-700 dark:text-rose-400'
                }
              >
                نسبة التطابق {report.overallMatchPct}%
              </span>
              <span className="text-stone-300 dark:text-slate-600" aria-hidden="true">
                ·
              </span>
              <span className="text-stone-700 dark:text-slate-200">
                الخطوات المنهجية {report.passedStepsCount}/{report.totalStepsCount}
              </span>
              <span className="text-stone-300 dark:text-slate-600" aria-hidden="true">
                ·
              </span>
              <span className="text-stone-700 dark:text-slate-200">
                المفاهيم العلمية {report.matchedEntitiesCount}/{report.totalEntitiesCount}
              </span>
            </div>

            {/* Segmented Mode Control */}
            <div
              role="group"
              aria-label="طريقة عرض نموذج الإجابة المثالي"
              className={`grid w-full grid-cols-2 gap-1 rounded-lg p-0.5 sm:inline-flex sm:w-auto sm:items-center ${
                highContrast
                  ? 'border-2 border-black bg-white dark:border-white dark:bg-black'
                  : 'border border-stone-200 bg-white dark:border-slate-700 dark:bg-slate-900'
              }`}
            >
              <button
                type="button"
                data-testid="ideal-mode-contrast"
                aria-pressed={viewMode === 'contrast'}
                onClick={() => setViewMode('contrast')}
                className={`inline-flex min-h-[32px] cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-extrabold transition-colors ${
                  highContrast
                    ? viewMode === 'contrast'
                      ? 'bg-black text-white dark:bg-white dark:text-black'
                      : 'text-black dark:text-white'
                    : viewMode === 'contrast'
                      ? 'bg-stone-900 text-white dark:bg-teal-500 dark:text-slate-950'
                      : 'text-stone-600 hover:text-stone-950 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                <Columns2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>تباين مع النموذج</span>
              </button>
              <button
                type="button"
                data-testid="ideal-mode-structure"
                aria-pressed={viewMode === 'structure'}
                onClick={() => setViewMode('structure')}
                className={`inline-flex min-h-[32px] cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-extrabold transition-colors ${
                  highContrast
                    ? viewMode === 'structure'
                      ? 'bg-black text-white dark:bg-white dark:text-black'
                      : 'text-black dark:text-white'
                    : viewMode === 'structure'
                      ? 'bg-stone-900 text-white dark:bg-teal-500 dark:text-slate-950'
                      : 'text-stone-600 hover:text-stone-950 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                <FileCheck2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>الهيكل النموذجي</span>
              </button>
            </div>
          </div>

          {/* Match Progress Bar */}
          <div
            className={`h-2 w-full overflow-hidden rounded-full ${
              highContrast
                ? 'border border-black bg-white dark:border-white dark:bg-black'
                : 'bg-stone-200 dark:bg-slate-800'
            }`}
            aria-hidden="true"
          >
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                highContrast
                  ? 'bg-black dark:bg-white'
                  : report.overallMatchPct >= 75
                    ? 'bg-emerald-600 dark:bg-emerald-400'
                    : report.overallMatchPct >= 40
                      ? 'bg-amber-500 dark:bg-amber-400'
                      : 'bg-rose-500 dark:bg-rose-400'
              }`}
              style={{ width: `${Math.max(4, report.overallMatchPct)}%` }}
            />
          </div>

          {/* Coach Verdict Line */}
          <p
            data-testid="ideal-answer-verdict"
            className={`text-xs leading-relaxed font-bold ${
              highContrast
                ? 'text-black dark:text-white'
                : 'text-stone-700 dark:text-slate-200'
            }`}
          >
            {report.coachVerdictAr}
          </p>

          {viewMode === 'contrast' ? (
            <div className="space-y-3" data-testid="ideal-contrast-view">
              {/* 3-Part Side-by-Side Structural Contrast: Student Attempt vs Ideal Model */}
              <div className="space-y-2">
                {report.sectionContrasts.map((section) => {
                  const StatusIcon =
                    section.status === 'matched'
                      ? CheckCircle2
                      : section.status === 'partial'
                        ? AlertTriangle
                        : XCircle;

                  const statusCls = highContrast
                    ? 'text-black dark:text-white'
                    : section.status === 'matched'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : section.status === 'partial'
                        ? 'text-amber-700 dark:text-amber-300'
                        : 'text-rose-700 dark:text-rose-400';

                  return (
                    <div
                      key={section.id}
                      data-testid={`ideal-contrast-section-${section.id}`}
                      className={`overflow-hidden rounded-xl ${
                        highContrast
                          ? 'border-2 border-black bg-white dark:border-white dark:bg-black'
                          : 'border border-stone-200/90 bg-white dark:border-slate-800 dark:bg-slate-900'
                      }`}
                    >
                      <div
                        className={`flex flex-wrap items-center justify-between gap-2 px-3 py-2 ${
                          highContrast
                            ? 'border-b-2 border-black dark:border-white'
                            : 'border-b border-stone-100 bg-stone-50/70 dark:border-slate-800 dark:bg-slate-900'
                        }`}
                      >
                        <div className="flex flex-wrap items-center gap-1.5 text-xs font-extrabold">
                          <span>{section.titleAr}</span>
                          <span className="text-stone-300 dark:text-slate-600" aria-hidden="true">
                            ·
                          </span>
                          <span
                            className={`text-[11px] font-semibold ${
                              highContrast
                                ? 'text-black dark:text-white'
                                : 'text-stone-500 dark:text-slate-400'
                            }`}
                          >
                            {section.roleAr}
                          </span>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-extrabold ${statusCls}`}
                        >
                          <StatusIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{section.statusLabelAr}</span>
                        </span>
                      </div>

                      <div className="grid grid-cols-1 divide-y divide-stone-100 md:grid-cols-2 md:divide-x md:divide-y-0 md:divide-x-reverse dark:divide-slate-800">
                        {/* Student's Current Attempt Column */}
                        <div className="p-3">
                          <p
                            className={`mb-1 text-[11px] font-extrabold ${
                              highContrast
                                ? 'text-black dark:text-white'
                                : 'text-stone-500 dark:text-slate-400'
                            }`}
                          >
                            محاولتك الحالية
                          </p>
                          {section.studentTextAr ? (
                            <p className="text-xs leading-relaxed font-medium text-stone-800 dark:text-slate-200">
                              {section.studentTextAr}
                            </p>
                          ) : (
                            <p className="text-xs leading-relaxed font-semibold text-rose-700 dark:text-rose-400">
                              لم يُدرَج عنصر في هذا الجزء بعد — أضفه في المسوّدة لإكمال البنية.
                            </p>
                          )}
                        </div>

                        {/* Ideal Model Structure Column */}
                        <div
                          className={`p-3 ${
                            highContrast
                              ? ''
                              : 'bg-teal-50/35 dark:bg-teal-950/20'
                          }`}
                        >
                          <p
                            className={`mb-1 text-[11px] font-extrabold ${
                              highContrast
                                ? 'text-black dark:text-white'
                                : 'text-teal-800 dark:text-teal-300'
                            }`}
                          >
                            المطلوب في النموذج المثالي (20/20)
                          </p>
                          <p className="text-xs leading-relaxed font-semibold text-stone-900 dark:text-slate-100">
                            {section.idealTextAr}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Highlighted Contrast View of the Ideal Model Answer (Covered vs Missing Concepts) */}
              <div
                className={`rounded-xl p-3.5 ${
                  highContrast
                    ? 'border-2 border-black bg-white dark:border-white dark:bg-black'
                    : 'border border-stone-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                }`}
              >
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs font-extrabold text-stone-950 dark:text-white">
                    خريطة التباين داخل الإجابة النموذجية الكاملة
                  </h4>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold">
                    <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      <span>مفهوم موجود في إجابتك</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-rose-700 dark:text-rose-400">
                      <XCircle className="h-3 w-3" aria-hidden="true" />
                      <span>مفهوم ناقص عليك إضافته</span>
                    </span>
                  </div>
                </div>

                <p
                  data-testid="ideal-model-contrast-text"
                  className={`text-xs leading-[1.95] font-medium ${
                    highContrast
                      ? 'text-sm text-black dark:text-white'
                      : 'text-stone-800 dark:text-slate-200'
                  }`}
                >
                  {report.modelSegments.map((seg, idx) => {
                    if (!seg.entityLabelAr) {
                      return <span key={idx}>{seg.text}</span>;
                    }
                    return (
                      <mark
                        key={idx}
                        title={
                          seg.matched
                            ? `موجود في محاولتك: ${seg.entityLabelAr}`
                            : `ناقص في محاولتك: ${seg.entityLabelAr}`
                        }
                        className={`mx-0.5 rounded px-1 py-0.5 font-extrabold ${
                          highContrast
                            ? seg.matched
                              ? 'border border-black bg-white text-black underline decoration-2 dark:border-white dark:bg-black dark:text-white'
                              : 'bg-black text-white dark:bg-white dark:text-black'
                            : seg.matched
                              ? 'bg-emerald-100 text-emerald-950 dark:bg-emerald-500/25 dark:text-emerald-200'
                              : 'bg-rose-100 text-rose-950 underline decoration-rose-500 decoration-dashed underline-offset-2 dark:bg-rose-500/25 dark:text-rose-200'
                        }`}
                      >
                        {seg.matched ? '✓ ' : '✕ '}
                        {seg.text}
                      </mark>
                    );
                  })}
                </p>

                {/* Quick Action to Push Missing Scientific Concepts into Draft Data Bucket */}
                {report.missingEntitiesAr.length > 0 && onAddMissingEntitiesToDraft && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-2.5 dark:border-slate-800">
                    <span className="text-[11px] font-bold text-stone-600 dark:text-slate-300">
                      المفاهيم الناقصة ({report.missingEntitiesAr.length}):{' '}
                      {report.missingEntitiesAr.join(' · ')}
                    </span>
                    <button
                      type="button"
                      data-testid="ideal-add-missing-to-draft-btn"
                      onClick={handleInsertMissing}
                      className={`inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-extrabold transition-colors ${
                        highContrast
                          ? 'border-2 border-black bg-black text-white dark:border-white dark:bg-white dark:text-black'
                          : 'bg-teal-700 text-white hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400'
                      }`}
                    >
                      <PlusCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {addedMissingFeedback
                          ? 'تمت الإضافة إلى المعطيات ✓'
                          : 'إضافة المفاهيم الناقصة للمسوّدة'}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Mode 2: Full Official BAC Model Structure & Checklist Steps */
            <div className="space-y-3" data-testid="ideal-structure-view">
              <div
                className={`divide-y rounded-xl ${
                  highContrast
                    ? 'divide-black border-2 border-black bg-white dark:divide-white dark:border-white dark:bg-black'
                    : 'divide-stone-100 border border-stone-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900'
                }`}
              >
                {report.stepContrasts.map((step, idx) => (
                  <div key={step.stepId} className="flex items-start gap-2.5 p-3">
                    {step.studentPassed ? (
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                        aria-hidden="true"
                      />
                    ) : (
                      <XCircle
                        className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400"
                        aria-hidden="true"
                      />
                    )}
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold">
                        <span>
                          {idx + 1}. {step.labelAr}
                        </span>
                        <span
                          className={`text-[11px] font-bold ${
                            step.studentPassed
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-rose-700 dark:text-rose-400'
                          }`}
                        >
                          ({step.studentPassed ? 'مستوفاة' : 'ناقصة'})
                        </span>
                      </div>
                      {step.hintAr && (
                        <p className="text-[11px] text-stone-600 dark:text-slate-300">
                          {step.hintAr}
                        </p>
                      )}
                      {step.templateAr && (
                        <p className="text-[11px] font-bold text-teal-800 dark:text-teal-300">
                          صيغة مقترحة: {step.templateAr}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div
                className={`rounded-xl p-3.5 ${
                  highContrast
                    ? 'border-2 border-black bg-white dark:border-white dark:bg-black'
                    : 'border border-amber-200 bg-amber-50/70 dark:border-amber-500/35 dark:bg-amber-950/25'
                }`}
              >
                <p className="text-xs font-extrabold text-amber-950 dark:text-amber-200">
                  فخ قاتل يجب تجنّبه في هذا التمرين:
                </p>
                <p className="mt-1 text-xs leading-relaxed font-medium text-amber-900 dark:text-amber-100">
                  {report.checklist.fatal_trap_ar}
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
