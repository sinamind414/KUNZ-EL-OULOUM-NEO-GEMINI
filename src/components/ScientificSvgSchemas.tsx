// src/components/ScientificSvgSchemas.tsx
// Vector-sharp official Algerian 3AS BAC SVT functional schemas (Units u1..u6).
// Supports interactive Hide-Labels Recall Mode ("أخفِ البيانات") with clickable numbered hotspots.

import type { RefObject } from 'react';
import type { UnitId } from '../lib/curriculumEngine';

interface ScientificSvgSchemasProps {
  unitId: UnitId;
  subMode: string;
  hideLabels: boolean;
  revealedIds: readonly number[];
  onRevealId: (id: number) => void;
  svgRef?: RefObject<SVGSVGElement | null>;
}

const FONT_STACK = 'Cairo, Tajawal, system-ui, -apple-system, sans-serif';

interface SchemaNodeProps {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  title: string;
  subtitle?: string;
  tone: 'teal' | 'blue' | 'amber' | 'violet' | 'rose' | 'emerald' | 'stone';
  hideLabels: boolean;
  revealedIds: readonly number[];
  onRevealId: (id: number) => void;
}

const TONE_BOX: Record<SchemaNodeProps['tone'], string> = {
  teal: 'fill-teal-50 stroke-teal-400 dark:fill-teal-950/85 dark:stroke-teal-500',
  blue: 'fill-blue-50 stroke-blue-400 dark:fill-blue-950/85 dark:stroke-blue-500',
  amber: 'fill-amber-50 stroke-amber-400 dark:fill-amber-950/85 dark:stroke-amber-500',
  violet: 'fill-violet-50 stroke-violet-400 dark:fill-violet-950/85 dark:stroke-violet-500',
  rose: 'fill-rose-50 stroke-rose-400 dark:fill-rose-950/85 dark:stroke-rose-500',
  emerald: 'fill-emerald-50 stroke-emerald-400 dark:fill-emerald-950/85 dark:stroke-emerald-500',
  stone: 'fill-stone-50 stroke-stone-300 dark:fill-slate-900 dark:stroke-slate-600',
};

const TONE_TEXT: Record<SchemaNodeProps['tone'], string> = {
  teal: 'fill-teal-950 dark:fill-teal-100',
  blue: 'fill-blue-950 dark:fill-blue-100',
  amber: 'fill-amber-950 dark:fill-amber-100',
  violet: 'fill-violet-950 dark:fill-violet-100',
  rose: 'fill-rose-950 dark:fill-rose-100',
  emerald: 'fill-emerald-950 dark:fill-emerald-100',
  stone: 'fill-stone-900 dark:fill-slate-100',
};

const TONE_BADGE: Record<SchemaNodeProps['tone'], string> = {
  teal: '#0D9488',
  blue: '#2563EB',
  amber: '#D97706',
  violet: '#7C3AED',
  rose: '#E11D48',
  emerald: '#059669',
  stone: '#44403C',
};

/** Interactive numbered box that masks its official BAC label during Hide-Labels Quiz Mode */
function RecallNode({
  id,
  x,
  y,
  w,
  h,
  title,
  subtitle,
  tone,
  hideLabels,
  revealedIds,
  onRevealId,
}: SchemaNodeProps) {
  const isMasked = hideLabels && !revealedIds.includes(id);
  const cx = x + w / 2;

  return (
    <g
      onClick={isMasked ? () => onRevealId(id) : undefined}
      onKeyDown={
        isMasked
          ? (event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                onRevealId(id);
              }
            }
          : undefined
      }
      tabIndex={isMasked ? 0 : undefined}
      className={isMasked ? 'cursor-pointer focus:outline-none' : undefined}
      role={isMasked ? 'button' : undefined}
      aria-label={isMasked ? `اكشف البيان رقم ${id}` : title}
    >
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={10}
        className={
          isMasked
            ? 'fill-amber-50 stroke-amber-500 dark:fill-amber-950/70 dark:stroke-amber-400'
            : TONE_BOX[tone]
        }
        strokeWidth={isMasked ? '2' : '1.6'}
        strokeDasharray={isMasked ? '5 3' : undefined}
      />

      {/* Numbered badge on top-right corner */}
      <circle
        cx={x + w - 12}
        cy={y + 12}
        r={10}
        fill={isMasked ? '#D97706' : TONE_BADGE[tone]}
      />
      <text
        x={x + w - 12}
        y={y + 16}
        textAnchor="middle"
        direction="ltr"
        fill="#FFFFFF"
        className="text-[10.5px] font-extrabold"
      >
        {id}
      </text>

      {isMasked ? (
        <>
          <text
            x={cx - 6}
            y={y + h / 2 + 1}
            textAnchor="middle"
            direction="rtl"
            className="fill-amber-900 text-[12px] font-extrabold dark:fill-amber-200"
          >
            بيان ({id}) ؟
          </text>
          <text
            x={cx - 6}
            y={y + h / 2 + 16}
            textAnchor="middle"
            direction="rtl"
            className="fill-amber-700 text-[9.5px] font-bold dark:fill-amber-300"
          >
            اضغط للكشف
          </text>
        </>
      ) : (
        <>
          <text
            x={cx - 6}
            y={subtitle ? y + h / 2 - 2 : y + h / 2 + 4}
            textAnchor="middle"
            direction="rtl"
            className={`text-[11.5px] font-extrabold ${TONE_TEXT[tone]}`}
          >
            {title}
          </text>
          {subtitle && (
            <text
              x={cx - 6}
              y={y + h / 2 + 14}
              textAnchor="middle"
              direction="rtl"
              className="fill-stone-600 text-[9.5px] font-bold dark:fill-slate-300"
            >
              {subtitle}
            </text>
          )}
        </>
      )}
    </g>
  );
}

