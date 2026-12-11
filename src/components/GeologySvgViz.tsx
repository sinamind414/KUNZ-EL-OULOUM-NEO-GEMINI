// src/components/GeologySvgViz.tsx
// Interactive, responsive SVG visual studio for Domain 3 (التكتونية العامة — الجيولوجيا).
// Covers all 3 official 3AS units: Plate Tectonics (d3-plates), Earth Interior & P/S Waves (d3-earth),
// and Geological Structures — Ridges, Subduction Metamorphism & Ophiolites (d3-struct).

import { useEffect, useRef, useState } from 'react';
import { BookOpen, Download, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import type { GeologyChapterId } from '../data/nationalProgramData';
import {
  formatZoomPercent,
  stepVizZoom,
  VIZ_ZOOM_MAX,
  VIZ_ZOOM_MIN,
} from '../lib/scientificVizEngine';
import { CaptainAvatar } from './CaptainCoach';

interface GeologySvgVizProps {
  chapterId: GeologyChapterId;
}

interface GeologyHotspot {
  id: string;
  labelAr: string;
  detailAr: string;
  metricLtr?: string;
}

interface GeologyPlateMeta {
  titleAr: string;
  subtitleAr: string;
  pageRef: string;
  takeawayAr: string;
  captainTipDarija: string;
  hotspots: GeologyHotspot[];
}

const GEOLOGY_PLATES: Record<GeologyChapterId, GeologyPlateMeta> = {
  'd3-plates': {
    titleAr: 'مقطع وظيفي: تباعد عند الظهرة، غوص عند الخندق (بينيوف)، وتيارات الحمل',
    subtitleAr: 'حركية الليتوسفير الصلب فوق الأستينوسفير اللدن (دورة صفيحة محيطية كاملة)',
    pageRef: 'الكتاب المدرسي ص 240 – 250',
    takeawayAr:
      'تُبنى القشرة المحيطية عند محور الظهرة بتناظر مغناطيسي وتتزايد أعمارها بالابتعاد عنه، ثم تغوص عند الخنادق وفق مستوى بينيوف المائل بفعل تيارات الحمل الحراري.',
    captainTipDarija:
      'في التمرين، غير تشوف «بؤر زلزالية تزيد عمقها تدريجياً» ولا «تناظر الأشرطة المغناطيسية» — ديريكت اكتب مستوى بينيوف (غوص) أو اتساع قاع المحيط (تباعد)!',
    hotspots: [
      {
        id: 'ridge',
        labelAr: 'محور الظهرة (تباعد)',
        metricLtr: '2–10 cm/an',
        detailAr: 'صعود ماغما بازلتية وتشكل قشرة محيطية جديدة مع أشرطة مغناطيسية متناظرة على الجانبين.',
      },
      {
        id: 'astheno',
        labelAr: 'تيارات الحمل (البرنس)',
        metricLtr: 'U · Th · K',
        detailAr: 'تفكّك العناصر المشعة في البرنس يولّد حرارة تحرّك تيارات حمل صاعدة تحت الظهرة ونازلة عند الغوص.',
      },
      {
        id: 'benioff',
        labelAr: 'خندق الغوص ومستوى بينيوف',
        metricLtr: '0 → 600 km',
        detailAr: 'انغراز الليتوسفير المحيطي البارد والأكثر كثافة تحت القاري، مع بؤر زلزالية مائلة تصل إلى 600 كم.',
      },
      {
        id: 'volcano',
        labelAr: 'بركانية أنديزيتية انفجارية',
        metricLtr: 'H₂O + ماغما',
        detailAr: 'ترافق مناطق الغوص براكين انفجارية وتشكل سلاسل جبلية هامشية (مثل الأنديز).',
      },
    ],
  },
  'd3-earth': {
    titleAr: 'منحنى سرعة الموجات الزلزالية P و S ونموذج البنية الداخلية للأرض',
    subtitleAr: 'الربط بين تغيّرات سرعة الموجات (km/s) والانقطاعات الثلاثة والحالة الفيزيائية للأغلفة',
    pageRef: 'الكتاب المدرسي ص 260 – 276',
    takeawayAr:
      'اختفاء الموجات S فجأة عند عمق 2900 كم (انقطاع غوتنبرغ) يثبت أن النواة الخارجية سائلة، بينما مرورها عبر الأستينوسفير (LVZ) يثبت أنه صلب مرن وليس سائلاً.',
    captainTipDarija:
      'احفظ هاد الثلاث أرقام ذهب: موهو (7–30 كم)، غوتنبرغ (2900 كم — تختفي S!)، ليمان (5100 كم — ترجع P تزيد!). ورد بالك تقول الأستينوسفير سائل!',
    hotspots: [
      {
        id: 'moho',
        labelAr: 'انقطاع موهو و LVZ',
        metricLtr: '30 km · LVZ 100 km',
        detailAr: 'موهو يفصل القشرة (غرانيت/بازلت) عن البرنس البيريدوتيتي؛ وتباطؤ LVZ يحدد بداية الأستينوسفير الصلب المرن.',
      },
      {
        id: 'gutenberg',
        labelAr: 'انقطاع غوتنبرغ (اختفاء S)',
        metricLtr: '2900 km · S = 0',
        detailAr: 'تراجع حاد لسرعة P (من 13.7 إلى 8.1 km/s) واختفاء كلي لـ S ← النواة الخارجية سائلة (حديد + نيكل).',
      },
      {
        id: 'lehmann',
        labelAr: 'انقطاع ليمان (البذرة الصلبة)',
        metricLtr: '5100 → 6370 km',
        detailAr: 'قفزة جديدة في سرعة P نحو 11.2 km/s ← النواة الداخلية (البذرة) صلبة بسبب الضغط الهائل.',
      },
      {
        id: 'shadow',
        labelAr: 'منطقة الظل الزلزالي',
        metricLtr: '103° – 143°',
        detailAr: 'انكسار P وغياب S عبر النواة الخارجية السائلة يخلق منطقة ظل لا تصلها الموجات المباشرة.',
      },
    ],
  },
  'd3-struct': {
    titleAr: 'سلسلة تحوّل الغابرو في الغوص (HP/BT) ومعقّد الأوفيوليت في التصادم',
    subtitleAr: 'المقارنة بين انصهار الظهرة (تخفيف الضغط) وانصهار الغوص (تحرير H₂O) وشاهد المحيط القديم',
    pageRef: 'الكتاب المدرسي ص 288 – 325',
    takeawayAr:
      'تحوّل صخور القشرة المحيطية الغائصة (شيست أخضر ← أزرق ← إكلوجيت) يحرّر الماء الذي يُميّه البيريدوتيت ويسبّب انصهاره الجزئي؛ أما الأوفيوليت في الجبال فيثبت تصادماً بعد انغلاق محيط قديم.',
    captainTipDarija:
      'في الباك ديما يسقسيك: واش هو سبب الانصهار؟ جاوب بدقة: في الظهرة «انخفاض الضغط»، بصح في الغوص «تحرير الماء H₂O من التحول وإماهة البيريدوتيت»!',
    hotspots: [
      {
        id: 'greenschist',
        labelAr: 'شيست أخضر (كلوريت + أكتينوت)',
        metricLtr: '10–25 km',
        detailAr: 'تحوّل حراري مائي للغابرو قرب المحيط بوجود معادن مُمَيَّهة غنية بـ OH⁻.',
      },
      {
        id: 'blueschist',
        labelAr: 'شيست أزرق (غلوكوفان)',
        metricLtr: 'HP / BT · ~35 km',
        detailAr: 'ارتفاع الضغط مع حرارة منخفضة يؤدي لظهور الغلوكوفان وبداية طرح جزيئات الماء H₂O.',
      },
      {
        id: 'eclogite',
        labelAr: 'إكلوجيت (جادييت + غرونا)',
        metricLtr: '> 60 km · طرح H₂O',
        detailAr: 'تجفيف شبه كلي للصفيحة الغائصة؛ يصعد H₂O إلى برنس الصفيحة الطافية فيخفض درجة انصهار البيريدوتيت (ماغما أنديزيتية).',
      },
      {
        id: 'ophiolite',
        labelAr: 'معقّد الأوفيوليت (التصادم)',
        metricLtr: 'رسوبيات / بازلت / غابرو / بيريدوتيت',
        detailAr: 'قطعة من ليتوسفير محيطي مدفوعة فوق قارة أثناء التصادم القاري: الشاهد القاطع على محيط قديم اختفى.',
      },
    ],
  },
};

export function GeologySvgViz({ chapterId }: GeologySvgVizProps) {
  const plate = GEOLOGY_PLATES[chapterId];
  const [zoomScale, setZoomScale] = useState<number>(VIZ_ZOOM_MIN);
  const [activeHotspotId, setActiveHotspotId] = useState<string>(plate.hotspots[0].id);
  const [downloadedNotice, setDownloadedNotice] = useState(false);
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    setActiveHotspotId(GEOLOGY_PLATES[chapterId].hotspots[0].id);
    setZoomScale(VIZ_ZOOM_MIN);
  }, [chapterId]);

  const activeHotspot =
    plate.hotspots.find((h) => h.id === activeHotspotId) ?? plate.hotspots[0];

  const handleDownloadSvg = () => {
    const svgEl = svgRef.current;
    if (!svgEl) return;
    const serializer = new XMLSerializer();
    let source = serializer.serializeToString(svgEl);
    if (!source.includes('xmlns="http://www.w3.org/2000/svg"')) {
      source = source.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    }
    const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `kunz-bac-svt-${chapterId}.svg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setDownloadedNotice(true);
    window.setTimeout(() => setDownloadedNotice(false), 2000);
  };

  return (
    <div
      data-testid="geology-svg-studio"
      className="rounded-2xl border border-stone-200 bg-stone-50/70 p-3.5 sm:p-4 dark:border-slate-800 dark:bg-slate-950/60"
    >
      {/* Top Header + Zoom & Export */}
      <div className="flex flex-wrap items-start justify-between gap-2.5 border-b border-stone-200 pb-3 dark:border-slate-800">
        <div className="min-w-0">
          <h3 className="text-sm font-extrabold text-stone-950 sm:text-base dark:text-white">
            {plate.titleAr}
          </h3>
          <p className="mt-0.5 text-xs font-medium text-stone-600 dark:text-slate-400">
            {plate.subtitleAr}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-bold text-stone-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
            <BookOpen className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <span>{plate.pageRef}</span>
          </span>

          <div
            role="group"
            aria-label="التحكم في تكبير الرسم الجيولوجي"
            className="inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900"
          >
            <button
              type="button"
              onClick={() => setZoomScale((z) => stepVizZoom(z, 'out'))}
              disabled={zoomScale <= VIZ_ZOOM_MIN}
              aria-label="تصغير المخطط الجيولوجي"
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-stone-700 hover:bg-stone-100 disabled:opacity-40 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <span className="min-w-[40px] text-center text-[11px] font-extrabold text-stone-800 tabular-nums dark:text-slate-200">
              {formatZoomPercent(zoomScale)}
            </span>
            <button
              type="button"
              onClick={() => setZoomScale((z) => stepVizZoom(z, 'in'))}
              disabled={zoomScale >= VIZ_ZOOM_MAX}
              aria-label="تكبير المخطط الجيولوجي"
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-stone-700 hover:bg-stone-100 disabled:opacity-40 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            {zoomScale > VIZ_ZOOM_MIN && (
              <button
                type="button"
                onClick={() => setZoomScale((z) => stepVizZoom(z, 'reset'))}
                aria-label="إعادة ضبط التكبير"
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-stone-700 hover:bg-stone-100 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleDownloadSvg}
            aria-label="حفظ الوثيقة الجيولوجية SVG"
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-extrabold text-stone-800 transition-colors hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{downloadedNotice ? 'تم الحفظ ✓' : 'حفظ SVG'}</span>
          </button>
        </div>
      </div>

      {/* Responsive SVG Canvas */}
      <div className="mt-3 overflow-x-auto rounded-xl border border-stone-200 bg-white p-2 dark:border-slate-800 dark:bg-slate-900">
        <div
          className="mx-auto transition-[width] duration-200"
          style={{
            width: `${Math.round(zoomScale * 100)}%`,
            minWidth: zoomScale > VIZ_ZOOM_MIN ? '640px' : '100%',
          }}
        >
          {chapterId === 'd3-plates' && (
            <PlatesTectonicsSvg
              svgRef={svgRef}
              activeId={activeHotspot.id}
              onSelect={setActiveHotspotId}
            />
          )}
          {chapterId === 'd3-earth' && (
            <EarthSeismicWavesSvg
              svgRef={svgRef}
              activeId={activeHotspot.id}
              onSelect={setActiveHotspotId}
            />
          )}
          {chapterId === 'd3-struct' && (
            <SubductionOphioliteSvg
              svgRef={svgRef}
              activeId={activeHotspot.id}
              onSelect={setActiveHotspotId}
            />
          )}
        </div>
      </div>

      {/* Interactive Hotspot Chips + Live Readout */}
      <div className="mt-3 space-y-2">
        <div
          role="group"
          aria-label="استكشف عناصر المخطط الجيولوجي"
          className="flex flex-wrap gap-1.5"
        >
          {plate.hotspots.map((spot) => {
            const active = spot.id === activeHotspot.id;
            return (
              <button
                key={spot.id}
                type="button"
                aria-pressed={active}
                onClick={() => setActiveHotspotId(spot.id)}
                className={`min-h-[36px] rounded-xl border px-3 py-1.5 text-xs font-extrabold transition-colors ${
                  active
                    ? 'border-amber-600 bg-amber-600 text-white dark:border-amber-400 dark:bg-amber-400 dark:text-slate-950'
                    : 'border-stone-200 bg-white text-stone-800 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                {spot.labelAr}
              </button>
            );
          })}
        </div>

        <div
          aria-live="polite"
          data-testid="geology-hotspot-readout"
          className="flex flex-col gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between dark:border-amber-500/30 dark:bg-amber-500/10"
        >
          <div className="min-w-0 flex-1">
            <span className="block text-xs font-extrabold text-amber-900 dark:text-amber-200">
              {activeHotspot.labelAr}
            </span>
            <p className="mt-0.5 text-xs font-medium leading-relaxed text-stone-800 dark:text-slate-200">
              {activeHotspot.detailAr}
            </p>
          </div>
          {activeHotspot.metricLtr && (
            <span
              dir="ltr"
              className="shrink-0 rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-extrabold text-amber-900 tabular-nums dark:border-amber-500/40 dark:bg-slate-900 dark:text-amber-200"
            >
              {activeHotspot.metricLtr}
            </span>
          )}
        </div>
      </div>

      {/* Takeaway + Captain Darija Tip */}
      <div className="mt-3 grid grid-cols-1 gap-2.5 lg:grid-cols-12">
        <div className="min-w-0 rounded-xl border border-stone-200 bg-white p-3 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900">
          <span className="block text-[11px] font-extrabold text-stone-500 dark:text-slate-400">
            الخلاصة الجيولوجية الرسمية (بلغة الباك):
          </span>
          <p className="mt-1 text-xs font-bold leading-relaxed text-stone-900 dark:text-slate-100">
            {plate.takeawayAr}
          </p>
        </div>

        <div className="min-w-0 flex items-start gap-2.5 rounded-xl border border-teal-200/80 bg-teal-50/70 p-3 lg:col-span-6 dark:border-teal-500/30 dark:bg-teal-500/10">
          <CaptainAvatar size="sm" className="mt-0.5 shrink-0" />
          <div className="min-w-0 flex-1">
            <span className="block text-[11px] font-extrabold text-teal-800 dark:text-teal-300">
              نصيحة كوتش سينا: كيفاش تستغل هاد الرسم؟
            </span>
            <p className="mt-1 text-xs font-medium leading-relaxed text-stone-900 dark:text-slate-100">
              {plate.captainTipDarija}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

