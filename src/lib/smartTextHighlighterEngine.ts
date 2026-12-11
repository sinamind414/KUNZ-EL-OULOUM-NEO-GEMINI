// src/lib/smartTextHighlighterEngine.ts
// Pure, offline-first engine for SmartTextHighlighter inside ManhadjiyaView:
// - Custom color-coded BAC SVT text highlighting:
//   * verb       (أحمر — أفعال الأداء)
//   * concept    (أصفر — المفاهيم والكلمات المفتاحية)
//   * context    (أزرق — السياق العلمي والسندات)
//   * constraint (أخضر — القيود والشروط الحاسمة)
// - Rich Algerian BAC SVT action-verb semantic dictionary for instant tooltips
// - Deterministic tokenization, drag-range + click-token highlighting, auto-detection,
//   and bridge to MethodologyDraftPanel / ManhadjiyaDndHub.

import { normalizeBacText } from './correctorDictionary';
import type { ChecklistId } from './methodoEngine';
import type {
  DraggableKeywordItem,
  KeywordSelectionType,
} from './textSelectionHighlights';

export type SmartHighlightCategory = 'verb' | 'concept' | 'context' | 'constraint';

export interface SmartHighlightToolMeta {
  id: SmartHighlightCategory;
  /** Equivalent bucket/type in MethodologyDraftPanel & ManhadjiyaDndHub */
  draftBucket: KeywordSelectionType;
  labelAr: string;
  shortAr: string;
  colorNameAr: string;
  symbol: string;
  descriptionAr: string;
}

export const SMART_HIGHLIGHT_TOOLS: readonly SmartHighlightToolMeta[] = [
  {
    id: 'verb',
    draftBucket: 'verb',
    labelAr: 'أفعال الأداء',
    shortAr: 'فعل أدائي',
    colorNameAr: 'أحمر',
    symbol: '▲',
    descriptionAr: 'تحديد المهمة المطلوبة في التعليمة (حلّل، فسّر، استنتج، قارن، صادق...)',
  },
  {
    id: 'concept',
    draftBucket: 'data',
    labelAr: 'المفاهيم والكلمات المفتاحية',
    shortAr: 'مفهوم علمي',
    colorNameAr: 'أصفر',
    symbol: '●',
    descriptionAr: 'الجزيئات، الآليات البيولوجية، القيم الرقمية والمصطلحات العلمية الدقيقة',
  },
  {
    id: 'context',
    draftBucket: 'subject',
    labelAr: 'السياق العلمي والسندات',
    shortAr: 'سياق وسند',
    colorNameAr: 'أزرق',
    symbol: '◆',
    descriptionAr: 'الوثائق والأشكال والظاهرة المدروسة والمشكل العلمي المطروح',
  },
  {
    id: 'constraint',
    draftBucket: 'constraint',
    labelAr: 'القيود والشروط الحاسمة',
    shortAr: 'قيد وشرط',
    colorNameAr: 'أخضر',
    symbol: '■',
    descriptionAr: 'الشروط المنهجية المقيّدة للإجابة (باستغلالك، انطلاقاً من، دون تفسير...)',
  },
] as const;

export const SMART_HIGHLIGHT_TOOL_MAP: Record<
  SmartHighlightCategory,
  SmartHighlightToolMeta
> = {
  verb: SMART_HIGHLIGHT_TOOLS[0],
  concept: SMART_HIGHLIGHT_TOOLS[1],
  context: SMART_HIGHLIGHT_TOOLS[2],
  constraint: SMART_HIGHLIGHT_TOOLS[3],
};

export interface ActionVerbSemanticHint {
  id: string;
  canonicalVerbAr: string;
  verbTypeAr: string;
  checklistId: ChecklistId;
  patterns: string[];
  meaningAr: string;
  requiredStepsAr: string[];
  fatalTrapAr: string;
}

