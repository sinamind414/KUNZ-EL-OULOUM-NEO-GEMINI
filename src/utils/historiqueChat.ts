// historiqueChat.ts — RECO C6 (audit Coach/Capitaine 2026-11-14) : persister
// et retrouver l'historique du tuteur.
//
// Constat : les messages du Capitaine vivaient UNIQUEMENT en state React — au
// refresh, TOUTE la conversation disparaissait (seul l'état moteur persistait,
// d'où le correctif B3 qui neutralise un quiz invisible). Reco : « Sauvegarder
// localement les N derniers échanges (bornés pour les petits appareils),
// permettre de reprendre une conversation, rechercher un échange passé,
// épingler une réponse et l'exporter en PDF/texte. »
//
// Chiffrage honoré :
//   · 50 derniers messages conservés (borne stricte, petits appareils) ;
//   · reprise : restauration AUTOMATIQUE au montage (la conversation continue
//     d'elle-même — pas besoin d'un bouton qui répare ce qui n'est plus cassé) ;
//   · recherche (normalisation arabe — hamza, taa marbouta, article « ال ») ;
//   · épingles : une réponse épinglée n'est JAMAIS évincée par la borne 50 ;
//   · export TEXTE (le PDF exigerait une dépendance hors ligne impossibles à
//     ajouter proprement — l'export .txt est celui qu'un téléphone peut
//     réellement rouvrir hors ligne ; Non vérifiable côté PDF).
//
// Ce qui n'est PAS persisté (et pourquoi) : le champ `action` (quickActions,
// quiz, sources, reward). Un quiz invisible au refresh est neutralisé par B3 —
// rejouer ses quickActions serait router des boutons vers une session morte.
// La barre de parcours (JOURNEY_BUTTONS) et le prochain message du moteur
// régénèrent des actions vivantes. `pinned` est persisté, lui.

import { normalizeArabic } from './arabicNormalize';
import type { ChatMessage } from '../types';
import {
  isEncryptedEnvelope,
  readEncryptedStorage,
  readEncryptedStorageAsync,
  writeEncryptedStorage,
} from '../lib/secureLocalStorage';

export interface MessageHistorique {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  timestamp: string;
  /** Réponse épinglée par l'élève — jamais évincée par la borne 50. */
  pinned?: boolean;
}

/** Chiffrage de la reco : « 50 derniers messages conservés ». */
export const MAX_MESSAGES_HISTORIQUE = 50;

const CLE_HISTORIQUE = 'capitaine_chat_history_v1';

function estLisible(v: unknown): v is MessageHistorique {
  if (typeof v !== 'object' || v === null) return false;
  const m = v as Record<string, unknown>;
  return (
    typeof m.id === 'string' &&
    (m.sender === 'user' || m.sender === 'ai') &&
    typeof m.text === 'string' &&
    typeof m.timestamp === 'string'
  );
}

/** Charge l'historique persisté (chiffré ou legacy JSON — jamais une exception). */
export function chargerHistorique(): MessageHistorique[] {
  if (typeof window === 'undefined') return [];
  try {
    const brut = window.localStorage.getItem(CLE_HISTORIQUE);
    if (!brut) return [];
    if (isEncryptedEnvelope(brut)) {
      const dec = readEncryptedStorage<unknown>(CLE_HISTORIQUE);
      if (dec.ok && Array.isArray(dec.data)) {
        return dec.data.filter(estLisible);
      }
      return [];
    }
    const parsed: unknown = JSON.parse(brut);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(estLisible);
  } catch {
    return [];
  }
}

/** Charge l'historique chiffré AES-256-GCM via Web Crypto API (avec migration transparente). */
export async function chargerHistoriqueAsync(): Promise<MessageHistorique[]> {
  if (typeof window === 'undefined') return [];
  try {
    const brut = window.localStorage.getItem(CLE_HISTORIQUE);
    if (!brut) return [];
    if (isEncryptedEnvelope(brut)) {
      const dec = await readEncryptedStorageAsync<unknown>(CLE_HISTORIQUE);
      if (dec.ok && Array.isArray(dec.data)) {
        return dec.data.filter(estLisible);
      }
      return [];
    }
    const parsed: unknown = JSON.parse(brut);
    if (!Array.isArray(parsed)) return [];
    const valid = parsed.filter(estLisible);
    // Transparently upgrade legacy plaintext chat history to AES-256-GCM
    writeEncryptedStorage(CLE_HISTORIQUE, valid);
    return valid;
  } catch {
    return [];
  }
}

/** Persiste l'historique chiffré (AES-256-GCM via Web Crypto API) : toutes les épingles +
 *  les derniers messages non épinglés, total ≤ 50. Purement local, jamais de réseau. */
export function persisterHistorique(messages: readonly MessageHistorique[]): void {
  if (typeof window === 'undefined') return;
  const epingles = messages.filter((m) => m.pinned === true);
  const nonEpingles = messages.filter((m) => m.pinned !== true);
  const budgetNonEpingles = Math.max(0, MAX_MESSAGES_HISTORIQUE - epingles.length);
  const conserves = [...epingles, ...nonEpingles.slice(-budgetNonEpingles)];
  try {
    writeEncryptedStorage(CLE_HISTORIQUE, conserves);
  } catch {
    // Quota plein (petit appareil) : on ne casse jamais le chat pour un storage.
  }
}

/** Bascule l'épingle d'un message — PUR (renvoie un nouveau tableau, même type). */
export function basculerEpingle<T extends MessageHistorique>(
  messages: readonly T[],
  id: string,
): T[] {
  return messages.map((m) => (m.id === id ? { ...m, pinned: !m.pinned } : m));
}

/** Recherche insensible : hamza/article/taa marbouta normalisés par
 *  normalizeArabic (même utilitaire que le moteur — une seule règle). */
export function rechercherHistorique<T extends MessageHistorique>(
  messages: readonly T[],
  requete: string,
): T[] {
  const aiguille = normalizeArabic(requete);
  if (!aiguille) return [...messages];
  return messages.filter((m) => normalizeArabic(m.text).includes(aiguille));
}

/** Texte d'export (.txt) : lisible hors ligne, sans mise en forme perdue. */
export function texteExportAr(messages: readonly MessageHistorique[]): string {
  const enTete = `محادثة كوتش سينا — مرشدك لفهم الدرس\nتاريخ التصدير : ${new Date().toLocaleDateString('ar-EG')}\nعدد الرسائل : ${messages.length}\n${'—'.repeat(30)}\n`;
  return (
    enTete +
    messages
      .map((m) => {
        const qui = m.sender === 'user' ? 'التلميذ' : 'كوتش سينا';
        const epingle = m.pinned ? ' [مثبّتة]' : '';
        return `[${m.timestamp}] ${qui}${epingle} :\n${m.text}\n`;
      })
      .join('\n')
  );
}

/** Efface l'historique persisté (lié au bouton « مسح المحادثة »). */
export function effacerHistorique(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(CLE_HISTORIQUE);
  } catch {
    // Rien à faire : une suppression qui échoue ne doit pas casser le chat.
  }
}

/** Conversion ChatMessage → historique (le champ `action` est VOLONTAIREMENT
 *  abandonné — voir l'en-tête du fichier). */
export function versHistorique(msg: ChatMessage): MessageHistorique {
  return { id: msg.id, sender: msg.sender, text: msg.text, timestamp: msg.timestamp, pinned: msg.pinned === true ? true : undefined };
}
