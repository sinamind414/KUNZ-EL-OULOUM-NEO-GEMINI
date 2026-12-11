// src/data/bacPredictions2013_2026.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BAC_PREDICTIONS_2013_2026,
  filterBacPredictions,
  normalizePredictionSearchText,
} from './bacPredictions2013_2026';

test('BAC 2013-2026 predictions archive covers all 3 domains, 3 exercise types, and full 2013-2026 span', () => {
  assert.ok(BAC_PREDICTIONS_2013_2026.length >= 10);

  const domains = new Set(BAC_PREDICTIONS_2013_2026.map((p) => p.domainId));
  assert.deepEqual([...domains].sort(), ['d1', 'd2', 'd3']);

  const ranks = new Set(BAC_PREDICTIONS_2013_2026.map((p) => p.exerciseRank));
  assert.deepEqual([...ranks].sort(), ['ex1', 'ex2', 'ex3']);

  const allYears = BAC_PREDICTIONS_2013_2026.flatMap((p) => p.years);
  assert.equal(Math.min(...allYears), 2013);
  assert.equal(Math.max(...allYears), 2026);

  for (const item of BAC_PREDICTIONS_2013_2026) {
    assert.ok(item.scoringStepsAr.length >= 3);
    assert.ok(item.fatalTrapAr.length > 10);
    assert.ok(item.predictionAngleAr.length > 10);
  }
});

test('filterBacPredictions supports Arabic diacritic/alef normalization, year search, and domain/exercise filters', () => {
  assert.equal(normalizePredictionSearchText('الإنزيمات'), 'الانزيمات');

  const enzymeMatches = filterBacPredictions(BAC_PREDICTIONS_2013_2026, {
    query: 'انزيم',
    domain: 'all',
    exerciseRank: 'all',
  });
  assert.ok(enzymeMatches.some((p) => p.id === 'pred_enzymes_inhibition'));

  const year2013Matches = filterBacPredictions(BAC_PREDICTIONS_2013_2026, {
    query: '2013',
    domain: 'all',
    exerciseRank: 'all',
  });
  assert.ok(year2013Matches.length >= 5);

  const energyOnly = filterBacPredictions(BAC_PREDICTIONS_2013_2026, {
    query: '',
    domain: 'd2',
    exerciseRank: 'all',
  });
  assert.ok(energyOnly.length >= 2);
  assert.ok(energyOnly.every((p) => p.domainId === 'd2'));

  const ex1Only = filterBacPredictions(BAC_PREDICTIONS_2013_2026, {
    query: '',
    domain: 'all',
    exerciseRank: 'ex1',
  });
  assert.ok(ex1Only.length >= 2);
  assert.ok(ex1Only.every((p) => p.exerciseRank === 'ex1'));

  const compoundQuery = filterBacPredictions(BAC_PREDICTIONS_2013_2026, {
    query: 'المثبطات الإنزيمية والمسعى العلمي',
    domain: 'all',
    exerciseRank: 'all',
  });
  assert.ok(compoundQuery.length >= 2);
  assert.ok(compoundQuery.some((p) => p.id === 'pred_enzymes_inhibition'));

  const photoQuery = filterBacPredictions(BAC_PREDICTIONS_2013_2026, {
    query: 'التركيب الضوئي و ATP',
    domain: 'all',
    exerciseRank: 'all',
  });
  assert.ok(photoQuery.some((p) => p.id === 'pred_photosynthesis_coupling'));
});

