// src/lib/captainCoachLogic.ts
// Pure, deterministic Algerian Darija coaching engine for Capitaine Kunz El Ouloum.
// Generates short, warm, benevolent advice — especially when the student hits a "فخ قاتل".

import {
  CHECKLISTS,
  CHECKLIST_MAP,
  TOTAL_BAC_DAYS,
  computeRadarAverageScore,
  getDaysRemainingToBac,
  getWeakestChecklists,
  type ChecklistId,
  type UserMethodoState,
} from './methodoEngine';
import { BAC_UNITS, type CurriculumProgress, type UnitId } from './curriculumEngine';
import { CORRECTOR_FLAG_META } from './correctorDictionary';

export type CaptainTone = 'dark' | 'soft' | 'trap' | 'success';
export type CapitaineBubbleEvent = 'complete' | 'error' | 'tip';

export interface CaptainCoachBanner {
  tone: CaptainTone;
  label: string;
  message: string;
  targetChecklistId?: ReturnType<typeof getWeakestChecklists>[number]['id'];
}

export interface CapitaineBubbleContent {
  tone: CaptainTone;
  label: string;
  message: string;
  officialRule?: string;
}

const TRAP_DARIJA_MAP: Record<string, string> = {
  INTRUDER_TRAP:
    'ما تقلقش يا بطل! طحت في «اللبنة الدخيلة» هنا خير ما تطيح فيها نهار الباك — دايماً اقرأ المطلوب مليح واطرد التفسير الزايد.',
  LEGO_ORDER_SLIP:
    'عادي جداً! الترتيب يجي بالتدريب — افتكر دايماً سلسلة كوتش سينا: الهوية ← التفكيك ← العلاقة ← الاستنتاج.',
  INTERPRET_IN_ANALYSE:
    'ركّز شوية، راك في التحليل ماشي التفسير! هادا أشهر فخ قاتل في الباك: كي تشوف «حلّل» اوصف برك بلا «لأنّ» ولا «يعود ذلك»، وخلّي التفسير لوقتو.',
  NUMBERS_IN_CONCLUSION:
    'مليح اللي فقنا بيها درك! الاستنتاج فكرة علمية مجرّدة تخدم هدف التمرين — نحّي منّو الأرقام تماماً.',
  MISSING_QUESTION_MARK:
    'تفصيل صغير بصح يساوي 0.5 نقطة في الباك! النص العلمي لازم مقدّمتو تنتهي بسؤال واضح فيه علامة «؟».',
  WEAK_HYPOTHESIS_WORD:
    'مليح بزّاف أنك جرّبت! في الفرضية كُن جازم ومقنع — نحّي «ربما» و«أظن» واستعمل صيغة علمية دقيقة وقابلة للاختبار.',
  COPY_DOCTOR_TRAP:
    'عادي تغلط هنا باش ما تغلطش نهار الامتحان! شوف الفرق بين ورقة 11 وورقة 18: الرابط المنهجي هو اللي يجيب النقطة الكاملة.',
  SPRINT_TRAP:
    'ما تقلقش من السرعة! اقرأ فعل التعليمة الأول برك (حلّل ≠ فسّر ≠ صادق) وراح تولّي تختار البطاقة الصحيحة في ثانيتين.',
  DECOMPOSER_TRAP:
    'يعطيك الصحة على المحاولة! في المهمة المركّبة، التلميذ الذكي يبعد على «خارج الموضوع» ويستغل غير الوثائق اللي تخدم الهدف.',
  SUBJECT_TRAP:
    'هاد الفخ يطيحو فيه بزّاف تلاميذ نهار الباك! التمرين 1 يبان ساهل بصح التمرين 3 عليه 8 نقاط — خيّر الموضوع حسب التمرين 3.',
  CONTEXT_NEUTRAL_TRAP:
    'تعلّمت حاجة مهمّة! في السياق ماشي كل جملة مهمة — اصطد غير الهدف (من أجل/قصد) والكلمة المشفّرة والباقي خلّيه.',
  BOSS_INCOMPLETE:
    'بداية هايلة على الورقة! عرفت بالضبط واش ناقصك، المرة الجاية زيد الروابط البنفسجية والمصطلحات الخضراء وتدي 18+.',
  PREUVE_FAIBLE: CORRECTOR_FLAG_META.PREUVE_FAIBLE.darija_tip,
  CONFLIT_REF: CORRECTOR_FLAG_META.CONFLIT_REF.darija_tip,
  FAUX_AMI_MICHAELIS: CORRECTOR_FLAG_META.FAUX_AMI_MICHAELIS.darija_tip,
};

