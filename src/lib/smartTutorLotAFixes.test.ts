// src/lib/smartTutorLotAFixes.test.ts
// Verifies all 6 Lot A tutor-engine & methodology-knowledge fixes.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  domainToUnit,
  MIN_ELAPSED_BEFORE_HINT_MS,
  processStudentInput,
} from '../smartTutorEngine';
import {
  findBestMethodologyQA,
  METHODOLOGY_QA,
} from '../methodologyKnowledge';
import { encartEssentielAr } from '../utils/prioriteChat';
import { getDefaultSession, type BotSession } from '../utils/sessionManager';
import { KNOWLEDGE_CARDS } from '../data/smartBotData';

describe('Lot A — 6 Tutor Engine & Methodology Knowledge Fixes', () => {
  it('Fix 1: findBestMethodologyQA rejects single generic words while preserving real methodology queries', () => {
    // Single generic words must NEVER falsely match methodology triggers
    assert.deepEqual(findBestMethodologyQA('كيف'), []);
    assert.deepEqual(findBestMethodologyQA('قالب'), []);
    assert.deepEqual(findBestMethodologyQA('ما هو'), []);

    // Real methodology questions & student aliases must still hit the exact canonical entry
    const docMatch = findBestMethodologyQA('كيف أحلل وثيقة؟');
    assert.ok(docMatch.length > 0 && docMatch[0].qa.id === 'meth_7');

    const darijaDocMatch = findBestMethodologyQA('كيفاش نحلل الوثيقة');
    assert.ok(darijaDocMatch.length > 0 && darijaDocMatch[0].qa.id === 'meth_7');

    const curveMatch = findBestMethodologyQA('كيف اقرا منحنى');
    assert.ok(curveMatch.length > 0 && curveMatch[0].qa.id === 'meth_7');

    const hypMatch = findBestMethodologyQA('قالب فرضية');
    assert.ok(hypMatch.length > 0 && hypMatch[0].qa.id === 'meth_12');

    const compareMatch = findBestMethodologyQA('قارن بين');
    assert.ok(compareMatch.length > 0 && compareMatch[0].qa.id === 'meth_10');

    const conclusionMatch = findBestMethodologyQA('واش نكتب في الاستنتاج');
    assert.ok(conclusionMatch.length > 0 && conclusionMatch[0].qa.id === 'meth_16');
  });

  it('Fix 2: METHODOLOGY_QA has zero duplicate merged entries and follows ONEC 2023+ hypothesis rule', () => {
    const ids = METHODOLOGY_QA.map((q) => q.id);
    assert.equal(new Set(ids).size, ids.length, 'IDs must be unique');
    assert.equal(ids.includes('meth_18'), false, 'Duplicate comparison entry meth_18 must be merged into meth_10');
    assert.equal(ids.includes('meth_19'), false, 'Duplicate hypothesis entry meth_19 must be merged into meth_12');
    assert.equal(ids.includes('meth_20'), false, 'Duplicate document entry meth_20 must be merged into meth_7');

    const hyp = METHODOLOGY_QA.find((q) => q.id === 'meth_12');
    assert.ok(hyp, 'Canonical hypothesis entry meth_12 must exist');
    assert.ok(
      hyp.answer.includes('تجنّب') && hyp.answer.includes('ربما'),
      'Hypothesis rule must warn against vague phrasing like ربما / قد يكون (ONEC 2023+)',
    );
    assert.equal(
      hyp.template?.includes('قد يكون') || hyp.template?.includes('ربما'),
      false,
      'Hypothesis template must use affirmative causal phrasing',
    );
  });

  it('Fix 3: Returning to main menu preserves mistakeStats, lastMissionTopic, and probeBypassed', () => {
    const session: BotSession = {
      ...getDefaultSession(),
      activeDomainId: 1,
      mode: 'lesson',
      mistakes: ['enzyme_activity'],
      mistakeStats: { enzyme_activity: { count: 3, lastSeenAt: 1700000000000 } },
      completedBac: ['bac_2022_u1'],
      lastMissionDate: '2026-12-06',
      lastMissionTopic: 'protein_synthesis',
      probeBypassed: ['protein_synthesis', 'immune_response'],
    };

    const res = processStudentInput(session, 'العودة للقائمة الرئيسية');
    assert.equal(res.session.activeDomainId, null);
    assert.equal(res.session.mode, 'idle');
    assert.deepEqual(res.session.mistakes, ['enzyme_activity']);
    assert.deepEqual(res.session.mistakeStats, {
      enzyme_activity: { count: 3, lastSeenAt: 1700000000000 },
    });
    assert.deepEqual(res.session.completedBac, ['bac_2022_u1']);
    assert.equal(res.session.lastMissionDate, '2026-12-06');
    assert.equal(res.session.lastMissionTopic, 'protein_synthesis');
    assert.deepEqual(res.session.probeBypassed, ['protein_synthesis', 'immune_response']);
  });

  it('Fix 4: domainToUnit reads explicit official unitId on every domain KnowledgeCard', () => {
    assert.equal(domainToUnit(1, 'protein_synthesis'), 1);
    assert.equal(domainToUnit(1, 'enzyme_activity'), 3);
    assert.equal(domainToUnit(1, 'immune_response'), 4);
    assert.equal(domainToUnit(1, 'nervous_communication'), 5);
    assert.equal(domainToUnit(2, 'photosynthesis'), 6);
    assert.equal(domainToUnit(2, 'cellular_respiration'), 7);
    assert.equal(domainToUnit(3, 'lithosphere_asthenosphere'), 9);
    assert.equal(domainToUnit(3, 'earth_structure'), 10);
    assert.equal(domainToUnit(3, 'seismic_waves'), 10);
    assert.equal(domainToUnit(3, 'subduction'), 11);
    assert.equal(domainToUnit(0, 'study_planning'), null);
  });

  it('Fix 5: encartEssentielAr eliminates verbatim duplicate text when shortAnswer is already displayed', () => {
    const card = KNOWLEDGE_CARDS.find((c) => c.id === 'protein_synthesis')!;
    assert.equal(
      encartEssentielAr(card.shortAnswer, card.shortAnswer),
      '',
      'Must return empty string when shortAnswer is already printed verbatim',
    );

    const directExplain = processStudentInput(
      { ...getDefaultSession(), probeBypassed: ['protein_synthesis'] },
      'تركيب البروتين',
    );
    assert.equal(
      directExplain.action.text.includes('📌 الخلاصة في 3 جمل'),
      false,
      'Full card reply must not repeat shortAnswer verbatim inside an encart',
    );

    // Distinct microHit should still be able to receive parent summary if it does not repeat it
    const distinctEncart = encartEssentielAr(card.shortAnswer, 'الكودون AUG يرمز للميثيونين.');
    assert.ok(distinctEncart.includes('📌 الخلاصة في 3 جمل'));
  });

  it('Fix 6a: KEO-103 Socratic probe fires on natural conceptual queries and bypasses on explicit «اشرح لي» or origine', () => {
    const probed = processStudentInput(getDefaultSession(), 'ما هو الاستنساخ؟');
    assert.equal(probed.session.pendingProbeCardId, 'protein_synthesis');
    assert.ok(probed.action.text.includes('سؤال قبل الشرح'));

    // Explicit escape hatch «اشرح لي» delivers direct content without probe
    const direct = processStudentInput(getDefaultSession(), 'اشرح لي تركيب البروتين');
    assert.equal(direct.session.pendingProbeCardId ?? null, null);
    assert.equal(direct.action.text.includes('سؤال قبل الشرح'), false);

    // Contextual lesson button (origine) delivers direct content without probe
    const fromButton = processStudentInput(getDefaultSession(), 'ما هو الاستنساخ؟', {
      origine: 'lesson-u1',
    });
    assert.equal(fromButton.session.pendingProbeCardId ?? null, null);
    assert.equal(fromButton.action.text.includes('سؤال قبل الشرح'), false);
  });

  it('Fix 6b: BAC challenge first-hint cooldown is reduced to 20 seconds (mobile-friendly)', () => {
    assert.equal(MIN_ELAPSED_BEFORE_HINT_MS, 20_000);

    const started = processStudentInput(
      { ...getDefaultSession(), activeDomainId: 1 },
      'تحدي البكالوريا',
    );
    assert.equal(started.session.mode, 'bac_challenge');
    assert.ok(started.session.boss, 'Boss state should be initialized');

    // Immediate «لا أعرف» within 20s must mention remaining seconds <= 20
    const tooEarly = processStudentInput(started.session, 'لا أعرف');
    assert.ok(tooEarly.action.text.includes('⏱️'));
    const match = tooEarly.action.text.match(/نحو\s+(\d+)\s+ثانية/);
    assert.ok(match, 'Should report remaining seconds');
    assert.ok(Number(match[1]) <= 20, `Expected <= 20s remaining, got ${match[1]}s`);

    // After 21s elapsed, «لا أعرف» unlocks Hint 1
    const after21s: BotSession = {
      ...started.session,
      boss: {
        ...started.session.boss!,
        openedAt: Date.now() - 21_000,
      },
    };
    const unlocked = processStudentInput(after21s, 'لا أعرف');
    assert.equal(unlocked.action.text.includes('⏱️'), false);
    assert.equal(unlocked.session.boss?.hintLevel, 1);
  });
});
