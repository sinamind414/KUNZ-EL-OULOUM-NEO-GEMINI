// src/lib/gamificationEngine.ts
// Healthy-dopamine gamification engine for Kunz El Ouloum BAC SVT:
// - 5 Official BAC Ranks (مبتدئ -> مقبول -> جيّد -> جيّد جداً -> ممتاز)
// - XP & Weekly XP (automatically resets every Sunday 00:00 for fair competition)
// - QCM Combo multipliers (x3 / x5)
// - Friday Weekly Boss Mystery Chest with permanent secret reward vault
// - Zeigarnik "Almost-Full Bar" mastery nudges (80% unit mastery & next rank)
// - Estimated BAC Grade (/20)

import type { CurriculumProgress, UnitId } from './curriculumEngine';
import { CAHIER_FLASHCARDS, OFFICIAL_UNITS } from './cahierCorpus';
import {
  computeRadarAverageScore,
  getWeeklyCheckpointProgress,
  type UserMethodoState,
} from './methodoEngine';
import { getCurrentWeekWindow } from './wilayaLeaderboard';
import { STUDENT_LEVEL_TIERS } from './studentLevel';

export type BacRankId =
  | 'beginner'
  | 'consigne_hunter'
  | 'doc_expert'
  | 'project_20'
  | 'excellence';

export interface BacRankMeta {
  id: BacRankId;
  level: number;
  titleAr: string;
  subtitleAr: string;
  minXp: number;
  nextXp: number | null;
  accentHex: string;
  badgeClasses: string;
}

/**
 * VAGUE 4 (v4-2 · UX-02) — ÉCHELLE XP UNIQUE.
 *
 * `STUDENT_LEVEL_TIERS` (src/lib/studentLevel.ts) est l'UNIQUE source de vérité
 * des paliers XP (0 / 200 / 600 / 1200 / 2200). `BAC_RANKS` en est DÉRIVÉ :
 * mêmes seuils, mêmes mentions, mêmes couleurs de blason. Un élève affiche donc
 * exactement le même rang partout dans l'application (hub `تقدّمي`, carte de
 * rang, classement de wilaya…).
 */
const BAC_RANK_IDS: readonly BacRankId[] = [
  'beginner',
  'consigne_hunter',
  'doc_expert',
  'project_20',
  'excellence',
];

/** Traitement « flavor » (sous-titre + classes du badge) par rang. */
const BAC_RANK_FLAVOR: Record<
  BacRankId,
  { subtitleAr: string; badgeClasses: string }
> = {
  beginner: {
    subtitleAr: 'انطلاقة المنهجية السليمة',
    badgeClasses:
      'border-stone-300 bg-stone-100 text-stone-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200',
  },
  consigne_hunter: {
    subtitleAr: 'تفكّك الأفعال الأدائية بدقة',
    badgeClasses:
      'border-teal-300 bg-teal-50 text-teal-900 dark:border-teal-500/40 dark:bg-teal-500/15 dark:text-teal-200',
  },
  doc_expert: {
    subtitleAr: 'استغلال المنحنيات والربط المنطقي',
    badgeClasses:
      'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200',
  },
  project_20: {
    subtitleAr: 'جاهز للعلامة الكاملة في البكالوريا',
    badgeClasses:
      'border-violet-300 bg-violet-50 text-violet-900 dark:border-violet-500/40 dark:bg-violet-500/15 dark:text-violet-200',
  },
  excellence: {
    subtitleAr: 'قمّة الإتقان — مستوى ممتاز',
    badgeClasses:
      'border-yellow-300 bg-yellow-50 text-yellow-900 dark:border-yellow-500/40 dark:bg-yellow-500/15 dark:text-yellow-200',
  },
};

export const BAC_RANKS: readonly BacRankMeta[] = STUDENT_LEVEL_TIERS.map(
  (tier, index) => {
    const id = BAC_RANK_IDS[index];
    const flavor = BAC_RANK_FLAVOR[id];
    const nextTier = STUDENT_LEVEL_TIERS[index + 1];
    return {
      id,
      level: tier.level,
      titleAr: tier.labelAr,
      subtitleAr: flavor.subtitleAr,
      minXp: tier.minXp,
      nextXp: nextTier ? nextTier.minXp : null,
      accentHex: tier.color,
      badgeClasses: flavor.badgeClasses,
    };
  },
);

