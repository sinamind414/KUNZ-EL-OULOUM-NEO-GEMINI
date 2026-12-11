// src/components/SeasonalSprintModal.tsx
// Vague 3: 6 Algerian High-School Calendar Seasons + Sprint Final 10 Jours (J-10 -> J-1)
// + Weekly Free Streak Shield (1/week) + Viral Story trigger.

import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Circle,
  Flame,
  RotateCcw,
  Share2,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import type { ProgramChapterId } from '../data/nationalProgramData';
import {
  ALGERIAN_SEASONS,
  SPRINT_10_DAYS_PLAN,
  detectAlgerianSeasonForDate,
  loadActiveAlgerianSeason,
  loadSprint10DoneIds,
  loadStreakShieldState,
  saveManualSeasonOverride,
  saveStreakShieldState,
  toggleSprint10TaskDone,
  toggleStreakShieldArmed,
  type AlgerianSeasonId,
  type SeasonalQuickActionId,
  type StreakShieldState,
} from '../lib/algerianSeasonsEngine';

interface SeasonalSprintModalProps {
  open: boolean;
  initialTab?: 'seasons' | 'sprint10';
  onClose: () => void;
  onSeasonChanged?: () => void;
  onLaunchSeasonalAction: (
    action: SeasonalQuickActionId,
    chapterId: ProgramChapterId,
  ) => void;
  onOpenShareCard?: () => void;
}

