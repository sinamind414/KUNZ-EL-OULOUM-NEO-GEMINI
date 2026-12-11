// src/components/ImmunoMicroParcoursPanel.tsx
// P0-3: U4 Immunology — 4 Surgically Isolated Micro-Parcours (CMH Genetics, ABO/Rh Enzymes, IL-2 Interactive SVG Pathway, VIH)
// Breaks down >50 overwhelming immunology concepts into 4 bite-sized 4-minute mastery tracks.

import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  IL2_PATHWAY_NODES,
  IMMUNO_MICRO_PARCOURS,
  loadImmunoTracksCompleted,
  saveImmunoTracksCompleted,
  type Il2PathwayNode,
  type ImmunoTrackId,
} from '../lib/bacPainPointDrills';

export function ImmunoMicroParcoursPanel() {
  const [activeTrackId, setActiveTrackId] = useState<ImmunoTrackId>('cmh');
  const [completedTracks, setCompletedTracks] = useState<ImmunoTrackId[]>(() =>
    loadImmunoTracksCompleted(),
  );
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [selectedNodeId, setSelectedNodeId] = useState<Il2PathwayNode['id']>('lth');
  const [simulateIl2Block, setSimulateIl2Block] = useState(false);

  const track =
    IMMUNO_MICRO_PARCOURS.find((t) => t.id === activeTrackId) ??
    IMMUNO_MICRO_PARCOURS[0];
  const selectedNode =
    IL2_PATHWAY_NODES.find((n) => n.id === selectedNodeId) ?? IL2_PATHWAY_NODES[2];

  const handleAnswer = (questionId: string, optIdx: number) => {
    const nextAnswers = { ...answers, [questionId]: optIdx };
    setAnswers(nextAnswers);

    const allTrackCorrect = track.questions.every(
      (q) => nextAnswers[q.id] === q.correctIndex,
    );
    if (allTrackCorrect && !completedTracks.includes(track.id)) {
      const updated = [...completedTracks, track.id];
      setCompletedTracks(updated);
      saveImmunoTracksCompleted(updated);
    }
  };

  return (
    <section
      data-testid="immuno-micro-parcours-panel"
      data-night-owl-card="true"
      aria-label="المسارات الأربعة المعزولة لوحدة المناعة"
      className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-stone-100 pb-3 dark:border-slate-800">
        <div className="min-w-0">
          <p className="text-[11px] font-extrabold text-teal-700 dark:text-teal-400">
            تقسيم جراحي لوحدة المناعة · بدلاً من الغرق في 50 مصطلحاً
          </p>
          <h3 className="mt-0.5 text-sm font-extrabold text-stone-950 sm:text-base dark:text-white">
            4 مسارات مصغّرة معزولة لإتقان المناعة خطوة بخطوة
          </h3>
        </div>
        <span
          data-testid="immuno-tracks-progress"
          className="text-xs font-extrabold text-stone-600 tabular-nums dark:text-slate-300"
        >
          المسارات المتقنة: {completedTracks.length} / 4
        </span>
      </div>

      {/* 4 Isolated Micro-Track Selector Cards */}
      <div className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-4">
        {IMMUNO_MICRO_PARCOURS.map((t) => {
          const active = t.id === activeTrackId;
          const done = completedTracks.includes(t.id);
          return (
            <button
              key={t.id}
              type="button"
              data-testid={`immuno-track-btn-${t.id}`}
              aria-pressed={active}
              onClick={() => setActiveTrackId(t.id)}
              className={`flex min-h-[68px] cursor-pointer flex-col justify-between rounded-xl border p-2.5 text-right transition-colors ${
                active
                  ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                  : 'border-stone-200 bg-stone-50 text-stone-800 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200'
              }`}
            >
              <div className="flex items-center justify-between gap-1 text-[11px] font-extrabold">
                <span className="tabular-nums">المسار {t.orderNum} · {t.durationMin} د</span>
                {done && (
                  <CheckCircle2
                    className={`h-3.5 w-3.5 shrink-0 ${
                      active ? 'text-white dark:text-slate-950' : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                    aria-label="متقن"
                  />
                )}
              </div>
              <span className="mt-1 line-clamp-2 text-xs font-extrabold leading-snug">
                {t.titleAr}
              </span>
            </button>
          );
        })}
      </div>

      {/* Active Isolated Track Content */}
      <div data-testid={`immuno-track-content-${track.id}`} className="mt-4 space-y-3.5">
        <div className="space-y-2 rounded-xl border border-stone-200 bg-stone-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-extrabold text-stone-950 dark:text-white">
              {track.orderNum}. {track.titleAr}
            </h4>
            <span className="text-[11px] font-bold text-stone-500 dark:text-slate-400">
              {track.subtitleAr}
            </span>
          </div>

          <ul className="space-y-1.5 text-xs leading-relaxed text-stone-800 dark:text-slate-200">
            {track.essentialBulletsAr.map((b, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-md bg-teal-700/15 text-[10px] font-extrabold text-teal-800 tabular-nums dark:bg-teal-400/20 dark:text-teal-200">
                  {i + 1}
                </span>
                <span>{b}</span>
              </li>
            ))}
          </ul>

          <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/80 px-3 py-2 text-xs text-amber-950 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-100">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden="true" />
            <p className="font-bold">فخ الباك: {track.bacTrapAr}</p>
          </div>
        </div>

        {/* Interactive Clickable IL-2 Cooperation Pathway Diagram (Track 3) */}
        {track.id === 'il2_coop' && (
          <div
            data-testid="immuno-il2-interactive-schema"
            className="space-y-3 rounded-xl border border-teal-700/25 bg-white p-3.5 dark:border-teal-500/30 dark:bg-slate-950/50"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-stone-950 dark:text-white">
                مخطط التعاون المناعي التفاعلي — انقر على أي خلية لمعرفة مستقبلها ودورها:
              </span>
              <button
                type="button"
                data-testid="immuno-il2-fault-toggle"
                aria-pressed={simulateIl2Block}
                onClick={() => setSimulateIl2Block((v) => !v)}
                className={`min-h-[34px] cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-extrabold transition-colors ${
                  simulateIl2Block
                    ? 'border-rose-600 bg-rose-600 text-white'
                    : 'border-stone-200 bg-stone-50 text-stone-800 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                {simulateIl2Block ? 'إلغاء محاكاة غياب IL-2' : 'ماذا لو غاب IL-2 / تخرّبت LT4؟'}
              </button>
            </div>

            {/* Interactive SVG Flow Map */}
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <svg
                  viewBox="0 0 540 190"
                  role="img"
                  aria-label="مخطط تفاعلي للتعاون المناعي عبر الإنترلوكين 2"
                  className="h-auto w-full rounded-xl border border-stone-200 bg-stone-50/70 p-2 dark:border-slate-800 dark:bg-slate-900"
                >
                  {/* Arrows */}
                  <line x1="108" y1="95" x2="152" y2="95" stroke="#0D9488" strokeWidth="2.5" />
                  <text x="130" y="84" textAnchor="middle" fontSize="10" fontWeight="800" fill="#0D9488">IL-1</text>

                  <line x1="238" y1="95" x2="278" y2="95" stroke="#0D9488" strokeWidth="2.5" />

                  {/* Split from LTh to LB and LT8 */}
                  <line
                    x1="364"
                    y1="82"
                    x2="418"
                    y2="46"
                    stroke={simulateIl2Block ? '#DC2626' : '#0284C7'}
                    strokeWidth="2.5"
                    strokeDasharray={simulateIl2Block ? '5 4' : undefined}
                  />
                  <line
                    x1="364"
                    y1="108"
                    x2="418"
                    y2="144"
                    stroke={simulateIl2Block ? '#DC2626' : '#7C3AED'}
                    strokeWidth="2.5"
                    strokeDasharray={simulateIl2Block ? '5 4' : undefined}
                  />
                  <text
                    x="392"
                    y="98"
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="800"
                    fill={simulateIl2Block ? '#DC2626' : '#0D9488'}
                  >
                    {simulateIl2Block ? '✕ IL-2' : 'IL-2'}
                  </text>

                  {/* Clickable Nodes */}
                  {(
                    [
                      { id: 'cpa' as const, x: 18, y: 66, w: 90, h: 58, label: 'CPA', sub: 'بالعة عارضة' },
                      { id: 'lt4' as const, x: 152, y: 66, w: 86, h: 58, label: 'LT4', sub: 'CD4 + TCR' },
                      { id: 'lth' as const, x: 278, y: 66, w: 86, h: 58, label: 'LTh', sub: 'مفرزة IL-2' },
                      { id: 'lb_plasma' as const, x: 418, y: 18, w: 108, h: 56, label: 'LB ← بلاسموسيت', sub: 'أجسام مضادة' },
                      { id: 'lt8_ltc' as const, x: 418, y: 116, w: 108, h: 56, label: 'LT8 ← LTc', sub: 'بيرفورين' },
                    ] as const
                  ).map((node) => {
                    const isSelected = selectedNodeId === node.id;
                    const isDownstreamBlocked =
                      simulateIl2Block && (node.id === 'lb_plasma' || node.id === 'lt8_ltc' || node.id === 'lth');
                    return (
                      <g
                        key={node.id}
                        role="button"
                        tabIndex={0}
                        aria-label={`استكشاف ${node.label}`}
                        onClick={() => setSelectedNodeId(node.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedNodeId(node.id);
                          }
                        }}
                        className="cursor-pointer"
                      >
                        <rect
                          x={node.x}
                          y={node.y}
                          width={node.w}
                          height={node.h}
                          rx="10"
                          fill={
                            isDownstreamBlocked
                              ? '#FEE2E2'
                              : isSelected
                                ? '#0F766E'
                                : '#FFFFFF'
                          }
                          stroke={
                            isDownstreamBlocked
                              ? '#DC2626'
                              : isSelected
                                ? '#0F766E'
                                : '#CBD5E1'
                          }
                          strokeWidth={isSelected ? '2.5' : '1.5'}
                        />
                        <text
                          x={node.x + node.w / 2}
                          y={node.y + 24}
                          textAnchor="middle"
                          fontSize="11"
                          fontWeight="800"
                          fill={
                            isDownstreamBlocked
                              ? '#991B1B'
                              : isSelected
                                ? '#FFFFFF'
                                : '#0F172A'
                          }
                        >
                          {node.label}
                        </text>
                        <text
                          x={node.x + node.w / 2}
                          y={node.y + 42}
                          textAnchor="middle"
                          fontSize="9.5"
                          fontWeight="700"
                          fill={
                            isDownstreamBlocked
                              ? '#B91C1C'
                              : isSelected
                                ? '#CCFBF1'
                                : '#64748B'
                          }
                        >
                          {isDownstreamBlocked ? 'متوقّف!' : node.sub}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              {/* Selected Node Detail Card */}
              <div
                data-testid="immuno-il2-node-detail"
                className="flex flex-col justify-between rounded-xl border border-stone-200 bg-stone-50/70 p-3 text-xs lg:col-span-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="space-y-1.5">
                  <p className="text-sm font-extrabold text-teal-800 dark:text-teal-300">
                    {selectedNode.labelAr}
                  </p>
                  <p className="font-bold text-stone-700 dark:text-slate-300">
                    المستقبلات: <span className="font-medium">{selectedNode.receptorAr}</span>
                  </p>
                  <p className="font-bold text-stone-700 dark:text-slate-300">
                    الإفراز: <span className="font-medium">{selectedNode.secretionAr}</span>
                  </p>
                  <p className="leading-relaxed text-stone-700 dark:text-slate-300">
                    {selectedNode.roleAr}
                  </p>
                </div>

                <div className="mt-2.5 rounded-lg border border-rose-200 bg-rose-50/80 p-2 text-[11px] font-bold text-rose-950 dark:border-rose-500/30 dark:bg-rose-950/30 dark:text-rose-100">
                  عند الخلل أو التثبيط: {selectedNode.ifBlockedAr}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 2 Surgical Verification Questions for the Active Isolated Track */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-stone-700 dark:text-slate-300">
            <ShieldCheck className="h-4 w-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            <span>تحقّق سريع لتثبيت هذا المسار (سؤالان):</span>
          </div>

          {track.questions.map((q, qIdx) => {
            const picked = answers[q.id];
            const isAnswered = picked !== undefined;
            const isRight = picked === q.correctIndex;
            return (
              <div
                key={q.id}
                className="space-y-2 rounded-xl border border-stone-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-950/50"
              >
                <p className="text-xs font-extrabold leading-relaxed text-stone-950 sm:text-sm dark:text-white">
                  {qIdx + 1}. {q.promptAr}
                </p>
                <div className="space-y-1.5">
                  {q.optionsAr.map((opt, optIdx) => {
                    const selected = picked === optIdx;
                    const showRight = isAnswered && optIdx === q.correctIndex;
                    const showWrong = selected && optIdx !== q.correctIndex;
                    return (
                      <button
                        key={optIdx}
                        type="button"
                        data-testid={`immuno-q-${q.id}-opt-${optIdx}`}
                        onClick={() => handleAnswer(q.id, optIdx)}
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
                  <p
                    className={`flex items-start gap-1.5 rounded-lg p-2 text-xs font-semibold leading-relaxed ${
                      isRight
                        ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200'
                        : 'bg-amber-50 text-amber-950 dark:bg-amber-950/30 dark:text-amber-100'
                    }`}
                  >
                    {isRight ? (
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                    ) : (
                      <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden="true" />
                    )}
                    <span>{q.explanationAr}</span>
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