/** Unit 1 — p. 35: المخطط التحصيلي لآلية تركيب البروتين (النواة ← الهيولى) */
function U1ProteinSchema(props: Omit<ScientificSvgSchemasProps, 'unitId' | 'subMode' | 'svgRef'> & { idPrefix: string }) {
  const { hideLabels, revealedIds, onRevealId, idPrefix } = props;
  return (
    <>
      {/* Left Compartment: Cytoplasm (الهيولى — الترجمة) */}
      <rect x={24} y={24} width={382} height={312} rx={16} className="fill-emerald-50/40 stroke-emerald-300 dark:fill-emerald-950/20 dark:stroke-emerald-700" strokeWidth="1.8" />
      <text x={215} y={48} textAnchor="middle" direction="rtl" className="fill-emerald-900 text-[13px] font-extrabold dark:fill-emerald-300">
        الهيولى · مرحلة الترجمة (التركيب البروتيني)
      </text>

      {/* Right Compartment: Nucleus (النواة — الاستنساخ) */}
      <rect x={442} y={24} width={294} height={312} rx={16} className="fill-teal-50/55 stroke-teal-500 dark:fill-teal-950/30 dark:stroke-teal-500" strokeWidth="2.2" strokeDasharray="8 5" />
      <text x={589} y={48} textAnchor="middle" direction="rtl" className="fill-teal-900 text-[13px] font-extrabold dark:fill-teal-300">
        النواة · مرحلة الاستنساخ
      </text>

      {/* Nuclear Pore Bridge */}
      <rect x={406} y={150} width={36} height={42} rx={6} className="fill-amber-100 stroke-amber-500 dark:fill-amber-950 dark:stroke-amber-400" strokeWidth="1.6" />
      <rect x={392} y={122} width={64} height={20} rx={6} className="fill-white stroke-amber-300 dark:fill-slate-900 dark:stroke-amber-600" />
      <text x={424} y={136} textAnchor="middle" direction="rtl" className="fill-amber-900 text-[10px] font-extrabold dark:fill-amber-300">
        ثقب نووي
      </text>

      {/* DNA double helix schematic accent */}
      <path d="M 480 86 Q 515 74, 550 86 T 620 86 T 690 86" fill="none" stroke="#0D9488" strokeWidth="2" opacity="0.45" />

      {/* Recall Nodes */}
      <RecallNode id={1} x={470} y={70} w={238} h={52} title="مورثة (ADN)" subtitle="سلسلة مستنسخة 3' ← 5'" tone="teal" hideLabels={hideLabels} revealedIds={revealedIds} onRevealId={onRevealId} />
      <RecallNode id={2} x={470} y={144} w={238} h={52} title="إنزيم ARN بوليميراز" subtitle="+ نيوكليوتيدات ريبيّة حرّة + ATP" tone="blue" hideLabels={hideLabels} revealedIds={revealedIds} onRevealId={onRevealId} />
      <RecallNode id={3} x={470} y={222} w={238} h={56} title="ARNm ناضج" subtitle="بعد النضج (حذف الإنترونات) يخرج للهيولى" tone="amber" hideLabels={hideLabels} revealedIds={revealedIds} onRevealId={onRevealId} />

      <RecallNode id={4} x={196} y={138} w={190} h={60} title="الريبوزوم" subtitle="تحت وحدة صغرى + كبرى (الموقعان P و A)" tone="emerald" hideLabels={hideLabels} revealedIds={revealedIds} onRevealId={onRevealId} />
      <RecallNode id={5} x={196} y={66} w={190} h={52} title="ARNt + حمض أميني" subtitle="تنشط بواسطة إنزيم الربط + ATP" tone="violet" hideLabels={hideLabels} revealedIds={revealedIds} onRevealId={onRevealId} />
      <RecallNode id={6} x={42} y={226} w={344} h={56} title="سلسلة ببتيدية ← بروتين وظيفي" subtitle="البداية AUG (Met) ← استطالة ← نهاية UAA / UAG / UGA" tone="teal" hideLabels={hideLabels} revealedIds={revealedIds} onRevealId={onRevealId} />

      {/* Arrows */}
      <g className="text-stone-700 dark:text-slate-300" stroke="currentColor" strokeWidth="2" fill="none">
        <line x1={589} y1={122} x2={589} y2={141} markerEnd={`url(#${idPrefix}-arrow)`} />
        <line x1={589} y1={196} x2={589} y2={219} markerEnd={`url(#${idPrefix}-arrow)`} />
        <path d="M 470 248 L 424 248 L 424 168 L 389 168" markerEnd={`url(#${idPrefix}-arrow)`} />
        <line x1={291} y1={118} x2={291} y2={135} markerEnd={`url(#${idPrefix}-arrow)`} />
        <line x1={291} y1={198} x2={291} y2={223} markerEnd={`url(#${idPrefix}-arrow)`} />
      </g>

      {/* Bottom Formula */}
      <text x={380} y={316} textAnchor="middle" direction="rtl" className="fill-stone-600 text-[11px] font-bold dark:fill-slate-400">
        اتجاه التعبير المورثي: ADN (نواة) ← استنساخ ← ARNm ← ترجمة (هيولى) ← سلسلة ببتيدية
      </text>
    </>
  );
}

