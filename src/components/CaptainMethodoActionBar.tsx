// src/components/CaptainMethodoActionBar.tsx
// Compact Action Bar rendered inside Capitaine Chat when «وضع المنهجية»
// (Manhadjiya Mode) is active. Provides 1-tap guided methodology assistance
// buttons (استخراج المعطيات · تفكيك التعليمات · الاستنتاج العلمي) that route
// directly to Capitaine's deterministic ONEC methodology helpers.

import { BarChart3, CheckCircle2, Compass, ListChecks } from 'lucide-react';

export interface CaptainMethodoActionPayload {
  id: 'extract_data' | 'decompose_instructions' | 'scientific_conclusion';
  labelAr: string;
  questionAr: string;
  origine:
    | 'manhadjiya-action-extract-data'
    | 'manhadjiya-action-decompose'
    | 'manhadjiya-action-conclusion';
}

export const CAPTAIN_CHAT_METHODO_ACTIONS: readonly CaptainMethodoActionPayload[] = [
  {
    id: 'extract_data',
    labelAr: 'استخراج المعطيات',
    questionAr: 'ساعدني في خطوة استخراج المعطيات والقيم العددية من الوثيقة وفق المنهجية العلمية',
    origine: 'manhadjiya-action-extract-data',
  },
  {
    id: 'decompose_instructions',
    labelAr: 'تفكيك التعليمات',
    questionAr: 'ساعدني في خطوة تفكيك التعليمات وتحديد الأفعال الإجرائية بدقة',
    origine: 'manhadjiya-action-decompose',
  },
  {
    id: 'scientific_conclusion',
    labelAr: 'الاستنتاج العلمي',
    questionAr: 'ساعدني في صياغة الاستنتاج العلمي والمصادقة بعلامة كاملة في البكالوريا',
    origine: 'manhadjiya-action-conclusion',
  },
] as const;

interface CaptainMethodoActionBarProps {
  visible: boolean;
  activeActionId?: CaptainMethodoActionPayload['id'] | null;
  onTriggerAction: (payload: CaptainMethodoActionPayload) => void;
}

const ACTION_ICONS = {
  extract_data: BarChart3,
  decompose_instructions: ListChecks,
  scientific_conclusion: CheckCircle2,
} as const;

export function CaptainMethodoActionBar({
  visible,
  activeActionId = null,
  onTriggerAction,
}: CaptainMethodoActionBarProps) {
  if (!visible) return null;

  return (
    <div
      dir="rtl"
      data-testid="captain-chat-methodo-action-bar"
      role="toolbar"
      aria-label="شريط أوامر وضع المنهجية السريع"
      className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-teal-200/80 bg-teal-50/85 px-3 py-2 sm:px-4 dark:border-teal-500/25 dark:bg-teal-950/35"
    >
      <span className="inline-flex items-center gap-1 text-[11px] font-black text-teal-900 dark:text-teal-200">
        <Compass className="h-3.5 w-3.5 shrink-0 text-teal-700 dark:text-teal-300" aria-hidden="true" />
        <span>وضع المنهجية:</span>
      </span>

      <div className="flex flex-wrap items-center gap-1.5">
        {CAPTAIN_CHAT_METHODO_ACTIONS.map((item) => {
          const Icon = ACTION_ICONS[item.id];
          const isSelected = activeActionId === item.id;
          return (
            <button
              key={item.id}
              type="button"
              data-testid={`captain-chat-action-${item.id}`}
              onClick={() => onTriggerAction(item)}
              className={`inline-flex min-h-[30px] cursor-pointer items-center gap-1 rounded-xl border px-2.5 py-1 text-[11px] font-extrabold transition-all active:scale-95 ${
                isSelected
                  ? 'border-teal-700 bg-teal-700 text-white shadow-xs dark:border-teal-400 dark:bg-teal-400 dark:text-slate-950'
                  : 'border-teal-300/80 bg-white text-teal-950 hover:border-teal-500 hover:bg-teal-100/70 dark:border-teal-500/35 dark:bg-slate-900 dark:text-teal-100 dark:hover:bg-teal-500/20'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{item.labelAr}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
