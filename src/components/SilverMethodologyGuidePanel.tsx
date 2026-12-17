// src/components/SilverMethodologyGuidePanel.tsx
// Interactive BAC SVT Methodology Guide Panel:
// 26 Official Action Verbs, 4 Foundations + Golden Rules, 4 Complex-Task Playbooks, 3 Solved 3AS Topics.
// Clean 4-tab layout, zero static pill clutter, RTL-first, dual light/dark contrast, Capitaine Kunz linked.

import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookMarked,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileText,
  GitBranch,
  Layers,
  Play,
  Search,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  SILVER_ACTION_VERBS,
  SILVER_COMPLEX_BLUEPRINTS,
  SILVER_GOLDEN_EXAM_RULES,
  SILVER_METHODOLOGY_BOOK_META,
  SILVER_METHODOLOGY_PILLARS,
  SILVER_SOLVED_TOPICS_3AS,
  filterSilverVerbs,
  getSilverMethodologyStats,
  getSilverVerbShortLabelAr,
  type SilverTaskCategory,
} from '../data/silverMethodologyGuideData';
import { useArabicVoiceOver } from '../lib/arabicTts';
import {
  buildVerbStoryCards,
  clearVerbStoryProgress,
  formatStoryCounter,
  loadMethodoStoryProgress,
  setVerbStoryProgress,
  type MethodoStoryProgress,
} from '../lib/methodoStories';
import type { FontScaleLevel } from '../lib/fontScaleMode';
import { MethodoStoryViewer } from './MethodoStoryViewer';
import BoutonMorchid from './BoutonMorchid';
import { MobileStickyPicker } from './MobileStickyPicker';

type SilverPanelTab = 'verbs' | 'pillars' | 'blueprints' | 'topics';
type VerbCategoryFilter = 'all' | SilverTaskCategory;

function isDesktopViewport(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(min-width: 1024px)').matches
  );
}

export interface SilverMethodologyGuidePanelProps {
  fontScaleLevel?: FontScaleLevel;
  onStepFontScale?: (delta: 1 | -1) => void;
}

