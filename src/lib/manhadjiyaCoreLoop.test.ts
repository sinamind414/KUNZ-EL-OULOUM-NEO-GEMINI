import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCoreLoopSkills,
  evaluateCoreLoopCriteria,
  CORE_LOOP_TOTAL_SKILLS,
  type CoreLoopExercise,
} from './manhadjiyaCoreLoop';

const skills = buildCoreLoopSkills();
const exercises: CoreLoopExercise[] = skills.flatMap((skill) => skill.exercises);

test('Manhadjiya core loop — 8 compétences, 30 IDs uniques, contexte ≥ 60 caractères et corrigé non vide', () => {
  assert.equal(skills.length, 8);
  assert.equal(CORE_LOOP_TOTAL_SKILLS, 8);
  assert.equal(exercises.length, 30);

  const ids = exercises.map((exercise) => exercise.id);
  assert.equal(new Set(ids).size, 30, 'Aucun ID ne doit être réutilisé entre deux compétences');

  for (const exercise of exercises) {
    assert.ok(
      exercise.contextAr.trim().length >= 60,
      `Contexte trop court pour ${exercise.id} (${exercise.contextAr.trim().length} car.)`,
    );
    assert.ok(
      exercise.modelAnswerAr.trim().length > 0,
      `Corrigé vide pour ${exercise.id}`,
    );
    assert.ok(
      exercise.criteria.length >= 2,
      `Grille de critères absente pour ${exercise.id}`,
    );
  }

  const problemSkill = skills.find((skill) => skill.id === 'problem');
  assert.ok(problemSkill, 'La compétence #5 « صياغة مشكل علمي » doit exister');
  const pkd = problemSkill.exercises.find((exercise) => exercise.id === 'case_pkd_part1');
  assert.ok(pkd, 'case_pkd_part1 doit remplacer sol-u5-sarin-gb');
  assert.ok(pkd.visual, 'case_pkd_part1 doit exposer son vrai document visuel');
  assert.ok(
    !exercises.some((exercise) => exercise.id === 'sol-u5-sarin-gb'),
    'sol-u5-sarin-gb ne doit plus être utilisé',
  );
});

test('Manhadjiya core loop — rater le critère « فخ » bloque « مُتقنة » même à 75 % (3/4)', () => {
  const fourCriteriaWithTrap = exercises.find(
    (exercise) =>
      exercise.criteria.length === 4 && exercise.criteria.some((criterion) => criterion.isTrap),
  );
  assert.ok(fourCriteriaWithTrap, 'Il faut au moins un exercice à 4 critères dont un « فخ »');

  const criteria = fourCriteriaWithTrap.criteria;
  const trap = criteria.find((criterion) => criterion.isTrap);
  assert.ok(trap, 'Critère « فخ » introuvable');
  const nonTrap = criteria.filter((criterion) => !criterion.isTrap);
  assert.equal(nonTrap.length, 3);

  // 3/4 critères validés SANS le critère « فخ » → 75 % mais pas مُتقنة.
  const withoutTrap: Record<string, boolean> = {};
  for (const criterion of nonTrap) withoutTrap[criterion.id] = true;
  const failed = evaluateCoreLoopCriteria(criteria, withoutTrap);
  assert.equal(failed.score, 75);
  assert.equal(failed.trapOk, false);
  assert.equal(failed.mastered, false);

  // 3/4 critères validés AVEC le critère « فخ » → 75 % et مُتقنة.
  const withTrap: Record<string, boolean> = { [trap.id]: true };
  for (const criterion of nonTrap.slice(0, 2)) withTrap[criterion.id] = true;
  const passed = evaluateCoreLoopCriteria(criteria, withTrap);
  assert.equal(passed.score, 75);
  assert.equal(passed.trapOk, true);
  assert.equal(passed.mastered, true);
});

test('Manhadjiya core loop — chaque micro_tick contient au moins 1 distracteur issu d’un vrai piège', () => {
  const microTicks = exercises.filter(
    (exercise) => exercise.quickCheck.kind === 'micro_tick',
  );
  assert.ok(microTicks.length > 0, 'Aucun exercice micro_tick trouvé');

  for (const exercise of microTicks) {
    const { itemsAr, distractorsAr } = exercise.quickCheck;
    assert.ok(Array.isArray(itemsAr) && itemsAr.length > 0, `Items manquants pour ${exercise.id}`);
    assert.ok(
      Array.isArray(distractorsAr) && distractorsAr.length >= 1,
      `Aucun distracteur pour ${exercise.id}`,
    );
    assert.ok(
      exercise.trapAr.trim().length > 0,
      `Piège réel manquant pour ${exercise.id}`,
    );
    for (const distractor of distractorsAr) {
      assert.ok(
        !itemsAr.includes(distractor),
        `Le distracteur de ${exercise.id} ne doit pas être un item valide`,
      );
      assert.ok(distractor.trim().length > 0, `Distracteur vide pour ${exercise.id}`);
    }
  }
});
