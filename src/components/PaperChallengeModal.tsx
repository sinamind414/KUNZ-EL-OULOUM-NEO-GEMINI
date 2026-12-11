// src/components/PaperChallengeModal.tsx
// Weekly Paper Bridge ("📝 تحدّي الورقة · 25 دقيقة"):
// Connects mobile active learning to real BAC SVT double-sheet paper writing (Ex. 2: 7 pts / Ex. 3: 8 pts)
// with a live 25:00 countdown timer, official SVG curve/plate, and a 4-criterion ONEC red-pen self-audit
// that automatically logs missed criteria into the student's Error Notebook (J+3 / J+7).

import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  FileText,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import type { ProgramChapterId } from '../data/nationalProgramData';
import {
  PAPER_MINI_SUBJECTS,
  evaluatePaperAudit,
  loadPaperChallengeHistory,
  resolvePaperSubjectVisualBundle,
  savePaperChallengeRecord,
  type PaperAuditResult,
  type PaperChallengeRecord,
  type PaperMiniSubject,
} from '../lib/paperChallengeEngine';
import {
  appendMistakeToErrorNotebook,
  loadErrorNotebook,
  saveErrorNotebook,
} from '../lib/activeSessionEngine';
import { ManhadjiyaVisualDocumentCard } from './ManhadjiyaVisualDocumentCard';

interface PaperChallengeModalProps {
  open: boolean;
  initialChapterId?: ProgramChapterId;
  onClose: () => void;
  onCompletePaperAudit?: (result: PaperAuditResult, subject: PaperMiniSubject) => void;
}

const TOTAL_SECONDS = 25 * 60;

