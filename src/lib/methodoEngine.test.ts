import test from 'node:test';
import assert from 'node:assert/strict';

import {
  CHECKLISTS,
  DRILL_MAP,
  LAB_EVALUATOR_PRESETS,
  QUICK_RESTITUTION_VERBS,
  ROADMAP_DAYS,
  ROADMAP_STAGES,
  TOTAL_BAC_DAYS,
  WEEKLY_CHECKPOINTS,
  createInitialUserState,
  decomposeBacInstruction,
  evaluateTwoLayerAnswer,
  formatClock,
  getDaysRemainingToBac,
  getFadingModeForDay,
  getStageForDay,
  getWeakestChecklists,
  getWeeklyCheckpointForDay,
  getWeeklyCheckpointProgress,
  recordDayCompletion,
} from './methodoEngine.ts';
import { PROGRAM_CHAPTERS } from '../data/nationalProgramData.ts';

test('JSON collections integrity: 7 checklists, 100 roadmap days, 100% coverage of all 3 national domains & 10 chapters', () => {
  assert.equal(CHECKLISTS.length, 7);
  assert.equal(QUICK_RESTITUTION_VERBS.length, 4);
  assert.equal(TOTAL_BAC_DAYS, 100);
  assert.equal(ROADMAP_DAYS.length, 100);
  assert.equal(ROADMAP_STAGES.length, 4);

  const coveredChapters = new Set<string>();
  const coveredDomains = new Set<string>();

  for (let i = 0; i < 100; i += 1) {
    const d = ROADMAP_DAYS[i];
    assert.equal(d.day, i + 1);
    assert.equal(d.mode, getFadingModeForDay(d.day));
    assert.equal(d.stage, getStageForDay(d.day));
    assert.ok(DRILL_MAP[d.drill_id], `Missing drill payload for day ${d.day}: ${d.drill_id}`);
    coveredChapters.add(d.chapterId);
    coveredDomains.add(d.domainId);
  }

  // Every official 3AS Sciences Expérimentales chapter & domain must appear in the 100-day roadmap
  for (const ch of PROGRAM_CHAPTERS) {
    assert.ok(coveredChapters.has(ch.id), `Chapter ${ch.id} missing from 100-day roadmap`);
    assert.ok(
      DRILL_MAP[ch.relatedDrillId],
      `Chapter ${ch.id} relatedDrillId "${ch.relatedDrillId}" missing from DRILL_MAP`,
    );
  }
  assert.ok(coveredDomains.has('d1'));
  assert.ok(coveredDomains.has('d2'));
  assert.ok(coveredDomains.has('d3'));

  // 4 Milestone BAC Boss days match official BAC durations: 45m / 75m / 75m / 120m
  assert.equal(ROADMAP_DAYS[34].drill_type, 'weekly_boss');
  assert.equal(ROADMAP_DAYS[34].est_sec, 45 * 60);
  assert.equal(ROADMAP_DAYS[59].drill_type, 'weekly_boss');
  assert.equal(ROADMAP_DAYS[59].est_sec, 75 * 60);
  assert.equal(ROADMAP_DAYS[84].drill_type, 'weekly_boss');
  assert.equal(ROADMAP_DAYS[84].est_sec, 75 * 60);
  assert.equal(ROADMAP_DAYS[99].drill_type, 'weekly_boss');
  assert.equal(ROADMAP_DAYS[99].est_sec, 120 * 60);
});

