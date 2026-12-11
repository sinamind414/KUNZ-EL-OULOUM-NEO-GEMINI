// src/components/LevelXpPill.tsx
// Unified compact RTL pill displaying the student's current level crest, Arabic mention,
// subtle divider, lightning XP icon, and tabular XP count without wrapping on 360px screens.

import { Zap } from 'lucide-react';
import { getStudentLevelInfo, type StudentLevelNumber } from '../lib/studentLevel';
import { LevelBadgeIcon } from './LevelBadgeIcon';

export interface LevelXpPillProps {
  xp: number;
  size?: 'sm' | 'md';
  className?: string;
}

const LEVEL_PILL_STYLE: Record<
  StudentLevelNumber,
  {
    surface: string;
    mentionText: string;
  }
> = {
  1: {
    surface:
      'border-slate-200/90 bg-slate-50/90 dark:border-slate-700 dark:bg-slate-800/80',
    mentionText: 'text-[#64748B] dark:text-slate-200',
  },
  2: {
    surface:
      'border-amber-700/25 bg-amber-50/75 dark:border-amber-500/35 dark:bg-amber-950/35',
    mentionText: 'text-[#B45309] dark:text-amber-300',
  },
  3: {
    surface:
      'border-emerald-600/25 bg-emerald-50/80 dark:border-emerald-500/35 dark:bg-emerald-950/35',
    mentionText: 'text-[#0E9F6E] dark:text-emerald-300',
  },
  4: {
    surface:
      'border-blue-600/25 bg-blue-50/80 dark:border-blue-500/35 dark:bg-blue-950/35',
    mentionText: 'text-[#2563EB] dark:text-blue-300',
  },
  5: {
    surface:
      'border-amber-500/35 bg-amber-50/90 dark:border-amber-400/40 dark:bg-amber-950/40',
    mentionText: 'text-[#D97706] dark:text-amber-300',
  },
};

export function LevelXpPill({
  xp,
  size = 'sm',
  className = '',
}: LevelXpPillProps) {
  const info = getStudentLevelInfo(xp);
  const palette = LEVEL_PILL_STYLE[info.level];

  return (
    <div
      data-testid="student-level-xp-pill"
      data-level={info.level}
      aria-label={`المستوى ${info.level} من ${info.maxLevel}: ${info.labelAr} — ${info.currentXp} نقطة خبرة`}
      className={`inline-flex max-w-full shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-bold shadow-2xs sm:text-sm ${palette.surface} ${className}`}
    >
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
        <LevelBadgeIcon level={info.level} size={size === 'md' ? 'md' : 'sm'} />
        <span className={`font-extrabold leading-none ${palette.mentionText}`}>
          {info.labelAr}
        </span>
      </span>

      <span
        aria-hidden="true"
        className="h-4 w-px shrink-0 bg-stone-300/80 dark:bg-slate-600"
      />

      <span className="inline-flex items-center gap-1 whitespace-nowrap">
        <Zap
          className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-500 dark:fill-amber-400 dark:text-amber-300"
          aria-hidden="true"
        />
        <span
          dir="ltr"
          className="font-extrabold leading-none tracking-tight text-stone-900 tabular-nums dark:text-white"
        >
          {info.currentXp} XP
        </span>
      </span>
    </div>
  );
}
