// src/components/WeeklyMysteryChestCard.tsx
// Friday Weekly Boss Mystery Chest: variable BAC secret rewards (Secret Trap Card or Exclusive Prediction)
// + permanent unlocked rewards vault.

import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Gift,
  Lock,
  Sparkles,
  Unlock,
} from 'lucide-react';
import {
  MYSTERY_CHEST_REWARDS,
  type MysteryChestReward,
  type WeeklyChestStatus,
} from '../lib/gamificationEngine';

interface WeeklyMysteryChestCardProps {
  chestStatus: WeeklyChestStatus;
  unlockedRewardIds: string[];
  latestRevealedReward: MysteryChestReward | null;
  onClaimChest: () => void;
  onStartDailyDrill?: () => void;
}

export function WeeklyMysteryChestCard({
  chestStatus,
  unlockedRewardIds,
  latestRevealedReward,
  onClaimChest,
  onStartDailyDrill,
}: WeeklyMysteryChestCardProps) {
  const [vaultOpen, setVaultOpen] = useState(unlockedRewardIds.length > 0);
  const [openingAnim, setOpeningAnim] = useState(false);
  const openTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (openTimerRef.current !== null) {
        window.clearTimeout(openTimerRef.current);
      }
    };
  }, []);

  const unlockedRewards = MYSTERY_CHEST_REWARDS.filter((r) =>
    unlockedRewardIds.includes(r.id),
  );

  const handleOpenClick = () => {
    if (!chestStatus.canOpenNow || openingAnim) return;
    setOpeningAnim(true);
    openTimerRef.current = window.setTimeout(() => {
      openTimerRef.current = null;
      onClaimChest();
      setOpeningAnim(false);
      setVaultOpen(true);
    }, 320);
  };

  const progressPct = Math.min(
    100,
    Math.round((chestStatus.weeklySessionsDone / chestStatus.weeklySessionsTarget) * 100),
  );

  return (
    <section
      aria-label="صندوق الجمعة الغامض (مكافأة نهاية الأسبوع)"
      data-testid="weekly-mystery-chest-card"
      className="rounded-2xl border border-violet-200/90 bg-white p-4 sm:p-5 dark:border-violet-500/30 dark:bg-slate-900"
    >
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <div
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border transition-transform ${
              openingAnim
                ? 'scale-110 border-amber-400 bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300'
                : chestStatus.canOpenNow
                  ? 'border-amber-400/70 bg-amber-50 text-amber-700 dark:border-amber-400/50 dark:bg-amber-500/15 dark:text-amber-300'
                  : 'border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-500/35 dark:bg-violet-500/15 dark:text-violet-300'
            }`}
          >
            {chestStatus.alreadyClaimedThisWeek ? (
              <CheckCircle2 className="h-6 w-6 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            ) : chestStatus.canOpenNow ? (
              <Unlock className="h-6 w-6" aria-hidden="true" />
            ) : (
              <Gift className="h-6 w-6" aria-hidden="true" />
            )}
          </div>

          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-extrabold text-stone-950 dark:text-white">
                صندوق الجمعة الغامض · مكافأة تحدّي الأسبوع
              </h2>
              <span
                data-testid="mystery-chest-status-badge"
                className={`rounded-lg px-2 py-0.5 text-[11px] font-extrabold ${
                  chestStatus.canOpenNow
                    ? 'bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200'
                    : chestStatus.alreadyClaimedThisWeek
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200'
                      : 'bg-violet-100 text-violet-900 dark:bg-violet-500/20 dark:text-violet-200'
                }`}
              >
                {chestStatus.statusLabelAr}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-stone-600 dark:text-slate-300">
              {chestStatus.hintAr}
            </p>
          </div>
        </div>

        <div className="shrink-0">
          {chestStatus.canOpenNow ? (
            <button
              type="button"
              data-testid="open-mystery-chest-btn"
              onClick={handleOpenClick}
              disabled={openingAnim}
              className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-xs font-extrabold text-slate-950 shadow-sm transition-colors hover:bg-amber-400 disabled:opacity-70"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>{openingAnim ? 'جارٍ فتح الصندوق...' : 'افتح الصندوق الغامض (+120 XP)'}</span>
            </button>
          ) : !chestStatus.alreadyClaimedThisWeek && onStartDailyDrill ? (
            <button
              type="button"
              onClick={onStartDailyDrill}
              className="inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-violet-300 bg-violet-50 px-3.5 py-2 text-xs font-extrabold text-violet-900 transition-colors hover:bg-violet-100 dark:border-violet-500/40 dark:bg-violet-500/15 dark:text-violet-200 dark:hover:bg-violet-500/25"
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>أكمل تمرين اليوم للفتح</span>
            </button>
          ) : null}
        </div>
      </div>

      {/* Progress bar toward unlocking the Friday Chest */}
      {!chestStatus.canOpenNow && !chestStatus.alreadyClaimedThisWeek && (
        <div className="mt-3 flex items-center gap-3">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-stone-100 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-violet-600 transition-all duration-300 dark:bg-violet-400"
              style={{ width: `${Math.max(6, progressPct)}%` }}
            />
          </div>
          <span className="text-xs font-extrabold text-stone-600 tabular-nums dark:text-slate-300">
            {chestStatus.weeklySessionsDone} / {chestStatus.weeklySessionsTarget}
          </span>
        </div>
      )}

      {/* Newly Revealed Secret Reward Spotlight */}
      {latestRevealedReward && (
        <div
          data-testid="mystery-chest-revealed-reward"
          className="mt-4 rounded-xl border border-amber-300 bg-amber-50/75 p-4 dark:border-amber-500/40 dark:bg-amber-950/30"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-amber-200/80 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-950 dark:bg-amber-500/30 dark:text-amber-100">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{latestRevealedReward.kindLabelAr} · +{latestRevealedReward.bonusXp} XP</span>
            </span>
            <span className="text-[11px] font-bold text-stone-600 dark:text-slate-300">
              {latestRevealedReward.unitAr}
            </span>
          </div>
          <h3 className="mt-2 text-sm font-extrabold text-stone-950 dark:text-white">
            {latestRevealedReward.titleAr}
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-stone-700 dark:text-slate-200">
            {latestRevealedReward.summaryAr}
          </p>
          <div className="mt-2.5 rounded-lg border border-teal-200 bg-teal-50/80 px-3 py-2 text-xs font-extrabold text-teal-900 dark:border-teal-500/30 dark:bg-teal-950/40 dark:text-teal-200">
            القاعدة الذهبية: {latestRevealedReward.goldenRuleAr}
          </div>
        </div>
      )}

      {/* Permanent Vault of Unlocked Secret Cards */}
      <div className="mt-3.5 border-t border-stone-100 pt-3 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setVaultOpen((v) => !v)}
          className="flex w-full cursor-pointer items-center justify-between text-xs font-extrabold text-stone-700 hover:text-stone-950 dark:text-slate-300 dark:hover:text-white"
        >
          <span>
            خزينة الجوائز السرية المفتوحة ({unlockedRewards.length} / {MYSTERY_CHEST_REWARDS.length})
          </span>
          {vaultOpen ? (
            <ChevronUp className="h-4 w-4" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4" aria-hidden="true" />
          )}
        </button>

        {vaultOpen && (
          <div className="mt-2.5 space-y-2">
            {unlockedRewards.length === 0 ? (
              <p className="rounded-xl bg-stone-50 px-3 py-2.5 text-xs text-stone-500 dark:bg-slate-950/50 dark:text-slate-400">
                كل صندوق جمعة يفتح لك بطاقة «فخ سري للباك» أو «موضوع توقّع حصري» وتبقى محفوظة هنا
                لمراجعتها ليلة الامتحان.
              </p>
            ) : (
              unlockedRewards.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-stone-200/80 bg-stone-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/60"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] font-bold">
                    <span className="text-violet-800 dark:text-violet-300">
                      {item.kindLabelAr}
                    </span>
                    <span className="text-stone-500 dark:text-slate-400">{item.unitAr}</span>
                  </div>
                  <p className="mt-1 text-xs font-extrabold text-stone-950 dark:text-white">
                    {item.titleAr}
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-stone-600 dark:text-slate-300">
                    {item.goldenRuleAr}
                  </p>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </section>
  );
}