test('Weekly checkpoints span every 7th day (Days 7..98) plus Final BAC Day 100 and grant bonus radar points', () => {
  assert.equal(WEEKLY_CHECKPOINTS.length, 15);
  assert.deepEqual(
    WEEKLY_CHECKPOINTS.map((c) => c.day),
    [7, 14, 21, 28, 35, 42, 49, 56, 63, 70, 77, 84, 91, 98, 100],
  );

  for (const d of ROADMAP_DAYS) {
    assert.equal(d.week, Math.ceil(d.day / 7));
    const cp = getWeeklyCheckpointForDay(d.day);
    if (d.is_weekly_checkpoint) {
      assert.ok(cp, `Expected checkpoint meta for day ${d.day}`);
      assert.equal(d.checkpoint_meta?.week_number, d.week);
      assert.ok((d.checkpoint_meta?.bonus_radar_pts ?? 0) >= 5);
    } else {
      assert.equal(cp, null);
    }
  }

  assert.equal(getWeeklyCheckpointForDay(35)?.kind, 'milestone_boss');
  assert.equal(getWeeklyCheckpointForDay(100)?.kind, 'final_bac');

  // Checkpoint progress tracking + bonus radar mastery points
  const s0 = createInitialUserState();
  const p0 = getWeeklyCheckpointProgress(s0);
  assert.equal(p0.completed, 0);
  assert.equal(p0.total, 15);
  assert.equal(p0.nextCheckpoint.day, 7);
  assert.equal(p0.daysUntilNext, 6);

  // Regular day (Day 1, chk_analyse) vs Checkpoint day (Day 7, chk_hypothesis) at same 1.0 accuracy
  const afterRegular = recordDayCompletion(s0, 1, 1.0, '2026-03-01');
  const afterCheckpoint = recordDayCompletion(s0, 7, 1.0, '2026-03-07');
  const regularGain = afterRegular.radar_scores.chk_analyse - s0.radar_scores.chk_analyse;
  const checkpointGain = afterCheckpoint.radar_scores.chk_hypothesis - s0.radar_scores.chk_hypothesis;
  assert.equal(checkpointGain, regularGain + 5);

  const pAfter7 = getWeeklyCheckpointProgress(afterCheckpoint);
  assert.equal(pAfter7.completed, 1);
  assert.deepEqual(pAfter7.passedWeeks, [1]);
  assert.equal(pAfter7.nextCheckpoint.day, 14);
});

test('100-day countdown & fading modes transition cleanly at Day 36 (Rayons X) and Day 76 (BAC Real)', () => {
  assert.equal(getDaysRemainingToBac(0), 100);
  assert.equal(getDaysRemainingToBac(35), 65);
  assert.equal(getDaysRemainingToBac(100), 0);
  assert.equal(getFadingModeForDay(1), 'gps');
  assert.equal(getFadingModeForDay(35), 'gps');
  assert.equal(getFadingModeForDay(36), 'xray');
  assert.equal(getFadingModeForDay(75), 'xray');
  assert.equal(getFadingModeForDay(76), 'bac_real');
  assert.equal(getFadingModeForDay(100), 'bac_real');

  const s0 = createInitialUserState();
  const s1 = recordDayCompletion(s0, 1, 1.0, '2026-03-01');

  assert.deepEqual(s1.completed_days, [1]);
  assert.equal(s1.streak_days, 1);
  assert.equal(s1.total_active_days, 1);
  assert.equal(s1.current_day, 2);
  assert.equal(s1.active_fading_mode, 'gps');
  assert.ok(s1.radar_scores.chk_analyse > s0.radar_scores.chk_analyse);

  // Completing days 1..35 unlocks Rayons X mode at Day 36
  let cur = s1;
  for (let d = 2; d <= 35; d += 1) {
    const iso = new Date(Date.UTC(2026, 2, d)).toISOString().slice(0, 10);
    cur = recordDayCompletion(cur, d, 0.9, iso);
  }
  assert.equal(cur.current_day, 36);
  assert.equal(cur.active_fading_mode, 'xray');

  // Completing days 36..75 unlocks BAC Real mode at Day 76
  for (let d = 36; d <= 75; d += 1) {
    const iso = new Date(Date.UTC(2026, 2, d)).toISOString().slice(0, 10);
    cur = recordDayCompletion(cur, d, 0.9, iso);
  }
  assert.equal(cur.current_day, 76);
  assert.equal(cur.active_fading_mode, 'bac_real');
});

test('Day 96 adaptive weakest-2 boosts the two lowest radar gauges', () => {
  const s = createInitialUserState();
  s.radar_scores = {
    chk_analyse: 90,
    chk_interpret: 85,
    chk_compare: 80,
    chk_hypothesis: 40,
    chk_complex_validate: 88,
    chk_scientific_text: 92,
    chk_schema: 35,
  };
  const weakest = getWeakestChecklists(s.radar_scores, 2);
  assert.deepEqual(
    weakest.map((w) => w.id),
    ['chk_schema', 'chk_hypothesis'],
  );

  const after96 = recordDayCompletion(s, 96, 1.0, '2026-06-05');
  assert.ok(after96.radar_scores.chk_schema > 35);
  assert.ok(after96.radar_scores.chk_hypothesis > 40);
});

