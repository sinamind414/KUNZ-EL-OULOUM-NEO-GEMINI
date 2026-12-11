// src/lib/studentLevel.ts
// Pure 5-level student progression model computed dynamically from existing total XP.
// Does not read or write localStorage and never mutates the underlying XP calculation.

export type StudentLevelNumber = 1 | 2 | 3 | 4 | 5;

export interface StudentLevelTier {
  level: StudentLevelNumber;
  labelAr: string;
  minXp: number;
  maxXp: number | null;
  color: string;
}

export interface StudentLevelInfo {
  level: StudentLevelNumber;
  maxLevel: 5;
  labelAr: string;
  color: string;
  currentXp: number;
  nextLevelXp: number | null;
  remainingXp: number;
  nextLabelAr: string | null;
  progressPercent: number;
}

export const STUDENT_LEVEL_TIERS: readonly StudentLevelTier[] = [
  {
    level: 1,
    labelAr: 'مبتدئ',
    minXp: 0,
    maxXp: 199,
    color: '#64748B',
  },
  {
    level: 2,
    labelAr: 'مقبول',
    minXp: 200,
    maxXp: 599,
    color: '#B45309',
  },
  {
    level: 3,
    labelAr: 'جيّد',
    minXp: 600,
    maxXp: 1199,
    color: '#0E9F6E',
  },
  {
    level: 4,
    labelAr: 'جيّد جداً',
    minXp: 1200,
    maxXp: 2199,
    color: '#2563EB',
  },
  {
    level: 5,
    labelAr: 'ممتاز',
    minXp: 2200,
    maxXp: null,
    color: '#D97706',
  },
] as const;

export function getStudentLevelInfo(xp: number): StudentLevelInfo {
  const safeXp = Number.isFinite(xp) && xp > 0 ? Math.floor(xp) : 0;

  let currentIndex = 0;
  for (let i = STUDENT_LEVEL_TIERS.length - 1; i >= 0; i -= 1) {
    if (safeXp >= STUDENT_LEVEL_TIERS[i].minXp) {
      currentIndex = i;
      break;
    }
  }

  const tier = STUDENT_LEVEL_TIERS[currentIndex];
  const nextTier = STUDENT_LEVEL_TIERS[currentIndex + 1] ?? null;

  if (!nextTier) {
    return {
      level: tier.level,
      maxLevel: 5,
      labelAr: tier.labelAr,
      color: tier.color,
      currentXp: safeXp,
      nextLevelXp: null,
      remainingXp: 0,
      nextLabelAr: null,
      progressPercent: 100,
    };
  }

  const span = nextTier.minXp - tier.minXp;
  const gainedInTier = safeXp - tier.minXp;
  const progressPercent =
    span > 0 ? Math.max(0, Math.min(99, Math.floor((gainedInTier / span) * 100))) : 0;

  return {
    level: tier.level,
    maxLevel: 5,
    labelAr: tier.labelAr,
    color: tier.color,
    currentXp: safeXp,
    nextLevelXp: nextTier.minXp,
    remainingXp: Math.max(0, nextTier.minXp - safeXp),
    nextLabelAr: nextTier.labelAr,
    progressPercent,
  };
}
