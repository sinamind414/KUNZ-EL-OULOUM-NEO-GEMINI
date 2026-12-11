// src/lib/captainOrigineRegistry.ts
// Deterministic 1-to-1 resolver for EVERY contextual <BoutonMorchid origine="..." />
// entry point across the entire application so Capitaine NEVER falls back to
// off-topic fuzzy keyword guesses when clicked from a QCM, flashcard, bug hunter,
// spaced recall prompt, BAC prediction, silver case, book treasure, mock exam,
// mastery vault, compass, or methodology lab.

import type { CaptainCurriculumMatch } from './captainCurriculumResolver';
import {
  buildTailoredManhadjiyaCaptainAdvice,
  readManhadjiyaCaptainContext,
} from './manhadjiyaCaptainBridge';
import {
  CAHIER_FLASHCARDS,
  CAHIER_METHODOLOGIE,
  CAHIER_QCM,
  CAHIER_RAPPEL_PROMPTS,
  OFFICIAL_UNIT_MAP,
  RECALL_CONCEPT_MAP,
  RECALL_STAGE_LABELS_AR,
} from './cahierCorpus';
import { BUG_HUNTERS, UNIT_MAP } from './curriculumEngine';
import { CHECKLIST_MAP, type ChecklistId } from './methodoEngine';
import { BAC_PREDICTIONS_2013_2026 } from '../data/bacPredictions2013_2026';
import { SILVER_BAC_CASES } from '../data/silverSeriesEnrichment';
import { SILVER_BOOK_EXTRA_CASES } from '../data/silverMethodoExercises';
import {
  UNIT_EXERCISE_IDEAS_BANK,
  UNIT_SOLVED_MINI_EXERCISES,
} from '../data/booksTreasureEnrichment';
import {
  EX1_POINT_SAVING_CRAFTS,
  EXPERIMENTAL_TECHNIQUES,
} from '../data/methodoMasteryVault';
import { MORAFIK_MOCK_SUBJECTS } from '../data/morafikBacSubjects';

function makeMatch(
  id: string,
  text: string,
  sourceTitle: string,
  quickActions: string[],
  kind: CaptainCurriculumMatch['kind'] = 'exercise',
): CaptainCurriculumMatch {
  return {
    kind,
    id,
    score: 100,
    action: {
      text,
      confidence: 99,
      quickActions,
      sources: [{ type: 'guide', title: sourceTitle }],
    },
  };
}

/**
 * Resolves all extended contextual <BoutonMorchid> origins deterministically.
 * Covers:
 * - cahier-qcm-{id}
 * - cahier-fc-{id}
 * - taalam-bug-{id}
 * - recall-{conceptId}-{stage}
 * - compass-{checklistId}
 * - bac-pred-{id}
 * - silver-case-{id}
 * - treasure-idea-{id}
 * - treasure-solved-{id}
 * - methodo-ex-{index}
 * - morafik-{subjectId}-e{exerciseNumber}
 * - vault-ex1-{id}
 * - vault-tech-{id}
 * - takadoumi-plan / manhadjiya-lab / manhadjiya-understand / manhadjiya-evaluate / methodo-gap-analysis
 */
