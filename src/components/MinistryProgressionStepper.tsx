// src/components/MinistryProgressionStepper.tsx
// Interactive 5-Stage Official Ministry 3AS SVT Learning Progression ("مسار فهم الدرس وفق تدرج التعلمات الرسمي").
// Guides the student the exact way inspectors & teachers build every lesson:
// 1. Diagnostic Prerequisites -> 2. Launch Problem -> 3. Step-by-step Scientific Inquiry
// -> 4. Inspector Syllabus Scope Filter -> 5. Final Competency Evaluation & Remediation.

import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  CheckSquare,
  Compass,
  FlaskConical,
  HelpCircle,
  Network,
  ShieldAlert,
  ShieldCheck,
  Square,
  Target,
} from 'lucide-react';
import type { ProgramChapterId } from '../data/nationalProgramData';
import {
  computeChapterInquiryMastery,
  getChapterMinistryProgression,
} from '../data/ministryProgressionData';

interface MinistryProgressionStepperProps {
  chapterId: ProgramChapterId;
  chapterTitleAr: string;
  onOpenVisualAide: () => void;
  onOpenTreasure: () => void;
  onOpenTextbook: () => void;
  onLaunchMethodoDrill: () => void;
}

const PROGRESS_STORAGE_KEY = 'kunz_ministry_inquiry_progress_v1';
const PREREQ_STORAGE_KEY = 'kunz_ministry_prereq_checks_v1';

function loadStringArray(key: string): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((v): v is string => typeof v === 'string')
      : [];
  } catch {
    return [];
  }
}

