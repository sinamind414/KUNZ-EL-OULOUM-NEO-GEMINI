// src/components/ExperimentalTechniquesLabPanel.tsx
// Interactive BAC SVT Algeria Experimental Techniques Lab ("مختبر التقنيات التجريبية"):
// 1. 4 Hands-On Scientific Simulators (Electrophoresis & pHi, Autoradiography U*/Leu*,
//    Ouchterlony Immunodiffusion, Patch-Clamp & Oscilloscope) with instant ONEC phrasing.
// 2. "اصطد التقنية المناسبة" Interactive Protocol Matcher Mini-Challenge.
// 3. Quick Searchable Reference for all 14 official BAC lab techniques.

import { useMemo, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  FlaskConical,
  Microscope,
  Radio,
  RotateCcw,
  Search,
  ShieldCheck,
  Target,
  XCircle,
} from 'lucide-react';
import {
  LAB_AMINO_ACIDS,
  TECHNIQUE_MATCH_CHALLENGES,
  computeAutoradiographyState,
  computeElectrophoresisState,
  computeNeuroSignalState,
  computeOuchterlonyState,
  evaluateTechniqueMatch,
  type AminoAcidSampleId,
  type AutoradiographyConditionId,
  type ExperimentalLabSimId,
  type NeuroAgentId,
  type OuchterlonySerumId,
  type RadioIsotopeId,
} from '../lib/experimentalLabEngine';
import { filterLabTechniques } from '../data/booksTreasureEnrichment';
import BoutonMorchid from './BoutonMorchid';
import { ZoomableVisualFrame } from './ScientificZoomLightbox';

type LabViewMode = 'simulators' | 'challenge' | 'catalog';

const SIM_TABS: ReadonlyArray<{
  id: ExperimentalLabSimId;
  labelAr: string;
  unitAr: string;
  icon: typeof FlaskConical;
}> = [
  { id: 'electrophoresis', labelAr: 'الهجرة الكهربائية', unitAr: 'وحدة 2 · بروتين', icon: FlaskConical },
  { id: 'autoradiography', labelAr: 'التصوير الإشعاعي', unitAr: 'وحدة 1 · ARNm', icon: Radio },
  { id: 'ouchterlony', labelAr: 'أوشتيرلوني', unitAr: 'وحدة 4 · مناعة', icon: ShieldCheck },
  { id: 'patch_clamp', labelAr: 'Patch-Clamp', unitAr: 'وحدة 5 · عصبية', icon: Activity },
];

// Deterministic coordinates for silver grains in the autoradiography SVG
const NUCLEUS_GRAIN_COORDS: ReadonlyArray<[number, number]> = [
  [120, 74], [134, 66], [108, 84], [142, 82], [118, 92],
  [130, 88], [112, 68], [138, 74], [124, 62], [128, 96],
];
const CYTOPLASM_GRAIN_COORDS: ReadonlyArray<[number, number]> = [
  [66, 54], [186, 52], [58, 96], [192, 98], [80, 122],
  [172, 120], [50, 74], [202, 74], [92, 42], [164, 42], [126, 128],
];