export interface MysteryChestReward {
  id: string;
  kind: 'secret_trap' | 'exclusive_prediction';
  kindLabelAr: string;
  titleAr: string;
  unitAr: string;
  summaryAr: string;
  goldenRuleAr: string;
  bonusXp: number;
}

/** Curated variable rewards unlocked inside the Friday Weekly Boss Mystery Chest. */
export const MYSTERY_CHEST_REWARDS: readonly MysteryChestReward[] = [
  {
    id: 'chest_trap_lt4_ltc',
    kind: 'secret_trap',
    kindLabelAr: 'بطاقة الفخ السري للباك',
    titleAr: 'فخ الخلط بين دور LT4 المحوري ودور LTC المنفّذ',
    unitAr: 'الوحدة 4 · المناعة',
    summaryAr:
      'في تصحيح البكالوريا، كتابة «LT4 تقضي على الخلايا المصابة» تُلغي نقطة المسعى فوراً. LT4 لا تُخرّب أبداً؛ بل تفرز IL-2 لتحفيز تكاثر وتمايز LB إلى بلازموسيت وLT8 إلى LTC.',
    goldenRuleAr: 'احفظ السلسلة: LT4 ← IL-2 ← تكاثر وتمايز ← LTC تفرز البرفورين والغرانزيم.',
    bonusXp: 120,
  },
  {
    id: 'chest_pred_enzyme_inhibitor',
    kind: 'exclusive_prediction',
    kindLabelAr: 'توقّع حصري للبكالوريا',
    titleAr: 'موضوع مرجّح: مثبط تنافسي لإنزيم ورمي مع مقارنة البنية الفراغية',
    unitAr: 'الوحدة 3 · النشاط الإنزيمي',
    summaryAr:
      'صيغة التمرين 3 المتكررة بقوة: وثيقة مقارنة بنية الركيزة والدواء، ثم منحنيات Vmax وKm، ثم المصادقة على فرضية التثبيط التنافسي ومخطط تحصيلي في الجزء الثالث.',
    goldenRuleAr: 'التنافسي يرفع Km ويُبقي Vmax ثابتة عند تراكيز عالية من الركيزة.',
    bonusXp: 120,
  },
  {
    id: 'chest_trap_translation_vs_transcription',
    kind: 'secret_trap',
    kindLabelAr: 'بطاقة الفخ السري للباك',
    titleAr: 'فخ التمييز بين تثبيط الاستنساخ وتثبيط الترجمة بالمضادات الحيوية',
    unitAr: 'الوحدة 1 · تركيب البروتين',
    summaryAr:
      'إذا تناقص إشعاع اليوريدين (U) ← المضاد يثبط ARN بوليميراز (الاستنساخ). أما إذا بقي ARNm طبيعياً وتوقف دمج الأحماض الأمينية ← التثبيط في مستوى الريبوزوم (الترجمة).',
    goldenRuleAr: 'اربط دائماً الجزيئة المشعة بالظاهرة: U = استنساخ · حمض أميني مشع = ترجمة.',
    bonusXp: 120,
  },
  {
    id: 'chest_pred_synapse_toxin',
    kind: 'exclusive_prediction',
    kindLabelAr: 'توقّع حصري للبكالوريا',
    titleAr: 'موضوع مرجّح: سمّ عصبي يمنع تحرير الأسيتيل كولين أو يثبّت قنوات Cl-',
    unitAr: 'الوحدة 5 · الاتصال العصبي',
    summaryAr:
      'تحليل تسجيلات PPSE / PPSI مع قياس كمية المبلغ العصبي في الشق المشبكي لإثبات أن الشلل ناجم عن منع تفريغ الحويصلات أو استمرار فرط الاستقطاب بعد المشبكي.',
    goldenRuleAr: 'فرّق بين التشفير بالتواتر قبل المشبك والتشفير بتركيز المبلغ العصبي داخل الشق.',
    bonusXp: 120,
  },
  {
    id: 'chest_trap_complex_task_deduction',
    kind: 'secret_trap',
    kindLabelAr: 'بطاقة الفخ السري للباك',
    titleAr: 'الفخ الخفي في المهمات المركبة: نسيان الاستنتاج الجزئي لكل شكل',
    unitAr: 'مهارة عرضية · التمرين 2 و 3',
    summaryAr:
      'في شبكة التنقيط الرسمية، يُخصص 0.25 إلى 0.5 نقطة لاستنتاج مستقل في نهاية تحليل كل شكل (أ، ب، ج) قبل فقرة الربط. تجميع كل الأشكال في فقرة واحدة يُضيّع علامة الاستغلال.',
    goldenRuleAr: 'لكل شكل = تعريف + وصف مقارن بالشاهد + «ومنه نستنتج أن...».',
    bonusXp: 120,
  },
  {
    id: 'chest_pred_photosynthesis_atp',
    kind: 'exclusive_prediction',
    kindLabelAr: 'توقّع حصري للبكالوريا',
    titleAr: 'موضوع مرجّح: مبيد أعشاب يوقف الكرية المذنبة ATP سينتاز وتأثيره على حلقة كالفن',
    unitAr: 'المجال 2 · التركيب الضوئي',
    summaryAr:
      'وثائق ExAO لتركيز O2 وCO2 في وجود الضوء والظلام مع قياس pH تجويف التيلاكويد لإثبات أن غياب ATP يوقف تجديد RuBP فيتوقف تثبيت CO2.',
    goldenRuleAr: 'أبرز دائماً الاقتران المزدوج: لا كيموحيوية بلا ATP/NADPH ولا كيموضوئية بلا ADP/NADP+.',
    bonusXp: 120,
  },
];