/** Unit 2 — pp. 43–50: مستويات البنية الفراغية + الروابط الأربع + تجربة Anfinsen */
function U2StructureSchema(props: Omit<ScientificSvgSchemasProps, 'unitId' | 'subMode' | 'svgRef'> & { idPrefix: string }) {
  const { hideLabels, revealedIds, onRevealId, idPrefix } = props;
  return (
    <>
      <text x={380} y={30} textAnchor="middle" direction="rtl" className="fill-stone-900 text-[13px] font-extrabold dark:fill-white">
        تدرّج مستويات البنية الفراغية للبروتين والروابط المثبّتة للاستقرار الوظيفي
      </text>

      {/* Top Row: Primary -> Secondary -> Quaternary */}
      <RecallNode id={1} x={534} y={50} w={200} h={64} title="بنية أولية" subtitle="تتابع أحماض أمينية (روابط ببتيدية)" tone="blue" hideLabels={hideLabels} revealedIds={revealedIds} onRevealId={onRevealId} />
      <RecallNode id={2} x={282} y={50} w={214} h={64} title="بنية ثانوية (α و β)" subtitle="حلزون α ووريقات β (روابط هيدروجينية)" tone="teal" hideLabels={hideLabels} revealedIds={revealedIds} onRevealId={onRevealId} />
      <RecallNode id={6} x={26} y={50} w={218} h={64} title="بنية رابعية (تحت وحدات)" subtitle="تجمّع عدة سلاسل ثالثية (الهيموغلوبين)" tone="violet" hideLabels={hideLabels} revealedIds={revealedIds} onRevealId={onRevealId} />

      {/* Arrows across top */}
      <g className="text-stone-700 dark:text-slate-300" stroke="currentColor" strokeWidth="2.2" fill="none">
        <line x1={534} y1={82} x2={500} y2={82} markerEnd={`url(#${idPrefix}-arrow)`} />
        <line x1={282} y1={82} x2={248} y2={82} markerEnd={`url(#${idPrefix}-arrow)`} />
        <line x1={389} y1={114} x2={389} y2={140} markerEnd={`url(#${idPrefix}-arrow)`} />
      </g>

      {/* Center Panel: Tertiary Structure & the 4 Stabilizing Bonds */}
      <rect x={26} y={142} width={708} height={116} rx={14} className="fill-stone-50 stroke-stone-300 dark:fill-slate-900/70 dark:stroke-slate-700" strokeWidth="1.6" />
      <text x={380} y={164} textAnchor="middle" direction="rtl" className="fill-stone-900 text-[12px] font-extrabold dark:fill-white">
        البنية الثالثية (الوظيفية): انطواء بمناطق الانعطاف وتثبيت عبر 4 روابط بين الجذور (R)
      </text>

      <RecallNode id={3} x={506} y={178} w={212} h={66} title="جسر ثنائي الكبريت (S—S)" subtitle="رابطة تكافؤية قوية بين حمضي Cys" tone="amber" hideLabels={hideLabels} revealedIds={revealedIds} onRevealId={onRevealId} />
      <RecallNode id={4} x={274} y={178} w={212} h={66} title="رابطة شاردية (+ / -)" subtitle="تجاذب جذر حامضي (-COO⁻) وقاعدي (-NH₃⁺)" tone="rose" hideLabels={hideLabels} revealedIds={revealedIds} onRevealId={onRevealId} />
      <RecallNode id={5} x={42} y={178} w={212} h={66} title="هيدروجينية + كارهة للماء" subtitle="تثبّت الانطواء الداخلي للموقع الفعّال" tone="emerald" hideLabels={hideLabels} revealedIds={revealedIds} onRevealId={onRevealId} />

      {/* Bottom Panel: Anfinsen Experiment Summary (p. 50) */}
      <rect x={26} y={272} width={708} height={66} rx={12} className="fill-teal-50/75 stroke-teal-300 dark:fill-teal-950/50 dark:stroke-teal-700" strokeWidth="1.5" />
      <text x={380} y={294} textAnchor="middle" direction="rtl" className="fill-teal-950 text-[11.5px] font-extrabold dark:fill-teal-200">
        تجربة أنفنسن (ص 50): إثبات العلاقة بين البنية الفراغية ووظيفة الإنزيم
      </text>
      <text x={380} y={319} textAnchor="middle" direction="rtl" className="fill-teal-900 text-[11px] font-bold dark:fill-teal-300">
        إنزيم ريبونوكلياز فعّال ⟵ (+ يوريا و β-مركبتوإيثانول: تكسّر جسور S—S) ⟵ إنزيم مخرب غير فعّال ⟵ (إزالة المادتين) ⟵ استعادة البنية والفعالية ✓
      </text>
    </>
  );
}

