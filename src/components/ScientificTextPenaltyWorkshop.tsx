// src/components/ScientificTextPenaltyWorkshop.tsx
// Atelier "النص العلمي" à pénalités en direct (-0.5 pt ONEC live red penalties):
// 4 mandatory fields (Introduction, Problem with "؟", Structured Body, Conclusion)
// with instant ONEC keyword chips, live /5 grade, and Captain Coach feedback.

import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, FileText, RotateCcw } from 'lucide-react';
import { CaptainSpeech } from './CaptainCoach';
import BoutonMorchid from './BoutonMorchid';
import { publishManhadjiyaCaptainContext } from '../lib/manhadjiyaCaptainBridge';
import {
  SCIENTIFIC_TEXT_PROMPTS,
  gradeScientificTextWithPenalties,
  loadZeroIllusionProgress,
  saveZeroIllusionProgress,
  type ScientificTextFields,
} from '../lib/zeroIllusionEngine';

export function ScientificTextPenaltyWorkshop() {
  const [promptIdx, setPromptIdx] = useState(0);
  const [fields, setFields] = useState<ScientificTextFields>({
    intro: '',
    problem: '',
    body: '',
    conclusion: '',
  });
  const [savedPerfect, setSavedPerfect] = useState(false);

  const currentPrompt = SCIENTIFIC_TEXT_PROMPTS[promptIdx] ?? SCIENTIFIC_TEXT_PROMPTS[0];
  const grade = useMemo(
    () => gradeScientificTextWithPenalties(fields, currentPrompt),
    [fields, currentPrompt],
  );

  const hasTypedAnything =
    fields.intro.trim().length > 0 ||
    fields.problem.trim().length > 0 ||
    fields.body.trim().length > 0 ||
    fields.conclusion.trim().length > 0;

  // Publish live Scientific Text grade, penalties, and missing keywords to Capitaine Coach engine
  useEffect(() => {
    if (!hasTypedAnything) return;
    publishManhadjiyaCaptainContext({
      activeTool: 'workshop',
      exerciseTitleAr: currentPrompt.titleAr,
      consigneTextAr: currentPrompt.consigneAr,
      lastVerdict: grade.isPerfectStructure && grade.missingKeywords.length === 0 ? 'correct' : 'wrong',
      lastScoreLabelAr: `${grade.score5}/5 ONEC`,
      missingKeywords: grade.missingKeywords,
      foundKeywords: grade.foundKeywords,
      lastMistakeSummaryAr: grade.penalties[0]?.labelAr,
    });
  }, [currentPrompt.consigneAr, currentPrompt.titleAr, grade, hasTypedAnything]);

  const updateField = (key: keyof ScientificTextFields, value: string) => {
    setFields((prev) => {
      const next = { ...prev, [key]: value };
      const g = gradeScientificTextWithPenalties(next, currentPrompt);
      if (g.score5 >= 4 && !savedPerfect) {
        const z = loadZeroIllusionProgress();
        saveZeroIllusionProgress({
          ...z,
          scientificTextDoneCount: z.scientificTextDoneCount + 1,
        });
        setSavedPerfect(true);
      }
      return next;
    });
  };

  const problemPenalty = grade.penalties.find((p) => p.field === 'problem');
  const introPenalty = grade.penalties.find((p) => p.field === 'intro');
  const conclusionPenalty = grade.penalties.find((p) => p.field === 'conclusion');

  return (
    <div
      data-testid="scientific-text-penalty-workshop"
      className="space-y-3 rounded-2xl border border-stone-200 bg-white p-3.5 sm:p-4 dark:border-slate-800 dark:bg-slate-900"
    >
      {/* Header + Live /5 ONEC Score */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300">
            <FileText className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-black text-stone-950 dark:text-white">
              ورشة النص العلمي · خصم ONEC المباشر
            </h3>
            <p className="text-[11px] font-bold text-stone-500 dark:text-slate-400">
              4 خانات إجبارية لضمان 5/5 في التمرين 1 للبكالوريا
            </p>
          </div>
        </div>

        <div
          data-testid="scientific-text-live-score"
          className={`shrink-0 rounded-xl border px-3 py-1.5 text-center tabular-nums ${
            grade.score5 >= 4
              ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-950/40 dark:text-emerald-200'
              : grade.score5 >= 2.5
                ? 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-500/40 dark:bg-amber-950/40 dark:text-amber-200'
                : 'border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-500/40 dark:bg-rose-950/40 dark:text-rose-200'
          }`}
          dir="ltr"
        >
          <span className="block text-[10px] font-bold opacity-80">ONEC</span>
          <span className="text-base font-black">{grade.score5} / 5</span>
        </div>
      </div>

      {/* Topic Selector */}
      <div className="space-y-1.5">
        <label
          htmlFor="scientific-text-topic-select"
          className="block text-[11px] font-extrabold text-stone-500 dark:text-slate-400"
        >
          موضوع النص العلمي:
        </label>
        <select
          id="scientific-text-topic-select"
          value={promptIdx}
          onChange={(e) => {
            setPromptIdx(Number(e.target.value) || 0);
            setFields({ intro: '', problem: '', body: '', conclusion: '' });
            setSavedPerfect(false);
          }}
          className="w-full cursor-pointer rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-xs font-extrabold text-stone-900 focus:border-violet-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        >
          {SCIENTIFIC_TEXT_PROMPTS.map((p, i) => (
            <option key={p.id} value={i}>
              {p.unitLabelAr} — {p.titleAr}
            </option>
          ))}
        </select>
        <p className="rounded-xl bg-stone-100 px-3 py-2 text-xs leading-relaxed font-bold text-stone-800 dark:bg-slate-800 dark:text-slate-200">
          <span className="ml-1 font-black text-violet-700 dark:text-violet-300">
            التعليمة:
          </span>
          {currentPrompt.consigneAr}
        </p>
      </div>

      {/* 4 Mandatory Structured Fields with Live Red Penalties */}
      <div className="space-y-2.5">
        {/* 1. Introduction */}
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="st-field-intro"
              className="text-xs font-black text-stone-800 dark:text-slate-200"
            >
              1. المقدّمة (تمهيد علمي)
            </label>
            {introPenalty ? (
              <span className="rounded-md bg-rose-100 px-1.5 py-0.5 text-[10px] font-black text-rose-800 dark:bg-rose-950/60 dark:text-rose-200">
                -{introPenalty.deduction} ن
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[10px] font-black text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="h-3 w-3" /> مقبولة
              </span>
            )}
          </div>
          <textarea
            id="st-field-intro"
            data-testid="st-field-intro"
            rows={2}
            value={fields.intro}
            onChange={(e) => updateField('intro', e.target.value)}
            placeholder="مثال: تُشرف المعلومة الوراثية المحمولة على الـ ADN في النواة على تركيب بروتينات نوعية..."
            className="w-full rounded-xl border border-stone-300 bg-stone-50 p-2.5 text-xs leading-relaxed text-stone-900 focus:border-violet-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>

        {/* 2. Problematic with mandatory "؟" */}
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="st-field-problem"
              className="text-xs font-black text-stone-800 dark:text-slate-200"
            >
              2. الإشكالية (إجباري تنتهي بـ «؟»)
            </label>
            {problemPenalty ? (
              <span
                data-testid="st-problem-penalty-badge"
                className="inline-flex items-center gap-1 rounded-md bg-rose-100 px-1.5 py-0.5 text-[10px] font-black text-rose-800 dark:bg-rose-950/60 dark:text-rose-200"
              >
                <AlertTriangle className="h-3 w-3" /> -{problemPenalty.deduction} ن (أضف ؟)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[10px] font-black text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="h-3 w-3" /> إشكالية سليمة
              </span>
            )}
          </div>
          <input
            id="st-field-problem"
            data-testid="st-field-problem"
            type="text"
            value={fields.problem}
            onChange={(e) => updateField('problem', e.target.value)}
            placeholder="فكيف يتم تحويل المعلومة الوراثية إلى بروتين وظيفي؟"
            className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-xs font-bold text-stone-900 focus:border-violet-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>

        {/* 3. Structured Body + ONEC Keyword Radar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="st-field-body"
              className="text-xs font-black text-stone-800 dark:text-slate-200"
            >
              3. العرض المنظّم (الكلمات المفتاحية ONEC)
            </label>
            <span className="text-[10px] font-extrabold text-stone-500 tabular-nums dark:text-slate-400">
              {grade.foundKeywords.length}/{currentPrompt.requiredKeywords.length} كلمات
            </span>
          </div>
          <textarea
            id="st-field-body"
            data-testid="st-field-body"
            rows={4}
            value={fields.body}
            onChange={(e) => updateField('body', e.target.value)}
            placeholder="اشرح الآلية بترتيب منطقي (أولاً، ثم، مما يسمح بـ...) مع إدماج الكلمات المفتاحية أسفله..."
            className="w-full rounded-xl border border-stone-300 bg-stone-50 p-2.5 text-xs leading-relaxed text-stone-900 focus:border-violet-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
          <div className="flex flex-wrap gap-1">
            {currentPrompt.requiredKeywords.map((kw) => {
              const found = grade.foundKeywords.includes(kw);
              return (
                <span
                  key={kw}
                  className={`rounded-lg border px-2 py-0.5 text-[10px] font-extrabold ${
                    found
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-950/40 dark:text-emerald-200'
                      : 'border-rose-200 bg-rose-50/70 text-rose-700 dark:border-rose-500/30 dark:bg-rose-950/30 dark:text-rose-200'
                  }`}
                >
                  {found ? '✓ ' : '✗ '}
                  {kw}
                </span>
              );
            })}
          </div>
        </div>

        {/* 4. Conclusion */}
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="st-field-conclusion"
              className="text-xs font-black text-stone-800 dark:text-slate-200"
            >
              4. الخاتمة (إجابة حوصلية مباشرة)
            </label>
            {conclusionPenalty ? (
              <span className="rounded-md bg-rose-100 px-1.5 py-0.5 text-[10px] font-black text-rose-800 dark:bg-rose-950/60 dark:text-rose-200">
                -{conclusionPenalty.deduction} ن
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[10px] font-black text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="h-3 w-3" /> خاتمة متينة
              </span>
            )}
          </div>
          <textarea
            id="st-field-conclusion"
            data-testid="st-field-conclusion"
            rows={2}
            value={fields.conclusion}
            onChange={(e) => updateField('conclusion', e.target.value)}
            placeholder="ومنه فإن تركيب البروتين يتم عبر مرحلتين متكاملتين..."
            className="w-full rounded-xl border border-stone-300 bg-stone-50 p-2.5 text-xs leading-relaxed text-stone-900 focus:border-violet-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>
      </div>

      {/* Live Captain Verdict + Reset */}
      {hasTypedAnything && (
        <CaptainSpeech
          testId="scientific-text-captain-verdict"
          tone={grade.isPerfectStructure ? 'success' : 'trap'}
          label={
            grade.isPerfectStructure
              ? `كوتش سينا · نص علمي صحيح ومهيكل (${grade.score5}/5) ✓`
              : `كوتش سينا · خطأ / خصم مباشر في النص العلمي (${grade.score5}/5) ✗`
          }
          message={grade.captainVerdictAr}
          action={
            <BoutonMorchid
              origine="manhadjiya-workshop"
              label="نصيحة كوتش سينا للنص العلمي"
              question={`أكتب نصاً علمياً حول «${currentPrompt.titleAr}» وعلامتي الحالية ${grade.score5}/5. كيف أصل إلى 5/5؟`}
            />
          }
        />
      )}

      {hasTypedAnything && (
        <button
          type="button"
          onClick={() => {
            setFields({ intro: '', problem: '', body: '', conclusion: '' });
            setSavedPerfect(false);
          }}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-extrabold text-stone-600 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>إفراغ الورشة</span>
        </button>
      )}
    </div>
  );
}
