// src/components/MorafikMockExamsPanel.tsx
// Interactive 6-Subject BAC SVT Mock Exam Simulator (20/20 pts each = 5 + 7 + 8)
// Distilled from «المُرافق في علوم الطبيعة والحياة» (أ. محمد براهيمي · إشراف المفتشة جميلة عمري)
// Features itemized self-grading rubrics persisted locally, scratchpad, and Arabic TTS.

import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CheckSquare,
  Clock,
  Eye,
  EyeOff,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Scale,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  MORAFIK_META,
  MORAFIK_MOCK_SUBJECTS,
  type MockRawFigure,
  type MorafikExercise,
  type MorafikMockSubject,
} from '../data/morafikBacSubjects';
import { useArabicVoiceOver } from '../lib/arabicTts';
import { buildMorafikExerciseSpeechText } from '../lib/ttsKey';
import {
  BAC_STREAMS,
  MATH_STREAM_CHAPTER_IDS,
  OFFICIAL_BAC_TIMER_SEGMENTS,
  formatCountdownClock,
  getBacStreamForLevel,
  type BacStreamId,
  type BacTimerSegmentId,
} from '../lib/bacStreamAndMastery';
import type { StudentLevelId } from '../lib/guidedFlow';
import {
  FULL_BAC_PHASES_SCEXP,
  advanceTimedSimulationPhase,
  commitSubjectAndStartEx1,
  computeSimulationDebrief,
  createInitialTimedSimulation,
  evaluateTwoSubjectChoice,
  getPhaseSpec,
  isPart3UrgentAlertActive,
  tickTimedSimulation,
  type SubjectSide,
  type TimedSimMode,
  type TimedSimulationState,
} from '../lib/bacTimedSimulationEngine';
import BoutonMorchid from './BoutonMorchid';
import { ManhadjiyaVisualDocumentCard } from './ManhadjiyaVisualDocumentCard';
import { getMorafikExerciseVisual } from '../lib/manhadjiyaP0Visuals';

const STORAGE_KEY = 'kunz_morafik_mock_scores_v1';

type CheckedRubricMap = Record<string, boolean>;

function loadCheckedRubrics(): CheckedRubricMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object') {
      return parsed as CheckedRubricMap;
    }
    return {};
  } catch {
    return {};
  }
}

function saveCheckedRubrics(map: CheckedRubricMap) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota / private mode failures gracefully
  }
}

function formatPoints(val: number): string {
  const rounded = Math.round(val * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2).replace(/0$/, '');
}

function getExerciseScore(ex: MorafikExercise, checked: CheckedRubricMap): number {
  return ex.rubricItems.reduce((sum, item) => (checked[item.id] ? sum + item.points : sum), 0);
}

function getSubjectScore(subject: MorafikMockSubject, checked: CheckedRubricMap): number {
  return subject.exercises.reduce((sum, ex) => sum + getExerciseScore(ex, checked), 0);
}

function getMentionLabel(score: number, hasAnyChecked: boolean): string {
  if (!hasAnyChecked) return 'لم يبدأ التصحيح الذاتي بعد';
  if (score >= 16) return 'تقدير: ممتاز (جاهز للبكالوريا)';
  if (score >= 14) return 'تقدير: جيد جداً';
  if (score >= 12) return 'تقدير: جيد';
  if (score >= 10) return 'تقدير: مقبول — واصل التدريب';
  return 'قيد التصحيح والتدعيم';
}

interface MorafikMockExamsPanelProps {
  levelId?: StudentLevelId;
  onChangeLevel?: (nextLevel: StudentLevelId) => void;
  initialSimMode?: TimedSimMode;
}

function getStreamExercises(
  subject: MorafikMockSubject,
  stream: BacStreamId,
): MorafikExercise[] {
  if (stream === 'scexp') {
    return [...subject.exercises];
  }
  // Mathématiques official BAC format: 2 exercises focused on Protein Specialization + Immunology core
  const mathAligned = subject.exercises.filter((ex) =>
    MATH_STREAM_CHAPTER_IDS.includes(ex.chapterId),
  );
  if (mathAligned.length >= 2) {
    return mathAligned.slice(0, 2);
  }
  const picked = [...mathAligned];
  for (const ex of subject.exercises) {
    if (picked.length >= 2) break;
    if (!picked.includes(ex)) picked.push(ex);
  }
  return picked.slice(0, 2);
}