/**
 * Returns a short, compassionate Algerian Darija recovery note when a student hits a fatal trap.
 */
export function getTrapCoachNote(
  trapCode: string | undefined,
  fatalTrapAr: string,
): string {
  if (trapCode && TRAP_DARIJA_MAP[trapCode]) {
    return TRAP_DARIJA_MAP[trapCode];
  }
  const cleanRule = fatalTrapAr.trim();
  if (cleanRule) {
    return `ما تقلقش يا بطل، مليح اللي طحت في الفخ هنا وما طحتش فيه نهار الباك! احفظ القاعدة: ${cleanRule}`;
  }
  return 'ما تقلقش يا بطل! كل غلطة هنا هي نقطة مضمونة نهار الباك — كمّل راك في الطريق الصح!';
}

/**
 * Resolves the exact Algerian Darija speech-bubble content for <CapitaineKunz />
 * across 'complete', 'error', and 'tip' events in drills and grader views.
 */
export function resolveCapitaineBubble(params: {
  event?: CapitaineBubbleEvent;
  isTrap?: boolean;
  checklistId?: ChecklistId;
  trapCode?: string;
  accuracy?: number;
  customMessage?: string;
  customLabel?: string;
  officialRule?: string;
}): CapitaineBubbleContent {
  const {
    isTrap,
    checklistId,
    trapCode,
    accuracy,
    customMessage,
    customLabel,
    officialRule,
  } = params;
  const event: CapitaineBubbleEvent =
    params.event ?? (isTrap ? 'error' : 'tip');
  const checklist = checklistId ? CHECKLIST_MAP[checklistId] : undefined;
  const ruleLine = officialRule ?? checklist?.fatal_trap_ar;

  // Direct simple mode: caller explicitly passed isTrap without a structured event
  if (params.event === undefined && typeof isTrap === 'boolean') {
    const detail = customMessage?.trim();
    if (isTrap) {
      return {
        tone: 'trap',
        label: customLabel ?? 'كوتش سينا · تنبيه فخ قاتل!',
        message:
          detail ||
          getTrapCoachNote(trapCode, checklist?.fatal_trap_ar ?? ''),
        officialRule: ruleLine,
      };
    }
    return {
      tone: 'success',
      label: customLabel ?? 'كوتش سينا · تشجيع بطل!',
      message: detail || 'أحسنت! راك في الطريق الصح — كمّل بنفس التركيز.',
    };
  }

  if (event === 'complete') {
    const cleanWin =
      !isTrap && !trapCode && (accuracy === undefined || accuracy >= 0.85);
    if (cleanWin) {
      const detail = customMessage?.trim();
      const message =
        detail && detail.includes('راك في الطريق الصح')
          ? detail
          : detail
            ? `أحسنت! راك في الطريق الصح — ${detail}`
            : 'أحسنت! راك في الطريق الصح — منهجية تاع 18+/20 في الباك!';
      return {
        tone: 'success',
        label: customLabel ?? 'كوتش سينا · إنجاز بطل!',
        message,
      };
    }

    const trapAdvice = getTrapCoachNote(trapCode, checklist?.fatal_trap_ar ?? '');
    return {
      tone: 'trap',
      label: customLabel ?? 'همسة كوتش سينا · ضد الفخ القاتل',
      message: trapAdvice,
      officialRule: ruleLine,
    };
  }

  if (event === 'error' || isTrap) {
    const isAnalyseMixup =
      trapCode === 'INTERPRET_IN_ANALYSE' ||
      (checklistId === 'chk_analyse' &&
        (trapCode === 'INTRUDER_TRAP' || !trapCode));

    if (isAnalyseMixup) {
      const detail = customMessage?.trim();
      return {
        tone: 'trap',
        label: customLabel ?? 'كوتش سينا · فخ التحليل!',
        message: detail
          ? `ركّز شوية، راك في التحليل ماشي التفسير! ${detail}`
          : 'ركّز شوية، راك في التحليل ماشي التفسير! في «حلّل» اوصف القيم والتغيّرات برك واطرد «لأنّ / راجع إلى».',
        officialRule: ruleLine,
      };
    }

    const detail = customMessage?.trim();
    return {
      tone: 'trap',
      label: customLabel ?? 'كوتش سينا · ركّز شوية يا بطل!',
      message: detail || getTrapCoachNote(trapCode, checklist?.fatal_trap_ar ?? ''),
      officialRule: ruleLine,
    };
  }

  // event === 'tip'
  return {
    tone: 'success',
    label: customLabel ?? 'كوتش سينا · يعطيك الصحة!',
    message:
      customMessage?.trim() || 'أحسنت! راك في الطريق الصح — كمّل بنفس التركيز.',
  };
}

