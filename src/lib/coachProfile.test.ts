// src/lib/coachProfile.test.ts
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  COACH_BAC_TARGET_OPTIONS,
  COACH_DAILY_MINUTES_OPTIONS,
  COACH_LEVEL_OPTIONS,
  COACH_PROFILE_STORAGE_KEY,
  COACH_UNIT_OPTIONS,
  buildDailyCoachPlan,
  createDefaultCoachProfile,
  createEmptyDailyStepProgress,
  getCoachLevelLabelAr,
  getCoachPlanStepCount,
  getCoachStepTaalamMode,
  getLocalDateKey,
  isProgramChapterId,
  orderCoachUnitIds,
  resolveStudiedUnits,
  sanitizeCoachProfile,
  sanitizeDailyStepProgress,
  toTaalamUnitId,
  toggleDailyStepCompletion,
  type CoachProfile,
} from './coachProfile';
import { PROGRAM_CHAPTERS } from '../data/nationalProgramData';
import { getFlashcardIdsForUnit } from './cahierMeta';
import { CHAPTER_TO_OFFICIAL_UNIT_NUM } from './programUnitMap';

function makeProfile(overrides: Partial<CoachProfile> = {}): CoachProfile {
  return {
    ...createDefaultCoachProfile(),
    onboardingCompleted: true,
    studiedUnitIds: ['u1'],
    ...overrides,
  };
}

describe('coachProfile — profil & unités officielles', () => {
  it('aligne les IDs d’unités sur les 11 chapitres réels du programme', () => {
    const chapterIds = PROGRAM_CHAPTERS.map((chapter) => chapter.id);
    assert.deepEqual(
      COACH_UNIT_OPTIONS.map((unit) => unit.id),
      chapterIds,
      'Les options du wizard doivent être exactement les IDs de PROGRAM_CHAPTERS',
    );
    assert.equal(COACH_UNIT_OPTIONS.length, 11);
    for (const option of COACH_UNIT_OPTIONS) {
      assert.ok(option.titleAr.trim().length > 3, `Titre arabe vide pour ${option.id}`);
      assert.ok(option.shortAr.trim().length > 1, `Titre court vide pour ${option.id}`);
      assert.equal(option.officialUnitNumber, CHAPTER_TO_OFFICIAL_UNIT_NUM[option.id]);
    }
    assert.ok(isProgramChapterId('d2-photo'));
    assert.ok(!isProgramChapterId('u99'));
    assert.ok(!isProgramChapterId('d1'));
    assert.ok(!isProgramChapterId(null));
  });

  it('expose les 3 niveaux, 4 objectifs Bac et 3 budgets de temps demandés', () => {
    assert.deepEqual(
      COACH_LEVEL_OPTIONS.map((option) => option.id),
      ['weak', 'average', 'strong'],
    );
    assert.deepEqual(
      COACH_BAC_TARGET_OPTIONS.map((option) => option.value),
      [12, 14, 16, 18],
    );
    assert.deepEqual(
      COACH_DAILY_MINUTES_OPTIONS.map((option) => option.value),
      [15, 30, 45],
    );
    for (const level of ['weak', 'average', 'strong'] as const) {
      assert.ok(getCoachLevelLabelAr(level).length >= 3);
    }
  });

  it('pré-coche l’unité 1 par défaut et utilise une clé localStorage versionnée', () => {
    const profile = createDefaultCoachProfile();
    assert.deepEqual(profile.studiedUnitIds, ['u1']);
    assert.equal(profile.onboardingCompleted, false);
    assert.equal(COACH_PROFILE_STORAGE_KEY, 'coach_sina_profile_v1');
  });

  it('sanitizeCoachProfile récupère des entrées corrompues ou inconnues', () => {
    const fromGarbage = sanitizeCoachProfile('not-an-object');
    assert.deepEqual(fromGarbage, createDefaultCoachProfile());

    const cleaned = sanitizeCoachProfile({
      studiedUnitIds: ['d2-resp', 'nope', 'u1', 'u1', 42, 'd3-plates'],
      currentLevel: 'genius',
      bacTargetScore: 17,
      dailyMinutes: 99,
      onboardingCompleted: 'yes',
    });
    assert.deepEqual(cleaned.studiedUnitIds, ['u1', 'd2-resp', 'd3-plates']);
    assert.equal(cleaned.currentLevel, 'average');
    assert.equal(cleaned.bacTargetScore, 14);
    assert.equal(cleaned.dailyMinutes, 30);
    assert.equal(cleaned.onboardingCompleted, false);

    const emptyChecked = sanitizeCoachProfile({
      studiedUnitIds: [],
      currentLevel: 'strong',
      bacTargetScore: 18,
      dailyMinutes: 45,
      onboardingCompleted: true,
    });
    // Un choix explicitement vidé reste vide : aucune unité inventée.
    assert.deepEqual(emptyChecked.studiedUnitIds, []);
    assert.equal(emptyChecked.currentLevel, 'strong');
    assert.equal(emptyChecked.bacTargetScore, 18);
    assert.equal(emptyChecked.dailyMinutes, 45);
    assert.equal(emptyChecked.onboardingCompleted, true);
  });

  it('orderCoachUnitIds remet les unités dans l’ordre officiel sans doublon', () => {
    assert.deepEqual(
      orderCoachUnitIds(['d3-earth', 'u1', 'd3-earth', 'd2-photo', 'u5']),
      ['u1', 'u5', 'd2-photo', 'd3-earth'],
    );
  });
});

