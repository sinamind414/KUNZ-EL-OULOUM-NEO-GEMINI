// src/lib/manhadjiyaCaptainBridge.ts
// Lightweight programmatic bridge connecting ManhadjiyaView (active tool, consigne,
// student's right/wrong attempt, missing ONEC keywords, and weakest radar skill)
// directly to the Capitaine Coach engine (captainOrigineRegistry & smartTutorEngine)
// so every methodology question produces tailored, student-specific BAC SVT coaching.

import type { ChecklistId } from './methodoEngine';

export type ManhadjiyaVerdictKind = 'correct' | 'wrong' | 'partial' | 'neutral';

export interface ManhadjiyaCaptainLiveContext {
  activeTool: string;
  exerciseTitleAr?: string;
  consigneTextAr?: string;
  detectedVerbAr?: string;
  detectedChecklistId?: ChecklistId;
  weakestSkillId?: ChecklistId;
  weakestSkillLabelAr?: string;
  weakestSkillScorePct?: number;
  lastVerdict?: ManhadjiyaVerdictKind;
  lastScoreLabelAr?: string;
  missingKeywords?: string[];
  foundKeywords?: string[];
  lastMistakeSummaryAr?: string;
  updatedAtMs: number;
}

const BRIDGE_KEY = 'kunz_manhadjiya_captain_ctx_v1';
const CHECKLIST_LABELS_AR: Record<ChecklistId, string> = {
  chk_analyse: 'التحليل المنهجي للوثائق',
  chk_interpret: 'التفسير والربط بالآليات الجزيئية',
  chk_compare: 'المقارنة المنهجية واستخلاص الفرق',
  chk_hypothesis: 'اقتراح الفرضيات والمصادقة عليها',
  chk_complex_validate: 'المسعى العلمي والمهمة المركّبة',
  chk_scientific_text: 'تحرير النص العلمي المهيكل',
  chk_schema: 'المخططات والرسومات التخطيطية',
};

let memoryContext: ManhadjiyaCaptainLiveContext | null = null;

export function getChecklistLabelAr(id: ChecklistId): string {
  return CHECKLIST_LABELS_AR[id] ?? 'المنهجية العلمية';
}

export function findWeakestRadarSkill(
  radarScores?: Partial<Record<ChecklistId, number>>,
): { id: ChecklistId; labelAr: string; scorePct: number } | null {
  if (!radarScores) return null;
  const entries = (Object.entries(radarScores) as [ChecklistId, number | undefined][])
    .filter((entry): entry is [ChecklistId, number] => typeof entry[1] === 'number');
  if (entries.length === 0) return null;
  entries.sort((a, b) => a[1] - b[1]);
  const [weakId, weakScore] = entries[0];
  return {
    id: weakId,
    labelAr: getChecklistLabelAr(weakId),
    scorePct: Math.round(weakScore),
  };
}

export function publishManhadjiyaCaptainContext(
  partial: Omit<ManhadjiyaCaptainLiveContext, 'updatedAtMs'>,
): ManhadjiyaCaptainLiveContext {
  const snapshot: ManhadjiyaCaptainLiveContext = {
    ...partial,
    updatedAtMs: Date.now(),
  };
  memoryContext = snapshot;
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.setItem(BRIDGE_KEY, JSON.stringify(snapshot));
    }
  } catch {
    // Ignore restricted storage environments
  }
  return snapshot;
}

export function readManhadjiyaCaptainContext(): ManhadjiyaCaptainLiveContext | null {
  if (memoryContext) return memoryContext;
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      const raw = window.sessionStorage.getItem(BRIDGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as ManhadjiyaCaptainLiveContext;
        if (parsed && typeof parsed.activeTool === 'string') {
          memoryContext = parsed;
          return parsed;
        }
      }
    }
  } catch {
    // Ignore parse errors
  }
  return null;
}

export function clearManhadjiyaCaptainContext(): void {
  memoryContext = null;
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.removeItem(BRIDGE_KEY);
    }
  } catch {
    // Ignore
  }
}

export interface TailoredManhadjiyaAdvice {
  headlineAr: string;
  bodyAr: string;
  sourceTitleAr: string;
  quickActions: string[];
}

/**
 * Generates deeply tailored ONEC methodology coaching from the live Manhadjiya
 * workspace state (current exercise, student's right/wrong verdict, exact missing
 * keywords, and weakest radar skill).
 */
