// src/components/SpacedRecallArena.tsx
// 64-Exercise 4-Stage Spaced Recall Arena (16 core BAC concepts × 4 stages)
// + Cellular Respiration Fact-Checker & Grave-Error Detector rubric.

import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Brain,
  CheckCircle2,
  Eye,
  Flame,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  CAHIER_RAPPEL_PROMPTS,
  RECALL_CONCEPTS_META,
  RECALL_STAGE_LABELS_AR,
  evaluateRecallAnswer,
  evaluateRespirationAnswer,
  getRecallPromptKey,
  loadCahierPracticeProgress,
  saveCahierPracticeProgress,
} from '../lib/cahierCorpus';
import {
  DOMAIN_MAP,
  filterRecallConceptsByPhase,
  type ProgramPhaseScope,
} from '../lib/programPhases';
import BoutonMorchid from './BoutonMorchid';
import { playRevisionAlertSound } from '../lib/revisionAlertSound';

interface SpacedRecallArenaProps {
  defaultSubMode?: 'recall' | 'respiration';
  phaseScope?: ProgramPhaseScope;
}

const SAMPLE_RESPIRATION_GOOD =
  'يبدأ التنفس الخلوي بمرحلة الغليكوليز في الهيولى (2 ATP)، تليها دورة كريبس في المصفوفة الميتوكوندرية (2 ATP)، ثم سلسلة التنفس على الغشاء الداخلي للميتوكوندريا (34 ATP) ليكون الحصيلة الإجمالية إجمالي 38 ATP بفضل تكامل الهيولي والميتوكوندري.';

const SAMPLE_RESPIRATION_TRAP =
  'يحدث الغليكوليز داخل الميتوكوندري وتتم دورة كريبس في الهيولى لتنتج الخلية 36 ATP في نهاية التنفس.';