/** Unit 3 — pp. 65 & 67: آلية التكامل المحفّز E + S -> ES -> E + P */
function U3EnzymeSchema(props: Omit<ScientificSvgSchemasProps, 'unitId' | 'subMode' | 'svgRef'> & { idPrefix: string }) {
  const { hideLabels, revealedIds, onRevealId, idPrefix } = props;
  return (
    <>
      <text x={380} y={30} textAnchor="middle" direction="rtl" className="fill-stone-900 text-[13px] font-extrabold dark:fill-white">
        نموذج التكامل البنيوي المحفّز وتشكّل المعقّد (إنزيم – ركيزة)
      </text>

      {/* Step 1: Free Enzyme + Substrate (Right) */}
      <g>
        <path
          d="M 526 92 C 526 62, 718 62, 718 92 L 718 168 C 718 190, 526 190, 526 168 L 526 146 L 564 130 L 526 114 Z"
          className="fill-teal-500/15 stroke-teal-600 dark:fill-teal-500/20 dark:stroke-teal-400"
          strokeWidth="2.2"
        />
        <RecallNode id={1} x={568} y={64} w={138} h={46} title="إنزيم حر (E)" subtitle="بنية فراغية نوعية" tone="teal" hideLabels={hideLabels} revealedIds={revealedIds} onRevealId={onRevealId} />
        <RecallNode id={2} x={566} y={118} w={140} h={42} title="موقع التثبيت" subtitle="روابط انتقالية ضعيفة" tone="blue" hideLabels={hideLabels} revealedIds={revealedIds} onRevealId={onRevealId} />
        <RecallNode id={3} x={566} y={168} w={140} h={42} title="موقع التحفيز" subtitle="حدوث التفاعل" tone="violet" hideLabels={hideLabels} revealedIds={revealedIds} onRevealId={onRevealId} />
        <RecallNode id={4} x={534} y={232} w={184} h={50} title="الركيزة (S)" subtitle="تُحفّز تغيّر شكل الموقع الفعّال" tone="amber" hideLabels={hideLabels} revealedIds={revealedIds} onRevealId={onRevealId} />
      </g>

      {/* Step 2: Induced-Fit Complex ES (Center) */}
      <g>
        <rect x={286} y={96} width={186} height={128} rx={18} className="fill-amber-50/60 stroke-amber-500 dark:fill-amber-950/30 dark:stroke-amber-400" strokeWidth="2" strokeDasharray="6 4" />
        <RecallNode id={5} x={298} y={118} w={162} h={78} title="المعقّد (ES)" subtitle="تكامل محفّز + روابط انتقالية" tone="amber" hideLabels={hideLabels} revealedIds={revealedIds} onRevealId={onRevealId} />
        <text x={379} y={214} textAnchor="middle" direction="rtl" className="fill-amber-900 text-[10.5px] font-extrabold dark:fill-amber-300">
          E + S ⇌ ES
        </text>
      </g>

      {/* Step 3: Products + Regenerated Enzyme (Left) */}
      <g>
        <RecallNode id={6} x={32} y={114} w={206} h={84} title="تحرير الناتج (P) + إنزيم (E)" subtitle="الإنزيم وسيط حيوي لا يُستهلك" tone="emerald" hideLabels={hideLabels} revealedIds={revealedIds} onRevealId={onRevealId} />
      </g>

      {/* Arrows Right -> Left (RTL process flow) */}
      <g className="text-stone-700 dark:text-slate-300" stroke="currentColor" strokeWidth="2.4" fill="none">
        <line x1={524} y1={156} x2={476} y2={156} markerEnd={`url(#${idPrefix}-arrow)`} />
        <line x1={284} y1={156} x2={242} y2={156} markerEnd={`url(#${idPrefix}-arrow)`} />
      </g>

      {/* Bottom Denaturation Warning Box */}
      <rect x={32} y={298} width={696} height={42} rx={10} className="fill-rose-50 stroke-rose-300 dark:fill-rose-950/60 dark:stroke-rose-600" strokeWidth="1.5" />
      <text x={380} y={323} textAnchor="middle" direction="rtl" className="fill-rose-950 text-[11px] font-extrabold dark:fill-rose-200">
        حالة التخريب (T° مرتفعة أو pH متطرّف): تغيّر شكل الموقع الفعّال ⇐ استحالة تشكّل المعقّد ES ⇐ انعدام النشاط الإنزيمي!
      </text>
    </>
  );
}

