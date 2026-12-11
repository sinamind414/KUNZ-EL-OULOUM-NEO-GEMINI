// src/lib/correctorDictionary.ts
// Local deterministic BAC SVT Corrector Dictionary & Algerian Normalization Engine
// Grounded directly in the official Dictionnaire Final du Correcteur v1.0 (ONEC 2023–2025).

export type CorrectorFlagCode =
  | 'PREUVE_FAIBLE'
  | 'CONFLIT_REF'
  | 'FAUX_AMI_MICHAELIS';

export interface CorrectorFlag {
  code: CorrectorFlagCode;
  label_ar: string;
  darija_tip: string;
  official_rule_ar: string;
}

export const CORRECTOR_FLAG_META: Record<CorrectorFlagCode, CorrectorFlag> = {
  PREUVE_FAIBLE: {
    code: 'PREUVE_FAIBLE',
    label_ar: 'استنتاج عام بلا فكرة علمية (PREUVE_FAIBLE)',
    darija_tip:
      'ركّز شوية! كتبت «نستنتج» بصح الاستنتاج تاعك عام بلا مصطلح علمي دقيق — زيد فيه المعلومة العلمية المستخلصة باش تدي العلامة الكاملة.',
    official_rule_ar:
      'كل استنتاج لا يتضمّن مفهوماً علمياً مستخلصاً من السند لا يأخذ نقطة الاستنتاج في سلم التنقيط.',
  },
  CONFLIT_REF: {
    code: 'CONFLIT_REF',
    label_ar: 'تعارض مرجعي في الحصيلة الطاقوية (CONFLIT_REF)',
    darija_tip:
      'انتبه يا بطل! 30–32 ATP هي القيمة الحديثة في الجامعات، بصح في منهاج الباك الجزائري المعتمد الحصيلة هي 38 ATP للغلوكوز — اكتب 38 ATP باش تضمن النقطة!',
    official_rule_ar:
      'المرجع الرسمي في البكالوريا الجزائرية يعتمد الحصيلة الطاقوية 38 ATP لكل جزيئة غلوكوز.',
  },
  FAUX_AMI_MICHAELIS: {
    code: 'FAUX_AMI_MICHAELIS',
    label_ar: 'خلط بين منحنى التشبّع والمنحنى الجرسي (FAUX_AMI)',
    darija_tip:
      'ركّز شوية يا بطل! عبارة «جرسية الشكل» تتقال غير لمنحنى pH ولا درجة الحرارة — منحنى تركيز الركيزة فيه «تزايد ثم ثبات عند السرعة الأعظمية Vmax» (تشبّع).',
    official_rule_ar:
      'تُستعمل عبارة «منحنى جرسي» لتأثير pH أو الحرارة فقط، وليس لمنحنى التشبّع الإنزيمي بالركيزة.',
  },
};

// Authentic Algerian student spelling variants & OCR/shorthand equivalents from dictionnaire_final.json
const ALGERIAN_GRAPHIC_VARIANTS: readonly [RegExp, string][] = [
  [/الڨابا|الغابا|قابا/gi, 'gaba'],
  [/الأسيتيلكولين|الاسيتيلكولين|الأسيتيل\s*كولين|الاسيتيل\s*كولين/gi, 'الاستيل كولين'],
  [/\bach\b/gi, 'الاستيل كولين'],
  [/قنواة/g, 'قنوات'],
  [/العظل/g, 'العضل'],
  [/عظل/g, 'عضل'],
  [/يذخل/g, 'يدخل'],
  [/الكلسيوم/g, 'الكالسيوم'],
  [/الاروماتاز|الأروماتاز/g, 'الاروماتاز'],
  [/الاندروجين|الأندروجين/g, 'الاندروجين'],
  [/الاستيراديول|الإستراديول|الاستراديول|استراديول/g, 'الاستراديول'],
  [/الكريستين/g, 'الكيرستين'],
  [/\bqrt\b/gi, 'الكيرستين'],
  [/\b8120\b/g, 'gp120'],
  [/\bafp\b/gi, 'atp'],
  [/\(\s*\+\s*na\s*\)/gi, 'na+'],
  [/\(\s*[−-]\s*cl\s*\)/gi, 'cl-'],
];

// Algerian Darija functional equivalents tolerated in drafts (dictionnaire_final.json -> normalisation.darija.lexique)
const DARIJA_TO_FUSHA_REPLACEMENTS: readonly [RegExp, string][] = [
  [/ما\s+يصرالوش/g, 'لا يتاثر'],
  [/ما\s+تخدمش/g, 'لا تعمل'],
  [/باش/g, 'من اجل ان'],
  [/كلش/g, 'كل شيء'],
  [/تاع/g, 'الخاص ب'],
  [/مكاش/g, 'لا يوجد'],
  [/يمشي|تمشي/g, 'يعمل'],
  [/يولي/g, 'يصبح'],
  [/يحبس|تحبس/g, 'يوقف'],
  [/يلصق/g, 'يرتبط'],
  [/يدير/g, 'يحدث'],
];

