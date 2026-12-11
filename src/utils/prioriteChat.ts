// prioriteChat.ts — RECO C8 (audit Coach/Capitaine 2026-11-14) : afficher
// priorités et poids BAC dans le chat.
//
// Reco C8 : « Sur chaque fiche et chaque exercice proposé par le tuteur,
// afficher 🔴🟡🟢 et le poids mesuré de l'unité (issu de prioritesBac), ainsi
// qu'un encart « l'essentiel en 3 phrases » pour les notions les plus
// lourdes. » Chiffrage : « 11/11 unités étiquetées ; 1 encart de synthèse
// par fiche ; 3 phrases maximum ».
//
// ANTI-INVENTION (règle d'or du dépôt) :
//   · les chiffres et les 🔴🟡🟢 viennent UNIQUEMENT de `prioritesBac.ts`,
//     lui-même dérivé des 65 idées BAC mesurées (`unitPressure`) — aucune
//     pondération ministérielle n'est prétendue ;
//   · l'encart est une EXTRACTION VERBATIM des 3 premières phrases de la
//     fiche (`shortAnswer`) — jamais une reformulation, jamais une phrase
//     générée : on trie et on coupe, on n'écrit rien ;
//   · unité inconnue ou fiche vide → chaîne vide, pas d'étiquette fabriquée.

import { prioritePourUnite, phrasePrioriteAr } from '../data/prioritesBac';
import type { BacExerciseIdea } from '../data/bacSessionIndex';

/** Ligne 🔴🟡🟢 + poids mesuré d'une unité — vide si unité inconnue. */
export function lignePrioriteUniteAr(unitId: number | null | undefined): string {
  if (unitId == null) return '';
  const p = prioritePourUnite(unitId);
  return p ? phrasePrioriteAr(p) : '';
}

/** Unité PORTEUSE d'un exercice réel = premier rang de `unitIds` (mesuré). */
export function unitePorteuseExercice(idea: BacExerciseIdea): number | null {
  return idea.unitIds.length > 0 ? idea.unitIds[0] : null;
}

/** Ligne de priorité d'un exercice réel, issue de son unité porteuse. */
export function lignePrioriteExerciceAr(idea: BacExerciseIdea): string {
  return lignePrioriteUniteAr(unitePorteuseExercice(idea));
}

/**
 * Les 3 PREMIÈRES PHRASES de la fiche, MOT POUR MOT.
 * Découpe sur ponctuation forte (`.`, `!`, `?`) suivie d'un espace ; garde
 * l'ordre du texte source, supprime les vides, plafonne à 3. Une fiche plus
 * courte rend ses phrases telles quelles (jamais de bourrage).
 */
export function troisPhrasesEssentiel(shortAnswer: string): string {
  if (!shortAnswer) return '';
  return shortAnswer
    .split(/(?<=[.!?])\s+/u)
    .map((phrase) => phrase.trim())
    .filter(Boolean)
    .slice(0, 3)
    .join(' ');
}

/**
 * Encart « l'essentiel en 3 phrases » — vide si la fiche n'a aucune phrase,
 * ou si `alreadyDisplayed` contient déjà ces phrases (zéro répétition verbatim).
 */
export function encartEssentielAr(shortAnswer: string, alreadyDisplayed?: string): string {
  const phrases = troisPhrasesEssentiel(shortAnswer);
  if (!phrases) return '';
  if (alreadyDisplayed) {
    const displayedTrimmed = alreadyDisplayed.trim();
    if (displayedTrimmed === shortAnswer.trim() || displayedTrimmed.includes(phrases)) {
      return '';
    }
  }
  return `\n\n📌 الخلاصة في 3 جمل : ${phrases}`;
}