export interface GamificationState {
  totalXp: number;
  weeklyXp: number;
  weekId: string;
  wilayaCode: string;
  studentName: string;
  bestCombo: number;
  soundEnabled: boolean;
  /** Week IDs in which the Friday Weekly Boss Mystery Chest was claimed */
  claimedChestWeeks: string[];
  /** Permanently unlocked reward IDs from Mystery Chests */
  unlockedRewardIds: string[];
  /** Streak milestones already celebrated (7, 14, 30) */
  celebratedMilestones: number[];
}

export interface RankProgressSnapshot {
  currentRank: BacRankMeta;
  nextRank: BacRankMeta | null;
  totalXp: number;
  xpIntoRank: number;
  xpNeededForNext: number;
  progressPercent: number;
}

export interface AlmostFullNudge {
  id: string;
  kind: 'unit_mastery' | 'rank_up';
  titleAr: string;
  detailAr: string;
  ctaLabelAr: string;
  currentPercent: number;
  targetPercent: number;
  remainingCount: number;
  /** Optional legacy UnitId for 1-click navigation to flashcards */
  targetLegacyUnit?: UnitId;
}

export interface WeeklyChestStatus {
  weekId: string;
  isFriday: boolean;
  alreadyClaimedThisWeek: boolean;
  weeklySessionsDone: number;
  weeklySessionsTarget: number;
  bossCompleted: boolean;
  canOpenNow: boolean;
  statusLabelAr: string;
  hintAr: string;
}

const STORAGE_KEY = 'kunz_gamification_v1';

export function createInitialGamificationState(now = new Date()): GamificationState {
  const { weekId } = getCurrentWeekWindow(now);
  return {
    totalXp: 0,
    weeklyXp: 0,
    weekId,
    wilayaCode: '16', // الجزائر العاصمة by default, user can switch to any of 58 wilayas
    studentName: 'بطل الباك',
    bestCombo: 0,
    soundEnabled: true,
    claimedChestWeeks: [],
    unlockedRewardIds: [],
    celebratedMilestones: [],
  };
}

/** Ensures weekly XP resets automatically whenever a new Sunday week begins. */
export function syncWeeklyReset(
  state: GamificationState,
  now = new Date(),
): GamificationState {
  const { weekId } = getCurrentWeekWindow(now);
  if (state.weekId === weekId) return state;
  return {
    ...state,
    weekId,
    weeklyXp: 0,
  };
}

