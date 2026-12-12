// src/lib/methodoEngine.mastery.test.ts
// VAGUE 4 (v4-1) — ZÉRO GAIN DE MAÎTRISE À `accuracy = 0`.
//
// Invariant produit :
//   · l'ASSIDUITÉ (jour validé, série, XP d'effort) est TOUJOURS récompensée ;
//   · la MAÎTRISE DÉMONTRÉE (score de compétence / radar) ne monte JAMAIS
//     quand l'élève n'a obtenu aucune bonne réponse (`accuracy === 0`).
//
// L'implémentation vit dans `computeMasteryGain()` (src/lib/methodoEngine.ts),
// appelé par `recordDayCompletion()` ET `recordTargetedRadarBoost()`.

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  computeMasteryGain,
  createInitialUserState,
  hasRecordedSession,
  recordDayCompletion,
  recordTargetedRadarBoost,
} from './methodoEngine.ts';

const ALL_CHECKLISTS = [
  'chk_analyse',
  'chk_interpret',
  'chk_compare',
  'chk_hypothesis',
  'chk_complex_validate',
  'chk_scientific_text',
  'chk_schema',
] as const;

test('v4-1 — accuracy = 0 : la maîtrise ne monte PAS (delta strictement 0 sur TOUS les checklists)', () => {
  const initial = createInitialUserState('2026-03-01');

  const after = recordDayCompletion(initial, 1, 0, '2026-03-01');

  for (const id of ALL_CHECKLISTS) {
    const delta = after.radar_scores[id] - initial.radar_scores[id];
    assert.ok(
      delta <= 0,
      `${id} : la maîtrise ne doit jamais augmenter à accuracy = 0 (delta=${delta})`,
    );
    assert.equal(delta, 0, `${id} : gain de maîtrise attendu = 0 strict`);
  }
});

test('v4-1 — accuracy = 0 : le drill ciblé ne crédite AUCUNE maîtrise non plus', () => {
  const initial = createInitialUserState('2026-03-01');

  const after = recordTargetedRadarBoost(
    initial,
    'chk_complex_validate',
    0,
    '2026-03-01',
  );

  const delta =
    after.radar_scores.chk_complex_validate - initial.radar_scores.chk_complex_validate;
  assert.ok(delta <= 0, `maîtrise ciblée ne doit pas monter (delta=${delta})`);
  assert.equal(delta, 0, 'gain de maîtrise ciblée attendu = 0 strict');
});

test('v4-1 — accuracy = 0 sur un jour CHECKPOINT : le bonus de jalon ne crée AUCUN plancher artificiel', () => {
  const initial = createInitialUserState('2026-03-01');

  // Le jour 7 est un jalon hebdomadaire (chk_hypothesis, bonus radar > 0).
  const after = recordDayCompletion(initial, 7, 0, '2026-03-07');

  const delta =
    after.radar_scores.chk_hypothesis - initial.radar_scores.chk_hypothesis;
  assert.equal(delta, 0, 'le bonus de checkpoint ne doit pas créditer de maîtrise sans réussite');
});

test('v4-1 — accuracy = 0 : l\'ASSIDUITÉ reste récompensée (jour validé, série, XP d\'effort)', () => {
  const initial = createInitialUserState('2026-03-01');
  assert.equal(initial.total_active_days, 0);
  assert.equal(initial.streak_days, 0);

  const after = recordDayCompletion(initial, 1, 0, '2026-03-01');

  // L'effort est conservé : le jour est validé et la série démarre.
  assert.deepEqual(after.completed_days, [1], 'le jour doit rester validé (assiduité)');
  assert.equal(after.total_active_days, 1);
  assert.equal(after.streak_days, 1);
  assert.equal(after.last_active_date, '2026-03-01');
  // ... mais la maîtrise, elle, n'a pas bougé.
  assert.equal(after.radar_scores.chk_analyse, initial.radar_scores.chk_analyse);
});