/**
 * Resolves the effective auto-dismiss delay in milliseconds for <CapitaineKunz />.
 * Supports both `autoDismiss` (boolean | number) and `autoDismissMs` (number).
 */
export function resolveAutoDismissMs(params: {
  floating: boolean;
  autoDismiss?: boolean | number;
  autoDismissMs?: number;
  defaultFloatingMs?: number;
}): number {
  const { floating, autoDismiss, autoDismissMs, defaultFloatingMs = 5000 } = params;
  if (typeof autoDismissMs === 'number') {
    return Math.max(0, autoDismissMs);
  }
  if (typeof autoDismiss === 'number') {
    return Math.max(0, autoDismiss);
  }
  if (autoDismiss === false) {
    return 0;
  }
  if (autoDismiss === true) {
    return defaultFloatingMs;
  }
  return floating ? defaultFloatingMs : 0;
}

/**
 * Returns the daily benevolent Capitaine Kunz banner for the 100-day BAC countdown screen.
 */
export function getPathCoachBanner(state: UserMethodoState): CaptainCoachBanner {
  const weakest = getWeakestChecklists(state.radar_scores, 1)[0];
  const weakChecklist = CHECKLIST_MAP[weakest.id];
  const completedCount = state.completed_days.length;
  const remaining = getDaysRemainingToBac(completedCount);

  // Priority 1: Compassionate trap recovery if the student hit a fatal trap recently
  if (state.frequent_traps_hit.length > 0) {
    const topTrap = [...state.frequent_traps_hit].sort((a, b) => b.count - a.count)[0];
    return {
      tone: 'trap',
      label: 'همسة كوتش سينا · ضد الفخ القاتل',
      message: `${getTrapCoachNote(topTrap.trap_code, weakChecklist.fatal_trap_ar)}`,
      targetChecklistId: weakest.id,
    };
  }

  // Priority 2: Celebrate finished 100-day full BAC program
  if (completedCount >= TOTAL_BAC_DAYS) {
    return {
      tone: 'success',
      label: 'كوتش سينا · فخور بيك يا بطل الباك!',
      message:
        'كمّلت تحدّي 100 يوم كامل عبر المجالات الثلاثة! راك واجد للباك بمنهجية تاع 18+/20 — بقى برك تراجع البوصلة ليلة الامتحان.',
      targetChecklistId: weakest.id,
    };
  }

  // Priority 3: Active streak / progress encouragement with 100-day countdown
  if (completedCount > 0) {
    return {
      tone: 'success',
      label: `كوتش سينا · باقي ${remaining} يوم للباك (${completedCount}/100)`,
      message: `يعطيك الصحة! راك ماشي روعة (${state.streak_days} يوم متواصل). 3 دقايق اليوم تزيد تطلعلك مهارة «${weakChecklist.short_ar}» وتقربك للعلامة الكاملة!`,
      targetChecklistId: weakest.id,
    };
  }

  // Default: Warm welcome for Day 1 of "باقي 100 يوم للباك"
  return {
    tone: 'soft',
    label: 'كوتش سينا · باقي 100 يوم للباك يا بطل!',
    message:
      'المنهاج كامل في جيبك (البروتينات + الطاقة + الجيولوجيا)! 3 دقايق كل يوم برك معايا تولّي تصطاد الهدف وتتجنّب كل فخ قاتل في الباك.',
    targetChecklistId: weakest.id,
  };
}

