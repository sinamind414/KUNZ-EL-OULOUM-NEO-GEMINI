// src/components/ManhadjiyaBooksTreasurePanel.tsx
// Enriched BAC SVT Methodology Studio inside Step 1 ("فهم") of ManhadjiyaView:
// 1. 14 BAC Lab Techniques & Simulation Tools Decoder (searchable + filterable)
// 2. 6 Complete Worked BAC Models (Ex 1/2/3 across Domains 1/2/3) with 1-click load into Consigne Decomposer
// 3. 3 Visual Diagram/Schema Production Guides with interactive pre-submission verification checklist

import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpLeft,
  BookOpenCheck,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  FlaskConical,
  GitBranch,
  Route,
  Search,
  ShieldAlert,
  Square,
} from 'lucide-react';
import { PROGRAM_CHAPTERS, type DomainId } from '../data/nationalProgramData';
import {
  SCHEMA_CRAFT_GUIDES,
  computeTreasureStats,
  filterLabTechniques,
  filterWorkedModels,
  type BacExerciseBadge,
  type LabTechniqueCategory,
} from '../data/booksTreasureEnrichment';
import {
  CHAPTER_MINISTRY_PROGRESSIONS,
  MINISTRY_FIVE_PILLARS,
  getAllExcludedFromBacItems,
} from '../data/ministryProgressionData';
import { ManhadjiyaVisualDocumentCard } from './ManhadjiyaVisualDocumentCard';
import { CompactPlateStrip } from './PlateLightbox';
import { getWorkedModelVisual } from '../lib/manhadjiyaP1Visuals';
import { MobileStickyPicker } from './MobileStickyPicker';
import {
  getLabTechniqueVisual,
  getSchemaCraftVisual,
} from '../lib/manhadjiyaP2Visuals';

interface ManhadjiyaBooksTreasurePanelProps {
  activeDomainId?: DomainId;
  onTryConsigneInDecomposer?: (consigneAr: string) => void;
}

type StudioTab = 'labs' | 'models' | 'schemas' | 'ministry';

const LAB_CATEGORY_OPTIONS: Array<{ id: LabTechniqueCategory; labelAr: string }> = [
  { id: 'all', labelAr: 'الكل (14)' },
  { id: 'separation', labelAr: 'فصل وتنقية' },
  { id: 'labeling', labelAr: 'كشف وتوسيم' },
  { id: 'immuno_neuro', labelAr: 'مناعة وعصبية' },
  { id: 'simulation_tests', labelAr: 'محاكاة ولونية' },
];

const DOMAIN_FILTER_OPTIONS: Array<{ id: DomainId | 'all'; labelAr: string }> = [
  { id: 'all', labelAr: 'كل المجالات' },
  { id: 'd1', labelAr: 'المجال 1' },
  { id: 'd2', labelAr: 'المجال 2' },
  { id: 'd3', labelAr: 'المجال 3' },
];

const EXERCISE_TYPE_OPTIONS: Array<{ id: BacExerciseBadge | 'all'; labelAr: string }> = [
  { id: 'all', labelAr: 'كل التمارين' },
  { id: 'ت1 (5ن)', labelAr: 'ت1 (5ن)' },
  { id: 'ت2 (7ن)', labelAr: 'ت2 (7ن)' },
  { id: 'ت3 (8ن)', labelAr: 'ت3 (8ن)' },
];

