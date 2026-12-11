// src/lib/manhadjiyaP0Visuals.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { MORAFIK_MOCK_SUBJECTS } from '../data/morafikBacSubjects';
import {
  ANALYSE_VS_INTERPRET_ITEMS,
  HYPOTHESIS_VALIDATION_CASES,
  PART3_AND_GENETIC_CALC_CASES,
} from './bacPainPointDrills';
import {
  CHAMELEON_SITUATIONS,
  VERB_DUEL_CHALLENGES,
} from './zeroIllusionEngine';
import { LAB_EXERCISES } from './methodologyLabEngine';
import { BAC_HIGHLIGHTER_PASSAGES } from './smartTextHighlighterEngine';
import {
  getDailyMicroDrillVisual,
  getHighlighterPassageVisual,
  getMethodologyLabVisual,
  getMorafikExerciseVisual,
  getZeroIllusionVisual,
  type ResolvedP0VisualBundle,
} from './manhadjiyaP0Visuals';

function assertBundleComplete(bundle: ResolvedP0VisualBundle | null, label: string) {
  assert.ok(bundle, `Expected visual bundle for ${label}`);
  assert.ok(bundle.spec.figureLabelAr.length > 0, `Missing figureLabelAr for ${label}`);
  assert.ok(bundle.spec.titleAr.length > 0, `Missing titleAr for ${label}`);
  assert.ok(
    bundle.plates.length > 0 || Boolean(bundle.spec.drillGraphId || bundle.spec.customGraphId),
    `Expected at least one plate or SVG graph for ${label}`,
  );
  assert.equal(
    bundle.plates.length,
    bundle.spec.plateIds.length,
    `Some plateIds failed to resolve in SCIENTIFIC_PLATES for ${label}`,
  );
  for (const plate of bundle.plates) {
    const rel = plate.url.replace(/^\//, '');
    const fullPath = path.join(process.cwd(), 'public', rel);
    assert.ok(
      fs.existsSync(fullPath),
      `Plate asset missing on disk for ${label}: ${fullPath}`,
    );
  }
}

test('All 18 Morafik BAC Mock Exam exercises resolve to verified plates and/or SVG graphs', () => {
  let count = 0;
  for (const subj of MORAFIK_MOCK_SUBJECTS) {
    for (const ex of subj.exercises) {
      count++;
      const bundle = getMorafikExerciseVisual(subj.id, ex.exerciseNumber);
      assertBundleComplete(bundle, `${subj.id}-e${ex.exerciseNumber}`);
    }
  }
  assert.equal(count, 18);
});

test('All 10 visual Daily Micro-Drills (Analyse≠Interpret, Hypothesis, Part III/Genetic) have visuals', () => {
  for (const item of ANALYSE_VS_INTERPRET_ITEMS) {
    const b = getDailyMicroDrillVisual(item.id);
    assertBundleComplete(b, item.id);
    assert.ok(
      b?.spec.drillGraphId || b?.spec.customGraphId,
      `Analyse vs Interpret item ${item.id} must include an SVG graph/protocol`,
    );
  }
  for (const item of HYPOTHESIS_VALIDATION_CASES) {
    const b = getDailyMicroDrillVisual(item.id);
    assertBundleComplete(b, item.id);
    assert.ok(b?.spec.drillGraphId || b?.spec.customGraphId);
  }
  for (const item of PART3_AND_GENETIC_CALC_CASES) {
    const b = getDailyMicroDrillVisual(item.id);
    assertBundleComplete(b, item.id);
  }
});

test('All 7 Zero-Illusion items (4 Verb Duels + 3 Chameleon Situations) have visuals', () => {
  for (const duel of VERB_DUEL_CHALLENGES) {
    assertBundleComplete(getZeroIllusionVisual(duel.id), duel.id);
  }
  for (const cham of CHAMELEON_SITUATIONS) {
    const b = getZeroIllusionVisual(cham.id);
    assertBundleComplete(b, cham.id);
    assert.ok(b?.spec.customGraphId, `Chameleon ${cham.id} must have a dedicated SVG graph`);
  }
});

test('All 8 Methodology Lab exercises have exact SVG graphs and verified plates', () => {
  assert.equal(LAB_EXERCISES.length, 8);
  for (const ex of LAB_EXERCISES) {
    const b = getMethodologyLabVisual(ex.id);
    assertBundleComplete(b, ex.id);
    assert.ok(
      b?.spec.drillGraphId || b?.spec.customGraphId,
      `Lab exercise ${ex.id} must include an exact SVG graph`,
    );
  }
});

test('All 4 SmartTextHighlighter BAC passages + custom pH default resolve to SVG graphs & plates', () => {
  for (const passage of BAC_HIGHLIGHTER_PASSAGES) {
    const b = getHighlighterPassageVisual(passage.id, false);
    assertBundleComplete(b, passage.id);
    assert.ok(b?.spec.drillGraphId || b?.spec.customGraphId);
  }
  const customBundle = getHighlighterPassageVisual('any', true);
  assertBundleComplete(customBundle, 'custom_ph_default');
  assert.equal(customBundle?.spec.drillGraphId, 'enzyme_ph_bell');
});
