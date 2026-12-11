// src/lib/captainCurriculumResolver.ts
// Deterministic, 100%-local curriculum-grounded resolver for Capitaine Kunz El Ouloum.
// Eliminates generic boilerplate replies whenever a student asks about ANY official
// 3AS SVT scientific experiment, textbook activity, textbook exercise, unit lesson,
// visual plate, or Gold Summary — whether triggered via a contextual <BoutonMorchid>
// button (exact `origine`) OR typed freely in Arabic/French scientific terminology.

import {
  ALL_TEXTBOOK_EXERCISES,
  OFFICIAL_TEXTBOOK_UNITS,
  getTextbookUnit,
  type TextbookActivity,
  type TextbookExercise,
  type TextbookUnitSpec,
} from '../data/officialTextbookData';
import {
  getProgramChapter,
  type ProgramChapterId,
} from '../data/nationalProgramData';
import {
  TEXTBOOK_EXPERIMENTS,
  getExperimentsForActivity,
  getExperimentsForChapter,
  type ScientificExperimentSpec,
} from '../data/visualAideTextbookMap';
import {
  GOLD_SUMMARY_CATALOG,
  type GoldSummaryCatalogEntry,
} from './goldSummariesBridge';
import { getVisualAideConcepts, type VisualAideConcept } from './drillVisuals';
import {
  SILVER_ACTION_VERBS,
  SILVER_COMPLEX_BLUEPRINTS,
  SILVER_METHODOLOGY_BOOK_META,
  SILVER_SOLVED_TOPICS_3AS,
  findSilverExerciseByQuery,
  findSilverVerbByQuery,
  type SilverActionVerb,
  type SilverComplexBlueprint,
  type SilverSolvedExercise,
  type SilverSolvedTopic,
} from '../data/silverMethodologyGuideData';
import { normalizeArabic } from '../utils/arabicNormalize';
import { resolveExtendedOrigine } from './captainOrigineRegistry';

export interface CaptainCurriculumContext {
  /** Exact caller origin passed by <BoutonMorchid> (e.g. 'exp-exp-u2-anfinsen', 'lesson-u2', 'textbook-act-tb-u1-a3'). */
  origine?: string;
}

export interface CaptainResolvedSource {
  type: 'book' | 'lesson' | 'guide' | 'internal_card';
  title: string;
  unitId?: number;
  lessonKey?: string;
  lessonKind?: 'active' | 'html';
}

export interface CaptainCurriculumMatch {
  kind:
    | 'experiment'
    | 'activity'
    | 'exercise'
    | 'unit'
    | 'gold_summary'
    | 'visual_plate'
    | 'silver_methodology';
  id: string;
  score: number;
  action: {
    text: string;
    confidence: number;
    quickActions: string[];
    sources: CaptainResolvedSource[];
  };
}

/**
 * Wrapper / conversational / pedagogical boilerplate tokens that MUST NOT drive
 * scoring on their own (prevents generic words like 'تجربة', 'اشرح', 'البكالوريا'
 * from causing cross-unit collisions).
 */
const GENERIC_WRAPPER_TOKENS = new Set<string>(
  [
    'اشرح',
    'شرح',
    'لي',
    'بالتفصيل',
    'عن',
    'في',
    'من',
    'الى',
    'على',
    'مع',
    'هذا',
    'هذه',
    'ذلك',
    'تلك',
    'كيف',
    'لماذا',
    'ماذا',
    'ما',
    'هو',
    'هي',
    'هم',
    'هل',
    'اين',
    'متى',
    'توظف',
    'يوظف',
    'البكالوريا',
    'الباك',
    'باك',
    'الكتاب',
    'المدرسي',
    'الدرس',
    'دروس',
    'الدروس',
    'الوحدة',
    'وحدة',
    'النشاط',
    'نشاط',
    'التمرين',
    'تمرين',
    'تجربة',
    'تجارب',
    'التجربة',
    'التجارب',
    'علمية',
    'العلمية',
    'خطوات',
    'حل',
    'كوتش',
    'سينا',
    'المرشد',
    'يا',
    'اكثر',
    'أكثر',
    'ملخص',
    'الملخص',
    'الذهبي',
    'حول',
    'تجنب',
    'الاخطاء',
    'الشائعة',
    'العلامة',
    'الكاملة',
    'ابني',
    'الاجابة',
    'النموذجية',
    'فخ',
    'المصحح',
    'الفرق',
    'بين',
    'الجوهري',
    'اساس',
    'دور',
    'تاثير',
    'تأثير',
    'علاقة',
    'العلاقة',
    'مستوى',
    'وجود',
    'غياب',
    'عند',
    'خلال',
    'اثناء',
    'بواسطة',
    'انطلاقا',
    'يمكن',
    'يمكنك',
    'اريد',
    'فهم',
    'تفصيل',
    'توضيح',
    'وضح',
    'فسر',
    'تفسير',
    'استنتاج',
    'نتائج',
    'بروتوكول',
    'وثيقة',
    'الوثيقة',
    'الوثائق',
    'ص',
    'المرافق',
    'حالة',
    'سؤال',
    'مفهوم',
    'المفهوم',
    'فكرة',
    'الفكرة',
    'الصحيحة',
    'لانه',
    'لان',
    'التي',
    'الذي',
    'التي',
    'التي',
    'التي',
    'على',
    'قبل',
    'بعد',
    'كل',
    'بعض',
    'جدا',
    'فقط',
  ].map((t) => normalizeArabic(t)),
);

/**
 * Pure methodology / command triggers that must remain handled by smartTutorEngine's
 * dedicated methodology, quiz, and menu routes when asked as standalone commands.
 */
const PURE_COMMAND_PATTERNS = [
  'اختبرني',
  'اختبار تحديد المستوى',
  'تحدي bac',
  'تحدي البكالوريا',
  'تحدي الباك',
  'مهمة اليوم',
  'المهمة اليومية',
  'تشخيص مستواي',
  'راجع اخطائي',
  'القائمة الرئيسية',
  'افكار التمارين',
  'كيف احلل وثيقة',
  'ما الفرق بين استخرج واستنتج',
  'اعطني قالب فرضية',
  'بروتوكول دراسة اي وحدة',
  'دليل الاجابة في البكالوريا',
];

