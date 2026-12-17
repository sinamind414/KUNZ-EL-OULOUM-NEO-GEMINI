// src/lib/algerianSeasonsEngine.ts
// Pure engine for Vague 3:
// 1. 6 Algerian High-School Calendar Seasons (auto-detected by month/day + optional manual preview).
// 2. Weekly Free Streak Shield ("درع السلسلة المجاني · 1/أسبوع") resetting every ISO week.
// 3. Final 10-Day BAC Sprint ("السبرينت النهائي · آخر 10 أيام") checklist & persistence.

import type { ProgramChapterId } from '../data/nationalProgramData';
import { readEncryptedStorage, writeEncryptedStorage } from './secureLocalStorage';

export type AlgerianSeasonId =
  | 'sprint_devoirs_t1'
  | 'commando_compos_t1'
  | 'camp_hiver'
  | 'sprint_t2_immuno_nerveux'
  | 'operation_bac_blanc'
  | 'sprint_final_10j';

export type SeasonalQuickActionId =
  | 'active_session_15m'
  | 'veille_devoir'
  | 'paper_challenge_25m'
  | 'jour_j_simulator';

export interface AlgerianSeasonMeta {
  id: AlgerianSeasonId;
  order: 1 | 2 | 3 | 4 | 5 | 6;
  windowLabelAr: string;
  titleAr: string;
  shortTitleAr: string;
  missionSummaryAr: string;
  reminderSlotAr: string;
  recommendedChapterId: ProgramChapterId;
  primaryAction: SeasonalQuickActionId;
  primaryCtaAr: string;
  highlightsAr: readonly [string, string, string];
}

