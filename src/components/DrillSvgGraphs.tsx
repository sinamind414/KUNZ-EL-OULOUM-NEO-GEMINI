// src/components/DrillSvgGraphs.tsx
// Publication-grade, compact responsive SVG scientific graphs for every BAC SVT methodology drill.
// All axes, units, experimental zones, and Arabic callouts use RTL-safe centered bounding pills.

import type { DrillGraphId } from '../lib/drillVisuals';
import { ZoomableVisualFrame } from './ScientificZoomLightbox';

interface DrillSvgGraphsProps {
  graphId: DrillGraphId;
  titleAr?: string;
  /** Set to false when the parent already provides its own zoom lightbox. */
  zoomable?: boolean;
}

const FONT = '"Noto Kufi Arabic", "Work Sans", system-ui, sans-serif';

export function DrillSvgGraphs({ graphId, titleAr, zoomable = true }: DrillSvgGraphsProps) {
  const svg = (
    <svg
      direction="ltr"
      viewBox="0 0 640 245"
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={titleAr ?? 'منحنى علمي للوثيقة'}
      className="h-auto max-h-[225px] w-full select-none"
      style={{ fontFamily: FONT, direction: 'ltr' }}
    >
      <defs>
        <marker
          id={`arrow-${graphId}`}
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="5.5"
          markerHeight="5.5"
          orient="auto-start-reverse"
        >
          <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="currentColor" />
        </marker>
      </defs>

      <rect
        x="0"
        y="0"
        width="640"
        height="245"
        rx="12"
        className="fill-white dark:fill-slate-950"
      />

      {renderGraphBody(graphId)}
    </svg>
  );

  if (!zoomable) return svg;

  return (
    <ZoomableVisualFrame
      labelAr={titleAr ?? 'منحنى علمي'}
      testId="drill-svg-graph"
      className="w-full"
    >
      {svg}
    </ZoomableVisualFrame>
  );
}

function Axes({
  graphId,
  x0 = 64,
  x1 = 602,
  y0 = 198,
  y1 = 36,
  yLabel,
  xLabel,
}: {
  graphId: DrillGraphId;
  x0?: number;
  x1?: number;
  y0?: number;
  y1?: number;
  yLabel: string;
  xLabel: string;
}) {
  return (
    <g className="text-stone-700 dark:text-slate-300">
      <line
        x1={x0}
        y1={y0}
        x2={x0}
        y2={y1 - 8}
        stroke="currentColor"
        strokeWidth="2"
        markerEnd={`url(#arrow-${graphId})`}
      />
      <line
        x1={x0}
        y1={y0}
        x2={x1 + 12}
        y2={y0}
        stroke="currentColor"
        strokeWidth="2"
        markerEnd={`url(#arrow-${graphId})`}
      />
      <text
        x={x0 + 8}
        y={22}
        textAnchor="start"
        className="fill-stone-900 text-[11px] font-extrabold dark:fill-white"
      >
        {yLabel}
      </text>
      <text
        x={(x0 + x1) / 2}
        y={236}
        textAnchor="middle"
        className="fill-stone-800 text-[11px] font-extrabold dark:fill-slate-200"
      >
        {xLabel}
      </text>
    </g>
  );
}