export const ACTION_VERB_DICTIONARY: readonly ActionVerbSemanticHint[] = [
  {
    id: 'verb_analyse',
    canonicalVerbAr: 'حلّل',
    verbTypeAr: 'فعل وصف واستقراء للوثيقة',
    checklistId: 'chk_analyse',
    patterns: ['حلل', 'حلّل', 'تحليل'],
    meaningAr:
      'تفكيك معطيات الوثيقة بقراءة موضوعية للتغيّرات (تزايد، تناقص، ثبات) مع ذكر القيم والوحدات، ثم الخروج باستنتاج علمي مجرّد.',
    requiredStepsAr: [
      'تقديم الوثيقة: «يمثل المنحنى/الجدول تغيّرات (المتغير) بدلالة (الشرط)».',
      'وصف التغيّرات بدقة مع القيم الرقمية والمجالات الزمنية.',
      'صياغة استنتاج علمي خالٍ من الأرقام (فكرة بيولوجية عامة).',
    ],
    fatalTrapAr:
      'إقحام التفسير (لأن / بسبب) داخل التحليل، أو إعادة كتابة الأرقام داخل الاستنتاج.',
  },
  {
    id: 'verb_interpret',
    canonicalVerbAr: 'فسّر',
    verbTypeAr: 'فعل تعليل وآلية سببية (لماذا وكيف؟)',
    checklistId: 'chk_interpret',
    patterns: ['فسر', 'فسّر', 'تفسير', 'علل', 'علّل'],
    meaningAr:
      'تقديم السبب العلمي والآلية الجزيئية أو الفيزيولوجية التي أدّت إلى ظهور النتيجة الملاحظة في الوثيقة.',
    requiredStepsAr: [
      'التذكير المختصر بالنتيجة الملاحظة في السند.',
      'استعمال رابط سببي صريح (يعود ذلك إلى / لأن / نتيجةً لـ).',
      'شرح الآلية الجزيئية الدقيقة بالربط مع مكتسبات الدرس.',
    ],
    fatalTrapAr:
      'الاكتفاء بوصف النتيجة الظاهرة دون ذكر الآلية الجزيئية المسبّبة لها.',
  },
  {
    id: 'verb_conclude',
    canonicalVerbAr: 'استنتج',
    verbTypeAr: 'فعل استخلاص فكرة علمية مجرّدة',
    checklistId: 'chk_analyse',
    patterns: ['استنتج', 'استخلاص', 'استخلص'],
    meaningAr:
      'الوصول إلى معلومة علمية جديدة غير مكتوبة صراحةً في الوثيقة، انطلاقاً من الربط المنطقي لمعطياتها.',
    requiredStepsAr: [
      'البدء برابط استنتاجي واضح (ومنه نستنتج أن / إذن).',
      'صياغة قاعدة أو علاقة علمية دقيقة ومجرّدة.',
    ],
    fatalTrapAr:
      'تكرار الملاحظة أو ذكر الأرقام من جديد بدل استخلاص الدلالة العلمية.',
  },
  {
    id: 'verb_compare',
    canonicalVerbAr: 'قارن',
    verbTypeAr: 'فعل إبراز أوجه التشابه والاختلاف',
    checklistId: 'chk_compare',
    patterns: ['قارن', 'مقارن', 'مقارنة', 'ميز', 'ميّز'],
    meaningAr:
      'المقابلة المنهجية بين حالتين أو تجربتين لإبراز نقاط التشابه ونقاط الاختلاف باستعمال روابط المقارنة، متبوعةً باستنتاج.',
    requiredStepsAr: [
      'ذكر أوجه التشابه بين السندين أو الحالتين.',
      'ذكر أوجه الاختلاف باستخدام روابط (بينما، في حين، أما، على عكس).',
      'الخروج باستنتاج يفسّر دلالة الفرق.',
    ],
    fatalTrapAr:
      'تحليل كل حالة على حدة في فقرتين منفصلتين دون مقابلة مباشرة وروابط مقارنة.',
  },
  {
    id: 'verb_hypothesis',
    canonicalVerbAr: 'اقترح فرضية',
    verbTypeAr: 'فعل صياغة حل مؤقت قابل للاختبار',
    checklistId: 'chk_hypothesis',
    patterns: ['اقترح', 'فرضية', 'فرضيتين', 'فرضيات'],
    meaningAr:
      'تقديم تفسير علمي مؤقت ومنطقي للمشكل المطروح ينسجم مع معطيات السند، ويُصاغ بدقة ليكون قابلاً للمصادقة لاحقاً.',
    requiredStepsAr: [
      'الانطلاق من معطى السند والمشكل العلمي.',
      'صياغة فرضية علمية واضحة ومحدّدة (تتضمن الآلية المحتملة).',
      'تجنّب الفرضيات الغامضة أو المتناقضة مع معطيات التمرين.',
    ],
    fatalTrapAr:
      'كتابة فرضية عامة جداً مثل «الدواء يؤثر سلباً» دون تحديد مستوى وموقع التأثير.',
  },
  {
    id: 'verb_validate',
    canonicalVerbAr: 'صادق',
    verbTypeAr: 'فعل حكم وتقييم للفرضيات',
    checklistId: 'chk_complex_validate',
    patterns: ['صادق', 'ناقش', 'تحقق', 'تأكيد'],
    meaningAr:
      'إصدار حكم صريح على صحة أو خطأ كل فرضية مقترحة سابقاً، بالاعتماد على أدلة مستخرجة من استغلال الوثائق.',
    requiredStepsAr: [
      'استغلال كل أشكال الوثيقة أولاً واستخراج الاستنتاجات الجزئية.',
      'الربط المنطقي بين النتائج المستخلصة ومحتوى الفرضيات.',
      'كتابة سطر حكم صريح: «وهذا ما يؤكد صحة الفرضية (1) وينفي الفرضية (2)».',
    ],
    fatalTrapAr:
      'نسيان النطق الصريح بالحكم على جميع الفرضيات (التأكيد والنفي معاً).',
  },
  {
    id: 'verb_explain_complex',
    canonicalVerbAr: 'اشرح / بيّن / وضّح',
    verbTypeAr: 'فعل مهمة مركّبة (استغلال + ربط + تركيب)',
    checklistId: 'chk_complex_validate',
    patterns: ['اشرح', 'شرح', 'بين', 'بيّن', 'وضح', 'وضّح', 'اثبت', 'أثبت', 'استدل'],
    meaningAr:
      'تعليمة مفتوحة ومركّبة تتطلب المرور تلقائياً باستغلال كل شكل من الوثيقة (تحليل/تفسير + استنتاج)، ثم الربط والتركيب للإجابة الكاملة.',
    requiredStepsAr: [
      'تفكيك المهمة إلى استغلال كل شكل على حدة (استغلال الشكل أ ← استنتاج، الشكل ب ← استنتاج).',
      'إنجاز فقرة «الربط والتركيب» التي تدمج الاستنتاجات مع المكتسبات.',
      'الإجابة المباشرة على المشكل المطروح في التعليمة.',
    ],
    fatalTrapAr:
      'القفز مباشرة إلى الشرح النظري من الدرس دون استغلال معطيات الوثائق المرفقة.',
  },
  {
    id: 'verb_scientific_text',
    canonicalVerbAr: 'لخّص / نص علمي',
    verbTypeAr: 'فعل بناء وهيكلة (مقدمة + عرض + خاتمة)',
    checklistId: 'chk_scientific_text',
    patterns: ['لخص', 'لخّص', 'نص علمي', 'نصا علميا', 'حرر'],
    meaningAr:
      'تحرير فقرة علمية مهيكلة تجمع الموارد المعرفية والمنهجية بتسلسل منطقي مضبوط حول الإشكالية المطروحة.',
    requiredStepsAr: [
      'مقدمة: تمهيد علمي ينتهي بطرح الإشكالية بصيغة استفهامية.',
      'عرض: شرح المراحل والآليات بتسلسل منطقي ومصطلحات دقيقة.',
      'خاتمة: خلاصة مركّزة تجيب مباشرة على الإشكالية.',
    ],
    fatalTrapAr:
      'كتابة النص العلمي على شكل مطّات مبعثرة أو نسيان طرح الإشكالية في المقدمة.',
  },
  {
    id: 'verb_schema',
    canonicalVerbAr: 'أنجز مخططاً',
    verbTypeAr: 'فعل تمثيل تخطيطي وظيفي',
    checklistId: 'chk_schema',
    patterns: ['مخطط', 'مخططا', 'ارسم', 'رسم', 'انجز', 'أنجز'],
    meaningAr:
      'تمثيل العلاقات الوظيفية والآليات المتسلسلة داخل إطارات وأسهم اتجاهية واضحة مع عنوان ومفتاح دقيقين.',
    requiredStepsAr: [
      'تنظيم العناصر في إطارات متسلسلة مرتبطة بأسهم تحمل أفعالاً وظيفية.',
      'إضافة عنوان علمي دقيق للمخطط.',
      'تضمين البيانات والمفتاح عند وجود رموز أو ألوان.',
    ],
    fatalTrapAr:
      'إهمال العنوان أو رسم أسهم بلا دلالة وظيفية توضّح العلاقة بين العناصر.',
  },
] as const;