export function hydrateGamificationState(
  raw: Partial<GamificationState> | null | undefined,
  now = new Date(),
): GamificationState {
  const base = createInitialGamificationState(now);
  if (!raw || typeof raw !== 'object') return base;

  const merged: GamificationState = {
    totalXp:
      typeof raw.totalXp === 'number' && Number.isFinite(raw.totalXp) && raw.totalXp >= 0
        ? Math.round(raw.totalXp)
        : base.totalXp,
    weeklyXp:
      typeof raw.weeklyXp === 'number' && Number.isFinite(raw.weeklyXp) && raw.weeklyXp >= 0
        ? Math.round(raw.weeklyXp)
        : base.weeklyXp,
    weekId: typeof raw.weekId === 'string' && raw.weekId.length >= 6 ? raw.weekId : base.weekId,
    wilayaCode:
      typeof raw.wilayaCode === 'string' && /^\d{2}$/.test(raw.wilayaCode)
        ? raw.wilayaCode
        : base.wilayaCode,
    studentName:
      typeof raw.studentName === 'string' && raw.studentName.trim().length > 0
        ? raw.studentName.trim().slice(0, 28)
        : base.studentName,
    bestCombo:
      typeof raw.bestCombo === 'number' && Number.isFinite(raw.bestCombo) && raw.bestCombo >= 0
        ? Math.round(raw.bestCombo)
        : 0,
    soundEnabled: typeof raw.soundEnabled === 'boolean' ? raw.soundEnabled : true,
    claimedChestWeeks: Array.isArray(raw.claimedChestWeeks)
      ? raw.claimedChestWeeks.filter((w): w is string => typeof w === 'string')
      : [],
    unlockedRewardIds: Array.isArray(raw.unlockedRewardIds)
      ? raw.unlockedRewardIds.filter((id): id is string => typeof id === 'string')
      : [],
    celebratedMilestones: Array.isArray(raw.celebratedMilestones)
      ? raw.celebratedMilestones.filter((m): m is number => typeof m === 'number')
      : [],
  };

  return syncWeeklyReset(merged, now);
}

export function loadGamificationState(now = new Date()): GamificationState {
  if (typeof window === 'undefined') return createInitialGamificationState(now);
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialGamificationState(now);
    return hydrateGamificationState(JSON.parse(raw) as Partial<GamificationState>, now);
  } catch {
    return createInitialGamificationState(now);
  }
}

export function saveGamificationState(state: GamificationState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore private mode storage errors
  }
}

export function getRankForXp(totalXp: number): RankProgressSnapshot {
  const safeXp = Math.max(0, Math.round(totalXp));
  let idx = 0;
  for (let i = 0; i < BAC_RANKS.length; i += 1) {
    if (safeXp >= BAC_RANKS[i].minXp) {
      idx = i;
    }
  }
  const currentRank = BAC_RANKS[idx];
  const nextRank = idx + 1 < BAC_RANKS.length ? BAC_RANKS[idx + 1] : null;

  if (!nextRank) {
    return {
      currentRank,
      nextRank: null,
      totalXp: safeXp,
      xpIntoRank: safeXp - currentRank.minXp,
      xpNeededForNext: 0,
      progressPercent: 100,
    };
  }

  const span = nextRank.minXp - currentRank.minXp;
  const into = safeXp - currentRank.minXp;
  const pct = Math.max(0, Math.min(100, Math.round((into / span) * 100)));

  return {
    currentRank,
    nextRank,
    totalXp: safeXp,
    xpIntoRank: into,
    xpNeededForNext: Math.max(0, nextRank.minXp - safeXp),
    progressPercent: pct,
  };
}

/** Returns QCM combo multiplier (x1, x2, x3, x5) and celebratory label when hitting x3 or x5+. */
export function evaluateQcmCombo(consecutiveCorrect: number): {
  multiplier: 1 | 2 | 3 | 5;
  xpEarned: number;
  milestone: 'combo3' | 'combo5' | null;
  labelAr: string | null;
} {
  if (consecutiveCorrect >= 5) {
    return {
      multiplier: 5,
      xpEarned: 45,
      milestone: consecutiveCorrect === 5 || consecutiveCorrect % 5 === 0 ? 'combo5' : null,
      labelAr: `كومبو ×5 أسطوري (${consecutiveCorrect} متتالية)`,
    };
  }
  if (consecutiveCorrect >= 3) {
    return {
      multiplier: 3,
      xpEarned: 30,
      milestone: consecutiveCorrect === 3 ? 'combo3' : null,
      labelAr: `كومبو ×3 مشتعل (${consecutiveCorrect} متتالية)`,
    };
  }
  if (consecutiveCorrect === 2) {
    return {
      multiplier: 2,
      xpEarned: 20,
      milestone: null,
      labelAr: 'سلسلة ×2',
    };
  }
  return {
    multiplier: 1,
    xpEarned: 15,
    milestone: null,
    labelAr: null,
  };
}

