// src/lib/booksTreasureEnrichment.test.ts
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PROGRAM_CHAPTERS } from '../data/nationalProgramData';
import {
  LAB_EVALUATOR_PRESETS,
  evaluateTwoLayerAnswer,
} from './methodoEngine';
import {
  BAC_LAB_TECHNIQUES_CATALOG,
  SCHEMA_CRAFT_GUIDES,
  UNIT_EXERCISE_IDEAS_BANK,
  UNIT_FORMULAS_AND_LABS,
  UNIT_SOLVED_MINI_EXERCISES,
  WORKED_MANHADJIYA_CASE_MODELS,
  computeTreasureStats,
  filterLabTechniques,
  filterWorkedModels,
  getUnitTreasureBundle,
} from '../data/booksTreasureEnrichment';

describe('Books Treasure Enrichment (Lessons & Manhadjiya)', () => {
  it('covers all 11 official national program chapters with ideas, formulas/labs, and solved exercises', () => {
    const stats = computeTreasureStats();
    assert.equal(stats.coveredChaptersCount, PROGRAM_CHAPTERS.length);
    assert.equal(stats.totalLabTechniques, 14);
    assert.equal(stats.totalSchemaGuides, 3);
    assert.equal(stats.totalWorkedModels, 6);

    for (const ch of PROGRAM_CHAPTERS) {
      const bundle = getUnitTreasureBundle(ch.id);
      assert.ok(bundle.ideas.length >= 2, `Expected >=2 exercise ideas for ${ch.id}`);
      assert.ok(bundle.formulasAndLabs.length >= 1, `Expected >=1 formula/lab item for ${ch.id}`);
      assert.ok(bundle.solvedExercises.length >= 1, `Expected >=1 solved exercise for ${ch.id}`);
    }
  });

  it('filters BAC lab techniques cleanly by category and Arabic/French query', () => {
    assert.equal(filterLabTechniques('all').length, BAC_LAB_TECHNIQUES_CATALOG.length);
    const neuro = filterLabTechniques('immuno_neuro');
    assert.ok(neuro.length >= 3);
    assert.ok(neuro.every((t) => t.category === 'immuno_neuro'));

    const patchResults = filterLabTechniques('all', 'patch-clamp');
    assert.equal(patchResults.length, 1);
    assert.equal(patchResults[0].id, 'tech-patch-clamp');

    const arabicQuery = filterLabTechniques('all', 'راستوب');
    assert.equal(arabicQuery.length, 1);
    assert.equal(arabicQuery[0].id, 'tech-rastop');
  });

  it('filters worked BAC case models by domain and exercise type', () => {
    assert.equal(filterWorkedModels('all', 'all').length, WORKED_MANHADJIYA_CASE_MODELS.length);
    assert.ok(filterWorkedModels('d1', 'all').length >= 3);
    assert.ok(filterWorkedModels('d2', 'all').length >= 1);
    assert.ok(filterWorkedModels('d3', 'all').length >= 1);

    const ex3Only = filterWorkedModels('all', 'ت3 (8ن)');
    assert.ok(ex3Only.length >= 3);
    assert.ok(ex3Only.every((m) => m.exerciseType === 'ت3 (8ن)'));
  });

  it('contains no commercial author names or external website watermarks in user-facing copy', () => {
    const serialized = JSON.stringify({
      UNIT_EXERCISE_IDEAS_BANK,
      UNIT_FORMULAS_AND_LABS,
      UNIT_SOLVED_MINI_EXERCISES,
      BAC_LAB_TECHNIQUES_CATALOG,
      SCHEMA_CRAFT_GUIDES,
      WORKED_MANHADJIYA_CASE_MODELS,
    });
    const forbidden = ['dzexams', 'facebook.com', 'السلسلة الفضية', 'بوالريش', 'عكاشة', 'فليتي', 'قاسمي'];
    for (const term of forbidden) {
      assert.equal(
        serialized.toLowerCase().includes(term.toLowerCase()),
        false,
        `Unexpected commercial/watermark token found: ${term}`,
      );
    }
  });

  it('evaluates newly added CFTR and Morphine BAC presets cleanly in 2-layer grader', () => {
    for (const presetId of ['eval_cftr_validate', 'eval_morphine_compare']) {
      const preset = LAB_EVALUATOR_PRESETS.find((p) => p.id === presetId);
      assert.ok(preset, `Missing preset ${presetId}`);
      const strong = evaluateTwoLayerAnswer(
        preset.sample_strong_ar,
        preset.checklist_id,
        preset.expected_entities,
      );
      const weak = evaluateTwoLayerAnswer(
        preset.sample_weak_ar,
        preset.checklist_id,
        preset.expected_entities,
      );
      assert.ok(
        strong.methodology_score_10 >= 8,
        `${presetId} strong methodology score too low: ${strong.methodology_score_10}`,
      );
      assert.ok(
        strong.science_score_10 >= 8,
        `${presetId} strong science score too low: ${strong.science_score_10}`,
      );
      assert.ok(
        strong.methodology_score_10 > weak.methodology_score_10,
        `${presetId} strong methodology (${strong.methodology_score_10}) should exceed weak (${weak.methodology_score_10})`,
      );
    }
  });
});