function renderGraphBody(id: DrillGraphId) {
  switch (id) {
    /* ========================================================================
     * 1. HILL REACTION O2 CURVE (Day 39 — Light + Fe3+ vs Dark)
     * ====================================================================== */
    case 'hill_o2': {
      const x0 = 64;
      const x1 = 600;
      const y0 = 198;
      const y1 = 42;
      const mx = (t: number) => x0 + (t / 10) * (x1 - x0);
      const my = (o2: number) => y0 - (o2 / 14) * (y0 - y1);

      return (
        <>
          {/* Shaded experimental phases: Dark (0-2), Light (2-7), Dark (7-10) */}
          <rect x={mx(0)} y={y1} width={mx(2) - mx(0)} height={y0 - y1} className="fill-slate-800/12 dark:fill-slate-700/35" />
          <rect x={mx(2)} y={y1} width={mx(7) - mx(2)} height={y0 - y1} className="fill-amber-400/12" />
          <rect x={mx(7)} y={y1} width={mx(10) - mx(7)} height={y0 - y1} className="fill-slate-800/12 dark:fill-slate-700/35" />

          {/* Phase Header Strips */}
          <text x={(mx(0) + mx(2)) / 2} y={56} textAnchor="middle" className="fill-stone-700 text-[10.5px] font-extrabold dark:fill-slate-300">
            ظلام
          </text>
          <text x={(mx(2) + mx(7)) / 2} y={56} textAnchor="middle" className="fill-amber-800 text-[11px] font-extrabold dark:fill-amber-300">
            إضاءة مستمرة (ضوء ☀)
          </text>
          <text x={(mx(7) + mx(10)) / 2} y={56} textAnchor="middle" className="fill-stone-700 text-[10.5px] font-extrabold dark:fill-slate-300">
            ظلام
          </text>

          {/* Horizontal Grid + Y ticks */}
          {[0, 4, 8, 12].map((v) => (
            <g key={v}>
              <line x1={x0} y1={my(v)} x2={x1} y2={my(v)} className="stroke-stone-200 dark:stroke-slate-800" strokeDasharray="4 4" />
              <text x={x0 - 8} y={my(v) + 4} textAnchor="end" direction="ltr" className="fill-stone-600 text-[10px] font-bold dark:fill-slate-400">
                {v}
              </text>
            </g>
          ))}
          {[0, 2, 4, 7, 10].map((t) => (
            <text key={t} x={mx(t)} y={y0 + 15} textAnchor="middle" direction="ltr" className="fill-stone-600 text-[10px] font-bold dark:fill-slate-400">
              {t} min
            </text>
          ))}

          {/* Hill reagent addition marker at t=3.5 */}
          <line x1={mx(3.5)} y1={y1 + 18} x2={mx(3.5)} y2={y0} stroke="#0D9488" strokeWidth="1.6" strokeDasharray="5 3" />
          <rect x={mx(3.5) - 66} y={64} width={132} height={22} rx={6} fill="#0D9488" />
          <text x={mx(3.5)} y={79} textAnchor="middle" fill="#FFFFFF" className="text-[10px] font-extrabold">
            + كاشف هيل (Fe³⁺)
          </text>

          <Axes graphId={id} yLabel="تركيز O₂ (mg/L)" xLabel="الزمن (دقائق) — معلق صانعات خضراء معزولة" />

          {/* Exact O2 curve: flat in dark (3.2) -> flat in light without acceptor (3.2) -> rises steeply with Fe3+ (to 11.4) -> plateau in dark */}
          <path
            d={`M ${mx(0)} ${my(3.2)} L ${mx(3.5)} ${my(3.2)} L ${mx(7)} ${my(11.4)} L ${mx(10)} ${my(11.4)}`}
            fill="none"
            stroke="#0D9488"
            strokeWidth="3.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {[
            [0, 3.2],
            [2, 3.2],
            [3.5, 3.2],
            [7, 11.4],
            [10, 11.4],
          ].map(([t, v], idx) => (
            <circle key={idx} cx={mx(t)} cy={my(v)} r="4.5" className="fill-white stroke-teal-600 dark:fill-slate-950" strokeWidth="2.4" />
          ))}

          {/* Annotations */}
          <rect x={mx(4.6)} y={128} width={128} height={24} rx={6} className="fill-teal-50 stroke-teal-300 dark:fill-teal-950/90 dark:stroke-teal-600" />
          <text x={mx(4.6) + 64} y={144} textAnchor="middle" className="fill-teal-900 text-[10px] font-extrabold dark:fill-teal-200">
            تزايد O₂ (3.2 ← 11.4)
          </text>
          <rect x={mx(7.35)} y={84} width={126} height={24} rx={6} className="fill-stone-100 stroke-stone-300 dark:fill-slate-800 dark:stroke-slate-600" />
          <text x={mx(7.35) + 63} y={100} textAnchor="middle" className="fill-stone-800 text-[10px] font-extrabold dark:fill-slate-200">
            ثبات عند 11.4 (ظلام)
          </text>
        </>
      );
    }

    /* ========================================================================
     * 2. CALVIN CYCLE: APG & RuDP WHEN CO2 IS CUT IN LIGHT
     * ====================================================================== */
    case 'calvin_apg_rudp': {
      const x0 = 64;
      const x1 = 600;
      const y0 = 198;
      const y1 = 42;
      const mx = (t: number) => x0 + (t / 6) * (x1 - x0);
      const my = (v: number) => y0 - (v / 100) * (y0 - y1);

      return (
        <>
          <rect x={mx(0)} y={y1} width={mx(2.5) - mx(0)} height={y0 - y1} className="fill-emerald-500/8" />
          <rect x={mx(2.5)} y={y1} width={mx(6) - mx(2.5)} height={y0 - y1} className="fill-rose-500/8" />
          <line x1={mx(2.5)} y1={y1} x2={mx(2.5)} y2={y0} stroke="#E11D48" strokeWidth="2" strokeDasharray="5 4" />

          <text x={(mx(0) + mx(2.5)) / 2} y={56} textAnchor="middle" className="fill-emerald-800 text-[10.5px] font-extrabold dark:fill-emerald-300">
            ضوء + CO₂ (1%)
          </text>
          <text x={(mx(2.5) + mx(6)) / 2} y={56} textAnchor="middle" className="fill-rose-800 text-[10.5px] font-extrabold dark:fill-rose-300">
            ضوء + قطع الـ CO₂ (0%)
          </text>

          {[0, 50, 100].map((v) => (
            <g key={v}>
              <line x1={x0} y1={my(v)} x2={x1} y2={my(v)} className="stroke-stone-200 dark:stroke-slate-800" strokeDasharray="4 4" />
              <text x={x0 - 8} y={my(v) + 4} textAnchor="end" direction="ltr" className="fill-stone-600 text-[10px] font-bold dark:fill-slate-400">
                {v}
              </text>
            </g>
          ))}

          <Axes graphId={id} yLabel="كمية الإشعاع (و.إ)" xLabel="الزمن (ثانية) — تجربة كالفن وبنسون" />

          {/* RuDP rises sharply after CO2 cut */}
          <path
            d={`M ${mx(0)} ${my(32)} L ${mx(2.5)} ${my(32)} C ${mx(3.2)} ${my(78)}, ${mx(4.2)} ${my(84)}, ${mx(6)} ${my(86)}`}
            fill="none"
            stroke="#0D9488"
            strokeWidth="3.2"
          />
          {/* APG drops to 0 after CO2 cut */}
          <path
            d={`M ${mx(0)} ${my(58)} L ${mx(2.5)} ${my(58)} C ${mx(3.3)} ${my(24)}, ${mx(4.2)} ${my(8)}, ${mx(6)} ${my(4)}`}
            fill="none"
            stroke="#E11D48"
            strokeWidth="3.2"
            strokeDasharray="7 4"
          />

          <rect x={mx(3.8)} y={68} width={144} height={24} rx={6} fill="#0D9488" />
          <text x={mx(3.8) + 72} y={84} textAnchor="middle" fill="#FFFFFF" className="text-[10.5px] font-extrabold">
            RuDP (يتراكم بشدة ↑)
          </text>
          <rect x={mx(3.8)} y={156} width={144} height={24} rx={6} fill="#E11D48" />
          <text x={mx(3.8) + 72} y={172} textAnchor="middle" fill="#FFFFFF" className="text-[10.5px] font-extrabold">
            APG (ينخفض للصفر ↓)
          </text>
        </>
      );
    }

    /* ========================================================================
     * 3. RESPIRATION INDEX VS MUSCULAR EFFORT (Day 3)
     * ====================================================================== */
    case 'respiration_effort': {
      const bars = [
        { label: 'راحة', val: 0.7, color: '#64748B' },
        { label: 'مشي', val: 1.0, color: '#0D9488' },
        { label: 'مشي سريع', val: 2.1, color: '#0284C7' },
        { label: 'هرولة', val: 3.4, color: '#D97706' },
      ];
      const x0 = 64;
      const y0 = 198;
      const y1 = 42;
      const my = (v: number) => y0 - (v / 4) * (y0 - y1);

      return (
        <>
          {[0, 1, 2, 3, 4].map((v) => (
            <g key={v}>
              <line x1={x0} y1={my(v)} x2={600} y2={my(v)} className="stroke-stone-200 dark:stroke-slate-800" strokeDasharray="4 4" />
              <text x={x0 - 8} y={my(v) + 4} textAnchor="end" direction="ltr" className="fill-stone-600 text-[10px] font-bold dark:fill-slate-400">
                {v}
              </text>
            </g>
          ))}
          <Axes graphId={id} yLabel="مؤشر حجم التنفس (و.إ)" xLabel="شدة الجهد العضلي" />
          {bars.map((b, i) => {
            const bx = 112 + i * 124;
            const top = my(b.val);
            return (
              <g key={b.label}>
                <rect x={bx} y={top} width={66} height={y0 - top} rx={8} fill={b.color} fillOpacity="0.88" />
                <text x={bx + 33} y={top - 7} textAnchor="middle" direction="ltr" className="fill-stone-900 text-[11px] font-extrabold dark:fill-white">
                  {b.val}
                </text>
                <text x={bx + 33} y={y0 + 16} textAnchor="middle" className="fill-stone-700 text-[10.5px] font-extrabold dark:fill-slate-300">
                  {b.label}
                </text>
              </g>
            );
          })}
        </>
      );
    }

    /* ========================================================================
     * 4. RESPIRATION (38 ATP) VS FERMENTATION (2 ATP)
     * ====================================================================== */
    case 'respiration_fermentation': {
      const x0 = 64;
      const x1 = 600;
      const y0 = 198;
      const y1 = 44;
      const mx = (s: number) => x0 + (s / 360) * (x1 - x0);
      const my = (v: number) => y0 - (v / 100) * (y0 - y1);

      return (
        <>
          <rect x={x0} y={y1} width={mx(180) - x0} height={y0 - y1} className="fill-teal-500/8" />
          <rect x={mx(180)} y={y1} width={x1 - mx(180)} height={y0 - y1} className="fill-amber-500/10" />
          <line x1={mx(180)} y1={y1} x2={mx(180)} y2={y0} stroke="#D97706" strokeWidth="1.8" strokeDasharray="5 4" />

          <text x={(x0 + mx(180)) / 2} y={58} textAnchor="middle" className="fill-teal-800 text-[10.5px] font-extrabold dark:fill-teal-300">
            هوائي: تنفس (38 ATP · ميتوكوندري)
          </text>
          <text x={(mx(180) + x1) / 2} y={58} textAnchor="middle" className="fill-amber-800 text-[10.5px] font-extrabold dark:fill-amber-300">
            لاهوائي: تخمر (2 ATP · هيولى)
          </text>

          {[0, 60, 120, 180, 240, 300, 360].map((s) => (
            <text key={s} x={mx(s)} y={y0 + 15} textAnchor="middle" direction="ltr" className="fill-stone-600 text-[10px] font-bold dark:fill-slate-400">
              {s}s
            </text>
          ))}

          <Axes graphId={id} yLabel="التركيز (و.إ)" xLabel="الزمن (ثانية) — مزرعة خميرة الخبز + غلوكوز" />

          <path d={`M ${mx(0)} ${my(84)} L ${mx(180)} ${my(2)} L ${mx(360)} ${my(2)}`} fill="none" stroke="#2563EB" strokeWidth="3.2" />
          <path d={`M ${mx(0)} ${my(12)} L ${mx(180)} ${my(56)} L ${mx(360)} ${my(84)}`} fill="none" stroke="#059669" strokeWidth="2.8" strokeDasharray="6 3" />
          <path d={`M ${mx(0)} ${my(3)} L ${mx(180)} ${my(3)} L ${mx(360)} ${my(70)}`} fill="none" stroke="#D97706" strokeWidth="3.2" />

          <rect x={82} y={76} width={78} height={22} rx={6} fill="#2563EB" />
          <text x={121} y={91} textAnchor="middle" fill="#FFFFFF" className="text-[10px] font-extrabold">O₂ (ينفد)</text>
          <rect x={442} y={76} width={78} height={22} rx={6} fill="#059669" />
          <text x={481} y={91} textAnchor="middle" fill="#FFFFFF" className="text-[10px] font-extrabold">CO₂</text>
          <rect x={442} y={120} width={118} height={22} rx={6} fill="#D97706" />
          <text x={501} y={135} textAnchor="middle" fill="#FFFFFF" className="text-[10px] font-extrabold">إيثانول (بعد 180s)</text>
        </>
      );
    }

    /* ========================================================================
     * 5. ENZYME TEMPERATURE CURVE (Amylase denatured at 70°C)
     * ====================================================================== */
    case 'enzyme_temp_70': {
      const x0 = 64;
      const x1 = 600;
      const y0 = 198;
      const y1 = 42;
      const mx = (t: number) => x0 + (t / 75) * (x1 - x0);
      const my = (v: number) => y0 - (v / 100) * (y0 - y1);

      return (
        <>
          <rect x={mx(50)} y={y1} width={x1 - mx(50)} height={y0 - y1} className="fill-rose-500/10" />
          {[0, 50, 100].map((v) => (
            <g key={v}>
              <line x1={x0} y1={my(v)} x2={x1} y2={my(v)} className="stroke-stone-200 dark:stroke-slate-800" strokeDasharray="4 4" />
              <text x={x0 - 8} y={my(v) + 4} textAnchor="end" direction="ltr" className="fill-stone-600 text-[10px] font-bold dark:fill-slate-400">
                {v}%
              </text>
            </g>
          ))}
          {[10, 20, 37, 50, 70].map((t) => (
            <text key={t} x={mx(t)} y={y0 + 15} textAnchor="middle" direction="ltr" className="fill-stone-700 text-[10px] font-bold dark:fill-slate-300">
              {t}°C
            </text>
          ))}
          <Axes graphId={id} yLabel="النشاط الإنزيمي (%)" xLabel="درجة حرارة الوسط (°C) — إنزيم الأميلاز" />

          <line x1={mx(37)} y1={my(98)} x2={mx(37)} y2={y0} stroke="#0D9488" strokeWidth="1.4" strokeDasharray="4 4" />
          <path
            d={`M ${mx(5)} ${my(6)} C ${mx(20)} ${my(32)}, ${mx(30)} ${my(98)}, ${mx(37)} ${my(98)} C ${mx(43)} ${my(98)}, ${mx(48)} ${my(35)}, ${mx(55)} ${my(8)} L ${mx(70)} ${my(0)}`}
            fill="none"
            stroke="#E11D48"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <circle cx={mx(37)} cy={my(98)} r="4.5" fill="#0D9488" />
          <circle cx={mx(70)} cy={my(0)} r="5" fill="#E11D48" />

          <rect x={mx(24)} y={52} width={120} height={24} rx={6} fill="#0D9488" />
          <text x={mx(24) + 60} y={68} textAnchor="middle" fill="#FFFFFF" className="text-[10.5px] font-extrabold">
            ذروة النشاط 37°C
          </text>
          <rect x={mx(48)} y={118} width={156} height={36} rx={7} className="fill-rose-50 stroke-rose-300 dark:fill-rose-950/90 dark:stroke-rose-600" />
          <text x={mx(48) + 78} y={134} textAnchor="middle" className="fill-rose-900 text-[10.5px] font-extrabold dark:fill-rose-200">
            70°C: تخريب غير عكوس!
          </text>
          <text x={mx(48) + 78} y={148} textAnchor="middle" className="fill-rose-800 text-[9.5px] font-bold dark:fill-rose-300">
            تكسّر الروابط وفقدان الموقع الفعّال
          </text>
        </>
      );
    }

    /* ========================================================================
     * 6. ENZYME pH BELL CURVE (pH=2 -> 0%, pH=7 -> 100%, pH=12 -> 0%)
     * ====================================================================== */
    case 'enzyme_ph_bell': {
      const x0 = 64;
      const x1 = 600;
      const y0 = 198;
      const y1 = 42;
      const mx = (ph: number) => x0 + ((ph - 1) / 12) * (x1 - x0);
      const my = (v: number) => y0 - (v / 100) * (y0 - y1);

      return (
        <>
          {[0, 50, 100].map((v) => (
            <g key={v}>
              <line x1={x0} y1={my(v)} x2={x1} y2={my(v)} className="stroke-stone-200 dark:stroke-slate-800" strokeDasharray="4 4" />
              <text x={x0 - 8} y={my(v) + 4} textAnchor="end" direction="ltr" className="fill-stone-600 text-[10px] font-bold dark:fill-slate-400">
                {v}%
              </text>
            </g>
          ))}
          {[2, 4, 7, 10, 12].map((ph) => (
            <text key={ph} x={mx(ph)} y={y0 + 15} textAnchor="middle" direction="ltr" className="fill-stone-700 text-[10px] font-bold dark:fill-slate-300">
              pH {ph}
            </text>
          ))}
          <Axes graphId={id} yLabel="النشاط الإنزيمي (%)" xLabel="درجة حموضة الوسط (pH)" />

          <line x1={mx(7)} y1={my(100)} x2={mx(7)} y2={y0} stroke="#D97706" strokeWidth="1.5" strokeDasharray="4 4" />
          <path
            d={`M ${mx(2)} ${my(0)} C ${mx(4.5)} ${my(4)}, ${mx(5.6)} ${my(100)}, ${mx(7)} ${my(100)} C ${mx(8.4)} ${my(100)}, ${mx(9.5)} ${my(4)}, ${mx(12)} ${my(0)}`}
            fill="none"
            stroke="#D97706"
            strokeWidth="3.4"
          />
          {[
            [2, 0],
            [7, 100],
            [12, 0],
          ].map(([ph, v]) => (
            <circle key={ph} cx={mx(ph)} cy={my(v)} r="5" className="fill-white stroke-amber-600 dark:fill-slate-950" strokeWidth="2.5" />
          ))}

          <rect x={mx(8.2)} y={52} width={164} height={36} rx={7} className="fill-amber-50 stroke-amber-300 dark:fill-amber-950/90 dark:stroke-amber-600" />
          <text x={mx(8.2) + 82} y={67} textAnchor="middle" className="fill-amber-900 text-[10.5px] font-extrabold dark:fill-amber-200">
            pH مثلى = 7 (النشاط 100%)
          </text>
          <text x={mx(8.2) + 82} y={81} textAnchor="middle" className="fill-amber-800 text-[9.5px] font-bold dark:fill-amber-300">
            الاستنتاج فكرة مجرّدة بلا أرقام!
          </text>
        </>
      );
    }

    /* ========================================================================
     * 7. ENZYME COMPETITIVE INHIBITION Vi = f([S])
     * ====================================================================== */
    case 'enzyme_competitive': {
      const x0 = 64;
      const x1 = 600;
      const y0 = 198;
      const y1 = 42;
      const mx = (s: number) => x0 + (s / 100) * (x1 - x0);
      const my = (v: number) => y0 - (v / 100) * (y0 - y1);

      return (
        <>
          <line x1={x0} y1={my(88)} x2={x1} y2={my(88)} stroke="#0D9488" strokeWidth="1.4" strokeDasharray="6 4" />
          <text x={x0 + 8} y={my(88) - 6} direction="ltr" className="fill-teal-700 text-[10.5px] font-extrabold dark:fill-teal-300">
            Vmax (تُستعاد عند [S] مرتفع!)
          </text>
          <Axes graphId={id} yLabel="السرعة الابتدائية Vi" xLabel="تركيز الركيزة [S] (و.إ)" />

          {/* Normal curve */}
          <path d={`M ${mx(0)} ${my(0)} C ${mx(10)} ${my(68)}, ${mx(30)} ${my(86)}, ${mx(100)} ${my(88)}`} fill="none" stroke="#0D9488" strokeWidth="3.2" />
          {/* With competitive inhibitor */}
          <path d={`M ${mx(0)} ${my(0)} C ${mx(28)} ${my(24)}, ${mx(58)} ${my(78)}, ${mx(100)} ${my(87)}`} fill="none" stroke="#E11D48" strokeWidth="3.2" strokeDasharray="7 4" />

          <rect x={mx(12)} y={90} width={118} height={22} rx={6} fill="#0D9488" />
          <text x={mx(12) + 59} y={105} textAnchor="middle" fill="#FFFFFF" className="text-[10px] font-extrabold">بدون مثبّط (شاهد)</text>
          <rect x={mx(40)} y={142} width={156} height={22} rx={6} fill="#E11D48" />
          <text x={mx(40) + 78} y={157} textAnchor="middle" fill="#FFFFFF" className="text-[10px] font-extrabold">+ مثبّط تنافسي (نفس Vmax)</text>
        </>
      );
    }

    /* ========================================================================
     * 8. RIFAMYCINE: ARN POLYMERASE ACTIVITY & TRANSLATION CONTROL
     * ====================================================================== */
    case 'rifampicin_arnpol': {
      const bars = [
        { label: 'ARN بوليميراز (شاهد)', val: 100, color: '#0D9488' },
        { label: 'ARN بوليميراز + ريفاميسين', val: 5, color: '#E11D48' },
        { label: 'ترجمة + ARNm جاهز + ريفاميسين', val: 96, color: '#2563EB' },
      ];
      const x0 = 64;
      const y0 = 198;
      const y1 = 44;
      const my = (v: number) => y0 - (v / 110) * (y0 - y1);

      return (
        <>
          {[0, 50, 100].map((v) => (
            <g key={v}>
              <line x1={x0} y1={my(v)} x2={600} y2={my(v)} className="stroke-stone-200 dark:stroke-slate-800" strokeDasharray="4 4" />
              <text x={x0 - 8} y={my(v) + 4} textAnchor="end" direction="ltr" className="fill-stone-600 text-[10px] font-bold dark:fill-slate-400">
                {v}%
              </text>
            </g>
          ))}
          <Axes graphId={id} yLabel="نسبة النشاط (%)" xLabel="الأوساط التجريبية (شاهد · ريفاميسين · ARNm جاهز)" />
          {bars.map((b, i) => {
            const bx = 94 + i * 172;
            const top = my(b.val);
            return (
              <g key={b.label}>
                <rect x={bx} y={top} width={92} height={y0 - top} rx={8} fill={b.color} fillOpacity="0.9" />
                <text x={bx + 46} y={top - 7} textAnchor="middle" direction="ltr" className="fill-stone-900 text-[11px] font-extrabold dark:fill-white">
                  {b.val}%
                </text>
                <text x={bx + 46} y={y0 + 16} textAnchor="middle" className="fill-stone-700 text-[9.5px] font-extrabold dark:fill-slate-300">
                  {b.label}
                </text>
              </g>
            );
          })}
        </>
      );
    }

    /* ========================================================================
     * 9. ALPHA-AMANITIN LOG INHIBITION CURVE (p. 17)
     * ====================================================================== */
    case 'amanitin_arnm': {
      const pts = [
        { x: 0, label: '10⁻⁴', y: 100 },
        { x: 1, label: '10⁻³', y: 100 },
        { x: 2, label: '10⁻²', y: 80 },
        { x: 3, label: '10⁻¹', y: 40 },
        { x: 4, label: '1', y: 2 },
        { x: 5, label: '10', y: 0 },
        { x: 6, label: '100', y: 0 },
      ];
      const x0 = 64;
      const x1 = 600;
      const y0 = 198;
      const y1 = 42;
      const mx = (i: number) => x0 + (i / 6) * (x1 - x0);
      const my = (v: number) => y0 - (v / 100) * (y0 - y1);
      const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${mx(p.x)} ${my(p.y)}`).join(' ');

      return (
        <>
          {[0, 50, 100].map((v) => (
            <g key={v}>
              <line x1={x0} y1={my(v)} x2={x1} y2={my(v)} className="stroke-stone-200 dark:stroke-slate-800" strokeDasharray="4 4" />
              <text x={x0 - 8} y={my(v) + 4} textAnchor="end" direction="ltr" className="fill-stone-600 text-[10px] font-bold dark:fill-slate-400">
                {v}%
              </text>
            </g>
          ))}
          {pts.map((p) => (
            <text key={p.label} x={mx(p.x)} y={y0 + 15} textAnchor="middle" direction="ltr" className="fill-stone-700 text-[10px] font-bold dark:fill-slate-300">
              {p.label}
            </text>
          ))}
          <Axes graphId={id} yLabel="نسبة تشكّل ARNm (%)" xLabel="تركيز α-أمانيتين (µg/ml · سلم لوغاريتمي)" />
          <path d={d} fill="none" stroke="#0D9488" strokeWidth="3.2" strokeLinejoin="round" />
          {pts.map((p) => (
            <circle key={p.label} cx={mx(p.x)} cy={my(p.y)} r="4.2" className="fill-white stroke-teal-600 dark:fill-slate-950" strokeWidth="2.3" />
          ))}
          <rect x={mx(3.4)} y={72} width={196} height={36} rx={7} className="fill-rose-50 stroke-rose-300 dark:fill-rose-950/90 dark:stroke-rose-600" />
          <text x={mx(3.4) + 98} y={88} textAnchor="middle" className="fill-rose-900 text-[10.5px] font-extrabold dark:fill-rose-200">
            تثبيط ARN بوليميراز ⇐ ARNm = 0%
          </text>
          <text x={mx(3.4) + 98} y={102} textAnchor="middle" className="fill-rose-800 text-[9.5px] font-bold dark:fill-rose-300">
            يؤكد فرضية الاستنساخ وينفي الريبوزوم
          </text>
        </>
      );
    }

    /* ========================================================================
     * 10. GIBBERELLIN GA3 DUAL FIGURE (Amylase + ARNm)
     * ====================================================================== */
    case 'ga3_amylase': {
      const mx1 = (t: number) => 56 + (t / 24) * 230;
      const mx2 = (t: number) => 360 + (t / 24) * 230;
      const my = (v: number) => 194 - (v / 100) * 136;

      return (
        <>
          {/* Panel A */}
          <rect x={24} y={24} width={282} height={198} rx={10} className="fill-stone-50 stroke-stone-200 dark:fill-slate-900/70 dark:stroke-slate-800" />
          <text x={165} y={42} textAnchor="middle" className="fill-teal-800 text-[11px] font-extrabold dark:fill-teal-300">
            الشكل (أ): نشاط إنزيم α-أميلاز
          </text>
          <line x1={56} y1={56} x2={56} y2={194} stroke="#64748B" strokeWidth="1.8" />
          <line x1={56} y1={194} x2={292} y2={194} stroke="#64748B" strokeWidth="1.8" />
          <path d={`M ${mx1(0)} ${my(6)} C ${mx1(8)} ${my(10)}, ${mx1(14)} ${my(68)}, ${mx1(24)} ${my(92)}`} fill="none" stroke="#0D9488" strokeWidth="3" />
          <path d={`M ${mx1(0)} ${my(5)} L ${mx1(24)} ${my(7)}`} fill="none" stroke="#94A3B8" strokeWidth="2.2" strokeDasharray="5 3" />
          <text x={mx1(17)} y={84} textAnchor="middle" className="fill-teal-700 text-[10px] font-extrabold dark:fill-teal-300">+ GA3</text>
          <text x={mx1(18)} y={178} textAnchor="middle" className="fill-stone-500 text-[10px] font-bold">بدون GA3</text>
          <text x={165} y={214} textAnchor="middle" className="fill-stone-600 text-[10px] font-bold dark:fill-slate-400">الزمن (ساعات)</text>

          {/* Panel B */}
          <rect x={330} y={24} width={286} height={198} rx={10} className="fill-stone-50 stroke-stone-200 dark:fill-slate-900/70 dark:stroke-slate-800" />
          <text x={473} y={42} textAnchor="middle" className="fill-violet-800 text-[11px] font-extrabold dark:fill-violet-300">
            الشكل (ب): نسبة ARNm النوعي للأميلاز
          </text>
          <line x1={360} y1={56} x2={360} y2={194} stroke="#64748B" strokeWidth="1.8" />
          <line x1={360} y1={194} x2={596} y2={194} stroke="#64748B" strokeWidth="1.8" />
          <path d={`M ${mx2(0)} ${my(4)} C ${mx2(5)} ${my(45)}, ${mx2(12)} ${my(88)}, ${mx2(24)} ${my(94)}`} fill="none" stroke="#7C3AED" strokeWidth="3" />
          <path d={`M ${mx2(0)} ${my(4)} L ${mx2(24)} ${my(5)}`} fill="none" stroke="#94A3B8" strokeWidth="2.2" strokeDasharray="5 3" />
          <text x={mx2(14)} y={74} textAnchor="middle" className="fill-violet-700 text-[10px] font-extrabold dark:fill-violet-300">+ GA3 (استنساخ ↑)</text>
          <text x={473} y={214} textAnchor="middle" className="fill-stone-600 text-[10px] font-bold dark:fill-slate-400">الزمن (ساعات)</text>
        </>
      );
    }

    /* ========================================================================
     * 11. SARIN GB SYNAPSE (ACh stays high vs degrades normally)
     * ====================================================================== */
    case 'sarin_synapse': {
      const x0 = 64;
      const x1 = 600;
      const y0 = 198;
      const y1 = 42;
      const mx = (t: number) => x0 + (t / 10) * (x1 - x0);
      const my = (v: number) => y0 - (v / 100) * (y0 - y1);

      return (
        <>
          {[0, 50, 100].map((v) => (
            <g key={v}>
              <line x1={x0} y1={my(v)} x2={x1} y2={my(v)} className="stroke-stone-200 dark:stroke-slate-800" strokeDasharray="4 4" />
              <text x={x0 - 8} y={my(v) + 4} textAnchor="end" direction="ltr" className="fill-stone-600 text-[10px] font-bold dark:fill-slate-400">
                {v}%
              </text>
            </g>
          ))}
          <Axes graphId={id} yLabel="تركيز ACh في الشق المشبكي (%)" xLabel="الزمن بعد التنبيه (ms) — تأثير غاز السارين (GB) على AChE" />

          {/* With Sarin GB: ACh remains flat high -> continuous Na+ influx -> spasm */}
          <path d={`M ${mx(0)} ${my(88)} L ${mx(10)} ${my(86)}`} fill="none" stroke="#E11D48" strokeWidth="3.4" />
          {/* Without Sarin (Normal): ACh hydrolyzed rapidly by AChE -> Acetate + Choline */}
          <path d={`M ${mx(0)} ${my(88)} C ${mx(2)} ${my(82)}, ${mx(3.5)} ${my(18)}, ${mx(10)} ${my(4)}`} fill="none" stroke="#0D9488" strokeWidth="3.2" strokeDasharray="7 4" />

          <rect x={mx(3.4)} y={58} width={262} height={26} rx={7} fill="#E11D48" />
          <text x={mx(3.4) + 131} y={75} textAnchor="middle" direction="rtl" fill="#FFFFFF" className="text-[10px] font-extrabold">
            بوجود السارين (GB): ثبات ACh (86%)
          </text>

          <rect x={mx(4.1)} y={144} width={244} height={34} rx={7} className="fill-teal-50 stroke-teal-300 dark:fill-teal-950/90 dark:stroke-teal-600" />
          <text x={mx(4.1) + 122} y={160} textAnchor="middle" direction="rtl" className="fill-teal-900 text-[10px] font-extrabold dark:fill-teal-200">
            بدون سارين (طبيعي): تفكّك سريع لـ ACh
          </text>
          <text x={mx(4.1) + 122} y={173} textAnchor="middle" direction="rtl" className="fill-teal-800 text-[9px] font-bold dark:fill-teal-300">
            ظهور الأسيتات + الكولين بفعل AChE
          </text>
        </>
      );
    }

    /* ========================================================================
     * 12. GABA PPSI VS ACh PPSE
     * ====================================================================== */
    case 'gaba_ppsi': {
      const x0 = 64;
      const x1 = 600;
      const y0 = 198;
      const y1 = 42;
      const mx = (t: number) => x0 + (t / 6) * (x1 - x0);
      const my = (mv: number) => y0 - ((mv + 90) / 50) * (y0 - y1);

      return (
        <>
          {[-85, -70, -55].map((mv) => (
            <g key={mv}>
              <line
                x1={x0}
                y1={my(mv)}
                x2={x1}
                y2={my(mv)}
                className={mv === -55 ? 'stroke-amber-500' : 'stroke-stone-200 dark:stroke-slate-800'}
                strokeDasharray={mv === -70 ? undefined : '5 4'}
                strokeWidth={mv === -55 ? '1.6' : '1'}
              />
              <text x={x0 - 8} y={my(mv) + 4} textAnchor="end" direction="ltr" className="fill-stone-600 text-[10px] font-bold dark:fill-slate-400">
                {mv} mV
              </text>
            </g>
          ))}
          <Axes graphId={id} yLabel="الكمون الغشائي (mV)" xLabel="الزمن (ms) — مقارنة PPSE (ACh/Na⁺) و PPSI (GABA/Cl⁻)" />
          <text x={mx(1.5)} y={my(-55) - 6} textAnchor="middle" className="fill-amber-700 text-[10px] font-extrabold dark:fill-amber-300">
            عتبة كمون العمل (-55 mV)
          </text>

          {/* PPSE */}
          <path d={`M ${mx(0.2)} ${my(-70)} L ${mx(1.3)} ${my(-70)} C ${mx(1.7)} ${my(-58)}, ${mx(2.1)} ${my(-59)}, ${mx(3.0)} ${my(-70)} L ${mx(5.8)} ${my(-70)}`} fill="none" stroke="#0D9488" strokeWidth="3" strokeDasharray="6 3" />
          {/* PPSI */}
          <path d={`M ${mx(0.2)} ${my(-70)} L ${mx(1.3)} ${my(-70)} C ${mx(1.7)} ${my(-83)}, ${mx(2.2)} ${my(-82)}, ${mx(3.1)} ${my(-70)} L ${mx(5.8)} ${my(-70)}`} fill="none" stroke="#E11D48" strokeWidth="3.4" />

          <rect x={mx(3.2)} y={52} width={178} height={24} rx={6} className="fill-teal-50 stroke-teal-300 dark:fill-teal-950/90 dark:stroke-teal-600" />
          <text x={mx(3.2) + 89} y={68} textAnchor="middle" className="fill-teal-900 text-[10px] font-extrabold dark:fill-teal-200">
            PPSE: زوال استقطاب (دخول Na⁺)
          </text>
          <rect x={mx(3.2)} y={154} width={196} height={26} rx={6} fill="#E11D48" />
          <text x={mx(3.2) + 98} y={171} textAnchor="middle" fill="#FFFFFF" className="text-[10.5px] font-extrabold">
            PPSI (GABA): فرط استقطاب (دخول Cl⁻)
          </text>
        </>
      );
    }

    /* ========================================================================
     * 13. ELECTROPHORESIS STRIP AT pH = 6 (Lys pHi=9.7 -> Cathode -)
     * ====================================================================== */
    case 'phi_electrophoresis': {
      const left = 96;
      const right = 544;
      const mid = (left + right) / 2;

      return (
        <>
          <text x={320} y={32} textAnchor="middle" className="fill-stone-900 text-[12px] font-extrabold dark:fill-white">
            نتائج الهجرة الكهربائية عند pH = 6 (مقارنة Lys · Ala · Glu)
          </text>

          {/* Cathode & Anode badges */}
          <rect x={left} y={48} width={120} height={26} rx={7} className="fill-blue-50 stroke-blue-300 dark:fill-blue-950/80 dark:stroke-blue-600" />
          <text x={left + 60} y={65} textAnchor="middle" className="fill-blue-900 text-[11px] font-extrabold dark:fill-blue-200">
            القطب السالب (-)
          </text>

          <rect x={right - 120} y={48} width={120} height={26} rx={7} className="fill-rose-50 stroke-rose-300 dark:fill-rose-950/80 dark:stroke-rose-600" />
          <text x={right - 60} y={65} textAnchor="middle" className="fill-rose-900 text-[11px] font-extrabold dark:fill-rose-200">
            القطب الموجب (+)
          </text>

          {/* Paper strip */}
          <rect x={left} y={96} width={right - left} height={68} rx={12} className="fill-stone-50 stroke-stone-300 dark:fill-slate-900 dark:stroke-slate-700" strokeWidth="2" />
          <line x1={mid} y1={84} x2={mid} y2={176} stroke="#94A3B8" strokeWidth="1.6" strokeDasharray="5 4" />

          {/* Lys (+) migrating toward (-) */}
          <ellipse cx={left + 84} cy={130} rx={22} ry={22} fill="#2563EB" fillOpacity="0.22" stroke="#2563EB" strokeWidth="2.6" />
          <text x={left + 84} y={134} textAnchor="middle" direction="ltr" className="fill-blue-700 text-[11px] font-extrabold dark:fill-blue-300">Lys (+)</text>
          <text x={left + 84} y={182} textAnchor="middle" direction="ltr" className="fill-blue-700 text-[10px] font-extrabold dark:fill-blue-300">pHi = 9.7</text>

          {/* Ala (0) */}
          <ellipse cx={mid} cy={130} rx={18} ry={22} fill="#0D9488" fillOpacity="0.2" stroke="#0D9488" strokeWidth="2.4" />
          <text x={mid} y={134} textAnchor="middle" direction="ltr" className="fill-teal-700 text-[11px] font-extrabold dark:fill-teal-300">Ala (0)</text>
          <text x={mid} y={182} textAnchor="middle" direction="ltr" className="fill-teal-700 text-[10px] font-extrabold dark:fill-teal-300">pHi = 6.0</text>

          {/* Glu (-) migrating toward (+) */}
          <ellipse cx={right - 84} cy={130} rx={22} ry={22} fill="#D97706" fillOpacity="0.22" stroke="#D97706" strokeWidth="2.6" />
          <text x={right - 84} y={134} textAnchor="middle" direction="ltr" className="fill-amber-700 text-[11px] font-extrabold dark:fill-amber-300">Glu (-)</text>
          <text x={right - 84} y={182} textAnchor="middle" direction="ltr" className="fill-amber-700 text-[10px] font-extrabold dark:fill-amber-300">pHi = 3.2</text>

          {/* Formula bar */}
          <rect x={40} y={200} width={560} height={30} rx={8} className="fill-teal-50 stroke-teal-200 dark:fill-teal-950/60 dark:stroke-teal-700" />
          <text x={320} y={219} textAnchor="middle" className="fill-teal-950 text-[11px] font-extrabold dark:fill-teal-200">
            pH (6) &lt; pHi (9.7) ⇐ سلوك قاعدة ⇐ اكتساب H⁺ (NH₃⁺) ⇐ شحنة (+) ⇐ هجرة نحو القطب السالب (-)
          </text>
        </>
      );
    }

    /* ========================================================================
     * 14. MARBROOK CHAMBER IMMUNITY (LT4 + IL2 -> LT8 -> LTc)
     * ====================================================================== */
    case 'marbrook_immunity': {
      const bars = [
        { label: 'LT8 وحدها', val: 8, color: '#94A3B8' },
        { label: 'LT8 + غشاء + LT4', val: 92, color: '#0D9488' },
        { label: 'LT8 + IL2 نقي', val: 95, color: '#7C3AED' },
      ];
      const x0 = 64;
      const y0 = 198;
      const y1 = 44;
      const my = (v: number) => y0 - (v / 105) * (y0 - y1);

      return (
        <>
          {[0, 50, 100].map((v) => (
            <g key={v}>
              <line x1={x0} y1={my(v)} x2={600} y2={my(v)} className="stroke-stone-200 dark:stroke-slate-800" strokeDasharray="4 4" />
              <text x={x0 - 8} y={my(v) + 4} textAnchor="end" direction="ltr" className="fill-stone-600 text-[10px] font-bold dark:fill-slate-400">
                {v}
              </text>
            </g>
          ))}
          <Axes graphId={id} yLabel="عدد الخلايا LTc المنتجة (و.إ)" xLabel="تجربة غرفة ماربروك (غشاء نفوذ للجزيئات مثل IL2 وغير نفوذ للخلايا)" />
          {bars.map((b, i) => {
            const bx = 104 + i * 168;
            const top = my(b.val);
            return (
              <g key={b.label}>
                <rect x={bx} y={top} width={88} height={y0 - top} rx={8} fill={b.color} />
                <text x={bx + 44} y={top - 7} textAnchor="middle" direction="ltr" className="fill-stone-900 text-[11px] font-extrabold dark:fill-white">
                  {b.val}
                </text>
                <text x={bx + 44} y={y0 + 16} textAnchor="middle" className="fill-stone-700 text-[10px] font-extrabold dark:fill-slate-300">
                  {b.label}
                </text>
              </g>
            );
          })}
        </>
      );
    }

    /* ========================================================================
     * 15. CHLOROQUINE: HEME VS HEMOZOIN & PfCRT
     * ====================================================================== */
    case 'chloroquine_heme': {
      const y0 = 198;
      const y1 = 44;
      const my = (v: number) => y0 - (v / 105) * (y0 - y1);

      return (
        <>
          <Axes graphId={id} yLabel="التركيز النسبي (%)" xLabel="فجوة طفيلي الملاريا (في غياب ووجود الكلوروكين)" />
          {/* Without Chloroquine */}
          <rect x={120} y={my(14)} width={44} height={y0 - my(14)} rx={6} fill="#E11D48" />
          <rect x={172} y={my(92)} width={44} height={y0 - my(92)} rx={6} fill="#0D9488" />
          <text x={168} y={y0 + 16} textAnchor="middle" className="fill-stone-800 text-[10.5px] font-extrabold dark:fill-slate-200">
            بدون كلوروكين (سلالة حية)
          </text>

          {/* With Chloroquine */}
          <rect x={380} y={my(88)} width={44} height={y0 - my(88)} rx={6} fill="#E11D48" />
          <rect x={432} y={my(12)} width={44} height={y0 - my(12)} rx={6} fill="#0D9488" />
          <text x={428} y={y0 + 16} textAnchor="middle" className="fill-stone-800 text-[10.5px] font-extrabold dark:fill-slate-200">
            + كلوروكين (تسمّم وموت الطفيلي)
          </text>

          {/* Legend */}
          <rect x={224} y={42} width={110} height={22} rx={6} fill="#E11D48" />
          <text x={279} y={57} textAnchor="middle" fill="#FFFFFF" className="text-[10px] font-extrabold">هيم حر (سام)</text>
          <rect x={344} y={42} width={128} height={22} rx={6} fill="#0D9488" />
          <text x={408} y={57} textAnchor="middle" fill="#FFFFFF" className="text-[10px] font-extrabold">هيموزوين (غير سام)</text>
        </>
      );
    }

    /* ========================================================================
     * 16. DCMU HERBICIDE ON THYLAKOIDS (O2 + ATP DROP)
     * ====================================================================== */
    case 'dcmu_photo_geo': {
      const x0 = 64;
      const x1 = 600;
      const y0 = 198;
      const y1 = 42;
      const mx = (t: number) => x0 + (t / 6) * (x1 - x0);
      const my = (v: number) => y0 - (v / 100) * (y0 - y1);

      return (
        <>
          <rect x={mx(0)} y={y1} width={mx(3) - mx(0)} height={y0 - y1} className="fill-amber-400/12" />
          <rect x={mx(3)} y={y1} width={mx(6) - mx(3)} height={y0 - y1} className="fill-rose-500/10" />
          <line x1={mx(3)} y1={y1} x2={mx(3)} y2={y0} stroke="#E11D48" strokeWidth="2" strokeDasharray="5 4" />
          <rect x={mx(3) - 62} y={48} width={124} height={22} rx={6} fill="#E11D48" />
          <text x={mx(3)} y={63} textAnchor="middle" fill="#FFFFFF" className="text-[10px] font-extrabold">
            + إضافة مبيد DCMU
          </text>
          <Axes graphId={id} yLabel="تركيز O₂ وإنتاج ATP (%)" xLabel="الزمن (دقائق) — معلق تيلاكويدات في الضوء" />

          {/* O2 production */}
          <path d={`M ${mx(0)} ${my(20)} L ${mx(3)} ${my(84)} L ${mx(6)} ${my(84)}`} fill="none" stroke="#0D9488" strokeWidth="3.2" />
          {/* ATP synthesis drops to 0 */}
          <path d={`M ${mx(0)} ${my(78)} L ${mx(3)} ${my(78)} L ${mx(4.2)} ${my(6)} L ${mx(6)} ${my(4)}`} fill="none" stroke="#D97706" strokeWidth="3.2" strokeDasharray="7 4" />

          <rect x={mx(3.4)} y={84} width={144} height={22} rx={6} fill="#0D9488" />
          <text x={mx(3.4) + 72} y={99} textAnchor="middle" fill="#FFFFFF" className="text-[10px] font-extrabold">ثبات O₂ (توقف التحلل)</text>
          <rect x={mx(3.5)} y={154} width={156} height={22} rx={6} fill="#D97706" />
          <text x={mx(3.5) + 78} y={169} textAnchor="middle" fill="#FFFFFF" className="text-[10px] font-extrabold">انعدام ATP و NADPH</text>
        </>
      );
    }

    /* ========================================================================
     * 17. SEISMIC P/S WAVES & GUTENBERG 2900 KM (Geology)
     * ====================================================================== */
    case 'seismic_ps_gutenberg': {
      const x0 = 64;
      const x1 = 600;
      const y0 = 198;
      const y1 = 44;
      const mx = (km: number) => x0 + (km / 6370) * (x1 - x0);
      const my = (v: number) => y0 - (v / 15) * (y0 - y1);

      const pPts = [
        [0, 6.2],
        [30, 8.1],
        [150, 7.8],
        [700, 10.7],
        [2900, 13.7],
        [2900, 8.1],
        [5100, 10.3],
        [5100, 11.2],
        [6370, 11.3],
      ]
        .map(([d, v]) => `${mx(d).toFixed(1)},${my(v).toFixed(1)}`)
        .join(' ');
      const sPts = [
        [0, 3.6],
        [30, 4.5],
        [150, 4.2],
        [700, 5.9],
        [2900, 7.25],
        [2900, 0],
      ]
        .map(([d, v]) => `${mx(d).toFixed(1)},${my(v).toFixed(1)}`)
        .join(' ');

      return (
        <>
          <rect x={mx(0)} y={y1} width={mx(2900) - mx(0)} height={y0 - y1} className="fill-emerald-500/8" />
          <rect x={mx(2900)} y={y1} width={mx(5100) - mx(2900)} height={y0 - y1} className="fill-rose-500/12" />
          <rect x={mx(5100)} y={y1} width={mx(6370) - mx(5100)} height={y0 - y1} className="fill-amber-500/15" />

          <line x1={mx(2900)} y1={y1} x2={mx(2900)} y2={y0} stroke="#DC2626" strokeWidth="2" strokeDasharray="5 3" />
          <line x1={mx(5100)} y1={y1} x2={mx(5100)} y2={y0} stroke="#D97706" strokeWidth="2" strokeDasharray="5 3" />

          <text x={(mx(0) + mx(2900)) / 2} y={56} textAnchor="middle" className="fill-emerald-800 text-[10px] font-extrabold dark:fill-emerald-300">البرنس (صلب)</text>
          <text x={(mx(2900) + mx(5100)) / 2} y={56} textAnchor="middle" className="fill-rose-800 text-[10px] font-extrabold dark:fill-rose-300">نواة خارجية (سائلة)</text>
          <text x={(mx(5100) + mx(6370)) / 2} y={56} textAnchor="middle" className="fill-amber-900 text-[10px] font-extrabold dark:fill-amber-300">بذرة صلبة</text>

          {[0, 2900, 5100, 6370].map((km) => (
            <text key={km} x={mx(km)} y={y0 + 15} textAnchor="middle" direction="ltr" className="fill-stone-700 text-[10px] font-bold dark:fill-slate-300">
              {km} km
            </text>
          ))}
          <Axes graphId={id} yLabel="السرعة (km/s)" xLabel="العمق (km) — غوتنبرغ 2900 كم · ليمان 5100 كم" />

          <polyline points={pPts} fill="none" stroke="#2563EB" strokeWidth="3.2" strokeLinejoin="round" />
          <polyline points={sPts} fill="none" stroke="#7C3AED" strokeWidth="3.2" strokeLinejoin="round" />

          <rect x={110} y={76} width={116} height={22} rx={6} fill="#2563EB" />
          <text x={168} y={91} textAnchor="middle" fill="#FFFFFF" className="text-[10px] font-extrabold">P (صلب + سائل)</text>
          <rect x={110} y={160} width={112} height={22} rx={6} fill="#7C3AED" />
          <text x={166} y={175} textAnchor="middle" fill="#FFFFFF" className="text-[10px] font-extrabold">S (صلب فقط)</text>

          <rect x={mx(2900) + 12} y={156} width={160} height={26} rx={6} fill="#FEE2E2" stroke="#DC2626" strokeWidth="1.4" />
          <text x={mx(2900) + 92} y={173} textAnchor="middle" fill="#991B1B" className="text-[10px] font-extrabold">
            اختفاء S = 0 ⇐ نواة سائلة!
          </text>
        </>
      );
    }

    /* ========================================================================
     * 18. BENIOFF SUBDUCTION PLANE & HP/BT METAMORPHISM
     * ====================================================================== */
    case 'benioff_subduction': {
      return (
        <>
          <text x={320} y={24} textAnchor="middle" className="fill-stone-900 text-[11.5px] font-extrabold dark:fill-white">
            غوص الصفيحة المحيطية: مستوى بينيوف (0 ← 600 كم) والتحوّل HP/BT (طرح H₂O)
          </text>
          {/* Ocean */}
          <rect x={24} y={44} width={286} height={34} fill="#0EA5E9" fillOpacity="0.18" />
          <text x={160} y={64} textAnchor="middle" className="fill-sky-800 text-[10.5px] font-extrabold dark:fill-sky-300">
            محيط (صفيحة نازكا المحيطية)
          </text>
          {/* Subducting oceanic slab */}
          <path d="M 24 78 L 296 78 L 478 214 L 444 228 L 274 108 L 24 108 Z" fill="#0F766E" fillOpacity="0.85" />
          {/* Continental plate */}
          <path d="M 306 74 L 402 44 L 434 32 L 466 56 L 616 60 L 616 126 L 344 126 Z" fill="#92400E" fillOpacity="0.72" />
          {/* Andesitic Volcano */}
          <path d="M 424 44 L 434 20 L 444 44 Z" fill="#DC2626" />
          {/* Benioff seismic dots */}
          {[
            [302, 92],
            [340, 120],
            [378, 148],
            [416, 176],
            [452, 204],
          ].map(([cx, cy], i) => (
            <circle key={i} cx={cx} cy={cy} r="5" fill="#FACC15" stroke="#B45309" strokeWidth="1.8" />
          ))}
          {/* Rising H2O arrows */}
          <line x1={386} y1={142} x2={418} y2={88} stroke="#0EA5E9" strokeWidth="2.8" strokeDasharray="5 3" />
          <rect x={448} y={134} width={164} height={42} rx={8} className="fill-amber-50 stroke-amber-400 dark:fill-amber-950/90 dark:stroke-amber-600" />
          <text x={530} y={152} textAnchor="middle" className="fill-amber-950 text-[10px] font-extrabold dark:fill-amber-200">
            شيست أخضر ← أزرق ← إكلوجيت
          </text>
          <text x={530} y={168} textAnchor="middle" className="fill-sky-700 text-[9.5px] font-extrabold dark:fill-sky-300">
            طرح H₂O ← إماهة البيريدوتيت ← أنديزيت
          </text>
          <rect x={36} y={144} width={196} height={36} rx={8} className="fill-stone-100 stroke-stone-300 dark:fill-slate-800 dark:stroke-slate-600" />
          <text x={134} y={160} textAnchor="middle" className="fill-stone-900 text-[10px] font-extrabold dark:fill-white">
            بؤر زلزالية مائلة (مستوى بينيوف)
          </text>
          <text x={134} y={174} textAnchor="middle" direction="ltr" className="fill-amber-700 text-[9.5px] font-extrabold dark:fill-amber-300">
            0 km → 600 km
          </text>
        </>
      );
    }

    /* ========================================================================
     * 19. RIBOSOME FUNCTIONAL STRUCTURE (50S/30S · Sites P & A · ARNm · ARNt)
     * ====================================================================== */
    case 'ribosome_structure_svg': {
      return (
        <>
          <text x={320} y={24} textAnchor="middle" className="fill-stone-950 text-[12px] font-extrabold dark:fill-white">
            البنية الوظيفية للريبوزوم: تحت الوحدتين (الكبرى والصغرى) والموقعان P و A
          </text>

          {/* Large Subunit (تحت الوحدة الكبرى) */}
          <path
            d="M 165 142 C 155 62, 225 40, 320 40 C 415 40, 485 62, 475 142 Z"
            fill="#0D9488"
            fillOpacity="0.16"
            stroke="#0F766E"
            strokeWidth="2.4"
          />
          {/* Peptide exit tunnel */}
          <path
            d="M 272 78 C 266 56, 286 44, 304 42"
            fill="none"
            stroke="#D97706"
            strokeWidth="3"
            strokeDasharray="4 3"
          />
          {/* Nascent polypeptide beads */}
          {[
            [298, 42],
            [284, 48],
            [274, 58],
            [270, 72],
          ].map(([cx, cy], idx) => (
            <circle key={idx} cx={cx} cy={cy} r="5.5" fill="#F59E0B" stroke="#B45309" strokeWidth="1.5" />
          ))}

          {/* Site P (left cavity) & Site A (right cavity) */}
          <rect x={232} y={76} width={76} height={62} rx={12} fill="#FEF3C7" stroke="#D97706" strokeWidth="2" />
          <text x={270} y={96} textAnchor="middle" className="fill-amber-950 text-[11px] font-extrabold">
            الموقع P
          </text>
          <text x={270} y={112} textAnchor="middle" className="fill-amber-900 text-[9px] font-bold">
            السلسلة البيبتيدية
          </text>
          <text x={270} y={128} textAnchor="middle" direction="ltr" className="fill-amber-800 text-[9px] font-extrabold">
            ARNt-Peptide
          </text>

          <rect x={332} y={76} width={76} height={62} rx={12} fill="#E0F2FE" stroke="#0284C7" strokeWidth="2" />
          <text x={370} y={96} textAnchor="middle" className="fill-sky-950 text-[11px] font-extrabold">
            الموقع A
          </text>
          <text x={370} y={112} textAnchor="middle" className="fill-sky-900 text-[9px] font-bold">
            حمض أميني جديد
          </text>
          <text x={370} y={128} textAnchor="middle" direction="ltr" className="fill-sky-800 text-[9px] font-extrabold">
            ARNt-AA (ATP)
          </text>

          {/* Small Subunit (تحت الوحدة الصغرى) */}
          <path
            d="M 185 162 C 185 206, 235 216, 320 216 C 405 216, 455 206, 455 162 Z"
            fill="#0284C7"
            fillOpacity="0.14"
            stroke="#0369A1"
            strokeWidth="2.4"
          />

          {/* ARNm Strand 5' -> 3' */}
          <line x1={62} y1={152} x2={578} y2={152} stroke="#E11D48" strokeWidth="4" strokeLinecap="round" />
          <text x={46} y={156} textAnchor="middle" direction="ltr" className="fill-rose-700 text-[11px] font-extrabold dark:fill-rose-400">
            5&apos;
          </text>
          <text x={594} y={156} textAnchor="middle" direction="ltr" className="fill-rose-700 text-[11px] font-extrabold dark:fill-rose-400">
            3&apos;
          </text>

          {/* Codon markers under P and A */}
          <rect x={246} y={145} width={48} height={15} rx={4} fill="#E11D48" />
          <text x={270} y={156} textAnchor="middle" direction="ltr" fill="#FFFFFF" className="text-[9.5px] font-extrabold">
            AUG
          </text>
          <rect x={346} y={145} width={48} height={15} rx={4} fill="#0284C7" />
          <text x={370} y={156} textAnchor="middle" direction="ltr" fill="#FFFFFF" className="text-[9.5px] font-extrabold">
            UUU
          </text>

          {/* Reading direction arrow */}
          <line x1={262} y1={229} x2={378} y2={229} stroke="#0F766E" strokeWidth="2.2" markerEnd={`url(#arrow-${id})`} />
          <text x={320} y={242} textAnchor="middle" className="fill-teal-800 text-[9.5px] font-extrabold dark:fill-teal-300">
            اتجاه القراءة والترجمة على خيط ARNm (5&apos; → 3&apos;)
          </text>

          {/* Side Labels */}
          <rect x={18} y={54} width={132} height={42} rx={8} className="fill-teal-50 stroke-teal-300 dark:fill-teal-950/90 dark:stroke-teal-600" />
          <text x={84} y={72} textAnchor="middle" className="fill-teal-900 text-[10px] font-extrabold dark:fill-teal-200">
            تحت الوحدة الكبرى
          </text>
          <text x={84} y={87} textAnchor="middle" className="fill-teal-700 text-[9px] font-bold dark:fill-teal-300">
            50S (بدائيات) · نفق الخروج
          </text>

          <rect x={490} y={54} width={132} height={42} rx={8} className="fill-amber-50 stroke-amber-300 dark:fill-amber-950/90 dark:stroke-amber-600" />
          <text x={556} y={72} textAnchor="middle" className="fill-amber-900 text-[10px] font-extrabold dark:fill-amber-200">
            شحن ARNt (تنشيط)
          </text>
          <text x={556} y={87} textAnchor="middle" className="fill-amber-800 text-[9px] font-bold dark:fill-amber-300">
            إنزيم نوعي + طاقة ATP
          </text>

          <rect x={18} y={176} width={144} height={36} rx={8} className="fill-sky-50 stroke-sky-300 dark:fill-sky-950/90 dark:stroke-sky-600" />
          <text x={90} y={192} textAnchor="middle" className="fill-sky-900 text-[10px] font-extrabold dark:fill-sky-200">
            تحت الوحدة الصغرى (30S)
          </text>
          <text x={90} y={205} textAnchor="middle" className="fill-sky-800 text-[9px] font-bold dark:fill-sky-300">
            تثبيت وقراءة خيط ARNm
          </text>

          <rect x={478} y={176} width={144} height={36} rx={8} className="fill-rose-50 stroke-rose-300 dark:fill-rose-950/90 dark:stroke-rose-600" />
          <text x={550} y={192} textAnchor="middle" className="fill-rose-900 text-[10px] font-extrabold dark:fill-rose-200">
            خيط ARNm (رامزات)
          </text>
          <text x={550} y={205} textAnchor="middle" className="fill-rose-800 text-[9px] font-bold dark:fill-rose-300">
            تكامل رامزة ↔ رامزة مضادة
          </text>
        </>
      );
    }

    /* ========================================================================
     * 19b. U2 — FOUR LEVELS OF PROTEIN STRUCTURE (1° -> 2° -> 3° -> 4°)
     * ====================================================================== */
    case 'protein_four_levels_svg': {
      const cols = [
        {
          x: 472,
          num: '1° الأولية',
          sub: 'تتابع خطي لأحماض أمينية',
          bond: 'روابط بيبتيدية تكافؤية',
          accent: '#0284C7',
          bgClass: 'fill-sky-50 stroke-sky-300 dark:fill-sky-950/80 dark:stroke-sky-600',
        },
        {
          x: 320,
          num: '2° الثانوية',
          sub: 'انطواء حلزون α / صفائح β',
          bond: 'روابط هيدروجينية',
          accent: '#0D9488',
          bgClass: 'fill-teal-50 stroke-teal-300 dark:fill-teal-950/80 dark:stroke-teal-600',
        },
        {
          x: 168,
          num: '3° الثالثية',
          sub: 'بنية فراغية وظيفية (سلسلة 1)',
          bond: '4 روابط (S-S، شاردية...)',
          accent: '#D97706',
          bgClass: 'fill-amber-50 stroke-amber-300 dark:fill-amber-950/80 dark:stroke-amber-600',
        },
        {
          x: 16,
          num: '4° الرابعية',
          sub: 'تجمّع عدة سلاسل (تحت وحدات)',
          bond: 'مثال: الهيموغلوبين (4 سلاسل)',
          accent: '#7C3AED',
          bgClass: 'fill-violet-50 stroke-violet-300 dark:fill-violet-950/80 dark:stroke-violet-600',
        },
      ];
      return (
        <>
          <text x={320} y={24} textAnchor="middle" className="fill-stone-950 text-[12px] font-extrabold dark:fill-white">
            المستويات البنائية الأربعة للبروتين (من اليمين إلى اليسار: تزايد التعقيد الفراغي)
          </text>

          {cols.map((c, idx) => (
            <g key={c.num}>
              <rect x={c.x} y={40} width={140} height={156} rx={12} className={c.bgClass} strokeWidth="1.8" />
              <rect x={c.x + 14} y={48} width={112} height={22} rx={6} fill={c.accent} />
              <text x={c.x + 70} y={63} textAnchor="middle" fill="#FFFFFF" className="text-[10.5px] font-extrabold">
                {c.num}
              </text>

              {/* Mini schematic inside each card */}
              {idx === 0 && (
                <g>
                  <line x1={c.x + 22} y1={104} x2={c.x + 118} y2={104} stroke="#0284C7" strokeWidth="3" />
                  {[0, 1, 2, 3, 4].map((b) => (
                    <circle key={b} cx={c.x + 26 + b * 22} cy={104} r={7} fill={b % 2 === 0 ? '#0284C7' : '#38BDF8'} />
                  ))}
                </g>
              )}
              {idx === 1 && (
                <g>
                  <path
                    d={`M ${c.x + 22} 112 C ${c.x + 34} 84, ${c.x + 48} 84, ${c.x + 56} 112 C ${c.x + 64} 136, ${c.x + 78} 136, ${c.x + 86} 112 C ${c.x + 94} 84, ${c.x + 108} 84, ${c.x + 118} 112`}
                    fill="none"
                    stroke="#0D9488"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                  <line x1={c.x + 38} y1={94} x2={c.x + 70} y2={94} stroke="#F59E0B" strokeWidth="2" strokeDasharray="3 2" />
                  <line x1={c.x + 70} y1={124} x2={c.x + 102} y2={124} stroke="#F59E0B" strokeWidth="2" strokeDasharray="3 2" />
                </g>
              )}
              {idx === 2 && (
                <g>
                  <path
                    d={`M ${c.x + 28} 118 C ${c.x + 24} 82, ${c.x + 76} 76, ${c.x + 74} 106 C ${c.x + 72} 134, ${c.x + 116} 130, ${c.x + 112} 96 C ${c.x + 108} 78, ${c.x + 52} 88, ${c.x + 44} 122`}
                    fill="none"
                    stroke="#D97706"
                    strokeWidth="4.2"
                    strokeLinecap="round"
                  />
                  <line x1={c.x + 48} y1={96} x2={c.x + 96} y2={96} stroke="#E11D48" strokeWidth="2.4" />
                  <text x={c.x + 72} y={92} textAnchor="middle" direction="ltr" className="fill-rose-700 text-[8.5px] font-extrabold dark:fill-rose-300">
                    S–S
                  </text>
                </g>
              )}
              {idx === 3 && (
                <g>
                  <circle cx={c.x + 52} cy={96} r={16} fill="#7C3AED" fillOpacity="0.28" stroke="#7C3AED" strokeWidth="2.4" />
                  <circle cx={c.x + 88} cy={96} r={16} fill="#0D9488" fillOpacity="0.28" stroke="#0D9488" strokeWidth="2.4" />
                  <circle cx={c.x + 54} cy={120} r={15} fill="#0284C7" fillOpacity="0.28" stroke="#0284C7" strokeWidth="2.4" />
                  <circle cx={c.x + 86} cy={120} r={15} fill="#D97706" fillOpacity="0.28" stroke="#D97706" strokeWidth="2.4" />
                </g>
              )}

              <text x={c.x + 70} y={156} textAnchor="middle" className="fill-stone-900 text-[9.5px] font-extrabold dark:fill-white">
                {c.sub}
              </text>
              <text x={c.x + 70} y={176} textAnchor="middle" className="fill-stone-600 text-[8.5px] font-bold dark:fill-slate-300">
                {c.bond}
              </text>
            </g>
          ))}

          {/* Progression arrows RTL */}
          {[464, 312, 160].map((ax) => (
            <text key={ax} x={ax} y={114} textAnchor="middle" className="fill-stone-500 text-[14px] font-black dark:fill-slate-400">
              ←
            </text>
          ))}

          <rect x={16} y={208} width={608} height={28} rx={8} className="fill-stone-100 stroke-stone-300 dark:fill-slate-900 dark:stroke-slate-700" />
          <text x={320} y={226} textAnchor="middle" className="fill-teal-900 text-[10px] font-extrabold dark:fill-teal-200">
            قاعدة أنفينسن (ONEC): تتابع الأحماض الأمينية (1°) يحدّد البنية الفراغية (3°/4°) ← البنية الفراغية تحدّد الوظيفة
          </text>
        </>
      );
    }

    /* ========================================================================
     * 19c. U2 — FOUR STABILIZING BONDS OF TERTIARY STRUCTURE
     * ====================================================================== */
    case 'protein_tertiary_bonds_svg': {
      return (
        <>
          <text x={320} y={24} textAnchor="middle" className="fill-stone-950 text-[12px] font-extrabold dark:fill-white">
            الروابط الأربع المثبّتة للبنية الفراغية الثالثية للبروتين (منهاج 3 ثانوي)
          </text>

          {/* Folded polypeptide backbone in center */}
          <path
            d="M 168 188 C 162 110, 214 58, 286 68 C 344 76, 336 138, 396 138 C 446 138, 474 96, 468 64 C 464 46, 420 50, 412 86 C 402 132, 472 152, 456 188 C 436 218, 224 218, 188 184"
            fill="none"
            stroke="#0F766E"
            strokeWidth="5.5"
            strokeLinecap="round"
            opacity="0.85"
          />

          {/* 1. Disulfide bridge S-S */}
          <line x1={236} y1={82} x2={326} y2={82} stroke="#E11D48" strokeWidth="3" />
          <circle cx={236} cy={82} r={5} fill="#E11D48" />
          <circle cx={326} cy={82} r={5} fill="#E11D48" />
          <rect x={16} y={44} width={174} height={50} rx={10} className="fill-rose-50 stroke-rose-300 dark:fill-rose-950/85 dark:stroke-rose-600" />
          <text x={103} y={63} textAnchor="middle" className="fill-rose-900 text-[10.5px] font-extrabold dark:fill-rose-200">
            1. جسر ثنائي الكبريت (S–S)
          </text>
          <text x={103} y={81} textAnchor="middle" className="fill-rose-700 text-[9px] font-bold dark:fill-rose-300">
            رابطة تكافؤية قوية بين Cys و Cys
          </text>

          {/* 2. Ionic bond (+/-) */}
          <line x1={408} y1={78} x2={464} y2={78} stroke="#2563EB" strokeWidth="2.6" strokeDasharray="4 3" />
          <rect x={450} y={44} width={174} height={50} rx={10} className="fill-blue-50 stroke-blue-300 dark:fill-blue-950/85 dark:stroke-blue-600" />
          <text x={537} y={63} textAnchor="middle" className="fill-blue-900 text-[10.5px] font-extrabold dark:fill-blue-200">
            2. رابطة شاردية (COO⁻···NH₃⁺)
          </text>
          <text x={537} y={81} textAnchor="middle" className="fill-blue-700 text-[9px] font-bold dark:fill-blue-300">
            بين جذور مشحونة · تتأثر بتغيّر الـ pH
          </text>

          {/* 3. Hydrogen bond */}
          <line x1={222} y1={154} x2={342} y2={154} stroke="#0D9488" strokeWidth="2.6" strokeDasharray="3 3" />
          <rect x={16} y={134} width={174} height={50} rx={10} className="fill-teal-50 stroke-teal-300 dark:fill-teal-950/85 dark:stroke-teal-600" />
          <text x={103} y={153} textAnchor="middle" className="fill-teal-900 text-[10.5px] font-extrabold dark:fill-teal-200">
            3. رابطة هيدروجينية (H···O)
          </text>
          <text x={103} y={171} textAnchor="middle" className="fill-teal-700 text-[9px] font-bold dark:fill-teal-300">
            رابطة ضعيفة تثبّت الانطواء الثانوي والثالثي
          </text>

          {/* 4. Hydrophobic interaction */}
          <ellipse cx={392} cy={172} rx={26} ry={14} fill="#F59E0B" fillOpacity="0.28" stroke="#D97706" strokeWidth="2" strokeDasharray="4 2" />
          <rect x={450} y={134} width={174} height={50} rx={10} className="fill-amber-50 stroke-amber-300 dark:fill-amber-950/85 dark:stroke-amber-600" />
          <text x={537} y={153} textAnchor="middle" className="fill-amber-900 text-[10.5px] font-extrabold dark:fill-amber-200">
            4. تجاذب الجذور الكارهة للماء
          </text>
          <text x={537} y={171} textAnchor="middle" className="fill-amber-800 text-[9px] font-bold dark:fill-amber-300">
            تتجمع نحو الداخل · تتخرب بالحرارة
          </text>

          <rect x={48} y={208} width={544} height={28} rx={8} className="fill-stone-100 stroke-stone-300 dark:fill-slate-900 dark:stroke-slate-700" />
          <text x={320} y={226} textAnchor="middle" className="fill-stone-800 text-[10px] font-extrabold dark:fill-slate-200">
            تنشأ الروابط بين جذور (R) أحماض أمينية متباعدة خطياً ومتقاربة فراغياً لتثبيت البنية الوظيفية
          </text>
        </>
      );
    }

    /* ========================================================================
     * 19d. U2 — AMINO ACID FORMULA & PEPTIDE BOND FORMATION (-CO-NH- + H2O)
     * ====================================================================== */
    case 'peptide_bond_formation_svg': {
      return (
        <>
          <text x={320} y={24} textAnchor="middle" className="fill-stone-950 text-[12px] font-extrabold dark:fill-white">
            الصيغة العامة للحمض الأميني وتشكّل الرابطة البيبتيدية بالتكثيف (طرح H₂O)
          </text>

          {/* Left: AA1 */}
          <rect x={22} y={48} width={170} height={88} rx={12} className="fill-sky-50 stroke-sky-300 dark:fill-sky-950/80 dark:stroke-sky-600" strokeWidth="1.8" />
          <text x={107} y={67} textAnchor="middle" className="fill-sky-900 text-[10px] font-extrabold dark:fill-sky-200">
            حمض أميني (1)
          </text>
          <text x={107} y={94} textAnchor="middle" direction="ltr" className="fill-stone-950 text-[12px] font-extrabold dark:fill-white">
            H₂N – CH(R₁) – COOH
          </text>
          <text x={107} y={118} textAnchor="middle" className="fill-sky-700 text-[9px] font-bold dark:fill-sky-300">
            مجموعة أمينية (قاعدية) + كربوكسيلية (حامضية)
          </text>

          {/* Plus sign */}
          <text x={208} y={96} textAnchor="middle" className="fill-stone-700 text-[16px] font-black dark:fill-slate-300">
            +
          </text>

          {/* Middle: AA2 */}
          <rect x={224} y={48} width={154} height={88} rx={12} className="fill-teal-50 stroke-teal-300 dark:fill-teal-950/80 dark:stroke-teal-600" strokeWidth="1.8" />
          <text x={301} y={67} textAnchor="middle" className="fill-teal-900 text-[10px] font-extrabold dark:fill-teal-200">
            حمض أميني (2)
          </text>
          <text x={301} y={94} textAnchor="middle" direction="ltr" className="fill-stone-950 text-[12px] font-extrabold dark:fill-white">
            H₂N – CH(R₂) – COOH
          </text>
          <text x={301} y={118} textAnchor="middle" className="fill-teal-700 text-[9px] font-bold dark:fill-teal-300">
            الجذر (R) يحدّد صنف الحمض الأميني
          </text>

          {/* Reaction Arrow */}
          <line x1={386} y1={92} x2={428} y2={92} stroke="#0F766E" strokeWidth="2.8" markerEnd={`url(#arrow-${id})`} />
          <text x={407} y={80} textAnchor="middle" direction="ltr" className="fill-rose-600 text-[9.5px] font-extrabold dark:fill-rose-400">
            - H₂O
          </text>

          {/* Right: Dipeptide with highlighted peptide bond */}
          <rect x={436} y={48} width={186} height={88} rx={12} className="fill-amber-50 stroke-amber-400 dark:fill-amber-950/80 dark:stroke-amber-600" strokeWidth="2" />
          <text x={529} y={67} textAnchor="middle" className="fill-amber-900 text-[10px] font-extrabold dark:fill-amber-200">
            ثنائي بيبتيد + جزيئة ماء
          </text>
          <rect x={496} y={77} width={58} height={22} rx={5} fill="#E11D48" fillOpacity="0.16" stroke="#E11D48" strokeWidth="1.5" />
          <text x={529} y={93} textAnchor="middle" direction="ltr" className="fill-stone-950 text-[11px] font-extrabold dark:fill-white">
            H₂N-CH(R₁)-CO-NH-CH(R₂)-COOH
          </text>
          <text x={529} y={118} textAnchor="middle" className="fill-rose-700 text-[9.5px] font-extrabold dark:fill-rose-300">
            الرابطة البيبتيدية (–CO–NH–) + H₂O
          </text>

          {/* Bottom Summary Cards: 3 Classes of 20 Amino Acids */}
          <rect x={22} y={154} width={192} height={74} rx={10} className="fill-rose-50 stroke-rose-200 dark:fill-rose-950/60 dark:stroke-rose-700" />
          <text x={118} y={175} textAnchor="middle" className="fill-rose-900 text-[10px] font-extrabold dark:fill-rose-200">
            أحماض أمينية حامضية (2)
          </text>
          <text x={118} y={194} textAnchor="middle" className="fill-stone-700 text-[9px] font-bold dark:fill-slate-300">
            تضم COOH إضافية في الجذر R
          </text>
          <text x={118} y={212} textAnchor="middle" direction="ltr" className="fill-rose-700 text-[9.5px] font-extrabold dark:fill-rose-300">
            Glu (pHi ≈ 3.2) · Asp (pHi ≈ 2.8)
          </text>

          <rect x={224} y={154} width={192} height={74} rx={10} className="fill-stone-100 stroke-stone-300 dark:fill-slate-900 dark:stroke-slate-700" />
          <text x={320} y={175} textAnchor="middle" className="fill-stone-900 text-[10px] font-extrabold dark:fill-white">
            أحماض أمينية متعادلة (15)
          </text>
          <text x={320} y={194} textAnchor="middle" className="fill-stone-700 text-[9px] font-bold dark:fill-slate-300">
            جذر R غير متأين (لا COOH ولا NH₂)
          </text>
          <text x={320} y={212} textAnchor="middle" direction="ltr" className="fill-teal-700 text-[9.5px] font-extrabold dark:fill-teal-300">
            Ala · Gly · Val · Cys (pHi ≈ 6)
          </text>

          <rect x={426} y={154} width={196} height={74} rx={10} className="fill-blue-50 stroke-blue-200 dark:fill-blue-950/60 dark:stroke-blue-700" />
          <text x={524} y={175} textAnchor="middle" className="fill-blue-900 text-[10px] font-extrabold dark:fill-blue-200">
            أحماض أمينية قاعدية (3)
          </text>
          <text x={524} y={194} textAnchor="middle" className="fill-stone-700 text-[9px] font-bold dark:fill-slate-300">
            تضم NH₂ إضافية في الجذر R
          </text>
          <text x={524} y={212} textAnchor="middle" direction="ltr" className="fill-blue-700 text-[9.5px] font-extrabold dark:fill-blue-300">
            Lys (pHi ≈ 9.7) · Arg · His
          </text>
        </>
      );
    }

    /* ========================================================================
     * 19e. U2 — AMPHOTERIC BEHAVIOR OF ALANINE AT pH = 2, pH = 6, pH = 12
     * ====================================================================== */
    case 'amphoteric_alanine_ph_svg': {
      const strips = [
        {
          y: 44,
          phLabel: 'pH = 2 (حامضي)',
          rule: 'pH < pHi ← سلوك قاعدة (يكتسب H⁺)',
          formula: '+H₃N–CH(CH₃)–COOH',
          spotX: 112,
          charge: '+1',
          color: '#2563EB',
        },
        {
          y: 104,
          phLabel: 'pH = 6 = pHi',
          rule: 'نقطة التعادل الكهربائي (Zwitterion)',
          formula: '+H₃N–CH(CH₃)–COO⁻',
          spotX: 255,
          charge: '0',
          color: '#0D9488',
        },
        {
          y: 164,
          phLabel: 'pH = 12 (قاعدي)',
          rule: 'pH > pHi ← سلوك حمض (يفقد H⁺)',
          formula: 'H₂N–CH(CH₃)–COO⁻',
          spotX: 398,
          charge: '-1',
          color: '#E11D48',
        },
      ];
      return (
        <>
          <text x={320} y={24} textAnchor="middle" className="fill-stone-950 text-[12px] font-extrabold dark:fill-white">
            السلوك الحمقلي (الأمفوتيري) للألانين (pHi = 6) عند pH = 2 و 6 و 12
          </text>

          {/* Electrode headers above electrophoresis strips */}
          <text x={72} y={39} textAnchor="middle" className="fill-blue-700 text-[10px] font-extrabold dark:fill-blue-300">
            القطب السالب (−)
          </text>
          <text x={255} y={39} textAnchor="middle" className="fill-stone-500 text-[9.5px] font-bold dark:fill-slate-400">
            المنتصف (خط الوضع)
          </text>
          <text x={436} y={39} textAnchor="middle" className="fill-rose-700 text-[10px] font-extrabold dark:fill-rose-300">
            القطب الموجب (+)
          </text>

          {strips.map((s) => (
            <g key={s.phLabel}>
              {/* Paper strip */}
              <rect x={54} y={s.y} width={402} height={46} rx={10} className="fill-stone-100 stroke-stone-300 dark:fill-slate-900 dark:stroke-slate-700" />
              <line x1={255} y1={s.y} x2={255} y2={s.y + 46} stroke="#94A3B8" strokeWidth="1.4" strokeDasharray="4 3" />

              {/* Migrated spot */}
              <circle cx={s.spotX} cy={s.y + 23} r={14} fill={s.color} />
              <text x={s.spotX} y={s.y + 27} textAnchor="middle" direction="ltr" fill="#FFFFFF" className="text-[10px] font-extrabold">
                {s.charge}
              </text>

              {/* Formula inside strip (non-overlapping opposite side or right card) */}
              <text
                x={s.spotX < 200 ? 344 : s.spotX > 320 ? 156 : 146}
                y={s.y + 27}
                textAnchor="middle"
                direction="ltr"
                className="fill-stone-800 text-[10px] font-extrabold dark:fill-slate-200"
              >
                {s.formula}
              </text>

              {/* Right info badge */}
              <rect x={466} y={s.y} width={158} height={46} rx={10} fill={s.color} fillOpacity="0.12" stroke={s.color} strokeWidth="1.4" />
              <text x={545} y={s.y + 19} textAnchor="middle" fill={s.color} className="text-[10.5px] font-extrabold">
                {s.phLabel}
              </text>
              <text x={545} y={s.y + 36} textAnchor="middle" className="fill-stone-700 text-[8.5px] font-bold dark:fill-slate-300">
                {s.rule}
              </text>
            </g>
          ))}

          <rect x={54} y={216} width={570} height={22} rx={6} className="fill-teal-50 stroke-teal-300 dark:fill-teal-950/60 dark:stroke-teal-700" />
          <text x={339} y={231} textAnchor="middle" className="fill-teal-900 text-[9.5px] font-extrabold dark:fill-teal-200">
            الخلاصة: الأحماض الأمينية مركّبات حمقلية تتغيّر شحنتها الإجمالية حسب درجة pH الوسط مقارنة بـ pHi
          </text>
        </>
      );
    }

    /* ========================================================================
     * 20. BAC OFFICIAL WEIGHTING (5 + 7 + 8 = 20 pts)
     * ====================================================================== */
    case 'bac_strategy_weights':
    default: {
      const segments = [
        { title: 'التمرين 1', pts: '5 نقاط (25%)', sub: 'استرجاع + نص علمي', x: 32, w: 144, color: '#0284C7' },
        { title: 'التمرين 2', pts: '7 نقاط (35%)', sub: 'استدلال علمي (وثيقتان)', x: 186, w: 192, color: '#0D9488' },
        { title: 'التمرين 3 (الحاسم)', pts: '8 نقاط (40%)', sub: 'مسعى علمي · فرضيات · مصادقة · نص/رسم', x: 388, w: 220, color: '#D97706' },
      ];
      return (
        <>
          <text x={320} y={32} textAnchor="middle" className="fill-stone-950 text-[12.5px] font-extrabold dark:fill-white">
            هيكلة موضوع بكالوريا علوم الطبيعة والحياة (20 نقطة · 4 ساعات و30 د)
          </text>
          {segments.map((s) => (
            <g key={s.title}>
              <rect x={s.x} y={56} width={s.w} height={116} rx={12} fill={s.color} fillOpacity="0.14" stroke={s.color} strokeWidth="2.4" />
              <rect x={s.x + 12} y={68} width={s.w - 24} height={26} rx={7} fill={s.color} />
              <text x={s.x + s.w / 2} y={85} textAnchor="middle" fill="#FFFFFF" className="text-[11px] font-extrabold">
                {s.title}
              </text>
              <text x={s.x + s.w / 2} y={120} textAnchor="middle" fill={s.color} className="text-[14px] font-extrabold">
                {s.pts}
              </text>
              <text x={s.x + s.w / 2} y={148} textAnchor="middle" className="fill-stone-700 text-[10px] font-bold dark:fill-slate-300">
                {s.sub}
              </text>
            </g>
          ))}
          <rect x={32} y={188} width={576} height={36} rx={9} className="fill-stone-100 stroke-stone-300 dark:fill-slate-900 dark:stroke-slate-700" />
          <text x={320} y={210} textAnchor="middle" className="fill-stone-800 text-[11px] font-extrabold dark:fill-slate-200">
            القاعدة الذهبية في 15 دقيقة الأولى: اختر الموضوع الذي تفهم تمرينه الثالث (8ن = 40%) بوضوح!
          </text>
        </>
      );
    }
  }
}
