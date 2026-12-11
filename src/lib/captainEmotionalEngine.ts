// src/lib/captainEmotionalEngine.ts
// Emotional personalization for Capitaine Kunz in warm Algerian Darija:
// - Time-of-day greetings (morning, afternoon, evening, late night)
// - Streak milestone celebrations (7, 14, 30 days)
// - Gentle Darija encouragements after mistakes
// - Real countdown alert J-XX before the June Algerian BAC exam

export type TimeOfDaySlot = 'morning' | 'afternoon' | 'evening' | 'late_night';

export interface CaptainEmotionalPulse {
  slot: TimeOfDaySlot;
  greetingTitleAr: string;
  greetingBodyAr: string;
  daysUntilBac: number;
  bacCountdownLabelAr: string;
  bacCountdownTone: 'teal' | 'amber' | 'rose';
  milestoneCelebration: {
    days: 7 | 14 | 30;
    badgeAr: string;
    messageAr: string;
  } | null;
}

export function getTimeOfDaySlot(hour: number): TimeOfDaySlot {
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 18) return 'afternoon';
  if (hour >= 18 && hour < 23) return 'evening';
  return 'late_night';
}

/**
 * Computes days remaining until the next Algerian BAC exam session (June 15).
 * Always positive and rolls smoothly to next year's June 15 after exam week.
 */
export function getDaysUntilNextBacExam(now = new Date()): number {
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  let targetYear = now.getFullYear();
  let bacUtc = Date.UTC(targetYear, 5, 15); // Month 5 = June (0-indexed)
  if (todayUtc > bacUtc) {
    targetYear += 1;
    bacUtc = Date.UTC(targetYear, 5, 15);
  }
  return Math.max(0, Math.round((bacUtc - todayUtc) / 86_400_000));
}

export function getStreakMilestoneCelebration(
  streakDays: number,
): CaptainEmotionalPulse['milestoneCelebration'] {
  if (streakDays >= 30) {
    return {
      days: 30,
      badgeAr: 'إنجاز 30 يوم متتالي 👑',
      messageAr:
        'ما شاء الله عليك يا أسطورة! 30 يوم بلا انقطاع — هاذ الانضباط هو لي يجيب 19 و20 في الباك!',
    };
  }
  if (streakDays >= 14) {
    return {
      days: 14,
      badgeAr: 'إنجاز 14 يوم متتالي 🔥',
      messageAr:
        'أسبوعين كاملين وأنت صامد يا بطل! المنهجية ولات عادة في يدك، كمّل بنفس الروح!',
    };
  }
  if (streakDays >= 7) {
    return {
      days: 7,
      badgeAr: 'إنجاز 7 أيام متتالية ⭐',
      messageAr:
        'برافو عليك! أسبوع كامل متواصل — راك فتّ أصعب مرحلة، ودرك العادة راهي تخدم لصالحك!',
    };
  }
  return null;
}

const GENTLE_ERROR_ENCOURAGEMENTS_DARJA: readonly string[] = [
  'ما عليش يا بطل! الغلطة لي تصحّحها اليوم خير ملي تطيح فيها نهار الباك.',
  'نورمال جداً! كل خطأ هنا راه يكشفلك فخ كان قادر يضيعلك نقطة في جوان.',
  'راك في الطريق الصح — اقرأ التعليل مليح، المرة الجاية تصيدها من أول نظرة!',
  'ما تتقلقش! أصحاب 19/20 كامل غلطوا هنا في التدريب باش يضمنوا الإجابة نهار الامتحان.',
];

export function getDarijaErrorEncouragement(seed = 0): string {
  const idx = Math.abs(Math.round(seed)) % GENTLE_ERROR_ENCOURAGEMENTS_DARJA.length;
  return GENTLE_ERROR_ENCOURAGEMENTS_DARJA[idx];
}

export function buildCaptainEmotionalPulse(input: {
  streakDays: number;
  reviewedToday: boolean;
  studentName?: string;
  now?: Date;
}): CaptainEmotionalPulse {
  const now = input.now ?? new Date();
  const slot = getTimeOfDaySlot(now.getHours());
  const daysUntilBac = getDaysUntilNextBacExam(now);
  const milestoneCelebration = getStreakMilestoneCelebration(input.streakDays);
  const nameSuffix =
    input.studentName && input.studentName !== 'بطل الباك'
      ? ` يا ${input.studentName}`
      : ' يا بطل';

  let greetingTitleAr: string;
  let greetingBodyAr: string;

  if (slot === 'morning') {
    greetingTitleAr = `صباح النشاط${nameSuffix}!`;
    greetingBodyAr = input.reviewedToday
      ? 'بداية نهار هايلة — راك سجّلت مراجعتك اليوم، زيد جولة خفيفة وثبّت مستواك.'
      : 'الدماغ الصباح راهو صافي: 3 دقايق منهجية درك تخليك مرتاح النهار كامل!';
  } else if (slot === 'afternoon') {
    greetingTitleAr = `واصل الإيقاع${nameSuffix}!`;
    greetingBodyAr = input.reviewedToday
      ? 'يعطيك الصحة، راك محافظ على وتيرتك اليومية — تقدر تزيد كويز سريع وتطلع في ترتيب ولايتك.'
      : 'استراحة قصيرة بـ 3 دقايق برك: حل تمرين اليوم وحافظ على سلسلتك مشتعلة.';
  } else if (slot === 'evening') {
    greetingTitleAr = `مساء المثابرة${nameSuffix}!`;
    greetingBodyAr = input.reviewedToday
      ? 'أحسنت! نهارك كان مثمر، راجع بطاقتين قبل النوم باش يثبتوا في الذاكرة طويلة المدى.'
      : 'قبل ما يكمل النهار، 3 دقايق مراجعة تكفي باش ما تضيعش السلسلة وتزيد نقاطك!';
  } else {
    greetingTitleAr = `سهران على جال الباك${nameSuffix}؟`;
    greetingBodyAr =
      'خدمة هايلة، بصح النوم مهم للذاكرة! كمّل تمرين خفيف في 3 دقايق وخذ راحتك.';
  }

  const bacCountdownTone: CaptainEmotionalPulse['bacCountdownTone'] =
    daysUntilBac <= 30 ? 'rose' : daysUntilBac <= 90 ? 'amber' : 'teal';

  const bacCountdownLabelAr =
    daysUntilBac === 0
      ? 'يوم البكالوريا — بالتوفيق يا بطل!'
      : `باقي ${daysUntilBac} يوم للباك (J-${daysUntilBac})`;

  return {
    slot,
    greetingTitleAr,
    greetingBodyAr,
    daysUntilBac,
    bacCountdownLabelAr,
    bacCountdownTone,
    milestoneCelebration,
  };
}
