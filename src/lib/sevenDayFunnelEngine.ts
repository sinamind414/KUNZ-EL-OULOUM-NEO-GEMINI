// src/lib/sevenDayFunnelEngine.ts
// Pure decoupled J1 -> J7 onboarding & ethical conversion funnel engine (890 DA/an + WhatsApp Parents).
// Builds real proof of value over Days 1-6 (diagnostic -> 3 active sessions -> errors & Wilaya)
// before presenting the calm Day-7 annual pass offer with 1-click WhatsApp Parents pitch.

import {
  ANNUAL_PLAN_PRICE_DZD,
  formatDzd,
} from './subscriptionEngine';

export type SevenDayStageId = 'j1_diagnostic' | 'j2_4_active' | 'j5_6_revenge' | 'j7_offer';

export interface SevenDayMilestone {
  id: SevenDayStageId;
  dayLabelAr: string;
  titleAr: string;
  done: boolean;
  active: boolean;
}

export interface SevenDayFunnelInput {
  subscriptionActive: boolean;
  diagnosticDone: boolean;
  activeSessionsCount: number;
  streakDays: number;
  hasWilayaOrErrorsReviewed: boolean;
  estimatedBac20?: number;
  radarAvgPct: number;
}

export interface SevenDayFunnelSnapshot {
  visible: boolean;
  activeStageId: SevenDayStageId;
  dayProgressLabelAr: string;
  milestones: [
    SevenDayMilestone,
    SevenDayMilestone,
    SevenDayMilestone,
    SevenDayMilestone,
  ];
  readyForSoftOffer: boolean;
  estimatedGainLabelAr: string;
  headlineAr: string;
  sublineAr: string;
  ctaLabelAr: string;
  ctaAction: 'diagnostic' | 'today_mission' | 'takadoumi' | 'open_offer';
  priceLabelAr: string;
}