function stripArabicArticle(tok: string): string {
  if (tok.length > 4 && tok.startsWith('ال')) return tok.slice(2);
  if (tok.length > 5 && (tok.startsWith('وال') || tok.startsWith('بال') || tok.startsWith('كال') || tok.startsWith('فال'))) {
    return tok.slice(3);
  }
  if (tok.length > 4 && (tok.startsWith('لل'))) return tok.slice(2);
  return tok;
}

/**
 * Extracts normalized Arabic + Latin scientific tokens from raw text,
 * keeping important short scientific abbreviations (adn, arn, atp, ph, vih, cmh, hla, lt4, lt8, ltc, lb, co2, o2, h2o, na, k, ca, p, s).
 */
const SCIENTIFIC_SHORT_TOKENS = new Set([
  'adn',
  'arn',
  'arnm',
  'arnt',
  'arnr',
  'atp',
  'adp',
  'nadph',
  'nadh',
  'fadh2',
  'ph',
  'phi',
  'vih',
  'hiv',
  'cmh',
  'hla',
  'lt4',
  'lt8',
  'ltc',
  'lb',
  'il2',
  'co2',
  'o2',
  'h2o',
  'na',
  'ca',
  'exao',
  'elisa',
  'pps',
  'ppse',
  'ppsi',
  'gaba',
  'ach',
  'rubisco',
  'apg',
  'rudip',
  'cpa',
  'cma',
  'moho',
  'km',
  'vmax',
  'gps',
  'p',
  's',
]);

