// src/lib/silverMethodologyGuide.test.ts
// Unit tests for the Silver Series BAC SVT Methodology Book dataset & Capitaine Kunz integration.

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SILVER_ACTION_VERBS,
  SILVER_COMPLEX_BLUEPRINTS,
  SILVER_GOLDEN_EXAM_RULES,
  SILVER_METHODOLOGY_BOOK_META,
  SILVER_METHODOLOGY_PILLARS,
  SILVER_SOLVED_TOPICS_3AS,
  filterSilverVerbs,
  findSilverExerciseByQuery,
  findSilverVerbByQuery,
  getSilverMethodologyStats,
} from '../data/silverMethodologyGuideData';
import { resolveCurriculumExplanation } from './captainCurriculumResolver';

test('Silver Methodology stats match exact structure of the guide', () => {
  const stats = getSilverMethodologyStats();
  assert.equal(stats.totalVerbs, 26);
  assert.equal(stats.simpleVerbs, 21);
  assert.equal(stats.complexVerbs, 5);
  assert.equal(stats.totalPillars, 4);
  assert.equal(stats.totalBlueprints, 4);
  assert.equal(stats.totalSolvedTopics, 3);
  assert.equal(stats.totalSolvedExercises, 8);
  assert.equal(stats.totalGoldenRules, 6);
});

