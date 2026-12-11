// src/lib/bacTimedSimulationEngine.ts
// Pure, framework-agnostic state machine for realistic Algerian BAC SVT Timed Exam Simulations:
// - Full 4h30 Sciences Expérimentales simulation:
//     Phase 0: 30 min mandatory reading of BOTH Subject 1 & Subject 2 + priority evaluation (Ex3 -> Ex2 -> Ex1)
//     Phase 1: 45 min writing Exercise 1 (5 pts) — optimal writing order (start with Ex1!)
//     Phase 2: 1h15 (75 min) writing Exercise 2 (7 pts)
//     Phase 3: 2h00 (120 min) writing Exercise 3 (8 pts) with Part III (الحصيلة التركيبية) 25-min completion guard
//     Phase 4: Timing & Strategy Debrief + /20 self-grading
// - Plus Focused Single-Exercise Timed Sprints (45 min Ex1 / 1h15 Ex2 / 2h00 Ex3).

export type TimedSimMode =
  | 'free_practice'
  | 'full_bac_4h30'
  | 'sprint_ex1_45m'
  | 'sprint_ex2_75m'
  | 'sprint_ex3_120m';

export type TimedSimPhaseId =
  | 'choice_30m'
  | 'ex1_45m'
  | 'ex2_75m'
  | 'ex3_120m'
  | 'debrief';

export interface TimedSimPhaseSpec {
  id: Exclude<TimedSimPhaseId, 'debrief'>;
  order: number;
  labelAr: string;
  shortLabelAr: string;
  durationMinutes: number;
  durationSeconds: number;
  linkedExerciseIdx: 0 | 1 | 2 | null;
  pointsWeight: number | null;
  strategyTipAr: string;
}

export const FULL_BAC_PHASES_SCEXP: readonly TimedSimPhaseSpec[] = [
  {
    id: 'choice_30m',
    order: 0,
    labelAr: 'مرحلة اختيار الموضوع (30 د)',
    shortLabelAr: 'اختيار الموضوع',
    durationMinutes: 30,
    durationSeconds: 30 * 60,
    linkedExerciseIdx: null,
    pointsWeight: null,
    strategyTipAr:
      'اقرأ الموضوعين كاملاً بتمعّن، وقارن وفق أولوية التنقيط: التمرين 3 (8 ن) ← التمرين 2 (7 ن) ← التمرين 1 (5 ن).',
  },
  {
    id: 'ex1_45m',
    order: 1,
    labelAr: 'تحرير التمرين الأول — 5 ن (45 د)',
    shortLabelAr: 'ت1 (45 د)',
    durationMinutes: 45,
    durationSeconds: 45 * 60,
    linkedExerciseIdx: 0,
    pointsWeight: 5,
    strategyTipAr:
      'الترتيب الأمثل للتحرير: ابدأ بالتمرين الأول (5 ن) لضمان النقاط السريعة، ثم خصّص 20 د للنص العلمي (مقدمة + إشكالية + عرض + خاتمة).',
  },
  {
    id: 'ex2_75m',
    order: 2,
    labelAr: 'تحرير التمرين الثاني — 7 ن (1سا15)',
    shortLabelAr: 'ت2 (1سا15)',
    durationMinutes: 75,
    durationSeconds: 75 * 60,
    linkedExerciseIdx: 1,
    pointsWeight: 7,
    strategyTipAr:
      'استغل كل شكل بدقة (وصف قياسي + استنتاج جزئي)، ثم اربط بين الأشكال في فقرة تركيبية متماسكة.',
  },
  {
    id: 'ex3_120m',
    order: 3,
    labelAr: 'تحرير التمرين الثالث — 8 ن (2سا00)',
    shortLabelAr: 'ت3 (2سا00)',
    durationMinutes: 120,
    durationSeconds: 120 * 60,
    linkedExerciseIdx: 2,
    pointsWeight: 8,
    strategyTipAr:
      'وزّع الساعتين بصرامة: 30 د للجزء الأول + 65 د للجزء الثاني (استغلال + تركيب + مصادقة) + 25 د محجوزة إلزامياً للجزء الثالث (الحصيلة التركيبية).',
  },
] as const;

export const FULL_BAC_TOTAL_SECONDS = FULL_BAC_PHASES_SCEXP.reduce(
  (sum, p) => sum + p.durationSeconds,
  0,
); // 16200s = 270 min = 4h30

/** Alert student to immediately move to Part III (الحصيلة التركيبية) once <= 25 min remain in Ex3. */
export const PART3_ALERT_REMAINING_SECONDS = 25 * 60;

