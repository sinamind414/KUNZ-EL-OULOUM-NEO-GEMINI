// src/data/methodologyEngine.test.ts
// VAGUE 2b (SCIENCE) — tests unitaires dédiés au détecteur de mouvement (البوابة 3).
//
// Objectifs couverts :
//  · la suppression du tashkeel AVANT l'évaluation des regex (verbs fully vocalisés) ;
//  · la non-confusion entre le verbe « بَيِّنْ » (shadda obligatoire) et la
//    préposition « بين » (jamais de shadda) ;
//  · l'absence de faux positif « film » sur les consignes de comparaison
//    (« قارن بين الشكلين », « الفرق بين … ») qui doivent rester en 'photo'.

import test from 'node:test';
import assert from 'node:assert/strict';
import { detectMovement } from './methodologyEngine';

test('detectMovement — verbes de lecture (film) reconnus AVEC ou SANS tashkeel', () => {
  // « فَسِّرْ » / « فسر »
  assert.equal(detectMovement('فسّر سبب انتقال العدس'), 'film');
  assert.equal(detectMovement('فسر سبب انتقال العدس'), 'film');
  // « عَلِّلْ » / « علل »
  assert.equal(detectMovement('علّل ارتفاع الكثافة'), 'film');
  assert.equal(detectMovement('علل ارتفاع الكثافة'), 'film');
  // « وَضَّحْ » / « وضّح »
  assert.equal(detectMovement('وضّح العلاقة بين الأيونين'), 'film');
  assert.equal(detectMovement('وضح العلاقة بين الأيونين'), 'film');
  // « بَيِّنْ » / « بيّن » — verbe à consonne géminée (شدة) ⇒ 'film'
  assert.equal(detectMovement('بيّن العلاقة بين المورثة والصفات'), 'film');
  assert.equal(detectMovement('بيّن دور الأنزيم في التحلل'), 'film');
  // « استَنْتِجْ » / « استنتج »
  assert.equal(detectMovement('استنتج النتيجة من الوثيقة'), 'film');
  assert.equal(detectMovement('استنتج النتيجة من الوثيقة'), 'film');
});

test('detectMovement — verbes de construction (smith) reconnus AVEC ou SANS tashkeel', () => {
  // « بَرِّرْ » / « برر »
  assert.equal(detectMovement('برّر اختيارك للنموذج'), 'smith');
  assert.equal(detectMovement('برر اختيارك للنموذج'), 'smith');
  // « اقْتَرِحْ فَرَضِيَّةً » / « اقترح فرضية »
  assert.equal(detectMovement('اقترح فرضية تفسير النتيجة'), 'smith');
  assert.equal(detectMovement('اقترح فرضية تفسير النتيجة'), 'smith');
});

test('detectMovement — la preposition de comparaison NE declenche PAS le mouvement film', () => {
  // La préposition arabe « بين » (bayn, « entre ») ne doit pas être captée
  // comme le verbe « بيّن » (bayyana, « montrer ») une fois le tashkeel retiré.
  // « قارن بين … » → comparaison ⇒ 'photo' (cf. VERB_V2_META.verb_compare_v1)
  assert.equal(detectMovement('قارن بين الشكلين'), 'photo');
  assert.equal(detectMovement('قارن بين المنحنيين'), 'photo');
  // « الفرق بين … » → comparaison ⇒ 'photo'
  assert.equal(detectMovement('الفرق بين التنفس والتخمر'), 'photo');
  assert.equal(detectMovement('الفرق بين المرحلتين'), 'photo');
  // Aucun mot-clé de construction ni de lecture ⇒ repli 'photo'
  assert.equal(detectMovement('اكتب الجواب في دفتر'), 'photo');
  assert.equal(detectMovement(''), 'photo');
  assert.equal(detectMovement('   '), 'photo');
});

test('detectMovement — le verbe d analyse du graphique reste un mouvement photo (verb_analyse_v1)', () => {
  // « حلّل المنحنى » → cf. VERB_V2_META.verb_analyse_v1 ⇒ 'photo'
  assert.equal(detectMovement('حلّل المنحنى'), 'photo');
  assert.equal(detectMovement('حلل المنحني'), 'photo');
});

test('detectMovement — un verbe de lecture prime sur le contexte de comparaison', () => {
  // « بيّن الفرق بين … » : le verbe « بيّن » (shadda) ⇒ 'film'
  assert.equal(detectMovement('بيّن الفرق بين الشكلين'), 'film');
  // « فسّر الفرق بين … » : le verbe « فسّر » ⇒ 'film'
  assert.equal(detectMovement('فسّر الفرق بين الشكلين'), 'film');
  // « برّر الفرق بين … » : le verbe « برّر » ⇒ 'smith'
  assert.equal(detectMovement('برّر الفرق بين الشكلين'), 'smith');
});