export const ALGERIAN_SEASONS: readonly AlgerianSeasonMeta[] = [
  {
    id: 'sprint_devoirs_t1',
    order: 1,
    windowLabelAr: 'أكتوبر – منتصف نوفمبر',
    titleAr: 'سبرينت فروض الفصل 1',
    shortTitleAr: 'فروض ف1',
    missionSummaryAr:
      'ثبّت منهجية التحليل والفرضية في تركيب البروتين والإنزيمات قبل فرض الفصل الأول.',
    reminderSlotAr: 'تذكير ذكي: 17:00 عند العودة من الليسي (إشعار واحد/يوم)',
    recommendedChapterId: 'u1',
    primaryAction: 'veille_devoir',
    primaryCtaAr: 'افتح وضع ما قبل الفرض',
    highlightsAr: [
      'أخطر 3 فخاخ في الاستنساخ والترجمة وبنية البروتين.',
      'قاعدة فصل التحليل عن التفسير (حظر «لأن» في التحليل).',
      'صياغة فرضيات جازمة بدون «ربما» في 15 دقيقة يومياً.',
    ],
  },
  {
    id: 'commando_compos_t1',
    order: 2,
    windowLabelAr: 'منتصف نوفمبر – منتصف ديسمبر',
    titleAr: 'كوماندو اختبارات الفصل 1',
    shortTitleAr: 'اختبارات ف1',
    missionSummaryAr:
      'انتقل من التمارين القصيرة إلى هيكلة التمرين 2 (7 ن) والتمرين 3 (8 ن) على الورقة المزدوجة.',
    reminderSlotAr: 'تذكير ذكي: 10 دقائق قبل حصة الدروس الخصوصية',
    recommendedChapterId: 'u3',
    primaryAction: 'paper_challenge_25m',
    primaryCtaAr: 'ابدأ تحدّي الورقة (25 د)',
    highlightsAr: [
      'الإنزيمات: التفريق القاطع بين التثبيط التنافسي واللا تنافسي.',
      'التحليل المقارن بأدوات الربط (بينما / مقارنة بـ) على نفس المجال.',
      'مراجعة كارني الأخطاء (J+3 / J+7) قبل ليلة الاختبار.',
    ],
  },
  {
    id: 'camp_hiver',
    order: 3,
    windowLabelAr: 'منتصف ديسمبر – بداية جانفي',
    titleAr: 'معسكر عطلة الشتاء',
    shortTitleAr: 'عطلة الشتاء',
    missionSummaryAr:
      'استغلال عطلة الشتاء لإنقاذ +3 نقاط في المجال 1 وإغلاق كل الثغرات المنهجية المتراكمة.',
    reminderSlotAr: 'تذكير ذكي: جلسة صباحية خفيفة 15 دقيقة بدون ضغط',
    recommendedChapterId: 'u2',
    primaryAction: 'active_session_15m',
    primaryCtaAr: 'ابدأ جلسة المعسكر (15 د)',
    highlightsAr: [
      'مراجعة بطاقات «قبل / بعد ONEC» للوحدات الثلاث الأولى.',
      'كسر الحفظ الآلي بوضعيات كاميليون بجزيئات دوائية جديدة.',
      'بناء سلسلة 7 أيام متتالية مع حماية درع السلسلة المجاني.',
    ],
  },
  {
    id: 'sprint_t2_immuno_nerveux',
    order: 4,
    windowLabelAr: 'جانفي – مارس',
    titleAr: 'سبرينت ف2 · المناعة والأعصاب',
    shortTitleAr: 'المناعة والأعصاب',
    missionSummaryAr:
      'أكبر مصدر للنقاط في الباك: التحكم في المناعة (التعاون الخلوي وVIH) والاتصال العصبي (المشابك والسموم).',
    reminderSlotAr: 'تذكير ذكي: 17:00 عند العودة من الليسي',
    recommendedChapterId: 'u4',
    primaryAction: 'active_session_15m',
    primaryCtaAr: 'تدرّب على المناعة والأعصاب (15 د)',
    highlightsAr: [
      'إتقان تجربة ماربروك وقاعدة «الأجسام المضادة تبطل ولا تقتل».',
      'تفسير كمونات العمل والمشابك المثبّطة (GABA / PPSI) بقراءة تسجيلات راسم الاهتزاز المهبطي.',
      'التحويل إلى الورقة المزدوجة في تمرين المسعى العلمي (8 نقاط).',
    ],
  },
  {
    id: 'operation_bac_blanc',
    order: 5,
    windowLabelAr: 'أفريل – ماي',
    titleAr: 'عملية الباك التجريبي + الجيولوجيا',
    shortTitleAr: 'الباك التجريبي',
    missionSummaryAr:
      'حسم المجال 2 (التركيب الضوئي والتنفس) والمجال 3 (الجيولوجيا) + إتقان اختيار الموضوع 1 مقابل 2 في 3 دقائق.',
    reminderSlotAr: 'تذكير ذكي: 17:00 + تذكير عطلة الأسبوع لتحدّي الورقة',
    recommendedChapterId: 'd3-struct',
    primaryAction: 'jour_j_simulator',
    primaryCtaAr: 'افتح محاكي اختيار الموضوع (3 د)',
    highlightsAr: [
      'إتقان الجيولوجيا: الغوص (بينيوف)، التحوّل (HP-BT) والأوفيوليت.',
      'التدرّب على محاكي «كيف تختار موضوع الباك؟» (أولوية التمرين 3).',
      'إجراء تحدّي الورقة الأسبوعي بوقت مضبوط مع تدقيق ONEC.',
    ],
  },
  {
    id: 'sprint_final_10j',
    order: 6,
    windowLabelAr: 'آخر 10 أيام قبل الباك (جوان)',
    titleAr: 'السبرينت النهائي · آخر 10 أيام',
    shortTitleAr: 'آخر 10 أيام',
    missionSummaryAr:
      'خطة 10 أيام هادئة وعملية: صفر حشو جديد، تثبيت ردود فعل ONEC، تجنّب الفخاخ القاتلة وجاهزية يوم الباك.',
    reminderSlotAr: 'تذكير ذكي: مراجعة قصيرة هادئة 15 د يومياً فقط',
    recommendedChapterId: 'u1',
    primaryAction: 'jour_j_simulator',
    primaryCtaAr: 'جاهزية يوم الباك (الموضوع 1 مقابل 2)',
    highlightsAr: [
      'مهمة واحدة محددة يومياً من J-10 إلى J-1 بدون توتر أو تشتّت.',
      'مراجعة الـ 30 بطاقة «قبل / بعد» + حظر «ربما» في الفرضيات.',
      'قائمة عتاد يوم الباك وخطة تسيير 4 ساعات و30 دقيقة بدقّة.',
    ],
  },
] as const;

export interface Sprint10DayTask {
  id: string;
  countdownLabelAr: string;
  dayOffset: number; // 10 down to 1
  titleAr: string;
  focusAr: string;
  actionType: SeasonalQuickActionId;
  chapterId: ProgramChapterId;
}

