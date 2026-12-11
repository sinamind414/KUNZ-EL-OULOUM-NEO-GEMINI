// src/lib/wilayaLeaderboard.ts
// Weekly Algerian Wilaya (01-58) & League (Bronze -> Silver -> Gold -> Diamond BAC)
// leaderboard with automatic Sunday 00:00 reset so every new student has a fair shot.

export type LeagueId = 'bronze' | 'silver' | 'gold' | 'diamond_bac';

export interface LeagueMeta {
  id: LeagueId;
  order: number;
  nameAr: string;
  nameFr: string;
  minWeeklyXp: number;
  nextMinWeeklyXp: number | null;
  badgeClass: string;
  accentHex: string;
}

export const BAC_LEAGUES: readonly LeagueMeta[] = [
  {
    id: 'bronze',
    order: 1,
    nameAr: 'الدوري البرونزي',
    nameFr: 'Bronze',
    minWeeklyXp: 0,
    nextMinWeeklyXp: 180,
    badgeClass:
      'border-orange-300 bg-orange-50 text-orange-900 dark:border-orange-500/40 dark:bg-orange-500/15 dark:text-orange-200',
    accentHex: '#c2410c',
  },
  {
    id: 'silver',
    order: 2,
    nameAr: 'الدوري الفضّي',
    nameFr: 'Argent',
    minWeeklyXp: 180,
    nextMinWeeklyXp: 420,
    badgeClass:
      'border-slate-300 bg-slate-100 text-slate-800 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200',
    accentHex: '#64748b',
  },
  {
    id: 'gold',
    order: 3,
    nameAr: 'الدوري الذهبي',
    nameFr: 'Or',
    minWeeklyXp: 420,
    nextMinWeeklyXp: 780,
    badgeClass:
      'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200',
    accentHex: '#d97706',
  },
  {
    id: 'diamond_bac',
    order: 4,
    nameAr: 'دوري الماس BAC',
    nameFr: 'Diamant BAC',
    minWeeklyXp: 780,
    nextMinWeeklyXp: null,
    badgeClass:
      'border-cyan-300 bg-cyan-50 text-cyan-950 dark:border-cyan-400/40 dark:bg-cyan-500/15 dark:text-cyan-200',
    accentHex: '#0891b2',
  },
];

export interface AlgerianWilaya {
  code: string;
  nameAr: string;
}

export const ALGERIAN_WILAYAS: readonly AlgerianWilaya[] = [
  { code: '01', nameAr: 'أدرار' },
  { code: '02', nameAr: 'الشلف' },
  { code: '03', nameAr: 'الأغواط' },
  { code: '04', nameAr: 'أم البواقي' },
  { code: '05', nameAr: 'باتنة' },
  { code: '06', nameAr: 'بجاية' },
  { code: '07', nameAr: 'بسكرة' },
  { code: '08', nameAr: 'بشار' },
  { code: '09', nameAr: 'البليدة' },
  { code: '10', nameAr: 'البويرة' },
  { code: '11', nameAr: 'تمنراست' },
  { code: '12', nameAr: 'تبسة' },
  { code: '13', nameAr: 'تلمسان' },
  { code: '14', nameAr: 'تيارت' },
  { code: '15', nameAr: 'تيزي وزو' },
  { code: '16', nameAr: 'الجزائر' },
  { code: '17', nameAr: 'الجلفة' },
  { code: '18', nameAr: 'جيجل' },
  { code: '19', nameAr: 'سطيف' },
  { code: '20', nameAr: 'سعيدة' },
  { code: '21', nameAr: 'سكيكدة' },
  { code: '22', nameAr: 'سيدي بلعباس' },
  { code: '23', nameAr: 'عنابة' },
  { code: '24', nameAr: 'قالمة' },
  { code: '25', nameAr: 'قسنطينة' },
  { code: '26', nameAr: 'المدية' },
  { code: '27', nameAr: 'مستغانم' },
  { code: '28', nameAr: 'المسيلة' },
  { code: '29', nameAr: 'معسكر' },
  { code: '30', nameAr: 'ورقلة' },
  { code: '31', nameAr: 'وهران' },
  { code: '32', nameAr: 'البيض' },
  { code: '33', nameAr: 'إليزي' },
  { code: '34', nameAr: 'برج بوعريريج' },
  { code: '35', nameAr: 'بومرداس' },
  { code: '36', nameAr: 'الطارف' },
  { code: '37', nameAr: 'تندوف' },
  { code: '38', nameAr: 'تيسمسيلت' },
  { code: '39', nameAr: 'الوادي' },
  { code: '40', nameAr: 'خنشلة' },
  { code: '41', nameAr: 'سوق أهراس' },
  { code: '42', nameAr: 'تيبازة' },
  { code: '43', nameAr: 'ميلة' },
  { code: '44', nameAr: 'عين الدفلى' },
  { code: '45', nameAr: 'النعامة' },
  { code: '46', nameAr: 'عين تموشنت' },
  { code: '47', nameAr: 'غرداية' },
  { code: '48', nameAr: 'غليزان' },
  { code: '49', nameAr: 'تيميمون' },
  { code: '50', nameAr: 'برج باجي مختار' },
  { code: '51', nameAr: 'أولاد جلال' },
  { code: '52', nameAr: 'بني عباس' },
  { code: '53', nameAr: 'عين صالح' },
  { code: '54', nameAr: 'عين قزام' },
  { code: '55', nameAr: 'تقرت' },
  { code: '56', nameAr: 'جانت' },
  { code: '57', nameAr: 'المغير' },
  { code: '58', nameAr: 'المنيعة' },
];