export function buildTailoredManhadjiyaCaptainAdvice(
  origine: string,
  rawQuestion: string,
  ctx: ManhadjiyaCaptainLiveContext | null,
): TailoredManhadjiyaAdvice {
  const cleanOrigine = origine.trim();
  const missing = (ctx?.missingKeywords ?? []).filter(Boolean);
  const found = (ctx?.foundKeywords ?? []).filter(Boolean);
  const weakestLine =
    ctx?.weakestSkillLabelAr !== undefined
      ? `📉 **أضعف مهارة في رادارك حالياً:** ${ctx.weakestSkillLabelAr}${typeof ctx.weakestSkillScorePct === 'number' ? ` (${ctx.weakestSkillScorePct}%)` : ''} — ركّز عليها قبل الامتحان.`
      : '';

  // 1) Self-grader / Evaluate tool with real student missing keywords & score
  if (cleanOrigine === 'manhadjiya-evaluate' || cleanOrigine === 'manhadjiya-lab') {
    const verdictBadge =
      ctx?.lastVerdict === 'correct'
        ? '✅ **تقييم كوتش سينا لمحاولتك:** إجابتك قوية ومنظّمة منهجياً!'
        : ctx?.lastVerdict === 'wrong' || ctx?.lastVerdict === 'partial'
          ? '⚠️ **تشخيص كوتش سينا لخطئك المنهجي:** ما زالت هناك نقاط تنقيط ONEC ناقصة في صياغتك.'
          : '🧪 **خطة كوتش سينا لرفع علامتك في التقييم الذاتي:**';

    const missingBlock =
      missing.length > 0
        ? `🖍️ **الكلمات المفتاحية الناقصة التي يجب إضافتها فوراً:**\n• ${missing.slice(0, 5).join('\n• ')}`
        : found.length > 0
          ? `✅ **ممتاز! وظّفتَ الكلمات المفتاحية الأساسية:** ${found.slice(0, 5).join('، ')}.`
          : '';

    const mistakeBlock = ctx?.lastMistakeSummaryAr
      ? `🎯 **الخطوة الناقصة الأولى في تصحيحك:** ${ctx.lastMistakeSummaryAr}`
      : '';

    const titleLine = ctx?.exerciseTitleAr
      ? `📌 **التمرين الحالي:** ${ctx.exerciseTitleAr}${ctx.lastScoreLabelAr ? ` (${ctx.lastScoreLabelAr})` : ''}`
      : rawQuestion
        ? `📝 **سؤالك:** ${rawQuestion}`
        : '';

    const stepsBlock =
      `✅ **3 خطوات ONEC لترقية إجابتك للعلامة الكاملة:**\n` +
      `1. **ابدأ بقراءة دقيقة للوثيقة** (قيم، تغيّر، شروط تجريبية) دون قفز للتفسير.\n` +
      `2. **ادمج المصطلحات الناقصة أعلاه** مع رابط سببي صريح (*«يدلّ ذلك على... / يعود إلى...»*).\n` +
      `3. **اختم باستنتاج مباشر** يجيب بالضبط على التعليمة المطروحة.`;

    return {
      headlineAr: '🧭 نصيحة كوتش سينا المخصّصة لتصحيح إجابتك المنهجية',
      bodyAr: [verdictBadge, titleLine, mistakeBlock, missingBlock, stepsBlock, weakestLine]
        .filter(Boolean)
        .join('\n\n'),
      sourceTitleAr: ctx?.exerciseTitleAr
        ? `كوتش سينا · تصحيح ${ctx.exerciseTitleAr}`
        : 'كوتش سينا · تصحيح وتحسين المنهجية',
      quickActions: [
        'الفرق بين حلّل وفسّر',
        'خطوات التحقق من صحة الفرضية والمصادقة',
        'كيف أكتب نصا علميا؟',
      ],
    };
  }

  // 2) Decomposer / Consigne reflex check
  if (
    cleanOrigine === 'manhadjiya-understand' ||
    cleanOrigine === 'manhadjiya-decomposer-check'
  ) {
    const verdictLine =
      ctx?.lastVerdict === 'correct'
        ? `✅ **أحسنت!** حدّدت الفعل الأدائي الصحيح («${ctx.detectedVerbAr ?? 'الفعل المطلوب'}») بدقة.`
        : ctx?.lastVerdict === 'wrong'
          ? `❌ **توقّف عند هذا الخطأ المنهجي:** ${ctx.lastMistakeSummaryAr ?? 'خلطتَ بين نوع المهمة المطلوبة والفعل الأدائي في التعليمة.'}`
          : '';

    const consigneLine = ctx?.consigneTextAr
      ? `📌 **التعليمة التي تشتغل عليها:** «${ctx.consigneTextAr}»`
      : rawQuestion
        ? `📌 **تعليمتك:** ${rawQuestion}`
        : '';

    const actionPlan =
      `🧭 **مخطط الحل المنهجي (ONEC) لهذه التعليمة:**\n` +
      `1. **حدّد الفعل الأدائي الرئيسي**${ctx?.detectedVerbAr ? ` (${ctx.detectedVerbAr})` : ''} ولا تضف خطوة غير مطلوبة.\n` +
      `2. **استغلّ كل وثيقة على حدة** (ملاحظة دقيقة ← استنتاج جزئي).\n` +
      `3. **اربط الاستنتاجات الجزئية** للإجابة المباشرة عن المشكل العلمي دون تكرار.`;

    return {
      headlineAr: '🔍 توجيه كوتش سينا المخصّص لتفكيك هذه التعليمة',
      bodyAr: [verdictLine, consigneLine, actionPlan, weakestLine]
        .filter(Boolean)
        .join('\n\n'),
      sourceTitleAr: 'كوتش سينا · محلّل التعليمات ONEC',
      quickActions: [
        'الفرق بين حلّل وفسّر',
        'خطوات التحليل المقارن',
        'الفرق بين أثبت وبرهن',
      ],
    };
  }

  // 3) Scientific Text Penalty Workshop
  if (cleanOrigine === 'manhadjiya-workshop') {
    const missingBlock =
      missing.length > 0
        ? `🖍️ **المصطلحات العلمية الناقصة في عرضك:**\n• ${missing.slice(0, 6).join('\n• ')}`
        : '✅ **ممتاز!** وظّفتَ جميع الكلمات المفتاحية المطلوبة في عرض النص العلمي.';
    const mistakeBlock = ctx?.lastMistakeSummaryAr
      ? `⚠️ **سبب الخصم المباشر (−0.5 ن):** ${ctx.lastMistakeSummaryAr}`
      : '';
    const titleLine = ctx?.exerciseTitleAr
      ? `✍️ **موضوع النص العلمي الحالي:** ${ctx.exerciseTitleAr}${ctx.lastScoreLabelAr ? ` (${ctx.lastScoreLabelAr})` : ''}`
      : '';

    return {
      headlineAr: '✍️ توجيه كوتش سينا لتحقيق 5/5 في النص العلمي (ONEC)',
      bodyAr: [
        titleLine,
        mistakeBlock,
        missingBlock,
        '✅ **القاعدة الحاسمة في الباك:** مقدمة قصيرة + سؤال إشكالي ينتهي بـ **«؟»** + عرض منظم يدمج كل المصطلحات أعلاه + خاتمة تجيب مباشرةً عن الإشكال.',
        weakestLine,
      ]
        .filter(Boolean)
        .join('\n\n'),
      sourceTitleAr: 'كوتش سينا · ورشة النص العلمي ONEC',
      quickActions: ['كيف أكتب نصا علميا؟', 'الفرق بين حلّل وفسّر', 'خطوات التحقق من صحة الفرضية والمصادقة'],
    };
  }

  // 4) Manhadjiya Hub / General tailored methodology coaching
  return {
    headlineAr: '🧭 خطة كوتش سينا المخصّصة لرفع علامتك في المنهجية',
    bodyAr: [
      weakestLine ||
        '🎯 **هدفنا:** تحويل فهمك للدرس إلى نقاط مضمونة في ورقة البكالوريا (ONEC).',
      rawQuestion ? `📌 **طلبك:** ${rawQuestion}` : '',
      `✅ **خطوتك الذهبية الآن داخل وحدة المنهجية:**\n` +
        `1. جرّب **مبارزات الأفعال (حلّل ≠ فسّر)** لتثبيت الفارق في 60 ثانية.\n` +
        `2. ادخل **قيّم إجابتك** واكتب محاولتك بـ 15 كلمة على الأقل قبل كشف النموذج.\n` +
        `3. اختبر نفسك في **وضعيات كاميليون** لتضمن عدم الارتباك أمام تمرين جديد يوم الباك.`,
    ]
      .filter(Boolean)
      .join('\n\n'),
    sourceTitleAr: 'كوتش سينا · مرشد المنهجية المخصّص',
    quickActions: [
      'الفرق بين حلّل وفسّر',
      'كيف أكتب نصا علميا؟',
      'خطوات التحقق من صحة الفرضية والمصادقة',
    ],
  };
}

