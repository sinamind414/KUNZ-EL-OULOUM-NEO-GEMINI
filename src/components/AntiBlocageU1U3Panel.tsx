// src/components/AntiBlocageU1U3Panel.tsx
// Interactive UI for Pack Contenu #1 — Modules « Anti-Blocage U1–U3 » (BACSINA)
// Bloc 1: Atelier actif « كيف أستنتج؟ » (5 défis QCM pièges ONEC)
// Bloc 2: Drill express U2 « الهجرة الكهربائية (pHi مقابل pH الوسط) »
// Bloc 3: 3 Fiches flash rapides « أفكار التمارين الصعبة U1–U3 »

import { Fragment, useState, type ReactNode } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Lightbulb,
  Target,
  Zap,
} from 'lucide-react';
import {
  ELECTROPHORESIS_DRILLS,
  ELECTROPHORESIS_GOLDEN_RULES,
  HARD_EXERCISE_CARDS_U1_U3,
  HOW_TO_DEDUCE_CHALLENGES,
  HOW_TO_DEDUCE_RULE_AR,
  scoreDeduceChoice,
  scoreElectrophoresisAnswer,
  type DeduceChoice,
  type ElectrophoresisOption,
} from '../data/antiBlocageU1U3';
import { CaptainSpeech } from './CaptainCoach';

export type AntiBlocageBlockId = 'deduce' | 'electrophoresis' | 'hard_cards';

interface AntiBlocageU1U3PanelProps {
  activeBlock: AntiBlocageBlockId;
}

const SCIENTIFIC_LTR_TOKEN_RE =
  /(\d+°C|-NH3\+|-NH2|-COOH|-COO-|Glu-|Lys\+|H\+|U\*|S-S)/g;

/**
 * Isolates LTR chemical ions, formulas, and Celsius values with `<bdi dir="ltr">`
 * without changing a single character of the underlying Arabic ONEC text.
 */
function formatScientificBidi(text: string): ReactNode {
  const parts = text.split(SCIENTIFIC_LTR_TOKEN_RE);
  if (parts.length === 1) return text;
  return parts.map((part, idx) =>
    idx % 2 === 1 ? (
      <bdi key={idx} dir="ltr" className="inline-block">
        {part}
      </bdi>
    ) : (
      <Fragment key={idx}>{part}</Fragment>
    ),
  );
}