test('2-Layer Automated Grader catches high science / low methodology (Sarin 12/20 vs 18/20) and covers Domains 1, 2 & 3', () => {
  assert.ok(LAB_EVALUATOR_PRESETS.length >= 5, 'Should include presets for Domains 1, 2, and 3');

  const preset = LAB_EVALUATOR_PRESETS[0]; // Sarin GB
  const weakEval = evaluateTwoLayerAnswer(
    preset.sample_weak_ar,
    preset.checklist_id,
    preset.expected_entities,
  );
  const strongEval = evaluateTwoLayerAnswer(
    preset.sample_strong_ar,
    preset.checklist_id,
    preset.expected_entities,
  );

  assert.ok(weakEval.science_score_10 >= 8, 'Weak Sarin copy knows the biology facts');
  assert.ok(weakEval.methodology_score_10 < strongEval.methodology_score_10);
  assert.equal(strongEval.methodology_score_10, 10);
  assert.equal(strongEval.science_score_10, 10);

  // Verify Domain 2 (Calvin cycle) and Domain 3 (Earth P/S waves) strong models pass cleanly
  const photoPreset = LAB_EVALUATOR_PRESETS.find((p) => p.id === 'eval_photo_calvin');
  const earthPreset = LAB_EVALUATOR_PRESETS.find((p) => p.id === 'eval_earth_ps');
  assert.ok(photoPreset, 'Missing Domain 2 Calvin cycle Lab preset');
  assert.ok(earthPreset, 'Missing Domain 3 Earth P/S waves Lab preset');

  const photoStrong = evaluateTwoLayerAnswer(
    photoPreset.sample_strong_ar,
    photoPreset.checklist_id,
    photoPreset.expected_entities,
  );
  assert.equal(photoStrong.science_score_10, 10);
  assert.ok(photoStrong.methodology_score_10 >= 8);

  const earthStrong = evaluateTwoLayerAnswer(
    earthPreset.sample_strong_ar,
    earthPreset.checklist_id,
    earthPreset.expected_entities,
  );
  assert.equal(earthStrong.science_score_10, 10);
  assert.ok(earthStrong.methodology_score_10 >= 8);
});

test('2-Layer Automated Grader detects INTERPRET_IN_ANALYSE trap and numbers in conclusion', () => {
  const preset = LAB_EVALUATOR_PRESETS[1]; // Respiration analysis
  const bad = evaluateTwoLayerAnswer(
    preset.sample_weak_ar,
    preset.checklist_id,
    preset.expected_entities,
  );
  assert.ok(bad.traps_detected.includes('INTERPRET_IN_ANALYSE'));
  assert.ok(bad.traps_detected.includes('NUMBERS_IN_CONCLUSION'));

  const good = evaluateTwoLayerAnswer(
    preset.sample_strong_ar,
    preset.checklist_id,
    preset.expected_entities,
  );
  assert.equal(good.traps_detected.length, 0);
  assert.equal(good.methodology_score_10, 10);
});

test('Consigne Decomposer routes Arabic BAC instructions to the right checklist', () => {
  const d1 = decomposeBacInstruction('باستغلالك للوثيقة (2)، اشرح آلية تأثير السارين وصادق على الفرضية.');
  assert.equal(d1.detected_checklist.id, 'chk_complex_validate');
  assert.equal(d1.is_open_task, true);

  const d2 = decomposeBacInstruction('حلّل منحنى تغيّر تركيز الأكسجين بدلالة الزمن.');
  assert.equal(d2.detected_checklist.id, 'chk_analyse');
  assert.equal(d2.is_open_task, false);

  const d3 = decomposeBacInstruction('اكتب نصاً علمياً تبيّن فيه مراحل الترجمة.');
  assert.equal(d3.detected_checklist.id, 'chk_scientific_text');

  assert.equal(formatClock(2700), '45:00');
  assert.equal(formatClock(7200), '2:00:00');
});

