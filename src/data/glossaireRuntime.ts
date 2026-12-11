// glossaireRuntime.ts — C9 (audit Coach/Capitaine 2026-11-14, tranche
// 2026-11-15) : le POINTEUR du glossaire bilingue vers le moteur.
//
// Le pattern est celui de `lib/etatEleveRuntime.ts` (TC2/H4) : le moteur est
// SYNCHRONE et est importé statiquement par App → tout ce qu'il consomme
// statiquement finit dans les premiers octets téléchargés par l'élève.
// `glossaireFrAr.ts` (143 paires) est volontairement HORS bundle d'entrée
// (plafond 700 Ko, poidsEntree.verrou) : la vue du chat le charge en DYNAMIQUE
// (import différé, chunk séparé) et dépose ici la fonction de recherche.
//
// Honnêteté : tant que le glossaire n'est pas déposé (première seconde après
// l'ouverture du chat, ou mode test), `termeBilingueDe` renvoie [] — le moteur
// ne redirige RIEN et répond comme avant. Aucune réponse n'est fabriquée à
// partir d'un glossaire absent.
//
// Ce module n'importe QUE les TYPES de glossaireFrAr (`import type`) : aucun
// octet de données ne passe dans le bundle d'entrée, verrouillable par
// source-scan.

import type { EquivalenceFrAr } from './glossaireFrAr';

/** Signature déposée : trouver les termes bilingues d'un texte libre. */
export type ChercheurTermesBilingues = (texte: string) => EquivalenceFrAr[];

let chercheurDepose: ChercheurTermesBilingues | null = null;

/** La vue du chat (import dynamique) dépose ici `termesDansTexte`. */
export function deposerChercheurTermes(fn: ChercheurTermesBilingues): void {
  chercheurDepose = fn;
}

/** Le moteur lit ici — [] tant que le glossaire n'est pas chargé. */
export function termeBilingueDe(texte: string): EquivalenceFrAr[] {
  return chercheurDepose ? chercheurDepose(texte) : [];
}

/** État honnête de la charge (utilisé par les tests de dégradation). */
export function glossaireCharge(): boolean {
  return chercheurDepose !== null;
}

/** Réinitialisation (tests uniquement). */
export function retirerChercheurTermes(): void {
  chercheurDepose = null;
}