export type SubjectSide = 'A' | 'B';

export interface TwoSubjectChoiceInput {
  readSubjectA: boolean;
  readSubjectB: boolean;
  /** Priority 1 (8 pts) */
  ex3Vote: SubjectSide | null;
  /** Priority 2 (7 pts) */
  ex2Vote: SubjectSide | null;
  /** Priority 3 (5 pts) */
  ex1Vote: SubjectSide | null;
}

export interface TwoSubjectChoiceResult {
  pointsA: number;
  pointsB: number;
  recommendedSide: SubjectSide | null;
  tieBrokenByPriority: boolean;
  isCompleteForCommit: boolean;
  missingRequirementsAr: string[];
  rationaleAr: string;
}

export const EXERCISE_PRIORITY_WEIGHTS = {
  ex3: 8,
  ex2: 7,
  ex1: 5,
} as const;

/**
 * Evaluates Subject A vs Subject B during the mandatory 30-min reading phase.
 * Strictly enforces:
 * 1) Full reading of BOTH subjects (readSubjectA && readSubjectB)
 * 2) Priority evaluation order: Ex3 (8 pts) -> Ex2 (7 pts) -> Ex1 (5 pts)
 * 3) Tie-breaking strictly in favor of Ex3 > Ex2 > Ex1
 */
export function evaluateTwoSubjectChoice(
  input: TwoSubjectChoiceInput,
): TwoSubjectChoiceResult {
  const missingRequirementsAr: string[] = [];
  if (!input.readSubjectA) missingRequirementsAr.push('إتمام قراءة الموضوع أ كاملاً');
  if (!input.readSubjectB) missingRequirementsAr.push('إتمام قراءة الموضوع ب كاملاً');
  if (!input.ex3Vote) missingRequirementsAr.push('تقييم الأولوية 1: التمرين 3 (8 ن)');
  if (!input.ex2Vote) missingRequirementsAr.push('تقييم الأولوية 2: التمرين 2 (7 ن)');
  if (!input.ex1Vote) missingRequirementsAr.push('تقييم الأولوية 3: التمرين 1 (5 ن)');

  const pointsA =
    (input.ex3Vote === 'A' ? EXERCISE_PRIORITY_WEIGHTS.ex3 : 0) +
    (input.ex2Vote === 'A' ? EXERCISE_PRIORITY_WEIGHTS.ex2 : 0) +
    (input.ex1Vote === 'A' ? EXERCISE_PRIORITY_WEIGHTS.ex1 : 0);
  const pointsB =
    (input.ex3Vote === 'B' ? EXERCISE_PRIORITY_WEIGHTS.ex3 : 0) +
    (input.ex2Vote === 'B' ? EXERCISE_PRIORITY_WEIGHTS.ex2 : 0) +
    (input.ex1Vote === 'B' ? EXERCISE_PRIORITY_WEIGHTS.ex1 : 0);

  let recommendedSide: SubjectSide | null = null;
  let tieBrokenByPriority = false;

  if (pointsA > pointsB) {
    recommendedSide = 'A';
  } else if (pointsB > pointsA) {
    recommendedSide = 'B';
  } else if (pointsA > 0 || pointsB > 0) {
    tieBrokenByPriority = true;
    recommendedSide = input.ex3Vote ?? input.ex2Vote ?? input.ex1Vote;
  }

  const isCompleteForCommit = missingRequirementsAr.length === 0 && recommendedSide !== null;

  let rationaleAr = 'اقرأ الموضوعين كاملاً وابدأ بمقارنة التمرين 3 (8 ن) أولاً ثم التمرين 2 (7 ن) ثم التمرين 1 (5 ن).';
  if (recommendedSide) {
    const label = recommendedSide === 'A' ? 'الموضوع أ' : 'الموضوع ب';
    if (tieBrokenByPriority) {
      rationaleAr = `تساوى المجموع، وبما أن الأولوية القصوى للتمرين 3 (8 ن) ← التمرين 2 (7 ن)، يُرجَّح اختيار ${label} ثم بدء التحرير مباشرة بالتمرين 1 (45 د).`;
    } else {
      rationaleAr = `الاختيار الأنجح استراتيجياً هو ${label} (${recommendedSide === 'A' ? pointsA : pointsB} ن مقابل ${recommendedSide === 'A' ? pointsB : pointsA} ن) — ابدأ التحرير فوراً بالتمرين 1 (45 د).`;
    }
  }

  return {
    pointsA,
    pointsB,
    recommendedSide,
    tieBrokenByPriority,
    isCompleteForCommit,
    missingRequirementsAr,
    rationaleAr,
  };
}