export interface BacHighlighterPassage {
  id: string;
  titleAr: string;
  unitAr: string;
  yearTagAr: string;
  text: string;
}

export const BAC_HIGHLIGHTER_PASSAGES: readonly BacHighlighterPassage[] = [
  {
    id: 'bac_sarin_synapse',
    titleAr: 'غاز السارين (GB) والنقل المشبكي',
    unitAr: 'الاتصال العصبي',
    yearTagAr: 'نموذج بكالوريا · تمرين مسعى علمي',
    text: 'يؤدي استنشاق غاز السارين (GB) إلى شلل وتشنّج عضلي خطير نتيجة اختلال النقل المشبكي على مستوى اللوحة المحركة. باستغلال الوثيقة (2) ومعارفك المكتسبة، حلّل منحنى تغيّر كمية الأستيل كولين في الشق المشبكي، ثم فسّر آلية تأثير غاز السارين على إنزيم AChE، واشرح سبب استمرار فتح القنوات الكيميائية لـ Na+ مع المصادقة على الفرضية (1).',
  },
  {
    id: 'bac_rifa_protein',
    titleAr: 'المضاد الحيوي الريفاميسين وتركيب البروتين',
    unitAr: 'تركيب البروتين',
    yearTagAr: 'نموذج بكالوريا · تمرين استرجاع واستدلال',
    text: 'يتوقف تكاثر البكتيريا الممرضة عند معاملتها بالمضاد الحيوي الريفاميسين الذي يستهدف آلية التعبير المورثي. انطلاقاً من معطيات الشكل (أ) والشكل (ب)، قارن نسبة دمج اليوريدين المشع في وجود وغياب الريفاميسين، ثم استنتج مستوى تأثير هذا الدواء على إنزيم ARN بوليميراز، ولخّص في نص علمي آلية تركيب البروتين مبيّناً تأثير الريفاميسين.',
  },
  {
    id: 'bac_calvin_photo',
    titleAr: 'حلقة كالفن وحجب الضوء في الصانعة الخضراء',
    unitAr: 'التركيب الضوئي',
    yearTagAr: 'نموذج بكالوريا · تمرين تحليل واستنتاج',
    text: 'لدراسة التكامل بين المرحلة الكيموضوئية والمرحلة الكيموحيوية داخل الصانعة الخضراء، نتابع تركيز كل من APG و RuDP بدلالة الزمن في وجود الضوء ثم عند حجبه. باستغلالك الدقيق لمعطيات المنحنى (شكل 1)، حلّل تغيّرات تركيز APG و RuDP عند الانتقال إلى الظلام، ثم اقترح فرضية تفسّر بها توقف تجديد RuDP في غياب نواتج ATP و NADPH,H+.',
  },
  {
    id: 'bac_cftr_mutation',
    titleAr: 'طفرة قناة CFTR ΔF508 والتليف الكيسي',
    unitAr: 'العلاقة بين بنية ووظيفة البروتين',
    yearTagAr: 'نموذج بكالوريا · مهمة مركّبة',
    text: 'يعاني المصابون بمرض التليف الكيسي من إفراز مخاط لزج يعيق المبادلات التنفسية بسبب خلل في البروتين الغشائي CFTR المسؤول عن إخراج شوارد Cl-. باستغلال نتائج برنامج Anagène (الوثيقة 1)، بيّن أصل الخلل الوراثي المتمثّل في حذف ثلاث نيكليوتيدات (CTT) وضياع الحمض الأميني الفينيل ألانين 508، ثم فسّر فقدان البنية الفراغية الوظيفية للقناة وصادق على الفرضية المقترحة.',
  },
] as const;

