// src/components/TakadoumiSettingsDrawer.tsx
// Passe 2 (Concept 4) — tiroir Paramètres unifié de تقدّmi, ouvert par
// l'engrenage 44×44 px en haut du hub :
//   - Mode Sombre / Clair
//   - Taille de police (عادي / كبير / كبير جداً)
//   - إظهار / إخفاء السلسلة اليومية
//   - Accès Abonnement / Stockage hors ligne (+ التنبيهات, présence préservée)
// Accessibilité : role="dialog", aria-modal, aria-labelledby, Échap + clic
// fond, restitution du focus au déclencheur, ✕ ≥ 44×44 px. Contraste AA :
// couleurs opaques sémantiques (aucun opacity-* sur les textes).

import { useEffect, useId, useRef } from 'react';
import {
  Bell,
  Focus,
  Moon,
  MoonStar,
  Sun,
  X,
} from 'lucide-react';
import {
  FONT_SCALE_LABELS_AR,
  FONT_SCALE_ORDER,
  type FontScaleLevel,
} from '../lib/fontScaleMode';
import { ANNUAL_PLAN_PRICE_DZD, formatDzd } from '../lib/subscriptionEngine';

export interface TakadoumiSettingsDrawerProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  fontScaleLevel: FontScaleLevel;
  onSetFontScaleLevel: (level: FontScaleLevel) => void;
  streakVisible: boolean;
  onSetStreakVisible: (visible: boolean) => void;
  subscriptionActive?: boolean;
  onOpenSubscription?: () => void;
  onOpenStorage?: () => void;
  onOpenReminders?: () => void;
  nightOwlEnabled?: boolean;
  onToggleNightOwl?: () => void;
  absoluteFocusEnabled?: boolean;
  onToggleAbsoluteFocus?: () => void;
  onClose: () => void;
}

const ROW_BTN =
  'flex min-h-[52px] w-full cursor-pointer items-center justify-between gap-2 rounded-2xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-right transition-colors hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700/70';

const STATE_ON =
  'shrink-0 text-xs font-extrabold text-teal-700 dark:text-teal-300';
const STATE_OFF =
  'shrink-0 text-xs font-extrabold text-stone-600 dark:text-slate-300';

