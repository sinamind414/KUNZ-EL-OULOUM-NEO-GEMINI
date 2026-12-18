// src/components/DailyCoachGuideCard.tsx
// Top-of-home "مهمة اليوم" card: real level -> BAC target, today's unit,
// one-sentence pedagogical reason, 2-3 checkable micro-steps, and a single
// big primary button that jumps STRAIGHT to the right screen + unit.
// Light/dark ready, zero horizontal overflow at 375px.

import {
  ArrowLeft,
  BookOpen,
  Brain,
  Check,
  CheckCircle2,
  Circle,
  Layers,
  PenLine,
  Settings2,
  Sparkles,
  Target,
  Zap,
} from 'lucide-react';
import type { CoachPlanStep, DailyCoachPlan } from '../lib/coachProfile';
import { formatCoachTargetLabelAr } from '../lib/coachProfile';
import { COACH_SINA_BRAND_AR, COACH_SINA_ICONS } from '../lib/coachSinaIcons';

interface DailyCoachGuideCardProps {
  plan: DailyCoachPlan;
  completedStepIds: readonly string[];
  /** Opens the onboarding wizard again ("تعديل خطتي"). */
  onEditPlan: () => void;
  /** Launches a step on its real screen with the right unit preselected. */
  onStartStep: (step: CoachPlanStep) => void;
  /** Check/uncheck a micro-step without launching it. */
  onToggleStep: (stepId: string) => void;
  /** Opens the onboarding wizard when no unit is selected yet. */
  onStartOnboarding: () => void;
}

const ACTION_ICON: Record<CoachPlanStep['action'], typeof BookOpen> = {
  lesson: BookOpen,
  flashcards: Layers,
  qcm: CheckCircle2,
  methodo: PenLine,
  recall: Brain,
  bac_drill: Zap,
};

const ACTION_BADGE_AR: Record<CoachPlanStep['action'], string> = {
  lesson: 'درس',
  flashcards: 'بطاقات',
  qcm: 'QCM',
  methodo: 'منهجية',
  recall: 'استرجاع',
  bac_drill: 'باك',
};

