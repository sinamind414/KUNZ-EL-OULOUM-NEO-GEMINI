// src/components/StudentLevelRoadmapCard.tsx
// Gen-Z instant-clarity 5-step Level Roadmap for Takadoumi ("تقدّمي"):
// Shows all 5 crests side-by-side (مبتدئ -> مقبول -> جيّد -> جيّد جداً -> ممتاز),
// clearly marks "أنت هنا" on the active level, shows completed vs upcoming tiers,
// and surfaces the 3 core numbers (تقدير الباك · الرادار · السلسلة) with zero clutter.

import { Check, Flame, Lock, Share2, Zap } from 'lucide-react';
import {
  getStudentLevelInfo,
  STUDENT_LEVEL_TIERS,
  type StudentLevelNumber,
} from '../lib/studentLevel';
import { LevelBadgeIcon } from './LevelBadgeIcon';

export interface StudentLevelRoadmapCardProps {
  totalXp: number;
  estimatedGrade: number;
  radarAverage: number;
  radarDelta?: number;
  streakDays: number;
  onShare?: () => void;
  onTitleTap?: () => void;
}

const LEVEL_ACCENT_TEXT: Record<StudentLevelNumber, string> = {
  1: 'text-[#64748B] dark:text-slate-300',
  2: 'text-[#B45309] dark:text-amber-300',
  3: 'text-[#0E9F6E] dark:text-emerald-300',
  4: 'text-[#2563EB] dark:text-blue-300',
  5: 'text-[#D97706] dark:text-amber-300',
};

const LEVEL_ACTIVE_CARD: Record<StudentLevelNumber, string> = {
  1: 'border-slate-400/70 bg-slate-50 dark:border-slate-500 dark:bg-slate-800/80',
  2: 'border-amber-600/60 bg-amber-50/90 dark:border-amber-500/70 dark:bg-amber-950/45',
  3: 'border-emerald-500/70 bg-emerald-50/90 dark:border-emerald-400/70 dark:bg-emerald-950/45',
  4: 'border-blue-500/70 bg-blue-50/90 dark:border-blue-400/70 dark:bg-blue-950/45',
  5: 'border-amber-500/80 bg-amber-50/95 dark:border-amber-400/80 dark:bg-amber-950/50',
};