export function getWilayaByCode(code: string): AlgerianWilaya {
  return ALGERIAN_WILAYAS.find((w) => w.code === code) ?? ALGERIAN_WILAYAS[15]; // 16 الجزائر
}

export interface WeekWindowInfo {
  /** Sunday-anchored ISO date key (YYYY-MM-DD of the most recent Sunday) */
  weekId: string;
  weekStartIso: string;
  daysUntilSundayReset: number;
  hoursUntilSundayReset: number;
  resetCountdownAr: string;
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Computes the Sunday-to-Saturday Algerian school-week window.
 * Resets automatically every Sunday at 00:00 local time.
 */
export function getCurrentWeekWindow(now = new Date()): WeekWindowInfo {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const dayOfWeek = startOfToday.getDay(); // 0 = Sunday, 6 = Saturday
  const sundayStart = new Date(startOfToday);
  sundayStart.setDate(startOfToday.getDate() - dayOfWeek);

  const nextSunday = new Date(sundayStart);
  nextSunday.setDate(sundayStart.getDate() + 7);

  const msLeft = Math.max(0, nextSunday.getTime() - now.getTime());
  const totalHours = Math.ceil(msLeft / (1000 * 60 * 60));
  const daysLeft = Math.floor(totalHours / 24);
  const hoursLeft = totalHours % 24;

  const weekStartIso = toIsoDate(sundayStart);
  const resetCountdownAr =
    daysLeft > 0
      ? `يتجدّد يوم الأحد بعد ${daysLeft} يوم و${hoursLeft} سا`
      : `يتجدّد يوم الأحد بعد ${Math.max(1, hoursLeft)} ساعة`;

  return {
    weekId: weekStartIso,
    weekStartIso,
    daysUntilSundayReset: daysLeft,
    hoursUntilSundayReset: hoursLeft,
    resetCountdownAr,
  };
}

export function getLeagueForWeeklyXp(weeklyXp: number): LeagueMeta {
  const safe = Math.max(0, Math.round(weeklyXp));
  let league = BAC_LEAGUES[0];
  for (const item of BAC_LEAGUES) {
    if (safe >= item.minWeeklyXp) {
      league = item;
    }
  }
  return league;
}

export interface LeaderboardEntry {
  id: string;
  nameAr: string;
  wilayaCode: string;
  wilayaNameAr: string;
  weeklyXp: number;
  streakDays: number;
  rank: number;
  isCurrentUser: boolean;
  inPromotionZone: boolean;
}

export interface WilayaLeaderboardSnapshot {
  week: WeekWindowInfo;
  wilaya: AlgerianWilaya;
  league: LeagueMeta;
  nextLeague: LeagueMeta | null;
  xpToNextLeague: number;
  userRank: number;
  totalCompetitors: number;
  entries: LeaderboardEntry[];
}

const ALGERIAN_PEER_NAMES = [
  'ياسمين ب.',
  'أمين م.',
  'إيناس ك.',
  'يوسف ز.',
  'مريم ش.',
  'إسلام د.',
  'سارة ح.',
  'بلال ن.',
  'نور الهدى ع.',
  'رياض ل.',
  'آية ط.',
  'أنس ق.',
  'هديل ر.',
  'وليد س.',
  'ملاك ف.',
  'زكريا و.',
];

function deterministicHash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Builds a deterministic weekly leaderboard for the student's chosen Wilaya & League,
 * merging their live weekly XP and highlighting the Top-3 promotion zone.
 */
export function buildWilayaLeaderboard(input: {
  wilayaCode: string;
  studentName: string;
  weeklyXp: number;
  streakDays: number;
  now?: Date;
}): WilayaLeaderboardSnapshot {
  const now = input.now ?? new Date();
  const week = getCurrentWeekWindow(now);
  const wilaya = getWilayaByCode(input.wilayaCode);
  const league = getLeagueForWeeklyXp(input.weeklyXp);
  const nextLeague = BAC_LEAGUES.find((l) => l.order === league.order + 1) ?? null;
  const xpToNextLeague = nextLeague ? Math.max(0, nextLeague.minWeeklyXp - input.weeklyXp) : 0;

  // Scale peer XP smoothly inside the student's current league bracket and day of week
  const dayFactor = Math.min(1, (now.getDay() + 1) / 7); // grows naturally Sun -> Sat
  const bracketMin = league.minWeeklyXp;
  const bracketSpan = (league.nextMinWeeklyXp ?? league.minWeeklyXp + 420) - bracketMin;

  const baseSeed = `${week.weekId}::${wilaya.code}::${league.id}`;
  const peers: Omit<LeaderboardEntry, 'rank' | 'inPromotionZone'>[] = [];
  const usedNames = new Set<string>();

  for (let i = 0; i < 7; i += 1) {
    const h = deterministicHash(`${baseSeed}::peer-${i}`);
    let nameIdx = h % ALGERIAN_PEER_NAMES.length;
    while (usedNames.has(ALGERIAN_PEER_NAMES[nameIdx])) {
      nameIdx = (nameIdx + 1) % ALGERIAN_PEER_NAMES.length;
    }
    const nameAr = ALGERIAN_PEER_NAMES[nameIdx];
    usedNames.add(nameAr);

    // Spread peers across 15%..92% of the league bracket so student can climb visibly with each drill
    const slotRatio = 0.14 + (i / 7) * 0.72 + ((h % 13) / 100);
    const peerXp = Math.max(
      15,
      Math.round((bracketMin + bracketSpan * slotRatio * (0.55 + 0.45 * dayFactor)) / 5) * 5,
    );
    const peerStreak = Math.max(1, (h % 14) + 1);

    peers.push({
      id: `peer-${wilaya.code}-${league.id}-${i}`,
      nameAr,
      wilayaCode: wilaya.code,
      wilayaNameAr: wilaya.nameAr,
      weeklyXp: peerXp,
      streakDays: peerStreak,
      isCurrentUser: false,
    });
  }

  const combined: Omit<LeaderboardEntry, 'rank' | 'inPromotionZone'>[] = [
    ...peers,
    {
      id: 'current-student',
      nameAr: input.studentName.trim() || 'أنت (بطل الباك)',
      wilayaCode: wilaya.code,
      wilayaNameAr: wilaya.nameAr,
      weeklyXp: Math.max(0, Math.round(input.weeklyXp)),
      streakDays: Math.max(0, Math.round(input.streakDays)),
      isCurrentUser: true,
    },
  ];

  combined.sort((a, b) => {
    if (b.weeklyXp !== a.weeklyXp) return b.weeklyXp - a.weeklyXp;
    if (a.isCurrentUser !== b.isCurrentUser) return a.isCurrentUser ? -1 : 1;
    return b.streakDays - a.streakDays;
  });

  const entries: LeaderboardEntry[] = combined.map((row, idx) => ({
    ...row,
    rank: idx + 1,
    inPromotionZone: idx < 3 && nextLeague !== null,
  }));

  const userRow = entries.find((e) => e.isCurrentUser)!;

  return {
    week,
    wilaya,
    league,
    nextLeague,
    xpToNextLeague,
    userRank: userRow.rank,
    totalCompetitors: entries.length,
    entries,
  };
}
