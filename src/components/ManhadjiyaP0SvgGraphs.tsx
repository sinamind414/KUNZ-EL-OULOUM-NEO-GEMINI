// src/components/ManhadjiyaP0SvgGraphs.tsx
// Bespoke publication-grade SVG scientific curves, oscilloscopes, bar charts,
// agarose diffusion gels, and genetic schematics tailored to the exact numbers
// of the Manhadjiya P0 exercises (zero generic placeholders, full RTL Arabic & dark mode).

import type { P0CustomGraphId } from '../lib/manhadjiyaP0Visuals';
import { ZoomableVisualFrame } from './ScientificZoomLightbox';

interface ManhadjiyaP0SvgGraphsProps {
  graphId: P0CustomGraphId;
  titleAr?: string;
  /** Set to false when the parent already provides its own zoom lightbox. */
  zoomable?: boolean;
}

const FONT = '"Noto Kufi Arabic", "Work Sans", system-ui, sans-serif';

export function ManhadjiyaP0SvgGraphs({
  graphId,
  titleAr,
  zoomable = true,
}: ManhadjiyaP0SvgGraphsProps) {
  const svg = (
    <svg
      direction="ltr"
      viewBox="0 0 640 245"
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={titleAr ?? 'وثيقة علمية مرفقة للتمرين'}
      className="h-auto max-h-[235px] w-full select-none"
      style={{ fontFamily: FONT, direction: 'ltr' }}
    >
      <defs>
        <marker
          id={`p0-arrow-${graphId}`}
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

      {renderP0Body(graphId)}
    </svg>
  );

  if (!zoomable) return svg;

  return (
    <ZoomableVisualFrame
      labelAr={titleAr ?? 'وثيقة علمية'}
      testId="manhadjiya-p0-svg-graph"
      className="w-full"
    >
      {svg}
    </ZoomableVisualFrame>
  );
}

