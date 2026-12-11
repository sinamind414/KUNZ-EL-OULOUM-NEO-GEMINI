// src/components/Path21View.tsx
// Tab 1 (Default): "باقي 100 يوم للباك" — Gen-Z zero-scroll 100-day BAC SVT countdown.
// Covers 100% of the Algerian 3AS National Program (3 Domains · 10 Chapters) via a compact
// 4-Stage + Chapter Filter Switcher (only 2–15 days rendered at once — zero endless scroll).

import { useState } from 'react';
import {
  Award,
  Check,
  Clock,
  Flag,
  Flame,
  Play,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import {
  CHECKLISTS,
  CHECKLIST_MAP,
  FADING_MODES,
  ROADMAP_DAYS,
  ROADMAP_STAGES,
  TOTAL_BAC_DAYS,
  WEEKLY_CHECKPOINTS,
  getDaysRemainingToBac,
  getNextDayToPlay,
  getStageForDay,
  getWeakestChecklists,
  getWeeklyCheckpointProgress,
  type ChecklistId,
  type RoadmapDay,
  type StageId,
  type UserMethodoState,
} from '../lib/methodoEngine';
import { FAMILY_STYLES, MODE_META } from './familyStyles';
import { CaptainAvatar, CaptainSpeech } from './CaptainCoach';
import { getPathCoachBanner } from '../lib/captainCoachLogic';

interface Path21ViewProps {
  state: UserMethodoState;
  onStartDay: (day: RoadmapDay) => void;
  onStartTargetedChecklist: (checklistId: ChecklistId) => void;
}

const BOSS_META: Record<number, { tagAr: string; labelAr: string }> = {
  35: { tagAr: 'ت1 (5 ن)', labelAr: 'البروتينات' },
  60: { tagAr: 'ت2 (7 ن)', labelAr: 'المناعة والعصبي' },
  85: { tagAr: 'ت2 (7 ن)', labelAr: 'الطاقة والجيولوجيا' },
  100: { tagAr: 'ت3 (8 ن)', labelAr: 'البوس النهائي J-1' },
};

export function Path21View({
  state,
  onStartDay,
  onStartTargetedChecklist,
}: Path21ViewProps) {
  const todayPlan = getNextDayToPlay(state);
  const initialStage = getStageForDay(todayPlan.day);
  const [selectedStage, setSelectedStage] = useState<StageId>(initialStage);
  const [selectedChapter, setSelectedChapter] = useState<string>(todayPlan.chapterId);

  const completedSet = new Set(state.completed_days);
  const remainingDays = getDaysRemainingToBac(state.completed_days.length);
  const weakest = getWeakestChecklists(state.radar_scores, 1)[0];

  const todayModeCfg = FADING_MODES[todayPlan.mode];
  const todayModeMeta = MODE_META[todayPlan.mode];
  const todayChecklist =
    todayPlan.target_checklist === 'DYNAMIC_LOWEST_2'
      ? CHECKLIST_MAP[weakest.id]
      : CHECKLIST_MAP[todayPlan.target_checklist];
  const todayFamilyStyle = FAMILY_STYLES[todayChecklist.family];

  const activeStageMeta =
    ROADMAP_STAGES.find((s) => s.id === selectedStage) ?? ROADMAP_STAGES[0];
  const validChapterId = activeStageMeta.chapters.some((c) => c.id === selectedChapter)
    ? selectedChapter
    : activeStageMeta.chapters[0].id;

  const visibleDays = ROADMAP_DAYS.filter(
    (d) => d.stage === selectedStage && d.chapterId === validChapterId,
  );
  const stageCompletedCount = ROADMAP_DAYS.filter(
    (d) => d.stage === selectedStage && completedSet.has(d.day),
  ).length;
  const stageTotalCount =
    activeStageMeta.dayRange[1] - activeStageMeta.dayRange[0] + 1;

  const bosses = ROADMAP_DAYS.filter((d) => d.drill_type === 'weekly_boss');
  const checkpointProgress = getWeeklyCheckpointProgress(state);
  const overallAvg = Math.round(
    CHECKLISTS.reduce((sum, c) => sum + (state.radar_scores[c.id] ?? 0), 0) / CHECKLISTS.length,
  );
  const coachBanner = getPathCoachBanner(state);

  const handleSelectStage = (stageId: StageId) => {
    setSelectedStage(stageId);
    const meta = ROADMAP_STAGES.find((s) => s.id === stageId);
    if (meta && meta.chapters.length > 0) {
      setSelectedChapter(meta.chapters[0].id);
    }
  };

  return (
    <div className="space-y-4">
      {/* 1. Above-the-fold Hero: "باقي 100 يوم للباك" + Daily 3-Min Challenge */}
      <section
        aria-label="تحدّي اليوم في العدّ التنازلي للباك"
        className="relative overflow-hidden rounded-2xl border border-stone-200 bg-white p-4 shadow-xs sm:p-5 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <CaptainAvatar
              size="lg"
              fullBody
              className="h-14 w-14 sm:h-16 sm:w-16"
            />
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  data-testid="bac-100-countdown-badge"
                  className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1 text-xs font-extrabold text-stone-950 tabular-nums"
                >
                  <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>باقي {remainingDays} يوم للباك</span>
                </span>
                <span className="inline-flex items-center gap-1 rounded-lg bg-stone-900 px-2.5 py-1 text-xs font-extrabold text-white tabular-nums dark:bg-teal-500 dark:text-slate-950">
                  اليوم {todayPlan.day} / {TOTAL_BAC_DAYS}
                </span>
                <span
                  className={`inline-flex items-center rounded-lg border px-2 py-0.5 text-xs font-bold ${todayModeMeta.badgeClass}`}
                >
                  {todayModeMeta.labelAr}
                </span>
                <span
                  className={`inline-flex items-center rounded-lg border px-2 py-0.5 text-xs font-bold ${todayFamilyStyle.chipClass}`}
                >
                  {todayPlan.chapterLabelAr} · {todayChecklist.short_ar}
                </span>
              </div>

              <h1 className="text-xl font-extrabold tracking-tight text-stone-950 sm:text-2xl dark:text-white">
                {todayPlan.title_ar}
              </h1>

              <p className="max-w-xl text-sm leading-relaxed text-stone-600 dark:text-slate-300">
                كوتش سينا: {todayModeCfg.desc_darija}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-col items-stretch gap-2 sm:items-end">
            <button
              type="button"
              onClick={() => onStartDay(todayPlan)}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-teal-700 px-6 py-3 text-base font-extrabold text-white shadow-sm transition-transform hover:bg-teal-800 active:scale-[0.98] dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
            >
              <Play className="h-4.5 w-4.5 fill-current" aria-hidden="true" />
              <span>ابدأ تحدّي اليوم</span>
            </button>
            <div className="flex items-center justify-center gap-3 text-xs font-semibold text-stone-500 tabular-nums sm:justify-end dark:text-slate-400">
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {todayPlan.est_sec >= 600
                  ? `${Math.round(todayPlan.est_sec / 60)} دقيقة (ورقة)`
                  : '3 دقايق برك'}
              </span>
              <span>·</span>
              <span>
                {state.completed_days.length} / {TOTAL_BAC_DAYS} مكتمل
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Dynamic Benevolent Capitaine Kunz Coach & Fatal-Trap Recovery Strip */}
      <CaptainSpeech
        testId="path-captain-banner"
        tone={coachBanner.tone}
        label={coachBanner.label}
        message={coachBanner.message}
        action={
          coachBanner.tone === 'trap' && coachBanner.targetChecklistId ? (
            <button
              type="button"
              onClick={() => onStartTargetedChecklist(coachBanner.targetChecklistId!)}
              className="inline-flex min-h-[38px] items-center gap-1 whitespace-nowrap rounded-lg bg-rose-700 px-3 py-1.5 text-xs font-extrabold text-white transition-colors hover:bg-rose-800 dark:bg-rose-500 dark:text-slate-950 dark:hover:bg-rose-400"
            >
              <Zap className="h-3.5 w-3.5" aria-hidden="true" />
              <span>درّبني عليها</span>
            </button>
          ) : undefined
        }
      />

      {/* 2. Two-Column Main Workspace (Compact on Mobile, Balanced on Desktop) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left / Start Column (5 cols): 7-Skill Numeric Mastery Table */}
        <section
          aria-label="ميزان المهارات السبع الرقمي"
          className="min-w-0 rounded-2xl border border-stone-200 bg-white p-4 shadow-xs lg:col-span-5 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold text-stone-900 dark:text-white">
                ميزان المهارات السبع (رقمي)
              </h2>
              <p className="text-xs text-stone-500 dark:text-slate-400">
                اضغط على أي مهارة ضعيفة باش تدرّب عليها تم تم
              </p>
            </div>
            <div className="rounded-xl bg-stone-100 px-2.5 py-1 text-center dark:bg-slate-800">
              <span className="block text-base font-extrabold text-stone-900 tabular-nums dark:text-white">
                {overallAvg}%
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            {CHECKLISTS.map((chk) => {
              const score = state.radar_scores[chk.id] ?? 0;
              const style = FAMILY_STYLES[chk.family];
              const isWeakest = chk.id === weakest.id;
              const statusLabel = isWeakest
                ? 'أولوية'
                : score >= 75
                  ? 'متقن'
                  : 'قيد التثبيت';
              const statusClass = isWeakest
                ? 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-200'
                : score >= 75
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200'
                  : 'bg-stone-200/80 text-stone-700 dark:bg-slate-700 dark:text-slate-200';

              return (
                <button
                  key={chk.id}
                  type="button"
                  onClick={() => onStartTargetedChecklist(chk.id)}
                  aria-label={`تدريب سريع على ${chk.short_ar} — الإتقان ${score}%`}
                  className="group flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-stone-100 bg-stone-50/70 px-3 py-2 text-right transition-colors hover:border-stone-300 hover:bg-stone-100/80 dark:border-slate-800 dark:bg-slate-800/40 dark:hover:border-slate-700 dark:hover:bg-slate-800"
                >
                  <div className="flex min-w-0 items-center gap-2 text-xs">
                    <span
                      className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-extrabold ${style.chipClass}`}
                    >
                      {style.labelAr}
                    </span>
                    <span className="truncate font-bold text-stone-800 dark:text-slate-100">
                      {chk.short_ar}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5 text-xs">
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-extrabold ${statusClass}`}
                    >
                      {statusLabel}
                    </span>
                    <span className="min-w-[2.4rem] text-left font-extrabold text-stone-800 tabular-nums dark:text-slate-100">
                      {score}%
                    </span>
                    <Zap
                      className="h-3.5 w-3.5 text-stone-400 transition-colors group-hover:text-teal-600 dark:group-hover:text-teal-400"
                      aria-hidden="true"
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Right / End Column (7 cols): Zero-Scroll 100-Day 4-Stage + Chapter Switcher + 4 BAC Bosses */}
        <div className="min-w-0 space-y-4 lg:col-span-7">
          <section
            aria-label="خطة باقي 100 يوم للباك الشاملة للمنهاج"
            className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
          >
            {/* Header + Full Coverage Badge */}
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold text-stone-900 dark:text-white">
                  خطة 100 يوم · المنهاج الرسمي 100%
                </h2>
                <p className="text-xs text-stone-500 dark:text-slate-400">
                  {activeStageMeta.domainSummaryAr}
                </p>
              </div>
              <span className="rounded-lg bg-teal-50 px-2.5 py-1 text-xs font-extrabold text-teal-800 tabular-nums dark:bg-teal-500/15 dark:text-teal-200">
                {stageCompletedCount} / {stageTotalCount} يوم
              </span>
            </div>

            {/* Row 1: 4 Stage Tabs (Zero-scroll navigation across all 100 days) */}
            <div
              role="tablist"
              aria-label="اختيار المرحلة من خطة 100 يوم"
              className="mb-2.5 grid grid-cols-2 gap-1.5 sm:grid-cols-4"
            >
              {ROADMAP_STAGES.map((stage) => {
                const active = selectedStage === stage.id;
                return (
                  <button
                    key={stage.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleSelectStage(stage.id)}
                    className={`flex min-h-[46px] flex-col items-start justify-center rounded-xl border px-2.5 py-1.5 text-right transition-all ${
                      active
                        ? 'border-teal-600 bg-teal-50 text-stone-950 shadow-xs dark:border-teal-400 dark:bg-teal-500/15 dark:text-white'
                        : 'border-stone-200 bg-stone-50/70 text-stone-600 hover:border-stone-300 hover:text-stone-950 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-300 dark:hover:text-white'
                    }`}
                  >
                    <span className="text-[11px] font-extrabold text-teal-800 tabular-nums dark:text-teal-300">
                      {stage.codeAr} · {stage.dayRange[0]}–{stage.dayRange[1]}
                    </span>
                    <span className="line-clamp-1 text-xs font-extrabold">
                      {stage.shortAr}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Row 2: Compact Chapter Filter Strip inside the selected stage */}
            {activeStageMeta.chapters.length > 1 && (
              <div
                role="tablist"
                aria-label="اختيار الوحدة داخل المرحلة"
                className="mb-3 flex flex-wrap gap-1.5"
              >
                {activeStageMeta.chapters.map((ch) => {
                  const active = validChapterId === ch.id;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSelectedChapter(ch.id)}
                      className={`min-h-[34px] rounded-lg border px-2.5 py-1 text-xs font-extrabold transition-colors ${
                        active
                          ? 'border-stone-900 bg-stone-900 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                          : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-stone-300 hover:bg-stone-100 dark:hover:bg-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {ch.labelAr}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Compact Day Grid (Only 2–15 days rendered at once — zero endless scroll!) */}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {visibleDays.map((day) => {
                const isDone = completedSet.has(day.day);
                const isCurrent = day.day === todayPlan.day;
                const isBoss = day.drill_type === 'weekly_boss';
                const isCheckpoint = day.is_weekly_checkpoint;
                const chk =
                  day.target_checklist === 'DYNAMIC_LOWEST_2'
                    ? CHECKLIST_MAP[weakest.id]
                    : CHECKLIST_MAP[day.target_checklist];
                const fam = FAMILY_STYLES[chk.family];
                const jCountdown = TOTAL_BAC_DAYS - day.day + 1;

                return (
                  <button
                    key={day.day}
                    type="button"
                    onClick={() => onStartDay(day)}
                    className={`flex min-h-[54px] items-center justify-between gap-2.5 rounded-xl border px-3 py-2 text-right transition-all ${
                      isBoss
                        ? 'sm:col-span-2 border-amber-300 bg-amber-50/70 hover:bg-amber-100/70 dark:border-amber-500/35 dark:bg-amber-500/10 dark:hover:bg-amber-500/20'
                        : isCurrent
                          ? 'border-teal-600 bg-teal-50/70 ring-1 ring-teal-600/25 dark:border-teal-400 dark:bg-teal-500/10'
                          : isCheckpoint
                            ? 'border-violet-300 bg-violet-50/60 hover:bg-violet-100/60 dark:border-violet-500/35 dark:bg-violet-500/10 dark:hover:bg-violet-500/20'
                            : isDone
                              ? 'border-stone-200 bg-stone-50/60 hover:bg-stone-100 dark:border-slate-800 dark:bg-slate-800/35 dark:hover:bg-slate-800'
                              : 'border-stone-200 bg-white hover:border-stone-300 hover:bg-stone-50 dark:hover:bg-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold tabular-nums ${
                          isDone
                            ? 'bg-emerald-600 text-white'
                            : isBoss
                              ? 'bg-amber-500 text-stone-950'
                              : isCheckpoint
                                ? 'bg-violet-600 text-white'
                                : isCurrent
                                  ? 'bg-teal-700 text-white dark:bg-teal-400 dark:text-slate-950'
                                  : 'bg-stone-100 text-stone-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {isDone ? (
                          <Check className="h-4 w-4" aria-hidden="true" />
                        ) : isBoss ? (
                          <Trophy className="h-4 w-4" aria-hidden="true" />
                        ) : isCheckpoint ? (
                          <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          day.day
                        )}
                      </span>
                      <div className="min-w-0">
                        <span className="block text-[13px] font-bold leading-snug text-stone-900 dark:text-white">
                          {day.title_ar}
                        </span>
                        <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-stone-500 dark:text-slate-400">
                          {isCheckpoint && day.checkpoint_meta && (
                            <span className="rounded bg-violet-100 px-1.5 py-0.2 text-[10px] font-extrabold text-violet-800 dark:bg-violet-500/25 dark:text-violet-200">
                              تقييم أ{day.checkpoint_meta.week_number}
                            </span>
                          )}
                          <span
                            className={`inline-block h-2 w-2 rounded-full ${fam.dotClass}`}
                            aria-hidden="true"
                          />
                          <span>
                            {day.target_checklist === 'DYNAMIC_LOWEST_2'
                              ? 'تلقائي حسب نقاط ضعفك'
                              : chk.short_ar}
                          </span>
                          <span className="opacity-60">·</span>
                          <span className="tabular-nums">J-{jCountdown}</span>
                        </span>
                      </div>
                    </div>

                    <span className="shrink-0 text-xs font-extrabold text-teal-700 dark:text-teal-300">
                      {isDone ? 'أعد' : isBoss ? 'تحدّي' : isCheckpoint ? 'تقييم' : 'ابدأ'}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Compact Weekly Checkpoints Bar (15 Checkpoints across 100 days — 1-tap launch, zero scroll!) */}
          <section
            aria-label="نقاط التقييم الأسبوعية عبر 100 يوم"
            data-testid="weekly-checkpoints-strip"
            className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Flag className="h-4 w-4 text-violet-600 dark:text-violet-400" aria-hidden="true" />
                <h2 className="text-sm font-extrabold text-stone-900 dark:text-white">
                  نقاط التقييم الأسبوعية (كل 7 أيام + J-1)
                </h2>
              </div>
              <span className="rounded-lg bg-violet-50 px-2 py-0.5 text-xs font-extrabold text-violet-800 tabular-nums dark:bg-violet-500/15 dark:text-violet-200">
                {checkpointProgress.completed} / {checkpointProgress.total} محطة
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {WEEKLY_CHECKPOINTS.map((cp) => {
                const done = completedSet.has(cp.day);
                const isNext = cp.day === checkpointProgress.nextCheckpoint.day && !done;
                const cpDay = ROADMAP_DAYS.find((d) => d.day === cp.day);
                return (
                  <button
                    key={cp.day}
                    type="button"
                    onClick={() => cpDay && onStartDay(cpDay)}
                    title={`${cp.title_ar} (يوم ${cp.day})`}
                    aria-label={`${cp.title_ar} — يوم ${cp.day}`}
                    className={`inline-flex min-h-[34px] items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-extrabold tabular-nums transition-colors ${
                      done
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-200'
                        : cp.kind === 'final_bac' || cp.kind === 'milestone_boss'
                          ? 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 dark:hover:bg-amber-500/20 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200'
                          : isNext
                            ? 'border-violet-600 bg-violet-600 text-white shadow-xs dark:border-violet-400 dark:bg-violet-500 dark:text-slate-950'
                            : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-violet-400 hover:bg-violet-50 dark:hover:bg-violet-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {done && <Check className="h-3 w-3" aria-hidden="true" />}
                    <span>{cp.kind === 'final_bac' ? 'J-1' : `أ${cp.week_number}`}</span>
                    <span className="opacity-65">·{cp.day}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-3 border-t border-stone-100 pt-3 dark:border-slate-800">
              <div className="mb-2 flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Award className="h-4 w-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                  <h3 className="text-xs font-extrabold text-stone-700 dark:text-slate-200">
                    امتحانات البوس الأربع (ورقة + مصحّح ثنائي الألوان)
                  </h3>
                </div>
                <Sparkles className="h-3.5 w-3.5 text-stone-400" aria-hidden="true" />
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {bosses.map((boss) => {
                  const done = completedSet.has(boss.day);
                  const mins = Math.round(boss.est_sec / 60);
                  const meta = BOSS_META[boss.day] ?? {
                    tagAr: 'بوس باك',
                    labelAr: boss.chapterLabelAr,
                  };
                  return (
                    <button
                      key={boss.day}
                      type="button"
                      onClick={() => onStartDay(boss)}
                      className={`flex flex-col items-start justify-between rounded-xl border p-2.5 text-right transition-colors ${
                        done
                          ? 'border-emerald-300 bg-emerald-50/70 dark:border-emerald-500/35 dark:bg-emerald-500/10'
                          : 'border-stone-200 bg-stone-50 hover:border-amber-400 hover:bg-amber-50/60 dark:hover:bg-amber-500/20 dark:border-slate-800 dark:bg-slate-800/50 dark:hover:border-amber-500/50'
                      }`}
                    >
                      <span className="text-[11px] font-extrabold text-amber-700 tabular-nums dark:text-amber-300">
                        يوم {boss.day} · {mins} د
                      </span>
                      <span className="mt-1 text-xs font-extrabold text-stone-900 dark:text-white">
                        {meta.tagAr}
                      </span>
                      <span className="line-clamp-1 text-[11px] font-semibold text-stone-500 dark:text-slate-400">
                        {meta.labelAr}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
