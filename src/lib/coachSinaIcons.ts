// src/lib/coachSinaIcons.ts
// Central registry of cropped, rounded-squircle Coach Sina (كوتش سينا) brand & section icons.

export const COACH_SINA_BRAND_AR = 'كوتش سينا';

export const COACH_SINA_ICONS = {
  /** Main app icon (512x512, Arabic "كوتش سينا" emerald ribbon) */
  appIcon: '/assets/coach-sina/app-icon.png',
  appIconUi: '/assets/coach-sina/app-icon-ui.png',
  /** Coach Sina portrait with lightbulb & SVT bubble */
  coachAvatar: '/assets/coach-sina/coach-avatar.png',
  coachAvatarUi: '/assets/coach-sina/coach-avatar-ui.png',
  /** Full-bleed square portrait for circular avatars (header, FAB, speech bubbles) */
  coachPortrait: '/assets/coach-sina/coach-portrait-square.png',
  /** Section icons (192x192 retina UI icons) */
  cours: '/assets/coach-sina/cours-ui.png',
  methodologie: '/assets/coach-sina/methodologie-ui.png',
  exercices: '/assets/coach-sina/exercices-ui.png',
  sujetsBac: '/assets/coach-sina/sujets-bac-ui.png',
  defisQuiz: '/assets/coach-sina/defis-quiz-ui.png',
  progression: '/assets/coach-sina/progression-ui.png',
  planningBac: '/assets/coach-sina/planning-bac-ui.png',
  fichesRevision: '/assets/coach-sina/fiches-revision-ui.png',
  profil: '/assets/coach-sina/profil-ui.png',
} as const;

export type CoachSinaIconKey = keyof typeof COACH_SINA_ICONS;
