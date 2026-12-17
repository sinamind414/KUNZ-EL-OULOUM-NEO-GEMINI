// src/components/StudentLevelRoadmapCard.tsx
// VAGUE 4 (v4-3) — Carte « مسار المستوى » du hub تقدّمي, adaptée au mobile 360/390 px.
//
// - Palier actif (blason LevelBadgeIcon) + mention + XP total.
// - Barre de progression vers le palier suivant selon STUDENT_LEVEL_TIERS
//   (0 / 200 / 600 / 1200 / 2200 XP) — source de vérité unique.
// - Échelle des 5 paliers en BANDE HORIZONTALE DÉFILABLE (jamais une grille
//   5 colonnes écrasée sur mobile).
// - Prop hasRecordedSession (défaut true, rétrocompatible) : à false (Jour 1
//   vierge), aucun faux pourcentage de maîtrise ni fausse note BAC estimée —
//   un message d'encouragement prend la place.
//
// Hygiène : plancher typographique text-xs (12 px) pour l'arabe, cibles
// tactiles >= 44 px, zéro caractère cyrillique/grec/CJK/latin parasite.

import { Check, Lock, Settings, Share2, Zap } from 'lucide-react';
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
  /** VAGUE 4 (v4-2.1) — false = état vierge Jour 1 : aucun chiffre fictif. */
  hasRecordedSession?: boolean;
  /** Passe 2 — false = KPI « السلسلة » masqué (réglage إخفاء السلسلة اليومية). */
  streakVisible?: boolean;
  /** Passe 2 — ouvre le tiroir Paramètres unifié (rendu par TakadoumiView). */
  onOpenSettings?: () => void;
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
  hasRecordedSession = true,
  streakVisible = true,
  onOpenSettings,
  onShare,
  onTitleTap,
}: StudentLevelRoadmapCardProps) {
  const info = getStudentLevelInfo(totalXp);
  const isFreshStart = !hasRecordedSession;
  const hasData = !isFreshStart;

  // Au Jour 1 vierge, la barre d'XP reste à 0 : rien de « pré-rempli ».
  const barWidthPct = isFreshStart
    ? 0
    : Math.max(info.level === 5 ? 100 : info.progressPercent, info.currentXp > 0 ? 4 : 0);

  return (
    <div
      data-testid="takadoumi-level-roadmap-card"
      className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs sm:p-5 dark:border-slate-800 dark:bg-slate-900"
    >
      {/* Ligne 1 : blason actif + mention + XP total + partage */}
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <LevelBadgeIcon level={info.level} size="lg" />
          <div className="min-w-0">
            <p className="text-xs font-bold text-stone-500 dark:text-slate-400">
              مستواك الآن · {info.level} من {info.maxLevel}
            </p>
            <h1
              onClick={onTitleTap}
              className={`cursor-default truncate text-xl font-black tracking-tight select-none sm:text-2xl ${LEVEL_ACCENT_TEXT[info.level]}`}
            >
              {info.labelAr}
            </h1>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <span
            dir="ltr"
            data-testid="takadoumi-level-xp-total"
            className="inline-flex items-center gap-1 rounded-full border border-amber-300/80 bg-amber-50 px-2.5 py-1.5 text-xs font-black text-stone-900 tabular-nums sm:text-sm dark:border-amber-500/40 dark:bg-amber-950/40 dark:text-white"
          >
            <Zap className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-500" aria-hidden="true" />
            <span>{info.currentXp} XP</span>
          </span>

          {onOpenSettings && (
            <button
              type="button"
              data-testid="takadoumi-open-settings-btn"
              onClick={onOpenSettings}
              aria-label="الإعدادات"
              className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-stone-200 bg-white text-stone-700 transition-colors hover:bg-stone-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Settings className="h-4 w-4 text-stone-600 dark:text-slate-300" aria-hidden="true" />
            </button>
          )}

          {onShare && (
            <button
              type="button"
              data-testid="takadoumi-hub-share-btn"
              onClick={onShare}
              aria-label="مشاركة بطاقة التقدّم"
              className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-stone-200 bg-white text-stone-700 transition-colors hover:bg-stone-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Share2 className="h-4 w-4 text-teal-600 dark:text-teal-400" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Ligne 2 : échelle des 5 paliers — bande horizontale défilable (pas de grille écrasée) */}
      <div className="mt-4 overflow-x-auto pb-1" dir="rtl">
        <ol
          aria-label="مسار المستويات الخمسة"
          className="flex min-w-[440px] items-start gap-2 sm:min-w-0 sm:justify-between sm:gap-3"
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
                className="flex min-w-[72px] flex-1 flex-col items-center gap-1.5 text-center sm:min-w-0"
              >
                <div className="flex h-6 items-center justify-center">
                  {isCurrent ? (
                    <span
                      style={{ backgroundColor: info.color }}
                      className="inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-black text-white shadow-2xs"
                    >
                      أنت هنا
                    </span>
                  ) : isCompleted ? (
                    <span
                      aria-label="مُكتمل"
                      className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-white dark:bg-emerald-500 dark:text-slate-950"
                    >
                      <Check className="h-3 w-3 stroke-[3]" aria-hidden="true" />
                    </span>
                  ) : (
                    <span
                      aria-label="مغلق"
                      className="flex h-5 w-5 items-center justify-center rounded-full bg-stone-100 text-stone-400 dark:bg-slate-800 dark:text-slate-500"
                    >
                      <Lock className="h-3 w-3" aria-hidden="true" />
                    </span>
                  )}
                </div>

                <div
                  className={`flex h-12 w-12 items-center justify-center rounded-2xl border-2 transition-all ${
                    isCurrent
                      ? `${LEVEL_ACTIVE_CARD[tier.level]} scale-105 shadow-sm`
                      : isCompleted
                        ? 'border-emerald-300/80 bg-white dark:border-emerald-500/45 dark:bg-slate-900'
                        : 'border-stone-200 bg-stone-50/90 opacity-50 grayscale-[40%] dark:border-slate-800 dark:bg-slate-950/70'
                  }`}
                >
                  <LevelBadgeIcon level={tier.level} size="md" />
                </div>

                <span
                  className={`whitespace-nowrap text-xs font-extrabold leading-tight ${
                    isCurrent
                      ? LEVEL_ACCENT_TEXT[tier.level]
                      : isCompleted
                        ? 'text-stone-800 dark:text-slate-200'
                        : 'text-stone-400 dark:text-slate-500'
                  }`}
                >
                  {tier.labelAr}
                </span>

                <span
                  dir="ltr"
                  className={`text-xs font-bold tabular-nums ${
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

      {/* Ligne 3 : barre vers le palier suivant (0 % au Jour 1 vierge) */}
      <div className="mt-4 rounded-xl bg-stone-50 px-3 py-2.5 dark:bg-slate-950/60">
        <div className="flex items-center justify-between gap-2 text-xs font-extrabold">
          <span className="truncate text-stone-700 dark:text-slate-200">
            {isFreshStart ? (
              'ابدأ أول تمرين لتملأ شريط التقدّم'
            ) : info.level < 5 && info.nextLabelAr ? (
              <>
                تبقّى <span dir="ltr" className="tabular-nums">{info.remainingXp} XP</span> لفتح «{info.nextLabelAr}»
              </>
            ) : (
              'بلغت القمة: ممتاز! حافظ على الصدارة'
            )}
          </span>
          {hasData && (
            <span className={`shrink-0 tabular-nums ${LEVEL_ACCENT_TEXT[info.level]}`}>
              {info.progressPercent}%
            </span>
          )}
        </div>
        <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-stone-200 dark:bg-slate-800">
          <div
            data-testid="takadoumi-level-xp-bar"
            className="h-full rounded-full transition-all duration-500"
            style={{ width: `${barWidthPct}%`, backgroundColor: info.color }}
          />
        </div>
      </div>

      {/* Ligne 4 : KPI réels — remplacés par un message Jour 1 quand aucune session */}
      {isFreshStart ? (
        <div
          data-testid="takadoumi-fresh-start-callout"
          className="mt-3 flex items-start gap-2.5 rounded-xl border border-teal-200/80 bg-teal-50/70 px-3 py-3 dark:border-teal-500/35 dark:bg-teal-950/35"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-teal-500/15 text-teal-700 dark:bg-teal-500/20 dark:text-teal-300">
            <Zap className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-black text-stone-950 dark:text-white">
              اليوم الأول — كل شيء أمامك
            </p>
            <p className="mt-0.5 text-xs font-bold leading-relaxed text-stone-600 dark:text-slate-300">
              لا توجد نسب مئوية ولا تقديرات بعد: ابنِ تقدّمك الحقيقي من أول تدريب. اضغط «درّب الآن» بالأسفل للانطلاق.
            </p>
          </div>
        </div>
      ) : (
        <div className={`mt-3 grid gap-2 ${streakVisible ? 'grid-cols-3' : 'grid-cols-2'}`}>
          <div className="rounded-xl border border-stone-200/80 bg-stone-50/70 px-2 py-2 text-center dark:border-slate-800 dark:bg-slate-950/50">
            <p className="text-xs font-bold text-stone-500 dark:text-slate-400">
              تقدير الباك
            </p>
            <p
              data-testid="takadoumi-kpi-estimated-grade"
              className="mt-0.5 text-base font-black text-stone-950 tabular-nums sm:text-lg dark:text-white"
            >
              {estimatedGrade}/20
            </p>
          </div>

          <div className="rounded-xl border border-stone-200/80 bg-stone-50/70 px-2 py-2 text-center dark:border-slate-800 dark:bg-slate-950/50">
            <p className="text-xs font-bold text-stone-500 dark:text-slate-400">
              الرادار
            </p>
            <p className="mt-0.5 flex items-baseline justify-center gap-1 text-base font-black text-teal-700 tabular-nums sm:text-lg dark:text-teal-300">
              <span data-testid="kpi-radar-average">{radarAverage}%</span>
              {radarDelta > 0 && (
                <span
                  data-testid="kpi-radar-delta"
                  className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400"
                >
                  +{radarDelta}%
                </span>
              )}
            </p>
          </div>

          {streakVisible && (
            <div className="rounded-xl border border-stone-200/80 bg-stone-50/70 px-2 py-2 text-center dark:border-slate-800 dark:bg-slate-950/50">
              <p className="text-xs font-bold text-stone-500 dark:text-slate-400">
                السلسلة
              </p>
              <p className="mt-0.5 text-base font-black text-orange-600 tabular-nums sm:text-lg dark:text-orange-400">
                {streakDays} يوم
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
