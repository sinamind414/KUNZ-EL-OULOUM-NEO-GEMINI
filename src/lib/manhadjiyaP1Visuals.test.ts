// src/lib/manhadjiyaP1Visuals.test.ts
// Unit tests guaranteeing 100% visual coverage across all 83 Manhadjiya Lot P1 items
// (41 Silver cases + 3 PKD parts + 6 Worked Models + 33 Methodology exercises)
// and verifying every referenced Arabic plate resolves and exists on disk.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import { DIAGNOSTIC_CASE_PKD_PARTS } from '../data/activeReadingExercises';
import { WORKED_MANHADJIYA_CASE_MODELS } from '../data/booksTreasureEnrichment';
import {
  SILVER_BOOK_EXTRA_CASES,
  SILVER_METHODO_ACTIVE_EXERCISES,
} from '../data/silverMethodoExercises';
import { SILVER_BAC_CASES } from '../data/silverSeriesEnrichment';
import { CAHIER_METHODOLOGIE } from './cahierCorpus';
import {
  getActivePkdPartVisual,
  getMethodoCahierVisual,
  getSilverCaseVisual,
  getWorkedModelVisual,
} from './manhadjiyaP1Visuals';

const PUBLIC_DIR = path.resolve(process.cwd(), 'public');

function assertValidBundle(
  bundle: ReturnType<typeof getSilverCaseVisual>,
  label: string,
) {
  assert.ok(bundle, `Missing P1 visual bundle for ${label}`);
  assert.ok(
    bundle.spec.drillGraphId || bundle.spec.customGraphId || bundle.plates.length > 0,
    `P1 bundle for ${label} has neither SVG graph nor plate`,
  );
  assert.equal(
    bundle.plates.length,
    bundle.spec.plateIds.length,
    `Some plateIds failed to resolve in SCIENTIFIC_PLATES for ${label}: ${bundle.spec.plateIds.join(', ')}`,
  );
  for (const plate of bundle.plates) {
    const filePath = path.join(PUBLIC_DIR, plate.url.replace(/^\/+/, ''));
    assert.ok(
      fs.existsSync(filePath),
      `Plate asset missing on disk for ${label}: ${plate.url} (${filePath})`,
    );
  }
}

test('All 3 Active Scientific Inquiry PKD parts resolve to valid visuals and disk assets', () => {
  assert.equal(DIAGNOSTIC_CASE_PKD_PARTS.length, 3);
  for (const part of DIAGNOSTIC_CASE_PKD_PARTS) {
    const bundle = getActivePkdPartVisual(part.id);
    assertValidBundle(bundle, `PKD:${part.id}`);
    assert.ok(bundle?.spec.customGraphId, `PKD part ${part.id} should have bespoke SVG diagram`);
  }
});

test('All 6 Worked BAC Models in Books Treasure Studio resolve to valid visuals', () => {
  assert.equal(WORKED_MANHADJIYA_CASE_MODELS.length, 6);
  for (const model of WORKED_MANHADJIYA_CASE_MODELS) {
    assertValidBundle(getWorkedModelVisual(model.id), `WorkedModel:${model.id}`);
  }
});

test('All 41 Silver Series Solved BAC Cases (24 core + 17 extra) resolve to valid visuals', () => {
  const allSilver = [...SILVER_BAC_CASES, ...SILVER_BOOK_EXTRA_CASES];
  assert.equal(allSilver.length, 41);
  for (const c of allSilver) {
    assertValidBundle(getSilverCaseVisual(c.id), `SilverCase:${c.id}`);
  }
});

test('All 33 Methodology Notebook Exercises (23 Cahier + 10 Silver) resolve to valid visuals', () => {
  const allMethodo = [...CAHIER_METHODOLOGIE, ...SILVER_METHODO_ACTIVE_EXERCISES];
  assert.equal(allMethodo.length, 33);
  for (const ex of allMethodo) {
    assertValidBundle(getMethodoCahierVisual(ex.id), `Methodo:${ex.id}`);
  }
});
