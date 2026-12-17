// src/data/tutorKnowledgeRuntime.ts — Phase B découpage bundle (2026-10-16).
//
// Miroir exact de lessonIndexRuntime.ts pour la base des opuscules
// (`src/tutorKnowledge.ts`, 472 Ko, 428 chunks) : le JSON est émis par le
// build (plugin Vite `kunz-tutor-bases-json`, dist/tutor/knowledge.json) puis
// récupéré par fetch au premier montage d'une vue du tuteur.
//
// PATCH beta-rc2 Lot 2 — état de chargement EXPLICITE :
//   · `getTutorKnowledgeState()` expose { status: idle|loading|ready|degraded,
//     errorReason? } au lieu d'une dégradation silencieuse ;
//   · en `degraded`, l'UI affiche « قاعدة المعرفة غير متاحة حالياً » +
//     « إعادة المحاولة » — jamais un faux « لم أجد » ;
//   · `reessayerTutorKnowledge()` relance un vol après échec.
// Contrats conservés :
//   · le module source n'est PAS importé ici (type-only uniquement) ;
//   · `tutorKnowledgeSiChargee()` retourne null tant que les données ne sont
//     pas arrivées (compat moteurs/tests existants) ;
//   · idempotent et mono-vol : les appels répétés partagent la même promesse.

import type { TutorKnowledgeChunk } from '../tutorKnowledge';

let donnees: TutorKnowledgeChunk[] | null = null;
let volEnCours: Promise<void> | null = null;

export type TutorKnowledgeLoadStatus = 'idle' | 'loading' | 'ready' | 'degraded';

export interface TutorKnowledgeState {
  status: TutorKnowledgeLoadStatus;
  /** Raison normalisée en cas de dégradation : 'network' | 'timeout' |
   *  `http_<code>` | 'invalid_json' | 'invalid_data'. */
  errorReason?: string;
}

let etat: TutorKnowledgeState = { status: 'idle' };

/** État explicite du chargement (PATCH beta-rc2 Lot 2). */
export function getTutorKnowledgeState(): TutorKnowledgeState {
  return etat;
}

/** Chemin public du JSON émis par le build (précaché par le SW). */
export const CHEMIN_JSON_OPUS = `${(import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/'}tutor/knowledge.json`;

/** true dès que les données sont disponibles (les vues s'en servent pour re-rendre). */
export function tutorKnowledgeChargee(): boolean {
  return donnees !== null;
}

/** Les chunks, ou null tant que le fetch n'est pas terminé. Jamais d'exception. */
export function tutorKnowledgeSiChargee(): TutorKnowledgeChunk[] | null {
  return donnees;
}

/** Injection directe (idempotente). Utilisé par le préchargement des tests. */
export async function definirTutorKnowledge(d: TutorKnowledgeChunk[]): Promise<void> {
  if (donnees) return;
  if (!Array.isArray(d) || d.length === 0) {
    throw new Error('knowledge.json invalide : liste de chunks vide');
  }
  donnees = d;
  etat = { status: 'ready' };
}

/** Classifie une erreur de chargement en raison normalisée (PATCH Lot 2). */
function classerErreurChargement(e: unknown): string {
  if (e instanceof Error) {
    if (e.name === 'AbortError') return 'timeout';
    const httpMatch = e.message.match(/^HTTP (\d+)/);
    if (httpMatch) return `http_${httpMatch[1]}`;
    if (e.message.includes('invalide')) return 'invalid_data';
    if (e instanceof SyntaxError) return 'invalid_json';
  }
  return 'network';
}

/** Relance un chargement après échec (bouton « إعادة المحاولة » de l'UI). */
export function reessayerTutorKnowledge(fetchImpl: typeof fetch = fetch): Promise<void> {
  if (donnees) return Promise.resolve();
  volEnCours = null;
  etat = { status: 'idle' };
  return chargerTutorKnowledge(fetchImpl);
}

/** Fetch du JSON émis par le build avec timeout 10 s.
 *  Succès → état `ready` ; échec → état `degraded` + errorReason normalisée
 *  (jamais de rejet : les appelants lisent l'état via getTutorKnowledgeState). */
export function chargerTutorKnowledge(fetchImpl: typeof fetch = fetch): Promise<void> {
  if (donnees) return Promise.resolve();
  volEnCours ??= (async () => {
    etat = { status: 'loading' };
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const r = await fetchImpl(CHEMIN_JSON_OPUS, { signal: controller.signal });
      if (!r.ok) throw new Error(`HTTP ${r.status} pour ${CHEMIN_JSON_OPUS}`);
      const j = (await r.json()) as TutorKnowledgeChunk[];
      await definirTutorKnowledge(j);
      etat = { status: 'ready' };
    } catch (e: unknown) {
      volEnCours = null; // une requête suivante pourra réessayer
      etat = { status: 'degraded', errorReason: classerErreurChargement(e) };
      console.warn('[tuteur] base des opuscules indisponible :', e);
    } finally {
      clearTimeout(timer);
    }
  })();
  return volEnCours;
}