test('All 26 action verbs have unique IDs, sequential orders, templates, traps, and 3AS examples — with ZERO book/author names or page numbers', () => {
  const ids = new Set<string>();
  const forbiddenPattern = /كتفي|شريف زينة|السلسلة الفضية|عكاشة|طبعة 2023|147 صفحة|من الكتاب|(?:^|[\s(·—«"])ص\s*\d+/;

  const fullBlob = JSON.stringify({
    SILVER_METHODOLOGY_BOOK_META,
    SILVER_ACTION_VERBS,
    SILVER_METHODOLOGY_PILLARS,
    SILVER_COMPLEX_BLUEPRINTS,
    SILVER_SOLVED_TOPICS_3AS,
    SILVER_GOLDEN_EXAM_RULES,
  });
  assert.equal(
    forbiddenPattern.test(fullBlob),
    false,
    'Methodology dataset must be 100% anonymous with zero book/author names or page numbers',
  );

  SILVER_ACTION_VERBS.forEach((v, idx) => {
    assert.equal(v.order, idx + 1);
    assert.ok(!ids.has(v.id), `Duplicate verb ID: ${v.id}`);
    ids.add(v.id);
    assert.ok(v.verbAr.length > 0);
    assert.ok(v.verbFr.length > 0);
    assert.ok(v.templateStepsAr.length >= 3, `Verb ${v.id} should have >=3 template steps`);
    assert.ok(v.trapAr.length > 10);
    assert.ok(v.workedExampleAr.length > 15);
  });
});

test('filterSilverVerbs filters accurately by category and Arabic/French query', () => {
  assert.equal(filterSilverVerbs('all', '').length, 26);
  assert.equal(filterSilverVerbs('simple', '').length, 21);
  assert.equal(filterSilverVerbs('complex', '').length, 5);

  const commentMatches = filterSilverVerbs('all', 'علّق');
  assert.ok(commentMatches.some((v) => v.id === 'verb-18-commenter'));

  const hypMatches = filterSilverVerbs('complex', 'فرضية');
  assert.ok(hypMatches.length >= 2);
  assert.ok(hypMatches.every((v) => v.category === 'complex'));

  const emptyMatches = filterSilverVerbs('all', 'كلمة_غير_موجودة_اطلاقا');
  assert.equal(emptyMatches.length, 0);
});

test('All 4 pillars, 4 complex blueprints, 3 solved topics, and 6 golden rules are populated', () => {
  assert.equal(SILVER_METHODOLOGY_PILLARS.length, 4);
  assert.ok(SILVER_METHODOLOGY_PILLARS[0].comparisonRows?.length === 3);
  assert.ok(SILVER_METHODOLOGY_PILLARS[1].comparisonRows?.length === 3);
  assert.ok(SILVER_METHODOLOGY_PILLARS[3].comparisonRows?.length === 3);

  assert.equal(SILVER_COMPLEX_BLUEPRINTS.length, 4);
  for (const bp of SILVER_COMPLEX_BLUEPRINTS) {
    assert.ok(bp.parts.length >= 2);
  }

  assert.equal(SILVER_SOLVED_TOPICS_3AS.length, 3);
  for (const topic of SILVER_SOLVED_TOPICS_3AS) {
    assert.ok(topic.exercises.length >= 2);
    for (const ex of topic.exercises) {
      assert.ok(ex.tasksAr.length >= 2);
      assert.ok(ex.modelAnswerStepsAr.length >= 2);
      assert.ok(ex.methodoSecretAr.length > 15);
    }
  }

  assert.equal(SILVER_GOLDEN_EXAM_RULES.length, 6);
});

test('Capitaine Kunz resolves 100% unique answers for every silver-verb-*, silver-blueprint-*, and silver-topic-* origine', () => {
  const seenTexts = new Set<string>();

  for (const verb of SILVER_ACTION_VERBS) {
    const match = resolveCurriculumExplanation(`اشرح لي ${verb.verbAr}`, {
      origine: `silver-verb-${verb.id}`,
    });
    assert.ok(match, `Expected match for silver-verb-${verb.id}`);
    assert.equal(match.kind, 'silver_methodology');
    assert.equal(match.id, verb.id);
    assert.ok(match.action.text.includes(verb.verbAr));
    assert.ok(!seenTexts.has(match.action.text), `Duplicate response for ${verb.id}`);
    seenTexts.add(match.action.text);
  }

  for (const bp of SILVER_COMPLEX_BLUEPRINTS) {
    const match = resolveCurriculumExplanation(bp.titleAr, {
      origine: `silver-blueprint-${bp.id}`,
    });
    assert.ok(match, `Expected match for silver-blueprint-${bp.id}`);
    assert.equal(match.kind, 'silver_methodology');
    assert.equal(match.id, bp.id);
    assert.ok(!seenTexts.has(match.action.text));
    seenTexts.add(match.action.text);
  }

  for (const topic of SILVER_SOLVED_TOPICS_3AS) {
    for (const ex of topic.exercises) {
      const match = resolveCurriculumExplanation(ex.titleAr, {
        origine: `silver-topic-${ex.id}`,
      });
      assert.ok(match, `Expected match for silver-topic-${ex.id}`);
      assert.equal(match.kind, 'silver_methodology');
      assert.equal(match.id, ex.id);
      assert.ok(match.action.text.includes(ex.titleAr));
      assert.ok(!seenTexts.has(match.action.text));
      seenTexts.add(match.action.text);
    }
  }
});

test('Capitaine Kunz resolves free-text Silver Series verb & 3AS exercise queries accurately', () => {
  // Diagram comparison
  const diagramDiff = resolveCurriculumExplanation(
    'ما الفرق بين الرسم التخطيطي الوظيفي والتفسيري؟',
  );
  assert.ok(diagramDiff);
  assert.equal(diagramDiff.kind, 'silver_methodology');
  assert.ok(diagramDiff.action.text.includes('أسهم مرقّمة'));
  assert.ok(diagramDiff.action.text.includes('أسهم غير مرقّمة'));

  // Verb "علّق"
  const commentVerb = findSilverVerbByQuery('خطوات الفعل الأدائي علّق في البكالوريا');
  assert.equal(commentVerb?.id, 'verb-18-commenter');

  // Difference between أثبت and برهن
  const proofVerb = resolveCurriculumExplanation('ما الفرق بين أثبت وبرهن في البكالوريا؟');
  assert.ok(proofVerb);
  assert.equal(proofVerb.id, 'verb-26-demontrer');
  assert.ok(proofVerb.action.text.includes('مؤكَّدة'));

  // Comparative analysis
  const compAnalysis = resolveCurriculumExplanation('ما هي خطوات التحليل المقارن؟');
  assert.ok(compAnalysis);
  assert.equal(compAnalysis.id, 'verb-13-comparer');

  // Solved exercises
  assert.equal(findSilverExerciseByQuery('اشرح لي تمرين الكلوروكين وكورونا')?.exercise.id, 'topic07-ex2');
  assert.equal(findSilverExerciseByQuery('حل تمرين الأسيتابولاريا')?.exercise.id, 'topic06-ex3');
  assert.equal(findSilverExerciseByQuery('تمرين DSCR1 ثلاثية الصبغي 21')?.exercise.id, 'topic05-ex2');
  assert.equal(findSilverExerciseByQuery('تمرين التاج الدرني Agrobacterium')?.exercise.id, 'topic07-ex3');

  const chloroRes = resolveCurriculumExplanation('اشرح لي تمرين الكلوروكين TMPRSS2');
  assert.ok(chloroRes);
  assert.equal(chloroRes.id, 'topic07-ex2');
  assert.ok(chloroRes.action.text.includes('TMPRSS2'));
});
