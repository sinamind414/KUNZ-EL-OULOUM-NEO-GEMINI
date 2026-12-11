// bilanRappelsCoach.ts — RECO C11 (audit Coach/Capitaine 2026-11-14) :
// rendre le SRS visible dans l'interface du coach.
//
// Reco C11 : « Afficher les rappels dus (16 concepts + mémoire par question),
// la prochaine échéance et une courbe simple de consolidation ; relier
// explicitement le rappel de 3 questions du Capitaine au calendrier SM-2
// global. » Chiffrage : « 1 écran mes rappels ; 16 concepts + questions
// ratées ; prochaine échéance visible ».
//
// ⚠️ HONNÊTETÉ (règle m1 du dépôt, cf. utils/bilanSrs.ts) :
//   · AUCUN « pourcentage de rétention » — SM-2 ne mesure pas cela ;
//   · la « courbe » est un histogramme des `reps` RÉELLEMENT persistés
//     (nombre de restitutions réussies par élément), pas une courbe inventée ;
//   · toutes les données arrivent en paramètre — ce module est PUR (pas de
//     localStorage, pas de Date.now(), pas d'import de corpus lourd).
//
// Les identifiants suivis sont exactement ceux du calendrier SM-2 global :
//   · `fc_q_<id>` → mémoire par question de QCM (source des 3 questions que
//     le Capitaine tire en premier, cf. lib/invitationCapitaine.ts) ;
//   · les clés reconnues par `estConceptRappel` → concepts du corpus de
//     rappel espacé (16 manuels + auto).

import type { BanqueRappels } from '../lib/rappelAdaptatif';

const JOUR_MS = 86_400_000;
const PREFIXE_QUESTION = 'fc_q_';

export interface ParametresBilanRappels {
  maintenant: number;
  banque: BanqueRappels;
  /** Clés du corpus MANUEL (16) — fournies par l'appelant, zéro import de donnée ici. */
  conceptsManuels: readonly string[];
  /** Prédicat pur « appartient au corpus de rappel » (manuel + auto). */
  estConceptRappel: (id: string) => boolean;
  /** Questions ratées pendant la session de chat en cours. */
  questionsRateesSession: number;
}

export interface BilanRappelsCoach {
  conceptsManuels: number;
  conceptsAuto: number;
  conceptsSuivis: number;
  conceptsDus: number;
  questionsMemorisees: number;
  questionsDues: number;
  questionsRateesSession: number;
  /** Jours avant la toute prochaine échéance SM-2 — null si aucune mémoire. */
  prochaineEcheanceJours: number | null;
  /** Histogramme des `reps` persistés : 0 / 1 / 2 / 3 et plus. */
  consolidation: readonly [number, number, number, number];
}

export function bilanRappelsCoach(p: ParametresBilanRappels): BilanRappelsCoach {
  const manuels = new Set(p.conceptsManuels);
  const buckets: [number, number, number, number] = [0, 0, 0, 0];
  const bilan: BilanRappelsCoach = {
    conceptsManuels: p.conceptsManuels.length,
    conceptsAuto: 0,
    conceptsSuivis: 0,
    conceptsDus: 0,
    questionsMemorisees: 0,
    questionsDues: 0,
    questionsRateesSession: Math.max(0, p.questionsRateesSession),
    prochaineEcheanceJours: null,
    consolidation: buckets,
  };
  let prochaine: number | null = null;

  for (const [id, etat] of Object.entries(p.banque)) {
    if (etat.dueAt > p.maintenant) {
      const jours = Math.ceil((etat.dueAt - p.maintenant) / JOUR_MS);
      if (prochaine === null || jours < prochaine) prochaine = jours;
    }
    if (id.startsWith(PREFIXE_QUESTION)) {
      bilan.questionsMemorisees += 1;
      if (etat.dueAt <= p.maintenant) bilan.questionsDues += 1;
      continue;
    }
    if (!p.estConceptRappel(id)) continue;
    bilan.conceptsSuivis += 1;
    if (!manuels.has(id)) bilan.conceptsAuto += 1;
    if (etat.dueAt <= p.maintenant) bilan.conceptsDus += 1;
    const bucket = Math.min(3, Math.max(0, etat.reps));
    buckets[bucket] += 1;
  }
  bilan.prochaineEcheanceJours = prochaine;
  return bilan;
}

/** Barres Unicode : hauteur PROPORTIONNELLE aux comptes mesurés (jamais un %). */
export function courbeConsolidationAr(consolidation: readonly number[]): string {
  const hauteurs = ['▁', '▂', '▃', '▄', '▅'];
  const max = Math.max(0, ...consolidation);
  return consolidation
    .map((v) => {
      if (v <= 0 || max <= 0) return '▁';
      return hauteurs[Math.max(0, Math.min(4, Math.round((v / max) * 4)))];
    })
    .join('');
}

function motAr(n: number, singulier: string, pluriel: string): string {
  return n === 1 ? singulier : pluriel;
}

function joursAr(n: number): string {
  if (n === 0) return 'اليوم';
  if (n === 1) return 'غداً';
  if (n === 2) return 'بعد يومين';
  return `بعد ${n} أيام`;
}

/** L'écran « mes rappels », en فصحى, avec chiffres tous dérivés du bilan. */
export function texteBilanRappelsAr(b: BilanRappelsCoach): string {
  const echeance =
    b.prochaineEcheanceJours == null
      ? 'لا يوجد موعد مسجَّل بعد'
      : `الموعد القادم : ${joursAr(b.prochaineEcheanceJours)}`;
  const courbe = courbeConsolidationAr(b.consolidation);
  return (
    `📅 **مراجعاتي — ذاكرة التمرين المتباعد**\n\n` +
    `🧠 المفاهيم : ${b.conceptsManuels} يدوياً + ${b.conceptsAuto} تلقائياً،` +
    ` ومنها ${b.conceptsSuivis} ${motAr(b.conceptsSuivis, 'مفهوم', 'مفاهيم')} محفوظة في سجلّك.\n` +
    `🔁 مستحقة الآن : ${b.conceptsDus} ${motAr(b.conceptsDus, 'مفهوم', 'مفاهيم')}` +
    ` و ${b.questionsDues} ${motAr(b.questionsDues, 'سؤال', 'أسئلة')}` +
    ` (من ${b.questionsMemorisees} ${motAr(b.questionsMemorisees, 'سؤال', 'أسئلة')} لها ذاكرة).\n` +
    `❓ أخطأتَها في هذه الجلسة : ${b.questionsRateesSession} ${motAr(b.questionsRateesSession, 'سؤال', 'أسئلة')}.\n` +
    `📆 ${echeance}.\n` +
    `📈 توزيع مراحل التثبيت : ${courbe}  (0 / 1 / 2 / 3+ استرجاعاً ناجحاً — من السجلّ، لا تقدير).\n\n` +
    `🔗 أول 3 أسئلة يطرحها كوتش سينا تُسحب من بطاقات SM-2 المستحقة نفسها:` +
    ` نفس التقويم الذي تراه هنا، ولو أن الاستجابة تتم في المحادثة.`
  );
}
