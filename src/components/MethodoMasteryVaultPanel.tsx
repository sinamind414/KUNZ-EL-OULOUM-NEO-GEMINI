// src/components/MethodoMasteryVaultPanel.tsx
// Interactive BAC SVT Methodology Mastery Vault:
// 1) Exercise 1 Point-Saving Crafts (5 tactics)
// 2) Document Protocols (5 doc types) + Critical Distinctions (6 pairs) + Hypothesis/Problem Secrets
// 3) BAC Experimental Techniques Atlas (9 searchable lab techniques with voice-over)
// 4) Exam-Day Strategy: Interactive Topic Chooser (5/7/8 weighted) + Study Diagnostics + 10-Day Plan

import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  FileSearch,
  FlaskConical,
  Scale,
  Search,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import {
  CRITICAL_DISTINCTIONS,
  DOCUMENT_PROTOCOLS,
  EX1_POINT_SAVING_CRAFTS,
  EXAM_DAY_GOLDEN_RULES,
  EXPERIMENTAL_TECHNIQUES,
  FINAL_TEN_DAY_PLAN,
  HYPOTHESIS_AND_PROBLEM_RULES,
  STUDY_DIAGNOSTIC_ITEMS,
  evaluateTopicChoice,
  filterExperimentalTechniques,
  getMasteryVaultStats,
  type TechniqueDomain,
  type TopicConfidenceInput,
} from '../data/methodoMasteryVault';
import { useArabicVoiceOver } from '../lib/arabicTts';
import BoutonMorchid from './BoutonMorchid';
import { ManhadjiyaVisualDocumentCard } from './ManhadjiyaVisualDocumentCard';
import { MobileStickyPicker } from './MobileStickyPicker';
import {
  getDocProtocolVisual,
  getEx1CraftVisual,
  getVaultTechniqueVisual,
} from '../lib/manhadjiyaP2Visuals';

type VaultTab = 'ex1' | 'documents' | 'techniques' | 'examday';

const INITIAL_TOPIC_1: TopicConfidenceInput = {
  ex1Mastered: 3,
  ex2Mastered: 3,
  ex3Mastered: 2,
  practicedUnitsScore: 2,
};

const INITIAL_TOPIC_2: TopicConfidenceInput = {
  ex1Mastered: 2,
  ex2Mastered: 3,
  ex3Mastered: 3,
  practicedUnitsScore: 2,
};

