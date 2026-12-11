// src/lib/manhadjiyaCaptainBridge.test.ts
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTailoredManhadjiyaCaptainAdvice,
  clearManhadjiyaCaptainContext,
  findWeakestRadarSkill,
  matchLiveManhadjiyaContextualQuestion,
  publishManhadjiyaCaptainContext,
  readManhadjiyaCaptainContext,
} from './manhadjiyaCaptainBridge';
import {
  analyzeManhadjiyaStudentResponse,
  buildDecomposerReflexCaptainReaction,
  buildGraderCaptainReaction,
  detectWrittenMethodologyFlaw,
} from './manhadjiyaCaptainCoach';

describe('Manhadjiya <-> Captain Context Bridge & Instant Reactions', () => {
  it('detects the weakest radar skill accurately', () => {
    const weakest = findWeakestRadarSkill({
      chk_analyse: 80,
      chk_interpret: 25,
      chk_hypothesis: 60,
    });
    assert.ok(weakest);
    assert.equal(weakest.id, 'chk_interpret');
    assert.equal(weakest.scorePct, 25);
    assert.ok(weakest.labelAr.includes('التفسير'));
  });

  it('publishes live Manhadjiya context and injects exact missing keywords into tailored Captain advice', () => {
    clearManhadjiyaCaptainContext();
    publishManhadjiyaCaptainContext({
      activeTool: 'evaluate',
      exerciseTitleAr: 'غاز السارين (GB) والمصادقة',
      weakestSkillId: 'chk_interpret',
      weakestSkillLabelAr: 'التفسير والربط بالآليات الجزيئية',
      weakestSkillScorePct: 22,
      lastVerdict: 'wrong',
      lastScoreLabelAr: '2/5 ONEC · منهجية 4/10',
      missingKeywords: ['تثبيط', 'القنوات الكيميائية لـ Na⁺'],
      foundKeywords: ['إنزيم AChE'],
      lastMistakeSummaryAr: 'غياب الرابط السببي الواضح',
    });

    const stored = readManhadjiyaCaptainContext();
    assert.ok(stored);
    assert.equal(stored.activeTool, 'evaluate');

    const advice = buildTailoredManhadjiyaCaptainAdvice(
      'manhadjiya-evaluate',
      'كيف أحسن إجابتي؟',
      stored,
    );
    assert.ok(advice.bodyAr.includes('غاز السارين'));
    assert.ok(advice.bodyAr.includes('تثبيط'));
    assert.ok(advice.bodyAr.includes('القنوات الكيميائية لـ Na⁺'));
    assert.ok(advice.bodyAr.includes('التفسير والربط بالآليات الجزيئية'));
    assert.ok(advice.bodyAr.includes('22%'));
  });

  it('matches free-text Captain Chat questions directly against active live Manhadjiya session', () => {
    const ctx = publishManhadjiyaCaptainContext({
      activeTool: 'workshop',
      exerciseTitleAr: 'آلية التعبير المورثي',
      lastVerdict: 'wrong',
      lastScoreLabelAr: '3/5 ONEC',
      missingKeywords: ['ARN بوليميراز', 'الريبوزوم'],
      lastMistakeSummaryAr: 'غياب علامة الاستفهام «؟» (−0.5 ن)',
    });

    const hit = matchLiveManhadjiyaContextualQuestion('أين أخطأت؟ أعطني نصيحة منهجية', ctx);
    assert.ok(hit);
    assert.ok(hit.bodyAr.includes('آلية التعبير المورثي'));
    assert.ok(hit.bodyAr.includes('ARN بوليميراز'));
    assert.ok(hit.bodyAr.includes('−0.5'));

    // Stale context (> 30 min) or unrelated science question returns null
    const stale = matchLiveManhadjiyaContextualQuestion(
      'أين أخطأت؟',
      ctx,
      ctx.updatedAtMs + 45 * 60 * 1000,
    );
    assert.equal(stale, null);
    assert.equal(matchLiveManhadjiyaContextualQuestion('ما هو دور الريبوزوم؟', ctx), null);
  });

  it('produces immediate right/wrong Decomposer reflex reactions', () => {
    const right = buildDecomposerReflexCaptainReaction({
      consigneTextAr: 'حلّل نتائج الوثيقة 1',
      chosenFamilyLabelAr: 'أصف',
      expectedFamilyLabelAr: 'أصف',
      expectedChecklistTitleAr: 'التحليل المنهجي',
      isCorrect: true,
      darijaSecretAr: 'اقرأ المنحنى بالأرقام فقط',
    });
    assert.equal(right.tone, 'success');
    assert.ok(right.labelAr.includes('صحيحة'));

    const wrong = buildDecomposerReflexCaptainReaction({
      consigneTextAr: 'حلّل نتائج الوثيقة 1',
      chosenFamilyLabelAr: 'أفسّر',
      expectedFamilyLabelAr: 'أصف',
      expectedChecklistTitleAr: 'التحليل المنهجي',
      isCorrect: false,
      darijaSecretAr: 'اقرأ المنحنى بالأرقام فقط',
    });
    assert.equal(wrong.tone, 'trap');
    assert.ok(wrong.labelAr.includes('خطأ منهجي'));
    assert.ok(wrong.messageAr.includes('أفسّر'));
    assert.ok(wrong.messageAr.includes('أصف'));
  });

  it('enriches Self-Grader Captain reactions with exact missing keywords and ONEC /5 estimate', () => {
    const low = buildGraderCaptainReaction({
      presetTitleAr: 'غاز السارين',
      methodologyScore10: 4,
      scienceScore10: 5,
      firstFailedStepLabelAr: 'الاستنتاج',
      missingKeywords: ['تثبيط', 'تشنّج عضلي'],
      estimatedOnFive: 2.25,
    });
    assert.equal(low.tone, 'trap');
    assert.ok(low.labelAr.includes('2.25/5'));
    assert.ok(low.messageAr.includes('تثبيط'));
    assert.ok(low.messageAr.includes('الاستنتاج'));
  });

  it('analyzes both QCM and written student answers via unified analyzeManhadjiyaStudentResponse', () => {
    const qcmRight = analyzeManhadjiyaStudentResponse({
      kind: 'qcm',
      exerciseTitleAr: 'حلّل نتائج الوثيقة 1',
      chosenLabelAr: 'أصف',
      expectedLabelAr: 'أصف',
      isCorrect: true,
      methodologyTipAr: 'اقرأ المنحنى بالأرقام فقط',
      officialRuleAr: 'التحليل يقتصر على قراءة المعطيات دون تفسير.',
    });
    assert.equal(qcmRight.tone, 'success');
    assert.equal(qcmRight.isCorrect, true);
    assert.ok(qcmRight.labelAr.includes('صحيحة'));
    assert.ok(qcmRight.officialRuleAr?.includes('التحليل'));

    const qcmWrong = analyzeManhadjiyaStudentResponse({
      kind: 'qcm',
      exerciseTitleAr: 'حلّل نتائج الوثيقة 1',
      chosenLabelAr: 'أفسّر',
      expectedLabelAr: 'أصف',
      isCorrect: false,
      methodologyTipAr: 'اقرأ المنحنى بالأرقام فقط',
    });
    assert.equal(qcmWrong.tone, 'trap');
    assert.equal(qcmWrong.isCorrect, false);
    assert.ok(qcmWrong.labelAr.includes('خاطئة'));
    assert.ok(qcmWrong.messageAr.includes('أفسّر'));
    assert.ok(qcmWrong.officialRuleAr?.includes('أصف'));

    const writtenWrong = analyzeManhadjiyaStudentResponse({
      kind: 'written',
      presetTitleAr: 'غاز السارين',
      methodologyScore10: 5,
      scienceScore10: 6,
      firstFailedStepLabelAr: 'التفسير',
      missingKeywords: ['تثبيط', 'AChE'],
      estimatedOnFive: 2.5,
    });
    assert.equal(writtenWrong.tone, 'trap');
    assert.equal(writtenWrong.isCorrect, false);
    assert.ok(writtenWrong.officialRuleAr?.includes('تثبيط'));

    const writtenRight = analyzeManhadjiyaStudentResponse({
      kind: 'written',
      presetTitleAr: 'غاز السارين',
      methodologyScore10: 9,
      scienceScore10: 8,
      missingKeywords: [],
      estimatedOnFive: 4.5,
    });
    assert.equal(writtenRight.tone, 'success');
    assert.equal(writtenRight.isCorrect, true);
    assert.ok(writtenRight.officialRuleAr?.includes('القاعدة المنهجية'));
  });

  it('alerts when student forgets numerical values in an analysis or mixes explanation inside pure analysis', () => {
    const missingNums = analyzeManhadjiyaStudentResponse({
      kind: 'written',
      presetTitleAr: 'تحليل منحنى نشاط الإنزيم',
      consigneTextAr: 'حلّل نتائج الوثيقة 1',
      taskTypeId: 'chk_analyse',
      answerText: 'نلاحظ ارتفاعا في سرعة التفاعل الإنزيمي ثم ثباتا في السرعة الأعظمية',
      methodologyScore10: 8,
      scienceScore10: 8,
      missingKeywords: [],
      estimatedOnFive: 4,
    });
    assert.equal(missingNums.isCorrect, false);
    assert.equal(missingNums.trapCode, 'MISSING_ANALYSIS_NUMBERS');
    assert.ok(missingNums.messageAr.includes('القيم العددية'));
    assert.ok(missingNums.officialRuleAr?.includes('الأرقام'));

    const mixedExplain = detectWrittenMethodologyFlaw({
      answerText: 'يرتفع النشاط من 10 إلى 80 و.إ لأن الموقع الفعّال يتكامل مع الركيزة',
      consigneTextAr: 'حلّل المنحنى',
      taskTypeId: 'chk_analyse',
    });
    assert.equal(mixedExplain?.code, 'INTERPRETATION_INSIDE_ANALYSIS');

    const cleanAnalysis = detectWrittenMethodologyFlaw({
      answerText: 'يرتفع النشاط من 10 إلى 80 و.إ عند التركيز 5 مغ/ل ومنه نستنتج أن النشاط يتعلق بالتركيز.',
      consigneTextAr: 'حلّل المنحنى',
      taskTypeId: 'chk_analyse',
    });
    assert.equal(cleanAnalysis, null);
  });
});
