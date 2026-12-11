// src/components/KeywordTypeIcon.tsx
// Renders the crisp small semantic icon beside each classified keyword in Manhadjiya exercises:
// فعل (Zap), معطيات (Database), سند (FileText), قيد (ShieldAlert).

import { Database, FileText, ShieldAlert, Zap } from 'lucide-react';
import {
  KEYWORD_SELECTION_MAP,
  type KeywordSelectionType,
} from '../lib/textSelectionHighlights';

export const KEYWORD_TYPE_ICON_MAP: Record<KeywordSelectionType, typeof Zap> = {
  verb: Zap,
  subject: FileText,
  data: Database,
  constraint: ShieldAlert,
};

export const KEYWORD_TYPE_ICON_COLOR: Record<KeywordSelectionType, string> = {
  verb: 'text-rose-600 dark:text-rose-400',
  subject: 'text-amber-600 dark:text-amber-400',
  data: 'text-sky-600 dark:text-sky-400',
  constraint: 'text-emerald-600 dark:text-emerald-400',
};

export const KEYWORD_GLOW_CLASS: Record<KeywordSelectionType, string> = {
  verb: 'methodo-kw-glow-verb',
  subject: 'methodo-kw-glow-subject',
  data: 'methodo-kw-glow-data',
  constraint: 'methodo-kw-glow-constraint',
};

export function KeywordTypeIcon({
  type,
  className = 'h-3 w-3',
  inline = false,
}: {
  type: KeywordSelectionType;
  className?: string;
  inline?: boolean;
}) {
  const Icon = KEYWORD_TYPE_ICON_MAP[type];
  const label = KEYWORD_SELECTION_MAP[type].shortLabelAr;
  return (
    <span
      data-testid={`keyword-type-icon-${type}`}
      title={label}
      aria-hidden="true"
      className={
        inline
          ? `mr-0.5 inline-flex shrink-0 select-none align-middle ${KEYWORD_TYPE_ICON_COLOR[type]}`
          : `inline-flex shrink-0 items-center ${KEYWORD_TYPE_ICON_COLOR[type]}`
      }
    >
      <Icon className={className} strokeWidth={2.4} />
    </span>
  );
}
