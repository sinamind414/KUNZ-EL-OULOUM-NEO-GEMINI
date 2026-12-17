// src/components/CahierQcmArena.tsx
// Full 531-Question Official BAC SVT QCM Arena with 11-Unit filter, 3-Tier Difficulty filter,
// "Draw 10 Questions" sprint mode, study browse mode, instant BAC explanations, and timer.

import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  Flame,
  Loader2,
  Shuffle,
  Volume2,
  VolumeX,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  CAHIER_QCM,
  DIFFICULTY_LABELS_AR,
  OFFICIAL_UNITS,
  OFFICIAL_UNIT_MAP,
  drawQcmBatch,
  filterCahierQcm,
  mapLegacyUnitIdToOfficial,
  mapOfficialUnitToPlateUnit,
  type CahierQcmItem,
} from '../lib/cahierCorpus';
import type { PalierDifficulte } from '../quizCorpus/index';
import type { UnitId } from '../lib/curriculumEngine';
import { formatClock } from '../lib/methodoEngine';
import { getTaalamItemPlate } from '../lib/drillVisuals';
import { CaptainAvatar, CaptainSpeech } from './CaptainCoach';
import BoutonMorchid from './BoutonMorchid';
import { CompactPlateStrip } from './PlateLightbox';
import { ZoomableVisualFrame } from './ScientificZoomLightbox';
import { MORAFIK_BONUS_QUIZ, SILVER_BONUS_QUIZ } from '../data/silverSeriesEnrichment';
import { unlockCaptainAudioGesture, useArabicVoiceOver } from '../lib/arabicTts';
import { playRevisionAlertSound } from '../lib/revisionAlertSound';
import { recordKnowledgeSprintError } from '../lib/methodoGapAnalyzer';
import { evaluateQcmCombo } from '../lib/gamificationEngine';
import { getDarijaErrorEncouragement } from '../lib/captainEmotionalEngine';
import {
  playVictoryChime,
  resolveQcmComboSound,
  resolveSprintVictorySound,
} from '../lib/victoryEffects';

const SILVER_CHAPTER_TO_UNIT: Record<string, number> = {
  methodo: 1,
  u1: 1,
  u2: 2,
  u3: 3,
  u4: 4,
  u5: 5,
  'd2-photo': 6,
  'd2-resp': 7,
  'd2-bilan': 8,
  'd3-earth': 9,
  'd3-plates': 10,
  'd3-struct': 11,
};

const SILVER_QCM_ITEMS: CahierQcmItem[] = SILVER_BONUS_QUIZ.map((item, idx) => ({
  id: 9001 + idx,
  unitId: SILVER_CHAPTER_TO_UNIT[item.chapterId] ?? 1,
  notion: item.unitLabelAr,
  question: item.questionAr,
  options: item.optionsAr,
  correctIndex: item.correctIndex,
  explication: item.explanationAr,
  difficulte: item.difficulty,
}));

const MORAFIK_QCM_ITEMS: CahierQcmItem[] = MORAFIK_BONUS_QUIZ.map((item, idx) => ({
  id: 9501 + idx,
  unitId: SILVER_CHAPTER_TO_UNIT[item.chapterId] ?? 9,
  notion: item.unitLabelAr,
  question: item.questionAr,
  options: item.optionsAr,
  correctIndex: item.correctIndex,
  explication: item.explanationAr,
  difficulte: item.difficulty,
}));

import {
  DOMAIN_MAP,
  DOMAIN_OFFICIAL_UNIT_NUMS,
  getAllowedOfficialUnitNums,
  type ProgramPhaseScope,
} from '../lib/programPhases';

interface CahierQcmArenaProps {
  initialLegacyUnit: UnitId | 'all';
  phaseScope?: ProgramPhaseScope;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
  onFinish: (correct: number, total: number) => void;
  onAnswerFeedback?: (result: {
    isCorrect: boolean;
    comboCount: number;
    xpEarned: number;
    milestone: 'combo3' | 'combo5' | null;
  }) => void;
}