export function MethodoMasteryVaultPanel() {
  const stats = useMemo(() => getMasteryVaultStats(), []);
  const voice = useArabicVoiceOver();

  const [activeTab, setActiveTab] = useState<VaultTab>('ex1');

  // Tab 1: Exercise 1 Crafts
  const [selectedCraftId, setSelectedCraftId] = useState<string>(EX1_POINT_SAVING_CRAFTS[0].id);

  // Tab 2: Document Protocols & Distinctions
  const [selectedDocId, setSelectedDocId] = useState<string>(DOCUMENT_PROTOCOLS[0].id);
  const [showDistinctions, setShowDistinctions] = useState<boolean>(true);
  const [showHypothesisRules, setShowHypothesisRules] = useState<boolean>(false);

  // Tab 3: Experimental Techniques
  const [techDomain, setTechDomain] = useState<TechniqueDomain>('all');
  const [techQuery, setTechQuery] = useState<string>('');
  const [selectedTechId, setSelectedTechId] = useState<string>(EXPERIMENTAL_TECHNIQUES[0].id);

  // Tab 4: Exam-Day Topic Chooser + Diagnostics + 10-Day Plan
  const [topic1, setTopic1] = useState<TopicConfidenceInput>(INITIAL_TOPIC_1);
  const [topic2, setTopic2] = useState<TopicConfidenceInput>(INITIAL_TOPIC_2);
  const [showDiagnostics, setShowDiagnostics] = useState<boolean>(true);
  const [showTenDayPlan, setShowTenDayPlan] = useState<boolean>(false);

  // Mobile (< 1024px): the desktop card grids are hidden and each tab renders a
  // `MobileStickyPicker` right above its detail panel; selecting an item scrolls
  // the detail panel back to the top.
  const detailRef = useRef<HTMLDivElement | null>(null);
  const scrollToDetail = () => {
    const top = detailRef.current?.getBoundingClientRect().top;
    if (top === undefined) return;
    window.scrollTo({ top: window.scrollY + top, behavior: 'smooth' });
  };

  const handleSelectCraft = (id: string) => {
    setSelectedCraftId(id);
    scrollToDetail();
  };

  const handleSelectDoc = (id: string) => {
    setSelectedDocId(id);
    scrollToDetail();
  };

  const handleSelectTech = (id: string) => {
    setSelectedTechId(id);
    scrollToDetail();
  };

  const selectedCraft = useMemo(
    () =>
      EX1_POINT_SAVING_CRAFTS.find((c) => c.id === selectedCraftId) ?? EX1_POINT_SAVING_CRAFTS[0],
    [selectedCraftId],
  );

  const selectedDoc = useMemo(
    () => DOCUMENT_PROTOCOLS.find((d) => d.id === selectedDocId) ?? DOCUMENT_PROTOCOLS[0],
    [selectedDocId],
  );

  const filteredTechniques = useMemo(
    () => filterExperimentalTechniques(techDomain, techQuery),
    [techDomain, techQuery],
  );

  const selectedTech = useMemo(() => {
    const match = filteredTechniques.find((t) => t.id === selectedTechId);
    return match ?? filteredTechniques[0] ?? EXPERIMENTAL_TECHNIQUES[0];
  }, [filteredTechniques, selectedTechId]);

  const topicVerdict = useMemo(
    () => evaluateTopicChoice(topic1, topic2),
    [topic1, topic2],
  );

  return (
    <div
      data-testid="mastery-vault-panel"
      className="min-w-0 max-w-full space-y-3"
    >
      {/* Compact Header + 4-Tab Switcher */}
      <div className="flex flex-col gap-3 rounded-xl border border-stone-200 bg-stone-50/75 p-3.5 dark:border-slate-800 dark:bg-slate-800/45">
        <div className="min-w-0">
          <p className="text-xs font-extrabold text-teal-800 dark:text-teal-300">
            خزينة إتقان الإجابة النموذجية · من التمرين الأول إلى استراتيجية يوم الامتحان
          </p>
          <h3 className="mt-1 text-sm font-extrabold text-stone-950 sm:text-base dark:text-white">
            أسرار العلامة الكاملة، بروتوكول الوثائق، والتقنيات التجريبية للبكالوريا
          </h3>
          <p className="mt-0.5 text-xs leading-relaxed text-stone-600 dark:text-slate-300">
            قواعد عملية مجرّبة لجمع النقاط في البيانات والتعاريف والرسومات والنص العلمي، التمييز بين
            المفاهيم المنهجية المتشابهة، فكّ شيفرة التقنيات المخبرية التسع، وحسم اختيار الموضوع الصحيح.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="أقسام خزينة أسرار المنهجية والتقنيات"
          className="flex w-full flex-nowrap gap-1.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-4 sm:overflow-visible sm:pb-0"
        >
          {(
            [
              {
                id: 'ex1' as const,
                label: `تكتيكات ت1 (${stats.ex1Crafts})`,
                icon: Award,
              },
              {
                id: 'documents' as const,
                label: `الوثائق والفروق (${stats.docProtocols}+${stats.distinctions})`,
                icon: FileSearch,
              },
              {
                id: 'techniques' as const,
                label: `التقنيات التجريبية (${stats.techniques})`,
                icon: FlaskConical,
              },
              {
                id: 'examday' as const,
                label: 'استراتيجية يوم الباك',
                icon: Compass,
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
                data-testid={`mastery-vault-tab-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex min-h-[38px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-extrabold whitespace-nowrap transition-colors ${
                  active
                    ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                    : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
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
       * TAB 1: EXERCISE 1 POINT-SAVING CRAFTS (5 TACTICS)
       * ================================================================== */}
      {activeTab === 'ex1' && (
        <div data-testid="mastery-vault-ex1-pane" className="space-y-3">
          <div className="hidden grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid lg:grid-cols-5">
            {EX1_POINT_SAVING_CRAFTS.map((craft) => {
              const active = craft.id === selectedCraft.id;
              return (
                <button
                  key={craft.id}
                  type="button"
                  aria-pressed={active}
                  data-testid={`vault-ex1-btn-${craft.id}`}
                  onClick={() => setSelectedCraftId(craft.id)}
                  className={`cursor-pointer rounded-xl border p-2.5 text-right transition-colors ${
                    active
                      ? 'border-teal-700 bg-teal-50/90 text-stone-950 dark:border-teal-500 dark:bg-teal-950/45 dark:text-white'
                      : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <span className="tabular-nums text-[11px] font-extrabold text-teal-700 dark:text-teal-400">
                    0{craft.order}
                  </span>
                  <p className="mt-0.5 line-clamp-2 text-xs font-extrabold leading-snug">
                    {craft.titleAr}
                  </p>
                </button>
              );
            })}
          </div>

          <MobileStickyPicker
            items={EX1_POINT_SAVING_CRAFTS.map((craft) => ({
              id: craft.id,
              shortLabel: craft.titleAr,
              prefix: `0${craft.order}.`,
              searchText: `${craft.subtitleAr} ${craft.goldenRulesAr.join(' ')}`,
            }))}
            selectedId={selectedCraft.id}
            onSelect={handleSelectCraft}
            onNavigateToContent={scrollToDetail}
            ariaLabel="تكتيكات التمرين الأول"
            testIdPrefix="vault-ex1"
            searchPlaceholder="ابحث في تكتيكات التمرين الأول..."
          />

          <article
            ref={detailRef}
            className="space-y-3 rounded-xl border border-stone-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex flex-col gap-2 border-b border-stone-200 pb-3 sm:flex-row sm:items-start sm:justify-between dark:border-slate-800">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-teal-800 dark:text-teal-300">
                  التكتيك {selectedCraft.order} من {stats.ex1Crafts} · {selectedCraft.weightHintAr}
                </p>
                <h4 className="mt-0.5 text-base font-extrabold text-stone-950 dark:text-white">
                  {selectedCraft.titleAr}
                </h4>
                <p className="mt-0.5 text-xs text-stone-600 dark:text-slate-300">
                  {selectedCraft.subtitleAr}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const spoken = `${selectedCraft.titleAr}. ${selectedCraft.goldenRulesAr.join(' ')}. نصيحة إضافية: ${selectedCraft.secretTipAr}`;
                  voice.toggle(spoken, selectedCraft.id);
                }}
                aria-label={
                  voice.activeId === selectedCraft.id && voice.isPlaying
                    ? 'إيقاف القراءة الصوتية'
                    : `استمع لشرح ${selectedCraft.titleAr}`
                }
                className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs font-bold text-stone-700 hover:bg-stone-100 dark:hover:bg-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                {voice.activeId === selectedCraft.id && voice.isPlaying ? (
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

            <ManhadjiyaVisualDocumentCard
              bundle={getEx1CraftVisual(selectedCraft.id)}
              compact
              testId="vault-ex1-visual-doc"
            />

            <ol className="space-y-1.5">
              {selectedCraft.goldenRulesAr.map((rule, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2 rounded-lg border border-stone-200/80 bg-stone-50/70 px-3 py-2 text-xs leading-relaxed font-semibold text-stone-800 sm:text-sm dark:border-slate-800 dark:bg-slate-800/45 dark:text-slate-100"
                >
                  <span className="mt-0.5 tabular-nums text-xs font-extrabold text-teal-700 dark:text-teal-400">
                    {idx + 1}.
                  </span>
                  <span className="min-w-0 flex-1">{rule}</span>
                </li>
              ))}
            </ol>

            {/* Side-by-side Weak vs Full-Mark Comparison */}
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              <div className="rounded-lg border border-rose-300/60 bg-rose-50/60 p-3 dark:border-rose-500/30 dark:bg-rose-950/20">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-rose-800 dark:text-rose-300">
                  <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>صياغة سطحية تُضيع النقاط</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed font-medium text-rose-950 dark:text-rose-100">
                  {selectedCraft.weakExampleAr}
                </p>
              </div>
              <div className="rounded-lg border border-emerald-300/60 bg-emerald-50/60 p-3 dark:border-emerald-500/30 dark:bg-emerald-950/20">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-800 dark:text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>صياغة نموذجية (العلامة الكاملة)</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed font-semibold text-emerald-950 dark:text-emerald-100">
                  {selectedCraft.perfectExampleAr}
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 rounded-lg border border-amber-300/60 bg-amber-50/65 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between dark:border-amber-500/30 dark:bg-amber-950/20">
              <p className="min-w-0 flex-1 text-xs leading-relaxed font-bold text-amber-950 dark:text-amber-100">
                <strong className="text-amber-900 dark:text-amber-300">سرّ التصحيح: </strong>
                {selectedCraft.secretTipAr}
              </p>
              <BoutonMorchid
                origine={`vault-ex1-${selectedCraft.id}`}
                label="تدرّب مع كوتش سينا"
                question={`أعطني مثالاً تطبيقياً لتكتيك «${selectedCraft.titleAr}» في التمرين الأول للبكالوريا`}
              />
            </div>
          </article>
        </div>
      )}

      {/* ====================================================================
       * TAB 2: DOCUMENT PROTOCOLS (5) + CRITICAL DISTINCTIONS (6) + HYPOTHESIS/PROBLEM
       * ================================================================== */}
      {activeTab === 'documents' && (
        <div data-testid="mastery-vault-documents-pane" className="space-y-3">
          {/* 5 Document Type Selector */}
          <div className="rounded-xl border border-stone-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-extrabold text-stone-950 dark:text-white">
                بروتوكول تحليل كل نوع وثيقة في البكالوريا (5 أصناف)
              </h4>
              <span className="text-xs font-bold text-stone-500 dark:text-slate-400">
                التمرين الثاني (7 ن) والثالث (8 ن)
              </span>
            </div>

            <div className="mb-3 hidden grid-cols-2 gap-1.5 sm:grid-cols-5 lg:grid">
              {DOCUMENT_PROTOCOLS.map((doc) => {
                const active = doc.id === selectedDoc.id;
                return (
                  <button
                    key={doc.id}
                    type="button"
                    aria-pressed={active}
                    data-testid={`vault-doc-btn-${doc.id}`}
                    onClick={() => setSelectedDocId(doc.id)}
                    className={`cursor-pointer rounded-lg border px-2.5 py-2 text-right text-xs font-extrabold transition-colors ${
                      active
                        ? 'border-teal-700 bg-teal-50 text-teal-950 dark:border-teal-500 dark:bg-teal-950/50 dark:text-teal-100'
                        : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100 dark:hover:bg-slate-800 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-200'
                    }`}
                  >
                    <span className="block tabular-nums text-[10px] text-teal-700 dark:text-teal-400">
                      صنف 0{doc.order}
                    </span>
                    <span className="block truncate">{doc.shortLabelAr}</span>
                  </button>
                );
              })}
            </div>

            <MobileStickyPicker
              items={DOCUMENT_PROTOCOLS.map((doc) => ({
                id: doc.id,
                shortLabel: doc.shortLabelAr,
                prefix: `0${doc.order}.`,
                searchText: `${doc.docTypeAr} ${doc.whenUsedAr}`,
              }))}
              selectedId={selectedDoc.id}
              onSelect={handleSelectDoc}
              onNavigateToContent={scrollToDetail}
              ariaLabel="بروتوكولات الوثائق"
              testIdPrefix="vault-doc"
              searchPlaceholder="ابحث في أصناف الوثائق..."
            />

            <div
              ref={detailRef}
              className="space-y-3 border-t border-stone-200 pt-3 dark:border-slate-800"
            >
              <div>
                <h5 className="text-sm font-extrabold text-stone-950 dark:text-white">
                  {selectedDoc.docTypeAr}
                </h5>
                <p className="mt-0.5 text-xs text-stone-600 dark:text-slate-300">
                  {selectedDoc.whenUsedAr}
                </p>
              </div>

              <ManhadjiyaVisualDocumentCard
                bundle={getDocProtocolVisual(selectedDoc.id)}
                testId="vault-doc-protocol-visual"
              />

              <div className="rounded-lg border border-teal-700/25 bg-teal-50/55 p-3 dark:border-teal-500/30 dark:bg-teal-950/25">
                <p className="text-[11px] font-extrabold text-teal-800 dark:text-teal-300">
                  قالب العنوان النموذجي (شطر رئيسي + شروط مزيلة للغموض):
                </p>
                <p className="mt-1 text-xs leading-relaxed font-bold text-stone-900 sm:text-sm dark:text-white">
                  {selectedDoc.titleFormulaAr}
                </p>
              </div>

              <ol className="space-y-1.5">
                {selectedDoc.stepsAr.map((step, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2 rounded-lg bg-stone-50/80 px-3 py-2 text-xs leading-relaxed font-semibold text-stone-800 sm:text-sm dark:bg-slate-800/45 dark:text-slate-100"
                  >
                    <span className="mt-0.5 tabular-nums text-xs font-extrabold text-teal-700 dark:text-teal-400">
                      {idx + 1}.
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>

              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                <div className="rounded-lg border border-amber-300/60 bg-amber-50/65 p-3 dark:border-amber-500/30 dark:bg-amber-950/20">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-900 dark:text-amber-300">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>الخطأ القاتل الذي يُخصم عليه</span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed font-medium text-amber-950 dark:text-amber-100">
                    {selectedDoc.fatalMistakeAr}
                  </p>
                </div>

                <div className="rounded-lg border border-stone-200 bg-stone-50/75 p-3 dark:border-slate-800 dark:bg-slate-800/45">
                  <p className="text-xs font-extrabold text-stone-900 dark:text-white">
                    مقطع تطبيقي نموذجي:
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-stone-700 dark:text-slate-200">
                    {selectedDoc.modelExcerptAr}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Critical Methodological Distinctions (6 pairs) */}
          <div className="rounded-xl border border-stone-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              aria-expanded={showDistinctions}
              data-testid="vault-toggle-distinctions"
              onClick={() => setShowDistinctions((v) => !v)}
              className="flex w-full cursor-pointer items-center justify-between gap-2 px-4 py-3 text-right text-xs font-extrabold text-stone-950 hover:bg-stone-50 sm:text-sm dark:text-white dark:hover:bg-slate-800/60"
            >
              <span className="flex items-center gap-2">
                <Scale className="h-4 w-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                <span>
                  الفروق المنهجية الحاسمة ({stats.distinctions} ثنائيات يخلط بينها التلاميذ)
                </span>
              </span>
              {showDistinctions ? (
                <ChevronUp className="h-4 w-4 shrink-0 text-stone-500" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0 text-stone-500" aria-hidden="true" />
              )}
            </button>

            {showDistinctions && (
              <div className="grid grid-cols-1 gap-2.5 border-t border-stone-200 p-4 md:grid-cols-2 dark:border-slate-800">
                {CRITICAL_DISTINCTIONS.map((item) => (
                  <div
                    key={item.id}
                    className="space-y-2 rounded-lg border border-stone-200/85 bg-stone-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/45"
                  >
                    <p className="text-xs font-extrabold text-teal-800 dark:text-teal-300">
                      {item.leftTermAr} <span className="text-rose-600 dark:text-rose-400">≠</span>{' '}
                      {item.rightTermAr}
                    </p>
                    <p className="text-xs leading-relaxed font-semibold text-stone-800 dark:text-slate-100">
                      {item.coreDifferenceAr}
                    </p>
                    <div className="space-y-1 border-t border-stone-200/80 pt-2 text-[11px] leading-relaxed text-stone-600 dark:border-slate-700/70 dark:text-slate-300">
                      <p>
                        <strong className="text-stone-900 dark:text-white">{item.leftTermAr}: </strong>
                        {item.leftExampleAr}
                      </p>
                      <p>
                        <strong className="text-stone-900 dark:text-white">{item.rightTermAr}: </strong>
                        {item.rightExampleAr}
                      </p>
                    </div>
                    <p className="text-[11px] font-bold text-amber-900 dark:text-amber-300">
                      قاعدة التنقيط: {item.scoringTrapAr}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Hypothesis & Scientific Problem Rules */}
          <div className="rounded-xl border border-stone-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              aria-expanded={showHypothesisRules}
              data-testid="vault-toggle-hypothesis-rules"
              onClick={() => setShowHypothesisRules((v) => !v)}
              className="flex w-full cursor-pointer items-center justify-between gap-2 px-4 py-3 text-right text-xs font-extrabold text-stone-950 hover:bg-stone-50 sm:text-sm dark:text-white dark:hover:bg-slate-800/60"
            >
              <span>
                أسرار الفرضية، طرح المشكل العلمي، والمصادقة على الفرضيات ({stats.hypothesisRules} قواعد)
              </span>
              {showHypothesisRules ? (
                <ChevronUp className="h-4 w-4 shrink-0 text-stone-500" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0 text-stone-500" aria-hidden="true" />
              )}
            </button>

            {showHypothesisRules && (
              <div className="grid grid-cols-1 gap-2.5 border-t border-stone-200 p-4 md:grid-cols-2 dark:border-slate-800">
                {HYPOTHESIS_AND_PROBLEM_RULES.map((item) => (
                  <div
                    key={item.id}
                    className="space-y-1.5 rounded-lg border border-stone-200/85 bg-stone-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/45"
                  >
                    <p className="text-xs font-extrabold text-teal-800 dark:text-teal-300">
                      {item.titleAr}
                    </p>
                    <p className="text-xs leading-relaxed font-semibold text-stone-800 dark:text-slate-100">
                      {item.ruleAr}
                    </p>
                    <p className="text-[11px] leading-relaxed text-stone-600 dark:text-slate-300">
                      <strong className="text-stone-900 dark:text-white">مثال: </strong>
                      {item.exampleAr}
                    </p>
                    <p className="text-[11px] font-bold text-rose-700 dark:text-rose-300">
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
       * TAB 3: EXPERIMENTAL TECHNIQUES ATLAS (9 SEARCHABLE LAB TECHNIQUES)
       * ================================================================== */}
      {activeTab === 'techniques' && (
        <div data-testid="mastery-vault-techniques-pane" className="space-y-3">
          <div className="hidden flex-col gap-2 sm:flex-row sm:items-center sm:justify-between lg:flex">
            <div
              role="group"
              aria-label="تصفية التقنيات التجريبية حسب المجال"
              className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-stone-200 bg-stone-100/80 p-1 dark:border-slate-700 dark:bg-slate-800/80"
            >
              {(
                [
                  { id: 'all' as const, label: `الكل (${stats.techniques})` },
                  { id: 'immunology' as const, label: 'مناعة (4)' },
                  { id: 'separation' as const, label: 'فصل جزيئي (3)' },
                  { id: 'molecular' as const, label: 'تتبع جزيئي (1)' },
                  { id: 'neuro' as const, label: 'عصبي (1)' },
                ]
              ).map((flt) => {
                const active = techDomain === flt.id;
                return (
                  <button
                    key={flt.id}
                    type="button"
                    aria-pressed={active}
                    data-testid={`vault-tech-filter-${flt.id}`}
                    onClick={() => setTechDomain(flt.id)}
                    className={`cursor-pointer rounded-md px-2.5 py-1.5 text-xs font-extrabold whitespace-nowrap transition-colors ${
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

            <div className="relative min-w-0 sm:w-64">
              <Search
                className="pointer-events-none absolute top-1/2 right-3 h-3.5 w-3.5 -translate-y-1/2 text-stone-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={techQuery}
                onChange={(e) => setTechQuery(e.target.value)}
                aria-label="ابحث عن تقنية تجريبية"
                data-testid="vault-tech-search"
                placeholder="ابحث (مثلاً: ELISA، Patch، هجرة، طرد)..."
                className="w-full rounded-lg border border-stone-200 bg-white py-2 pr-9 pl-3 text-xs font-semibold text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:border-teal-400"
              />
            </div>
          </div>

          <MobileStickyPicker
            items={filteredTechniques.map((tech) => ({
              id: tech.id,
              shortLabel: tech.nameAr,
              prefix: `0${tech.order}.`,
              searchText: `${tech.domainLabelAr} ${tech.nameFr} ${tech.principleAr}`,
            }))}
            totalCount={EXPERIMENTAL_TECHNIQUES.length}
            selectedId={selectedTech.id}
            onSelect={handleSelectTech}
            onNavigateToContent={scrollToDetail}
            ariaLabel="التقنيات التجريبية"
            testIdPrefix="vault-tech"
            searchValue={techQuery}
            onSearchChange={setTechQuery}
            searchPlaceholder="ابحث (مثلاً: ELISA، Patch، هجرة، طرد)..."
            filters={[
              { id: 'all', label: `الكل (${stats.techniques})` },
              { id: 'immunology', label: 'مناعة (4)' },
              { id: 'separation', label: 'فصل جزيئي (3)' },
              { id: 'molecular', label: 'تتبع جزيئي (1)' },
              { id: 'neuro', label: 'عصبي (1)' },
            ]}
            activeFilter={techDomain}
            onFilterChange={(id) => setTechDomain(id as TechniqueDomain)}
          />

          {filteredTechniques.length === 0 ? (
            <div className="rounded-xl border border-stone-200 bg-stone-50 p-6 text-center dark:border-slate-800 dark:bg-slate-900">
              <p className="text-sm font-bold text-stone-700 dark:text-slate-200">
                لا توجد تقنية تجريبية مطابقة للبحث «{techQuery}».
              </p>
              <button
                type="button"
                onClick={() => {
                  setTechDomain('all');
                  setTechQuery('');
                }}
                className="mt-2 cursor-pointer text-xs font-extrabold text-teal-700 hover:underline dark:text-teal-400"
              >
                عرض جميع التقنيات التجريبية ({stats.techniques})
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
              <div
                data-testid="vault-tech-list"
                className="hidden max-h-[420px] space-y-1 overflow-y-auto rounded-xl border border-stone-200 bg-stone-50/60 p-2 lg:col-span-5 lg:block dark:border-slate-800 dark:bg-slate-900/60"
              >
                {filteredTechniques.map((tech) => {
                  const isSelected = tech.id === selectedTech.id;
                  return (
                    <button
                      key={tech.id}
                      type="button"
                      data-testid={`vault-tech-item-${tech.id}`}
                      aria-pressed={isSelected}
                      onClick={() => setSelectedTechId(tech.id)}
                      className={`flex w-full cursor-pointer items-start justify-between gap-2 rounded-lg border px-3 py-2 text-right transition-colors ${
                        isSelected
                          ? 'border-teal-700 bg-teal-50/90 text-stone-950 dark:border-teal-500 dark:bg-teal-950/50 dark:text-white'
                          : 'border-transparent bg-white text-stone-800 hover:border-stone-200 hover:bg-stone-50 dark:hover:bg-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline gap-1.5">
                          <span className="tabular-nums text-[11px] font-extrabold text-teal-700 dark:text-teal-400">
                            0{tech.order}.
                          </span>
                          <span className="truncate text-xs font-extrabold sm:text-sm">
                            {tech.nameAr}
                          </span>
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] font-medium text-stone-500 dark:text-slate-400">
                          <span>{tech.domainLabelAr}</span>
                          <span aria-hidden="true">·</span>
                          <span dir="ltr" className="truncate">
                            {tech.nameFr}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <article
                ref={detailRef}
                data-testid="vault-tech-detail"
                className="min-w-0 space-y-3 rounded-xl border border-stone-200 bg-white p-4 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-start justify-between gap-3 border-b border-stone-200 pb-3 dark:border-slate-800">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-stone-500 dark:text-slate-400">
                      <span className="tabular-nums text-teal-700 dark:text-teal-400">
                        تقنية {selectedTech.order} من {stats.techniques}
                      </span>
                      <span aria-hidden="true"> · </span>
                      <span>{selectedTech.domainLabelAr}</span>
                    </p>
                    <h4 className="mt-1 text-base font-extrabold text-stone-950 sm:text-lg dark:text-white">
                      {selectedTech.nameAr}
                    </h4>
                    <p dir="ltr" className="mt-0.5 text-right text-xs font-semibold text-stone-500 dark:text-slate-400">
                      {selectedTech.nameFr}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const spoken = `${selectedTech.nameAr}. المبدأ: ${selectedTech.principleAr}. ماذا نلاحظ على الوثيقة: ${selectedTech.visualSignAr}. ماذا تُثبت في البكالوريا: ${selectedTech.whatItProvesAr}`;
                      voice.toggle(spoken, selectedTech.id);
                    }}
                    className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs font-bold text-stone-700 hover:bg-stone-100 dark:hover:bg-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    {voice.activeId === selectedTech.id && voice.isPlaying ? (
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

                <ManhadjiyaVisualDocumentCard
                  bundle={getVaultTechniqueVisual(selectedTech.id)}
                  compact
                  testId="vault-tech-visual-doc"
                />

                <div className="space-y-2.5">
                  <div className="rounded-lg border border-stone-200/80 bg-stone-50/75 p-3 dark:border-slate-800 dark:bg-slate-800/45">
                    <p className="text-[11px] font-extrabold text-teal-800 dark:text-teal-300">
                      مبدأ التقنية:
                    </p>
                    <p className="mt-1 text-xs leading-relaxed font-semibold text-stone-800 sm:text-sm dark:text-slate-100">
                      {selectedTech.principleAr}
                    </p>
                  </div>

                  <div className="rounded-lg border border-stone-200/80 bg-stone-50/75 p-3 dark:border-slate-800 dark:bg-slate-800/45">
                    <p className="text-[11px] font-extrabold text-teal-800 dark:text-teal-300">
                      المؤشر البصري في وثيقة البكالوريا:
                    </p>
                    <p className="mt-1 text-xs leading-relaxed font-semibold text-stone-800 sm:text-sm dark:text-slate-100">
                      {selectedTech.visualSignAr}
                    </p>
                  </div>

                  <div className="rounded-lg border border-teal-700/25 bg-teal-50/55 p-3 dark:border-teal-500/30 dark:bg-teal-950/25">
                    <p className="text-[11px] font-extrabold text-teal-900 dark:text-teal-300">
                      ماذا تُثبت هذه التقنية (الاستنتاج الجاهز):
                    </p>
                    <p className="mt-1 text-xs leading-relaxed font-bold text-stone-900 sm:text-sm dark:text-white">
                      {selectedTech.whatItProvesAr}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                  <span className="font-bold text-stone-500 dark:text-slate-400">
                    الوحدات المرتبطة: {selectedTech.curriculumUnitsAr}
                  </span>
                  <BoutonMorchid
                    origine={`vault-tech-${selectedTech.id}`}
                    label="اسأل كوتش سينا عن مثال باك"
                    question={`أعطني مثالاً من البكالوريا حول كيفية استغلال وثيقة تعتمد على «${selectedTech.nameAr}»`}
                  />
                </div>
              </article>
            </div>
          )}
        </div>
      )}

      {/* ====================================================================
       * TAB 4: EXAM-DAY STRATEGY (TOPIC CHOOSER + DIAGNOSTICS + 10-DAY PLAN)
       * ================================================================== */}
      {activeTab === 'examday' && (
        <div data-testid="mastery-vault-examday-pane" className="space-y-3">
          {/* Interactive BAC Topic Chooser (Topic 1 vs Topic 2 — 5/7/8 weighted) */}
          <div className="rounded-xl border border-stone-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3">
              <p className="text-xs font-extrabold text-teal-800 dark:text-teal-300">
                حاسبة اختيار موضوع البكالوريا (4 ساعات ونصف · أولوية ت3 &gt; ت2 &gt; ت1)
              </p>
              <h4 className="mt-0.5 text-sm font-extrabold text-stone-950 sm:text-base dark:text-white">
                تدرّب على حسم الاختيار بين الموضوع الأول والموضوع الثاني في أول 15 دقيقة
              </h4>
              <p className="mt-0.5 text-xs text-stone-600 dark:text-slate-300">
                حدّد عدد الأسئلة التي تضمن حلّها في كل تمرين من الموضوعين لتطبّق قاعدة الترجيح الرسمية.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {(
                [
                  { key: 'topic1' as const, title: 'الموضوع الأول', state: topic1, setter: setTopic1, score: topicVerdict.topic1Weighted },
                  { key: 'topic2' as const, title: 'الموضوع الثاني', state: topic2, setter: setTopic2, score: topicVerdict.topic2Weighted },
                ]
              ).map((col) => {
                const isRecommended = topicVerdict.recommended === col.key;
                return (
                  <div
                    key={col.key}
                    data-testid={`topic-chooser-${col.key}`}
                    className={`space-y-2.5 rounded-xl border p-3.5 transition-colors ${
                      isRecommended
                        ? 'border-teal-700 bg-teal-50/45 dark:border-teal-500 dark:bg-teal-950/25'
                        : 'border-stone-200 bg-stone-50/60 dark:border-slate-800 dark:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-stone-200 pb-2 dark:border-slate-700/70">
                      <span className="text-sm font-extrabold text-stone-950 dark:text-white">
                        {col.title}
                      </span>
                      <span className="tabular-nums text-sm font-extrabold text-teal-800 dark:text-teal-300">
                        {col.score} / 20
                      </span>
                    </div>

                    {(
                      [
                        { field: 'ex3Mastered' as const, label: 'التمرين 3 (8 نقاط · الأولوية القصوى)', max: 4 },
                        { field: 'ex2Mastered' as const, label: 'التمرين 2 (7 نقاط · استدلال)', max: 4 },
                        { field: 'ex1Mastered' as const, label: 'التمرين 1 (5 نقاط · استرداد ونص)', max: 3 },
                        { field: 'practicedUnitsScore' as const, label: 'خبرة التمرن في وحدات الموضوع', max: 3 },
                      ]
                    ).map((row) => (
                      <div key={row.field} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-stone-700 dark:text-slate-200">
                            {row.label}
                          </span>
                          <span className="tabular-nums font-extrabold text-stone-900 dark:text-white">
                            {col.state[row.field]}/{row.max}
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          {Array.from({ length: row.max + 1 }, (_, n) => {
                            const selected = col.state[row.field] === n;
                            return (
                              <button
                                key={n}
                                type="button"
                                data-testid={`chooser-${col.key}-${row.field}-${n}`}
                                onClick={() =>
                                  col.setter((prev) => ({ ...prev, [row.field]: n }))
                                }
                                className={`h-8 flex-1 cursor-pointer rounded-md border text-xs font-extrabold tabular-nums transition-colors ${
                                  selected
                                    ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                                    : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-100 dark:hover:bg-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                                }`}
                              >
                                {n}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>

            {/* Instant Verdict Banner */}
            <div
              data-testid="topic-chooser-verdict"
              className="mt-3 rounded-xl border border-teal-700/30 bg-teal-50/70 p-3.5 dark:border-teal-500/35 dark:bg-teal-950/35"
            >
              <p className="text-sm font-extrabold text-teal-950 dark:text-teal-100">
                {topicVerdict.headlineAr}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-stone-700 dark:text-slate-200">
                {topicVerdict.rationaleAr}
              </p>
              {topicVerdict.tieBreakerAppliedAr && (
                <p className="mt-1.5 text-xs font-extrabold text-amber-900 dark:text-amber-300">
                  {topicVerdict.tieBreakerAppliedAr}
                </p>
              )}
            </div>

            {/* 4 Exam-Day Rules */}
            <div className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-2">
              {EXAM_DAY_GOLDEN_RULES.map((rule, idx) => (
                <div
                  key={rule.id}
                  className="rounded-lg border border-stone-200/80 bg-stone-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/45"
                >
                  <p className="text-xs font-extrabold text-stone-950 dark:text-white">
                    {idx + 1}. {rule.titleAr}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-stone-600 dark:text-slate-300">
                    {rule.detailAr}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Why Hardworking Students Still Get Low Marks (5 Root Causes & Fixes) */}
          <div className="rounded-xl border border-stone-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              aria-expanded={showDiagnostics}
              data-testid="vault-toggle-diagnostics"
              onClick={() => setShowDiagnostics((v) => !v)}
              className="flex w-full cursor-pointer items-center justify-between gap-2 px-4 py-3 text-right text-xs font-extrabold text-stone-950 hover:bg-stone-50 sm:text-sm dark:text-white dark:hover:bg-slate-800/60"
            >
              <span>
                لماذا تضعف النقطة رغم الاجتهاد؟ ({stats.diagnostics} تشخيصات وحلول عملية)
              </span>
              {showDiagnostics ? (
                <ChevronUp className="h-4 w-4 shrink-0 text-stone-500" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0 text-stone-500" aria-hidden="true" />
              )}
            </button>

            {showDiagnostics && (
              <div className="space-y-2 border-t border-stone-200 p-4 dark:border-slate-800">
                {STUDY_DIAGNOSTIC_ITEMS.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-lg border border-stone-200/80 bg-stone-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/45"
                  >
                    <p className="text-xs font-extrabold text-rose-800 dark:text-rose-300">
                      المشكل: «{item.symptomAr}»
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-stone-600 dark:text-slate-300">
                      <strong className="text-stone-900 dark:text-white">السبب: </strong>
                      {item.rootCauseAr}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed font-semibold text-emerald-900 dark:text-emerald-300">
                      <strong>الحل العملي: </strong>
                      {item.fixActionAr}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 10-Day Final Revision Roadmap */}
          <div className="rounded-xl border border-stone-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              aria-expanded={showTenDayPlan}
              data-testid="vault-toggle-ten-day-plan"
              onClick={() => setShowTenDayPlan((v) => !v)}
              className="flex w-full cursor-pointer items-center justify-between gap-2 px-4 py-3 text-right text-xs font-extrabold text-stone-950 hover:bg-stone-50 sm:text-sm dark:text-white dark:hover:bg-slate-800/60"
            >
              <span>خطة المراجعة النهائية الشاملة قبل البكالوريا (10 أيام)</span>
              {showTenDayPlan ? (
                <ChevronUp className="h-4 w-4 shrink-0 text-stone-500" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0 text-stone-500" aria-hidden="true" />
              )}
            </button>

            {showTenDayPlan && (
              <div className="grid grid-cols-1 gap-2 border-t border-stone-200 p-4 sm:grid-cols-2 lg:grid-cols-3 dark:border-slate-800">
                {FINAL_TEN_DAY_PLAN.map((day) => (
                  <div
                    key={day.dayLabelAr}
                    className="rounded-lg border border-stone-200/80 bg-stone-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/45"
                  >
                    <p className="text-[11px] font-extrabold text-teal-800 dark:text-teal-300">
                      {day.dayLabelAr}
                    </p>
                    <p className="mt-0.5 text-xs font-extrabold text-stone-950 dark:text-white">
                      {day.focusAr}
                    </p>
                    <p className="mt-1 text-[11px] leading-relaxed text-stone-600 dark:text-slate-300">
                      {day.actionAr}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default MethodoMasteryVaultPanel;
