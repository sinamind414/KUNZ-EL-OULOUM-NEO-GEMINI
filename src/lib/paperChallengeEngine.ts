// src/lib/paperChallengeEngine.ts
// Pure engine for the Weekly Paper Bridge ("تحدّي الورقة · 25 دقيقة" — Vendredi / Samedi).
// Bridges mobile active learning to actual double-sheet BAC SVT drafting (Ex. 2: 7 pts & Ex. 3: 8 pts)
// followed by a 4-criterion ONEC red-pen self-audit.

import type { ProgramChapterId } from '../data/nationalProgramData';
import { SCIENTIFIC_PLATES, type DrillGraphId, type PlateImageSpec } from './drillVisuals';
import type { ResolvedP0VisualBundle } from './manhadjiyaP0Visuals';
import { readEncryptedStorage, writeEncryptedStorage } from './secureLocalStorage';

export interface PaperAuditCriterion {
  id: string;
  labelAr: string;
  onecDetailAr: string;
  points: number;
  mistakeRuleAr: string;
}

export interface PaperMiniSubject {
  id: string;
  chapterId: ProgramChapterId;
  exerciseTypeAr: 'التمرين 2 · استدلال علمي (7 ن)' | 'التمرين 3 · مسعى علمي (8 ن)';
  totalPoints: 7 | 8;
  durationMinutes: 25;
  titleAr: string;
  domainShortAr: string;
  contextAr: string;
  instructionsAr: readonly string[];
  figureLabelAr: string;
  figureTitleAr: string;
  figureCaptionAr: string;
  drillGraphId: DrillGraphId;
  auditCriteria: readonly [
    PaperAuditCriterion,
    PaperAuditCriterion,
    PaperAuditCriterion,
    PaperAuditCriterion,
  ];
}

export interface PaperChallengeRecord {
  subjectId: string;
  completedAtIso: string;
  scorePoints: number;
  totalPoints: number;
  pct: number;
  checkedCriteriaIds: readonly string[];
}

export interface PaperAuditResult {
  scorePoints: number;
  totalPoints: number;
  pct: number;
  missedCriteria: readonly PaperAuditCriterion[];
  verdictAr: string;
}

const PAPER_HISTORY_STORAGE_KEY = 'kunz_paper_challenge_history_v1';

