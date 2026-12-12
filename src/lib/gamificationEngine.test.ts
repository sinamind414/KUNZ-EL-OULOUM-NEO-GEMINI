// src/lib/gamificationEngine.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BAC_RANKS,
  MYSTERY_CHEST_REWARDS,
  awardXp,
  claimWeeklyMysteryChest,
  computeAlmostFullNudges,
  computeEstimatedBacGrade,
  createInitialGamificationState,
  evaluateQcmCombo,
  getRankForXp,
  getWeeklyChestStatus,
  syncWeeklyReset,
} from './gamificationEngine';
import {
  ALGERIAN_WILAYAS,
  BAC_LEAGUES,
  buildWilayaLeaderboard,
  getCurrentWeekWindow,
  getLeagueForWeeklyXp,
} from './wilayaLeaderboard';
import {
  buildCaptainEmotionalPulse,
  getDarijaErrorEncouragement,
  getDaysUntilNextBacExam,
  getStreakMilestoneCelebration,
  getTimeOfDaySlot,
} from './captainEmotionalEngine';
import { createInitialCurriculumProgress } from './curriculumEngine';
import { createInitialUserState } from './methodoEngine';
import { CAHIER_FLASHCARDS } from './cahierCorpus';

test('BAC ranks follow the unified 5-tier STUDENT_LEVEL_TIERS progression and detect rank-up cleanly', () => {
  // VAGUE 4 (v4-2 · UX-02) : les rangs BAC sont DÉRIVÉS de STUDENT_LEVEL_TIERS.
  assert.deepEqual(
    BAC_RANKS.map((r) => r.titleAr),
    ['مبتدئ', 'مقبول', 'جيّد', 'جيّد جداً', 'ممتاز'],
  );
  assert.deepEqual(
    BAC_RANKS.map((r) => r.minXp),
    [0, 200, 600, 1200, 2200],
  );

  assert.equal(getRankForXp(0).currentRank.titleAr, 'مبتدئ');
  assert.equal(getRankForXp(199).currentRank.titleAr, 'مبتدئ');
  assert.equal(getRankForXp(200).currentRank.titleAr, 'مقبول');
  assert.equal(getRankForXp(599).currentRank.titleAr, 'مقبول');
  assert.equal(getRankForXp(600).currentRank.titleAr, 'جيّد');
  assert.equal(getRankForXp(1199).currentRank.titleAr, 'جيّد');
  assert.equal(getRankForXp(1200).currentRank.titleAr, 'جيّد جداً');
  assert.equal(getRankForXp(2199).currentRank.titleAr, 'جيّد جداً');
  assert.equal(getRankForXp(2200).currentRank.titleAr, 'ممتاز');
  assert.equal(getRankForXp(99999).currentRank.titleAr, 'ممتاز');
  assert.equal(getRankForXp(99999).nextRank, null);

  const base = createInitialGamificationState(new Date('2026-11-25T10:00:00'));
  // 150 XP : toujours sous le seuil du 2e palier (200 XP) => aucun rang-up.
  const res1 = awardXp(base, 150, { now: new Date('2026-11-25T10:00:00') });
  assert.equal(res1.rankedUpTo, null);
  assert.equal(res1.nextState.totalXp, 150);

  // +100 XP => 250 XP, le seuil des 200 XP est franchi => rang-up vers «مقبول».
  const res2 = awardXp(res1.nextState, 100, { now: new Date('2026-11-25T10:05:00') });
  assert.equal(res2.rankedUpTo?.titleAr, 'مقبول');
  assert.equal(res2.nextState.totalXp, 250);
  assert.equal(res2.nextState.weeklyXp, 250);
});

test('QCM combo engine awards x3 and x5 milestones with scaled XP', () => {
  const c1 = evaluateQcmCombo(1);
  assert.equal(c1.multiplier, 1);
  assert.equal(c1.milestone, null);

  const c3 = evaluateQcmCombo(3);
  assert.equal(c3.multiplier, 3);
  assert.equal(c3.milestone, 'combo3');
  assert.ok(c3.xpEarned > c1.xpEarned);

  const c5 = evaluateQcmCombo(5);
  assert.equal(c5.multiplier, 5);
  assert.equal(c5.milestone, 'combo5');
  assert.ok(c5.xpEarned > c3.xpEarned);
});