export interface SmartHighlightSpan {
  start: number;
  end: number;
  category: SmartHighlightCategory;
}

export interface PassageToken {
  index: number;
  start: number;
  end: number;
  text: string;
  isWord: boolean;
}

/**
 * Strips common Arabic proclitics (و، ف، ب، ل، ك) when matching action verbs
 * like "وفسّر", "فحلّل", "واشرح", "وصادق".
 */
function normalizeArabicVerbCandidate(raw: string): string {
  const cleaned = normalizeBacText(raw).replace(/[^\p{L}\p{N}\s+-]/gu, '').trim();
  if (!cleaned) return '';
  return cleaned;
}

/**
 * Looks up the pedagogical BAC SVT semantic hint for any highlighted Arabic action verb.
 * Returns null only if input is completely empty; returns an exact match from
 * ACTION_VERB_DICTIONARY or a smart general action-verb coaching fallback.
 */
export function lookupActionVerbHint(rawText: string): ActionVerbSemanticHint | null {
  const norm = normalizeArabicVerbCandidate(rawText);
  if (!norm) return null;

  const words = norm.split(/\s+/).filter(Boolean);
  const candidates = new Set<string>([norm]);
  for (const w of words) {
    candidates.add(w);
    // Handle conjunction/preposition prefixes like "و", "ف", "ل", "ب"
    if (w.length >= 4 && ['و', 'ف', 'ب', 'ل'].includes(w[0])) {
      candidates.add(w.slice(1));
    }
    // Handle "ال" definite prefix (e.g. "المصادقة" -> "مصادقة")
    if (w.startsWith('ال') && w.length >= 5) {
      candidates.add(w.slice(2));
    }
  }

  for (const entry of ACTION_VERB_DICTIONARY) {
    for (const pattern of entry.patterns) {
      const normPattern = normalizeBacText(pattern);
      for (const cand of candidates) {
        if (cand === normPattern || cand.includes(normPattern)) {
          return entry;
        }
      }
    }
  }

  // Handle derived verbal nouns like "المصادقة" -> صادق
  for (const cand of candidates) {
    if (cand.includes('مصادق')) {
      return ACTION_VERB_DICTIONARY.find((v) => v.id === 'verb_validate') ?? null;
    }
    if (cand.includes('مقارن')) {
      return ACTION_VERB_DICTIONARY.find((v) => v.id === 'verb_compare') ?? null;
    }
  }

  return {
    id: 'verb_generic',
    canonicalVerbAr: rawText.trim(),
    verbTypeAr: 'فعل أدائي في تعليمة البكالوريا',
    checklistId: 'chk_complex_validate',
    patterns: [],
    meaningAr:
      'يحدّد هذا الفعل المهمة الدقيقة المنتظرة منك في ورقة الإجابة؛ احرص على ربطه بمعطيات الوثيقة والمكتسبات العلمية.',
    requiredStepsAr: [
      'اقرأ القيود المرتبطة بالفعل (باستغلال الوثيقة، بدقة، دون تفسير...).',
      'نفّذ المهمة بالترتيب المنهجي (استغلال السند ← ربط علمي ← استنتاج).',
    ],
    fatalTrapAr:
      'تجاهل حدود الفعل الأدائي أو الخلط بين الوصف (التحليل) والتعليل (التفسير).',
  };
}

