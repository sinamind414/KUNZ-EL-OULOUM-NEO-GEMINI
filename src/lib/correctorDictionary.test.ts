// src/lib/correctorDictionary.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectCorrectorFlags,
  normalizeBacText,
} from './correctorDictionary';

test('normalizeBacText handles Algerian orthographic variants and Darija connectors cleanly', () => {
  assert.ok(normalizeBacText('الڨابا يثبّط المشبك').includes('gaba'));
  assert.ok(normalizeBacText('تقلّص العظلة ويذخل الكلسيوم عبر قنواة').includes('العضله'));
  assert.ok(normalizeBacText('تقلّص العظلة ويذخل الكلسيوم عبر قنواة').includes('يدخل'));
  assert.ok(normalizeBacText('تقلّص العظلة ويذخل الكلسيوم عبر قنواة').includes('الكالسيوم'));
  assert.ok(normalizeBacText('تقلّص العظلة ويذخل الكلسيوم عبر قنواة').includes('قنوات'));
  assert.ok(normalizeBacText('الأسيتيلكولين و ACh').includes('الاستيل كولين'));
  assert.ok(normalizeBacText('مادة Qrt تمنع الانقسام').includes('الكيرستين'));
  assert.ok(normalizeBacText('باش يحبس الريفاميسين الأنزيم').includes('يوقف'));
});

test('detectCorrectorFlags catches PREUVE_FAIBLE on empty generic conclusions and passes rich ones', () => {
  const syns = ['التنفس', 'العضلي', 'التنفسية'];
  const weak = detectCorrectorFlags(
    'يمثل المنحنى تغيرات التنفس بدلالة الجهد. ومنه نستنتج أن هذا يدل على ذلك.',
    syns,
  );
  assert.ok(weak.some((f) => f.code === 'PREUVE_FAIBLE'));

  const strong = detectCorrectorFlags(
    'يمثل المنحنى تغيرات التنفس. ومنه نستنتج أن النشاط العضلي يرفع الوتيرة التنفسية.',
    syns,
  );
  assert.equal(strong.length, 0);
});

test('detectCorrectorFlags catches CONFLIT_REF (32 ATP vs 38 ATP) and FAUX_AMI_MICHAELIS', () => {
  const atpFlags = detectCorrectorFlags(
    'أكسدة جزيئة غلوكوز تعطي 32 ATP في التنفس الخلوي.',
    ['ATP', 'التنفس'],
  );
  assert.ok(atpFlags.some((f) => f.code === 'CONFLIT_REF'));

  const bellFlags = detectCorrectorFlags(
    'المنحنى ذو سرعة التفاعل بدلالة تركيز الركيزة يأخذ بنية جرسية الشكل بسبب التشبع.',
    ['الركيزة', 'التشبع'],
  );
  assert.ok(bellFlags.some((f) => f.code === 'FAUX_AMI_MICHAELIS'));
});
