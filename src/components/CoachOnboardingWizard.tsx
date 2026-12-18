// src/components/CoachOnboardingWizard.tsx
// 3-step, 100% offline RTL Arabic onboarding for Coach Sina:
//   1) which units the student actually studied in class (multi-select cards)
//   2) current real level (weak / average / strong)
//   3) BAC target score + daily time budget
// Fully touch-first (>= 44px targets), zero mandatory keyboard input.

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  GraduationCap,
  Sparkles,
  Target,
  Timer,
  X,
} from 'lucide-react';
import { useModalEscape } from '../hooks/useModalEscape';
import {
  COACH_BAC_TARGET_OPTIONS,
  COACH_DAILY_MINUTES_OPTIONS,
  COACH_LEVEL_OPTIONS,
  COACH_UNIT_OPTIONS,
  createDefaultCoachProfile,
  formatCoachTargetLabelAr,
  getCoachLevelLabelAr,
  sanitizeCoachProfile,
  type CoachBacTargetScore,
  type CoachDailyMinutes,
  type CoachLevel,
  type CoachProfile,
} from '../lib/coachProfile';
import { COACH_SINA_BRAND_AR, COACH_SINA_ICONS } from '../lib/coachSinaIcons';
import {
  DOMAIN_MAP,
  type DomainId,
  type ProgramChapterId,
} from '../data/nationalProgramData';

interface CoachOnboardingWizardProps {
  open: boolean;
  initialProfile?: CoachProfile;
  /** Called on the final step (and on "skip") with a sanitized profile. */
  onComplete: (profile: CoachProfile) => void;
  onClose: () => void;
}

const TOTAL_STEPS = 3;

const DOMAIN_ACCENT_RING: Record<DomainId, string> = {
  d1: 'border-teal-500/70 bg-teal-50 dark:border-teal-400/60 dark:bg-teal-500/15',
  d2: 'border-emerald-500/70 bg-emerald-50 dark:border-emerald-400/60 dark:bg-emerald-500/15',
  d3: 'border-amber-500/70 bg-amber-50 dark:border-amber-400/60 dark:bg-amber-500/15',
};

const DOMAIN_CHIP: Record<DomainId, string> = {
  d1: 'bg-teal-100 text-teal-900 dark:bg-teal-500/25 dark:text-teal-200',
  d2: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-500/25 dark:text-emerald-200',
  d3: 'bg-amber-100 text-amber-900 dark:bg-amber-500/25 dark:text-amber-200',
};

