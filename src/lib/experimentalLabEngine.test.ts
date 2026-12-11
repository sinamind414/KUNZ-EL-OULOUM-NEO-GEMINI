import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TECHNIQUE_MATCH_CHALLENGES,
  computeAutoradiographyState,
  computeElectrophoresisState,
  computeNeuroSignalState,
  computeOuchterlonyState,
  evaluateTechniqueMatch,
} from './experimentalLabEngine';

test('electrophoresis separates Glu, Ala, Lys cleanly at pH = 6.0', () => {
  const res = computeElectrophoresisState(6.0, 'mix');
  assert.equal(res.bands.length, 3);
  const glu = res.bands.find((b) => b.id === 'glu')!;
  const ala = res.bands.find((b) => b.id === 'ala')!;
  const lys = res.bands.find((b) => b.id === 'lys')!;

  assert.equal(glu.charge, 'negative');
  assert.ok(glu.positionNorm > 0, 'Glu (pHi 3.2 < pH 6) must migrate toward Anode (+)');

  assert.equal(ala.charge, 'neutral');
  assert.equal(ala.positionNorm, 0, 'Ala (pHi 6.0 == pH 6) must remain at origin');

  assert.equal(lys.charge, 'positive');
  assert.ok(lys.positionNorm < 0, 'Lys (pHi 9.7 > pH 6) must migrate toward Cathode (-)');
});

test('electrophoresis handles acidic pH = 2.0 making Alanine positive toward Cathode (-)', () => {
  const res = computeElectrophoresisState(2.0, 'ala');
  assert.equal(res.bands.length, 1);
  assert.equal(res.bands[0].charge, 'positive');
  assert.ok(res.bands[0].positionNorm < 0);
  assert.ok(res.onecDeductionAr.includes('<'));
});

test('autoradiography tracks U* migration from nucleus (5m) to cytoplasm (50m) and blocks with alpha-amanitine', () => {
  const early = computeAutoradiographyState('uridine', 'control', 5);
  assert.ok(early.nucleusGrains > early.cytoplasmGrains);

  const late = computeAutoradiographyState('uridine', 'control', 50);
  assert.ok(late.cytoplasmGrains > late.nucleusGrains);

  const blocked = computeAutoradiographyState('uridine', 'alpha_amanitine', 20);
  assert.equal(blocked.cytoplasmGrains, 0);
  assert.ok(blocked.onecDeductionAr.includes('الاستنساخ'));
});

test('autoradiography Leu* tracks cytoplasmic protein translation and blocks on translation inhibitor', () => {
  const normal = computeAutoradiographyState('leucine', 'control', 45);
  assert.equal(normal.nucleusGrains, 0);
  assert.ok(normal.cytoplasmGrains >= 8);

  const blocked = computeAutoradiographyState('leucine', 'translation_block', 45);
  assert.ok(blocked.cytoplasmGrains <= 1);
  assert.ok(blocked.onecDeductionAr.includes('الترجمة'));
});

test('ouchterlony produces exact single precipitation arc for anti-SAB and 0 arcs for naive control', () => {
  const sab = computeOuchterlonyState('anti_sab');
  assert.equal(sab.arcCount, 1);
  assert.equal(sab.wells.find((w) => w.antigenCode === 'SAB')?.hasPrecipitationArc, true);
  assert.equal(sab.wells.find((w) => w.antigenCode === 'Ova')?.hasPrecipitationArc, false);

  const naive = computeOuchterlonyState('naive_control');
  assert.equal(naive.arcCount, 0);
  assert.equal(naive.wells.every((w) => !w.hasPrecipitationArc), true);
});

test('patch-clamp / oscilloscope returns distinct physiological profiles for ACh, GABA, Na+ blocker, and Sarin', () => {
  assert.equal(computeNeuroSignalState('ach_control').peakMv, 30);
  assert.equal(computeNeuroSignalState('gaba_inhibitor').peakMv, -78);
  assert.ok(computeNeuroSignalState('na_blocker').peakMv <= -65);
  assert.ok(computeNeuroSignalState('sarin_toxin').onecDeductionAr.includes('AChE'));
});

test('protocol matcher quiz evaluates right and wrong answers accurately', () => {
  assert.ok(TECHNIQUE_MATCH_CHALLENGES.length >= 4);
  const first = TECHNIQUE_MATCH_CHALLENGES[0];
  const right = evaluateTechniqueMatch(first.id, first.correctOptionId);
  assert.equal(right?.isCorrect, true);

  const wrongOption = first.options.find((o) => o.id !== first.correctOptionId)!;
  const wrong = evaluateTechniqueMatch(first.id, wrongOption.id);
  assert.equal(wrong?.isCorrect, false);
});