test('Item 2: Grader enforces real measurement units, caps keyword-soup, exposes honest disclaimer & Paper Schema mode', () => {
  // Bare digits + 'بدلالة' without a real unit must trigger MISSING_UNIT
  const noRealUnit = evaluateTwoLayerAnswer(
    'يمثل المنحنى تغيرات التركيز بدلالة الزمن حيث نلاحظ ارتفاعه من 1 إلى 5 ثم ثباته. ومنه نستنتج تأثير العامل.',
    'chk_analyse',
    [{ label_ar: 'التركيز', synonyms: ['التركيز'] }],
  );
  assert.ok(
    noRealUnit.traps_detected.includes('MISSING_UNIT'),
    'Bare digits without a real measurement unit must trigger MISSING_UNIT',
  );

  // Disguised interpretation ('وهذا يدل على') inside pure analysis must trigger INTERPRET_IN_ANALYSE
  const disguisedInterp = evaluateTwoLayerAnswer(
    'يمثل المنحنى تغيرات التركيز (و.إ) بدلالة الزمن حيث نلاحظ ارتفاعه إلى 5 و.إ وهذا يدل على نشاط الإنزيم. ومنه نستنتج فعاليته.',
    'chk_analyse',
    [{ label_ar: 'الإنزيم', synonyms: ['الإنزيم'] }],
  );
  assert.ok(
    disguisedInterp.traps_detected.includes('INTERPRET_IN_ANALYSE'),
    'Disguised interpretation ("وهذا يدل على") must be caught inside pure analysis',
  );

  // Anti-keyword-soup guard: ultra-short (< 8 words) answers cannot score > 5/10
  const soup = evaluateTwoLayerAnswer('لأن الإنزيم AChE مثبط.', 'chk_interpret', [
    { label_ar: 'AChE', synonyms: ['ache'] },
  ]);
  assert.ok(soup.methodology_score_10 <= 5);
  assert.ok(soup.traps_detected.includes('TOO_BRIEF_STRUCTURAL'));

  // Paper Schema preset sets is_paper_schema_mode and attaches official indicator rubric
  const paperPreset = LAB_EVALUATOR_PRESETS.find((p) => p.id === 'eval_paper_schema_part3');
  assert.ok(paperPreset, 'Missing eval_paper_schema_part3 preset');
  const paperEval = evaluateTwoLayerAnswer(
    paperPreset.sample_strong_ar,
    paperPreset.checklist_id,
    paperPreset.expected_entities,
  );
  assert.equal(paperEval.is_paper_schema_mode, true);
  assert.ok(paperEval.honest_disclaimer_ar.includes('الورقة'));
  assert.ok(paperEval.official_indicators.length >= 4);
});

test('Item 3: 26-verb Decomposer handles dual consignes, distinct verbs (استخرج/ميّز/احسب), and chameleon context', () => {
  // Dual consigne in reading order: حلّل ... ثم اقترح فرضية
  const dual = decomposeBacInstruction('حلّل المنحنى (أ) ثم اقترح فرضية تفسّر سبب التوقف.');
  assert.equal(dual.is_dual_consigne, true);
  assert.equal(dual.detected_verbs.length, 2);
  assert.equal(dual.detected_verbs[0].verb_ar, 'حلّل');
  assert.equal(dual.detected_verbs[1].verb_ar, 'اقترح فرضية');

  // Distinct verb 'استخرج' is NOT flattened into 'حلّل'
  const extract = decomposeBacInstruction('استخرج شروط عمل الإنزيم من الوثيقة (1).');
  assert.equal(extract.detected_verbs[0]?.verb_ar, 'استخرج');
  assert.equal(extract.is_open_task, false);

  // Distinct verb 'احسب' alerts on the -6 nucleotides rule for mature functional proteins
  const calc = decomposeBacInstruction('احسب عدد الأحماض الأمينية في البروتين الوظيفي الناضج.');
  assert.equal(calc.detected_verbs[0]?.verb_ar, 'احسب');
  assert.ok(calc.steps_to_execute.some((s) => s.includes('6')));

  // Chameleon verb 'اشرح' adapts cleanly based on docAlreadyExploited
  const chameleonNew = decomposeBacInstruction('اشرح آلية تأثير الدواء انطلاقاً من الوثيقة 1.', {
    docAlreadyExploited: false,
  });
  assert.equal(chameleonNew.is_context_dependent, true);
  assert.equal(chameleonNew.is_open_task, true);

  const chameleonReused = decomposeBacInstruction('اشرح آلية تأثير الدواء انطلاقاً من الوثيقة 1.', {
    docAlreadyExploited: true,
  });
  assert.equal(chameleonReused.is_context_dependent, true);
  assert.equal(chameleonReused.is_open_task, false);
  assert.ok(chameleonReused.non_repetition_note_ar && chameleonReused.non_repetition_note_ar.length > 10);
});

