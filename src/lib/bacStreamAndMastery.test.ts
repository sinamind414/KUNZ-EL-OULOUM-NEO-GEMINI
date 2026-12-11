import test from 'node:test';
import assert from 'node:assert/strict';
import { PROGRAM_CHAPTERS } from '../data/nationalProgramData';
import {
  ALL_SCEXP_CHAPTER_IDS,
  BAC_2018_2026_IDEAS,
  BAC_STREAMS,
  GEOLOGY_ANNUAL_PROGRESSION_ALERT,
  MANDATORY_BAREME_KEYWORDS,
  MATH_STREAM_CHAPTER_IDS,
  OFFICIAL_BAC_TIMER_SEGMENTS,
  formatCountdownClock,
  getAllowedChaptersForLevel,
  getBacStreamForLevel,
  getLevelForBacStream,
  getTotalExamMinutes,
  isChapterAllowedForLevel,
  isGeologyProgressionAlertChapter,
} from './bacStreamAndMastery';

test('stream selector separates Sciences Expérimentales (11 chapters, 3 exercises) and Mathématiques (4 core chapters, 2 exercises)', () => {
  assert.equal(BAC_STREAMS.scexp.allowedChapters.length, 11);
  assert.equal(BAC_STREAMS.scexp.exerciseCount, 3);
  assert.equal(BAC_STREAMS.scexp.examDurationMinutes, 270);

  assert.deepEqual(MATH_STREAM_CHAPTER_IDS, ['u1', 'u2', 'u3', 'u4']);
  assert.equal(BAC_STREAMS.math.exerciseCount, 2);
  assert.equal(BAC_STREAMS.math.examDurationMinutes, 150);
  assert.deepEqual(BAC_STREAMS.math.allowedDomains, ['d1']);

  assert.equal(getBacStreamForLevel('3as_math'), 'math');
  assert.equal(getBacStreamForLevel('3as_se'), 'scexp');
  assert.equal(getLevelForBacStream('math'), '3as_math');
  assert.equal(getLevelForBacStream('scexp'), '3as_se');

  // Math stream strictly hides nervous (u5), energy (d2-*), and geology (d3-*)
  assert.equal(isChapterAllowedForLevel('3as_math', 'u1'), true);
  assert.equal(isChapterAllowedForLevel('3as_math', 'u4'), true);
  assert.equal(isChapterAllowedForLevel('3as_math', 'u5'), false);
  assert.equal(isChapterAllowedForLevel('3as_math', 'd2-photo'), false);
  assert.equal(isChapterAllowedForLevel('3as_math', 'd3-earth'), false);
  assert.equal(getAllowedChaptersForLevel('3as_se').length, ALL_SCEXP_CHAPTER_IDS.length);
});

test('official calibrated BAC exam chrono sums strictly to 4h30 (270m) for Sc. Exp and 2h30 (150m) for Math', () => {
  const seSegs = OFFICIAL_BAC_TIMER_SEGMENTS.scexp;
  assert.equal(seSegs.length, 4);
  assert.deepEqual(
    seSegs.map((s) => s.durationMinutes),
    [30, 45, 75, 120],
  );
  assert.equal(getTotalExamMinutes('scexp'), 270);

  const mathSegs = OFFICIAL_BAC_TIMER_SEGMENTS.math;
  assert.equal(mathSegs.length, 3);
  assert.deepEqual(
    mathSegs.map((s) => s.durationMinutes),
    [20, 55, 75],
  );
  assert.equal(getTotalExamMinutes('math'), 150);

  assert.equal(formatCountdownClock(120 * 60), '2:00:00');
  assert.equal(formatCountdownClock(45 * 60), '45:00');
  assert.equal(formatCountdownClock(65), '01:05');
  assert.equal(formatCountdownClock(-5), '00:00');
});

test('every single official chapter (11/11) has 5 BAC 2018-2026 recurring ideas and >= 4 verbatim bareme keywords', () => {
  assert.equal(PROGRAM_CHAPTERS.length, 11);
  for (const ch of PROGRAM_CHAPTERS) {
    const ideas = BAC_2018_2026_IDEAS[ch.id];
    assert.ok(ideas, `Missing BAC 2018-2026 ideas for ${ch.id}`);
    assert.equal(ideas.length, 5, `Expected 5 recurring ideas for ${ch.id}`);
    for (const idea of ideas) {
      assert.ok(idea.titleAr.length > 8);
      assert.equal(idea.optionsAr.length, 2);
      assert.ok(idea.correctIndex === 0 || idea.correctIndex === 1);
    }

    const keywords = MANDATORY_BAREME_KEYWORDS[ch.id];
    assert.ok(keywords, `Missing verbatim keywords for ${ch.id}`);
    assert.ok(keywords.length >= 4, `Expected >= 4 keywords for ${ch.id}`);
    for (const kw of keywords) {
      assert.ok(kw.exactPhraseAr.length > 6);
      assert.ok(kw.pointsWeightAr.includes('ن'));
    }
  }
});

test('geology annual progression alert triggers strictly on Domain 3 chapters', () => {
  assert.ok(GEOLOGY_ANNUAL_PROGRESSION_ALERT.titleAr.includes('التدرجات السنوية'));
  assert.equal(isGeologyProgressionAlertChapter('d3-plates'), true);
  assert.equal(isGeologyProgressionAlertChapter('d3-earth'), true);
  assert.equal(isGeologyProgressionAlertChapter('d3-struct'), true);
  assert.equal(isGeologyProgressionAlertChapter('u1'), false);
  assert.equal(isGeologyProgressionAlertChapter('d2-photo'), false);
});
