// src/lib/drillVisuals.test.ts
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DRILLS, LAB_EVALUATOR_PRESETS } from './methodoEngine';
import { BUG_HUNTERS, FLASHCARDS, QUIZ_QUESTIONS } from './curriculumEngine';
import { PROGRAM_CHAPTERS } from '../data/nationalProgramData';
import { DOMAIN1_UPLOADED_PLATES } from './domain1Plates';
import {
  CHAPTER_PLATES,
  DRILL_VISUAL_MAP,
  SCIENTIFIC_PLATES,
  VISUAL_AIDE_CONCEPTS,
  getChapterPlates,
  getDrillVisual,
  getManhadjiyaConsignePlate,
  getManhadjiyaPresetPlate,
  getTaalamItemPlate,
  getVisualAideConcepts,
} from './drillVisuals';

const PUBLIC_DIR = path.join(process.cwd(), 'public');

describe('drillVisuals — 100% coverage & zero broken local images', () => {
  it('maps every single drill in drills_payload.json to a valid scientific graph or plate', () => {
    for (const drill of DRILLS) {
      const spec = getDrillVisual(drill.drill_id);
      assert.ok(spec, `Missing scientific visual spec for drill: ${drill.drill_id}`);
      assert.ok(
        spec.graphId || spec.plate,
        `Drill ${drill.drill_id} must define at least a graphId or a plate`,
      );
      if (spec.defaultView === 'graph') {
        assert.ok(spec.graphId, `Drill ${drill.drill_id} defaults to graph but has no graphId`);
      }
      if (spec.defaultView === 'plate') {
        assert.ok(spec.plate, `Drill ${drill.drill_id} defaults to plate but has no plate`);
      }
    }
  });

  it('gives Day 39 Hill reaction drill (d_08_doctor) an exact Hill O2 SVG graph and Chloroplast + Hill plates', () => {
    const hill = getDrillVisual('d_08_doctor');
    assert.ok(hill);
    assert.equal(hill.defaultView, 'graph');
    assert.equal(hill.graphId, 'hill_o2');
    assert.ok(hill.plate);
    assert.equal(hill.plate.id, 'd2-chloroplast');
    assert.ok(hill.extraPlates && hill.extraPlates.length >= 2);
  });

  it('maps all 10 official 3AS National Program chapters to verified plate images and VisualAide concepts', () => {
    assert.equal(Object.keys(CHAPTER_PLATES).length, PROGRAM_CHAPTERS.length);
    assert.equal(Object.keys(VISUAL_AIDE_CONCEPTS).length, PROGRAM_CHAPTERS.length);
    for (const ch of PROGRAM_CHAPTERS) {
      const plates = getChapterPlates(ch.id);
      assert.ok(plates.length >= 1, `Chapter ${ch.id} has no plates`);
      const concepts = getVisualAideConcepts(ch.id);
      assert.ok(concepts.length >= 1, `Chapter ${ch.id} has no VisualAide concepts`);
      for (const c of concepts) {
        assert.ok(c.legendKeys.length >= 2, `Concept ${c.id} must have >= 2 legend keys`);
        assert.ok(c.captainHookDarija.length > 10, `Concept ${c.id} missing captain hook`);
      }
    }

    // Domain 1 chapters are richly populated with all 65 authentic uploaded plates
    assert.ok(getVisualAideConcepts('u1').length >= 11);
    assert.ok(getVisualAideConcepts('u2').length >= 8);
    assert.ok(getVisualAideConcepts('u3').length >= 7);
    assert.ok(getVisualAideConcepts('u4').length >= 10);
    assert.ok(getVisualAideConcepts('u5').length >= 2);

    // Every non-superseded Domain 1 uploaded plate is reachable inside VisualAide (primary or extraPlates).
    // The 6 red AI extraPlates below were intentionally retired from U1-U2 extraPlates and superseded by crisp textbook SVGs.
    const SUPERSEDED_RED_AI_PLATE_IDS = new Set([
      'u1-anagene-sequence',
      'u1-ribosome-70s',
      'u1-arnt-guide',
      'u1-amino-activation',
      'u2-twenty-amino-acids',
      'u2-peptide-formation',
    ]);
    const reachableIds = new Set<string>();
    const conceptsById = new Map<string, { linkedGraphId?: string }>();
    for (const id of ['u1', 'u2', 'u3', 'u4', 'u5'] as const) {
      for (const concept of getVisualAideConcepts(id)) {
        conceptsById.set(concept.id, concept);
        reachableIds.add(concept.plate.id);
        for (const extra of concept.extraPlates ?? []) {
          reachableIds.add(extra.id);
        }
      }
    }
    for (const plate of Object.values(DOMAIN1_UPLOADED_PLATES)) {
      if (SUPERSEDED_RED_AI_PLATE_IDS.has(plate.id)) continue;
      assert.ok(
        reachableIds.has(plate.id),
        `Uploaded Domain 1 plate not reachable in VisualAide: ${plate.id}`,
      );
    }
    assert.equal(conceptsById.get('va-u1-ribosome')?.linkedGraphId, 'ribosome_structure_svg');
    assert.equal(conceptsById.get('va-u2-levels')?.linkedGraphId, 'protein_four_levels_svg');
    assert.equal(conceptsById.get('va-u2-tertiary-bonds')?.linkedGraphId, 'protein_tertiary_bonds_svg');
    assert.equal(conceptsById.get('va-u2-amino-formula')?.linkedGraphId, 'peptide_bond_formation_svg');
    assert.equal(conceptsById.get('va-u2-amphoteric')?.linkedGraphId, 'amphoteric_alanine_ph_svg');

    // Domain 2 & 3 chapters remain richly populated with authentic uploaded plates
    assert.ok(getVisualAideConcepts('d2-photo').length >= 10);
    assert.ok(getVisualAideConcepts('d2-resp').length >= 8);
    assert.ok(getVisualAideConcepts('d2-bilan').length >= 3);
    assert.ok(getVisualAideConcepts('d3-plates').length >= 6);
    assert.ok(getVisualAideConcepts('d3-earth').length >= 4);
    assert.ok(getVisualAideConcepts('d3-struct').length >= 8);
  });

  it('maps every Manhadjiya evaluator preset and consigne topic to its exact scientific plate', () => {
    for (const preset of LAB_EVALUATOR_PRESETS) {
      const bundle = getManhadjiyaPresetPlate(preset.id);
      assert.ok(bundle.plate.url.startsWith('/assets/'), `Bad plate URL for preset ${preset.id}`);
    }
    assert.equal(
      getManhadjiyaPresetPlate('eval_rifa_text').plate.id,
      'u1-amanitin-curve',
    );
    assert.equal(
      getManhadjiyaPresetPlate('eval_photo_calvin').plate.id,
      'd2-photo-calvin-curves',
    );
    assert.equal(
      getManhadjiyaConsignePlate('حلّل منحنى APG و RuDP في حلقة كالفن').plate.id,
      'd2-photo-calvin-curves',
    );
    assert.equal(
      getManhadjiyaConsignePlate('فسّر دور الماء المحرّر في منطقة الغوص').plate.id,
      'd3-struct-subduction-water',
    );
    assert.equal(
      getManhadjiyaConsignePlate('بيّن آلية الاستنساخ وتأثير ألفا أمانيتين').plate.id,
      'u1-transcription-bubble',
    );
    assert.equal(
      getManhadjiyaConsignePlate('علّل نتائج الهجرة الكهربائية عند pH=6').plate.id,
      'u2-tertiary-bonds',
    );
    assert.equal(
      getManhadjiyaConsignePlate('اشرح دور جزيئات CMH واللمفاويات LT4 في المناعة').plate.id,
      'u4-immunity-cells',
    );
  });

  it('maps every Taalam flashcard, rapid quiz question, and bug hunter to a verified local plate', () => {
    for (const fc of FLASHCARDS) {
      const bundle = getTaalamItemPlate(fc.id, fc.unit_id);
      assert.ok(bundle.plate.url.startsWith('/assets/'), `Missing plate for flashcard ${fc.id}`);
    }
    for (const q of QUIZ_QUESTIONS) {
      const bundle = getTaalamItemPlate(q.id, q.unit_id);
      assert.ok(bundle.plate.url.startsWith('/assets/'), `Missing plate for quiz ${q.id}`);
    }
    for (const bug of BUG_HUNTERS) {
      const bundle = getTaalamItemPlate(bug.id, bug.unit_id);
      assert.ok(bundle.plate.url.startsWith('/assets/'), `Missing plate for bug ${bug.id}`);
    }
    // Check authentic 1-to-1 matches across Domain 1 (Units 1–5) & Domain 2 (Unit 6)
    assert.equal(getTaalamItemPlate('fc_u1_2', 'u1').plate.id, 'u1-arnt-guide');
    assert.equal(getTaalamItemPlate('q_u1_2', 'u1').plate.id, 'u1-polysome');
    assert.equal(getTaalamItemPlate('fc_u2_2', 'u2').plate.id, 'u2-electrophoresis-device');
    assert.equal(getTaalamItemPlate('q_u2_3', 'u2').plate.id, 'u2-sickle-cell-hemoglobin');
    assert.equal(getTaalamItemPlate('fc_u3_1', 'u3').plate.id, 'u3-enzyme-temp-exao');
    assert.equal(getTaalamItemPlate('q_u4_2', 'u4').plate.id, 'u4-cmh-hla-comparison');
    assert.equal(getTaalamItemPlate('q_u4_3', 'u4').plate.id, 'u4-vih-structure');
    assert.equal(getTaalamItemPlate('q_u5_2', 'u5').plate.id, 'u5-ligand-ion-channels');
    assert.equal(getTaalamItemPlate('q_u6_2', 'u6').plate.id, 'd2-photo-jagendorf');
    assert.equal(getTaalamItemPlate('fc_u6_2', 'u6').plate.id, 'd2-photo-calvin-curves');
  });

  it('verifies every single plate image file physically exists under /public with zero duplicate URLs', () => {
    const plateEntries = Object.values(SCIENTIFIC_PLATES);
    assert.ok(plateEntries.length >= 110, `Expected >= 110 curated plates, got ${plateEntries.length}`);
    const seenUrls = new Set<string>();
    const seenIds = new Set<string>();

    for (const plate of plateEntries) {
      assert.ok(!seenIds.has(plate.id), `Duplicate plate ID: ${plate.id}`);
      assert.ok(!seenUrls.has(plate.url), `Duplicate plate URL: ${plate.url}`);
      seenIds.add(plate.id);
      seenUrls.add(plate.url);

      assert.ok(
        plate.url.startsWith('/assets/'),
        `Plate URL must be a local /assets/... path, got: ${plate.url}`,
      );
      const diskPath = path.join(PUBLIC_DIR, plate.url.replace(/^\//, ''));
      assert.ok(
        fs.existsSync(diskPath),
        `Referenced plate image does not exist on disk: ${diskPath}`,
      );
    }

    for (const spec of Object.values(DRILL_VISUAL_MAP)) {
      const plates = [spec.plate, ...(spec.extraPlates ?? [])].filter(Boolean);
      for (const p of plates) {
        if (!p) continue;
        const diskPath = path.join(PUBLIC_DIR, p.url.replace(/^\//, ''));
        assert.ok(fs.existsSync(diskPath), `Drill plate missing on disk: ${diskPath}`);
      }
    }
  });
});