export function AntiBlocageU1U3Panel({ activeBlock }: AntiBlocageU1U3PanelProps) {
  // ---- Bloc 1 state: « كيف أستنتج؟ » ----
  const [deduceIdx, setDeduceIdx] = useState(0);
  const [deduceChosenById, setDeduceChosenById] = useState<
    Record<string, DeduceChoice['id']>
  >({});
  const [deduceSolvedIds, setDeduceSolvedIds] = useState<string[]>([]);

  const currentDeduce = HOW_TO_DEDUCE_CHALLENGES[deduceIdx];
  const chosenDeduceId = deduceChosenById[currentDeduce.id] ?? null;
  const deduceScore = chosenDeduceId
    ? scoreDeduceChoice(currentDeduce, chosenDeduceId)
    : null;

  const handleChooseDeduce = (choiceId: DeduceChoice['id']) => {
    setDeduceChosenById((prev) => ({ ...prev, [currentDeduce.id]: choiceId }));
    const result = scoreDeduceChoice(currentDeduce, choiceId);
    if (result.isCorrect) {
      setDeduceSolvedIds((prev) =>
        prev.includes(currentDeduce.id) ? prev : [...prev, currentDeduce.id],
      );
    }
  };

  // ---- Bloc 2 state: « الهجرة الكهربائية U2 » ----
  const [showGoldenRules, setShowGoldenRules] = useState(true);
  const [electroIdx, setElectroIdx] = useState(0);
  const [electroChosenById, setElectroChosenById] = useState<
    Record<string, ElectrophoresisOption['id']>
  >({});
  const [electroSolvedIds, setElectroSolvedIds] = useState<string[]>([]);

  const currentElectro = ELECTROPHORESIS_DRILLS[electroIdx];
  const chosenElectroId = electroChosenById[currentElectro.id] ?? null;
  const electroScore = chosenElectroId
    ? scoreElectrophoresisAnswer(currentElectro, chosenElectroId)
    : null;

  const handleChooseElectro = (optId: ElectrophoresisOption['id']) => {
    setElectroChosenById((prev) => ({ ...prev, [currentElectro.id]: optId }));
    const result = scoreElectrophoresisAnswer(currentElectro, optId);
    if (result.isCorrect) {
      setElectroSolvedIds((prev) =>
        prev.includes(currentElectro.id) ? prev : [...prev, currentElectro.id],
      );
    }
  };

  // ---- Bloc 3 state: « أفكار التمارين الصعبة U1–U3 » ----
  const [cardIdx, setCardIdx] = useState(0);
  const currentCard = HARD_EXERCISE_CARDS_U1_U3[cardIdx];

  return (
    <div className="mt-3.5 min-w-0 max-w-full space-y-3">
      {/* ====================================================================
       * BLOC 1 — ATELIER ACTIF « كيف أستنتج؟ » (5 DÉFIS QCM PIÈGES ONEC)
       * ================================================================== */}
      {activeBlock === 'deduce' && (
        <div
          data-testid="anti-blocage-panel-deduce"
          className="min-w-0 max-w-full space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-extrabold text-teal-800 dark:text-teal-300">
              <Target className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{currentDeduce.badgeAr}</span>
            </span>
            <div className="flex items-center gap-2 font-extrabold tabular-nums">
              <span className="text-emerald-700 dark:text-emerald-400">
                متقَن: {deduceSolvedIds.length}/{HOW_TO_DEDUCE_CHALLENGES.length}
              </span>
              <span className="text-stone-400">·</span>
              <span className="text-stone-500 dark:text-slate-400">
                تحدّي {deduceIdx + 1} / {HOW_TO_DEDUCE_CHALLENGES.length}
              </span>
            </div>
          </div>

          <p className="rounded-xl border border-amber-200/90 bg-amber-50/75 px-3 py-2 text-xs font-bold leading-relaxed text-amber-950 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-200">
            {HOW_TO_DEDUCE_RULE_AR}
          </p>

          {/* Observation box */}
          <div className="min-w-0 rounded-xl border border-stone-200 bg-stone-50/85 p-3.5 dark:border-slate-800 dark:bg-slate-950/70">
            <span className="inline-block text-[11px] font-extrabold text-teal-700 dark:text-teal-400">
              الملاحظة التجريبية
            </span>
            <p
              data-testid="deduce-observation-text"
              className="mt-1.5 break-words text-xs font-bold leading-[1.95] text-stone-900 sm:text-sm dark:text-slate-100"
            >
              {formatScientificBidi(currentDeduce.observationAr)}
            </p>
          </div>

          {/* 3 Choices */}
          <div className="space-y-2">
            <p className="text-xs font-extrabold text-stone-700 dark:text-slate-300">
              اختر الاستنتاج الوحيد الصحيح وفق سلم تنقيط ONEC:
            </p>
            {currentDeduce.choices.map((choice) => {
              const isSelected = chosenDeduceId === choice.id;
              const isSelectedCorrect = isSelected && choice.isCorrect;
              const isSelectedWrong = isSelected && !choice.isCorrect;

              return (
                <button
                  key={choice.id}
                  type="button"
                  data-testid={`deduce-choice-${choice.id}`}
                  aria-pressed={isSelected}
                  onClick={() => handleChooseDeduce(choice.id)}
                  className={`flex min-h-[48px] w-full min-w-0 cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-right text-xs font-bold leading-relaxed transition-colors ${
                    isSelectedCorrect
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-950 dark:border-emerald-400 dark:bg-emerald-950/40 dark:text-emerald-100'
                      : isSelectedWrong
                        ? 'border-rose-500 bg-rose-50 text-rose-950 dark:border-rose-400 dark:bg-rose-950/40 dark:text-rose-100'
                        : 'border-stone-200 bg-white text-stone-800 hover:border-teal-600 hover:bg-stone-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-teal-400'
                  }`}
                >
                  <span
                    className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[11px] font-black ${
                      isSelectedCorrect
                        ? 'bg-emerald-600 text-white dark:bg-emerald-400 dark:text-slate-950'
                        : isSelectedWrong
                          ? 'bg-rose-600 text-white dark:bg-rose-400 dark:text-slate-950'
                          : 'bg-stone-100 text-stone-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {choice.letterAr}
                  </span>
                  <span className="min-w-0 flex-1 break-words">
                    {formatScientificBidi(choice.textAr)}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Coach Sina Feedback */}
          {deduceScore && (
            <CaptainSpeech
              testId="deduce-coach-feedback"
              tone={deduceScore.isCorrect ? 'success' : 'trap'}
              label={
                deduceScore.isCorrect
                  ? 'كوتش سينا · علامة كاملة ONEC'
                  : `كوتش سينا · ${deduceScore.chosen.trapKindAr ?? 'فخ باريم ONEC'}`
              }
              message={deduceScore.feedbackAr}
              messageNode={formatScientificBidi(deduceScore.feedbackAr)}
              reactionKey={`deduce:${currentDeduce.id}:${deduceScore.chosen.id}`}
            />
          )}

          {/* Challenge switcher + Next button */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap gap-1.5">
              {HOW_TO_DEDUCE_CHALLENGES.map((ch, idx) => {
                const isSolved = deduceSolvedIds.includes(ch.id);
                const isCurrent = idx === deduceIdx;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    data-testid={`deduce-nav-${idx + 1}`}
                    onClick={() => setDeduceIdx(idx)}
                    className={`inline-flex min-h-[34px] min-w-[34px] cursor-pointer items-center justify-center gap-1 rounded-lg border px-2.5 text-xs font-extrabold transition-colors ${
                      isCurrent
                        ? 'border-stone-900 bg-stone-900 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                        : isSolved
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-950/35 dark:text-emerald-200'
                          : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    <span>{idx + 1}</span>
                    {isSolved && (
                      <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              data-testid="deduce-next-btn"
              onClick={() =>
                setDeduceIdx((prev) => (prev + 1) % HOW_TO_DEDUCE_CHALLENGES.length)
              }
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-extrabold text-stone-800 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              <span>التحدّي الموالي ←</span>
            </button>
          </div>
        </div>
      )}

      {/* ====================================================================
       * BLOC 2 — DRILL EXPRESS U2 : « الهجرة الكهربائية (pHi مقابل pH الوسط) »
       * ================================================================== */}
      {activeBlock === 'electrophoresis' && (
        <div
          data-testid="anti-blocage-panel-electrophoresis"
          className="min-w-0 max-w-full space-y-3"
        >
          {/* Golden Rule in 3 lines */}
          <div className="min-w-0 rounded-xl border border-teal-200/90 bg-teal-50/65 p-3 dark:border-teal-500/30 dark:bg-teal-950/25">
            <button
              type="button"
              data-testid="electro-toggle-rules"
              aria-expanded={showGoldenRules}
              onClick={() => setShowGoldenRules((v) => !v)}
              className="flex w-full cursor-pointer items-center justify-between gap-2 text-right"
            >
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-teal-900 dark:text-teal-200">
                <Zap className="h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                <span>القاعدة الذهبية في 3 أسطر (pHi مقابل pH الوسط)</span>
              </span>
              {showGoldenRules ? (
                <ChevronUp className="h-4 w-4 shrink-0 text-teal-700 dark:text-teal-300" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0 text-teal-700 dark:text-teal-300" aria-hidden="true" />
              )}
            </button>

            {showGoldenRules && (
              <ol
                data-testid="electro-golden-rules"
                className="mt-2.5 space-y-1.5 border-t border-teal-200/70 pt-2.5 dark:border-teal-500/20"
              >
                {ELECTROPHORESIS_GOLDEN_RULES.map((rule, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2 text-xs font-semibold leading-relaxed text-stone-800 dark:text-slate-200"
                  >
                    <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-teal-700 text-[11px] font-black text-white dark:bg-teal-500 dark:text-slate-950">
                      {idx + 1}
                    </span>
                    <span className="min-w-0 flex-1 break-words">
                      {formatScientificBidi(rule)}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </div>

          {/* Case header + progress */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              {currentElectro.isBacTrap && (
                <span className="inline-flex items-center gap-1 rounded-md bg-rose-100 px-2 py-0.5 text-[11px] font-extrabold text-rose-800 dark:bg-rose-950/60 dark:text-rose-200">
                  <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>فخ البكالوريا!</span>
                </span>
              )}
              <span className="font-extrabold text-stone-900 dark:text-white">
                حالة {electroIdx + 1} / {ELECTROPHORESIS_DRILLS.length}
              </span>
            </div>
            <span className="font-extrabold text-emerald-700 tabular-nums dark:text-emerald-400">
              متقَن: {electroSolvedIds.length}/{ELECTROPHORESIS_DRILLS.length}
            </span>
          </div>

          {/* Case card with pHi vs pH comparison + mini strip */}
          <div className="min-w-0 space-y-3 rounded-xl border border-stone-200 bg-stone-50/85 p-3.5 dark:border-slate-800 dark:bg-slate-950/70">
            <h3 className="break-words text-xs font-extrabold leading-relaxed text-teal-900 sm:text-sm dark:text-teal-200">
              {currentElectro.caseTitleAr}
            </h3>

            {/* pHi vs pH numeric badges */}
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-center dark:border-slate-700 dark:bg-slate-900">
                <span className="block text-[10px] font-bold text-stone-500 dark:text-slate-400">
                  {currentElectro.aminoAcidSymbol} · pHi
                </span>
                <span dir="ltr" className="text-sm font-black text-stone-900 tabular-nums dark:text-white">
                  {currentElectro.pHi.toFixed(2)}
                </span>
              </div>
              <div className="rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-center dark:border-slate-700 dark:bg-slate-900">
                <span className="block text-[10px] font-bold text-stone-500 dark:text-slate-400">
                  pH الوسط
                </span>
                <span dir="ltr" className="text-sm font-black text-teal-700 tabular-nums dark:text-teal-300">
                  {currentElectro.mediumPh}
                </span>
              </div>
            </div>

            {/* Visual Electrophoresis Strip */}
            <div
              data-testid="electro-strip"
              className="rounded-xl border border-stone-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-900"
            >
              <p className="mb-1.5 text-center text-[10px] font-extrabold text-stone-500 dark:text-slate-400">
                شريط الهجرة الكهربائية
              </p>
              <div className="grid grid-cols-3 gap-1.5 text-center">
                {(
                  [
                    {
                      pole: 'cathode_neg' as const,
                      titleAr: 'القطب السالب',
                      sign: '(-)',
                    },
                    {
                      pole: 'center_neutral' as const,
                      titleAr: 'نقطة الوضع',
                      sign: '(0)',
                    },
                    {
                      pole: 'anode_pos' as const,
                      titleAr: 'القطب الموجب',
                      sign: '(+)',
                    },
                  ] as const
                ).map((cell) => {
                  const isResolvedHere =
                    electroScore !== null && electroScore.correctPole === cell.pole;
                  const isInitialCenter =
                    electroScore === null && cell.pole === 'center_neutral';

                  return (
                    <div
                      key={cell.pole}
                      data-testid={`electro-pole-${cell.pole}`}
                      data-active={isResolvedHere ? 'true' : 'false'}
                      className={`flex min-h-[60px] flex-col items-center justify-center rounded-lg border px-1.5 py-2 transition-all ${
                        isResolvedHere
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-950 shadow-2xs dark:border-emerald-400 dark:bg-emerald-950/50 dark:text-emerald-100'
                          : 'border-dashed border-stone-300 bg-stone-50/70 text-stone-600 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-400'
                      }`}
                    >
                      <span className="text-[10px] font-extrabold leading-tight">
                        {cell.titleAr}
                      </span>
                      <span dir="ltr" className="text-[11px] font-black">
                        {cell.sign}
                      </span>
                      {(isResolvedHere || isInitialCenter) && (
                        <span
                          className={`mt-1 inline-block rounded-md px-2 py-0.5 text-[11px] font-black ${
                            isResolvedHere
                              ? 'bg-emerald-600 text-white dark:bg-emerald-400 dark:text-slate-950'
                              : 'bg-stone-800 text-white dark:bg-slate-700 dark:text-slate-100'
                          }`}
                        >
                          {currentElectro.aminoAcidSymbol}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <p
              data-testid="electro-question-text"
              className="break-words text-xs font-extrabold leading-relaxed text-stone-900 sm:text-sm dark:text-slate-100"
            >
              {currentElectro.questionAr}
            </p>
          </div>

          {/* 3 Migration Options */}
          <div className="space-y-2">
            {currentElectro.options.map((opt) => {
              const isSelected = chosenElectroId === opt.id;
              const isSelectedCorrect = isSelected && opt.isCorrect;
              const isSelectedWrong = isSelected && !opt.isCorrect;

              return (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`electro-option-${opt.id}`}
                  aria-pressed={isSelected}
                  onClick={() => handleChooseElectro(opt.id)}
                  className={`block min-h-[46px] w-full min-w-0 cursor-pointer rounded-xl border p-3 text-right text-xs font-bold leading-relaxed transition-colors ${
                    isSelectedCorrect
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-950 dark:border-emerald-400 dark:bg-emerald-950/40 dark:text-emerald-100'
                      : isSelectedWrong
                        ? 'border-rose-500 bg-rose-50 text-rose-950 dark:border-rose-400 dark:bg-rose-950/40 dark:text-rose-100'
                        : 'border-stone-200 bg-white text-stone-800 hover:border-teal-600 hover:bg-stone-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-teal-400'
                  }`}
                >
                  <span className="break-words">{opt.labelAr}</span>
                </button>
              );
            })}
          </div>

          {/* Coach Sina ONEC Explanation */}
          {electroScore && (
            <CaptainSpeech
              testId="electro-coach-feedback"
              tone={electroScore.isCorrect ? 'success' : 'trap'}
              label={
                electroScore.isCorrect
                  ? 'كوتش سينا · إجابة صحيحة (تعليل ONEC)'
                  : 'كوتش سينا · انتبه لمقارنة pH مع pHi (تعليل ONEC)'
              }
              message={electroScore.explanationAr}
              messageNode={formatScientificBidi(electroScore.explanationAr)}
              reactionKey={`electro:${currentElectro.id}:${electroScore.chosen.id}`}
            />
          )}

          {/* Case switcher + Next button */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap gap-1.5">
              {ELECTROPHORESIS_DRILLS.map((drill, idx) => {
                const isSolved = electroSolvedIds.includes(drill.id);
                const isCurrent = idx === electroIdx;
                return (
                  <button
                    key={drill.id}
                    type="button"
                    data-testid={`electro-nav-${idx + 1}`}
                    onClick={() => setElectroIdx(idx)}
                    className={`inline-flex min-h-[34px] cursor-pointer items-center justify-center gap-1 rounded-lg border px-2.5 text-xs font-extrabold transition-colors ${
                      isCurrent
                        ? 'border-stone-900 bg-stone-900 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                        : isSolved
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-950/35 dark:text-emerald-200'
                          : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    <span>
                      {idx + 1}. {drill.aminoAcidSymbol}
                    </span>
                    {drill.isBacTrap && (
                      <span className="text-[10px] text-rose-500 dark:text-rose-300">
                        فخ
                      </span>
                    )}
                    {isSolved && (
                      <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              data-testid="electro-next-btn"
              onClick={() =>
                setElectroIdx((prev) => (prev + 1) % ELECTROPHORESIS_DRILLS.length)
              }
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-extrabold text-stone-800 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              <span>الحالة الموالية ←</span>
            </button>
          </div>
        </div>
      )}

      {/* ====================================================================
       * BLOC 3 — 3 FICHES « أفكار التمارين الصعبة U1–U3 » (CARTE FLASH RAPIDE)
       * ================================================================== */}
      {activeBlock === 'hard_cards' && (
        <div
          data-testid="anti-blocage-panel-hard-cards"
          className="min-w-0 max-w-full space-y-3"
        >
          {/* 3 Unit Flash Card Tabs */}
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
            {HARD_EXERCISE_CARDS_U1_U3.map((card, idx) => {
              const active = idx === cardIdx;
              return (
                <button
                  key={card.id}
                  type="button"
                  data-testid={`hard-card-tab-${card.unit.toLowerCase()}`}
                  aria-pressed={active}
                  onClick={() => setCardIdx(idx)}
                  className={`inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-extrabold transition-colors ${
                    active
                      ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                      : 'border-stone-200 bg-stone-50 text-stone-800 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{card.tabLabelAr}</span>
                </button>
              );
            })}
          </div>

          {/* Active Flash Card */}
          <article
            data-testid={`hard-card-body-${currentCard.unit.toLowerCase()}`}
            className="min-w-0 space-y-3 rounded-2xl border border-stone-200 bg-stone-50/80 p-3.5 sm:p-4 dark:border-slate-800 dark:bg-slate-950/70"
          >
            <div className="border-b border-stone-200/80 pb-2.5 dark:border-slate-800">
              <p className="break-words text-[11px] font-extrabold text-teal-700 dark:text-teal-400">
                {currentCard.headerAr}
              </p>
              <h3 className="mt-1 flex items-start gap-2 text-sm font-extrabold leading-relaxed text-stone-950 sm:text-base dark:text-white">
                <Lightbulb
                  className="mt-1 h-4 w-4 shrink-0 text-amber-500"
                  aria-hidden="true"
                />
                <span className="min-w-0 flex-1 break-words">
                  {currentCard.titleAr}
                </span>
              </h3>
            </div>

            <ol className="space-y-2.5">
              {currentCard.keyPointsAr.map((point, idx) => (
                <li
                  key={idx}
                  className="flex min-w-0 items-start gap-2.5 rounded-xl border border-stone-200/90 bg-white p-3 text-xs font-semibold leading-[1.9] text-stone-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
                >
                  <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-xs font-black text-teal-800 dark:bg-teal-950/60 dark:text-teal-300">
                    {idx + 1}
                  </span>
                  <span className="min-w-0 flex-1 break-words">
                    {formatScientificBidi(point)}
                  </span>
                </li>
              ))}
            </ol>

            {currentCard.fatalTrapAr && (
              <div
                data-testid="hard-card-fatal-trap"
                className="flex min-w-0 items-start gap-2 rounded-xl border border-rose-300/90 bg-rose-50/90 p-3 text-xs font-bold leading-relaxed text-rose-950 dark:border-rose-500/40 dark:bg-rose-950/45 dark:text-rose-100"
              >
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <span className="block text-[11px] font-extrabold text-rose-800 dark:text-rose-300">
                    فخ قاتل في باريم ONEC
                  </span>
                  <p className="mt-0.5 break-words">{currentCard.fatalTrapAr}</p>
                </div>
              </div>
            )}
          </article>

          {/* Card footer navigation */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              data-testid="hard-card-prev-btn"
              onClick={() =>
                setCardIdx(
                  (prev) =>
                    (prev - 1 + HARD_EXERCISE_CARDS_U1_U3.length) %
                    HARD_EXERCISE_CARDS_U1_U3.length,
                )
              }
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-extrabold text-stone-800 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              <span>→ البطاقة السابقة</span>
            </button>
            <span className="text-xs font-extrabold text-stone-500 tabular-nums dark:text-slate-400">
              {cardIdx + 1} / {HARD_EXERCISE_CARDS_U1_U3.length}
            </span>
            <button
              type="button"
              data-testid="hard-card-next-btn"
              onClick={() =>
                setCardIdx((prev) => (prev + 1) % HARD_EXERCISE_CARDS_U1_U3.length)
              }
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-extrabold text-stone-800 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              <span>البطاقة الموالية ←</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