export function awardXp(
  prev: GamificationState,
  deltaXp: number,
  options?: { now?: Date; comboCount?: number },
): {
  nextState: GamificationState;
  rankedUpTo: BacRankMeta | null;
  xpAdded: number;
} {
  const synced = syncWeeklyReset(prev, options?.now ?? new Date());
  const xpAdded = Math.max(0, Math.round(deltaXp));
  const beforeRank = getRankForXp(synced.totalXp).currentRank;
  const nextTotal = synced.totalXp + xpAdded;
  const afterRank = getRankForXp(nextTotal).currentRank;
  const rankedUpTo = afterRank.level > beforeRank.level ? afterRank : null;

  const nextBestCombo =
    typeof options?.comboCount === 'number'
      ? Math.max(synced.bestCombo, options.comboCount)
      : synced.bestCombo;

  return {
    nextState: {
      ...synced,
      totalXp: nextTotal,
      weeklyXp: synced.weeklyXp + xpAdded,
      bestCombo: nextBestCombo,
    },
    rankedUpTo,
    xpAdded,
  };
}

/**
 * Evaluates Friday Weekly Boss Mystery Chest unlock state.
 * Unlocks if the student completed a weekly checkpoint, OR reached 3 sessions this week,
 * OR it is Friday with at least 1 active day / session.
 */
export function getWeeklyChestStatus(
  gamification: GamificationState,
  methodoState: UserMethodoState,
  now = new Date(),
): WeeklyChestStatus {
  const synced = syncWeeklyReset(gamification, now);
  const { weekId, weekStartIso } = getCurrentWeekWindow(now);
  const isFriday = now.getDay() === 5;
  const alreadyClaimedThisWeek = synced.claimedChestWeeks.includes(weekId);

  const weeklySessionsDone = methodoState.radar_history.filter(
    (entry) => entry.kind !== 'baseline' && entry.date >= weekStartIso,
  ).length;
  const weeklySessionsTarget = 3;
  const checkpoints = getWeeklyCheckpointProgress(methodoState);
  const bossCompleted = checkpoints.completed > 0;

  const canOpenNow =
    !alreadyClaimedThisWeek &&
    (bossCompleted ||
      weeklySessionsDone >= weeklySessionsTarget ||
      (isFriday && (weeklySessionsDone >= 1 || synced.weeklyXp >= 30)));

  if (alreadyClaimedThisWeek) {
    return {
      weekId,
      isFriday,
      alreadyClaimedThisWeek: true,
      weeklySessionsDone,
      weeklySessionsTarget,
      bossCompleted,
      canOpenNow: false,
      statusLabelAr: 'تم فتح صندوق هذا الأسبوع ✓',
      hintAr: 'جائزتك السرية محفوظة في الخزينة أدناه — يتجدّد الصندوق الأسبوع القادم.',
    };
  }

  if (canOpenNow) {
    return {
      weekId,
      isFriday,
      alreadyClaimedThisWeek: false,
      weeklySessionsDone,
      weeklySessionsTarget,
      bossCompleted,
      canOpenNow: true,
      statusLabelAr: isFriday
        ? 'صندوق الجمعة جاهز للفتح!'
        : 'صندوق تحدّي الأسبوع جاهز للفتح!',
      hintAr:
        'اضغط لفتح الصندوق الغامض والحصول على بطاقة فخ سري للباك أو توقّع حصري + 120 XP.',
    };
  }

  const remaining = Math.max(1, weeklySessionsTarget - weeklySessionsDone);
  return {
    weekId,
    isFriday,
    alreadyClaimedThisWeek: false,
    weeklySessionsDone,
    weeklySessionsTarget,
    bossCompleted,
    canOpenNow: false,
    statusLabelAr: `${weeklySessionsDone}/${weeklySessionsTarget} جلسات لفتح صندوق الجمعة`,
    hintAr: `أتمم ${remaining === 1 ? 'تمريناً واحداً' : `${remaining} تمارين`} منهجية هذا الأسبوع (أو اجتز اختبار نهاية الأسبوع) لفتح الصندوق الغامض.`,
  };
}

