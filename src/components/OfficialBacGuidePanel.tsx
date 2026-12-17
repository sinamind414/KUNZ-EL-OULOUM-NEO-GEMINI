// src/components/OfficialBacGuidePanel.tsx
// Interactive Official BAC 2017 Exam Construction Guide (ONEC) + Silver Series Reference Tables.
// Clean, zero-pill-clutter, RTL-safe, mobile-responsive layout with persistent candidate checklist.

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Layers,
  RotateCcw,
  Search,
  ShieldCheck,
  Table2,
} from 'lucide-react';
import {
  BAC_EXAM_GRID_SE,
  BAC_STREAMS_META,
  CANDIDATE_EXAM_CHECKLIST,
  FUNCTIONAL_SCHEMA_EIGHT_RULES,
  OFFICIAL_GUIDE_META,
  OFFICIAL_VERB_GUIDE,
  REASONING_LEVELS,
} from '../data/officialBacGuide2017';
import {
  SILVER_COMPARISON_TABLES,
  SILVER_INHIBITORS_MATRIX,
} from '../data/silverSeriesEnrichment';
import { MobileStickyPicker } from './MobileStickyPicker';

const INHIBITORS_TABLE_ID = '__inhibitors__';

type GuideSubTab = 'structure' | 'verbs' | 'checklist' | 'tables';

const CHECKLIST_STORAGE_KEY = 'kunz_onec_candidate_checklist_v1';

function loadCheckedIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CHECKLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string' && item.length > 0)
      : [];
  } catch {
    return [];
  }
}