export const PAPER_MINI_SUBJECTS: readonly PaperMiniSubject[] = [
  {
    id: 'paper-u1-rifampicin',
    chapterId: 'u1',
    exerciseTypeAr: 'التمرين 3 · مسعى علمي (8 ن)',
    totalPoints: 8,
    durationMinutes: 25,
    titleAr: 'تأثير المضاد الحيوي الريفامبيسين على تكاثر البكتيريا',
    domainShortAr: 'المجال 1 · الوحدة 1',
    contextAr:
      'يُستعمل المضاد الحيوي «الريفامبيسين» لعلاج بعض الإصابات البكتيرية الخطيرة لقدرته على كبح تركيب البروتينات البكتيرية. نريد تحديد المرحلة المستهدفة بدقة على ورقة الإجابة.',
    instructionsAr: [
      '1. حلّل المنحنى (تغيّر نسبة دمج U* بدلالة تركيز الريفامبيسين) دون إدراج التفسير.',
      '2. اقترح فرضيتين تفسيريتين جازمتين (بدون كلمة «ربما») حول آلية كبح تركيب البروتين.',
      '3. صادق على إحدى الفرضيتين باستغلال معطى انعدام تركيب ARNm وبقاء الريبوزوم سليماً.',
    ],
    figureLabelAr: 'الوثيقة 1 · قياس نسبة دمج اليوريدين المشع U* بدلالة تركيز الريفامبيسين',
    figureTitleAr: 'نسبة دمج U* (%) بدلالة تركيز الريفامبيسين (µg/mL)',
    figureCaptionAr:
      'استخرج القيم عند 0، 2، 8 µg/mL ثم اربط دمج U* بعملية الاستنساخ داخل النواة/البكتيريا.',
    drillGraphId: 'rifampicin_arnpol',
    auditCriteria: [
      {
        id: 'p1-c1',
        labelAr: 'التحليل المرقّم الخالي من «لأن» + الاستنتاج',
        onecDetailAr: 'ذكرت عنوان المنحنى والوحدات والقيم (100% ← 45% ← 5%) مع استنتاج واضح وصفر تفسير.',
        points: 2,
        mistakeRuleAr: 'في تحليل المنحنى، لا تكتب «لأن» أبداً؛ التزم بالقيم والمجالات والاستنتاج فقط.',
      },
      {
        id: 'p1-c2',
        labelAr: 'صياغة فرضيتين جازمتين بدون «ربما / قد»',
        onecDetailAr: 'فرضية حول الاستنساخ (ARN بوليميراز) وأخرى حول الترجمة (الريبوزوم) بصيغة علمية جازمة.',
        points: 2,
        mistakeRuleAr: 'الفرضية تُصاغ بصيغة علمية جازمة قابلة للاختبار دون كلمات الشك (ربما/قد).',
      },
      {
        id: 'p1-c3',
        labelAr: 'ربط دمج اليوريدين المشع U* بتركيب ARNm',
        onecDetailAr: 'بيّنت أن اليوريدين قاعدة مميّزة للـ ARN، فتناقص دمجه يعني توقف الاستنساخ.',
        points: 2,
        mistakeRuleAr: 'اذكر دائماً دلالة المادة المشعة (U* = مميّز للـ ARNm = مؤشر الاستنساخ).',
      },
      {
        id: 'p1-c4',
        labelAr: 'المصادقة المزدوجة (تأكيد الصحيحة + نفي الخاطئة)',
        onecDetailAr: 'أكّدت صراحة فرضية تثبيط الاستنساخ ونفيت فرضية تثبيط الترجمة بالتعليل.',
        points: 2,
        mistakeRuleAr: 'المصادقة الكاملة تشترط تأكيد الفرضية الصحيحة ونفي الفرضية المستبعدة صراحة.',
      },
    ],
  },
  {
    id: 'paper-u3-enzyme-inhib',
    chapterId: 'u3',
    exerciseTypeAr: 'التمرين 2 · استدلال علمي (7 ن)',
    totalPoints: 7,
    durationMinutes: 25,
    titleAr: 'آلية تأثير مثبّط دوائي على السرعة الابتدائية لإنزيم',
    domainShortAr: 'المجال 1 · الوحدة 3',
    contextAr:
      'تُستعمل مثبّطات إنزيمية دقيقة للحدّ من تفاعلات مرضية. يقدّم لك السند منحنيي السرعة الابتدائية Vi بدلالة تركيز الركيزة [S] في غياب ووجود المثبّط.',
    instructionsAr: [
      '1. أنجز تحليلاً مقارناً للمنحنيين (الشاهد مقابل وجود المثبّط) على نفس المجال.',
      '2. فسّر على المستوى الجزيئي سبب تغيّر أو ثبات السرعة القصوى Vmax.',
      '3. استنتج نوع التثبيط (تنافسي أم لا تنافسي) مع إبراز العلاقة ببنية الموقع الفعّال.',
    ],
    figureLabelAr: 'الوثيقة 1 · تغيّر السرعة الابتدائية Vi بدلالة [S] بغياب وبوجود المثبّط',
    figureTitleAr: 'مقارنة الحركية الإنزيمية (شاهد مقابل مثبّط)',
    figureCaptionAr:
      'قارن السرعة الابتدائية عند التراكيز المنخفضة ثم قارن بلوغ Vmax عند التراكيز المرتفعة من [S].',
    drillGraphId: 'enzyme_competitive',
    auditCriteria: [
      {
        id: 'p2-c1',
        labelAr: 'تحليل مقارن بأدوات الربط (بينما / مقارنة بـ)',
        onecDetailAr: 'قارنت المنحنيين على نفس مجال [S] دون فصلهما في فقرتين منفصلتين.',
        points: 1.75,
        mistakeRuleAr: 'التحليل المقارن يتطلب المقارنة في نفس المجال باستعمال «بينما / مقارنة بـ».',
      },
      {
        id: 'p2-c2',
        labelAr: 'تحديد سلوك Vmax عند التراكيز المرتفعة من الركيزة',
        onecDetailAr: 'أوضحت بدقّة هل بلغت السرعة نفس Vmax أم انخفضت مع تقديم القيم الرقمية.',
        points: 1.75,
        mistakeRuleAr: 'تحديد ثبات أو انخفاض Vmax هو المفتاح الفاصل بين التثبيط التنافسي واللا تنافسي.',
      },
      {
        id: 'p2-c3',
        labelAr: 'التفسير الجزيئي للموقع الفعّال والتكامل البنيوي',
        onecDetailAr: 'فسّرت بارتباط المثبّط بالموقع الفعّال (أو موقع آخر) وتأثيره على تشكّل المعقّد ES.',
        points: 1.75,
        mistakeRuleAr: 'التفسير الإنزيمي يشترط ذكر المعقّد ES والموقع الفعّال والتكامل البنيوي.',
      },
      {
        id: 'p2-c4',
        labelAr: 'استنتاج دقيق لنوع التثبيط وربطه بالاستعمال الدوائي',
        onecDetailAr: 'ختمت باستنتاج صريح يربط نوع التثبيط بتقليص الناتج المرضي.',
        points: 1.75,
        mistakeRuleAr: 'اربط دائماً الاستنتاج النهائي بالمشكلة المطروحة في مقدمة التمرين.',
      },
    ],
  },
  {
    id: 'paper-u4-immunity',
    chapterId: 'u4',
    exerciseTypeAr: 'التمرين 3 · مسعى علمي (8 ن)',
    totalPoints: 8,
    durationMinutes: 25,
    titleAr: 'التعاون الخلوي بين اللمفاويات في الاستجابة المناعية النوعية',
    domainShortAr: 'المجال 1 · الوحدة 4',
    contextAr:
      'لفهم آلية التعاون بين الخلايا اللمفاوية في إنتاج الأجسام المضادة، أُنجزت تجربة غرفة ماربروك ذات الغشاء النفوذ للجزيئات فقط وغير النفوذ للخلايا.',
    instructionsAr: [
      '1. حلّل نتائج الغرف الثلاث بمقارنة عدد الخلايا المنتجة للأجسام المضادة مع الشاهد.',
      '2. فسّر الارتفاع الكبير لإنتاج الأجسام المضادة في الغرفة المزدوجة (LB + LT4).',
      '3. أنجز مخططاً وظيفياً يوضّح مراحل التعاون الخلوي بتدخّل الأنترلوكين 2 (IL2).',
    ],
    figureLabelAr: 'الوثيقة 1 · نتائج تجربة غرفة ماربروك (LB و LT4)',
    figureTitleAr: 'تطوّر عدد الخلايا البلازمية المنتجة للأجسام المضادة في شروط ماربروك',
    figureCaptionAr:
      'لاحظ دور الغشاء النفوذ للجزيئات فقط لإثبات وجود وسيط كيميائي ذائب (IL2).',
    drillGraphId: 'marbrook_immunity',
    auditCriteria: [
      {
        id: 'p3-c1',
        labelAr: 'استغلال الشاهد (LB وحدها و LT4 وحدها) بالأرقام',
        onecDetailAr: 'قارنت نتائج الغرفتين المنفصلتين بالغرفة المشتركة لإثبات ضرورة التعاون.',
        points: 2,
        mistakeRuleAr: 'ابدأ دائماً بنتائج الشاهد لتبرز الفرق الدال في التجربة الرئيسية.',
      },
      {
        id: 'p3-c2',
        labelAr: 'تبرير وجود وسيط كيميائي ذائب (IL2) عبر الغشاء',
        onecDetailAr: 'ربطت نفاذية الغشاء للجزيئات فقط بانتقال IL2 المفرز من LTh لتحفيز LB.',
        points: 2,
        mistakeRuleAr: 'في ماربروك، اذكر حرفياً أن الغشاء يسمح بمرور الجزيئات (IL2) ويمنع تماس الخلايا.',
      },
      {
        id: 'p3-c3',
        labelAr: 'تجنّب خطأ «الأجسام المضادة تقتل المستضد»',
        onecDetailAr: 'ذكرت بدقّة أن الأجسام المضادة تُبطل مفعول المستضد بتشكيل معقّد مناعي وتسهّل بلعمته.',
        points: 2,
        mistakeRuleAr: 'تذكّر: الأجسام المضادة تُبطل مفعول المستضد وتسهّل بلعمته (لا تقتله).',
      },
      {
        id: 'p3-c4',
        labelAr: 'مخطّط وظيفي منظّم (أسهم مرقّمة + عنوان + مفتاح)',
        onecDetailAr: 'وضّحت التسلسل: انتقاء ← تحفيز بـ IL2 ← تكاثر وتمايز LB إلى بلازموسيت ← إفراز Ig.',
        points: 2,
        mistakeRuleAr: 'المخطّط الوظيفي يفقد 0.5 ن إذا غاب العنوان أو ترقيم الأسهم.',
      },
    ],
  },
  {
    id: 'paper-d3-geology',
    chapterId: 'd3-struct',
    exerciseTypeAr: 'التمرين 2 · استدلال علمي (7 ن)',
    totalPoints: 7,
    durationMinutes: 25,
    titleAr: 'الجيولوجيا: الغوص، التحوّل (HP-BT) وأصل الماغما الأنديزيتية',
    domainShortAr: 'المجال 3 · الجيولوجيا',
    contextAr:
      'تميّز حواف بعض القارات خنادق محيطية عميقة وبؤر زلزالية مائلة وبركانية انفجارية أنديزيتية. نريد تفسير أصل هذه الماغما على الورقة.',
    instructionsAr: [
      '1. استغل توزّع البؤر الزلزالية (مستوى واداتي–بينيوف) لإثبات نوع الحركة التكتونية.',
      '2. اشرح كيف يؤدي تحوّل القشرة المحيطية الغائصة (شيست أخضر ← أزرق ← إكلوجيت) إلى تحرير الماء.',
      '3. فسّر الانصهار الجزئي لبيريدوتيت برنس الصفيحة الطافية وتشكل الماغما الأنديزيتية.',
    ],
    figureLabelAr: 'الوثيقة 1 · مستوى بينيوف ومنطقة الغوص وتحوّل الصخور',
    figureTitleAr: 'توزّع البؤر الزلزالية (0–700 كم) ومنطقة نشأة الماغما الأنديزيتية',
    figureCaptionAr:
      'استخرج ميل مستوى البؤر الزلزالية ثم اربط فقدان الماء (إكلوجيت) بإماهة بيريدوتيت الصفيحة الطافية.',
    drillGraphId: 'benioff_subduction',
    auditCriteria: [
      {
        id: 'p4-c1',
        labelAr: 'إثبات الغوص من مستوى بينيوف المائل (0–700 كم)',
        onecDetailAr: 'ربطت تزايد عمق البؤر الزلزالية تحت القارة بغوص الليتوسفير المحيطي البارد والأكثر كثافة.',
        points: 1.75,
        mistakeRuleAr: 'أثبت الغوص بتزايد عمق البؤر (بينيوف) مع ذكر كثافة وبرودة الليتوسفير المحيطي.',
      },
      {
        id: 'p4-c2',
        labelAr: 'ذكر تسلسل سحنات التحوّل (HP-BT) وفقدان الماء',
        onecDetailAr: 'ذكرت التسلسل: شيست أخضر ← شيست أزرق (غلوكوفان) ← إكلوجيت وتحرير H₂O.',
        points: 1.75,
        mistakeRuleAr: 'تحوّل الغوص من نمط ضغط عالٍ – حرارة منخفضة (HP-BT) يرافقه نزع الماء.',
      },
      {
        id: 'p4-c3',
        labelAr: 'تحديد الصخر المنصهر بدقة: بيريدوتيت الصفيحة الطافية',
        onecDetailAr: 'تجنّبت فخ «انصهار الصفيحة الغائصة» وأوضحت انصهار بيريدوتيت الصفيحة الطافية جزئياً.',
        points: 1.75,
        mistakeRuleAr: 'الصفيحة الغائصة لا تنصهر! الماء المحرّر منها يُميّه بيريدوتيت الصفيحة الطافية فينصهر جزئياً.',
      },
      {
        id: 'p4-c4',
        labelAr: 'ربط الماغما الأنديزيتية بالبركانية الانفجارية',
        onecDetailAr: 'أشرت إلى غنى الماغما بالسيليس والغازات ولزوجتها المرتفعة المسببة للاندفاع الانفجاري.',
        points: 1.75,
        mistakeRuleAr: 'ماغما أنديزيتية = غنية بالسيليس والغازات + لزجة ← بركانية انفجارية.',
      },
    ],
  },
] as const;