/** Unit 4 — p. 116: المخطط التحصيلي للاستجابة المناعية النوعية (4 أعمدة رسمية) */
function U4ImmunitySchema(props: Omit<ScientificSvgSchemasProps, 'unitId' | 'subMode' | 'svgRef'> & { idPrefix: string }) {
  const { hideLabels, revealedIds, onRevealId, idPrefix } = props;
  return (
    <>
      {/* 4 Official Phase Columns Header (RTL: right to left) */}
      {[
        { x: 562, w: 174, t: '1. الانتقاء والتعرّف' },
        { x: 374, w: 174, t: '2. التنشيط (IL1 / IL2)' },
        { x: 204, w: 156, t: '3. التكاثر والتمايز' },
        { x: 24, w: 166, t: '4. التنفيذ والإقصاء' },
      ].map((col) => (
        <g key={col.t}>
          <rect x={col.x} y={18} width={col.w} height={28} rx={8} className="fill-stone-100 stroke-stone-300 dark:fill-slate-800 dark:stroke-slate-700" />
          <text x={col.x + col.w / 2} y={36} textAnchor="middle" direction="rtl" className="fill-stone-900 text-[11px] font-extrabold dark:fill-white">
            {col.t}
          </text>
        </g>
      ))}

      {/* Top Lane: Humoral Immunity (الخلطية · LB) */}
      <RecallNode id={3} x={562} y={58} w={174} h={58} title="لمفاوية LB" subtitle="تعرّف مباشر عبر BCR" tone="teal" hideLabels={hideLabels} revealedIds={revealedIds} onRevealId={onRevealId} />
      <rect x={204} y={58} width={156} height={58} rx={10} className="fill-teal-50/70 stroke-teal-300 dark:fill-teal-950/50 dark:stroke-teal-600" />
      <text x={282} y={82} textAnchor="middle" direction="rtl" className="fill-teal-950 text-[11px] font-extrabold dark:fill-teal-200">
        تكاثر ← بلاسموسيت
      </text>
      <text x={282} y={100} textAnchor="middle" direction="rtl" className="fill-teal-800 text-[10px] font-bold dark:fill-teal-300">
        + ذاكرة مناعية LBm
      </text>
      <RecallNode id={4} x={24} y={58} w={166} h={58} title="المعقّد المناعي" subtitle="أجسام مضادة + بلعمة" tone="emerald" hideLabels={hideLabels} revealedIds={revealedIds} onRevealId={onRevealId} />

      {/* Center Pivot: CPA -> LT4 -> LTh (IL2) */}
      <RecallNode id={1} x={562} y={144} w={174} h={64} title="البالعة العارضة CPA" subtitle="عرض HLA II + ببتيد + IL1" tone="amber" hideLabels={hideLabels} revealedIds={revealedIds} onRevealId={onRevealId} />
      <RecallNode id={2} x={374} y={144} w={174} h={64} title="LT4 ← LTh مساعدة" subtitle="تفرز الأنترلوكين IL2" tone="violet" hideLabels={hideLabels} revealedIds={revealedIds} onRevealId={onRevealId} />

      {/* Bottom Lane: Cellular Immunity (الخلوية · LT8) */}
      <RecallNode id={5} x={562} y={236} w={174} h={60} title="لمفاوية LT8" subtitle="تعرّف مزدوج HLA I + ببتيد" tone="blue" hideLabels={hideLabels} revealedIds={revealedIds} onRevealId={onRevealId} />
      <rect x={204} y={236} width={156} height={60} rx={10} className="fill-blue-50/70 stroke-blue-300 dark:fill-blue-950/50 dark:stroke-blue-600" />
      <text x={282} y={261} textAnchor="middle" direction="rtl" className="fill-blue-950 text-[11px] font-extrabold dark:fill-blue-200">
        تكاثر ← خلايا LTc
      </text>
      <text x={282} y={279} textAnchor="middle" direction="rtl" className="fill-blue-800 text-[10px] font-bold dark:fill-blue-300">
        + ذاكرة مناعية LT8m
      </text>
      <RecallNode id={6} x={24} y={236} w={166} h={60} title="البرفورين (تخريب)" subtitle="صدمة حلولية للخلية المصابة" tone="rose" hideLabels={hideLabels} revealedIds={revealedIds} onRevealId={onRevealId} />

      {/* Arrows */}
      <g className="text-stone-700 dark:text-slate-300" stroke="currentColor" strokeWidth="2" fill="none">
        {/* CPA -> LT4 */}
        <line x1={562} y1={176} x2={551} y2={176} markerEnd={`url(#${idPrefix}-arrow)`} />
        {/* IL2 arrows from LTh up to LB and down to LT8 */}
        <path d="M 461 144 L 461 87 L 364 87" stroke="#7C3AED" strokeWidth="2.2" markerEnd={`url(#${idPrefix}-arrow)`} />
        <path d="M 461 208 L 461 266 L 364 266" stroke="#7C3AED" strokeWidth="2.2" markerEnd={`url(#${idPrefix}-arrow)`} />
        {/* LB direct recognition flow */}
        <line x1={562} y1={87} x2={468} y2={87} strokeDasharray="4 3" />
        {/* LT8 flow */}
        <line x1={562} y1={266} x2={468} y2={266} strokeDasharray="4 3" />
        {/* Differentiation -> Effector */}
        <line x1={204} y1={87} x2={193} y2={87} markerEnd={`url(#${idPrefix}-arrow)`} />
        <line x1={204} y1={266} x2={193} y2={266} markerEnd={`url(#${idPrefix}-arrow)`} />
      </g>

      {/* IL2 Callout Badges */}
      <rect x={410} y={104} width={92} height={22} rx={6} className="fill-violet-100 stroke-violet-400 dark:fill-violet-950 dark:stroke-violet-500" />
      <text x={456} y={119} textAnchor="middle" direction="rtl" className="fill-violet-900 text-[10px] font-extrabold dark:fill-violet-200">
        تنشيط بـ IL2 ↑
      </text>
      <rect x={410} y={214} width={92} height={22} rx={6} className="fill-violet-100 stroke-violet-400 dark:fill-violet-950 dark:stroke-violet-500" />
      <text x={456} y={229} textAnchor="middle" direction="rtl" className="fill-violet-900 text-[10px] font-extrabold dark:fill-violet-200">
        تنشيط بـ IL2 ↓
      </text>

      <text x={380} y={330} textAnchor="middle" direction="rtl" className="fill-stone-600 text-[11px] font-bold dark:fill-slate-400">
        محور التعاون المناعي: LTh (الناتجة عن LT4) تُحفّز تكاثر وتمايز كل من LB و LT8 عبر الأنترلوكين IL2
      </text>
    </>
  );
}