/** Opens the Friday Weekly Boss Mystery Chest and unlocks a new secret reward + 120 XP. */
export function claimWeeklyMysteryChest(
  prev: GamificationState,
  now = new Date(),
): {
  nextState: GamificationState;
  reward: MysteryChestReward;
  rankedUpTo: BacRankMeta | null;
} {
  const synced = syncWeeklyReset(prev, now);
  const { weekId } = getCurrentWeekWindow(now);

  // Prefer rewards not yet unlocked; cycle deterministically if all 6 unlocked
  const locked = MYSTERY_CHEST_REWARDS.filter(
    (r) => !synced.unlockedRewardIds.includes(r.id),
  );
  const pool = locked.length > 0 ? locked : MYSTERY_CHEST_REWARDS;
  let hash = 0;
  for (let i = 0; i < weekId.length; i += 1) {
    hash = (hash * 31 + weekId.charCodeAt(i)) >>> 0;
  }
  const reward = pool[(hash + synced.unlockedRewardIds.length) % pool.length];

  const { nextState: xpState, rankedUpTo } = awardXp(synced, reward.bonusXp, { now });

  const claimedChestWeeks = xpState.claimedChestWeeks.includes(weekId)
    ? xpState.claimedChestWeeks
    : [...xpState.claimedChestWeeks, weekId];

  const unlockedRewardIds = xpState.unlockedRewardIds.includes(reward.id)
    ? xpState.unlockedRewardIds
    : [...xpState.unlockedRewardIds, reward.id];

  return {
    nextState: {
      ...xpState,
      claimedChestWeeks,
      unlockedRewardIds,
    },
    reward,
    rankedUpTo,
  };
}

const OFFICIAL_UNIT_TO_LEGACY: Record<number, UnitId> = {
  1: 'u1',
  2: 'u2',
  3: 'u3',
  4: 'u4',
  5: 'u5',
};

let flashcardsByUnitCache: Map<number, typeof CAHIER_FLASHCARDS> | null = null;
function getFlashcardsForUnit(unitId: number): typeof CAHIER_FLASHCARDS {
  if (!flashcardsByUnitCache) {
    flashcardsByUnitCache = new Map();
    for (const card of CAHIER_FLASHCARDS) {
      const list = flashcardsByUnitCache.get(card.unitId);
      if (list) {
        list.push(card);
      } else {
        flashcardsByUnitCache.set(card.unitId, [card]);
      }
    }
  }
  return flashcardsByUnitCache.get(unitId) ?? [];
}

/**
 * Computes high-motivation Zeigarnik "Almost-Full Bar" nudges:
 * - Finds the unit closest to 80% flashcard mastery (e.g. "تبقّى لك بطاقتان فقط لإتقان الوحدة 1 بنسبة 80%")
 * - Finds proximity to the next BAC rank when within reach
 */