/**
 * Splits a BAC passage into alternating word/non-word tokens with exact character offsets
 * so both single-click word painting and drag-range phrase painting stay 100% offset-accurate.
 */
export function tokenizePassageForHighlighting(text: string): PassageToken[] {
  if (!text) return [];
  const regex =
    /([\p{L}\p{M}\p{N}]+(?:[+-][\p{L}\p{M}\p{N}]*)?)|([^\p{L}\p{M}\p{N}]+)/gu;
  const tokens: PassageToken[] = [];
  let match: RegExpExecArray | null;
  let index = 0;

  while ((match = regex.exec(text)) !== null) {
    const tokenText = match[0];
    const start = match.index;
    const end = start + tokenText.length;
    tokens.push({
      index,
      start,
      end,
      text: tokenText,
      isWord: Boolean(match[1]),
    });
    index += 1;
  }

  return tokens;
}

function mergeAdjacentSmartSpans(
  sorted: readonly SmartHighlightSpan[],
): SmartHighlightSpan[] {
  const merged: SmartHighlightSpan[] = [];
  for (const span of sorted) {
    const prev = merged[merged.length - 1];
    if (prev && prev.category === span.category && prev.end >= span.start) {
      prev.end = Math.max(prev.end, span.end);
    } else {
      merged.push({ ...span });
    }
  }
  return merged;
}

