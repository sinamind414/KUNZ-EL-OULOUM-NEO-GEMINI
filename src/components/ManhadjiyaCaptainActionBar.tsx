// src/components/ManhadjiyaCaptainActionBar.tsx
// Dedicated Action Bar component rendered directly inside Capitaine Kunz's
// speech bubble inside ManhadjiyaView. Provides 1-tap buttons
// («تفكيك التعليمات»، «استخراج المعطيات»، «الاستنتاج العلمي») that activate
// targeted, step-specific ONEC methodology assistance + draft scaffolding.

import {
  BarChart3,
  BookOpen,
  CheckCircle2,
  ListChecks,
  Pause,
  Play,
  Sparkles,
  X,
} from 'lucide-react';
import {
  METHODO_BUBBLE_ACTION_BAR_ITEMS,
  type CaptainQuickActionId,
  type GuidedMethodoStepAssistance,
  type MethodoBubbleActionId,
} from '../lib/manhadjiyaProactiveNudges';

interface ManhadjiyaCaptainActionBarProps {
  recommendedActionId?: MethodoBubbleActionId;
  activeStepHelp: GuidedMethodoStepAssistance | null;
  onSelectStep: (actionId: MethodoBubbleActionId) => void;
  onCloseStepHelp: () => void;
  onApplyStepScaffold: (draftActionId: CaptainQuickActionId) => void;
  showReviewActionVerbBtn?: boolean;
  onToggleActionVerbHint?: () => void;
  showTimerControl?: boolean;
  isTimerPaused?: boolean;
  onToggleTimer?: () => void;
}

const STEP_ICONS = {
  decompose_instructions: ListChecks,
  extract_data: BarChart3,
  scientific_conclusion: CheckCircle2,
} as const;

