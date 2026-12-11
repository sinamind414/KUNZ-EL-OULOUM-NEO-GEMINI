// src/lib/lessonConciseSummary.ts
// Pure deterministic formatter for the "موجز وهادف" (Concise & Purposeful)
// revision view: exposes ONLY the lesson's main headings and its focused
// BAC methodology summary so the student stays calm and distraction-free.

import type {
  ProgramChapter,
  ProgramChapterId,
} from '../data/nationalProgramData.ts';

export interface ConciseMethodologySummary {
  /** Direct 1-line methodology approach for tackling this unit in the BAC exam */
  examApproachAr: string;
  /** Exact grader keywords (short terms only, zero paragraphs) */
  keywordsAr: string[];
  /** Concise single-sentence methodology trap to avoid */
  trapToAvoidAr: string;
}

export interface ConciseLessonSummary {
  chapterId: ProgramChapterId;
  code: string;
  titleAr: string;
  /** Strictly clean main headings of the lesson (no detail paragraphs) */
  mainHeadingsAr: string[];
  /** Focused methodology summary for BAC exam execution */
  methodologySummary: ConciseMethodologySummary;
}

/**
 * Curated 1-line BAC methodology directives per official chapter (ONEC SVT 3AS).
 * Kept strictly short, actionable, and objective (<= 140 chars).
 */
const CHAPTER_METHODO_DIRECTIVES: Record<ProgramChapterId, string> = {
  u1: 'اربُط تسلسل النكليوتيدات ← ARNm ← تتابع الأحماض الأمينية، وفي التمرين 3 استغل وثائق المضاد الحيوي لتحديد مرحلة التثبيط بدقة.',
  u2: 'حدّد شحنة الحمض الأميني بمقارنة pH مع pHi، واربط دائماً: تتابع الأحماض ← الروابط ← البنية الفراغية المستقرة ← الوظيفة.',
  u3: 'فسّر ثبات السرعة الأعظمية Vmax بتشبع المواقع الفعالة، وميّز في التثبيط التنافسي بين الارتباط بالموقع الفعال وتغيّر الشكل.',
  u4: 'حدّد نوع الاستجابة أولاً (خلطية أم خلوية) ثم اربط: انتقاء نسيلي ← تحفيز عبر IL-2 من LT4 ← تنفيذ وإقصاء اللاذات.',
  u5: 'فرّق بين القنوات الفولطية على الليف والكيميائية في الغشاء بعد المشبكي، واستنتج موقع تأثير السم أو الدواء خطوة بخطوة.',
  'd2-photo': 'افصل منهجياً بين المرحلة الكيموضوئية (تيلاكويد: O₂ + ATP + NADPH) والكيموحيوية (حشوة: تثبيت CO₂)، ثم أظهر الازدواجية بينهما.',
  'd2-resp': 'قارن المردود الطاقوي والمقر الخلوي بدقة: هدم كلي في الميتوكوندري بوجود O₂ (38 ATP) مقابل هدم جزئي في الهيولى (2 ATP).',
  'd2-bilan': 'وضّح التكامل بين الصانعة والميتوكوندري عند النبات نهاراً وليلاً، واربط إماهة ATP مباشرة بالوظيفة الخلوية المستهلكة للطاقة.',
  'd3-plates': 'استغل شواهد التباعد (المغناطيسية، GPS) والتقارب (بينيوف، الحفر) كأدلة ملموسة قبل ربطها بمحرك تيارات الحمل الحراري.',
  'd3-earth': 'ترجم تغيّرات سرعة الموجات P و S مباشرة إلى حالة الوسط الفيزيائية وحدّد الانقطاعات الثلاثة (موهو، غوتنبرغ، ليمان).',
  'd3-struct': 'ميّز في كل سياق تكتوني بين الصخور المميزة وسبب الانصهار الجزئي (انخفاض الضغط في الظهرة، إماهة البيريدوتيت في الغوص).',
};

function stripLeadingNumbering(raw: string): string {
  return raw.replace(/^\s*\d+\s*[.\-–—)]\s*/, '').trim();
}

function trimConciseTrap(raw: string): string {
  const cleaned = raw
    .replace(/^(أكبر فخ في الباك:|خطأ شائع في الباك:|فخ كلاسيكي في الباك:|فخ الجيولوجيا الشهير:|أخطر فخ في الجيولوجيا:)\s*/u, '')
    .trim();
  return cleaned;
}

/**
 * Builds the distraction-free "موجز وهادف" revision card for any official 3AS chapter.
 * Exposes ONLY:
 * 1. Main headings (`mainHeadingsAr`)
 * 2. Focused methodology summary (`methodologySummary`)
 */
export function buildConciseLessonSummary(
  chapter: ProgramChapter,
): ConciseLessonSummary {
  const mainHeadingsAr = chapter.chainSteps
    .map((step) => stripLeadingNumbering(step.title))
    .filter((heading) => heading.length > 0);

  const keywordsAr = chapter.keyTerms
    .map((item) => item.term.trim())
    .filter((term) => term.length > 0);

  const examApproachAr =
    CHAPTER_METHODO_DIRECTIVES[chapter.id] ?? chapter.bacBlueprint.ex1Ar.trim();

  return {
    chapterId: chapter.id,
    code: chapter.code,
    titleAr: chapter.titleAr,
    mainHeadingsAr,
    methodologySummary: {
      examApproachAr,
      keywordsAr,
      trapToAvoidAr: trimConciseTrap(chapter.fatalTrapAr),
    },
  };
}