function P0Axes({
  graphId,
  x0 = 66,
  x1 = 602,
  y0 = 198,
  y1 = 38,
  yLabel,
  xLabel,
}: {
  graphId: P0CustomGraphId;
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
        markerEnd={`url(#p0-arrow-${graphId})`}
      />
      <line
        x1={x0}
        y1={y0}
        x2={x1 + 12}
        y2={y0}
        stroke="currentColor"
        strokeWidth="2"
        markerEnd={`url(#p0-arrow-${graphId})`}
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

function renderP0Body(id: P0CustomGraphId) {
  switch (id) {
    /* 1. RIFAMPICINE EXACT CURVE: 0->100%, 2->45%, 8->5% */
    case 'rifampicin_u_curve': {
      const x0 = 66, x1 = 590, y0 = 198, y1 = 42;
      const mx = (c: number) => x0 + (c / 10) * (x1 - x0);
      const my = (p: number) => y0 - (p / 110) * (y0 - y1);
      const pts: [number, number][] = [[0, 100], [2, 45], [5, 16], [8, 5]];
      return (
        <>
          {[0, 25, 50, 75, 100].map((v) => (
            <g key={v}>
              <line x1={x0} y1={my(v)} x2={x1} y2={my(v)} className="stroke-stone-200 dark:stroke-slate-800" strokeDasharray="4 4" />
              <text x={x0 - 8} y={my(v) + 4} textAnchor="end" direction="ltr" className="fill-stone-600 text-[10px] font-bold dark:fill-slate-400">
                {v}%
              </text>
            </g>
          ))}
          {[0, 2, 4, 6, 8].map((c) => (
            <text key={c} x={mx(c)} y={y0 + 15} textAnchor="middle" direction="ltr" className="fill-stone-600 text-[10px] font-bold dark:fill-slate-400">
              {c}
            </text>
          ))}
          <P0Axes graphId={id} yLabel="نسبة دمج اليوريدين المشع U* (%)" xLabel="تركيز الريفاميسين (µg/mL)" />
          <path
            d={`M ${mx(0)} ${my(100)} Q ${mx(1.1)} ${my(68)}, ${mx(2)} ${my(45)} T ${mx(5)} ${my(16)} L ${mx(8)} ${my(5)}`}
            fill="none"
            stroke="#0D9488"
            strokeWidth="3.4"
            strokeLinecap="round"
          />
          {pts.map(([c, p]) => (
            <g key={c}>
              <circle cx={mx(c)} cy={my(p)} r="5" className="fill-white stroke-teal-700 dark:fill-slate-950 dark:stroke-teal-400" strokeWidth="2.6" />
              {(c === 0 || c === 2 || c === 8) && (
                <g>
                  <rect x={mx(c) + (c === 0 ? 10 : -46)} y={my(p) - 24} width="92" height="19" rx="5" className="fill-teal-50 stroke-teal-300 dark:fill-teal-950/90 dark:stroke-teal-600" />
                  <text x={mx(c) + (c === 0 ? 56 : 0)} y={my(p) - 11} textAnchor="middle" direction="ltr" className="fill-teal-900 text-[9.5px] font-extrabold dark:fill-teal-200">
                    {c} µg/mL → {p}%
                  </text>
                </g>
              )}
            </g>
          ))}
        </>
      );
    }

    /* 2. ENZYME VMAX MICHAELIS-MENTEN CURVE: 0->10:60, 25->60:80 */
    case 'enzyme_vmax_curve': {
      const x0 = 66, x1 = 594, y0 = 198, y1 = 42;
      const mx = (s: number) => x0 + (s / 65) * (x1 - x0);
      const my = (v: number) => y0 - (v / 100) * (y0 - y1);
      return (
        <>
          <rect x={mx(25)} y={y1} width={mx(60) - mx(25)} height={y0 - y1} className="fill-amber-400/10" />
          <line x1={x0} y1={my(80)} x2={mx(60)} y2={my(80)} stroke="#D97706" strokeWidth="1.5" strokeDasharray="5 4" />
          {[0, 20, 40, 60, 80].map((v) => (
            <g key={v}>
              <line x1={x0} y1={my(v)} x2={x1} y2={my(v)} className="stroke-stone-200 dark:stroke-slate-800" strokeDasharray="4 4" />
              <text x={x0 - 8} y={my(v) + 4} textAnchor="end" direction="ltr" className="fill-stone-600 text-[10px] font-bold dark:fill-slate-400">
                {v}
              </text>
            </g>
          ))}
          {[0, 10, 25, 40, 60].map((s) => (
            <text key={s} x={mx(s)} y={y0 + 15} textAnchor="middle" direction="ltr" className="fill-stone-600 text-[10px] font-bold dark:fill-slate-400">
              {s}
            </text>
          ))}
          <P0Axes graphId={id} yLabel="السرعة الابتدائية Vi (و.إ)" xLabel="تركيز الركيزة [الغلوكوز] (mmol/L)" />
          <path
            d={`M ${mx(0)} ${my(0)} Q ${mx(5)} ${my(42)}, ${mx(10)} ${my(60)} Q ${mx(16)} ${my(75)}, ${mx(25)} ${my(80)} L ${mx(60)} ${my(80)}`}
            fill="none"
            stroke="#0284C7"
            strokeWidth="3.4"
            strokeLinecap="round"
          />
          {([[0, 0], [10, 60], [25, 80], [60, 80]] as [number, number][]).map(([s, v]) => (
            <circle key={s} cx={mx(s)} cy={my(v)} r="4.8" className="fill-white stroke-sky-600 dark:fill-slate-950 dark:stroke-sky-400" strokeWidth="2.5" />
          ))}
          <rect x={mx(32)} y={my(80) - 28} width="150" height="22" rx="6" fill="#D97706" />
          <text x={mx(32) + 75} y={my(80) - 13} textAnchor="middle" fill="#FFFFFF" className="text-[10px] font-extrabold">
            ثبات أعظمي Vmax = 80 (ت شبّع)
          </text>
          <rect x={mx(10) + 10} y={my(60) + 4} width="102" height="20" rx="5" className="fill-sky-50 stroke-sky-300 dark:fill-sky-950/90 dark:stroke-sky-600" />
          <text x={mx(10) + 61} y={my(60) + 17} textAnchor="middle" direction="ltr" className="fill-sky-900 text-[9.5px] font-extrabold dark:fill-sky-200">
            10 mmol/L → Vi=60
          </text>
        </>
      );
    }

    /* 3. ANFINSEN DENATURATION BARS */
    case 'anfinsen_denaturation': {
      const bars = [
        { label: 'إنزيم طبيعي (شاهد)', sub: '4 جسور S-S سليمة', val: 100, color: '#059669' },
        { label: '+ يوريا و β-مركبتوإيثانول', sub: 'سلسلة ممددة (تفكيك الروابط)', val: 3, color: '#DC2626' },
        { label: 'بعد إزالة المادتين (غسيل)', sub: 'استعادة تلقائية للبنية', val: 96, color: '#0284C7' },
      ];
      return (
        <>
          <text x="320" y="24" textAnchor="middle" className="fill-stone-900 text-[12px] font-extrabold dark:fill-white">
            نتائج تجربة أنفينسن: نسبة نشاط إنزيم الريبونوكلياز (%)
          </text>
          {[0, 50, 100].map((v) => {
            const y = 185 - (v / 100) * 125;
            return (
              <g key={v}>
                <line x1="72" y1={y} x2="590" y2={y} className="stroke-stone-200 dark:stroke-slate-800" strokeDasharray="4 4" />
                <text x="64" y={y + 4} textAnchor="end" direction="ltr" className="fill-stone-500 text-[10px] font-bold dark:fill-slate-400">
                  {v}%
                </text>
              </g>
            );
          })}
          {bars.map((b, i) => {
            const cx = 160 + i * 170;
            const h = (b.val / 100) * 125;
            const y = 185 - h;
            return (
              <g key={b.label}>
                <rect x={cx - 42} y={y} width="84" height={Math.max(h, 5)} rx="7" fill={b.color} />
                <text x={cx} y={y - 7} textAnchor="middle" direction="ltr" className="fill-stone-900 text-[11px] font-extrabold dark:fill-white">
                  {b.val === 3 ? '0%' : `${b.val}%`}
                </text>
                <text x={cx} y="205" textAnchor="middle" className="fill-stone-900 text-[10.5px] font-extrabold dark:fill-slate-100">
                  {b.label}
                </text>
                <text x={cx} y="222" textAnchor="middle" className="fill-stone-500 text-[9.5px] font-bold dark:fill-slate-400">
                  {b.sub}
                </text>
              </g>
            );
          })}
        </>
      );
    }

    /* 4. PULSE CHASE RADIOACTIVE URIDINE: 5 min vs 25 min */
    case 'pulse_chase_bars': {
      const groups = [
        { time: 'بعد 5 دقائق (وسم قصير)', nuc: 92, cyto: 8, gx: 195 },
        { time: 'بعد 25 دقيقة (وسط عادي)', nuc: 15, cyto: 85, gx: 445 },
      ];
      return (
        <>
          <text x="320" y="24" textAnchor="middle" className="fill-stone-900 text-[12px] font-extrabold dark:fill-white">
            توزّع نسبة إشعاع اليوريدين (U*) بين النواة والهيولى
          </text>
          {/* Legend */}
          <rect x="200" y="34" width="12" height="12" rx="3" fill="#0D9488" />
          <text x="218" y="44" className="fill-stone-700 text-[10.5px] font-extrabold dark:fill-slate-300">النواة</text>
          <rect x="330" y="34" width="12" height="12" rx="3" fill="#D97706" />
          <text x="348" y="44" className="fill-stone-700 text-[10.5px] font-extrabold dark:fill-slate-300">الهيولى (السيتوبلازم)</text>

          {[0, 50, 100].map((v) => {
            const y = 195 - (v / 100) * 125;
            return (
              <g key={v}>
                <line x1="70" y1={y} x2="590" y2={y} className="stroke-stone-200 dark:stroke-slate-800" strokeDasharray="4 4" />
                <text x="62" y={y + 4} textAnchor="end" direction="ltr" className="fill-stone-500 text-[10px] font-bold dark:fill-slate-400">
                  {v}%
                </text>
              </g>
            );
          })}

          {groups.map((g) => {
            const hNuc = (g.nuc / 100) * 125;
            const hCyto = (g.cyto / 100) * 125;
            return (
              <g key={g.time}>
                <rect x={g.gx - 56} y={195 - hNuc} width="48" height={hNuc} rx="6" fill="#0D9488" />
                <text x={g.gx - 32} y={195 - hNuc - 6} textAnchor="middle" direction="ltr" className="fill-teal-800 text-[11px] font-extrabold dark:fill-teal-300">
                  {g.nuc}%
                </text>
                <rect x={g.gx + 8} y={195 - hCyto} width="48" height={hCyto} rx="6" fill="#D97706" />
                <text x={g.gx + 32} y={195 - hCyto - 6} textAnchor="middle" direction="ltr" className="fill-amber-800 text-[11px] font-extrabold dark:fill-amber-300">
                  {g.cyto}%
                </text>
                <text x={g.gx} y="216" textAnchor="middle" className="fill-stone-900 text-[11px] font-extrabold dark:fill-white">
                  {g.time}
                </text>
              </g>
            );
          })}
        </>
      );
    }

    /* 5. OUCHTERLONY AGAROSE GEL: 3 PERIPHERAL WELLS, ARC ONLY AT WELL 1 */
    case 'ouchterlony_tetanus': {
      return (
        <>
          <text x="320" y="24" textAnchor="middle" className="fill-stone-900 text-[12px] font-extrabold dark:fill-white">
            نتيجة اختبار الانتشار المناعي لأوشترلوني في هلام الأغاروز
          </text>
          {/* Petri dish */}
          <circle cx="240" cy="134" r="92" className="fill-sky-50/80 stroke-sky-300 dark:fill-slate-900 dark:stroke-sky-600" strokeWidth="2.5" />
          {/* Central Serum Well */}
          <circle cx="240" cy="134" r="19" className="fill-teal-700 dark:fill-teal-500" />
          <text x="240" y="138" textAnchor="middle" fill="#FFFFFF" className="text-[10px] font-extrabold">مصل</text>

          {/* Well 1 (Top - Tetanus toxin -> Precipitation Arc!) */}
          <circle cx="240" cy="70" r="14" className="fill-rose-600" />
          <text x="240" y="74" textAnchor="middle" fill="#FFFFFF" className="text-[10px] font-extrabold">1</text>
          {/* Crisp white/emerald precipitation arc between Central & Well 1 */}
          <path d="M 218 104 Q 240 94 262 104" fill="none" stroke="#059669" strokeWidth="4.2" strokeLinecap="round" />

          {/* Well 2 (Bottom-Left - No arc) */}
          <circle cx="182" cy="172" r="14" className="fill-stone-400 dark:fill-slate-600" />
          <text x="182" y="176" textAnchor="middle" fill="#FFFFFF" className="text-[10px] font-extrabold">2</text>

          {/* Well 3 (Bottom-Right - No arc) */}
          <circle cx="298" cy="172" r="14" className="fill-stone-400 dark:fill-slate-600" />
          <text x="298" y="176" textAnchor="middle" fill="#FFFFFF" className="text-[10px] font-extrabold">3</text>

          {/* Right-side clear Legend box */}
          <g className="text-[10.5px] font-extrabold">
            <rect x="366" y="54" width="248" height="156" rx="10" className="fill-stone-50 stroke-stone-200 dark:fill-slate-900 dark:stroke-slate-700" />
            <text x="598" y="78" textAnchor="end" className="fill-teal-800 dark:fill-teal-300">• الحفرة المركزية: مصل فأر محصّن ضد الكزاز</text>
            <text x="598" y="106" textAnchor="end" className="fill-emerald-800 dark:fill-emerald-300">• الحفرة (1): توكسين تكززي ← قوس ترسيب ✓</text>
            <text x="598" y="134" textAnchor="end" className="fill-stone-600 dark:fill-slate-400">• الحفرة (2): توكسين دفتيري ← لا ترسيب</text>
            <text x="598" y="162" textAnchor="end" className="fill-stone-600 dark:fill-slate-400">• الحفرة (3): ألبومين بقري ← لا ترسيب</text>
            <text x="598" y="192" textAnchor="end" className="fill-rose-700 dark:fill-rose-300">قوس الترسيب = تشكّل معقّد مناعي (Ac-Ag)</text>
          </g>
        </>
      );
    }

    /* 6. RICINE: ARNm 100% vs PROTEIN 5% */
    case 'ricin_mrna_protein': {
      const pairs = [
        { label: 'شاهد (بدون ريسين)', mrna: 100, prot: 100, cx: 195 },
        { label: '+ سمّ الريسين (Ricine)', mrna: 100, prot: 5, cx: 445 },
      ];
      return (
        <>
          <text x="320" y="24" textAnchor="middle" direction="rtl" className="fill-stone-900 text-[12px] font-extrabold dark:fill-white">
            تأثير سمّ الريسين على كمية ARNm الهيولي وتركيب البروتين (%)
          </text>
          <rect x="196" y="34" width="12" height="12" rx="3" fill="#0284C7" />
          <text x="214" y="44" className="fill-stone-700 text-[10.5px] font-extrabold dark:fill-slate-300">كمية ARNm في الهيولى</text>
          <rect x="380" y="34" width="12" height="12" rx="3" fill="#E11D48" />
          <text x="398" y="44" className="fill-stone-700 text-[10.5px] font-extrabold dark:fill-slate-300">نسبة تركيب البروتين</text>

          {[0, 50, 100].map((v) => {
            const y = 195 - (v / 100) * 122;
            return (
              <g key={v}>
                <line x1="70" y1={y} x2="590" y2={y} className="stroke-stone-200 dark:stroke-slate-800" strokeDasharray="4 4" />
                <text x="62" y={y + 4} textAnchor="end" direction="ltr" className="fill-stone-500 text-[10px] font-bold dark:fill-slate-400">
                  {v}%
                </text>
              </g>
            );
          })}
          {pairs.map((p) => {
            const hM = (p.mrna / 100) * 122;
            const hP = (p.prot / 100) * 122;
            return (
              <g key={p.label}>
                <rect x={p.cx - 56} y={195 - hM} width="48" height={hM} rx="6" fill="#0284C7" />
                <text x={p.cx - 32} y={195 - hM - 6} textAnchor="middle" direction="ltr" className="fill-sky-800 text-[11px] font-extrabold dark:fill-sky-300">
                  {p.mrna}%
                </text>
                <rect x={p.cx + 8} y={195 - hP} width="48" height={Math.max(hP, 7)} rx="6" fill="#E11D48" />
                <text x={p.cx + 32} y={195 - Math.max(hP, 7) - 6} textAnchor="middle" direction="ltr" className="fill-rose-700 text-[11px] font-extrabold dark:fill-rose-300">
                  {p.prot}%
                </text>
                <text x={p.cx} y="218" textAnchor="middle" className="fill-stone-900 text-[11px] font-extrabold dark:fill-white">
                  {p.label}
                </text>
              </g>
            );
          })}
        </>
      );
    }

    /* 7. ALPHA-BUNGAROTOXIN & TASSILINE-7 SYNAPSE BARS */
    case 'bungarotoxin_ppse':
    case 'tassiline_synapse_bars': {
      const isTass = id === 'tassiline_synapse_bars';
      const title = isTass
        ? 'تأثير سمّ «تاسيلين-7» على تحرير ACh وسعة كمون بعد المشبكي (PPSE)'
        : 'تأثير سمّ الألفا-بونغاروتوكسين على تحرير ACh و PPSE العضلي';
      const toxinLabel = isTass ? '+ سمّ تاسيلين-7' : '+ ألفا-بونغاروتوكسين';
      const ppseVal = isTass ? 8 : 0;
      return (
        <>
          <text x="320" y="24" textAnchor="middle" className="fill-stone-900 text-[11.5px] font-extrabold dark:fill-white">
            {title}
          </text>
          <rect x="190" y="34" width="12" height="12" rx="3" fill="#0D9488" />
          <text x="208" y="44" className="fill-stone-700 text-[10.5px] font-extrabold dark:fill-slate-300">كمية ACh المحرّرة (%)</text>
          <rect x="372" y="34" width="12" height="12" rx="3" fill="#7C3AED" />
          <text x="390" y="44" className="fill-stone-700 text-[10.5px] font-extrabold dark:fill-slate-300">سعة الـ PPSE (% من الشاهد)</text>
          {[0, 50, 100].map((v) => {
            const y = 195 - (v / 100) * 120;
            return (
              <g key={v}>
                <line x1="70" y1={y} x2="590" y2={y} className="stroke-stone-200 dark:stroke-slate-800" strokeDasharray="4 4" />
                <text x="62" y={y + 4} textAnchor="end" direction="ltr" className="fill-stone-500 text-[10px] font-bold dark:fill-slate-400">
                  {v}%
                </text>
              </g>
            );
          })}
          {/* Control */}
          <rect x="139" y="75" width="48" height="120" rx="6" fill="#0D9488" />
          <text x="163" y="69" textAnchor="middle" direction="ltr" className="fill-teal-800 text-[11px] font-extrabold dark:fill-teal-300">100%</text>
          <rect x="203" y="75" width="48" height="120" rx="6" fill="#7C3AED" />
          <text x="227" y="69" textAnchor="middle" direction="ltr" className="fill-violet-800 text-[11px] font-extrabold dark:fill-violet-300">100%</text>
          <text x="195" y="218" textAnchor="middle" className="fill-stone-900 text-[11px] font-extrabold dark:fill-white">تجربة شاهدة</text>

          {/* Toxin */}
          <rect x="389" y="75" width="48" height="120" rx="6" fill="#0D9488" />
          <text x="413" y="69" textAnchor="middle" direction="ltr" className="fill-teal-800 text-[11px] font-extrabold dark:fill-teal-300">100%</text>
          <rect x="453" y={195 - Math.max((ppseVal / 100) * 120, 6)} width="48" height={Math.max((ppseVal / 100) * 120, 6)} rx="6" fill="#E11D48" />
          <text x="477" y={195 - Math.max((ppseVal / 100) * 120, 6) - 6} textAnchor="middle" direction="ltr" className="fill-rose-700 text-[11px] font-extrabold dark:fill-rose-300">
            {ppseVal === 0 ? '0 mV' : `${ppseVal}%`}
          </text>
          <text x="445" y="218" textAnchor="middle" className="fill-stone-900 text-[11px] font-extrabold dark:fill-white">{toxinLabel}</text>
        </>
      );
    }

    /* 8. TTX NERVE OSCILLOSCOPE RECORDING */
    case 'ttx_oscilloscope': {
      return (
        <>
          <text x="320" y="24" textAnchor="middle" className="fill-stone-900 text-[12px] font-extrabold dark:fill-white">
            تسجيل راسم الاهتزاز المهبطي للكمون الغشائي بعد تنبيه فعّال (شاهد مقابل سمّ TTX)
          </text>
          {/* Left trace: Control PA */}
          <rect x="30" y="42" width="275" height="175" rx="10" className="fill-slate-950 stroke-slate-700" />
          <text x="167" y="62" textAnchor="middle" fill="#5EEAD4" className="text-[10.5px] font-extrabold">
            الحالة الشاهدة (كمون عمل +30 mV)
          </text>
          <line x1="56" y1="168" x2="290" y2="168" stroke="#334155" strokeDasharray="4 4" />
          <line x1="56" y1="90" x2="290" y2="90" stroke="#334155" strokeDasharray="4 4" />
          <text x="50" y="171" textAnchor="end" direction="ltr" fill="#94A3B8" className="text-[9px] font-bold">-70</text>
          <text x="50" y="93" textAnchor="end" direction="ltr" fill="#94A3B8" className="text-[9px] font-bold">+30</text>
          <path
            d="M 56 168 L 106 168 L 114 152 L 130 88 L 152 182 L 176 168 L 285 168"
            fill="none"
            stroke="#14B8A6"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <text x="108" y="202" textAnchor="middle" fill="#FBBF24" className="text-[9.5px] font-extrabold">▲ تنبيه فعّال</text>

          {/* Right trace: + TTX flat -70 mV */}
          <rect x="335" y="42" width="275" height="175" rx="10" className="fill-slate-950 stroke-slate-700" />
          <text x="472" y="62" textAnchor="middle" fill="#FDA4AF" className="text-[10.5px] font-extrabold">
            بوجود سمّ TTX (ثبات عند 70- mV)
          </text>
          <line x1="362" y1="168" x2="594" y2="168" stroke="#334155" strokeDasharray="4 4" />
          <line x1="362" y1="90" x2="594" y2="90" stroke="#334155" strokeDasharray="4 4" />
          <text x="356" y="171" textAnchor="end" direction="ltr" fill="#94A3B8" className="text-[9px] font-bold">-70</text>
          <text x="356" y="93" textAnchor="end" direction="ltr" fill="#94A3B8" className="text-[9px] font-bold">+30</text>
          <path
            d="M 362 168 L 412 168 L 416 160 L 420 168 L 590 168"
            fill="none"
            stroke="#F43F5E"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <text x="416" y="202" textAnchor="middle" fill="#FBBF24" className="text-[9.5px] font-extrabold">▲ تنبيه فعّال (غياب PA)</text>
        </>
      );
    }

    /* 9. TETANUS SERUM PROTOCOL */
    case 'tetanus_serum_protocol': {
      return (
        <>
          <text x="320" y="24" textAnchor="middle" className="fill-stone-900 text-[12px] font-extrabold dark:fill-white">
            تجربة نقل المصل المحصّن ضد الكزاز (إثبات المناعة الخلطية النوعية)
          </text>
          {/* Row 1: Protected mouse */}
          <rect x="30" y="46" width="580" height="74" rx="10" className="fill-emerald-50/70 stroke-emerald-300 dark:fill-emerald-950/30 dark:stroke-emerald-600/50" />
          <text x="590" y="72" textAnchor="end" className="fill-emerald-900 text-[11px] font-extrabold dark:fill-emerald-200">
            التجربة (1) · فأر سليم ← حقن مصل فأر محصّن ضد الكزاز ← حقن توكسين كزازي
          </text>
          <rect x="48" y="62" width="136" height="40" rx="8" fill="#059669" />
          <text x="116" y="86" textAnchor="middle" fill="#FFFFFF" className="text-[11px] font-extrabold">النتيجة: بقاء الفأر حياً ✓</text>

          {/* Row 2: Control mouse */}
          <rect x="30" y="136" width="580" height="74" rx="10" className="fill-rose-50/70 stroke-rose-300 dark:fill-rose-950/30 dark:stroke-rose-600/50" />
          <text x="590" y="162" textAnchor="end" className="fill-rose-900 text-[11px] font-extrabold dark:fill-rose-200">
            التجربة الشاهدة (2) · فأر سليم (بدون مصل) ← حقن نفس جرعة التوكسين الكزازي
          </text>
          <rect x="48" y="152" width="136" height="40" rx="8" fill="#E11D48" />
          <text x="116" y="176" textAnchor="middle" fill="#FFFFFF" className="text-[11px] font-extrabold">النتيجة: موت الفأر ✗</text>
        </>
      );
    }

    /* 10. MORPHINE & COCAINE 3-TRACE OSCILLOSCOPE */
    case 'morphine_cocaine_oscilloscope': {
      const spikes = (startX: number, count: number, gap: number, baseY: number, amp: number) =>
        Array.from({ length: count })
          .map((_, i) => {
            const x = startX + i * gap;
            return `L ${x} ${baseY} L ${x + 3} ${baseY - amp} L ${x + 6} ${baseY + 4} L ${x + 9} ${baseY}`;
          })
          .join(' ');
      const cols = [
        { title: 'شاهد (بدون مخدرات)', x: 24, c3: 5, c5: 3, c6: 3, accent: '#38BDF8' },
        { title: '+ مورفين (تثبيط ع3)', x: 224, c3: 0, c5: 8, c6: 7, accent: '#F59E0B' },
        { title: '+ كوكايين (منع استرجاع)', x: 424, c3: 5, c5: 3, c6: 10, accent: '#F43F5E' },
      ];
      return (
        <>
          <text x="320" y="20" textAnchor="middle" className="fill-stone-900 text-[11.5px] font-extrabold dark:fill-white">
            الوثيقة (1) · تسجيلات راسم الاهتزاز المهبطي في عصبونات مشبك الدوبامين (ع3 GABA · ع5 دوبامين · ع6 بعد مشبكي)
          </text>
          {cols.map((col) => (
            <g key={col.title}>
              <rect x={col.x} y="32" width="190" height="196" rx="10" className="fill-slate-950 stroke-slate-700" />
              <text x={col.x + 95} y="50" textAnchor="middle" fill={col.accent} className="text-[10px] font-extrabold">
                {col.title}
              </text>
              {[
                { name: 'ع3', n: col.c3, y: 102 },
                { name: 'ع5', n: col.c5, y: 152 },
                { name: 'ع6', n: col.c6, y: 202 },
              ].map((tr) => (
                <g key={tr.name}>
                  <text x={col.x + 178} y={tr.y - 24} textAnchor="end" fill="#CBD5E1" className="text-[9.5px] font-extrabold">
                    {tr.name}: {tr.n === 0 ? 'كمون راحة' : `${tr.n} PA`}
                  </text>
                  <path
                    d={`M ${col.x + 12} ${tr.y} ${tr.n > 0 ? spikes(col.x + 16, tr.n, Math.min(15, 136 / tr.n), tr.y, 17) : ''} L ${col.x + 178} ${tr.y}`}
                    fill="none"
                    stroke={col.accent}
                    strokeWidth="2.1"
                  />
                </g>
              ))}
            </g>
          ))}
        </>
      );
    }

    /* 10b. MORPHINE PAIN SYNAPSE (SPINAL CORD): CONTROL VS + MORPHINE */
    case 'morphine_pain_synapse': {
      const renderPanel = (cfg: {
        x: number;
        title: string;
        accent: string;
        panelClass: string;
        caArrows: number;
        caLabel: string;
        vesicleXs: number[];
        spDots: Array<[number, number]>;
        spikeXs: number[];
        spikeAmp: number;
        traceLabel: string;
        bottomLabel: string;
        showMorphine?: boolean;
      }) => {
        const { x } = cfg;
        const cx = x + 146;
        const baselineY = 210;
        const spikePath = cfg.spikeXs
          .map((sx) => {
            const px = x + sx;
            return `L ${px} ${baselineY} L ${px + 3} ${baselineY - cfg.spikeAmp} L ${px + 6} ${baselineY + 3} L ${px + 9} ${baselineY}`;
          })
          .join(' ');
        return (
          <g key={cfg.title}>
            <rect x={x} y="26" width="292" height="212" rx="12" className={cfg.panelClass} />
            <text x={cx} y="45" textAnchor="middle" direction="rtl" fill={cfg.accent} className="text-[10.5px] font-extrabold">
              {cfg.title}
            </text>

            {/* Presynaptic pain neuron terminal */}
            <rect x={x + 58} y="52" width="176" height="44" rx="11" className="fill-slate-900 stroke-slate-700" />
            <text x={cx} y="67" textAnchor="middle" direction="rtl" fill="#E2E8F0" className="text-[9px] font-extrabold">
              النهاية قبل المشبكية
            </text>
            <text x={x + 96} y="84" textAnchor="middle" direction="ltr" fill={cfg.showMorphine ? '#94A3B8' : '#38BDF8'} className="text-[9px] font-extrabold">
              {cfg.caLabel}
            </text>
            {cfg.vesicleXs.map((vx) => (
              <circle key={vx} cx={x + vx} cy="82" r="4.6" fill="#F59E0B" stroke="#92400E" strokeWidth="1" />
            ))}
            {[82, 100, 118].map((chx) => (
              <rect
                key={chx}
                x={x + chx}
                y="91"
                width="9"
                height="8"
                rx="2.5"
                fill={cfg.showMorphine ? '#64748B' : '#38BDF8'}
              />
            ))}
            {[86, 104, 122].slice(0, cfg.caArrows).map((ax) => (
              <line
                key={ax}
                x1={x + ax + 3}
                y1="122"
                x2={x + ax + 3}
                y2="102"
                stroke={cfg.showMorphine ? '#94A3B8' : '#0EA5E9'}
                strokeWidth={cfg.showMorphine ? 1.8 : 2.4}
                strokeDasharray={cfg.showMorphine ? '3 3' : undefined}
                markerEnd={`url(#p0-arrow-${id})`}
              />
            ))}

            {/* Morphine fixed on presynaptic receptors */}
            {cfg.showMorphine && (
              <>
                <text x={x + 22} y="84" textAnchor="start" direction="rtl" className="fill-violet-700 text-[8.5px] font-extrabold dark:fill-violet-300">
                  مورفين
                </text>
                <circle cx={x + 68} cy="94" r="5" fill="#7C3AED" stroke="#DDD6FE" strokeWidth="1.2" />
              </>
            )}

            {/* Synaptic cleft & Substance P release */}
            <text x={x + 30} y="112" textAnchor="start" direction="rtl" className="fill-stone-500 text-[8px] font-bold dark:fill-slate-400">
              الشق المشبكي
            </text>
            {cfg.spDots.map(([dx, dy], i) => (
              <circle key={i} cx={x + dx} cy={dy} r="3.2" fill="#F59E0B" />
            ))}
            <text x={x + 232} y="131" textAnchor="end" direction="rtl" className="fill-amber-700 text-[8.5px] font-extrabold dark:fill-amber-300">
              المادة P
            </text>

            {/* Postsynaptic ascending neuron towards the brain */}
            <rect x={x + 34} y="138" width="224" height="30" rx="8" className="fill-amber-100/85 stroke-amber-500/70 dark:fill-amber-500/20 dark:stroke-amber-500/60" />
            {[80, 120, 160, 200].map((rx) => (
              <path
                key={rx}
                d={`M ${x + rx} 138 L ${x + rx} 132 M ${x + rx - 4} 134 L ${x + rx} 138 L ${x + rx + 4} 134`}
                fill="none"
                stroke={cfg.showMorphine ? '#B45309' : '#D97706'}
                strokeWidth="1.7"
              />
            ))}
            <text x={cx} y="157" textAnchor="middle" direction="rtl" className="fill-stone-900 text-[9.5px] font-extrabold dark:fill-amber-100">
              العصبون الصاعد (بعد مشبكي)
            </text>

            {/* Action potential trace on ascending neuron */}
            <rect x={x + 34} y="176" width="224" height="42" rx="8" fill="#020617" stroke="#334155" />
            <text x={cx} y="189" textAnchor="middle" direction="rtl" fill={cfg.accent} className="text-[8px] font-extrabold">
              {cfg.traceLabel}
            </text>
            <path
              d={`M ${x + 42} ${baselineY} ${spikePath} L ${x + 250} ${baselineY}`}
              fill="none"
              stroke={cfg.accent}
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <text x={cx} y="232" textAnchor="middle" direction="rtl" className="fill-stone-700 text-[8.5px] font-bold dark:fill-slate-300">
              {cfg.bottomLabel}
            </text>
          </g>
        );
      };

      return (
        <>
          <text x="320" y="18" textAnchor="middle" direction="rtl" className="fill-stone-900 text-[11.5px] font-extrabold dark:fill-white">
            الوثيقة (1) · المشبك النخاعي للألم: حالة الشاهد مقابل حالة + مورفين
          </text>
          {renderPanel({
            x: 20,
            title: 'الشاهد (بدون مورفين)',
            accent: '#38BDF8',
            panelClass: 'fill-sky-50/70 stroke-sky-300 dark:fill-slate-900 dark:stroke-sky-700/50',
            caArrows: 3,
            caLabel: 'Ca²⁺ ↑',
            vesicleXs: [152, 170, 188, 206, 224],
            spDots: [
              [158, 108],
              [172, 118],
              [186, 105],
              [201, 116],
              [216, 107],
              [228, 121],
              [164, 127],
              [193, 126],
            ],
            spikeXs: [60, 108, 156, 204],
            spikeAmp: 15,
            traceLabel: 'تواترات عالية لكمونات العمل نحو الدماغ',
            bottomLabel: 'تدفّق Ca²⁺ مرتفع ← إطراح كبير للمادة P',
          })}
          {renderPanel({
            x: 328,
            title: '+ مورفين (حقن نخاعي)',
            accent: '#F59E0B',
            panelClass: 'fill-amber-50/70 stroke-amber-300 dark:fill-slate-900 dark:stroke-amber-600/50',
            caArrows: 1,
            caLabel: 'Ca²⁺ ↓',
            vesicleXs: [160],
            spDots: [
              [172, 110],
              [189, 120],
            ],
            spikeXs: [92],
            spikeAmp: 6,
            traceLabel: 'تواترات منخفضة لكمونات العمل نحو الدماغ',
            bottomLabel: 'تدفّق Ca²⁺ منخفض ← إطراح ضعيف للمادة P',
            showMorphine: true,
          })}
        </>
      );
    }

    /* 11. GLUCOBAY & ORALINE-M ENZYME INHIBITION CURVE */
    case 'glucobay_enzyme_curve':
    case 'oraline_enzyme_curve': {
      const isGlucobay = id === 'glucobay_enzyme_curve';
      const x0 = 66, x1 = 594, y0 = 198, y1 = 42;
      const mx = (s: number) => x0 + (s / 100) * (x1 - x0);
      const my = (v: number) => y0 - (v / 100) * (y0 - y1);
      return (
        <>
          {[0, 25, 50, 75, 100].map((v) => (
            <g key={v}>
              <line x1={x0} y1={my(v)} x2={x1} y2={my(v)} className="stroke-stone-200 dark:stroke-slate-800" strokeDasharray="4 4" />
              <text x={x0 - 8} y={my(v) + 4} textAnchor="end" direction="ltr" className="fill-stone-500 text-[10px] font-bold dark:fill-slate-400">
                {v}
              </text>
            </g>
          ))}
          <P0Axes
            graphId={id}
            yLabel={isGlucobay ? 'سرعة إماهة السكر (و.إ)' : 'السرعة الابتدائية Vi (%)'}
            xLabel="تركيز الركيزة [S] (و.إ)"
          />
          {/* Control curve */}
          <path
            d={`M ${mx(0)} ${my(0)} Q ${mx(14)} ${my(78)}, ${mx(45)} ${my(92)} L ${mx(95)} ${my(94)}`}
            fill="none"
            stroke="#059669"
            strokeWidth="3.2"
          />
          {/* Inhibited curve: competitive for Glucobay (reaches Vmax), non-competitive for Oraline (lower Vmax) */}
          <path
            d={
              isGlucobay
                ? `M ${mx(0)} ${my(0)} Q ${mx(38)} ${my(42)}, ${mx(78)} ${my(84)} L ${mx(95)} ${my(92)}`
                : `M ${mx(0)} ${my(0)} Q ${mx(18)} ${my(40)}, ${mx(48)} ${my(48)} L ${mx(95)} ${my(49)}`
            }
            fill="none"
            stroke="#E11D48"
            strokeWidth="3.2"
            strokeDasharray="7 4"
          />
          <rect x={mx(14)} y={my(92) - 4} width="128" height="22" rx="6" fill="#059669" />
          <text x={mx(14) + 64} y={my(92) + 11} textAnchor="middle" fill="#FFFFFF" className="text-[10px] font-extrabold">
            شاهد (بدون مثبّط)
          </text>
          <rect x={mx(48)} y={isGlucobay ? my(52) : my(44)} width="150" height="22" rx="6" fill="#E11D48" />
          <text x={mx(48) + 75} y={(isGlucobay ? my(52) : my(44)) + 15} textAnchor="middle" fill="#FFFFFF" className="text-[10px] font-extrabold">
            {isGlucobay ? '+ دواء Glucobay' : '+ جزيئة أورالين-M'}
          </text>
        </>
      );
    }

    /* 12. UNC-13 MUTANT WORM SYNAPSE BARS */
    case 'unc13_synapse_bars': {
      const stages = [
        { label: 'كمون عمل قبل مشبكي', wt: 100, mut: 100, x: 140 },
        { label: 'دخول شوارد Ca²⁺', wt: 100, mut: 98, x: 295 },
        { label: 'إطراح حويصلات ACh', wt: 100, mut: 6, x: 450 },
        { label: 'تقلّص عضلي', wt: 100, mut: 4, x: 565 },
      ];
      return (
        <>
          <text x="320" y="22" textAnchor="middle" className="fill-stone-900 text-[11.5px] font-extrabold dark:fill-white">
            مقارنة النقل المشبكي بين الديدان السليمة والطافرة UNC-13 (%)
          </text>
          <rect x="210" y="32" width="12" height="12" rx="3" fill="#0D9488" />
          <text x="228" y="42" className="fill-stone-700 text-[10px] font-extrabold dark:fill-slate-300">ديدان سليمة</text>
          <rect x="330" y="32" width="12" height="12" rx="3" fill="#E11D48" />
          <text x="348" y="42" className="fill-stone-700 text-[10px] font-extrabold dark:fill-slate-300">ديدان طافرة UNC-13 (مشلولة)</text>
          {stages.map((st) => {
            const hW = (st.wt / 100) * 120;
            const hM = (st.mut / 100) * 120;
            return (
              <g key={st.label}>
                <rect x={st.x - 32} y={194 - hW} width="26" height={hW} rx="5" fill="#0D9488" />
                <rect x={st.x + 2} y={194 - Math.max(hM, 6)} width="26" height={Math.max(hM, 6)} rx="5" fill="#E11D48" />
                <text x={st.x + 15} y={194 - Math.max(hM, 6) - 5} textAnchor="middle" direction="ltr" className="fill-rose-700 text-[9.5px] font-extrabold dark:fill-rose-300">
                  {st.mut}%
                </text>
                <text x={st.x} y="214" textAnchor="middle" className="fill-stone-800 text-[9.5px] font-extrabold dark:fill-slate-200">
                  {st.label}
                </text>
              </g>
            );
          })}
        </>
      );
    }

    /* 13. HLA-I EXPRESSION & LTC LYSIS (IMMUNOX & MORAFIK S1E1 / S6E3) */
    case 'immunox_hla_ltc': {
      const cells = [
        { label: 'خلية سليمة (ذات)', hla: 100, lysis: 2, cx: 145 },
        { label: 'خلية مصابة (HLA-I عادي)', hla: 100, lysis: 92, cx: 325 },
        { label: 'خلية فاقدة لـ HLA-I (إفلات)', hla: 8, lysis: 6, cx: 505 },
      ];
      return (
        <>
          <text x="320" y="22" textAnchor="middle" className="fill-stone-900 text-[11.5px] font-extrabold dark:fill-white">
            العلاقة بين عرض جزيئات HLA-I على الغشاء ونسبة تخريب الخلايا بواسطة LTc (%)
          </text>
          <rect x="192" y="32" width="12" height="12" rx="3" fill="#0284C7" />
          <text x="210" y="42" className="fill-stone-700 text-[10px] font-extrabold dark:fill-slate-300">كثافة HLA-I الغشائية</text>
          <rect x="358" y="32" width="12" height="12" rx="3" fill="#E11D48" />
          <text x="376" y="42" className="fill-stone-700 text-[10px] font-extrabold dark:fill-slate-300">نسبة التخريب بواسطة LTc</text>
          {cells.map((c) => {
            const hH = (c.hla / 100) * 118;
            const hL = (c.lysis / 100) * 118;
            return (
              <g key={c.label}>
                <rect x={c.cx - 42} y={194 - Math.max(hH, 7)} width="36" height={Math.max(hH, 7)} rx="5" fill="#0284C7" />
                <text x={c.cx - 24} y={194 - Math.max(hH, 7) - 5} textAnchor="middle" direction="ltr" className="fill-sky-800 text-[10px] font-extrabold dark:fill-sky-300">{c.hla}%</text>
                <rect x={c.cx + 4} y={194 - Math.max(hL, 7)} width="36" height={Math.max(hL, 7)} rx="5" fill="#E11D48" />
                <text x={c.cx + 22} y={194 - Math.max(hL, 7) - 5} textAnchor="middle" direction="ltr" className="fill-rose-700 text-[10px] font-extrabold dark:fill-rose-300">{c.lysis === 2 ? '0%' : `${c.lysis}%`}</text>
                <text x={c.cx} y="216" textAnchor="middle" className="fill-stone-900 text-[10px] font-extrabold dark:fill-slate-100">
                  {c.label}
                </text>
              </g>
            );
          })}
        </>
      );
    }

    /* 14. SCORPION TOXIN PATCH-CLAMP Na+ CHANNEL */
    case 'scorpion_patch_clamp': {
      return (
        <>
          <text x="320" y="22" textAnchor="middle" className="fill-stone-900 text-[11.5px] font-extrabold dark:fill-white">
            تسجيل Patch-Clamp لتيار Na⁺ الداخل عبر قناة فولطية واحدة (شاهد مقابل سمّ العقرب)
          </text>
          <rect x="30" y="38" width="278" height="182" rx="10" className="fill-slate-950 stroke-slate-700" />
          <text x="169" y="58" textAnchor="middle" fill="#38BDF8" className="text-[10.5px] font-extrabold">
            شاهد: انفتاح سريع ثم عدم تنشيط (1.5 ms)
          </text>
          <path
            d="M 52 96 L 106 96 L 106 164 L 136 164 L 136 96 L 288 96"
            fill="none"
            stroke="#38BDF8"
            strokeWidth="3.2"
          />
          <text x="169" y="198" textAnchor="middle" fill="#94A3B8" className="text-[9.5px] font-bold">تيار Na⁺ داخل قصير ثم انغلاق القناة</text>

          <rect x="332" y="38" width="278" height="182" rx="10" className="fill-slate-950 stroke-slate-700" />
          <text x="471" y="58" textAnchor="middle" fill="#FB7185" className="text-[10.5px] font-extrabold">
            + سمّ العقرب: بقاء قناة Na⁺ مفتوحة مطولاً
          </text>
          <path
            d="M 354 96 L 408 96 L 408 164 L 568 164 L 568 96 L 590 96"
            fill="none"
            stroke="#F43F5E"
            strokeWidth="3.2"
          />
          <text x="471" y="198" textAnchor="middle" fill="#FDA4AF" className="text-[9.5px] font-bold">تعطّل بوابة عدم التنشيط ← تدفق مستمر لـ Na⁺</text>
        </>
      );
    }

    /* 15. CFTR CHANNEL NORMAL VS ΔF508 */
    case 'cftr_cl_flux': {
      return (
        <>
          <text x="320" y="24" textAnchor="middle" className="fill-stone-900 text-[12px] font-extrabold dark:fill-white">
            مقارنة تدفّق شوارد الكلور (Cl⁻) عبر قناة CFTR السليمة والطافرة ΔF508
          </text>
          <rect x="44" y="48" width="254" height="168" rx="12" className="fill-emerald-50/70 stroke-emerald-300 dark:fill-emerald-950/30 dark:stroke-emerald-600/50" />
          <text x="171" y="72" textAnchor="middle" className="fill-emerald-900 text-[11px] font-extrabold dark:fill-emerald-200">
            خلية سليمة (قناة CFTR وظيفية)
          </text>
          <rect x="64" y="114" width="214" height="28" rx="6" className="fill-amber-200/80 dark:fill-amber-500/25" />
          <rect x="148" y="102" width="46" height="52" rx="8" fill="#059669" />
          <text x="171" y="132" textAnchor="middle" fill="#FFFFFF" className="text-[10px] font-extrabold">Cl⁻ ↑</text>
          <text x="171" y="192" textAnchor="middle" className="fill-emerald-900 text-[10px] font-bold dark:fill-emerald-200">
            خروج عادي لـ Cl⁻ (100%) ← مخاط مائع
          </text>

          <rect x="342" y="48" width="254" height="168" rx="12" className="fill-rose-50/70 stroke-rose-300 dark:fill-rose-950/30 dark:stroke-rose-600/50" />
          <text x="469" y="72" textAnchor="middle" className="fill-rose-900 text-[11px] font-extrabold dark:fill-rose-200">
            خلية طافرة ΔF508 (حذف Phe 508)
          </text>
          <rect x="362" y="114" width="214" height="28" rx="6" className="fill-amber-200/80 dark:fill-amber-500/25" />
          <rect x="446" y="152" width="46" height="26" rx="8" fill="#E11D48" />
          <text x="469" y="169" textAnchor="middle" fill="#FFFFFF" className="text-[9.5px] font-extrabold">محتجزة ✗</text>
          <text x="469" y="200" textAnchor="middle" className="fill-rose-900 text-[10px] font-bold dark:fill-rose-200">
            انعدام خروج Cl⁻ (0%) ← مخاط لزج كثيف
          </text>
        </>
      );
    }

    /* 16. GENETIC -6 NUCLEOTIDES & 3'->5' STRAND SCHEMA */
    case 'genetic_minus6_schema': {
      return (
        <>
          <text x="320" y="24" textAnchor="middle" className="fill-stone-900 text-[12px] font-extrabold dark:fill-white">
            مخطط الحساب الوراثي الرسمي في الباك (توجيه 3′→5′ وقاعدة −6 نكليوتيدات)
          </text>
          {/* Strand orientation banner */}
          <rect x="40" y="42" width="560" height="38" rx="8" className="fill-stone-100 stroke-stone-300 dark:fill-slate-900 dark:stroke-slate-700" />
          <text x="320" y="65" textAnchor="middle" direction="ltr" className="fill-stone-900 text-[11.5px] font-extrabold dark:fill-teal-200">
            ADN (مستنسخة) 3′— TAC · GGA · TTT · ... · ATT —5′  →  ARNm 5′— AUG · CCU · AAA · ... · UAA —3′
          </text>

          {/* 3 blocks of mRNA */}
          <rect x="48" y="106" width="128" height="58" rx="10" fill="#D97706" />
          <text x="112" y="130" textAnchor="middle" fill="#FFFFFF" className="text-[11px] font-extrabold">AUG (Met)</text>
          <text x="112" y="150" textAnchor="middle" fill="#FEF3C7" className="text-[9.5px] font-bold">−3 نكليوتيدات (تُحذف)</text>

          <rect x="192" y="106" width="256" height="58" rx="10" fill="#0D9488" />
          <text x="320" y="130" textAnchor="middle" fill="#FFFFFF" className="text-[11.5px] font-extrabold">الرامزات المشفّرة للبروتين الناضج</text>
          <text x="320" y="150" textAnchor="middle" fill="#CCFBF1" className="text-[10px] font-bold">عدد الأحماض الأمينية = (N − 6) ÷ 3</text>

          <rect x="464" y="106" width="128" height="58" rx="10" fill="#E11D48" />
          <text x="528" y="130" textAnchor="middle" fill="#FFFFFF" className="text-[11px] font-extrabold">UAA / UAG / UGA</text>
          <text x="528" y="150" textAnchor="middle" fill="#FFE4E6" className="text-[9.5px] font-bold">−3 نكليوتيدات (توقف)</text>

          <rect x="110" y="184" width="420" height="36" rx="8" className="fill-teal-50 stroke-teal-300 dark:fill-teal-950/60 dark:stroke-teal-600" />
          <text x="320" y="206" textAnchor="middle" className="fill-teal-900 text-[11px] font-extrabold dark:fill-teal-200">
            متعدد ببتيد أوّلي: (N − 3) ÷ 3   |   بروتين وظيفي ناضج: (N − 6) ÷ 3
          </text>
        </>
      );
    }

    /* 17. PKD PART 1: PC1-PC2 MEMBRANE COMPLEX, Ca2+ INFLUX & mTOR PROLIFERATION */
    case 'pkd_pc1_pc2_ca2': {
      return (
        <>
          <text x="320" y="23" textAnchor="middle" direction="rtl" className="fill-stone-900 text-[11.5px] font-extrabold dark:fill-white">
            الوثيقة (1): المركب الغشائي PC1-PC2 وتدفق Ca²⁺ ونشاط mTOR عند السليم (أ) والمصاب (ب)
          </text>

          {/* Left panel: Affected (الشكل ب) */}
          <rect x="28" y="38" width="282" height="192" rx="12" className="fill-rose-50/75 stroke-rose-300 dark:fill-rose-950/30 dark:stroke-rose-700/60" />
          <text x="169" y="59" textAnchor="middle" direction="rtl" className="fill-rose-900 text-[11px] font-extrabold dark:fill-rose-200">
            الشكل (ب) · شخص مصاب بالتكيس الكلوي
          </text>
          {/* Membrane */}
          <rect x="44" y="76" width="250" height="16" rx="6" className="fill-amber-200/85 dark:fill-amber-500/25" />
          <rect x="116" y="69" width="106" height="30" rx="8" fill="#E11D48" />
          <text x="169" y="88" textAnchor="middle" direction="rtl" fill="#FFFFFF" className="text-[9.5px] font-extrabold">
            PC1-PC2 غير عادي
          </text>
          {/* Weak Ca2+ arrow */}
          <line x1="169" y1="101" x2="169" y2="128" stroke="#E11D48" strokeWidth="2" strokeDasharray="3 3" markerEnd={`url(#p0-arrow-${id})`} />
          <text x="169" y="143" textAnchor="middle" direction="rtl" className="fill-rose-800 text-[10px] font-extrabold dark:fill-rose-300">
            تدفق ضعيف لشوارد Ca²⁺ نحو الهيولى
          </text>
          {/* High mTOR box */}
          <rect x="64" y="153" width="210" height="28" rx="7" fill="#BE123C" />
          <text x="169" y="171" textAnchor="middle" direction="rtl" fill="#FFFFFF" className="text-[10px] font-extrabold">
            نشاط مهم للمسلك mTOR ↑↑
          </text>
          <text x="169" y="200" textAnchor="middle" direction="rtl" className="fill-rose-900 text-[10px] font-bold dark:fill-rose-200">
            تكاثر خلوي هام ← ظهور أكياس كلوية كثيرة
          </text>
          <text x="169" y="218" textAnchor="middle" direction="rtl" className="fill-rose-700 text-[9px] font-semibold dark:fill-rose-300">
            (توسّع الأنابيب البولية وفشل كلوي تدريجي)
          </text>

          {/* Right panel: Healthy (الشكل أ) */}
          <rect x="330" y="38" width="282" height="192" rx="12" className="fill-emerald-50/75 stroke-emerald-300 dark:fill-emerald-950/30 dark:stroke-emerald-700/60" />
          <text x="471" y="59" textAnchor="middle" direction="rtl" className="fill-emerald-900 text-[11px] font-extrabold dark:fill-emerald-200">
            الشكل (أ) · شخص سليم (شاهد)
          </text>
          {/* Membrane */}
          <rect x="346" y="76" width="250" height="16" rx="6" className="fill-amber-200/85 dark:fill-amber-500/25" />
          <rect x="421" y="69" width="100" height="30" rx="8" fill="#059669" />
          <text x="471" y="88" textAnchor="middle" direction="rtl" fill="#FFFFFF" className="text-[9.5px] font-extrabold">
            PC1-PC2 عادي
          </text>
          {/* Normal Ca2+ arrow */}
          <line x1="471" y1="101" x2="471" y2="128" stroke="#059669" strokeWidth="3" markerEnd={`url(#p0-arrow-${id})`} />
          <text x="471" y="143" textAnchor="middle" direction="rtl" className="fill-emerald-800 text-[10px] font-extrabold dark:fill-emerald-300">
            تدفق عادي لشوارد Ca²⁺ نحو الهيولى
          </text>
          {/* Weak mTOR box */}
          <rect x="366" y="153" width="210" height="28" rx="7" fill="#0D9488" />
          <text x="471" y="171" textAnchor="middle" direction="rtl" fill="#FFFFFF" className="text-[10px] font-extrabold">
            نشاط ضعيف ومراقب للمسلك mTOR ↓
          </text>
          <text x="471" y="200" textAnchor="middle" direction="rtl" className="fill-emerald-900 text-[10px] font-bold dark:fill-emerald-200">
            تكاثر خلوي عادي ← كلية سليمة خالية من الأكياس
          </text>
          <text x="471" y="218" textAnchor="middle" direction="rtl" className="fill-emerald-700 text-[9px] font-semibold dark:fill-emerald-300">
            (أنابيب بولية بقطر وبنية طبيعية)
          </text>
        </>
      );
    }

    /* 18. PKD PART 2: PKD1 ALLELE TRIPLET ALIGNMENT (29073..29079) & GAC DELETION */
    case 'pkd_allele_deletion': {
      const healthyTriplets = [
        { num: '29073', cod: 'GCT', aa: 'Arg', del: false },
        { num: '29074', cod: 'GAC', aa: 'Leu', del: false },
        { num: '29075', cod: 'CAC', aa: 'Val', del: false },
        { num: '29076', cod: 'GAC', aa: 'Leu', del: true },
        { num: '29077', cod: 'GCC', aa: 'Arg', del: false },
        { num: '29078', cod: 'GCC', aa: 'Arg', del: false },
        { num: '29079', cod: 'CCG', aa: 'Gly', del: false },
      ];
      return (
        <>
          <text x="320" y="22" textAnchor="middle" direction="rtl" className="fill-stone-900 text-[11.5px] font-extrabold dark:fill-white">
            الوثيقة (2): مقارنة تتابع الثلاثيات (29073 ← 29079) في مورثة PKD1 والترجمة البروتينية
          </text>

          {/* Row labels on left */}
          <text x="20" y="64" textAnchor="start" className="fill-emerald-800 text-[10px] font-extrabold dark:fill-emerald-300">
            سليم (ADN)
          </text>
          <text x="20" y="96" textAnchor="start" className="fill-emerald-700 text-[9.5px] font-bold dark:fill-emerald-400">
            PC1 عادي
          </text>
          <text x="20" y="148" textAnchor="start" className="fill-rose-800 text-[10px] font-extrabold dark:fill-rose-300">
            مصاب (ADN)
          </text>
          <text x="20" y="180" textAnchor="start" className="fill-rose-700 text-[9.5px] font-bold dark:fill-rose-400">
            PC1 طافر
          </text>

          {healthyTriplets.map((t, idx) => {
            const x = 104 + idx * 72;
            return (
              <g key={t.num}>
                {/* Triplet index */}
                <text x={x + 31} y="43" textAnchor="middle" className="fill-stone-500 text-[9px] font-bold dark:fill-slate-400">
                  {t.num}
                </text>
                {/* Healthy codon box */}
                <rect
                  x={x}
                  y="49"
                  width="62"
                  height="24"
                  rx="6"
                  className={
                    t.del
                      ? 'fill-amber-100 stroke-amber-500 dark:fill-amber-500/25 dark:stroke-amber-400'
                      : 'fill-emerald-50 stroke-emerald-300 dark:fill-emerald-950/50 dark:stroke-emerald-600/60'
                  }
                />
                <text
                  x={x + 31}
                  y="65"
                  textAnchor="middle"
                  className="fill-stone-900 text-[11px] font-extrabold dark:fill-white"
                >
                  {t.cod}
                </text>
                {/* Healthy AA */}
                <rect x={x + 6} y="80" width="50" height="22" rx="5" fill={t.del ? '#D97706' : '#0D9488'} />
                <text x={x + 31} y="95" textAnchor="middle" fill="#FFFFFF" className="text-[10px] font-extrabold">
                  {t.aa}
                </text>

                {/* Affected codon box */}
                {t.del ? (
                  <>
                    <rect
                      x={x}
                      y="133"
                      width="62"
                      height="24"
                      rx="6"
                      strokeDasharray="4 3"
                      className="fill-rose-100 stroke-rose-500 dark:fill-rose-950/60 dark:stroke-rose-400"
                    />
                    <text x={x + 31} y="149" textAnchor="middle" direction="rtl" className="fill-rose-700 text-[10px] font-extrabold dark:fill-rose-300">
                      حذف ✗
                    </text>
                    <rect x={x + 6} y="164" width="50" height="22" rx="5" fill="#E11D48" />
                    <text x={x + 31} y="179" textAnchor="middle" direction="rtl" fill="#FFFFFF" className="text-[9.5px] font-extrabold">
                      فقد Leu
                    </text>
                  </>
                ) : (
                  <>
                    <rect
                      x={x}
                      y="133"
                      width="62"
                      height="24"
                      rx="6"
                      className="fill-stone-100 stroke-stone-300 dark:fill-slate-900 dark:stroke-slate-700"
                    />
                    <text x={x + 31} y="149" textAnchor="middle" className="fill-stone-900 text-[11px] font-extrabold dark:fill-slate-100">
                      {t.cod}
                    </text>
                    <rect x={x + 6} y="164" width="50" height="22" rx="5" fill="#475569" />
                    <text x={x + 31} y="179" textAnchor="middle" fill="#FFFFFF" className="text-[10px] font-extrabold">
                      {t.aa}
                    </text>
                  </>
                )}
              </g>
            );
          })}

          {/* Bottom synthesis bar */}
          <rect x="20" y="202" width="600" height="30" rx="8" className="fill-rose-50 stroke-rose-300 dark:fill-rose-950/50 dark:stroke-rose-700" />
          <text x="320" y="221" textAnchor="middle" direction="rtl" className="fill-rose-900 text-[9.5px] font-extrabold dark:fill-rose-200">
            حذف 3 نيكليوتيدات (GAC) في الموضع 29076 ← فقدان الحمض الأميني Leu ← تأكيد الفرضية 1 (مورثة PKD1)
          </text>
        </>
      );
    }

    /* 19. PKD PART 3: GENOTYPE -> MOLECULAR -> CELLULAR -> ORGANISM SYNTHESIS CASCADE */
    case 'pkd_phenotype_cascade': {
      const stages = [
        {
          x: 472,
          title: '1. النمط المورثي',
          line1: 'أليل طافر لمورثة PKD1',
          line2: '(حذف GAC في 29076)',
          fill: '#0F766E',
        },
        {
          x: 326,
          title: '2. المستوى الجزيئي',
          line1: 'بروتين PC1 غير طبيعي',
          line2: '(فقدان الحمض الأميني Leu)',
          fill: '#0D9488',
        },
        {
          x: 180,
          title: '3. المستوى الخلوي',
          line1: 'ضعف Ca²⁺ ← نشاط mTOR',
          line2: 'تكاثر مفرط للأنابيب',
          fill: '#D97706',
        },
        {
          x: 34,
          title: '4. مستوى العضوية',
          line1: 'أكياس كلوية متعددة',
          line2: 'وقصور وفشل كلوي',
          fill: '#E11D48',
        },
      ];
      return (
        <>
          <text x="320" y="24" textAnchor="middle" direction="rtl" className="fill-stone-900 text-[11.5px] font-extrabold dark:fill-white">
            الخلاصة التركيبية · العلاقة بين النمط المورثي ومستويات النمط الظاهري الثلاثة (التكيس الكلوي)
          </text>

          {stages.map((st, idx) => (
            <g key={st.title}>
              <rect x={st.x} y="54" width="134" height="106" rx="11" fill={st.fill} />
              <text x={st.x + 67} y="78" textAnchor="middle" direction="rtl" fill="#FFFFFF" className="text-[10.5px] font-extrabold">
                {st.title}
              </text>
              <line x1={st.x + 14} y1="88" x2={st.x + 120} y2="88" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="1" />
              <text x={st.x + 67} y="112" textAnchor="middle" direction="rtl" fill="#FFFFFF" className="text-[9.5px] font-bold">
                {st.line1}
              </text>
              <text x={st.x + 67} y="136" textAnchor="middle" direction="rtl" fill="#F8FAFC" className="text-[9px] font-semibold">
                {st.line2}
              </text>
              {idx < stages.length - 1 && (
                <line
                  x1={st.x - 2}
                  y1="107"
                  x2={st.x - 10}
                  y2="107"
                  stroke="#0F766E"
                  strokeWidth="2.5"
                  markerEnd={`url(#p0-arrow-${id})`}
                />
              )}
            </g>
          ))}

          <rect x="44" y="184" width="552" height="38" rx="9" className="fill-teal-50 stroke-teal-300 dark:fill-teal-950/60 dark:stroke-teal-600" />
          <text x="320" y="207" textAnchor="middle" direction="rtl" className="fill-teal-900 text-[10.5px] font-extrabold dark:fill-teal-200">
            القاعدة العامة: النمط المورثي يحدّد النمط الظاهري بمستوياته الثلاثة (الجزيئي ← الخلوي ← العضوية)
          </text>
        </>
      );
    }
  }
}