describe('buildDailyCoachPlan — routage par niveau', () => {
  it('weak : Cours/Résumé -> Flashcards -> QCM de base', () => {
    const plan = buildDailyCoachPlan(makeProfile({ currentLevel: 'weak' }), {});
    assert.equal(plan.status, 'ready');
    assert.deepEqual(
      plan.steps.map((step) => step.action),
      ['lesson', 'flashcards', 'qcm'],
    );
    assert.ok(plan.steps.every((step) => step.target.chapterId === 'u1'));
    assert.equal(plan.totalMinutes, 30);
    assert.equal(plan.targetUnitId, 'u1');
    assert.ok(plan.reasonAr.length > 20);
    // Aucun pas méthode / rappel pour un élève faible.
    assert.ok(!plan.steps.some((step) => step.action === 'methodo'));
  });

  it('average : Boucle méthodologie -> QCM/document -> Rappel actif', () => {
    const plan = buildDailyCoachPlan(makeProfile({ currentLevel: 'average' }), {});
    assert.deepEqual(
      plan.steps.map((step) => step.action),
      ['methodo', 'qcm', 'recall'],
    );
  });

  it('strong : Rappel espacé dû -> Exercice type Bac -> Consolidation rapide', () => {
    const plan = buildDailyCoachPlan(
      makeProfile({ currentLevel: 'strong', studiedUnitIds: ['u1', 'u4'] }),
      { dueRecallUnitIds: ['u4'] },
    );
    assert.deepEqual(
      plan.steps.map((step) => step.action),
      ['recall', 'bac_drill', 'flashcards'],
    );
    // La révision due est ciblée en priorité, même si u4 a une maîtrise moyenne.
    assert.equal(plan.targetUnitId, 'u4');
    assert.equal(plan.hasDueRecall, true);
    assert.ok(plan.reasonAr.includes('u4') === false, 'La raison utilise le titre court, pas l’id');
  });

  it('produit un routage strictement différent pour les 3 niveaux', () => {
    const weak = buildDailyCoachPlan(makeProfile({ currentLevel: 'weak' }), {});
    const average = buildDailyCoachPlan(makeProfile({ currentLevel: 'average' }), {});
    const strong = buildDailyCoachPlan(makeProfile({ currentLevel: 'strong' }), {});
    const signatures = [weak, average, strong].map((plan) =>
      plan.steps.map((step) => step.action).join('>'),
    );
    assert.equal(new Set(signatures).size, 3);
  });

  it('n’émet JAMAIS une unité non cochée (même avec maîtrise 0 ou rappel dû)', () => {
    const profile = makeProfile({
      studiedUnitIds: ['u2', 'd2-resp'],
      currentLevel: 'strong',
    });
    const plan = buildDailyCoachPlan(profile, {
      unitMasteryPct: { u1: 0, u3: 0, u2: 80, 'd2-resp': 65 },
      dueRecallUnitIds: ['u1', 'u4', 'u5', 'd3-plates'],
    });
    assert.equal(plan.targetUnitId, 'd2-resp');
    assert.equal(plan.hasDueRecall, false, 'Un rappel dû non étudié est ignoré');
    for (const step of plan.steps) {
      assert.ok(
        profile.studiedUnitIds.includes(step.target.chapterId),
        `Étape hors périmètre étudié : ${step.target.chapterId}`,
      );
      assert.equal(step.target.domainId, 'd2');
    }
  });

  it('choisit l’unité étudiée la plus faible en priorité', () => {
    const plan = buildDailyCoachPlan(
      makeProfile({ studiedUnitIds: ['u1', 'u2', 'u3'], currentLevel: 'weak' }),
      { unitMasteryPct: { u1: 70, u2: 25, u3: 55 } },
    );
    assert.equal(plan.targetUnitId, 'u2');
    assert.equal(plan.targetDomainId, 'd1');
  });

  it('respecte le périmètre de filière (allowedUnitIds) sans fuiter hors filière', () => {
    const profile = makeProfile({ studiedUnitIds: ['u1', 'd2-resp', 'd3-earth'] });
    const studied = resolveStudiedUnits(profile, { allowedUnitIds: ['u1', 'u2', 'u3', 'u4'] });
    assert.deepEqual(studied, ['u1']);

    const plan = buildDailyCoachPlan(profile, { allowedUnitIds: ['u1', 'u2', 'u3', 'u4'] });
    assert.equal(plan.targetUnitId, 'u1');

    // Aucune unité commune -> fallback propre, aucune étape inventée.
    const none = buildDailyCoachPlan(
      makeProfile({ studiedUnitIds: ['d2-photo'] }),
      { allowedUnitIds: ['u1', 'u2'] },
    );
    assert.equal(none.status, 'needs_onboarding');
    assert.equal(none.targetUnitId, null);
    assert.deepEqual(none.steps, []);
    assert.equal(none.totalMinutes, 0);
  });

  it('fallback propre quand studiedUnitIds est vide', () => {
    const plan = buildDailyCoachPlan(
      makeProfile({ studiedUnitIds: [], currentLevel: 'weak' }),
      {},
    );
    assert.equal(plan.status, 'needs_onboarding');
    assert.equal(plan.targetUnitId, null);
    assert.equal(plan.targetUnitTitleAr, '');
    assert.equal(plan.steps.length, 0);
    assert.equal(plan.totalMinutes, 0);
    assert.ok(plan.reasonAr.length > 10);
    // Le niveau et l’objectif restent affichables.
    assert.equal(plan.level, 'weak');
    assert.equal(plan.bacTargetScore, 14);
  });

  it('15 min => 2 micro-étapes, 30/45 min => 3 micro-étapes, temps total conservé', () => {
    assert.equal(getCoachPlanStepCount(15), 2);
    assert.equal(getCoachPlanStepCount(30), 3);
    assert.equal(getCoachPlanStepCount(45), 3);

    for (const level of ['weak', 'average', 'strong'] as const) {
      for (const minutes of [15, 30, 45] as const) {
        const plan = buildDailyCoachPlan(
          makeProfile({ currentLevel: level, dailyMinutes: minutes }),
          {},
        );
        const expectedCount = minutes === 15 ? 2 : 3;
        assert.equal(plan.steps.length, expectedCount, `${level}/${minutes}`);
        assert.equal(plan.steps[0].order, 1);
        assert.equal(plan.totalMinutes, minutes);
        assert.ok(plan.steps.every((step) => step.durationMinutes >= 1));
        // Les étapes sont un préfixe du routage du niveau.
        const full = buildDailyCoachPlan(
          makeProfile({ currentLevel: level, dailyMinutes: 30 }),
          {},
        );
        assert.deepEqual(
          plan.steps.map((step) => step.action),
          full.steps.slice(0, expectedCount).map((step) => step.action),
        );
      }
    }
  });

  it('mappe chaque type d’étape vers l’écran existant (Taalam / Lessons / Manhadjiya)', () => {
    assert.equal(toTaalamUnitId('u1'), 'u1');
    assert.equal(toTaalamUnitId('u5'), 'u5');
    assert.equal(toTaalamUnitId('d2-photo'), 'u6');
    assert.equal(toTaalamUnitId('d2-resp'), 'u6');
    assert.equal(toTaalamUnitId('d2-bilan'), 'u6');
    assert.equal(toTaalamUnitId('d3-plates'), 'all');

    assert.equal(getCoachStepTaalamMode('flashcards'), 'flashcards');
    assert.equal(getCoachStepTaalamMode('qcm'), 'quiz');
    assert.equal(getCoachStepTaalamMode('recall'), 'recall');
    assert.equal(getCoachStepTaalamMode('bac_drill'), 'bugs');
    assert.equal(getCoachStepTaalamMode('lesson'), null);
    assert.equal(getCoachStepTaalamMode('methodo'), null);

    // Chaque unité officielle possède bien des flashcards (route flashcards réelle).
    for (let unitNumber = 1; unitNumber <= 11; unitNumber += 1) {
      assert.ok(getFlashcardIdsForUnit(unitNumber).length > 0, `unit ${unitNumber}`);
    }
  });
});

