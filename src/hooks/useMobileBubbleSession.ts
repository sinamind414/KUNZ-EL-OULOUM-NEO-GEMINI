// src/hooks/useMobileBubbleSession.ts
// Tracks mobile viewport (< 640px) and session-scoped manual dismissal of floating bubbles.
// Uses sessionStorage with an in-memory fallback so manual dismissal persists across
// in-app navigation for the entire browser session even in restricted iframe contexts.

import { useCallback, useEffect, useState } from 'react';

const MOBILE_MEDIA_QUERY = '(max-width: 639px)';
const memoryDismissedKeys = new Set<string>();

function readSessionDismissed(storageKey: string): boolean {
  if (memoryDismissedKeys.has(storageKey)) return true;
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(storageKey) === '1';
  } catch {
    return false;
  }
}

function writeSessionDismissed(storageKey: string): void {
  memoryDismissedKeys.add(storageKey);
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(storageKey, '1');
  } catch {
    // Ignore storage quota / sandbox errors; in-memory set still guards the session.
  }
}

function clearSessionDismissed(storageKey: string): void {
  memoryDismissedKeys.delete(storageKey);
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(storageKey);
  } catch {
    // Ignore storage sandbox errors; in-memory set is already cleared.
  }
}

function getIsMobileViewport(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia(MOBILE_MEDIA_QUERY).matches;
}

export function useMobileBubbleSession(storageKey: string) {
  const [isMobile, setIsMobile] = useState<boolean>(() => getIsMobileViewport());
  const [dismissedInSession, setDismissedInSession] = useState<boolean>(() =>
    readSessionDismissed(storageKey),
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia(MOBILE_MEDIA_QUERY);
    const handleChange = (event: MediaQueryListEvent) => {
      setIsMobile(event.matches);
    };
    setIsMobile(mq.matches);
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', handleChange);
      return () => mq.removeEventListener('change', handleChange);
    }
    mq.addListener(handleChange);
    return () => mq.removeListener(handleChange);
  }, []);

  const dismissForSession = useCallback(() => {
    writeSessionDismissed(storageKey);
    setDismissedInSession(true);
  }, [storageKey]);

  const restoreForSession = useCallback(() => {
    clearSessionDismissed(storageKey);
    setDismissedInSession(false);
  }, [storageKey]);

  return {
    isMobile,
    isDismissed: dismissedInSession,
    isDismissedOnMobile: isMobile && dismissedInSession,
    dismissForSession,
    restoreForSession,
  };
}