test('Lot 1 ONEC fixes: flags vague يؤثر, honors optional steps, and cleans pure فسّر presets', () => {
  // 1) chk_hypothesis no longer accepts bare يؤثر as a valid directional connector & flags VAGUE_AFFECT_VERB
  const vagueHyp = evaluateTwoLayerAnswer(
    'انطلاقاً من معطيات الوثيقة (1) نقترح الفرضية التالية: الدواء يؤثر على البروتين في الخلية.',
    'chk_hypothesis',
    [{ label_ar: 'البروتين', synonyms: ['البروتين'] }],
  );
  assert.ok(
    vagueHyp.traps_detected.includes('VAGUE_AFFECT_VERB'),
    'Bare يؤثر in hypothesis must trigger VAGUE_AFFECT_VERB',
  );
  assert.ok(vagueHyp.darija_summary.includes('يؤثر'));

  // Directional verb passes cleanly without VAGUE_AFFECT_VERB
  const directionalHyp = evaluateTwoLayerAnswer(
    'انطلاقاً من معطيات الوثيقة (1) نقترح الفرضية التالية: يثبّط الدواء نشاط إنزيم ARN بوليميراز على مستوى الاستنساخ.',
    'chk_hypothesis',
    [{ label_ar: 'ARN بوليميراز', synonyms: ['بوليميراز'] }],
  );
  assert.ok(!directionalHyp.traps_detected.includes('VAGUE_AFFECT_VERB'));
  assert.equal(directionalHyp.methodology_score_10, 10);

  // 2) Optional step an_3 ('كلما') absent from a complete analysis must NOT fail or penalize methodology_score_10
  const analyseWithoutOptional = evaluateTwoLayerAnswer(
    'تمثل الوثيقة تغيّرات نسبة دمج اللوسين (%) بدلالة تركيز الدواء. حيث نلاحظ انخفاض نسبة الدمج من 100% إلى 10% عند التركيز المرتفع. ومنه نستنتج أن الدواء يثبّط الترجمة.',
    'chk_analyse',
    [{ label_ar: 'الترجمة', synonyms: ['الترجمة'] }],
  );
  const optStep = analyseWithoutOptional.step_results.find((s) => s.step_id === 'an_3');
  assert.ok(optStep && optStep.passed, 'Optional step an_3 must not fail when absent');
  assert.equal(analyseWithoutOptional.methodology_score_10, 10);

  // 3) Pure فسّر presets eval_earth_ps and eval_silver_amylase_trp58 no longer end with "ومنه نستنتج"
  const earth = LAB_EVALUATOR_PRESETS.find((p) => p.id === 'eval_earth_ps')!;
  const amylase = LAB_EVALUATOR_PRESETS.find((p) => p.id === 'eval_silver_amylase_trp58')!;
  assert.ok(!earth.sample_strong_ar.includes('ومنه نستنتج'));
  assert.ok(!amylase.sample_strong_ar.includes('ومنه نستنتج'));
  assert.equal(
    evaluateTwoLayerAnswer(earth.sample_strong_ar, earth.checklist_id, earth.expected_entities)
      .methodology_score_10,
    10,
  );
  assert.equal(
    evaluateTwoLayerAnswer(amylase.sample_strong_ar, amylase.checklist_id, amylase.expected_entities)
      .methodology_score_10,
    10,
  );

  // 4) Checklists contain explicit ONEC notes for chk_interpret & chk_scientific_text
  const chkInterpret = CHECKLISTS.find((c) => c.id === 'chk_interpret')!;
  const chkSciText = CHECKLISTS.find((c) => c.id === 'chk_scientific_text')!;
  assert.ok(chkInterpret.methodo_note_ar?.includes('لا يحتاج إلى استنتاج'));
  assert.ok(chkSciText.methodo_note_ar?.includes('لا تُحلّل الوثيقة'));
  assert.ok(
    chkSciText.steps.some((s) => s.step_id === 'st_2_normal_abnormal' && s.optional === true),
  );
});