/** Unit 5 — p. 163: المخطط التحصيلي للنقل المشبكي الكيميائي */
function U5SynapseSchema(props: Omit<ScientificSvgSchemasProps, 'unitId' | 'subMode' | 'svgRef'> & { idPrefix: string }) {
  const { hideLabels, revealedIds, onRevealId, idPrefix } = props;
  return (
    <>
      {/* Presynaptic Bulb (Right) */}
      <rect x={476} y={26} width={258} height={284} rx={22} className="fill-rose-50/45 stroke-rose-400 dark:fill-rose-950/20 dark:stroke-rose-600" strokeWidth="2" />
      <text x={605} y={50} textAnchor="middle" direction="rtl" className="fill-rose-900 text-[12px] font-extrabold dark:fill-rose-300">
        النهاية المحورية (الزر قبل المشبكي)
      </text>

      {/* Synaptic Cleft (Center) */}
      <rect x={312} y={26} width={144} height={284} rx={12} className="fill-amber-50/40 stroke-amber-300 dark:fill-amber-950/15 dark:stroke-amber-700" strokeWidth="1.5" strokeDasharray="6 4" />
      <text x={384} y={50} textAnchor="middle" direction="rtl" className="fill-amber-900 text-[11.5px] font-extrabold dark:fill-amber-300">
        الشق المشبكي
      </text>

      {/* Postsynaptic Neuron (Left) */}
      <rect x={26} y={26} width={266} height={284} rx={22} className="fill-teal-50/45 stroke-teal-400 dark:fill-teal-950/20 dark:stroke-teal-600" strokeWidth="2" />
      <text x={159} y={50} textAnchor="middle" direction="rtl" className="fill-teal-900 text-[12px] font-extrabold dark:fill-teal-300">
        العصبون بعد المشبكي
      </text>

      {/* 6 Numbered Steps */}
      <RecallNode id={1} x={494} y={68} w={222} h={56} title="وصول كمون العمل" subtitle="موجة زوال الاستقطاب للزر" tone="rose" hideLabels={hideLabels} revealedIds={revealedIds} onRevealId={onRevealId} />
      <RecallNode id={2} x={494} y={144} w={222} h={58} title="دخول شوارد Ca²⁺" subtitle="انفتاح قنوات Ca²⁺ الفولطية" tone="amber" hideLabels={hideLabels} revealedIds={revealedIds} onRevealId={onRevealId} />
      <RecallNode id={3} x={494} y={222} w={222} h={62} title="إطراح خلوي لـ ACh" subtitle="هجرة الحويصلات وتحرير المبلّغ" tone="violet" hideLabels={hideLabels} revealedIds={revealedIds} onRevealId={onRevealId} />

      <RecallNode id={4} x={44} y={68} w={230} h={60} title="المستقبلات القنوية (ACh)" subtitle="تثبيت ACh ← دخول شوارد Na⁺" tone="teal" hideLabels={hideLabels} revealedIds={revealedIds} onRevealId={onRevealId} />
      <RecallNode id={5} x={44} y={148} w={230} h={60} title="توليد PPSE بعد مشبكي" subtitle="زوال استقطاب ← كمون عمل عند العتبة" tone="blue" hideLabels={hideLabels} revealedIds={revealedIds} onRevealId={onRevealId} />
      <RecallNode id={6} x={320} y={222} w={128} h={64} title="إنزيم AChE" subtitle="تفكيك ACh + إمتصاص" tone="emerald" hideLabels={hideLabels} revealedIds={revealedIds} onRevealId={onRevealId} />

      {/* ACh molecules dots in cleft */}
      {[96, 118, 140, 162].map((cy, idx) => (
        <circle key={cy} cx={374 + (idx % 2) * 18} cy={cy} r={5} fill="#7C3AED" opacity="0.75" />
      ))}
      <text x={384} y={190} textAnchor="middle" direction="ltr" className="fill-violet-800 text-[10.5px] font-extrabold dark:fill-violet-300">
        ACh
      </text>

      {/* Arrows */}
      <g className="text-stone-700 dark:text-slate-300" stroke="currentColor" strokeWidth="2.2" fill="none">
        <line x1={605} y1={124} x2={605} y2={141} markerEnd={`url(#${idPrefix}-arrow)`} />
        <line x1={605} y1={202} x2={605} y2={219} markerEnd={`url(#${idPrefix}-arrow)`} />
        <path d="M 494 246 L 462 246 L 462 98 L 278 98" stroke="#7C3AED" markerEnd={`url(#${idPrefix}-arrow)`} />
        <line x1={159} y1={128} x2={159} y2={145} markerEnd={`url(#${idPrefix}-arrow)`} />
      </g>

      <text x={380} y={338} textAnchor="middle" direction="rtl" className="fill-stone-600 text-[11px] font-bold dark:fill-slate-400">
        التشفير العصبي: بتواتر كمونات العمل قبل المشبك ⟵ بتركيز المبلّغ الكيميائي (ACh) في الشق المشبكي
      </text>
    </>
  );
}