export function DailyCoachGuideCard({
  plan,
  completedStepIds,
  onEditPlan,
  onStartStep,
  onToggleStep,
  onStartOnboarding,
}: DailyCoachGuideCardProps) {
  const isReady = plan.status === 'ready' && plan.steps.length > 0;
  const completed = new Set(completedStepIds);
  const doneCount = plan.steps.filter((step) => completed.has(step.id)).length;
  const nextStep =
    plan.steps.find((step) => !completed.has(step.id)) ?? plan.steps[0] ?? null;
  const allDone = isReady && doneCount === plan.steps.length;

  return (
    <section
      dir="rtl"
      data-testid="daily-coach-guide-card"
      aria-label="مهمة اليوم من كوتش سينا"
      className="w-full min-w-0 overflow-hidden rounded-2xl border border-teal-600/25 bg-white shadow-xs dark:border-teal-400/30 dark:bg-slate-900"
    >
      {/* HEADER: level -> target + edit plan */}
      <div className="flex items-start justify-between gap-2 border-b border-stone-200/80 bg-stone-50/80 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950/50">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <img
            src={COACH_SINA_ICONS.coachPortrait}
            alt={COACH_SINA_BRAND_AR}
            className="h-8 w-8 shrink-0 rounded-full border-2 border-teal-400/70 object-cover"
          />
          <div className="min-w-0">
            <p className="truncate text-[11px] font-extrabold text-teal-700 dark:text-teal-300">
              {COACH_SINA_BRAND_AR} · مهمة اليوم
            </p>
            <p
              data-testid="daily-coach-level-target"
              className="truncate text-xs font-black text-stone-900 tabular-nums dark:text-white"
            >
              {plan.levelLabelAr} ← هدف {formatCoachTargetLabelAr(plan.bacTargetScore)}
            </p>
          </div>
        </div>

        <button
          type="button"
          data-testid="daily-coach-edit-plan-btn"
          onClick={onEditPlan}
          className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1 rounded-lg px-2 text-[11px] font-extrabold text-stone-500 transition-colors hover:bg-stone-200/70 hover:text-stone-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
        >
          <Settings2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="whitespace-nowrap">تعديل خطتي</span>
        </button>
      </div>

      {!isReady ? (
        /* FALLBACK: no studied unit selected yet */
        <div className="px-3.5 py-4">
          <p className="text-sm font-extrabold leading-snug text-stone-900 dark:text-white">
            لم نختر بعد الوحدات التي درستها
          </p>
          <p className="mt-1 text-xs leading-relaxed text-stone-600 dark:text-slate-300">
            {plan.reasonAr}
          </p>
          <button
            type="button"
            data-testid="daily-coach-empty-cta"
            onClick={onStartOnboarding}
            className="mt-3 inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 text-sm font-extrabold text-white transition-colors hover:bg-teal-700 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
          >
            <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>حدّد وحداتي في دقيقة</span>
          </button>
        </div>
      ) : (
        <div className="px-3.5 py-3">
          {/* TARGET UNIT */}
          <div className="flex items-center gap-1.5">
            <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-teal-100 px-1.5 py-0.5 text-[10px] font-extrabold text-teal-900 dark:bg-teal-500/20 dark:text-teal-200">
              <Target className="h-3 w-3" aria-hidden="true" />
              وحدة اليوم
            </span>
            <p
              data-testid="daily-coach-target-unit"
              className="min-w-0 flex-1 truncate text-xs font-extrabold text-stone-900 dark:text-white"
              title={plan.targetUnitTitleAr}
            >
              {plan.targetUnitTitleAr}
            </p>
          </div>

          {/* PEDAGOGICAL REASON */}
          <p
            data-testid="daily-coach-reason"
            className="mt-1.5 text-xs leading-relaxed text-stone-600 dark:text-slate-300"
          >
            {plan.reasonAr}
          </p>

          {/* MICRO-STEPS */}
          <ul className="mt-2.5 space-y-1.5">
            {plan.steps.map((step) => {
              const Icon = ACTION_ICON[step.action];
              const isDone = completed.has(step.id);
              return (
                <li key={step.id}>
                  <div
                    data-testid={`daily-coach-step-${step.order}`}
                    className={`flex min-w-0 items-stretch gap-1 rounded-xl border transition-colors ${
                      isDone
                        ? 'border-teal-500/40 bg-teal-50/60 dark:border-teal-400/30 dark:bg-teal-500/10'
                        : 'border-stone-200 bg-white dark:border-slate-700 dark:bg-slate-800/50'
                    }`}
                  >
                    <button
                      type="button"
                      data-testid={`daily-coach-step-toggle-${step.order}`}
                      aria-pressed={isDone}
                      aria-label={`${isDone ? 'إلغاء' : 'تأكيد'} إنجاز: ${step.titleAr}`}
                      onClick={() => onToggleStep(step.id)}
                      className="flex min-h-[48px] w-11 shrink-0 cursor-pointer items-center justify-center text-teal-700 transition-colors hover:bg-teal-50 dark:text-teal-300 dark:hover:bg-teal-500/10"
                    >
                      {isDone ? (
                        <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                      ) : (
                        <Circle className="h-5 w-5" aria-hidden="true" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onStartStep(step)}
                      className="flex min-h-[48px] min-w-0 flex-1 cursor-pointer items-center gap-2 py-1.5 pe-2 text-right"
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-stone-100 text-stone-700 dark:bg-slate-700 dark:text-slate-200">
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex min-w-0 items-center gap-1.5">
                          <span
                            className={`min-w-0 truncate text-xs font-extrabold ${
                              isDone
                                ? 'text-stone-500 line-through dark:text-slate-400'
                                : 'text-stone-900 dark:text-white'
                            }`}
                          >
                            {step.order}. {step.titleAr}
                          </span>
                          <span className="shrink-0 rounded bg-stone-100 px-1 py-0.5 text-[9px] font-bold text-stone-500 tabular-nums dark:bg-slate-700 dark:text-slate-300">
                            {step.durationMinutes} د
                          </span>
                        </span>
                        <span className="mt-0.5 block truncate text-[10px] font-medium text-stone-500 dark:text-slate-400">
                          {step.detailAr}
                        </span>
                      </span>
                      <span className="shrink-0 rounded-md bg-stone-100 px-1.5 py-0.5 text-[9px] font-extrabold text-stone-600 dark:bg-slate-700 dark:text-slate-300">
                        {ACTION_BADGE_AR[step.action]}
                      </span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>

          {/* PROGRESS + PRIMARY CTA */}
          <div className="mt-2.5 flex items-center justify-between gap-2">
            <p className="text-[11px] font-extrabold text-stone-500 tabular-nums dark:text-slate-400">
              {doneCount}/{plan.steps.length} خطوات · {plan.totalMinutes} د
            </p>
            <div
              aria-hidden="true"
              className="h-1.5 w-24 shrink-0 overflow-hidden rounded-full bg-stone-200 dark:bg-slate-700"
            >
              <div
                className="h-full rounded-full bg-teal-500 transition-all duration-300"
                style={{
                  width: `${Math.round((doneCount / plan.steps.length) * 100)}%`,
                }}
              />
            </div>
          </div>

          <button
            type="button"
            data-testid="daily-coach-start-btn"
            disabled={!nextStep}
            onClick={() => nextStep && onStartStep(nextStep)}
            className="mt-2.5 inline-flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 text-sm font-extrabold text-white transition-colors hover:bg-teal-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
          >
            {allDone ? (
              <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>
              {allDone
                ? 'أعد مهمة اليوم'
                : doneCount > 0
                  ? 'أكمل مهمة اليوم'
                  : 'ابدأ مهمة اليوم'}
            </span>
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>
        </div>
      )}
    </section>
  );
}

export default DailyCoachGuideCard;