export function getPaperMiniSubject(id: string): PaperMiniSubject {
  return PAPER_MINI_SUBJECTS.find((s) => s.id === id) ?? PAPER_MINI_SUBJECTS[0];
}

export function resolvePaperSubjectVisualBundle(subjectId: string): ResolvedP0VisualBundle {
  const subject = getPaperMiniSubject(subjectId);
  const allPlates: PlateImageSpec[] = Object.values(SCIENTIFIC_PLATES);
  const plates = allPlates
    .filter((p) => {
      const pid = p.id.toLowerCase();
      if (subject.chapterId === 'u1') return pid.startsWith('u1-');
      if (subject.chapterId === 'u3') return pid.startsWith('u3-');
      if (subject.chapterId === 'u4') return pid.startsWith('u4-');
      if (subject.chapterId.startsWith('d3')) return pid.startsWith('d3-');
      return false;
    })
    .slice(0, 1);

  return {
    spec: {
      id: subject.id,
      figureLabelAr: subject.figureLabelAr,
      titleAr: subject.figureTitleAr,
      captionAr: subject.figureCaptionAr,
      drillGraphId: subject.drillGraphId,
      plateIds: plates.map((p) => p.id),
    },
    plates,
  };
}

export function evaluatePaperAudit(
  subject: PaperMiniSubject,
  checkedCriteriaIds: readonly string[],
): PaperAuditResult {
  const checkedSet = new Set(checkedCriteriaIds);
  let score = 0;
  const missed: PaperAuditCriterion[] = [];

  for (const criterion of subject.auditCriteria) {
    if (checkedSet.has(criterion.id)) {
      score += criterion.points;
    } else {
      missed.push(criterion);
    }
  }

  const scorePoints = Math.round(score * 4) / 4;
  const pct = Math.round((scorePoints / subject.totalPoints) * 100);

  const verdictAr =
    pct >= 85
      ? `مستوى ورقة ممتاز (${scorePoints}/${subject.totalPoints})! التحويل من الهاتف إلى ورقة الباك ناجح.`
      : pct >= 50
        ? `تقدّم واضح (${scorePoints}/${subject.totalPoints}). راجع المعايير الناقصة وقد أُضيفت تلقائياً لكارني أخطائك.`
        : `تحدٍ كاشف (${scorePoints}/${subject.totalPoints})! أعد تحرير النقاط الحمراء على الورقة لتثبيت ردود فعل ONEC.`;

  return {
    scorePoints,
    totalPoints: subject.totalPoints,
    pct,
    missedCriteria: missed,
    verdictAr,
  };
}

export function loadPaperChallengeHistory(): PaperChallengeRecord[] {
  if (typeof window === 'undefined') return [];
  const res = readEncryptedStorage<PaperChallengeRecord[]>(PAPER_HISTORY_STORAGE_KEY);
  return res.ok && Array.isArray(res.data) ? res.data : [];
}

export function savePaperChallengeRecord(record: PaperChallengeRecord): PaperChallengeRecord[] {
  const prev = loadPaperChallengeHistory();
  const next = [record, ...prev.filter((r) => !(r.subjectId === record.subjectId && r.completedAtIso === record.completedAtIso))].slice(0, 20);
  if (typeof window !== 'undefined') {
    writeEncryptedStorage(PAPER_HISTORY_STORAGE_KEY, next);
  }
  return next;
}
