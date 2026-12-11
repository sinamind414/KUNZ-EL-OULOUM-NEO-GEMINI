import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildHonestWeakMatchFallbackText,
  matchCaptainCoachingIntent,
} from './captainCoachingIntents';

test('intercepts real Algerian Gen-Z 7/20 + Chaouche/Ketfi question with YouTube trap coaching', () => {
  const res = matchCaptainCoachingIntent('علاش نجيب 7 في العلوم رغم أنني نتبع شاوش وكتفي؟');
  assert.ok(res, 'Should match low_grade_youtube_trap');
  assert.equal(res.intentId, 'low_grade_youtube_trap');
  assert.ok(res.confidence >= 90);
  assert.ok(res.text.includes('ONEC'));
  assert.ok(!res.text.includes('الأنديزيت'));
});

test('intercepts analysis vs explanation confusion', () => {
  const res = matchCaptainCoachingIntent('نخلط بين التحليل والتفسير كيفاش نفرق؟');
  assert.ok(res);
  assert.equal(res.intentId, 'analysis_vs_explanation');
  assert.ok(res.text.includes('حلّل'));
  assert.ok(res.text.includes('فسّر'));
});

test('intercepts Darija greeting cleanly', () => {
  const res = matchCaptainCoachingIntent('مرحبا خويا واش راك اليوم');
  assert.ok(res);
  assert.equal(res.intentId, 'friendly_greeting');
});

test('does NOT intercept real curriculum science questions (leaves them for lesson/card engine)', () => {
  assert.equal(matchCaptainCoachingIntent('ما هو الفرق بين صخر الأنديزيت والغرانودوريت؟'), null);
  assert.equal(matchCaptainCoachingIntent('اشرح لي آلية الاستنساخ عند حقيقيات النوى'), null);
  assert.equal(matchCaptainCoachingIntent('ما هو دور إنزيم ARN بوليميراز؟'), null);
});

test('honest weak-match fallback never dumps random curriculum facts', () => {
  const msg = buildHonestWeakMatchFallbackText('سؤال عشوائي غير واضح');
  assert.ok(msg.includes('لم أجد درساً مطابقاً'));
  assert.ok(!msg.includes('الأنديزيت'));
});