const CONTEXTUAL_MANHADJIYA_TRIGGERS = [
  'نصيحه منهجيه',
  'نصائح منهجيه',
  'كيف احسن اجابتي',
  'كيف ارفع نقطتي',
  'اين اخطات',
  'وين غلطت',
  'خطاي في التمرين',
  'ساعدني في هذا التمرين',
  'ساعدني في التمرين',
  'صحح لي اجابتي',
  'الكلمات المفتاحيه الناقصه',
  'نصيحه كوتش سينا',
  'خطه منهجيه',
];

function normBridgeAr(s: string): string {
  return (s || '')
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[^\u0600-\u06FFa-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Matches free-text methodology coaching questions opened directly from the
 * floating Captain FAB while the student has an active recent Manhadjiya session.
 */
export function matchLiveManhadjiyaContextualQuestion(
  rawInput: string,
  ctx: ManhadjiyaCaptainLiveContext | null,
  nowMs: number = Date.now(),
): TailoredManhadjiyaAdvice | null {
  if (!ctx) return null;
  // Only apply live context if updated within the last 30 minutes
  if (nowMs - ctx.updatedAtMs > 30 * 60 * 1000) return null;

  const norm = normBridgeAr(rawInput);
  if (!norm) return null;

  const triggered = CONTEXTUAL_MANHADJIYA_TRIGGERS.some((phrase) =>
    norm.includes(phrase),
  );
  if (!triggered) return null;

  const derivedOrigine =
    ctx.activeTool === 'evaluate'
      ? 'manhadjiya-evaluate'
      : ctx.activeTool === 'decomposer'
        ? 'manhadjiya-decomposer-check'
        : ctx.activeTool === 'workshop'
          ? 'manhadjiya-workshop'
          : 'manhadjiya-hub';

  return buildTailoredManhadjiyaCaptainAdvice(derivedOrigine, rawInput, ctx);
}