function extractScientificTokens(raw: string): string[] {
  const lower = (raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  // Extract Latin scientific tokens (e.g., anfinsen, amanitine, hill, jagendorf, arnm, ph, vih)
  const latinMatches = lower.match(/[a-z][a-z0-9+_-]{1,}/g) ?? [];
  const latinTokens: string[] = [];
  for (const m of latinMatches) {
    const clean = m.replace(/[^a-z0-9]/g, '');
    if (clean.length >= 3 || SCIENTIFIC_SHORT_TOKENS.has(clean)) {
      latinTokens.push(clean);
    }
  }

  // Extract normalized Arabic tokens
  const arNorm = normalizeArabic(raw || '');
  const arWords = arNorm.split(/\s+/).filter(Boolean);
  const arTokens: string[] = [];
  for (const w of arWords) {
    if (w.length < 2) continue;
    if (/^\d+$/.test(w)) continue;
    if (GENERIC_WRAPPER_TOKENS.has(w)) continue;
    const stemmed = stripArabicArticle(w);
    if (stemmed.length < 2 || GENERIC_WRAPPER_TOKENS.has(stemmed)) continue;
    arTokens.push(stemmed);
  }

  return Array.from(new Set([...arTokens, ...latinTokens]));
}

/**
 * Extracts explicit page references like "ص 51" or "ص 16 - 19" for exact tie-breaking.
 */
function extractPageSignature(raw: string): string | null {
  const m = raw.match(/ص\s*([0-9]+(?:\s*[-–]\s*[0-9]+)?)/);
  if (!m) return null;
  return m[1].replace(/\s+/g, '').replace('–', '-');
}

/**
 * Extracts explicit activity number like "النشاط 3" or "ن3".
 */
function extractActivityNumber(raw: string): string | null {
  const m = raw.match(/(?:النشاط|نشاط|ن)\s*([0-9]{1,2})/);
  return m ? m[1] : null;
}

/**
 * Extracts explicit unit number like "الوحدة 3" or "وحدة 2".
 */
function extractUnitNumber(raw: string): number | null {
  const m = raw.match(/(?:الوحدة|وحدة)\s*([0-9]{1,2})/);
  if (!m) return null;
  const num = Number(m[1]);
  return num >= 1 && num <= 11 ? num : null;
}

function tokenOverlapScore(
  queryTokens: string[],
  titleTokens: string[],
  bodyTokens: string[],
): { score: number; titleHits: number; totalHits: number } {
  if (queryTokens.length === 0) return { score: 0, titleHits: 0, totalHits: 0 };

  const titleSet = new Set(titleTokens);
  const bodySet = new Set(bodyTokens);
  let score = 0;
  let titleHits = 0;
  let totalHits = 0;

  for (const qt of queryTokens) {
    const exactTitle = titleSet.has(qt);
    const partialTitle =
      !exactTitle &&
      qt.length >= 4 &&
      titleTokens.some((tt) => tt.length >= 4 && (tt.includes(qt) || qt.includes(tt)));

    if (exactTitle) {
      score += 14;
      titleHits += 1;
      totalHits += 1;
      continue;
    }
    if (partialTitle) {
      score += 9;
      titleHits += 1;
      totalHits += 1;
      continue;
    }

    const exactBody = bodySet.has(qt);
    const partialBody =
      !exactBody &&
      qt.length >= 4 &&
      bodyTokens.some((bt) => bt.length >= 4 && (bt.includes(qt) || qt.includes(bt)));

    if (exactBody) {
      score += 6;
      totalHits += 1;
    } else if (partialBody) {
      score += 3;
      totalHits += 1;
    }
  }

  // Coverage bonus: reward candidates that match a high fraction of the student's content tokens
  const coverage = totalHits / queryTokens.length;
  if (totalHits >= 2 && coverage >= 0.5) {
    score += Math.round(coverage * 14);
  }

  return { score, titleHits, totalHits };
}

// ============================================================================
// RICH, TAILORED FORMATTERS (ZERO GENERIC BOILERPLATE)
// ============================================================================

function formatExperimentAnswer(exp: ScientificExperimentSpec): CaptainCurriculumMatch {
  const unit = getTextbookUnit(exp.chapterId);
  const chapter = getProgramChapter(exp.chapterId);
  const activity = unit.activities.find((a) => a.num === exp.activityNum);
  const allPlates = getVisualAideConcepts(exp.chapterId);
  const linkedPlates = allPlates.filter((c) => exp.linkedConceptIds.includes(c.id));
  const siblingExperiments = getExperimentsForChapter(exp.chapterId).filter(
    (e) => e.id !== exp.id,
  );

  const lines: string[] = [
    `🧪 **شرح تجربة الكتاب المدرسي: ${exp.titleAr}**`,
    `📖 الوحدة ${unit.unitNumber} (${unit.officialTitleAr}) · النشاط ${exp.activityNum}${activity ? `: ${activity.titleAr}` : ''} · ${exp.pageRef}`,
    '',
    `🎯 **1. المشكل العلمي والهدف من التجربة:**\n${exp.objectiveAr}`,
    '',
    `🧫 **2. البروتوكول والشروط التجريبية:**\n${exp.protocolAr}`,
    '',
    `📊 **3. النتائج التجريبية الملاحظة:**\n${exp.observationAr}`,
    '',
    `✅ **4. الاستنتاج العلمي المنهجي (بلغة المصحّح في البكالوريا):**\n${exp.conclusionAr}`,
  ];

  if (activity?.exploitationGuideAr) {
    lines.push(
      '',
      `🧭 **كيف تُوظّف هذه التجربة في تمارين البكالوريا (منهجية الاستغلال):**\n${activity.exploitationGuideAr}`,
    );
  }

  if (linkedPlates.length > 0) {
    const keyPoints = linkedPlates
      .flatMap((p) => p.legendKeys.slice(0, 2).map((k) => `${k.termAr}: ${k.roleAr}`))
      .slice(0, 3);
    if (keyPoints.length > 0) {
      lines.push(
        '',
        `🖼️ **مفاتيح الوثيقة المرافقة (${linkedPlates[0].chipLabelAr}):**\n${keyPoints.map((kp) => `• ${kp}`).join('\n')}`,
      );
    }
  }

  if (chapter.fatalTrapAr) {
    lines.push('', `⚠️ **فخ شائع يجب تجنّبه في هذه الوحدة:**\n${chapter.fatalTrapAr}`);
  }

  lines.push(
    '',
    `💡 **سؤال تثبيت سريع قبل الانتقال:**\n${exp.assimilationCheckAr.questionAr}\n✔️ **الجواب النموذجي:** ${exp.assimilationCheckAr.answerAr}`,
  );

  const quickActions: string[] = [];
  if (siblingExperiments[0]) {
    quickActions.push(`اشرح لي ${siblingExperiments[0].titleAr}`);
  }
  quickActions.push(`اشرح لي وحدة ${unit.officialTitleAr}`);
  quickActions.push('العودة للقائمة الرئيسية');

  return {
    kind: 'experiment',
    id: exp.id,
    score: 100,
    action: {
      text: lines.join('\n'),
      confidence: 98,
      quickActions,
      sources: [
        {
          type: 'book',
          title: `${exp.titleAr} (${exp.pageRef})`,
          unitId: unit.unitNumber,
        },
      ],
    },
  };
}

function formatActivityAnswer(
  unit: TextbookUnitSpec,
  act: TextbookActivity,
): CaptainCurriculumMatch {
  const linkedExps = getExperimentsForActivity(unit.chapterId, act.num);
  const nextAct = unit.activities.find((a) => Number(a.num) === Number(act.num) + 1);

  const lines: string[] = [
    `📘 **شرح النشاط ${act.num}: ${act.titleAr}**`,
    `📖 الكتاب المدرسي الرسمي · الوحدة ${unit.unitNumber} (${unit.officialTitleAr}) · ${act.pageRef}`,
    '',
    `🔬 **الوثائق والتجارب المعتمدة في هذا النشاط:**\n${act.documentsExperimentsAr}`,
    '',
    `🧭 **منهجية استغلال الوثائق (خطوة بخطوة):**\n${act.exploitationGuideAr}`,
    '',
    `✅ **الخلاصة المعرفية الأساسية لهذا النشاط:**\n${act.takeawayAr}`,
  ];

  if (act.nonExigibleBacNoteAr) {
    lines.push('', `📌 **تنبيه التدرج السنوي للبكالوريا:**\n${act.nonExigibleBacNoteAr}`);
  }

  if (linkedExps.length > 0) {
    lines.push(
      '',
      `🧪 **التجربة العلمية المرجعية المرتبطة بهذا النشاط:**\n• **${linkedExps[0].titleAr}** (${linkedExps[0].pageRef}): ${linkedExps[0].conclusionAr}`,
    );
  }

  const quickActions: string[] = [];
  if (linkedExps[0]) {
    quickActions.push(`اشرح لي ${linkedExps[0].titleAr}`);
  }
  if (nextAct) {
    quickActions.push(`اشرح لي النشاط ${nextAct.num} (${nextAct.titleAr}) في ${unit.officialTitleAr}`);
  }
  quickActions.push(`اشرح لي وحدة ${unit.officialTitleAr}`);

  return {
    kind: 'activity',
    id: act.id,
    score: 100,
    action: {
      text: lines.join('\n'),
      confidence: 96,
      quickActions,
      sources: [
        {
          type: 'book',
          title: `الوحدة ${unit.unitNumber} · النشاط ${act.num}: ${act.titleAr} (${act.pageRef})`,
          unitId: unit.unitNumber,
        },
      ],
    },
  };
}

function formatExerciseAnswer(ex: TextbookExercise): CaptainCurriculumMatch {
  const unit = getTextbookUnit(ex.chapterId);

  const lines: string[] = [
    `📝 **شرح منهجية حل ${ex.numLabelAr}: ${ex.titleAr}**`,
    `📖 الكتاب المدرسي الرسمي · الوحدة ${unit.unitNumber} (${unit.officialTitleAr}) · ${ex.pageRef}`,
    '',
    `📌 **معطيات وسياق التمرين:**\n${ex.contextAr}`,
    '',
    `🎯 **التعليمات المطلوبة:**\n${ex.tasksAr.map((t, i) => `${i + 1}. ${t}`).join('\n')}`,
    '',
    `🧭 **المهارات المنهجية المستهدفة:** ${ex.targetedSkillsAr.join(' • ')}`,
    '',
    `✅ **عناصر الإجابة النموذجية وخطوات الحل:**\n${ex.modelAnswerAr}`,
    '',
    `🔑 **الكلمات المفتاحية التي يبحث عنها المصحّح:** ${ex.keywordsAr.join(' • ')}`,
  ];

  const unitExps = getExperimentsForChapter(ex.chapterId);
  const quickActions: string[] = [];
  if (unitExps[0]) {
    quickActions.push(`اشرح لي ${unitExps[0].titleAr}`);
  }
  quickActions.push(`اشرح لي وحدة ${unit.officialTitleAr}`);
  quickActions.push('العودة للقائمة الرئيسية');

  return {
    kind: 'exercise',
    id: ex.id,
    score: 100,
    action: {
      text: lines.join('\n'),
      confidence: 96,
      quickActions,
      sources: [
        {
          type: 'book',
          title: `${ex.numLabelAr}: ${ex.titleAr} (${ex.pageRef})`,
          unitId: unit.unitNumber,
        },
      ],
    },
  };
}

function formatUnitOverviewAnswer(unit: TextbookUnitSpec): CaptainCurriculumMatch {
  const chapter = getProgramChapter(unit.chapterId);
  const exps = getExperimentsForChapter(unit.chapterId);

  const activitiesList = unit.activities
    .map((a) => `• **النشاط ${a.num} (${a.pageRef}):** ${a.titleAr} — ${a.takeawayAr}`)
    .join('\n');

  const bilanList = unit.bilanPointsAr.map((pt) => `• ${pt}`).join('\n');

  const lines: string[] = [
    `📚 **الدليل الشامل للوحدة ${unit.unitNumber}: ${unit.officialTitleAr}**`,
    `📖 الكتاب المدرسي الرسمي (${unit.pagesAr}) · ${chapter.periodAr}`,
    '',
    `❓ **الإشكالية العلمية للوحدة:**\n${unit.openingProblemAr}`,
    '',
    `🗂️ **تسلسل الأنشطة حسب فهرس الكتاب المدرسي:**\n${activitiesList}`,
    '',
    `✅ **الحصيلة المعرفية الأساسية (${unit.bilanPagesAr}):**\n${bilanList}`,
    '',
    `⚠️ **فخ البكالوريا الأهم في هذه الوحدة:**\n${chapter.fatalTrapAr}`,
  ];

  if (exps.length > 0) {
    lines.push(
      '',
      `🧪 **التجارب العلمية المفتاحية في هذه الوحدة (${exps.length}):**\n${exps.map((e) => `• ${e.titleAr} (${e.pageRef})`).join('\n')}`,
    );
  }

  const quickActions: string[] = exps
    .slice(0, 2)
    .map((e) => `اشرح لي ${e.titleAr}`);
  if (unit.activities[0]) {
    quickActions.push(
      `اشرح لي النشاط ${unit.activities[0].num} (${unit.activities[0].titleAr}) في ${unit.officialTitleAr}`,
    );
  }

  return {
    kind: 'unit',
    id: unit.chapterId,
    score: 100,
    action: {
      text: lines.join('\n'),
      confidence: 97,
      quickActions,
      sources: [
        {
          type: 'book',
          title: `الوحدة ${unit.unitNumber}: ${unit.officialTitleAr} (${unit.pagesAr})`,
          unitId: unit.unitNumber,
        },
      ],
    },
  };
}

function formatGoldSummaryAnswer(entry: GoldSummaryCatalogEntry): CaptainCurriculumMatch {
  const s = entry.summary;
  const exps = getExperimentsForChapter(entry.chapterId);

  const lines: string[] = [
    `✨ **الملخص الذهبي: ${entry.titleAr}**`,
    `📖 الوحدة ${entry.unitNumber} (${entry.chapterTitleAr})`,
    '',
    `🎯 **المشكل العلمي:**\n${s.missionAr}`,
    '',
    `⚙️ **الآلية العلمية خطوة بخطوة:**\n${s.mechanismAr.map((m, i) => `${i + 1}. ${m}`).join('\n')}`,
    '',
    `🔬 **الدليل التجريبي والوثائقي:**\n${s.evidenceAr}`,
  ];

  if (s.bacSentenceFrameAr) {
    lines.push('', `🧩 **قالب صياغة الإجابة في البكالوريا:**\n${s.bacSentenceFrameAr}`);
  }

  lines.push(
    '',
    `⚠️ **الخطأ الشائع الذي يجب تجنّبه:**\n${s.commonErrorAr}`,
    '',
    `🔑 **المصطلحات المفتاحية:** ${s.vocabulary.join(' • ')}`,
    '',
    `💡 **سؤال مراجعة للتثبيت:** ${s.recallQuestionAr}`,
  );

  const quickActions: string[] = [];
  if (exps[0]) {
    quickActions.push(`اشرح لي ${exps[0].titleAr}`);
  }
  quickActions.push(`اشرح لي وحدة ${entry.chapterTitleAr}`);
  quickActions.push('العودة للقائمة الرئيسية');

  return {
    kind: 'gold_summary',
    id: entry.lessonId,
    score: 100,
    action: {
      text: lines.join('\n'),
      confidence: 96,
      quickActions,
      sources: [
        {
          type: 'lesson',
          title: entry.titleAr,
          lessonKey: entry.lessonId,
          lessonKind: 'active',
          unitId: entry.unitNumber,
        },
      ],
    },
  };
}

function formatVisualPlateAnswer(
  chapterId: ProgramChapterId,
  concept: VisualAideConcept,
): CaptainCurriculumMatch {
  const unit = getTextbookUnit(chapterId);
  const linkedExp = getExperimentsForChapter(chapterId).find((e) =>
    e.linkedConceptIds.includes(concept.id),
  );
  const firstPlate = concept.plate;

  const lines: string[] = [
    `🖼️ **شرح الوثيقة البصرية: ${firstPlate.titleAr}**`,
    `📖 الوحدة ${unit.unitNumber} (${unit.officialTitleAr})${firstPlate.pageRef ? ` · ${firstPlate.pageRef}` : ''}`,
    '',
    `🔎 **مفاتيح استغلال الوثيقة (بلغة المصحّح):**\n${concept.legendKeys.map((k, i) => `${i + 1}. **${k.termAr}:** ${k.roleAr}`).join('\n')}`,
  ];

  if (firstPlate.captionAr) {
    lines.push('', `📌 **القراءة العلمية الدقيقة للوثيقة:**\n${firstPlate.captionAr}`);
  }

  if (concept.captainHookDarija) {
    lines.push('', `💡 **قاعدة كوتش سينا للتثبيت السريع:**\n${concept.captainHookDarija}`);
  }

  if (linkedExp) {
    lines.push(
      '',
      `🧪 **التجربة العلمية المرتبطة (${linkedExp.pageRef}):**\n**${linkedExp.titleAr}** — ${linkedExp.conclusionAr}`,
    );
  }

  const quickActions: string[] = [];
  if (linkedExp) {
    quickActions.push(`اشرح لي ${linkedExp.titleAr}`);
  }
  quickActions.push(`اشرح لي وحدة ${unit.officialTitleAr}`);
  quickActions.push('العودة للقائمة الرئيسية');

  return {
    kind: 'visual_plate',
    id: concept.id,
    score: 100,
    action: {
      text: lines.join('\n'),
      confidence: 93,
      quickActions,
      sources: [
        {
          type: 'book',
          title: `${firstPlate.titleAr}${firstPlate.pageRef ? ` (${firstPlate.pageRef})` : ''}`,
          unitId: unit.unitNumber,
        },
      ],
    },
  };
}

function formatSilverVerbAnswer(
  verb: SilverActionVerb,
  highlightDiagramDiff = false,
): CaptainCurriculumMatch {
  const lines: string[] = [
    `📘 **الفعل الأدائي ${verb.order}/26: «${verb.verbAr}» (${verb.verbFr})**`,
    `📚 ${SILVER_METHODOLOGY_BOOK_META.seriesAr} · ${verb.categoryLabelAr}`,
    '',
    `🎯 **المعنى المنهجي الدقيق:**`,
    verb.definitionAr,
    '',
    `🧭 **الشكل العام وخطوات الإجابة النموذجية:**`,
    ...verb.templateStepsAr.map((step, i) => `${i + 1}. ${step.replace(/^\d+\)\s*/, '')}`),
    '',
    `⚠️ **فخ شائع في البكالوريا يجب تجنّبه:**`,
    verb.trapAr,
    '',
    `🧪 **مثال تطبيقي للبكالوريا (${verb.workedExampleTitleAr}):**`,
    verb.workedExampleAr,
  ];

  if (highlightDiagramDiff) {
    lines.push(
      '',
      `⚖️ **الفرق الحاسم بين الرسم التخطيطي الوظيفي والتفسيري:**`,
      `• **الرسم التخطيطي الوظيفي:** بنيات رمزية هندسية + **أسهم مرقّمة (1، 2، 3...) + مفتاح مرقّم** يشرح تسلسل المراحل + بيانات أفقية + عنوان وإطار.`,
      `• **الرسم التخطيطي التفسيري:** رسم مبسّط يوضح البنية أو الآلية الجزيئية + **أسهم غير مرقّمة** (أو دون أسهم في البنيات الثابتة) + بيانات أفقية + عنوان وإطار.`,
      `• **قاعدة الجزء 3:** مثّل دائماً الحالة العادية بجانب الحالة غير العادية (بوجود الدواء/السم).`,
    );
  }

  return {
    kind: 'silver_methodology',
    id: verb.id,
    score: 100,
    action: {
      text: lines.join('\n'),
      confidence: 97,
      quickActions: [
        'الفرق بين الرسم التخطيطي الوظيفي والتفسيري',
        'خطوات التحقق من صحة الفرضية والمصادقة',
        'الفرق بين أثبت وبرهن',
        'القائمة الرئيسية',
      ],
      sources: [
        {
          type: 'guide',
          title: `الدليل المنهجي — الفعل الأدائي «${verb.verbAr}»`,
        },
      ],
    },
  };
}

function formatSilverBlueprintAnswer(bp: SilverComplexBlueprint): CaptainCurriculumMatch {
  const lines: string[] = [
    `🗺️ **خطة التعامل مع المهمات المركّبة: ${bp.titleAr}**`,
    `📚 ${SILVER_METHODOLOGY_BOOK_META.seriesAr} · ${bp.exerciseTypeLabelAr}`,
    '',
    bp.scenarioSummaryAr,
  ];

  for (const part of bp.parts) {
    lines.push(
      '',
      `📌 **${part.partLabelAr}**`,
      `• صيغة التعليمة: «${part.instructionPatternAr}»`,
      ...part.executionStepsAr.map((st, idx) => `${idx + 1}. ${st}`),
      `💡 **القاعدة الذهبية:** ${part.goldenRuleAr}`,
    );
  }

  return {
    kind: 'silver_methodology',
    id: bp.id,
    score: 100,
    action: {
      text: lines.join('\n'),
      confidence: 97,
      quickActions: [
        'خطوات التحقق من صحة الفرضية والمصادقة',
        'كيف أصيغ فرضية بدون أخطاء',
        'تمرين الأسيتابولاريا',
        'القائمة الرئيسية',
      ],
      sources: [
        {
          type: 'guide',
          title: `الدليل المنهجي — ${bp.titleAr}`,
        },
      ],
    },
  };
}

function formatSilverSolvedExerciseAnswer(
  topic: SilverSolvedTopic,
  ex: SilverSolvedExercise,
): CaptainCurriculumMatch {
  const lines: string[] = [
    `📝 **الحل المنهجي النموذجي: ${ex.titleAr}**`,
    `📚 ${topic.topicNumAr} (${topic.streamAr}) · ${ex.exerciseNumAr} (${ex.pointsAr})`,
    `🧬 ${ex.unitTagAr} — ${ex.exerciseTypeAr}`,
    '',
    `📖 **سياق التمرين:**`,
    ex.contextAr,
    '',
    `✅ **عناصر الإجابة المنهجية خطوة بخطوة:**`,
    ...ex.modelAnswerStepsAr.map((st, i) => `${i + 1}. ${st}`),
    '',
    `🔑 **سرّ العلامة الكاملة في هذا التمرين:**`,
    ex.methodoSecretAr,
  ];

  return {
    kind: 'silver_methodology',
    id: ex.id,
    score: 100,
    action: {
      text: lines.join('\n'),
      confidence: 97,
      quickActions: [
        'خطوات التحقق من صحة الفرضية والمصادقة',
        'خطوات التحليل المقارن',
        'الفرق بين الرسم التخطيطي الوظيفي والتفسيري',
        'القائمة الرئيسية',
      ],
      sources: [
        {
          type: 'guide',
          title: `الدليل المنهجي — ${topic.topicNumAr}: ${ex.titleAr}`,
        },
      ],
    },
  };
}

// ============================================================================
// STAGE 1: EXACT `origine` LOOKUP (100% DETERMINISTIC FOR EVERY <BoutonMorchid>)
// ============================================================================

function resolveByOrigine(
  origine: string,
  rawInput = '',
): CaptainCurriculumMatch | null {
  const clean = origine.trim();
  if (!clean) return null;

  // 0) Silver Series Methodology Guide buttons: silver-verb-*, silver-blueprint-*, silver-topic-*
  if (clean.startsWith('silver-verb-')) {
    const verbId = clean.slice('silver-verb-'.length);
    const verb = SILVER_ACTION_VERBS.find((v) => v.id === verbId);
    if (verb) {
      const isDiagramVerb =
        verb.id === 'verb-10-schema-fonctionnel' ||
        verb.id === 'verb-11-schema-interpretatif';
      return formatSilverVerbAnswer(verb, isDiagramVerb);
    }
  }

  if (clean.startsWith('silver-blueprint-')) {
    const bpId = clean.slice('silver-blueprint-'.length);
    const bp = SILVER_COMPLEX_BLUEPRINTS.find((b) => b.id === bpId);
    if (bp) return formatSilverBlueprintAnswer(bp);
  }

  if (clean.startsWith('silver-topic-')) {
    const exId = clean.slice('silver-topic-'.length);
    for (const topic of SILVER_SOLVED_TOPICS_3AS) {
      const ex = topic.exercises.find((e) => e.id === exId);
      if (ex) return formatSilverSolvedExerciseAnswer(topic, ex);
    }
  }

  // 1) Scientific experiment button: origine={`exp-${activeExperiment.id}`}
  if (clean.startsWith('exp-')) {
    const expId = clean.slice('exp-'.length);
    const exp = TEXTBOOK_EXPERIMENTS.find((e) => e.id === expId);
    if (exp) return formatExperimentAnswer(exp);
  }

  // 2) Textbook activity button: origine={`textbook-act-${activeActivity.id}`}
  if (clean.startsWith('textbook-act-')) {
    const actId = clean.slice('textbook-act-'.length);
    for (const unit of OFFICIAL_TEXTBOOK_UNITS) {
      const act = unit.activities.find((a) => a.id === actId);
      if (act) return formatActivityAnswer(unit, act);
    }
  }

  // 3) Textbook exercise button: origine={`textbook-ex-${ex.id}`}
  if (clean.startsWith('textbook-ex-')) {
    const exId = clean.slice('textbook-ex-'.length);
    const ex = ALL_TEXTBOOK_EXERCISES.find((e) => e.id === exId);
    if (ex) return formatExerciseAnswer(ex);
  }

  // 4) Lesson / unit overview button: origine={`lesson-${chapter.id}`}
  if (clean.startsWith('lesson-')) {
    const chapterId = clean.slice('lesson-'.length) as ProgramChapterId;
    const unit = OFFICIAL_TEXTBOOK_UNITS.find((u) => u.chapterId === chapterId);
    if (unit) return formatUnitOverviewAnswer(unit);
  }

  // 5) Gold summary button: origine={`gold-summary-${entry.lessonId}`}
  if (clean.startsWith('gold-summary-')) {
    const lessonId = clean.slice('gold-summary-'.length);
    const entry = GOLD_SUMMARY_CATALOG.find((g) => g.lessonId === lessonId);
    if (entry) return formatGoldSummaryAnswer(entry);
  }

  // 6) Extended contextual registry: QCM, Flashcards, Bug Hunters, Spaced Recall,
  //    Compass, Predictions, Silver Cases, Treasure Ideas/Solved, Methodo Ex,
  //    Morafik Mock Exams, Mastery Vault, and Diagnostic Coaching buttons.
  return resolveExtendedOrigine(clean, rawInput);
}

// ============================================================================
// STAGE 2: HIGH-PRECISION FREE-TEXT CURRICULUM RESOLVER
// ============================================================================

interface IndexedVisualPlate {
  chapterId: ProgramChapterId;
  unitNumber: number;
  concept: VisualAideConcept;
  titleTokens: string[];
  bodyTokens: string[];
}

let cachedVisualPlates: IndexedVisualPlate[] | null = null;
function getIndexedVisualPlates(): IndexedVisualPlate[] {
  if (cachedVisualPlates) return cachedVisualPlates;
  const list: IndexedVisualPlate[] = [];
  for (const unit of OFFICIAL_TEXTBOOK_UNITS) {
    const concepts = getVisualAideConcepts(unit.chapterId);
    for (const concept of concepts) {
      const allPlates = [concept.plate, ...(concept.extraPlates ?? [])];
      list.push({
        chapterId: unit.chapterId,
        unitNumber: unit.unitNumber,
        concept,
        titleTokens: extractScientificTokens(`${concept.plate.titleAr} ${concept.chipLabelAr}`),
        bodyTokens: extractScientificTokens(
          [
            ...concept.legendKeys.map((k) => `${k.termAr} ${k.roleAr}`),
            concept.captainHookDarija,
            ...allPlates.map((p) => `${p.titleAr} ${p.captionAr}`),
          ].join(' '),
        ),
      });
    }
  }
  cachedVisualPlates = list;
  return list;
}

/**
 * Resolves ANY specific student question about a 3AS SVT scientific experiment,
 * official textbook activity, textbook exercise, unit lesson, Gold Summary,
 * or visual plate — returning a bespoke, structured Arabic answer with ZERO
 * generic boilerplate fallback.
 */
export function resolveCurriculumExplanation(
  rawInput: string,
  context?: CaptainCurriculumContext,
): CaptainCurriculumMatch | null {
  // Stage 1: Exact origine match from any <BoutonMorchid>
  if (context?.origine) {
    const exactOrigine = resolveByOrigine(context.origine, rawInput);
    if (exactOrigine) return exactOrigine;
  }

  const input = (rawInput || '').trim();
  if (!input) return null;

  const norm = normalizeArabic(input);

  // Never intercept pure command/menu/methodology-only questions
  if (PURE_COMMAND_PATTERNS.some((p) => norm.includes(normalizeArabic(p)))) {
    return null;
  }

  // Stage 1.5: Direct Silver Series Methodology Book free-text resolution
  // (3AS solved exercises like Chloroquine / Acetabularia / DSCR1 / Crown gall,
  //  and any of the 26 official action verbs when asked with methodology intent).
  const silverExerciseMatch = findSilverExerciseByQuery(input);
  if (silverExerciseMatch) {
    return formatSilverSolvedExerciseAnswer(
      silverExerciseMatch.topic,
      silverExerciseMatch.exercise,
    );
  }

  const silverVerbMatch = findSilverVerbByQuery(input);
  if (silverVerbMatch) {
    const wantsDiagramComparison =
      (norm.includes(normalizeArabic('وظيفي')) && norm.includes(normalizeArabic('تفسيري'))) ||
      silverVerbMatch.id === 'verb-10-schema-fonctionnel' ||
      silverVerbMatch.id === 'verb-11-schema-interpretatif';
    return formatSilverVerbAnswer(silverVerbMatch, wantsDiagramComparison);
  }

  const queryTokens = extractScientificTokens(input);
  const pageSig = extractPageSignature(input);
  const askedActNum = extractActivityNumber(input);
  const askedUnitNum = extractUnitNumber(input);

  const hasExperimentIntent =
    norm.includes(normalizeArabic('تجربة')) ||
    norm.includes(normalizeArabic('تجارب')) ||
    norm.includes(normalizeArabic('بروتوكول')) ||
    norm.includes(normalizeArabic('توظف في البكالوريا'));

  const hasActivityIntent =
    askedActNum !== null ||
    norm.includes(normalizeArabic('نشاط الكتاب')) ||
    norm.includes(normalizeArabic('النشاط المدرسي'));

  const hasExerciseIntent =
    norm.includes(normalizeArabic('التمرين')) ||
    norm.includes(normalizeArabic('تمرين')) ||
    norm.includes(normalizeArabic('الوضعية')) ||
    norm.includes(normalizeArabic('خطوات حل'));

  const hasUnitIntent =
    norm.includes(normalizeArabic('وحدة')) ||
    norm.includes(normalizeArabic('الوحدة')) ||
    norm.includes(normalizeArabic('درس'));

  const hasGoldSummaryIntent =
    norm.includes(normalizeArabic('الملخص الذهبي')) ||
    norm.includes(normalizeArabic('ملخص'));

  // Must have at least 1 meaningful scientific token OR an explicit unit/activity/page reference
  if (queryTokens.length === 0 && !askedUnitNum && !pageSig) {
    return null;
  }

  let best: CaptainCurriculumMatch | null = null;
  const consider = (candidate: CaptainCurriculumMatch, score: number) => {
    if (!best || score > best.score) {
      best = { ...candidate, score };
    }
  };

  // 1) Score all 23 Official Scientific Experiments
  for (const exp of TEXTBOOK_EXPERIMENTS) {
    const unit = getTextbookUnit(exp.chapterId);
    const titleTokens = extractScientificTokens(
      `${exp.titleAr} ${exp.scientistYearAr ?? ''}`,
    );
    const bodyTokens = extractScientificTokens(
      `${exp.objectiveAr} ${exp.protocolAr} ${exp.observationAr} ${exp.conclusionAr} ${exp.assimilationCheckAr.questionAr} ${exp.assimilationCheckAr.answerAr}`,
    );

    const { score: baseScore, titleHits, totalHits } = tokenOverlapScore(
      queryTokens,
      titleTokens,
      bodyTokens,
    );

    let score = baseScore;

    // Exact title inclusion check
    const normTitle = normalizeArabic(exp.titleAr);
    if (normTitle.length >= 8 && norm.includes(normTitle)) {
      score += 65;
    }

    // Exact assimilation question match (e.g. student types the exact check question from the card)
    const normCheckQ = normalizeArabic(exp.assimilationCheckAr.questionAr);
    if (normCheckQ.length >= 10 && norm.includes(normCheckQ)) {
      score += 55;
    }

    // Page citation boost
    const expPageSig = extractPageSignature(exp.pageRef);
    if (pageSig && expPageSig && expPageSig === pageSig) {
      score += 28;
    }

    // Explicit unit/activity match boost
    if (askedUnitNum && askedUnitNum === unit.unitNumber) {
      score += 8;
    }
    if (askedActNum && askedActNum === exp.activityNum && askedUnitNum === unit.unitNumber) {
      score += 12;
    }

    // Boost when student specifically asked about an experiment AND matched title/body
    if (hasExperimentIntent && (titleHits >= 1 || totalHits >= 2)) {
      score += 14;
    }

    // Threshold: require strong specificity (either exact title/check/page + token, or >=2 hits with title hit)
    const passesThreshold =
      score >= 28 && (titleHits >= 1 || totalHits >= 2 || (pageSig != null && expPageSig === pageSig));
    if (passesThreshold) {
      consider(formatExperimentAnswer(exp), score);
    }
  }

  // 2) Score all 47 Official Textbook Exercises & Integration Situations
  if (hasExerciseIntent || pageSig) {
    for (const ex of ALL_TEXTBOOK_EXERCISES) {
      const titleTokens = extractScientificTokens(`${ex.numLabelAr} ${ex.titleAr}`);
      const bodyTokens = extractScientificTokens(
        `${ex.contextAr} ${ex.tasksAr.join(' ')} ${ex.keywordsAr.join(' ')}`,
      );
      const { score: baseScore, titleHits, totalHits } = tokenOverlapScore(
        queryTokens,
        titleTokens,
        bodyTokens,
      );
      let score = baseScore;
      const exPageSig = extractPageSignature(ex.pageRef);
      if (pageSig && exPageSig && exPageSig === pageSig) {
        score += 36;
      }
      const normExTitle = normalizeArabic(ex.titleAr);
      if (normExTitle.length >= 6 && norm.includes(normExTitle)) {
        score += 35;
      }
      const normNumLabel = normalizeArabic(ex.numLabelAr);
      if (norm.includes(normNumLabel)) {
        score += 16;
      }
      if (askedUnitNum && askedUnitNum === ex.unitNumber) {
        score += 10;
      }
      if (hasExerciseIntent && score >= 36 && (titleHits >= 1 || (pageSig != null && exPageSig === pageSig) || totalHits >= 2)) {
        consider(formatExerciseAnswer(ex), score);
      }
    }
  }

  // 3) Score all 54 Official Textbook Activities
  for (const unit of OFFICIAL_TEXTBOOK_UNITS) {
    for (const act of unit.activities) {
      const titleTokens = extractScientificTokens(act.titleAr);
      const bodyTokens = extractScientificTokens(
        `${act.documentsExperimentsAr} ${act.takeawayAr}`,
      );
      const { score: baseScore, titleHits, totalHits } = tokenOverlapScore(
        queryTokens,
        titleTokens,
        bodyTokens,
      );
      let score = baseScore;
      const actPageSig = extractPageSignature(act.pageRef);
      if (pageSig && actPageSig && actPageSig === pageSig) {
        score += 32;
      }
      const normActTitle = normalizeArabic(act.titleAr);
      if (normActTitle.length >= 6 && norm.includes(normActTitle)) {
        score += 48;
      }
      if (askedActNum && askedActNum === act.num) {
        score += askedUnitNum === unit.unitNumber ? 26 : 12;
      }
      if (hasActivityIntent && (titleHits >= 1 || (pageSig != null && actPageSig === pageSig))) {
        score += 14;
      }

      const passesThreshold =
        score >= 34 &&
        (norm.includes(normActTitle) ||
          (hasActivityIntent && (titleHits >= 1 || (askedActNum === act.num && askedUnitNum === unit.unitNumber))) ||
          (titleHits >= 2 && totalHits >= 2));

      if (passesThreshold) {
        consider(formatActivityAnswer(unit, act), score);
      }
    }
  }

  // 4) Score all 11 Official Units (for "اشرح لي وحدة ..." / whole-unit queries)
  if (hasUnitIntent && !hasExperimentIntent && !hasExerciseIntent && !hasActivityIntent) {
    for (const unit of OFFICIAL_TEXTBOOK_UNITS) {
      const chapter = getProgramChapter(unit.chapterId);
      const titleTokens = extractScientificTokens(
        `${unit.officialTitleAr} ${chapter.shortAr}`,
      );
      const bodyTokens = extractScientificTokens(unit.openingProblemAr);
      const { score: baseScore, titleHits } = tokenOverlapScore(
        queryTokens,
        titleTokens,
        bodyTokens,
      );
      let score = baseScore;
      const normUnitTitle = normalizeArabic(unit.officialTitleAr);
      if (normUnitTitle.length >= 6 && norm.includes(normUnitTitle)) {
        score += 60;
      }
      if (askedUnitNum && askedUnitNum === unit.unitNumber && queryTokens.length <= 3) {
        score += 36;
      }
      // Only trigger whole-unit overview if query is actually about the unit itself (not a narrow sub-question)
      const isWholeUnitRequest =
        norm.includes(normUnitTitle) ||
        (askedUnitNum === unit.unitNumber && queryTokens.length <= 2) ||
        (titleHits >= 2 && queryTokens.length <= 5);

      if (isWholeUnitRequest && score >= 34) {
        consider(formatUnitOverviewAnswer(unit), score);
      }
    }
  }

  // 5) Score all 74 Gold Summaries
  for (const entry of GOLD_SUMMARY_CATALOG) {
    const titleTokens = extractScientificTokens(entry.titleAr);
    const bodyTokens = extractScientificTokens(
      `${entry.summary.missionAr} ${entry.summary.evidenceAr} ${entry.summary.vocabulary.join(' ')} ${entry.summary.recallQuestionAr}`,
    );
    const { score: baseScore, titleHits, totalHits } = tokenOverlapScore(
      queryTokens,
      titleTokens,
      bodyTokens,
    );
    let score = baseScore;
    const normEntryTitle = normalizeArabic(entry.titleAr);
    if (normEntryTitle.length >= 8 && norm.includes(normEntryTitle)) {
      score += 55;
    }
    if (hasGoldSummaryIntent && titleHits >= 1) {
      score += 18;
    }
    if (askedUnitNum && askedUnitNum === entry.unitNumber) {
      score += 6;
    }

    const passesThreshold =
      score >= 32 &&
      (norm.includes(normEntryTitle) ||
        (titleHits >= 2 && totalHits >= 2) ||
        (totalHits >= 3 && queryTokens.length >= 3 && totalHits / queryTokens.length >= 0.6));

    if (passesThreshold) {
      consider(formatGoldSummaryAnswer(entry), score);
    }
  }

  // 6) Score all 80 Official Visual Aide Plates (when asking about a specific diagram/plate)
  for (const item of getIndexedVisualPlates()) {
    const { score: baseScore, titleHits, totalHits } = tokenOverlapScore(
      queryTokens,
      item.titleTokens,
      item.bodyTokens,
    );
    let score = baseScore;
    const normChip = normalizeArabic(item.concept.chipLabelAr);
    if (normChip.length >= 6 && norm.includes(normChip)) {
      score += 42;
    }
    if (askedUnitNum && askedUnitNum === item.unitNumber) {
      score += 6;
    }

    const passesThreshold =
      score >= 34 && (titleHits >= 2 || (normChip.length >= 6 && norm.includes(normChip)) || totalHits >= 3);

    if (passesThreshold) {
      consider(formatVisualPlateAnswer(item.chapterId, item.concept), score);
    }
  }

  return best;
}