export function ManhadjiyaCaptainActionBar({
  recommendedActionId,
  activeStepHelp,
  onSelectStep,
  onCloseStepHelp,
  onApplyStepScaffold,
  showReviewActionVerbBtn = false,
  onToggleActionVerbHint,
  showTimerControl = false,
  isTimerPaused = false,
  onToggleTimer,
}: ManhadjiyaCaptainActionBarProps) {
  return (
    <div
      dir="rtl"
      data-testid="manhadjiya-captain-action-bar"
      className="mt-2.5 space-y-2"
    >
      {/* Quick Action Bar */}
      <div
        role="toolbar"
        aria-label="شريط الأوامر المنهجية السريعة لكوتش سينا"
        className="flex flex-wrap items-center gap-1.5"
      >
        {METHODO_BUBBLE_ACTION_BAR_ITEMS.map((item) => {
          const Icon = STEP_ICONS[item.id];
          const isSelected = activeStepHelp?.actionId === item.id;
          const isRecommended =
            !activeStepHelp && recommendedActionId === item.id;
          return (
            <button
              key={item.id}
              type="button"
              data-testid={`manhadjiya-bubble-action-${item.id}`}
              aria-pressed={isSelected}
              title={item.shortHintAr}
              onClick={() => onSelectStep(item.id)}
              className={`inline-flex min-h-[32px] cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 py-1 text-[11px] font-extrabold transition-all active:scale-95 ${
                isSelected || isRecommended
                  ? 'border-teal-700 bg-teal-700 text-white shadow-xs hover:bg-teal-800 dark:border-teal-400 dark:bg-teal-400 dark:text-slate-950 dark:hover:bg-teal-300'
                  : 'border-stone-300/90 bg-white/95 text-stone-800 hover:border-teal-500 hover:bg-teal-50 hover:text-teal-900 dark:border-slate-700 dark:bg-slate-900/90 dark:text-slate-100 dark:hover:border-teal-400 dark:hover:bg-teal-500/15'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{item.labelAr}</span>
            </button>
          );
        })}

        {showReviewActionVerbBtn && onToggleActionVerbHint && (
          <button
            type="button"
            data-testid="capitaine-quick-action-review_action_verb"
            onClick={onToggleActionVerbHint}
            className="inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-xl border border-amber-400 bg-amber-100/90 px-2.5 py-1 text-[11px] font-black text-amber-950 transition-all hover:bg-amber-200 active:scale-95 dark:border-amber-500/50 dark:bg-amber-950/60 dark:text-amber-100"
          >
            <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>راجع الفعل الإجرائي</span>
          </button>
        )}

        {showTimerControl && onToggleTimer && (
          <button
            type="button"
            data-testid="capitaine-quick-action-toggle_timer"
            onClick={onToggleTimer}
            className={`inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-xl border px-2.5 py-1 text-[11px] font-extrabold transition-all active:scale-95 ${
              isTimerPaused
                ? 'border-teal-700 bg-teal-700 text-white hover:bg-teal-800 dark:border-teal-400 dark:bg-teal-400 dark:text-slate-950'
                : 'border-stone-300/90 bg-white/95 text-stone-800 hover:border-teal-500 hover:bg-teal-50 dark:border-slate-700 dark:bg-slate-900/90 dark:text-slate-100'
            }`}
          >
            {isTimerPaused ? (
              <>
                <Play className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>استئناف المؤقت</span>
              </>
            ) : (
              <>
                <Pause className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>إيقاف المؤقت</span>
              </>
            )}
          </button>
        )}
      </div>

      {/* Targeted Step-Specific Methodology Assistance Panel */}
      {activeStepHelp && (
        <div
          data-testid="manhadjiya-guided-step-card"
          data-step-id={activeStepHelp.actionId}
          className="space-y-2 rounded-xl border border-teal-300/90 bg-white/95 p-3 text-right text-xs text-stone-900 shadow-2xs dark:border-teal-500/40 dark:bg-slate-900/95 dark:text-slate-100"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1 text-[11px] font-black text-teal-800 dark:text-teal-300">
                <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{activeStepHelp.badgeAr}</span>
              </span>
              <p className="mt-0.5 text-xs font-black text-stone-950 dark:text-white">
                {activeStepHelp.headlineAr}
              </p>
            </div>
            <button
              type="button"
              onClick={onCloseStepHelp}
              aria-label="إغلاق المساعدة الموجهة"
              className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-stone-500 hover:bg-stone-100 hover:text-stone-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <p className="rounded-lg bg-teal-50/90 px-2.5 py-1.5 text-[11px] font-extrabold leading-relaxed text-teal-950 dark:bg-teal-950/50 dark:text-teal-100">
            {activeStepHelp.goldenRuleAr}
          </p>

          <ul className="space-y-1 text-[11px] font-semibold leading-relaxed text-stone-700 dark:text-slate-200">
            {activeStepHelp.stepsAr.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ul>

          {activeStepHelp.targetKeywordsAr.length > 0 && (
            <div className="flex flex-wrap items-center gap-1 pt-0.5">
              <span className="text-[10px] font-black text-stone-500 dark:text-slate-400">
                مفاتيح مقترحة لهذا التمرين:
              </span>
              {activeStepHelp.targetKeywordsAr.map((kw) => (
                <span
                  key={kw}
                  className="rounded-md border border-teal-200 bg-teal-50/70 px-1.5 py-0.5 text-[10px] font-extrabold text-teal-900 dark:border-teal-500/30 dark:bg-teal-950/40 dark:text-teal-200"
                >
                  {kw}
                </span>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-200/80 pt-2 dark:border-slate-800">
            <button
              type="button"
              data-testid="manhadjiya-guided-apply-btn"
              onClick={() => onApplyStepScaffold(activeStepHelp.draftActionId)}
              className="inline-flex min-h-[32px] cursor-pointer items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1 text-[11px] font-black text-white transition-colors hover:bg-teal-800 active:scale-95 dark:bg-teal-400 dark:text-slate-950 dark:hover:bg-teal-300"
            >
              <span>{activeStepHelp.applyButtonLabelAr}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