/**
 * Returns live compassionate feedback in the 2-color Weekly Boss auto-diagnostic scanner.
 */
export function getBossScannerCoach(
  checkedCount: number,
  totalCount: number,
): { tone: CaptainTone; label: string; message: string } {
  const safeTotal = Math.max(1, totalCount);
  const ratio = checkedCount / safeTotal;
  const missing = Math.max(0, safeTotal - checkedCount);

  if (checkedCount === 0) {
    return {
      tone: 'soft',
      label: 'كوتش سينا · مصحّحك الشخصي',
      message:
        'قارن ورقتك بكل صراحة مع الحل ثنائي الألوان وأشّر على واش كتبت — الصراحة هنا هي اللي تجيبلك 18 في الباك!',
    };
  }

  if (ratio < 0.5) {
    return {
      tone: 'trap',
      label: 'كوتش سينا · ما تقلقش، هنا تتعلّم!',
      message: `مليح بزّاف أنك اكتشفت ${missing} خطوات ناقصة اليوم! في الباك، هادو هما اللي يفرقو بين 12 و18 — ركّز عليهم المرة الجاية.`,
    };
  }

  if (ratio < 1) {
    return {
      tone: 'soft',
      label: 'كوتش سينا · قريب من المثالية!',
      message: `عمل شباب بزّاف! بقاتلك غير ${missing === 1 ? 'خطوة وحدة' : `${missing} خطوات`} باش تولّي ورقتك نموذجية 100% — احفظ الرابط البنفسجي ديالها.`,
    };
  }

  return {
    tone: 'success',
    label: 'كوتش سينا · ورقة تاع 19/20!',
    message:
      'أحسنت! راك في الطريق الصح — احترمت المصطلح العلمي والرابط المنهجي معاً، هاكا تدي العلامة الكاملة نهار الباك!',
  };
}

export const TRAP_SHORT_LABEL_AR: Record<string, string> = {
  INTRUDER_TRAP: 'إدخال اللبنة الدخيلة',
  LEGO_ORDER_SLIP: 'خلل في ترتيب خطوات الإجابة',
  INTERPRET_IN_ANALYSE: 'التفسير داخل التحليل',
  NUMBERS_IN_CONCLUSION: 'ذكر الأرقام في الاستنتاج',
  MISSING_QUESTION_MARK: 'نسيان علامة الاستفهام في النص العلمي',
  WEAK_HYPOTHESIS_WORD: 'صياغة فرضية غير جازمة (ربما/أظن)',
  COPY_DOCTOR_TRAP: 'نقص الرابط المنهجي في التحرير',
  SPRINT_TRAP: 'الخلط بين أفعال التعليمات',
  DECOMPOSER_TRAP: 'استغلال وثيقة خارج الهدف',
  SUBJECT_TRAP: 'اختيار الموضوع دون تفحص التمرين 3',
  CONTEXT_NEUTRAL_TRAP: 'التركيز على معطيات غير مفتاحية في السياق',
  BOSS_INCOMPLETE: 'خطوات ناقصة في ورقة البوس الأسبوعي',
  PREUVE_FAIBLE: 'دليل غير مستغل من الوثيقة',
  CONFLIT_REF: 'تعارض مع معطيات السند',
  FAUX_AMI_MICHAELIS: 'تعبير غير دقيق في الحركية الإنزيمية',
};

export interface TakadoumiCoachDiagnostic {
  tone: CaptainTone;
  label: string;
  message: string;
  weakestChecklistId: ChecklistId;
  weakestScore: number;
  strongestChecklistId: ChecklistId;
  topTrapCode?: string;
  topTrapLabelAr?: string;
  askQuestionAr: string;
}

