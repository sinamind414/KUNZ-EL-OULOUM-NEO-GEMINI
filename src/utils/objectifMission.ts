// objectifMission.ts — RECO a1-R1 / a3-R04 (audits externes du 19/11/2026) :
// l'objectif de note 10/14/18 devient une RÈGLE DE PORTÉE pour la mission
// quotidienne, pas seulement un affichage.
//
// ⚠️ PÉRIMÈTRE SIGNÉ (audit coach 2026-11-06) : ce module NE touche PAS au
// profil élève (`profilEleve.ts` / `boussole_profil_eleve`) ni aux invitations
// du Capitaine (`invitationCapitaine.ts`). Il lit UNIQUEMENT le store
// `positionnement.ts` (`kunz_positionnement_v1`), déjà câblé par C4 pour les
// unités ratées. Le verrou `profilEleveInerte.lock.test.ts` reste vert.
//
// RÈGLE (interprétation pédagogique assumée, affichée comme telle — pas une
// pondération ministérielle) :
//   · objectif ≤ 11/20  → « أساسي » : on limite le cœur aux unités
//     INDISPENSABLES (rang 1-3 de prioritesBac) ;
//   · 12 à 15/20        → « تثبيت » : indispensables + importantes (rang 1-7) ;
//   · ≥ 16/20           → « تفوق » : toutes les unités + ouverture du sas
//     banque BAC (sujets complexes réels).
// Aucune unité n'est inventée : la liste vient de `PRIORITES_BAC` (11/11
// unités, dérivée des 65 idées BAC mesurées). Si le filtre ne laisse aucune
// carte, l'appelant retombe sur l'ensemble — jamais de mission bloquée.

import { PRIORITES_BAC } from '../data/prioritesBac';

export type ProfilObjectif = 'bases' | 'consolidation' | 'excellence';

export interface RegleObjectif {
  profil: ProfilObjectif;
  /** Unités éligibles ; null = aucune restriction (toutes les unités). */
  unitesEligibles: readonly number[] | null;
  /** Vrai = proposer aussi le sas « أفكار التمارين الرسمية » (sujets complexes). */
  ouvrirBanqueBac: boolean;
  libelleAr: string;
}

/** Libellés فصحى — une seule voix, jamais reformulés ailleurs. */
export const LIBELLES_PROFIL_OBJECTIF: Record<ProfilObjectif, string> = {
  bases: 'أساسي — الوحدات التي لا يمكن تأجيلها',
  consolidation: 'تثبيت — الوحدات الأساسية والمتوسطة',
  excellence: 'تفوق — كل الوحدات وتمارين البكالوريا الحقيقية',
};

function unitesDeNiveaux(niveaux: readonly string[]): number[] {
  return PRIORITES_BAC.filter((p) => niveaux.includes(p.niveau)).map((p) => p.unitId);
}

/**
 * Règle de portée dérivée de l'objectif /20.
 * `null` = aucun objectif fixé (ou valeur invalide) → comportement inchangé.
 */
export function reglePourObjectif(note: number | null | undefined): RegleObjectif | null {
  if (note == null || !Number.isFinite(note)) return null;
  if (note <= 11) {
    return {
      profil: 'bases',
      unitesEligibles: unitesDeNiveaux(['indispensable']),
      ouvrirBanqueBac: false,
      libelleAr: LIBELLES_PROFIL_OBJECTIF.bases,
    };
  }
  if (note <= 15) {
    return {
      profil: 'consolidation',
      unitesEligibles: unitesDeNiveaux(['indispensable', 'important']),
      ouvrirBanqueBac: false,
      libelleAr: LIBELLES_PROFIL_OBJECTIF.consolidation,
    };
  }
  return {
    profil: 'excellence',
    unitesEligibles: null,
    ouvrirBanqueBac: true,
    libelleAr: LIBELLES_PROFIL_OBJECTIF.excellence,
  };
}

/** La carte (unité déduite) est-elle dans la portée de l'objectif ? */
export function carteDansPorteeObjectif(
  unitId: number | null | undefined,
  regle: RegleObjectif | null,
): boolean {
  if (!regle || regle.unitesEligibles == null || unitId == null) return true;
  return regle.unitesEligibles.includes(unitId);
}

/** Ligne affichée dans la mission : objectif + portée, en فصحى (sans retour final). */
export function ligneObjectifMissionAr(note: number | null, regle: RegleObjectif | null): string {
  if (note == null || !regle) return '';
  return `\n🎯 هدفك: ${note}/20 — ${regle.libelleAr}`;
}