/** Unit 6 — pp. 194 & 222: التكامل في الصانعة الخضراء + حصيلة التنفس 38 ATP */
function U6EnergySchema(props: Omit<ScientificSvgSchemasProps, 'unitId' | 'svgRef'> & { idPrefix: string }) {
  const { subMode, hideLabels, revealedIds, onRevealId, idPrefix } = props;

  if (subMode === 'atp38') {
    return (
      <>
        <text x={380} y={30} textAnchor="middle" direction="rtl" className="fill-stone-900 text-[13px] font-extrabold dark:fill-white">
          المخطط التحصيلي للحصيلة الطاقوية للتنفس الخلوي (38 ATP · ص 222)
        </text>

        {/* Stage 1: Glycolysis (Hyaloplasm) */}
        <RecallNode id={4} x={516} y={56} w={218} h={108} title="التحلل السكري (الهيولى)" subtitle="غلوكوز → 2 حمض بيروفيك" tone="teal" hideLabels={hideLabels} revealedIds={revealedIds} onRevealId={onRevealId} />
        <text x={625} y={148} textAnchor="middle" direction="ltr" className="fill-teal-800 text-[11px] font-extrabold dark:fill-teal-300">
          +2 ATP · +2 NADH,H⁺
        </text>

        {/* Stage 2: Krebs Cycle (Mitochondrial Matrix) */}
        <RecallNode id={5} x={270} y={56} w={216} h={108} title="حلقة كريبس (الميتوكوندري)" subtitle="أكسدة كاملة وطرح 6 CO₂" tone="amber" hideLabels={hideLabels} revealedIds={revealedIds} onRevealId={onRevealId} />
        <text x={378} y={148} textAnchor="middle" direction="ltr" className="fill-amber-800 text-[10.5px] font-extrabold dark:fill-amber-300">
          +2 ATP · +8 NADH · +2 FADH₂
        </text>

        {/* Stage 3: Oxidative Phosphorylation (Inner Membrane) */}
        <RecallNode id={6} x={26} y={56} w={214} h={108} title="الفسفرة التأكسدية" subtitle="السلسلة التنفسية + O₂ ← H₂O" tone="emerald" hideLabels={hideLabels} revealedIds={revealedIds} onRevealId={onRevealId} />
        <text x={133} y={148} textAnchor="middle" direction="ltr" className="fill-emerald-800 text-[11px] font-extrabold dark:fill-emerald-300">
          10×3 + 2×2 = 34 ATP
        </text>

        {/* Flow arrows */}
        <g className="text-stone-700 dark:text-slate-300" stroke="currentColor" strokeWidth="2.4" fill="none">
          <line x1={516} y1={110} x2={490} y2={110} markerEnd={`url(#${idPrefix}-arrow)`} />
          <line x1={270} y1={110} x2={244} y2={110} markerEnd={`url(#${idPrefix}-arrow)`} />
        </g>

        {/* Official BAC Calculation Summary Box */}
        <rect x={26} y={194} width={708} height={134} rx={14} className="fill-emerald-50/75 stroke-emerald-400 dark:fill-emerald-950/40 dark:stroke-emerald-600" strokeWidth="1.8" />
        <text x={380} y={222} textAnchor="middle" direction="rtl" className="fill-emerald-950 text-[13px] font-extrabold dark:fill-emerald-200">
          الحصيلة الطاقوية الرسمية للبكالوريا = 38 ATP لكل جزيئة غلوكوز (C₆H₁₂O₆)
        </text>

        <text x={380} y={252} textAnchor="middle" direction="rtl" className="fill-stone-800 text-[11.5px] font-bold dark:fill-slate-200">
          • إنتاج مباشر: 2 ATP (التحلل السكري) + 2 ATP (حلقة كريبس) = 4 ATP مباشرة
        </text>
        <text x={380} y={278} textAnchor="middle" direction="rtl" className="fill-stone-800 text-[11.5px] font-bold dark:fill-slate-200">
          • فسفرة تأكسدية: (10 NADH,H⁺ × 3 ATP = 30) + (2 FADH₂ × 2 ATP = 4) = 34 ATP
        </text>
        <text x={380} y={306} textAnchor="middle" direction="rtl" className="fill-amber-900 text-[11px] font-extrabold dark:fill-amber-300">
          مقارنة سريعة: التنفس الكامل = 38 ATP (مردود مرتفع) · التخمر الكحولي = 2 ATP فقط (هدم جزئي في الهيولى)
        </text>
      </>
    );
  }

  // Default U6 Schema: Chloroplast Photochemical + Calvin Cycle Coupling (p. 194)
  return (
    <>
      <rect x={22} y={20} width={716} height={316} rx={22} className="fill-emerald-50/35 stroke-emerald-500 dark:fill-emerald-950/20 dark:stroke-emerald-600" strokeWidth="2.2" />
      <text x={380} y={44} textAnchor="middle" direction="rtl" className="fill-emerald-950 text-[13px] font-extrabold dark:fill-emerald-200">
        الصانعة الخضراء · التكامل بين المرحلتين الكيموضوئية والكيموحيوية (ص 194)
      </text>

      {/* Right Compartment: Thylakoid (Photochemical) */}
      <rect x={462} y={62} width={256} height={224} rx={16} className="fill-amber-50/55 stroke-amber-400 dark:fill-amber-950/25 dark:stroke-amber-600" strokeWidth="1.8" />
      <RecallNode id={1} x={478} y={78} w={224} h={64} title="التيلاكويد (كيموضوئية)" subtitle="امتصاص الضوء + أكسدة الماء H₂O" tone="amber" hideLabels={hideLabels} revealedIds={revealedIds} onRevealId={onRevealId} />

      <rect x={478} y={164} width={224} height={46} rx={8} className="fill-white stroke-amber-300 dark:fill-slate-900 dark:stroke-amber-700" />
      <text x={590} y={184} textAnchor="middle" direction="rtl" className="fill-amber-900 text-[11px] font-extrabold dark:fill-amber-200">
        تحرير O₂ (مصدره الماء H₂O)
      </text>
      <text x={590} y={201} textAnchor="middle" direction="rtl" className="fill-stone-600 text-[10px] font-bold dark:fill-slate-400">
        سلسلة تركيب ضوئي (PSII → PSI) + كرة مذنّبة
      </text>

      {/* Center Coupling Bridge: ATP / NADPH,H+ <-> ADP+Pi / NADP+ */}
      <RecallNode id={2} x={294} y={96} w={152} h={62} title="ATP + NADPH,H⁺" subtitle="نواتج كيموضوئية ⟵" tone="teal" hideLabels={hideLabels} revealedIds={revealedIds} onRevealId={onRevealId} />

      <rect x={294} y={196} width={152} height={54} rx={10} className="fill-stone-50 stroke-stone-300 dark:fill-slate-900 dark:stroke-slate-600" />
      <text x={370} y={219} textAnchor="middle" direction="ltr" className="fill-stone-900 text-[11px] font-extrabold dark:fill-white">
        ADP + Pi · NADP⁺
      </text>
      <text x={370} y={237} textAnchor="middle" direction="rtl" className="fill-stone-600 text-[10px] font-bold dark:fill-slate-400">
        تجديد مستمر للتيلاكويد ⟶
      </text>

      {/* Left Compartment: Stroma / Calvin Cycle (Biochemical) */}
      <rect x={42} y={62} width={236} height={224} rx={16} className="fill-emerald-50/70 stroke-emerald-400 dark:fill-emerald-950/30 dark:stroke-emerald-600" strokeWidth="1.8" />
      <RecallNode id={3} x={56} y={78} w={208} h={68} title="الحشوة · حلقة كالفن" subtitle="تثبيت CO₂ على RuDP بإنزيم RuBisCO" tone="emerald" hideLabels={hideLabels} revealedIds={revealedIds} onRevealId={onRevealId} />

      <rect x={56} y={166} width={208} height={96} rx={10} className="fill-white stroke-emerald-300 dark:fill-slate-900 dark:stroke-emerald-700" />
      <text x={160} y={189} textAnchor="middle" direction="rtl" className="fill-emerald-900 text-[11px] font-extrabold dark:fill-emerald-200">
        RuDP (5C) + CO₂ ⟵ 2 APG (3C)
      </text>
      <text x={160} y={213} textAnchor="middle" direction="rtl" className="fill-stone-700 text-[10.5px] font-bold dark:fill-slate-300">
        إرجاع بـ ATP و NADPH,H⁺ ← سكر ثلاثي
      </text>
      <text x={160} y={238} textAnchor="middle" direction="rtl" className="fill-emerald-800 text-[11px] font-extrabold dark:fill-emerald-300">
        تركيب الغلوكوز (C₆H₁₂O₆) والنشا ✓
      </text>

      {/* Coupling Arrows */}
      <g className="text-teal-700 dark:text-teal-300" stroke="currentColor" strokeWidth="2.2" fill="none">
        <line x1={462} y1={126} x2={449} y2={126} markerEnd={`url(#${idPrefix}-arrow)`} />
        <line x1={294} y1={126} x2={281} y2={126} markerEnd={`url(#${idPrefix}-arrow)`} />
      </g>
      <g className="text-stone-600 dark:text-slate-400" stroke="currentColor" strokeWidth="2.2" fill="none">
        <line x1={278} y1={222} x2={291} y2={222} markerEnd={`url(#${idPrefix}-arrow)`} />
        <line x1={446} y1={222} x2={459} y2={222} markerEnd={`url(#${idPrefix}-arrow)`} />
      </g>

      <text x={380} y={316} textAnchor="middle" direction="rtl" className="fill-stone-700 text-[11px] font-bold dark:fill-slate-300">
        المعادلة الإجمالية: 6 CO₂ + 12 H₂O + طاقة ضوئية ← C₆H₁₂O₆ + 6 O₂ + 6 H₂O
      </text>
    </>
  );
}

