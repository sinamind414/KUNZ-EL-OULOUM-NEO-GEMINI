// src/lib/lazyScreenLoaders.ts
// Centralized dynamic import loaders & hover/idle prefetchers for every lazy screen,
// modal, and drawer so clicking any button renders its destination in < 100ms.

import type { AppRubrique } from './curriculumEngine';
import { createChunkPrefetcher } from './clickLatencyBudget';

export const loadDomainSelectionScreen = () =>
  import('../components/DomainSelectionScreen').then((m) => ({
    default: m.DomainSelectionScreen,
  }));

export const loadLessonsView = () =>
  import('../components/LessonsView').then((m) => ({
    default: m.LessonsView,
  }));

export const loadTaalamView = () =>
  import('../components/TaalamView').then((m) => ({
    default: m.TaalamView,
  }));

export const loadManhadjiyaView = () =>
  import('../components/ManhadjiyaView').then((m) => ({
    default: m.ManhadjiyaView,
  }));

export const loadTakadoumiView = () =>
  import('../components/TakadoumiView').then((m) => ({
    default: m.TakadoumiView,
  }));

export const loadMicroGameModal = () =>
  import('../components/MicroGameModal').then((m) => ({
    default: m.MicroGameModal,
  }));

export const loadCompletedUnitsSprintModal = () =>
  import('../components/CompletedUnitsSprintModal').then((m) => ({
    default: m.CompletedUnitsSprintModal,
  }));

export const loadSubscriptionSettingsModal = () =>
  import('../components/SubscriptionSettingsModal').then((m) => ({
    default: m.SubscriptionSettingsModal,
  }));

export const loadShareScoreCardModal = () =>
  import('../components/ShareScoreCardModal').then((m) => ({
    default: m.ShareScoreCardModal,
  }));

export const loadCapitaineChatDrawer = () =>
  import('../components/CapitaineChatDrawer').then((m) => ({
    default: m.CapitaineChatDrawer,
  }));

export const loadCapitaineKunz = () =>
  import('../components/CapitaineKunz').then((m) => ({
    default: m.CapitaineKunz,
  }));

export const loadNightOwlFocusOverlay = () =>
  import('../components/NightOwlFocusOverlay').then((m) => ({
    default: m.NightOwlFocusOverlay,
  }));

export const loadVictoryBurstOverlay = () =>
  import('../components/VictoryBurstOverlay').then((m) => ({
    default: m.VictoryBurstOverlay,
  }));

export const loadAppSplashScreen = () =>
  import('../components/AppSplashScreen').then((m) => ({
    default: m.AppSplashScreen,
  }));

export const loadKeyboardShortcutsModal = () =>
  import('../components/KeyboardShortcutsModal').then((m) => ({
    default: m.KeyboardShortcutsModal,
  }));

export const loadAITutorView = () => import('../components/AITutorView');
export const loadGlossaireCapitaine = () => import('../components/GlossaireCapitaine');

// Coach Sina onboarding wizard (lazy: only needed on first run / on demand).
// The "مهمة اليوم" home card is imported statically by App.tsx because it is the
// very first thing rendered on the home screen and must exist offline.
export const loadCoachOnboardingWizard = () =>
  import('../components/CoachOnboardingWizard').then((m) => ({
    default: m.CoachOnboardingWizard,
  }));

const screenPrefetcher = createChunkPrefetcher({
  domain: loadDomainSelectionScreen,
  lessons: loadLessonsView,
  taalam: loadTaalamView,
  manhadjiya: loadManhadjiyaView,
  takadoumi: loadTakadoumiView,
  microGame: loadMicroGameModal,
  completedSprint: loadCompletedUnitsSprintModal,
  settings: loadSubscriptionSettingsModal,
  shareCard: loadShareScoreCardModal,
  capitaineDrawer: loadCapitaineChatDrawer,
  aiTutor: loadAITutorView,
  glossary: loadGlossaireCapitaine,
  shortcuts: loadKeyboardShortcutsModal,
  coachOnboarding: loadCoachOnboardingWizard,
});

export type PrefetchScreenKey = Parameters<typeof screenPrefetcher.prefetch>[0];

export function prefetchScreen(key: PrefetchScreenKey): void {
  void screenPrefetcher.prefetch(key);
}

/** Prefetches both the Domain selector and the target Rubrique workspace on pointer hover/focus. */
export function prefetchRubrique(rubrique: AppRubrique): void {
  if (rubrique === 'lessons' || rubrique === 'taalam') {
    void screenPrefetcher.prefetch('domain');
  }
  void screenPrefetcher.prefetch(rubrique);
}

export function prefetchCaptainDrawer(): void {
  void screenPrefetcher.prefetch('capitaineDrawer');
  void screenPrefetcher.prefetch('aiTutor');
}

export function prefetchCaptainGlossary(): void {
  void screenPrefetcher.prefetch('capitaineDrawer');
  void screenPrefetcher.prefetch('glossary');
}

export function prefetchSettingsModal(): void {
  void screenPrefetcher.prefetch('settings');
}

/**
 * Staggered idle warmup of the primary navigation screens right after first paint
 * (skipped automatically when the browser reports Save-Data mode).
 */
export function scheduleCoreScreensIdlePrefetch(): () => void {
  return screenPrefetcher.scheduleIdlePrefetch(
    ['domain', 'manhadjiya', 'lessons', 'taalam', 'takadoumi', 'microGame', 'settings'],
    { delayMs: 400 },
  );
}