export function SeasonalSprintModal({
  open,
  initialTab = 'seasons',
  onClose,
  onSeasonChanged,
  onLaunchSeasonalAction,
  onOpenShareCard,
}: SeasonalSprintModalProps) {
  const [activeTab, setActiveTab] = useState<'seasons' | 'sprint10'>(initialTab);
  const [seasonState, setSeasonState] = useState(() => loadActiveAlgerianSeason());
  const [sprintDoneIds, setSprintDoneIds] = useState<string[]>(() => loadSprint10DoneIds());
  const [shieldState, setShieldState] = useState<StreakShieldState>(() =>
    loadStreakShieldState(),
  );

  useEffect(() => {
    if (!open) return;
    setActiveTab(initialTab);
    setSeasonState(loadActiveAlgerianSeason());
    setSprintDoneIds(loadSprint10DoneIds());
    setShieldState(loadStreakShieldState());
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const autoSeason = detectAlgerianSeasonForDate(new Date());
  const selectedSeason = seasonState.season;
  const sprintPct = Math.round((sprintDoneIds.length / SPRINT_10_DAYS_PLAN.length) * 100);

  const handleSelectSeason = (id: AlgerianSeasonId) => {
    saveManualSeasonOverride(id);
    setSeasonState(loadActiveAlgerianSeason());
    onSeasonChanged?.();
  };

  const handleResetAutoSeason = () => {
    saveManualSeasonOverride(null);
    setSeasonState(loadActiveAlgerianSeason());
    onSeasonChanged?.();
  };

  const handleToggleShield = () => {
    const next = toggleStreakShieldArmed(shieldState);
    saveStreakShieldState(next);
    setShieldState(next);
    onSeasonChanged?.();
  };

  const handleToggleSprintDay = (taskId: string) => {
    setSprintDoneIds(toggleSprint10TaskDone(taskId));
  };

  return (
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-labelledby="seasonal-sprint-modal-title"
      data-testid="seasonal-sprint-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-2.5 backdrop-blur-sm sm:p-4"
    >
      <div className="flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* HEADER */}
        <header className="flex items-center justify-between gap-3 border-b border-stone-200 bg-stone-50/90 px-4 py-3.5 sm:px-6 dark:border-slate-800 dark:bg-slate-950/80">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-teal-800 dark:text-teal-300">
              <Calendar className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>مواسم الرزنامة الجزائرية للبكالوريا (9 أشهر)</span>
            </div>
            <h2
              id="seasonal-sprint-modal-title"
              className="mt-0.5 text-lg font-black text-stone-900 sm:text-xl dark:text-white"
            >
              6 مواسم ذكية + السبرينت النهائي (آخر 10 أيام)
            </h2>
          </div>

          <button
            type="button"
            data-testid="seasonal-modal-close-btn"
            onClick={onClose}
            aria-label="إغلاق المواسم"
            className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-600 transition-colors hover:bg-stone-100 hover:text-stone-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        {/* TAB SWITCHER */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 bg-white px-4 py-2.5 sm:px-6 dark:border-slate-800 dark:bg-slate-900">
          <div
            role="tablist"
            aria-label="أقسام المواسم والسبرينت"
            className="inline-flex rounded-xl border border-stone-200 bg-stone-100 p-1 dark:border-slate-700 dark:bg-slate-800"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'seasons'}
              data-testid="seasonal-tab-seasons"
              onClick={() => setActiveTab('seasons')}
              className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-extrabold transition-colors ${
                activeTab === 'seasons'
                  ? 'bg-teal-700 text-white dark:bg-teal-500 dark:text-slate-950'
                  : 'text-stone-700 hover:text-stone-950 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              المواسم الستة (6)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'sprint10'}
              data-testid="seasonal-tab-sprint10"
              onClick={() => setActiveTab('sprint10')}
              className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-extrabold transition-colors ${
                activeTab === 'sprint10'
                  ? 'bg-teal-700 text-white dark:bg-teal-500 dark:text-slate-950'
                  : 'text-stone-700 hover:text-stone-950 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              السبرينت النهائي · 10 أيام ({sprintDoneIds.length}/10)
            </button>
          </div>

          {/* WEEKLY FREE STREAK SHIELD MINI CONTROL */}
          <button
            type="button"
            data-testid="seasonal-shield-toggle-btn"
            onClick={handleToggleShield}
            disabled={shieldState.availableCount <= 0}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
              shieldState.armed && shieldState.availableCount > 0
                ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-950/40 dark:text-emerald-200'
                : 'border-stone-200 bg-stone-50 text-stone-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {shieldState.availableCount > 0
                ? shieldState.armed
                  ? 'درع السلسلة المجاني مفعّل (1/أسبوع)'
                  : 'تفعيل درع السلسلة المجاني (1/أسبوع)'
                : 'تم استخدام درع هذا الأسبوع'}
            </span>
          </button>
        </div>

        {/* BODY */}
        <div className="flex-1 space-y-5 overflow-y-auto px-4 py-5 sm:px-6">
          {activeTab === 'seasons' ? (
            <>
              {/* 6 SEASONS GRID */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-stone-600 dark:text-slate-400">
                  <span>
                    الموسم التلقائي حسب التاريخ الحالي:{' '}
                    <strong className="text-stone-900 dark:text-white">{autoSeason.titleAr}</strong>
                  </span>
                  {seasonState.isManualOverride && (
                    <button
                      type="button"
                      data-testid="seasonal-reset-auto-btn"
                      onClick={handleResetAutoSeason}
                      className="inline-flex cursor-pointer items-center gap-1 text-xs font-extrabold text-teal-700 hover:underline dark:text-teal-300"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>العودة للمزامنة التلقائية</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {ALGERIAN_SEASONS.map((season) => {
                    const active = season.id === selectedSeason.id;
                    const isAuto = season.id === autoSeason.id;
                    return (
                      <button
                        key={season.id}
                        type="button"
                        data-testid={`season-card-${season.id}`}
                        onClick={() => handleSelectSeason(season.id)}
                        className={`flex cursor-pointer flex-col justify-between rounded-2xl border p-3.5 text-right transition-all ${
                          active
                            ? 'border-teal-600 bg-teal-50/90 ring-2 ring-teal-500/20 dark:border-teal-400 dark:bg-teal-950/40'
                            : 'border-stone-200 bg-white hover:border-stone-300 hover:bg-stone-50 dark:border-slate-800 dark:bg-slate-950/40 dark:hover:border-slate-700'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold text-teal-800 dark:text-teal-300">
                            <span>الموسم {season.order} · {season.windowLabelAr}</span>
                            {isAuto && (
                              <span className="text-emerald-700 dark:text-emerald-300">
                                الآن
                              </span>
                            )}
                          </div>
                          <div className="mt-1 text-sm font-black text-stone-950 dark:text-white">
                            {season.titleAr}
                          </div>
                          <p className="mt-1 line-clamp-2 text-xs font-medium text-stone-600 dark:text-slate-300">
                            {season.missionSummaryAr}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* ACTIVE SEASON BRIEFING */}
              <section
                data-testid="active-season-detail-card"
                className="space-y-4 rounded-2xl border border-stone-200 bg-stone-50/80 p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-950/60"
              >
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-teal-800 dark:text-teal-300">
                      <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>خطة الموسم المفعّل · {selectedSeason.windowLabelAr}</span>
                    </div>
                    <h3 className="text-lg font-black text-stone-950 dark:text-white">
                      {selectedSeason.titleAr}
                    </h3>
                    <p className="text-sm leading-relaxed font-medium text-stone-700 dark:text-slate-300">
                      {selectedSeason.missionSummaryAr}
                    </p>
                  </div>

                  <button
                    type="button"
                    data-testid="active-season-launch-cta"
                    onClick={() => {
                      onClose();
                      onLaunchSeasonalAction(
                        selectedSeason.primaryAction,
                        selectedSeason.recommendedChapterId,
                      );
                    }}
                    className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-black text-white shadow-sm transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
                  >
                    <span>{selectedSeason.primaryCtaAr}</span>
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <ul className="space-y-2 border-t border-stone-200 pt-3 dark:border-slate-800">
                  {selectedSeason.highlightsAr.map((hl, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 text-xs leading-relaxed font-bold text-stone-800 sm:text-sm dark:text-slate-200"
                    >
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                        aria-hidden="true"
                      />
                      <span>{hl}</span>
                    </li>
                  ))}
                </ul>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 pt-3 text-xs font-semibold text-stone-600 dark:border-slate-800 dark:text-slate-400">
                  <span>{selectedSeason.reminderSlotAr}</span>
                  {selectedSeason.id === 'sprint_final_10j' && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('sprint10')}
                      className="cursor-pointer font-extrabold text-teal-700 underline-offset-4 hover:underline dark:text-teal-300"
                    >
                      افتح قائمة آخر 10 أيام (J-10 ← J-1)
                    </button>
                  )}
                </div>
              </section>
            </>
          ) : (
            /* SPRINT FINAL 10 JOURS (J-10 -> J-1) */
            <section data-testid="sprint-10-days-panel" className="space-y-4">
              <div className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 p-4 sm:flex-row sm:items-center dark:border-amber-500/30 dark:bg-amber-950/30">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-black text-amber-900 dark:text-amber-300">
                    <Flame className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>السبرينت النهائي قبل الباك (10 أيام هادئة ومنظمة)</span>
                  </div>
                  <p className="mt-0.5 text-xs font-semibold text-amber-950/80 dark:text-amber-100/80">
                    مهمة منهجية واحدة كل يوم من J-10 إلى J-1 بدون توتر أو حشو جديد.
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-left">
                    <div
                      data-testid="sprint10-progress-text"
                      className="text-lg font-black tabular-nums text-amber-900 dark:text-amber-200"
                    >
                      {sprintDoneIds.length}/10 ({sprintPct}%)
                    </div>
                  </div>
                </div>
              </div>

              <div className="h-2 w-full overflow-hidden rounded-full bg-stone-200 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-teal-600 transition-all duration-300 dark:bg-teal-400"
                  style={{ width: `${Math.max(4, sprintPct)}%` }}
                />
              </div>

              <div className="space-y-2.5">
                {SPRINT_10_DAYS_PLAN.map((task) => {
                  const done = sprintDoneIds.includes(task.id);
                  return (
                    <div
                      key={task.id}
                      data-testid={`sprint10-task-${task.id}`}
                      className={`flex flex-col justify-between gap-3 rounded-2xl border p-3.5 sm:flex-row sm:items-center ${
                        done
                          ? 'border-emerald-300 bg-emerald-50/60 dark:border-emerald-500/40 dark:bg-emerald-950/25'
                          : 'border-stone-200 bg-white dark:border-slate-800 dark:bg-slate-950/50'
                      }`}
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <button
                          type="button"
                          data-testid={`sprint10-check-${task.id}`}
                          onClick={() => handleToggleSprintDay(task.id)}
                          aria-label={`تحديد مهمة ${task.countdownLabelAr} كمكتملة`}
                          className="mt-0.5 shrink-0 cursor-pointer text-teal-700 dark:text-teal-300"
                        >
                          {done ? (
                            <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Circle className="h-5 w-5 text-stone-400 dark:text-slate-600" />
                          )}
                        </button>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              dir="ltr"
                              className="rounded-md bg-stone-900 px-2 py-0.5 font-mono text-[11px] font-black text-white dark:bg-teal-500 dark:text-slate-950"
                            >
                              {task.countdownLabelAr}
                            </span>
                            <h4
                              className={`text-sm font-black ${
                                done
                                  ? 'text-stone-500 line-through dark:text-slate-400'
                                  : 'text-stone-950 dark:text-white'
                              }`}
                            >
                              {task.titleAr}
                            </h4>
                          </div>
                          <p className="mt-1 text-xs font-medium text-stone-600 dark:text-slate-300">
                            {task.focusAr}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        data-testid={`sprint10-launch-${task.id}`}
                        onClick={() => {
                          onClose();
                          onLaunchSeasonalAction(task.actionType, task.chapterId);
                        }}
                        className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2 text-xs font-black text-teal-900 transition-colors hover:bg-teal-100 dark:border-teal-500/35 dark:bg-teal-950/40 dark:text-teal-200 dark:hover:bg-teal-950/70"
                      >
                        <span>ابدأ الآن</span>
                        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>

        {/* FOOTER */}
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 bg-stone-50/90 px-4 py-3 sm:px-6 dark:border-slate-800 dark:bg-slate-950/80">
          {onOpenShareCard ? (
            <button
              type="button"
              data-testid="seasonal-share-story-btn"
              onClick={() => {
                onClose();
                onOpenShareCard();
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-teal-200 bg-white px-3.5 py-2 text-xs font-black text-teal-900 transition-colors hover:bg-teal-50 dark:border-teal-500/35 dark:bg-slate-900 dark:text-teal-200 dark:hover:bg-slate-800"
            >
              <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>شارك تقدّمك في Story (TikTok / Instagram)</span>
            </button>
          ) : (
            <span />
          )}

          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl border border-stone-200 bg-white px-4 py-2 text-xs font-extrabold text-stone-700 transition-colors hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            إغلاق
          </button>
        </footer>
      </div>
    </div>
  );
}