export const SPRINT_10_DAYS_PLAN: readonly Sprint10DayTask[] = [
  {
    id: 's10-j10',
    countdownLabelAr: 'J-10',
    dayOffset: 10,
    titleAr: 'تركيب البروتين وبنيته الفراغية (المجال 1 · و1–2)',
    focusAr: 'مراجعة فخاخ الاستنساخ/الترجمة وروابط البنية الثالثية والرابعية.',
    actionType: 'active_session_15m',
    chapterId: 'u1',
  },
  {
    id: 's10-j9',
    countdownLabelAr: 'J-9',
    dayOffset: 9,
    titleAr: 'النشاط الإنزيمي والتثبيط الدوائي (و3)',
    focusAr: 'التحليل المقارن لـ Vi/Vmax والتفريق بين التثبيط التنافسي واللا تنافسي.',
    actionType: 'active_session_15m',
    chapterId: 'u3',
  },
  {
    id: 's10-j8',
    countdownLabelAr: 'J-8',
    dayOffset: 8,
    titleAr: 'المناعة الخلطية والخلوية والتعاون الخلوي (و4)',
    focusAr: 'تجربة ماربروك، دور IL2، ورفض عبارة «الأجسام المضادة تقتل».',
    actionType: 'paper_challenge_25m',
    chapterId: 'u4',
  },
  {
    id: 's10-j7',
    countdownLabelAr: 'J-7',
    dayOffset: 7,
    titleAr: 'الاتصال العصبي والمشابك والسموم (و5)',
    focusAr: 'قراءة منحنيات PPSE/PPSI وتفسير تأثير السموم على قنوات Na⁺/Ca²⁺.',
    actionType: 'active_session_15m',
    chapterId: 'u5',
  },
  {
    id: 's10-j6',
    countdownLabelAr: 'J-6',
    dayOffset: 6,
    titleAr: 'التركيب الضوئي والتنفس والتخمر (المجال 2)',
    focusAr: 'الربط بين المرحلة الكيموضوئية وحلقة كالفن (ATP / NADPH) ومراحل التنفس.',
    actionType: 'active_session_15m',
    chapterId: 'd2-photo',
  },
  {
    id: 's10-j5',
    countdownLabelAr: 'J-5',
    dayOffset: 5,
    titleAr: 'الجيولوجيا الكاملة: التكتونية، الغوص والتصادم (المجال 3)',
    focusAr: 'بينيوف، التحوّل HP-BT (شيست أخضر ← أزرق ← إكلوجيت) والأوفيوليت.',
    actionType: 'paper_challenge_25m',
    chapterId: 'd3-struct',
  },
  {
    id: 's10-j4',
    countdownLabelAr: 'J-4',
    dayOffset: 4,
    titleAr: 'الثأر الكامل من كارني الأخطاء و5 أنماط التحليل',
    focusAr: 'تصفية كل أخطاء J+3 وJ+7 ومراجعة القواعد الذهبية للوثائق الخمس.',
    actionType: 'active_session_15m',
    chapterId: 'u1',
  },
  {
    id: 's10-j3',
    countdownLabelAr: 'J-3',
    dayOffset: 3,
    titleAr: 'محاكي اختيار الموضوع (الموضوع 1 مقابل الموضوع 2)',
    focusAr: 'حسم الاختيار في 3 دقائق بناءً على وزن التمرين 3 (8 ن) ومنع التبديل.',
    actionType: 'jour_j_simulator',
    chapterId: 'u4',
  },
  {
    id: 's10-j2',
    countdownLabelAr: 'J-2',
    dayOffset: 2,
    titleAr: 'تدقيق النص العلمي والرسومات الوظيفية (التمرين 1)',
    focusAr: 'مقدمة + مشكل + عرض بمنهجية الفيديو البطيء + خاتمة، مع الأسهم المرقّمة.',
    actionType: 'veille_devoir',
    chapterId: 'u2',
  },
  {
    id: 's10-j1',
    countdownLabelAr: 'J-1',
    dayOffset: 1,
    titleAr: 'هدوء ليلة الباك + عتاد القاعة وخطة 4سا30',
    focusAr: 'التأكد من الاستدعاء والعتاد والراحة النفسية — صفر حشو جديد ليلة الامتحان!',
    actionType: 'jour_j_simulator',
    chapterId: 'u1',
  },
] as const;

export interface StreakShieldState {
  isoWeekKey: string;
  availableCount: number; // 1 free per week
  armed: boolean;
  lastProtectedDateIso: string | null;
  totalSavesCount: number;
}

const SEASON_OVERRIDE_KEY = 'kunz_algerian_season_override_v1';
const STREAK_SHIELD_KEY = 'kunz_weekly_streak_shield_v1';
const SPRINT_10_DONE_KEY = 'kunz_sprint_10_days_done_v1';

/**
 * Automatically resolves the active Algerian BAC SVT season from a given calendar date.
 */
export function detectAlgerianSeasonForDate(date: Date): AlgerianSeasonMeta {
  const month = date.getMonth() + 1; // 1..12
  const day = date.getDate(); // 1..31

  // June 1..20 => Sprint Final 10 Jours
  if (month === 6 && day <= 20) {
    return getAlgerianSeasonById('sprint_final_10j');
  }
  // April 1 .. May 31 => Opération Bac Blanc
  if (month === 4 || month === 5) {
    return getAlgerianSeasonById('operation_bac_blanc');
  }
  // Jan 6 .. Mar 31 => Sprint T2 Immunologie & Nerveux
  if ((month === 1 && day >= 6) || month === 2 || month === 3) {
    return getAlgerianSeasonById('sprint_t2_immuno_nerveux');
  }
  // Dec 15 .. Jan 5 => Camp Vacances d'Hiver
  if ((month === 12 && day >= 15) || (month === 1 && day <= 5)) {
    return getAlgerianSeasonById('camp_hiver');
  }
  // Nov 15 .. Dec 14 => Commando Compos T1
  if ((month === 11 && day >= 15) || (month === 12 && day <= 14)) {
    return getAlgerianSeasonById('commando_compos_t1');
  }
  // Default (Sept..Nov 14, or late summer early prep) => Sprint Devoirs T1
  return getAlgerianSeasonById('sprint_devoirs_t1');
}