test('v4-1 — accuracy >= 0.7 : la progression normale est intégralement conservée', () => {
  const initial = createInitialUserState('2026-03-01');
  const before = initial.radar_scores.chk_analyse;

  const after = recordDayCompletion(initial, 1, 0.7, '2026-03-01');
  const delta = after.radar_scores.chk_analyse - before;

  assert.ok(delta > 0, `la maîtrise doit progresser à accuracy = 0.7 (delta=${delta})`);
  // Formule d'origine : Math.round(14 + 0.7 * 20) = Math.round(28) = 28.
  assert.equal(delta, 28, 'la progression normale doit rester inchangée');
});

test('v4-1 — accuracy = 1.0 : la progression normale reste entière (gain max)', () => {
  const initial = createInitialUserState('2026-03-01');
  const before = initial.radar_scores.chk_analyse;

  const after = recordDayCompletion(initial, 1, 1.0, '2026-03-01');
  const delta = after.radar_scores.chk_analyse - before;

  assert.ok(delta > 0);
  assert.equal(delta, Math.round(14 + 1.0 * 20));
});

test('v4-1 — drill ciblé à accuracy >= 0.7 : progression normale conservée', () => {
  const initial = createInitialUserState('2026-03-01');
  const before = initial.radar_scores.chk_schema;

  const after = recordTargetedRadarBoost(initial, 'chk_schema', 0.7, '2026-03-01');
  const delta = after.radar_scores.chk_schema - before;

  assert.ok(delta > 0, `la maîtrise ciblée doit progresser (delta=${delta})`);
  assert.equal(delta, Math.round(12 + 0.7 * 18));
});

test('v4-1 — la progression est MONOTONE : plus le score est élevé, plus le gain est grand', () => {
  const initial = createInitialUserState('2026-03-01');
  const gains = [0, 0.1, 0.3, 0.5, 0.7, 0.9, 1].map((accuracy) => {
    const after = recordDayCompletion(initial, 1, accuracy, '2026-03-01');
    return after.radar_scores.chk_analyse - initial.radar_scores.chk_analyse;
  });

  assert.equal(gains[0], 0, 'accuracy = 0 => gain nul');
  for (let i = 1; i < gains.length; i += 1) {
    assert.ok(
      gains[i] >= gains[i - 1],
      `le gain doit être non décroissant (${gains[i - 1]} -> ${gains[i]})`,
    );
  }
  assert.ok(gains[gains.length - 1] > 0);
});

test('v4-1 — computeMasteryGain : garde-fou central (accuracy <= 0 => gain 0)', () => {
  assert.equal(computeMasteryGain(0, 34), 0);
  assert.equal(computeMasteryGain(-0.5, 34), 0, 'un accuracy négatif ne crédite rien');
  assert.equal(computeMasteryGain(0.0001, 14), 14, 'le moindre score réel reste crédité');
  assert.equal(computeMasteryGain(1, 34), 34);
  // La borne haute reste plafonnée par l'appelant (Math.min(100, ...)).
  assert.equal(computeMasteryGain(0.5, 24), 24);
});

test('v4-2 — hasRecordedSession : état vierge Jour 1 vs profil ayant déjà travaillé', () => {
  const initial = createInitialUserState('2026-03-01');

  // Aucun jour validé, aucune session, seulement l'entrée « baseline ».
  assert.equal(initial.completed_days.length, 0);
  assert.equal(initial.total_active_days, 0);
  assert.equal(initial.last_active_date, null);
  assert.equal(hasRecordedSession(initial), false, 'un élève neuf ne doit pas être considéré comme actif');

  const after = recordDayCompletion(initial, 1, 0.5, '2026-03-01');
  assert.equal(hasRecordedSession(after), true, 'après un exercice, l\'élève est actif');
});

test('v4-2 — hasRecordedSession : un drill ciblé compte aussi comme une session réelle', () => {
  const initial = createInitialUserState('2026-03-01');
  const after = recordTargetedRadarBoost(initial, 'chk_schema', 0.5, '2026-03-01');
  assert.equal(hasRecordedSession(after), true);
});