interface SubSvgProps {
  svgRef: React.RefObject<SVGSVGElement | null>;
  activeId: string;
  onSelect: (id: string) => void;
}

/** 1. Plate Tectonics SVG: Ridge Divergence + Oceanic Lithosphere + Trench Subduction (Benioff) + Convection */
function PlatesTectonicsSvg({ svgRef, activeId, onSelect }: SubSvgProps) {
  return (
    <svg
      ref={svgRef}
      viewBox="0 0 760 330"
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label="مقطع تخطيطي لحركة الصفائح التكتونية: ظهرة محيطية، غوص وفق مستوى بينيوف، وتيارات حمل حراري"
      className="h-auto w-full select-none"
    >
      <rect x="0" y="0" width="760" height="330" rx="14" className="fill-stone-50 dark:fill-slate-950" />

      {/* Ocean water band */}
      <rect x="24" y="64" width="486" height="44" fill="#0EA5E9" fillOpacity="0.18" />
      <text x="275" y="88" textAnchor="middle" fontSize="12" fontWeight="800" className="fill-sky-800 dark:fill-sky-300">
        المحيط (أشرطة مغناطيسية متناظرة حول الظهرة)
      </text>

      {/* Asthenosphere background */}
      <rect x="24" y="156" width="712" height="150" rx="10" fill="#F59E0B" fillOpacity="0.14" />
      <text x="380" y="294" textAnchor="middle" fontSize="13" fontWeight="800" className="fill-amber-900 dark:fill-amber-200">
        الأستينوسفير (صلب مرن/لدن) · تيارات الحمل الحراري (تفكك U · Th · K)
      </text>

      {/* Oceanic Lithosphere Slab moving right & subducting */}
      <path
        d="M 24 114 L 164 102 L 180 92 L 196 102 L 490 112 L 620 248 L 585 268 L 468 148 L 196 142 L 180 128 L 164 142 L 24 148 Z"
        fill="#0F766E"
        fillOpacity="0.82"
        stroke="#115E59"
        strokeWidth="2"
      />

      {/* Symmetric magnetic stripes on ridge */}
      <g opacity="0.9">
        <rect x="135" y="106" width="14" height="10" fill="#1E293B" />
        <rect x="152" y="104" width="10" height="10" fill="#F8FAFC" />
        <rect x="198" y="104" width="10" height="10" fill="#F8FAFC" />
        <rect x="211" y="106" width="14" height="10" fill="#1E293B" />
      </g>

      {/* Magma plume rising at ridge */}
      <path
        d="M 162 232 C 166 184 174 150 180 100 C 186 150 194 184 198 232 Z"
        fill="#EF4444"
        fillOpacity="0.8"
      />

      {/* Continental Lithosphere overriding plate */}
      <path
        d="M 500 108 L 575 74 L 610 56 L 642 78 L 736 86 L 736 164 L 534 164 Z"
        fill="#92400E"
        fillOpacity="0.72"
        stroke="#78350F"
        strokeWidth="2"
      />

      {/* Andesitic Volcano plume */}
      <path d="M 600 66 L 610 38 L 620 66 Z" fill="#DC2626" />
      <circle cx="610" cy="30" r="8" fill="#64748B" fillOpacity="0.45" />
      <circle cx="622" cy="24" r="6" fill="#64748B" fillOpacity="0.35" />

      {/* Benioff seismic foci along subducting slab */}
      <g>
        {[
          { x: 500, y: 126 },
          { x: 526, y: 152 },
          { x: 552, y: 178 },
          { x: 578, y: 206 },
          { x: 604, y: 236 },
        ].map((pt, idx) => (
          <circle
            key={idx}
            cx={pt.x}
            cy={pt.y}
            r="5.5"
            fill="#FACC15"
            stroke="#B45309"
            strokeWidth="2"
          />
        ))}
      </g>

      {/* Convection loop arrows */}
      <g fill="none" stroke="#D97706" strokeWidth="2.5" strokeDasharray="6 4">
        <path d="M 225 225 C 225 182 415 182 435 225 C 445 256 225 262 225 225" />
        <path d="M 140 225 C 140 185 55 185 55 225 C 55 256 140 258 140 225" />
      </g>

      {/* Divergence & Convergence arrows */}
      <g fill="none" stroke="#0F172A" strokeWidth="2.4" className="dark:stroke-white">
        <line x1="160" y1="126" x2="112" y2="126" />
        <polyline points="120,121 112,126 120,131" />
        <line x1="204" y1="126" x2="262" y2="126" />
        <polyline points="254,121 262,126 254,131" />
      </g>

      {/* Interactive Labels (strictly textAnchor="middle" inside bounded pills) */}
      <g
        role="button"
        tabIndex={0}
        onClick={() => onSelect('ridge')}
        onKeyDown={(e) => e.key === 'Enter' && onSelect('ridge')}
        className="cursor-pointer"
      >
        <rect
          x="98"
          y="18"
          width="164"
          height="32"
          rx="10"
          fill={activeId === 'ridge' ? '#D97706' : '#FFFFFF'}
          stroke="#D97706"
          strokeWidth="2"
        />
        <text
          x="180"
          y="38"
          textAnchor="middle"
          fontSize="12"
          fontWeight="800"
          fill={activeId === 'ridge' ? '#FFFFFF' : '#78350F'}
        >
          1. الظهرة المحيطية (تباعد)
        </text>
      </g>

      <g
        role="button"
        tabIndex={0}
        onClick={() => onSelect('astheno')}
        onKeyDown={(e) => e.key === 'Enter' && onSelect('astheno')}
        className="cursor-pointer"
      >
        <rect
          x="248"
          y="206"
          width="172"
          height="32"
          rx="10"
          fill={activeId === 'astheno' ? '#D97706' : '#FFFFFF'}
          stroke="#D97706"
          strokeWidth="2"
        />
        <text
          x="334"
          y="226"
          textAnchor="middle"
          fontSize="12"
          fontWeight="800"
          fill={activeId === 'astheno' ? '#FFFFFF' : '#78350F'}
        >
          2. تيارات الحمل الحراري
        </text>
      </g>

      <g
        role="button"
        tabIndex={0}
        onClick={() => onSelect('benioff')}
        onKeyDown={(e) => e.key === 'Enter' && onSelect('benioff')}
        className="cursor-pointer"
      >
        <rect
          x="372"
          y="18"
          width="172"
          height="32"
          rx="10"
          fill={activeId === 'benioff' ? '#D97706' : '#FFFFFF'}
          stroke="#D97706"
          strokeWidth="2"
        />
        <text
          x="458"
          y="38"
          textAnchor="middle"
          fontSize="12"
          fontWeight="800"
          fill={activeId === 'benioff' ? '#FFFFFF' : '#78350F'}
        >
          3. خندق غوص · مستوى بينيوف
        </text>
      </g>

      <g
        role="button"
        tabIndex={0}
        onClick={() => onSelect('volcano')}
        onKeyDown={(e) => e.key === 'Enter' && onSelect('volcano')}
        className="cursor-pointer"
      >
        <rect
          x="592"
          y="112"
          width="140"
          height="32"
          rx="10"
          fill={activeId === 'volcano' ? '#D97706' : '#FFFFFF'}
          stroke="#D97706"
          strokeWidth="2"
        />
        <text
          x="662"
          y="132"
          textAnchor="middle"
          fontSize="12"
          fontWeight="800"
          fill={activeId === 'volcano' ? '#FFFFFF' : '#78350F'}
        >
          4. بركانية أنديزيتية
        </text>
      </g>
    </svg>
  );
}

