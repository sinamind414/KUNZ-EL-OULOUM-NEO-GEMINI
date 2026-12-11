// src/lib/scientificVisuals.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { BAC_UNITS } from './curriculumEngine';
import {
  TEXTBOOK_CURVE_DATA,
  UNIT_SCIENTIFIC_VISUALS,
  computeRecallProgress,
  getAllUnitIdsWithVisuals,
  getGraphInteractivePoints,
  getUnitScientificVisual,
} from '../data/scientificVisualsData';

test('every official BAC SVT 3AS unit (u1..u6) has both a textbook graph and functional schema', () => {
  const visualIds = getAllUnitIdsWithVisuals();
  assert.equal(visualIds.length, BAC_UNITS.length);

  for (const unit of BAC_UNITS) {
    const spec = getUnitScientificVisual(unit.id);
    assert.ok(spec, `Missing visual spec for ${unit.id}`);
    assert.equal(spec.unitId, unit.id);

    assert.ok(spec.graph.titleAr.length > 5, `${unit.id} graph needs Arabic title`);
    assert.ok(spec.graph.pageRef.includes('ص'), `${unit.id} graph needs official textbook page ref`);
    assert.ok(spec.graph.captainTipDarija.length > 10, `${unit.id} graph needs Capitaine Darija tip`);

    assert.ok(spec.schema.titleAr.length > 5, `${unit.id} schema needs Arabic title`);
    assert.ok(spec.schema.pageRef.includes('ص'), `${unit.id} schema needs official textbook page ref`);
    assert.equal(spec.schema.recallLabels.length, 6, `${unit.id} schema should expose 6 numbered recall labels`);
    for (let i = 0; i < spec.schema.recallLabels.length; i += 1) {
      assert.equal(spec.schema.recallLabels[i].id, i + 1);
      assert.ok(spec.schema.recallLabels[i].termAr.length > 2);
    }
  }
});

test('official textbook numerical curve coordinates match the Algerian 3AS manual', () => {
  // U1 α-amanitin drops from 100% to 0%
  assert.equal(TEXTBOOK_CURVE_DATA.u1Amanitin[0].arnmPct, 100);
  assert.equal(TEXTBOOK_CURVE_DATA.u1Amanitin[TEXTBOOK_CURVE_DATA.u1Amanitin.length - 1].arnmPct, 0);

  // U3 Substrate saturation reaches Vmax = 34.8 plateau
  const lastTwo = TEXTBOOK_CURVE_DATA.u3Substrate.slice(-2);
  assert.equal(lastTwo[0].vi, 34.8);
  assert.equal(lastTwo[1].vi, 34.8);

  // U3 pH bell curve peaks at pH 7
  const phPeak = TEXTBOOK_CURVE_DATA.u3Ph.reduce((a, b) => (b.vi > a.vi ? b : a));
  assert.equal(phPeak.ph, 7);

  // U5 Action potential spans resting -70 mV, peak +30 mV, hyperpolarization -80 mV
  const mvs = TEXTBOOK_CURVE_DATA.u5ActionPotential.map((p) => p.mv);
  assert.equal(mvs[0], -70);
  assert.equal(Math.max(...mvs), 30);
  assert.equal(Math.min(...mvs), -80);

  // U6 Absorption spectrum peaks in blue (430 nm) and red (665 nm) with green trough (550 nm)
  const green = TEXTBOOK_CURVE_DATA.u6Spectrum.find((p) => p.nm === 550);
  const blue = TEXTBOOK_CURVE_DATA.u6Spectrum.find((p) => p.nm === 430);
  const red = TEXTBOOK_CURVE_DATA.u6Spectrum.find((p) => p.nm === 665);
  assert.ok(green && blue && red);
  assert.ok(blue.abs > 85 && red.abs > 80 && green.abs < 15);
});

test('multi-figure units (u3, u5, u6) expose their textbook sub-options cleanly', () => {
  assert.equal(UNIT_SCIENTIFIC_VISUALS.u3.graph.subOptions?.length, 3);
  assert.equal(UNIT_SCIENTIFIC_VISUALS.u5.graph.subOptions?.length, 2);
  assert.equal(UNIT_SCIENTIFIC_VISUALS.u6.graph.subOptions?.length, 2);
  assert.equal(UNIT_SCIENTIFIC_VISUALS.u6.schema.subOptions?.length, 2);
});

test('computeRecallProgress deduplicates and clamps revealed recall badge IDs', () => {
  assert.deepEqual(computeRecallProgress(6, []), {
    revealedCount: 0,
    totalCount: 6,
    percent: 0,
    allRevealed: false,
  });
  assert.deepEqual(computeRecallProgress(6, [1, 1, 3, 99, 0]), {
    revealedCount: 2,
    totalCount: 6,
    percent: 33,
    allRevealed: false,
  });
  assert.deepEqual(computeRecallProgress(6, [1, 2, 3, 4, 5, 6]), {
    revealedCount: 6,
    totalCount: 6,
    percent: 100,
    allRevealed: true,
  });
});

test('getGraphInteractivePoints provides non-empty accessible data points for every unit and sub-mode', () => {
  for (const unit of BAC_UNITS) {
    const defaultPts = getGraphInteractivePoints(unit.id);
    assert.ok(defaultPts.length >= 3, `${unit.id} needs >= 3 interactive graph points`);
    for (const pt of defaultPts) {
      assert.ok(pt.xLabel.length > 0 && pt.yLabel.length > 0 && pt.noteAr.length > 5);
    }
  }
  assert.equal(getGraphInteractivePoints('u3', 'ph').length, 5);
  assert.equal(getGraphInteractivePoints('u3', 'temp').length, 5);
  assert.equal(getGraphInteractivePoints('u5', 'psp').length, 3);
  assert.equal(getGraphInteractivePoints('u6', 'fermentation').length, 3);
});