test('Friday Weekly Boss Mystery Chest unlocks, awards variable secret reward + 120 XP, and stays claimed for the week', () => {
  const friday = new Date('2026-11-27T14:00:00'); // Friday
  const gam = awardXp(createInitialGamificationState(friday), 60, { now: friday }).nextState;
  const methodo = createInitialUserState('2026-11-27');

  const statusBefore = getWeeklyChestStatus(gam, methodo, friday);
  assert.equal(statusBefore.isFriday, true);
  assert.equal(statusBefore.canOpenNow, true);

  const opened = claimWeeklyMysteryChest(gam, friday);
  assert.ok(MYSTERY_CHEST_REWARDS.some((r) => r.id === opened.reward.id));
  assert.equal(opened.nextState.totalXp, gam.totalXp + 120);
  assert.ok(opened.nextState.unlockedRewardIds.includes(opened.reward.id));

  const statusAfter = getWeeklyChestStatus(opened.nextState, methodo, friday);
  assert.equal(statusAfter.alreadyClaimedThisWeek, true);
  assert.equal(statusAfter.canOpenNow, false);
});

test('Zeigarnik almost-full nudges detect exact remaining cards to 80% mastery', () => {
  const unit1Cards = CAHIER_FLASHCARDS.filter((c) => c.unitId === 1);
  const target80 = Math.ceil(unit1Cards.length * 0.8);
  const masteredAlmostAll = unit1Cards.slice(0, target80 - 2).map((c) => c.id);

  const progress = {
    ...createInitialCurriculumProgress(),
    mastered_flashcards: masteredAlmostAll,
  };
  const gam = createInitialGamificationState();

  const nudges = computeAlmostFullNudges(progress, gam);
  const unitNudge = nudges.find((n) => n.kind === 'unit_mastery');
  assert.ok(unitNudge);
  assert.equal(unitNudge.remainingCount, 2);
  assert.match(unitNudge.titleAr, /بطاقتان فقط/);
  assert.match(unitNudge.titleAr, /80%/);
});

test('Wilaya leaderboard covers 58 wilayas, 4 leagues, and resets weekly XP automatically on Sunday', () => {
  assert.equal(ALGERIAN_WILAYAS.length, 58);
  assert.equal(BAC_LEAGUES.length, 4);
  assert.equal(getLeagueForWeeklyXp(0).id, 'bronze');
  assert.equal(getLeagueForWeeklyXp(200).id, 'silver');
  assert.equal(getLeagueForWeeklyXp(500).id, 'gold');
  assert.equal(getLeagueForWeeklyXp(900).id, 'diamond_bac');

  // Saturday Nov 28 2026 -> Sunday Nov 29 2026 starts a brand-new weekId
  const sat = new Date('2026-11-28T20:00:00');
  const sun = new Date('2026-11-29T08:00:00');
  assert.notEqual(getCurrentWeekWindow(sat).weekId, getCurrentWeekWindow(sun).weekId);

  const satState = awardXp(createInitialGamificationState(sat), 450, { now: sat }).nextState;
  assert.equal(satState.weeklyXp, 450);

  const sunState = syncWeeklyReset(satState, sun);
  assert.equal(sunState.weeklyXp, 0);
  assert.equal(sunState.totalXp, 450); // Total XP is permanent!

  const board = buildWilayaLeaderboard({
    wilayaCode: '31',
    studentName: 'أمين',
    weeklyXp: 520,
    streakDays: 9,
    now: sat,
  });
  assert.equal(board.wilaya.nameAr, 'وهران');
  assert.equal(board.league.id, 'gold');
  assert.equal(board.entries.length, 8);
  assert.ok(board.entries.some((e) => e.isCurrentUser && e.weeklyXp === 520));
});

test('Captain emotional engine provides Darija time greetings, 7/14/30 milestones, error encouragement, and BAC countdown', () => {
  assert.equal(getTimeOfDaySlot(8), 'morning');
  assert.equal(getTimeOfDaySlot(15), 'afternoon');
  assert.equal(getTimeOfDaySlot(20), 'evening');
  assert.equal(getTimeOfDaySlot(1), 'late_night');

  assert.equal(getStreakMilestoneCelebration(6), null);
  assert.equal(getStreakMilestoneCelebration(7)?.days, 7);
  assert.equal(getStreakMilestoneCelebration(14)?.days, 14);
  assert.equal(getStreakMilestoneCelebration(30)?.days, 30);

  const daysBefore = getDaysUntilNextBacExam(new Date('2026-06-01T10:00:00'));
  assert.equal(daysBefore, 14);

  const pulse = buildCaptainEmotionalPulse({
    streakDays: 14,
    reviewedToday: false,
    studentName: 'سارة',
    now: new Date('2026-06-01T09:00:00'),
  });
  assert.equal(pulse.slot, 'morning');
  assert.equal(pulse.milestoneCelebration?.days, 14);
  assert.match(pulse.bacCountdownLabelAr, /J-14/);
  assert.ok(getDarijaErrorEncouragement(2).length > 15);

  const grade = computeEstimatedBacGrade(
    createInitialUserState('2026-06-01'),
    createInitialCurriculumProgress(),
    0,
  );
  assert.ok(grade >= 7 && grade <= 19.5);
});
