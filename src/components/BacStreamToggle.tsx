// src/components/BacStreamToggle.tsx
// Compact, zero-clutter 1-click Algerian BAC Stream Switcher:
// Sciences Expérimentales (3AS SE: 11 units · 3 exercises · 4h30)
// vs Mathématiques (3AS Math: 4 core Protein+Immunity units · 2 exercises · 2h30)

import { GraduationCap } from 'lucide-react';
import {
  BAC_STREAMS,
  getBacStreamForLevel,
  getLevelForBacStream,
  type BacStreamId,
} from '../lib/bacStreamAndMastery';
import type { StudentLevelId } from '../lib/guidedFlow';

interface BacStreamToggleProps {
  levelId: StudentLevelId;
  onChangeLevel: (nextLevel: StudentLevelId) => void;
  compact?: boolean;
  testIdPrefix?: string;
}

export function BacStreamToggle({
  levelId,
  onChangeLevel,
  compact = false,
  testIdPrefix = 'stream-toggle',
}: BacStreamToggleProps) {
  const activeStream: BacStreamId = getBacStreamForLevel(levelId);
  const meta = BAC_STREAMS[activeStream];

  const handleSelect = (stream: BacStreamId) => {
    if (stream === activeStream) return;
    onChangeLevel(getLevelForBacStream(stream));
  };

  return (
    <div
      data-testid={`${testIdPrefix}-bar`}
      className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900 ${
        compact ? '' : 'shadow-2xs'
      }`}
    >
      <div className="flex min-w-0 items-center gap-2">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300">
          <GraduationCap className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-extrabold text-stone-900 dark:text-white">
            الشعبة: {meta.labelAr}
          </p>
          {!compact && (
            <p className="truncate text-[11px] font-semibold text-stone-500 dark:text-slate-400">
              {meta.summaryAr}
            </p>
          )}
        </div>
      </div>

      <div
        role="group"
        aria-label="تبديل الشعبة بين علوم تجريبية ورياضيات"
        className="inline-flex shrink-0 rounded-xl border border-stone-200 bg-stone-100 p-0.5 dark:border-slate-700 dark:bg-slate-800"
      >
        <button
          type="button"
          data-testid={`${testIdPrefix}-scexp`}
          aria-pressed={activeStream === 'scexp'}
          onClick={() => handleSelect('scexp')}
          className={`min-h-[32px] cursor-pointer whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-extrabold transition-colors ${
            activeStream === 'scexp'
              ? 'bg-teal-700 text-white shadow-2xs dark:bg-teal-500 dark:text-slate-950'
              : 'text-stone-600 hover:text-stone-950 dark:text-slate-300 dark:hover:text-white'
          }`}
        >
          علوم تجريبية (3 تمارين)
        </button>
        <button
          type="button"
          data-testid={`${testIdPrefix}-math`}
          aria-pressed={activeStream === 'math'}
          onClick={() => handleSelect('math')}
          className={`min-h-[32px] cursor-pointer whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-extrabold transition-colors ${
            activeStream === 'math'
              ? 'bg-teal-700 text-white shadow-2xs dark:bg-teal-500 dark:text-slate-950'
              : 'text-stone-600 hover:text-stone-950 dark:text-slate-300 dark:hover:text-white'
          }`}
        >
          رياضيات (تمرينان)
        </button>
      </div>
    </div>
  );
}
