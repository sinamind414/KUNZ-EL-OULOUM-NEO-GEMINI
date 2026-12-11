// src/lib/coachSinaMissionEngine.ts
// Pure, deterministic 3-tier Coach Sina (كوتش سينا) daily mission planner
// and strict 3-choice focus switcher for the BAC SVT 3AS Home screen.

export type CoachPriorityTier = 'stop_onec_leak' | 'consolidate_method' | 'unit_precision';

export type CoachFocusAlternativeId =
  | 'veille_devoir'
  | 'scientific_text'
  | 'unit_summaries';

export interface CoachFocusAlternative {
  id: CoachFocusAlternativeId;
  titleAr: string;
  subtitleAr: string;
  durationBadgeAr: string;
}

export interface CoachMissionInput {
  radarAveragePct: number;
  completedDaysCount: number;
  activeChapterShortAr: string;
  dayTitleAr: string;
  hasEarnedActivity: boolean;
  topNudgeTitleAr?: string | null;
}

export interface CoachMissionPlan {
  tier: CoachPriorityTier;
  priorityTagAr: string;
  directiveAr: string;
  ctaLabelAr: string;
}

/**
 * Strictly 3 focused alternatives under "تغيير الهدف" so the student
 * never falls back into a noisy catalog.
 */
export const COACH_FOCUS_ALTERNATIVES: readonly CoachFocusAlternative[] = [
  {
    id: 'veille_devoir',
    titleAr: 'فرض غداً (وضع ما قبل الفرض)',
    subtitleAr: 'أخطر 3 فخاخ ONEC + الوثيقة المفتاحية + اختبار خاطف',
    durationBadgeAr: '10 د',
  },
  {
    id: 'scientific_text',
    titleAr: 'تحرير نص علمي وتفكيك تعليمة',
    subtitleAr: 'بناء مقدمة/إشكالية، عرض وخاتمة مع شبكة التنقيط الرسمية',
    durationBadgeAr: '25 د',
  },
  {
    id: 'unit_summaries',
    titleAr: 'ملخصات ولوحات الوحدة الحالية',
    subtitleAr: 'مراجعة سريعة للرسومات التخطيطية والمفاهيم الأساسية',
    durationBadgeAr: '5 د',
  },
] as const;

/**
 * Deterministic 3-tier Coach Sina priority rule:
 * 1. Stop ONEC methodology point losses first (first day or radar < 55%)
 * 2. Consolidate alternating document analysis & scientific reasoning (55%..79%)
 * 3. Targeted unit precision & full-mark exam polish (>= 80%)
 */
export function buildCoachSinaMissionPlan(
  input: CoachMissionInput,
): CoachMissionPlan {
  const safeRadar = Math.max(0, Math.min(100, Math.round(input.radarAveragePct)));
  const unitLabel = input.activeChapterShortAr.trim() || 'الوحدة الحالية';

  if (input.completedDaysCount === 0 || safeRadar < 55) {
    return {
      tier: 'stop_onec_leak',
      priorityTagAr: 'أولوية 1 · إيقاف ضياع نقاط ONEC',
      directiveAr:
        input.hasEarnedActivity && input.topNudgeTitleAr
          ? input.topNudgeTitleAr
          : `15 دقيقة مركّزة على «${unitLabel}»: استغلال الوثيقة، تفادي الفخاخ الكلاسيكية، وتصحيح فوري على معايير ONEC.`,
      ctaLabelAr: 'ابدأ مهمة اليوم (15 دقيقة)',
    };
  }

  if (safeRadar < 80) {
    return {
      tier: 'consolidate_method',
      priorityTagAr: 'أولوية 2 · تثبيت التحليل والاستدلال',
      directiveAr:
        input.topNudgeTitleAr ||
        `جولة تطبيقية على «${unitLabel}»: اربط بين الملاحظة، العلاقة العلمية والاستنتاج قبل التحرير.`,
      ctaLabelAr: 'واصل مهمة اليوم (15 دقيقة)',
    };
  }

  return {
    tier: 'unit_precision',
    priorityTagAr: 'أولوية 3 · دقة الصياغة والتميّز',
    directiveAr:
      input.topNudgeTitleAr ||
      `منهجيتك متينة — ثبّت تفوّقك في «${unitLabel}» وتدرّب على الصياغة النموذجية لورقة 18+/20.`,
    ctaLabelAr: 'ابدأ جولة التميّز (15 دقيقة)',
  };
}