export function CoachOnboardingWizard({
  open,
  initialProfile,
  onComplete,
  onClose,
}: CoachOnboardingWizardProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const baseProfile = useMemo(
    () => sanitizeCoachProfile(initialProfile ?? createDefaultCoachProfile()),
    [initialProfile],
  );

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [studiedUnitIds, setStudiedUnitIds] = useState<ProgramChapterId[]>(
    baseProfile.studiedUnitIds,
  );
  const [currentLevel, setCurrentLevel] = useState<CoachLevel>(
    baseProfile.currentLevel,
  );
  const [bacTargetScore, setBacTargetScore] = useState<CoachBacTargetScore>(
    baseProfile.bacTargetScore,
  );
  const [dailyMinutes, setDailyMinutes] = useState<CoachDailyMinutes>(
    baseProfile.dailyMinutes,
  );

  // Re-sync the form whenever the wizard is (re)opened from the home card.
  useEffect(() => {
    if (!open) return;
    setStep(1);
    setStudiedUnitIds(baseProfile.studiedUnitIds);
    setCurrentLevel(baseProfile.currentLevel);
    setBacTargetScore(baseProfile.bacTargetScore);
    setDailyMinutes(baseProfile.dailyMinutes);
  }, [open, baseProfile]);

  useModalEscape(open, onClose, dialogRef);

  if (!open) return null;

  const toggleUnit = (unitId: ProgramChapterId) => {
    setStudiedUnitIds((prev) =>
      prev.includes(unitId)
        ? prev.filter((id) => id !== unitId)
        : [...prev, unitId],
    );
  };

  const buildProfile = (): CoachProfile =>
    sanitizeCoachProfile({
      studiedUnitIds,
      currentLevel,
      bacTargetScore,
      dailyMinutes,
      onboardingCompleted: true,
    });

  const handleFinish = () => {
    onComplete(buildProfile());
  };

  /** « تخطي » keeps whatever is already chosen — never invents a unit. */
  const handleSkip = () => {
    onComplete(buildProfile());
  };

  const progressPct = Math.round((step / TOTAL_STEPS) * 100);
  const selectedCount = studiedUnitIds.length;

  return (
    <div
      ref={dialogRef}
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-labelledby="coach-onboarding-title"
      data-testid="coach-onboarding-wizard"
      className="fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-slate-950/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div
        className="flex max-h-[100dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-stone-200 bg-white shadow-2xl sm:max-h-[92vh] sm:rounded-3xl dark:border-slate-800 dark:bg-slate-900"
      >
        {/* HEADER */}
        <header className="shrink-0 border-b border-stone-200 bg-stone-50/95 px-4 pt-3 pb-2.5 dark:border-slate-800 dark:bg-slate-950/80">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <img
                src={COACH_SINA_ICONS.coachPortrait}
                alt={COACH_SINA_BRAND_AR}
                className="h-9 w-9 shrink-0 rounded-full border-2 border-teal-400/70 object-cover"
              />
              <div className="min-w-0">
                <p className="truncate text-[11px] font-extrabold text-teal-700 dark:text-teal-300">
                  {COACH_SINA_BRAND_AR} · إعداد الخطة
                </p>
                <p
                  id="coach-onboarding-title"
                  className="truncate text-sm font-black text-stone-900 dark:text-white"
                >
                  خطوتك {step} من {TOTAL_STEPS}
                </p>
              </div>
            </div>

            <button
              type="button"
              data-testid="coach-onboarding-skip-btn"
              onClick={handleSkip}
              className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1 rounded-xl px-2.5 text-xs font-extrabold text-stone-500 transition-colors hover:bg-stone-200/70 hover:text-stone-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>تخطي</span>
            </button>
          </div>

          {/* Progress bar */}
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progressPct}
            aria-label="تقدّم الإعداد"
            data-testid="coach-onboarding-progress"
            className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-stone-200 dark:bg-slate-800"
          >
            <div
              className="h-full rounded-full bg-teal-500 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </header>

        {/* BODY */}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
          {step === 1 && (
            <section aria-label="الوحدات المدروسة">
              <div className="flex items-center gap-1.5 text-teal-700 dark:text-teal-300">
                <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="text-[11px] font-extrabold">الخطوة 1 · التشخيص</span>
              </div>
              <h2 className="mt-1 text-base font-black leading-snug text-stone-900 dark:text-white">
                ما هي الوحدات التي درستها في القسم؟
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-stone-500 dark:text-slate-400">
                لن نقترح عليك أي تمرين خارج هذه الوحدات. الوحدة 1 مختارة مسبقاً،
                ويمكنك تغييرها في أي وقت.
              </p>

              <div className="mt-3 space-y-3">
                {(Object.keys(DOMAIN_MAP) as DomainId[]).map((domainId) => {
                  const domain = DOMAIN_MAP[domainId];
                  const units = COACH_UNIT_OPTIONS.filter(
                    (unit) => unit.domainId === domainId,
                  );
                  return (
                    <div key={domainId}>
                      <p className="mb-1.5 text-[11px] font-extrabold text-stone-500 dark:text-slate-400">
                        {domain.shortAr}
                      </p>
                      <div className="space-y-1.5">
                        {units.map((unit) => {
                          const selected = studiedUnitIds.includes(unit.id);
                          return (
                            <button
                              key={unit.id}
                              type="button"
                              data-testid={`coach-onboarding-unit-${unit.id}`}
                              aria-pressed={selected}
                              onClick={() => toggleUnit(unit.id)}
                              className={`flex min-h-[52px] w-full cursor-pointer items-center gap-2.5 rounded-xl border-2 px-3 py-2 text-right transition-colors ${
                                selected
                                  ? DOMAIN_ACCENT_RING[domainId]
                                  : 'border-stone-200 bg-white hover:border-stone-300 dark:border-slate-700 dark:bg-slate-800/60 dark:hover:border-slate-600'
                              }`}
                            >
                              <span
                                aria-hidden="true"
                                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2 ${
                                  selected
                                    ? 'border-teal-600 bg-teal-600 text-white dark:border-teal-400 dark:bg-teal-400 dark:text-slate-950'
                                    : 'border-stone-300 bg-white text-transparent dark:border-slate-600 dark:bg-slate-900'
                                }`}
                              >
                                <Check className="h-4 w-4" />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-xs font-extrabold text-stone-900 dark:text-slate-100">
                                  {unit.titleAr}
                                </span>
                                <span
                                  className={`mt-0.5 inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-bold ${DOMAIN_CHIP[domainId]}`}
                                >
                                  الوحدة {unit.officialUnitNumber}
                                </span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {step === 2 && (
            <section aria-label="المستوى الحالي">
              <div className="flex items-center gap-1.5 text-teal-700 dark:text-teal-300">
                <GraduationCap className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="text-[11px] font-extrabold">الخطوة 2 · المستوى</span>
              </div>
              <h2 className="mt-1 text-base font-black leading-snug text-stone-900 dark:text-white">
                ما هو مستواك الحالي في العلوم الطبيعية؟
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-stone-500 dark:text-slate-400">
                اختر أقرب تقدير لعلاماتك الأخيرة، وسنبني المهمة على مقاسه.
              </p>

              <div className="mt-3 space-y-2">
                {COACH_LEVEL_OPTIONS.map((option) => {
                  const selected = currentLevel === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      data-testid={`coach-onboarding-level-${option.id}`}
                      aria-pressed={selected}
                      onClick={() => setCurrentLevel(option.id)}
                      className={`flex min-h-[64px] w-full cursor-pointer items-center justify-between gap-2 rounded-xl border-2 px-3.5 py-3 text-right transition-colors ${
                        selected
                          ? 'border-teal-500 bg-teal-50 dark:border-teal-400 dark:bg-teal-500/15'
                          : 'border-stone-200 bg-white hover:border-stone-300 dark:border-slate-700 dark:bg-slate-800/60 dark:hover:border-slate-600'
                      }`}
                    >
                      <span className="min-w-0">
                        <span className="block text-sm font-black text-stone-900 dark:text-white">
                          {option.labelAr}
                        </span>
                        <span className="mt-0.5 block text-xs font-bold text-stone-500 dark:text-slate-400">
                          {option.hintAr}
                        </span>
                      </span>
                      {selected && (
                        <CheckCircle2
                          className="h-5 w-5 shrink-0 text-teal-600 dark:text-teal-300"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {step === 3 && (
            <section aria-label="هدف البكالوريا والوقت اليومي">
              <div className="flex items-center gap-1.5 text-teal-700 dark:text-teal-300">
                <Target className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="text-[11px] font-extrabold">الخطوة 3 · الهدف</span>
              </div>
              <h2 className="mt-1 text-base font-black leading-snug text-stone-900 dark:text-white">
                ما هي العلامة التي تستهدفها في البكالوريا؟
              </h2>

              <div className="mt-3 grid grid-cols-2 gap-2">
                {COACH_BAC_TARGET_OPTIONS.map((option) => {
                  const selected = bacTargetScore === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      data-testid={`coach-onboarding-target-${option.value}`}
                      aria-pressed={selected}
                      onClick={() => setBacTargetScore(option.value)}
                      className={`flex min-h-[52px] cursor-pointer items-center justify-center rounded-xl border-2 text-sm font-black transition-colors ${
                        selected
                          ? 'border-teal-500 bg-teal-500 text-slate-950 dark:border-teal-400 dark:bg-teal-400'
                          : 'border-stone-200 bg-white text-stone-800 hover:border-stone-300 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-100 dark:hover:border-slate-600'
                      }`}
                    >
                      {option.labelAr}
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 flex items-center gap-1.5 text-teal-700 dark:text-teal-300">
                <Timer className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="text-[11px] font-extrabold">
                  كم دقيقة يمكنك أن تراجع يومياً؟
                </span>
              </div>

              <div className="mt-2 grid grid-cols-3 gap-2">
                {COACH_DAILY_MINUTES_OPTIONS.map((option) => {
                  const selected = dailyMinutes === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      data-testid={`coach-onboarding-minutes-${option.value}`}
                      aria-pressed={selected}
                      onClick={() => setDailyMinutes(option.value)}
                      className={`flex min-h-[52px] cursor-pointer items-center justify-center rounded-xl border-2 text-sm font-black transition-colors ${
                        selected
                          ? 'border-teal-500 bg-teal-50 text-teal-900 dark:border-teal-400 dark:bg-teal-500/20 dark:text-teal-200'
                          : 'border-stone-200 bg-white text-stone-800 hover:border-stone-300 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-100 dark:hover:border-slate-600'
                      }`}
                    >
                      {option.labelAr}
                    </button>
                  );
                })}
              </div>

              <div
                data-testid="coach-onboarding-summary"
                className="mt-4 rounded-xl border border-teal-200 bg-teal-50/70 px-3 py-2.5 dark:border-teal-500/30 dark:bg-teal-500/10"
              >
                <p className="text-[11px] font-extrabold leading-relaxed text-teal-900 dark:text-teal-200">
                  {getCoachLevelLabelAr(currentLevel)} ← هدف{' '}
                  {formatCoachTargetLabelAr(bacTargetScore)} · {selectedCount}{' '}
                  {selectedCount === 1 ? 'وحدة مختارة' : 'وحدات مختارة'} ·{' '}
                  {dailyMinutes} د يومياً
                </p>
              </div>
            </section>
          )}
        </div>

        {/* FOOTER */}
        <footer className="shrink-0 border-t border-stone-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
          {step === 1 && selectedCount === 0 && (
            <p className="mb-2 text-[11px] font-bold text-amber-700 dark:text-amber-400">
              اختر وحدة واحدة على الأقل، أو اضغط «تخطي» لاحقاً.
            </p>
          )}

          <div className="flex items-center gap-2">
            {step > 1 && (
              <button
                type="button"
                data-testid="coach-onboarding-back-btn"
                onClick={() => setStep((prev) => (prev === 3 ? 2 : 1))}
                className="inline-flex min-h-[48px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3.5 text-xs font-extrabold text-stone-700 transition-colors hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
                <span>رجوع</span>
              </button>
            )}

            {step < 3 ? (
              <button
                type="button"
                data-testid="coach-onboarding-next-btn"
                disabled={step === 1 && selectedCount === 0}
                onClick={() => setStep((prev) => (prev === 1 ? 2 : 3))}
                className="inline-flex min-h-[48px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-4 text-sm font-extrabold text-white transition-colors hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
              >
                <span>التالي</span>
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                data-testid="coach-onboarding-finish-btn"
                onClick={handleFinish}
                className="inline-flex min-h-[48px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-4 text-sm font-extrabold text-white transition-colors hover:bg-teal-700 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>اعرض مهمتي اليوم</span>
              </button>
            )}
          </div>

          <p className="mt-2 text-center text-[10px] font-bold text-stone-400 dark:text-slate-500">
            يعمل بدون إنترنت · لا نطلب أي معلومة شخصية
          </p>
        </footer>
      </div>
    </div>
  );
}

export default CoachOnboardingWizard;