export function OfficialBacGuidePanel() {
  const [subTab, setSubTab] = useState<GuideSubTab>('structure');
  const [verbQuery, setVerbQuery] = useState('');
  const [selectedTableId, setSelectedTableId] = useState<string>(
    SILVER_COMPARISON_TABLES[0]?.id ?? 'cmp-adn-arn',
  );
  const [showInhibitors, setShowInhibitors] = useState(false);
  const [checkedIds, setCheckedIds] = useState<string[]>(() => loadCheckedIds());

  // Mobile (< 1024px): the desktop comparison-table buttons are hidden and a
  // `MobileStickyPicker` selects the table (or the inhibitors matrix) above it.
  const tablesDetailRef = useRef<HTMLDivElement | null>(null);
  const scrollToTablesDetail = () => {
    const top = tablesDetailRef.current?.getBoundingClientRect().top;
    if (top === undefined) return;
    window.scrollTo({ top: window.scrollY + top, behavior: 'smooth' });
  };
  const selectTableFromPicker = (id: string) => {
    if (id === INHIBITORS_TABLE_ID) {
      setShowInhibitors(true);
    } else {
      setShowInhibitors(false);
      setSelectedTableId(id);
    }
    scrollToTablesDetail();
  };

  useEffect(() => {
    try {
      window.localStorage.setItem(
        CHECKLIST_STORAGE_KEY,
        JSON.stringify(checkedIds),
      );
    } catch {
      // Ignore private browsing storage restrictions
    }
  }, [checkedIds]);

  const totalChecklistItems = useMemo(
    () =>
      CANDIDATE_EXAM_CHECKLIST.reduce((acc, st) => acc + st.items.length, 0),
    [],
  );

  const filteredVerbs = useMemo(() => {
    const q = verbQuery.trim();
    if (!q) return OFFICIAL_VERB_GUIDE;
    return OFFICIAL_VERB_GUIDE.filter(
      (v) =>
        v.verbAr.includes(q) ||
        v.categoryAr.includes(q) ||
        v.officialMeaningAr.includes(q),
    );
  }, [verbQuery]);

  const activeTable = useMemo(
    () =>
      SILVER_COMPARISON_TABLES.find((t) => t.id === selectedTableId) ??
      SILVER_COMPARISON_TABLES[0],
    [selectedTableId],
  );

  const toggleCheck = (id: string) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  return (
    <div
      data-testid="official-bac-guide-panel"
      className="min-w-0 max-w-full space-y-3"
    >
      {/* Compact Source Header + 4 Sub-Tab Switcher */}
      <div className="flex flex-col gap-2.5 rounded-xl border border-stone-200 bg-stone-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
        <div className="min-w-0">
          <h3 className="text-sm font-extrabold text-stone-950 dark:text-white">
            {OFFICIAL_GUIDE_META.titleAr}
          </h3>
          <p className="mt-0.5 text-xs font-medium text-stone-500 dark:text-slate-400">
            {OFFICIAL_GUIDE_META.authorityAr} · {OFFICIAL_GUIDE_META.editionAr}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="أقسام دليل بناء الاختبار الرسمي"
          className="flex w-full flex-nowrap gap-1.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-4 sm:overflow-visible sm:pb-0"
        >
          {(
            [
              { id: 'structure', label: 'هيكلة الموضوع (5/7/8)', icon: Layers },
              { id: 'verbs', label: 'مدلول التعليمات (15)', icon: BookOpen },
              {
                id: 'checklist',
                label: `جاهزية المترشح (${checkedIds.length}/${totalChecklistItems})`,
                icon: ClipboardList,
              },
              { id: 'tables', label: 'المقارنات والسموم', icon: Table2 },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`guide-subtab-${tab.id}`}
                onClick={() => setSubTab(tab.id)}
                className={`inline-flex min-h-[36px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-extrabold whitespace-nowrap transition-colors ${
                  active
                    ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                    : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-100 dark:hover:bg-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate tabular-nums">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ==================== SUBTAB 1: STRUCTURE & REASONING LEVELS ==================== */}
      {subTab === 'structure' && (
        <div className="space-y-3" data-testid="guide-panel-structure">
          {/* Mandatory 2-Point Structuring Rule */}
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-300/80 bg-amber-50/70 p-3 dark:border-amber-500/35 dark:bg-amber-950/25">
            <Award
              className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <span className="block text-xs font-extrabold text-amber-950 dark:text-amber-200">
                القاعدة الذهبية للتصحيح (دليل الباك ص 12)
              </span>
              <p className="mt-0.5 text-xs font-bold leading-relaxed text-stone-800 dark:text-slate-100">
                {OFFICIAL_GUIDE_META.goldenStructuringRuleAr}
              </p>
            </div>
          </div>

          {/* Streams Comparison: SE vs Math */}
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {BAC_STREAMS_META.map((stream) => (
              <div
                key={stream.id}
                className="rounded-xl border border-stone-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-950/60"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h4 className="text-xs font-extrabold text-stone-950 sm:text-sm dark:text-white">
                    {stream.titleAr}
                  </h4>
                  <span className="text-xs font-extrabold text-teal-700 tabular-nums dark:text-teal-400">
                    المعامل {stream.coefficient} · {stream.durationAr}
                  </span>
                </div>
                <p className="mt-1 text-[11px] font-bold text-stone-500 dark:text-slate-400">
                  {stream.choiceExtraAr} · {stream.structureSummaryAr}
                </p>
                <ul className="mt-2 space-y-1 text-xs leading-relaxed text-stone-700 dark:text-slate-300">
                  {stream.exercisesBreakdownAr.map((line) => (
                    <li key={line}>• {line}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {/* Official 3-Exercise Grid (Sciences Expérimentales) */}
          <div className="space-y-2">
            <h4 className="text-xs font-extrabold text-stone-700 dark:text-slate-300">
              شبكة بناء الاختبار الرسمية — شعبة العلوم التجريبية (20 نقطة):
            </h4>
            <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-3">
              {BAC_EXAM_GRID_SE.map((ex) => (
                <div
                  key={ex.exerciseNumber}
                  className="flex flex-col justify-between rounded-xl border border-stone-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-950/60"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-stone-950 dark:text-white">
                        التمرين {ex.exerciseNumber}
                      </span>
                      <span className="text-xs font-extrabold text-amber-700 tabular-nums dark:text-amber-400">
                        {ex.points} نقاط · {ex.partsCountAr}
                      </span>
                    </div>
                    <p className="text-xs font-bold leading-relaxed text-teal-800 dark:text-teal-300">
                      {ex.measuredCompetenceAr}
                    </p>
                    <dl className="space-y-1 border-t border-stone-100 pt-1.5 text-[11px] leading-relaxed text-stone-600 dark:border-slate-800 dark:text-slate-300">
                      <div>
                        <dt className="inline font-extrabold text-stone-800 dark:text-slate-200">
                          السندات والوثائق:{' '}
                        </dt>
                        <dd className="inline">
                          {ex.supportsLimitAr} {ex.documentsLimitAr}
                        </dd>
                      </div>
                      <div>
                        <dt className="inline font-extrabold text-stone-800 dark:text-slate-200">
                          حدود التعليمات:{' '}
                        </dt>
                        <dd className="inline">{ex.instructionsLimitAr}</dd>
                      </div>
                      <div>
                        <dt className="inline font-extrabold text-stone-800 dark:text-slate-200">
                          المنتوج المنتظر:{' '}
                        </dt>
                        <dd className="inline">{ex.expectedProductionAr}</dd>
                      </div>
                    </dl>
                  </div>
                  {ex.structuringBonusNoteAr && (
                    <p className="mt-2 border-t border-amber-200/70 pt-1.5 text-[11px] font-extrabold text-amber-900 dark:border-amber-500/30 dark:text-amber-300">
                      ★ {ex.structuringBonusNoteAr}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* 4 Official Reasoning Progression Levels */}
          <div className="space-y-2">
            <h4 className="text-xs font-extrabold text-stone-700 dark:text-slate-300">
              مستويات التدرج الأربعة في ممارسة الاستدلال العلمي (دليل 2017):
            </h4>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {REASONING_LEVELS.map((lvl) => (
                <div
                  key={lvl.level}
                  className="rounded-xl border border-stone-200 bg-stone-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-1.5">
                    <span className="text-xs font-extrabold text-stone-950 dark:text-white">
                      {lvl.titleAr}
                    </span>
                    <span className="text-[11px] font-bold text-teal-700 dark:text-teal-400">
                      {lvl.typicalExerciseAr}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-stone-700 dark:text-slate-300">
                    {lvl.definitionAr}
                  </p>
                  <p className="mt-1.5 text-[11px] font-bold text-stone-500 dark:text-slate-400">
                    أفعال مميزة: {lvl.typicalVerbsAr.join(' · ')}
                  </p>
                  <p className="mt-1 text-[11px] leading-snug text-stone-600 dark:text-slate-300">
                    <strong className="text-stone-800 dark:text-slate-100">مثال باك: </strong>
                    {lvl.bacExampleAr}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Grading Safeguards */}
          <div className="rounded-xl border border-stone-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-extrabold text-stone-800 dark:text-slate-200">
              <ShieldCheck className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
              <span>ضمانات موضوعية التصحيح في البكالوريا:</span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {OFFICIAL_GUIDE_META.gradingSafeguardsAr.map((g) => (
                <div key={g.termAr} className="text-xs">
                  <span className="font-extrabold text-teal-800 dark:text-teal-300">
                    {g.termAr}:{' '}
                  </span>
                  <span className="text-stone-600 dark:text-slate-300">
                    {g.detailAr}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== SUBTAB 2: OFFICIAL VERB SEMANTICS & 8 SCHEMA RULES ==================== */}
      {subTab === 'verbs' && (
        <div className="space-y-3" data-testid="guide-panel-verbs">
          {/* Curve Golden Anti-Trap from Silver Series */}
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50/70 p-3 dark:border-rose-500/30 dark:bg-rose-500/10">
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <span className="block text-xs font-extrabold text-rose-800 dark:text-rose-300">
                فخ المنحنيات القاتل (السلسلة الفضية)
              </span>
              <p className="mt-0.5 text-xs font-semibold leading-relaxed text-rose-950 dark:text-rose-100">
                {OFFICIAL_GUIDE_META.curveGoldenTrapAr}
              </p>
            </div>
          </div>

          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 right-3 h-3.5 w-3.5 -translate-y-1/2 text-stone-400"
              aria-hidden="true"
            />
            <label htmlFor="official-verb-search" className="sr-only">
              ابحث في مدلول التعليمات الرسمية
            </label>
            <input
              id="official-verb-search"
              type="search"
              value={verbQuery}
              onChange={(e) => setVerbQuery(e.target.value)}
              placeholder="ابحث عن فعل تعليمة (تحليل، تفسير، مقارنة، نص علمي، وصف، رسم وظيفي...)"
              className="min-h-[38px] w-full rounded-xl border border-stone-200 bg-stone-50 pr-9 pl-3 text-xs font-semibold text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:bg-white dark:focus:bg-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {filteredVerbs.map((verb) => (
              <article
                key={verb.id}
                className="flex flex-col justify-between rounded-xl border border-stone-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-950/60"
              >
                <div>
                  <div className="flex flex-wrap items-baseline justify-between gap-1.5">
                    <h4 className="text-sm font-extrabold text-stone-950 dark:text-white">
                      {verb.verbAr}
                    </h4>
                    <span className="text-[11px] font-bold text-stone-500 dark:text-slate-400">
                      {verb.categoryAr} ·{' '}
                      {verb.source === 'guide_2017' ? 'دليل 2017' : 'السلسلة الفضية'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-semibold leading-relaxed text-stone-700 dark:text-slate-300">
                    {verb.officialMeaningAr}
                  </p>
                  <ul className="mt-2 space-y-1 border-t border-stone-100 pt-2 text-xs leading-relaxed text-stone-700 dark:border-slate-800 dark:text-slate-300">
                    {verb.requiredStepsAr.map((st, idx) => (
                      <li key={idx}>• {st}</li>
                    ))}
                  </ul>
                </div>
                <p className="mt-2 rounded-lg bg-rose-50/70 px-2.5 py-1.5 text-[11px] font-bold text-rose-900 dark:bg-rose-500/10 dark:text-rose-200">
                  احذر الفخ: {verb.correctorTrapAr}
                </p>
              </article>
            ))}
          </div>

          {/* 8 Official Conditions of a Functional Schema */}
          <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
            <h4 className="mb-2 text-xs font-extrabold text-stone-900 dark:text-white">
              الشروط الثمانية الرسمية للرسم التخطيطي الوظيفي (دليل الباك 2017):
            </h4>
            <ol className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {FUNCTIONAL_SCHEMA_EIGHT_RULES.map((r) => (
                <li
                  key={r.index}
                  className="flex items-start gap-2 rounded-lg bg-white px-2.5 py-1.5 text-xs leading-snug text-stone-800 dark:bg-slate-900 dark:text-slate-200"
                >
                  <span className="font-extrabold text-teal-700 tabular-nums dark:text-teal-400">
                    {r.index}.
                  </span>
                  <span>{r.ruleAr}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}

      {/* ==================== SUBTAB 3: CANDIDATE EXAM-DAY CHECKLIST ==================== */}
      {subTab === 'checklist' && (
        <div className="space-y-3" data-testid="guide-panel-checklist">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="text-xs font-extrabold text-stone-800 tabular-nums dark:text-slate-200">
              جاهزيتك لتوصيات المترشح الرسمية (ONEC):{' '}
              <span className="text-teal-700 dark:text-teal-400">
                {checkedIds.length} / {totalChecklistItems}
              </span>{' '}
              ({Math.round((checkedIds.length / Math.max(1, totalChecklistItems)) * 100)}%)
            </div>
            <button
              type="button"
              onClick={() => setCheckedIds([])}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs font-bold text-stone-600 hover:bg-stone-100 dark:hover:bg-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>إعادة الضبط</span>
            </button>
          </div>

          <div className="space-y-2.5">
            {CANDIDATE_EXAM_CHECKLIST.map((stage) => (
              <div
                key={stage.id}
                className="rounded-xl border border-stone-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-950/60"
              >
                <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                  <h4 className="text-xs font-extrabold text-stone-950 sm:text-sm dark:text-white">
                    {stage.titleAr}
                  </h4>
                  <span className="text-[11px] font-bold text-stone-500 dark:text-slate-400">
                    {stage.timingHintAr}
                  </span>
                </div>
                <div className="space-y-1.5">
                  {stage.items.map((item) => {
                    const checked = checkedIds.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="checkbox"
                        aria-checked={checked}
                        data-testid={`onec-check-${item.id}`}
                        onClick={() => toggleCheck(item.id)}
                        className={`flex w-full cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2 text-right text-xs transition-colors ${
                          checked
                            ? 'border-emerald-400/80 bg-emerald-50/70 text-emerald-950 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-100'
                            : 'border-stone-200 bg-stone-50/60 text-stone-800 hover:bg-stone-100 dark:hover:bg-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'
                        }`}
                      >
                        <CheckCircle2
                          className={`mt-0.5 h-4 w-4 shrink-0 ${
                            checked
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-stone-300 dark:text-slate-600'
                          }`}
                          aria-hidden="true"
                        />
                        <span className="min-w-0 flex-1 font-semibold leading-relaxed">
                          {item.textAr}
                          {item.critical && (
                            <span className="mr-1.5 text-[11px] font-extrabold text-amber-700 dark:text-amber-400">
                              (أساسي)
                            </span>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==================== SUBTAB 4: GOLDEN COMPARISON TABLES & INHIBITORS ==================== */}
      {subTab === 'tables' && (
        <div className="space-y-3" data-testid="guide-panel-tables">
          <div className="hidden flex-wrap items-center justify-between gap-2 lg:flex">
            <div className="flex flex-wrap gap-1.5">
              {SILVER_COMPARISON_TABLES.map((tbl) => {
                const active = !showInhibitors && tbl.id === activeTable?.id;
                return (
                  <button
                    key={tbl.id}
                    type="button"
                    onClick={() => {
                      setShowInhibitors(false);
                      setSelectedTableId(tbl.id);
                    }}
                    className={`cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-extrabold transition-colors ${
                      active
                        ? 'border-stone-900 bg-stone-900 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                        : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-100 dark:hover:bg-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                    }`}
                  >
                    {tbl.unitLabelAr}
                  </button>
                );
              })}

              <button
                type="button"
                data-testid="toggle-inhibitors-matrix-btn"
                onClick={() => setShowInhibitors(true)}
                className={`cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-extrabold transition-colors ${
                  showInhibitors
                    ? 'border-rose-700 bg-rose-700 text-white dark:border-rose-400 dark:bg-rose-500 dark:text-slate-950'
                    : 'border-rose-200 bg-rose-50/70 text-rose-900 hover:bg-rose-100 dark:hover:bg-rose-500/20 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-200'
                }`}
              >
                جدول المثبطات والسموم ({SILVER_INHIBITORS_MATRIX.length})
              </button>
            </div>
          </div>

          <MobileStickyPicker
            items={[
              ...SILVER_COMPARISON_TABLES.map((tbl) => ({
                id: tbl.id,
                shortLabel: tbl.titleAr,
                prefix: 'جدول.',
                searchText: `${tbl.unitLabelAr} ${tbl.subtitleAr}`,
              })),
              {
                id: INHIBITORS_TABLE_ID,
                shortLabel: 'جدول المثبطات والسموم',
                searchText: 'المثبطات المضادات الحيوية الأدوية السموم',
              },
            ]}
            selectedId={showInhibitors ? INHIBITORS_TABLE_ID : (activeTable?.id ?? '')}
            onSelect={selectTableFromPicker}
            ariaLabel="الجداول المقارنة"
            testIdPrefix="guide-tables"
            searchPlaceholder="ابحث في الجداول (مثلاً: ADN، مناعة، تنفس)..."
            onNavigateToContent={scrollToTablesDetail}
          />

          {!showInhibitors && activeTable && (
            <div
              ref={tablesDetailRef}
              className="min-w-0 max-w-full overflow-hidden rounded-xl border border-stone-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-950/60"
            >
              <h4 className="text-sm font-extrabold text-stone-950 dark:text-white">
                {activeTable.titleAr}
              </h4>
              <p className="mt-0.5 text-xs text-stone-500 dark:text-slate-400">
                {activeTable.subtitleAr}
              </p>

              <div className="mt-2.5 w-full overflow-x-auto rounded-lg border border-stone-200 dark:border-slate-800">
                <table className="w-full min-w-[540px] border-collapse text-right text-xs">
                  <thead>
                    <tr className="bg-stone-100 text-stone-900 dark:bg-slate-800 dark:text-slate-100">
                      {activeTable.columns.map((col) => (
                        <th
                          key={col}
                          scope="col"
                          className="border-b border-stone-200 px-3 py-2 font-extrabold dark:border-slate-700"
                        >
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 dark:divide-slate-800">
                    {activeTable.rows.map((row, rIdx) => (
                      <tr
                        key={rIdx}
                        className="odd:bg-white even:bg-stone-50/50 dark:odd:bg-slate-950/40 dark:even:bg-slate-900/50"
                      >
                        {row.map((cell, cIdx) => (
                          <td
                            key={cIdx}
                            className={`px-3 py-2 align-top leading-relaxed ${
                              cIdx === 0
                                ? 'font-extrabold text-teal-900 dark:text-teal-300'
                                : 'font-medium text-stone-800 dark:text-slate-200'
                            }`}
                          >
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <p className="mt-2.5 rounded-lg bg-teal-50/70 px-3 py-2 text-xs font-bold leading-relaxed text-teal-950 dark:bg-teal-950/40 dark:text-teal-200">
                ملاحظة السلسلة الفضية: {activeTable.bacTipAr}
              </p>
            </div>
          )}

          {showInhibitors && (
            <div
              ref={tablesDetailRef}
              className="min-w-0 max-w-full overflow-hidden rounded-xl border border-stone-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-950/60"
            >
              <h4 className="text-sm font-extrabold text-stone-950 dark:text-white">
                الدليل الشامل للمثبطات، المضادات الحيوية، والأدوية في البكالوريا
              </h4>
              <p className="mt-0.5 text-xs text-stone-500 dark:text-slate-400">
                خلاصة حالات السلسلة الفضية (من الوحدة 1 إلى الوحدة 7) — احفظ الهدف الجزيئي الدقيق لكل مادة.
              </p>
              <div className="mt-2.5 w-full overflow-x-auto rounded-lg border border-stone-200 dark:border-slate-800">
                <table className="w-full min-w-[600px] border-collapse text-right text-xs">
                  <thead>
                    <tr className="bg-stone-100 text-stone-900 dark:bg-slate-800 dark:text-slate-100">
                      <th className="border-b border-stone-200 px-3 py-2 font-extrabold dark:border-slate-700">
                        المادة / الدواء / السم
                      </th>
                      <th className="border-b border-stone-200 px-3 py-2 font-extrabold dark:border-slate-700">
                        الوحدة
                      </th>
                      <th className="border-b border-stone-200 px-3 py-2 font-extrabold dark:border-slate-700">
                        الهدف الجزيئي الدقيق
                      </th>
                      <th className="border-b border-stone-200 px-3 py-2 font-extrabold dark:border-slate-700">
                        آلية التأثير والنتيجة البيولوجية
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 dark:divide-slate-800">
                    {SILVER_INHIBITORS_MATRIX.map((row) => (
                      <tr
                        key={row.moleculeAr}
                        className="odd:bg-white even:bg-stone-50/50 dark:odd:bg-slate-950/40 dark:even:bg-slate-900/50"
                      >
                        <td className="px-3 py-2 align-top font-extrabold text-rose-800 dark:text-rose-300">
                          {row.moleculeAr}
                        </td>
                        <td className="px-3 py-2 align-top whitespace-nowrap font-bold text-stone-600 dark:text-slate-400">
                          {row.unitLabelAr}
                        </td>
                        <td className="px-3 py-2 align-top font-bold text-stone-900 dark:text-slate-100">
                          {row.targetAr}
                        </td>
                        <td className="px-3 py-2 align-top leading-relaxed text-stone-700 dark:text-slate-300">
                          {row.mechanismAr}{' '}
                          <span className="font-bold text-teal-800 dark:text-teal-300">
                            ← {row.biologicalEffectAr}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