export function StudentLevelRoadmapCard({
  totalXp,
  estimatedGrade,
  radarAverage,
  radarDelta = 0,
  streakDays,
  onShare,
  onTitleTap,
}: StudentLevelRoadmapCardProps) {
  const info = getStudentLevelInfo(totalXp);

  // Overall progress along the 4 gaps connecting the 5 crests (0..100%)
  const trackProgressPct =
    info.level >= 5
      ? 100
      : Math.min(100, ((info.level - 1) + info.progressPercent / 100) * 25);

  return (
    <div
      data-testid="takadoumi-level-roadmap-card"
      className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs sm:p-5 dark:border-slate-800 dark:bg-slate-900"
    >
      {/* Top Row: Current Level Crest + Mention + Total XP + Share */}
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <LevelBadgeIcon level={info.level} size="lg" />
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-stone-500 dark:text-slate-400">
              مستواك الآن · {info.level} من {info.maxLevel}
            </p>
            <h1
              onClick={onTitleTap}
              className={`truncate text-xl font-black tracking-tight select-none sm:text-2xl ${LEVEL_ACCENT_TEXT[info.level]}`}
            >
              {info.labelAr}
            </h1>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <span
            dir="ltr"
            data-testid="takadoumi-level-xp-total"
            className="inline-flex items-center gap-1 rounded-full border border-amber-300/80 bg-amber-50 px-2.5 py-1 text-xs font-black text-stone-900 tabular-nums sm:text-sm dark:border-amber-500/40 dark:bg-amber-950/40 dark:text-white"
          >
            <Zap
              className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-500"
              aria-hidden="true"
            />
            <span>{info.currentXp} XP</span>
          </span>

          {onShare && (
            <button
              type="button"
              data-testid="takadoumi-hub-share-btn"
              onClick={onShare}
              aria-label="مشاركة بطاقة التقدّم"
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-stone-200 bg-white px-2.5 text-xs font-extrabold text-stone-700 transition-colors hover:bg-stone-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Share2
                className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400"
                aria-hidden="true"
              />
              <span className="hidden sm:inline">شارك</span>
            </button>
          )}
        </div>
      </div>

      {/* 5-Step Visual Ladder (Step-by-step where the student stands right now) */}
      <div className="relative mt-5">
        {/* Connecting horizontal track behind the 5 crests (RTL right-to-left) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-[42px] right-[10%] left-[10%] h-1.5 overflow-hidden rounded-full bg-stone-200 dark:bg-slate-800"
        >
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{
              width: `${trackProgressPct}%`,
              backgroundColor: info.color,
            }}
          />
        </div>

        <ol
          aria-label="مسار المستويات الخمسة"
          className="relative z-10 grid grid-cols-5 gap-1 sm:gap-2"
        >
          {STUDENT_LEVEL_TIERS.map((tier) => {
            const isCurrent = tier.level === info.level;
            const isCompleted = tier.level < info.level;
            const isLocked = tier.level > info.level;

            return (
              <li
                key={tier.level}
                data-testid={`takadoumi-level-step-${tier.level}`}
                aria-current={isCurrent ? 'step' : undefined}
                className="flex min-w-0 flex-col items-center text-center"
              >
                {/* Top Status Tag ("أنت هنا" / Check / Lock) */}
                <div className="mb-1 flex h-5 items-center justify-center">
                  {isCurrent ? (
                    <span
                      style={{ backgroundColor: info.color }}
                      className="inline-flex items-center whitespace-nowrap rounded-full px-1.5 py-0.5 text-[9px] font-black text-white shadow-2xs sm:px-2 sm:text-[10px]"
                    >
                      أنت هنا
                    </span>
                  ) : isCompleted ? (
                    <span
                      aria-label="مُكتمل"
                      className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-600 text-white dark:bg-emerald-500 dark:text-slate-950"
                    >
                      <Check className="h-2.5 w-2.5 stroke-[3]" aria-hidden="true" />
                    </span>
                  ) : (
                    <span
                      aria-label="مغلق"
                      className="flex h-4 w-4 items-center justify-center rounded-full bg-stone-100 text-stone-400 dark:bg-slate-800 dark:text-slate-500"
                    >
                      <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                    </span>
                  )}
                </div>

                {/* Crest Node */}
                <div
                  className={`flex h-11 w-11 items-center justify-center rounded-2xl border-2 transition-all sm:h-13 sm:w-13 ${
                    isCurrent
                      ? `${LEVEL_ACTIVE_CARD[tier.level]} scale-105 shadow-sm`
                      : isCompleted
                        ? 'border-emerald-300/80 bg-white dark:border-emerald-500/45 dark:bg-slate-900'
                        : 'border-stone-200 bg-stone-50/90 opacity-50 grayscale-[40%] dark:border-slate-800 dark:bg-slate-950/70'
                  }`}
                >
                  <LevelBadgeIcon level={tier.level} size="md" />
                </div>

                {/* Mention Label */}
                <span
                  className={`mt-1.5 whitespace-nowrap text-[10px] leading-tight font-extrabold sm:text-xs ${
                    isCurrent
                      ? LEVEL_ACCENT_TEXT[tier.level]
                      : isCompleted
                        ? 'text-stone-800 dark:text-slate-200'
                        : 'text-stone-400 dark:text-slate-500'
                  }`}
                >
                  {tier.labelAr}
                </span>

                {/* XP Threshold */}
                <span
                  dir="ltr"
                  className={`mt-0.5 text-[9px] font-bold tabular-nums sm:text-[10px] ${
                    isLocked
                      ? 'text-stone-400 dark:text-slate-600'
                      : 'text-stone-500 dark:text-slate-400'
                  }`}
                >
                  {tier.minXp} XP
                </span>
              </li>
            );
          })}
        </ol>
      </div>

      {/* Direct Next-Step Progress Bar */}
      <div className="mt-4 rounded-xl bg-stone-50 px-3 py-2.5 dark:bg-slate-950/60">
        <div className="flex items-center justify-between gap-2 text-xs font-extrabold">
          <span className="truncate text-stone-700 dark:text-slate-200">
            {info.level < 5 && info.nextLabelAr ? (
              <>
                تبقّى <span dir="ltr" className="tabular-nums">{info.remainingXp} XP</span> لفتح «{info.nextLabelAr}»
              </>
            ) : (
              'وصلت لأعلى مستوى (ممتاز) — حافظ على القمّة!'
            )}
          </span>
          <span
            className={`shrink-0 tabular-nums ${LEVEL_ACCENT_TEXT[info.level]}`}
          >
            {info.progressPercent}%
          </span>
        </div>
        <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-stone-200 dark:bg-slate-800">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{
              width: `${Math.max(info.level === 5 ? 100 : info.progressPercent, info.currentXp > 0 ? 4 : 0)}%`,
              backgroundColor: info.color,
            }}
          />
        </div>
      </div>

      {/* 3 Instant Gen-Z Key Numbers (Zero Sentences) */}
      <div className="mt-3 grid grid-cols-3 gap-2">
        <div className="rounded-xl border border-stone-200/80 bg-stone-50/70 px-2.5 py-2 text-center dark:border-slate-800 dark:bg-slate-950/50">
          <p className="text-[10px] font-bold text-stone-500 dark:text-slate-400">
            تقدير الباك
          </p>
          <p className="mt-0.5 text-base font-black text-stone-950 tabular-nums sm:text-lg dark:text-white">
            {estimatedGrade}/20
          </p>
        </div>

        <div className="rounded-xl border border-stone-200/80 bg-stone-50/70 px-2.5 py-2 text-center dark:border-slate-800 dark:bg-slate-950/50">
          <p className="text-[10px] font-bold text-stone-500 dark:text-slate-400">
            الرادار
          </p>
          <p className="mt-0.5 flex items-baseline justify-center gap-1 text-base font-black text-teal-700 tabular-nums sm:text-lg dark:text-teal-300">
            <span data-testid="kpi-radar-average">{radarAverage}%</span>
            {radarDelta > 0 && (
              <span
                data-testid="kpi-radar-delta"
                className="text-[10px] font-extrabold text-emerald-600 dark:text-emerald-400"
              >
                +{radarDelta}%
              </span>
            )}
          </p>
        </div>

        <div className="rounded-xl border border-stone-200/80 bg-stone-50/70 px-2.5 py-2 text-center dark:border-slate-800 dark:bg-slate-950/50">
          <p className="text-[10px] font-bold text-stone-500 dark:text-slate-400">
            السلسلة
          </p>
          <p className="mt-0.5 flex items-center justify-center gap-1 text-base font-black text-orange-600 tabular-nums sm:text-lg dark:text-orange-400">
            <Flame className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{streakDays} يوم</span>
          </p>
        </div>
      </div>
    </div>
  );
}
