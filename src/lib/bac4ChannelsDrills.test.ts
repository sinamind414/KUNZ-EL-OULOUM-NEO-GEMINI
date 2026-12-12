import test from 'node:test';
import assert from 'node:assert/strict';
import {
  D2_PHOTO_QUESTIONS,
  D2_RESP_QUESTIONS,
  D3_GEOLOGY_QUESTIONS,
  DNA_CALC_CHALLENGES,
  EXPRESS_RESCUE_PACKS,
  OFFICIAL_BAC_38_ATP_BREAKDOWN,
  computeDnaChargaffMetrics,
} from './bac4ChannelsDrills';
import { PROGRAM_CHAPTERS } from '../data/nationalProgramData';

test('computes exact Chargaff DNA base counts, hydrogen bonds (2A+3C), ARNm length and amino acids', () => {
  // Challenge 1: 2000 bases, A = 20% -> A=T=400, C=G=600, H = 800 + 1800 = 2600
  const m1 = computeDnaChargaffMetrics({ totalBases: 2000, adeninePct: 20 });
  assert.equal(m1.valid, true);
  assert.equal(m1.basePairs, 1000);
  assert.equal(m1.countA, 400);
  assert.equal(m1.countT, 400);
  assert.equal(m1.countC, 600);
  assert.equal(m1.countG, 600);
  assert.equal(m1.hydrogenBonds, 2600);
  assert.equal(m1.purinePyrimidineRatio, 1);
  assert.equal(m1.arnmLength, 1000);

  // Challenge 2: 606 bases -> ARNm = 303 -> 101 codons -> 100 amino acids (minus 1 stop codon)
  // Contrat coding/STOP explicite obligatoire pour calculer le polypeptide.
  const m2 = computeDnaChargaffMetrics(
    { totalBases: 606, adeninePct: 25 },
    { isCodingSequence: true, includesStopCodon: true },
  );
  assert.equal(m2.valid, true);
  assert.equal(m2.arnmLength, 303);
  assert.equal(m2.totalCodons, 101);
  assert.equal(m2.aminoAcidsCount, 100);

  // Challenge 3: 2000 bases, A = 30% -> A=600, C=400, H = 1200 + 1200 = 2400
  const m3 = computeDnaChargaffMetrics({ totalBases: 2000, adeninePct: 30 });
  assert.equal(m3.hydrogenBonds, 2400);
  assert.equal(m3.countC, 400);
  assert.equal(m3.atCgRatio, 1.5);
});

test('DNA calculator: aminoAcidsCount is null unless the coding/STOP contract is explicit', () => {
  // Aucun contrat => le calculateur n'invente rien sur le polypeptide.
  const noContract = computeDnaChargaffMetrics({ totalBases: 606, adeninePct: 25 });
  assert.equal(noContract.totalCodons, 101);
  assert.equal(noContract.aminoAcidsCount, null);

  // Contrat partiel (séquence codante sans décision sur la ramo d'arrêt) => toujours null.
  const codingOnly = computeDnaChargaffMetrics(
    { totalBases: 606, adeninePct: 25 },
    { isCodingSequence: true },
  );
  assert.equal(codingOnly.aminoAcidsCount, null);

  // Contrat avec isCodingSequence=false => null, même si includesStopCodon est défini.
  const nonCoding = computeDnaChargaffMetrics(
    { totalBases: 606, adeninePct: 25 },
    { isCodingSequence: false, includesStopCodon: true },
  );
  assert.equal(nonCoding.aminoAcidsCount, null);
});

test('DNA calculator: includesStopCodon true subtracts one codon, false keeps all codons', () => {
  const withStop = computeDnaChargaffMetrics(
    { totalBases: 606, adeninePct: 25 },
    { isCodingSequence: true, includesStopCodon: true },
  );
  assert.equal(withStop.totalCodons, 101);
  assert.equal(withStop.aminoAcidsCount, 100);

  const withoutStop = computeDnaChargaffMetrics(
    { totalBases: 606, adeninePct: 25 },
    { isCodingSequence: true, includesStopCodon: false },
  );
  assert.equal(withoutStop.totalCodons, 101);
  assert.equal(withoutStop.aminoAcidsCount, 101);
});

test('DNA challenge dna_ch_2 carries the explicit coding/STOP contract', () => {
  const ch2 = DNA_CALC_CHALLENGES.find((c) => c.id === 'dna_ch_2');
  assert.ok(ch2, 'dna_ch_2 introuvable');
  assert.deepEqual(ch2.calcOptions, { isCodingSequence: true, includesStopCodon: true });
  const m = computeDnaChargaffMetrics(ch2.presetCalc, ch2.calcOptions);
  assert.equal(m.aminoAcidsCount, 100);
});

test('rejects invalid DNA inputs cleanly', () => {
  assert.equal(computeDnaChargaffMetrics({ totalBases: 4, adeninePct: 20 }).valid, false);
  assert.equal(computeDnaChargaffMetrics({ totalBases: 1000, adeninePct: 0 }).valid, false);
  assert.equal(computeDnaChargaffMetrics({ totalBases: 1000, adeninePct: 50 }).valid, false);
});

test('official BAC respiration energy breakdown sums strictly to 38 ATP (4 direct + 34 oxidative)', () => {
  const direct = OFFICIAL_BAC_38_ATP_BREAKDOWN.reduce((s, r) => s + r.directAtp, 0);
  const oxidative = OFFICIAL_BAC_38_ATP_BREAKDOWN.reduce((s, r) => s + r.oxidativeAtp, 0);
  const total = OFFICIAL_BAC_38_ATP_BREAKDOWN.reduce((s, r) => s + r.subtotalAtp, 0);
  assert.equal(direct, 4);
  assert.equal(oxidative, 34);
  assert.equal(total, 38);
});

test('every DNA, D2 Energy, and D3 Geology challenge has valid options and correctIndex', () => {
  assert.equal(DNA_CALC_CHALLENGES.length, 4);
  assert.equal(D2_PHOTO_QUESTIONS.length, 4);
  assert.equal(D2_RESP_QUESTIONS.length, 4);
  assert.equal(D3_GEOLOGY_QUESTIONS.length, 4);

  for (const ch of DNA_CALC_CHALLENGES) {
    assert.ok(ch.correctIndex >= 0 && ch.correctIndex < ch.optionsAr.length);
    assert.equal(computeDnaChargaffMetrics(ch.presetCalc).valid, true);
  }
  for (const q of [...D2_PHOTO_QUESTIONS, ...D2_RESP_QUESTIONS, ...D3_GEOLOGY_QUESTIONS]) {
    assert.ok(q.correctIndex >= 0 && q.correctIndex < q.optionsAr.length);
    assert.ok(q.barèmeKeyAr.length > 10);
  }
});

test('covers all 11 official national program chapters with Express 5-Min Rescue packs and deduction drills', () => {
  for (const chapter of PROGRAM_CHAPTERS) {
    const pack = EXPRESS_RESCUE_PACKS[chapter.id];
    assert.ok(pack, `Missing Express Rescue pack for ${chapter.id}`);
    assert.equal(pack.checklistAr.length, 4);
    assert.ok(pack.scoringHackAr.length > 15);
    assert.ok(
      pack.deductionDrill.correctIndex >= 0 &&
        pack.deductionDrill.correctIndex < pack.deductionDrill.optionsAr.length,
    );
  }
});
