// src/hooks/useFocusModes.ts
// Encapsulates Night Owl Focus Mode, Absolute Focus Mode (DOM sync + Escape
// shortcut), and session Splash Screen boot state.

import { useCallback, useEffect, useState } from 'react';
import {
  cycleNightOwlDimLevel,
  loadNightOwlState,
  saveNightOwlState,
  setNightOwlEnabled,
  toggleNightOwl,
  toggleNightOwlWarmth,
  type NightOwlState,
} from '../lib/nightOwlFocus';
import {
  loadAbsoluteFocusState,
  saveAbsoluteFocusState,
  setAbsoluteFocus,
  toggleAbsoluteFocus,
  type AbsoluteFocusState,
} from '../lib/absoluteFocusMode';
import {
  hasSeenSplashInSession,
  markSplashSeenInSession,
  shouldShowSplashOnBoot,
} from '../lib/splashConfig';
import {
  applyFontScaleLevelToRoot,
  loadFontScaleLevel,
  saveFontScaleLevel,
  stepFontScaleLevel,
  type FontScaleLevel,
} from '../lib/fontScaleMode';
import {
  loadStreakVisible,
  saveStreakVisible,
} from '../lib/streakVisibility';

export function useFocusModes(theme: 'light' | 'dark') {
  const [nightOwlState, setNightOwlState] = useState<NightOwlState>(() =>
    loadNightOwlState(),
  );
  const [absoluteFocusState, setAbsoluteFocusState] = useState<AbsoluteFocusState>(
    () => loadAbsoluteFocusState(),
  );
  const [showSplash, setShowSplash] = useState<boolean>(() =>
    shouldShowSplashOnBoot({
      search: typeof window !== 'undefined' ? window.location.search : '',
      sessionSeen: hasSeenSplashInSession(),
    }),
  );
  // Passe 2 — taille de police persistante (3 niveaux) + visibilité de la série.
  const [fontScaleLevel, setFontScaleLevelState] = useState<FontScaleLevel>(
    () => loadFontScaleLevel(),
  );
  const [streakVisible, setStreakVisibleState] = useState<boolean>(() =>
    loadStreakVisible(),
  );

  // Sync theme class + Night Owl Focus Mode attributes immediately
  useEffect(() => {
    const root = document.documentElement;
    const effectiveDark = nightOwlState.enabled || theme === 'dark';
    if (effectiveDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    if (nightOwlState.enabled) {
      root.dataset.nightOwl = 'true';
      root.dataset.nightOwlWarmth = nightOwlState.warmth;
    } else {
      delete root.dataset.nightOwl;
      delete root.dataset.nightOwlWarmth;
    }
    saveNightOwlState(nightOwlState);
  }, [theme, nightOwlState]);

  // Sync Absolute Focus Mode attribute & persist
  useEffect(() => {
    const root = document.documentElement;
    if (absoluteFocusState.enabled) {
      root.dataset.absoluteFocus = 'true';
    } else {
      delete root.dataset.absoluteFocus;
    }
    saveAbsoluteFocusState(absoluteFocusState);
  }, [absoluteFocusState]);

  // Passe 2 — sync data-font-scale + persist ; sync streak visibility + persist.
  useEffect(() => {
    applyFontScaleLevelToRoot(fontScaleLevel);
    saveFontScaleLevel(fontScaleLevel);
  }, [fontScaleLevel]);

  useEffect(() => {
    saveStreakVisible(streakVisible);
  }, [streakVisible]);

  // Allow Escape key to exit Absolute Focus Mode cleanly
  useEffect(() => {
    if (!absoluteFocusState.enabled) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setAbsoluteFocusState((prev) => setAbsoluteFocus(prev, false));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [absoluteFocusState.enabled]);

  const handleToggleNightOwl = useCallback(() => {
    setNightOwlState((prev) => toggleNightOwl(prev));
  }, []);

  const handleExitNightOwl = useCallback(() => {
    setNightOwlState((prev) => setNightOwlEnabled(prev, false));
  }, []);

  const handleToggleNightOwlWarmth = useCallback(() => {
    setNightOwlState((prev) => toggleNightOwlWarmth(prev));
  }, []);

  const handleCycleNightOwlDimLevel = useCallback(() => {
    setNightOwlState((prev) => cycleNightOwlDimLevel(prev));
  }, []);

  const handleToggleAbsoluteFocus = useCallback(() => {
    setAbsoluteFocusState((prev) => toggleAbsoluteFocus(prev));
  }, []);

  const handleSplashComplete = useCallback(() => {
    markSplashSeenInSession();
    setShowSplash(false);
  }, []);

  const handleSetFontScaleLevel = useCallback((level: FontScaleLevel) => {
    setFontScaleLevelState(level);
  }, []);

  const handleStepFontScale = useCallback((delta: 1 | -1) => {
    setFontScaleLevelState((prev) => stepFontScaleLevel(prev, delta));
  }, []);

  const handleSetStreakVisible = useCallback((visible: boolean) => {
    setStreakVisibleState(Boolean(visible));
  }, []);

  const dismissSplash = useCallback(() => {
    setShowSplash(false);
  }, []);

  return {
    nightOwlState,
    absoluteFocusState,
    showSplash,
    fontScaleLevel,
    streakVisible,
    handleToggleNightOwl,
    handleExitNightOwl,
    handleToggleNightOwlWarmth,
    handleCycleNightOwlDimLevel,
    handleToggleAbsoluteFocus,
    handleSplashComplete,
    dismissSplash,
    handleSetFontScaleLevel,
    handleStepFontScale,
    handleSetStreakVisible,
  };
}