export function ManhadjiyaBooksTreasurePanel({
  activeDomainId,
  onTryConsigneInDecomposer,
}: ManhadjiyaBooksTreasurePanelProps) {
  const stats = useMemo(() => computeTreasureStats(), []);
  const excludedNotices = useMemo(() => getAllExcludedFromBacItems(), []);
  const [activeTab, setActiveTab] = useState<StudioTab>('labs');

  // Lab techniques filters
  const [labCategory, setLabCategory] = useState<LabTechniqueCategory>('all');
  const [labQuery, setLabQuery] = useState('');

  // Worked models filters + step-by-step reveal state
  const [modelDomain, setModelDomain] = useState<DomainId | 'all'>(
    activeDomainId ?? 'all',
  );
  const [modelType, setModelType] = useState<BacExerciseBadge | 'all'>('all');
  const [activeModelId, setActiveModelId] = useState<string>('');
  const [revealedStepsByModel, setRevealedStepsByModel] = useState<Record<string, number>>({});

  // Schema guide active selection + interactive checklist ticks
  const [activeSchemaId, setActiveSchemaId] = useState<string>(SCHEMA_CRAFT_GUIDES[0].id);
  const [checkedSchemaItems, setCheckedSchemaItems] = useState<Record<string, boolean>>({});

  const visibleLabs = useMemo(
    () => filterLabTechniques(labCategory, labQuery),
    [labCategory, labQuery],
  );

  const visibleModels = useMemo(
    () => filterWorkedModels(modelDomain, modelType),
    [modelDomain, modelType],
  );

  // Mobile (< 1024px): the 6 worked models are full-length documents (~1000px each),
  // so only the active one is shown and a `MobileStickyPicker` switches between them.
  // Desktop keeps the full stacked list untouched.
  const activeModel = useMemo(
    () => visibleModels.find((model) => model.id === activeModelId) ?? visibleModels[0] ?? null,
    [visibleModels, activeModelId],
  );

  const modelDetailRef = useRef<HTMLDivElement | null>(null);
  const scrollToModelDetail = () => {
    const node = modelDetailRef.current;
    if (!node) return;
    // The sticky picker (44px bar + spacing) sits on top of the viewport on mobile,
    // so subtract its height to keep the model heading visible below it.
    const pickerHeight =
      typeof window !== 'undefined' && window.innerWidth < 1024 ? 56 : 0;
    const top = node.getBoundingClientRect().top;
    window.scrollTo({
      top: Math.max(0, window.scrollY + top - pickerHeight),
      behavior: 'smooth',
    });
  };
  const selectModelFromPicker = (id: string) => {
    setActiveModelId(id);
    scrollToModelDetail();
  };

  const activeSchema = useMemo(
    () =>
      SCHEMA_CRAFT_GUIDES.find((g) => g.id === activeSchemaId) ?? SCHEMA_CRAFT_GUIDES[0],
    [activeSchemaId],
  );

  // Mobile (< 1024px): the schema selector grid is hidden and a
  // `MobileStickyPicker` selects the schema guide above its workbench.
  const schemaDetailRef = useRef<HTMLDivElement | null>(null);
  const scrollToSchemaDetail = () => {
    const top = schemaDetailRef.current?.getBoundingClientRect().top;
    if (top === undefined) return;
    window.scrollTo({ top: window.scrollY + top, behavior: 'smooth' });
  };
  const selectSchemaFromPicker = (id: string) => {
    setActiveSchemaId(id);
    scrollToSchemaDetail();
  };

  const schemaCheckedCount = activeSchema.mandatoryChecklistAr.filter(
    (_, idx) => checkedSchemaItems[`${activeSchema.id}-${idx}`],
  ).length;

  const toggleSchemaCheck = (schemaId: string, idx: number) => {
    const key = `${schemaId}-${idx}`;
    setCheckedSchemaItems((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const revealNextStep = (modelId: string, totalSteps: number) => {
    setRevealedStepsByModel((prev) => {
      const current = prev[modelId] ?? 0;
      const next = current >= totalSteps ? 0 : current + 1;
      return { ...prev, [modelId]: next };
    });
  };

  const toggleAllSteps = (modelId: string, totalSteps: number) => {
    setRevealedStepsByModel((prev) => {
      const current = prev[modelId] ?? 0;
      return { ...prev, [modelId]: current >= totalSteps ? 0 : totalSteps };
    });
  };

  return (
    <div
      data-testid="manhadjiya-books-treasure-panel"
      className="min-w-0 max-w-full space-y-3"
    >
      {/* Header + 3-Tab Studio Switcher */}
      <div className="flex flex-col gap-2.5 rounded-xl border border-stone-200 bg-stone-50/70 p-3 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-950/60">
        <div className="min-w-0">
          <h2 className="text-sm font-extrabold text-stone-950 dark:text-white">
            دليل المنهجية والتقنيات المخبرية للبكالوريا
          </h2>
          <p className="mt-0.5 text-xs text-stone-500 tabular-nums dark:text-slate-400">
            {stats.totalLabTechniques} تقنية مخبرية · {stats.totalWorkedModels} نماذج محلولة ·{' '}
            {stats.totalSchemaGuides} قواعد رسومات · تدرج المفتشية الرسمي
          </p>
        </div>

        <div
          role="tablist"
          aria-label="أقسام دليل المنهجية"
          className="grid grid-cols-2 gap-1 rounded-xl border border-stone-200 bg-stone-100 p-1 sm:grid-cols-4 dark:border-slate-800 dark:bg-slate-900"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'labs'}
            data-testid="manhadjiya-treasure-tab-labs"
            onClick={() => setActiveTab('labs')}
            className={`inline-flex min-h-[34px] cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-extrabold transition-colors ${
              activeTab === 'labs'
                ? 'bg-white text-stone-950 shadow-xs dark:bg-slate-800 dark:text-white'
                : 'text-stone-600 hover:text-stone-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <FlaskConical className="h-3.5 w-3.5 shrink-0 text-teal-600 dark:text-teal-400" aria-hidden="true" />
            <span className="tabular-nums">التقنيات (14)</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'models'}
            data-testid="manhadjiya-treasure-tab-models"
            onClick={() => setActiveTab('models')}
            className={`inline-flex min-h-[34px] cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-extrabold transition-colors ${
              activeTab === 'models'
                ? 'bg-white text-stone-950 shadow-xs dark:bg-slate-800 dark:text-white'
                : 'text-stone-600 hover:text-stone-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <BookOpenCheck className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <span className="tabular-nums">نماذج محلولة (6)</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'schemas'}
            data-testid="manhadjiya-treasure-tab-schemas"
            onClick={() => setActiveTab('schemas')}
            className={`inline-flex min-h-[34px] cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-extrabold transition-colors ${
              activeTab === 'schemas'
                ? 'bg-white text-stone-950 shadow-xs dark:bg-slate-800 dark:text-white'
                : 'text-stone-600 hover:text-stone-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <GitBranch className="h-3.5 w-3.5 shrink-0 text-teal-600 dark:text-teal-400" aria-hidden="true" />
            <span className="tabular-nums">الرسومات (3)</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'ministry'}
            data-testid="manhadjiya-treasure-tab-ministry"
            onClick={() => setActiveTab('ministry')}
            className={`inline-flex min-h-[34px] cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-extrabold transition-colors ${
              activeTab === 'ministry'
                ? 'bg-white text-stone-950 shadow-xs dark:bg-slate-800 dark:text-white'
                : 'text-stone-600 hover:text-stone-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Route className="h-3.5 w-3.5 shrink-0 text-teal-600 dark:text-teal-400" aria-hidden="true" />
            <span>التدرج والمنهاج</span>
          </button>
        </div>
      </div>

      {/* ==================== TAB 1: 14 BAC LAB TECHNIQUES DECODER ==================== */}
      {activeTab === 'labs' && (
        <div data-testid="manhadjiya-treasure-labs-view" className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative min-w-0 flex-1 sm:max-w-xs">
              <Search
                className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-stone-400 dark:text-slate-500"
                aria-hidden="true"
              />
              <input
                type="search"
                data-testid="lab-technique-search-input"
                value={labQuery}
                onChange={(e) => setLabQuery(e.target.value)}
                placeholder="ابحث عن تقنية (Patch-Clamp، ELISA، Anagène...)"
                className="w-full rounded-xl border border-stone-300 bg-white py-2 pr-9 pl-3 text-xs font-medium text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-teal-400"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {LAB_CATEGORY_OPTIONS.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  data-testid={`lab-cat-filter-${cat.id}`}
                  aria-pressed={labCategory === cat.id}
                  onClick={() => setLabCategory(cat.id)}
                  className={`min-h-[32px] cursor-pointer whitespace-nowrap rounded-lg border px-2.5 py-1 text-xs font-extrabold transition-colors ${
                    labCategory === cat.id
                      ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                      : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {cat.labelAr}
                </button>
              ))}
            </div>
          </div>

          {visibleLabs.length === 0 ? (
            <div className="rounded-xl border border-stone-200 bg-stone-50 p-6 text-center text-xs font-bold text-stone-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
              لا توجد تقنية مطابقة لبحثك «{labQuery}». جرّب مثلاً: ELISA أو Patch-Clamp أو الهجرة.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {visibleLabs.map((tech) => {
                const labVisual = getLabTechniqueVisual(tech.id);
                const labPrimaryPlate = labVisual?.plates[0];
                const labExtraPlates = labVisual?.plates.slice(1) ?? [];
                return (
                  <article
                    key={tech.id}
                    data-testid={`lab-tech-card-${tech.id}`}
                    className="flex flex-col justify-between rounded-xl border border-stone-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-950/60"
                  >
                    <div>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-[11px] font-bold text-teal-700 tabular-nums dark:text-teal-400">
                          #{tech.order} · {tech.categoryLabelAr}
                        </span>
                        <span
                          dir="ltr"
                          className="text-[11px] font-semibold text-stone-500 dark:text-slate-400"
                        >
                          {tech.nameFr}
                        </span>
                      </div>
                      <h3 className="mt-0.5 text-sm font-extrabold text-stone-950 dark:text-white">
                        {tech.nameAr}
                      </h3>

                      {labPrimaryPlate && (
                        <div className="mt-2">
                          <CompactPlateStrip
                            plate={labPrimaryPlate}
                            extraPlates={labExtraPlates}
                            labelAr="لوحة مرجعية للتقنية (اضغط للتكبير HD)"
                            compact
                            testId={`lab-tech-plate-${tech.id}`}
                          />
                        </div>
                      )}

                      <p className="mt-2 text-xs font-medium leading-relaxed text-stone-800 dark:text-slate-200">
                        {tech.principleAr}
                      </p>

                      <div className="mt-2.5 border-t border-stone-100 pt-2 dark:border-slate-800">
                        <span className="block text-[10px] font-extrabold text-stone-500 dark:text-slate-400">
                          كيف تظهر في وثيقة الباك:
                        </span>
                        <p className="mt-0.5 text-xs leading-relaxed text-stone-700 dark:text-slate-300">
                          {tech.docCueAr}
                        </p>
                      </div>
                    </div>

                    <div className="mt-2.5 rounded-lg border border-teal-200/80 bg-teal-50/60 p-2.5 dark:border-teal-500/25 dark:bg-teal-500/10">
                      <span className="block text-[10px] font-extrabold text-teal-800 dark:text-teal-300">
                        صياغة استغلال جاهزة في الورقة:
                      </span>
                      <p className="mt-0.5 text-xs font-bold leading-relaxed text-teal-950 dark:text-teal-100">
                        {tech.howToExploitPhraseAr}
                      </p>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 2: 6 WORKED BAC CASE MODELS ==================== */}
      {activeTab === 'models' && (
        <div data-testid="manhadjiya-treasure-models-view" className="space-y-3">
          {/* Domain & Exercise Type Filters */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {DOMAIN_FILTER_OPTIONS.map((dom) => (
                <button
                  key={dom.id}
                  type="button"
                  data-testid={`model-domain-filter-${dom.id}`}
                  aria-pressed={modelDomain === dom.id}
                  onClick={() => setModelDomain(dom.id)}
                  className={`min-h-[32px] cursor-pointer whitespace-nowrap rounded-lg border px-2.5 py-1 text-xs font-extrabold transition-colors ${
                    modelDomain === dom.id
                      ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                      : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {dom.labelAr}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {EXERCISE_TYPE_OPTIONS.map((exType) => (
                <button
                  key={exType.id}
                  type="button"
                  data-testid={`model-type-filter-${exType.id}`}
                  aria-pressed={modelType === exType.id}
                  onClick={() => setModelType(exType.id)}
                  className={`min-h-[32px] cursor-pointer whitespace-nowrap rounded-lg border px-2.5 py-1 text-xs font-extrabold transition-colors ${
                    modelType === exType.id
                      ? 'border-amber-600 bg-amber-600 text-white dark:border-amber-400 dark:bg-amber-400 dark:text-slate-950'
                      : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {exType.labelAr}
                </button>
              ))}
            </div>
          </div>

          {visibleModels.length === 0 ? (
            <div className="rounded-xl border border-stone-200 bg-stone-50 p-6 text-center text-xs font-bold text-stone-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
              لا يوجد نموذج مطابق لهذا الفلتر — اختر «كل المجالات» أو «كل التمارين».
            </div>
          ) : (
            <div className="space-y-3">
              {/* Mobile (< 1024px): each worked model is a ~1000px full document, so a
                  sticky picker switches between them and only the active one is rendered.
                  Desktop keeps the full stacked list. */}
              <MobileStickyPicker
                items={visibleModels.map((model, index) => ({
                  id: model.id,
                  shortLabel: model.titleAr,
                  prefix: `${index + 1}.`,
                  searchText: `${model.themeAr} ${model.contextAr} ${model.consigneAr}`,
                }))}
                selectedId={activeModel?.id ?? ''}
                onSelect={selectModelFromPicker}
                ariaLabel="النماذج المحلولة"
                testIdPrefix="worked-model"
                searchPlaceholder="ابحث في النماذج (مثلاً: الهيموغلوبين، CFTR، الجيولوجيا)..."
                filters={EXERCISE_TYPE_OPTIONS.map((exType) => ({
                  id: exType.id,
                  label: exType.labelAr,
                }))}
                activeFilter={modelType}
                onFilterChange={(id) =>
                  setModelType(id as BacExerciseBadge | 'all')
                }
                onNavigateToContent={scrollToModelDetail}
              />

              <div ref={modelDetailRef} className="space-y-3">
              {visibleModels.map((model) => {
                const revealedCount = revealedStepsByModel[model.id] ?? 0;
                const totalSteps = model.steps.length;
                const allRevealed = revealedCount >= totalSteps;
                const isActiveOnMobile = model.id === activeModel?.id;

                return (
                  <article
                    key={model.id}
                    data-testid={`worked-model-card-${model.id}`}
                    className={`rounded-xl border border-stone-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950/60 ${
                      isActiveOnMobile ? '' : 'hidden lg:block'
                    }`}
                  >
                    <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-bold text-teal-700 tabular-nums dark:text-teal-400">
                          {model.exerciseType} · {model.themeAr}
                        </p>
                        <h3 className="mt-0.5 text-sm font-extrabold text-stone-950 dark:text-white">
                          {model.titleAr}
                        </h3>
                        <p className="mt-0.5 text-[11px] font-medium text-stone-500 tabular-nums dark:text-slate-400">
                          توزيع النقاط: {model.scoringBreakdownAr}
                        </p>
                      </div>

                      {onTryConsigneInDecomposer && (
                        <button
                          type="button"
                          data-testid={`send-model-to-decomposer-${model.id}`}
                          onClick={() => onTryConsigneInDecomposer(model.consigneAr)}
                          className="inline-flex min-h-[36px] w-full shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-teal-600/40 bg-teal-50 px-3 py-1 text-xs font-extrabold text-teal-900 transition-colors hover:bg-teal-100 sm:w-auto dark:border-teal-400/40 dark:bg-teal-500/15 dark:text-teal-200 dark:hover:bg-teal-500/25"
                        >
                          <span>فكّك تعليمته في المفكّك</span>
                          <ArrowUpLeft className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>

                    {/* Situation & Document (1) Context — always before the visual */}
                    <div className="mt-2.5 rounded-lg border border-stone-200/80 bg-stone-50 p-3 dark:border-slate-800 dark:bg-slate-900">
                      <span className="block text-[10px] font-extrabold text-teal-700 dark:text-teal-300">
                        السياق العلمي والوثيقة (1):
                      </span>
                      <p className="mt-1 text-xs font-medium leading-[1.95] text-stone-800 dark:text-slate-200">
                        {model.contextAr}
                      </p>
                    </div>

                    <div className="mt-2.5">
                      <ManhadjiyaVisualDocumentCard
                        bundle={getWorkedModelVisual(model.id)}
                        compact
                        testId={`worked-model-visual-doc-${model.id}`}
                      />
                    </div>

                    {/* Official Consigne Box */}
                    <div className="mt-2.5 rounded-lg border border-stone-200/80 bg-stone-50 p-3 dark:border-slate-800 dark:bg-slate-900">
                      <span className="block text-[10px] font-extrabold text-stone-500 dark:text-slate-400">
                        نص التعليمة النموذجية:
                      </span>
                      <p className="mt-0.5 text-xs font-extrabold leading-relaxed text-stone-900 dark:text-slate-100">
                        {model.consigneAr}
                      </p>
                    </div>

                    {/* Step-by-step Reveal Controls */}
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        data-testid={`model-step-btn-${model.id}`}
                        onClick={() => revealNextStep(model.id, totalSteps)}
                        className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
                      >
                        <span className="tabular-nums">
                          {allRevealed
                            ? 'إخفاء الخطوات'
                            : `اكشف الخطوة التالية (${revealedCount}/${totalSteps})`}
                        </span>
                      </button>

                      <button
                        type="button"
                        data-testid={`model-toggle-all-btn-${model.id}`}
                        onClick={() => toggleAllSteps(model.id, totalSteps)}
                        className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-extrabold text-stone-700 transition-colors hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        <span>{allRevealed ? 'طي الحل الكامل' : 'اكشف الحل الكامل'}</span>
                        {allRevealed ? (
                          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>
                    </div>

                    {/* Revealed Solution Steps */}
                    {revealedCount > 0 && (
                      <div className="mt-3 space-y-2 border-t border-stone-200 pt-3 dark:border-slate-800">
                        {model.steps.slice(0, revealedCount).map((step, sIdx) => (
                          <div
                            key={sIdx}
                            className="rounded-lg border border-teal-200/70 bg-teal-50/40 p-3 dark:border-teal-500/20 dark:bg-teal-500/10"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-extrabold text-teal-900 dark:text-teal-200">
                                {step.phaseLabelAr}
                              </span>
                              <span className="text-[11px] font-extrabold text-amber-800 tabular-nums dark:text-amber-300">
                                {step.pointsAr}
                              </span>
                            </div>
                            <p className="mt-1 whitespace-pre-line text-xs font-medium leading-relaxed text-stone-800 dark:text-slate-200">
                              {step.contentAr}
                            </p>
                          </div>
                        ))}

                        {allRevealed && (
                          <div className="rounded-lg border border-amber-200/80 bg-amber-50/60 p-2.5 dark:border-amber-500/25 dark:bg-amber-500/10">
                            <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-amber-900 dark:text-amber-300">
                              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>فخ المصحّح في هذا الموضوع:</span>
                            </span>
                            <p className="mt-1 text-xs font-bold leading-relaxed text-amber-950 dark:text-amber-100">
                              {model.examinerTrapAr}
                            </p>
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 3: 3 VISUAL SCHEMA / DIAGRAM CRAFT GUIDES ==================== */}
      {activeTab === 'schemas' && (
        <div data-testid="manhadjiya-treasure-schemas-view" className="space-y-3">
          {/* Schema Type Selector (desktop only; mobile uses the sticky picker) */}
          <div className="hidden grid-cols-1 gap-2 sm:grid-cols-3 lg:grid">
            {SCHEMA_CRAFT_GUIDES.map((guide) => {
              const isSelected = guide.id === activeSchema.id;
              return (
                <button
                  key={guide.id}
                  type="button"
                  data-testid={`schema-guide-btn-${guide.id}`}
                  aria-pressed={isSelected}
                  onClick={() => setActiveSchemaId(guide.id)}
                  className={`cursor-pointer rounded-xl border p-3 text-right transition-colors ${
                    isSelected
                      ? 'border-teal-700 bg-teal-50/70 dark:border-teal-400 dark:bg-teal-500/15'
                      : 'border-stone-200 bg-white hover:bg-stone-50 dark:border-slate-800 dark:bg-slate-950/60 dark:hover:bg-slate-900'
                  }`}
                >
                  <span className="block text-xs font-extrabold text-stone-950 dark:text-white">
                    {guide.kindAr}
                  </span>
                  <span className="mt-1 block text-[11px] font-medium leading-snug text-stone-600 dark:text-slate-400">
                    {guide.whenRequiredAr}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Visual Reference Model for Selected Schema Type */}
          <MobileStickyPicker
            items={SCHEMA_CRAFT_GUIDES.map((guide, index) => ({
              id: guide.id,
              shortLabel: guide.kindAr,
              prefix: `${index + 1}.`,
              searchText: `${guide.whenRequiredAr} ${guide.coreRuleAr}`,
            }))}
            selectedId={activeSchema.id}
            onSelect={selectSchemaFromPicker}
            ariaLabel="الرسومات التخطيطية"
            testIdPrefix="schema-guide"
            searchPlaceholder="ابحث في أنواع الرسومات..."
            onNavigateToContent={scrollToSchemaDetail}
          />

          <div ref={schemaDetailRef} className="space-y-3">
          <ManhadjiyaVisualDocumentCard
            bundle={getSchemaCraftVisual(activeSchema.id)}
            testId={`schema-visual-doc-${activeSchema.id}`}
          />

          {/* Active Schema Craft Workbench */}
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
            {/* Left/Right Col A: Core Rule + Interactive Pre-Submission Checklist */}
            <div className="space-y-3 rounded-xl border border-stone-200 bg-white p-4 lg:col-span-7 dark:border-slate-800 dark:bg-slate-950/60">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-stone-950 dark:text-white">
                    {activeSchema.kindAr}
                  </h3>
                  <span className="text-xs font-extrabold text-teal-700 tabular-nums dark:text-teal-400">
                    التحقق: {schemaCheckedCount}/{activeSchema.mandatoryChecklistAr.length}
                  </span>
                </div>
                <p className="mt-1 text-xs font-medium leading-relaxed text-stone-700 dark:text-slate-300">
                  {activeSchema.coreRuleAr}
                </p>
              </div>

              <div className="border-t border-stone-100 pt-2.5 dark:border-slate-800">
                <span className="block text-[11px] font-extrabold text-stone-600 dark:text-slate-400">
                  قائمة التحقق الإجبارية قبل تسليم ورقة الباك (اضغط للتأشير):
                </span>
                <ul className="mt-2 space-y-1.5">
                  {activeSchema.mandatoryChecklistAr.map((item, idx) => {
                    const isChecked = Boolean(
                      checkedSchemaItems[`${activeSchema.id}-${idx}`],
                    );
                    return (
                      <li key={idx}>
                        <button
                          type="button"
                          data-testid={`schema-check-${activeSchema.id}-${idx}`}
                          aria-pressed={isChecked}
                          onClick={() => toggleSchemaCheck(activeSchema.id, idx)}
                          className={`flex w-full cursor-pointer items-start gap-2 rounded-lg border px-3 py-2 text-right text-xs font-bold transition-colors ${
                            isChecked
                              ? 'border-emerald-300 bg-emerald-50/70 text-emerald-950 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-100'
                              : 'border-stone-200 bg-stone-50/60 text-stone-800 hover:bg-stone-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                          }`}
                        >
                          {isChecked ? (
                            <CheckSquare
                              className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                              aria-hidden="true"
                            />
                          ) : (
                            <Square
                              className="mt-0.5 h-4 w-4 shrink-0 text-stone-400 dark:text-slate-500"
                              aria-hidden="true"
                            />
                          )}
                          <span className={isChecked ? 'line-through opacity-80' : ''}>
                            {item}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>

            {/* Col B: Worked Flow Example + Common Mistake */}
            <div className="flex flex-col justify-between space-y-3 rounded-xl border border-stone-200 bg-white p-4 lg:col-span-5 dark:border-slate-800 dark:bg-slate-950/60">
              <div>
                <span className="block text-[11px] font-extrabold text-teal-700 dark:text-teal-400">
                  مثال تطبيقي جاهز من المنهج:
                </span>
                <h4 className="mt-0.5 text-sm font-extrabold text-stone-950 dark:text-white">
                  {activeSchema.workedExampleTitleAr}
                </h4>

                <ol className="mt-3 space-y-2">
                  {activeSchema.workedFlowAr.map((step, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 rounded-lg border border-stone-200/80 bg-stone-50 p-2.5 text-xs font-bold leading-relaxed text-stone-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
                    >
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-teal-700 text-[11px] font-extrabold text-white tabular-nums dark:bg-teal-500 dark:text-slate-950">
                        {idx + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="rounded-lg border border-amber-200/80 bg-amber-50/60 p-3 dark:border-amber-500/25 dark:bg-amber-500/10">
                <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-amber-900 dark:text-amber-300">
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>خطأ شائع يضيّع النقاط:</span>
                </span>
                <p className="mt-1 text-xs font-bold leading-relaxed text-amber-950 dark:text-amber-100">
                  {activeSchema.commonMistakeAr}
                </p>
              </div>
            </div>
          </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 4: OFFICIAL MINISTRY PROGRESSION & INSPECTOR FILTER ==================== */}
      {activeTab === 'ministry' && (
        <div data-testid="manhadjiya-treasure-ministry-view" className="space-y-3.5">
          {/* 1. The 5 Official Pillars of Understanding & Building Any 3AS Lesson */}
          <section className="rounded-xl border border-stone-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
            <h3 className="text-sm font-extrabold text-stone-950 dark:text-white">
              منهجية الأستاذ في بناء الدرس (الركائز الخمس لتدرج التعلمات الرسمي)
            </h3>
            <p className="mt-0.5 text-xs font-medium text-stone-500 dark:text-slate-400">
              وفق توجيهات المفتشية العامة للبيداغوجيا، كل وحدة تُبنى عبر 5 مراحل متسلسلة بدل الحفظ الأعمى:
            </p>
            <div className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-2 lg:grid-cols-5">
              {MINISTRY_FIVE_PILLARS.map((pillar) => (
                <article
                  key={pillar.order}
                  className="flex flex-col justify-between rounded-xl border border-stone-200 bg-stone-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/70"
                >
                  <div>
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-teal-700 text-xs font-extrabold text-white tabular-nums dark:bg-teal-500 dark:text-slate-950">
                      {pillar.order}
                    </span>
                    <h4 className="mt-2 text-xs font-extrabold leading-snug text-stone-950 dark:text-white">
                      {pillar.titleAr}
                    </h4>
                    <p className="mt-1 text-[11px] font-medium leading-relaxed text-stone-600 dark:text-slate-400">
                      {pillar.roleInClassAr}
                    </p>
                  </div>
                  <p className="mt-2 border-t border-stone-200/80 pt-2 text-[11px] font-bold leading-snug text-teal-800 dark:border-slate-800 dark:text-teal-300">
                    كيف تستفيد منه: {pillar.howStudentUsesItAr}
                  </p>
                </article>
              ))}
            </div>
          </section>

          {/* 2. Complete Inspector "Excluded From BAC" Filter across all 11 Units */}
          <section
            data-testid="manhadjiya-excluded-bac-list"
            className="rounded-xl border border-amber-200/80 bg-amber-50/45 p-3.5 dark:border-amber-500/30 dark:bg-amber-500/10"
          >
            <div className="flex items-start gap-2">
              <ShieldAlert
                className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300"
                aria-hidden="true"
              />
              <div>
                <h3 className="text-sm font-extrabold text-amber-950 dark:text-amber-100">
                  فلتر المفتشية الذهبي: تفاصيل موجودة في الكتاب وخارج المنهاج الرسمي للباك
                </h3>
                <p className="mt-0.5 text-xs font-medium text-amber-900/85 dark:text-amber-200/85">
                  قاعدة المفتشية: «يُمتحن التلميذ في الموارد المستهدفة المشتركة فقط، ولا يُمتحن في تفاصيل الكتاب الزائدة عن المنهاج».
                </p>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-2">
              {excludedNotices.map((notice) => (
                <div
                  key={notice.chapterId}
                  className="rounded-lg border border-amber-200/80 bg-white/90 p-2.5 dark:border-amber-500/20 dark:bg-slate-950/70"
                >
                  <span className="block text-[11px] font-extrabold text-amber-900 dark:text-amber-300">
                    {notice.chapterShortAr}
                  </span>
                  <ul className="mt-1 space-y-1">
                    {notice.itemsAr.map((item, i) => (
                      <li
                        key={i}
                        className="text-xs font-bold leading-relaxed text-stone-800 dark:text-slate-200"
                      >
                        ✕ {item}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>

          {/* 3. Unit Final Competency Tasks -> 1-Click Decomposer */}
          <section className="rounded-xl border border-stone-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
            <h3 className="text-sm font-extrabold text-stone-950 dark:text-white">
              خريطة تقييم الكفاءة الشامل للوحدات (أرسلها مباشرة إلى مفكّك التعليمات)
            </h3>
            <div className="mt-2.5 grid grid-cols-1 gap-2 md:grid-cols-2">
              {CHAPTER_MINISTRY_PROGRESSIONS.map((prog) => {
                const ch = PROGRAM_CHAPTERS.find((c) => c.id === prog.chapterId);
                return (
                  <div
                    key={prog.chapterId}
                    className="flex flex-col justify-between gap-2 rounded-lg border border-stone-200 bg-stone-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/70"
                  >
                    <div>
                      <span className="block text-[11px] font-bold text-teal-700 tabular-nums dark:text-teal-400">
                        {ch?.code ?? prog.chapterId} · {ch?.shortAr ?? ''} · {prog.officialHours} سا
                      </span>
                      <p className="mt-1 text-xs font-bold leading-relaxed text-stone-900 dark:text-slate-100">
                        {prog.finalCompetencyTaskAr}
                      </p>
                    </div>
                    {onTryConsigneInDecomposer && (
                      <button
                        type="button"
                        data-testid={`ministry-competency-decomposer-${prog.chapterId}`}
                        onClick={() =>
                          onTryConsigneInDecomposer(prog.finalCompetencyTaskAr)
                        }
                        className="inline-flex min-h-[32px] w-fit cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-teal-600/40 bg-teal-50 px-2.5 py-1 text-xs font-extrabold text-teal-900 transition-colors hover:bg-teal-100 dark:border-teal-400/40 dark:bg-teal-500/15 dark:text-teal-200 dark:hover:bg-teal-500/25"
                      >
                        <span>فكّكها في المفكّك</span>
                        <ArrowUpLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
