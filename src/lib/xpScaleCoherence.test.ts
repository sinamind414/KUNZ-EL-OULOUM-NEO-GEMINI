// src/lib/xpScaleCoherence.test.ts
// VAGUE 4 (v4-2 · UX-02) — ÉCHELLE XP UNIQUE.
//
// `STUDENT_LEVEL_TIERS` (src/lib/studentLevel.ts) est l'UNIQUE source de vérité
// des paliers XP. `BAC_RANKS` (src/lib/gamificationEngine.ts) doit en être
// STRICTEMENT dérivé : mêmes seuils, mêmes mentions, mêmes couleurs, même
// nombre de paliers — pour qu'un élève voie exactement le même rang/blason
// partout dans l'application.

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  STUDENT_LEVEL_TIERS,
  getStudentLevelInfo,
} from './studentLevel.ts';
import { BAC_RANKS, getRankForXp } from './gamificationEngine.ts';

test('UX-02 — BAC_RANKS et STUDENT_LEVEL_TIERS ont exactement le même nombre de paliers', () => {
  assert.equal(BAC_RANKS.length, STUDENT_LEVEL_TIERS.length);
  assert.equal(BAC_RANKS.length, 5);
});

test('UX-02 — les seuils XP sont IDENTIQUES entre les deux échelles', () => {
  assert.deepEqual(
    BAC_RANKS.map((r) => r.minXp),
    STUDENT_LEVEL_TIERS.map((t) => t.minXp),
  );
  // Le seuil attendu, écrit en dur, pour détecter toute dérive future.
  assert.deepEqual(
    STUDENT_LEVEL_TIERS.map((t) => t.minXp),
    [0, 200, 600, 1200, 2200],
  );
});

test('UX-02 — le seuil « nextXp » de chaque rang est le seuil du rang suivant', () => {
  BAC_RANKS.forEach((rank, index) => {
    const next = STUDENT_LEVEL_TIERS[index + 1];
    assert.equal(
      rank.nextXp,
      next ? next.minXp : null,
      `rang ${rank.id} : nextXp incohérent`,
    );
  });
  assert.equal(BAC_RANKS[BAC_RANKS.length - 1].nextXp, null);
});

test('UX-02 — les mentions (رتب) sont identiques entre les deux échelles', () => {
  assert.deepEqual(
    BAC_RANKS.map((r) => r.titleAr),
    STUDENT_LEVEL_TIERS.map((t) => t.labelAr),
  );
  assert.deepEqual(
    STUDENT_LEVEL_TIERS.map((t) => t.labelAr),
    ['مبتدئ', 'مقبول', 'جيّد', 'جيّد جداً', 'ممتاز'],
  );
});

test('UX-02 — les couleurs de blason sont identiques entre les deux échelles', () => {
  BAC_RANKS.forEach((rank, index) => {
    assert.equal(rank.accentHex, STUDENT_LEVEL_TIERS[index].color);
  });
});

test('UX-02 — le numéro de niveau est identique entre les deux échelles', () => {
  BAC_RANKS.forEach((rank, index) => {
    assert.equal(rank.level, STUDENT_LEVEL_TIERS[index].level);
  });
});

test('UX-02 — pour TOUT XP, le rang BAC et le niveau élève donnent la MÊME mention', () => {
  const probeXp = [
    0, 1, 99, 199, 200, 201, 499, 599, 600, 601, 999, 1199, 1200, 1201, 1999, 2199,
    2200, 2201, 5000, 99999,
  ];

  for (const xp of probeXp) {
    const rankTitle = getRankForXp(xp).currentRank.titleAr;
    const levelTitle = getStudentLevelInfo(xp).labelAr;
    assert.equal(
      rankTitle,
      levelTitle,
      `incohérence de rang à ${xp} XP : «${rankTitle}» vs «${levelTitle}»`,
    );
  }
});

test('UX-02 — la progression interne du rang BAC suit bien les paliers', () => {
  // Le rang BAC doit changer exactement aux seuils des paliers.
  const boundaries = STUDENT_LEVEL_TIERS.map((t) => t.minXp);

  boundaries.forEach((threshold, index) => {
    const before = index === 0 ? null : boundaries[index - 1];
    if (before !== null) {
      assert.equal(
        getRankForXp(threshold - 1).currentRank.level,
        index,
        `juste avant le seuil ${threshold} XP, on doit être encore au palier ${index}`,
      );
    }
    assert.equal(
      getRankForXp(threshold).currentRank.level,
      index + 1,
      `exactement au seuil ${threshold} XP, on doit passer au palier ${index + 1}`,
    );
  });
});

test('UX-02 — la barre de progression du rang BAC va bien vers le palier suivant', () => {
  const snap = getRankForXp(100);
  assert.equal(snap.currentRank.level, 1);
  assert.equal(snap.nextRank?.level, 2);
  assert.equal(snap.xpNeededForNext, 100);
  assert.equal(snap.progressPercent, 50);

  const top = getRankForXp(5000);
  assert.equal(top.nextRank, null);
  assert.equal(top.progressPercent, 100);
  assert.equal(top.xpNeededForNext, 0);
});