export function resolveExtendedOrigine(
  cleanOrigine: string,
  rawInput = '',
): CaptainCurriculumMatch | null {
  // 1) QCM Bank (<CahierQcmArena origine="cahier-qcm-{id}" />)
  if (cleanOrigine.startsWith('cahier-qcm-')) {
    const qcmId = Number(cleanOrigine.slice('cahier-qcm-'.length));
    const qcm = CAHIER_QCM.find((item) => item.id === qcmId);
    if (qcm) {
      const unitTitle = OFFICIAL_UNIT_MAP[qcm.unitId]?.titre ?? `الوحدة ${qcm.unitId}`;
      const correctOption = qcm.options[qcm.correctIndex] ?? '';
      const distractors = qcm.options.filter((_, idx) => idx !== qcm.correctIndex);
      const lines = [
        `🎯 **توضيح سؤال الـ QCM — ${qcm.notion}**`,
        `✅ **الإجابة الصحيحة:** ${correctOption}`,
        `💡 **لماذا هذه هي الإجابة الصحيحة؟**\n${qcm.explication}`,
        distractors.length > 0
          ? `⚠️ **تجنّب الخلط مع الخيارات الخاطئة:** ${distractors.slice(0, 2).join(' · ')}`
          : '',
        `📌 **القاعدة المختصرة للبكالوريا (${unitTitle}):** ثبّت مصطلح «${qcm.notion}» وطبّقه مباشرة عند تحليل الوثيقة أو السؤال.`,
      ].filter(Boolean);

      return makeMatch(
        `cahier-qcm-${qcm.id}`,
        lines.join('\n\n'),
        `بنك QCM · ${unitTitle} — ${qcm.notion}`,
        [
          `اشرح ${qcm.notion}`,
          `أعطني ملخص ${unitTitle}`,
          'تشخيص مستواي',
        ],
        'exercise',
      );
    }
  }

  // 2) Flashcards (<CahierFlashcardsArena origine="cahier-fc-{id}" />)
  if (cleanOrigine.startsWith('cahier-fc-')) {
    const fcId = cleanOrigine.slice('cahier-fc-'.length);
    const fc = CAHIER_FLASHCARDS.find((item) => String(item.id) === fcId);
    if (fc) {
      const unitTitle = OFFICIAL_UNIT_MAP[fc.unitId]?.titre ?? `الوحدة ${fc.unitId}`;
      const lines = [
        `🗂️ **تعمّق في البطاقة — ${fc.question}**`,
        `✅ **النقاط الأساسية التي يبحث عنها المصحّح:**\n${fc.reponses.map((r, i) => `${i + 1}. ${r}`).join('\n')}`,
        `🎯 **كيف تثبّتها للباك (${unitTitle}):** أعد صياغة هذه النقاط في جملة علمية مترابطة دون حفظ حرفي.`,
      ];

      return makeMatch(
        `cahier-fc-${fc.id}`,
        lines.join('\n\n'),
        `فلاش كارد · ${unitTitle}`,
        [`أعطني ملخص ${unitTitle}`, 'اختبرني بسؤال QCM', 'تشخيص مستواي'],
        'unit',
      );
    }
  }

  // 3) Spot the Scientific Bug (<TaalamView origine="taalam-bug-{id}" />)
  if (cleanOrigine.startsWith('taalam-bug-')) {
    const bugId = cleanOrigine.slice('taalam-bug-'.length);
    const bug = BUG_HUNTERS.find((item) => item.id === bugId);
    if (bug) {
      const unitShort = UNIT_MAP[bug.unit_id]?.short_ar ?? bug.unit_id;
      const correction = bug.options[bug.correct_index] ?? '';
      const lines = [
        `🐛 **تفكيك الفخ العلمي — وحدة ${unitShort}**`,
        `❌ **العبارة الخاطئة:** «${bug.wrong_statement_ar}»`,
        `✅ **التصحيح العلمي الدقيق:** ${correction}`,
        `💡 **نصيحة كوتش سينا:** ${bug.coach_darija}`,
      ];

      return makeMatch(
        `taalam-bug-${bug.id}`,
        lines.join('\n\n'),
        `اصطد الخطأ العلمي · ${unitShort}`,
        [`اشرح ${unitShort}`, 'اختبرني بسؤال QCM', 'تشخيص مستواي'],
        'exercise',
      );
    }
  }

  // 4) Spaced Recall (<SpacedRecallArena origine="recall-{conceptId}-{stage}" />)
  if (cleanOrigine.startsWith('recall-')) {
    const rest = cleanOrigine.slice('recall-'.length);
    const lastDash = rest.lastIndexOf('-');
    if (lastDash > 0) {
      const conceptId = rest.slice(0, lastDash);
      const stage = Number(rest.slice(lastDash + 1));
      const prompt = CAHIER_RAPPEL_PROMPTS.find(
        (p) => p.conceptId === conceptId && p.stage === stage,
      );
      if (prompt) {
        const meta = RECALL_CONCEPT_MAP[conceptId];
        const stageLabel = RECALL_STAGE_LABELS_AR[stage]?.title ?? `المرحلة ${stage}`;
        const lines = [
          `🧠 **صياغة الإجابة النموذجية — ${meta?.titleAr ?? conceptId} (${stageLabel})**`,
          `❓ **السؤال:** ${prompt.questionAr}`,
          `🔑 **المفاتيح العلمية الإلزامية في إجابتك (اذكر على الأقل ${prompt.minEvidence} منها):**\n${prompt.acceptedEvidence.map((kw) => `• ${kw}`).join('\n')}`,
          `📝 **طريقة الصياغة:** اربط هذه المفاتيح بعبارات سببية واضحة («بما أن... فإنّ... مما يؤدي إلى...») لتضمن العلامة الكاملة.`,
        ];

        return makeMatch(
          cleanOrigine,
          lines.join('\n\n'),
          `الاسترجاع المتباعد · ${meta?.titleAr ?? conceptId}`,
          [`اشرح ${meta?.titleAr ?? conceptId}`, 'الفرق بين حلّل وفسّر', 'تشخيص مستواي'],
          'unit',
        );
      }
    }
  }

  // 5) Methodology Compass (<CompassView origine="compass-{checklistId}" />)
  if (cleanOrigine.startsWith('compass-')) {
    const chkId = cleanOrigine.slice('compass-'.length) as ChecklistId;
    const chk = CHECKLIST_MAP[chkId];
    if (chk) {
      const steps = chk.steps.map((st, i) => `${i + 1}. **${st.label_ar}:** ${st.hint_ar}`).join('\n');
      const lines = [
        `🧭 **بوصلة المنهجية — ${chk.title_ar}**`,
        `✅ **الخطوات العملية في ورقة الباك:**\n${steps}`,
        chk.fatal_trap_ar
          ? `⚠️ **الفخ القاتل لتتجنّبه:** ${chk.fatal_trap_ar}`
          : '',
      ].filter(Boolean);

      return makeMatch(
        cleanOrigine,
        lines.join('\n\n'),
        `بوصلة المنهجية · ${chk.short_ar}`,
        ['الفرق بين حلّل وفسّر', 'الفرق بين أثبت وبرهن', 'تشخيص مستواي'],
        'silver_methodology',
      );
    }
  }

  // 6) BAC Predictions 2013-2026 (<BacPredictionsPanel origine="bac-pred-{id}" />)
  if (cleanOrigine.startsWith('bac-pred-')) {
    const predId = cleanOrigine.slice('bac-pred-'.length);
    const pred = BAC_PREDICTIONS_2013_2026.find((item) => item.id === predId);
    if (pred) {
      const lines = [
        `🎯 **توقّع البكالوريا — ${pred.titleAr}**`,
        `📌 **الزاوية المرشّحة (${pred.unitLabelAr} · ${pred.exerciseBadgeAr}):** ${pred.predictionAngleAr}`,
        `✅ **مفاتيح التنقيط خطوة بخطوة:**\n${pred.scoringStepsAr.map((s, i) => `${i + 1}. ${s}`).join('\n')}`,
        `⚠️ **الفخ القاتل:** ${pred.fatalTrapAr}`,
      ];

      return makeMatch(
        cleanOrigine,
        lines.join('\n\n'),
        `توقعات الباك · ${pred.unitLabelAr}`,
        ['الفرق بين حلّل وفسّر', 'خطوات التحقق من صحة الفرضية والمصادقة', 'تشخيص مستواي'],
        'exercise',
      );
    }
  }

  // 7) Silver Series Cases (<SilverSeriesCasesPanel origine="silver-case-{id}" />)
  if (cleanOrigine.startsWith('silver-case-')) {
    const caseId = cleanOrigine.slice('silver-case-'.length);
    const silverCase =
      SILVER_BAC_CASES.find((c) => c.id === caseId) ??
      SILVER_BOOK_EXTRA_CASES.find((c) => c.id === caseId);
    if (silverCase) {
      const lines = [
        `📘 **تطبيق السلسلة الفضية — ${silverCase.titleAr}**`,
        `🧪 **سياق الوثيقة (${silverCase.unitLabelAr} · ${silverCase.points} ن):** ${silverCase.contextAr}`,
        `✅ **خلاصة الإجابة النموذجية:**\n${silverCase.modelAnswerAr}`,
        `🔑 **الكلمات المفتاحية للمصحّح:** ${silverCase.keywordsAr.join(' · ')}`,
        `⚠️ **فخ المصحّح:** ${silverCase.correctorTrapAr}`,
      ];

      return makeMatch(
        cleanOrigine,
        lines.join('\n\n'),
        `السلسلة الفضية · ${silverCase.titleAr}`,
        ['الفرق بين حلّل وفسّر', 'خطوات التحليل المقارن', 'تشخيص مستواي'],
        'silver_methodology',
      );
    }
  }

  // 8) Lesson Books Treasure — Exercise Ideas (<LessonBooksTreasurePanel origine="treasure-idea-{id}" />)
  if (cleanOrigine.startsWith('treasure-idea-')) {
    const ideaId = cleanOrigine.slice('treasure-idea-'.length);
    const idea = UNIT_EXERCISE_IDEAS_BANK.find((item) => item.id === ideaId);
    if (idea) {
      const lines = [
        `💎 **فكرة تمرين باك — ${idea.titleAr} (${idea.moleculeOrCaseAr})**`,
        `⚙️ **الآلية العلمية الدقيقة:** ${idea.mechanismAr}`,
        `🔎 **كيف تكتشفها في الوثيقة:** ${idea.howToSpotInDocAr}`,
        `✍️ **الجملة المفتاحية للعلامة الكاملة:** ${idea.keyGradingSentenceAr}`,
        `⚠️ **فخ يجب تجنّبه:** ${idea.trapToAvoidAr}`,
      ];

      return makeMatch(
        cleanOrigine,
        lines.join('\n\n'),
        `بنك الأفكار · ${idea.titleAr}`,
        ['الفرق بين حلّل وفسّر', 'خطوات التحقق من صحة الفرضية والمصادقة', 'تشخيص مستواي'],
        'exercise',
      );
    }
  }

  // 9) Lesson Books Treasure — Solved Mini Exercises (<LessonBooksTreasurePanel origine="treasure-solved-{id}" />)
  if (cleanOrigine.startsWith('treasure-solved-')) {
    const exId = cleanOrigine.slice('treasure-solved-'.length);
    const ex = UNIT_SOLVED_MINI_EXERCISES.find((item) => item.id === exId);
    if (ex) {
      const lines = [
        `📝 **تحليل التمرين المحلول — ${ex.titleAr}**`,
        `✅ **خطوات الحل المنهجي:**\n${ex.stepsToSolveAr.map((s, i) => `${i + 1}. ${s}`).join('\n')}`,
        `🎯 **الإجابة النموذجية المختصرة:** ${ex.modelAnswerAr}`,
        `💡 **نصيحة كوتش سينا:** ${ex.captainTipAr}`,
      ];

      return makeMatch(
        cleanOrigine,
        lines.join('\n\n'),
        `بنك التمارين · ${ex.titleAr}`,
        ['الفرق بين حلّل وفسّر', 'خطوات التحليل المقارن', 'تشخيص مستواي'],
        'exercise',
      );
    }
  }

  // 10) Methodology Exercises (<ManhadjiyaExercisesPanel origine="methodo-ex-{index}" />)
  if (cleanOrigine.startsWith('methodo-ex-')) {
    const idx = Number(cleanOrigine.slice('methodo-ex-'.length));
    const ex = CAHIER_METHODOLOGIE.find((item) => item.index === idx);
    if (ex) {
      const lines = [
        `🔑 **تطبيق منهجي من البكالوريا — ${ex.question}**`,
        `✅ **الإجابة المنهجية النموذجية:**\n${ex.reponse}`,
        ex.motsCles.length > 0
          ? `📌 **الكلمات المفتاحية التي يبحث عنها المصحّح:** ${ex.motsCles.join(' · ')}`
          : '',
      ].filter(Boolean);

      return makeMatch(
        cleanOrigine,
        lines.join('\n\n'),
        `تمارين المنهجية · السؤال ${ex.index}`,
        ['الفرق بين حلّل وفسّر', 'خطوات التحليل المقارن', 'الفرق بين أثبت وبرهن'],
        'silver_methodology',
      );
    }
  }

  // 11) Morafik Mock Exams (<MorafikMockExamsPanel origine="morafik-{subjectId}-e{exNum}" />)
  if (cleanOrigine.startsWith('morafik-')) {
    const rest = cleanOrigine.slice('morafik-'.length);
    const match = rest.match(/^(.*)-e(\d+)$/);
    if (match) {
      const subjectId = match[1];
      const exNum = Number(match[2]);
      const subject = MORAFIK_MOCK_SUBJECTS.find((s) => s.id === subjectId);
      const exercise = subject?.exercises.find((e) => e.exerciseNumber === exNum);
      if (subject && exercise) {
        const rubricLines = exercise.rubricItems
          .slice(0, 5)
          .map((item, i) => `${i + 1}. **${item.labelAr} (${item.points} ن):** ${item.modelTextAr}`)
          .join('\n');
        const lines = [
          `📋 **خطة العلامة الكاملة — ${subject.titleAr} · التمرين ${exercise.exerciseNumber} (${exercise.points} ن)**`,
          `🧬 **الموضوع (${exercise.unitLabelAr}):** ${exercise.titleAr} — ${exercise.contextAr}`,
          `✅ **سلم التنقيط الرسمي لتفادي ضياع النقاط:**\n${rubricLines}`,
          `💡 **قاعدة ذهبية:** التزم بكل مؤشر في السلم بالترتيب واربط كل معطى من الوثيقة بالاستنتاج المباشر.`,
        ];

        return makeMatch(
          cleanOrigine,
          lines.join('\n\n'),
          `مواضيع المُرافق · ${subject.titleAr} — التمرين ${exercise.exerciseNumber}`,
          ['الفرق بين حلّل وفسّر', 'خطوات التحقق من صحة الفرضية والمصادقة', 'تشخيص مستواي'],
          'exercise',
        );
      }
    }
  }

  // 12) Mastery Vault — Ex1 Point Saving Crafts (<MethodoMasteryVaultPanel origine="vault-ex1-{id}" />)
  if (cleanOrigine.startsWith('vault-ex1-')) {
    const craftId = cleanOrigine.slice('vault-ex1-'.length);
    const craft = EX1_POINT_SAVING_CRAFTS.find((c) => c.id === craftId);
    if (craft) {
      const lines = [
        `🏆 **إتقان التمرين 1 — ${craft.titleAr}**`,
        `✅ **القواعد الذهبية:**\n${craft.goldenRulesAr.map((r, i) => `${i + 1}. ${r}`).join('\n')}`,
        `✍️ **المقارنة السريعة:**\n❌ صياغة ضعيفة: ${craft.weakExampleAr}\n✅ صياغة العلامة الكاملة: ${craft.perfectExampleAr}`,
        `🔑 **سرّ المصحّح:** ${craft.secretTipAr}`,
      ];

      return makeMatch(
        cleanOrigine,
        lines.join('\n\n'),
        `خزنة الإتقان · ${craft.titleAr}`,
        ['الفرق بين الرسم التخطيطي الوظيفي والتفسيري', 'الفرق بين حلّل وفسّر', 'تشخيص مستواي'],
        'silver_methodology',
      );
    }
  }

  // 13) Mastery Vault — Experimental Techniques (<MethodoMasteryVaultPanel origine="vault-tech-{id}" />)
  if (cleanOrigine.startsWith('vault-tech-')) {
    const techId = cleanOrigine.slice('vault-tech-'.length);
    const tech = EXPERIMENTAL_TECHNIQUES.find((t) => t.id === techId);
    if (tech) {
      const lines = [
        `🔬 **التقنية التجريبية — ${tech.nameAr} (${tech.nameFr})**`,
        `⚙️ **المبدأ العلمي:** ${tech.principleAr}`,
        `👁️ **كيف تميّزها في الوثيقة:** ${tech.visualSignAr}`,
        `✅ **ماذا تُثبت مباشرةً في الباك:** ${tech.whatItProvesAr}`,
      ];

      return makeMatch(
        cleanOrigine,
        lines.join('\n\n'),
        `دليل التقنيات التجريبية · ${tech.nameAr}`,
        ['الفرق بين حلّل وفسّر', 'خطوات التحليل المقارن', 'تشخيص مستواي'],
        'experiment',
      );
    }
  }

  // 14) Dynamic Coaching Origins (never hijacked by unrelated verb/keyword matches!)
  if (cleanOrigine === 'takadoumi-plan') {
    const lines = [
      `📈 **خطة التحسين السريعة من رادار «تقدّمي»**`,
      rawInput ? `🎯 **محور التركيز الحالي:** ${rawInput}` : '',
      `✅ **خطتك العملية في 3 خطوات (15 دقيقة يومياً):**\n1. راجع **موجز الوحدة الأضعف** (العناوين الرئيسية + الكلمات المفتاحية فقط).\n2. أنجز **5 أسئلة QCM + 3 بطاقات فلاش** لرفع دقة الاسترجاع فوراً.\n3. طبّق **تمرين منهجية واحد** على المهارة الأضعف في الرادار مع التركيز على الروابط السببية.`,
    ].filter(Boolean);
    return makeMatch(
      cleanOrigine,
      lines.join('\n\n'),
      'خطة التحسين · تقدّمي',
      ['تشخيص مستواي', 'الفرق بين حلّل وفسّر', 'اشرح الاستنساخ باختصار'],
      'silver_methodology',
    );
  }

  if (
    cleanOrigine === 'manhadjiya-drill-avi' ||
    cleanOrigine === 'manhadjiya-drill-cloze' ||
    cleanOrigine === 'manhadjiya-drill-hyp' ||
    cleanOrigine === 'manhadjiya-drill-part3'
  ) {
    const drillGuides: Record<
      string,
      { title: string; body: string; source: string; actions: string[] }
    > = {
      'manhadjiya-drill-avi': {
        title: '⚖️ القاعدة الذهبية للتمييز بين «حلّل» و«فسّر» و«استنتج» في الباك',
        body: `1. **التحليل (وصف فقط)**: اذكر عنوان الوثيقة ثم صف تغيّر القيم بالأرقام والمجالات — **يُمنع ذكر «لأنّ / راجع إلى»**.\n2. **التفسير (السبب الآلي)**: اربط الملاحظة بآليتها الجزيئية الخفية (إنزيم، قناة، روابط، موقع فعّال) باستخدام «يعود ذلك إلى / ناتج عن».\n3. **الاستنتاج (معلومة جديدة)**: فكرة علمية عامة ومختصرة مستخلصة من التجربة وليست تكراراً حرفياً للملاحظة.`,
        source: 'تمرين المنهجية · حلّل مقابل فسّر',
        actions: ['الفرق بين حلّل وفسّر', 'خطوات التحليل المقارن', 'خطوات التحقق من صحة الفرضية والمصادقة'],
      },
      'manhadjiya-drill-cloze': {
        title: '✍️ منهجية تحرير النص العلمي بعلامة كاملة في البكالوريا',
        body: `1. **المقدمة (0.5 ن)**: تمهيد موجز من السياق ينتهي بسؤال إشكالي واضح بعلامة استفهام (**؟**).\n2. **العرض (2.5–3 ن)**: فقرات متسلسلة زمنياً ومنطقياً (النواة ← الهيولى ← البنية ← الوظيفة) موظّفة كل الكلمات المفتاحية الدقيقة دون حشو خارج الموضوع.\n3. **الخاتمة (0.5 ن)**: جملة تركيبية قصيرة تجيب مباشرةً على المشكل العلمي المطروح.`,
        source: 'تمرين المنهجية · النص العلمي',
        actions: ['خطوات كتابة نص علمي نموذجي', 'الفرق بين حلّل وفسّر', 'تشخيص مستواي'],
      },
      'manhadjiya-drill-hyp': {
        title: '🎯 خطوات المصادقة على الفرضية بدون خسارة أي نقطة في التمرين 2 و 3',
        body: `1. **استغلال الوثيقة أولاً**: استخرج الدليل الرقمي أو المخبري الدقيق (مثلاً: بقاء ARNm = 100% يعني سلامة الاستنساخ).\n2. **الربط المنطقي الصريح**: اربط هذا الدليل بآلية الظاهرة لتثبت المرحلة المتوقفة فعلاً.\n3. **المصادقة والنفي الصريحان**: اختم دائماً بجملة حاسمة: *«وهذا يصادق على صحة الفرضية (...) وينفي الفرضية (...)»* دون أي تناقض بين الاستدلال ورقم الفرضية.`,
        source: 'تمرين المنهجية · المصادقة على الفرضية',
        actions: ['خطوات التحقق من صحة الفرضية والمصادقة', 'الفرق بين أثبت وبرهن', 'الفرق بين حلّل وفسّر'],
      },
      'manhadjiya-drill-part3': {
        title: '🧮 تفادي فخاخ الجزء الثالث والحساب الوراثي (−6 نكليوتيدات)',
        body: `1. **فخ الحساب الوراثي (−6)**: عند حساب عدد النكليوتيدات المشفّرة للبروتين الوظيفي، تذكّر حذف رامزة التوقف (3 نكليوتيدات) ورامزة البداية Met إذا أُزيلت (3 نكليوتيدات أخرى) حسب معطى التمرين.\n2. **اتجاه القراءة**: يقرأ ARN بوليميراز السلسلة المستنسخة **3' ← 5'** ويبني ARNm في الاتجاه **5' ← 3'**.\n3. **الجزء الثالث (الحصيلة التركيبية)**: لا تُعد تحليل الوثائق! بل اجمع استنتاجات الجزء 1 و 2 في مخطط أو فقرة تركيبية تجيب عن المشكل الكلّي للتمرين.`,
        source: 'تمرين المنهجية · الجزء 3 والحساب الوراثي',
        actions: ['اشرح الاستنساخ باختصار', 'الفرق بين حلّل وفسّر', 'خطوات كتابة نص علمي نموذجي'],
      },
    };
    const cfg = drillGuides[cleanOrigine];
    const lines = [
      `**${cfg.title}**`,
      rawInput ? `📌 **سؤالك من التمرين:** ${rawInput}` : '',
      cfg.body,
    ].filter(Boolean);
    return makeMatch(
      cleanOrigine,
      lines.join('\n\n'),
      cfg.source,
      cfg.actions,
      'silver_methodology',
    );
  }

  if (
    cleanOrigine === 'manhadjiya-action-extract-data' ||
    cleanOrigine === 'manhadjiya-action-decompose' ||
    cleanOrigine === 'manhadjiya-action-conclusion'
  ) {
    const liveCtx = readManhadjiyaCaptainContext();
    const exerciseLine = liveCtx?.exerciseTitleAr
      ? `📌 **التمرين النشط حالياً:** ${liveCtx.exerciseTitleAr}`
      : '';
    const consigneLine = liveCtx?.consigneTextAr
      ? `📝 **التعليمة:** «${liveCtx.consigneTextAr}»`
      : '';

    if (cleanOrigine === 'manhadjiya-action-extract-data') {
      const body = [
        '📊 **خطوة 1: استخراج المعطيات والقيم العددية (المنهجية العلمية ONEC)**',
        exerciseLine,
        consigneLine,
        '✅ **كيف تستخرج المعطيات بعلامة كاملة دون تضييع أي مؤشّر:**\n1. **عرّف الوثيقة أولاً:** اذكر المتغيّر التابع بدلالة المتغيّر التجريبي والشروط (الشاهد مقابل التجريبي).\n2. **اقرأ التغيّرات بالأرقام والوحدات:** حدّد القيمة الابتدائية والنهائية ونقطة الانعطاف أو الثبات (مثال: يرتفع من X إلى Y عند التركيز/الزمن Z).\n3. **افصل الملاحظة عن التفسير:** لا تستعمل هنا «لأن» أو «بسبب» — صفْ ما تراه عيناك فقط في الوثيقة.',
        liveCtx?.missingKeywords && liveCtx.missingKeywords.length > 0
          ? `🎯 **مصطلحات مطلوبة في هذا التمرين:** ${liveCtx.missingKeywords.slice(0, 4).join(' · ')}`
          : '',
      ]
        .filter(Boolean)
        .join('\n\n');

      return makeMatch(
        cleanOrigine,
        body,
        'كوتش سينا · مساعد استخراج المعطيات (وضع المنهجية)',
        ['تفكيك التعليمات', 'الاستنتاج العلمي', 'الفرق بين حلّل وفسّر'],
        'silver_methodology',
      );
    }

    if (cleanOrigine === 'manhadjiya-action-decompose') {
      const verbNote = liveCtx?.detectedVerbAr
        ? `🔍 **الفعل الإجرائي المرصود في تمرينك:** «${liveCtx.detectedVerbAr}»`
        : '';
      const body = [
        '🧩 **خطوة 2: تفكيك التعليمات وتحديد الأفعال الإجرائية (ONEC)**',
        exerciseLine,
        consigneLine,
        verbNote,
        '✅ **بروتوكول تفكيك أي تعليمة في البكالوريا خلال 15 ثانية:**\n1. **سطّر الفعل الإجرائي الرئيسي:** هل هو **حلّل** (وصف بالأرقام فقط) أم **فسّر/اشرح** (آلية جزيئية) أم **استغلّ وصادق** (استغلال + ربط + تأكيد/نفي الفرضية)؟\n2. **حدّد السند المسموح به:** أي وثيقة بالضبط (الشكل أ أم ب)؟ لا تخلط معطيات شكل آخر قبل أوانه.\n3. **ضبط سقف الإجابة:** كل فعل إجرائي له مؤشرات محدّدة في سلم التنقيط — الالتزام به يمنع الخروج عن الموضوع.',
      ]
        .filter(Boolean)
        .join('\n\n');

      return makeMatch(
        cleanOrigine,
        body,
        'كوتش سينا · مساعد تفكيك التعليمات (وضع المنهجية)',
        ['استخراج المعطيات', 'الاستنتاج العلمي', 'الفرق بين حلّل وفسّر'],
        'silver_methodology',
      );
    }

    const body = [
      '🎯 **خطوة 3: صياغة الاستنتاج العلمي بعلامة كاملة (ONEC)**',
      exerciseLine,
      consigneLine,
      '✅ **القاعدة الذهبية لصياغة استنتاج يُنصفك في البكالوريا:**\n1. **ابدأ برابط منطقي صريح:** استعمل «ومنه نستنتج أن...» أو «وعليه...» أو «مما يدل على أن...».\n2. **لا تُعدْ كتابة الأرقام في الاستنتاج:** الاستنتاج فكرة علمية شاملة ومختصرة (سطر إلى سطرين) تُجيب عن هدف الوثيقة.\n3. **اربطه بالفرضية إذا طُلبت المصادقة:** اختم بعبارة حاسمة («وهذا يؤكّد/يصادق على الفرضية... وينفي الفرضية...»).',
      liveCtx?.missingKeywords && liveCtx.missingKeywords.length > 0
        ? `💡 **أدمج أحد هذه المصطلحات في استنتاجك:** ${liveCtx.missingKeywords.slice(0, 3).join(' · ')}`
        : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    return makeMatch(
      cleanOrigine,
      body,
      'كوتش سينا · مساعد الاستنتاج العلمي (وضع المنهجية)',
      ['استخراج المعطيات', 'تفكيك التعليمات', 'كيف أصادق على الفرضية؟'],
      'silver_methodology',
    );
  }

  if (
    cleanOrigine === 'manhadjiya-lab' ||
    cleanOrigine === 'manhadjiya-evaluate' ||
    cleanOrigine === 'manhadjiya-understand' ||
    cleanOrigine === 'manhadjiya-decomposer-check' ||
    cleanOrigine === 'manhadjiya-workshop' ||
    cleanOrigine === 'manhadjiya-hub'
  ) {
    const tailored = buildTailoredManhadjiyaCaptainAdvice(
      cleanOrigine,
      rawInput,
      readManhadjiyaCaptainContext(),
    );
    return makeMatch(
      cleanOrigine,
      `**${tailored.headlineAr}**\n\n${tailored.bodyAr}`,
      tailored.sourceTitleAr,
      tailored.quickActions,
      'silver_methodology',
    );
  }

  if (cleanOrigine === 'methodo-gap-analysis') {
    const lines = [
      `🩺 **خطة علاج الثغرات قبل البكالوريا**`,
      rawInput ? `📌 **تشخيصك:** ${rawInput}` : '',
      `✅ **بروتوكول العلاج السريع لكل وحدة متكرّرة الأخطاء:**\n1. افتح **«موجز وهادف»** للوحدة وراجع الكلمات المفتاحية الثلاث والفخ القاتل.\n2. صحّح 3 أخطاء شائعة في **«اصطد الخطأ»** لتثبيت الفرق العلمي.\n3. أعد جولة **QCM سريعة** على نفس الوحدة حتى تتجاوز دقة 85%.`,
    ].filter(Boolean);
    return makeMatch(
      cleanOrigine,
      lines.join('\n\n'),
      'محلّل الثغرات المنهجية',
      ['تشخيص مستواي', 'الفرق بين حلّل وفسّر', 'اشرح الاستنساخ باختصار'],
      'silver_methodology',
    );
  }

  return null;
}
