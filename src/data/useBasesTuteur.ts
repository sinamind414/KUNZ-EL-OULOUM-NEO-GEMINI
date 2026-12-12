// src/data/useBasesTuteur.ts — Phases A+B découpage bundle (2026-10-16).
//
// Précharge les bases dynamiques du tuteur (fetch des JSON émis par le build
// — plugin kunz-tutor-bases-json :
//   · tutor/lesson-index.json — index des leçons, Phase A (lessonIndexRuntime) ;
//   · tutor/knowledge.json    — opuscules, Phase B (tutorKnowledgeRuntime)) —
// au premier montage d'une vue du tuteur, puis force un re-rendu à l'arrivée
// des données. Idempotent : plusieurs vues partagent les mêmes promesses.
//
// VAGUE 3b — gestion d'erreur + nouvelle tentative manuelle :
//   · le chargement réseau peut échouer (mode avion, serveur injoignable,
//     bundle JSON absent du cache) ;
//   · l'état d'erreur est exposé à la vue pour affichage ;
//   · `reessayer()` relance le préchargement à la demande de l'élève.
// La signature historique `useBasesTuteurPrechargees(): boolean` est conservée
// à l'identique (appelant : AITutorView) pour ne casser aucun appelant.

import { useCallback, useEffect, useState } from 'react';
import { chargerLessonIndex, lessonIndexChargee } from './lessonIndexRuntime';
import { chargerTutorKnowledge, tutorKnowledgeChargee } from './tutorKnowledgeRuntime';

/** Message d'erreur normalisé (arabe, sans terme latin). */
export const MESSAGE_BASES_TUTEUR_ERREUR =
  'تعذّر تحميل قواعد المعلم (دليل الدروس وقاعدة المعرفة). تحقّق من الاتصال بالإنترنت ثم أعد المحاولة.';

export interface EtatBasesTuteur {
  /** `true` dès que les deux bases sont disponibles en mémoire. */
  pretes: boolean;
  /** Message d'erreur arabe, ou `null` si tout va bien. */
  erreur: string | null;
  /** Relance manuellement le préchargement des deux bases. */
  reessayer: () => void;
}

/**
 * Hook complet : état de disponibilité + message d'erreur + fonction de relance.
 * (VAGUE 3b)
 */
export function useBasesTuteur(): EtatBasesTuteur {
  const [pretes, setPretes] = useState(
    lessonIndexChargee() && tutorKnowledgeChargee(),
  );
  const [erreur, setErreur] = useState<string | null>(null);
  const [tentative, setTentative] = useState(0);

  useEffect(() => {
    if (lessonIndexChargee() && tutorKnowledgeChargee()) {
      setPretes(true);
      setErreur(null);
      return;
    }
    let vivant = true;
    setErreur(null);
    Promise.all([chargerLessonIndex(), chargerTutorKnowledge()])
      .then(() => {
        if (!vivant) return;
        if (lessonIndexChargee() && tutorKnowledgeChargee()) {
          setPretes(true);
          setErreur(null);
        } else {
          // Les deux bases n'ont pas pu être chargées (échec réseau ou JSON invalide).
          setErreur(MESSAGE_BASES_TUTEUR_ERREUR);
        }
      })
      .catch(() => {
        if (!vivant) return;
        setErreur(MESSAGE_BASES_TUTEUR_ERREUR);
      });
    return () => {
      vivant = false;
    };
  }, [tentative]);

  const reessayer = useCallback(() => {
    setPretes(false);
    setErreur(null);
    setTentative((t) => t + 1);
  }, []);

  return { pretes, erreur, reessayer };
}

/**
 * Hook historique — signature INCHANGÉE (`boolean`) pour préserver l'appelant
 * existant `AITutorView`. Utilise `useBasesTuteur()` en interne.
 */
export function useBasesTuteurPrechargees(): boolean {
  return useBasesTuteur().pretes;
}