export function TakadoumiSettingsDrawer({
  theme,
  onToggleTheme,
  fontScaleLevel,
  onSetFontScaleLevel,
  streakVisible,
  onSetStreakVisible,
  subscriptionActive = false,
  onOpenSubscription,
  onOpenStorage,
  onOpenReminders,
  nightOwlEnabled = false,
  onToggleNightOwl,
  absoluteFocusEnabled = false,
  onToggleAbsoluteFocus,
  onClose,
}: TakadoumiSettingsDrawerProps) {
  const titleId = useId();
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  // Focus : entrée + restitution au déclencheur ; Échap ferme ; fond cliquable.
  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    closeBtnRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      previouslyFocused?.focus?.();
    };
  }, [onClose]);

  return (
    <div
      data-testid="takadoumi-settings-drawer"
      className="fixed inset-0 z-[70]"
    >
      <button
        type="button"
        aria-label="إغلاق الإعدادات"
        onClick={onClose}
        className="absolute inset-0 cursor-pointer bg-stone-950/60"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="absolute inset-x-0 bottom-0 max-h-[88dvh] overflow-y-auto rounded-t-3xl border-t border-stone-200 bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl sm:p-5 dark:border-slate-700 dark:bg-slate-900"
      >
        <div className="flex items-center justify-between gap-2">
          <h2
            id={titleId}
            className="text-base font-black text-stone-950 dark:text-white"
          >
            الإعدادات
          </h2>
          <button
            type="button"
            ref={closeBtnRef}
            data-testid="takadoumi-settings-close-btn"
            onClick={onClose}
            aria-label="إغلاق الإعدادات"
            className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-700 transition-colors hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-3 space-y-2.5">
          {/* Mode Sombre / Clair */}
          <button
            type="button"
            data-testid="takadoumi-settings-theme-btn"
            aria-pressed={theme === 'dark'}
            onClick={onToggleTheme}
            className={ROW_BTN}
          >
            <span className="flex items-center gap-2 text-sm font-extrabold text-stone-900 dark:text-white">
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-600 dark:text-amber-300" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4 text-stone-600 dark:text-slate-300" aria-hidden="true" />
              )}
              <span>{theme === 'dark' ? 'الوضع النهاري' : 'الوضع الليلي'}</span>
            </span>
            <span className={theme === 'dark' ? STATE_ON : STATE_OFF}>
              {theme === 'dark' ? 'مفعّل' : 'إيقاف'}
            </span>
          </button>

          {/* Taille de police : 3 niveaux */}
          <div className="rounded-2xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 dark:border-slate-700 dark:bg-slate-800">
            <p className="text-sm font-extrabold text-stone-900 dark:text-white">
              حجم الخط
            </p>
            <div
              role="group"
              aria-label="حجم الخط"
              className="mt-2 grid grid-cols-3 gap-1.5"
            >
              {FONT_SCALE_ORDER.map((level) => {
                const active = fontScaleLevel === level;
                return (
                  <button
                    key={level}
                    type="button"
                    data-testid={`takadoumi-settings-font-${level}`}
                    aria-pressed={active}
                    onClick={() => onSetFontScaleLevel(level)}
                    className={`inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-xl border px-2 text-xs font-extrabold transition-colors ${
                      active
                        ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                        : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-100 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                    }`}
                  >
                    {FONT_SCALE_LABELS_AR[level]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* إظهار / إخفاء السلسلة اليومية */}
          <button
            type="button"
            data-testid="takadoumi-settings-streak-btn"
            aria-pressed={streakVisible}
            onClick={() => onSetStreakVisible(!streakVisible)}
            className={ROW_BTN}
          >
            <span className="text-sm font-extrabold text-stone-900 dark:text-white">
              إظهار السلسلة اليومية
            </span>
            <span className={streakVisible ? STATE_ON : STATE_OFF}>
              {streakVisible ? 'مفعّل' : 'مخفي'}
            </span>
          </button>

          {/* Accès Abonnement */}
          {onOpenSubscription && (
            <button
              type="button"
              data-testid="takadoumi-settings-subscription-btn"
              onClick={() => {
                onClose();
                onOpenSubscription();
              }}
              className={ROW_BTN}
            >
              <span className="text-sm font-extrabold text-stone-900 dark:text-white">
                الاشتراك السنوي ({formatDzd(ANNUAL_PLAN_PRICE_DZD)})
              </span>
              <span className={subscriptionActive ? STATE_ON : STATE_OFF}>
                {subscriptionActive ? 'مفعّل' : 'تفعيل'}
              </span>
            </button>
          )}

          {/* Accès Stockage hors ligne */}
          {onOpenStorage && (
            <button
              type="button"
              data-testid="takadoumi-settings-storage-btn"
              onClick={() => {
                onClose();
                onOpenStorage();
              }}
              className={ROW_BTN}
            >
              <span className="text-sm font-extrabold text-stone-900 dark:text-white">
                التخزين دون اتصال
              </span>
              <span className={STATE_OFF}>فتح</span>
            </button>
          )}

          {/* Alertes (accès préservé de l'ancien popover header) */}
          {onOpenReminders && (
            <button
              type="button"
              data-testid="takadoumi-settings-reminders-btn"
              onClick={() => {
                onClose();
                onOpenReminders();
              }}
              className={ROW_BTN}
            >
              <span className="flex items-center gap-2 text-sm font-extrabold text-stone-900 dark:text-white">
                <Bell className="h-4 w-4 text-stone-600 dark:text-slate-300" aria-hidden="true" />
                <span>إعدادات التنبيهات</span>
              </span>
              <span className={STATE_OFF}>فتح</span>
            </button>
          )}

          {/* Modes de concentration (accès préservés de l'ancien popover) */}
          {onToggleNightOwl && (
            <button
              type="button"
              data-testid="takadoumi-settings-night-owl-btn"
              aria-pressed={nightOwlEnabled}
              onClick={onToggleNightOwl}
              className={ROW_BTN}
            >
              <span className="flex items-center gap-2 text-sm font-extrabold text-stone-900 dark:text-white">
                <MoonStar className="h-4 w-4 text-amber-600 dark:text-amber-300" aria-hidden="true" />
                <span>إضاءة ليلية دافئة</span>
              </span>
              <span className={nightOwlEnabled ? STATE_ON : STATE_OFF}>
                {nightOwlEnabled ? 'مفعّل' : 'إيقاف'}
              </span>
            </button>
          )}

          {onToggleAbsoluteFocus && (
            <button
              type="button"
              data-testid="takadoumi-settings-absolute-focus-btn"
              aria-pressed={absoluteFocusEnabled}
              onClick={() => {
                onClose();
                onToggleAbsoluteFocus();
              }}
              className={ROW_BTN}
            >
              <span className="flex items-center gap-2 text-sm font-extrabold text-stone-900 dark:text-white">
                <Focus className="h-4 w-4 text-teal-700 dark:text-teal-300" aria-hidden="true" />
                <span>وضع التركيز المطلق</span>
              </span>
              <span className={absoluteFocusEnabled ? STATE_ON : STATE_OFF}>
                {absoluteFocusEnabled ? 'مفعّل' : 'إيقاف'}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