export interface CapitaineLiveContext {
  average: number;
  delta: number;
  completedDays: number;
  completedLessonsCount: number;
  totalUnitsCount: number;
  masteredFlashcardsCount: number;
  solvedBugsCount: number;
  streakDays: number;
  weakestChecklistId: ChecklistId;
  weakestShortAr: string;
  weakestScore: number;
  strongestShortAr: string;
  strongestScore: number;
  topTrapCode?: string;
  topTrapLabelAr?: string;
  topTrapCount: number;
  recommendedPromptAr: string;
}

export function buildCapitaineLiveContext(
  methodoState: UserMethodoState,
  curriculumProgress: CurriculumProgress,
): CapitaineLiveContext {
  const weakest = getWeakestChecklists(methodoState.radar_scores, 1)[0];
  const strongest = (Object.keys(methodoState.radar_scores) as ChecklistId[])
    .map((id) => ({ id, score: methodoState.radar_scores[id] ?? 0 }))
    .sort((a, b) => b.score - a.score)[0];

  const weakestChk = CHECKLIST_MAP[weakest.id];
  const strongestChk = CHECKLIST_MAP[strongest.id];

  const average = computeRadarAverageScore(methodoState.radar_scores);
  const baselineScores = methodoState.radar_history[0]?.scores ?? methodoState.radar_scores;
  const baselineAvg = computeRadarAverageScore(baselineScores);
  const delta = average - baselineAvg;

  const topTrap =
    methodoState.frequent_traps_hit.length > 0
      ? [...methodoState.frequent_traps_hit].sort((a, b) => b.count - a.count)[0]
      : undefined;
  const topTrapLabelAr = topTrap
    ? TRAP_SHORT_LABEL_AR[topTrap.trap_code] ?? topTrap.trap_code
    : undefined;

  const recommendedPromptAr = topTrapLabelAr
    ? `كيف أتجنب فخ «${topTrapLabelAr}» وأرفع مستواي في منهجية «${weakestChk.short_ar}»؟`
    : `كيف أرفع مستواي في منهجية «${weakestChk.short_ar}» (مستواي الحالي ${weakest.score}%) للوصول إلى 80% في الباك؟`;

  return {
    average,
    delta,
    completedDays: methodoState.completed_days.length,
    completedLessonsCount: curriculumProgress.completed_lessons.length,
    totalUnitsCount: BAC_UNITS.length,
    masteredFlashcardsCount: curriculumProgress.mastered_flashcards.length,
    solvedBugsCount: curriculumProgress.solved_bugs.length,
    streakDays: methodoState.streak_days,
    weakestChecklistId: weakest.id,
    weakestShortAr: weakestChk.short_ar,
    weakestScore: weakest.score,
    strongestShortAr: strongestChk.short_ar,
    strongestScore: strongest.score,
    topTrapCode: topTrap?.trap_code,
    topTrapLabelAr,
    topTrapCount: topTrap?.count ?? 0,
    recommendedPromptAr,
  };
}

/**
 * Generates the personalized Capitaine diagnostic & action plan for Rubrique 4 (تقدّمي · إحصائياتي).
 */