const DIFFICULTY_OPTIONS: { id: PalierDifficulte | 'all'; label: string }[] = [
  { id: 'all', label: 'كل المستويات' },
  { id: 1, label: DIFFICULTY_LABELS_AR[1] },
  { id: 2, label: DIFFICULTY_LABELS_AR[2] },
  { id: 3, label: DIFFICULTY_LABELS_AR[3] },
];

export function CahierQcmArena({
  initialLegacyUnit,
  phaseScope,
  soundEnabled = true,
  onToggleSound,
  onFinish,
  onAnswerFeedback,
}: CahierQcmArenaProps) {
  const resolveUnitFromScope = (): number | 'all' => {
    if (phaseScope) {
      const nums = getAllowedOfficialUnitNums(phaseScope.domainId, phaseScope.chapterId);
      return nums.length === 1 ? nums[0] : 'all';
    }
    return mapLegacyUnitIdToOfficial(initialLegacyUnit);
  };

  const [unitId, setUnitId] = useState<number | 'all'>(resolveUnitFromScope);
  const [difficulte, setDifficulte] = useState<PalierDifficulte | 'all'>('all');
  const [sessionMode, setSessionMode] = useState<
    'draw10' | 'bank' | 'silver24' | 'morafik12'
  >('draw10');
  const [drawNonce, setDrawNonce] = useState(1);
  const [qIdx, setQIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [revealedIds, setRevealedIds] = useState<Record<number, boolean>>({});
  const [done, setDone] = useState(false);
  const [timerEnabled, setTimerEnabled] = useState(false);
  const [secLeft, setSecLeft] = useState(120);
  const [comboCount, setComboCount] = useState(0);
  const [lastXpEarned, setLastXpEarned] = useState<number | null>(null);
  const [wrongEncouragementAr, setWrongEncouragementAr] = useState<string | null>(null);
  const [brokenDiagramIds, setBrokenDiagramIds] = useState<Record<number, boolean>>({});
  const tts = useArabicVoiceOver();

  const allowedDomainUnits = useMemo(
    () => (phaseScope ? DOMAIN_OFFICIAL_UNIT_NUMS[phaseScope.domainId] : undefined),
    [phaseScope],
  );

  const visibleUnits = useMemo(
    () =>
      allowedDomainUnits
        ? OFFICIAL_UNITS.filter((u) => allowedDomainUnits.includes(u.unitId))
        : OFFICIAL_UNITS,
    [allowedDomainUnits],
  );

  useEffect(() => {
    setUnitId(resolveUnitFromScope());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialLegacyUnit, phaseScope?.domainId, phaseScope?.chapterId]);

  const filteredPool = useMemo(
    () => filterCahierQcm({ unitId, allowedUnitIds: allowedDomainUnits, difficulte }),
    [unitId, allowedDomainUnits, difficulte],
  );

  const scopedSilverItems = useMemo(() => {
    if (!allowedDomainUnits) return SILVER_QCM_ITEMS;
    const set = new Set(unitId === 'all' ? allowedDomainUnits : [unitId]);
    const exact = SILVER_QCM_ITEMS.filter((q) => set.has(q.unitId));
    if (exact.length > 0) return exact;
    return SILVER_QCM_ITEMS.filter((q) => allowedDomainUnits.includes(q.unitId));
  }, [allowedDomainUnits, unitId]);

  const scopedMorafikItems = useMemo(() => {
    if (!allowedDomainUnits) return MORAFIK_QCM_ITEMS;
    const set = new Set(unitId === 'all' ? allowedDomainUnits : [unitId]);
    const exact = MORAFIK_QCM_ITEMS.filter((q) => set.has(q.unitId));
    if (exact.length > 0) return exact;
    return MORAFIK_QCM_ITEMS.filter((q) => allowedDomainUnits.includes(q.unitId));
  }, [allowedDomainUnits, unitId]);

  const unitCounts = useMemo(() => {
    const map: Record<number, number> = {};
    for (const q of CAHIER_QCM) {
      map[q.unitId] = (map[q.unitId] ?? 0) + 1;
    }
    return map;
  }, []);

  const activeQuestions: CahierQcmItem[] = useMemo(() => {
    if (sessionMode === 'silver24' && scopedSilverItems.length > 0) {
      return scopedSilverItems;
    }
    if (sessionMode === 'morafik12' && scopedMorafikItems.length > 0) {
      return scopedMorafikItems;
    }
    if (sessionMode === 'draw10') {
      // Deterministic initial draw (drawNonce === 1), fresh shuffle on subsequent draws
      return drawQcmBatch(filteredPool, 10, drawNonce === 1 ? 303 : undefined);
    }
    return filteredPool;
  }, [filteredPool, sessionMode, drawNonce, scopedSilverItems, scopedMorafikItems]);

  useEffect(() => {
    setQIdx(0);
    setAnswers({});
    setRevealedIds({});
    setDone(false);
    setSecLeft(120);
    setComboCount(0);
    setLastXpEarned(null);
    setWrongEncouragementAr(null);
  }, [unitId, difficulte, sessionMode, drawNonce]);

  useEffect(() => {
    if (!timerEnabled || done || sessionMode !== 'draw10') return;
    const t = window.setInterval(() => {
      setSecLeft((s) => {
        if (s === 1) {
          playRevisionAlertSound({ context: 'cahier_qcm_timer' });
          return 0;
        }
        return s > 0 ? s - 1 : 0;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [timerEnabled, done, sessionMode]);

  const safeIdx =
    activeQuestions.length > 0 ? Math.min(qIdx, activeQuestions.length - 1) : 0;
  const current = activeQuestions[safeIdx];

  const correctCount = useMemo(() => {
    return activeQuestions.reduce((acc, q) => {
      return answers[q.id] === q.correctIndex ? acc + 1 : acc;
    }, 0);
  }, [activeQuestions, answers]);

  const answeredCount = useMemo(() => {
    return activeQuestions.filter((q) => typeof answers[q.id] === 'number').length;
  }, [activeQuestions, answers]);

  const handleDrawTen = () => {
    setSessionMode('draw10');
    setDrawNonce((n) => n + 1);
  };

  const handleSelectOption = (optIdx: number) => {
    if (!current || typeof answers[current.id] === 'number') return;
    unlockCaptainAudioGesture();
    setAnswers((prev) => ({ ...prev, [current.id]: optIdx }));
    setRevealedIds((prev) => ({ ...prev, [current.id]: true }));
    const isCorrect = optIdx === current.correctIndex;
    if (isCorrect) {
      const nextCombo = comboCount + 1;
      setComboCount(nextCombo);
      setWrongEncouragementAr(null);
      const comboEval = evaluateQcmCombo(nextCombo);
      setLastXpEarned(comboEval.xpEarned);
      // Play short celebratory sound immediately for non-milestone correct streaks (or when no parent callback handles milestones)
      const comboSfx = resolveQcmComboSound(nextCombo);
      if (comboSfx && (!onAnswerFeedback || (comboSfx !== 'combo3' && comboSfx !== 'combo5'))) {
        playVictoryChime(comboSfx, soundEnabled);
      }
      onAnswerFeedback?.({
        isCorrect: true,
        comboCount: nextCombo,
        xpEarned: comboEval.xpEarned,
        milestone: comboEval.milestone,
      });
    } else {
      setComboCount(0);
      setLastXpEarned(null);
      setWrongEncouragementAr(getDarijaErrorEncouragement(current.id + answeredCount));
      recordKnowledgeSprintError({
        source: 'qcm',
        officialUnitId: current.unitId,
        notionAr: current.notion,
        questionSnippetAr: current.question,
      });
      onAnswerFeedback?.({
        isCorrect: false,
        comboCount: 0,
        xpEarned: 0,
        milestone: null,
      });
    }
  };

  const handleNext = () => {
    tts.stop();
    setWrongEncouragementAr(null);
    setLastXpEarned(null);
    if (safeIdx >= activeQuestions.length - 1) {
      setDone(true);
      const sprintSfx = resolveSprintVictorySound(correctCount, activeQuestions.length);
      if (sprintSfx) {
        playVictoryChime(sprintSfx, soundEnabled);
      } else {
        playRevisionAlertSound({ context: 'cahier_qcm' });
      }
      onFinish(correctCount, activeQuestions.length);
    } else {
      setQIdx((i) => i + 1);
    }
  };

  const handlePrev = () => {
    tts.stop();
    setQIdx((i) => Math.max(0, i - 1));
  };

  return (
    <section
      aria-label="بنك أسئلة الاختيار من متعدد QCM الرسمي"
      data-testid="cahier-qcm-arena"
      className="w-full space-y-3"
    >
      {/* Compact Filter & Draw-10 Control Bar */}
      <div className="rounded-2xl border border-stone-200 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <label htmlFor="qcm-unit-select" className="sr-only">
              اختر الوحدة الدراسية
            </label>
            <select
              id="qcm-unit-select"
              data-testid="qcm-unit-select"
              value={unitId === 'all' ? 'all' : String(unitId)}
              onChange={(e) => {
                const nextUnit =
                  e.target.value === 'all' ? 'all' : Number(e.target.value);
                setUnitId(nextUnit);
                if (
                  nextUnit !== 'all' &&
                  difficulte !== 'all' &&
                  filterCahierQcm({ unitId: nextUnit, difficulte }).length === 0
                ) {
                  setDifficulte('all');
                }
              }}
              className="min-h-[38px] w-full cursor-pointer truncate rounded-xl border border-stone-300 bg-stone-50 px-3 py-1.5 text-xs font-extrabold text-stone-900 focus:border-teal-600 focus:outline-none sm:w-[235px] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value="all">
                {phaseScope
                  ? `كل وحدات ${DOMAIN_MAP[phaseScope.domainId].codeAr} (${visibleUnits.reduce((sum, u) => sum + (unitCounts[u.unitId] ?? 0), 0)} QCM)`
                  : `كل الوحدات (${CAHIER_QCM.length} سؤال QCM)`}
              </option>
              {visibleUnits.map((u) => (
                <option key={u.unitId} value={String(u.unitId)}>
                  و{u.unitId} · {u.titre} ({unitCounts[u.unitId] ?? 0})
                </option>
              ))}
            </select>

            <div
              role="group"
              aria-label="مستوى الصعوبة"
              className="inline-flex max-w-full flex-wrap rounded-xl border border-stone-200 bg-stone-100 p-0.5 dark:border-slate-700 dark:bg-slate-800"
            >
              {DIFFICULTY_OPTIONS.map((opt) => {
                const active = difficulte === opt.id;
                return (
                  <button
                    key={String(opt.id)}
                    type="button"
                    data-testid={`qcm-diff-${opt.id}`}
                    aria-pressed={active}
                    onClick={() => {
                      setDifficulte(opt.id);
                      if (
                        opt.id !== 'all' &&
                        unitId !== 'all' &&
                        filterCahierQcm({ unitId, difficulte: opt.id }).length === 0
                      ) {
                        setUnitId('all');
                      }
                    }}
                    className={`min-h-[32px] cursor-pointer whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-extrabold transition-colors ${
                      active
                        ? 'bg-white text-stone-950 shadow-2xs dark:bg-slate-950 dark:text-white'
                        : 'text-stone-600 hover:text-stone-950 dark:text-slate-300 dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              data-testid="qcm-draw-10-btn"
              onClick={handleDrawTen}
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl bg-teal-700 px-3 py-1.5 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
            >
              <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>اسحب 10 أسئلة</span>
            </button>

            <button
              type="button"
              data-testid="qcm-toggle-bank-btn"
              onClick={() =>
                setSessionMode((m) => (m === 'bank' ? 'draw10' : 'bank'))
              }
              className={`min-h-[36px] cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-extrabold transition-colors ${
                sessionMode === 'bank'
                  ? 'border-stone-900 bg-stone-900 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                  : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100 dark:hover:bg-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              {sessionMode === 'bank'
                ? `وضع البنك (${filteredPool.length})`
                : `تصفح الكل (${filteredPool.length})`}
            </button>

            {scopedSilverItems.length > 0 && (
              <button
                type="button"
                data-testid="qcm-silver-24-btn"
                onClick={() =>
                  setSessionMode((m) => (m === 'silver24' ? 'draw10' : 'silver24'))
                }
                className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition-colors ${
                  sessionMode === 'silver24'
                    ? 'border-amber-600 bg-amber-500 text-stone-950 dark:border-amber-400 dark:bg-amber-400'
                    : 'border-amber-300 bg-amber-50 text-amber-950 hover:bg-amber-100 dark:hover:bg-amber-500/20 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200'
                }`}
              >
                <Award className="h-3.5 w-3.5" aria-hidden="true" />
                <span>أسئلة الباك المنهجية ({scopedSilverItems.length})</span>
              </button>
            )}

            {scopedMorafikItems.length > 0 && (
              <button
                type="button"
                data-testid="qcm-morafik-12-btn"
                onClick={() =>
                  setSessionMode((m) => (m === 'morafik12' ? 'draw10' : 'morafik12'))
                }
                className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition-colors ${
                  sessionMode === 'morafik12'
                    ? 'border-emerald-700 bg-emerald-600 text-white dark:border-emerald-400 dark:bg-emerald-500 dark:text-slate-950'
                    : 'border-emerald-300 bg-emerald-50 text-emerald-950 hover:bg-emerald-100 dark:hover:bg-emerald-500/20 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-200'
                }`}
              >
                <Award className="h-3.5 w-3.5" aria-hidden="true" />
                <span>تمارين إضافية للوحدة ({scopedMorafikItems.length})</span>
              </button>
            )}
          </div>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-2 text-xs font-bold text-stone-500 tabular-nums dark:border-slate-800 dark:text-slate-400">
          <span data-testid="qcm-pool-summary">
            المتاح بالتصفية: <strong className="text-stone-900 dark:text-white">{filteredPool.length}</strong> سؤال
            {' · '}
            المعروض: <strong className="text-teal-700 dark:text-teal-400">{activeQuestions.length}</strong>
            {' · '}
            صحيح: <strong className="text-emerald-700 dark:text-emerald-400">{correctCount}/{answeredCount}</strong>
          </span>

          <div className="flex items-center gap-1.5">
            {onToggleSound && (
              <button
                type="button"
                data-testid="qcm-toggle-sfx-btn"
                aria-pressed={soundEnabled}
                onClick={onToggleSound}
                title={soundEnabled ? 'كتم مؤثرات الانتصار الصوتية' : 'تفعيل مؤثرات الانتصار الصوتية'}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-extrabold transition-colors ${
                  soundEnabled
                    ? 'bg-teal-50 text-teal-800 hover:bg-teal-100 dark:bg-teal-500/15 dark:text-teal-300 dark:hover:bg-teal-500/25'
                    : 'bg-stone-100 text-stone-500 hover:bg-stone-200 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700'
                }`}
              >
                {soundEnabled ? (
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{soundEnabled ? 'مؤثرات الانتصار' : 'صامت'}</span>
              </button>
            )}

            {sessionMode === 'draw10' && !done && (
              <button
                type="button"
                onClick={() => setTimerEnabled((v) => !v)}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-extrabold transition-colors ${
                  timerEnabled
                    ? 'bg-stone-900 text-white dark:bg-slate-800'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200 dark:hover:bg-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                <Clock className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                <span>{timerEnabled ? formatClock(secLeft) : 'تفعيل المؤقت'}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Empty State */}
      {!current && (
        <div className="rounded-2xl border border-stone-200 bg-white p-6 text-center dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm font-extrabold text-stone-800 dark:text-slate-200">
            لا توجد أسئلة مطابقة لهذه التصفية حالياً.
          </p>
          <button
            type="button"
            onClick={() => {
              setUnitId('all');
              setDifficulte('all');
            }}
            className="mt-3 rounded-xl bg-teal-700 px-4 py-2 text-xs font-extrabold text-white"
          >
            عرض كل الأسئلة (531)
          </button>
        </div>
      )}

      {/* Finished Sprint Summary */}
      {current && done && (
        <div
          data-testid="qcm-finish-summary"
          className="rounded-2xl border border-stone-200 bg-white p-6 text-center shadow-xs dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex justify-center">
            <CaptainAvatar size="lg" fullBody />
          </div>
          <h2 className="mt-2 text-xl font-extrabold text-stone-950 tabular-nums dark:text-white">
            النتيجة: {correctCount} / {activeQuestions.length} (
            {Math.round((correctCount / activeQuestions.length) * 100)}%)
          </h2>
          <p className="mt-1.5 text-sm font-medium text-stone-600 dark:text-slate-300">
            {correctCount / activeQuestions.length >= 0.75
              ? 'يعطيك الصحة يا بطل! مستوى ممتاز في أسئلة الاختيار — واصل نحو المنهجية!'
              : 'مجهود ممتاز! دوّن الأخطاء التي وقعت فيها لأنها هي التي تصنع الفارق يوم البكالوريا.'}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={handleDrawTen}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-extrabold text-white hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950"
            >
              <Shuffle className="h-4 w-4" aria-hidden="true" />
              <span>اسحب 10 أسئلة جديدة</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setDone(false);
                setQIdx(0);
              }}
              className="min-h-[44px] cursor-pointer rounded-xl border border-stone-300 bg-white px-5 py-2.5 text-sm font-extrabold text-stone-800 hover:bg-stone-100 dark:hover:bg-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              مراجعة إجاباتي
            </button>
          </div>
        </div>
      )}

      {/* Active QCM Question Card */}
      {current && !done && (
        <div
          data-testid="qcm-active-card"
          data-night-owl-card="true"
          className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
        >
          {/* Question Metadata Strip + Live Combo Badge */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
            <span className="text-stone-500 tabular-nums dark:text-slate-400">
              سؤال {safeIdx + 1} / {activeQuestions.length} · و{current.unitId}:{' '}
              {OFFICIAL_UNIT_MAP[current.unitId]?.titre ?? `الوحدة ${current.unitId}`}
            </span>
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
              {comboCount >= 2 && (
                <span
                  data-testid="qcm-combo-badge"
                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-extrabold tabular-nums ${
                    comboCount >= 5
                      ? 'border-violet-400/60 bg-violet-100 text-violet-900 dark:border-violet-400/50 dark:bg-violet-500/20 dark:text-violet-200'
                      : comboCount >= 3
                        ? 'border-amber-400/70 bg-amber-100 text-amber-950 dark:border-amber-400/50 dark:bg-amber-500/20 dark:text-amber-200'
                        : 'border-teal-300 bg-teal-50 text-teal-800 dark:border-teal-500/40 dark:bg-teal-500/15 dark:text-teal-200'
                  }`}
                >
                  {comboCount >= 5 ? (
                    <Zap className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <Flame className="h-3 w-3" aria-hidden="true" />
                  )}
                  <span>
                    {comboCount >= 5
                      ? `كومبو ×5 (${comboCount})`
                      : comboCount >= 3
                        ? `كومبو ×3 (${comboCount})`
                        : `سلسلة ×${comboCount}`}
                  </span>
                </span>
              )}
              {lastXpEarned !== null && lastXpEarned > 0 && (
                <span
                  data-testid="qcm-xp-badge"
                  className="rounded-lg bg-emerald-100 px-2 py-0.5 text-[11px] font-extrabold text-emerald-800 tabular-nums dark:bg-emerald-500/20 dark:text-emerald-200"
                >
                  +{lastXpEarned} XP
                </span>
              )}
              <span className="text-teal-700 dark:text-teal-300">
                {current.notion}
              </span>
              <span aria-hidden="true" className="text-stone-300 dark:text-slate-600">
                ·
              </span>
              <span
                className={
                  current.difficulte === 1
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : current.difficulte === 2
                      ? 'text-amber-700 dark:text-amber-400'
                      : 'text-rose-700 dark:text-rose-400'
                }
              >
                {DIFFICULTY_LABELS_AR[current.difficulte]}
              </span>
            </div>
          </div>

          <h2 className="mt-3 text-base font-extrabold leading-relaxed text-stone-950 sm:text-lg dark:text-white">
            {current.question}
          </h2>

          {/* Scientific Diagram (diagramUrl) OR Synced Reference Plate fallback */}
          <div className="mt-3">
            {current.diagramUrl && !brokenDiagramIds[current.id] ? (
              <figure
                data-testid="qcm-diagram-figure"
                className="rounded-xl border border-stone-200 bg-white p-2 dark:border-slate-800 dark:bg-slate-950"
              >
                <ZoomableVisualFrame
                  labelAr={`الوثيقة العلمية · ${current.notion}`}
                  captionAr={current.notion}
                  testId="qcm-diagram-zoom"
                  className="w-full"
                >
                  <img
                    src={current.diagramUrl}
                    alt={`شكل علمي توضيحي لسؤال ${current.notion}: ${current.question}`}
                    loading="lazy"
                    decoding="async"
                    data-testid="qcm-diagram-img"
                    onError={() =>
                      setBrokenDiagramIds((prev) => ({
                        ...prev,
                        [current.id]: true,
                      }))
                    }
                    className="mx-auto max-h-[320px] w-auto max-w-full rounded-lg object-contain"
                  />
                </ZoomableVisualFrame>
                <figcaption className="mt-1.5 text-center text-[11px] font-bold text-stone-500 dark:text-slate-400">
                  الوثيقة العلمية المرافقة · {current.notion}
                </figcaption>
              </figure>
            ) : current.diagramUrl && brokenDiagramIds[current.id] ? (
              <div
                data-testid="qcm-diagram-fallback"
                role="img"
                aria-label={`تعذّر تحميل الشكل العلمي لسؤال ${current.notion}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2.5 text-xs font-bold text-stone-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300"
              >
                <span>تعذّر تحميل الشكل العلمي المرافق لهذا السؤال.</span>
                <button
                  type="button"
                  onClick={() =>
                    setBrokenDiagramIds((prev) => {
                      const next = { ...prev };
                      delete next[current.id];
                      return next;
                    })
                  }
                  className="min-h-[30px] cursor-pointer rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-extrabold text-stone-700 hover:border-teal-500 hover:text-teal-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  إعادة المحاولة
                </button>
              </div>
            ) : (
              (() => {
                const plateUnit = mapOfficialUnitToPlateUnit(current.unitId);
                const quizPlate = getTaalamItemPlate(`qcm_${current.id}`, plateUnit);
                return (
                  <CompactPlateStrip
                    plate={quizPlate.plate}
                    extraPlates={quizPlate.extraPlates}
                    labelAr="الوثيقة العلمية المرجعية للوحدة"
                    compact
                    testId="taalam-quiz-plate"
                  />
                );
              })()
            )}
          </div>

          {/* 4 Answer Choices */}
          <div className="mt-4 space-y-2">
            {current.options.map((opt, idx) => {
              const picked = answers[current.id];
              const hasAnswered = typeof picked === 'number';
              const isPicked = picked === idx;
              const isRight = idx === current.correctIndex;
              const showRight = hasAnswered || Boolean(revealedIds[current.id]);

              let cls =
                'border-stone-200 bg-stone-50 text-stone-900 hover:border-teal-500/60 hover:bg-white dark:hover:bg-slate-800 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-100';
              if (showRight) {
                if (isRight) {
                  cls =
                    'border-emerald-500 bg-emerald-50 text-emerald-950 dark:border-emerald-400 dark:bg-emerald-500/20 dark:text-emerald-100';
                } else if (isPicked) {
                  cls =
                    'border-rose-500 bg-rose-50 text-rose-950 dark:border-rose-400 dark:bg-rose-500/20 dark:text-rose-100';
                }
              }

              return (
                <button
                  key={`${current.id}-${idx}`}
                  type="button"
                  data-testid={`qcm-option-${idx}`}
                  onClick={() => handleSelectOption(idx)}
                  className={`flex min-h-[46px] w-full cursor-pointer items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-right text-sm font-bold transition-colors ${cls}`}
                >
                  <span className="leading-relaxed">{opt}</span>
                  {showRight && isRight && (
                    <CheckCircle2
                      className="h-4.5 w-4.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                      aria-hidden="true"
                    />
                  )}
                  {showRight && isPicked && !isRight && (
                    <XCircle
                      className="h-4.5 w-4.5 shrink-0 text-rose-600 dark:text-rose-400"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Gentle Darija Captain Encouragement on Mistakes */}
          {wrongEncouragementAr && (
            <div
              data-testid="qcm-darija-encouragement"
              className="mt-3 flex items-center gap-2.5 rounded-xl border border-amber-300/80 bg-amber-50/80 px-3.5 py-2.5 text-xs font-bold text-amber-950 dark:border-amber-500/35 dark:bg-amber-950/30 dark:text-amber-200"
            >
              <CaptainAvatar size="sm" />
              <p className="leading-relaxed">{wrongEncouragementAr}</p>
            </div>
          )}

          {/* Active Recall Reveal Button (before answering or to toggle explanation) */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              data-testid="qcm-toggle-explanation-btn"
              onClick={() =>
                setRevealedIds((prev) => ({
                  ...prev,
                  [current.id]: !prev[current.id],
                }))
              }
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border border-stone-200 bg-stone-50 px-3 py-1 text-xs font-extrabold text-stone-700 hover:bg-stone-100 dark:hover:bg-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {revealedIds[current.id] ? (
                <>
                  <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>إخفاء الشرح الرسمي</span>
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>إظهار الإجابة والشرح</span>
                </>
              )}
            </button>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handlePrev}
                disabled={safeIdx === 0}
                aria-label="السؤال السابق"
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-700 hover:bg-stone-100 dark:hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <ChevronRight className="h-4.5 w-4.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                data-testid="qcm-next-btn"
                onClick={handleNext}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-extrabold text-white hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950"
              >
                <span>
                  {safeIdx >= activeQuestions.length - 1
                    ? 'عرض النتيجة النهائية'
                    : 'السؤال التالي'}
                </span>
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Official BAC Explanation Feedback */}
          {revealedIds[current.id] && (
            <div className="mt-3.5" data-testid="qcm-explanation-box">
              {(() => {
                const picked = answers[current.id];
                const isRightPick = picked === current.correctIndex;
                const hasAnswered = typeof picked === 'number';
                return (
                  <CaptainSpeech
                    tone={!hasAnswered ? 'dark' : isRightPick ? 'success' : 'trap'}
                    autoSpeakReaction={hasAnswered}
                    reactionKey={`qcm-${current.id}-${picked}`}
                    label={
                      !hasAnswered
                        ? 'الشرح الرسمي للبكالوريا'
                        : isRightPick
                          ? 'كوتش سينا · إجابة صحيحة!'
                          : 'كوتش سينا · دوّن هذا الفخ لتتفاداه في الباك'
                    }
                    message={current.explication}
                    action={
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          data-testid="qcm-tts-btn"
                          onClick={() => void tts.toggle(current.explication)}
                          className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-extrabold text-stone-800 hover:bg-stone-100 dark:hover:bg-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                        >
                          {tts.isLoading ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin text-teal-700 dark:text-teal-400" aria-hidden="true" />
                              <span>جاري تحضير الصوت...</span>
                            </>
                          ) : tts.isPlaying ? (
                            <>
                              <VolumeX className="h-3.5 w-3.5 text-rose-600" aria-hidden="true" />
                              <span>إيقاف الصوت</span>
                            </>
                          ) : (
                            <>
                              <Volume2 className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                              <span>اسمع التفسير</span>
                            </>
                          )}
                        </button>
                        {tts.error && (
                          <span className="text-[11px] font-bold text-rose-700 dark:text-rose-300">
                            {tts.error}
                          </span>
                        )}
                        <BoutonMorchid
                          origine={`cahier-qcm-${current.id}`}
                          label="اشرح لي هذه الفكرة أكثر يا كوتش سينا"
                          question={`في الوحدة ${current.unitId} (${current.notion})، اشرح لي لماذا الإجابة الصحيحة على «${current.question}» هي: ${current.options[current.correctIndex]}`}
                        />
                      </div>
                    }
                    testId="quiz-feedback"
                  />
                );
              })()}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