export function ScientificSvgSchemas({
  unitId,
  subMode,
  hideLabels,
  revealedIds,
  onRevealId,
  svgRef,
}: ScientificSvgSchemasProps) {
  const idPrefix = `schema-${unitId}-${subMode || 'default'}`;

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 760 360"
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={`مخطط تحصيلي وظيفي رسمي للوحدة ${unitId}`}
      className="block h-auto w-full max-w-full select-none"
      style={{ fontFamily: FONT_STACK }}
    >
      <title>{`مخطط تحصيلي وظيفي رسمي للوحدة ${unitId}`}</title>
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
      </defs>
      <rect
        x="0"
        y="0"
        width="760"
        height="360"
        rx="14"
        className="fill-white dark:fill-slate-950"
      />
      {unitId === 'u1' && (
        <U1ProteinSchema
          idPrefix={idPrefix}
          hideLabels={hideLabels}
          revealedIds={revealedIds}
          onRevealId={onRevealId}
        />
      )}
      {unitId === 'u2' && (
        <U2StructureSchema
          idPrefix={idPrefix}
          hideLabels={hideLabels}
          revealedIds={revealedIds}
          onRevealId={onRevealId}
        />
      )}
      {unitId === 'u3' && (
        <U3EnzymeSchema
          idPrefix={idPrefix}
          hideLabels={hideLabels}
          revealedIds={revealedIds}
          onRevealId={onRevealId}
        />
      )}
      {unitId === 'u4' && (
        <U4ImmunitySchema
          idPrefix={idPrefix}
          hideLabels={hideLabels}
          revealedIds={revealedIds}
          onRevealId={onRevealId}
        />
      )}
      {unitId === 'u5' && (
        <U5SynapseSchema
          idPrefix={idPrefix}
          hideLabels={hideLabels}
          revealedIds={revealedIds}
          onRevealId={onRevealId}
        />
      )}
      {unitId === 'u6' && (
        <U6EnergySchema
          idPrefix={idPrefix}
          subMode={subMode}
          hideLabels={hideLabels}
          revealedIds={revealedIds}
          onRevealId={onRevealId}
        />
      )}
    </svg>
  );
}
