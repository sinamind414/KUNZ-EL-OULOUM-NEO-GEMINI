// src/components/ScientificSvgGraphs.tsx
// Vector-sharp official Algerian 3AS BAC SVT scientific graphs (Units u1..u6).
// Every axis, curve, and numerical coordinate is grounded in LIVRE_SVT_BAC_SCOLAIRE_OFFICIEL.pdf.

import type { RefObject } from 'react';
import type { UnitId } from '../lib/curriculumEngine';
import { TEXTBOOK_CURVE_DATA } from '../data/scientificVisualsData';

interface ScientificSvgGraphsProps {
  unitId: UnitId;
  subMode: string;
  svgRef?: RefObject<SVGSVGElement | null>;
}

const FONT_STACK = 'Cairo, Tajawal, system-ui, -apple-system, sans-serif';

function GraphDefs({ idPrefix }: { idPrefix: string }) {
  return (
    <defs>
      <marker
        id={`${idPrefix}-arrow`}
        viewBox="0 0 10 10"
        refX="8"
        refY="5"
        markerWidth="6"
        markerHeight="6"
        orient="auto-start-reverse"
      >
        <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="currentColor" />
      </marker>
      <linearGradient id={`${idPrefix}-teal-fill`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#0D9488" stopOpacity="0.22" />
        <stop offset="100%" stopColor="#0D9488" stopOpacity="0.01" />
      </linearGradient>
      <linearGradient id={`${idPrefix}-amber-fill`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#D97706" stopOpacity="0.22" />
        <stop offset="100%" stopColor="#D97706" stopOpacity="0.01" />
      </linearGradient>
      <linearGradient id={`${idPrefix}-rose-fill`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#E11D48" stopOpacity="0.22" />
        <stop offset="100%" stopColor="#E11D48" stopOpacity="0.01" />
      </linearGradient>
      <linearGradient id={`${idPrefix}-spectrum`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#6D28D9" />
        <stop offset="15%" stopColor="#2563EB" />
        <stop offset="32%" stopColor="#06B6D4" />
        <stop offset="50%" stopColor="#22C55E" />
        <stop offset="68%" stopColor="#EAB308" />
        <stop offset="82%" stopColor="#F97316" />
        <stop offset="100%" stopColor="#DC2626" />
      </linearGradient>
    </defs>
  );
}

/** Unit 1 — p. 17, الوثيقة 3: تأثير α-أمانيتين على تشكّل ARNm */
function U1AmanitinGraph({ idPrefix }: { idPrefix: string }) {
  const pts = TEXTBOOK_CURVE_DATA.u1Amanitin;
  const x0 = 92;
  const x1 = 688;
  const y0 = 286;
  const y1 = 52;
  const mapX = (logC: number) => x0 + ((logC + 4) / 6) * (x1 - x0);
  const mapY = (pct: number) => y0 - (pct / 100) * (y0 - y1);

  const pathD = pts
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${mapX(p.logConc).toFixed(1)} ${mapY(p.arnmPct).toFixed(1)}`)
    .join(' ');
  const areaD = `${pathD} L ${mapX(2).toFixed(1)} ${y0} L ${mapX(-4).toFixed(1)} ${y0} Z`;

  return (
    <>
      {/* Subtle 3 analysis zones matching official BAC methodology */}
      <rect x={x0} y={y1} width={mapX(-3) - x0} height={y0 - y1} className="fill-teal-500/8" />
      <rect
        x={mapX(-2)}
        y={y1}
        width={mapX(0) - mapX(-2)}
        height={y0 - y1}
        className="fill-amber-500/8"
      />
      <rect
        x={mapX(1)}
        y={y1}
        width={x1 - mapX(1)}
        height={y0 - y1}
        className="fill-rose-500/8"
      />

      {/* Horizontal grid */}
      {[0, 20, 40, 60, 80, 100].map((v) => {
        const y = mapY(v);
        return (
          <g key={v}>
            <line
              x1={x0}
              y1={y}
              x2={x1}
              y2={y}
              className="stroke-stone-200 dark:stroke-slate-800"
              strokeDasharray={v === 0 ? undefined : '4 4'}
            />
            <text
              x={x0 - 12}
              y={y + 4}
              textAnchor="end"
              direction="ltr"
              className="fill-stone-600 text-[11px] font-bold dark:fill-slate-400"
            >
              {v}%
            </text>
          </g>
        );
      })}

      {/* Vertical ticks */}
      {pts.map((p) => {
        const x = mapX(p.logConc);
        return (
          <g key={p.label}>
            <line
              x1={x}
              y1={y0}
              x2={x}
              y2={y0 + 6}
              className="stroke-stone-500 dark:stroke-slate-400"
              strokeWidth="1.5"
            />
            <text
              x={x}
              y={y0 + 22}
              textAnchor="middle"
              direction="ltr"
              className="fill-stone-700 text-[11px] font-bold dark:fill-slate-300"
            >
              {p.label}
            </text>
          </g>
        );
      })}

      {/* Axes */}
      <g className="text-stone-800 dark:text-slate-200">
        <line
          x1={x0}
          y1={y0}
          x2={x0}
          y2={y1 - 14}
          stroke="currentColor"
          strokeWidth="2"
          markerEnd={`url(#${idPrefix}-arrow)`}
        />
        <line
          x1={x0}
          y1={y0}
          x2={x1 + 18}
          y2={y0}
          stroke="currentColor"
          strokeWidth="2"
          markerEnd={`url(#${idPrefix}-arrow)`}
        />
      </g>

      {/* Axis labels */}
      <text
        x={380}
        y={26}
        textAnchor="middle"
        direction="rtl"
        className="fill-stone-900 text-[12.5px] font-extrabold dark:fill-white"
      >
        تغيّرات نسبة تشكّل الـ ARNm (%) بدلالة تركيز α-أمانيتين
      </text>
      <text
        x={(x0 + x1) / 2}
        y={334}
        textAnchor="middle"
        direction="rtl"
        className="fill-stone-900 text-[12px] font-extrabold dark:fill-white"
      >
        تركيز مادة α-أمانيتين (µg/ml · سلم لوغاريتمي)
      </text>

      {/* Area & Curve */}
      <path d={areaD} fill={`url(#${idPrefix}-teal-fill)`} />
      <path
        d={pathD}
        fill="none"
        stroke="#0D9488"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {pts.map((p) => (
        <circle
          key={p.label}
          cx={mapX(p.logConc)}
          cy={mapY(p.arnmPct)}
          r="5"
          className="fill-white stroke-teal-600 dark:fill-slate-950 dark:stroke-teal-400"
          strokeWidth="2.5"
        />
      ))}

      {/* Zone callouts */}
      <g>
        <rect
          x={102}
          y={76}
          width={176}
          height={28}
          rx={8}
          className="fill-teal-50 stroke-teal-300 dark:fill-teal-950/90 dark:stroke-teal-600"
        />
        <text
          x={190}
          y={94}
          textAnchor="middle"
          direction="rtl"
          className="fill-teal-900 text-[11px] font-extrabold dark:fill-teal-200"
        >
          1. ثبات 100% (استنساخ طبيعي)
        </text>

        <rect
          x={376}
          y={114}
          width={162}
          height={42}
          rx={8}
          className="fill-amber-50 stroke-amber-300 dark:fill-amber-950/90 dark:stroke-amber-600"
        />
        <text
          x={457}
          y={131}
          textAnchor="middle"
          direction="rtl"
          className="fill-amber-900 text-[11px] font-extrabold dark:fill-amber-200"
        >
          2. تناقص سريع (80% ← 2%)
        </text>
        <text
          x={457}
          y={148}
          textAnchor="middle"
          direction="rtl"
          className="fill-amber-800 text-[10.5px] font-bold dark:fill-amber-300"
        >
          تثبيط تدريجي لـ ARN بوليميراز
        </text>

        <rect
          x={556}
          y={224}
          width={136}
          height={42}
          rx={8}
          className="fill-rose-50 stroke-rose-300 dark:fill-rose-950/90 dark:stroke-rose-600"
        />
        <text
          x={624}
          y={241}
          textAnchor="middle"
          direction="rtl"
          className="fill-rose-900 text-[11px] font-extrabold dark:fill-rose-200"
        >
          3. انعدام الاستنساخ (0%)
        </text>
        <text
          x={624}
          y={257}
          textAnchor="middle"
          direction="rtl"
          className="fill-rose-800 text-[10px] font-bold dark:fill-rose-300"
        >
          تثبيط كلّي عند ≥ 10 µg/ml
        </text>
      </g>
    </>
  );
}

/** Unit 2 — p. 54, التمرين 1: نتائج الهجرة الكهربائية لـ Glu, Ala, Lys */
function U2ElectrophoresisGraph() {
  const strips = [
    {
      ph: 'pH = 3.2',
      sub: 'وسط حامضي (= pHi للـ Glu)',
      y: 78,
      spots: [
        { name: 'Lys (2+)', pos: -0.78, color: '#2563EB' },
        { name: 'Ala (+)', pos: -0.4, color: '#0D9488' },
        { name: 'Glu (0)', pos: 0, color: '#D97706' },
      ],
    },
    {
      ph: 'pH = 6.0',
      sub: 'وسط متعادل (= pHi للـ Ala)',
      y: 162,
      spots: [
        { name: 'Lys (+)', pos: -0.56, color: '#2563EB' },
        { name: 'Ala (0)', pos: 0, color: '#0D9488' },
        { name: 'Glu (-)', pos: 0.54, color: '#D97706' },
      ],
    },
    {
      ph: 'pH = 9.7',
      sub: 'وسط قاعدي (= pHi للـ Lys)',
      y: 246,
      spots: [
        { name: 'Lys (0)', pos: 0, color: '#2563EB' },
        { name: 'Ala (-)', pos: 0.42, color: '#0D9488' },
        { name: 'Glu (2-)', pos: 0.8, color: '#D97706' },
      ],
    },
  ];

  const stripLeft = 110;
  const stripRight = 560;
  const midX = (stripLeft + stripRight) / 2;
  const halfSpan = (stripRight - stripLeft) / 2 - 26;

  return (
    <>
      {/* Polarity Header */}
      <g>
        <rect
          x={stripLeft}
          y={20}
          width={122}
          height={28}
          rx={8}
          className="fill-blue-50 stroke-blue-300 dark:fill-blue-950/80 dark:stroke-blue-600"
        />
        <text
          x={stripLeft + 61}
          y={38}
          textAnchor="middle"
          direction="rtl"
          className="fill-blue-900 text-[11.5px] font-extrabold dark:fill-blue-200"
        >
          القطب السالب (-)
        </text>

        <text
          x={midX}
          y={38}
          textAnchor="middle"
          direction="rtl"
          className="fill-stone-700 text-[11.5px] font-extrabold dark:fill-slate-300"
        >
          خط الوضع (المنتصف · 0)
        </text>

        <rect
          x={stripRight - 122}
          y={20}
          width={122}
          height={28}
          rx={8}
          className="fill-rose-50 stroke-rose-300 dark:fill-rose-950/80 dark:stroke-rose-600"
        />
        <text
          x={stripRight - 61}
          y={38}
          textAnchor="middle"
          direction="rtl"
          className="fill-rose-900 text-[11.5px] font-extrabold dark:fill-rose-200"
        >
          القطب الموجب (+)
        </text>
      </g>

      {/* Center origin dashed guide */}
      <line
        x1={midX}
        y1={56}
        x2={midX}
        y2={302}
        className="stroke-stone-400 dark:stroke-slate-500"
        strokeWidth="1.5"
        strokeDasharray="5 4"
      />

      {/* 3 Electrophoresis paper strips */}
      {strips.map((st) => (
        <g key={st.ph}>
          <rect
            x={stripLeft}
            y={st.y}
            width={stripRight - stripLeft}
            height={52}
            rx={10}
            className="fill-stone-50 stroke-stone-300 dark:fill-slate-900 dark:stroke-slate-700"
            strokeWidth="1.5"
          />
          <text
            x={stripLeft - 14}
            y={st.y + 30}
            textAnchor="end"
            direction="ltr"
            className="fill-blue-700 text-[14px] font-extrabold dark:fill-blue-400"
          >
            (-)
          </text>
          <text
            x={stripRight + 14}
            y={st.y + 30}
            textAnchor="start"
            direction="ltr"
            className="fill-rose-700 text-[14px] font-extrabold dark:fill-rose-400"
          >
            (+)
          </text>

          {/* Strip pH label box on far right */}
          <rect
            x={600}
            y={st.y + 4}
            width={142}
            height={44}
            rx={8}
            className="fill-white stroke-stone-200 dark:fill-slate-800 dark:stroke-slate-700"
          />
          <text
            x={671}
            y={st.y + 22}
            textAnchor="middle"
            direction="ltr"
            className="fill-stone-900 text-[12px] font-extrabold dark:fill-white"
          >
            {st.ph}
          </text>
          <text
            x={671}
            y={st.y + 39}
            textAnchor="middle"
            direction="rtl"
            className="fill-stone-600 text-[10px] font-bold dark:fill-slate-300"
          >
            {st.sub}
          </text>

          {/* Migrated amino acid spots */}
          {st.spots.map((sp) => {
            const cx = midX + sp.pos * halfSpan;
            return (
              <g key={sp.name}>
                <ellipse
                  cx={cx}
                  cy={st.y + 26}
                  rx={12}
                  ry={16}
                  fill={sp.color}
                  fillOpacity={0.2}
                  stroke={sp.color}
                  strokeWidth="2.2"
                />
                <text
                  x={cx}
                  y={st.y - 6}
                  textAnchor="middle"
                  direction="ltr"
                  fill={sp.color}
                  className="text-[11px] font-extrabold"
                >
                  {sp.name}
                </text>
              </g>
            );
          })}
        </g>
      ))}

      {/* Bottom Formula Reference Bar */}
      <rect
        x={44}
        y={316}
        width={672}
        height={32}
        rx={8}
        className="fill-teal-50 stroke-teal-200 dark:fill-teal-950/60 dark:stroke-teal-700"
      />
      <text
        x={380}
        y={336}
        textAnchor="middle"
        direction="rtl"
        className="fill-teal-950 text-[11.5px] font-extrabold dark:fill-teal-200"
      >
        القاعدة الرسمية: pH &lt; pHi ⇐ شحنة (+) نحو القطب (-) · pH = pHi ⇐ متعادل في المنتصف · pH &gt; pHi ⇐ شحنة (-) نحو القطب (+)
      </text>
    </>
  );
}

/** Unit 3 — pp. 64, 66, 67: 3 Mandatory Enzyme Kinetics Graphs ([S], pH, T°) */
function U3EnzymeGraph({ subMode, idPrefix }: { subMode: string; idPrefix: string }) {
  const x0 = 92;
  const x1 = 688;
  const y0 = 286;
  const y1 = 52;
  const maxVi = 40;
  const mapY = (vi: number) => y0 - (vi / maxVi) * (y0 - y1);

  const renderGridY = () =>
    [0, 10, 20, 30, 40].map((v) => {
      const y = mapY(v);
      return (
        <g key={v}>
          <line
            x1={x0}
            y1={y}
            x2={x1}
            y2={y}
            className="stroke-stone-200 dark:stroke-slate-800"
            strokeDasharray={v === 0 ? undefined : '4 4'}
          />
          <text
            x={x0 - 12}
            y={y + 4}
            textAnchor="end"
            direction="ltr"
            className="fill-stone-600 text-[11px] font-bold dark:fill-slate-400"
          >
            {v}
          </text>
        </g>
      );
    });

  const renderAxes = (xTitle: string) => (
    <>
      <g className="text-stone-800 dark:text-slate-200">
        <line
          x1={x0}
          y1={y0}
          x2={x0}
          y2={y1 - 14}
          stroke="currentColor"
          strokeWidth="2"
          markerEnd={`url(#${idPrefix}-arrow)`}
        />
        <line
          x1={x0}
          y1={y0}
          x2={x1 + 18}
          y2={y0}
          stroke="currentColor"
          strokeWidth="2"
          markerEnd={`url(#${idPrefix}-arrow)`}
        />
      </g>
      <text
        x={380}
        y={26}
        textAnchor="middle"
        direction="rtl"
        className="fill-stone-900 text-[12.5px] font-extrabold dark:fill-white"
      >
        تغيّرات السرعة الابتدائية Vi (mg/L/min) للنشاط الإنزيمي
      </text>
      <text
        x={(x0 + x1) / 2}
        y={336}
        textAnchor="middle"
        direction="rtl"
        className="fill-stone-900 text-[12px] font-extrabold dark:fill-white"
      >
        {xTitle}
      </text>
    </>
  );

  if (subMode === 'ph') {
    const pts = TEXTBOOK_CURVE_DATA.u3Ph;
    const mapX = (ph: number) => x0 + ((ph - 3) / 8) * (x1 - x0);
    const d = `M ${mapX(4)} ${mapY(0)} C ${mapX(5.2)} ${mapY(0.5)}, ${mapX(5.7)} ${mapY(2)}, ${mapX(6)} ${mapY(3.6)} C ${mapX(6.45)} ${mapY(14)}, ${mapX(6.7)} ${mapY(33.6)}, ${mapX(7)} ${mapY(33.6)} C ${mapX(7.3)} ${mapY(33.6)}, ${mapX(7.55)} ${mapY(14)}, ${mapX(8)} ${mapY(3.6)} C ${mapX(8.4)} ${mapY(1.5)}, ${mapX(9)} ${mapY(0.4)}, ${mapX(10)} ${mapY(0)}`;
    return (
      <>
        {renderGridY()}
        {[4, 5, 6, 7, 8, 9, 10].map((ph) => (
          <g key={ph}>
            <line x1={mapX(ph)} y1={y0} x2={mapX(ph)} y2={y0 + 6} className="stroke-stone-500 dark:stroke-slate-400" strokeWidth="1.5" />
            <text x={mapX(ph)} y={y0 + 22} textAnchor="middle" direction="ltr" className="fill-stone-700 text-[11px] font-bold dark:fill-slate-300">
              {ph}
            </text>
          </g>
        ))}
        {renderAxes('درجة حموضة الوسط (pH)')}
        <line
          x1={mapX(7)}
          y1={mapY(33.6)}
          x2={mapX(7)}
          y2={y0}
          stroke="#D97706"
          strokeWidth="1.5"
          strokeDasharray="5 4"
        />
        <path d={`${d} L ${mapX(10)} ${y0} L ${mapX(4)} ${y0} Z`} fill={`url(#${idPrefix}-amber-fill)`} />
        <path d={d} fill="none" stroke="#D97706" strokeWidth="3.2" strokeLinecap="round" />
        {pts.map((p) => (
          <circle
            key={p.ph}
            cx={mapX(p.ph)}
            cy={mapY(p.vi)}
            r="5"
            className="fill-white stroke-amber-600 dark:fill-slate-950 dark:stroke-amber-400"
            strokeWidth="2.5"
          />
        ))}
        <rect x={442} y={64} width={224} height={44} rx={8} className="fill-amber-50 stroke-amber-300 dark:fill-amber-950/90 dark:stroke-amber-600" />
        <text x={554} y={82} textAnchor="middle" direction="rtl" className="fill-amber-900 text-[11.5px] font-extrabold dark:fill-amber-200">
          ذروة النشاط: pH مثلى = 7 (33.6)
        </text>
        <text x={554} y={99} textAnchor="middle" direction="rtl" className="fill-amber-800 text-[10.5px] font-bold dark:fill-amber-300">
          تغيّر pH يغيّر شحنة جذور الموقع الفعّال
        </text>
      </>
    );
  }

  if (subMode === 'temp') {
    const pts = TEXTBOOK_CURVE_DATA.u3Temp;
    const mapX = (t: number) => x0 + (t / 75) * (x1 - x0);
    const d = `M ${mapX(10)} ${mapY(2.4)} C ${mapX(22)} ${mapY(12)}, ${mapX(28)} ${mapY(33.96)}, ${mapX(35)} ${mapY(33.96)} C ${mapX(41)} ${mapY(33.96)}, ${mapX(45)} ${mapY(14)}, ${mapX(50)} ${mapY(6)} C ${mapX(55)} ${mapY(2)}, ${mapX(60)} ${mapY(0.72)}, ${mapX(70)} ${mapY(0.36)}`;
    return (
      <>
        <rect x={x0} y={y1} width={mapX(25) - x0} height={y0 - y1} className="fill-blue-500/8" />
        <rect x={mapX(48)} y={y1} width={x1 - mapX(48)} height={y0 - y1} className="fill-rose-500/10" />
        {renderGridY()}
        {[10, 20, 35, 50, 60, 70].map((t) => (
          <g key={t}>
            <line x1={mapX(t)} y1={y0} x2={mapX(t)} y2={y0 + 6} className="stroke-stone-500 dark:stroke-slate-400" strokeWidth="1.5" />
            <text x={mapX(t)} y={y0 + 22} textAnchor="middle" direction="ltr" className="fill-stone-700 text-[11px] font-bold dark:fill-slate-300">
              {t}°C
            </text>
          </g>
        ))}
        {renderAxes('درجة حرارة الوسط (°C) — في هذه التجربة (GO · ص 67)')}
        <line x1={mapX(35)} y1={mapY(33.96)} x2={mapX(35)} y2={y0} stroke="#E11D48" strokeWidth="1.5" strokeDasharray="5 4" />
        <path d={`${d} L ${mapX(70)} ${y0} L ${mapX(10)} ${y0} Z`} fill={`url(#${idPrefix}-rose-fill)`} />
        <path d={d} fill="none" stroke="#E11D48" strokeWidth="3.2" strokeLinecap="round" />
        {pts.map((p) => (
          <circle
            key={p.t}
            cx={mapX(p.t)}
            cy={mapY(p.vi)}
            r="5"
            className="fill-white stroke-rose-600 dark:fill-slate-950 dark:stroke-rose-400"
            strokeWidth="2.5"
          />
        ))}
        <rect x={106} y={78} width={136} height={42} rx={8} className="fill-blue-50 stroke-blue-300 dark:fill-blue-950/90 dark:stroke-blue-600" />
        <text x={174} y={96} textAnchor="middle" direction="rtl" className="fill-blue-900 text-[11px] font-extrabold dark:fill-blue-200">
          برودة (10°C): تثبيط عكسي
        </text>
        <text x={174} y={112} textAnchor="middle" direction="rtl" className="fill-blue-800 text-[10px] font-bold dark:fill-blue-300">
          قلة حركة الجزيئات
        </text>

        <rect x={476} y={92} width={196} height={44} rx={8} className="fill-rose-50 stroke-rose-300 dark:fill-rose-950/90 dark:stroke-rose-600" />
        <text x={574} y={110} textAnchor="middle" direction="rtl" className="fill-rose-900 text-[11px] font-extrabold dark:fill-rose-200">
          حرارة مرتفعة (&gt; 50°C): تخريب نهائي
        </text>
        <text x={574} y={126} textAnchor="middle" direction="rtl" className="fill-rose-800 text-[10px] font-bold dark:fill-rose-300">
          تكسّر الروابط وفقدان الموقع الفعّال (غير عكسي)
        </text>
      </>
    );
  }

  // Default U3: Substrate saturation Vi = f([S]) — p. 64
  const pts = TEXTBOOK_CURVE_DATA.u3Substrate;
  const mapX = (s: number) => x0 + (s / 620) * (x1 - x0);
  const d = `M ${mapX(0)} ${mapY(0)} C ${mapX(12)} ${mapY(14)}, ${mapX(50)} ${mapY(26)}, ${mapX(70)} ${mapY(28.8)} C ${mapX(140)} ${mapY(34)}, ${mapX(220)} ${mapY(34.8)}, ${mapX(300)} ${mapY(34.8)} L ${mapX(600)} ${mapY(34.8)}`;
  return (
    <>
      <rect x={mapX(300)} y={y1} width={x1 - mapX(300)} height={y0 - y1} className="fill-teal-500/8" />
      {renderGridY()}
      {[0, 70, 200, 300, 450, 600].map((s) => (
        <g key={s}>
          <line x1={mapX(s)} y1={y0} x2={mapX(s)} y2={y0 + 6} className="stroke-stone-500 dark:stroke-slate-400" strokeWidth="1.5" />
          <text x={mapX(s)} y={y0 + 22} textAnchor="middle" direction="ltr" className="fill-stone-700 text-[11px] font-bold dark:fill-slate-300">
            {s}
          </text>
        </g>
      ))}
      {renderAxes('تركيز الركيزة [S] (mg/L) · تركيز الإنزيم [E] ثابت')}
      <line
        x1={x0}
        y1={mapY(34.8)}
        x2={x1}
        y2={mapY(34.8)}
        stroke="#0D9488"
        strokeWidth="1.5"
        strokeDasharray="6 4"
      />
      <text x={x0 + 8} y={mapY(34.8) - 8} textAnchor="start" direction="ltr" className="fill-teal-700 text-[11px] font-extrabold dark:fill-teal-300">
        Vmax = 34.8
      </text>
      <path d={`${d} L ${mapX(600)} ${y0} L ${mapX(0)} ${y0} Z`} fill={`url(#${idPrefix}-teal-fill)`} />
      <path d={d} fill="none" stroke="#0D9488" strokeWidth="3.2" strokeLinecap="round" />
      {pts.map((p) => (
        <circle
          key={p.s}
          cx={mapX(p.s)}
          cy={mapY(p.vi)}
          r="5"
          className="fill-white stroke-teal-600 dark:fill-slate-950 dark:stroke-teal-400"
          strokeWidth="2.5"
        />
      ))}
      <rect x={392} y={114} width={272} height={44} rx={8} className="fill-teal-50 stroke-teal-300 dark:fill-teal-950/90 dark:stroke-teal-600" />
      <text x={528} y={132} textAnchor="middle" direction="rtl" className="fill-teal-900 text-[11.5px] font-extrabold dark:fill-teal-200">
        ثبات السرعة عند Vmax (تشبّع المواقع الفعّالة)
      </text>
      <text x={528} y={149} textAnchor="middle" direction="rtl" className="fill-teal-800 text-[10.5px] font-bold dark:fill-teal-300">
        جميع جزيئات الإنزيم مرتبطة بالركيزة (ليس منحنياً جرسياً!)
      </text>
    </>
  );
}

/** Unit 4 — p. 108, الوثيقة 7: تطور الإصابة بفيروس VIH وعدد LT4 */
function U4VihGraph({ idPrefix }: { idPrefix: string }) {
  const x0 = 86;
  const x1 = 674;
  const y0 = 282;
  const y1 = 62;
  const mapX = (t: number) => x0 + (t / 11) * (x1 - x0);
  const mapLt4 = (v: number) => y0 - (v / 1100) * (y0 - y1);
  const mapVih = (v: number) => y0 - (v / 100) * (y0 - y1);

  const lt4Path = TEXTBOOK_CURVE_DATA.u4VihTimeline.lt4
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${mapX(p.x).toFixed(1)} ${mapLt4(p.val).toFixed(1)}`)
    .join(' ');
  const vihPath = TEXTBOOK_CURVE_DATA.u4VihTimeline.virus
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${mapX(p.x).toFixed(1)} ${mapVih(p.val).toFixed(1)}`)
    .join(' ');

  return (
    <>
      {/* 3 Official VIH phases */}
      <rect x={x0} y={y1} width={mapX(2) - x0} height={y0 - y1} className="fill-amber-500/10" />
      <rect x={mapX(2)} y={y1} width={mapX(8.5) - mapX(2)} height={y0 - y1} className="fill-teal-500/8" />
      <rect x={mapX(8.5)} y={y1} width={x1 - mapX(8.5)} height={y0 - y1} className="fill-rose-500/12" />

      {/* Phase Banners */}
      <text x={(x0 + mapX(2)) / 2} y={50} textAnchor="middle" direction="rtl" className="fill-amber-800 text-[11px] font-extrabold dark:fill-amber-300">
        1. الإصابة الأولية
      </text>
      <text x={(mapX(2) + mapX(8.5)) / 2} y={50} textAnchor="middle" direction="rtl" className="fill-teal-800 text-[11px] font-extrabold dark:fill-teal-300">
        2. مرحلة الترقّب (بدون أعراض · 1–8 سنوات)
      </text>
      <text x={(mapX(8.5) + x1) / 2} y={50} textAnchor="middle" direction="rtl" className="fill-rose-800 text-[11px] font-extrabold dark:fill-rose-300">
        3. العجز المناعي (السيدا)
      </text>

      {/* Critical 200 LT4 threshold */}
      <line x1={x0} y1={mapLt4(200)} x2={x1} y2={mapLt4(200)} stroke="#7C3AED" strokeWidth="1.5" strokeDasharray="6 4" />
      <rect x={260} y={mapLt4(200) - 22} width={224} height={20} rx={5} className="fill-violet-50 stroke-violet-300 dark:fill-violet-950/90 dark:stroke-violet-600" />
      <text x={372} y={mapLt4(200) - 8} textAnchor="middle" direction="rtl" className="fill-violet-800 text-[10.5px] font-extrabold dark:fill-violet-300">
        عتبة العجز المناعي: LT4 &lt; 200 خلية/مم³
      </text>

      {/* Left Y ticks (LT4) */}
      {[0, 200, 500, 1000].map((v) => (
        <text key={v} x={x0 - 10} y={mapLt4(v) + 4} textAnchor="end" direction="ltr" className="fill-violet-700 text-[10.5px] font-bold dark:fill-violet-300">
          {v}
        </text>
      ))}
      {/* Right Y ticks (VIH) */}
      {[0, 50, 100].map((v) => (
        <text key={v} x={x1 + 10} y={mapVih(v) + 4} textAnchor="start" direction="ltr" className="fill-rose-700 text-[10.5px] font-bold dark:fill-rose-300">
          {v}%
        </text>
      ))}

      {/* Dual Y + X Axes */}
      <g className="text-stone-800 dark:text-slate-200">
        <line x1={x0} y1={y0} x2={x0} y2={y1 - 8} stroke="#7C3AED" strokeWidth="2" markerEnd={`url(#${idPrefix}-arrow)`} />
        <line x1={x1} y1={y0} x2={x1} y2={y1 - 8} stroke="#E11D48" strokeWidth="2" markerEnd={`url(#${idPrefix}-arrow)`} />
        <line x1={x0} y1={y0} x2={x1} y2={y0} stroke="currentColor" strokeWidth="2" />
      </g>

      {/* Axis labels */}
      <text x={x0} y={24} textAnchor="middle" direction="rtl" className="fill-violet-800 text-[11px] font-extrabold dark:fill-violet-300">
        عدد LT4 (خلية/مم³)
      </text>
      <text x={x1} y={24} textAnchor="middle" direction="rtl" className="fill-rose-700 text-[11px] font-extrabold dark:fill-rose-300">
        شحنة فيروس VIH
      </text>

      {/* X labels */}
      {[
        { x: 0, t: '0' },
        { x: 1, t: '6 أسابيع' },
        { x: 2, t: '1 سنة' },
        { x: 5, t: '5 سنوات' },
        { x: 8.5, t: '8 سنوات' },
        { x: 11, t: '11 سنة' },
      ].map((tk) => (
        <text key={tk.t} x={mapX(tk.x)} y={y0 + 18} textAnchor="middle" direction="rtl" className="fill-stone-700 text-[10.5px] font-bold dark:fill-slate-300">
          {tk.t}
        </text>
      ))}

      {/* Curves */}
      <path d={lt4Path} fill="none" stroke="#7C3AED" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d={vihPath} fill="none" stroke="#E11D48" strokeWidth="3.2" strokeDasharray="8 4" strokeLinecap="round" strokeLinejoin="round" />

      {/* Legend Bar (centered badges immune to RTL overlap) */}
      <g>
        <rect x={392} y={314} width={256} height={28} rx={8} className="fill-violet-50 stroke-violet-200 dark:fill-violet-950/60 dark:stroke-violet-700" />
        <line x1={614} y1={328} x2={638} y2={328} stroke="#7C3AED" strokeWidth="3.2" />
        <text x={502} y={332} textAnchor="middle" direction="rtl" className="fill-stone-800 text-[11px] font-extrabold dark:fill-slate-200">
          عدد اللمفاويات LT4 (تناقص مستمر)
        </text>

        <rect x={112} y={314} width={256} height={28} rx={8} className="fill-rose-50 stroke-rose-200 dark:fill-rose-950/60 dark:stroke-rose-700" />
        <line x1={334} y1={328} x2={358} y2={328} stroke="#E11D48" strokeWidth="3.2" strokeDasharray="6 3" />
        <text x={222} y={332} textAnchor="middle" direction="rtl" className="fill-stone-800 text-[11px] font-extrabold dark:fill-slate-200">
          تطوّر الشحنة الفيروسية VIH
        </text>
      </g>
    </>
  );
}

/** Unit 5 — pp. 138, 141 & 146–148: Action Potential (Na+/K+) + PPSE/PPSI toggle */
function U5NeuralGraph({ subMode, idPrefix }: { subMode: string; idPrefix: string }) {
  const x0 = 92;
  const x1 = 688;

  if (subMode === 'psp') {
    const y0 = 266;
    const y1 = 56;
    const mapX = (t: number) => x0 + (t / 6) * (x1 - x0);
    const mapY = (mv: number) => y0 - ((mv + 90) / 50) * (y0 - y1); // -90 to -40 mV

    return (
      <>
        {[-85, -70, -55, -45].map((mv) => (
          <g key={mv}>
            <line
              x1={x0}
              y1={mapY(mv)}
              x2={x1}
              y2={mapY(mv)}
              className={mv === -55 ? 'stroke-amber-500' : 'stroke-stone-200 dark:stroke-slate-800'}
              strokeDasharray={mv === -70 ? undefined : '5 4'}
              strokeWidth={mv === -55 ? '1.6' : '1'}
            />
            <text x={x0 - 10} y={mapY(mv) + 4} textAnchor="end" direction="ltr" className="fill-stone-600 text-[11px] font-bold dark:fill-slate-400">
              {mv} mV
            </text>
          </g>
        ))}

        <g className="text-stone-800 dark:text-slate-200">
          <line x1={x0} y1={y0} x2={x0} y2={y1 - 12} stroke="currentColor" strokeWidth="2" markerEnd={`url(#${idPrefix}-arrow)`} />
          <line x1={x0} y1={y0} x2={x1 + 16} y2={y0} stroke="currentColor" strokeWidth="2" markerEnd={`url(#${idPrefix}-arrow)`} />
        </g>

        <text x={380} y={26} textAnchor="middle" direction="rtl" className="fill-stone-900 text-[12.5px] font-extrabold dark:fill-white">
          الكمون الغشائي بعد المشبكي (mV) · مقارنة PPSE و PPSI
        </text>
        <text x={220} y={mapY(-55) - 7} textAnchor="middle" direction="rtl" className="fill-amber-700 text-[11px] font-extrabold dark:fill-amber-300">
          عتبة توليد كمون العمل (-55 mV)
        </text>

        {/* PPSE curve */}
        <path
          d={`M ${mapX(0.2)} ${mapY(-70)} L ${mapX(1.2)} ${mapY(-70)} C ${mapX(1.6)} ${mapY(-58)}, ${mapX(2.0)} ${mapY(-59)}, ${mapX(2.8)} ${mapY(-70)} L ${mapX(5.8)} ${mapY(-70)}`}
          fill="none"
          stroke="#0D9488"
          strokeWidth="3.4"
        />
        {/* PPSI curve */}
        <path
          d={`M ${mapX(0.2)} ${mapY(-70)} L ${mapX(1.2)} ${mapY(-70)} C ${mapX(1.6)} ${mapY(-82)}, ${mapX(2.1)} ${mapY(-81)}, ${mapX(2.9)} ${mapY(-70)} L ${mapX(5.8)} ${mapY(-70)}`}
          fill="none"
          stroke="#E11D48"
          strokeWidth="3.4"
          strokeDasharray="7 4"
        />

        {/* Callouts */}
        <rect x={368} y={70} width={290} height={46} rx={8} className="fill-teal-50 stroke-teal-300 dark:fill-teal-950/90 dark:stroke-teal-600" />
        <text x={513} y={89} textAnchor="middle" direction="rtl" className="fill-teal-900 text-[11.5px] font-extrabold dark:fill-teal-200">
          PPSE (مشبك تنبيهي · ACh)
        </text>
        <text x={513} y={106} textAnchor="middle" direction="rtl" className="fill-teal-800 text-[10.5px] font-bold dark:fill-teal-300">
          زوال استقطاب ناتج عن دخول شوارد Na⁺
        </text>

        <rect x={368} y={200} width={290} height={46} rx={8} className="fill-rose-50 stroke-rose-300 dark:fill-rose-950/90 dark:stroke-rose-600" />
        <text x={513} y={219} textAnchor="middle" direction="rtl" className="fill-rose-900 text-[11.5px] font-extrabold dark:fill-rose-200">
          PPSI (مشبك تثبيطي · GABA)
        </text>
        <text x={513} y={236} textAnchor="middle" direction="rtl" className="fill-rose-800 text-[10.5px] font-bold dark:fill-rose-300">
          فرط استقطاب ناتج عن دخول شوارد Cl⁻
        </text>

        <text x={(x0 + x1) / 2} y={316} textAnchor="middle" direction="rtl" className="fill-stone-800 text-[11.5px] font-extrabold dark:fill-slate-200">
          الزمن (ms) — تنبيه قبل مشبكي عند اللحظة t = 1.2 ms
        </text>
      </>
    );
  }

  // Default U5: Action Potential + Synchronized Na+ / K+ conductance
  const yTop = 44;
  const yMid = 206;
  const yBot = 312;
  const mapX = (ms: number) => x0 + (ms / 6) * (x1 - x0);
  const mapMv = (mv: number) => yMid - ((mv + 90) / 130) * (yMid - yTop); // -90 to +40 mV

  const apPath = `M ${mapX(0)} ${mapMv(-70)} L ${mapX(1.0)} ${mapMv(-70)} Q ${mapX(1.3)} ${mapMv(-62)}, ${mapX(1.5)} ${mapMv(-55)} C ${mapX(1.75)} ${mapMv(-10)}, ${mapX(1.9)} ${mapMv(30)}, ${mapX(2.05)} ${mapMv(30)} C ${mapX(2.35)} ${mapMv(30)}, ${mapX(2.7)} ${mapMv(-45)}, ${mapX(3.15)} ${mapMv(-75)} Q ${mapX(3.55)} ${mapMv(-84)}, ${mapX(4.1)} ${mapMv(-74)} L ${mapX(6.0)} ${mapMv(-70)}`;

  return (
    <>
      {[-70, -55, 0, 30].map((mv) => (
        <g key={mv}>
          <line
            x1={x0}
            y1={mapMv(mv)}
            x2={x1}
            y2={mapMv(mv)}
            className={mv === -55 ? 'stroke-amber-500' : 'stroke-stone-200 dark:stroke-slate-800'}
            strokeDasharray={mv === 0 ? '4 4' : '5 4'}
          />
          <text x={x0 - 10} y={mapMv(mv) + 4} textAnchor="end" direction="ltr" className="fill-stone-600 text-[10.5px] font-bold dark:fill-slate-400">
            {mv > 0 ? `+${mv}` : mv}
          </text>
        </g>
      ))}

      {/* Top Panel Axes (Action Potential) */}
      <g className="text-stone-800 dark:text-slate-200">
        <line x1={x0} y1={yMid} x2={x0} y2={yTop - 10} stroke="currentColor" strokeWidth="2" markerEnd={`url(#${idPrefix}-arrow)`} />
        <line x1={x0} y1={yMid} x2={x1 + 14} y2={yMid} stroke="currentColor" strokeWidth="1.6" />
      </g>
      <text x={380} y={24} textAnchor="middle" direction="rtl" className="fill-stone-900 text-[12.5px] font-extrabold dark:fill-white">
        كمون العمل (mV) وتزامن انفتاح القنوات الفولطية Na⁺ و K⁺
      </text>

      <path d={apPath} fill="none" stroke="#E11D48" strokeWidth="3.2" strokeLinecap="round" />

      {/* Phase callouts */}
      <rect x={112} y={76} width={140} height={24} rx={6} className="fill-teal-50 stroke-teal-300 dark:fill-teal-950/90 dark:stroke-teal-600" />
      <text x={182} y={92} textAnchor="middle" direction="rtl" className="fill-teal-900 text-[10.5px] font-extrabold dark:fill-teal-200">
        زوال الاستقطاب (+30 mV)
      </text>

      <rect x={392} y={58} width={148} height={24} rx={6} className="fill-blue-50 stroke-blue-300 dark:fill-blue-950/90 dark:stroke-blue-600" />
      <text x={466} y={74} textAnchor="middle" direction="rtl" className="fill-blue-900 text-[10.5px] font-extrabold dark:fill-blue-200">
        عودة الاستقطاب (خروج K⁺)
      </text>

      <rect x={476} y={142} width={196} height={26} rx={6} className="fill-amber-50 stroke-amber-300 dark:fill-amber-950/90 dark:stroke-amber-600" />
      <text x={574} y={159} textAnchor="middle" direction="rtl" className="fill-amber-900 text-[10.5px] font-extrabold dark:fill-amber-200">
        فرط الاستقطاب (-80 mV) ← تأخّر انغلاق K⁺
      </text>

      {/* Bottom Synchronized Conductance Panel (Na+ & K+) */}
      <rect x={x0} y={224} width={x1 - x0} height={yBot - 224} rx={8} className="fill-stone-50 stroke-stone-200 dark:fill-slate-900/70 dark:stroke-slate-800" />
      <text x={x0 - 10} y={272} textAnchor="end" direction="rtl" className="fill-stone-600 text-[10px] font-extrabold dark:fill-slate-400">
        تدفق الشوارد
      </text>

      {/* Na+ influx peak */}
      <path
        d={`M ${mapX(1.2)} ${yBot - 8} C ${mapX(1.6)} ${yBot - 8}, ${mapX(1.78)} ${234}, ${mapX(1.98)} ${234} C ${mapX(2.2)} ${234}, ${mapX(2.45)} ${yBot - 8}, ${mapX(2.8)} ${yBot - 8}`}
        fill="#0D9488"
        fillOpacity="0.18"
        stroke="#0D9488"
        strokeWidth="2.6"
      />
      {/* K+ efflux delayed peak */}
      <path
        d={`M ${mapX(1.8)} ${yBot - 8} C ${mapX(2.25)} ${yBot - 8}, ${mapX(2.55)} ${242}, ${mapX(2.9)} ${242} C ${mapX(3.35)} ${242}, ${mapX(3.9)} ${yBot - 12}, ${mapX(4.4)} ${yBot - 8}`}
        fill="#2563EB"
        fillOpacity="0.16"
        stroke="#2563EB"
        strokeWidth="2.6"
        strokeDasharray="6 3"
      />

      {/* Conductance Labels */}
      <text x={mapX(1.95)} y={288} textAnchor="middle" direction="rtl" className="fill-teal-800 text-[10.5px] font-extrabold dark:fill-teal-300">
        دخول Na⁺
      </text>
      <text x={mapX(3.05)} y={288} textAnchor="middle" direction="rtl" className="fill-blue-800 text-[10.5px] font-extrabold dark:fill-blue-300">
        خروج K⁺
      </text>
      <text x={mapX(5.1)} y={272} textAnchor="middle" direction="rtl" className="fill-stone-700 text-[10.5px] font-extrabold dark:fill-slate-300">
        مضخة Na⁺/K⁺ (ATP)
      </text>

      {/* X Axis time ticks */}
      {[0, 1, 2, 3, 4, 5, 6].map((ms) => (
        <text key={ms} x={mapX(ms)} y={334} textAnchor="middle" direction="ltr" className="fill-stone-600 text-[10.5px] font-bold dark:fill-slate-400">
          {ms} ms
        </text>
      ))}
    </>
  );
}

/** Unit 6 — p. 179 (طيف الامتصاص والنشاط) & p. 216 (التنفس مقابل التخمر) */
function U6EnergyGraph({ subMode, idPrefix }: { subMode: string; idPrefix: string }) {
  const x0 = 92;
  const x1 = 688;
  const y0 = 266;
  const y1 = 52;

  if (subMode === 'fermentation') {
    const mapX = (s: number) => x0 + (s / 360) * (x1 - x0);
    const mapY = (v: number) => y0 - (v / 100) * (y0 - y1);

    return (
      <>
        <rect x={x0} y={y1} width={mapX(180) - x0} height={y0 - y1} className="fill-teal-500/8" />
        <rect x={mapX(180)} y={y1} width={x1 - mapX(180)} height={y0 - y1} className="fill-amber-500/10" />
        <line x1={mapX(180)} y1={y1} x2={mapX(180)} y2={y0} stroke="#D97706" strokeWidth="1.8" strokeDasharray="6 4" />

        <text x={(x0 + mapX(180)) / 2} y={42} textAnchor="middle" direction="rtl" className="fill-teal-800 text-[11.5px] font-extrabold dark:fill-teal-300">
          وسط هوائي: تنفس خلوي (38 ATP)
        </text>
        <text x={(mapX(180) + x1) / 2} y={42} textAnchor="middle" direction="rtl" className="fill-amber-800 text-[11.5px] font-extrabold dark:fill-amber-300">
          وسط لاهوائي: تخمر كحولي (2 ATP)
        </text>

        <g className="text-stone-800 dark:text-slate-200">
          <line x1={x0} y1={y0} x2={x0} y2={y1 - 12} stroke="currentColor" strokeWidth="2" markerEnd={`url(#${idPrefix}-arrow)`} />
          <line x1={x0} y1={y0} x2={x1 + 16} y2={y0} stroke="currentColor" strokeWidth="2" markerEnd={`url(#${idPrefix}-arrow)`} />
        </g>

        {/* O2 drops to 0 at 180s */}
        <path d={`M ${mapX(0)} ${mapY(88)} L ${mapX(180)} ${mapY(0)} L ${mapX(360)} ${mapY(0)}`} fill="none" stroke="#2563EB" strokeWidth="3.2" />
        {/* CO2 rises steadily then slightly slower */}
        <path d={`M ${mapX(0)} ${mapY(12)} L ${mapX(180)} ${mapY(58)} L ${mapX(360)} ${mapY(86)}`} fill="none" stroke="#059669" strokeWidth="3" strokeDasharray="7 4" />
        {/* Ethanol = 0 until O2 exhausted at 180s, then rises sharply */}
        <path d={`M ${mapX(0)} ${mapY(2)} L ${mapX(180)} ${mapY(2)} L ${mapX(360)} ${mapY(72)}`} fill="none" stroke="#D97706" strokeWidth="3.2" />

        {[0, 60, 120, 180, 240, 300, 360].map((s) => (
          <text key={s} x={mapX(s)} y={y0 + 20} textAnchor="middle" direction="ltr" className="fill-stone-600 text-[11px] font-bold dark:fill-slate-400">
            {s}s
          </text>
        ))}

        <text x={x0 - 12} y={160} textAnchor="end" direction="rtl" className="fill-stone-700 text-[11px] font-extrabold dark:fill-slate-300">
          التركيز
        </text>
        <text x={(x0 + x1) / 2} y={306} textAnchor="middle" direction="rtl" className="fill-stone-900 text-[11.5px] font-extrabold dark:fill-white">
          الزمن (ثانية) — مزرعة خميرة الخبز + غلوكوز
        </text>

        <g>
          <rect x={516} y={320} width={136} height={26} rx={7} className="fill-blue-50 stroke-blue-200 dark:fill-blue-950/60 dark:stroke-blue-700" />
          <line x1={618} y1={333} x2={640} y2={333} stroke="#2563EB" strokeWidth="3.2" />
          <text x={566} y={337} textAnchor="middle" direction="rtl" className="fill-stone-800 text-[11px] font-extrabold dark:fill-slate-200">تركيز O₂</text>

          <rect x={364} y={320} width={136} height={26} rx={7} className="fill-emerald-50 stroke-emerald-200 dark:fill-emerald-950/60 dark:stroke-emerald-700" />
          <line x1={466} y1={333} x2={488} y2={333} stroke="#059669" strokeWidth="3" strokeDasharray="6 3" />
          <text x={414} y={337} textAnchor="middle" direction="rtl" className="fill-stone-800 text-[11px] font-extrabold dark:fill-slate-200">تركيز CO₂</text>

          <rect x={108} y={320} width={240} height={26} rx={7} className="fill-amber-50 stroke-amber-200 dark:fill-amber-950/60 dark:stroke-amber-700" />
          <line x1={314} y1={333} x2={336} y2={333} stroke="#D97706" strokeWidth="3.2" />
          <text x={210} y={337} textAnchor="middle" direction="rtl" className="fill-stone-800 text-[11px] font-extrabold dark:fill-slate-200">الإيثانول (يظهر عند نفاد O₂)</text>
        </g>
      </>
    );
  }

  // Default U6: Absorption Spectrum + Action Spectrum (p. 179)
  const pts = TEXTBOOK_CURVE_DATA.u6Spectrum;
  const mapX = (nm: number) => x0 + ((nm - 400) / 300) * (x1 - x0);
  const mapY = (v: number) => y0 - (v / 100) * (y0 - y1);

  const absPath = pts
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${mapX(p.nm).toFixed(1)} ${mapY(p.abs).toFixed(1)}`)
    .join(' ');
  const actPath = pts
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${mapX(p.nm).toFixed(1)} ${mapY(p.act).toFixed(1)}`)
    .join(' ');

  return (
    <>
      {[0, 25, 50, 75, 100].map((v) => (
        <g key={v}>
          <line x1={x0} y1={mapY(v)} x2={x1} y2={mapY(v)} className="stroke-stone-200 dark:stroke-slate-800" strokeDasharray={v === 0 ? undefined : '4 4'} />
          <text x={x0 - 12} y={mapY(v) + 4} textAnchor="end" direction="ltr" className="fill-stone-600 text-[11px] font-bold dark:fill-slate-400">
            {v}%
          </text>
        </g>
      ))}

      {/* Real visible spectrum color bar beneath X axis */}
      <rect x={x0} y={y0 + 6} width={x1 - x0} height={14} rx={4} fill={`url(#${idPrefix}-spectrum)`} />

      {[400, 450, 500, 550, 600, 650, 700].map((nm) => (
        <text key={nm} x={mapX(nm)} y={y0 + 36} textAnchor="middle" direction="ltr" className="fill-stone-700 text-[11px] font-bold dark:fill-slate-300">
          {nm}
        </text>
      ))}

      <g className="text-stone-800 dark:text-slate-200">
        <line x1={x0} y1={y0} x2={x0} y2={y1 - 12} stroke="currentColor" strokeWidth="2" markerEnd={`url(#${idPrefix}-arrow)`} />
        <line x1={x0} y1={y0} x2={x1 + 16} y2={y0} stroke="currentColor" strokeWidth="2" markerEnd={`url(#${idPrefix}-arrow)`} />
      </g>

      <text x={380} y={26} textAnchor="middle" direction="rtl" className="fill-stone-900 text-[12.5px] font-extrabold dark:fill-white">
        تطابق طيف الامتصاص (%) وطيف النشاط للتركيب الضوئي
      </text>
      <text x={(x0 + x1) / 2} y={316} textAnchor="middle" direction="rtl" className="fill-stone-900 text-[11.5px] font-extrabold dark:fill-white">
        طول موجة الإشعاعات الضوئية (nm)
      </text>

      <path d={absPath} fill="none" stroke="#059669" strokeWidth="3.2" strokeLinejoin="round" />
      <path d={actPath} fill="none" stroke="#E11D48" strokeWidth="2.8" strokeDasharray="7 4" strokeLinejoin="round" />

      {/* Peak & Trough callouts */}
      <rect x={282} y={132} width={196} height={42} rx={8} className="fill-emerald-50 stroke-emerald-300 dark:fill-emerald-950/90 dark:stroke-emerald-600" />
      <text x={380} y={150} textAnchor="middle" direction="rtl" className="fill-emerald-900 text-[11px] font-extrabold dark:fill-emerald-200">
        انخفاض شديد في الأخضر (550 nm)
      </text>
      <text x={380} y={166} textAnchor="middle" direction="rtl" className="fill-emerald-800 text-[10px] font-bold dark:fill-emerald-300">
        الأصبغة اليخضورية تعكس الضوء الأخضر
      </text>

      <g>
        <rect x={410} y={326} width={224} height={26} rx={7} className="fill-emerald-50 stroke-emerald-200 dark:fill-emerald-950/60 dark:stroke-emerald-700" />
        <line x1={600} y1={339} x2={624} y2={339} stroke="#059669" strokeWidth="3.2" />
        <text x={504} y={343} textAnchor="middle" direction="rtl" className="fill-stone-800 text-[11px] font-extrabold dark:fill-slate-200">
          طيف الامتصاص (اليخضور)
        </text>

        <rect x={116} y={326} width={276} height={26} rx={7} className="fill-rose-50 stroke-rose-200 dark:fill-rose-950/60 dark:stroke-rose-700" />
        <line x1={358} y1={339} x2={382} y2={339} stroke="#E11D48" strokeWidth="2.8" strokeDasharray="6 3" />
        <text x={236} y={343} textAnchor="middle" direction="rtl" className="fill-stone-800 text-[11px] font-extrabold dark:fill-slate-200">
          طيف النشاط (التركيب الضوئي · تطابق تام)
        </text>
      </g>
    </>
  );
}

export function ScientificSvgGraphs({
  unitId,
  subMode,
  svgRef,
}: ScientificSvgGraphsProps) {
  const idPrefix = `graph-${unitId}-${subMode || 'default'}`;

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 760 360"
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={`منحنى بياني علمي رسمي للوحدة ${unitId}`}
      className="block h-auto w-full max-w-full select-none"
      style={{ fontFamily: FONT_STACK }}
    >
      <title>{`منحنى بياني علمي رسمي للوحدة ${unitId}`}</title>
      <GraphDefs idPrefix={idPrefix} />
      {/* Clean scientific plate background */}
      <rect
        x="0"
        y="0"
        width="760"
        height="360"
        rx="14"
        className="fill-white dark:fill-slate-950"
      />
      {unitId === 'u1' && <U1AmanitinGraph idPrefix={idPrefix} />}
      {unitId === 'u2' && <U2ElectrophoresisGraph />}
      {unitId === 'u3' && <U3EnzymeGraph subMode={subMode} idPrefix={idPrefix} />}
      {unitId === 'u4' && <U4VihGraph idPrefix={idPrefix} />}
      {unitId === 'u5' && <U5NeuralGraph subMode={subMode} idPrefix={idPrefix} />}
      {unitId === 'u6' && <U6EnergyGraph subMode={subMode} idPrefix={idPrefix} />}
    </svg>
  );
}
