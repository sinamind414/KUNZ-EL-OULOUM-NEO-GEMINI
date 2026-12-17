// brandAssets.ts — URLs de marque, isolées du corpus (sprint 31).
//
// `SplashView` et `DashboardView` importaient `LOGO_URL` depuis `data/index.ts`.
// Or ce fichier importe `quizCorpus.ts` (549 QCM, 596 Ko de source) : une
// constante de six caractères entraînait donc tout le corpus dans le bundle
// d'entrée, et annulait le chargement différé. Les constantes vivent désormais
// dans un module sans dépendance ; `data/index.ts` les ré-exporte pour ne rien
// casser ailleurs.

export const DIAGRAM_QUIZ_URL =
  '/assets/images/schemas/domaine1_proteines/schema_02_transcription.svg';
export const DIAGRAM_FLASHCARD_URL =
  '/assets/images/schemas/domaine1_proteines/schema_03_traduction.svg';
export const MASCOT_URL = '/assets/images/mascot-512.png';

/** Logo officiel de la plateforme كنز العلوم (accueil / splash / favicon).
 *  PATCH beta-rc2 Lot 5 : copie canonique unique /icons/icon-512.png
 *  (l'ancien /logo_site.png était un doublon MD5 exact, supprimé). */
export const LOGO_URL = '/icons/icon-512.png';

/** Logo dédié au المرشد الذكي (en-tête + avatars de la conversation).
 *  PATCH beta-rc2 Lot 5 : copie canonique coach-avatar.png
 *  (l'ancien /logo_morchid.png était un doublon MD5 exact, supprimé). */
export const MORCHID_LOGO_URL = '/assets/coach-sina/coach-avatar.png';

/**
 * VISAGE DU CAPITAINE — le personnage seul, recadré (14/10/2026).
 *
 * Pourquoi un second fichier au lieu de réutiliser `MORCHID_LOGO_URL` : l'image
 * d'origine (424×588) contient le personnage ET le mot-symbole « كنز العلوم »
 * en bas. Dans un bouton rond de 56 px, ce texte était réduit à des taches
 * dorées illisibles — et sans aucun sens, puisqu'un bouton n'a pas à répéter le
 * nom du site. Ce fichier est le MÊME visuel, recadré sur le personnage
 * (280×280 centré sur le buste), sans retouche ni couleur ajoutée.
 * PATCH beta-rc2 Lot 5 : ce fichier était un doublon MD5 exact de
 * coach-portrait-square.png — l'URL pointe désormais sur la copie canonique.
 */
export const CAPITAINE_VISAGE_URL = '/assets/coach-sina/coach-portrait-square.png';
