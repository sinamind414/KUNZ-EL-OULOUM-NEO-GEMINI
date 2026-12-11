import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveCurriculumExplanation } from './captainCurriculumResolver';
import {
  CAHIER_FLASHCARDS,
  CAHIER_METHODOLOGIE,
  CAHIER_QCM,
  CAHIER_RAPPEL_PROMPTS,
} from './cahierCorpus';
import { BUG_HUNTERS } from './curriculumEngine';
import { CHECKLISTS } from './methodoEngine';
import { BAC_PREDICTIONS_2013_2026 } from '../data/bacPredictions2013_2026';
import { SILVER_BAC_CASES } from '../data/silverSeriesEnrichment';
import {
  UNIT_EXERCISE_IDEAS_BANK,
  UNIT_SOLVED_MINI_EXERCISES,
} from '../data/booksTreasureEnrichment';
import {
  EX1_POINT_SAVING_CRAFTS,
  EXPERIMENTAL_TECHNIQUES,
} from '../data/methodoMasteryVault';
import { MORAFIK_MOCK_SUBJECTS } from '../data/morafikBacSubjects';
import {
  SILVER_ACTION_VERBS,
  SILVER_COMPLEX_BLUEPRINTS,
  SILVER_SOLVED_TOPICS_3AS,
} from '../data/silverMethodologyGuideData';
import { TEXTBOOK_EXPERIMENTS } from '../data/visualAideTextbookMap';
import { ALL_TEXTBOOK_EXERCISES, OFFICIAL_TEXTBOOK_UNITS } from '../data/officialTextbookData';
import { GOLD_SUMMARY_CATALOG } from './goldSummariesBridge';

test('QCM 504 (ARN polymerase transcription direction) resolves strictly to QCM 504 and never off-topic', () => {
  const q504 = CAHIER_QCM.find((q) => q.id === 504);
  assert.ok(q504, 'QCM 504 should exist');

  const res = resolveCurriculumExplanation(
    `في الوحدة ${q504.unitId} (${q504.notion})، اشرح لي لماذا الإجابة الصحيحة على «${q504.question}» هي: ${q504.options[q504.correctIndex]}`,
    { origine: `cahier-qcm-${q504.id}` },
  );

  assert.ok(res, 'QCM 504 should resolve deterministically');
  assert.equal(res.id, 'cahier-qcm-504');
  assert.ok(res.action.text.includes('ARN بوليميراز'), 'Explanation must address ARN polymerase');
  assert.ok(res.action.text.includes("3'"), 'Explanation must include correct 3->5 direction');
  assert.ok(!res.action.text.includes('أثبت / برهن'), 'Must never leak unrelated action verb');
});

