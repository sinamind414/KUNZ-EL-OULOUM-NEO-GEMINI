// src/data/silverMethodoExercises.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { CAHIER_METHODOLOGIE } from '../lib/cahierCorpus';
import { SILVER_BAC_CASES } from './silverSeriesEnrichment';
import {
  SILVER_BOOK_EXTRA_CASES,
  SILVER_METHODO_ACTIVE_EXERCISES,
} from './silverMethodoExercises';
import { PROGRAM_CHAPTERS } from './nationalProgramData';
import {
  LAB_EVALUATOR_PRESETS,
  evaluateTwoLayerAnswer,
} from '../lib/methodoEngine';

const VALID_CHAPTER_IDS = new Set(PROGRAM_CHAPTERS.map((c) => c.id));

test('SILVER_METHODO_ACTIVE_EXERCISES adds 10 unique active-recall methodology exercises with non-empty keywords', () => {
  assert.equal(SILVER_METHODO_ACTIVE_EXERCISES.length, 10);

  const existingIds = new Set(CAHIER_METHODOLOGIE.map((e) => e.id));
  const seenIds = new Set<string>();
  const seenIndices = new Set(CAHIER_METHODOLOGIE.map((e) => e.index));

  for (const ex of SILVER_METHODO_ACTIVE_EXERCISES) {
    assert.ok(!existingIds.has(ex.id), `Duplicate ID with CAHIER_METHODOLOGIE: ${ex.id}`);
    assert.ok(!seenIds.has(ex.id), `Duplicate ID inside SILVER_METHODO_ACTIVE_EXERCISES: ${ex.id}`);
    assert.ok(!seenIndices.has(ex.index), `Duplicate index: ${ex.index}`);
    seenIds.add(ex.id);
    seenIndices.add(ex.index);

    assert.ok(ex.question.trim().length > 15);
    assert.ok(ex.reponse.trim().length > 80);
    assert.ok(ex.motsCles.length >= 4, `Exercise ${ex.id} needs >= 4 keywords`);
  }
});

test('SILVER_BOOK_EXTRA_CASES adds 17 unique page-by-page Silver Series cases covering U1–U5 and Domain 2', () => {
  assert.equal(SILVER_BOOK_EXTRA_CASES.length, 17);

  const existingIds = new Set(SILVER_BAC_CASES.map((c) => c.id));
  const seenIds = new Set<string>();
  const coveredChapters = new Set<string>();

  for (const cs of SILVER_BOOK_EXTRA_CASES) {
    assert.ok(!existingIds.has(cs.id), `Duplicate ID with SILVER_BAC_CASES: ${cs.id}`);
    assert.ok(!seenIds.has(cs.id), `Duplicate ID inside SILVER_BOOK_EXTRA_CASES: ${cs.id}`);
    seenIds.add(cs.id);

    assert.ok(VALID_CHAPTER_IDS.has(cs.chapterId), `Invalid chapterId ${cs.chapterId} on ${cs.id}`);
    coveredChapters.add(cs.chapterId);

    assert.ok([1, 2, 3].includes(cs.exerciseType));
    assert.ok([5, 7, 8].includes(cs.points));
    assert.ok(cs.instructionsAr.length >= 1);
    assert.ok(cs.modelAnswerAr.trim().length > 100);
    assert.ok(cs.keywordsAr.length >= 5, `Case ${cs.id} needs >= 5 keywords`);
    assert.ok(cs.correctorTrapAr.trim().length > 20);
  }

  for (const ch of ['u1', 'u2', 'u3', 'u4', 'u5', 'd2-photo', 'd2-resp']) {
    assert.ok(coveredChapters.has(ch), `Expected Silver Series coverage for ${ch}`);
  }
});

test('New Silver Series LAB_EVALUATOR_PRESETS score strong answers >= 8/10 on both layers and detect weak answers', () => {
  const silverPresetIds = [
    'eval_silver_ricine',
    'eval_silver_amylase_trp58',
    'eval_silver_ddt_validate',
    'eval_silver_oligomycine',
  ];

  for (const id of silverPresetIds) {
    const preset = LAB_EVALUATOR_PRESETS.find((p) => p.id === id);
    assert.ok(preset, `Missing Silver Series evaluator preset: ${id}`);

    const strongEval = evaluateTwoLayerAnswer(
      preset.sample_strong_ar,
      preset.checklist_id,
      preset.expected_entities,
    );
    assert.ok(
      strongEval.methodology_score_10 >= 8,
      `${id} strong methodology score too low: ${strongEval.methodology_score_10}/10 (${JSON.stringify(strongEval.step_results)})`,
    );
    assert.ok(
      strongEval.science_score_10 >= 8,
      `${id} strong science score too low: ${strongEval.science_score_10}/10 (missing: ${strongEval.missing_entities.join(', ')})`,
    );

    const weakEval = evaluateTwoLayerAnswer(
      preset.sample_weak_ar,
      preset.checklist_id,
      preset.expected_entities,
    );
    assert.ok(
      weakEval.methodology_score_10 < strongEval.methodology_score_10,
      `${id} weak answer should score lower on methodology than strong answer`,
    );
  }
});