export function SpacedRecallArena({
  defaultSubMode = 'recall',
  phaseScope,
}: SpacedRecallArenaProps) {
  const showRespirationTab = !phaseScope || phaseScope.domainId === 'd2';

  const scopedRecall = useMemo(() => {
    if (!phaseScope) {
      return { concepts: RECALL_CONCEPTS_META, usedDomainFallback: false };
    }
    return filterRecallConceptsByPhase(
      RECALL_CONCEPTS_META,
      phaseScope.domainId,
      phaseScope.chapterId,
    );
  }, [phaseScope]);

  const visibleConcepts = scopedRecall.concepts;
  const scopedPromptTotal = visibleConcepts.length * 4;

  const [subMode, setSubMode] = useState<'recall' | 'respiration'>(
    showRespirationTab ? defaultSubMode : 'recall',
  );
  const [conceptId, setConceptId] = useState<string>(
    visibleConcepts[0]?.conceptId ?? RECALL_CONCEPTS_META[0].conceptId,
  );
  const [stage, setStage] = useState<number>(0);
  const [draft, setDraft] = useState('');
  const [checked, setChecked] = useState(false);
  const [revealedKeys, setRevealedKeys] = useState(false);
  const [completedKeys, setCompletedKeys] = useState<string[]>(
    () => loadCahierPracticeProgress().completedRecallKeys,
  );

  useEffect(() => {
    if (!showRespirationTab && subMode === 'respiration') {
      setSubMode('recall');
    }
  }, [showRespirationTab, subMode]);

  useEffect(() => {
    if (
      visibleConcepts.length > 0 &&
      !visibleConcepts.some((c) => c.conceptId === conceptId)
    ) {
      setConceptId(visibleConcepts[0].conceptId);
      setStage(0);
      setDraft('');
      setChecked(false);
      setRevealedKeys(false);
    }
  }, [visibleConcepts, conceptId]);

  // Cellular Respiration Grave-Error Detector state
  const [respDraft, setRespDraft] = useState('');
  const [respChecked, setRespChecked] = useState(false);

  const conceptPrompts = useMemo(
    () =>
      CAHIER_RAPPEL_PROMPTS.filter((p) => p.conceptId === conceptId).sort(
        (a, b) => a.stage - b.stage,
      ),
    [conceptId],
  );

  const activePrompt = conceptPrompts[stage] ?? conceptPrompts[0];
  const activeKey = activePrompt
    ? getRecallPromptKey(activePrompt.conceptId, activePrompt.stage)
    : '';
  const activeConceptMeta =
    visibleConcepts.find((c) => c.conceptId === conceptId) ??
    visibleConcepts[0] ??
    RECALL_CONCEPTS_META[0];

  const evaluation = useMemo(() => {
    if (!activePrompt) return null;
    return evaluateRecallAnswer(
      draft,
      activePrompt.acceptedEvidence,
      activePrompt.minEvidence,
    );
  }, [activePrompt, draft]);

  const respEvaluation = useMemo(
    () => evaluateRespirationAnswer(respDraft),
    [respDraft],
  );

  const markRecallCompleted = (key: string) => {
    setCompletedKeys((prev) => {
      if (prev.includes(key)) return prev;
      const next = [...prev, key];
      const existing = loadCahierPracticeProgress();
      saveCahierPracticeProgress({
        ...existing,
        completedRecallKeys: next,
      });
      return next;
    });
  };

  const handleCheckRecall = () => {
    setChecked(true);
    setRevealedKeys(true);
    if (evaluation?.passed && activeKey) {
      markRecallCompleted(activeKey);
      if (stage >= 2) {
        playRevisionAlertSound({ context: 'spaced_recall' });
      }
    }
  };

  const handleSwitchConcept = (nextConceptId: string) => {
    setConceptId(nextConceptId);
    setStage(0);
    setDraft('');
    setChecked(false);
    setRevealedKeys(false);
  };

  const handleSwitchStage = (nextStage: number) => {
    setStage(nextStage);
    setDraft('');
    setChecked(false);
    setRevealedKeys(false);
  };

  return (
    <section
      aria-label="تمارين الاسترجاع المتباعد وكاشف أخطاء التنفس"
      data-testid="spaced-recall-arena"
      className="w-full space-y-3"
    >
      {/* Sub-mode Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-stone-200 bg-white p-3 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div
          role="tablist"
          aria-label="أنماط الاسترجاع النشط"
          className="inline-flex max-w-full flex-wrap rounded-xl border border-stone-200 bg-stone-100 p-1 dark:border-slate-700 dark:bg-slate-800"
        >
          <button
            type="button"
            role="tab"
            data-testid="recall-subtab-64"
            aria-selected={subMode === 'recall'}
            onClick={() => setSubMode('recall')}
            className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-extrabold transition-colors ${
              subMode === 'recall'
                ? 'bg-white text-stone-950 shadow-2xs dark:bg-slate-950 dark:text-white'
                : 'text-stone-600 hover:text-stone-950 dark:hover:text-white dark:text-slate-300'
            }`}
          >
            <Brain className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            <span>الاسترجاع المتباعد ({scopedPromptTotal} تمرين)</span>
          </button>

          {showRespirationTab && (
            <button
              type="button"
              role="tab"
              data-testid="recall-subtab-respiration"
              aria-selected={subMode === 'respiration'}
              onClick={() => setSubMode('respiration')}
              className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-extrabold transition-colors ${
                subMode === 'respiration'
                  ? 'bg-white text-stone-950 shadow-2xs dark:bg-slate-950 dark:text-white'
                  : 'text-stone-600 hover:text-stone-950 dark:hover:text-white dark:text-slate-300'
              }`}
            >
              <Flame className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              <span>تمرين التنفس (كاشف الأخطاء الجسيمة)</span>
            </button>
          )}
        </div>

        <span className="text-xs font-extrabold text-stone-500 tabular-nums dark:text-slate-400">
          المنجَز:{' '}
          <strong className="text-teal-700 dark:text-teal-400">
            {
              completedKeys.filter((k) =>
                visibleConcepts.some((c) => k.startsWith(`${c.conceptId}::`)),
              ).length
            }
          </strong>{' '}
          / {scopedPromptTotal}
        </span>
      </div>

      {/* SUB-MODE A: SPACED RECALL PROMPTS (SCOPED TO ACTIVE DOMAIN/UNIT) */}
      {subMode === 'recall' && activePrompt && (
        <div
          data-night-owl-card="true"
          className="space-y-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-xs sm:p-5 dark:border-slate-800 dark:bg-slate-900"
        >
          {/* Concept Picker */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <label
                htmlFor="recall-concept-select"
                className="mb-1 block text-xs font-extrabold text-stone-500 dark:text-slate-400"
              >
                {phaseScope
                  ? `اختر المفهوم العلمي (${visibleConcepts.length} مفاهيم ضمن ${DOMAIN_MAP[phaseScope.domainId].codeAr}${scopedRecall.usedDomainFallback ? ' — تم عرض مفاهيم نفس المجال' : ''}):`
                  : `اختر المفهوم العلمي (${visibleConcepts.length} مفهوماً محورياً للبكالوريا):`}
              </label>
              <select
                id="recall-concept-select"
                data-testid="recall-concept-select"
                value={conceptId}
                onChange={(e) => handleSwitchConcept(e.target.value)}
                className="min-h-[40px] w-full cursor-pointer rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-xs font-extrabold text-stone-900 focus:border-teal-600 focus:outline-none sm:text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {visibleConcepts.map((c) => {
                  const doneInConcept = [0, 1, 2, 3].filter((st) =>
                    completedKeys.includes(getRecallPromptKey(c.conceptId, st)),
                  ).length;
                  return (
                    <option key={c.conceptId} value={c.conceptId}>
                      و{c.unitId} · {c.titleAr} ({doneInConcept}/4)
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

          {/* 4-Stage Progressive Stepper */}
          <div
            role="tablist"
            aria-label="مراحل الاسترجاع الأربع"
            className="grid grid-cols-2 gap-1.5 sm:grid-cols-4"
          >
            {conceptPrompts.map((p) => {
              const stMeta = RECALL_STAGE_LABELS_AR[p.stage] ?? {
                title: `مرحلة ${p.stage + 1}`,
                badge: `J+${p.stage + 1}`,
              };
              const isSelected = p.stage === stage;
              const isDone = completedKeys.includes(
                getRecallPromptKey(p.conceptId, p.stage),
              );
              return (
                <button
                  key={p.stage}
                  type="button"
                  role="tab"
                  data-testid={`recall-stage-${p.stage}`}
                  aria-selected={isSelected}
                  onClick={() => handleSwitchStage(p.stage)}
                  className={`flex min-h-[54px] cursor-pointer flex-col justify-between rounded-xl border px-3 py-2 text-right transition-colors ${
                    isSelected
                      ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                      : isDone
                        ? 'border-emerald-300 bg-emerald-50/70 text-emerald-950 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-100'
                        : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100 dark:hover:bg-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                  }`}
                >
                  <span className="flex items-center justify-between text-[10px] font-bold opacity-85">
                    <span>{stMeta.badge}</span>
                    {isDone && <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
                  </span>
                  <span className="text-xs font-extrabold">{stMeta.title}</span>
                </button>
              );
            })}
          </div>

          {/* Active Recall Question Box */}
          <div className="rounded-xl border border-teal-200/80 bg-teal-50/50 p-4 dark:border-teal-500/30 dark:bg-teal-950/25">
            <span className="text-[11px] font-extrabold text-teal-800 dark:text-teal-300">
              سؤال الاسترجاع النشط · {activeConceptMeta.titleAr} (يكفي ذكر {activePrompt.minEvidence} مفاتيح علمية)
            </span>
            <h3
              data-testid="recall-question-text"
              className="mt-1.5 text-base font-extrabold leading-relaxed text-stone-950 sm:text-lg dark:text-white"
            >
              {activePrompt.questionAr}
            </h3>
          </div>

          {/* Student Answer Input */}
          <div>
            <label
              htmlFor="recall-answer-input"
              className="mb-1 block text-xs font-extrabold text-stone-700 dark:text-slate-300"
            >
              اكتب إجابتك العلمية بكلماتك قبل كشف المفاتيح:
            </label>
            <textarea
              id="recall-answer-input"
              data-testid="recall-answer-textarea"
              rows={3}
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                if (checked) setChecked(false);
              }}
              placeholder="اكتب إجابتك القصيرة هنا مستعملاً المصطلحات العلمية الدقيقة..."
              className="w-full rounded-xl border border-stone-300 bg-stone-50 p-3 text-sm leading-relaxed text-stone-900 focus:border-teal-600 focus:bg-white dark:focus:bg-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="recall-check-btn"
                onClick={handleCheckRecall}
                disabled={draft.trim().length === 0}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-45 dark:bg-teal-500 dark:text-slate-950"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>تحقّق من مفاتيح الجواب</span>
              </button>

              <button
                type="button"
                data-testid="recall-reveal-keys-btn"
                onClick={() => setRevealedKeys((v) => !v)}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-extrabold text-stone-700 hover:bg-stone-100 dark:hover:bg-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{revealedKeys ? 'إخفاء المفاتيح' : 'إظهار مفاتيح الجواب'}</span>
              </button>
            </div>

            {stage < conceptPrompts.length - 1 && (
              <button
                type="button"
                data-testid="recall-next-stage-btn"
                onClick={() => handleSwitchStage(stage + 1)}
                className="cursor-pointer text-xs font-extrabold text-teal-700 hover:underline dark:text-teal-400"
              >
                انتقل للمرحلة {stage + 2} ←
              </button>
            )}
          </div>

          {/* Keyword Evaluation Result & Expected Keys */}
          {(checked || revealedKeys) && evaluation && (
            <div
              data-testid="recall-evaluation-box"
              className={`space-y-2.5 rounded-xl border p-3.5 ${
                checked && evaluation.passed
                  ? 'border-emerald-300 bg-emerald-50/70 dark:border-emerald-500/40 dark:bg-emerald-500/10'
                  : 'border-stone-200 bg-stone-50/80 dark:border-slate-700 dark:bg-slate-800/50'
              }`}
            >
              {checked && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    data-testid="recall-pass-status"
                    className={`inline-flex items-center gap-1.5 text-xs font-extrabold ${
                      evaluation.passed
                        ? 'text-emerald-800 dark:text-emerald-300'
                        : 'text-amber-800 dark:text-amber-300'
                    }`}
                  >
                    {evaluation.passed ? (
                      <>
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        <span>
                          ممتاز! حققت الشرط العلمي ({evaluation.matchedCount}/
                          {activePrompt.acceptedEvidence.length} مفاتيح · المطلوب{' '}
                          {activePrompt.minEvidence})
                        </span>
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                        <span>
                          ذكرت {evaluation.matchedCount} من أصل {activePrompt.minEvidence} مفاتيح
                          مطلوبة — أضف الكلمات الناقصة وحاول مجدداً!
                        </span>
                      </>
                    )}
                  </span>

                  {!completedKeys.includes(activeKey) && (
                    <button
                      type="button"
                      onClick={() => markRecallCompleted(activeKey)}
                      className="cursor-pointer text-xs font-extrabold text-teal-700 hover:underline dark:text-teal-400"
                    >
                      تأكيد الفهم ✓
                    </button>
                  )}
                </div>
              )}

              <div>
                <p className="mb-1.5 text-[11px] font-extrabold text-stone-500 dark:text-slate-400">
                  مفاتيح الجواب المتوقعة في سلم التنقيط (يكفي {activePrompt.minEvidence} كلمات دالة):
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {activePrompt.acceptedEvidence.map((kw) => {
                    const isHit = evaluation.matched.includes(kw);
                    return (
                      <span
                        key={kw}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-extrabold ${
                          isHit
                            ? 'border-emerald-400 bg-emerald-100 text-emerald-900 dark:border-emerald-500/50 dark:bg-emerald-500/20 dark:text-emerald-200'
                            : 'border-stone-200 bg-white text-stone-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                        }`}
                      >
                        {isHit && <CheckCircle2 className="h-3 w-3" aria-hidden="true" />}
                        <span>{kw}</span>
                      </span>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <BoutonMorchid
                  origine={`recall-${activePrompt.conceptId}-${activePrompt.stage}`}
                  label="اطلب مثال إجابة كاملة من كوتش سينا"
                  question={`في مفهوم ${activeConceptMeta.titleAr}، كيف أصوغ إجابة نموذجية على سؤال: «${activePrompt.questionAr}»؟`}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUB-MODE B: CELLULAR RESPIRATION FACT-CHECKER & GRAVE ERROR DETECTOR */}
      {subMode === 'respiration' && (
        <div
          data-testid="respiration-checker-panel"
          className="space-y-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-xs sm:p-5 dark:border-slate-800 dark:bg-slate-900"
        >
          <div>
            <p className="text-xs font-extrabold text-amber-700 dark:text-amber-400">
              وحدة 7 · التنفس الخلوي (شبكة رصد الحقائق والأخطاء الجسيمة)
            </p>
            <h3 className="mt-0.5 text-base font-extrabold text-stone-950 sm:text-lg dark:text-white">
              لخّص مراحل التنفس الخلوي، مقر كل مرحلة، والحصيلة الطاقوية الإجمالية (ATP)
            </h3>
            <p className="mt-1 text-xs text-stone-600 dark:text-slate-300">
              المصحّح يرصد تلقائياً الحقائق الـ 5 الأساسية (على 12 نقطة) ويكشف الأخطاء الجسيمة القاتلة في الباك (مثل 36 ATP أو الخلط بين الهيولى والميتوكوندريا).
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              data-testid="resp-preset-trap"
              onClick={() => {
                setRespDraft(SAMPLE_RESPIRATION_TRAP);
                setRespChecked(true);
              }}
              className="cursor-pointer rounded-lg border border-rose-300 bg-rose-50 px-3 py-1 text-xs font-extrabold text-rose-800 hover:bg-rose-100 dark:hover:bg-rose-500/20 dark:border-rose-500/35 dark:bg-rose-500/15 dark:text-rose-200"
            >
              جرّب إجابة بها أخطاء قاتلة (36 ATP)
            </button>
            <button
              type="button"
              data-testid="resp-preset-good"
              onClick={() => {
                setRespDraft(SAMPLE_RESPIRATION_GOOD);
                setRespChecked(true);
              }}
              className="cursor-pointer rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1 text-xs font-extrabold text-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-500/20 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-200"
            >
              جرّب إجابة نموذجية (38 ATP)
            </button>
            <button
              type="button"
              onClick={() => {
                setRespDraft('');
                setRespChecked(false);
              }}
              className="cursor-pointer rounded-lg border border-stone-200 bg-stone-50 px-3 py-1 text-xs font-bold text-stone-600 hover:bg-stone-100 dark:hover:bg-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
            >
              مسح
            </button>
          </div>

          <div>
            <label htmlFor="respiration-textarea" className="sr-only">
              إجابتك حول التنفس الخلوي
            </label>
            <textarea
              id="respiration-textarea"
              data-testid="respiration-textarea"
              rows={4}
              value={respDraft}
              onChange={(e) => setRespDraft(e.target.value)}
              placeholder="اكتب مراحل التنفس (الغليكوليز، دورة كريبس، سلسلة التنفس) ومقر كل منها والحصيلة الإجمالية للـ ATP..."
              className="w-full rounded-xl border border-stone-300 bg-stone-50 p-3 text-sm leading-relaxed text-stone-900 focus:border-teal-600 focus:bg-white dark:focus:bg-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <button
            type="button"
            data-testid="respiration-check-btn"
            onClick={() => setRespChecked(true)}
            disabled={respDraft.trim().length === 0}
            className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-xl bg-teal-700 px-5 py-2 text-xs font-extrabold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-45 dark:bg-teal-500 dark:text-slate-950"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>افحص الإجابة ورصد الأخطاء الجسيمة</span>
          </button>

          {respChecked && (
            <div data-testid="respiration-result-box" className="space-y-3">
              {/* Grave Error Alerts */}
              {respEvaluation.graveErrors.length > 0 && (
                <div
                  data-testid="respiration-grave-errors"
                  className="space-y-1.5 rounded-xl border border-rose-300 bg-rose-50 p-3.5 dark:border-rose-500/40 dark:bg-rose-500/15"
                >
                  <span className="block text-xs font-extrabold text-rose-800 dark:text-rose-200">
                    تم رصد {respEvaluation.graveErrors.length} خطأ جسيم (يُفقدك النقطة في الباك):
                  </span>
                  {respEvaluation.graveErrors.map((err) => (
                    <p
                      key={err.id}
                      className="text-xs font-bold leading-relaxed text-rose-900 dark:text-rose-100"
                    >
                      {err.msg_ar}
                    </p>
                  ))}
                </div>
              )}

              {/* Score & 5-Fact Checklist */}
              <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-3.5 dark:border-slate-700 dark:bg-slate-800/50">
                <div className="flex items-center justify-between gap-2 pb-2">
                  <span className="text-xs font-extrabold text-stone-900 dark:text-white">
                    رصيد الحقائق العلمية: {respEvaluation.score} / {respEvaluation.maxScore} (
                    {respEvaluation.pct}%)
                  </span>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[11px] font-extrabold ${
                      respEvaluation.passed
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200'
                        : 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200'
                    }`}
                  >
                    {respEvaluation.passed ? 'إجابة علمية سليمة ✓' : 'تحتاج استكمالاً'}
                  </span>
                </div>

                <ul className="space-y-1.5">
                  {[...respEvaluation.matchedFacts, ...respEvaluation.missingFacts].map(
                    (fact) => {
                      const hit = respEvaluation.matchedFacts.some(
                        (f) => f.id === fact.id,
                      );
                      return (
                        <li
                          key={fact.id}
                          className="flex items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-xs dark:bg-slate-900"
                        >
                          <span className="flex items-center gap-2 font-bold text-stone-800 dark:text-slate-100">
                            {hit ? (
                              <CheckCircle2
                                className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                                aria-hidden="true"
                              />
                            ) : (
                              <XCircle
                                className="h-4 w-4 shrink-0 text-stone-400"
                                aria-hidden="true"
                              />
                            )}
                            <span>{fact.label_ar}</span>
                          </span>
                          <span className="shrink-0 font-extrabold text-stone-500 tabular-nums">
                            {hit ? `+${fact.weight}` : `0/${fact.weight}`}
                          </span>
                        </li>
                      );
                    },
                  )}
                </ul>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