export function getTakadoumiCoachDiagnostic(
  methodoState: UserMethodoState,
  curriculumProgress: CurriculumProgress,
): TakadoumiCoachDiagnostic {
  const ctx = buildCapitaineLiveContext(methodoState, curriculumProgress);
  const weakestChk = CHECKLIST_MAP[ctx.weakestChecklistId];
  const strongestEntry = CHECKLISTS.find((c) => c.short_ar === ctx.strongestShortAr) ?? CHECKLISTS[0];
  const sessionsCount = Math.max(0, methodoState.radar_history.length - 1);

  if (ctx.topTrapCode && ctx.topTrapLabelAr) {
    return {
      tone: 'trap',
      label: `توجيه كوتش سينا · تنبيه على «${ctx.topTrapLabelAr}»`,
      message: `رادارك وصل إلى ${ctx.average}%${ctx.delta > 0 ? ` (+${ctx.delta}%)` : ''}، لكن لاحظت تكرار فخ «${ctx.topTrapLabelAr}» (${ctx.topTrapCount} ${ctx.topTrapCount === 1 ? 'مرة' : 'مرات'}). خلّينا نركّزو اليوم على مهارة «${weakestChk.short_ar}» (${ctx.weakestScore}%) باش نكسروا هاد الفخ نهائياً قبل الباك!`,
      weakestChecklistId: ctx.weakestChecklistId,
      weakestScore: ctx.weakestScore,
      strongestChecklistId: strongestEntry.id,
      topTrapCode: ctx.topTrapCode,
      topTrapLabelAr: ctx.topTrapLabelAr,
      askQuestionAr: ctx.recommendedPromptAr,
    };
  }

  if (sessionsCount === 0) {
    return {
      tone: 'soft',
      label: 'توجيه كوتش سينا · خطتك الأولى للباك',
      message: `رادارك في نقطة البداية (${ctx.average}%). نصيحة أستاذك: ابدأ الآن بتدريب سريع في «${weakestChk.short_ar}» (${ctx.weakestScore}%) وراجع وحدة من «الدروس» — بعد أول تمرين راح تشوف المنحنى يطلع قدام عينيك!`,
      weakestChecklistId: ctx.weakestChecklistId,
      weakestScore: ctx.weakestScore,
      strongestChecklistId: strongestEntry.id,
      askQuestionAr: ctx.recommendedPromptAr,
    };
  }

  if (ctx.average >= 75 || ctx.delta >= 15) {
    return {
      tone: 'success',
      label: `تقييم كوتش سينا · تقدّم ممتاز (+${ctx.delta}%)`,
      message: `يعطيك الصحة يا بطل! رادارك طلع إلى ${ctx.average}% وأقوى نقطة عندك هي «${ctx.strongestShortAr}» (${ctx.strongestScore}%). خطوتك الجاية باش توصل لـ 80%+ في كل المهارات: ارفع «${weakestChk.short_ar}» (${ctx.weakestScore}%).`,
      weakestChecklistId: ctx.weakestChecklistId,
      weakestScore: ctx.weakestScore,
      strongestChecklistId: strongestEntry.id,
      askQuestionAr: ctx.recommendedPromptAr,
    };
  }

  return {
    tone: 'soft',
    label: `توجيه كوتش سينا · متوسط رادارك ${ctx.average}%`,
    message: `راك في المسار الصحيح (${ctx.completedDays}/${TOTAL_BAC_DAYS} يوم، و${ctx.completedLessonsCount}/${ctx.totalUnitsCount} وحدات مراجعة). الأولوية اليوم هي تقوية «${weakestChk.short_ar}» (${ctx.weakestScore}%) بتمرين قصير من 3 دقائق باش يقترب منحناك من هدف الباك (80%).`,
    weakestChecklistId: ctx.weakestChecklistId,
    weakestScore: ctx.weakestScore,
    strongestChecklistId: strongestEntry.id,
    askQuestionAr: ctx.recommendedPromptAr,
  };
}

/**
 * Formats the student's live 4-rubrique state as an Arabic diagnostic block
 * merged into the Capitaine Chat ("تشخيص مستواي") so the chat coach is synced with the entire app.
 */
export function buildCapitaineLiveDiagnosticAr(
  methodoState: UserMethodoState,
  curriculumProgress: CurriculumProgress,
): string {
  const ctx = buildCapitaineLiveContext(methodoState, curriculumProgress);
  const weakSkills = getWeakestChecklists(methodoState.radar_scores, 2)
    .map((w) => `• **${CHECKLIST_MAP[w.id].short_ar}**: ${w.score}%`)
    .join('\n');

  const lines: string[] = [
    '📊 **تقرير كوتش سينا المباشر من أقسامك الأربعة (الدروس · تدرّب · المنهجية · تقدّمي)**',
    `• **متوسط الرادار العلمي**: ${ctx.average}%${ctx.delta > 0 ? ` (+${ctx.delta}% منذ البداية)` : ''}`,
    `• **مسار الـ ${TOTAL_BAC_DAYS} يوم**: ${ctx.completedDays} / ${TOTAL_BAC_DAYS} يوم · السلسلة: ${ctx.streakDays} يوم`,
    `• **الدروس وتدرّب**: ${ctx.completedLessonsCount}/${ctx.totalUnitsCount} وحدات مراجعة · ${ctx.masteredFlashcardsCount} بطاقة متقنة · ${ctx.solvedBugsCount} خطأ علمي مصحّح`,
    `🎯 **أولويتك المنهجية الآن**:\n${weakSkills}`,
  ];

  if (ctx.topTrapLabelAr) {
    lines.push(
      `⚠️ **أكثر فخ متكرّر عندك**: ${ctx.topTrapLabelAr} (${ctx.topTrapCount} ${ctx.topTrapCount === 1 ? 'مرة' : 'مرات'}) — ركّز على تجنّبه في التمرين القادم.`,
    );
  }

  return lines.join('\n');
}

