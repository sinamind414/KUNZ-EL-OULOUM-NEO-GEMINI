// src/components/UnitPainPointDrillsPanel.tsx
// Unified, focused components for:
// - P1-1: U1 Inhibitors (Ricine, alpha-amanitine, Indolmycine) & Anagene Blockage Mini-Cases
// - P1-2: U3 Kinetic Curves (Vi, Vmax, pH/T°, Inhibitors) + U5 Ion Fluxes (Na+/K+ Resting vs Action vs PPSE/PPSI)
// - P2:   2AS Prerequisite Flash Diagnostic Banner -> Unlocks targeted 2AS lightning reminder ONLY on failure (< 3/3)

import { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FlaskConical,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import type { ProgramChapterId } from '../data/nationalProgramData';
import {
  PREREQ_2AS_PACKS,
  U1_INHIBITOR_ANAGENE_CASES,
  U3_ENZYME_KINETIC_QUIZ,
  U5_ION_FLUX_QUIZ,
  evaluatePrereq2AsDiagnostic,
  loadPrereq2AsResults,
  savePrereq2AsResult,
  type PrecisionMicroQuestion,
  type Prereq2AsStoredResult,
  type U1BlockedStageId,
} from '../lib/bacPainPointDrills';
import { AmphotericPhiSimulator } from './AmphotericPhiSimulator';
import { ImmunoMicroParcoursPanel } from './ImmunoMicroParcoursPanel';
import { DnaChargaffDrillCard } from './DnaChargaffDrillCard';
import {
  D2EnergyMicroDrillsCard,
  D3GeologyMicroDrillsCard,
} from './Domain2And3DrillsCard';
import { ExpressRescueCard } from './ExpressRescueCard';
import { BacIdeasAndKeywordsCard } from './BacIdeasAndKeywordsCard';
import { ZoomableVisualFrame } from './ScientificZoomLightbox';

/* ============================================================================
 * P2: 2AS PREREQUISITE FLASH DIAGNOSTIC BANNER (Top of Lessons Step 1: 1. افهم)
 * ========================================================================== */
export function Prereq2AsDiagnosticBanner({
  chapterId,
}: {
  chapterId: ProgramChapterId;
}) {
  const pack = PREREQ_2AS_PACKS[chapterId];
  const [open, setOpen] = useState(false);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [storedMap, setStoredMap] = useState<Record<string, Prereq2AsStoredResult>>(() =>
    loadPrereq2AsResults(),
  );

  // Reset inline quiz state cleanly when chapter switches
  useEffect(() => {
    setOpen(false);
    setAnswers({});
    setSubmitted(false);
  }, [chapterId]);

  if (!pack) return null;

  const savedResult = storedMap[chapterId] ?? null;
  const evaluation = submitted ? evaluatePrereq2AsDiagnostic(pack, answers) : null;
  const allAnswered = pack.questions.every((q) => answers[q.id] !== undefined);

  const handleSubmit = () => {
    if (!allAnswered) return;
    const res = evaluatePrereq2AsDiagnostic(pack, answers);
    setSubmitted(true);
    const updated = savePrereq2AsResult(chapterId, {
      score: res.score,
      total: res.total,
      passed: res.passed,
      missedQuestionIds: res.missedQuestionIds,
      updatedAtIso: new Date().toISOString(),
    });
    setStoredMap(updated);
  };

  // Reconstruct missed reminders from savedResult if reopening after an earlier fail
  const activeReminders =
    evaluation !== null
      ? evaluation.unlockedReminders
      : savedResult && !savedResult.passed
        ? pack.questions
            .filter((q) => savedResult.missedQuestionIds.includes(q.id))
            .map((q) => ({
              id: q.id,
              titleAr: q.reminder2AsTitleAr,
              bodyAr: q.reminder2AsBodyAr,
            }))
        : [];

  return (
    <div
      data-testid={`prereq-2as-banner-${chapterId}`}
      className="rounded-xl border border-stone-200 bg-stone-50/75 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-950/60"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
            <span className="font-extrabold text-stone-900 dark:text-white">
              اختبار مكتسبات 2 ثانوي السريع (3 أسئلة · 2 د)
            </span>
            <span aria-hidden="true" className="text-stone-300 dark:text-slate-600">
              ·
            </span>
            <span
              data-testid="prereq-2as-status"
              className={`font-extrabold tabular-nums ${
                savedResult?.passed
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : savedResult
                    ? 'text-amber-700 dark:text-amber-400'
                    : 'text-stone-500 dark:text-slate-400'
              }`}
            >
              {savedResult?.passed
                ? `مكتسباتك صلبة (${savedResult.score}/${savedResult.total} ✓)`
                : savedResult
                  ? `تذكير 2 ثانوي مفتوح (${savedResult.score}/${savedResult.total})`
                  : pack.topic2AsAr}
            </span>
          </div>
        </div>

        <button
          type="button"
          data-testid="prereq-2as-toggle-btn"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="inline-flex min-h-[36px] w-full shrink-0 cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs font-extrabold text-teal-800 transition-colors hover:border-teal-600 sm:w-auto dark:border-slate-700 dark:bg-slate-900 dark:text-teal-300"
        >
          <span>{open ? 'إغلاق الاختبار' : savedResult ? 'مراجعة / إعادة' : 'اختبر قبل البدء'}</span>
          {open ? (
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
      </div>

      {open && (
        <div data-testid="prereq-2as-quiz-body" className="mt-3 space-y-2.5 border-t border-stone-200 pt-3 dark:border-slate-800">
          {pack.questions.map((q, idx) => {
            const picked = answers[q.id];
            return (
              <div
                key={q.id}
                className="space-y-1.5 rounded-xl border border-stone-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900"
              >
                <p className="text-xs font-extrabold leading-relaxed text-stone-950 dark:text-white">
                  {idx + 1}. {q.promptAr}
                </p>
                <div className="space-y-1">
                  {q.optionsAr.map((opt, optIdx) => {
                    const selected = picked === optIdx;
                    const showCorrect = submitted && optIdx === q.correctIndex;
                    const showWrong = submitted && selected && optIdx !== q.correctIndex;
                    return (
                      <button
                        key={optIdx}
                        type="button"
                        data-testid={`prereq-q-${q.id}-opt-${optIdx}`}
                        onClick={() => {
                          if (submitted) return;
                          setAnswers((prev) => ({ ...prev, [q.id]: optIdx }));
                        }}
                        className={`block w-full cursor-pointer rounded-lg border px-2.5 py-2 text-right text-xs font-semibold transition-colors ${
                          showCorrect
                            ? 'border-emerald-600 bg-emerald-50 text-emerald-950 dark:border-emerald-400 dark:bg-emerald-950/40 dark:text-emerald-100'
                            : showWrong
                              ? 'border-rose-500 bg-rose-50 text-rose-950 dark:border-rose-400 dark:bg-rose-950/40 dark:text-rose-100'
                              : selected
                                ? 'border-teal-700 bg-teal-50 text-teal-950 dark:border-teal-400 dark:bg-teal-950/40 dark:text-teal-100'
                                : 'border-stone-200 bg-stone-50/70 text-stone-800 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              data-testid="prereq-2as-submit-btn"
              disabled={!allAnswered || submitted}
              onClick={handleSubmit}
              className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-1.5 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-teal-500 dark:text-slate-950"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>تصحيح الاختبار التشخيصي</span>
            </button>

            {submitted && (
              <button
                type="button"
                onClick={() => {
                  setAnswers({});
                  setSubmitted(false);
                }}
                className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 text-xs font-extrabold text-stone-600 hover:text-stone-900 dark:text-slate-300"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>إعادة الاختبار</span>
              </button>
            )}
          </div>

          {/* Outcome: Passed (3/3) -> NO reminder needed; Failed (<3/3) -> Unlocks 2AS Lightning Reminder ONLY */}
          {evaluation?.passed && (
            <div
              data-testid="prereq-2as-passed-box"
              className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/80 p-3 text-xs font-extrabold text-emerald-950 dark:border-emerald-500/35 dark:bg-emerald-950/30 dark:text-emerald-100"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <span>ممتاز (3/3)! مكتسباتك من 2 ثانوي جاهزة — يمكنك المواصلة مباشرة في درس 3 ثانوي دون الحاجة لتذكير إضافي.</span>
            </div>
          )}

          {activeReminders.length > 0 && (
            <div
              data-testid="prereq-2as-lightning-reminder"
              className="space-y-2 rounded-xl border border-amber-300 bg-amber-50/80 p-3 dark:border-amber-500/40 dark:bg-amber-950/30"
            >
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-950 dark:text-amber-200">
                <Sparkles className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden="true" />
                <span>
                  تذكير البرق من 2 ثانوي (فُتح خصيصاً للنقاط التي أخطأت فيها فقط):
                </span>
              </div>
              {activeReminders.map((rem) => (
                <div
                  key={rem.id}
                  className="rounded-lg border border-amber-200/80 bg-white p-2.5 text-xs dark:border-amber-500/25 dark:bg-slate-900"
                >
                  <p className="font-extrabold text-stone-950 dark:text-white">{rem.titleAr}</p>
                  <p className="mt-1 font-medium leading-relaxed text-stone-700 dark:text-slate-300">
                    {rem.bodyAr}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * P1-1: U1 INHIBITORS & ANAGENE TARGETED BLOCKAGE MINI-CASES
 * ========================================================================== */
function U1InhibitorsAnageneCard() {
  const [caseIdx, setCaseIdx] = useState(0);
  const [pickedStage, setPickedStage] = useState<U1BlockedStageId | null>(null);
  const [pickedJustIdx, setPickedJustIdx] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);

  const item = U1_INHIBITOR_ANAGENE_CASES[caseIdx];
  const stageCorrect = pickedStage === item.correctStage;
  const justCorrect = pickedJustIdx === item.correctJustificationIndex;

  const selectCase = (idx: number) => {
    setCaseIdx(idx);
    setPickedStage(null);
    setPickedJustIdx(null);
    setChecked(false);
  };

  return (
    <section
      data-testid="u1-inhibitors-anagene-card"
      data-night-owl-card="true"
      aria-label="حالات تثبيط تركيب البروتين وقراءة Anagène"
      className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-stone-100 pb-3 dark:border-slate-800">
        <div>
          <p className="text-[11px] font-extrabold text-teal-700 dark:text-teal-400">
            حالات الباك المستهدفة · كسر حاجز المثبّطات و Anagène
          </p>
          <h3 className="mt-0.5 text-sm font-extrabold text-stone-950 sm:text-base dark:text-white">
            ما هي المرحلة المتوقّفة؟ ولماذا؟
          </h3>
        </div>
        <span className="text-xs font-extrabold text-stone-500 tabular-nums dark:text-slate-400">
          حالة {caseIdx + 1} / {U1_INHIBITOR_ANAGENE_CASES.length}
        </span>
      </div>

      {/* Case Switcher */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {U1_INHIBITOR_ANAGENE_CASES.map((c, i) => (
          <button
            key={c.id}
            type="button"
            data-testid={`u1-case-btn-${c.id}`}
            aria-pressed={i === caseIdx}
            onClick={() => selectCase(i)}
            className={`min-h-[34px] cursor-pointer whitespace-nowrap rounded-lg border px-2.5 py-1 text-xs font-extrabold transition-colors ${
              i === caseIdx
                ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                : 'border-stone-200 bg-stone-50 text-stone-800 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
            }`}
          >
            {c.moleculeOrToolAr}
          </button>
        ))}
      </div>

      {/* Scenario + Optional Anagene Visual Alignment */}
      <div className="mt-3 space-y-2.5 rounded-xl border border-stone-200 bg-stone-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
        <p className="text-[11px] font-extrabold text-stone-500 dark:text-slate-400">
          {item.bacRefAr}
        </p>
        <p className="text-xs font-bold leading-relaxed text-stone-900 sm:text-sm dark:text-slate-100">
          {item.scenarioAr}
        </p>

        {item.anageneCompare && (
          <div
            data-testid="u1-anagene-alignment"
            dir="ltr"
            className="overflow-x-auto rounded-lg border border-stone-200 bg-white p-2.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="flex items-center gap-2">
              <span className="w-24 shrink-0 text-right font-sans text-[11px] font-extrabold text-stone-500">
                {item.anageneCompare.labelNormalAr}
              </span>
              <div className="flex gap-1.5">
                {item.anageneCompare.seqNormal.map((codon, idx) => (
                  <span
                    key={idx}
                    className={`rounded px-1.5 py-0.5 font-extrabold ${
                      idx === item.anageneCompare!.highlightIdx
                        ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-200'
                        : 'bg-stone-100 text-stone-800 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {codon}
                  </span>
                ))}
              </div>
            </div>
            <div className="mt-1.5 flex items-center gap-2">
              <span className="w-24 shrink-0 text-right font-sans text-[11px] font-extrabold text-rose-600 dark:text-rose-400">
                {item.anageneCompare.labelMutantAr}
              </span>
              <div className="flex gap-1.5">
                {item.anageneCompare.seqMutant.map((codon, idx) => (
                  <span
                    key={idx}
                    className={`rounded px-1.5 py-0.5 font-extrabold ${
                      idx === item.anageneCompare!.highlightIdx
                        ? 'bg-rose-100 text-rose-900 ring-1 ring-rose-500 dark:bg-rose-500/25 dark:text-rose-200'
                        : 'bg-stone-100 text-stone-800 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {codon}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Step 1: Blocked Stage */}
      <div className="mt-3 space-y-1.5">
        <p className="text-xs font-extrabold text-stone-700 dark:text-slate-300">
          1. حدّد المرحلة المتوقّفة بدقة:
        </p>
        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {item.stageOptions.map((st) => (
            <button
              key={st.id}
              type="button"
              data-testid={`u1-stage-${st.id}`}
              aria-pressed={pickedStage === st.id}
              onClick={() => {
                setPickedStage(st.id);
                setChecked(false);
              }}
              className={`min-h-[40px] cursor-pointer rounded-xl border px-3 py-2 text-right text-xs font-extrabold transition-colors ${
                pickedStage === st.id
                  ? 'border-teal-700 bg-teal-50 text-teal-950 dark:border-teal-400 dark:bg-teal-950/40 dark:text-teal-100'
                  : 'border-stone-200 bg-white text-stone-800 hover:bg-stone-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
              }`}
            >
              {st.labelAr}
            </button>
          ))}
        </div>
      </div>

      {/* Step 2: Justification */}
      <div className="mt-3 space-y-1.5">
        <p className="text-xs font-extrabold text-stone-700 dark:text-slate-300">
          2. ما هو التعليل العلمي المعتمد في الباك؟
        </p>
        <div className="space-y-1.5">
          {item.justificationOptionsAr.map((just, idx) => (
            <button
              key={idx}
              type="button"
              data-testid={`u1-just-${idx}`}
              aria-pressed={pickedJustIdx === idx}
              onClick={() => {
                setPickedJustIdx(idx);
                setChecked(false);
              }}
              className={`block w-full cursor-pointer rounded-xl border px-3 py-2 text-right text-xs font-semibold leading-relaxed transition-colors ${
                pickedJustIdx === idx
                  ? 'border-teal-700 bg-teal-50 text-teal-950 dark:border-teal-400 dark:bg-teal-950/40 dark:text-teal-100'
                  : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              {just}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          data-testid="u1-case-verify-btn"
          disabled={!pickedStage || pickedJustIdx === null}
          onClick={() => setChecked(true)}
          className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-teal-500 dark:text-slate-950"
        >
          <FlaskConical className="h-4 w-4" aria-hidden="true" />
          <span>تحقق من تشخيصك</span>
        </button>

        <button
          type="button"
          onClick={() => selectCase((caseIdx + 1) % U1_INHIBITOR_ANAGENE_CASES.length)}
          className="cursor-pointer text-xs font-extrabold text-teal-700 hover:underline dark:text-teal-400"
        >
          الحالة الموالية ←
        </button>
      </div>

      {checked && (
        <div
          data-testid="u1-case-feedback"
          className={`mt-3 rounded-xl border p-3 text-xs leading-relaxed ${
            stageCorrect && justCorrect
              ? 'border-emerald-200 bg-emerald-50/80 text-emerald-950 dark:border-emerald-500/35 dark:bg-emerald-950/30 dark:text-emerald-100'
              : 'border-amber-300 bg-amber-50/80 text-amber-950 dark:border-amber-500/35 dark:bg-amber-950/30 dark:text-amber-100'
          }`}
        >
          <p className="font-extrabold">
            {stageCorrect && justCorrect
              ? 'تشخيص مثالي 100% — لن يربكك أي مثبّط في الباك!'
              : 'راجع الدليل: يجب مطابقة المرحلة المتوقّفة مع مؤشر التجربة.'}
          </p>
          <p className="mt-1 font-bold">{item.officialTakeawayAr}</p>
        </div>
      )}
    </section>
  );
}

/* ============================================================================
 * P1-2: U3 KINETIC CURVES & U5 ION FLUXES PRECISION MICRO-QUIZ (WITH LIVE SVG)
 * ========================================================================== */
function PrecisionMicroQuizVisual({ kind }: { kind: PrecisionMicroQuestion['visualKind'] }) {
  if (kind === 'u3_competitive' || kind === 'u3_noncompetitive') {
    const isComp = kind === 'u3_competitive';
    return (
      <svg
        viewBox="0 0 380 140"
        role="img"
        aria-label={isComp ? 'منحنى المثبط التنافسي' : 'منحنى المثبط اللا تنافسي'}
        className="h-auto w-full max-w-md rounded-xl border border-stone-200 bg-white p-2 dark:border-slate-700 dark:bg-slate-900"
      >
        {/* Axes */}
        <line x1="42" y1="115" x2="355" y2="115" stroke="#64748B" strokeWidth="1.5" />
        <line x1="42" y1="115" x2="42" y2="16" stroke="#64748B" strokeWidth="1.5" />
        <text x="348" y="131" textAnchor="end" fontSize="10" fontWeight="700" fill="#64748B">[S]</text>
        <text x="20" y="24" fontSize="10" fontWeight="700" fill="#64748B">Vi</text>

        {/* Vmax reference line */}
        <line x1="42" y1="30" x2="345" y2="30" stroke="#0D9488" strokeWidth="1" strokeDasharray="4 3" />
        <text x="345" y="25" textAnchor="end" fontSize="10" fontWeight="800" fill="#0D9488">Vmax</text>

        {/* Control curve (no inhibitor) */}
        <path d="M 42 115 Q 72 34 345 31" fill="none" stroke="#0D9488" strokeWidth="2.5" />
        <text x="150" y="45" fontSize="10" fontWeight="800" fill="#0D9488">شاهد (بدون مثبّط)</text>

        {/* Inhibitor curve */}
        {isComp ? (
          <>
            <path d="M 42 115 Q 145 55 345 33" fill="none" stroke="#DC2626" strokeWidth="2.5" strokeDasharray="5 3" />
            <text x="245" y="68" fontSize="10" fontWeight="800" fill="#DC2626">+ مثبّط (نفس Vmax)</text>
          </>
        ) : (
          <>
            <path d="M 42 115 Q 85 72 345 70" fill="none" stroke="#DC2626" strokeWidth="2.5" strokeDasharray="5 3" />
            <text x="245" y="86" fontSize="10" fontWeight="800" fill="#DC2626">+ مثبّط (Vmax منخفضة)</text>
          </>
        )}
      </svg>
    );
  }

  if (kind === 'u3_ph_ionization' || kind === 'u3_temp_denature') {
    const isPh = kind === 'u3_ph_ionization';
    return (
      <svg
        viewBox="0 0 380 140"
        role="img"
        aria-label={isPh ? 'منحنى تأثير pH على النشاط الإنزيمي' : 'منحنى تأثير الحرارة على النشاط الإنزيمي'}
        className="h-auto w-full max-w-md rounded-xl border border-stone-200 bg-white p-2 dark:border-slate-700 dark:bg-slate-900"
      >
        <line x1="42" y1="115" x2="355" y2="115" stroke="#64748B" strokeWidth="1.5" />
        <line x1="42" y1="115" x2="42" y2="16" stroke="#64748B" strokeWidth="1.5" />
        <text x="348" y="131" textAnchor="end" fontSize="10" fontWeight="700" fill="#64748B">
          {isPh ? 'pH' : 'T (°C)'}
        </text>
        <text x="18" y="24" fontSize="10" fontWeight="700" fill="#64748B">Vi</text>
        <path
          d={isPh ? 'M 65 113 Q 195 -10 325 113' : 'M 55 112 Q 210 10 245 30 Q 275 45 298 113'}
          fill="none"
          stroke="#0D9488"
          strokeWidth="2.5"
        />
        <line x1={isPh ? 195 : 235} y1="28" x2={isPh ? 195 : 235} y2="115" stroke="#D97706" strokeDasharray="3 3" />
        <text x={isPh ? 195 : 235} y="129" textAnchor="middle" fontSize="10" fontWeight="800" fill="#D97706">
          {isPh ? 'pH أمثل = 7' : '37°C مثلى'}
        </text>
      </svg>
    );
  }

  // U5 Ion Flux / Action Potential SVG
  return (
    <svg
      viewBox="0 0 380 140"
      role="img"
      aria-label="مخطط الكمون الغشائي وتدفق شوارد الصوديوم والبوتاسيوم"
      className="h-auto w-full max-w-md rounded-xl border border-stone-200 bg-white p-2 dark:border-slate-700 dark:bg-slate-900"
    >
      <line x1="46" y1="115" x2="358" y2="115" stroke="#64748B" strokeWidth="1.5" />
      <line x1="46" y1="115" x2="46" y2="15" stroke="#64748B" strokeWidth="1.5" />
      <line x1="46" y1="92" x2="355" y2="92" stroke="#0284C7" strokeWidth="1" strokeDasharray="4 3" />
      <text x="42" y="95" textAnchor="end" fontSize="9.5" fontWeight="800" fill="#0284C7">-70</text>
      <text x="42" y="30" textAnchor="end" fontSize="9.5" fontWeight="800" fill="#DC2626">+30</text>
      <path
        d="M 52 92 L 125 92 L 155 28 L 195 104 Q 220 96 250 92 L 348 92"
        fill="none"
        stroke="#0F766E"
        strokeWidth="2.5"
      />
      <text x="88" y="84" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#0284C7">
        راحة (مضخة Na⁺/K⁺)
      </text>
      <text x="155" y="20" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#DC2626">
        دخول Na⁺
      </text>
      <text x="235" y="72" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#7C3AED">
        خروج K⁺
      </text>
    </svg>
  );
}

function PrecisionMicroQuizCard({
  unitId,
  questions,
  titleAr,
  subtitleAr,
}: {
  unitId: 'u3' | 'u5';
  questions: PrecisionMicroQuestion[];
  titleAr: string;
  subtitleAr: string;
}) {
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const q = questions[idx];
  const picked = answers[q.id];
  const isAnswered = picked !== undefined;
  const isRight = picked === q.correctIndex;
  const score = questions.filter((item) => answers[item.id] === item.correctIndex).length;

  return (
    <section
      data-testid={`precision-micro-quiz-${unitId}`}
      data-night-owl-card="true"
      aria-label={titleAr}
      className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-stone-100 pb-3 dark:border-slate-800">
        <div>
          <p className="text-[11px] font-extrabold text-teal-700 dark:text-teal-400">
            {subtitleAr}
          </p>
          <h3 className="mt-0.5 text-sm font-extrabold text-stone-950 sm:text-base dark:text-white">
            {titleAr}
          </h3>
        </div>
        <span
          data-testid={`precision-quiz-score-${unitId}`}
          className="inline-flex items-center gap-1 text-xs font-extrabold text-stone-600 tabular-nums dark:text-slate-300"
        >
          <Activity className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
          <span>
            {score}/{questions.length} صحيح · سؤال {idx + 1}/{questions.length}
          </span>
        </span>
      </div>

      <div className="mt-3 space-y-3">
        <div className="space-y-1">
          <p className="text-xs font-extrabold text-teal-800 dark:text-teal-300">{q.titleAr}</p>
          <p className="text-xs font-extrabold leading-relaxed text-stone-950 sm:text-sm dark:text-white">
            {q.promptAr}
          </p>
        </div>

        <div className="flex flex-col items-center justify-center">
          <ZoomableVisualFrame
            labelAr={q.titleAr}
            testId="unit-painpoint-zoom"
            className="w-full"
          >
            <PrecisionMicroQuizVisual kind={q.visualKind} />
          </ZoomableVisualFrame>
        </div>

        <div className="space-y-2.5">
          <div className="space-y-1.5">
            {q.optionsAr.map((opt, optIdx) => {
              const selected = picked === optIdx;
              const showRight = isAnswered && optIdx === q.correctIndex;
              const showWrong = selected && optIdx !== q.correctIndex;
              return (
                <button
                  key={optIdx}
                  type="button"
                  data-testid={`precision-${q.id}-opt-${optIdx}`}
                  onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                  className={`block w-full cursor-pointer rounded-xl border px-3 py-2 text-right text-xs font-semibold leading-relaxed transition-colors ${
                    showRight
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-950 dark:border-emerald-400 dark:bg-emerald-950/40 dark:text-emerald-100'
                      : showWrong
                        ? 'border-rose-500 bg-rose-50 text-rose-950 dark:border-rose-400 dark:bg-rose-950/40 dark:text-rose-100'
                        : 'border-stone-200 bg-stone-50/70 text-stone-800 hover:border-teal-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>

          {isAnswered && (
            <div
              data-testid={`precision-feedback-${unitId}`}
              className={`flex items-start gap-2 rounded-xl border p-2.5 text-xs font-semibold leading-relaxed ${
                isRight
                  ? 'border-emerald-200 bg-emerald-50/80 text-emerald-950 dark:border-emerald-500/35 dark:bg-emerald-950/30 dark:text-emerald-100'
                  : 'border-amber-300 bg-amber-50/80 text-amber-950 dark:border-amber-500/35 dark:bg-amber-950/30 dark:text-amber-100'
              }`}
            >
              {isRight ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              ) : (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden="true" />
              )}
              <span>{q.barèmeKeyAr}</span>
            </div>
          )}

          <div className="flex items-center justify-between pt-1">
            <div className="flex items-center gap-1">
              {questions.map((item, i) => (
                <button
                  key={item.id}
                  type="button"
                  aria-label={`السؤال ${i + 1}`}
                  onClick={() => setIdx(i)}
                  className={`h-7 w-7 cursor-pointer rounded-lg border text-xs font-extrabold tabular-nums transition-colors ${
                    i === idx
                      ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                      : answers[item.id] === item.correctIndex
                        ? 'border-emerald-400 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
                        : 'border-stone-200 bg-white text-stone-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                  }`}
                >
                  {i + 1}
                </button>
              ))}
            </div>

            <button
              type="button"
              data-testid={`precision-next-${unitId}`}
              onClick={() => setIdx((prev) => (prev + 1) % questions.length)}
              className="cursor-pointer text-xs font-extrabold text-teal-700 hover:underline dark:text-teal-400"
            >
              السؤال الموالي ←
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ============================================================================
 * UNIFIED DISPATCHER FOR STEP 3 (3. تدرّب) INSIDE LessonsView
 * ========================================================================== */
function U1FocusedDrillsSwitch() {
  const [mode, setMode] = useState<'dna_calc' | 'inhibitors'>('dna_calc');
  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          data-testid="u1-drill-mode-dna"
          aria-pressed={mode === 'dna_calc'}
          onClick={() => setMode('dna_calc')}
          className={`min-h-[36px] cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-extrabold transition-colors ${
            mode === 'dna_calc'
              ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
              : 'border-stone-200 bg-white text-stone-800 hover:bg-stone-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
          }`}
        >
          1. حاسبة وتدريب قواعد ADN/ARNm
        </button>
        <button
          type="button"
          data-testid="u1-drill-mode-inhibitors"
          aria-pressed={mode === 'inhibitors'}
          onClick={() => setMode('inhibitors')}
          className={`min-h-[36px] cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-extrabold transition-colors ${
            mode === 'inhibitors'
              ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
              : 'border-stone-200 bg-white text-stone-800 hover:bg-stone-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
          }`}
        >
          2. حالات المثبّطات و Anagène
        </button>
      </div>
      {mode === 'dna_calc' ? <DnaChargaffDrillCard /> : <U1InhibitorsAnageneCard />}
    </div>
  );
}

export function UnitPainPointDrillsPanel({
  chapterId,
}: {
  chapterId: ProgramChapterId;
}) {
  const chapterDrill = (() => {
    if (chapterId === 'u1') {
      return <U1FocusedDrillsSwitch />;
    }
    if (chapterId === 'u2') {
      return <AmphotericPhiSimulator />;
    }
    if (chapterId === 'u3') {
      return (
        <PrecisionMicroQuizCard
          unitId="u3"
          questions={U3_ENZYME_KINETIC_QUIZ}
          titleAr="اختبار دقيق: المنحنيات الحركية (Vi، Vmax) والمثبّطات وتأثير pH/الحرارة"
          subtitleAr="نقاط التنقيط الحساسة في الوحدة 3"
        />
      );
    }
    if (chapterId === 'u4') {
      return <ImmunoMicroParcoursPanel />;
    }
    if (chapterId === 'u5') {
      return (
        <PrecisionMicroQuizCard
          unitId="u5"
          questions={U5_ION_FLUX_QUIZ}
          titleAr="اختبار دقيق: تدفّق شوارد Na⁺/K⁺ (كمون الراحة، العمل، والإدماج PPSE/PPSI)"
          subtitleAr="نقاط التنقيط الحساسة في الوحدة 5"
        />
      );
    }
    if (chapterId === 'd2-photo') {
      return <D2EnergyMicroDrillsCard mode="photo" />;
    }
    if (chapterId === 'd2-resp' || chapterId === 'd2-bilan') {
      return <D2EnergyMicroDrillsCard mode="resp" />;
    }
    if (
      chapterId === 'd3-plates' ||
      chapterId === 'd3-earth' ||
      chapterId === 'd3-struct'
    ) {
      return <D3GeologyMicroDrillsCard />;
    }
    return null;
  })();

  return (
    <div className="space-y-3">
      <ExpressRescueCard chapterId={chapterId} />
      <BacIdeasAndKeywordsCard chapterId={chapterId} />
      {chapterDrill}
    </div>
  );
}