export function getAlgerianSeasonById(id: AlgerianSeasonId): AlgerianSeasonMeta {
  return ALGERIAN_SEASONS.find((s) => s.id === id) ?? ALGERIAN_SEASONS[0];
}

export function loadActiveAlgerianSeason(now: Date = new Date()): {
  season: AlgerianSeasonMeta;
  isManualOverride: boolean;
} {
  if (typeof window !== 'undefined') {
    const res = readEncryptedStorage<{ seasonId: AlgerianSeasonId | null }>(SEASON_OVERRIDE_KEY);
    if (res.ok && res.data?.seasonId) {
      return {
        season: getAlgerianSeasonById(res.data.seasonId),
        isManualOverride: true,
      };
    }
  }
  return {
    season: detectAlgerianSeasonForDate(now),
    isManualOverride: false,
  };
}

export function saveManualSeasonOverride(seasonId: AlgerianSeasonId | null): void {
  if (typeof window === 'undefined') return;
  writeEncryptedStorage(SEASON_OVERRIDE_KEY, { seasonId });
}

/**
 * Computes a deterministic ISO week identifier (e.g. "2026-W50") so the free streak shield
 * refreshes cleanly once every Monday.
 */
export function getIsoWeekKey(date: Date): string {
  const utc = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((utc.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function createWeeklyStreakShieldState(now: Date = new Date()): StreakShieldState {
  return {
    isoWeekKey: getIsoWeekKey(now),
    availableCount: 1,
    armed: true, // Free weekly protection armed by default to eliminate anxiety
    lastProtectedDateIso: null,
    totalSavesCount: 0,
  };
}

export function normalizeWeeklyStreakShield(
  stored: StreakShieldState | null,
  now: Date = new Date(),
): StreakShieldState {
  const currentWeek = getIsoWeekKey(now);
  if (!stored) return createWeeklyStreakShieldState(now);
  if (stored.isoWeekKey !== currentWeek) {
    return {
      isoWeekKey: currentWeek,
      availableCount: 1,
      armed: true,
      lastProtectedDateIso: stored.lastProtectedDateIso,
      totalSavesCount: stored.totalSavesCount,
    };
  }
  return stored;
}

export function toggleStreakShieldArmed(state: StreakShieldState): StreakShieldState {
  if (state.availableCount <= 0) return { ...state, armed: false };
  return { ...state, armed: !state.armed };
}

export function consumeWeeklyStreakShield(
  state: StreakShieldState,
  protectedDateIso: string,
): { nextState: StreakShieldState; shielded: boolean } {
  if (!state.armed || state.availableCount <= 0) {
    return { nextState: state, shielded: false };
  }
  return {
    shielded: true,
    nextState: {
      ...state,
      availableCount: 0,
      armed: false,
      lastProtectedDateIso: protectedDateIso,
      totalSavesCount: state.totalSavesCount + 1,
    },
  };
}

export function loadStreakShieldState(now: Date = new Date()): StreakShieldState {
  if (typeof window === 'undefined') return createWeeklyStreakShieldState(now);
  const res = readEncryptedStorage<StreakShieldState>(STREAK_SHIELD_KEY);
  const normalized = normalizeWeeklyStreakShield(res.ok ? res.data : null, now);
  writeEncryptedStorage(STREAK_SHIELD_KEY, normalized);
  return normalized;
}

export function saveStreakShieldState(state: StreakShieldState): void {
  if (typeof window === 'undefined') return;
  writeEncryptedStorage(STREAK_SHIELD_KEY, state);
}

export function loadSprint10DoneIds(): string[] {
  if (typeof window === 'undefined') return [];
  const res = readEncryptedStorage<string[]>(SPRINT_10_DONE_KEY);
  return res.ok && Array.isArray(res.data) ? res.data : [];
}

export function toggleSprint10TaskDone(taskId: string): string[] {
  const current = loadSprint10DoneIds();
  const next = current.includes(taskId)
    ? current.filter((id) => id !== taskId)
    : [...current, taskId];
  if (typeof window !== 'undefined') {
    writeEncryptedStorage(SPRINT_10_DONE_KEY, next);
  }
  return next;
}