export interface ProactiveWeakSkill {
  id: ChecklistId;
  shortAr: string;
  titleAr: string;
  score: number;
  gapToBac: number;
  fatalTrapAr: string;
}

export interface CaptainRubriqueGuide {
  lessons: {
    domainId: 'd1' | 'd2';
    chapterId: 'u1' | 'u2' | 'u3' | 'u4' | 'u5' | 'd2-photo';
    unitId: UnitId;
    labelAr: string;
  };
  taalam: {
    unitId: UnitId;
    labelAr: string;
  };
  manhadjiya: {
    checklistId: ChecklistId;
    labelAr: string;
  };
  takadoumi: {
    averageScore: number;
    labelAr: string;
  };
}

export interface ProactiveOpeningGuidance {
  /** Deterministic fingerprint so the drawer injects once per live state and updates when numbers change */
  signature: string;
  averageScore: number;
  deltaScore: number;
  completedLessonsCount: number;
  totalUnitsCount: number;
  masteredFlashcardsCount: number;
  solvedBugsCount: number;
  quizBestPct: number;
  top3Weakest: ProactiveWeakSkill[];
  /** Live 4-rubrique central guide shortcuts controlled by Capitaine */
  rubriqueGuide: CaptainRubriqueGuide;
  /** Full Arabic guidance message automatically proposed by Capitaine when chat opens */
  messageAr: string;
  /** Concise, direct 2-line objective opening shown in Capitaine chat drawer */
  shortMessageAr: string;
}

/**
 * Analyzes live `curriculumProgress` and `radar_scores` the instant CapitaineChatDrawer opens,
 * producing an automatic proactive coaching message focused on the 3 weakest methodological skills.
 */