export function ExperimentalTechniquesLabPanel() {
  const [viewMode, setViewMode] = useState<LabViewMode>('simulators');
  const [activeSim, setActiveSim] = useState<ExperimentalLabSimId>('electrophoresis');

  // Sim 1: Electrophoresis state
  const [bufferPh, setBufferPh] = useState<number>(6.0);
  const [aaSample, setAaSample] = useState<AminoAcidSampleId>('mix');

  // Sim 2: Autoradiography state
  const [isotope, setIsotope] = useState<RadioIsotopeId>('uridine');
  const [autoCondition, setAutoCondition] = useState<AutoradiographyConditionId>('control');
  const [autoMinutes, setAutoMinutes] = useState<number>(5);

  // Sim 3: Ouchterlony state
  const [serumId, setSerumId] = useState<OuchterlonySerumId>('anti_sab');

  // Sim 4: Patch-Clamp / Oscilloscope state
  const [neuroAgent, setNeuroAgent] = useState<NeuroAgentId>('ach_control');

  // Challenge Mode state
  const [challengeIdx, setChallengeIdx] = useState<number>(0);
  const [pickedChallengeOpt, setPickedChallengeOpt] = useState<string | null>(null);
  const [challengeScore, setChallengeScore] = useState<number>(0);
  const [challengeAnsweredCount, setChallengeAnsweredCount] = useState<number>(0);

  // Catalog search state
  const [catalogQuery, setCatalogQuery] = useState<string>('');

  const electroState = useMemo(
    () => computeElectrophoresisState(bufferPh, aaSample),
    [bufferPh, aaSample],
  );
  const autoState = useMemo(
    () => computeAutoradiographyState(isotope, autoCondition, autoMinutes),
    [isotope, autoCondition, autoMinutes],
  );
  const ouchtState = useMemo(() => computeOuchterlonyState(serumId), [serumId]);
  const neuroState = useMemo(() => computeNeuroSignalState(neuroAgent), [neuroAgent]);

  const currentChallenge = TECHNIQUE_MATCH_CHALLENGES[challengeIdx];
  const challengeEval = useMemo(
    () =>
      pickedChallengeOpt && currentChallenge
        ? evaluateTechniqueMatch(currentChallenge.id, pickedChallengeOpt)
        : null,
    [currentChallenge, pickedChallengeOpt],
  );

  const filteredCatalog = useMemo(
    () => filterLabTechniques('all', catalogQuery),
    [catalogQuery],
  );

  const handlePickChallengeOption = (optionId: string) => {
    if (pickedChallengeOpt || !currentChallenge) return;
    setPickedChallengeOpt(optionId);
    const res = evaluateTechniqueMatch(currentChallenge.id, optionId);
    setChallengeAnsweredCount((n) => n + 1);
    if (res?.isCorrect) {
      setChallengeScore((s) => s + 1);
    }
  };

  const handleNextChallenge = () => {
    if (challengeIdx + 1 < TECHNIQUE_MATCH_CHALLENGES.length) {
      setChallengeIdx((i) => i + 1);
      setPickedChallengeOpt(null);
    } else {
      setChallengeIdx(0);
      setPickedChallengeOpt(null);
      setChallengeScore(0);
      setChallengeAnsweredCount(0);
    }
  };

  return (
    <section
      dir="rtl"
      data-testid="experimental-techniques-lab"
      aria-label="مختبر التقنيات التجريبية للبكالوريا"
      className="space-y-3.5 rounded-2xl border border-stone-200 bg-white p-3.5 sm:p-5 dark:border-slate-800 dark:bg-slate-900"
    >
      {/* Top Lab Header + 3-Mode Segmented Control */}
      <div className="flex flex-col justify-between gap-3 border-b border-stone-200/80 pb-3 sm:flex-row sm:items-center dark:border-slate-800">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300">
              <Microscope className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <h2 className="text-base font-extrabold text-stone-950 sm:text-lg dark:text-white">
              مختبر التقنيات التجريبية التفاعلي
            </h2>
          </div>
          <p className="mt-1 text-xs font-medium text-stone-500 dark:text-slate-400">
            جرّب بنفسك الأجهزة الرسمية للبكالوريا (هجرة كهربائية · إشعاع ذاتي · أوشتيرلوني · Patch-Clamp) واحفظ صياغة ONEC فوراً.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="أوضاع مختبر التقنيات"
          className="grid grid-cols-3 gap-1 rounded-xl border border-stone-200 bg-stone-100/80 p-1 dark:border-slate-800 dark:bg-slate-950"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'simulators'}
            data-testid="exp-lab-mode-simulators"
            onClick={() => setViewMode('simulators')}
            className={`min-h-[36px] cursor-pointer whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-extrabold transition-colors ${
              viewMode === 'simulators'
                ? 'bg-teal-700 text-white shadow-2xs dark:bg-teal-500 dark:text-slate-950'
                : 'text-stone-700 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            محاكاة (4)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'challenge'}
            data-testid="exp-lab-mode-challenge"
            onClick={() => setViewMode('challenge')}
            className={`min-h-[36px] cursor-pointer whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-extrabold transition-colors ${
              viewMode === 'challenge'
                ? 'bg-teal-700 text-white shadow-2xs dark:bg-teal-500 dark:text-slate-950'
                : 'text-stone-700 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            اصطد التقنية
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'catalog'}
            data-testid="exp-lab-mode-catalog"
            onClick={() => setViewMode('catalog')}
            className={`min-h-[36px] cursor-pointer whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-extrabold transition-colors ${
              viewMode === 'catalog'
                ? 'bg-teal-700 text-white shadow-2xs dark:bg-teal-500 dark:text-slate-950'
                : 'text-stone-700 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            مرجع 14 تقنية
          </button>
        </div>
      </div>

      {/* ====================================================================
       * MODE 1: 4 HANDS-ON INTERACTIVE BAC LAB SIMULATORS
       * ================================================================== */}
      {viewMode === 'simulators' && (
        <div className="space-y-3.5">
          {/* Instrument Selector Bar */}
          <div
            role="tablist"
            aria-label="الأجهزة المخبرية التفاعلية"
            className="grid grid-cols-2 gap-1.5 sm:grid-cols-4"
          >
            {SIM_TABS.map((sim) => {
              const Icon = sim.icon;
              const selected = activeSim === sim.id;
              return (
                <button
                  key={sim.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  data-testid={`exp-sim-tab-${sim.id}`}
                  onClick={() => setActiveSim(sim.id)}
                  className={`flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-right transition-colors ${
                    selected
                      ? 'border-teal-700 bg-teal-50 text-teal-950 dark:border-teal-400 dark:bg-teal-950/40 dark:text-teal-100'
                      : 'border-stone-200 bg-stone-50/70 text-stone-700 hover:border-stone-300 hover:bg-white dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      selected
                        ? 'text-teal-700 dark:text-teal-400'
                        : 'text-stone-500 dark:text-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-extrabold">{sim.labelAr}</span>
                    <span className="block text-[10px] font-semibold text-stone-500 dark:text-slate-400">
                      {sim.unitAr}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          {/* ----------------------------------------------------------------
           * SIMULATOR 1: ELECTROPHORESIS & AMPHOTERIC pHi (Unit 2)
           * -------------------------------------------------------------- */}
          {activeSim === 'electrophoresis' && (
            <div
              data-testid="sim-stage-electrophoresis"
              className="grid grid-cols-1 gap-4 lg:grid-cols-12"
            >
              {/* Interactive Visual Stage */}
              <div className="space-y-3 rounded-2xl border border-stone-200 bg-[#F8FAFC] p-3.5 sm:p-4 lg:col-span-7 dark:border-slate-800 dark:bg-slate-950">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
                  <span className="text-stone-800 dark:text-slate-100">
                    شريط الهجرة الكهربائية المباشر
                  </span>
                  <span
                    dir="ltr"
                    data-testid="electro-ph-readout"
                    className="font-mono text-teal-700 tabular-nums dark:text-teal-300"
                  >
                    pH = {electroState.bufferPh.toFixed(1)}
                  </span>
                </div>

                {/* Live SVG Electrophoresis Strip */}
                <div className="overflow-hidden rounded-xl border border-stone-200 bg-white p-2 dark:border-slate-800 dark:bg-slate-900">
                  <ZoomableVisualFrame labelAr="وثيقة تجريبية" testId="experimental-tech-zoom-1" className="w-full">
                  <svg
                    viewBox="0 0 360 135"
                    role="img"
                    aria-label={`شريط الهجرة الكهربائية عند pH يساوي ${electroState.bufferPh}`}
                    className="h-auto w-full"
                  >
                    {/* Cathode (-) left & Anode (+) right */}
                    <rect x="8" y="20" width="38" height="92" rx="8" fill="#EFF6FF" stroke="#3B82F6" strokeWidth="1.5" />
                    <text x="27" y="56" textAnchor="middle" fontSize="18" fontWeight="800" fill="#1D4ED8">−</text>
                    <text x="27" y="76" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#1E40AF">مهبط</text>

                    <rect x="314" y="20" width="38" height="92" rx="8" fill="#FFF1F2" stroke="#E11D48" strokeWidth="1.5" />
                    <text x="333" y="56" textAnchor="middle" fontSize="18" fontWeight="800" fill="#BE123C">+</text>
                    <text x="333" y="76" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#9F1239">مصعد</text>

                    {/* Paper Strip */}
                    <rect x="52" y="28" width="256" height="76" rx="6" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.5" />
                    {/* Origin Center Line */}
                    <line x1="180" y1="28" x2="180" y2="104" stroke="#64748B" strokeWidth="1.5" strokeDasharray="4 3" />
                    <text x="180" y="120" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#475569">
                      نقطة الوضع (0)
                    </text>

                    {/* Dynamic Migrating Amino Acid Spots */}
                    {electroState.bands.map((band, idx) => {
                      const cx = 180 + band.positionNorm * 108;
                      const cy =
                        electroState.bands.length === 1
                          ? 66
                          : 46 + idx * 20;
                      return (
                        <g key={band.id}>
                          {band.positionNorm !== 0 && (
                            <line
                              x1="180"
                              y1={cy}
                              x2={cx}
                              y2={cy}
                              stroke={band.colorHex}
                              strokeWidth="1.5"
                              strokeDasharray="3 2"
                              opacity="0.55"
                            />
                          )}
                          <ellipse
                            cx={cx}
                            cy={cy}
                            rx="16"
                            ry="8.5"
                            fill={band.colorHex}
                            opacity="0.92"
                          />
                          <text
                            x={cx}
                            y={cy + 3.2}
                            textAnchor="middle"
                            fontSize="9.5"
                            fontWeight="800"
                            fill="#FFFFFF"
                          >
                            {band.symbol}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                  </ZoomableVisualFrame>
                </div>

                {/* Live Ionic Breakdown List */}
                <div className="space-y-1.5">
                  {electroState.bands.map((band) => (
                    <div
                      key={band.id}
                      data-testid={`electro-band-${band.id}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200/90 bg-white px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="inline-flex h-6 min-w-[34px] items-center justify-center rounded-md px-1.5 font-mono text-[11px] font-extrabold text-white"
                          style={{ backgroundColor: band.colorHex }}
                        >
                          {band.symbol}
                        </span>
                        <span className="font-extrabold text-stone-900 dark:text-white">
                          pHi = {band.pHi}
                        </span>
                        <span className="text-stone-500 dark:text-slate-400">
                          · {band.chargeLabelAr}
                        </span>
                      </div>
                      <span
                        dir="ltr"
                        className="font-mono text-[11px] font-bold text-stone-600 dark:text-slate-300"
                      >
                        {band.ionicFormulaAr}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Control Deck + ONEC Grading Callout */}
              <div className="flex flex-col justify-between gap-3 lg:col-span-5">
                <div className="space-y-3 rounded-2xl border border-stone-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
                  {/* Sample Picker */}
                  <div>
                    <p className="mb-1.5 text-xs font-extrabold text-stone-700 dark:text-slate-200">
                      1. اختر العيّنة (حمض أميني أو خليط):
                    </p>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        data-testid="electro-sample-mix"
                        onClick={() => setAaSample('mix')}
                        className={`min-h-[38px] cursor-pointer rounded-xl border px-2.5 py-1.5 text-xs font-extrabold transition-colors ${
                          aaSample === 'mix'
                            ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                            : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                        }`}
                      >
                        خليط ثلاثي (Glu+Ala+Lys)
                      </button>
                      {LAB_AMINO_ACIDS.map((aa) => (
                        <button
                          key={aa.id}
                          type="button"
                          data-testid={`electro-sample-${aa.id}`}
                          onClick={() => setAaSample(aa.id)}
                          className={`min-h-[38px] cursor-pointer rounded-xl border px-2.5 py-1.5 text-xs font-extrabold transition-colors ${
                            aaSample === aa.id
                              ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                              : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                          }`}
                        >
                          {aa.symbol} (pHi={aa.pHi})
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Labeled pH Slider */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-extrabold">
                      <label htmlFor="lab-ph-slider" className="text-stone-700 dark:text-slate-200">
                        2. اضبط pH المحلول المنظم:
                      </label>
                      <span dir="ltr" className="font-mono text-teal-700 tabular-nums dark:text-teal-300">
                        pH = {bufferPh.toFixed(1)}
                      </span>
                    </div>
                    <input
                      id="lab-ph-slider"
                      data-testid="electro-ph-slider"
                      type="range"
                      min={1}
                      max={13}
                      step={0.2}
                      value={bufferPh}
                      onChange={(e) => setBufferPh(parseFloat(e.target.value))}
                      className="h-2 w-full cursor-pointer accent-teal-600"
                    />
                    <div className="flex items-center justify-between gap-1 text-[10px] font-bold text-stone-500 dark:text-slate-400">
                      <button
                        type="button"
                        onClick={() => setBufferPh(2.0)}
                        className="cursor-pointer rounded-md border border-stone-200 px-2 py-0.5 hover:bg-stone-100 dark:border-slate-700 dark:hover:bg-slate-800"
                      >
                        حامضي (pH=2)
                      </button>
                      <button
                        type="button"
                        onClick={() => setBufferPh(6.0)}
                        className="cursor-pointer rounded-md border border-teal-300 bg-teal-50/70 px-2 py-0.5 text-teal-800 hover:bg-teal-100 dark:border-teal-500/40 dark:bg-teal-950/40 dark:text-teal-300"
                      >
                        مثالي للفصل (pH=6)
                      </button>
                      <button
                        type="button"
                        onClick={() => setBufferPh(11.0)}
                        className="cursor-pointer rounded-md border border-stone-200 px-2 py-0.5 hover:bg-stone-100 dark:border-slate-700 dark:hover:bg-slate-800"
                      >
                        قاعدي (pH=11)
                      </button>
                    </div>
                  </div>
                </div>

                {/* ONEC Grading Box */}
                <div
                  data-testid="electro-onec-callout"
                  className="space-y-1.5 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs leading-relaxed dark:border-emerald-500/30 dark:bg-emerald-950/30"
                >
                  <p className="font-extrabold text-emerald-900 dark:text-emerald-200">
                    صياغة التحليل والاستنتاج (ONEC):
                  </p>
                  <p className="font-semibold text-stone-800 dark:text-slate-200">
                    <strong className="text-emerald-800 dark:text-emerald-300">الملاحظة: </strong>
                    {electroState.onecObservationAr}
                  </p>
                  <p className="font-semibold text-stone-800 dark:text-slate-200">
                    <strong className="text-teal-800 dark:text-teal-300">الاستنتاج: </strong>
                    {electroState.onecDeductionAr}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* ----------------------------------------------------------------
           * SIMULATOR 2: AUTORADIOGRAPHY U* vs Leu* (Unit 1)
           * -------------------------------------------------------------- */}
          {activeSim === 'autoradiography' && (
            <div
              data-testid="sim-stage-autoradiography"
              className="grid grid-cols-1 gap-4 lg:grid-cols-12"
            >
              <div className="space-y-3 rounded-2xl border border-stone-200 bg-[#F8FAFC] p-3.5 sm:p-4 lg:col-span-7 dark:border-slate-800 dark:bg-slate-950">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
                  <span className="text-stone-800 dark:text-slate-100">
                    صورة التصوير الإشعاعي الذاتي للخلية
                  </span>
                  <span className="font-mono text-teal-700 tabular-nums dark:text-teal-300">
                    الزمن: {autoState.minutes} د · النواة ({autoState.nucleusGrains}) · الهيولى ({autoState.cytoplasmGrains})
                  </span>
                </div>

                <div className="overflow-hidden rounded-xl border border-stone-200 bg-white p-2 dark:border-slate-800 dark:bg-slate-900">
                  <ZoomableVisualFrame labelAr="وثيقة تجريبية" testId="experimental-tech-zoom-2" className="w-full">
                  <svg
                    viewBox="0 0 250 155"
                    role="img"
                    aria-label={autoState.statusLabelAr}
                    className="mx-auto h-auto max-h-[210px] w-full max-w-[340px]"
                  >
                    {/* Cell membrane & Cytoplasm */}
                    <ellipse cx="125" cy="78" rx="108" ry="64" fill="#F0FDFA" stroke="#0F766E" strokeWidth="2" />
                    <text x="195" y="132" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#0F766E">
                      الهيولى (RER)
                    </text>

                    {/* Nucleus */}
                    <circle cx="125" cy="78" r="34" fill="#FEF3C7" stroke="#D97706" strokeWidth="2" strokeDasharray="5 2" />
                    <text x="125" y="122" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#92400E">
                      النواة (ADN)
                    </text>

                    {/* Radioactive Black Silver Grains in Nucleus */}
                    {NUCLEUS_GRAIN_COORDS.slice(0, autoState.nucleusGrains).map(([x, y], i) => (
                      <circle key={`n-${i}`} cx={x} cy={y} r="3.4" fill="#0F172A" />
                    ))}

                    {/* Radioactive Black Silver Grains in Cytoplasm */}
                    {CYTOPLASM_GRAIN_COORDS.slice(0, autoState.cytoplasmGrains).map(([x, y], i) => (
                      <circle key={`c-${i}`} cx={x} cy={y} r="3.4" fill="#0F172A" />
                    ))}
                  </svg>
                  </ZoomableVisualFrame>
                </div>

                <p className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-extrabold text-stone-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100">
                  الحالة المرصودة: {autoState.statusLabelAr}
                </p>
              </div>

              <div className="flex flex-col justify-between gap-3 lg:col-span-5">
                <div className="space-y-3 rounded-2xl border border-stone-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
                  <div>
                    <p className="mb-1.5 text-xs font-extrabold text-stone-700 dark:text-slate-200">
                      1. اختر العنصر الموسوم إشعاعياً:
                    </p>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        data-testid="auto-iso-uridine"
                        onClick={() => setIsotope('uridine')}
                        className={`min-h-[38px] cursor-pointer rounded-xl border px-2.5 py-1.5 text-xs font-extrabold transition-colors ${
                          isotope === 'uridine'
                            ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                            : 'border-stone-200 bg-stone-50 text-stone-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                        }`}
                      >
                        يوريدين مشع (U* · ARN)
                      </button>
                      <button
                        type="button"
                        data-testid="auto-iso-leucine"
                        onClick={() => setIsotope('leucine')}
                        className={`min-h-[38px] cursor-pointer rounded-xl border px-2.5 py-1.5 text-xs font-extrabold transition-colors ${
                          isotope === 'leucine'
                            ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                            : 'border-stone-200 bg-stone-50 text-stone-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                        }`}
                      >
                        لوسين مشع (Leu* · بروتين)
                      </button>
                    </div>
                  </div>

                  <div>
                    <p className="mb-1.5 text-xs font-extrabold text-stone-700 dark:text-slate-200">
                      2. الشروط التجريبية (شاهد أو مضاد حيوي):
                    </p>
                    <div className="grid grid-cols-1 gap-1.5">
                      {(
                        [
                          { id: 'control', labelAr: 'وسط شاهد طبيعي (بدون مثبّط)' },
                          { id: 'alpha_amanitine', labelAr: 'إضافة α-أمانيتين / ريفاميسين (مثبّط الاستنساخ)' },
                          { id: 'translation_block', labelAr: 'إضافة مثبّط الترجمة (الريبوزوم)' },
                        ] as const
                      ).map((cond) => (
                        <button
                          key={cond.id}
                          type="button"
                          data-testid={`auto-cond-${cond.id}`}
                          onClick={() => setAutoCondition(cond.id)}
                          className={`min-h-[36px] cursor-pointer rounded-xl border px-3 py-1.5 text-right text-xs font-extrabold transition-colors ${
                            autoCondition === cond.id
                              ? 'border-amber-600 bg-amber-50 text-amber-950 dark:border-amber-400 dark:bg-amber-950/40 dark:text-amber-100'
                              : 'border-stone-200 bg-stone-50 text-stone-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                          }`}
                        >
                          {cond.labelAr}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-extrabold">
                      <label htmlFor="lab-auto-time" className="text-stone-700 dark:text-slate-200">
                        3. زمن التتبع بعد الوسم:
                      </label>
                      <span className="font-mono text-teal-700 tabular-nums dark:text-teal-300">
                        {autoMinutes} دقيقة
                      </span>
                    </div>
                    <input
                      id="lab-auto-time"
                      data-testid="auto-time-slider"
                      type="range"
                      min={2}
                      max={60}
                      step={2}
                      value={autoMinutes}
                      onChange={(e) => setAutoMinutes(parseInt(e.target.value, 10))}
                      className="h-2 w-full cursor-pointer accent-teal-600"
                    />
                  </div>
                </div>

                <div
                  data-testid="auto-onec-callout"
                  className="space-y-1.5 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs leading-relaxed dark:border-emerald-500/30 dark:bg-emerald-950/30"
                >
                  <p className="font-extrabold text-emerald-900 dark:text-emerald-200">
                    صياغة التحليل والاستنتاج (ONEC):
                  </p>
                  <p className="font-semibold text-stone-800 dark:text-slate-200">
                    <strong className="text-emerald-800 dark:text-emerald-300">الملاحظة: </strong>
                    {autoState.onecObservationAr}
                  </p>
                  <p className="font-semibold text-stone-800 dark:text-slate-200">
                    <strong className="text-teal-800 dark:text-teal-300">الاستنتاج: </strong>
                    {autoState.onecDeductionAr}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* ----------------------------------------------------------------
           * SIMULATOR 3: OUCHTERLONY IMMUNODIFFUSION (Unit 4)
           * -------------------------------------------------------------- */}
          {activeSim === 'ouchterlony' && (
            <div
              data-testid="sim-stage-ouchterlony"
              className="grid grid-cols-1 gap-4 lg:grid-cols-12"
            >
              <div className="space-y-3 rounded-2xl border border-stone-200 bg-[#F8FAFC] p-3.5 sm:p-4 lg:col-span-7 dark:border-slate-800 dark:bg-slate-950">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
                  <span className="text-stone-800 dark:text-slate-100">
                    علبة بتري (هلام الأجاروز · أوشتيرلوني)
                  </span>
                  <span className="text-teal-700 tabular-nums dark:text-teal-300">
                    أقواس الترسيب: {ouchtState.arcCount}
                  </span>
                </div>

                <div className="overflow-hidden rounded-xl border border-stone-200 bg-white p-2 dark:border-slate-800 dark:bg-slate-900">
                  <ZoomableVisualFrame labelAr="وثيقة تجريبية" testId="experimental-tech-zoom-3" className="w-full">
                  <svg
                    viewBox="0 0 240 190"
                    role="img"
                    aria-label={ouchtState.serumLabelAr}
                    className="mx-auto h-auto max-h-[220px] w-full max-w-[280px]"
                  >
                    {/* Agar Petri Dish */}
                    <circle cx="120" cy="95" r="84" fill="#F1F5F9" stroke="#94A3B8" strokeWidth="2.5" />

                    {/* Central Serum Well */}
                    <circle cx="120" cy="95" r="16" fill="#0F766E" />
                    <text x="120" y="98" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#FFFFFF">
                      المصل
                    </text>

                    {/* 4 Surrounding Antigen Wells (Top, Right, Bottom, Left) */}
                    {ouchtState.wells.map((well, idx) => {
                      const coords: Array<{ wx: number; wy: number; arcD: string }> = [
                        { wx: 120, wy: 36, arcD: 'M 103 68 Q 120 56 137 68' },
                        { wx: 180, wy: 95, arcD: 'M 150 78 Q 162 95 150 112' },
                        { wx: 120, wy: 154, arcD: 'M 103 122 Q 120 134 137 122' },
                        { wx: 60, wy: 95, arcD: 'M 90 78 Q 78 95 90 112' },
                      ];
                      const pos = coords[idx];
                      return (
                        <g key={well.wellNumber}>
                          {well.hasPrecipitationArc && (
                            <path
                              d={pos.arcD}
                              fill="none"
                              stroke="#059669"
                              strokeWidth="4"
                              strokeLinecap="round"
                            />
                          )}
                          <circle
                            cx={pos.wx}
                            cy={pos.wy}
                            r="15"
                            fill={well.hasPrecipitationArc ? '#DCFCE7' : '#FFFFFF'}
                            stroke={well.hasPrecipitationArc ? '#059669' : '#64748B'}
                            strokeWidth="2"
                          />
                          <text
                            x={pos.wx}
                            y={pos.wy + 3.2}
                            textAnchor="middle"
                            fontSize="8.5"
                            fontWeight="800"
                            fill="#0F172A"
                          >
                            {well.antigenCode}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                  </ZoomableVisualFrame>
                </div>

                <div className="grid grid-cols-2 gap-1.5 text-[11px] font-bold">
                  {ouchtState.wells.map((w) => (
                    <div
                      key={w.wellNumber}
                      className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 ${
                        w.hasPrecipitationArc
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-500/40 dark:bg-emerald-950/30 dark:text-emerald-200'
                          : 'border-stone-200 bg-white text-stone-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400'
                      }`}
                    >
                      <span className="min-w-0 truncate">حفرة {w.wellNumber}: {w.antigenNameAr}</span>
                      <span className="shrink-0 whitespace-nowrap">{w.hasPrecipitationArc ? 'قوس ترسيب ✓' : '—'}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-col justify-between gap-3 lg:col-span-5">
                <div className="space-y-2 rounded-2xl border border-stone-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
                  <p className="text-xs font-extrabold text-stone-700 dark:text-slate-200">
                    اختر نوع المصل الموضوع في الحفرة المركزية:
                  </p>
                  {(
                    [
                      { id: 'anti_sab', labelAr: 'مصل حيوان محصّن ضد SAB' },
                      { id: 'anti_vih', labelAr: 'مصل شخص إيجابي المصل (Anti-VIH)' },
                      { id: 'naive_control', labelAr: 'مصل حيوان غير محصّن (شاهد)' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      data-testid={`oucht-serum-${item.id}`}
                      onClick={() => setSerumId(item.id)}
                      className={`flex min-h-[40px] w-full cursor-pointer items-center justify-between rounded-xl border px-3 py-2 text-right text-xs font-extrabold transition-colors ${
                        serumId === item.id
                          ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                          : 'border-stone-200 bg-stone-50 text-stone-800 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <span>{item.labelAr}</span>
                      {serumId === item.id && <CheckCircle2 className="h-4 w-4 shrink-0" />}
                    </button>
                  ))}
                </div>

                <div
                  data-testid="oucht-onec-callout"
                  className="space-y-1.5 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs leading-relaxed dark:border-emerald-500/30 dark:bg-emerald-950/30"
                >
                  <p className="font-extrabold text-emerald-900 dark:text-emerald-200">
                    صياغة التحليل والاستنتاج (ONEC):
                  </p>
                  <p className="font-semibold text-stone-800 dark:text-slate-200">
                    <strong className="text-emerald-800 dark:text-emerald-300">الملاحظة: </strong>
                    {ouchtState.onecObservationAr}
                  </p>
                  <p className="font-semibold text-stone-800 dark:text-slate-200">
                    <strong className="text-teal-800 dark:text-teal-300">الاستنتاج: </strong>
                    {ouchtState.onecDeductionAr}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* ----------------------------------------------------------------
           * SIMULATOR 4: PATCH-CLAMP & OSCILLOSCOPE (Unit 5)
           * -------------------------------------------------------------- */}
          {activeSim === 'patch_clamp' && (
            <div
              data-testid="sim-stage-patch_clamp"
              className="grid grid-cols-1 gap-4 lg:grid-cols-12"
            >
              <div className="space-y-3 rounded-2xl border border-stone-200 bg-[#F8FAFC] p-3.5 sm:p-4 lg:col-span-7 dark:border-slate-800 dark:bg-slate-950">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
                  <span className="text-stone-800 dark:text-slate-100">
                    شاشة راسم الاهتزاز المهبطي + Patch-Clamp
                  </span>
                  <span dir="ltr" className="font-mono text-teal-700 tabular-nums dark:text-teal-300">
                    الذروة: {neuroState.peakMv > 0 ? `+${neuroState.peakMv}` : neuroState.peakMv} mV · الراحة: {neuroState.restingMv} mV
                  </span>
                </div>

                <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950 p-3">
                  <ZoomableVisualFrame labelAr="وثيقة تجريبية" testId="experimental-tech-zoom-4" className="w-full">
                  <svg
                    viewBox="0 0 250 100"
                    role="img"
                    aria-label={neuroState.signalKindAr}
                    className="h-auto w-full"
                  >
                    {/* Grid lines */}
                    <line x1="0" y1="20" x2="250" y2="20" stroke="#1E293B" strokeWidth="1" />
                    <line x1="0" y1="50" x2="250" y2="50" stroke="#334155" strokeWidth="1" strokeDasharray="3 3" />
                    <line x1="0" y1="64" x2="250" y2="64" stroke="#1E293B" strokeWidth="1" />
                    <line x1="0" y1="84" x2="250" y2="84" stroke="#1E293B" strokeWidth="1" />
                    <text x="6" y="17" fontSize="8" fill="#94A3B8">+30 mV</text>
                    <text x="6" y="47" fontSize="8" fill="#FBBF24">عتبة −55 mV</text>
                    <text x="6" y="74" fontSize="8" fill="#94A3B8">−70 mV</text>

                    {/* Live Waveform */}
                    <polyline
                      points={neuroState.waveformPoints}
                      fill="none"
                      stroke={
                        neuroState.tone === 'emerald'
                          ? '#34D399'
                          : neuroState.tone === 'sky'
                            ? '#38BDF8'
                            : neuroState.tone === 'rose'
                              ? '#FB7185'
                              : '#FBBF24'
                      }
                      strokeWidth="2.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  </ZoomableVisualFrame>
                </div>

                <div className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-900">
                  <p className="font-extrabold text-stone-900 dark:text-white">
                    {neuroState.signalKindAr}
                  </p>
                  <p className="mt-0.5 text-[11px] font-semibold text-stone-500 dark:text-slate-400">
                    حالة القنوات: {neuroState.channelSummaryAr}
                  </p>
                </div>
              </div>

              <div className="flex flex-col justify-between gap-3 lg:col-span-5">
                <div className="space-y-2 rounded-2xl border border-stone-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
                  <p className="text-xs font-extrabold text-stone-700 dark:text-slate-200">
                    اختر المادة المحقونة في الشق المشبكي / الليف العصبي:
                  </p>
                  {(
                    [
                      { id: 'ach_control', labelAr: 'حقن أستيل كولين (ACh · تنبيهي)' },
                      { id: 'gaba_inhibitor', labelAr: 'حقن GABA (مشبك مثبّط · Cl⁻)' },
                      { id: 'na_blocker', labelAr: 'سم يغلق قنوات Na⁺ الفولطية (TTX)' },
                      { id: 'sarin_toxin', labelAr: 'غاز السارين (مثبّط إنزيم AChE)' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      data-testid={`neuro-agent-${item.id}`}
                      onClick={() => setNeuroAgent(item.id)}
                      className={`flex min-h-[38px] w-full cursor-pointer items-center justify-between rounded-xl border px-3 py-2 text-right text-xs font-extrabold transition-colors ${
                        neuroAgent === item.id
                          ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                          : 'border-stone-200 bg-stone-50 text-stone-800 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <span>{item.labelAr}</span>
                      {neuroAgent === item.id && <CheckCircle2 className="h-4 w-4 shrink-0" />}
                    </button>
                  ))}
                </div>

                <div
                  data-testid="neuro-onec-callout"
                  className="space-y-1.5 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs leading-relaxed dark:border-emerald-500/30 dark:bg-emerald-950/30"
                >
                  <p className="font-extrabold text-emerald-900 dark:text-emerald-200">
                    صياغة التحليل والاستنتاج (ONEC):
                  </p>
                  <p className="font-semibold text-stone-800 dark:text-slate-200">
                    <strong className="text-emerald-800 dark:text-emerald-300">الملاحظة: </strong>
                    {neuroState.onecObservationAr}
                  </p>
                  <p className="font-semibold text-stone-800 dark:text-slate-200">
                    <strong className="text-teal-800 dark:text-teal-300">الاستنتاج: </strong>
                    {neuroState.onecDeductionAr}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Contextual Captain Ask Button */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-200/80 pt-3 dark:border-slate-800">
            <span className="text-xs font-semibold text-stone-500 dark:text-slate-400">
              عندك سؤال حول كيفية استغلال هذه التقنية في تمرين باك حقيقي؟
            </span>
            <BoutonMorchid
              origine="manhadjiya-lab"
              label="اسأل كوتش سينا عن هذه التقنية"
              question={`اشرح لي كيف أستغل تقنية «${SIM_TABS.find((s) => s.id === activeSim)?.labelAr ?? 'التقنية المخبرية'}» للحصول على العلامة الكاملة في البكالوريا.`}
            />
          </div>
        </div>
      )}

      {/* ====================================================================
       * MODE 2: PROTOCOL MATCHER CHALLENGE ("اصطد التقنية المناسبة")
       * ================================================================== */}
      {viewMode === 'challenge' && currentChallenge && (
        <div
          data-testid="exp-lab-challenge-panel"
          className="space-y-3.5 rounded-2xl border border-stone-200 bg-[#FAFAF9] p-4 dark:border-slate-800 dark:bg-slate-950"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
            <span className="inline-flex items-center gap-1.5 text-teal-800 dark:text-teal-300">
              <Target className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                وضعية {challengeIdx + 1}/{TECHNIQUE_MATCH_CHALLENGES.length} · {currentChallenge.unitBadgeAr}
              </span>
            </span>
            <span className="font-mono text-stone-600 tabular-nums dark:text-slate-300">
              الرصيد: {challengeScore}/{challengeAnsweredCount}
            </span>
          </div>

          <p className="rounded-xl border border-stone-200 bg-white p-3.5 text-sm font-extrabold leading-relaxed text-stone-950 dark:border-slate-800 dark:bg-slate-900 dark:text-white">
            {currentChallenge.scenarioAr}
          </p>

          <div className="space-y-2">
            {currentChallenge.options.map((opt) => {
              const isPicked = pickedChallengeOpt === opt.id;
              const revealed = pickedChallengeOpt !== null;
              const isCorrectOpt = opt.id === currentChallenge.correctOptionId;

              let cls =
                'border-stone-200 bg-white text-stone-900 hover:border-teal-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';
              if (revealed && isCorrectOpt) {
                cls =
                  'border-emerald-500 bg-emerald-50 text-emerald-950 dark:border-emerald-400 dark:bg-emerald-950/40 dark:text-emerald-100';
              } else if (revealed && isPicked && !isCorrectOpt) {
                cls =
                  'border-rose-500 bg-rose-50 text-rose-950 dark:border-rose-400 dark:bg-rose-950/40 dark:text-rose-100';
              }

              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={revealed}
                  data-testid={`exp-challenge-opt-${opt.id}`}
                  onClick={() => handlePickChallengeOption(opt.id)}
                  className={`flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-right text-xs font-extrabold transition-colors disabled:cursor-default ${cls}`}
                >
                  <span>{opt.labelAr}</span>
                  {revealed && isCorrectOpt && (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  )}
                  {revealed && isPicked && !isCorrectOpt && (
                    <XCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                  )}
                </button>
              );
            })}
          </div>

          {challengeEval && (
            <div
              data-testid="exp-challenge-feedback"
              className="space-y-2 rounded-xl border border-teal-200 bg-teal-50/70 p-3.5 text-xs leading-relaxed dark:border-teal-500/35 dark:bg-teal-950/30"
            >
              <p className="font-extrabold text-teal-900 dark:text-teal-200">
                {challengeEval.isCorrect
                  ? 'إجابة دقيقة! هكذا تختار التقنية في موضوع الباك:'
                  : 'فكرة مهمّة للباك:'}
              </p>
              <p className="font-semibold text-stone-800 dark:text-slate-200">
                {challengeEval.explanationAr}
              </p>
              <p className="rounded-lg bg-white/85 px-3 py-2 font-bold text-emerald-900 dark:bg-slate-900 dark:text-emerald-300">
                جملة التنقيط (ONEC): «{challengeEval.onecPhraseAr}»
              </p>
              <button
                type="button"
                data-testid="exp-challenge-next-btn"
                onClick={handleNextChallenge}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950"
              >
                {challengeIdx + 1 < TECHNIQUE_MATCH_CHALLENGES.length ? (
                  <span>الوضعية التالية ←</span>
                ) : (
                  <>
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>إعادة التحدّي من جديد</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      )}

      {/* ====================================================================
       * MODE 3: 14 OFFICIAL BAC TECHNIQUES QUICK REFERENCE
       * ================================================================== */}
      {viewMode === 'catalog' && (
        <div data-testid="exp-lab-catalog-panel" className="space-y-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-stone-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={catalogQuery}
              onChange={(e) => setCatalogQuery(e.target.value)}
              placeholder="ابحث عن تقنية (مثال: ELISA، هجرة، إشعاع، RasTop...)"
              aria-label="ابحث في 14 تقنية مخبرية"
              className="min-h-[42px] w-full rounded-xl border border-stone-200 bg-stone-50 py-2 pr-9 pl-3 text-xs font-bold text-stone-900 outline-none focus:border-teal-600 focus:bg-white dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {filteredCatalog.map((tech) => (
              <article
                key={tech.id}
                className="flex flex-col justify-between gap-2 rounded-xl border border-stone-200 bg-[#FAFAF9] p-3 text-right dark:border-slate-800 dark:bg-slate-950"
              >
                <div className="space-y-1">
                  <p className="text-[11px] font-bold text-teal-700 dark:text-teal-400">
                    {tech.order}. {tech.categoryLabelAr} · {tech.nameFr}
                  </p>
                  <h3 className="text-xs font-extrabold text-stone-950 sm:text-sm dark:text-white">
                    {tech.nameAr}
                  </h3>
                  <p className="text-[11px] leading-relaxed font-medium text-stone-600 dark:text-slate-300">
                    {tech.principleAr}
                  </p>
                </div>
                <p className="rounded-lg bg-white px-2.5 py-1.5 text-[11px] font-bold text-emerald-900 dark:bg-slate-900 dark:text-emerald-300">
                  {tech.howToExploitPhraseAr}
                </p>
              </article>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