/** 2. Earth Interior & P/S Seismic Waves Velocity Graph (0 to 6370 km) */
function EarthSeismicWavesSvg({ svgRef, activeId, onSelect }: SubSvgProps) {
  // Depth x mapping: 0 km -> 74, 6370 km -> 710
  const xOf = (km: number) => 74 + (km / 6370) * 636;
  // Velocity y mapping: 0 km/s -> 262, 15 km/s -> 54
  const yOf = (v: number) => 262 - (v / 15) * 208;

  const pPoints = [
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
    .map(([d, v]) => `${xOf(d).toFixed(1)},${yOf(v).toFixed(1)}`)
    .join(' ');

  const sPoints = [
    [0, 3.6],
    [30, 4.5],
    [150, 4.2],
    [700, 5.9],
    [2900, 7.25],
    [2900, 0],
  ]
    .map(([d, v]) => `${xOf(d).toFixed(1)},${yOf(v).toFixed(1)}`)
    .join(' ');

  const xGutenberg = xOf(2900);
  const xLehmann = xOf(5100);
  const xMoho = xOf(120);

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 760 336"
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label="منحنى تغير سرعة الموجات الزلزالية P و S بدلالة العمق من السطح حتى 6370 كيلومتر والانقطاعات الثلاثة"
      className="h-auto w-full select-none"
    >
      <rect x="0" y="0" width="760" height="336" rx="14" className="fill-stone-50 dark:fill-slate-950" />

      {/* Layer Shaded Bands */}
      <rect x={xOf(0)} y="54" width={xOf(2900) - xOf(0)} height="208" fill="#10B981" fillOpacity="0.1" />
      <rect x={xGutenberg} y="54" width={xLehmann - xGutenberg} height="208" fill="#EF4444" fillOpacity="0.12" />
      <rect x={xLehmann} y="54" width={xOf(6370) - xLehmann} height="208" fill="#F59E0B" fillOpacity="0.16" />

      {/* Layer Titles */}
      <text x={(xOf(0) + xGutenberg) / 2} y="42" textAnchor="middle" fontSize="12" fontWeight="800" className="fill-emerald-800 dark:fill-emerald-300">
        البرنس الصلب (بيريدوتيت)
      </text>
      <text x={(xGutenberg + xLehmann) / 2} y="42" textAnchor="middle" fontSize="12" fontWeight="800" className="fill-rose-800 dark:fill-rose-300">
        النواة الخارجية (سائلة!)
      </text>
      <text x={(xLehmann + xOf(6370)) / 2} y="42" textAnchor="middle" fontSize="12" fontWeight="800" className="fill-amber-900 dark:fill-amber-200">
        النواة الداخلية (صلبة)
      </text>

      {/* Axes */}
      <line x1="74" y1="54" x2="74" y2="262" stroke="#64748B" strokeWidth="2" />
      <line x1="74" y1="262" x2="710" y2="262" stroke="#64748B" strokeWidth="2" />

      {/* Horizontal grid & Y ticks */}
      {[0, 5, 10, 15].map((v) => (
        <g key={v}>
          <line x1="74" y1={yOf(v)} x2="710" y2={yOf(v)} stroke="#94A3B8" strokeOpacity="0.25" strokeDasharray="4 4" />
          <text x="58" y={yOf(v) + 4} textAnchor="middle" direction="ltr" fontSize="11" fontWeight="700" className="fill-stone-600 dark:fill-slate-400">
            {v}
          </text>
        </g>
      ))}
      <text x="38" y="28" textAnchor="middle" direction="ltr" fontSize="11" fontWeight="800" className="fill-stone-700 dark:fill-slate-300">
        km/s
      </text>

      {/* Discontinuity vertical markers */}
      <line x1={xGutenberg} y1="54" x2={xGutenberg} y2="262" stroke="#DC2626" strokeWidth="2.2" strokeDasharray="6 4" />
      <line x1={xLehmann} y1="54" x2={xLehmann} y2="262" stroke="#D97706" strokeWidth="2.2" strokeDasharray="6 4" />

      {/* Depth ticks (LTR) */}
      {[
        { km: 0, label: '0 km' },
        { km: 2900, label: '2900 km' },
        { km: 5100, label: '5100 km' },
        { km: 6370, label: '6370 km' },
      ].map((t) => (
        <text
          key={t.km}
          x={xOf(t.km)}
          y="282"
          textAnchor="middle"
          direction="ltr"
          fontSize="11"
          fontWeight="800"
          className="fill-stone-700 dark:fill-slate-300"
        >
          {t.label}
        </text>
      ))}

      {/* Curves P (Blue) and S (Violet) */}
      <polyline points={pPoints} fill="none" stroke="#2563EB" strokeWidth="3.5" strokeLinejoin="round" />
      <polyline points={sPoints} fill="none" stroke="#7C3AED" strokeWidth="3.5" strokeLinejoin="round" />

      {/* Curve Badges (generous widths so Arabic text stays cleanly inside pills & off curves) */}
      <rect x="148" y="64" width="152" height="24" rx="8" fill="#2563EB" />
      <text x="224" y="80" textAnchor="middle" fontSize="11" fontWeight="800" fill="#FFFFFF">
        الموجات P (صلب + سائل)
      </text>
      <rect x="150" y="212" width="144" height="24" rx="8" fill="#7C3AED" />
      <text x="222" y="228" textAnchor="middle" fontSize="11" fontWeight="800" fill="#FFFFFF">
        الموجات S (صلب فقط)
      </text>

      {/* S vanishes callout */}
      <rect x={xGutenberg + 20} y="208" width="178" height="28" rx="8" fill="#FEE2E2" stroke="#DC2626" strokeWidth="1.5" />
      <text x={xGutenberg + 109} y="226" textAnchor="middle" fontSize="11" fontWeight="800" fill="#991B1B">
        اختفاء تام لـ S ← نواة سائلة!
      </text>

      {/* Interactive Bottom Discontinuity Badges */}
      <g
        role="button"
        tabIndex={0}
        onClick={() => onSelect('moho')}
        onKeyDown={(e) => e.key === 'Enter' && onSelect('moho')}
        className="cursor-pointer"
      >
        <rect
          x={xMoho - 30}
          y="294"
          width="148"
          height="30"
          rx="9"
          fill={activeId === 'moho' ? '#0D9488' : '#FFFFFF'}
          stroke="#0D9488"
          strokeWidth="2"
        />
        <text
          x={xMoho + 44}
          y="313"
          textAnchor="middle"
          fontSize="11"
          fontWeight="800"
          fill={activeId === 'moho' ? '#FFFFFF' : '#115E59'}
        >
          موهو + LVZ (أستينوسفير)
        </text>
      </g>

      <g
        role="button"
        tabIndex={0}
        onClick={() => onSelect('gutenberg')}
        onKeyDown={(e) => e.key === 'Enter' && onSelect('gutenberg')}
        className="cursor-pointer"
      >
        <rect
          x={xGutenberg - 68}
          y="294"
          width="136"
          height="30"
          rx="9"
          fill={activeId === 'gutenberg' ? '#DC2626' : '#FFFFFF'}
          stroke="#DC2626"
          strokeWidth="2"
        />
        <text
          x={xGutenberg}
          y="313"
          textAnchor="middle"
          fontSize="11"
          fontWeight="800"
          fill={activeId === 'gutenberg' ? '#FFFFFF' : '#991B1B'}
        >
          انقطاع غوتنبرغ
        </text>
      </g>

      <g
        role="button"
        tabIndex={0}
        onClick={() => onSelect('lehmann')}
        onKeyDown={(e) => e.key === 'Enter' && onSelect('lehmann')}
        className="cursor-pointer"
      >
        <rect
          x={xLehmann - 62}
          y="294"
          width="124"
          height="30"
          rx="9"
          fill={activeId === 'lehmann' ? '#D97706' : '#FFFFFF'}
          stroke="#D97706"
          strokeWidth="2"
        />
        <text
          x={xLehmann}
          y="313"
          textAnchor="middle"
          fontSize="11"
          fontWeight="800"
          fill={activeId === 'lehmann' ? '#FFFFFF' : '#92400E'}
        >
          انقطاع ليمان
        </text>
      </g>
    </svg>
  );
}

