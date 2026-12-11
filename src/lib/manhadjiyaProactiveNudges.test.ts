// src/lib/manhadjiyaProactiveNudges.test.ts
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeStudentActionSequence,
  applyCaptainQuickActionToDraft,
  buildActionVerbMethodoHint,
  buildGuidedStepAssistance,
  CAPTAIN_ACTION_BAR_ITEMS,
  detectInterpretationBeforeAnalysis,
  detectProactiveManhadjiyaNudge,
  extractPrimaryActionVerbAr,
  METHODO_BUBBLE_ACTION_BAR_ITEMS,
} from './manhadjiyaProactiveNudges';
import { resolveExtendedOrigine } from './captainOrigineRegistry';

describe('Manhadjiya Proactive Contextual Nudges & Captain Action Bar', () => {
  it('exposes the 3 core Action Bar buttons requested for guided scientific writing', () => {
    const labels = CAPTAIN_ACTION_BAR_ITEMS.map((item) => item.labelAr);
    assert.deepEqual(labels, [
      'تحليل الفعل الإجرائي',
      'استخراج القيم العددية',
      'تفسير النتائج',
    ]);
  });

  it('exposes the 3 Manhadjiya Bubble Action Bar buttons (تفكيك التعليمات · استخراج المعطيات · الاستنتاج العلمي)', () => {
    const labels = METHODO_BUBBLE_ACTION_BAR_ITEMS.map((item) => item.labelAr);
    assert.deepEqual(labels, [
      'تفكيك التعليمات',
      'استخراج المعطيات',
      'الاستنتاج العلمي',
    ]);
  });

  it('proactively suggests decomposing instructions when student starts analyzing directly without clarifying action verbs', () => {
    const nudge = detectProactiveManhadjiyaNudge({
      draftText: 'نلاحظ ارتفاعا في النشاط الإنزيمي ثم ثباتا عند التركيز المرتفع',
      consigneTextAr: 'باستغلال الوثيقة (2)، اشرح تأثير غاز السارين وصادق على الفرضية.',
      hasDecomposedConsigne: false,
      taskTypeId: 'chk_hypothesis',
    });
    assert.equal(nudge.id, 'started_without_decomposing');
    assert.equal(nudge.tone, 'trap');
    assert.equal(nudge.suggestDecomposerTool, true);
    assert.equal(nudge.recommendedActionId, 'decompose_verb');
    assert.ok(nudge.messageAr.includes('تفكيك التعليمات'));
  });

  it('tracks student action sequence and flags jumping into interpretation before decomposing instructions', () => {
    const seq = analyzeStudentActionSequence({
      draftText: 'نلاحظ ارتفاعا في النشاط إلى 80 و.إ ويُفسّر ذلك بارتباط الركيزة بالموقع الفعال',
      hasDecomposedConsigne: false,
    });
    assert.equal(seq.sequenceViolation, 'interpretation_before_decomposing');
    assert.equal(seq.stages[0].id, 'decompose');
    assert.equal(seq.stages[0].status, 'skipped_alert');

    const nudge = detectProactiveManhadjiyaNudge({
      draftText: 'نلاحظ ارتفاعا في النشاط إلى 80 و.إ ويُفسّر ذلك بارتباط الركيزة بالموقع الفعال',
      consigneTextAr: 'باستغلال الوثيقة (2)، اشرح تأثير غاز السارين.',
      hasDecomposedConsigne: false,
      taskTypeId: 'chk_explain',
    });
    assert.equal(nudge.id, 'interpretation_before_decomposing');
    assert.equal(nudge.tone, 'trap');
    assert.equal(nudge.recommendedBubbleActionId, 'decompose_instructions');
    assert.equal(nudge.showReviewActionVerbBtn, true);
  });

  it('nudges student to extract numerical values once action verb is decomposed but numbers are missing', () => {
    const nudge = detectProactiveManhadjiyaNudge({
      draftText: 'تمثّل الوثيقة تغيّر نشاط الإنزيم، ونلاحظ ارتفاعا سريعا ثم انخفاضا واضحا',
      consigneTextAr: 'حلّل نتائج الوثيقة 1',
      hasDecomposedConsigne: true,
      taskTypeId: 'chk_analyse',
    });
    assert.equal(nudge.id, 'missing_numbers_live');
    assert.equal(nudge.recommendedActionId, 'extract_numbers');
    assert.ok(nudge.messageAr.includes('استخراج القيم العددية'));
  });

  it('progresses from numbers -> interpretation -> structured completion smoothly', () => {
    const needExplain = detectProactiveManhadjiyaNudge({
      draftText: 'تمثّل الوثيقة تغيّر النشاط حيث يرتفع من 10 إلى 85 و.إ عند التركيز 5 مغ/ل.',
      consigneTextAr: 'فسّر نتائج الوثيقة 1',
      hasDecomposedConsigne: true,
      taskTypeId: 'chk_interpret',
    });
    assert.equal(needExplain.id, 'missing_explanation_live');
    assert.equal(needExplain.recommendedActionId, 'interpret_results');

    const wellStructured = detectProactiveManhadjiyaNudge({
      draftText:
        'تمثّل الوثيقة تغيّر النشاط حيث يرتفع من 10 إلى 85 و.إ ويُفسّر ذلك بارتباط الركيزة بالموقع الفعال مما يؤدي إلى تشكل المعقد ES.',
      consigneTextAr: 'فسّر نتائج الوثيقة 1',
      hasDecomposedConsigne: true,
      taskTypeId: 'chk_interpret',
    });
    assert.equal(wellStructured.id, 'draft_well_structured');
    assert.equal(wellStructured.tone, 'success');
    assert.equal(wellStructured.sequenceReport?.sequenceViolation, null);
    assert.equal(
      wellStructured.sequenceReport?.stages.some((s) => s.id === 'conclusion'),
      false,
    );
  });

  it('applies Action Bar quick actions cleanly and idempotently to student drafts including scientific_conclusion', () => {
    assert.equal(extractPrimaryActionVerbAr('حلّل ثم فسّر الوثيقة'), 'حلّل');

    const step1 = applyCaptainQuickActionToDraft({
      currentDraft: 'نلاحظ ارتفاعا في النشاط',
      actionId: 'decompose_verb',
      consigneTextAr: 'باستغلال الوثيقة، اشرح تأثير السارين',
    });
    assert.ok(step1.nextDraft.includes('تحديد الفعل الإجرائي'));
    assert.ok(step1.nextDraft.includes('نلاحظ ارتفاعا في النشاط'));

    // Idempotent on second click
    const step1Repeat = applyCaptainQuickActionToDraft({
      currentDraft: step1.nextDraft,
      actionId: 'decompose_verb',
      consigneTextAr: 'باستغلال الوثيقة، اشرح تأثير السارين',
    });
    assert.equal(step1Repeat.nextDraft, step1.nextDraft);

    const step2 = applyCaptainQuickActionToDraft({
      currentDraft: step1.nextDraft,
      actionId: 'extract_numbers',
      consigneTextAr: 'باستغلال الوثيقة، اشرح تأثير السارين',
    });
    assert.ok(step2.nextDraft.includes('القيم العددية (التحليل)'));

    const step3 = applyCaptainQuickActionToDraft({
      currentDraft: step2.nextDraft,
      actionId: 'interpret_results',
      consigneTextAr: 'باستغلال الوثيقة، اشرح تأثير السارين',
    });
    assert.ok(step3.nextDraft.includes('التفسير والاستنتاج:'));

    const step4 = applyCaptainQuickActionToDraft({
      currentDraft: step2.nextDraft,
      actionId: 'scientific_conclusion',
      consigneTextAr: 'باستغلال الوثيقة، اشرح تأثير السارين',
    });
    assert.ok(step4.nextDraft.includes('الاستنتاج العلمي:'));
  });

  it('builds step-specific ONEC guided assistance for each Manhadjiya Bubble Action Bar button', () => {
    const decomposeHelp = buildGuidedStepAssistance({
      actionId: 'decompose_instructions',
      consigneTextAr: 'باستغلال الوثيقة (2)، اشرح تأثير السارين',
      expectedKeywordsAr: ['الأستيل كولين', 'تثبيط'],
    });
    assert.ok(decomposeHelp.badgeAr.includes('تفكيك التعليمات'));
    assert.equal(decomposeHelp.stepsAr.length, 3);
    assert.equal(decomposeHelp.draftActionId, 'decompose_verb');

    const extractHelp = buildGuidedStepAssistance({
      actionId: 'extract_data',
      consigneTextAr: 'حلّل نتائج الوثيقة 1',
      presetTitleAr: 'تأثير السارين',
      expectedKeywordsAr: ['80 و.إ', 'تركيز'],
    });
    assert.ok(extractHelp.badgeAr.includes('استخراج المعطيات'));
    assert.equal(extractHelp.targetKeywordsAr.length, 2);
    assert.equal(extractHelp.draftActionId, 'extract_numbers');

    const conclusionHelp = buildGuidedStepAssistance({
      actionId: 'scientific_conclusion',
      consigneTextAr: 'صادق على الفرضية المطروحة',
    });
    assert.ok(conclusionHelp.badgeAr.includes('الاستنتاج العلمي'));
    assert.equal(conclusionHelp.draftActionId, 'scientific_conclusion');
  });

  it('detects starting interpretation before analysis and builds action-verb methodology hint', () => {
    assert.equal(
      detectInterpretationBeforeAnalysis('يُفسّر ذلك بتثبيط إنزيم AChE بسبب ارتباط السارين'),
      true,
    );
    assert.equal(
      detectInterpretationBeforeAnalysis('بسبب غاز السارين يتراكم الأستيل كولين في الشق المشبكي'),
      true,
    );
    assert.equal(
      detectInterpretationBeforeAnalysis(
        'تمثّل الوثيقة تغيّر النشاط حيث يرتفع إلى 80 و.إ، ويُفسّر ذلك بارتباط الركيزة',
      ),
      false,
    );

    const nudge = detectProactiveManhadjiyaNudge({
      draftText: 'يعود ذلك إلى تثبيط إنزيم الأستيل كولين إستراز بسبب السارين',
      consigneTextAr: 'باستغلال الوثيقة (2)، اشرح تأثير غاز السارين وصادق على الفرضية.',
      hasDecomposedConsigne: false,
      taskTypeId: 'chk_hypothesis',
    });
    assert.equal(nudge.id, 'interpretation_before_analysis');
    assert.equal(nudge.tone, 'trap');
    assert.equal(nudge.showReviewActionVerbBtn, true);
    assert.ok(nudge.labelAr.includes('التفسير قبل التحليل'));

    const hint = buildActionVerbMethodoHint('حلّل نتائج الوثيقة 1');
    assert.equal(hint.verbAr, 'حلّل');
    assert.equal(hint.stepsAr.length, 3);
    assert.ok(hint.goldenRuleAr.includes('بالأرقام'));
  });

  it('resolves all 3 Capitaine Chat Manhadjiya Mode Action Bar origins deterministically', () => {
    const extract = resolveExtendedOrigine(
      'manhadjiya-action-extract-data',
      'استخراج المعطيات',
    );
    assert.ok(extract);
    assert.ok(extract.action.text.includes('استخراج المعطيات'));

    const decompose = resolveExtendedOrigine(
      'manhadjiya-action-decompose',
      'تفكيك التعليمات',
    );
    assert.ok(decompose);
    assert.ok(decompose.action.text.includes('تفكيك التعليمات'));

    const conclusion = resolveExtendedOrigine(
      'manhadjiya-action-conclusion',
      'الاستنتاج العلمي',
    );
    assert.ok(conclusion);
    assert.ok(conclusion.action.text.includes('الاستنتاج العلمي'));
  });
});
