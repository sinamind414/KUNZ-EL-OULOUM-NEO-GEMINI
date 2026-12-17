// src/components/DailyMethodoMicroDrillsCard.tsx
// P0-1: Daily Methodology Reflex Micro-Drills embedded directly in Manhadjiya -> Step 2 (تطبيق):
// 1) حلّل مقابل فسّر (Analyse vs Interpret vs Deduce)
// 2) نص علمي متدرّج: المستوى 1 (فراغات تثبيت) ← المستوى 2 (تحرير حرّ بسؤال مزدوج + فرز أفكار + شبكة المصحّح)
// 3) المصادقة على الفرضية (Hypothesis Validation)
// 4) الجزء 3 (الحصيلة التركيبية) والحساب الوراثي (−6 نكليوتيدات وتوجيه 3'→5')

import { useMemo, useState } from 'react';
import {
  BookOpen,
  Calculator,
  CheckCircle2,
  CheckSquare,
  ClipboardCheck,
  FilePenLine,
  FlaskConical,
  RotateCcw,
  Scale,
  Square,
  Target,
  Zap,
} from 'lucide-react';
import {
  ANALYSE_VS_INTERPRET_ITEMS,
  HYPOTHESIS_VALIDATION_CASES,
  PART3_AND_GENETIC_CALC_CASES,
  SCIENTIFIC_CLOZE_EXERCISES,
  SCIENTIFIC_FREE_WRITE_PROMPTS,
  evaluateFreeWriteScientificText,
  loadDailyMethodoCompleted,
  saveDailyMethodoCompleted,
  scoreAnalyseVsInterpret,
  scoreHypothesisValidation,
  scoreIdeaTriage,
  scorePart3GeneticCase,
  scoreScientificCloze,
  type IdeaTriageRole,
  type MethodoClassificationTag,
} from '../lib/bacPainPointDrills';
import { todayIsoLocal } from '../lib/methodoEngine';
import {
  buildAviCaptainReaction,
  buildClozeCaptainReaction,
  buildHypothesisCaptainReaction,
  buildPart3CaptainReaction,
  buildTriageCaptainReaction,
} from '../lib/manhadjiyaCaptainCoach';
import { CaptainSpeech } from './CaptainCoach';
import BoutonMorchid from './BoutonMorchid';
import { HighlightableExerciseText } from './HighlightableExerciseText';
import { ManhadjiyaVisualDocumentCard } from './ManhadjiyaVisualDocumentCard';
import { getDailyMicroDrillVisual } from '../lib/manhadjiyaP0Visuals';
import {
  AntiBlocageU1U3Panel,
  type AntiBlocageBlockId,
} from './AntiBlocageU1U3Panel';

type DailyDrillKind =
  | 'analyse_vs_interpret'
  | 'cloze_text'
  | 'hypothesis_check'
  | 'part3_genetic'
  | 'anti_deduce'
  | 'anti_electrophoresis'
  | 'anti_hard_cards';

type SciTextLevelMode = 'level1_cloze' | 'level2_freewrite';

const TAG_LABELS: Record<MethodoClassificationTag, { labelAr: string; subAr: string }> = {
  analyse: { labelAr: 'تحليل (قراءة المعطيات)', subAr: 'وصف التغيّرات بالأرقام دون سبب' },
  interpret: { labelAr: 'تفسير (السبب والآلية)', subAr: 'لماذا حدثت الظاهرة جزيئياً' },
  deduce: { labelAr: 'استنتاج (معلومة جديدة)', subAr: 'حقيقة علمية مستخلصة من التجربة' },
};

const TRIAGE_LABELS: Record<IdeaTriageRole, string> = {
  central: 'محورية (صلب السؤال)',
  peripheral: 'ثانوية مدعّمة',
  off_topic: 'خارج الموضوع',
};

