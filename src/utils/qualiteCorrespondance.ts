// qualiteCorrespondance.ts — RECO C7 (audit Coach/Capitaine 2026-11-14) :
// requalifier le pourcentage de confiance en « qualité de correspondance ».
//
// Constat de l'audit : le chat affichait « الثقة: 85 % » — un chiffre issu de
// la correspondance question ↔ index de contenu, lisible par l'élève comme
// une PROBABILITÉ de justesse (« fausse assurance »). Chiffrage : « 1 libellé
// + 1 info-bulle ; 0 chiffre présenté comme une probabilité ».
//
// Étalonnage des seuils (décision documentée, NON probabiliste) : les valeurs
// viennent de la mesure C1 (batterie de fidélité 2026-11-11, 428 questions) :
//   · conf ≥ 85 : réponses stables, routage clair (mesuré : 85-92) ;
//   · conf < 65 : zone où la batterie a mesuré les vrais faux-accepts
//     (ex. « الجدول الدوري » chimie, conf 55 — accepté à tort) ;
//   · entre les deux : correspondance partielle, contenu pertinent mais
//     question pas exactement couverte.
// Les seuils décrivent la QUALITÉ D'APPAIRAGE avec l'index, jamais la
// probabilité que la réponse soit juste.
//
// Ce module ne touche PAS à `confidence` elle-même (le moteur continue de la
// calculer et de la journaliser) : seule l'AFFICHAGE change — libellé
// فصحى + info-bulle, aucun pourcentage rendu à l'élève.

/** Niveau interne (code, jamais affiché tel quel). */
export type NiveauCorrespondance = 'forte' | 'moyenne' | 'faible';

/** Confiance ≥ 85 : appairage clair question ↔ index. */
export const SEUIL_CORRESPONDANCE_FORTE = 85;
/** Confiance < 65 : zone mesurée des faux-accepts (batterie C1). */
export const SEUIL_CORRESPONDANCE_FAIBLE = 65;

export function niveauCorrespondance(confidence: number): NiveauCorrespondance {
  if (confidence >= SEUIL_CORRESPONDANCE_FORTE) return 'forte';
  if (confidence >= SEUIL_CORRESPONDANCE_FAIBLE) return 'moyenne';
  return 'faible';
}

/** Libellé affiché (فصحى) : « مطابقة قوية / متوسطة / ضعيفة ». */
export function etiquetteCorrespondanceAr(confidence: number): string {
  switch (niveauCorrespondance(confidence)) {
    case 'forte':
      return 'مطابقة قوية';
    case 'moyenne':
      return 'مطابقة متوسطة';
    default:
      return 'مطابقة ضعيفة';
  }
}

/** Info-bulle : ce que mesure l'indicateur — et ce qu'il ne mesure PAS. */
export const INFOBULLE_CORRESPONDANCE_AR =
  'مؤشر المطابقة : يقيس مدى تقاطع سؤالك مع فهرس محتوى التطبيق — وليس احتمالاً بصحة الإجابة. الإجابة تبقى تحتاج تدقيقك.';
