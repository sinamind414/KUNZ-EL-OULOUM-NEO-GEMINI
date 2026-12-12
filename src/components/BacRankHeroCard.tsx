// src/components/BacRankHeroCard.tsx
// Displays the student's 5-tier BAC Rank progression (مبتدئ -> مقبول -> جيّد -> جيّد جداً -> ممتاز),
// live XP bar, Estimated BAC Grade (/20), sound effect toggle, and "شارك إنجازك" Share Story trigger.
// VAGUE 4 (v4-2 · UX-02) : les rangs sont DÉRIVÉS de STUDENT_LEVEL_TIERS (source unique des seuils XP).

import { Award, Share2, Sparkles, Volume2, VolumeX, Zap } from 'lucide-react';
import { BAC_RANKS, type RankProgressSnapshot } from '../lib/gamificationEngine';

interface BacRankHeroCardProps {
  rankSnapshot: RankProgressSnapshot;
  weeklyXp: number;
  estimatedGrade: number;
  bestCombo: number;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onOpenShareCard: () => void;
}

export function BacRankHeroCard({
  rankSnapshot,
  weeklyXp,
  estimatedGrade,
  bestCombo,
  soundEnabled,
  onToggleSound,
  onOpenShareCard,
}: BacRankHeroCardProps) {
  const gradeLabel = Number.isInteger(estimatedGrade)
    ? `${estimatedGrade}`
    : estimatedGrade.toFixed(1);

  return (
    <section
      aria-label="نظام رتب البكالوريا ونقاط الخبرة XP"
      data-testid="bac-rank-hero-card"
      className="rounded-2xl border border-stone-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-amber-300/80 bg-amber-50 text-amber-700 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300">
            <Award className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-extrabold text-stone-950 dark:text-white">
                رتبتك في الباك:{' '}
                <span
                  data-testid="bac-rank-current-title"
                  className="text-teal-700 dark:text-teal-300"
                >
                  {rankSnapshot.currentRank.titleAr}
                </span>
              </h2>
              <span
                className={`rounded-lg border px-2 py-0.5 text-[11px] font-extrabold ${rankSnapshot.currentRank.badgeClasses}`}
              >
                المستوى {rankSnapshot.currentRank.level} / {BAC_RANKS.length}
              </span>
            </div>
            <p className="text-xs font-medium text-stone-500 dark:text-slate-400">
              {rankSnapshot.currentRank.subtitleAr} · معدّلك التقديري:{' '}
              <strong
                data-testid="bac-estimated-grade"
                className="font-extrabold text-stone-900 tabular-nums dark:text-white"
              >
                {gradeLabel}/20
              </strong>
              {' · '}
              <span className="tabular-nums">XP الأسبوع: {weeklyXp}</span>
              {bestCombo >= 3 ? ` · أفضل كومبو QCM: ×${bestCombo}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="toggle-victory-sound-btn"
            onClick={onToggleSound}
            aria-pressed={soundEnabled}
            aria-label={soundEnabled ? 'كتم صوت النجاح' : 'تفعيل صوت النجاح'}
            title={soundEnabled ? 'صوت النجاح مفعّل' : 'صوت النجاح مكتوم'}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-2.5 text-xs font-bold text-stone-700 transition-colors hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {soundEnabled ? (
              <Volume2 className="h-4 w-4 text-teal-600 dark:text-teal-400" aria-hidden="true" />
            ) : (
              <VolumeX className="h-4 w-4 text-stone-400" aria-hidden="true" />
            )}
            <span>{soundEnabled ? 'الصوت مفعّل' : 'صامت'}</span>
          </button>

          {rankSnapshot.totalXp > 0 && (
            <button
              type="button"
              data-testid="share-achievement-btn"
              onClick={onOpenShareCard}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
            >
              <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>شارك إنجازك</span>
            </button>
          )}
        </div>
      </div>

      {/* XP Progress Bar toward Next Rank */}
      <div className="mt-4 space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold tabular-nums">
          <span
            data-testid="bac-total-xp-readout"
            className="inline-flex items-center gap-1 text-stone-900 dark:text-white"
          >
            <Zap className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
            <span>{rankSnapshot.totalXp} XP إجمالي</span>
          </span>
          {rankSnapshot.nextRank ? (
            <span className="text-teal-700 dark:text-teal-300">
              تبقّى {rankSnapshot.xpNeededForNext} XP لرتبة «{rankSnapshot.nextRank.titleAr}»
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-violet-700 dark:text-violet-300">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>بلغت القمة: ممتاز!</span>
            </span>
          )}
        </div>

        <div className="h-2.5 w-full overflow-hidden rounded-full bg-stone-100 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-l from-amber-500 via-teal-600 to-emerald-500 transition-all duration-500 dark:from-amber-400 dark:via-teal-400 dark:to-emerald-400"
            style={{ width: `${Math.max(4, rankSnapshot.progressPercent)}%` }}
          />
        </div>
      </div>

      {/* 5-Step BAC Rank Ladder (VAGUE 4 — seuils dérivés de STUDENT_LEVEL_TIERS) */}
      <div className="mt-3.5 grid grid-cols-2 gap-2 sm:grid-cols-5">
        {BAC_RANKS.map((r) => {
          const reached = rankSnapshot.totalXp >= r.minXp;
          const isCurrent = r.id === rankSnapshot.currentRank.id;
          return (
            <div
              key={r.id}
              className={`rounded-xl border px-3 py-2 text-center transition-colors ${
                isCurrent
                  ? 'border-teal-600 bg-teal-50/75 dark:border-teal-400 dark:bg-teal-950/40'
                  : reached
                    ? 'border-emerald-200 bg-emerald-50/40 dark:border-emerald-500/25 dark:bg-emerald-950/15'
                    : 'border-stone-200/80 bg-stone-50/60 opacity-70 dark:border-slate-800 dark:bg-slate-950/50'
              }`}
            >
              <span className="block text-xs font-extrabold text-stone-950 dark:text-white">
                {r.level}. {r.titleAr}
              </span>
              <span className="block text-xs font-bold text-stone-500 tabular-nums dark:text-slate-400">
                {r.minXp === 0 ? '0 XP' : `${r.minXp}+ XP`}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