function formatTimer(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mm = String(Math.floor(safe / 60)).padStart(2, '0');
  const ss = String(safe % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function PaperChallengeModal({
  open,
  initialChapterId,
  onClose,
  onCompletePaperAudit,
}: PaperChallengeModalProps) {
  const initialSubject = useMemo(() => {
    if (initialChapterId) {
      const exact = PAPER_MINI_SUBJECTS.find((s) => s.chapterId === initialChapterId);
      if (exact) return exact;
    }
    return PAPER_MINI_SUBJECTS[0];
  }, [initialChapterId]);

  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(initialSubject.id);
  const [secondsLeft, setSecondsLeft] = useState<number>(TOTAL_SECONDS);
  const [timerRunning, setTimerRunning] = useState<boolean>(false);
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [committedResult, setCommittedResult] = useState<PaperAuditResult | null>(null);
  const [loggedMissedCount, setLoggedMissedCount] = useState<number>(0);
  const [history, setHistory] = useState<PaperChallengeRecord[]>(() =>
    loadPaperChallengeHistory(),
  );

  const subject = useMemo(
    () =>
      PAPER_MINI_SUBJECTS.find((s) => s.id === selectedSubjectId) ??
      PAPER_MINI_SUBJECTS[0],
    [selectedSubjectId],
  );

  const visualBundle = useMemo(
    () => resolvePaperSubjectVisualBundle(subject.id),
    [subject.id],
  );

  const liveAudit = useMemo(
    () => evaluatePaperAudit(subject, checkedIds),
    [subject, checkedIds],
  );

  useEffect(() => {
    if (!open) return;
    setSelectedSubjectId(initialSubject.id);
    setSecondsLeft(TOTAL_SECONDS);
    setTimerRunning(false);
    setCheckedIds([]);
    setCommittedResult(null);
    setLoggedMissedCount(0);
    setHistory(loadPaperChallengeHistory());
  }, [open, initialSubject.id]);

  useEffect(() => {
    if (!open || !timerRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [open, timerRunning]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSelectSubject = (nextId: string) => {
    setSelectedSubjectId(nextId);
    setSecondsLeft(TOTAL_SECONDS);
    setTimerRunning(false);
    setCheckedIds([]);
    setCommittedResult(null);
    setLoggedMissedCount(0);
  };

  const handleToggleCriterion = (criterionId: string) => {
    setCommittedResult(null);
    setCheckedIds((prev) =>
      prev.includes(criterionId)
        ? prev.filter((id) => id !== criterionId)
        : [...prev, criterionId],
    );
  };

  const handleCommitAudit = () => {
    const result = evaluatePaperAudit(subject, checkedIds);
    const todayIso = new Date().toISOString().slice(0, 10);
    const updatedHistory = savePaperChallengeRecord({
      subjectId: subject.id,
      completedAtIso: new Date().toISOString(),
      scorePoints: result.scorePoints,
      totalPoints: result.totalPoints,
      pct: result.pct,
      checkedCriteriaIds: [...checkedIds],
    });
    setHistory(updatedHistory);

    // Log missed criteria directly into the personal Error Notebook for J+3 / J+7 Revenge
    if (result.missedCriteria.length > 0) {
      let notebook = loadErrorNotebook();
      for (const criterion of result.missedCriteria) {
        notebook = appendMistakeToErrorNotebook(
          notebook,
          {
            id: `paper-${subject.id}-${criterion.id}`,
            sourceLabelAr: `تحدّي الورقة · ${subject.domainShortAr}`,
            trapPromptAr: `في ورقتك المزدوجة (${subject.titleAr})، أين يكمن شرط ONEC الأساسي لمعيار «${criterion.labelAr}»؟`,
            options: [
              criterion.onecDetailAr,
              'الاكتفاء بإجابة إنشائية عامة بدون أرقام الوثيقة أو مصطلحات مفتاحية',
            ],
            correctIndex: 0,
            ruleAr: criterion.mistakeRuleAr,
          },
          todayIso,
        );
      }
      saveErrorNotebook(notebook);
      setLoggedMissedCount(result.missedCriteria.length);
    } else {
      setLoggedMissedCount(0);
    }

    setCommittedResult(result);
    setTimerRunning(false);
    onCompletePaperAudit?.(result, subject);
  };

  const lastRecordForSubject = history.find((r) => r.subjectId === subject.id) ?? null;

  return (
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-labelledby="paper-challenge-modal-title"
      data-testid="paper-challenge-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-2.5 backdrop-blur-sm sm:p-4"
    >
      <div className="flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* TOP BAR */}
        <header className="flex items-center justify-between gap-3 border-b border-stone-200 bg-stone-50/90 px-4 py-3.5 sm:px-6 dark:border-slate-800 dark:bg-slate-950/80">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold text-teal-800 dark:text-teal-300">
              <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>الجسر الأسبوعي للورقة المزدوجة (الجمعة / السبت)</span>
            </div>
            <h2
              id="paper-challenge-modal-title"
              className="mt-0.5 text-lg font-black text-stone-900 sm:text-xl dark:text-white"
            >
              تحدّي الورقة (25 دقيقة) · محاكاة تحرير الباك
            </h2>
          </div>

          <button
            type="button"
            data-testid="paper-challenge-close-btn"
            onClick={onClose}
            aria-label="إغلاق تحدي الورقة"
            className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-600 transition-colors hover:bg-stone-100 hover:text-stone-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        {/* BODY */}
        <div className="flex-1 space-y-5 overflow-y-auto px-4 py-5 sm:px-6">
          {/* SUBJECT SELECTOR ROW */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-stone-600 dark:text-slate-400">
              <span>اختر موضوعاً مصغّراً (تمرين 2 أو تمرين 3) وحرّره على ورقة مزدوجة حقيقية:</span>
              {lastRecordForSubject && (
                <span className="font-extrabold text-emerald-700 dark:text-emerald-300">
                  آخر تقييم: {lastRecordForSubject.scorePoints}/{lastRecordForSubject.totalPoints} ({lastRecordForSubject.pct}%)
                </span>
              )}
            </div>
            <div
              className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4"
              role="tablist"
              aria-label="مواضيع تحدي الورقة"
            >
              {PAPER_MINI_SUBJECTS.map((item) => {
                const active = item.id === subject.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    data-testid={`paper-subject-tab-${item.id}`}
                    onClick={() => handleSelectSubject(item.id)}
                    className={`cursor-pointer rounded-2xl border p-3 text-right transition-all ${
                      active
                        ? 'border-teal-600 bg-teal-50/90 ring-2 ring-teal-500/20 dark:border-teal-400 dark:bg-teal-950/40'
                        : 'border-stone-200 bg-white hover:border-stone-300 hover:bg-stone-50 dark:border-slate-800 dark:bg-slate-950/40 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-[11px] font-extrabold text-teal-800 dark:text-teal-300">
                      <span>{item.domainShortAr}</span>
                      <span>{item.totalPoints} ن</span>
                    </div>
                    <div className="mt-1 line-clamp-2 text-xs font-black text-stone-900 dark:text-slate-100">
                      {item.titleAr}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* LIVE 25-MIN TIMER STRIP */}
          <section className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 p-4 sm:flex-row sm:items-center dark:border-amber-500/30 dark:bg-amber-950/30">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-black text-amber-900 dark:text-amber-300">
                <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>القاعدة الذهبية: ضع الهاتف جانباً وحرّر إجابتك بقلم على ورقة مزدوجة</span>
              </div>
              <p className="text-xs font-semibold text-amber-900/80 dark:text-amber-200/80">
                {subject.exerciseTypeAr} · أطلق المؤقت ثم صحّح ورقتك ذاتياً بالقلم الأحمر أدناه.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div
                dir="ltr"
                data-testid="paper-timer-display"
                className="min-w-[84px] rounded-xl border border-amber-300 bg-white px-3 py-2 text-center font-mono text-lg font-black tabular-nums text-stone-900 dark:border-amber-500/40 dark:bg-slate-900 dark:text-amber-300"
              >
                {formatTimer(secondsLeft)}
              </div>
              <button
                type="button"
                data-testid="paper-timer-toggle-btn"
                onClick={() => setTimerRunning((prev) => !prev)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-black text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
              >
                {timerRunning ? (
                  <>
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>إيقاف مؤقت</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{secondsLeft === TOTAL_SECONDS ? 'ابدأ 25:00' : 'متابعة'}</span>
                  </>
                )}
              </button>
              <button
                type="button"
                data-testid="paper-timer-reset-btn"
                onClick={() => {
                  setTimerRunning(false);
                  setSecondsLeft(TOTAL_SECONDS);
                }}
                aria-label="إعادة ضبط المؤقت"
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-amber-300 bg-white text-stone-700 transition-colors hover:bg-amber-100 dark:border-amber-500/30 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </section>

          {/* SUBJECT PROMPT + OFFICIAL FIGURE */}
          <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="space-y-3 rounded-2xl border border-stone-200 bg-stone-50/70 p-4 lg:col-span-6 dark:border-slate-800 dark:bg-slate-950/50">
              <div className="flex items-center justify-between gap-2 text-xs font-extrabold text-teal-800 dark:text-teal-300">
                <span>{subject.exerciseTypeAr}</span>
                <span>{subject.domainShortAr}</span>
              </div>
              <h3 className="text-base font-black text-stone-900 dark:text-white">
                {subject.titleAr}
              </h3>
              <p className="text-sm leading-relaxed font-medium text-stone-700 dark:text-slate-300">
                {subject.contextAr}
              </p>

              <div className="space-y-2 border-t border-stone-200 pt-3 dark:border-slate-800">
                <div className="text-xs font-black text-stone-900 dark:text-slate-100">
                  التعليمات المطلوبة على ورقة الإجابة:
                </div>
                <ol className="space-y-2">
                  {subject.instructionsAr.map((inst, idx) => (
                    <li
                      key={idx}
                      className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm leading-relaxed font-bold text-stone-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
                    >
                      {inst}
                    </li>
                  ))}
                </ol>
              </div>
            </div>

            <div className="lg:col-span-6">
              <ManhadjiyaVisualDocumentCard
                bundle={visualBundle}
                testId="paper-challenge-visual-doc"
              />
            </div>
          </section>

          {/* 4-CRITERION ONEC RED-PEN SELF-AUDIT */}
          <section
            data-testid="paper-audit-section"
            className="space-y-3 rounded-2xl border border-stone-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-950/60"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-black text-stone-900 dark:text-white">
                  التدقيق الذاتي بالقلم الأحمر (4 معايير ONEC)
                </h3>
                <p className="text-xs font-semibold text-stone-600 dark:text-slate-400">
                  أشّر فقط على المعايير التي حقّقتها فعلاً على ورقتك. أي معيار ناقص يُضاف تلقائياً لكارني أخطائك (J+3).
                </p>
              </div>
              <div
                data-testid="paper-live-score"
                className="rounded-xl border border-teal-200 bg-teal-50 px-3 py-1.5 text-sm font-black tabular-nums text-teal-900 dark:border-teal-500/30 dark:bg-teal-950/40 dark:text-teal-200"
              >
                {liveAudit.scorePoints} / {liveAudit.totalPoints} ن ({liveAudit.pct}%)
              </div>
            </div>

            <div className="space-y-2.5">
              {subject.auditCriteria.map((criterion) => {
                const checked = checkedIds.includes(criterion.id);
                return (
                  <button
                    key={criterion.id}
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    data-testid={`paper-criterion-${criterion.id}`}
                    onClick={() => handleToggleCriterion(criterion.id)}
                    className={`flex w-full cursor-pointer items-start gap-3 rounded-2xl border p-3.5 text-right transition-all ${
                      checked
                        ? 'border-emerald-500 bg-emerald-50/80 dark:border-emerald-500/60 dark:bg-emerald-950/30'
                        : 'border-stone-200 bg-stone-50/60 hover:border-stone-300 dark:border-slate-800 dark:bg-slate-900/60 dark:hover:border-slate-700'
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                        checked
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-stone-300 bg-white dark:border-slate-600 dark:bg-slate-900'
                      }`}
                    >
                      {checked && <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-black text-stone-900 dark:text-white">
                          {criterion.labelAr}
                        </span>
                        <span className="text-xs font-extrabold tabular-nums text-teal-800 dark:text-teal-300">
                          +{criterion.points} ن
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed font-medium text-stone-600 dark:text-slate-300">
                        {criterion.onecDetailAr}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* COMMIT / VERDICT */}
            {committedResult ? (
              <div
                data-testid="paper-audit-result-banner"
                className={`space-y-2 rounded-2xl border p-4 ${
                  committedResult.pct >= 75
                    ? 'border-emerald-300 bg-emerald-50/90 dark:border-emerald-500/40 dark:bg-emerald-950/35'
                    : 'border-rose-300 bg-rose-50/90 dark:border-rose-500/40 dark:bg-rose-950/30'
                }`}
              >
                <div className="flex items-center gap-2 text-sm font-black text-stone-900 dark:text-white">
                  {committedResult.pct >= 75 ? (
                    <Sparkles className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  ) : (
                    <ShieldAlert className="h-4 w-4 text-rose-600 dark:text-rose-400" aria-hidden="true" />
                  )}
                  <span>{committedResult.verdictAr}</span>
                </div>
                {loggedMissedCount > 0 && (
                  <p className="text-xs font-bold text-rose-800 dark:text-rose-200">
                    تم ترحيل {loggedMissedCount} معيار ناقص تلقائياً إلى «كارني أخطائك» ليظهر لك في خطوة الثأر (J+3) ضمن جلسة 15 دقيقة.
                  </p>
                )}
              </div>
            ) : null}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="cursor-pointer rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-xs font-extrabold text-stone-700 transition-colors hover:bg-stone-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                إغلاق
              </button>
              <button
                type="button"
                data-testid="paper-commit-audit-btn"
                onClick={handleCommitAudit}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-xs font-black text-white shadow-sm transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>اعتماد التصحيح وحفظ الأخطاء في الكارني</span>
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
