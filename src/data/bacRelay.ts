// bacRelay.ts — LE RELAIS CHAT → VRAIE BANQUE BAC (reco C2, tranche 2026-11-15).
//
// Reco C2 (audit externe « Coach / Tutor / Capitaine », 2026-11-14) :
// « Brancher le coach sur la vraie banque BAC (65 exercices réels, 28 PDF) —
// après chaque réponse notionnelle, proposer 1 exercice réel de la session/du
// type correspondant ; durée officielle 4 h 30, barème 5/7/8, accès au corrigé
// seulement à la fin. Faire du défi BAC un sas vers les sujets officiels. »
//
// Ce module est un PASSAGE PUR vers du contenu EXISTANT : il ne crée AUCUN
// exercice. Chaque proposition est une entrée `BacExerciseIdea` de
// `bacSessionIndex.ts` (exercice réellement tombé, lu dans le sujet officiel
// ONEC, URL dans `BAC_SESSION_SOURCES`). Les chiffres affichés — points 5/7/8,
// année, numéro de sujet et d'exercice — sont les champs mesurés de la banque.
//
//   · La DURÉE officielle (4 h 30) et le barème 5/7/8 sont la structure
//     officielle de l'épreuve telle que documentée dans le dépôt
//     (src/data/sujetsBlancs/sujetBlanc1.ts : « notés 5 + 7 + 8 = 20 points,
//     durée 4 h 30 — la structure officielle de l'épreuve ») ;
//   · le CORRIGÉ n'est JAMAIS imprimé dans le chat : la source officielle
//     (`BAC_SESSION_SOURCES`) reste l'autorité, consultable EN FIN de travail —
//     c'est le « accès au corrigé seulement à la fin » de la reco ;
//   · l'unité d'une carte du chat est une APPROXIMATION documentée
//     (domainToUnit du moteur) : elle sert à CHOISIR la proposition, jamais à
//     afficher une affirmation fausse (« cet exercice est sur cette notion »).

import {
  BAC_IDEAS,
  BAC_SESSION_SOURCES,
  ideasForUnit,
  sourcesForYear,
  type BacExerciseIdea,
} from './bacSessionIndex';

import {
  lignePrioriteExerciceAr,
} from '../utils/prioriteChat';

/** Structure officielle de l'épreuve (documentée dans le dépôt, non inventée).
 *  [INTERPRÉTATION] « structure actuelle » : le format 5/7/8 s'est stabilisé à
 *  partir de la session 2017 (bacSessionIndex) — les exercices 2016/2017
 *  affichent leurs points réels (6/5/9, 6/7/7), jamais un chiffre falsifié. */
export const BAREME_OFFICIEL_AR =
  'بنية الإطار الحالية : 5 + 7 + 8 = 20 نقطة (منذ دورة 2017)، المدة الرسمية : 4 سا و30 د';

/** Jusqu'à 3 exercices réels par thème (chiffrage de la reco C2). */
export const NB_EXERCICES_PAR_THEME = 3;

/** Exercices réels où l'unité est PORTEUSE (rang 0), récents d'abord. */
export function exercicesDeUnite(unitId: number): BacExerciseIdea[] {
  return ideasForUnit(unitId).filter((i) => i.unitIds[0] === unitId);
}

/** Jusqu'à 3 exercices réels pour une unité — aucune invention. */
export function troisExercicesPourUnite(unitId: number): BacExerciseIdea[] {
  return exercicesDeUnite(unitId).slice(0, NB_EXERCICES_PAR_THEME);
}

/** Ligne de relais après une réponse notionnelle : UN exercice réel.
 *  Les champs sont VERBATIM de la banque ; le corrigé reste à la source.
 *  C8 : `avecPriorite` ajoute 🔴🟡🟢 + poids mesuré de l'unité porteuse. */
export function ligneRelayBacAr(idea: BacExerciseIdea, avecPriorite = false): string {
  const base = `📎 تمرين BAC حقيقي : **${idea.titleAr}** — دورة ${idea.year}، الموضوع ${idea.sujet}، التمرين ${idea.exercice} (${idea.points} نقطة).\nالسؤال: ${idea.ideaAr}\nالمصدر الرسمي للموضوع: ${sourcesForYear(idea.year)?.url ?? '—'} (التصحيح في المصدر نفسه — لا يُفتح إلا بعد إنجاز التمرين).`;
  if (!avecPriorite) return base;
  const priorite = lignePrioriteExerciceAr(idea);
  return priorite ? `${base}\n${priorite}` : base;
}

/** Lignes du menu : jusqu'à 3 exercices réels d'un thème.
 *  C8 : `avecPriorite` étiquette CHAQUE exercice de son unité porteuse. */
export function lignesMenuBacAr(ideas: readonly BacExerciseIdea[], avecPriorite = false): string {
  return ideas
    .map((i, n) => {
      const base = `${n + 1}. **${i.titleAr}** — دورة ${i.year}، الموضوع ${i.sujet}، التمرين ${i.exercice} (${i.points} نقطة)\n   ${i.ideaAr}`;
      if (!avecPriorite) return base;
      const priorite = lignePrioriteExerciceAr(i);
      return priorite ? `${base}\n   ${priorite}` : base;
    })
    .join('\n');
}

/** Résumé MESURÉ des sessions couvertes (2016→2026, trou déclaré exclu). */
export function resumeSessionsBacAr(): {
  lignes: string;
  totalIdeas: number;
  sessions: number;
  annees: number[];
} {
  const parAnnee = new Map<number, number>();
  for (const idea of BAC_IDEAS) {
    parAnnee.set(idea.year, (parAnnee.get(idea.year) ?? 0) + 1);
  }
  const annees = [...parAnnee.keys()].sort((a, b) => a - b);
  const lignes = annees
    .map((y) => `· دورة ${y} : ${parAnnee.get(y)} تمرينات مفهرسة`)
    .join('\n');
  return { lignes, totalIdeas: BAC_IDEAS.length, sessions: annees.length, annees };
}

/** URL du sujet officiel d'une année (null si l'année n'est pas couverte). */
export function urlSujetOfficiel(year: number): string | null {
  return BAC_SESSION_SOURCES.find((s) => s.year === year)?.url ?? null;
}