export function computeSevenDayFunnel(
  input: SevenDayFunnelInput,
): SevenDayFunnelSnapshot {
  const priceLabelAr = `${formatDzd(ANNUAL_PLAN_PRICE_DZD)} / السنة كاملة`;

  const j1Done = input.diagnosticDone;
  const j24Done = input.activeSessionsCount >= 3 || input.streakDays >= 3;
  const j56Done = j24Done && (input.hasWilayaOrErrorsReviewed || input.streakDays >= 5);
  const readyForSoftOffer = !input.subscriptionActive && (j56Done || input.activeSessionsCount >= 4);

  let activeStageId: SevenDayStageId = 'j1_diagnostic';
  if (!j1Done) {
    activeStageId = 'j1_diagnostic';
  } else if (!j24Done) {
    activeStageId = 'j2_4_active';
  } else if (!j56Done) {
    activeStageId = 'j5_6_revenge';
  } else {
    activeStageId = 'j7_offer';
  }

  const milestones: [
    SevenDayMilestone,
    SevenDayMilestone,
    SevenDayMilestone,
    SevenDayMilestone,
  ] = [
    {
      id: 'j1_diagnostic',
      dayLabelAr: 'اليوم 1',
      titleAr: 'تشخيص 60 ثا',
      done: j1Done,
      active: activeStageId === 'j1_diagnostic',
    },
    {
      id: 'j2_4_active',
      dayLabelAr: 'الأيام 2–4',
      titleAr: '3 جلسات نشطة',
      done: j24Done,
      active: activeStageId === 'j2_4_active',
    },
    {
      id: 'j5_6_revenge',
      dayLabelAr: 'الأيام 5–6',
      titleAr: 'تدارك + ولايتك',
      done: j56Done,
      active: activeStageId === 'j5_6_revenge',
    },
    {
      id: 'j7_offer',
      dayLabelAr: 'اليوم 7',
      titleAr: 'فتح الباك كامل',
      done: input.subscriptionActive,
      active: activeStageId === 'j7_offer',
    },
  ];

  const completedStages = milestones.filter((m) => m.done).length;
  const estPointsGain = Math.min(
    4.5,
    Math.max(1.0, Number((1.0 + input.activeSessionsCount * 0.45).toFixed(1))),
  );
  const estimatedGainLabelAr = `+${estPointsGain.toFixed(1)} نقطة منهجية`;

  if (input.subscriptionActive) {
    return {
      visible: false,
      activeStageId: 'j7_offer',
      dayProgressLabelAr: 'اشتراك السنة كاملة مفعّل',
      milestones,
      readyForSoftOffer: false,
      estimatedGainLabelAr,
      headlineAr: 'حسابك مفتوح لكل وحدات الباك',
      sublineAr: 'واصل روتين الـ 15 دقيقة يومياً حتى يوم الامتحان.',
      ctaLabelAr: 'ابدأ تحدّي اليوم (15 دقيقة)',
      ctaAction: 'today_mission',
      priceLabelAr,
    };
  }

  if (activeStageId === 'j1_diagnostic') {
    return {
      visible: true,
      activeStageId,
      dayProgressLabelAr: `المرحلة 1/4 · اليوم 1`,
      milestones,
      readyForSoftOffer: false,
      estimatedGainLabelAr,
      headlineAr: 'ابدأ أسبوعك المجاني بتشخيص 60 ثانية',
      sublineAr:
        'اكتشف بالضبط أين تضيع علامتك في المنهجية قبل ما تبدأ المراجعة.',
      ctaLabelAr: 'ابدأ التشخيص الآن (60 ثا)',
      ctaAction: 'diagnostic',
      priceLabelAr,
    };
  }

  if (activeStageId === 'j2_4_active') {
    const doneSessions = Math.min(3, input.activeSessionsCount);
    return {
      visible: true,
      activeStageId,
      dayProgressLabelAr: `المرحلة 2/4 · ${doneSessions}/3 جلسات نشطة`,
      milestones,
      readyForSoftOffer: false,
      estimatedGainLabelAr,
      headlineAr: `أنجزت ${doneSessions} من 3 جلسات نشطة لتثبيت روتين 15 د/يوم`,
      sublineAr:
        'كل جلسة منهجية قصيرة ترفع ردود فعلك أمام جدول التنقيط الرسمي ONEC.',
      ctaLabelAr: 'أكمل جلسة اليوم (15 دقيقة)',
      ctaAction: 'today_mission',
      priceLabelAr,
    };
  }

  if (activeStageId === 'j5_6_revenge') {
    return {
      visible: true,
      activeStageId,
      dayProgressLabelAr: `المرحلة 3/4 · الأيام 5–6`,
      milestones,
      readyForSoftOffer: false,
      estimatedGainLabelAr,
      headlineAr: 'راجع أخطاءك السابقة وقارن مستواك في ولايتك',
      sublineAr:
        'أقصر طريق لرفع علامة الباك هو إغلاق الثغرات التي كشفها رادار المنهجية.',
      ctaLabelAr: 'افتح بطاقة تقدّمي',
      ctaAction: 'takadoumi',
      priceLabelAr,
    };
  }

  return {
    visible: true,
    activeStageId: 'j7_offer',
    dayProgressLabelAr: `حصيلة الأسبوع (${completedStages}/4) · ${estimatedGainLabelAr}`,
    milestones,
    readyForSoftOffer,
    estimatedGainLabelAr,
    headlineAr: `ربحت ${estimatedGainLabelAr} هذا الأسبوع — افتح كل وحدات الباك بـ ${formatDzd(ANNUAL_PLAN_PRICE_DZD)}/سنة`,
    sublineAr:
      'المناعة + الاتصال العصبي + الطاقة + الجيولوجيا كاملة حتى يوم الباك (بريدي موب / الذهبية أو رسالة جاهزة للولي).',
    ctaLabelAr: `تفعيل السنة كاملة (${formatDzd(ANNUAL_PLAN_PRICE_DZD)}) أو إرسال للولي`,
    ctaAction: 'open_offer',
    priceLabelAr,
  };
}
