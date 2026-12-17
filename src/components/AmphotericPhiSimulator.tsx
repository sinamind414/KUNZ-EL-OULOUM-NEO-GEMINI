// src/components/AmphotericPhiSimulator.tsx
// P0-2: U2 Express Interactive Amphoteric Behavior (pHi vs pH -> Net Charge -> Electrophoresis) Simulator & 60s Drill
// Follows 6_education_simulations.md: 2-zone interactive stage + labeled slider + dual-coded state feedback.

import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Play, RotateCcw, Timer, XCircle, Zap } from 'lucide-react';
import {
  AMPHOTERIC_AMINO_ACIDS,
  PHI_60S_CHALLENGES,
  computeAmphotericState,
  type AmphotericAminoAcid,
  type ElectrophoresisDirection,
} from '../lib/bacPainPointDrills';

/**
 * VAGUE 2b — affiche la valeur EXACTE du pH.
 * Les pHi réels (Glu 3.22 · Ala 6.00 · Lys 9.74 · Arg 10.76) ne doivent jamais
 * être arrondis à une décimale : le bouton « pH = pHi » injecte la valeur exacte
 * (`selectedAa.pHi`) et l'affichage doit refléter exactement cet état.
 */
function formatPhValue(value: number): string {
  if (!Number.isFinite(value)) return '—';
  // PATCH beta-rc2 Lot 6 : comparaison à 1 décimale réelle (et non *100/10).
  const oneDecimal = Math.round(value * 10) / 10;
  return Math.abs(value - oneDecimal) < 1e-9 ? value.toFixed(1) : value.toFixed(2);
}