export function applySmartSpan(
  existing: readonly SmartHighlightSpan[],
  rawStart: number,
  rawEnd: number,
  category: SmartHighlightCategory,
): SmartHighlightSpan[] {
  const start = Math.max(0, Math.min(rawStart, rawEnd));
  const end = Math.max(0, Math.max(rawStart, rawEnd));
  if (end <= start) return [...existing];

  const trimmed: SmartHighlightSpan[] = [];
  for (const span of existing) {
    if (span.end <= span.start) continue;
    if (span.end <= start || span.start >= end) {
      trimmed.push(span);
      continue;
    }
    if (span.start < start) {
      trimmed.push({ start: span.start, end: start, category: span.category });
    }
    if (span.end > end) {
      trimmed.push({ start: end, end: span.end, category: span.category });
    }
  }

  trimmed.push({ start, end, category });
  trimmed.sort((a, b) => a.start - b.start || a.end - b.end);
  return mergeAdjacentSmartSpans(trimmed);
}

export function removeSmartSpan(
  existing: readonly SmartHighlightSpan[],
  rawStart: number,
  rawEnd: number,
): SmartHighlightSpan[] {
  const start = Math.max(0, Math.min(rawStart, rawEnd));
  const end = Math.max(0, Math.max(rawStart, rawEnd));
  if (end <= start) return [...existing];

  const next: SmartHighlightSpan[] = [];
  for (const span of existing) {
    if (span.end <= span.start) continue;
    if (span.end <= start || span.start >= end) {
      next.push(span);
      continue;
    }
    if (span.start < start) {
      next.push({ start: span.start, end: start, category: span.category });
    }
    if (span.end > end) {
      next.push({ start: end, end: span.end, category: span.category });
    }
  }
  next.sort((a, b) => a.start - b.start || a.end - b.end);
  return mergeAdjacentSmartSpans(next);
}

export function getTokenHighlightCategory(
  spans: readonly SmartHighlightSpan[],
  start: number,
  end: number,
): SmartHighlightCategory | null {
  for (const span of spans) {
    if (span.start < end && span.end > start) {
      return span.category;
    }
  }
  return null;
}

/**
 * Click-to-highlight toggle on a token:
 * - If already highlighted with the same category -> removes highlight.
 * - Otherwise -> paints the token with `activeCategory`.
 */
export function toggleTokenHighlight(
  spans: readonly SmartHighlightSpan[],
  start: number,
  end: number,
  activeCategory: SmartHighlightCategory,
): SmartHighlightSpan[] {
  const current = getTokenHighlightCategory(spans, start, end);
  if (current === activeCategory) {
    return removeSmartSpan(spans, start, end);
  }
  return applySmartSpan(spans, start, end, activeCategory);
}

