// src/components/Domain2And3DrillsCard.tsx
// P0 Improvement #2 (Domain 2 Energy: Photosynthesis U6 + Respiration 38 ATP U7)
// + P1 Improvement #3b (Domain 3 Geology: Seismic Waves P/S, Gutenberg 2900 km, Subduction & Plates).

import { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Flame,
  Layers,
  Sun,
} from 'lucide-react';
import {
  D2_PHOTO_QUESTIONS,
  D2_RESP_QUESTIONS,
  D3_GEOLOGY_QUESTIONS,
  OFFICIAL_BAC_38_ATP_BREAKDOWN,
  type DomainPrecisionQuestion,
} from '../lib/bac4ChannelsDrills';
import { ZoomableVisualFrame } from './ScientificZoomLightbox';

function DomainSvgDiagram({
  tag,
}: {
  tag: DomainPrecisionQuestion['visualTag'];
}) {
  if (tag === 'photo_coupling' || tag === 'photo_calvin' || tag === 'photo_o2_source') {
    return (
      <svg
        viewBox="0 0 380 155"
        role="img"
        aria-label="مخطط ازدواجية المرحلة الكيموضوئية والكيموحيوية في الصانعة الخضراء"
        className="h-auto w-full rounded-xl border border-stone-200 bg-white p-2 dark:border-slate-700 dark:bg-slate-900"
      >
        {/* Thylakoid box */}
        <rect x="14" y="20" width="142" height="114" rx="12" fill="#ECFDF5" stroke="#059669" strokeWidth="1.8" />
        <text x="85" y="40" textAnchor="middle" fontSize="11" fontWeight="800" fill="#065F46">
          المرحلة الكيموضوئية
        </text>
        <text x="85" y="55" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#047857">
          (غشاء التيلاكويد + ضوء)
        </text>
        <text x="85" y="78" textAnchor="middle" fontSize="10" fontWeight="800" fill="#0284C7">
          2H₂O → O₂↑ + 4H⁺ + 4e⁻
        </text>
        <text x="85" y="98" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#065F46">
          تدرّج H⁺ ← ATP سنتاز
        </text>
        <text x="85" y="118" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#D97706">
          مصدر O₂ هو الماء (H₂¹⁸O)
        </text>

        {/* Coupling arrows */}
        <line x1="158" y1="54" x2="218" y2="54" stroke="#0D9488" strokeWidth="2.2" />
        <polygon points="222,54 214,49 214,59" fill="#0D9488" />
        <text x="190" y="46" textAnchor="middle" fontSize="9" fontWeight="800" fill="#0F766E">
          ATP + NADPH
        </text>

        <line x1="222" y1="102" x2="162" y2="102" stroke="#64748B" strokeWidth="1.8" strokeDasharray="4 2" />
        <polygon points="158,102 166,97 166,107" fill="#64748B" />
        <text x="190" y="118" textAnchor="middle" fontSize="9" fontWeight="700" fill="#475569">
          ADP+Pi + NADP⁺
        </text>

        {/* Stroma / Calvin box */}
        <rect x="224" y="20" width="142" height="114" rx="12" fill="#FFFBEB" stroke="#D97706" strokeWidth="1.8" />
        <text x="295" y="40" textAnchor="middle" fontSize="11" fontWeight="800" fill="#92400E">
          المرحلة الكيموحيوية
        </text>
        <text x="295" y="55" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#B45309">
          (الحشوة · حلقة كالفن)
        </text>
        <text x="295" y="78" textAnchor="middle" fontSize="10" fontWeight="800" fill="#78350F">
          RuDP + CO₂ → 2 APG
        </text>
        <text x="295" y="98" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#92400E">
          إرجاع ← سكريات + تجديد RuDP
        </text>
        <text x="295" y="118" textAnchor="middle" fontSize="9" fontWeight="800" fill="#DC2626">
          ظلام: ↑APG و ↓RuDP
        </text>
      </svg>
    );
  }

  if (tag === 'resp_38_atp' || tag === 'resp_fermentation' || tag === 'resp_mito_substrate') {
    return (
      <div className="w-full space-y-2 rounded-xl border border-stone-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-center justify-between text-xs font-extrabold">
          <span className="text-emerald-800 dark:text-emerald-300">
            التنفس الخلوي (المرجع الرسمي للباك)
          </span>
          <span dir="ltr" className="rounded-md bg-emerald-100 px-2 py-0.5 text-emerald-900 tabular-nums dark:bg-emerald-500/20 dark:text-emerald-200">
            38 ATP
          </span>
        </div>
        <div className="space-y-1 text-[11px]">
          {OFFICIAL_BAC_38_ATP_BREAKDOWN.map((row) => (
            <div
              key={row.stageAr}
              className="flex items-center justify-between gap-2 rounded-lg bg-stone-50 px-2.5 py-1.5 dark:bg-slate-800/70"
            >
              <div className="min-w-0">
                <span className="block font-extrabold text-stone-900 dark:text-white">
                  {row.stageAr}
                </span>
                <span className="text-[10px] font-semibold text-stone-500 dark:text-slate-400">
                  {row.locationAr} ·{' '}
                  <span dir="ltr" className="font-mono">
                    {row.reducedCoenzymesAr}
                  </span>
                </span>
              </div>
              <span
                dir="ltr"
                className="shrink-0 font-black tabular-nums text-teal-800 dark:text-teal-300"
              >
                +{row.subtotalAtp} ATP
              </span>
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50/70 px-2.5 py-1.5 text-[11px] font-extrabold text-amber-950 dark:border-amber-500/35 dark:bg-amber-950/30 dark:text-amber-200">
          <span>مقابل التخمر الكحولي (هدم جزئي ← إيثانول)</span>
          <span dir="ltr" className="tabular-nums">
            2 ATP فقط
          </span>
        </div>
      </div>
    );
  }

  // Domain 3 Geology SVG: Seismic Waves P/S & Earth Discontinuities
  return (
    <svg
      viewBox="0 0 380 155"
      role="img"
      aria-label="مخطط سرعة الموجات الزلزالية P و S وانقطاعات باطن الأرض"
      className="h-auto w-full rounded-xl border border-stone-200 bg-white p-2 dark:border-slate-700 dark:bg-slate-900"
    >
      <line x1="42" y1="125" x2="362" y2="125" stroke="#64748B" strokeWidth="1.5" />
      <line x1="42" y1="125" x2="42" y2="15" stroke="#64748B" strokeWidth="1.5" />
      <text x="362" y="143" textAnchor="end" fontSize="9.5" fontWeight="700" fill="#64748B">
        العمق (km)
      </text>
      <text x="16" y="24" fontSize="9.5" fontWeight="700" fill="#64748B">
        V
      </text>

      {/* LVZ zone */}
      <rect x="64" y="18" width="22" height="107" fill="#FEF3C7" opacity="0.8" />
      <text x="75" y="140" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#B45309">
        LVZ
      </text>

      {/* Gutenberg 2900 km */}
      <line x1="218" y1="18" x2="218" y2="125" stroke="#DC2626" strokeWidth="1.4" strokeDasharray="4 3" />
      <text x="218" y="140" textAnchor="middle" fontSize="9" fontWeight="800" fill="#DC2626">
        غوتنبرغ 2900
      </text>

      {/* Lehmann 5100 km */}
      <line x1="312" y1="18" x2="312" y2="125" stroke="#7C3AED" strokeWidth="1.4" strokeDasharray="4 3" />
      <text x="312" y="140" textAnchor="middle" fontSize="9" fontWeight="800" fill="#7C3AED">
        ليمان 5100
      </text>

      {/* P-wave curve */}
      <path
        d="M 44 82 L 64 74 L 76 80 L 92 64 L 218 26 L 220 72 L 312 58 L 314 44 L 356 42"
        fill="none"
        stroke="#0D9488"
        strokeWidth="2.4"
      />
      <text x="152" y="34" fontSize="10" fontWeight="800" fill="#0D9488">
        موجات P (صلب + سائل)
      </text>

      {/* S-wave curve (drops to 0 at 2900 km) */}
      <path
        d="M 44 102 L 64 96 L 76 102 L 92 88 L 218 66 L 218 124"
        fill="none"
        stroke="#DC2626"
        strokeWidth="2.2"
        strokeDasharray="5 2"
      />
      <text x="150" y="96" fontSize="9.5" fontWeight="800" fill="#DC2626">
        موجات S (تختفي عند 2900 ← سائل)
      </text>
      <text x="266" y="102" textAnchor="middle" fontSize="9" fontWeight="800" fill="#991B1B">
        نواة خارجية سائلة
      </text>
    </svg>
  );
}

function DomainPrecisionQuizShell({
  testId,
  badgeIcon,
  subtitleAr,
  titleAr,
  questions,
}: {
  testId: string;
  badgeIcon: 'sun' | 'flame' | 'geo';
  subtitleAr: string;
  titleAr: string;
  questions: readonly DomainPrecisionQuestion[];
}) {
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const q = questions[idx];
  const picked = answers[q.id];
  const isAnswered = picked !== undefined;
  const isRight = picked === q.correctIndex;
  const score = questions.filter((item) => answers[item.id] === item.correctIndex).length;

  const Icon = badgeIcon === 'sun' ? Sun : badgeIcon === 'flame' ? Flame : Layers;

  return (
    <section
      data-testid={testId}
      data-night-owl-card="true"
      aria-label={titleAr}
      className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-stone-100 pb-3 dark:border-slate-800">
        <div>
          <p className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-teal-700 dark:text-teal-400">
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{subtitleAr}</span>
          </p>
          <h3 className="mt-0.5 text-sm font-extrabold text-stone-950 sm:text-base dark:text-white">
            {titleAr}
          </h3>
        </div>

        <span className="inline-flex items-center gap-1 text-xs font-extrabold text-stone-600 tabular-nums dark:text-slate-300">
          <Activity className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
          <span dir="ltr">
            {score}/{questions.length}
          </span>
          <span>صحيح</span>
        </span>
      </div>

      <div className="mt-3.5 space-y-3">
        <div className="space-y-1">
          <p className="text-xs font-extrabold text-teal-800 dark:text-teal-300">
            {q.titleAr}
          </p>
          <p className="text-xs font-extrabold leading-relaxed text-stone-950 sm:text-sm dark:text-white">
            {q.promptAr}
          </p>
        </div>

        <div className="flex flex-col justify-center">
          <ZoomableVisualFrame
            labelAr={q.titleAr}
            testId="domain-drill-zoom"
            className="w-full"
          >
            <DomainSvgDiagram tag={q.visualTag} />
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
                  data-testid={`${testId}-opt-${optIdx}`}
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
              data-testid={`${testId}-feedback`}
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

export function D2EnergyMicroDrillsCard({ mode }: { mode: 'photo' | 'resp' }) {
  if (mode === 'photo') {
    return (
      <DomainPrecisionQuizShell
        testId="d2-photo-micro-drills"
        badgeIcon="sun"
        subtitleAr="المجال 2 · تدريب مركّز على التركيب الضوئي (و6)"
        titleAr="الازدواجية الكيموضوئية/الكيموحيوية، حلقة كالفن (RuDP/APG) ومصدر O₂"
        questions={D2_PHOTO_QUESTIONS}
      />
    );
  }
  return (
    <DomainPrecisionQuizShell
      testId="d2-resp-micro-drills"
      badgeIcon="flame"
      subtitleAr="المجال 2 · تدريب مركّز على التنفس والتخمر (و7)"
      titleAr="الحصيلة الطاقوية الرسمية للباك (38 ATP مقابل 2 ATP) والفسفرة التأكسدية"
      questions={D2_RESP_QUESTIONS}
    />
  );
}

export function D3GeologyMicroDrillsCard() {
  return (
    <DomainPrecisionQuizShell
      testId="d3-geology-micro-drills"
      badgeIcon="geo"
      subtitleAr="المجال 3 · تدريب مركّز على التكتونية العامة والجيولوجيا"
      titleAr="الموجات الزلزالية P/S، انقطاع غوتنبرغ (2900 كم)، الأستينوسفير والغوص"
      questions={D3_GEOLOGY_QUESTIONS}
    />
  );
}