export function MinistryProgressionStepper({
  chapterId,
  chapterTitleAr,
  onOpenVisualAide,
  onOpenTreasure,
  onOpenTextbook,
  onLaunchMethodoDrill,
}: MinistryProgressionStepperProps) {
  const progression = useMemo(
    () => getChapterMinistryProgression(chapterId),
    [chapterId],
  );

  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [completedStepIds, setCompletedStepIds] = useState<string[]>(() =>
    loadStringArray(PROGRESS_STORAGE_KEY),
  );
  const [checkedPrereqs, setCheckedPrereqs] = useState<string[]>(() =>
    loadStringArray(PREREQ_STORAGE_KEY),
  );

  // Reset active inquiry step to 0 whenever the student switches chapter
  useEffect(() => {
    setActiveStepIndex(0);
  }, [chapterId]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        PROGRESS_STORAGE_KEY,
        JSON.stringify(completedStepIds),
      );
    } catch {
      // Ignore storage quota / privacy errors
    }
  }, [completedStepIds]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        PREREQ_STORAGE_KEY,
        JSON.stringify(checkedPrereqs),
      );
    } catch {
      // Ignore storage quota / privacy errors
    }
  }, [checkedPrereqs]);

  const mastery = useMemo(
    () => computeChapterInquiryMastery(chapterId, completedStepIds),
    [chapterId, completedStepIds],
  );

  const safeStepIndex = Math.min(
    activeStepIndex,
    Math.max(0, progression.inquirySequence.length - 1),
  );
  const currentStep = progression.inquirySequence[safeStepIndex];
  const isCurrentStepCompleted = completedStepIds.includes(currentStep.id);

  const toggleStepCompleted = (stepId: string) => {
    setCompletedStepIds((prev) =>
      prev.includes(stepId)
        ? prev.filter((id) => id !== stepId)
        : [...prev, stepId],
    );
  };

  const togglePrereq = (prereqKey: string) => {
    setCheckedPrereqs((prev) =>
      prev.includes(prereqKey)
        ? prev.filter((id) => id !== prereqKey)
        : [...prev, prereqKey],
    );
  };

  const checkedPrereqsCount = progression.diagnosticPrerequisitesAr.filter(
    (_, idx) => checkedPrereqs.includes(`${chapterId}-prereq-${idx}`),
  ).length;

  return (
    <div
      data-testid="ministry-progression-stepper"
      className="min-w-0 max-w-full space-y-3"
    >
      {/* Header & Official Mastery Progress Bar */}
      <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-teal-700 tabular-nums dark:text-teal-400">
              تدرج التعلمات الرسمي · {progression.calendarSlotAr}
            </p>
            <h3 className="mt-0.5 text-sm font-extrabold text-stone-950 dark:text-white">
              مسار بناء وفهم وحدة: {chapterTitleAr}
            </h3>
          </div>
          <div className="text-left">
            <span
              data-testid="ministry-mastery-counter"
              className="block text-xs font-extrabold text-stone-900 tabular-nums dark:text-white"
            >
              إتقان المراحل: {mastery.completedCount}/{mastery.totalCount} ({mastery.percent}%)
            </span>
            <span className="block text-[11px] font-medium text-stone-500 tabular-nums dark:text-slate-400">
              الحجم الساعي الرسمي: {progression.officialHours} سا
            </span>
          </div>
        </div>

        <div
          className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-stone-200 dark:bg-slate-800"
          role="progressbar"
          aria-valuenow={mastery.percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="نسبة إتقان مراحل التدرج الرسمي للوحدة"
        >
          <div
            className="h-full rounded-full bg-teal-600 transition-all duration-300 dark:bg-teal-400"
            style={{ width: `${mastery.percent}%` }}
          />
        </div>
      </div>

      {/* Stage 1 & Stage 2 Side-by-Side on Desktop */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* Stage 1: التقويم التشخيصي للمكتسبات القبلية */}
        <section className="rounded-xl border border-stone-200 bg-white p-3.5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-950/60">
          <div className="flex items-center justify-between gap-2">
            <h4 className="inline-flex items-center gap-1.5 text-xs font-extrabold text-stone-900 dark:text-white">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-stone-900 text-[11px] font-extrabold text-white tabular-nums dark:bg-teal-500 dark:text-slate-950">
                1
              </span>
              <span>التقويم التشخيصي للمكتسبات القبلية</span>
            </h4>
            <span className="text-[11px] font-bold text-stone-500 tabular-nums dark:text-slate-400">
              {checkedPrereqsCount}/{progression.diagnosticPrerequisitesAr.length}
            </span>
          </div>
          <p className="mt-1 text-[11px] font-medium text-stone-500 dark:text-slate-400">
            تأكّد من استحضار هذه المعارف السابقة قبل الدخول في بناء الدرس:
          </p>
          <ul className="mt-2 space-y-1.5">
            {progression.diagnosticPrerequisitesAr.map((prereq, idx) => {
              const key = `${chapterId}-prereq-${idx}`;
              const checked = checkedPrereqs.includes(key);
              return (
                <li key={key}>
                  <button
                    type="button"
                    data-testid={`ministry-prereq-${idx}`}
                    aria-pressed={checked}
                    onClick={() => togglePrereq(key)}
                    className={`flex w-full cursor-pointer items-start gap-2 rounded-lg border px-2.5 py-2 text-right text-xs font-bold leading-snug transition-colors ${
                      checked
                        ? 'border-emerald-300 bg-emerald-50/70 text-emerald-950 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-100'
                        : 'border-stone-200 bg-stone-50/60 text-stone-800 hover:bg-stone-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                    }`}
                  >
                    {checked ? (
                      <CheckSquare
                        className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                        aria-hidden="true"
                      />
                    ) : (
                      <Square
                        className="mt-0.5 h-4 w-4 shrink-0 text-stone-400 dark:text-slate-500"
                        aria-hidden="true"
                      />
                    )}
                    <span className={checked ? 'line-through opacity-80' : ''}>
                      {prereq}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Stage 2: الوضعية المشكل الانطلاقية */}
        <section className="flex flex-col justify-between rounded-xl border border-teal-200/80 bg-teal-50/45 p-3.5 lg:col-span-7 dark:border-teal-500/30 dark:bg-teal-500/10">
          <div>
            <h4 className="inline-flex items-center gap-1.5 text-xs font-extrabold text-teal-900 dark:text-teal-200">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-teal-700 text-[11px] font-extrabold text-white tabular-nums dark:bg-teal-400 dark:text-slate-950">
                2
              </span>
              <span>الوضعية المشكل الانطلاقية للوحدة</span>
            </h4>
            <p className="mt-2 text-xs font-bold leading-relaxed text-stone-900 sm:text-sm dark:text-slate-100">
              {progression.launchProblemAr}
            </p>
          </div>
          <p className="mt-2.5 border-t border-teal-200/70 pt-2 text-[11px] font-semibold text-teal-800 dark:border-teal-500/20 dark:text-teal-300">
            هدف هذه الإشكالية: ربط كل نشاطات الدرس بسؤال مركزي واحد ستُمتحن في حله يوم البكالوريا.
          </p>
        </section>
      </div>

      {/* Stage 3: السير المنهجي لبناء الدرس (Step-by-Step Inquiry Stepper) */}
      <section className="rounded-xl border border-stone-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="inline-flex items-center gap-1.5 text-xs font-extrabold text-stone-950 sm:text-sm dark:text-white">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-stone-900 text-[11px] font-extrabold text-white tabular-nums dark:bg-teal-500 dark:text-slate-950">
              3
            </span>
            <span>السير المنهجي لبناء الدرس بالمسعى العلمي (مرحلة بمرحلة)</span>
          </h4>
          <span className="text-[11px] font-bold text-stone-500 tabular-nums dark:text-slate-400">
            المرحلة {safeStepIndex + 1} من {progression.inquirySequence.length}
          </span>
        </div>

        {/* Step Selector Strip */}
        <div
          role="tablist"
          aria-label="مراحل السير المنهجي للوحدة"
          className="mt-2.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3"
        >
          {progression.inquirySequence.map((step, idx) => {
            const isSelected = idx === safeStepIndex;
            const isDone = completedStepIds.includes(step.id);
            return (
              <button
                key={step.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                data-testid={`ministry-step-tab-${step.id}`}
                onClick={() => setActiveStepIndex(idx)}
                className={`flex min-h-[40px] cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2 text-right text-xs font-extrabold transition-colors ${
                  isSelected
                    ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                    : 'border-stone-200 bg-stone-50 text-stone-800 hover:bg-stone-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                <span className="min-w-0 truncate tabular-nums">
                  {step.order}. {step.subUnitAr}
                </span>
                {isDone && (
                  <CheckCircle2
                    className={`h-4 w-4 shrink-0 ${
                      isSelected
                        ? 'text-white dark:text-slate-950'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Active Step Workbench */}
        <div
          data-testid={`ministry-step-panel-${currentStep.id}`}
          className="mt-3 space-y-2.5 rounded-xl border border-stone-200 bg-stone-50/60 p-3.5 dark:border-slate-800 dark:bg-slate-900/70"
        >
          {/* Sub-problematic */}
          <div className="flex items-start gap-2">
            <HelpCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <span className="block text-[11px] font-extrabold text-teal-800 dark:text-teal-300">
                الإشكالية الجزئية للمرحلة {currentStep.order}:
              </span>
              <p className="mt-0.5 text-xs font-extrabold leading-relaxed text-stone-950 sm:text-sm dark:text-white">
                {currentStep.problematicAr}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-12">
            {/* Scientific Approach + Documents */}
            <div className="rounded-lg border border-stone-200 bg-white p-3 lg:col-span-6 dark:border-slate-800 dark:bg-slate-950/70">
              <span className="block text-[11px] font-extrabold text-stone-600 dark:text-slate-400">
                المسعى العلمي والنشاطات الاستدلالية:
              </span>
              <ul className="mt-1.5 space-y-1.5">
                {currentStep.scientificApproachAr.map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2 text-xs font-medium leading-relaxed text-stone-800 dark:text-slate-200"
                  >
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-600 dark:bg-teal-400" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 border-t border-stone-100 pt-1.5 text-[11px] font-bold text-stone-500 dark:border-slate-800 dark:text-slate-400">
                الوثائق الرسمية المستغلة: {currentStep.documentsRefAr}
              </p>
            </div>

            {/* Shared Targeted Knowledge + Interim Evaluation */}
            <div className="flex flex-col justify-between gap-2.5 lg:col-span-6">
              <div className="rounded-lg border border-teal-200/80 bg-teal-50/50 p-3 dark:border-teal-500/25 dark:bg-teal-500/10">
                <span className="block text-[11px] font-extrabold text-teal-900 dark:text-teal-300">
                  الموارد المستهدفة المشتركة (الخلاصة الممتحنة):
                </span>
                <ul className="mt-1.5 space-y-1.5">
                  {currentStep.sharedKnowledgeAr.map((fact, idx) => (
                    <li
                      key={idx}
                      className="text-xs font-bold leading-relaxed text-teal-950 dark:text-teal-100"
                    >
                      • {fact}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-lg border border-amber-200/80 bg-amber-50/60 p-3 dark:border-amber-500/25 dark:bg-amber-500/10">
                <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-amber-900 dark:text-amber-300">
                  <Target className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>التقييم المرحلي للكفاءة (اختبر فهمك قبل المرور):</span>
                </span>
                <p className="mt-1 text-xs font-bold leading-relaxed text-amber-950 dark:text-amber-100">
                  {currentStep.interimEvaluationAr}
                </p>
              </div>
            </div>
          </div>

          {/* Step Mastery Toggle + Step Navigation */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 pt-2.5 dark:border-slate-800">
            <button
              type="button"
              data-testid={`ministry-step-complete-${currentStep.id}`}
              aria-pressed={isCurrentStepCompleted}
              onClick={() => toggleStepCompleted(currentStep.id)}
              className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border px-3.5 py-1.5 text-xs font-extrabold transition-colors ${
                isCurrentStepCompleted
                  ? 'border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700 dark:border-emerald-400 dark:bg-emerald-500 dark:text-slate-950'
                  : 'border-teal-700 bg-teal-700 text-white hover:bg-teal-800 dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400'
              }`}
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {isCurrentStepCompleted
                  ? 'أتممت فهم هذه المرحلة ✓'
                  : 'فهمت هذه المرحلة ✓'}
              </span>
            </button>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safeStepIndex === 0}
                onClick={() => setActiveStepIndex((i) => Math.max(0, i - 1))}
                className="inline-flex min-h-[36px] cursor-pointer items-center rounded-lg border border-stone-200 bg-white px-3 py-1 text-xs font-extrabold text-stone-700 transition-colors hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-45 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                السابقة
              </button>
              <button
                type="button"
                disabled={safeStepIndex >= progression.inquirySequence.length - 1}
                onClick={() =>
                  setActiveStepIndex((i) =>
                    Math.min(progression.inquirySequence.length - 1, i + 1),
                  )
                }
                className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-lg border border-stone-200 bg-white px-3 py-1 text-xs font-extrabold text-stone-800 transition-colors hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-45 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
              >
                <span>المرحلة التالية</span>
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Stage 4: بوصلة المفتشية (مطلوب في الباك vs خارج المنهاج) */}
      <section
        data-testid="ministry-inspector-compass"
        className="grid grid-cols-1 gap-3 md:grid-cols-2"
      >
        <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/45 p-3.5 dark:border-emerald-500/25 dark:bg-emerald-500/10">
          <h4 className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-900 dark:text-emerald-300">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>بوصلة المفتشية · مطلوب وممتحن في الباك</span>
          </h4>
          <ul className="mt-2 space-y-1.5">
            {progression.syllabusScope.examinedCoreAr.map((item, idx) => (
              <li
                key={idx}
                className="text-xs font-bold leading-relaxed text-emerald-950 dark:text-emerald-100"
              >
                ✓ {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-amber-200/80 bg-amber-50/55 p-3.5 dark:border-amber-500/30 dark:bg-amber-500/10">
          <h4 className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-900 dark:text-amber-300">
            <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>خارج المنهاج الرسمي (لا تضيّع وقتك في حفظه)</span>
          </h4>
          <ul className="mt-2 space-y-1.5">
            {progression.syllabusScope.excludedFromBacAr.map((item, idx) => (
              <li
                key={idx}
                className="text-xs font-bold leading-relaxed text-amber-950 dark:text-amber-100"
              >
                ✕ {item}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Stage 5: تقييم الكفاءة الشامل والمعالجة البيداغوجية */}
      <section className="rounded-xl border border-stone-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="min-w-0 flex-1 space-y-1">
            <h4 className="inline-flex items-center gap-1.5 text-xs font-extrabold text-stone-950 dark:text-white">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-stone-900 text-[11px] font-extrabold text-white tabular-nums dark:bg-teal-500 dark:text-slate-950">
                5
              </span>
              <span>تقييم الكفاءة الشامل والمعالجة البيداغوجية</span>
            </h4>
            <p className="text-xs font-bold leading-relaxed text-stone-800 dark:text-slate-200">
              {progression.finalCompetencyTaskAr}
            </p>
            <p className="text-xs font-medium leading-relaxed text-stone-600 dark:text-slate-400">
              توجيه المعالجة: {progression.remediationAdviceAr}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenVisualAide}
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-extrabold text-stone-800 transition-colors hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Network className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
              <span>المساعد البصري</span>
            </button>
            <button
              type="button"
              onClick={onOpenTextbook}
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-extrabold text-stone-800 transition-colors hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <BookOpen className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
              <span>الكتاب المدرسي</span>
            </button>
            <button
              type="button"
              onClick={onOpenTreasure}
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-teal-300 bg-teal-50 px-3 py-1.5 text-xs font-extrabold text-teal-900 transition-colors hover:bg-teal-100 dark:border-teal-500/40 dark:bg-teal-500/15 dark:text-teal-200 dark:hover:bg-teal-500/25"
            >
              <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
              <span>بنك التمارين</span>
            </button>
            <button
              type="button"
              onClick={onLaunchMethodoDrill}
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
            >
              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
              <span>تدرّب في المنهجية</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
