// src/lib/visualAideTextbookMap.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { PROGRAM_CHAPTERS } from '../data/nationalProgramData';
import { getTextbookUnit } from '../data/officialTextbookData';
import { getVisualAideConcepts } from './drillVisuals';
import {
  TEXTBOOK_EXPERIMENTS,
  VISUAL_CONCEPT_TO_TEXTBOOK_ACTIVITY,
  buildTextbookVisualSections,
  getExperimentsForChapter,
  getVisualAideBookStats,
} from '../data/visualAideTextbookMap';

test('maps 100% of VisualAide concepts across all 11 official textbook units in strict textbook activity order', () => {
  for (const ch of PROGRAM_CHAPTERS) {
    const unit = getTextbookUnit(ch.id);
    const validActivityNums = new Set(unit.activities.map((a) => a.num));
    const concepts = getVisualAideConcepts(ch.id);
    const sections = buildTextbookVisualSections(ch.id);

    assert.ok(sections.length >= 1, `No textbook sections built for ${ch.id}`);

    // Every single VisualAide concept in this chapter must have an explicit textbook mapping
    for (const c of concepts) {
      const mapped = VISUAL_CONCEPT_TO_TEXTBOOK_ACTIVITY[c.id];
      assert.ok(mapped, `VisualAide concept "${c.id}" in ${ch.id} is missing a textbook activity mapping`);
      assert.ok(
        mapped === 'bilan' || validActivityNums.has(mapped),
        `Invalid textbook activity "${mapped}" for concept "${c.id}" in ${ch.id}`,
      );
    }

    // All concepts in the chapter must appear in the built sections with zero loss or duplication
    const emittedIds = sections.flatMap((s) => s.concepts.map((c) => c.id));
    assert.equal(
      emittedIds.length,
      concepts.length,
      `Concept count mismatch in ${ch.id}: emitted ${emittedIds.length} vs source ${concepts.length}`,
    );
    assert.equal(new Set(emittedIds).size, emittedIds.length, `Duplicate concept in ${ch.id}`);

    // Activity order must strictly increase according to the official textbook (with optional 'bilan' last)
    let prevOrder = 0;
    for (const sec of sections) {
      if (sec.key === 'bilan') {
        prevOrder = 999;
      } else {
        const num = Number(sec.key);
        assert.ok(num > prevOrder, `Out-of-order textbook activity ${sec.key} in ${ch.id}`);
        prevOrder = num;
      }
    }
  }
});

test('every one of the 11 official units has complete 4-stage Scientific Experiments linked to valid activities and plates', () => {
  const stats = getVisualAideBookStats();
  assert.equal(stats.unitsCovered, 11);
  assert.ok(stats.totalExperiments >= 20, `Expected >= 20 experiments, got ${stats.totalExperiments}`);

  const seenIds = new Set<string>();
  for (const ch of PROGRAM_CHAPTERS) {
    const unit = getTextbookUnit(ch.id);
    const validActivityNums = new Set(unit.activities.map((a) => a.num));
    const validConceptIds = new Set(getVisualAideConcepts(ch.id).map((c) => c.id));
    const exps = getExperimentsForChapter(ch.id);

    assert.ok(exps.length >= 1, `Chapter ${ch.id} must have at least 1 scientific experiment`);
    for (const exp of exps) {
      assert.ok(!seenIds.has(exp.id), `Duplicate experiment ID: ${exp.id}`);
      seenIds.add(exp.id);
      assert.ok(
        validActivityNums.has(exp.activityNum),
        `Experiment ${exp.id} references invalid activity ${exp.activityNum} in ${ch.id}`,
      );
      assert.ok(exp.pageRef.includes('ص'), `Experiment ${exp.id} missing page ref`);
      assert.ok(exp.objectiveAr.trim().length > 15, `Experiment ${exp.id} short objective`);
      assert.ok(exp.protocolAr.trim().length > 20, `Experiment ${exp.id} short protocol`);
      assert.ok(exp.observationAr.trim().length > 20, `Experiment ${exp.id} short observation`);
      assert.ok(exp.conclusionAr.trim().length > 20, `Experiment ${exp.id} short conclusion`);
      assert.ok(exp.assimilationCheckAr.questionAr.trim().length > 15, `Experiment ${exp.id} short check question`);
      assert.ok(exp.assimilationCheckAr.answerAr.trim().length > 15, `Experiment ${exp.id} short check answer`);
      assert.ok(exp.linkedConceptIds.length >= 1, `Experiment ${exp.id} must link to at least 1 VisualAide plate`);
      for (const cid of exp.linkedConceptIds) {
        assert.ok(
          validConceptIds.has(cid),
          `Experiment ${exp.id} references unknown VisualAide concept "${cid}" in ${ch.id}`,
        );
      }
    }
  }
});

test('total mapped concepts equals the complete VisualAide catalog across all 11 units', () => {
  const totalCatalog = PROGRAM_CHAPTERS.reduce(
    (sum, ch) => sum + getVisualAideConcepts(ch.id).length,
    0,
  );
  assert.equal(Object.keys(VISUAL_CONCEPT_TO_TEXTBOOK_ACTIVITY).length, totalCatalog);
  assert.equal(TEXTBOOK_EXPERIMENTS.length, getVisualAideBookStats().totalExperiments);
});
