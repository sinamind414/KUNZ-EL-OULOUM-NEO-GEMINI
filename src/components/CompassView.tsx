// src/components/CompassView.tsx
// Tab 2: "البوصلة" — 5-Second Pocket Reference (Zero scroll through stacked cards).
// Verb filter bar -> ONE active Micro-Checklist card -> Compact Quick Restitution Drawer.

import { useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Play,
} from 'lucide-react';
import {
  CHECKLISTS,
  CHECKLIST_MAP,
  QUICK_RESTITUTION_VERBS,
  type ChecklistId,
} from '../lib/methodoEngine';
import { FAMILY_STYLES } from './familyStyles';
import { CaptainAvatar } from './CaptainCoach';
import BoutonMorchid from './BoutonMorchid';

interface CompassViewProps {
  onStartTargetedChecklist: (checklistId: ChecklistId) => void;
}

export function CompassView({ onStartTargetedChecklist }: CompassViewProps) {
  const [selectedId, setSelectedId] = useState<ChecklistId>('chk_analyse');
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [restitutionOpen, setRestitutionOpen] = useState(false);

  const active = CHECKLIST_MAP[selectedId];
  const fam = FAMILY_STYLES[active.family];

  const toggleStep = (stepId: string) => {
    setCheckedSteps((prev) => ({ ...prev, [stepId]: !prev[stepId] }));
  };

  const copyTemplate = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard fallback ignored silently
    }
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1600);
  };

  const primaryTemplate =
    active.steps.find((s) => s.template_ar)?.template_ar ??
    active.steps[0]?.hint_ar ??
    '';

  const tickedCount = active.steps.filter((s) => checkedSteps[s.step_id]).length;

  return (
    <div className="space-y-4">
      {/* 1. Compact Header + 7 BAC Verb Filter Bar */}
      <section className="rounded-2xl border border-stone-200 bg-white p-3.5 shadow-xs sm:p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-lg font-extrabold text-stone-950 dark:text-white">
              البوصلة في 5 ثواني
            </h1>
            <p className="text-xs text-stone-500 dark:text-slate-400">
              خيّر فعل التعليمة تاع الباك تخرجلك البطاقة الجاهزة تم تم
            </p>
          </div>
          {/* Fixed 4-family legend */}
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
            {(['describe', 'interpret', 'judge', 'compose'] as const).map((code) => (
              <span
                key={code}
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 ${FAMILY_STYLES[code].chipClass}`}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: FAMILY_STYLES[code].dotColor }}
                  aria-hidden="true"
                />
                <span>{FAMILY_STYLES[code].labelAr}</span>
              </span>
            ))}
          </div>
        </div>

        {/* 7 BAC Action Verb Selector Buttons */}
        <div
          role="tablist"
          aria-label="أفعال المنهجية السبع"
          className="flex flex-wrap gap-1.5"
        >
          {CHECKLISTS.map((chk) => {
            const isSelected = chk.id === selectedId;
            const style = FAMILY_STYLES[chk.family];
            const verbLabelMap: Record<ChecklistId, string> = {
              chk_analyse: 'حلّل',
              chk_interpret: 'فسّر / علّل',
              chk_compare: 'قارن',
              chk_hypothesis: 'اقترح فرضية',
              chk_complex_validate: 'اشرح / صادق',
              chk_scientific_text: 'نص علمي',
              chk_schema: 'مخطط / رسم',
            };
            return (
              <button
                key={chk.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setSelectedId(chk.id)}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-sm font-extrabold transition-all ${
                  isSelected
                    ? `bg-stone-900 text-white border-stone-900 shadow-xs dark:bg-teal-500 dark:text-slate-950 dark:border-teal-400`
                    : 'border-stone-200 bg-stone-50 text-stone-800 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: style.dotColor }}
                  aria-hidden="true"
                />
                <span>{verbLabelMap[chk.id]}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. ONE Active Micro-Checklist Card (zero scrolling through 7 stacked cards!) */}
      <section
        aria-label={`بطاقة ${active.title_ar}`}
        className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs sm:p-5 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-0.5 text-xs font-extrabold ${fam.chipClass}`}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: fam.dotColor }}
                  aria-hidden="true"
                />
                <span>{fam.labelAr}</span>
              </span>
              <span className="text-xs font-semibold text-stone-500 dark:text-slate-400">
                الأفعال: {active.trigger_verbs.join(' · ')}
              </span>
            </div>
            <h2 className="text-xl font-extrabold text-stone-950 dark:text-white">
              {active.title_ar}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => onStartTargetedChecklist(active.id)}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
          >
            <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            <span>تدرّب عليها في 3 دقايق</span>
          </button>
        </div>

        {/* 3-4 Interactive Tickable Steps */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-stone-500 dark:text-slate-400">
            <span>خطوات الإجابة الرسمية (اضغط باش تأشّر عليها):</span>
            <span className="tabular-nums">
              {tickedCount} / {active.steps.length}
            </span>
          </div>

          {active.steps.map((step, idx) => {
            const isChecked = Boolean(checkedSteps[step.step_id]);
            return (
              <button
                key={step.step_id}
                type="button"
                role="checkbox"
                aria-checked={isChecked}
                onClick={() => toggleStep(step.step_id)}
                className={`flex w-full items-start gap-3 rounded-xl border p-3 text-right transition-all ${
                  isChecked
                    ? 'border-emerald-400 bg-emerald-50/70 dark:border-emerald-500/45 dark:bg-emerald-500/10'
                    : 'border-stone-200 bg-stone-50/60 hover:border-stone-300 dark:border-slate-800 dark:bg-slate-800/40 dark:hover:border-slate-700'
                }`}
              >
                <span
                  className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border text-xs font-extrabold transition-colors ${
                    isChecked
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-stone-300 bg-white text-stone-600 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-300'
                  }`}
                >
                  {isChecked ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : idx + 1}
                </span>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`text-sm font-extrabold ${
                        isChecked
                          ? 'text-emerald-900 line-through dark:text-emerald-200'
                          : 'text-stone-900 dark:text-white'
                      }`}
                    >
                      {step.label_ar}
                    </span>
                    {step.optional && (
                      <span className="text-[11px] font-semibold text-stone-500 dark:text-slate-400">
                        (عند اللزوم)
                      </span>
                    )}
                  </div>
                  <p className="text-sm leading-relaxed text-stone-700 dark:text-slate-300">
                    {step.template_ar ?? step.hint_ar}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Ready Connector + Fatal Trap + Darija Tip (Compact 2-col row) */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {/* Copyable Connector */}
          <div className="min-w-0 flex flex-col justify-between gap-2 rounded-xl border border-stone-200 bg-stone-50 p-3 dark:border-slate-800 dark:bg-slate-800/50">
            <div>
              <span className="text-xs font-extrabold text-teal-800 dark:text-teal-300">
                رابط جاهز للورقة (فصحى رسمية)
              </span>
              <p className="mt-1 text-sm font-medium leading-relaxed text-stone-800 dark:text-slate-100">
                {primaryTemplate}
              </p>
            </div>
            <button
              type="button"
              onClick={() => copyTemplate(primaryTemplate, active.id)}
              className="inline-flex min-h-[38px] w-fit items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-bold text-stone-800 transition-colors hover:bg-stone-100 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              {copiedId === active.id ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  <span>تم النسخ!</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>انسخ الرابط</span>
                </>
              )}
            </button>
          </div>

          {/* Fatal Trap + Darija Tip */}
          <div className="min-w-0 space-y-2 rounded-xl border border-rose-200 bg-rose-50/70 p-3 dark:border-rose-500/30 dark:bg-rose-500/10">
            <div className="flex items-start gap-2">
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400"
                aria-hidden="true"
              />
              <div>
                <span className="text-xs font-extrabold text-rose-800 dark:text-rose-300">
                  الفخ القاتل ❌
                </span>
                <p className="mt-0.5 text-sm leading-relaxed text-rose-950 dark:text-rose-100">
                  {active.fatal_trap_ar}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5 border-t border-rose-200/80 pt-2.5 dark:border-rose-500/20">
              <CaptainAvatar size="xs" className="mt-0.5" />
              <div className="space-y-2">
                <p className="text-xs font-bold leading-relaxed text-stone-800 dark:text-slate-200">
                  كوتش سينا: {active.darija_tip_ar}
                </p>
                <BoutonMorchid
                  origine={`compass-${active.id}`}
                  label={`اسأل كوتش سينا عن منهجية ${active.short_ar}`}
                  question={`اشرح لي خطوات منهجية «${active.title_ar}» في الباك وكيف أتجنب فخ: ${active.fatal_trap_ar}`}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Compact Expandable Drawer: Quick Restitution Card (Exercise 1) */}
      <section className="rounded-2xl border border-stone-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          aria-expanded={restitutionOpen}
          onClick={() => setRestitutionOpen((v) => !v)}
          className="flex min-h-[52px] w-full items-center justify-between gap-3 px-4 py-3 text-right"
        >
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-4.5 w-4.5 text-teal-700 dark:text-teal-300" aria-hidden="true" />
            <div>
              <span className="block text-sm font-extrabold text-stone-900 dark:text-white">
                بطاقة الاسترجاع السريع (التمرين 1)
              </span>
              <span className="block text-xs text-stone-500 dark:text-slate-400">
                عرّف · سمّ / تعرّف · اذكر / عدّد · صنّف — بلا ما تحلّ بطاقة طويلة
              </span>
            </div>
          </div>
          {restitutionOpen ? (
            <ChevronUp className="h-5 w-5 shrink-0 text-stone-500" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-5 w-5 shrink-0 text-stone-500" aria-hidden="true" />
          )}
        </button>

        {restitutionOpen && (
          <div className="grid grid-cols-1 gap-2 border-t border-stone-200 p-3.5 sm:grid-cols-2 dark:border-slate-800">
            {QUICK_RESTITUTION_VERBS.map((item) => (
              <div
                key={item.verb}
                className="rounded-xl border border-stone-200 bg-stone-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/50"
              >
                <span className="inline-block text-sm font-extrabold text-teal-800 dark:text-teal-300">
                  {item.verb}
                </span>
                <p className="mt-1 text-sm font-semibold text-stone-900 dark:text-white">
                  {item.rule}
                </p>
                <p className="mt-1 text-xs text-rose-700 dark:text-rose-300">
                  تجنّب: {item.trap}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