export function computeAlmostFullNudges(
  progress: CurriculumProgress,
  gamification: GamificationState,
): AlmostFullNudge[] {
  const nudges: AlmostFullNudge[] = [];
  const masteredSet = new Set(progress.mastered_flashcards);

  // 1. Scan Domain 1 official units (u1..u3 free tier, u4..u5 annual pass) for closest-to-80% bar
  const candidates: Array<{
    unitId: number;
    titleAr: string;
    total: number;
    mastered: number;
    target80: number;
    remaining: number;
    pct: number;
  }> = [];

  for (const unit of OFFICIAL_UNITS.slice(0, 5)) {
    const cards = getFlashcardsForUnit(unit.unitId);
    if (cards.length === 0) continue;
    const mastered = cards.filter((c) => masteredSet.has(c.id)).length;
    const target80 = Math.max(1, Math.ceil(cards.length * 0.8));
    const remaining = Math.max(0, target80 - mastered);
    const pct = Math.round((mastered / cards.length) * 100);
    if (remaining > 0) {
      candidates.push({
        unitId: unit.unitId,
        titleAr: unit.titre,
        total: cards.length,
        mastered,
        target80,
        remaining,
        pct,
      });
    }
  }

  // Prefer a unit where the student already started (highest pct < 80%), else Unit 1 with a motivating micro-goal
  candidates.sort((a, b) => {
    if (b.pct !== a.pct) return b.pct - a.pct;
    return a.remaining - b.remaining;
  });

  const bestUnit = candidates[0];
  if (bestUnit) {
    // If student already made progress, show exact remaining to 80%; otherwise show a micro-milestone (first 5 cards!)
    const isFresh = bestUnit.mastered === 0;
    const microRemaining = isFresh ? Math.min(5, bestUnit.target80) : bestUnit.remaining;
    const unitNoun =
      microRemaining === 1
        ? 'بطاقة واحدة فقط'
        : microRemaining === 2
          ? 'بطاقتان فقط'
          : `${microRemaining} بطاقات فقط`;

    nudges.push({
      id: `nudge-unit-${bestUnit.unitId}`,
      kind: 'unit_mastery',
      titleAr: isFresh
        ? `تبقّى لك ${unitNoun} لإطلاق إتقان الوحدة ${bestUnit.unitId} (${bestUnit.titleAr})`
        : `تبقّى لك ${unitNoun} لإتقان الوحدة ${bestUnit.unitId} (${bestUnit.titleAr}) بنسبة 80%!`,
      detailAr: isFresh
        ? `أتمم أول ${microRemaining} بطاقات فلاش كارد لرفع شريط إتقان الوحدة نحو هدف الـ 80%.`
        : `أنجزت ${bestUnit.mastered} من أصل ${bestUnit.target80} بطاقة مطلوبة لبلوغ مستوى الإتقان (80%).`,
      ctaLabelAr: `أكمل الوحدة ${bestUnit.unitId} الآن`,
      currentPercent: isFresh ? 12 : bestUnit.pct,
      targetPercent: 80,
      remainingCount: microRemaining,
      targetLegacyUnit: OFFICIAL_UNIT_TO_LEGACY[bestUnit.unitId] ?? 'u1',
    });
  }

  // 2. Rank-up Zeigarnik nudge
  const rankSnap = getRankForXp(gamification.totalXp);
  if (rankSnap.nextRank && rankSnap.xpNeededForNext > 0) {
    nudges.push({
      id: `nudge-rank-${rankSnap.nextRank.id}`,
      kind: 'rank_up',
      titleAr: `تبقّى لك ${rankSnap.xpNeededForNext} XP فقط للترقية إلى رتبة «${rankSnap.nextRank.titleAr}»!`,
      detailAr: `رتبتك الحالية: ${rankSnap.currentRank.titleAr} (${rankSnap.progressPercent}% نحو المستوى ${rankSnap.nextRank.level}).`,
      ctaLabelAr: 'اربح XP الآن',
      currentPercent: Math.max(8, rankSnap.progressPercent),
      targetPercent: 100,
      remainingCount: rankSnap.xpNeededForNext,
    });
  }

  return nudges;
}

/**
 * Estimates a realistic BAC SVT grade out of 20 based on the student's
 * 7-skill scientific radar average, completed days, mastered flashcards, and XP rank.
 */
export function computeEstimatedBacGrade(
  methodoState: UserMethodoState,
  curriculumProgress: CurriculumProgress,
  totalXp: number,
): number {
  const radarAvg = computeRadarAverageScore(methodoState.radar_scores); // 25..100
  const masteredRatio = Math.min(
    1,
    curriculumProgress.mastered_flashcards.length / Math.max(1, CAHIER_FLASHCARDS.length * 0.6),
  );
  const daysRatio = Math.min(1, methodoState.completed_days.length / 40);
  const xpRatio = Math.min(1, totalXp / 2000);

  // Weighted formula: Methodology Radar dominates (60%), Knowledge Mastery (20%), Consistency/XP (20%)
  // Maps fresh student (radar ~29%) to ~9.5/20 and strong student (radar 85%+) up to 19.5/20
  const normalized =
    0.6 * (radarAvg / 100) + 0.2 * masteredRatio + 0.1 * daysRatio + 0.1 * xpRatio;
  const rawGrade = 6.5 + normalized * 13.0;
  return Math.max(7.0, Math.min(19.5, Math.round(rawGrade * 2) / 2));
}