export function AmphotericPhiSimulator() {
  const [mode, setMode] = useState<'explore' | 'drill60'>('explore');

  // Explore Sandbox state
  const [selectedAaId, setSelectedAaId] = useState<AmphotericAminoAcid['id']>('glu');
  const [bufferPh, setBufferPh] = useState<number>(6.0);

  // 60-Second Rapid Drill state
  const [drillRunning, setDrillRunning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [challengeIdx, setChallengeIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [lastFeedback, setLastFeedback] = useState<{ ok: boolean; textAr: string } | null>(null);

  const selectedAa = useMemo(
    () =>
      AMPHOTERIC_AMINO_ACIDS.find((a) => a.id === selectedAaId) ??
      AMPHOTERIC_AMINO_ACIDS[0],
    [selectedAaId],
  );

  const sim = useMemo(
    () => computeAmphotericState(bufferPh, selectedAa.pHi, selectedAa),
    [bufferPh, selectedAa],
  );

  // Timer tick for 60s challenge
  useEffect(() => {
    if (!drillRunning || mode !== 'drill60') return;
    if (secondsLeft <= 0) {
      setDrillRunning(false);
      return;
    }
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setDrillRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [drillRunning, mode, secondsLeft]);

  const currentChallenge = PHI_60S_CHALLENGES[challengeIdx % PHI_60S_CHALLENGES.length];
  const challengeAa =
    AMPHOTERIC_AMINO_ACIDS.find((a) => a.id === currentChallenge.aminoAcidId) ??
    AMPHOTERIC_AMINO_ACIDS[0];
  const challengeExpected = useMemo(
    () => computeAmphotericState(currentChallenge.bufferPh, challengeAa.pHi, challengeAa),
    [currentChallenge.bufferPh, challengeAa],
  );

  const startDrill60 = () => {
    setMode('drill60');
    setSecondsLeft(60);
    setScore(0);
    setAttempts(0);
    setChallengeIdx(0);
    setLastFeedback(null);
    setDrillRunning(true);
  };

  const answerChallenge = (pickedDir: ElectrophoresisDirection) => {
    if (!drillRunning) return;
    const ok = pickedDir === challengeExpected.direction;
    setAttempts((a) => a + 1);
    if (ok) setScore((s) => s + 1);
    setLastFeedback({
      ok,
      textAr: ok
        ? `صحيح! ${challengeAa.code} (pHi=${challengeAa.pHi}) عند pH=${currentChallenge.bufferPh} → ${challengeExpected.chargeLabelAr} ← ${challengeExpected.electrodeTargetAr}.`
        : `خطأ! ${challengeExpected.bacJustificationAr}`,
    });
    setChallengeIdx((i) => i + 1);
  };

  // Compute SVG spot X position on electrophoresis strip [70 .. 530], center = 300
  // Left = Anode (+) [x=70], Center = Origin [x=300], Right = Cathode (-) [x=530]
  const spotX = 300 + (sim.migrationPercent / 100) * 205;

  const chargeTone =
    sim.netChargeSign > 0
      ? {
          badge: 'bg-sky-50 text-sky-900 border-sky-300 dark:bg-sky-950/50 dark:text-sky-200 dark:border-sky-500/40',
          fill: '#0284C7',
          symbol: '+',
        }
      : sim.netChargeSign < 0
        ? {
            badge: 'bg-rose-50 text-rose-900 border-rose-300 dark:bg-rose-950/50 dark:text-rose-200 dark:border-rose-500/40',
            fill: '#DC2626',
            symbol: '−',
          }
        : {
            badge: 'bg-emerald-50 text-emerald-900 border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-200 dark:border-emerald-500/40',
            fill: '#059669',
            symbol: '0',
          };

  return (
    <section
      data-testid="amphoteric-phi-simulator"
      data-night-owl-card="true"
      aria-label="محاكي السلوك الأمفوتيري والهجرة الكهربائية"
      className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
    >
      {/* Header + Clean Mode Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-3 dark:border-slate-800">
        <div className="min-w-0">
          <p className="text-[11px] font-extrabold text-teal-700 dark:text-teal-400">
            مخبر الوحدة 2 التفاعلي · أكثر نقطة إشكالية في الباك
          </p>
          <h3 className="mt-0.5 text-sm font-extrabold text-stone-950 sm:text-base dark:text-white">
            محاكي السلوك الأمفوتيري (pH مقابل pHi ← الهجرة الكهربائية)
          </h3>
        </div>

        <div className="inline-flex rounded-xl border border-stone-200 bg-stone-100 p-1 dark:border-slate-700 dark:bg-slate-800">
          <button
            type="button"
            data-testid="phi-mode-explore"
            aria-pressed={mode === 'explore'}
            onClick={() => {
              setMode('explore');
              setDrillRunning(false);
            }}
            className={`min-h-[34px] cursor-pointer whitespace-nowrap rounded-lg px-3 py-1 text-xs font-extrabold transition-colors ${
              mode === 'explore'
                ? 'bg-white text-stone-950 shadow-2xs dark:bg-slate-950 dark:text-white'
                : 'text-stone-600 hover:text-stone-900 dark:text-slate-300'
            }`}
          >
            استكشف بالمحاكي
          </button>
          <button
            type="button"
            data-testid="phi-mode-drill60"
            aria-pressed={mode === 'drill60'}
            onClick={startDrill60}
            className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg px-3 py-1 text-xs font-extrabold transition-colors ${
              mode === 'drill60'
                ? 'bg-teal-700 text-white shadow-2xs dark:bg-teal-500 dark:text-slate-950'
                : 'text-stone-600 hover:text-stone-900 dark:text-slate-300'
            }`}
          >
            <Zap className="h-3.5 w-3.5" aria-hidden="true" />
            <span>تحدّي 60 ثانية</span>
          </button>
        </div>
      </div>

      {mode === 'explore' ? (
        <div className="mt-3.5 grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left / Top Zone (Interactive Electrophoresis Stage — 7 cols) */}
          <div className="space-y-3 lg:col-span-7">
            <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/70">
              <div
                dir="ltr"
                className="mb-2 flex items-center justify-between text-[11px] font-extrabold tabular-nums"
              >
                <span className="text-rose-700 dark:text-rose-400">المصعد الموجب (+)</span>
                <span className="text-stone-600 dark:text-slate-300">
                  خط الانطلاق (0) · pH = {formatPhValue(sim.pH)}
                </span>
                <span className="text-sky-700 dark:text-sky-400">المهبط السالب (−)</span>
              </div>

              <svg
                viewBox="0 0 600 130"
                role="img"
                aria-label={`شريط الهجرة الكهربائية لحمض ${selectedAa.nameAr}: ${sim.electrodeTargetAr}`}
                className="h-auto w-full"
              >
                {/* Electrophoresis paper strip */}
                <rect
                  x="48"
                  y="34"
                  width="504"
                  height="62"
                  rx="10"
                  className="fill-white stroke-stone-300 dark:fill-slate-900 dark:stroke-slate-700"
                  strokeWidth="1.5"
                />

                {/* Left Electrode: Anode (+) */}
                <rect x="16" y="34" width="32" height="62" rx="6" fill="#DC2626" opacity="0.14" />
                <text x="32" y="72" textAnchor="middle" fontSize="22" fontWeight="800" fill="#DC2626">
                  +
                </text>

                {/* Right Electrode: Cathode (-) */}
                <rect x="552" y="34" width="32" height="62" rx="6" fill="#0284C7" opacity="0.14" />
                <text x="568" y="72" textAnchor="middle" fontSize="24" fontWeight="800" fill="#0284C7">
                  −
                </text>

                {/* Center Origin Dashed Line */}
                <line
                  x1="300"
                  y1="26"
                  x2="300"
                  y2="104"
                  strokeDasharray="4 4"
                  className="stroke-stone-400 dark:stroke-slate-600"
                  strokeWidth="1.5"
                />
                <text
                  x="300"
                  y="120"
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="700"
                  className="fill-stone-500 dark:fill-slate-400"
                >
                  نقطة الوضع (0)
                </text>

                {/* Migration Direction Arrow */}
                {Math.abs(spotX - 300) > 16 && (
                  <line
                    x1="300"
                    y1="65"
                    x2={spotX + (spotX > 300 ? -24 : 24)}
                    y2="65"
                    stroke={chargeTone.fill}
                    strokeWidth="2.5"
                    strokeDasharray="5 3"
                  />
                )}

                {/* Animated Amino Acid Spot */}
                <g
                  style={{
                    transform: `translateX(${spotX - 300}px)`,
                    transition: 'transform 180ms cubic-bezier(0.16, 1, 0.3, 1)',
                  }}
                >
                  <circle cx="300" cy="65" r="22" fill={chargeTone.fill} opacity="0.18" />
                  <circle cx="300" cy="65" r="16" fill={chargeTone.fill} />
                  <text
                    x="300"
                    y="62"
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="800"
                    fill="#FFFFFF"
                  >
                    {selectedAa.code}
                  </text>
                  <text
                    x="300"
                    y="75"
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="800"
                    fill="#FFFFFF"
                  >
                    ({chargeTone.symbol})
                  </text>
                </g>
              </svg>
            </div>

            {/* Live Ionic State + Official BAC Justification */}
            <div
              data-testid="phi-live-readout"
              className={`rounded-xl border p-3 ${chargeTone.badge}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
                <span>{sim.chargeLabelAr} · {sim.behaviorAr}</span>
                <span dir="ltr" className="font-mono text-xs tabular-nums">
                  {sim.ionicFormula}
                </span>
              </div>
              <p className="mt-1.5 text-xs font-semibold leading-relaxed">
                {sim.bacJustificationAr}
              </p>
            </div>
          </div>

          {/* Right / Bottom Zone (Controls — 5 cols) */}
          <div className="space-y-3 lg:col-span-5">
            {/* Amino Acid Picker */}
            <div className="space-y-1.5">
              <span className="block text-xs font-extrabold text-stone-700 dark:text-slate-300">
                1. اختر الحمض الأميني (لاحظ قيمة pHi):
              </span>
              <div className="grid grid-cols-1 gap-1.5">
                {AMPHOTERIC_AMINO_ACIDS.map((aa) => {
                  const active = aa.id === selectedAaId;
                  return (
                    <button
                      key={aa.id}
                      type="button"
                      data-testid={`phi-aa-${aa.id}`}
                      aria-pressed={active}
                      onClick={() => setSelectedAaId(aa.id)}
                      className={`flex min-h-[38px] cursor-pointer items-center justify-between rounded-xl border px-3 py-1.5 text-right text-xs font-extrabold transition-colors ${
                        active
                          ? 'border-teal-700 bg-teal-50 text-teal-950 dark:border-teal-400 dark:bg-teal-950/40 dark:text-teal-100'
                          : 'border-stone-200 bg-white text-stone-800 hover:bg-stone-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                      }`}
                    >
                      <span>
                        {aa.nameAr} ({aa.code}) · {aa.categoryAr}
                      </span>
                      <span dir="ltr" className="font-mono tabular-nums text-teal-800 dark:text-teal-300">
                        pHi = {aa.pHi.toFixed(2)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Labeled pH Buffer Slider + Classic BAC Presets */}
            <div className="space-y-2 rounded-xl border border-stone-200 bg-stone-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/50">
              <div className="flex items-center justify-between text-xs font-extrabold">
                <label htmlFor="phi-buffer-slider" className="text-stone-800 dark:text-slate-200">
                  2. اضبط pH الوسط (المحلول المنظّم):
                </label>
                <span
                  data-testid="phi-slider-value"
                  dir="ltr"
                  className="font-mono text-sm text-teal-700 tabular-nums dark:text-teal-300"
                >
                  pH = {formatPhValue(bufferPh)}
                </span>
              </div>

              <input
                id="phi-buffer-slider"
                data-testid="phi-buffer-slider"
                type="range"
                min={1}
                max={13}
                step={0.01}
                value={bufferPh}
                onChange={(e) => setBufferPh(parseFloat(e.target.value))}
                className="w-full accent-teal-700 dark:accent-teal-400"
              />

              <div className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5">
                {[
                  { label: 'pH = 2 (حامضي)', val: 2.0 },
                  { label: 'pH = 6 (حمضي قليلاً عند 25°م)', val: 6.0 },
                  { label: `pH = pHi (${selectedAa.pHi})`, val: selectedAa.pHi },
                  { label: 'pH = 12 (قاعدي)', val: 12.0 },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setBufferPh(preset.val)}
                    className="cursor-pointer rounded-lg border border-stone-200 bg-white px-2 py-1 text-[11px] font-bold text-stone-700 hover:border-teal-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <p className="pt-1 text-[11px] font-semibold leading-relaxed text-stone-500 dark:text-slate-400">
                تنبيه: pH = 6 ليس وسطاً متعادلاً عند 25°م (التعادل عند pH = 7)، بل هو حمضي قليلاً. وهو يساوي pHi الألانين فقط؛ لذلك يبقى الألانين في المنتصف، بينما Glu سالب الشحنة وLys موجب الشحنة في نفس الوسط.
              </p>
            </div>
          </div>
        </div>
      ) : (
        /* ==================== 60-SECOND RAPID CHALLENGE ==================== */
        <div data-testid="phi-drill60-panel" className="mt-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-xs font-extrabold dark:border-slate-800 dark:bg-slate-950/60">
            <span className="inline-flex items-center gap-1.5 text-teal-800 tabular-nums dark:text-teal-300">
              <Timer className="h-4 w-4" aria-hidden="true" />
              <span>الوقت المتبقي: {secondsLeft} ثانية</span>
            </span>
            <span data-testid="phi-drill60-score" className="text-stone-800 tabular-nums dark:text-slate-100">
              النتيجة: {score} / {attempts}
            </span>
          </div>

          {drillRunning ? (
            <div className="space-y-3 rounded-xl border border-teal-700/25 bg-teal-50/40 p-4 dark:border-teal-500/30 dark:bg-teal-950/25">
              <p className="text-xs font-bold text-stone-600 dark:text-slate-300">
                أين يهاجر هذا الحمض الأميني في الهجرة الكهربائية؟
              </p>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h4 className="text-base font-extrabold text-stone-950 sm:text-lg dark:text-white">
                  {challengeAa.nameAr} ({challengeAa.code})
                </h4>
                <div dir="ltr" className="flex items-center gap-3 font-mono text-sm font-extrabold tabular-nums">
                  <span className="text-teal-800 dark:text-teal-300">pHi = {challengeAa.pHi}</span>
                  <span className="text-stone-400">|</span>
                  <span className="text-amber-800 dark:text-amber-300">pH = {formatPhValue(currentChallenge.bufferPh)}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <button
                  type="button"
                  data-testid="phi-answer-anode_pos"
                  onClick={() => answerChallenge('anode_pos')}
                  className="min-h-[48px] cursor-pointer rounded-xl border border-rose-300 bg-white px-3 py-2 text-xs font-extrabold text-rose-900 transition-colors hover:bg-rose-50 dark:border-rose-500/40 dark:bg-slate-900 dark:text-rose-200"
                >
                  المصعد الموجب (+) · شحنته (−)
                </button>
                <button
                  type="button"
                  data-testid="phi-answer-center_zero"
                  onClick={() => answerChallenge('center_zero')}
                  className="min-h-[48px] cursor-pointer rounded-xl border border-emerald-300 bg-white px-3 py-2 text-xs font-extrabold text-emerald-900 transition-colors hover:bg-emerald-50 dark:border-emerald-500/40 dark:bg-slate-900 dark:text-emerald-200"
                >
                  يبقى في المنتصف · شحنته (0)
                </button>
                <button
                  type="button"
                  data-testid="phi-answer-cathode_neg"
                  onClick={() => answerChallenge('cathode_neg')}
                  className="min-h-[48px] cursor-pointer rounded-xl border border-sky-300 bg-white px-3 py-2 text-xs font-extrabold text-sky-900 transition-colors hover:bg-sky-50 dark:border-sky-500/40 dark:bg-slate-900 dark:text-sky-200"
                >
                  المهبط السالب (−) · شحنته (+)
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5 rounded-xl border border-stone-200 bg-stone-50 p-4 text-center dark:border-slate-800 dark:bg-slate-950/60">
              <p className="text-sm font-extrabold text-stone-950 dark:text-white">
                انتهى تحدّي 60 ثانية — أجبت صحيحاً على {score} من {attempts}!
              </p>
              <button
                type="button"
                onClick={startDrill60}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-extrabold text-white hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950"
              >
                <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                <span>أعد تحدّي 60 ثانية</span>
              </button>
            </div>
          )}

          {lastFeedback && (
            <div
              data-testid="phi-drill60-feedback"
              className={`flex items-start gap-2 rounded-xl border p-3 text-xs font-semibold leading-relaxed ${
                lastFeedback.ok
                  ? 'border-emerald-200 bg-emerald-50/80 text-emerald-950 dark:border-emerald-500/35 dark:bg-emerald-950/30 dark:text-emerald-100'
                  : 'border-rose-200 bg-rose-50/80 text-rose-950 dark:border-rose-500/35 dark:bg-rose-950/30 dark:text-rose-100'
              }`}
            >
              {lastFeedback.ok ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              ) : (
                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" aria-hidden="true" />
              )}
              <span>{lastFeedback.textAr}</span>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={startDrill60}
              className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-lg border border-stone-200 bg-white px-3 py-1 text-xs font-bold text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>تصفير المؤقّت</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
