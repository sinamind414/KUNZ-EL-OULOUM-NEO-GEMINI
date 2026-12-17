// src/components/WilayaLeagueLeaderboardCard.tsx
// Weekly Algerian Wilaya (01-58) & League (Bronze -> Silver -> Gold -> Diamond BAC) Leaderboard
// with automatic Sunday 00:00 reset countdown so every new student has a fair shot.

import { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  Crown,
  Flame,
  MapPin,
  Pencil,
  Shield,
  Trophy,
  TrendingUp,
} from 'lucide-react';
import {
  ALGERIAN_WILAYAS,
  BAC_LEAGUES,
  buildWilayaLeaderboard,
} from '../lib/wilayaLeaderboard';

interface WilayaLeagueLeaderboardCardProps {
  wilayaCode: string;
  studentName: string;
  weeklyXp: number;
  streakDays: number;
  /** Passe 2 — true = colonne flamme/série masquée (réglage de تقدّمي). */
  hideStreak?: boolean;
  onChangeWilaya: (code: string) => void;
  onChangeStudentName: (name: string) => void;
}

export function WilayaLeagueLeaderboardCard({
  wilayaCode,
  studentName,
  weeklyXp,
  streakDays,
  hideStreak = false,
  onChangeWilaya,
  onChangeStudentName,
}: WilayaLeagueLeaderboardCardProps) {
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(studentName);
  const [clockTick, setClockTick] = useState<number>(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setClockTick(Date.now());
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const board = useMemo(
    () =>
      buildWilayaLeaderboard({
        wilayaCode,
        studentName,
        weeklyXp,
        streakDays,
        now: new Date(clockTick),
      }),
    [wilayaCode, studentName, weeklyXp, streakDays, clockTick],
  );

  const saveName = () => {
    const trimmed = draftName.trim();
    if (trimmed.length >= 2) {
      onChangeStudentName(trimmed.slice(0, 28));
    } else {
      setDraftName(studentName);
    }
    setEditingName(false);
  };

  return (
    <section
      aria-label="الترتيب الأسبوعي حسب الولاية والدوري"
      data-testid="wilaya-leaderboard-card"
      className="rounded-2xl border border-stone-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900"
    >
      {/* Header + Sunday Reset Countdown */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Trophy className="h-4.5 w-4.5 text-amber-500" aria-hidden="true" />
            <h2 className="text-base font-extrabold text-stone-950 dark:text-white">
              ترتيب الأسبوع · ولاية {board.wilaya.nameAr} ({board.wilaya.code})
            </h2>
            <span
              data-testid="leaderboard-league-badge"
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-xs font-extrabold ${board.league.badgeClass}`}
            >
              <Shield className="h-3 w-3" aria-hidden="true" />
              <span>{board.league.nameAr}</span>
            </span>
          </div>
          <p className="text-xs font-medium text-stone-500 dark:text-slate-400">
            منافسة أسبوعية عادلة: تُصفَّر نقاط الأسبوع كل يوم أحد حتى يحظى كل تلميذ جديد بفرصة
            الصدارة.
          </p>
        </div>

        <span
          data-testid="leaderboard-reset-countdown"
          className="inline-flex w-fit shrink-0 items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-extrabold text-stone-700 tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          <Clock className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
          <span>{board.week.resetCountdownAr}</span>
        </span>
      </div>

      {/* League Progression Ladder (Bronze -> Silver -> Gold -> Diamond BAC) */}
      <div className="mt-3.5 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {BAC_LEAGUES.map((lg) => {
          const isCurrent = lg.id === board.league.id;
          const isPassed = lg.order < board.league.order;
          return (
            <div
              key={lg.id}
              className={`rounded-xl border px-2.5 py-2 text-center transition-colors ${
                isCurrent
                  ? 'border-teal-600 bg-teal-50/75 dark:border-teal-400 dark:bg-teal-950/40'
                  : isPassed
                    ? 'border-emerald-200 bg-emerald-50/40 dark:border-emerald-500/25 dark:bg-emerald-950/15'
                    : 'border-stone-200/80 bg-stone-50/60 opacity-75 dark:border-slate-800 dark:bg-slate-950/50'
              }`}
            >
              <span className="block text-xs font-extrabold text-stone-900 dark:text-white">
                {lg.nameAr}
              </span>
              <span className="block text-xs font-bold text-stone-500 tabular-nums dark:text-slate-400">
                {lg.minWeeklyXp === 0 ? 'البداية' : `${lg.minWeeklyXp}+ XP/أسبوع`}
              </span>
            </div>
          );
        })}
      </div>

      {/* Wilaya Picker + Editable Student Display Name */}
      <div className="mt-3.5 flex flex-col gap-2.5 rounded-xl border border-stone-200/80 bg-stone-50/70 p-3 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-950/50">
        <div className="flex flex-wrap items-center gap-2">
          <label
            htmlFor="wilaya-select"
            className="inline-flex items-center gap-1.5 text-xs font-extrabold text-stone-700 dark:text-slate-200"
          >
            <MapPin className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
            <span>ولايتك:</span>
          </label>
          <select
            id="wilaya-select"
            data-testid="leaderboard-wilaya-select"
            value={wilayaCode}
            onChange={(e) => onChangeWilaya(e.target.value)}
            className="h-9 cursor-pointer rounded-lg border border-stone-300 bg-white px-2.5 text-xs font-extrabold text-stone-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          >
            {ALGERIAN_WILAYAS.map((w) => (
              <option key={w.code} value={w.code}>
                {w.code} — {w.nameAr}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          {editingName ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveName();
              }}
              className="flex items-center gap-1.5"
            >
              <input
                type="text"
                data-testid="leaderboard-name-input"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                maxLength={28}
                aria-label="اسمك في الترتيب"
                className="h-8 w-36 rounded-lg border border-teal-500 bg-white px-2 text-xs font-bold text-stone-900 focus:outline-none dark:bg-slate-900 dark:text-white"
              />
              <button
                type="submit"
                className="h-8 cursor-pointer rounded-lg bg-teal-700 px-2.5 text-xs font-extrabold text-white hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950"
              >
                حفظ
              </button>
            </form>
          ) : (
            <button
              type="button"
              data-testid="leaderboard-edit-name-btn"
              onClick={() => {
                setDraftName(studentName);
                setEditingName(true);
              }}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 text-xs font-bold text-stone-700 transition-colors hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Pencil className="h-3 w-3" aria-hidden="true" />
              <span>الاسم: {studentName}</span>
            </button>
          )}
        </div>
      </div>

      {/* Promotion Info Strip */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span
          data-testid="leaderboard-user-rank"
          className="font-extrabold text-stone-900 tabular-nums dark:text-white"
        >
          مرتبتك الحالية: #{board.userRank} من {board.totalCompetitors} في ولاية{' '}
          {board.wilaya.nameAr}
        </span>
        {board.nextLeague ? (
          <span className="inline-flex items-center gap-1 font-bold text-teal-700 tabular-nums dark:text-teal-300">
            <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              تبقّى {board.xpToNextLeague} XP للصعود إلى {board.nextLeague.nameAr}
            </span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 font-extrabold text-cyan-700 dark:text-cyan-300">
            <Crown className="h-3.5 w-3.5" aria-hidden="true" />
            <span>أنت في أعلى دوري: دوري الماس BAC!</span>
          </span>
        )}
      </div>

      {/* Leaderboard Rows */}
      <ol className="mt-3 divide-y divide-stone-100 overflow-hidden rounded-xl border border-stone-200/80 dark:divide-slate-800 dark:border-slate-800">
        {board.entries.map((row) => (
          <li
            key={row.id}
            data-testid={row.isCurrentUser ? 'leaderboard-current-user-row' : undefined}
            className={`flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs transition-colors ${
              row.isCurrentUser
                ? 'bg-teal-50/90 font-extrabold dark:bg-teal-950/45'
                : 'bg-white dark:bg-slate-900'
            }`}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold tabular-nums ${
                  row.rank === 1
                    ? 'bg-amber-100 text-amber-900 dark:bg-amber-500/25 dark:text-amber-200'
                    : row.rank === 2
                      ? 'bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-100'
                      : row.rank === 3
                        ? 'bg-orange-100 text-orange-900 dark:bg-orange-500/25 dark:text-orange-200'
                        : 'bg-stone-100 text-stone-600 dark:bg-slate-800 dark:text-slate-400'
                }`}
              >
                {row.rank}
              </span>

              <div className="min-w-0">
                <span className="truncate font-extrabold text-stone-950 dark:text-white">
                  {row.nameAr}
                  {row.isCurrentUser ? ' (أنت)' : ''}
                </span>
                {row.inPromotionZone && (
                  <span className="mr-1.5 inline-block rounded bg-emerald-100 px-1.5 py-0.5 text-xs font-extrabold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
                    منطقة الصعود ↑
                  </span>
                )}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-3 tabular-nums">
              {!hideStreak && (
                <span className="hidden items-center gap-1 text-xs font-bold text-orange-600 sm:inline-flex dark:text-orange-300">
                  <Flame className="h-3 w-3" aria-hidden="true" />
                  <span>{row.streakDays}ي</span>
                </span>
              )}
              <span className="min-w-[64px] text-left font-extrabold text-teal-800 dark:text-teal-300">
                {row.weeklyXp} XP
              </span>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