const AUTO_CONSTRAINT_PHRASES = [
  'باستغلالك الدقيق',
  'باستغلال الوثيقة (2) ومعارفك المكتسبة',
  'باستغلال الوثيقة (2)',
  'باستغلال نتائج برنامج Anagène (الوثيقة 1)',
  'انطلاقاً من معطيات الشكل (أ) والشكل (ب)',
  'باستغلالك',
  'باستغلال',
  'انطلاقاً من',
  'دون تفسير',
  'بدلالة الزمن',
];

const AUTO_CONTEXT_PHRASES = [
  'الوثيقة (2)',
  'الوثيقة (1)',
  'الشكل (أ)',
  'الشكل (ب)',
  'شكل 1',
  'المنحنى (شكل 1)',
  'اللّوحة المحركة',
  'اللوحة المحركة',
  'الشق المشبكي',
  'الصانعة الخضراء',
  'النقل المشبكي',
  'المرحلة الكيموضوئية',
  'المرحلة الكيموحيوية',
  'برنامج Anagène',
  'التليف الكيسي',
  'التعبير المورثي',
];

const AUTO_CONCEPT_PHRASES = [
  'غاز السارين (GB)',
  'الأستيل كولين',
  'إنزيم AChE',
  'القنوات الكيميائية لـ Na+',
  'الريفاميسين',
  'اليوريدين المشع',
  'إنزيم ARN بوليميراز',
  'تركيب البروتين',
  'APG',
  'RuDP',
  'ATP',
  'NADPH,H+',
  'البروتين الغشائي CFTR',
  'شوارد Cl-',
  'الفينيل ألانين 508',
  'البنية الفراغية الوظيفية',
  'تشنّج عضلي',
  'مخاط لزج',
];

const AUTO_VERB_PHRASES = [
  'المصادقة على الفرضية',
  'اقترح فرضية',
  'لخّص في نص علمي',
  'نص علمي',
  'حلّل',
  'حلل',
  'فسّر',
  'فسر',
  'اشرح',
  'واشرح',
  'قارن',
  'استنتج',
  'بيّن',
  'وضّح',
  'وضح',
  'صادق',
  'وصادق',
  'أنجز مخططاً',
];

const WORD_CHAR_RE = /[\p{L}\p{M}\p{N}]/u;

/**
 * Automatically detects action verbs, key scientific concepts, scientific context/documents,
 * and methodological constraints in a BAC SVT passage so students can see an instant example
 * or check their own manual highlighting.
 */
export function autoDetectSmartHighlights(text: string): SmartHighlightSpan[] {
  if (!text.trim()) return [];
  let spans: SmartHighlightSpan[] = [];

  const applyPhraseList = (
    phrases: readonly string[],
    category: SmartHighlightCategory,
  ) => {
    const sorted = [...phrases].sort((a, b) => b.length - a.length);
    for (const phrase of sorted) {
      let searchFrom = 0;
      while (searchFrom < text.length) {
        const idx = text.indexOf(phrase, searchFrom);
        if (idx === -1) break;
        const end = idx + phrase.length;
        const prevChar = idx > 0 ? text[idx - 1] : '';
        const nextChar = end < text.length ? text[end] : '';
        const startsMidWord = prevChar !== '' && WORD_CHAR_RE.test(prevChar);
        const endsMidWord = nextChar !== '' && WORD_CHAR_RE.test(nextChar);
        // Avoid overwriting an already-classified span from higher priority or matching mid-word
        const overlapsExisting = spans.some(
          (s) => s.start < end && s.end > idx,
        );
        if (!startsMidWord && !endsMidWord && !overlapsExisting) {
          spans = applySmartSpan(spans, idx, end, category);
        }
        searchFrom = end;
      }
    }
  };

  // Priority: verbs (red) > constraints (green) > concepts (yellow) > context (blue)
  applyPhraseList(AUTO_VERB_PHRASES, 'verb');
  applyPhraseList(AUTO_CONSTRAINT_PHRASES, 'constraint');
  applyPhraseList(AUTO_CONCEPT_PHRASES, 'concept');
  applyPhraseList(AUTO_CONTEXT_PHRASES, 'context');

  return spans;
}