describe('coachProfile — checklist quotidienne', () => {
  it('coche/décoche une étape et se réinitialise au changement de jour', () => {
    const day1 = new Date(2026, 11, 18, 10, 0, 0);
    const day2 = new Date(2026, 11, 19, 0, 0, 1);
    assert.equal(getLocalDateKey(day1), '2026-12-18');

    let progress = createEmptyDailyStepProgress(day1);
    progress = toggleDailyStepCompletion(progress, 'lesson-u1', day1);
    progress = toggleDailyStepCompletion(progress, 'qcm-u1', day1);
    assert.deepEqual(progress.completedStepIds, ['lesson-u1', 'qcm-u1']);

    progress = toggleDailyStepCompletion(progress, 'lesson-u1', day1);
    assert.deepEqual(progress.completedStepIds, ['qcm-u1']);

    // Nouveau jour -> remise à zéro automatique.
    const nextDay = sanitizeDailyStepProgress(progress, day2);
    assert.equal(nextDay.dateKey, '2026-12-19');
    assert.deepEqual(nextDay.completedStepIds, []);

    assert.deepEqual(
      sanitizeDailyStepProgress({ dateKey: '2026-12-18', completedStepIds: ['a', 'a', 3] }, day1),
      { dateKey: '2026-12-18', completedStepIds: ['a'] },
    );
  });
});