/** 3. Subduction Metamorphism Sequence (Green -> Blue -> Eclogite + H2O) & Ophiolite Column */
function SubductionOphioliteSvg({ svgRef, activeId, onSelect }: SubSvgProps) {
  return (
    <svg
      ref={svgRef}
      viewBox="0 0 760 330"
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label="مخطط سلسلة تحول صخور القشرة المحيطية في الغوص من شيست أخضر إلى أزرق ثم إكلوجيت مع تحرير الماء وعمود الأوفيوليت"
      className="h-auto w-full select-none"
    >
      <rect x="0" y="0" width="760" height="330" rx="14" className="fill-stone-50 dark:fill-slate-950" />

      {/* Left Panel: Metamorphism Chain in Subduction (HP/BT) */}
      <rect x="20" y="20" width="468" height="290" rx="12" fill="#FFFFFF" fillOpacity="0.85" stroke="#E7E5E4" strokeWidth="1.5" className="dark:fill-slate-900 dark:stroke-slate-700" />
      <text x="254" y="46" textAnchor="middle" fontSize="13" fontWeight="800" className="fill-stone-900 dark:fill-white">
        1. الغوص: سلسلة التحوّل (HP/BT) وتحرير H₂O لإماهة البرنس
      </text>

      {/* 3 Metamorphic Facies Boxes */}
      <g
        role="button"
        tabIndex={0}
        onClick={() => onSelect('greenschist')}
        onKeyDown={(e) => e.key === 'Enter' && onSelect('greenschist')}
        className="cursor-pointer"
      >
        <rect
          x="38"
          y="70"
          width="126"
          height="78"
          rx="12"
          fill={activeId === 'greenschist' ? '#059669' : '#ECFDF5'}
          stroke="#059669"
          strokeWidth="2.2"
        />
        <text x="101" y="96" textAnchor="middle" fontSize="12" fontWeight="800" fill={activeId === 'greenschist' ? '#FFFFFF' : '#065F46'}>
          شيست أخضر
        </text>
        <text x="101" y="116" textAnchor="middle" fontSize="10.5" fontWeight="700" fill={activeId === 'greenschist' ? '#D1FAE5' : '#047857'}>
          كلوريت + أكتينوت
        </text>
        <text x="101" y="134" textAnchor="middle" direction="ltr" fontSize="10" fontWeight="800" fill={activeId === 'greenschist' ? '#FFFFFF' : '#065F46'}>
          10–25 km
        </text>
      </g>

      <line x1="168" y1="109" x2="188" y2="109" stroke="#64748B" strokeWidth="2.5" />
      <polyline points="182,104 188,109 182,114" fill="none" stroke="#64748B" strokeWidth="2.5" />

      <g
        role="button"
        tabIndex={0}
        onClick={() => onSelect('blueschist')}
        onKeyDown={(e) => e.key === 'Enter' && onSelect('blueschist')}
        className="cursor-pointer"
      >
        <rect
          x="192"
          y="70"
          width="126"
          height="78"
          rx="12"
          fill={activeId === 'blueschist' ? '#2563EB' : '#EFF6FF'}
          stroke="#2563EB"
          strokeWidth="2.2"
        />
        <text x="255" y="96" textAnchor="middle" fontSize="12" fontWeight="800" fill={activeId === 'blueschist' ? '#FFFFFF' : '#1E3A8A'}>
          شيست أزرق
        </text>
        <text x="255" y="116" textAnchor="middle" fontSize="10.5" fontWeight="700" fill={activeId === 'blueschist' ? '#DBEAFE' : '#1D4ED8'}>
          غلوكوفان (طرح H₂O)
        </text>
        <text x="255" y="134" textAnchor="middle" direction="ltr" fontSize="10" fontWeight="800" fill={activeId === 'blueschist' ? '#FFFFFF' : '#1E3A8A'}>
          HP / BT · 35 km
        </text>
      </g>

      <line x1="322" y1="109" x2="342" y2="109" stroke="#64748B" strokeWidth="2.5" />
      <polyline points="336,104 342,109 336,114" fill="none" stroke="#64748B" strokeWidth="2.5" />

      <g
        role="button"
        tabIndex={0}
        onClick={() => onSelect('eclogite')}
        onKeyDown={(e) => e.key === 'Enter' && onSelect('eclogite')}
        className="cursor-pointer"
      >
        <rect
          x="346"
          y="70"
          width="126"
          height="78"
          rx="12"
          fill={activeId === 'eclogite' ? '#DC2626' : '#FEF2F2'}
          stroke="#DC2626"
          strokeWidth="2.2"
        />
        <text x="409" y="96" textAnchor="middle" fontSize="12" fontWeight="800" fill={activeId === 'eclogite' ? '#FFFFFF' : '#7F1D1D'}>
          إكلوجيت
        </text>
        <text x="409" y="116" textAnchor="middle" fontSize="10.5" fontWeight="700" fill={activeId === 'eclogite' ? '#FEE2E2' : '#B91C1C'}>
          جادييت + غرونا
        </text>
        <text x="409" y="134" textAnchor="middle" direction="ltr" fontSize="10" fontWeight="800" fill={activeId === 'eclogite' ? '#FFFFFF' : '#7F1D1D'}>
          &gt; 60 km · H₂O ↑
        </text>
      </g>

      {/* Downward H2O release arrows to Mantle Melting */}
      <line x1="255" y1="150" x2="255" y2="196" stroke="#0EA5E9" strokeWidth="3" strokeDasharray="5 3" />
      <line x1="409" y1="150" x2="409" y2="196" stroke="#0EA5E9" strokeWidth="3" strokeDasharray="5 3" />
      <rect x="278" y="160" width="110" height="24" rx="8" fill="#0EA5E9" />
      <text x="333" y="176" textAnchor="middle" fontSize="11" fontWeight="800" fill="#FFFFFF">
        تحرير الماء H₂O
      </text>

      {/* Partial Melting Box */}
      <rect x="52" y="200" width="404" height="90" rx="12" fill="#FEF3C7" stroke="#D97706" strokeWidth="2" />
      <text x="254" y="226" textAnchor="middle" fontSize="12.5" fontWeight="800" fill="#92400E">
        إماهة بيريدوتيت البرنس ← انخفاض درجة الانصهار الجزئي
      </text>
      <text x="254" y="250" textAnchor="middle" fontSize="12" fontWeight="800" fill="#B91C1C">
        تولّد ماغما أنديزيتية ← براكين انفجارية (أنديزيت) + بلوتون (غرانوديوريت)
      </text>
      <text x="254" y="274" textAnchor="middle" fontSize="11" fontWeight="700" fill="#78350F">
        عكس الظهرة: في الظهرة ينصهر البيريدوتيت بتخفيف الضغط دون إماهة!
      </text>

      {/* Right Panel: Ophiolite Sequence (Collision Proof) */}
      <g
        role="button"
        tabIndex={0}
        onClick={() => onSelect('ophiolite')}
        onKeyDown={(e) => e.key === 'Enter' && onSelect('ophiolite')}
        className="cursor-pointer"
      >
        <rect
          x="506"
          y="20"
          width="234"
          height="290"
          rx="12"
          fill="#FFFFFF"
          stroke={activeId === 'ophiolite' ? '#D97706' : '#E7E5E4'}
          strokeWidth={activeId === 'ophiolite' ? '2.8' : '1.5'}
          className="dark:fill-slate-900 dark:stroke-slate-700"
        />
        <text x="623" y="46" textAnchor="middle" fontSize="13" fontWeight="800" className="fill-stone-900 dark:fill-white">
          2. التصادم: معقّد الأوفيوليت
        </text>
        <text x="623" y="64" textAnchor="middle" fontSize="10.5" fontWeight="700" className="fill-amber-700 dark:fill-amber-300">
          شاهد على ليتوسفير محيطي قديم
        </text>

        {/* 4 Ophiolite strata from top to bottom */}
        <rect x="526" y="78" width="194" height="44" rx="8" fill="#BAE6FD" stroke="#0284C7" strokeWidth="1.5" />
        <text x="623" y="104" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#0C4A6E">
          رسوبيات بحرية عميقة (راديولاريت)
        </text>

        <rect x="526" y="130" width="194" height="46" rx="8" fill="#334155" stroke="#0F172A" strokeWidth="1.5" />
        <text x="623" y="157" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#FFFFFF">
          بازلت وسائدي (بنية ميكروليتية)
        </text>

        <rect x="526" y="184" width="194" height="46" rx="8" fill="#64748B" stroke="#334155" strokeWidth="1.5" />
        <text x="623" y="211" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#FFFFFF">
          غابرو (بنية حبيبية) · انقطاع موهو ↓
        </text>

        <rect x="526" y="238" width="194" height="54" rx="8" fill="#065F46" stroke="#064E3B" strokeWidth="1.5" />
        <text x="623" y="262" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#FFFFFF">
          بيريدوتيت (برنس ليتوسفيري)
        </text>
        <text x="623" y="280" textAnchor="middle" fontSize="10" fontWeight="700" fill="#A7F3D0">
          مدفوع فوق القشرة القارية عند التصادم
        </text>
      </g>
    </svg>
  );
}
