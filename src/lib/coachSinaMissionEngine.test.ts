// src/lib/coachSinaMissionEngine.test.ts
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  COACH_FOCUS_ALTERNATIVES,
  buildCoachSinaMissionPlan,
} from './coachSinaMissionEngine';

describe('coachSinaMissionEngine', () => {
  it('exposes strictly 3 concise focus alternatives under تغيير الهدف', () => {
    assert.equal(COACH_FOCUS_ALTERNATIVES.length, 3);
    const ids = COACH_FOCUS_ALTERNATIVES.map((item) => item.id);
    assert.deepEqual(ids, ['veille_devoir', 'scientific_text', 'unit_summaries']);
    for (const item of COACH_FOCUS_ALTERNATIVES) {
      assert.ok(item.titleAr.length > 4);
      assert.ok(item.durationBadgeAr.length >= 2);
    }
  });

  it('prioritizes stopping ONEC point leaks for new students or radar < 55%', () => {
    const fresh = buildCoachSinaMissionPlan({
      radarAveragePct: 28,
      completedDaysCount: 0,
      activeChapterShortAr: 'تركيب البروتين',
      dayTitleAr: 'صيد السياق والهدف',
      hasEarnedActivity: false,
    });
    assert.equal(fresh.tier, 'stop_onec_leak');
    assert.ok(fresh.priorityTagAr.includes('ONEC'));
    assert.ok(fresh.directiveAr.includes('تركيب البروتين'));

    const lowRadar = buildCoachSinaMissionPlan({
      radarAveragePct: 48,
      completedDaysCount: 4,
      activeChapterShortAr: 'الإنزيمات',
      dayTitleAr: 'تحليل المنحنى',
      hasEarnedActivity: true,
    });
    assert.equal(lowRadar.tier, 'stop_onec_leak');
  });

  it('switches to consolidation tier when radar is between 55% and 79%', () => {
    const mid = buildCoachSinaMissionPlan({
      radarAveragePct: 68,
      completedDaysCount: 5,
      activeChapterShortAr: 'المناعة',
      dayTitleAr: 'الاستدلال العلمي',
      hasEarnedActivity: true,
    });
    assert.equal(mid.tier, 'consolidate_method');
    assert.ok(mid.ctaLabelAr.includes('15'));
  });

  it('switches to precision tier when radar is >= 80% and respects custom top nudge', () => {
    const high = buildCoachSinaMissionPlan({
      radarAveragePct: 86,
      completedDaysCount: 12,
      activeChapterShortAr: 'الاتصال العصبي',
      dayTitleAr: 'النص العلمي النموذجي',
      hasEarnedActivity: true,
      topNudgeTitleAr: 'بقي لك تمرين واحد لإتقان المشابك',
    });
    assert.equal(high.tier, 'unit_precision');
    assert.equal(high.directiveAr, 'بقي لك تمرين واحد لإتقان المشابك');
  });
});
