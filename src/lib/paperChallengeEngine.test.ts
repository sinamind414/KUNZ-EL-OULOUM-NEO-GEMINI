// src/lib/paperChallengeEngine.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PAPER_MINI_SUBJECTS,
  evaluatePaperAudit,
  resolvePaperSubjectVisualBundle,
} from './paperChallengeEngine';

test('every weekly paper subject has 25-min timer, 4 ONEC criteria summing to totalPoints, and visual bundle', () => {
  assert.equal(PAPER_MINI_SUBJECTS.length, 4);
  for (const subject of PAPER_MINI_SUBJECTS) {
    assert.equal(subject.durationMinutes, 25);
    assert.equal(subject.auditCriteria.length, 4);
    const sum = subject.auditCriteria.reduce((acc, c) => acc + c.points, 0);
    assert.equal(sum, subject.totalPoints);
    const bundle = resolvePaperSubjectVisualBundle(subject.id);
    assert.ok(bundle.spec.drillGraphId, `subject ${subject.id} must have SVG graph`);
  }
});

test('evaluatePaperAudit tallies checked ONEC criteria and lists missed criteria', () => {
  const geoSubject = PAPER_MINI_SUBJECTS.find((s) => s.id === 'paper-d3-geology')!;
  const half = evaluatePaperAudit(geoSubject, [
    geoSubject.auditCriteria[0].id,
    geoSubject.auditCriteria[1].id,
  ]);
  assert.equal(half.scorePoints, 3.5);
  assert.equal(half.pct, 50);
  assert.equal(half.missedCriteria.length, 2);

  const full = evaluatePaperAudit(
    geoSubject,
    geoSubject.auditCriteria.map((c) => c.id),
  );
  assert.equal(full.scorePoints, 7);
  assert.equal(full.pct, 100);
  assert.equal(full.missedCriteria.length, 0);
});