test('ALL 24 contextual BoutonMorchid origine families resolve deterministically with confidence >= 95', () => {
  const cases: Array<{ label: string; origine: string; query: string; expectedSubstring?: string }> = [
    // Core 7
    { label: 'silver-verb', origine: `silver-verb-${SILVER_ACTION_VERBS[0].id}`, query: 'اشرح الفعل' },
    { label: 'silver-blueprint', origine: `silver-blueprint-${SILVER_COMPLEX_BLUEPRINTS[0].id}`, query: 'اشرح الهيكلة' },
    { label: 'silver-topic', origine: `silver-topic-${SILVER_SOLVED_TOPICS_3AS[0].exercises[0].id}`, query: 'اشرح التمرين' },
    { label: 'exp', origine: `exp-${TEXTBOOK_EXPERIMENTS[0].id}`, query: 'اشرح التجربة' },
    { label: 'textbook-act', origine: `textbook-act-${OFFICIAL_TEXTBOOK_UNITS[0].activities[0].id}`, query: 'اشرح النشاط' },
    { label: 'textbook-ex', origine: `textbook-ex-${ALL_TEXTBOOK_EXERCISES[0].id}`, query: 'اشرح التمرين المدرسي' },
    { label: 'gold-summary', origine: `gold-summary-${GOLD_SUMMARY_CATALOG[0].lessonId}`, query: 'اشرح الملخص الذهبي' },
    // Extended 17
    { label: 'cahier-qcm', origine: `cahier-qcm-${CAHIER_QCM[0].id}`, query: 'اشرح سؤال QCM', expectedSubstring: CAHIER_QCM[0].notion },
    { label: 'cahier-fc', origine: `cahier-fc-${CAHIER_FLASHCARDS[0].id}`, query: 'اشرح البطاقة', expectedSubstring: CAHIER_FLASHCARDS[0].question },
    { label: 'taalam-bug', origine: `taalam-bug-${BUG_HUNTERS[0].id}`, query: 'اشرح الفخ العلمي', expectedSubstring: BUG_HUNTERS[0].wrong_statement_ar },
    {
      label: 'recall',
      origine: `recall-${CAHIER_RAPPEL_PROMPTS[0].conceptId}-${CAHIER_RAPPEL_PROMPTS[0].stage}`,
      query: 'إجابة نموذجية',
      expectedSubstring: CAHIER_RAPPEL_PROMPTS[0].questionAr,
    },
    { label: 'compass', origine: `compass-${CHECKLISTS[0].id}`, query: 'اشرح البوصلة', expectedSubstring: CHECKLISTS[0].title_ar },
    { label: 'bac-pred', origine: `bac-pred-${BAC_PREDICTIONS_2013_2026[0].id}`, query: 'اشرح التوقع', expectedSubstring: BAC_PREDICTIONS_2013_2026[0].titleAr },
    { label: 'silver-case', origine: `silver-case-${SILVER_BAC_CASES[0].id}`, query: 'اشرح الحالة', expectedSubstring: SILVER_BAC_CASES[0].titleAr },
    { label: 'treasure-idea', origine: `treasure-idea-${UNIT_EXERCISE_IDEAS_BANK[0].id}`, query: 'اشرح الفكرة', expectedSubstring: UNIT_EXERCISE_IDEAS_BANK[0].titleAr },
    { label: 'treasure-solved', origine: `treasure-solved-${UNIT_SOLVED_MINI_EXERCISES[0].id}`, query: 'ناقش الحل', expectedSubstring: UNIT_SOLVED_MINI_EXERCISES[0].titleAr },
    { label: 'methodo-ex', origine: `methodo-ex-${CAHIER_METHODOLOGIE[0].index}`, query: 'مثال باك تطبيقي', expectedSubstring: CAHIER_METHODOLOGIE[0].question },
    {
      label: 'morafik',
      origine: `morafik-${MORAFIK_MOCK_SUBJECTS[0].id}-e${MORAFIK_MOCK_SUBJECTS[0].exercises[0].exerciseNumber}`,
      query: 'ناقش التمرين',
      expectedSubstring: MORAFIK_MOCK_SUBJECTS[0].exercises[0].titleAr,
    },
    { label: 'vault-ex1', origine: `vault-ex1-${EX1_POINT_SAVING_CRAFTS[0].id}`, query: 'اشرح المهارة', expectedSubstring: EX1_POINT_SAVING_CRAFTS[0].titleAr },
    { label: 'vault-tech', origine: `vault-tech-${EXPERIMENTAL_TECHNIQUES[0].id}`, query: 'اشرح التقنية', expectedSubstring: EXPERIMENTAL_TECHNIQUES[0].nameAr },
    { label: 'takadoumi-plan', origine: 'takadoumi-plan', query: 'كيف أرفع مستواي في المناعة؟' },
    { label: 'manhadjiya-lab', origine: 'manhadjiya-lab', query: 'حصلت على 12/20 كيف أرفع علامتي؟' },
    { label: 'manhadjiya-understand', origine: 'manhadjiya-understand', query: 'كيف أطبق منهجية التحليل على هذه التعليمة؟' },
    { label: 'manhadjiya-evaluate', origine: 'manhadjiya-evaluate', query: 'حصلت على 6/10 كيف أحسّن صياغتي؟' },
    { label: 'methodo-gap-analysis', origine: 'methodo-gap-analysis', query: 'تكررت أخطائي في وحدة تركيب البروتين' },
  ];

  for (const tc of cases) {
    const match = resolveCurriculumExplanation(tc.query, { origine: tc.origine });
    assert.ok(match, `Expected deterministic match for ${tc.label} (${tc.origine})`);
    assert.ok(
      (match.action.confidence ?? 0) >= 95,
      `Confidence for ${tc.label} should be >= 95`,
    );
    if (tc.expectedSubstring) {
      assert.ok(
        match.action.text.includes(tc.expectedSubstring),
        `Answer for ${tc.label} should include "${tc.expectedSubstring}"`,
      );
    }
  }
});

test('computeSmartPreviewBlockCount never stops after only 2 title/metadata lines', async () => {
  const { computeSmartPreviewBlockCount, parseChatMarkdownBlocks } = await import(
    '../utils/chatMarkdown'
  );
  const verbMatch = resolveCurriculumExplanation('ما الفرق بين أثبت وبرهن؟', {
    origine: 'silver-verb-verb-26-demontrer',
  });
  assert.ok(verbMatch);
  const blocks = parseChatMarkdownBlocks(verbMatch.action.text);
  const previewCount = computeSmartPreviewBlockCount(blocks);
  assert.ok(
    previewCount >= 3,
    `Preview should include substantive explanation beyond 2 header lines, got ${previewCount}`,
  );
});

