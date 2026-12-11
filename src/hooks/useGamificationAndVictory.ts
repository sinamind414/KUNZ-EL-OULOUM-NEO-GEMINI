// src/hooks/useGamificationAndVictory.ts
// Encapsulates XP awards, BAC rank progression, Wilaya/student profile,
// Weekly Mystery Chest, VictoryBurst overlay, and Share Score Card state.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { VictoryEvent } from '../components/VictoryBurstOverlay';
import type { CurriculumProgress } from '../lib/curriculumEngine';
import {
  computeRadarAverageScore,
  type UserMethodoState,
} from '../lib/methodoEngine';
import {
  awardXp,
  claimWeeklyMysteryChest,
  computeEstimatedBacGrade,
  getRankForXp,
  loadGamificationState,
  saveGamificationState,
  type GamificationState,
  type MysteryChestReward,
} from '../lib/gamificationEngine';
import { buildWilayaLeaderboard } from '../lib/wilayaLeaderboard';
import { getDaysUntilNextBacExam } from '../lib/captainEmotionalEngine';
import {
  playVictoryChime,
  type VictorySoundKind,
} from '../lib/victoryEffects';
import type { ShareCardPayload } from '../lib/shareScoreCard';

export function useGamificationAndVictory(
  methodoState: UserMethodoState,
  curriculumProgress: CurriculumProgress,
) {
  const [gamificationState, setGamificationState] = useState<GamificationState>(
    () => loadGamificationState(),
  );
  const gamificationRef = useRef<GamificationState>(gamificationState);
  gamificationRef.current = gamificationState;

  const [victoryEvent, setVictoryEvent] = useState<VictoryEvent | null>(null);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [latestRevealedReward, setLatestRevealedReward] =
    useState<MysteryChestReward | null>(null);

  useEffect(() => {
    saveGamificationState(gamificationState);
  }, [gamificationState]);

  const triggerVictory = useCallback(
    (kind: VictorySoundKind, titleAr: string, subtitleAr?: string) => {
      playVictoryChime(kind, gamificationRef.current.soundEnabled);
      setVictoryEvent({
        nonce: Date.now() + Math.random(),
        kind,
        titleAr,
        subtitleAr,
      });
    },
    [],
  );

  const showVictoryEvent = useCallback((event: VictoryEvent | null) => {
    setVictoryEvent(event);
  }, []);

  const grantXp = useCallback(
    (
      amount: number,
      opts?: {
        comboCount?: number;
        celebration?: {
          kind: VictorySoundKind;
          titleAr: string;
          subtitleAr?: string;
        };
      },
    ) => {
      const { nextState, rankedUpTo, xpAdded } = awardXp(
        gamificationRef.current,
        amount,
        { comboCount: opts?.comboCount },
      );
      gamificationRef.current = nextState;
      setGamificationState(nextState);

      if (rankedUpTo) {
        triggerVictory(
          'rank_up',
          `ترقية! أصبحت برتبة «${rankedUpTo.titleAr}»`,
          `+${xpAdded} XP · ${rankedUpTo.subtitleAr}`,
        );
      } else if (opts?.celebration) {
        triggerVictory(
          opts.celebration.kind,
          opts.celebration.titleAr,
          opts.celebration.subtitleAr,
        );
      }
    },
    [triggerVictory],
  );

  const handleQcmAnswerFeedback = useCallback(
    (result: {
      isCorrect: boolean;
      comboCount: number;
      xpEarned: number;
      milestone: 'combo3' | 'combo5' | null;
    }) => {
      if (!result.isCorrect) return;
      const isLegendCombo =
        result.comboCount === 7 ||
        (result.comboCount >= 10 && result.comboCount % 5 === 0);
      grantXp(result.xpEarned, {
        comboCount: result.comboCount,
        celebration: isLegendCombo
          ? {
              kind: 'combo_legend',
              titleAr: `سلسلة نارية ×${result.comboCount}!`,
              subtitleAr: `+${result.xpEarned} XP · أداء خرافي متواصل!`,
            }
          : result.milestone === 'combo5'
            ? {
                kind: 'combo5',
                titleAr: 'كومبو ×5 أسطوري!',
                subtitleAr: `+${result.xpEarned} XP مضاعفة · سلسلة ${result.comboCount} متتالية`,
              }
            : result.milestone === 'combo3'
              ? {
                  kind: 'combo3',
                  titleAr: 'كومبو ×3 مشتعل!',
                  subtitleAr: `+${result.xpEarned} XP إضافية · واصل الإيقاع!`,
                }
              : undefined,
      });
    },
    [grantXp],
  );

  const handleClaimMysteryChest = useCallback(() => {
    const { nextState, reward, rankedUpTo } = claimWeeklyMysteryChest(
      gamificationRef.current,
    );
    gamificationRef.current = nextState;
    setGamificationState(nextState);
    setLatestRevealedReward(reward);
    triggerVictory(
      rankedUpTo ? 'rank_up' : 'chest_open',
      rankedUpTo
        ? `صندوق الجمعة + ترقية إلى «${rankedUpTo.titleAr}»!`
        : 'تم فتح صندوق الجمعة الغامض!',
      `${reward.kindLabelAr} · +${reward.bonusXp} XP`,
    );
  }, [triggerVictory]);

  const handleChangeWilaya = useCallback((wilayaCode: string) => {
    setGamificationState((prev) => {
      const next = { ...prev, wilayaCode };
      gamificationRef.current = next;
      return next;
    });
  }, []);

  const handleChangeStudentName = useCallback((studentName: string) => {
    setGamificationState((prev) => {
      const next = { ...prev, studentName };
      gamificationRef.current = next;
      return next;
    });
  }, []);

  const handleToggleSound = useCallback(() => {
    setGamificationState((prev) => {
      const next = { ...prev, soundEnabled: !prev.soundEnabled };
      gamificationRef.current = next;
      return next;
    });
  }, []);

  const shareCardPayload = useMemo<ShareCardPayload | null>(() => {
    if (!shareModalOpen) return null;
    const rankSnap = getRankForXp(gamificationState.totalXp);
    const radarAverage = computeRadarAverageScore(methodoState.radar_scores);
    const estimatedGrade = computeEstimatedBacGrade(
      methodoState,
      curriculumProgress,
      gamificationState.totalXp,
    );
    const leaderboard = buildWilayaLeaderboard({
      wilayaCode: gamificationState.wilayaCode,
      studentName: gamificationState.studentName,
      weeklyXp: gamificationState.weeklyXp,
      streakDays: methodoState.streak_days,
    });
    return {
      studentName: gamificationState.studentName,
      wilayaNameAr: leaderboard.wilaya.nameAr,
      wilayaCode: leaderboard.wilaya.code,
      rankTitleAr: rankSnap.currentRank.titleAr,
      rankSubtitleAr: rankSnap.currentRank.subtitleAr,
      leagueNameAr: leaderboard.league.nameAr,
      estimatedGrade,
      streakDays: methodoState.streak_days,
      radarAverage,
      totalXp: gamificationState.totalXp,
      daysUntilBac: getDaysUntilNextBacExam(),
      wilayaRank: leaderboard.userRank,
    };
  }, [shareModalOpen, gamificationState, methodoState, curriculumProgress]);

  return {
    gamificationState,
    victoryEvent,
    shareModalOpen,
    latestRevealedReward,
    shareCardPayload,
    triggerVictory,
    showVictoryEvent,
    grantXp,
    handleQcmAnswerFeedback,
    handleClaimMysteryChest,
    handleChangeWilaya,
    handleChangeStudentName,
    handleToggleSound,
    openShareModal: useCallback(() => setShareModalOpen(true), []),
    closeShareModal: useCallback(() => setShareModalOpen(false), []),
  };
}