export function SilverMethodologyGuidePanel({
  fontScaleLevel,
  onStepFontScale,
}: SilverMethodologyGuidePanelProps = {}) {
  const stats = useMemo(() => getSilverMethodologyStats(), []);

  const [activeTab, setActiveTab] = useState<SilverPanelTab>('verbs');

  // Tab 1: 26 Action Verbs state
  const [verbCategory, setVerbCategory] = useState<VerbCategoryFilter>('all');
  const [verbQuery, setVerbQuery] = useState('');
  const [selectedVerbId, setSelectedVerbId] = useState<string>(
    SILVER_ACTION_VERBS[11]?.id ?? SILVER_ACTION_VERBS[0].id, // Default to «حلّل»
  );
  // Desktop (>= 1024px): vertical master list + auto-scroll to active item.
  // Mobile (< 1024px): vertical lists are hidden and each tab renders a
  // `MobileStickyPicker` right above its detail panel.
  const verbListRef = useRef<HTMLDivElement | null>(null);
  const verbItemRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const activeContentRef = useRef<HTMLElement | null>(null);

  // Tab 2: 4 Foundational Pillars state
  const [activePillarId, setActivePillarId] = useState<string>(
    SILVER_METHODOLOGY_PILLARS[0].id,
  );
  const [showGoldenRules, setShowGoldenRules] = useState<boolean>(false);

  // Tab 3: 4 Complex-Task Blueprints state
  const [activeBlueprintId, setActiveBlueprintId] = useState<string>(
    SILVER_COMPLEX_BLUEPRINTS[2]?.id ?? SILVER_COMPLEX_BLUEPRINTS[0].id, // Default to Scientific Approach 8pts
  );

  // Tab 4: 3 Full 3AS Solved Topics state
  const [activeTopicId, setActiveTopicId] = useState<string>(
    SILVER_SOLVED_TOPICS_3AS[1]?.id ?? SILVER_SOLVED_TOPICS_3AS[0].id, // Default to Topic 06 (3 SE)
  );
  const [openSolutions, setOpenSolutions] = useState<Record<string, boolean>>({});

  const voice = useArabicVoiceOver();

  const filteredVerbs = useMemo(
    () => filterSilverVerbs(verbCategory, verbQuery),
    [verbCategory, verbQuery],
  );

  const selectedVerb = useMemo(() => {
    const match = filteredVerbs.find((v) => v.id === selectedVerbId);
    return match ?? filteredVerbs[0] ?? SILVER_ACTION_VERBS[0];
  }, [filteredVerbs, selectedVerbId]);

  const activePillar = useMemo(
    () =>
      SILVER_METHODOLOGY_PILLARS.find((p) => p.id === activePillarId) ??
      SILVER_METHODOLOGY_PILLARS[0],
    [activePillarId],
  );

  const activeBlueprint = useMemo(
    () =>
      SILVER_COMPLEX_BLUEPRINTS.find((b) => b.id === activeBlueprintId) ??
      SILVER_COMPLEX_BLUEPRINTS[0],
    [activeBlueprintId],
  );

  const activeTopic = useMemo(
    () =>
      SILVER_SOLVED_TOPICS_3AS.find((t) => t.id === activeTopicId) ??
      SILVER_SOLVED_TOPICS_3AS[0],
    [activeTopicId],
  );

  const toggleSolution = (exId: string) => {
    setOpenSolutions((prev) => ({ ...prev, [exId]: !prev[exId] }));
  };

  // Desktop auto-scroll: center the active verb inside the scrollable master list.
  const scrollVerbToCenter = (verbId: string) => {
    if (!isDesktopViewport()) return;
    const container = verbListRef.current;
    const item = verbItemRefs.current[verbId];
    if (!container || !item) return;
    if (container.scrollHeight <= container.clientHeight) return;
    const targetTop =
      item.offsetTop -
      container.clientHeight / 2 +
      item.offsetHeight / 2;
    container.scrollTo({
      top: Math.max(0, targetTop),
      behavior: 'smooth',
    });
  };

  const handleSelectVerb = (verbId: string) => {
    setSelectedVerbId(verbId);
    scrollVerbToCenter(verbId);
    scrollToActiveContent();
  };

  const scrollToActiveContent = () => {
    const contentTop = activeContentRef.current?.getBoundingClientRect().top;
    if (contentTop === undefined) return;
    window.scrollTo({ top: window.scrollY + contentTop, behavior: 'smooth' });
  };

  const handleSelectPillar = (id: string) => {
    setActivePillarId(id);
    scrollToActiveContent();
  };
  const handleSelectBlueprint = (id: string) => {
    setActiveBlueprintId(id);
    scrollToActiveContent();
  };
  const handleSelectTopic = (id: string) => {
    setActiveTopicId(id);
    scrollToActiveContent();
  };

  // Passe 2 — Stories Méthodo : ouverture plein écran + reprise persistée.
  const [storyProgress, setStoryProgress] = useState<MethodoStoryProgress>(
    () => loadMethodoStoryProgress(),
  );
  const [storyVerbId, setStoryVerbId] = useState<string | null>(null);
  const [storyInitialIndex, setStoryInitialIndex] = useState(0);

  const storyVerb = useMemo(
    () =>
      storyVerbId
        ? (SILVER_ACTION_VERBS.find((v) => v.id === storyVerbId) ?? null)
        : null,
    [storyVerbId],
  );

  const openStoryForVerb = (verbId: string) => {
    setStoryInitialIndex(storyProgress[verbId]?.cardIndex ?? 0);
    setStoryVerbId(verbId);
  };

  const handleStoryCardChange = (cardIndex: number) => {
    if (!storyVerbId) return;
    setStoryProgress(setVerbStoryProgress(storyVerbId, cardIndex));
  };

  const handleStoryFinish = () => {
    if (!storyVerbId) return;
    setStoryProgress(clearVerbStoryProgress(storyVerbId));
  };

  return (
    <div
      data-testid="silver-methodo-panel"
      className="min-w-0 max-w-full space-y-3"
    >
      {/* Compact Source Header + 4-Tab Switcher */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-3.5 dark:border-[#1F2E35] dark:bg-[#111C21]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-bold text-teal-800 dark:text-teal-300">
            <span>{SILVER_METHODOLOGY_BOOK_META.seriesAr}</span>
            <span aria-hidden="true" className="text-stone-300 dark:text-slate-700">
              ·
            </span>
            <span className="text-stone-500 dark:text-slate-400">
              {SILVER_METHODOLOGY_BOOK_META.editionAr}
            </span>
          </div>
          <h3 className="mt-1 text-sm font-extrabold text-stone-950 sm:text-base dark:text-white">
            {SILVER_METHODOLOGY_BOOK_META.titleAr}
          </h3>
          <p className="mt-0.5 text-xs leading-relaxed text-stone-600 dark:text-slate-300">
            {SILVER_METHODOLOGY_BOOK_META.summaryAr}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="أقسام الدليل المنهجي الشامل"
          className="flex w-full min-w-0 flex-nowrap gap-1.5 overflow-x-auto pb-1 lg:grid lg:grid-cols-4 lg:overflow-visible lg:pb-0"
        >
          {(
            [
              {
                id: 'verbs' as const,
                label: `الأفعال الأدائية (${stats.totalVerbs})`,
                icon: BookMarked,
              },
              {
                id: 'pillars' as const,
                label: `الأساسيات والهيكلة (${stats.totalPillars})`,
                icon: Layers,
              },
              {
                id: 'blueprints' as const,
                label: `هيكلة المهمات المركّبة (${stats.totalBlueprints})`,
                icon: GitBranch,
              },
              {
                id: 'topics' as const,
                label: `مواضيع 3 ثانوي (${stats.totalSolvedTopics})`,
                icon: FileText,
              },
            ]
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`silver-methodo-tab-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex min-h-[38px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-extrabold whitespace-nowrap transition-colors lg:min-w-0 ${
                  active
                    ? 'border-teal-800 bg-[#0F766E] text-white dark:border-[#2DD4BF] dark:bg-[#2DD4BF] dark:text-[#0B1215]'
                    : 'border-[#E2E8F0] bg-white text-slate-700 hover:bg-slate-50 dark:border-[#1F2E35] dark:bg-[#111C21] dark:text-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ====================================================================
       * TAB 1: ALL 26 ACTION VERBS (21 SIMPLE + 5 COMPLEX)
       * ================================================================== */}
      {activeTab === 'verbs' && (
        <div
          data-testid="silver-methodo-verbs-pane"
          className="space-y-3"
        >
          {/* Filter Bar: Segmented Category Controls + Search (desktop search only;
              mobile search lives in the sticky selector above the detail sheet) */}
          <div className="hidden flex-col gap-2 sm:flex-row sm:items-center sm:justify-between lg:flex">
            <div
              role="group"
              aria-label="تصفية الأفعال الأدائية حسب نوع المهمة"
              className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-stone-200 bg-stone-100/80 p-1 dark:border-slate-700 dark:bg-slate-800/80"
            >
              {(
                [
                  { id: 'all' as const, label: `الكل (${stats.totalVerbs})` },
                  { id: 'simple' as const, label: `مهمات بسيطة (${stats.simpleVerbs})` },
                  { id: 'complex' as const, label: `مهمات مركّبة (${stats.complexVerbs})` },
                ]
              ).map((flt) => {
                const active = verbCategory === flt.id;
                return (
                  <button
                    key={flt.id}
                    type="button"
                    aria-pressed={active}
                    data-testid={`silver-verb-filter-${flt.id}`}
                    onClick={() => setVerbCategory(flt.id)}
                    className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-extrabold whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-white text-teal-800 shadow-2xs dark:bg-slate-900 dark:text-teal-300'
                        : 'text-stone-600 hover:text-stone-950 dark:text-slate-300 dark:hover:text-white'
                    }`}
                  >
                    {flt.label}
                  </button>
                );
              })}
            </div>

            <div className="relative hidden min-w-0 sm:w-64 lg:block">
              <Search
                className="pointer-events-none absolute top-1/2 right-3 h-3.5 w-3.5 -translate-y-1/2 text-stone-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={verbQuery}
                onChange={(e) => setVerbQuery(e.target.value)}
                aria-label="ابحث عن فعل أدائي"
                data-testid="silver-verb-search"
                placeholder="ابحث (مثلاً: علّق، فرضية، مخطط، برهن)..."
                className="w-full rounded-lg border border-stone-200 bg-white py-2 pr-9 pl-3 text-xs font-semibold text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:border-teal-400"
              />
            </div>
          </div>

          {/* Mobile-only (< 1024px) unified selector above the detail sheet */}
          <MobileStickyPicker
            items={filteredVerbs.map((verb) => ({
              id: verb.id,
              shortLabel: getSilverVerbShortLabelAr(verb),
              prefix: `${String(verb.order).padStart(2, '0')}.`,
            }))}
            totalCount={SILVER_ACTION_VERBS.length}
            selectedId={selectedVerb.id}
            onSelect={handleSelectVerb}
            searchValue={verbQuery}
            onSearchChange={setVerbQuery}
            searchPlaceholder="ابحث (مثلاً: علّق، فرضية...)"
            ariaLabel="الأفعال الأدائية"
            testIdPrefix="silver-verb"
            filters={[
              { id: 'all', label: `الكل (${stats.totalVerbs})` },
              { id: 'simple', label: `مهمات بسيطة (${stats.simpleVerbs})` },
              { id: 'complex', label: `مهمات مركّبة (${stats.complexVerbs})` },
            ]}
            activeFilter={verbCategory}
            onFilterChange={(id) => setVerbCategory(id as VerbCategoryFilter)}
            onNavigateToContent={scrollToActiveContent}
          />

          {filteredVerbs.length === 0 ? (
            <div className="rounded-xl border border-stone-200 bg-stone-50 p-6 text-center dark:border-slate-800 dark:bg-slate-900">
              <p className="text-sm font-bold text-stone-700 dark:text-slate-200">
                لا يوجد فعل أدائي مطابق للبحث «{verbQuery}».
              </p>
              <button
                type="button"
                onClick={() => {
                  setVerbQuery('');
                  setVerbCategory('all');
                }}
                className="mt-2 cursor-pointer text-xs font-extrabold text-teal-700 hover:underline dark:text-teal-400"
              >
                عرض جميع الأفعال الأدائية (26)
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
              {/* Master List of Verbs */}
              <div
                ref={verbListRef}
                data-testid="silver-verb-list"
                className="relative hidden space-y-1 rounded-xl border border-stone-200 bg-stone-50/60 p-2 lg:col-span-5 lg:block lg:max-h-[460px] lg:overflow-y-auto dark:border-slate-800 dark:bg-slate-900/60"
              >
                {filteredVerbs.map((verb) => {
                  const isSelected = selectedVerb.id === verb.id;
                  return (
                    <button
                      key={verb.id}
                      ref={(node) => {
                        verbItemRefs.current[verb.id] = node;
                      }}
                      type="button"
                      data-testid={`silver-verb-item-${verb.id}`}
                      aria-pressed={isSelected}
                      onClick={() => handleSelectVerb(verb.id)}
                      className={`flex min-h-[52px] w-full cursor-pointer items-start justify-between gap-2 rounded-lg border px-3 py-2 text-right transition-colors ${
                        isSelected
                          ? 'border-teal-700 bg-teal-50/90 text-stone-950 dark:border-teal-500 dark:bg-teal-950/50 dark:text-white'
                          : 'border-transparent bg-white text-stone-800 hover:border-stone-200 hover:bg-stone-50 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-700 dark:hover:bg-slate-800/70'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline gap-1.5">
                          <span className="tabular-nums text-xs font-extrabold text-teal-700 dark:text-teal-400">
                            {String(verb.order).padStart(2, '0')}.
                          </span>
                          <span className="truncate text-xs font-extrabold sm:text-sm">
                            {verb.verbAr}
                          </span>
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs font-medium text-stone-600 dark:text-slate-300">
                          <span>{verb.category === 'complex' ? 'مهمة مركّبة' : 'مهمة بسيطة'}</span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{verb.verbFr}</span>
                        </div>
                        {storyProgress[verb.id] && (
                          <span
                            data-testid={`silver-verb-resume-${verb.id}`}
                            className="mt-1 inline-flex items-center rounded-full bg-teal-100 px-2 py-0.5 text-xs font-extrabold text-teal-800 tabular-nums dark:bg-teal-500/20 dark:text-teal-200"
                          >
                            إكمال البطاقة {formatStoryCounter(storyProgress[verb.id].cardIndex)}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Selected Verb Detail Sheet */}
              <article
                ref={(node) => { activeContentRef.current = node; }}
                data-testid="silver-verb-detail"
                className="min-w-0 space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm lg:col-span-7 dark:border-[#1F2E35] dark:bg-[#111C21]"
              >
                <div className="border-b border-slate-200 pb-3 dark:border-[#1F2E35]">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 text-[12px] font-semibold text-slate-500 dark:text-slate-400">
                      <span className="tabular-nums text-teal-800 dark:text-teal-300">
                        الفعل {selectedVerb.order} من {stats.totalVerbs}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{selectedVerb.categoryLabelAr}</span>
                    </div>
                    <h4 className="mt-1 text-[26px] leading-[1.5] font-extrabold text-slate-950 sm:text-lg dark:text-[#E6EEF0]">
                      {selectedVerb.verbAr}
                    </h4>
                    <p
                      dir="ltr"
                      className="mt-1 inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-right text-[13px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                    >
                      {selectedVerb.verbFr}
                    </p>
                  </div>

                </div>

                <div className="flex w-full flex-wrap items-center gap-2 border-b border-slate-100 pb-3 dark:border-slate-800 sm:flex-nowrap">
                    <button
                      type="button"
                      data-testid="silver-verb-open-story-btn"
                      onClick={() => openStoryForVerb(selectedVerb.id)}
                      aria-label={
                        storyProgress[selectedVerb.id]
                          ? `استئناف البطاقة المنهجية للفعل ${selectedVerb.verbAr} عند البطاقة ${formatStoryCounter(storyProgress[selectedVerb.id].cardIndex)}`
                          : `فتح البطاقة المنهجية للفعل ${selectedVerb.verbAr} في 4 بطاقات`
                      }
                      className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#0F766E] px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-[#115E59] sm:flex-none dark:bg-[#2DD4BF] dark:text-[#0B1215] dark:hover:bg-teal-300"
                    >
                      <Play className="h-4 w-4 shrink-0 fill-current" aria-hidden="true" />
                      <span>
                        {storyProgress[selectedVerb.id]
                          ? `استئناف: البطاقة ${formatStoryCounter(storyProgress[selectedVerb.id].cardIndex)}`
                          : 'بطاقة منهجية (4 بطاقات)'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const spoken = `${selectedVerb.verbAr}. ${selectedVerb.definitionAr}. خطوات الإجابة النموذجية: ${selectedVerb.templateStepsAr.join(' ')}. تنبيه هام: ${selectedVerb.trapAr}`;
                        voice.toggle(spoken, selectedVerb.id);
                      }}
                      aria-label={
                        voice.activeId === selectedVerb.id && voice.isPlaying
                          ? 'إيقاف القراءة الصوتية'
                          : `استماع لشرح الفعل الأدائي ${selectedVerb.verbAr}`
                      }
                      className="inline-flex min-h-[44px] flex-1 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 sm:flex-none dark:border-[#1F2E35] dark:bg-[#142126] dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      {voice.activeId === selectedVerb.id && voice.isPlaying ? (
                        <>
                          <VolumeX className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                          <span>إيقاف</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                          <span>استمع</span>
                        </>
                      )}
                    </button>
                </div>

                {/* Definition */}
                <p className="border-s-3 border-[#0F766E] bg-[#F0FDFA] px-4 py-3 text-[16px] leading-[1.85] font-medium text-slate-800 dark:border-[#2DD4BF] dark:bg-[#12302F] dark:text-[#E6EEF0]">
                  {selectedVerb.definitionAr}
                </p>

                {/* Official Step-by-Step Template */}
                <div className="space-y-2">
                  <h5 className="text-sm font-extrabold text-teal-800 dark:text-teal-300">
                    الشكل العام وخطوات الإجابة النموذجية:
                  </h5>
                  <ol className="relative space-y-2 border-s border-teal-200 py-1 pe-0 ps-0 dark:border-teal-800">
                    {selectedVerb.templateStepsAr.map((step, i) => (
                      <li
                        key={i}
                        className="relative flex items-start gap-3 rounded-lg bg-slate-50/80 px-3 py-2.5 text-[15px] leading-[1.8] font-normal text-slate-700 dark:bg-[#142126] dark:text-slate-200"
                      >
                        <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal-100 text-[11px] font-extrabold text-teal-900 tabular-nums dark:bg-teal-900/60 dark:text-teal-200">
                          {String(i + 1).padStart(2, '0')}
                        </span>
                        <span className="min-w-0 flex-1">
                          {step.replace(/^\d+\)\s*/, '')}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>

                {/* Trap / Warning */}
                <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3.5 text-[#92400E] dark:border-amber-900/60 dark:bg-amber-950/25 dark:text-amber-100">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-900 dark:text-amber-300">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>فخ شائع يجب تجنّبه في البكالوريا</span>
                  </div>
                  <p className="mt-1 text-[15px] leading-[1.8] font-medium">
                    {selectedVerb.trapAr}
                  </p>
                </div>

                {/* Worked 3AS Example */}
                <div className="rounded-xl border border-teal-100 border-s-3 border-s-[#0F766E] bg-[#F0FDFA] p-3.5 dark:border-teal-900/60 dark:border-s-[#2DD4BF] dark:bg-[#12302F]">
                  <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                    مثال تطبيقي (3 ثانوي): {selectedVerb.workedExampleTitleAr}
                  </p>
                  <p className="mt-1.5 whitespace-pre-line text-[15px] leading-[1.8] text-slate-700 dark:text-slate-200">
                    {selectedVerb.workedExampleAr}
                  </p>
                </div>

                {/* Capitaine Kunz Contextual Link */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <BoutonMorchid
                    origine={`silver-verb-${selectedVerb.id}`}
                    label={`اسأل كوتش سينا عن الفعل «${selectedVerb.verbAr}»`}
                    question={`اشرح لي منهجية الفعل الأدائي «${selectedVerb.verbAr}» مع مثال تطبيقي للبكالوريا`}
                  />
                </div>
              </article>
            </div>
          )}
        </div>
      )}

      {/* ====================================================================
       * TAB 2: 4 FOUNDATIONAL PILLARS + GOLDEN EXAM RULES (pp. 9–22 & 147)
       * ================================================================== */}
      {activeTab === 'pillars' && (
        <div data-testid="silver-methodo-pillars-pane" className="space-y-3">
          <div className="hidden grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid lg:grid-cols-4">
            {SILVER_METHODOLOGY_PILLARS.map((pillar) => {
              const active = pillar.id === activePillar.id;
              return (
                <button
                  key={pillar.id}
                  type="button"
                  aria-pressed={active}
                  data-testid={`silver-pillar-btn-${pillar.id}`}
                   onClick={() => handleSelectPillar(pillar.id)}
                  className={`cursor-pointer rounded-xl border p-2.5 text-right transition-colors ${
                    active
                      ? 'border-teal-700 bg-teal-50/90 text-stone-950 dark:border-teal-500 dark:bg-teal-950/45 dark:text-white'
                      : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-xs font-bold text-stone-500 dark:text-slate-400">
                    <span className="tabular-nums text-teal-700 dark:text-teal-400">
                      الركيزة {pillar.order}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs font-extrabold leading-snug">
                    {pillar.titleAr}
                  </p>
                </button>
              );
            })}
          </div>

          <MobileStickyPicker
            items={SILVER_METHODOLOGY_PILLARS.map((pillar) => ({
              id: pillar.id,
              shortLabel: pillar.shortLabel,
              prefix: `${pillar.order}.`,
            }))}
            selectedId={activePillar.id}
            onSelect={handleSelectPillar}
            ariaLabel="الركائز الأساسية"
            testIdPrefix="silver-pillar"
            onNavigateToContent={scrollToActiveContent}
          />

          <article ref={(node) => { activeContentRef.current = node; }} className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm dark:border-[#1F2E35] dark:bg-[#111C21]">
            <div>
              <p className="text-xs font-bold text-stone-500 dark:text-slate-400">
                الركيزة {activePillar.order} من {stats.totalPillars}
              </p>
              <h4 className="mt-0.5 text-xl leading-[1.5] font-extrabold text-slate-950 dark:text-[#E6EEF0]">
                {activePillar.titleAr}
              </h4>
              <p className="mt-0.5 text-xs font-semibold text-teal-800 dark:text-teal-300">
                {activePillar.subtitleAr}
              </p>
              <p className="mt-2 text-[15px] leading-[1.8] text-slate-700 dark:text-slate-300">
                {activePillar.summaryAr}
              </p>
            </div>

            <ul className="space-y-1.5">
              {activePillar.keyPointsAr.map((pt, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2 rounded-lg bg-slate-50/80 px-3 py-2.5 text-[15px] leading-[1.8] font-normal text-slate-700 dark:bg-[#142126] dark:text-slate-200"
                >
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400"
                    aria-hidden="true"
                  />
                  <span>{pt}</span>
                </li>
              ))}
            </ul>

            {activePillar.comparisonRows && activePillar.comparisonHeaders && (
              <div className="overflow-x-auto rounded-xl border border-stone-200 dark:border-slate-800">
                <table className="w-full border-collapse text-right text-xs">
                  <thead>
                    <tr className="border-b border-stone-200 bg-stone-100/80 text-stone-900 dark:border-slate-800 dark:bg-slate-800/80 dark:text-white">
                      {activePillar.comparisonHeaders.map((h, i) => (
                        <th key={i} className="px-3 py-2 font-extrabold">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-200 dark:divide-slate-800">
                    {activePillar.comparisonRows.map((row, idx) => (
                      <tr
                        key={idx}
                        className="bg-white text-stone-700 dark:bg-slate-900 dark:text-slate-200"
                      >
                        <td className="px-3 py-2 font-extrabold text-stone-900 dark:text-white">
                          {row.criterionAr}
                        </td>
                        <td className="px-3 py-2 leading-relaxed">{row.leftAr}</td>
                        <td className="px-3 py-2 leading-relaxed">{row.rightAr}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {activePillar.workedMiniExampleAr && (
              <div className="rounded-lg border border-teal-700/25 bg-teal-50/60 p-3 text-xs leading-relaxed font-semibold text-stone-800 dark:border-teal-500/30 dark:bg-teal-950/30 dark:text-slate-100">
                {activePillar.workedMiniExampleAr}
              </div>
            )}
          </article>

          {/* Clean Collapsible Disclosure for the 6 Golden Exam Rules (pp. 9–10 & 147) */}
          <div className="rounded-xl border border-stone-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              aria-expanded={showGoldenRules}
              data-testid="silver-toggle-golden-rules"
              onClick={() => setShowGoldenRules((v) => !v)}
              className="flex w-full cursor-pointer items-center justify-between gap-2 px-4 py-3 text-right text-xs font-extrabold text-stone-900 hover:bg-stone-50 sm:text-sm dark:text-white dark:hover:bg-slate-800/60"
            >
              <span>
                توصيات المترشح وأسرار العلامة الكاملة (6 قواعد ذهبية)
              </span>
              {showGoldenRules ? (
                <ChevronUp className="h-4 w-4 shrink-0 text-stone-500" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0 text-stone-500" aria-hidden="true" />
              )}
            </button>
            {showGoldenRules && (
              <div className="grid grid-cols-1 gap-2.5 border-t border-stone-200 p-4 md:grid-cols-2 dark:border-slate-800">
                {SILVER_GOLDEN_EXAM_RULES.map((item, idx) => (
                  <div
                    key={item.id}
                    className="space-y-1.5 rounded-lg border border-stone-200/80 bg-stone-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/45"
                  >
                    <p className="text-xs font-extrabold text-teal-800 dark:text-teal-300">
                      {idx + 1}. {item.phaseAr}
                    </p>
                    <p className="text-xs leading-relaxed font-semibold text-stone-800 dark:text-slate-100">
                      {item.ruleAr}
                    </p>
                    <p className="text-xs leading-relaxed font-medium text-amber-900 dark:text-amber-300">
                      تجنّب: {item.avoidAr}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ====================================================================
       * TAB 3: 4 COMPLEX-TASK STRUCTURAL BLUEPRINTS (pp. 76–81)
       * ================================================================== */}
      {activeTab === 'blueprints' && (
        <div data-testid="silver-methodo-blueprints-pane" className="space-y-3">
          <div className="hidden grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid">
            {SILVER_COMPLEX_BLUEPRINTS.map((bp) => {
              const active = bp.id === activeBlueprint.id;
              return (
                <button
                  key={bp.id}
                  type="button"
                  aria-pressed={active}
                  data-testid={`silver-blueprint-btn-${bp.id}`}
                   onClick={() => handleSelectBlueprint(bp.id)}
                  className={`cursor-pointer rounded-xl border p-3 text-right transition-colors ${
                    active
                      ? 'border-teal-700 bg-teal-50/90 text-stone-950 dark:border-teal-500 dark:bg-teal-950/45 dark:text-white'
                      : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs font-bold text-stone-500 dark:text-slate-400">
                    <span className="text-teal-800 dark:text-teal-300">
                      {bp.exerciseTypeLabelAr}
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-extrabold leading-snug sm:text-sm">
                    {bp.titleAr}
                  </p>
                </button>
              );
            })}
          </div>

          <MobileStickyPicker
            items={SILVER_COMPLEX_BLUEPRINTS.map((bp) => ({
              id: bp.id,
              shortLabel: bp.shortLabel,
              prefix: `${bp.order}.`,
            }))}
            selectedId={activeBlueprint.id}
            onSelect={handleSelectBlueprint}
            ariaLabel="نماذج المهمات المركّبة"
            testIdPrefix="silver-blueprint"
            onNavigateToContent={scrollToActiveContent}
          />

          <article ref={(node) => { activeContentRef.current = node; }} className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm dark:border-[#1F2E35] dark:bg-[#111C21]">
            <div className="border-b border-stone-200 pb-3 dark:border-slate-800">
              <p className="text-xs font-bold text-stone-500 dark:text-slate-400">
                {activeBlueprint.exerciseTypeLabelAr}
              </p>
              <h4 className="mt-0.5 text-xl leading-[1.5] font-extrabold text-slate-950 dark:text-[#E6EEF0]">
                {activeBlueprint.titleAr}
              </h4>
              <p className="mt-1 text-[15px] leading-[1.8] text-slate-600 dark:text-slate-300">
                {activeBlueprint.scenarioSummaryAr}
              </p>
            </div>

            <div className="space-y-3">
              {activeBlueprint.parts.map((part, idx) => (
                <div
                  key={idx}
                  className="space-y-2 rounded-xl border border-stone-200/90 bg-stone-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/45"
                >
                  <h5 className="text-xs font-extrabold text-stone-950 sm:text-sm dark:text-white">
                    {part.partLabelAr}
                  </h5>
                  <p className="text-xs font-semibold text-teal-800 dark:text-teal-300">
                    صيغة التعليمة النموذجية: «{part.instructionPatternAr}»
                  </p>
                  <ol className="space-y-1">
                    {part.executionStepsAr.map((step, sIdx) => (
                      <li
                        key={sIdx}
                        className="flex items-start gap-2 text-xs leading-relaxed font-medium text-stone-800 sm:text-sm dark:text-slate-100"
                      >
                        <span className="tabular-nums font-extrabold text-teal-700 dark:text-teal-400">
                          {sIdx + 1}.
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                  <p className="pt-1 text-xs font-bold text-amber-900 dark:text-amber-300">
                    القاعدة الذهبية: {part.goldenRuleAr}
                  </p>
                </div>
              ))}
            </div>

            <div className="pt-1">
              <BoutonMorchid
                origine={`silver-blueprint-${activeBlueprint.id}`}
                label="اسأل كوتش سينا عن خطة حل هذا النموذج"
                question={`كيف أتعامل خطوة بخطوة مع ${activeBlueprint.titleAr} في البكالوريا؟`}
              />
            </div>
          </article>
        </div>
      )}

      {/* ====================================================================
       * TAB 4: 3 FULL 3AS BAC SOLVED TOPICS (Topics 05, 06, 07 — pp. 118–146)
       * ================================================================== */}
      {activeTab === 'topics' && (
        <div data-testid="silver-methodo-topics-pane" className="space-y-3">
          <div className="hidden grid-cols-1 gap-1.5 sm:grid-cols-3 lg:grid">
            {SILVER_SOLVED_TOPICS_3AS.map((topic) => {
              const active = topic.id === activeTopic.id;
              return (
                <button
                  key={topic.id}
                  type="button"
                  aria-pressed={active}
                  data-testid={`silver-topic-btn-${topic.id}`}
                   onClick={() => handleSelectTopic(topic.id)}
                  className={`cursor-pointer rounded-xl border p-3 text-right transition-colors ${
                    active
                      ? 'border-teal-700 bg-teal-50/90 text-stone-950 dark:border-teal-500 dark:bg-teal-950/45 dark:text-white'
                      : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs font-bold text-stone-500 dark:text-slate-400">
                    <span className="text-teal-800 dark:text-teal-300">
                      {topic.topicNumAr} · {topic.streamAr}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs font-extrabold leading-snug">
                    {topic.titleAr}
                  </p>
                </button>
              );
            })}
          </div>

          <MobileStickyPicker
            items={SILVER_SOLVED_TOPICS_3AS.map((topic) => ({
              id: topic.id,
              shortLabel: topic.shortLabel,
              prefix: topic.topicNumAr,
            }))}
            selectedId={activeTopic.id}
            onSelect={handleSelectTopic}
            ariaLabel="المواضيع المحلولة 3 ثانوي"
            testIdPrefix="silver-topic"
            onNavigateToContent={scrollToActiveContent}
          />

          <div ref={(node) => { activeContentRef.current = node; }} className="space-y-3">
            {/* Mobile-only: full topic title below the short segmented control */}
            <div className="rounded-xl border border-stone-200 bg-white p-3 lg:hidden dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-bold text-stone-500 dark:text-slate-400">
                {activeTopic.topicNumAr} · {activeTopic.streamAr}
              </p>
              <h4 className="mt-0.5 text-sm font-extrabold text-stone-950 dark:text-white">
                {activeTopic.titleAr}
              </h4>
            </div>

            {activeTopic.exercises.map((ex) => {
              const isOpen = !!openSolutions[ex.id];
              return (
                <article
                  key={ex.id}
                  data-testid={`silver-topic-exercise-${ex.id}`}
                  className="space-y-3 rounded-xl border border-stone-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-stone-200 pb-2.5 dark:border-slate-800">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-stone-500 dark:text-slate-400">
                        <span className="text-teal-800 dark:text-teal-300">
                          {ex.exerciseNumAr} ({ex.pointsAr})
                        </span>
                        <span aria-hidden="true"> · </span>
                        <span>{ex.exerciseTypeAr}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{ex.unitTagAr}</span>
                      </p>
                      <h4 className="mt-0.5 text-sm font-extrabold text-stone-950 sm:text-base dark:text-white">
                        {ex.titleAr}
                      </h4>
                    </div>
                  </div>

                  {/* Context */}
                  <p className="text-xs leading-relaxed text-stone-700 sm:text-sm dark:text-slate-300">
                    <strong className="text-stone-950 dark:text-white">السياق: </strong>
                    {ex.contextAr}
                  </p>

                  {/* Tasks */}
                  <div className="space-y-1.5">
                    <p className="text-xs font-extrabold text-stone-900 dark:text-white">
                      التعليمات المطلوبة:
                    </p>
                    <ul className="space-y-1">
                      {ex.tasksAr.map((task, idx) => (
                        <li
                          key={idx}
                          className="rounded-lg bg-stone-50 px-3 py-2 text-xs leading-relaxed font-semibold text-stone-800 dark:bg-slate-800/55 dark:text-slate-100"
                        >
                          {task}
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Action Row: Toggle Model Answer + Ask Capitaine */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      data-testid={`silver-topic-solution-toggle-${ex.id}`}
                      onClick={() => toggleSolution(ex.id)}
                      className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-extrabold whitespace-nowrap transition-colors ${
                        isOpen
                          ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                          : 'border-teal-700/35 bg-teal-50 text-teal-900 hover:bg-teal-100 dark:hover:bg-teal-500/20 dark:border-teal-400/35 dark:bg-teal-950/40 dark:text-teal-200'
                      }`}
                    >
                      {isOpen ? (
                        <>
                          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>إخفاء الحل النموذجي</span>
                        </>
                      ) : (
                        <>
                          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>إظهار الحل النموذجي</span>
                        </>
                      )}
                    </button>

                    <BoutonMorchid
                      origine={`silver-topic-${ex.id}`}
                      label="اسأل كوتش سينا عن منهجية هذا التمرين"
                      question={`اشرح لي خطوات الحل المنهجي لتمرين «${ex.titleAr}»`}
                    />
                  </div>

                  {/* Collapsible Model Solution */}
                  {isOpen && (
                    <div
                      data-testid={`silver-topic-solution-${ex.id}`}
                      className="space-y-2 rounded-xl border border-teal-700/25 bg-teal-50/45 p-3.5 dark:border-teal-500/30 dark:bg-teal-950/25"
                    >
                      <h5 className="text-xs font-extrabold text-teal-900 dark:text-teal-300">
                        عناصر الإجابة النموذجية:
                      </h5>
                      <ol className="space-y-1.5">
                        {ex.modelAnswerStepsAr.map((step, sIdx) => (
                          <li
                            key={sIdx}
                            className="flex items-start gap-2 text-xs leading-relaxed font-semibold text-stone-800 sm:text-sm dark:text-slate-100"
                          >
                            <span className="tabular-nums font-extrabold text-teal-700 dark:text-teal-400">
                              {sIdx + 1}.
                            </span>
                            <span>{step}</span>
                          </li>
                        ))}
                      </ol>
                      <p className="border-t border-teal-700/15 pt-2 text-xs font-bold text-amber-900 dark:border-teal-500/20 dark:text-amber-300">
                        سرّ التنقيط المنهجي: {ex.methodoSecretAr}
                      </p>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* Passe 2 — Story Méthodo plein écran (4 cartes, reprise persistée) */}
      {storyVerb && (
        <MethodoStoryViewer
          verb={storyVerb}
          cards={buildVerbStoryCards(storyVerb)}
          initialCardIndex={storyInitialIndex}
          onCardChange={handleStoryCardChange}
          onClose={() => setStoryVerbId(null)}
          onFinish={handleStoryFinish}
          fontScaleLevel={fontScaleLevel}
          onStepFontScale={onStepFontScale}
        />
      )}
    </div>
  );
}