export interface TimedSimulationState {
  mode: TimedSimMode;
  phase: TimedSimPhaseId;
  running: boolean;
  /** Seconds remaining in the active phase */
  phaseSecondsLeft: number;
  /** Seconds elapsed per phase (recorded even if user finishes early or goes to 0) */
  elapsedByPhase: Record<Exclude<TimedSimPhaseId, 'debrief'>, number>;
  /** Index of Subject A & Subject B being compared in Phase 0 */
  subjectAIdx: number;
  subjectBIdx: number;
  /** Locked chosen subject index once Phase 0 is committed (or selected sprint subject) */
  chosenSubjectIdx: number;
  choiceInput: TwoSubjectChoiceInput;
  /** Whether student confirmed finishing Part III (الحصيلة التركيبية) in Exercise 3 */
  part3Completed: boolean;
}

export function getPhaseSpec(
  phase: Exclude<TimedSimPhaseId, 'debrief'>,
): TimedSimPhaseSpec {
  return (
    FULL_BAC_PHASES_SCEXP.find((p) => p.id === phase) ?? FULL_BAC_PHASES_SCEXP[0]
  );
}

export function createInitialTimedSimulation(
  mode: TimedSimMode,
  options: {
    subjectAIdx?: number;
    subjectBIdx?: number;
    chosenSubjectIdx?: number;
    autoStart?: boolean;
  } = {},
): TimedSimulationState {
  const subjectAIdx = options.subjectAIdx ?? 0;
  const subjectBIdx = options.subjectBIdx ?? (subjectAIdx === 0 ? 1 : 0);
  const chosenSubjectIdx = options.chosenSubjectIdx ?? subjectAIdx;
  const autoStart = Boolean(options.autoStart);

  const emptyElapsed: Record<Exclude<TimedSimPhaseId, 'debrief'>, number> = {
    choice_30m: 0,
    ex1_45m: 0,
    ex2_75m: 0,
    ex3_120m: 0,
  };

  let initialPhase: Exclude<TimedSimPhaseId, 'debrief'> = 'choice_30m';
  if (mode === 'sprint_ex1_45m') initialPhase = 'ex1_45m';
  else if (mode === 'sprint_ex2_75m') initialPhase = 'ex2_75m';
  else if (mode === 'sprint_ex3_120m') initialPhase = 'ex3_120m';

  return {
    mode,
    phase: initialPhase,
    running: autoStart,
    phaseSecondsLeft: getPhaseSpec(initialPhase).durationSeconds,
    elapsedByPhase: emptyElapsed,
    subjectAIdx,
    subjectBIdx,
    chosenSubjectIdx,
    choiceInput: {
      readSubjectA: false,
      readSubjectB: false,
      ex3Vote: null,
      ex2Vote: null,
      ex1Vote: null,
    },
    part3Completed: false,
  };
}

/**
 * Pure 1-second tick transition for the active simulation phase.
 * Never mutates state; stops automatically at 0s so the student sees the time-up banner.
 */
export function tickTimedSimulation(
  state: TimedSimulationState,
  deltaSeconds = 1,
): TimedSimulationState {
  if (!state.running || state.phase === 'debrief' || deltaSeconds <= 0) {
    return state;
  }
  const step = Math.max(1, Math.floor(deltaSeconds));
  const nextLeft = Math.max(0, state.phaseSecondsLeft - step);
  const consumed = state.phaseSecondsLeft - nextLeft;

  return {
    ...state,
    phaseSecondsLeft: nextLeft,
    running: nextLeft > 0 ? state.running : false,
    elapsedByPhase: {
      ...state.elapsedByPhase,
      [state.phase]: state.elapsedByPhase[state.phase] + consumed,
    },
  };
}

/**
 * Commits the chosen subject from Phase 0 (30 min choice) and ALWAYS transitions
 * to Phase 1 (ex1_45m — optimal BAC writing order: Exo 1 first!).
 */
export function commitSubjectAndStartEx1(
  state: TimedSimulationState,
  chosenSide: SubjectSide,
): TimedSimulationState {
  const chosenSubjectIdx = chosenSide === 'A' ? state.subjectAIdx : state.subjectBIdx;
  const ex1Spec = getPhaseSpec('ex1_45m');
  return {
    ...state,
    phase: 'ex1_45m',
    chosenSubjectIdx,
    phaseSecondsLeft: ex1Spec.durationSeconds,
    running: true,
  };
}