export interface SmartHighlightItemSummary {
  id: string;
  text: string;
  category: SmartHighlightCategory;
  start: number;
  end: number;
  verbHint: ActionVerbSemanticHint | null;
}

export function summarizeSmartHighlights(
  text: string,
  spans: readonly SmartHighlightSpan[],
): {
  items: SmartHighlightItemSummary[];
  countsByCategory: Record<SmartHighlightCategory, number>;
  verbItems: SmartHighlightItemSummary[];
  total: number;
} {
  const countsByCategory: Record<SmartHighlightCategory, number> = {
    verb: 0,
    concept: 0,
    context: 0,
    constraint: 0,
  };

  const items: SmartHighlightItemSummary[] = [];
  const seen = new Set<string>();

  for (const span of spans) {
    const snippet = text.slice(span.start, span.end).trim();
    if (!snippet) continue;
    const dedupKey = `${span.category}:${snippet}`;
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);

    countsByCategory[span.category] += 1;
    items.push({
      id: `sth:${span.start}-${span.end}:${span.category}`,
      text: snippet,
      category: span.category,
      start: span.start,
      end: span.end,
      verbHint: span.category === 'verb' ? lookupActionVerbHint(snippet) : null,
    });
  }

  return {
    items,
    countsByCategory,
    verbItems: items.filter((item) => item.category === 'verb'),
    total: items.length,
  };
}

export function toDraggableKeywords(
  text: string,
  spans: readonly SmartHighlightSpan[],
  passageId: string,
): DraggableKeywordItem[] {
  const summary = summarizeSmartHighlights(text, spans);
  return summary.items.map((item) => ({
    id: `smart:${passageId}:${item.start}-${item.end}:${item.category}`,
    text: item.text,
    type: SMART_HIGHLIGHT_TOOL_MAP[item.category].draftBucket,
  }));
}

export const SMART_HIGHLIGHTER_STORAGE_KEY = 'kunz_smart_text_highlighter_v1';

const VALID_CATEGORIES = new Set<SmartHighlightCategory>([
  'verb',
  'concept',
  'context',
  'constraint',
]);

export function loadSmartHighlights(passageId: string): SmartHighlightSpan[] {
  if (typeof window === 'undefined' || !passageId) return [];
  try {
    const raw = window.localStorage.getItem(SMART_HIGHLIGHTER_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return [];
    const list = (parsed as Record<string, unknown>)[passageId];
    if (!Array.isArray(list)) return [];
    return list
      .filter((item): item is SmartHighlightSpan => {
        if (!item || typeof item !== 'object') return false;
        const rec = item as Record<string, unknown>;
        return (
          typeof rec.start === 'number' &&
          typeof rec.end === 'number' &&
          Number.isFinite(rec.start) &&
          Number.isFinite(rec.end) &&
          rec.end > rec.start &&
          typeof rec.category === 'string' &&
          VALID_CATEGORIES.has(rec.category as SmartHighlightCategory)
        );
      })
      .map((s) => ({
        start: Math.max(0, Math.floor(s.start)),
        end: Math.max(0, Math.floor(s.end)),
        category: s.category,
      }));
  } catch {
    return [];
  }
}

export function saveSmartHighlights(
  passageId: string,
  spans: readonly SmartHighlightSpan[],
): void {
  if (typeof window === 'undefined' || !passageId) return;
  try {
    const raw = window.localStorage.getItem(SMART_HIGHLIGHTER_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : null;
    const store: Record<string, SmartHighlightSpan[]> =
      parsed && typeof parsed === 'object'
        ? (parsed as Record<string, SmartHighlightSpan[]>)
        : {};
    if (spans.length === 0) {
      delete store[passageId];
    } else {
      store[passageId] = [...spans];
    }
    window.localStorage.setItem(SMART_HIGHLIGHTER_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota / private mode errors
  }
}
