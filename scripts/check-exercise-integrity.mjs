#!/usr/bin/env node
// scripts/check-exercise-integrity.mjs
// Anti-regression gate: every documentary exercise family must ship a real,
// non-empty scientific context (≥ 60 characters) before its figure/schema.
// Also guarantees that any Manhadjiya worked model citing « الوثيقة » has a contextAr.

import { register } from 'tsx/esm/api';

register();

const MIN_CONTEXT_CHARS = 60;

const [
  booksTreasure,
  silverMain,
  silverExtra,
  morafik,
  methodologyLab,
  paperChallenge,
  officialTextbook,
] = await Promise.all([
  import('../src/data/booksTreasureEnrichment.ts'),
  import('../src/data/silverSeriesEnrichment.ts'),
  import('../src/data/silverMethodoExercises.ts'),
  import('../src/data/morafikBacSubjects.ts'),
  import('../src/lib/methodologyLabEngine.ts'),
  import('../src/lib/paperChallengeEngine.ts'),
  import('../src/data/officialTextbookData.ts'),
]);

const failures = [];
const stats = new Map();

function charCount(value) {
  return typeof value === 'string' ? value.trim().length : 0;
}

function checkContext(family, id, field, value) {
  stats.set(family, (stats.get(family) ?? 0) + 1);
  const len = charCount(value);
  if (len === 0) {
    failures.push(`[${family}] ${id}: ${field} vide`);
  } else if (len < MIN_CONTEXT_CHARS) {
    failures.push(
      `[${family}] ${id}: ${field} trop court (${len} < ${MIN_CONTEXT_CHARS} caractères)`,
    );
  }
}

/* 1. Manhadjiya Books Treasure — 6 worked BAC models */
for (const model of booksTreasure.WORKED_MANHADJIYA_CASE_MODELS) {
  checkContext('Manhadjiya', model.id, 'contextAr', model.contextAr);

  const citedTexts = [
    model.titleAr,
    model.themeAr,
    model.consigneAr,
    ...(model.steps ?? []).map((step) => step.contentAr),
  ];
  const citesDocument = citedTexts.some(
    (text) => typeof text === 'string' && text.includes('الوثيقة'),
  );
  if (citesDocument && charCount(model.contextAr) < MIN_CONTEXT_CHARS) {
    failures.push(
      `[Manhadjiya] ${model.id}: cite « الوثيقة » sans contextAr présent (≥ ${MIN_CONTEXT_CHARS} caractères)`,
    );
  }
}

/* 2. Silver Series cases (main series + book extra cases) */
for (const cs of [
  ...silverMain.SILVER_BAC_CASES,
  ...silverExtra.SILVER_BOOK_EXTRA_CASES,
]) {
  checkContext('SilverSeries', cs.id, 'contextAr', cs.contextAr);
}

/* 3. Morafik mock exams — all exercises across the 6 subjects */
for (const subject of morafik.MORAFIK_MOCK_SUBJECTS) {
  for (const exercise of subject.exercises) {
    checkContext(
      'MorafikMockExams',
      `${subject.id}/ex${exercise.exerciseNumber}`,
      'contextAr',
      exercise.contextAr,
    );
  }
}

/* 4. Methodology Lab — active-reading short scientific texts */
for (const exercise of methodologyLab.LAB_EXERCISES) {
  checkContext(
    'MethodologyLab',
    exercise.id,
    'shortTextAr',
    exercise.shortTextAr,
  );
}

/* 5. Weekly Paper Challenge subjects */
for (const subject of paperChallenge.PAPER_MINI_SUBJECTS) {
  checkContext('PaperChallenge', subject.id, 'contextAr', subject.contextAr);
}

/* 6. Official textbook exercises & integration situations */
for (const exercise of officialTextbook.ALL_TEXTBOOK_EXERCISES) {
  checkContext(
    'TextbookAlignment',
    exercise.id,
    'contextAr',
    exercise.contextAr,
  );
}

if (failures.length > 0) {
  console.error(
    `❌ Exercise integrity check FAILED (${failures.length} problème(s)) :`,
  );
  for (const failure of failures) {
    console.error(`  - ${failure}`);
  }
  process.exitCode = 1;
} else {
  console.log(
    `✅ Exercise integrity check PASSED — contextes documentaires ≥ ${MIN_CONTEXT_CHARS} caractères :`,
  );
  for (const [family, count] of stats) {
    console.log(`  - ${family}: ${count} exercice(s) vérifié(s)`);
  }
  const total = [...stats.values()].reduce((sum, n) => sum + n, 0);
  console.log(`  Total: ${total} exercice(s)`);
}