export function MorafikMockExamsPanel({
  levelId = '3as_se',
  initialSimMode = 'free_practice',
}: MorafikMockExamsPanelProps = {}) {
  const activeStream: BacStreamId = getBacStreamForLevel(levelId);
  const streamMeta = BAC_STREAMS[activeStream];
  const timerSegments = OFFICIAL_BAC_TIMER_SEGMENTS[activeStream];

  const [subjectIdx, setSubjectIdx] = useState(0);
  const [exerciseIdx, setExerciseIdx] = useState<0 | 1 | 2>(0);
  const [checkedMap, setCheckedMap] = useState<CheckedRubricMap>(() => loadCheckedRubrics());
  const [revealedMap, setRevealedMap] = useState<Record<string, boolean>>({});
  const [docHintOpenMap, setDocHintOpenMap] = useState<Record<string, boolean>>({});
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [activeTimerSegId, setActiveTimerSegId] = useState<BacTimerSegmentId>('choice');
  const [secondsLeft, setSecondsLeft] = useState<number>(
    OFFICIAL_BAC_TIMER_SEGMENTS[activeStream][0].durationSeconds,
  );
  const [timerRunning, setTimerRunning] = useState(false);

  // Guided Timed BAC Exam Simulation State Machine (Full 4h30 + Focused Sprints)
  const [simState, setSimState] = useState<TimedSimulationState>(() =>
    createInitialTimedSimulation(initialSimMode, {
      subjectAIdx: 0,
      subjectBIdx: 1,
      chosenSubjectIdx: 0,
      autoStart: false,
    }),
  );

  // Legacy quick-protocol state (kept for free_practice browsing)
  const [showChoiceProtocol, setShowChoiceProtocol] = useState(false);
  const [compareSubjAIdx, setCompareSubjAIdx] = useState(0);
  const [compareSubjBIdx, setCompareSubjBIdx] = useState(1);
  const [choiceVotes, setChoiceVotes] = useState<{
    ex3: 'A' | 'B' | null;
    ex2: 'A' | 'B' | null;
    ex1: 'A' | 'B' | null;
  }>({ ex3: null, ex2: null, ex1: null });

  const tts = useArabicVoiceOver();
  const isGuidedSimActive = simState.mode !== 'free_practice';

  const activeSubject = MORAFIK_MOCK_SUBJECTS[subjectIdx] ?? MORAFIK_MOCK_SUBJECTS[0];
  const visibleExercises = useMemo(
    () =>
      getStreamExercises(
        activeSubject,
        isGuidedSimActive ? 'scexp' : activeStream,
      ),
    [activeSubject, activeStream, isGuidedSimActive],
  );
  const safeExerciseIdx = Math.min(exerciseIdx, visibleExercises.length - 1) as 0 | 1 | 2;
  const activeExercise = visibleExercises[safeExerciseIdx] ?? visibleExercises[0];
  const exerciseKey = `${activeSubject.id}-e${activeExercise.exerciseNumber}`;
  const isRevealed = Boolean(revealedMap[exerciseKey]);

  const activeSegment =
    timerSegments.find((s) => s.id === activeTimerSegId) ?? timerSegments[0];

  // Reset timer segment cleanly when stream changes
  useEffect(() => {
    const segs = OFFICIAL_BAC_TIMER_SEGMENTS[activeStream];
    setTimerRunning(false);
    setActiveTimerSegId(segs[0].id);
    setSecondsLeft(segs[0].durationSeconds);
    setExerciseIdx(0);
  }, [activeStream]);

  // Live 1-second exam countdown ticker (free_practice mode)
  useEffect(() => {
    if (!timerRunning || isGuidedSimActive) return;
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
  }, [timerRunning, isGuidedSimActive]);

  // Live 1-second guided simulation countdown ticker
  useEffect(() => {
    if (!isGuidedSimActive || !simState.running || simState.phase === 'debrief') {
      return;
    }
    const id = window.setInterval(() => {
      setSimState((prev) => tickTimedSimulation(prev, 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [isGuidedSimActive, simState.running, simState.phase]);

  // Keep displayed subject & exercise synced with the active guided simulation phase
  useEffect(() => {
    if (!isGuidedSimActive) return;
    if (simState.phase === 'ex1_45m') {
      setSubjectIdx(simState.chosenSubjectIdx);
      setExerciseIdx(0);
    } else if (simState.phase === 'ex2_75m') {
      setSubjectIdx(simState.chosenSubjectIdx);
      setExerciseIdx(1);
    } else if (simState.phase === 'ex3_120m') {
      setSubjectIdx(simState.chosenSubjectIdx);
      setExerciseIdx(2);
    }
  }, [isGuidedSimActive, simState.phase, simState.chosenSubjectIdx]);

  const handleLaunchSimMode = (mode: TimedSimMode) => {
    tts.stop();
    setTimerRunning(false);
    const nextB = (subjectIdx + 1) % MORAFIK_MOCK_SUBJECTS.length;
    setSimState(
      createInitialTimedSimulation(mode, {
        subjectAIdx: subjectIdx,
        subjectBIdx: nextB,
        chosenSubjectIdx: subjectIdx,
        autoStart: false,
      }),
    );
    if (mode === 'sprint_ex1_45m') setExerciseIdx(0);
    else if (mode === 'sprint_ex2_75m') setExerciseIdx(1);
    else if (mode === 'sprint_ex3_120m') setExerciseIdx(2);
  };

  const simChoiceEval = useMemo(
    () => evaluateTwoSubjectChoice(simState.choiceInput),
    [simState.choiceInput],
  );
  const simPart3Urgent = isPart3UrgentAlertActive(simState);
  const simDebrief = useMemo(
    () => (simState.phase === 'debrief' ? computeSimulationDebrief(simState) : null),
    [simState],
  );

  const handleSelectTimerSegment = (segId: BacTimerSegmentId) => {
    const seg = timerSegments.find((s) => s.id === segId);
    if (!seg) return;
    setTimerRunning(false);
    setActiveTimerSegId(seg.id);
    setSecondsLeft(seg.durationSeconds);
    if (
      seg.linkedExerciseIdx !== null &&
      seg.linkedExerciseIdx < visibleExercises.length
    ) {
      setExerciseIdx(seg.linkedExerciseIdx);
    }
  };

  const maxVisiblePoints = useMemo(
    () => visibleExercises.reduce((sum, ex) => sum + ex.points, 0),
    [visibleExercises],
  );

  const rawVisibleScore = useMemo(
    () => visibleExercises.reduce((sum, ex) => sum + getExerciseScore(ex, checkedMap), 0),
    [visibleExercises, checkedMap],
  );

  const subjectScore = useMemo(() => {
    if (activeStream === 'scexp') {
      return getSubjectScore(activeSubject, checkedMap);
    }
    return maxVisiblePoints > 0
      ? Math.round((rawVisibleScore / maxVisiblePoints) * 20 * 100) / 100
      : 0;
  }, [activeStream, activeSubject, checkedMap, maxVisiblePoints, rawVisibleScore]);

  const subjectHasAnyChecked = useMemo(
    () =>
      visibleExercises.some((ex) =>
        ex.rubricItems.some((item) => Boolean(checkedMap[item.id])),
      ),
    [visibleExercises, checkedMap],
  );

  const activeExerciseScore = useMemo(
    () => getExerciseScore(activeExercise, checkedMap),
    [activeExercise, checkedMap],
  );

  const handleSelectSubject = (idx: number) => {
    tts.stop();
    setSubjectIdx(idx);
    setExerciseIdx(0);
  };

  const handleSelectExercise = (idx: 0 | 1 | 2) => {
    tts.stop();
    setExerciseIdx(idx);
    const matchingSeg = timerSegments.find((s) => s.linkedExerciseIdx === idx);
    if (matchingSeg && matchingSeg.id !== activeTimerSegId) {
      setTimerRunning(false);
      setActiveTimerSegId(matchingSeg.id);
      setSecondsLeft(matchingSeg.durationSeconds);
    }
  };

  const toggleRubricItem = (itemId: string) => {
    setCheckedMap((prev) => {
      const next = { ...prev, [itemId]: !prev[itemId] };
      if (!next[itemId]) {
        delete next[itemId];
      }
      saveCheckedRubrics(next);
      return next;
    });
  };

  const handleResetSubject = () => {
    tts.stop();
    setCheckedMap((prev) => {
      const next = { ...prev };
      for (const ex of activeSubject.exercises) {
        for (const item of ex.rubricItems) {
          delete next[item.id];
        }
      }
      saveCheckedRubrics(next);
      return next;
    });
  };

  const handleToggleSpeech = () => {
    void tts.toggle(buildMorafikExerciseSpeechText(activeExercise));
  };

  const scorePercent = Math.min(100, Math.round((subjectScore / 20) * 100));

  return (
    <div
      data-testid="morafik-mock-exams-panel"
      className="min-w-0 max-w-full space-y-3"
    >
      {/* Guided Timed Exam Simulation Mode Bar (Full 4h30 + Focused Exercise Sprints + Free Browse) */}
      <div
        data-testid="morafik-sim-mode-bar"
        className="space-y-3 rounded-xl border border-teal-300/80 bg-teal-50/45 p-3.5 dark:border-teal-500/35 dark:bg-teal-950/20"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white dark:bg-teal-500 dark:text-slate-950">
              <Clock className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-xs font-extrabold text-stone-950 sm:text-sm dark:text-white">
                أوضاع المحاكاة الزمنية الحقيقية للبكالوريا (4سا30 أو تمرين مركّز)
              </h3>
              <p className="text-[11px] font-semibold text-stone-600 dark:text-slate-300">
                اختر امتحاناً أبيض كاملاً (30 د اختيار + 45 د ت1 + 1سا15 ت2 + 2سا00 ت3) أو سباق تمرين واحد بالتوقيت الرسمي.
              </p>
            </div>
          </div>

          <div
            role="group"
            aria-label="أوضاع المحاكاة الزمنية"
            className="flex flex-wrap items-center gap-1.5"
          >
            <button
              type="button"
              data-testid="sim-launch-full-bac"
              aria-pressed={simState.mode === 'full_bac_4h30'}
              onClick={() => handleLaunchSimMode('full_bac_4h30')}
              className={`min-h-[34px] cursor-pointer rounded-lg border px-3 py-1 text-xs font-extrabold transition-colors ${
                simState.mode === 'full_bac_4h30'
                  ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                  : 'border-teal-300 bg-white text-teal-900 hover:bg-teal-50 dark:border-teal-500/40 dark:bg-slate-900 dark:text-teal-200 dark:hover:bg-slate-800'
              }`}
            >
              محاكاة باك كاملة (4سا30)
            </button>
            <button
              type="button"
              data-testid="sim-sprint-ex1"
              aria-pressed={simState.mode === 'sprint_ex1_45m'}
              onClick={() => handleLaunchSimMode('sprint_ex1_45m')}
              className={`min-h-[34px] cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-extrabold transition-colors ${
                simState.mode === 'sprint_ex1_45m'
                  ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                  : 'border-stone-300 bg-white text-stone-800 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              ت1 (45 د)
            </button>
            <button
              type="button"
              data-testid="sim-sprint-ex2"
              aria-pressed={simState.mode === 'sprint_ex2_75m'}
              onClick={() => handleLaunchSimMode('sprint_ex2_75m')}
              className={`min-h-[34px] cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-extrabold transition-colors ${
                simState.mode === 'sprint_ex2_75m'
                  ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                  : 'border-stone-300 bg-white text-stone-800 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              ت2 (1سا15)
            </button>
            <button
              type="button"
              data-testid="sim-sprint-ex3"
              aria-pressed={simState.mode === 'sprint_ex3_120m'}
              onClick={() => handleLaunchSimMode('sprint_ex3_120m')}
              className={`min-h-[34px] cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-extrabold transition-colors ${
                simState.mode === 'sprint_ex3_120m'
                  ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                  : 'border-stone-300 bg-white text-stone-800 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              ت3 (2سا00)
            </button>
            <button
              type="button"
              data-testid="sim-mode-free"
              aria-pressed={simState.mode === 'free_practice'}
              onClick={() => handleLaunchSimMode('free_practice')}
              className={`min-h-[34px] cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-extrabold transition-colors ${
                simState.mode === 'free_practice'
                  ? 'border-stone-900 bg-stone-900 text-white dark:border-slate-200 dark:bg-slate-100 dark:text-slate-950'
                  : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              تصفح حرّ
            </button>
          </div>
        </div>

        {/* Active Guided Simulation Workspace (Stepper + Live Clock + Phase 0 Choice / Part III Guard / Debrief) */}
        {isGuidedSimActive && (
          <div className="space-y-3 border-t border-teal-200/80 pt-3 dark:border-teal-500/30">
            {/* 4-Phase Official Timeline Stepper for Full BAC 4h30 */}
            {simState.mode === 'full_bac_4h30' && (
              <ol
                data-testid="sim-phase-stepper"
                className="grid grid-cols-2 gap-1.5 sm:grid-cols-5"
              >
                {FULL_BAC_PHASES_SCEXP.map((spec) => {
                  const isCurrent = simState.phase === spec.id;
                  const phaseOrder: Record<string, number> = {
                    choice_30m: 0,
                    ex1_45m: 1,
                    ex2_75m: 2,
                    ex3_120m: 3,
                    debrief: 4,
                  };
                  const isDone = phaseOrder[simState.phase] > spec.order;
                  return (
                    <li
                      key={spec.id}
                      className={`rounded-lg border px-2.5 py-1.5 text-right text-[11px] transition-colors ${
                        isCurrent
                          ? 'border-teal-700 bg-teal-700 font-extrabold text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                          : isDone
                            ? 'border-emerald-300 bg-emerald-50 font-bold text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-950/35 dark:text-emerald-200'
                            : 'border-stone-200 bg-white font-semibold text-stone-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400'
                      }`}
                    >
                      <span className="block truncate">
                        {spec.order + 1}. {spec.shortLabelAr}
                      </span>
                      <span className="block text-[10px] opacity-85 tabular-nums">
                        {spec.durationMinutes >= 60
                          ? `${Math.floor(spec.durationMinutes / 60)}سا${spec.durationMinutes % 60 ? `${spec.durationMinutes % 60}` : '00'}`
                          : `${spec.durationMinutes} د`}
                        {isDone ? ' · ✓' : ''}
                      </span>
                    </li>
                  );
                })}
                <li
                  className={`rounded-lg border px-2.5 py-1.5 text-right text-[11px] transition-colors ${
                    simState.phase === 'debrief'
                      ? 'border-teal-700 bg-teal-700 font-extrabold text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                      : 'border-stone-200 bg-white font-semibold text-stone-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400'
                  }`}
                >
                  <span className="block truncate">5. الحصيلة و /20</span>
                  <span className="block text-[10px] opacity-85">التصحيح الذاتي</span>
                </li>
              </ol>
            )}

            {/* Live Countdown Clock & Phase Controls */}
            {simState.phase !== 'debrief' && (() => {
              const activeSpec = getPhaseSpec(simState.phase);
              const nextBtnLabel =
                simState.mode !== 'full_bac_4h30'
                  ? 'إنهاء المحاكاة ← عرض الحصيلة والتنقيط'
                  : simState.phase === 'ex1_45m'
                    ? 'أنهيتُ ت1 ← الانتقال إلى ت2 (1سا15)'
                    : simState.phase === 'ex2_75m'
                      ? 'أنهيتُ ت2 ← الانتقال إلى ت3 (2سا00)'
                      : 'إنهاء الامتحان ← عرض الحصيلة والتنقيط';

              return (
                <div className="flex flex-col gap-2.5 rounded-xl border border-stone-200 bg-white p-3 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900">
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        data-testid="sim-live-clock"
                        dir="ltr"
                        className={`font-mono text-xl font-extrabold tabular-nums ${
                          simState.phaseSecondsLeft <= activeSpec.durationSeconds * 0.15 ||
                          simPart3Urgent
                            ? 'text-rose-700 dark:text-rose-400'
                            : 'text-stone-950 dark:text-white'
                        }`}
                      >
                        {formatCountdownClock(simState.phaseSecondsLeft)}
                      </span>
                      <span className="text-xs font-extrabold text-teal-800 dark:text-teal-300">
                        {activeSpec.labelAr}
                      </span>
                      {simState.phase !== 'choice_30m' && (
                        <span className="rounded-md bg-stone-100 px-2 py-0.5 text-[11px] font-extrabold text-stone-700 dark:bg-slate-800 dark:text-slate-200">
                          الموضوع {MORAFIK_MOCK_SUBJECTS[simState.chosenSubjectIdx]?.subjectNumber ?? 1}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] font-semibold leading-relaxed text-stone-600 dark:text-slate-400">
                      {activeSpec.strategyTipAr}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="sim-start-pause"
                      onClick={() =>
                        setSimState((prev) => ({ ...prev, running: !prev.running }))
                      }
                      className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-lg bg-teal-700 px-3 py-1 text-xs font-extrabold text-white hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950"
                    >
                      {simState.running ? (
                        <>
                          <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>إيقاف مؤقت</span>
                        </>
                      ) : (
                        <>
                          <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                          <span>ابدأ المؤقّت</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      data-testid="sim-reset-phase"
                      onClick={() =>
                        setSimState((prev) =>
                          prev.phase === 'debrief'
                            ? prev
                            : {
                                ...prev,
                                running: false,
                                phaseSecondsLeft: getPhaseSpec(prev.phase).durationSeconds,
                              },
                        )
                      }
                      className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-extrabold text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>تصفير</span>
                    </button>

                    {simState.phase !== 'choice_30m' && (
                      <button
                        type="button"
                        data-testid="sim-advance-phase"
                        onClick={() =>
                          setSimState((prev) => advanceTimedSimulationPhase(prev))
                        }
                        className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-lg border border-teal-600/50 bg-teal-50 px-3 py-1 text-xs font-extrabold text-teal-900 hover:bg-teal-100 dark:border-teal-400/50 dark:bg-teal-950/50 dark:text-teal-200"
                      >
                        <span>{nextBtnLabel}</span>
                        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* PHASE 0: Mandatory 30-Min Full Reading of Subject A & B + Priority Choice (Ex3 -> Ex2 -> Ex1) */}
            {simState.phase === 'choice_30m' && (() => {
              const subjA =
                MORAFIK_MOCK_SUBJECTS[simState.subjectAIdx] ?? MORAFIK_MOCK_SUBJECTS[0];
              const subjB =
                MORAFIK_MOCK_SUBJECTS[simState.subjectBIdx] ?? MORAFIK_MOCK_SUBJECTS[1];

              const updateChoiceInput = (
                patch: Partial<TimedSimulationState['choiceInput']>,
              ) => {
                setSimState((prev) => ({
                  ...prev,
                  choiceInput: { ...prev.choiceInput, ...patch },
                }));
              };

              const handlePickPair = (side: SubjectSide, nextIdx: number) => {
                setSimState((prev) => {
                  const otherIdx =
                    side === 'A'
                      ? nextIdx === prev.subjectBIdx
                        ? (nextIdx + 1) % MORAFIK_MOCK_SUBJECTS.length
                        : prev.subjectBIdx
                      : nextIdx === prev.subjectAIdx
                        ? (nextIdx + 1) % MORAFIK_MOCK_SUBJECTS.length
                        : prev.subjectAIdx;
                  return {
                    ...prev,
                    subjectAIdx: side === 'A' ? nextIdx : otherIdx,
                    subjectBIdx: side === 'B' ? nextIdx : otherIdx,
                    choiceInput: {
                      readSubjectA: false,
                      readSubjectB: false,
                      ex3Vote: null,
                      ex2Vote: null,
                      ex1Vote: null,
                    },
                  };
                });
              };

              return (
                <div
                  data-testid="sim-choice-phase"
                  className="space-y-3 rounded-xl border border-teal-300/80 bg-white p-3.5 dark:border-teal-500/35 dark:bg-slate-900"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-extrabold text-teal-950 sm:text-sm dark:text-teal-200">
                        الخطوة الإلزامية الأولى (30 دقيقة): اقرأ الموضوعين كاملاً ثم فاضِل بالأولوية ت3 ← ت2 ← ت1
                      </h4>
                      <p className="text-[11px] font-semibold text-stone-600 dark:text-slate-400">
                        ممنوع حسم الاختيار من التمرين الأول فقط! بعد الاعتماد، سينتقل المؤقت تلقائياً لتحرير التمرين الأول (45 د) بالترتيب الأمثل.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
                      <select
                        aria-label="الموضوع المقترح أ"
                        value={simState.subjectAIdx}
                        onChange={(e) => handlePickPair('A', Number(e.target.value))}
                        className="max-w-full min-w-0 rounded-lg border border-stone-300 bg-stone-50 px-2 py-1 text-xs font-extrabold text-stone-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      >
                        {MORAFIK_MOCK_SUBJECTS.map((s, idx) => (
                          <option key={s.id} value={idx}>
                            الموضوع أ: رقم {s.subjectNumber}
                          </option>
                        ))}
                      </select>
                      <span className="text-stone-400">مقابل</span>
                      <select
                        aria-label="الموضوع المقترح ب"
                        value={simState.subjectBIdx}
                        onChange={(e) => handlePickPair('B', Number(e.target.value))}
                        className="max-w-full min-w-0 rounded-lg border border-stone-300 bg-stone-50 px-2 py-1 text-xs font-extrabold text-stone-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      >
                        {MORAFIK_MOCK_SUBJECTS.map((s, idx) => (
                          <option key={s.id} value={idx}>
                            الموضوع ب: رقم {s.subjectNumber}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Step A: Side-by-Side Full Reading Cards + Mandatory Reading Checkboxes */}
                  <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                    {(
                      [
                        {
                          side: 'A' as const,
                          subj: subjA,
                          read: simState.choiceInput.readSubjectA,
                          toggle: () =>
                            updateChoiceInput({
                              readSubjectA: !simState.choiceInput.readSubjectA,
                            }),
                        },
                        {
                          side: 'B' as const,
                          subj: subjB,
                          read: simState.choiceInput.readSubjectB,
                          toggle: () =>
                            updateChoiceInput({
                              readSubjectB: !simState.choiceInput.readSubjectB,
                            }),
                        },
                      ] as const
                    ).map(({ side, subj, read, toggle }) => (
                      <div
                        key={side}
                        className={`flex flex-col justify-between space-y-2 rounded-xl border p-3 ${
                          read
                            ? 'border-emerald-400 bg-emerald-50/40 dark:border-emerald-500/45 dark:bg-emerald-950/20'
                            : 'border-stone-200 bg-stone-50/70 dark:border-slate-800 dark:bg-slate-950/50'
                        }`}
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-extrabold text-stone-950 dark:text-white">
                              الموضوع {side === 'A' ? 'أ' : 'ب'} · النموذج رقم {subj.subjectNumber}
                            </span>
                            <span className="text-[11px] font-bold text-teal-700 dark:text-teal-300">
                              20 نقطة (5 + 7 + 8)
                            </span>
                          </div>
                          <div className="space-y-1.5 text-[11px]">
                            {[subj.exercises[2], subj.exercises[1], subj.exercises[0]].map(
                              (ex) => (
                                <div
                                  key={ex.exerciseNumber}
                                  className="rounded-lg border border-stone-200/80 bg-white p-2 dark:border-slate-800 dark:bg-slate-900"
                                >
                                  <div className="flex items-center justify-between gap-1 font-extrabold text-teal-800 dark:text-teal-300">
                                    <span>
                                      ت{ex.exerciseNumber} ({ex.points} ن) · {ex.unitLabelAr}
                                    </span>
                                  </div>
                                  <p className="mt-0.5 font-bold text-stone-900 dark:text-slate-100">
                                    {ex.titleAr}
                                  </p>
                                  <p className="mt-0.5 line-clamp-2 text-stone-600 dark:text-slate-400">
                                    {ex.contextAr}
                                  </p>
                                </div>
                              ),
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          data-testid={`sim-read-${side}`}
                          aria-pressed={read}
                          onClick={toggle}
                          className={`flex min-h-[38px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-extrabold transition-colors ${
                            read
                              ? 'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-400 dark:bg-emerald-500 dark:text-slate-950'
                              : 'border-stone-300 bg-white text-stone-800 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                          }`}
                        >
                          {read ? (
                            <CheckSquare className="h-4 w-4 shrink-0" aria-hidden="true" />
                          ) : (
                            <Square className="h-4 w-4 shrink-0" aria-hidden="true" />
                          )}
                          <span>
                            أتممتُ قراءة الموضوع {side === 'A' ? 'أ' : 'ب'} كاملاً
                          </span>
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Step B: Enforced Priority Evaluation (Ex3 8pts -> Ex2 7pts -> Ex1 5pts) */}
                  <div className="space-y-1.5">
                    {(
                      [
                        {
                          key: 'ex3Vote' as const,
                          idPrefix: 'ex3',
                          exIdx: 2,
                          labelAr: 'الأولوية 1 (الحاسمة) · أي التمرينين الثالثين (8 ن) أتقنه أفضل؟',
                        },
                        {
                          key: 'ex2Vote' as const,
                          idPrefix: 'ex2',
                          exIdx: 1,
                          labelAr: 'الأولوية 2 · أي التمرينين الثانيين (7 ن) أوضح في استغلال الوثائق؟',
                        },
                        {
                          key: 'ex1Vote' as const,
                          idPrefix: 'ex1',
                          exIdx: 0,
                          labelAr: 'الأولوية 3 · أي التمرينين الأولين (5 ن) أضمن لنص علمي كامل؟',
                        },
                      ] as const
                    ).map((row) => {
                      const exA = subjA.exercises[row.exIdx];
                      const exB = subjB.exercises[row.exIdx];
                      const currentVote = simState.choiceInput[row.key];
                      return (
                        <div
                          key={row.key}
                          className="rounded-lg border border-stone-200 bg-stone-50/70 p-2.5 dark:border-slate-800 dark:bg-slate-950/50"
                        >
                          <p className="mb-1.5 text-[11px] font-extrabold text-teal-800 dark:text-teal-300">
                            {row.labelAr}
                          </p>
                          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                            <button
                              type="button"
                              data-testid={`sim-vote-${row.idPrefix}-A`}
                              aria-pressed={currentVote === 'A'}
                              onClick={() => updateChoiceInput({ [row.key]: 'A' })}
                              className={`cursor-pointer rounded-lg border p-2 text-right text-xs transition-colors ${
                                currentVote === 'A'
                                  ? 'border-teal-700 bg-teal-50 font-extrabold text-teal-950 dark:border-teal-400 dark:bg-teal-950/50 dark:text-teal-100'
                                  : 'border-stone-200 bg-white font-semibold text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                              }`}
                            >
                              الموضوع أ (رقم {subjA.subjectNumber}): {exA.unitLabelAr} — {exA.titleAr}
                            </button>
                            <button
                              type="button"
                              data-testid={`sim-vote-${row.idPrefix}-B`}
                              aria-pressed={currentVote === 'B'}
                              onClick={() => updateChoiceInput({ [row.key]: 'B' })}
                              className={`cursor-pointer rounded-lg border p-2 text-right text-xs transition-colors ${
                                currentVote === 'B'
                                  ? 'border-teal-700 bg-teal-50 font-extrabold text-teal-950 dark:border-teal-400 dark:bg-teal-950/50 dark:text-teal-100'
                                  : 'border-stone-200 bg-white font-semibold text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                              }`}
                            >
                              الموضوع ب (رقم {subjB.subjectNumber}): {exB.unitLabelAr} — {exB.titleAr}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Step C: Weighted Verdict & Commit to Start Writing Ex1 (45 min) */}
                  <div className="space-y-2 rounded-xl border border-teal-200/80 bg-teal-50/55 p-3 dark:border-teal-500/35 dark:bg-teal-950/30">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
                      <span className="text-teal-950 dark:text-teal-100">
                        {simChoiceEval.rationaleAr}
                      </span>
                      <span className="text-stone-700 tabular-nums dark:text-slate-300">
                        أ: {simChoiceEval.pointsA} ن · ب: {simChoiceEval.pointsB} ن
                      </span>
                    </div>

                    {simChoiceEval.missingRequirementsAr.length > 0 && (
                      <p className="text-[11px] font-bold text-amber-800 dark:text-amber-300">
                        لاستكمال بروتوكول الـ 30 د قبل البدء: {simChoiceEval.missingRequirementsAr.join(' · ')}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <button
                        type="button"
                        data-testid="sim-commit-choice"
                        disabled={!simChoiceEval.isCompleteForCommit}
                        onClick={() => {
                          if (!simChoiceEval.recommendedSide) return;
                          setSimState((prev) =>
                            commitSubjectAndStartEx1(prev, simChoiceEval.recommendedSide!),
                          );
                        }}
                        className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-45 dark:bg-teal-500 dark:text-slate-950"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                        <span>
                          {simChoiceEval.recommendedSide
                            ? `اعتماد الموضوع ${simChoiceEval.recommendedSide === 'A' ? 'أ' : 'ب'} وبدء تحرير التمرين 1 (45 د)`
                            : 'أتمم القراءة والتقييم لاعتماد الموضوع وبدء التمرين 1 (45 د)'}
                        </span>
                      </button>

                      {simChoiceEval.isCompleteForCommit && simChoiceEval.recommendedSide && (
                        <button
                          type="button"
                          onClick={() => {
                            const alt: SubjectSide =
                              simChoiceEval.recommendedSide === 'A' ? 'B' : 'A';
                            setSimState((prev) => commitSubjectAndStartEx1(prev, alt));
                          }}
                          className="inline-flex min-h-[38px] cursor-pointer items-center gap-1 rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-bold text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                        >
                          <span>
                            أو اعتمد الموضوع {simChoiceEval.recommendedSide === 'A' ? 'ب' : 'أ'} وابدأ بـ ت1
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* PHASE 3 (ex3_120m): Mandatory Part III (الحصيلة التركيبية) 25-Min Completion Guard */}
            {simState.phase === 'ex3_120m' && (
              <div
                data-testid="sim-part3-guard"
                className={`flex flex-wrap items-center justify-between gap-2.5 rounded-xl border p-3 transition-colors ${
                  simState.part3Completed
                    ? 'border-emerald-400 bg-emerald-50/70 dark:border-emerald-500/45 dark:bg-emerald-950/30'
                    : simPart3Urgent
                      ? 'border-rose-500 bg-rose-50/90 dark:border-rose-400 dark:bg-rose-950/45'
                      : 'border-amber-300/90 bg-amber-50/75 dark:border-amber-500/40 dark:bg-amber-950/30'
                }`}
              >
                <div className="flex items-start gap-2">
                  {simState.part3Completed ? (
                    <CheckCircle2
                      className="mt-0.5 h-4.5 w-4.5 shrink-0 text-emerald-700 dark:text-emerald-300"
                      aria-hidden="true"
                    />
                  ) : (
                    <AlertTriangle
                      className={`mt-0.5 h-4.5 w-4.5 shrink-0 ${
                        simPart3Urgent
                          ? 'text-rose-700 dark:text-rose-300'
                          : 'text-amber-700 dark:text-amber-300'
                      }`}
                      aria-hidden="true"
                    />
                  )}
                  <div className="text-xs">
                    <p className="font-extrabold text-stone-950 dark:text-white">
                      {simState.part3Completed
                        ? 'ممتاز! أكّدت إتمام الجزء الثالث (الحصيلة التركيبية) قبل انتهاء الوقت.'
                        : simPart3Urgent
                          ? 'إنذار عاجل (آخر 25 دقيقة): انتقل فوراً لتحرير الجزء الثالث (الحصيلة التركيبية) قبل تسليم الورقة!'
                          : 'حارس الجزء الثالث (الحصيلة التركيبية): احجز آخر 25 دقيقة من التمرين 3 إلزامياً لإنجاز المخطط أو النص التركيبي.'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  data-testid="sim-part3-done-toggle"
                  aria-pressed={simState.part3Completed}
                  onClick={() =>
                    setSimState((prev) => ({
                      ...prev,
                      part3Completed: !prev.part3Completed,
                    }))
                  }
                  className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-extrabold transition-colors ${
                    simState.part3Completed
                      ? 'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-400 dark:bg-emerald-500 dark:text-slate-950'
                      : 'border-amber-400 bg-white text-amber-950 hover:bg-amber-100/70 dark:border-amber-500/50 dark:bg-slate-900 dark:text-amber-200'
                  }`}
                >
                  {simState.part3Completed ? (
                    <CheckSquare className="h-4 w-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <Square className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>أتممتُ الجزء الثالث (الحصيلة التركيبية)</span>
                </button>
              </div>
            )}

            {/* PHASE 4: Timing & Strategy Debrief Report */}
            {simState.phase === 'debrief' && simDebrief && (
              <div
                data-testid="sim-debrief-panel"
                className="space-y-3 rounded-xl border border-teal-300 bg-white p-4 dark:border-teal-500/40 dark:bg-slate-900"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-extrabold text-stone-950 dark:text-white">
                      حصيلة المحاكاة الزمنية وإدارة وقت الامتحان
                    </h4>
                    <p className="text-xs font-semibold text-teal-800 dark:text-teal-300">
                      {simDebrief.strategyVerdictAr}
                    </p>
                  </div>
                  <span className="rounded-lg bg-stone-100 px-3 py-1 font-mono text-xs font-extrabold text-stone-900 tabular-nums dark:bg-slate-800 dark:text-white">
                    المستهلك: {formatCountdownClock(simDebrief.totalElapsedSeconds)} /{' '}
                    {formatCountdownClock(simDebrief.totalBudgetSeconds)}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {simDebrief.phases.map((row) => (
                    <div
                      key={row.phaseId}
                      className="flex items-center justify-between gap-2 rounded-lg border border-stone-200 bg-stone-50/70 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-950/50"
                    >
                      <span className="font-extrabold text-stone-800 dark:text-slate-200">
                        {row.labelAr}
                      </span>
                      <span
                        dir="ltr"
                        className="font-mono font-bold text-teal-800 tabular-nums dark:text-teal-300"
                      >
                        {formatCountdownClock(row.elapsedSeconds)} /{' '}
                        {formatCountdownClock(row.budgetSeconds)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    data-testid="sim-debrief-grade-btn"
                    onClick={() => {
                      const nextRevealed: Record<string, boolean> = { ...revealedMap };
                      for (const ex of activeSubject.exercises) {
                        nextRevealed[`${activeSubject.id}-e${ex.exerciseNumber}`] = true;
                      }
                      setRevealedMap(nextRevealed);
                      handleLaunchSimMode('free_practice');
                    }}
                    className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-extrabold text-white hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950"
                  >
                    <Eye className="h-4 w-4" aria-hidden="true" />
                    <span>كشف التصحيح وحساب علامتي على 20 الآن</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLaunchSimMode('full_bac_4h30')}
                    className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-extrabold text-stone-800 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>بدء محاكاة جديدة (4سا30)</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Book Attribution & Live /20 Score Summary (visible outside Phase 0 reading studio) */}
      {(!isGuidedSimActive || simState.phase !== 'choice_30m') && (
      <>
      <div className="space-y-3 rounded-xl border border-stone-200 bg-stone-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
        <div className="flex flex-wrap items-start justify-between gap-2.5">
          <div className="min-w-0">
            <h3 className="text-sm font-extrabold text-stone-950 sm:text-base dark:text-white">
              محاكي المواضيع الكاملة للبكالوريا ({streamMeta.labelAr} · {streamMeta.examDurationAr})
            </h3>
            <p className="mt-0.5 text-xs text-stone-500 dark:text-slate-400">
              {activeStream === 'scexp'
                ? `${MORAFIK_META.bookTitleAr} · ${streamMeta.summaryAr}`
                : `المُرافق في علوم الطبيعة والحياة (3 ثانوي ${streamMeta.labelAr}) · ${streamMeta.summaryAr}`}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-left">
              <div
                data-testid="morafik-subject-score"
                className="text-base font-extrabold text-teal-800 tabular-nums dark:text-teal-300"
              >
                {formatPoints(subjectScore)} / 20
              </div>
              <div className="text-[11px] font-bold text-stone-500 dark:text-slate-400">
                {getMentionLabel(subjectScore, subjectHasAnyChecked)}
              </div>
            </div>

            {subjectHasAnyChecked && (
              <button
                type="button"
                data-testid="morafik-reset-subject-btn"
                onClick={handleResetSubject}
                className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-extrabold text-stone-700 transition-colors hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>تصفير الموضوع</span>
              </button>
            )}
          </div>
        </div>

        {/* Visual /20 Progress Bar */}
        <div
          className="h-2 w-full overflow-hidden rounded-full bg-stone-200 dark:bg-slate-700"
          role="progressbar"
          aria-valuenow={scorePercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="نسبة العلامة الذاتية في الموضوع"
        >
          <div
            className="h-full rounded-full bg-teal-700 transition-all duration-200 dark:bg-teal-400"
            style={{ width: `${scorePercent}%` }}
          />
        </div>

        {/* 6-Subject Selector Strip (hidden during locked Full BAC 4h30 writing phases) */}
        {simState.mode !== 'full_bac_4h30' && (
          <div
            role="tablist"
            aria-label="اختر الموضوع المقترح"
            className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-6"
          >
            {MORAFIK_MOCK_SUBJECTS.map((subj, idx) => {
              const isActive = idx === subjectIdx;
              const sScore = getSubjectScore(subj, checkedMap);
              return (
                <button
                  key={subj.id}
                  type="button"
                  role="tab"
                  data-testid={`morafik-subject-btn-${subj.subjectNumber}`}
                  aria-selected={isActive}
                  onClick={() => {
                    handleSelectSubject(idx);
                    if (isGuidedSimActive) {
                      setSimState((prev) => ({ ...prev, chosenSubjectIdx: idx }));
                    }
                  }}
                  className={`flex min-h-[42px] cursor-pointer flex-col items-start justify-center rounded-xl border px-3 py-1.5 text-right transition-colors ${
                    isActive
                      ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                      : 'border-stone-200 bg-white text-stone-800 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="text-xs font-extrabold whitespace-nowrap">
                    الموضوع {subj.subjectNumber}
                  </span>
                  <span
                    className={`text-[11px] font-bold tabular-nums ${
                      isActive
                        ? 'text-teal-50 dark:text-slate-900'
                        : 'text-stone-500 dark:text-slate-400'
                    }`}
                  >
                    {sScore > 0 ? `${formatPoints(sScore)} / 20` : '20 نقطة'}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Active Subject Metadata Line (Zero-Pill) */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-200/70 pt-2 text-xs text-stone-600 dark:border-slate-700/70 dark:text-slate-300">
          <span className="font-bold">
            {activeSubject.titleAr} · {activeSubject.themesAr.join(' · ')}
          </span>
          <span className="text-[11px] font-semibold text-stone-500 dark:text-slate-400">
            {activeSubject.sourceNoteAr}
          </span>
        </div>
      </div>

      {/* Legacy Free-Browse Official Chrono (only shown in free_practice so we never show 2 duplicate timers!) */}
      {!isGuidedSimActive && (
      <div
        data-testid="morafik-official-chrono"
        className="space-y-2.5 rounded-xl border border-teal-200/90 bg-white p-3.5 shadow-2xs dark:border-teal-500/30 dark:bg-slate-900"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300">
              <Clock className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-extrabold text-stone-950 dark:text-white">
                مؤقّت البكالوريا الرسمي ({streamMeta.examDurationAr})
              </p>
              <p className="text-[11px] font-semibold text-stone-500 dark:text-slate-400">
                {activeStream === 'scexp'
                  ? '30 د اختيار (ت3←ت2←ت1) + 45 د ت1 (5 ن) + 1سا15 ت2 (7 ن) + 2سا00 ت3 (8 ن)'
                  : '20 د اختيار + 55 د ت1 (8 ن) + 1سا15 ت2 (12 ن) · تمرينان لشعبة رياضيات'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {activeStream === 'scexp' && (
              <button
                type="button"
                data-testid="morafik-choice-protocol-toggle"
                aria-expanded={showChoiceProtocol}
                onClick={() => setShowChoiceProtocol((v) => !v)}
                className={`inline-flex min-h-[32px] cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
                  showChoiceProtocol
                    ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                    : 'border-teal-300 bg-teal-50 text-teal-900 hover:bg-teal-100 dark:border-teal-500/40 dark:bg-teal-500/15 dark:text-teal-200'
                }`}
              >
                <Scale className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>بروتوكول الـ 30 د لاختيار الموضوع</span>
              </button>
            )}

            <span
              data-testid="morafik-active-stream-readout"
              className="inline-flex min-h-[30px] items-center rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-[11px] font-extrabold text-stone-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {streamMeta.shortAr} · {streamMeta.examDurationAr}
            </span>
          </div>
        </div>

        {/* Interactive 30-Min Two-Subject Choice Protocol (Compare Ex3 -> Ex2 -> Ex1, then start Ex1) */}
        {showChoiceProtocol && activeStream === 'scexp' && (() => {
          const subjA = MORAFIK_MOCK_SUBJECTS[compareSubjAIdx] ?? MORAFIK_MOCK_SUBJECTS[0];
          const subjB = MORAFIK_MOCK_SUBJECTS[compareSubjBIdx] ?? MORAFIK_MOCK_SUBJECTS[1];
          const weightMap = { ex3: 8, ex2: 7, ex1: 5 } as const;
          const ptsA =
            (choiceVotes.ex3 === 'A' ? weightMap.ex3 : 0) +
            (choiceVotes.ex2 === 'A' ? weightMap.ex2 : 0) +
            (choiceVotes.ex1 === 'A' ? weightMap.ex1 : 0);
          const ptsB =
            (choiceVotes.ex3 === 'B' ? weightMap.ex3 : 0) +
            (choiceVotes.ex2 === 'B' ? weightMap.ex2 : 0) +
            (choiceVotes.ex1 === 'B' ? weightMap.ex1 : 0);
          const recommendedSide: 'A' | 'B' | null =
            ptsA === 0 && ptsB === 0 ? null : ptsA >= ptsB ? 'A' : 'B';

          const commitChosenSubject = (chosenIdx: number) => {
            tts.stop();
            setSubjectIdx(chosenIdx);
            setExerciseIdx(0); // Always start writing with Ex1 (5 pts / 45 min)!
            const ex1Seg = OFFICIAL_BAC_TIMER_SEGMENTS.scexp.find((s) => s.id === 'ex1');
            if (ex1Seg) {
              setActiveTimerSegId('ex1');
              setSecondsLeft(ex1Seg.durationSeconds);
              setTimerRunning(false);
            }
            setShowChoiceProtocol(false);
          };

          return (
            <div
              data-testid="morafik-choice-protocol-panel"
              className="space-y-2.5 rounded-xl border border-teal-300/80 bg-teal-50/45 p-3 dark:border-teal-500/35 dark:bg-teal-950/25"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-extrabold text-teal-950 dark:text-teal-200">
                    بروتوكول الـ 30 دقيقة الذهبي لاختيار الموضوع (قارن ت3 ← ت2 ← ت1 ثم ابدأ التحرير بـ ت1)
                  </p>
                  <p className="text-[11px] font-semibold text-stone-600 dark:text-slate-300">
                    لا تختَر موضوعك حسب التمرين الأول فقط! احسم أولاً التمرين 3 (8 ن) ثم التمرين 2 (7 ن)، وبعد اختيار الموضوع ابدأ التحرير بالتمرين 1 (45 د).
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                  <select
                    aria-label="الموضوع المقارَن أ"
                    value={compareSubjAIdx}
                    onChange={(e) => {
                      setCompareSubjAIdx(Number(e.target.value));
                      setChoiceVotes({ ex3: null, ex2: null, ex1: null });
                    }}
                    className="max-w-full min-w-0 rounded-lg border border-stone-300 bg-white px-2 py-1 text-xs font-extrabold text-stone-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  >
                    {MORAFIK_MOCK_SUBJECTS.map((s, idx) => (
                      <option key={s.id} value={idx}>
                        الموضوع أ: رقم {s.subjectNumber}
                      </option>
                    ))}
                  </select>
                  <span className="text-stone-500">مقابل</span>
                  <select
                    aria-label="الموضوع المقارَن ب"
                    value={compareSubjBIdx}
                    onChange={(e) => {
                      setCompareSubjBIdx(Number(e.target.value));
                      setChoiceVotes({ ex3: null, ex2: null, ex1: null });
                    }}
                    className="max-w-full min-w-0 rounded-lg border border-stone-300 bg-white px-2 py-1 text-xs font-extrabold text-stone-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  >
                    {MORAFIK_MOCK_SUBJECTS.map((s, idx) => (
                      <option key={s.id} value={idx}>
                        الموضوع ب: رقم {s.subjectNumber}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                {(
                  [
                    { key: 'ex3', exIdx: 2, labelAr: 'المرحلة 1 (الأولوية القصوى) · التمرين 3 (8 ن)' },
                    { key: 'ex2', exIdx: 1, labelAr: 'المرحلة 2 · التمرين 2 (7 ن)' },
                    { key: 'ex1', exIdx: 0, labelAr: 'المرحلة 3 · التمرين 1 (5 ن)' },
                  ] as const
                ).map((step) => {
                  const exA = subjA.exercises[step.exIdx];
                  const exB = subjB.exercises[step.exIdx];
                  return (
                    <div
                      key={step.key}
                      className="rounded-lg border border-stone-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-900"
                    >
                      <p className="mb-1.5 text-[11px] font-extrabold text-teal-800 dark:text-teal-300">
                        {step.labelAr}
                      </p>
                      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                        <button
                          type="button"
                          data-testid={`choice-vote-${step.key}-A`}
                          aria-pressed={choiceVotes[step.key] === 'A'}
                          onClick={() =>
                            setChoiceVotes((prev) => ({ ...prev, [step.key]: 'A' }))
                          }
                          className={`cursor-pointer rounded-lg border p-2 text-right text-xs transition-colors ${
                            choiceVotes[step.key] === 'A'
                              ? 'border-teal-700 bg-teal-50 font-extrabold text-teal-950 dark:border-teal-400 dark:bg-teal-950/50 dark:text-teal-100'
                              : 'border-stone-200 bg-stone-50/70 font-semibold text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-950/50 dark:text-slate-300'
                          }`}
                        >
                          <span className="block text-[10px] font-extrabold text-stone-500 dark:text-slate-400">
                            الموضوع {subjA.subjectNumber} · {exA.unitLabelAr}
                          </span>
                          <span className="line-clamp-1">{exA.titleAr}</span>
                        </button>
                        <button
                          type="button"
                          data-testid={`choice-vote-${step.key}-B`}
                          aria-pressed={choiceVotes[step.key] === 'B'}
                          onClick={() =>
                            setChoiceVotes((prev) => ({ ...prev, [step.key]: 'B' }))
                          }
                          className={`cursor-pointer rounded-lg border p-2 text-right text-xs transition-colors ${
                            choiceVotes[step.key] === 'B'
                              ? 'border-teal-700 bg-teal-50 font-extrabold text-teal-950 dark:border-teal-400 dark:bg-teal-950/50 dark:text-teal-100'
                              : 'border-stone-200 bg-stone-50/70 font-semibold text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-950/50 dark:text-slate-300'
                          }`}
                        >
                          <span className="block text-[10px] font-extrabold text-stone-500 dark:text-slate-400">
                            الموضوع {subjB.subjectNumber} · {exB.unitLabelAr}
                          </span>
                          <span className="line-clamp-1">{exB.titleAr}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-xs font-extrabold text-stone-800 tabular-nums dark:text-slate-200">
                  الترجيح حسب الوزن النقطي: الموضوع {subjA.subjectNumber} ({ptsA} ن) مقابل الموضوع{' '}
                  {subjB.subjectNumber} ({ptsB} ن)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    data-testid="choice-commit-A"
                    onClick={() => commitChosenSubject(compareSubjAIdx)}
                    className={`min-h-[34px] cursor-pointer rounded-lg px-3 py-1 text-xs font-extrabold transition-colors ${
                      recommendedSide === 'A'
                        ? 'bg-teal-700 text-white hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950'
                        : 'border border-stone-300 bg-white text-stone-800 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                    }`}
                  >
                    اعتمد الموضوع {subjA.subjectNumber} وابدأ بـ ت1 (45 د)
                  </button>
                  <button
                    type="button"
                    data-testid="choice-commit-B"
                    onClick={() => commitChosenSubject(compareSubjBIdx)}
                    className={`min-h-[34px] cursor-pointer rounded-lg px-3 py-1 text-xs font-extrabold transition-colors ${
                      recommendedSide === 'B'
                        ? 'bg-teal-700 text-white hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950'
                        : 'border border-stone-300 bg-white text-stone-800 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                    }`}
                  >
                    اعتمد الموضوع {subjB.subjectNumber} وابدأ بـ ت1 (45 د)
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Clickable Official Time Budget Segments */}
        <div
          className={`grid gap-1.5 ${
            timerSegments.length === 4
              ? 'grid-cols-2 sm:grid-cols-4'
              : 'grid-cols-1 sm:grid-cols-3'
          }`}
        >
          {timerSegments.map((seg) => {
            const selected = seg.id === activeSegment.id;
            return (
              <button
                key={seg.id}
                type="button"
                data-testid={`morafik-chrono-seg-${seg.id}`}
                aria-pressed={selected}
                onClick={() => handleSelectTimerSegment(seg.id)}
                className={`flex min-h-[42px] cursor-pointer flex-col items-start justify-center rounded-lg border px-2.5 py-1.5 text-right transition-colors ${
                  selected
                    ? 'border-teal-700 bg-teal-50 text-teal-950 dark:border-teal-400 dark:bg-teal-950/50 dark:text-teal-100'
                    : 'border-stone-200 bg-stone-50/70 text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-300'
                }`}
              >
                <span className="text-[11px] font-extrabold">{seg.shortLabelAr}</span>
                <span className="text-[11px] font-bold text-teal-700 tabular-nums dark:text-teal-300">
                  {seg.durationMinutes >= 60
                    ? `${Math.floor(seg.durationMinutes / 60)} سا ${seg.durationMinutes % 60} د`
                    : `${seg.durationMinutes} د`}
                </span>
              </button>
            );
          })}
        </div>

        {/* Live Countdown Clock + Controls */}
        <div className="flex flex-col gap-2.5 rounded-xl border border-stone-200 bg-stone-50/80 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-950/60">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span
                data-testid="morafik-chrono-clock"
                dir="ltr"
                className={`font-mono text-lg font-extrabold tabular-nums ${
                  secondsLeft <= activeSegment.durationSeconds * 0.15
                    ? 'text-rose-700 dark:text-rose-400'
                    : 'text-stone-950 dark:text-white'
                }`}
              >
                {formatCountdownClock(secondsLeft)}
              </span>
              <span className="truncate text-xs font-extrabold text-teal-800 dark:text-teal-300">
                {activeSegment.labelAr}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] font-semibold text-stone-600 dark:text-slate-400">
              {activeSegment.tipAr}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              data-testid="morafik-chrono-start-pause"
              onClick={() => setTimerRunning((r) => !r)}
              className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-lg bg-teal-700 px-3 py-1 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950"
            >
              {timerRunning ? (
                <>
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>إيقاف مؤقت</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>ابدأ المؤقّت</span>
                </>
              )}
            </button>
            <button
              type="button"
              data-testid="morafik-chrono-reset"
              aria-label="إعادة ضبط مؤقت هذه المرحلة"
              onClick={() => {
                setTimerRunning(false);
                setSecondsLeft(activeSegment.durationSeconds);
              }}
              className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-extrabold text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>تصفير</span>
            </button>
          </div>
        </div>
      </div>
      )}

      {/* Exercise Switcher: 3 Exercises (Sc. Exp: 5 + 7 + 8) or 2 Exercises (Math: Protein + Immunity Core) */}
      <div
        role="tablist"
        aria-label={activeStream === 'scexp' ? 'تمارين الموضوع الثلاثة' : 'تمارين الموضوع لشعبة رياضيات'}
        className={`grid grid-cols-1 gap-2 ${
          visibleExercises.length === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-3'
        }`}
      >
        {visibleExercises.map((ex, idx) => {
          const exIdx = idx as 0 | 1 | 2;
          const isSelected = exIdx === safeExerciseIdx;
          const exScore = getExerciseScore(ex, checkedMap);
          return (
            <button
              key={`${activeSubject.id}-tab-${ex.exerciseNumber}`}
              type="button"
              role="tab"
              data-testid={`morafik-ex-tab-${idx + 1}`}
              aria-selected={isSelected}
              onClick={() => handleSelectExercise(exIdx)}
              className={`flex min-h-[54px] cursor-pointer flex-col items-start justify-between rounded-xl border p-2.5 text-right transition-colors ${
                isSelected
                  ? 'border-stone-900 bg-stone-900 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                  : 'border-stone-200 bg-white text-stone-800 hover:bg-stone-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800/70'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2 text-[11px] font-extrabold tabular-nums">
                <span>
                  التمرين {idx + 1} · {ex.unitLabelAr}
                </span>
                <span>
                  {formatPoints(exScore)} / {ex.points} ن
                </span>
              </div>
              <div
                className={`mt-1 line-clamp-1 text-xs font-bold ${
                  isSelected
                    ? 'text-stone-100 dark:text-slate-800'
                    : 'text-stone-600 dark:text-slate-300'
                }`}
              >
                {ex.titleAr}
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Exercise Workspace */}
      <div className="min-w-0 space-y-3 rounded-xl border border-stone-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs font-extrabold">
          <span className="text-teal-800 tabular-nums dark:text-teal-300">
            التمرين {activeExercise.exerciseNumber} ({activeExercise.points} نقاط) ·{' '}
            {activeExercise.unitLabelAr}
          </span>
          <span className="text-stone-500 tabular-nums dark:text-slate-400">
            علامتك في هذا التمرين: {formatPoints(activeExerciseScore)} / {activeExercise.points}
          </span>
        </div>

        <h4
          data-testid="morafik-active-exercise-title"
          className="text-base font-extrabold leading-relaxed text-stone-950 dark:text-white"
        >
          {activeExercise.titleAr}
        </h4>

        {/* Scientific Context + Unspoiled Raw Multi-Figure Data Tables/Sequences */}
        <div className="space-y-2.5 rounded-xl border border-stone-200 bg-stone-50/70 p-3 text-xs leading-relaxed dark:border-slate-800 dark:bg-slate-800/40">
          <p className="text-stone-800 dark:text-slate-200">
            <strong className="text-stone-950 dark:text-white">السياق العلمي: </strong>
            {activeExercise.contextAr}
          </p>

          {/* Scientific SVG Graph / Oscilloscope + Zoomable Official Arabic Plates */}
          <ManhadjiyaVisualDocumentCard
            bundle={getMorafikExerciseVisual(
              activeSubject.id,
              activeExercise.exerciseNumber,
            )}
            testId="morafik-visual-doc"
          />

          {/* Raw Multi-Figure Quantitative Data (No Spoiled Conclusions!) */}
          {activeExercise.rawFigures && activeExercise.rawFigures.length > 0 ? (
            <div data-testid="morafik-raw-figures" className="space-y-2.5 border-t border-stone-200/70 pt-2.5 dark:border-slate-700/70">
              {activeExercise.rawFigures.map((fig: MockRawFigure, figIdx: number) => (
                <div
                  key={`${exerciseKey}-fig-${figIdx}`}
                  className="overflow-hidden rounded-xl border border-stone-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-900"
                >
                  <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-1.5">
                    <span className="text-[11px] font-extrabold text-teal-800 dark:text-teal-300">
                      {fig.figureLabelAr}
                    </span>
                    <span className="text-[11px] font-bold text-stone-700 dark:text-slate-200">
                      {fig.titleAr}
                    </span>
                  </div>

                  {fig.kind === 'table' ? (
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-right text-[11px]">
                        <thead>
                          <tr className="border-b border-stone-200 bg-stone-50 dark:border-slate-700 dark:bg-slate-800/80">
                            {fig.headersAr.map((h, hIdx) => (
                              <th
                                key={hIdx}
                                className="px-2 py-1.5 font-extrabold text-stone-900 dark:text-white"
                              >
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {fig.rowsAr.map((row, rIdx) => (
                            <tr
                              key={rIdx}
                              className="border-b border-stone-100 last:border-b-0 dark:border-slate-800"
                            >
                              {row.map((cell, cIdx) => (
                                <td
                                  key={cIdx}
                                  className={`px-2 py-1.5 tabular-nums ${
                                    cIdx === 0
                                      ? 'font-extrabold text-stone-900 dark:text-slate-100'
                                      : 'font-semibold text-stone-700 dark:text-slate-300'
                                  }`}
                                >
                                  {cell}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {fig.tracks.map((tr, tIdx) => (
                        <div
                          key={tIdx}
                          className="rounded-lg border border-stone-200/80 bg-stone-50/70 px-2.5 py-1.5 dark:border-slate-800 dark:bg-slate-950/60"
                        >
                          <div className="flex items-center justify-between gap-2 text-[10px] font-extrabold text-stone-500 dark:text-slate-400">
                            <span>{tr.labelAr}</span>
                            {tr.orientationAr && <span dir="ltr">{tr.orientationAr}</span>}
                          </div>
                          <p
                            dir="ltr"
                            className="mt-0.5 overflow-x-auto font-mono text-[11px] font-extrabold text-stone-900 dark:text-teal-200"
                          >
                            {tr.sequence}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  {fig.kind === 'table' && fig.unitNoteAr && (
                    <p className="mt-1.5 text-[10px] font-bold text-stone-500 dark:text-slate-400">
                      {fig.unitNoteAr}
                    </p>
                  )}
                </div>
              ))}

              {/* Hide Pre-Digested Summary Behind Optional Hint Toggle */}
              <div className="pt-0.5">
                <button
                  type="button"
                  data-testid="morafik-toggle-doc-hint-btn"
                  aria-expanded={Boolean(docHintOpenMap[exerciseKey])}
                  onClick={() =>
                    setDocHintOpenMap((prev) => ({
                      ...prev,
                      [exerciseKey]: !prev[exerciseKey],
                    }))
                  }
                  className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-extrabold text-teal-800 hover:underline dark:text-teal-300"
                >
                  {docHintOpenMap[exerciseKey] ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>إخفاء تلميح قراءة الوثائق</span>
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>إظهار تلميح قراءة الوثائق (اختياري بعد المحاولة الذاتية)</span>
                    </>
                  )}
                </button>
                {docHintOpenMap[exerciseKey] && (
                  <p
                    data-testid="morafik-doc-hint-text"
                    className="mt-1.5 rounded-lg border border-amber-200/80 bg-amber-50/70 p-2 text-[11px] font-semibold text-amber-950 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-100"
                  >
                    {activeExercise.documentsSummaryAr}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <p className="border-t border-stone-200/70 pt-2 text-stone-700 dark:border-slate-700/70 dark:text-slate-300">
              <strong className="text-teal-800 dark:text-teal-300">الوثائق والمعطيات التجريبية: </strong>
              {activeExercise.documentsSummaryAr}
            </p>
          )}

          {/* Freedom of Figure Exploitation Order + Control Experiment Reminder (Ex2 & Ex3) */}
          {activeExercise.exerciseNumber >= 2 && (
            <p
              data-testid="morafik-exploitation-freedom-note"
              className="rounded-lg border border-teal-200/80 bg-teal-50/60 px-2.5 py-1.5 text-[11px] font-bold text-teal-950 dark:border-teal-500/30 dark:bg-teal-950/30 dark:text-teal-200"
            >
              تذكير المصحّح: لك حرية اختيار ترتيب استغلال الأشكال (الشكل أ أو ب أو ج أولاً) شرط استغلال كل شكل على حدة، وعدم إهمال التجربة الشاهدة (المرجعية) قبل الربط والتركيب!
            </p>
          )}
        </div>

        {/* Instructions */}
        <div className="space-y-1.5">
          <span className="block text-xs font-extrabold text-stone-700 dark:text-slate-300">
            التعليمات المطلوبة:
          </span>
          <ol className="space-y-1.5">
            {activeExercise.instructionsAr.map((ins, idx) => (
              <li
                key={idx}
                className="rounded-lg border border-stone-200/80 bg-stone-50/40 px-3 py-2 text-xs font-bold leading-relaxed text-stone-900 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-100"
              >
                <span className="ml-1.5 font-extrabold text-teal-700 tabular-nums dark:text-teal-400">
                  {idx + 1}.
                </span>
                {ins}
              </li>
            ))}
          </ol>
        </div>

        {/* Optional Student Scratchpad */}
        <div>
          <label
            htmlFor={`morafik-draft-${exerciseKey}`}
            className="mb-1 block text-xs font-extrabold text-stone-600 dark:text-slate-300"
          >
            مسوّدة إجابتك قبل كشف التصحيح النموذجي (اختياري):
          </label>
          <textarea
            id={`morafik-draft-${exerciseKey}`}
            rows={3}
            value={drafts[exerciseKey] ?? ''}
            onChange={(e) =>
              setDrafts((prev) => ({ ...prev, [exerciseKey]: e.target.value }))
            }
            placeholder="دوّن أهم خطوات الاستغلال والاستدلال هنا ثم قارنها بسلم التنقيط المفصل..."
            className="w-full rounded-xl border border-stone-300 bg-white p-2.5 text-xs leading-relaxed text-stone-900 focus:border-teal-600 focus:outline-none sm:text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>

        {/* Action Row: Reveal Rubric + Audio TTS */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            data-testid="morafik-reveal-rubric-btn"
            onClick={() =>
              setRevealedMap((prev) => ({
                ...prev,
                [exerciseKey]: !prev[exerciseKey],
              }))
            }
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
          >
            {isRevealed ? (
              <>
                <EyeOff className="h-4 w-4" aria-hidden="true" />
                <span>إخفاء التصحيح وسلم التنقيط</span>
              </>
            ) : (
              <>
                <Eye className="h-4 w-4" aria-hidden="true" />
                <span>كشف التصحيح النموذجي وسلم التنقيط ({activeExercise.points} ن)</span>
              </>
            )}
          </button>

          {isRevealed && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleToggleSpeech}
                className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-extrabold text-stone-800 hover:bg-stone-100 dark:hover:bg-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                {tts.isLoading ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-teal-700 dark:text-teal-400" aria-hidden="true" />
                    <span>جاري تحضير الصوت...</span>
                  </>
                ) : tts.isPlaying ? (
                  <>
                    <VolumeX className="h-3.5 w-3.5 text-rose-600" aria-hidden="true" />
                    <span>إيقاف القراءة</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                    <span>استمع للتصحيح النموذجي</span>
                  </>
                )}
              </button>
              {tts.error && (
                <span className="text-[11px] font-bold text-rose-700 dark:text-rose-300">
                  {tts.error}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Interactive Itemized Self-Grading Rubric */}
        {isRevealed && (
          <div
            data-testid="morafik-rubric-box"
            className="space-y-2.5 rounded-xl border border-teal-200 bg-stone-50/60 p-3.5 dark:border-teal-500/30 dark:bg-slate-800/40"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
              <span className="text-stone-900 dark:text-white">
                سلم التنقيط المجزأ — ضع علامة على كل مؤشر أجبت عنه بشكل صحيح:
              </span>
              <span className="text-teal-800 tabular-nums dark:text-teal-300">
                المجموع: {formatPoints(activeExerciseScore)} / {activeExercise.points} ن
              </span>
            </div>

            <div className="space-y-2">
              {activeExercise.rubricItems.map((item) => {
                const isChecked = Boolean(checkedMap[item.id]);
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`morafik-rubric-item-${item.id}`}
                    aria-pressed={isChecked}
                    onClick={() => toggleRubricItem(item.id)}
                    className={`flex w-full cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-right transition-colors ${
                      isChecked
                        ? 'border-emerald-500 bg-emerald-50/80 text-stone-950 dark:border-emerald-400 dark:bg-emerald-500/15 dark:text-white'
                        : 'border-stone-200 bg-white text-stone-800 hover:border-teal-500/60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                    }`}
                  >
                    {isChecked ? (
                      <CheckSquare
                        className="mt-0.5 h-4.5 w-4.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                        aria-hidden="true"
                      />
                    ) : (
                      <Square
                        className="mt-0.5 h-4.5 w-4.5 shrink-0 text-stone-400 dark:text-slate-500"
                        aria-hidden="true"
                      />
                    )}
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="text-xs font-extrabold text-stone-950 dark:text-white">
                          {item.labelAr}
                        </span>
                        <span
                          className={`text-xs font-extrabold tabular-nums ${
                            isChecked
                              ? 'text-emerald-700 dark:text-emerald-300'
                              : 'text-teal-700 dark:text-teal-400'
                          }`}
                        >
                          {isChecked ? 'مكتسب ✓' : 'غير محدد'} · {formatPoints(item.points)} ن
                        </span>
                      </div>
                      <p className="text-xs font-medium leading-relaxed text-stone-700 dark:text-slate-300">
                        {item.modelTextAr}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex justify-end pt-1">
              <BoutonMorchid
                origine={`morafik-${exerciseKey}`}
                label="ناقش هذا التمرين مع كوتش سينا"
                question={`في ${activeSubject.titleAr} (المُرافق) — التمرين ${activeExercise.exerciseNumber} (${activeExercise.titleAr})، اشرح لي بالتفصيل كيفية الحصول على العلامة الكاملة (${activeExercise.points}/${activeExercise.points}) وتجنب الأخطاء الشائعة.`}
              />
            </div>
          </div>
        )}
      </div>
      </>
      )}
    </div>
  );
}
