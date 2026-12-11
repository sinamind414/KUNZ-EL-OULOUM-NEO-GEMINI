// src/components/BacIdeasAndKeywordsCard.tsx
// Unified per-chapter mastery module in Step 3 (3. تدرّب):
// 1. "أفكار الباك المتكرّرة (2018–2026)" (5 recurring classic ideas/traps per unit with active quick-check)
// 2. "ماذا أحفظ حرفياً؟ (مفاتيح 0.25 ن)" (verbatim BAC bareme keywords checklist + hide/reveal self-test)
// 3. Official Ministry Annual Progression Alert ("التدرجات السنوية") on Domain 3 Geology chapters.

import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookmarkCheck,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Eye,
  EyeOff,
  Flame,
  Lightbulb,
} from 'lucide-react';
import type { ProgramChapterId } from '../data/nationalProgramData';
import {
  BAC_2018_2026_IDEAS,
  GEOLOGY_ANNUAL_PROGRESSION_ALERT,
  MANDATORY_BAREME_KEYWORDS,
  isGeologyProgressionAlertChapter,
  loadCheckedBaremeKeywords,
  loadMasteredBacIdeas,
  saveCheckedBaremeKeywords,
  saveMasteredBacIdeas,
} from '../lib/bacStreamAndMastery';

type MasteryTab = 'ideas' | 'keywords';