export function buildProactiveOpeningGuidance(
  methodoState: UserMethodoState,
  curriculumProgress: CurriculumProgress,
): ProactiveOpeningGuidance {
  const ctx = buildCapitaineLiveContext(methodoState, curriculumProgress);
  const top3Weakest: ProactiveWeakSkill[] = getWeakestChecklists(
    methodoState.radar_scores,
    3,
  ).map((item) => {
    const meta = CHECKLIST_MAP[item.id];
    return {
      id: item.id,
      shortAr: meta.short_ar,
      titleAr: meta.title_ar,
      score: item.score,
      gapToBac: Math.max(0, 80 - item.score),
      fatalTrapAr: meta.fatal_trap_ar,
    };
  });

  const signature = [
    ...top3Weakest.map((w) => `${w.id}:${w.score}`),
    `AVG${ctx.average}`,
    `L${curriculumProgress.completed_lessons.length}`,
    `F${curriculumProgress.mastered_flashcards.length}`,
    `B${curriculumProgress.solved_bugs.length}`,
    `Q${curriculumProgress.quiz_best_pct}`,
    `D${methodoState.completed_days.length}`,
    `T${ctx.topTrapCode ?? 'none'}:${ctx.topTrapCount}`,
  ].join('|');

  const weakLines = top3Weakest.map((w, idx) => {
    const gapNote =
      w.gapToBac > 0
        ? `ينقصك **+${w.gapToBac}%** لبلوغ هدف الباك (80%)`
        : 'بلغت هدف الباك — حافظ على الثبات';
    return `${idx + 1}. **${w.titleAr} (${w.score}%)** — ${gapNote}.\n   ⚠️ فخّها القاتل: ${w.fatalTrapAr}`;
  });

  const curriculumSummary =
    `راجعت **${ctx.completedLessonsCount}/${ctx.totalUnitsCount} وحدات** في الدروس، أتقنت **${ctx.masteredFlashcardsCount} بطاقة**، وصحّحت **${ctx.solvedBugsCount} خطأ علمياً**` +
    (curriculumProgress.quiz_runs > 0
      ? ` (أفضل نتيجة كويز: **${curriculumProgress.quiz_best_pct}%**).`
      : '.');

  const lines: string[] = [
    `🧭 **توجيه كوتش سينا التلقائي بناءً على أرقامك الحالية (متوسط الرادار: ${ctx.average}%${ctx.delta > 0 ? ` · +${ctx.delta}%` : ''})**`,
    `قرأتُ تقدّمك الآن: ${curriculumSummary}`,
    `🎯 **أكثر 3 مهارات منهجية ضعفاً عندك الآن (خطة التقوية الفورية):**`,
    ...weakLines,
  ];

  if (ctx.topTrapLabelAr) {
    lines.push(
      `🚨 **تنبيه إضافي**: فخ «${ctx.topTrapLabelAr}» تكرّر عندك (${ctx.topTrapCount} ${ctx.topTrapCount === 1 ? 'مرة' : 'مرات'}) — سنكسره معاً في التدريب القادم.`,
    );
  }

  lines.push(
    '👇 اختر إحدى المهارات الثلاث أسفله لتدريب سريع (3 دقائق)، أو افتح **«الملخصات الذهبية (74)»** للانتقال مباشرة إلى الدرس المرتبط بها، أو اكتب سؤالك الآن!',
  );

  const primaryWeak = top3Weakest[0];
  const nextUnit =
    BAC_UNITS.find((u) => !curriculumProgress.completed_lessons.includes(u.id)) ??
    BAC_UNITS[0];
  const nextChapterId =
    nextUnit.id === 'u6' ? 'd2-photo' : (nextUnit.id as 'u1' | 'u2' | 'u3' | 'u4' | 'u5');
  const nextDomainId: 'd1' | 'd2' = nextUnit.id === 'u6' ? 'd2' : 'd1';

  const rubriqueGuide: CaptainRubriqueGuide = {
    lessons: {
      domainId: nextDomainId,
      chapterId: nextChapterId,
      unitId: nextUnit.id,
      labelAr: `الدروس · ${nextUnit.short_ar}`,
    },
    taalam: {
      unitId: nextUnit.id,
      labelAr: `تدرّب · ${nextUnit.short_ar}`,
    },
    manhadjiya: {
      checklistId: primaryWeak?.id ?? 'chk_analyse',
      labelAr: primaryWeak
        ? `المنهجية · ${primaryWeak.shortAr} (${primaryWeak.score}%)`
        : 'المنهجية · تدريب سريع',
    },
    takadoumi: {
      averageScore: ctx.average,
      labelAr: `تقدّمي · رادار ${ctx.average}%`,
    },
  };

  const shortLine1 = primaryWeak
    ? `رادارك **${ctx.average}%** · أولويتك الآن: **${primaryWeak.shortAr} (${primaryWeak.score}%)**${
        ctx.topTrapLabelAr ? ` · فخ متكرّر: **${ctx.topTrapLabelAr}**` : ''
      }.`
    : `رادارك الآن **${ctx.average}%**.`;
  const shortMessageAr = `${shortLine1}\nاطرح سؤالك مباشرةً أو اختر وجهتك في الأقسام أسفله.`;

  return {
    signature,
    averageScore: ctx.average,
    deltaScore: ctx.delta,
    completedLessonsCount: ctx.completedLessonsCount,
    totalUnitsCount: ctx.totalUnitsCount,
    masteredFlashcardsCount: ctx.masteredFlashcardsCount,
    solvedBugsCount: ctx.solvedBugsCount,
    quizBestPct: curriculumProgress.quiz_best_pct,
    top3Weakest,
    rubriqueGuide,
    messageAr: lines.join('\n\n'),
    shortMessageAr,
  };
}