/**
 * Advances to the next phase in optimal order:
 * - Full BAC 4h30: choice_30m -> ex1_45m -> ex2_75m -> ex3_120m -> debrief
 * - Focused sprint: active exercise phase -> debrief
 */
export function advanceTimedSimulationPhase(
  state: TimedSimulationState,
): TimedSimulationState {
  if (state.phase === 'debrief') return state;

  if (state.mode !== 'full_bac_4h30') {
    return {
      ...state,
      phase: 'debrief',
      running: false,
      phaseSecondsLeft: 0,
    };
  }

  const order: TimedSimPhaseId[] = [
    'choice_30m',
    'ex1_45m',
    'ex2_75m',
    'ex3_120m',
    'debrief',
  ];
  const idx = order.indexOf(state.phase);
  const nextPhase = order[idx + 1] ?? 'debrief';

  if (nextPhase === 'debrief') {
    return {
      ...state,
      phase: 'debrief',
      running: false,
      phaseSecondsLeft: 0,
    };
  }

  return {
    ...state,
    phase: nextPhase,
    phaseSecondsLeft: getPhaseSpec(nextPhase).durationSeconds,
    running: true,
  };
}

/**
 * Returns true when the student is in Exercise 3 (2h00) and <= 25 min remain
 * without having confirmed completion of Part III (الحصيلة التركيبية).
 */
export function isPart3UrgentAlertActive(state: TimedSimulationState): boolean {
  return (
    state.phase === 'ex3_120m' &&
    !state.part3Completed &&
    state.phaseSecondsLeft <= PART3_ALERT_REMAINING_SECONDS
  );
}

export interface PhaseDebriefRow {
  phaseId: Exclude<TimedSimPhaseId, 'debrief'>;
  labelAr: string;
  budgetSeconds: number;
  elapsedSeconds: number;
  withinBudget: boolean;
}

export interface SimulationDebriefSummary {
  totalBudgetSeconds: number;
  totalElapsedSeconds: number;
  phases: PhaseDebriefRow[];
  part3Completed: boolean;
  strategyVerdictAr: string;
}

export function computeSimulationDebrief(
  state: TimedSimulationState,
): SimulationDebriefSummary {
  const includedPhases: readonly TimedSimPhaseSpec[] =
    state.mode === 'full_bac_4h30'
      ? FULL_BAC_PHASES_SCEXP
      : state.mode === 'sprint_ex1_45m'
        ? [getPhaseSpec('ex1_45m')]
        : state.mode === 'sprint_ex2_75m'
          ? [getPhaseSpec('ex2_75m')]
          : state.mode === 'sprint_ex3_120m'
            ? [getPhaseSpec('ex3_120m')]
            : FULL_BAC_PHASES_SCEXP;

  const phases: PhaseDebriefRow[] = includedPhases.map((spec) => {
    const elapsed = state.elapsedByPhase[spec.id] ?? 0;
    return {
      phaseId: spec.id,
      labelAr: spec.labelAr,
      budgetSeconds: spec.durationSeconds,
      elapsedSeconds: elapsed,
      withinBudget: elapsed <= spec.durationSeconds,
    };
  });

  const totalBudgetSeconds = phases.reduce((s, p) => s + p.budgetSeconds, 0);
  const totalElapsedSeconds = phases.reduce((s, p) => s + p.elapsedSeconds, 0);

  const includesEx3 = includedPhases.some((p) => p.id === 'ex3_120m');
  let strategyVerdictAr =
    'إدارة زمنية منضبطة — انتقل الآن إلى شبكة التنقيط الذاتي أسفله لحساب علامتك الدقيقة على 20.';
  if (includesEx3 && !state.part3Completed) {
    strategyVerdictAr =
      'تنبيه استراتيجي: لم تؤكّد إتمام الجزء الثالث (الحصيلة التركيبية) في التمرين 3 — في الامتحان الرسمي احجز آخر 25 دقيقة إلزامياً لإتمامه قبل تسليم الورقة!';
  } else if (state.mode === 'full_bac_4h30' && state.part3Completed) {
    strategyVerdictAr =
      'انضباط مثالي على إيقاع الباك الرسمي (30 د اختيار + 45 د ت1 + 1سا15 ت2 + 2سا00 ت3) مع إتمام الجزء الثالث في وقته!';
  }

  return {
    totalBudgetSeconds,
    totalElapsedSeconds,
    phases,
    part3Completed: state.part3Completed,
    strategyVerdictAr,
  };
}