const GENERIC_EMPTY_CONCLUSION_PATTERNS: readonly string[] = [
  'يدل على ذلك',
  'يدل علي ذلك',
  'يدل على هذا',
  'يدل علي هذا',
  'كما هو مبين في الوثيقه',
  'كما هو موضح في الوثيقه',
  'كما يظهر في الوثيقه',
  'هذا صحيح',
];

const CONCLUSION_MARKERS: readonly string[] = [
  'نستنتج',
  'استنتج',
  'نستخلص',
  'ومنه',
  'اذن',
  'بالتالي',
];

/**
 * Normalizes Arabic/Algerian BAC SVT answers for tolerant matching without penalizing
 * Algerian orthographic variants, diacritics, hamza/taa marbuta, or Darija connectors.
 */
export function normalizeBacText(input: string): string {
  let out = input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // strip Latin accents
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // strip Arabic tashkeel & tatweel
    .toLowerCase();

  for (const [pattern, replacement] of ALGERIAN_GRAPHIC_VARIANTS) {
    out = out.replace(pattern, replacement);
  }

  for (const [pattern, replacement] of DARIJA_TO_FUSHA_REPLACEMENTS) {
    out = out.replace(pattern, replacement);
  }

  return out
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Detects official BAC corrector flags (PREUVE_FAIBLE, CONFLIT_REF, FAUX_AMI_MICHAELIS)
 * directly from student text and expected scientific entity synonyms.
 */
export function detectCorrectorFlags(
  rawAnswer: string,
  expectedSynonyms: string[],
): CorrectorFlag[] {
  const raw = rawAnswer.trim();
  if (!raw) return [];

  const normalized = normalizeBacText(raw);
  const found: CorrectorFlag[] = [];

  // 1. PREUVE_FAIBLE (conclusion_sans_noeud): conclusion marker present, but no scientific entity or generic empty formula
  let lastMarkerIdx = -1;
  let lastMarkerLen = 0;
  for (const marker of CONCLUSION_MARKERS) {
    const idx = normalized.lastIndexOf(marker);
    if (idx > lastMarkerIdx) {
      lastMarkerIdx = idx;
      lastMarkerLen = marker.length;
    }
  }

  if (lastMarkerIdx >= 0) {
    const conclusionTail = normalized.slice(lastMarkerIdx + lastMarkerLen).trim();
    const isGenericEmpty = GENERIC_EMPTY_CONCLUSION_PATTERNS.some((pat) =>
      conclusionTail.includes(pat),
    );
    const normalizedSyns = expectedSynonyms
      .map((s) => normalizeBacText(s))
      .filter((s) => s.length >= 2 && !/^\d+([.,]\d+)?$/.test(s));

    const hasScientificNodeInConclusion =
      normalizedSyns.length === 0
        ? conclusionTail.length >= 16
        : normalizedSyns.some((syn) => conclusionTail.includes(syn));

    if (isGenericEmpty || !hasScientificNodeInConclusion) {
      found.push(CORRECTOR_FLAG_META.PREUVE_FAIBLE);
    }
  }

  // 2. CONFLIT_REF: modern university 30-32 ATP cited instead of Algerian official 38 ATP
  if (
    /\b(30|32)\s*(?:جزي[ئي]ه?\s*)?(?:من\s*)?atp\b/i.test(normalized) ||
    /\batp\s*[:=]?\s*(30|32)\b/i.test(normalized) ||
    /30\s*[-–إالى]\s*32\s*atp/i.test(normalized)
  ) {
    found.push(CORRECTOR_FLAG_META.CONFLIT_REF);
  }

  // 3. FAUX_AMI_MICHAELIS: calling an enzyme saturation curve "جرسية الشكل" (reserved for pH / T°)
  const mentionsBellShape =
    normalized.includes('جرسيه الشكل') ||
    normalized.includes('منحني جرسي') ||
    normalized.includes('شكل جرس');
  const mentionsSaturationContext =
    normalized.includes('ركيزه') ||
    normalized.includes('تشبع') ||
    normalized.includes('التشبع') ||
    normalized.includes('vmax') ||
    normalized.includes('سرعه التفاعل');
  if (mentionsBellShape && mentionsSaturationContext) {
    found.push(CORRECTOR_FLAG_META.FAUX_AMI_MICHAELIS);
  }

  return found;
}