export function DailyMethodoMicroDrillsCard() {
  const todayKey = useMemo(() => todayIsoLocal(), []);
  const [activeKind, setActiveKind] = useState<DailyDrillKind>('analyse_vs_interpret');
  const [completedKinds, setCompletedKinds] = useState<string[]>(() =>
    loadDailyMethodoCompleted(todayKey),
  );

  // Drill 1: Analyse vs Interpret state
  const [aviIdx, setAviIdx] = useState(0);
  const [aviChosen, setAviChosen] = useState<MethodoClassificationTag | null>(null);
  const currentAvi = ANALYSE_VS_INTERPRET_ITEMS[aviIdx];
  const aviScore = aviChosen ? scoreAnalyseVsInterpret(currentAvi, aviChosen) : null;

  // Drill 2: Scientific Text Level 1 (Cloze) vs Level 2 (Free-Write + Idea Triage + 3-Part Rubric)
  const [sciTextMode, setSciTextMode] = useState<SciTextLevelMode>('level1_cloze');
  const [clozeIdx, setClozeIdx] = useState(0);
  const [clozeSelections, setClozeSelections] = useState<Record<string, string>>({});
  const [clozeChecked, setClozeChecked] = useState(false);
  const currentCloze = SCIENTIFIC_CLOZE_EXERCISES[clozeIdx];
  const clozeEval = useMemo(
    () => (clozeChecked ? scoreScientificCloze(currentCloze, clozeSelections) : null),
    [clozeChecked, currentCloze, clozeSelections],
  );

  const [freeWriteIdx, setFreeWriteIdx] = useState(0);
  const [freeWriteDraft, setFreeWriteDraft] = useState('');
  const [triageSelections, setTriageSelections] = useState<Record<string, IdeaTriageRole>>({});
  const [triageChecked, setTriageChecked] = useState(false);
  const [freeWriteRubricChecked, setFreeWriteRubricChecked] = useState<Record<string, boolean>>({});
  const currentFreeWrite = SCIENTIFIC_FREE_WRITE_PROMPTS[freeWriteIdx];
  const triageEval = useMemo(
    () => (triageChecked ? scoreIdeaTriage(currentFreeWrite, triageSelections) : null),
    [triageChecked, currentFreeWrite, triageSelections],
  );
  const freeWriteEval = useMemo(
    () => evaluateFreeWriteScientificText(currentFreeWrite, freeWriteDraft),
    [currentFreeWrite, freeWriteDraft],
  );

  // Drill 3: Hypothesis Validation state
  const [hypIdx, setHypIdx] = useState(0);
  const [chosenHyp, setChosenHyp] = useState<'h1' | 'h2' | null>(null);
  const [chosenJustId, setChosenJustId] = useState<string | null>(null);
  const [hypSubmitted, setHypSubmitted] = useState(false);
  const currentHyp = HYPOTHESIS_VALIDATION_CASES[hypIdx];
  const hypEval =
    hypSubmitted && chosenHyp && chosenJustId
      ? scoreHypothesisValidation(currentHyp, chosenHyp, chosenJustId)
      : null;

  // Drill 4: Part III Synthesis Trap & Genetic -6 Nucleotides / Strand Orientation
  const [p3Idx, setP3Idx] = useState(0);
  const [p3ChosenOptionId, setP3ChosenOptionId] = useState<string | null>(null);
  const currentP3 = PART3_AND_GENETIC_CALC_CASES[p3Idx];
  const p3Eval = p3ChosenOptionId
    ? scorePart3GeneticCase(currentP3, p3ChosenOptionId)
    : null;

  const markKindDone = (kind: DailyDrillKind) => {
    setCompletedKinds((prev) => {
      if (prev.includes(kind)) return prev;
      const next = [...prev, kind];
      saveDailyMethodoCompleted(todayKey, next);
      return next;
    });
  };

  const handleChooseAvi = (tag: MethodoClassificationTag) => {
    setAviChosen(tag);
    if (scoreAnalyseVsInterpret(currentAvi, tag).isCorrect) {
      markKindDone('analyse_vs_interpret');
    }
  };

  const handleCheckCloze = () => {
    setClozeChecked(true);
    const res = scoreScientificCloze(currentCloze, clozeSelections);
    if (res.allCorrect) {
      markKindDone('cloze_text');
    }
  };

  const handleToggleFreeWriteRubric = (rubricId: string) => {
    setFreeWriteRubricChecked((prev) => {
      const next = { ...prev, [rubricId]: !prev[rubricId] };
      const allRubricDone = currentFreeWrite.officialRubric3Parts.every((r) => next[r.id]);
      if (allRubricDone && freeWriteEval.checksPassed >= 3) {
        markKindDone('cloze_text');
      }
      return next;
    });
  };

  const handleSubmitHyp = () => {
    if (!chosenHyp || !chosenJustId) return;
    setHypSubmitted(true);
    const res = scoreHypothesisValidation(currentHyp, chosenHyp, chosenJustId);
    if (res.fullScore) {
      markKindDone('hypothesis_check');
    }
  };

  const handleChooseP3Option = (optId: string) => {
    setP3ChosenOptionId(optId);
    if (scorePart3GeneticCase(currentP3, optId).isCorrect) {
      markKindDone('part3_genetic');
    }
  };

  const doneCount = completedKinds.length;

  return (
    <section
      data-testid="daily-methodo-micro-drills"
      data-night-owl-card="true"
      aria-label="الروتين اليومي للمنهجية"
      className="min-w-0 max-w-full overflow-x-clip rounded-2xl border border-stone-200 bg-white p-3.5 shadow-2xs sm:p-4 dark:border-slate-800 dark:bg-slate-900"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-stone-100 pb-3 dark:border-slate-800">
        <div className="min-w-0">
          <p className="text-[11px] font-extrabold text-teal-700 dark:text-teal-400">
            روتين المنهجية اليومي · 4 مهارات تصحيح حاسمة في الباك
          </p>
          <h2 className="mt-0.5 text-sm font-extrabold text-stone-950 sm:text-base dark:text-white">
            ثبّت أوتوماتيزم المصحّح واستقلالية التحرير قبل حل المواضيع
          </h2>
        </div>
        <span
          data-testid="daily-methodo-progress"
          className="text-xs font-extrabold text-stone-600 tabular-nums dark:text-slate-300"
        >
          مُنجز اليوم: {doneCount}/4
        </span>
      </div>

      {/* Interactive Drill Selector (4 Clean Tabs) */}
      <div className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-4">
        {(
          [
            {
              id: 'analyse_vs_interpret' as DailyDrillKind,
              label: '1. حلّل مقابل فسّر',
              icon: Scale,
            },
            {
              id: 'cloze_text' as DailyDrillKind,
              label: '2. النص العلمي (مستوى 1 و2)',
              icon: FilePenLine,
            },
            {
              id: 'hypothesis_check' as DailyDrillKind,
              label: '3. المصادقة على الفرضية',
              icon: ClipboardCheck,
            },
            {
              id: 'part3_genetic' as DailyDrillKind,
              label: '4. الجزء 3 والحساب (−6)',
              icon: Calculator,
            },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = activeKind === item.id;
          const isDone = completedKinds.includes(item.id);
          return (
            <button
              key={item.id}
              type="button"
              data-testid={`daily-drill-btn-${item.id}`}
              aria-pressed={active}
              onClick={() => setActiveKind(item.id)}
              className={`inline-flex min-h-[40px] cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-extrabold transition-colors ${
                active
                  ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                  : 'border-stone-200 bg-stone-50 text-stone-800 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </span>
              {isDone && (
                <CheckCircle2
                  className={`h-4 w-4 shrink-0 ${
                    active ? 'text-white dark:text-slate-950' : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                  aria-label="مكتمل"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Anti-Blocage U1–U3 Pack Selector Strip */}
      <div
        data-testid="anti-blocage-u1u3-strip"
        className="mt-2.5 rounded-xl border border-amber-200/80 bg-amber-50/55 p-2.5 dark:border-amber-500/25 dark:bg-amber-950/20"
      >
        <p className="mb-2 text-[11px] font-extrabold text-amber-900 dark:text-amber-300">
          حزمة فكّ الانغلاق U1–U3 · ورشات وفخاخ ONEC المركّزة
        </p>
        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
          {(
            [
              {
                id: 'anti_deduce' as DailyDrillKind,
                label: 'كيف أستنتج؟ (5 تحدّيات)',
                icon: Target,
              },
              {
                id: 'anti_electrophoresis' as DailyDrillKind,
                label: 'الهجرة الكهربائية U2 (4 حالات)',
                icon: Zap,
              },
              {
                id: 'anti_hard_cards' as DailyDrillKind,
                label: 'أفكار التمارين الصعبة U1–U3',
                icon: BookOpen,
              },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = activeKind === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`daily-drill-btn-${item.id}`}
                aria-pressed={active}
                onClick={() => setActiveKind(item.id)}
                className={`inline-flex min-h-[40px] cursor-pointer items-center justify-start gap-2 rounded-xl border px-3 py-2 text-right text-xs font-extrabold transition-colors ${
                  active
                    ? 'border-amber-600 bg-amber-600 text-white dark:border-amber-400 dark:bg-amber-500 dark:text-slate-950'
                    : 'border-amber-200/90 bg-white text-stone-800 hover:border-amber-400 hover:bg-amber-50/60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-amber-400/60'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ==================== ANTI-BLOCAGE U1–U3 MODULES ==================== */}
      {(activeKind === 'anti_deduce' ||
        activeKind === 'anti_electrophoresis' ||
        activeKind === 'anti_hard_cards') && (
        <AntiBlocageU1U3Panel
          activeBlock={
            (activeKind === 'anti_deduce'
              ? 'deduce'
              : activeKind === 'anti_electrophoresis'
                ? 'electrophoresis'
                : 'hard_cards') as AntiBlocageBlockId
          }
        />
      )}

      {/* ==================== DRILL 1: ANALYSE VS INTERPRET ==================== */}
      {activeKind === 'analyse_vs_interpret' && (
        <div data-testid="drill-panel-analyse-vs-interpret" className="mt-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2 text-xs text-stone-500 dark:text-slate-400">
            <span className="font-bold">{currentAvi.unitTagAr}</span>
            <span className="font-extrabold tabular-nums">
              بطاقة {aviIdx + 1} / {ANALYSE_VS_INTERPRET_ITEMS.length}
            </span>
          </div>

          <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-stone-500 dark:text-slate-400">
                {currentAvi.documentContextAr}
              </p>
              <span className="text-[11px] font-semibold text-teal-700 dark:text-teal-300">
                ظلّل أي كلمة مفتاحية لتصنيفها
              </span>
            </div>
            <HighlightableExerciseText
              storageId={`daily-avi:${currentAvi.id}`}
              text={`«${currentAvi.statementAr}»`}
              as="p"
              testId="daily-avi-statement"
              className="mt-2 text-sm font-extrabold leading-[2.05] text-stone-950 dark:text-white"
            />
          </div>

          <ManhadjiyaVisualDocumentCard
            bundle={getDailyMicroDrillVisual(currentAvi.id)}
            compact
            testId="daily-avi-visual-doc"
          />

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {(['analyse', 'interpret', 'deduce'] as MethodoClassificationTag[]).map((tag) => {
              const selected = aviChosen === tag;
              const isRightChoice = aviChosen !== null && currentAvi.correctTag === tag;
              const isWrongChoice = selected && currentAvi.correctTag !== tag;
              return (
                <button
                  key={tag}
                  type="button"
                  data-testid={`avi-choice-${tag}`}
                  onClick={() => handleChooseAvi(tag)}
                  className={`flex min-h-[58px] cursor-pointer flex-col justify-center rounded-xl border px-3 py-2 text-right transition-colors ${
                    isRightChoice
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-950 dark:border-emerald-400 dark:bg-emerald-950/40 dark:text-emerald-100'
                      : isWrongChoice
                        ? 'border-rose-500 bg-rose-50 text-rose-950 dark:border-rose-400 dark:bg-rose-950/40 dark:text-rose-100'
                        : 'border-stone-200 bg-white text-stone-900 hover:border-teal-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-teal-400'
                  }`}
                >
                  <span className="text-xs font-extrabold">{TAG_LABELS[tag].labelAr}</span>
                  <span className="mt-0.5 text-[11px] font-medium text-stone-500 dark:text-slate-400">
                    {TAG_LABELS[tag].subAr}
                  </span>
                </button>
              );
            })}
          </div>

          {aviScore && aviChosen && (() => {
            const reaction = buildAviCaptainReaction(currentAvi, aviChosen, aviScore.isCorrect);
            return (
              <CaptainSpeech
                testId="avi-feedback"
                tone={reaction.tone}
                label={reaction.labelAr}
                message={reaction.messageAr}
                trapCode={reaction.trapCode}
                reactionKey={`avi:${currentAvi.id}:${aviChosen}`}
                action={
                  <BoutonMorchid
                    origine={reaction.askOrigine}
                    label="اشرحها أكثر يا كوتش سينا"
                    question={reaction.askQuestionAr}
                  />
                }
              />
            );
          })()}

          <div className="flex items-center justify-end">
            <button
              type="button"
              data-testid="avi-next-btn"
              onClick={() => {
                setAviIdx((prev) => (prev + 1) % ANALYSE_VS_INTERPRET_ITEMS.length);
                setAviChosen(null);
              }}
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-extrabold text-stone-800 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              <span>المثال الموالي ←</span>
            </button>
          </div>
        </div>
      )}

      {/* ==================== DRILL 2: SCIENTIFIC TEXT (LEVEL 1 CLOZE + LEVEL 2 FREE-WRITE) ==================== */}
      {activeKind === 'cloze_text' && (
        <div data-testid="drill-panel-cloze-text" className="mt-3.5 space-y-3">
          {/* Progressive Autonomy Mode Switcher */}
          <div
            role="group"
            aria-label="مستوى استقلالية النص العلمي"
            className="grid grid-cols-1 gap-1.5 rounded-xl border border-stone-200 bg-stone-50/80 p-1 sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-950/60"
          >
            <button
              type="button"
              data-testid="scitext-level1-btn"
              aria-pressed={sciTextMode === 'level1_cloze'}
              onClick={() => setSciTextMode('level1_cloze')}
              className={`min-h-[36px] cursor-pointer rounded-lg px-3 py-1.5 text-xs font-extrabold transition-colors ${
                sciTextMode === 'level1_cloze'
                  ? 'bg-stone-900 text-white dark:bg-teal-500 dark:text-slate-950'
                  : 'text-stone-700 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              المستوى 1 · ملء الفراغات (تثبيت المصطلحات)
            </button>
            <button
              type="button"
              data-testid="scitext-level2-btn"
              aria-pressed={sciTextMode === 'level2_freewrite'}
              onClick={() => setSciTextMode('level2_freewrite')}
              className={`min-h-[36px] cursor-pointer rounded-lg px-3 py-1.5 text-xs font-extrabold transition-colors ${
                sciTextMode === 'level2_freewrite'
                  ? 'bg-teal-700 text-white dark:bg-teal-500 dark:text-slate-950'
                  : 'text-stone-700 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              المستوى 2 · تحرير حرّ (سؤال مزدوج + فرز أفكار + شبكة رسمية)
            </button>
          </div>

          {sciTextMode === 'level1_cloze' ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-extrabold text-stone-900 dark:text-white">
                  {currentCloze.titleAr}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setClozeIdx((prev) => (prev + 1) % SCIENTIFIC_CLOZE_EXERCISES.length);
                    setClozeSelections({});
                    setClozeChecked(false);
                  }}
                  className="cursor-pointer font-extrabold text-teal-700 hover:underline dark:text-teal-400"
                >
                  تبديل النص العلمي ({clozeIdx + 1}/{SCIENTIFIC_CLOZE_EXERCISES.length})
                </button>
              </div>

              <p className="text-xs font-bold text-stone-600 dark:text-slate-300">
                {currentCloze.problemAr}
              </p>

              {/* Interactive Fill-in-the-Blanks Paragraph */}
              <div className="min-w-0 max-w-full overflow-hidden break-words rounded-xl border border-stone-200 bg-stone-50/70 p-3.5 text-sm leading-loose text-stone-900 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-100">
                {currentCloze.templateAr.split(/(\{\{b\d+\}\})/g).map((part, idx) => {
                  const match = part.match(/^\{\{(b\d+)\}\}$/);
                  if (!match) return <span key={idx}>{part}</span>;
                  const blankId = match[1];
                  const blank = currentCloze.blanks.find((b) => b.id === blankId);
                  if (!blank) return null;
                  const selectedVal = clozeSelections[blankId] ?? '';
                  const status = clozeEval ? clozeEval.results[blankId] : null;
                  return (
                    <select
                      key={blankId}
                      aria-label={`اختر الكلمة المفتاحية للفراغ ${blankId}`}
                      data-testid={`cloze-select-${blankId}`}
                      value={selectedVal}
                      onChange={(e) => {
                        setClozeSelections((prev) => ({ ...prev, [blankId]: e.target.value }));
                        setClozeChecked(false);
                      }}
                      className={`mx-0.5 my-0.5 inline-block max-w-full min-w-0 truncate align-middle rounded-lg border px-2 py-1 text-xs font-extrabold transition-colors focus:outline-none ${
                        status === true
                          ? 'border-emerald-500 bg-emerald-50 text-emerald-900 dark:border-emerald-400 dark:bg-emerald-950/50 dark:text-emerald-200'
                          : status === false
                            ? 'border-rose-500 bg-rose-50 text-rose-900 dark:border-rose-400 dark:bg-rose-950/50 dark:text-rose-200'
                            : 'border-teal-600/50 bg-white text-teal-900 dark:border-teal-400/50 dark:bg-slate-900 dark:text-teal-200'
                      }`}
                    >
                      <option value="">اختر المصطلح...</option>
                      {blank.optionsAr.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  data-testid="cloze-check-btn"
                  onClick={handleCheckCloze}
                  className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>تحقق من النص العلمي</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setClozeSelections({});
                    setClozeChecked(false);
                  }}
                  className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-bold text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>إعادة</span>
                </button>
              </div>

              {clozeEval && (() => {
                const reaction = buildClozeCaptainReaction(currentCloze, clozeEval, clozeSelections);
                return (
                  <div data-testid="cloze-result-box" className="space-y-2">
                    <CaptainSpeech
                      testId="cloze-captain-speech"
                      tone={reaction.tone}
                      label={reaction.labelAr}
                      message={reaction.messageAr}
                      trapCode={reaction.trapCode}
                      reactionKey={`cloze:${currentCloze.id}:${clozeEval.correctCount}/${clozeEval.totalCount}`}
                      action={
                        <BoutonMorchid
                          origine={reaction.askOrigine}
                          label="درّبني على النص العلمي"
                          question={reaction.askQuestionAr}
                        />
                      }
                    />
                    <div className="rounded-xl border border-stone-200 bg-stone-50/80 px-3 py-2 text-xs leading-relaxed text-stone-700 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300">
                      <span className="font-extrabold text-teal-800 dark:text-teal-300">
                        خاتمة نموذجية للباك:{' '}
                      </span>
                      <span className="font-medium">{currentCloze.conclusionAr}</span>
                    </div>
                  </div>
                );
              })()}
            </div>
          ) : (
            /* LEVEL 2: FREE-WRITE SCIENTIFIC TEXT WITH DUAL SUB-QUESTIONS + IDEA TRIAGE + 3-PART RUBRIC */
            <div data-testid="scitext-level2-panel" className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-extrabold text-stone-950 dark:text-white">
                    {currentFreeWrite.titleAr}
                  </span>
                  <span className="mr-2 text-[11px] font-bold text-teal-700 dark:text-teal-400">
                    {currentFreeWrite.unitTagAr}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setFreeWriteIdx((prev) => (prev + 1) % SCIENTIFIC_FREE_WRITE_PROMPTS.length);
                    setFreeWriteDraft('');
                    setTriageSelections({});
                    setTriageChecked(false);
                    setFreeWriteRubricChecked({});
                  }}
                  className="cursor-pointer font-extrabold text-teal-700 hover:underline dark:text-teal-400"
                >
                  موضوع آخر ({freeWriteIdx + 1}/{SCIENTIFIC_FREE_WRITE_PROMPTS.length})
                </button>
              </div>

              {/* Dual-Question Prompt & Sub-Questions Breakdown */}
              <div className="space-y-2 rounded-xl border border-stone-200 bg-stone-50/75 p-3 text-xs leading-relaxed dark:border-slate-800 dark:bg-slate-950/60">
                <p className="font-semibold text-stone-700 dark:text-slate-300">
                  <strong className="text-stone-950 dark:text-white">السياق: </strong>
                  {currentFreeWrite.exerciseContextAr}
                </p>
                <p className="font-extrabold text-stone-950 dark:text-white">
                  التعليمة: «{currentFreeWrite.dualQuestionAr}»
                </p>
                <div className="grid grid-cols-1 gap-1.5 border-t border-stone-200/80 pt-2 sm:grid-cols-2 dark:border-slate-800">
                  {currentFreeWrite.subQuestionsAr.map((sq, i) => (
                    <div
                      key={i}
                      className="rounded-lg border border-teal-200/80 bg-white px-2.5 py-1.5 text-[11px] font-bold text-teal-950 dark:border-teal-500/30 dark:bg-slate-900 dark:text-teal-200"
                    >
                      {sq}
                    </div>
                  ))}
                </div>
              </div>

              {/* Step A: Idea Triage (Central vs Peripheral vs Off-topic) */}
              <div className="space-y-2 rounded-xl border border-stone-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-extrabold text-stone-900 dark:text-white">
                    1. فرز الأفكار قبل التحرير (محورية · ثانوية مدعّمة · خارج الموضوع):
                  </p>
                  <button
                    type="button"
                    data-testid="scitext-triage-check-btn"
                    onClick={() => setTriageChecked(true)}
                    className="cursor-pointer rounded-lg border border-teal-600/40 bg-teal-50 px-2.5 py-1 text-[11px] font-extrabold text-teal-900 hover:bg-teal-100 dark:border-teal-400/40 dark:bg-teal-500/15 dark:text-teal-200"
                  >
                    تحقق من الفرز
                  </button>
                </div>

                <div className="space-y-2">
                  {currentFreeWrite.ideaTriage.map((idea) => {
                    const selectedRole = triageSelections[idea.id];
                    const isRight = triageEval ? triageEval.results[idea.id] : null;
                    return (
                      <div
                        key={idea.id}
                        className="rounded-lg border border-stone-200/80 bg-stone-50/70 p-2.5 text-xs dark:border-slate-800 dark:bg-slate-950/50"
                      >
                        <p className="font-bold leading-relaxed text-stone-900 dark:text-slate-100">
                          {idea.textAr}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {(['central', 'peripheral', 'off_topic'] as IdeaTriageRole[]).map((role) => (
                            <button
                              key={role}
                              type="button"
                              data-testid={`triage-${idea.id}-${role}`}
                              aria-pressed={selectedRole === role}
                              onClick={() => {
                                setTriageSelections((prev) => ({ ...prev, [idea.id]: role }));
                                setTriageChecked(false);
                              }}
                              className={`min-h-[30px] cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
                                selectedRole === role
                                  ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                                  : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                              }`}
                            >
                              {TRIAGE_LABELS[role]}
                            </button>
                          ))}
                        </div>
                        {isRight !== null && (
                          <p
                            className={`mt-1.5 text-[11px] font-bold ${
                              isRight
                                ? 'text-emerald-700 dark:text-emerald-300'
                                : 'text-amber-800 dark:text-amber-300'
                            }`}
                          >
                            {isRight ? 'صحيح ✓' : `التصنيف الصحيح: ${TRIAGE_LABELS[idea.correctRole]}`} — {idea.rationaleAr}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
                {triageEval && (() => {
                  const reaction = buildTriageCaptainReaction(
                    currentFreeWrite.titleAr,
                    triageEval.correctCount,
                    triageEval.totalCount,
                  );
                  return (
                    <CaptainSpeech
                      testId="triage-captain-feedback"
                      tone={reaction.tone}
                      label={reaction.labelAr}
                      message={reaction.messageAr}
                      trapCode={reaction.trapCode}
                      reactionKey={`triage:${currentFreeWrite.id}:${triageEval.correctCount}/${triageEval.totalCount}`}
                      action={
                        <BoutonMorchid
                          origine={reaction.askOrigine}
                          label="اسأل كوتش سينا"
                          question={reaction.askQuestionAr}
                        />
                      }
                    />
                  );
                })()}
              </div>

              {/* Step B: Autonomous Blank-Page Writing Box */}
              <div className="space-y-1.5">
                <label
                  htmlFor="scitext-freewrite-textarea"
                  className="block text-xs font-extrabold text-stone-800 dark:text-slate-200"
                >
                  2. حرّر نصك العلمي بحرية (مقدمة + إشكالية بـ «؟» ← عرض سياقي متسلسل ← خاتمة):
                </label>
                <textarea
                  id="scitext-freewrite-textarea"
                  data-testid="scitext-freewrite-textarea"
                  data-no-swipe="true"
                  spellCheck={false}
                  rows={5}
                  value={freeWriteDraft}
                  onChange={(e) => setFreeWriteDraft(e.target.value)}
                  placeholder="ابدأ بمقدمة موجزة تنتهي بسؤال إشكالي (؟)، ثم اشرح الشقين بتسلسل زمني مندمج مع معطيات التمرين، واختم بسطرين..."
                  className="w-full rounded-xl border border-stone-300 bg-white p-3 text-xs leading-relaxed text-stone-900 focus:border-teal-600 focus:outline-none sm:text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
                <div
                  data-testid="scitext-freewrite-feedback"
                  className="rounded-xl border border-stone-200 bg-stone-50/80 px-3 py-2 text-xs font-semibold text-stone-700 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300"
                >
                  <p className="font-extrabold text-teal-800 dark:text-teal-300">
                    {freeWriteEval.feedbackAr}
                  </p>
                  <p className="mt-1 text-[11px] text-stone-500 dark:text-slate-400">
                    تنبيه الباك: {currentFreeWrite.modelStructureHintAr}
                  </p>
                </div>
              </div>

              {/* Step C: Official 3-Part Self-Grading Rubric */}
              <div className="space-y-1.5 rounded-xl border border-teal-200/80 bg-teal-50/40 p-3 dark:border-teal-500/30 dark:bg-teal-950/20">
                <p className="text-xs font-extrabold text-teal-950 dark:text-teal-200">
                  3. شبكة التحقق الذاتي الرسمية للنص العلمي (ضع علامة بعد مراجعة ورقتك):
                </p>
                <div className="space-y-1.5">
                  {currentFreeWrite.officialRubric3Parts.map((item) => {
                    const checked = Boolean(freeWriteRubricChecked[item.id]);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-testid={`scitext-rubric-${item.id}`}
                        aria-pressed={checked}
                        onClick={() => handleToggleFreeWriteRubric(item.id)}
                        className={`flex w-full cursor-pointer items-start gap-2 rounded-lg border p-2.5 text-right text-xs transition-colors ${
                          checked
                            ? 'border-emerald-500 bg-emerald-50/80 text-emerald-950 dark:border-emerald-400 dark:bg-emerald-950/35 dark:text-emerald-100'
                            : 'border-stone-200 bg-white text-stone-800 hover:border-teal-500/60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                        }`}
                      >
                        {checked ? (
                          <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                        ) : (
                          <Square className="mt-0.5 h-4 w-4 shrink-0 text-stone-400 dark:text-slate-500" aria-hidden="true" />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2 font-extrabold">
                            <span>{item.partAr}</span>
                            <span className="text-[11px] text-teal-700 tabular-nums dark:text-teal-300">
                              {item.pointsAr}
                            </span>
                          </div>
                          <p className="mt-0.5 font-medium leading-relaxed text-stone-600 dark:text-slate-300">
                            {item.criteriaAr}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== DRILL 3: HYPOTHESIS VALIDATION ==================== */}
      {activeKind === 'hypothesis_check' && (
        <div data-testid="drill-panel-hypothesis-check" className="mt-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-extrabold text-stone-900 dark:text-white">
              {currentHyp.titleAr}
            </span>
            <button
              type="button"
              onClick={() => {
                setHypIdx((prev) => (prev + 1) % HYPOTHESIS_VALIDATION_CASES.length);
                setChosenHyp(null);
                setChosenJustId(null);
                setHypSubmitted(false);
              }}
              className="cursor-pointer font-extrabold text-teal-700 hover:underline dark:text-teal-400"
            >
              حالة أخرى ({hypIdx + 1}/{HYPOTHESIS_VALIDATION_CASES.length})
            </button>
          </div>

          <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-3 text-xs leading-[2.0] text-stone-800 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-200">
            <div className="flex items-start gap-2">
              <FlaskConical className="mt-1 h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400" aria-hidden="true" />
              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="text-xs font-semibold leading-[2.0] text-stone-700 dark:text-slate-300">
                  {currentHyp.documentContextAr}
                </p>
                <HighlightableExerciseText
                  storageId={`daily-hyp:${currentHyp.id}`}
                  text={currentHyp.experimentalResultAr}
                  as="p"
                  className="font-bold"
                />
              </div>
            </div>
          </div>

          <ManhadjiyaVisualDocumentCard
            bundle={getDailyMicroDrillVisual(currentHyp.id)}
            compact
            testId="daily-hyp-visual-doc"
          />

          {/* Step A: Pick validated hypothesis */}
          <div className="space-y-1.5">
            <p className="text-xs font-extrabold text-stone-700 dark:text-slate-300">
              1. أي فرضية تصادق عليها؟
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {currentHyp.hypotheses.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  data-testid={`hyp-select-${h.id}`}
                  aria-pressed={chosenHyp === h.id}
                  onClick={() => {
                    setChosenHyp(h.id);
                    setHypSubmitted(false);
                  }}
                  className={`min-h-[44px] cursor-pointer rounded-xl border p-2.5 text-right text-xs font-extrabold transition-colors ${
                    chosenHyp === h.id
                      ? 'border-teal-700 bg-teal-50 text-teal-950 dark:border-teal-400 dark:bg-teal-950/40 dark:text-teal-100'
                      : 'border-stone-200 bg-white text-stone-800 hover:bg-stone-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                  }`}
                >
                  {h.labelAr}
                </button>
              ))}
            </div>
          </div>

          {/* Step B: Pick official justification link */}
          <div className="space-y-1.5">
            <p className="text-xs font-extrabold text-stone-700 dark:text-slate-300">
              2. اختر صياغة الاستدلال والربط المقبولة في سلم التنقيط:
            </p>
            <div className="space-y-1.5">
              {currentHyp.justificationOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`hyp-just-${opt.id}`}
                  aria-pressed={chosenJustId === opt.id}
                  onClick={() => {
                    setChosenJustId(opt.id);
                    setHypSubmitted(false);
                  }}
                  className={`block w-full cursor-pointer rounded-xl border p-2.5 text-right text-xs font-semibold leading-relaxed transition-colors ${
                    chosenJustId === opt.id
                      ? 'border-teal-700 bg-teal-50 text-teal-950 dark:border-teal-400 dark:bg-teal-950/40 dark:text-teal-100'
                      : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                  }`}
                >
                  {opt.textAr}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            data-testid="hyp-submit-btn"
            disabled={!chosenHyp || !chosenJustId}
            onClick={handleSubmitHyp}
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>صادق على الإجابة</span>
          </button>

          {hypEval && (() => {
            const reaction = buildHypothesisCaptainReaction(currentHyp, hypEval);
            return (
              <div data-testid="hyp-feedback-box" className="space-y-2">
                <CaptainSpeech
                  testId="hyp-captain-speech"
                  tone={reaction.tone}
                  label={reaction.labelAr}
                  message={reaction.messageAr}
                  trapCode={reaction.trapCode}
                  reactionKey={`hyp:${currentHyp.id}:${chosenHyp}:${chosenJustId}`}
                  action={
                    <BoutonMorchid
                      origine={reaction.askOrigine}
                      label="اشرح لي المصادقة أكثر"
                      question={reaction.askQuestionAr}
                    />
                  }
                />
                <div className="rounded-xl border border-stone-200 bg-stone-50/80 p-3 text-xs leading-relaxed text-stone-800 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-200">
                  <span className="block font-extrabold text-teal-800 dark:text-teal-300">
                    الصياغة النموذجية في سلم تنقيط الباك:
                  </span>
                  <p className="mt-1 font-medium">{currentHyp.officialModelAnswerAr}</p>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* ==================== DRILL 4: PART III SYNTHESIS TRAP & GENETIC -6 NT ==================== */}
      {activeKind === 'part3_genetic' && (
        <div data-testid="drill-panel-part3-genetic" className="mt-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-extrabold text-teal-800 dark:text-teal-300">
              {currentP3.badgeAr}
            </span>
            <span className="font-extrabold text-stone-500 tabular-nums dark:text-slate-400">
              حالة {p3Idx + 1} / {PART3_AND_GENETIC_CALC_CASES.length}
            </span>
          </div>

          <div className="space-y-2 rounded-xl border border-stone-200 bg-stone-50/75 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
            <h3 className="text-sm font-extrabold text-stone-950 dark:text-white">
              {currentP3.titleAr}
            </h3>
            <p className="text-xs font-semibold leading-relaxed text-stone-800 dark:text-slate-200">
              {currentP3.promptAr}
            </p>
            <p
              dir="auto"
              className="max-w-full overflow-x-auto break-words [overflow-wrap:anywhere] rounded-lg border border-teal-200/80 bg-white px-3 py-2 font-mono text-xs font-extrabold text-teal-950 dark:border-teal-500/30 dark:bg-slate-900 dark:text-teal-200"
            >
              {currentP3.dataBoxAr}
            </p>
          </div>

          <ManhadjiyaVisualDocumentCard
            bundle={getDailyMicroDrillVisual(currentP3.id)}
            compact
            testId="daily-p3-visual-doc"
          />

          <div className="space-y-2">
            {currentP3.options.map((opt) => {
              const selected = p3ChosenOptionId === opt.id;
              const showRight = p3ChosenOptionId !== null && opt.isCorrect;
              const showWrong = selected && !opt.isCorrect;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`p3-option-${opt.id}`}
                  aria-pressed={selected}
                  onClick={() => handleChooseP3Option(opt.id)}
                  className={`block w-full cursor-pointer rounded-xl border p-3 text-right text-xs font-bold leading-relaxed transition-colors ${
                    showRight
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-950 dark:border-emerald-400 dark:bg-emerald-950/40 dark:text-emerald-100'
                      : showWrong
                        ? 'border-rose-500 bg-rose-50 text-rose-950 dark:border-rose-400 dark:bg-rose-950/40 dark:text-rose-100'
                        : 'border-stone-200 bg-white text-stone-800 hover:border-teal-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-teal-400'
                  }`}
                >
                  {opt.textAr}
                </button>
              );
            })}
          </div>

          {p3Eval && (() => {
            const reaction = buildPart3CaptainReaction(currentP3, p3Eval);
            return (
              <CaptainSpeech
                testId="p3-feedback-box"
                tone={reaction.tone}
                label={reaction.labelAr}
                message={reaction.messageAr}
                trapCode={reaction.trapCode}
                reactionKey={`p3:${currentP3.id}:${p3ChosenOptionId}`}
                action={
                  <BoutonMorchid
                    origine={reaction.askOrigine}
                    label="اشرح لي القاعدة أكثر"
                    question={reaction.askQuestionAr}
                  />
                }
              />
            );
          })()}

          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1">
              {PART3_AND_GENETIC_CALC_CASES.map((c, idx) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setP3Idx(idx);
                    setP3ChosenOptionId(null);
                  }}
                  className={`min-h-[30px] cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-extrabold ${
                    idx === p3Idx
                      ? 'border-stone-900 bg-stone-900 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                      : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {idx + 1}
                </button>
              ))}
            </div>

            <button
              type="button"
              data-testid="p3-next-btn"
              onClick={() => {
                setP3Idx((prev) => (prev + 1) % PART3_AND_GENETIC_CALC_CASES.length);
                setP3ChosenOptionId(null);
              }}
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-extrabold text-stone-800 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              <span>الحالة الموالية ←</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
