// src/lib/deterministicChatbot.test.ts
// Deterministic verification of the CAPITAINE_KUNZ_EXPORT chatbot engine (0 AI API, 0 network).

import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import { processStudentInput } from '../smartTutorEngine';
import { getDefaultSession } from '../utils/sessionManager';
import { LESSON_INDEX } from '../data/lessonIndex';
import { TUTOR_KNOWLEDGE } from '../tutorKnowledge';
import { definirLessonIndex } from '../data/lessonIndexRuntime';
import { definirTutorKnowledge } from '../data/tutorKnowledgeRuntime';
import { termesDansTexte } from '../data/glossaireFrAr';
import { deposerChercheurTermes } from '../data/glossaireRuntime';
import { chercherMot } from '../data/glossaireCapitaine';

describe('Deterministic Capitaine Kunz El Ouloum Chatbot (0 AI API)', () => {
  before(() => {
    definirLessonIndex(LESSON_INDEX);
    definirTutorKnowledge(TUTOR_KNOWLEDGE);
    deposerChercheurTermes(termesDansTexte);
  });

  it('loads all 547 lesson chunks and 428 opuscule chunks deterministically', () => {
    assert.ok(LESSON_INDEX.length >= 500, `Expected >= 500 lesson chunks, got ${LESSON_INDEX.length}`);
    assert.ok(TUTOR_KNOWLEDGE.length >= 400, `Expected >= 400 knowledge chunks, got ${TUTOR_KNOWLEDGE.length}`);
  });

  it('answers core 3AS SVT course questions deterministically in Arabic', () => {
    const queries = [
      'ما هو الاستنساخ؟',
      'اشرح لي البنية الثالثية للبروتين والروابط',
      'ما دور اللمفاويات LT4 والأنترلوكين IL2؟',
      'كيف يعمل المشبك الكيميائي التنبيهي؟',
    ];

    for (const q of queries) {
      const res1 = processStudentInput(getDefaultSession(), q);
      const res2 = processStudentInput(getDefaultSession(), q);
      assert.ok(res1.action.text.trim().length > 30, `Empty/short reply for: ${q}`);
      assert.equal(res1.action.text, res2.action.text, `Non-deterministic reply for: ${q}`);
    }
  });

  it('resolves bilingual FR/AR glossary terms via GlossaireCapitaine', () => {
    const frMatch = chercherMot('code génétique');
    assert.notEqual(frMatch.statut, 'inconnu', 'Expected glossary match for code génétique');
    assert.equal(frMatch.termeAr, 'الشفرة الوراثية');
    assert.ok(frMatch.contenuAr.trim().length > 5, 'Expected Arabic content for code génétique');

    const siteActif = chercherMot('site actif');
    assert.notEqual(siteActif.statut, 'inconnu', 'Expected glossary match for site actif');
    assert.equal(siteActif.termeAr, 'الموقع الفعال');

    const arMatch = chercherMot('المستضد');
    assert.notEqual(arMatch.statut, 'inconnu', 'Expected match for المستضد');
    assert.ok(arMatch.contenuAr.trim().length > 5, 'Expected Arabic content for المستضد');

    const extracted = termesDansTexte("C'est quoi le code génétique ?");
    assert.equal(extracted.length, 1);
    assert.equal(extracted[0].ar, 'الشفرة الوراثية');
  });

  it('understands Darija student anxiety and responds in Fus-ha Arabic', () => {
    const res = processStudentInput(getDefaultSession(), 'راني خايف من الباك');
    assert.ok(res.action.text.trim().length > 20, 'Expected supportive Fus-ha response');
    assert.equal(res.action.text.includes('راني'), false, 'Response must stay in Fus-ha, never mirror Darija');
  });

  it('handles out-of-scope queries honestly without inventing answers', () => {
    const res = processStudentInput(getDefaultSession(), 'من فاز بكأس العالم لكرة القدم؟');
    assert.ok(res.action.text.trim().length > 10);
    assert.ok((res.action.confidence ?? 0) < 0.85, `Unexpected high confidence ${res.action.confidence}`);
  });
});