export function BacIdeasAndKeywordsCard({
  chapterId,
}: {
  chapterId: ProgramChapterId;
}) {
  const ideas = BAC_2018_2026_IDEAS[chapterId] ?? [];
  const keywords = MANDATORY_BAREME_KEYWORDS[chapterId] ?? [];
  const showGeologyAlert = isGeologyProgressionAlertChapter(chapterId);

  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<MasteryTab>('ideas');
  const [activeIdeaIdx, setActiveIdeaIdx] = useState(0);
  const [ideaAnswers, setIdeaAnswers] = useState<Record<string, number>>({});
  const [masteredIdeasMap, setMasteredIdeasMap] = useState<Record<string, string[]>>(() =>
    loadMasteredBacIdeas(),
  );
  const [checkedKeywordsMap, setCheckedKeywordsMap] = useState<Record<string, string[]>>(
    () => loadCheckedBaremeKeywords(),
  );
  const [hideKeywordHints, setHideKeywordHints] = useState(false);

  useEffect(() => {
    setActiveIdeaIdx(0);
    setIdeaAnswers({});
  }, [chapterId]);

  if (ideas.length === 0 && keywords.length === 0) return null;

  const masteredIdeaIds = masteredIdeasMap[chapterId] ?? [];
  const checkedKeywordIds = checkedKeywordsMap[chapterId] ?? [];
  const currentIdea = ideas[activeIdeaIdx] ?? ideas[0];
  const pickedOpt = currentIdea ? ideaAnswers[currentIdea.id] : undefined;
  const ideaCorrect =
    currentIdea !== undefined && pickedOpt === currentIdea.correctIndex;

  const handleAnswerIdea = (ideaId: string, optIdx: number, correctIndex: number) => {
    setIdeaAnswers((prev) => ({ ...prev, [ideaId]: optIdx }));
    if (optIdx === correctIndex) {
      setMasteredIdeasMap((prev) => {
        const curr = prev[chapterId] ?? [];
        if (curr.includes(ideaId)) return prev;
        const next = { ...prev, [chapterId]: [...curr, ideaId] };
        saveMasteredBacIdeas(next);
        return next;
      });
    }
  };

  const handleToggleKeyword = (kwId: string) => {
    setCheckedKeywordsMap((prev) => {
      const curr = prev[chapterId] ?? [];
      const nextList = curr.includes(kwId)
        ? curr.filter((id) => id !== kwId)
        : [...curr, kwId];
      const next = { ...prev, [chapterId]: nextList };
      saveCheckedBaremeKeywords(next);
      return next;
    });
  };

  return (
    <section
      data-testid={`bac-ideas-keywords-card-${chapterId}`}
      data-night-owl-card="true"
      aria-label="أفكار الباك 2018-2026 وكلمات الحفظ الحرفي"
      className="rounded-2xl border border-stone-200 bg-white p-3.5 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
    >
      {/* Official Ministry Annual Progression Alert for Domain 3 (Geology) */}
      {showGeologyAlert && (
        <div
          data-testid="geology-annual-progression-alert"
          role="note"
          className="mb-3 flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50/85 p-3 text-xs leading-relaxed text-amber-950 dark:border-amber-500/40 dark:bg-amber-950/35 dark:text-amber-100"
        >
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400"
            aria-hidden="true"
          />
          <div>
            <p className="font-extrabold">{GEOLOGY_ANNUAL_PROGRESSION_ALERT.titleAr}</p>
            <p className="mt-0.5 font-semibold">{GEOLOGY_ANNUAL_PROGRESSION_ALERT.bodyAr}</p>
          </div>
        </div>
      )}

      {/* Compact Always-Visible Header Strip */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-stone-950 sm:text-sm dark:text-white">
              <Flame
                className="h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400"
                aria-hidden="true"
              />
              <span>أفكار الباك (2018–2026) + الحفظ الحرفي (0.25 ن)</span>
            </span>
            <span
              data-testid="bac-ideas-keywords-summary"
              className="text-xs font-extrabold tabular-nums text-teal-700 dark:text-teal-300"
            >
              (<span dir="ltr">{masteredIdeaIds.length}/{ideas.length}</span> أفكار ·{' '}
              <span dir="ltr">{checkedKeywordIds.length}/{keywords.length}</span> مصطلحات)
            </span>
          </div>
          <p className="mt-1 text-xs leading-relaxed font-semibold text-stone-500 dark:text-slate-400">
            5 أفكار كلاسيكية متكررة في الباك الرسمي + الكلمات المفتاحية الإلزامية في سلم التنقيط
          </p>
        </div>

        <button
          type="button"
          data-testid="bac-ideas-keywords-toggle-btn"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="inline-flex min-h-[38px] w-full shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-extrabold text-stone-800 transition-colors hover:border-teal-600 hover:text-teal-800 sm:w-auto dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-teal-400"
        >
          <span>{open ? 'إخفاء الأفكار والمصطلحات' : 'افتح أفكار الباك والحفظ'}</span>
          {open ? (
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
      </div>

      {open && (
        <div
          data-testid="bac-ideas-keywords-body"
          className="mt-3 space-y-3 border-t border-stone-100 pt-3 dark:border-slate-800"
        >
          {/* Clean 2-Mode Switch */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              data-testid="bac-mode-ideas-btn"
              aria-pressed={activeTab === 'ideas'}
              onClick={() => setActiveTab('ideas')}
              className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition-colors ${
                activeTab === 'ideas'
                  ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                  : 'border-stone-200 bg-stone-50 text-stone-800 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                أفكار الباك 2018–2026 (
                <span dir="ltr" className="tabular-nums">
                  {masteredIdeaIds.length}/{ideas.length}
                </span>
                )
              </span>
            </button>

            <button
              type="button"
              data-testid="bac-mode-keywords-btn"
              aria-pressed={activeTab === 'keywords'}
              onClick={() => setActiveTab('keywords')}
              className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition-colors ${
                activeTab === 'keywords'
                  ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                  : 'border-stone-200 bg-stone-50 text-stone-800 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              <BookmarkCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                ماذا أحفظ حرفياً؟ 0.25 ن (
                <span dir="ltr" className="tabular-nums">
                  {checkedKeywordIds.length}/{keywords.length}
                </span>
                )
              </span>
            </button>
          </div>

          {/* MODE 1: 5 RECURRING BAC 2018–2026 EXERCISE IDEAS */}
          {activeTab === 'ideas' && currentIdea && (
            <div data-testid="bac-ideas-panel" className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {ideas.map((idea, idx) => {
                  const isMastered = masteredIdeaIds.includes(idea.id);
                  const isCurrent = idx === activeIdeaIdx;
                  return (
                    <button
                      key={idea.id}
                      type="button"
                      data-testid={`bac-idea-pill-${idx}`}
                      aria-pressed={isCurrent}
                      onClick={() => setActiveIdeaIdx(idx)}
                      className={`inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-extrabold tabular-nums transition-colors ${
                        isCurrent
                          ? 'border-stone-900 bg-stone-900 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                          : isMastered
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-950/35 dark:text-emerald-200'
                            : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                      }`}
                    >
                      {isMastered && (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      )}
                      <span>فكرة {idx + 1}</span>
                    </button>
                  );
                })}
              </div>

              <div className="space-y-2.5 rounded-xl border border-stone-200 bg-stone-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-extrabold">
                  <span className="text-teal-800 dark:text-teal-300">
                    {currentIdea.bacYearsAr}
                  </span>
                  <span className="text-stone-500 tabular-nums dark:text-slate-400">
                    فكرة {activeIdeaIdx + 1} من {ideas.length}
                  </span>
                </div>

                <h4 className="text-sm font-extrabold leading-relaxed text-stone-950 dark:text-white">
                  {currentIdea.titleAr}
                </h4>

                <p className="rounded-lg border border-rose-200/80 bg-rose-50/70 px-2.5 py-1.5 text-xs font-bold text-rose-950 dark:border-rose-500/30 dark:bg-rose-950/25 dark:text-rose-200">
                  <span className="font-extrabold">الفخ الشائع: </span>
                  {currentIdea.trapAr}
                </p>

                <div className="space-y-1.5 pt-1">
                  <p className="text-xs font-extrabold leading-relaxed text-stone-900 dark:text-slate-100">
                    تحقّق سريع: {currentIdea.quickCheckAr}
                  </p>
                  {currentIdea.optionsAr.map((opt, optIdx) => {
                    const selected = pickedOpt === optIdx;
                    const showRight =
                      pickedOpt !== undefined && optIdx === currentIdea.correctIndex;
                    const showWrong = selected && optIdx !== currentIdea.correctIndex;
                    return (
                      <button
                        key={optIdx}
                        type="button"
                        data-testid={`bac-idea-opt-${optIdx}`}
                        onClick={() =>
                          handleAnswerIdea(
                            currentIdea.id,
                            optIdx,
                            currentIdea.correctIndex,
                          )
                        }
                        className={`block w-full cursor-pointer rounded-lg border px-3 py-2 text-right text-xs font-semibold leading-relaxed transition-colors ${
                          showRight
                            ? 'border-emerald-600 bg-emerald-50 text-emerald-950 dark:border-emerald-400 dark:bg-emerald-950/40 dark:text-emerald-100'
                            : showWrong
                              ? 'border-rose-500 bg-rose-50 text-rose-950 dark:border-rose-400 dark:bg-rose-950/40 dark:text-rose-100'
                              : 'border-stone-200 bg-white text-stone-800 hover:border-teal-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>

                {pickedOpt !== undefined && (
                  <p
                    data-testid="bac-idea-feedback"
                    className={`rounded-lg border px-3 py-2 text-xs font-bold leading-relaxed ${
                      ideaCorrect
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-950 dark:border-emerald-500/35 dark:bg-emerald-950/30 dark:text-emerald-100'
                        : 'border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-500/35 dark:bg-amber-950/30 dark:text-amber-100'
                    }`}
                  >
                    {ideaCorrect ? 'فكرة مضبوطة ✓ — ' : 'راجع مفتاح الحل: '}
                    {currentIdea.keyTakeawayAr}
                  </p>
                )}

                <div className="flex justify-end pt-0.5">
                  <button
                    type="button"
                    data-testid="bac-idea-next-btn"
                    onClick={() => setActiveIdeaIdx((i) => (i + 1) % ideas.length)}
                    className="cursor-pointer text-xs font-extrabold text-teal-700 hover:underline dark:text-teal-400"
                  >
                    الفكرة الموالية ←
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* MODE 2: VERBATIM BARÈME KEYWORDS CHECKLIST (Mostafa Bdd style) */}
          {activeTab === 'keywords' && (
            <div data-testid="bareme-keywords-panel" className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-stone-600 dark:text-slate-300">
                  علّم كل صياغة علمية حفظتها حرفياً كما يطلبها مصحّح البكالوريا:
                </p>
                <button
                  type="button"
                  data-testid="bareme-keywords-selftest-toggle"
                  onClick={() => setHideKeywordHints((v) => !v)}
                  className="inline-flex min-h-[32px] cursor-pointer items-center gap-1.5 rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs font-extrabold text-stone-700 hover:border-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  {hideKeywordHints ? (
                    <>
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>إظهار الصياغة الكاملة</span>
                    </>
                  ) : (
                    <>
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>أخفِ الصياغة لاختبار حفظك</span>
                    </>
                  )}
                </button>
              </div>

              <div className="space-y-2">
                {keywords.map((kw, idx) => {
                  const checked = checkedKeywordIds.includes(kw.id);
                  return (
                    <button
                      key={kw.id}
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      data-testid={`bareme-keyword-check-${idx}`}
                      onClick={() => handleToggleKeyword(kw.id)}
                      className={`flex w-full cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-right transition-colors ${
                        checked
                          ? 'border-emerald-300 bg-emerald-50/75 dark:border-emerald-500/40 dark:bg-emerald-950/30'
                          : 'border-stone-200 bg-stone-50/60 hover:border-teal-500 dark:border-slate-700 dark:bg-slate-950/50'
                      }`}
                    >
                      {checked ? (
                        <CheckCircle2
                          className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                          aria-hidden="true"
                        />
                      ) : (
                        <Circle
                          className="mt-0.5 h-4 w-4 shrink-0 text-stone-400 dark:text-slate-500"
                          aria-hidden="true"
                        />
                      )}
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <span
                            className={`text-xs font-extrabold leading-relaxed ${
                              hideKeywordHints
                                ? 'rounded bg-stone-200/80 px-1.5 text-transparent select-none dark:bg-slate-700'
                                : 'text-stone-950 dark:text-white'
                            }`}
                          >
                            {kw.exactPhraseAr}
                          </span>
                          <span className="shrink-0 text-[11px] font-extrabold text-teal-800 tabular-nums dark:text-teal-300">
                            {kw.pointsWeightAr}
                          </span>
                        </div>
                        <p className="text-[11px] font-semibold leading-relaxed text-stone-600 dark:text-slate-300">
                          {kw.whyMandatoryAr}
                        </p>
                        <p className="text-[11px] font-bold text-rose-700 dark:text-rose-300">
                          تجنّب (0 ن): {kw.avoidPhraseAr}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
