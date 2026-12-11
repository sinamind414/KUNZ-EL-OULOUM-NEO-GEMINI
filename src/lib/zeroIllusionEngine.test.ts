import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CHAMELEON_SITUATIONS,
  MIN_PRODUCTION_WORDS,
  SCIENTIFIC_TEXT_PROMPTS,
  VERB_DUEL_CHALLENGES,
  YOUTUBE_BRIDGE_CHECKS,
  computePalierSummary,
  countMeaningfulWords,
  createInitialZeroIllusionProgress,
  evaluateProductionRedPen,
  gradeScientificTextWithPenalties,
} from './zeroIllusionEngine';

test('15-word Anti-Auto-Illusion production lock blocks short drafts and unlocks at >= 15 words', () => {
  const shortDraft = 'يرتبط غاز السارين بالإنزيم ويمنع التفكيك';
  const locked = evaluateProductionRedPen(shortDraft, ['AChE', 'تشنّج'], 5, 5);
  assert.equal(locked.unlocked, false);
  assert.ok(locked.remainingWords > 0);

  const fullDraft =
    'يمثّل المنحنى تغيّرات كمية الأستيل كولين في الشق المشبكي حيث نلاحظ استمرار بقاء الأستيل كولين في وجود غاز السارين مما يفسّر ارتباطه بالموقع الفعّال لإنزيم AChE وتثبيطه فتبقى قنوات الصوديوم مفتوحة ويحدث تشنّج عضلي مستمر';
  assert.ok(countMeaningfulWords(fullDraft) >= MIN_PRODUCTION_WORDS);
  const unlocked = evaluateProductionRedPen(fullDraft, ['AChE', 'تشنّج'], 8, 9);
  assert.equal(unlocked.unlocked, true);
  assert.equal(unlocked.remainingWords, 0);
  assert.ok(unlocked.foundKeywords.includes('AChE'));
  assert.ok(unlocked.estimatedOnFive >= 4);
  assert.ok(unlocked.estimatedOnSeven >= 5.5);
});

test('Scientific Text live penalty grader deducts -0.5 pt when question mark is missing and awards 5/5 for complete ONEC text', () => {
  const prompt = SCIENTIFIC_TEXT_PROMPTS[0];
  const bad = gradeScientificTextWithPenalties(
    {
      intro: 'تعبير مورثي',
      problem: 'كيف يتركب البروتين في الخلية', // missing ؟
      body: 'تحدث عملية الاستنساخ',
      conclusion: '',
    },
    prompt,
  );
  assert.ok(bad.penalties.some((p) => p.id === 'pen_problem' && p.deduction === 0.5));
  assert.ok(bad.score5 < 3);

  const perfect = gradeScientificTextWithPenalties(
    {
      intro: 'تُشرف المعلومة الوراثية المحمولة على جزيئة الـ ADN في النواة على تركيب بروتينات نوعية ضرورية لوظائف الخلية.',
      problem: 'فكيف يتم تحويل المعلومة الوراثية من النواة إلى سلسلة ببتيدية في الهيولى؟',
      body: 'أولاً تحدث مرحلة الاستنساخ في النواة بتدخل إنزيم ARN بوليميراز الذي ينسخ السلسلة المستنسخة لتركيب خيط ARNm. ثم ينتقل الـ ARNm عبر الثقوب النووية إلى الهيولى أين تحدث مرحلة الترجمة على مستوى الريبوزوم بربط الأحماض الأمينية وفق ترتيب الرامزات لتشكيل سلسلة ببتيدية.',
      conclusion: 'ومنه فإن تركيب البروتين النوعي يتم عبر مرحلتين متكاملتين هما الاستنساخ النووي والترجمة الهيولية.',
    },
    prompt,
  );
  assert.equal(perfect.score5, 5);
  assert.equal(perfect.penalties.length, 0);
  assert.equal(perfect.isPerfectStructure, true);
});

test('Verb duels, Chameleon situations, and YouTube bridge banks are complete and valid', () => {
  assert.equal(VERB_DUEL_CHALLENGES.length, 4);
  assert.equal(CHAMELEON_SITUATIONS.length, 3);
  assert.ok(YOUTUBE_BRIDGE_CHECKS.some((c) => c.isFreePreview && c.unitTitleAr.includes('المناعة')));
  assert.ok(YOUTUBE_BRIDGE_CHECKS.some((c) => c.isFreePreview && c.unitTitleAr.includes('الطاقة')));
  for (const ch of CHAMELEON_SITUATIONS) {
    assert.equal(ch.options.filter((o) => o.isCorrect).length, 1);
  }
});

test('4-palier progression tracks honest 0% start and incremental unlocks', () => {
  const init = createInitialZeroIllusionProgress();
  assert.equal(computePalierSummary(init).pct, 0);
  const mid = computePalierSummary({
    ...init,
    palier0DiagnosticDone: true,
    verbDuelsPassedIds: ['duel_1', 'duel_2'],
  });
  assert.equal(mid.completedCount, 2);
  assert.equal(mid.pct, 50);
});
