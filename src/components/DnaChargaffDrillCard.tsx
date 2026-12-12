// src/components/DnaChargaffDrillCard.tsx
// P0 Improvement #1: Interactive DNA/ARNm & Nitrogenous Bases Calculator (Chargaff Rules) + 60s Calculation Drills.
// Directly resolves the #1 calculation pain point in Algerian 2AS->3AS biology (A=T, C=G, H = 2A+3C, ARNm -> amino acids).

import { useMemo, useState } from 'react';
import {
  Calculator,
  CheckCircle2,
  Dna,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  DNA_CALC_CHALLENGES,
  computeDnaChargaffMetrics,
  type DnaChargaffOptions,
} from '../lib/bac4ChannelsDrills';

export function DnaChargaffDrillCard() {
  const [totalBases, setTotalBases] = useState<number>(2000);
  const [adeninePct, setAdeninePct] = useState<number>(20);
  const [challengeIdx, setChallengeIdx] = useState<number>(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  /**
   * Contrat coding/STOP : sans contrat explicite, le calculateur ne doit pas
   * inventer un nombre d'acides aminés (le graphe ADN seul ne le permet pas).
   */
  const [contract, setContract] = useState<DnaChargaffOptions>(
    DNA_CALC_CHALLENGES[0].calcOptions ?? {},
  );

  const metrics = useMemo(
    () => computeDnaChargaffMetrics({ totalBases, adeninePct }, contract),
    [totalBases, adeninePct, contract],
  );

  const challenge = DNA_CALC_CHALLENGES[challengeIdx];
  const picked = answers[challenge.id];
  const isAnswered = picked !== undefined;
  const isRight = picked === challenge.correctIndex;
  const solvedCount = DNA_CALC_CHALLENGES.filter(
    (c) => answers[c.id] === c.correctIndex,
  ).length;

  return (
    <section
      data-testid="dna-chargaff-drill-card"
      data-night-owl-card="true"
      aria-label="حاسبة وتدريب قواعد ADN و ARNm"
      className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-stone-100 pb-3 dark:border-slate-800">
        <div>
          <p className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-teal-700 dark:text-teal-400">
            <Dna className="h-3.5 w-3.5" aria-hidden="true" />
            <span>تمرين حسابي سريع (60 ثانية) · قواعد شارغاف والترجمة</span>
          </p>
          <h3 className="mt-0.5 text-sm font-extrabold text-stone-950 sm:text-base dark:text-white">
            حاسبة القواعد الآزوتية (ADN / ARNm) والروابط الهيدروجينية
          </h3>
        </div>
        <span
          data-testid="dna-drill-score"
          className="text-xs font-extrabold text-stone-600 tabular-nums dark:text-slate-300"
        >
          تحديات محلولة:{' '}
          <span dir="ltr">
            {solvedCount}/{DNA_CALC_CHALLENGES.length}
          </span>
        </span>
      </div>

      {/* 2-Column Layout: Live Interactive Calculator (Right) + 60s BAC Calculation Challenges (Left) */}
      <div className="mt-3.5 grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Interactive Chargaff & Translation Calculator */}
        <div className="space-y-3 rounded-xl border border-stone-200 bg-stone-50/70 p-3.5 lg:col-span-6 dark:border-slate-800 dark:bg-slate-950/60">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-stone-900 dark:text-white">
              <Calculator className="h-4 w-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
              <span>محاكي حساب ADN ← ARNm ← بروتين</span>
            </span>
            <button
              type="button"
              onClick={() => {
                setTotalBases(2000);
                setAdeninePct(20);
              }}
              className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-bold text-stone-500 hover:text-teal-700 dark:text-slate-400 dark:hover:text-teal-300"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>إعادة ضبط</span>
            </button>
          </div>

          {/* Controls */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="dna-total-bases-input"
                className="flex items-center justify-between text-xs font-bold text-stone-700 dark:text-slate-300"
              >
                <span>مجموع قواعد ADN (سلسلتين)</span>
                <span
                  dir="ltr"
                  data-testid="dna-total-bases-display"
                  className="font-extrabold tabular-nums text-teal-800 dark:text-teal-300"
                >
                  {metrics.totalBases} nt
                </span>
              </label>
              <input
                id="dna-total-bases-input"
                data-testid="dna-total-bases-input"
                type="number"
                min={12}
                max={12000}
                step={6}
                value={totalBases}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (Number.isFinite(val)) setTotalBases(val);
                }}
                className="mt-1.5 w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm font-extrabold tabular-nums text-stone-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="dna-adenine-slider"
                className="flex items-center justify-between text-xs font-bold text-stone-700 dark:text-slate-300"
              >
                <span>نسبة الأدنين (A%)</span>
                <span
                  dir="ltr"
                  data-testid="dna-adenine-pct-display"
                  className="font-extrabold tabular-nums text-teal-800 dark:text-teal-300"
                >
                  {adeninePct}%
                </span>
              </label>
              <input
                id="dna-adenine-slider"
                data-testid="dna-adenine-slider"
                type="range"
                min={5}
                max={45}
                step={1}
                value={adeninePct}
                onChange={(e) => setAdeninePct(Number(e.target.value))}
                className="mt-2.5 w-full accent-teal-700 dark:accent-teal-400"
              />
              <div className="flex justify-between text-[10px] font-bold text-stone-400 tabular-nums">
                <span dir="ltr">5%</span>
                <span dir="ltr">25%</span>
                <span dir="ltr">45%</span>
              </div>
            </div>
          </div>

          {/* Live Computed Base Pairs Grid */}
          {metrics.valid ? (
            <div className="space-y-2.5">
              <div className="grid grid-cols-4 gap-1.5 text-center">
                {[
                  { code: 'A', pct: metrics.adeninePct, count: metrics.countA, cls: 'border-teal-200 bg-teal-50/70 text-teal-950 dark:border-teal-500/35 dark:bg-teal-950/30 dark:text-teal-100' },
                  { code: 'T', pct: metrics.thyminePct, count: metrics.countT, cls: 'border-teal-200 bg-teal-50/70 text-teal-950 dark:border-teal-500/35 dark:bg-teal-950/30 dark:text-teal-100' },
                  { code: 'C', pct: metrics.cytosinePct, count: metrics.countC, cls: 'border-amber-200 bg-amber-50/70 text-amber-950 dark:border-amber-500/35 dark:bg-amber-950/30 dark:text-amber-100' },
                  { code: 'G', pct: metrics.guaninePct, count: metrics.countG, cls: 'border-amber-200 bg-amber-50/70 text-amber-950 dark:border-amber-500/35 dark:bg-amber-950/30 dark:text-amber-100' },
                ].map((b) => (
                  <div
                    key={b.code}
                    data-testid={`dna-base-${b.code}`}
                    className={`rounded-lg border p-2 ${b.cls}`}
                  >
                    <span className="block text-xs font-black">{b.code}</span>
                    <span dir="ltr" className="block text-sm font-black tabular-nums">
                      {b.count}
                    </span>
                    <span dir="ltr" className="block text-[10px] font-bold opacity-80 tabular-nums">
                      {b.pct}%
                    </span>
                  </div>
                ))}
              </div>

              {/* Key Derived BAC Metrics */}
              <div className="grid grid-cols-3 gap-1.5 text-right">
                <div className="rounded-lg border border-stone-200 bg-white p-2 dark:border-slate-700 dark:bg-slate-900">
                  <span className="block text-[10px] font-bold text-stone-500 dark:text-slate-400">
                    روابط H (2A+3C)
                  </span>
                  <span
                    dir="ltr"
                    data-testid="dna-hbonds-out"
                    className="mt-0.5 block text-sm font-black tabular-nums text-stone-950 dark:text-white"
                  >
                    {metrics.hydrogenBonds}
                  </span>
                </div>
                <div className="rounded-lg border border-stone-200 bg-white p-2 dark:border-slate-700 dark:bg-slate-900">
                  <span className="block text-[10px] font-bold text-stone-500 dark:text-slate-400">
                    طول ARNm
                  </span>
                  <span
                    dir="ltr"
                    data-testid="dna-arnm-out"
                    className="mt-0.5 block text-sm font-black tabular-nums text-stone-950 dark:text-white"
                  >
                    {metrics.arnmLength} nt
                  </span>
                </div>
                <div className="rounded-lg border border-stone-200 bg-white p-2 dark:border-slate-700 dark:bg-slate-900">
                  <span className="block text-[10px] font-bold text-stone-500 dark:text-slate-400">
                    الأحماض الأمينية
                  </span>
                  <span
                    dir="ltr"
                    data-testid="dna-aa-out"
                    className="mt-0.5 block text-sm font-black tabular-nums text-emerald-700 dark:text-emerald-400"
                  >
                    {metrics.aminoAcidsCount === null ? '—' : `${metrics.aminoAcidsCount} AA`}
                  </span>
                  {metrics.aminoAcidsCount === null && (
                    <span className="mt-0.5 block text-[10px] font-semibold leading-snug text-amber-700 dark:text-amber-300">
                      يتطلب عقداً صريحاً: تسلسل مشفّر + رامزة توقف
                    </span>
                  )}
                </div>
              </div>

              <p className="text-[11px] font-semibold leading-relaxed text-stone-600 dark:text-slate-400">
                القواعد الثابتة:{' '}
                <span dir="ltr" className="font-mono font-extrabold text-stone-800 dark:text-slate-200">
                  A=T · C=G · A+C=50% · H=2A+3C
                </span>
                <span className="mt-0.5 block">
                  {metrics.aminoAcidsCount === null
                    ? 'عدد الأحماض الأمينية لا يُحسب إلا عند تسلسل مشفّر يُذكر وجود رامزة توقف فيه (أو عدمه).'
                    : `عدد الأحماض الأمينية = عدد الرامزات ${metrics.totalCodons} ${contract.includesStopCodon === true ? '− 1 (رامزة التوقف)' : '(بلا رامزة توقف)'} = ${metrics.aminoAcidsCount}`}
                </span>
              </p>
            </div>
          ) : (
            <p className="rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs font-bold text-rose-800 dark:border-rose-500/35 dark:bg-rose-950/30 dark:text-rose-200">
              أدخل عدداً صحيحاً من القواعد (12 فأكثر) ونسبة أدنين بين 5% و45%.
            </p>
          )}
        </div>

        {/* 60-Second Calculation Challenge */}
        <div className="flex flex-col justify-between space-y-2.5 lg:col-span-6">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-teal-800 dark:text-teal-300">
                تحدّي {challengeIdx + 1}/{DNA_CALC_CHALLENGES.length}: {challenge.titleAr}
              </span>
              <button
                type="button"
                data-testid="dna-load-preset-btn"
                onClick={() => {
                  setTotalBases(challenge.presetCalc.totalBases);
                  setAdeninePct(challenge.presetCalc.adeninePct);
                  setContract(challenge.calcOptions ?? {});
                }}
                className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-extrabold text-teal-700 hover:underline dark:text-teal-400"
              >
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                <span>تحقّق في الحاسبة</span>
              </button>
            </div>

            <p className="rounded-xl border border-stone-200 bg-stone-50/70 p-3 text-xs font-bold leading-relaxed text-stone-950 sm:text-sm dark:border-slate-800 dark:bg-slate-950/60 dark:text-white">
              {challenge.promptAr}
            </p>

            <div className="space-y-1.5">
              {challenge.optionsAr.map((opt, idx) => {
                const selected = picked === idx;
                const showRight = isAnswered && idx === challenge.correctIndex;
                const showWrong = selected && idx !== challenge.correctIndex;
                return (
                  <button
                    key={idx}
                    type="button"
                    data-testid={`dna-challenge-opt-${idx}`}
                    onClick={() =>
                      setAnswers((prev) => ({ ...prev, [challenge.id]: idx }))
                    }
                    className={`block w-full cursor-pointer rounded-xl border px-3 py-2 text-right text-xs font-bold leading-relaxed transition-colors ${
                      showRight
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-950 dark:border-emerald-400 dark:bg-emerald-950/40 dark:text-emerald-100'
                        : showWrong
                          ? 'border-rose-500 bg-rose-50 text-rose-950 dark:border-rose-400 dark:bg-rose-950/40 dark:text-rose-100'
                          : 'border-stone-200 bg-white text-stone-800 hover:border-teal-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>

            {isAnswered && (
              <div
                data-testid="dna-challenge-feedback"
                className={`flex items-start gap-2 rounded-xl border p-2.5 text-xs leading-relaxed ${
                  isRight
                    ? 'border-emerald-200 bg-emerald-50/80 text-emerald-950 dark:border-emerald-500/35 dark:bg-emerald-950/30 dark:text-emerald-100'
                    : 'border-amber-300 bg-amber-50/80 text-amber-950 dark:border-amber-500/35 dark:bg-amber-950/30 dark:text-amber-100'
                }`}
              >
                {isRight ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                ) : (
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" aria-hidden="true" />
                )}
                <p className="font-semibold">{challenge.formulaStepsAr}</p>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between pt-1">
            <div className="flex items-center gap-1">
              {DNA_CALC_CHALLENGES.map((c, i) => (
                <button
                  key={c.id}
                  type="button"
                  aria-label={`التحدي ${i + 1}`}
                  onClick={() => {
                    setChallengeIdx(i);
                    setContract(DNA_CALC_CHALLENGES[i].calcOptions ?? {});
                  }}
                  className={`h-7 w-7 cursor-pointer rounded-lg border text-xs font-extrabold tabular-nums transition-colors ${
                    i === challengeIdx
                      ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                      : answers[c.id] === c.correctIndex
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
              data-testid="dna-next-challenge-btn"
              onClick={() => {
                setChallengeIdx((prev) => (prev + 1) % DNA_CALC_CHALLENGES.length);
                setContract(
                  DNA_CALC_CHALLENGES[(challengeIdx + 1) % DNA_CALC_CHALLENGES.length].calcOptions ?? {},
                );
              }}
              className="cursor-pointer text-xs font-extrabold text-teal-700 hover:underline dark:text-teal-400"
            >
              التحدّي الموالي ←
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
