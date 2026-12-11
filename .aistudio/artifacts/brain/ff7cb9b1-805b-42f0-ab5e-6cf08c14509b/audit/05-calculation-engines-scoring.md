# Tranche 05 — Moteurs de Calcul, Précision Numérique & Règles Métier/Barèmes

- **Couche** : Couche 2 — Logique Métier, Calculs & Intégrité Transactionnelle
- **Rôle** : Principal Software Engineer & Staff QA
- **Mode cible** : **MODE B** (Exécution autonome — zéro modification du code produit)

---

## 1. Propriété Exclusive (Périmètre)

### Fichiers exclusifs (24 fichiers)
- `src/lib/sm2.ts` (307L)
- `src/lib/gamificationEngine.ts` (659L)
- `src/lib/validation/ValidationEngine.ts` (505L)
- `src/lib/validation/scoring.ts` (63L)
- `src/lib/validation/messages.ar.ts`
- `src/lib/validation/negationAr.ts`
- `src/lib/validation/normalizeAr.ts`
- `src/lib/validation/stuffingDetector.ts`
- `src/lib/validation/synonyms.ts`
- `src/lib/validation/verbMapping.ts`
- `src/lib/radarStats.ts`
- `src/lib/methodoPerformanceAnalytics.ts`
- `src/lib/weeklyReviewAnalytics.ts`
- `src/lib/wilayaLeaderboard.ts`
- `src/lib/correctorDictionary.ts`
- `src/lib/bacCountdown.ts`
- `src/utils/arabicNormalize.ts`
- `src/utils/qualiteCorrespondance.ts`
- `src/utils/melangeOptions.ts`
- `src/utils/serie.ts`
- `src/components/AmphotericPhiSimulator.tsx`
- `src/components/DnaChargaffDrillCard.tsx`
- `src/components/InteractiveMethodoRadarChart.tsx`
- `src/components/WeeklyReviewChartCard.tsx`

## 2. Hors Périmètre (Exclusions Strictes)
- Transitions d'états workflows & parcours 100 jours → **Tranche 06**
- Concurrence & timers d'exécution → **Tranche 07**
- Schémas de données & fuseaux horaires → **Tranche 08**

## 3. Tests à Auditer (Anti-Tautologie)
- `src/lib/gamificationEngine.test.ts`, `src/lib/radarStats.test.ts`, `src/lib/methodoPerformanceAnalytics.test.ts`, `src/lib/weeklyReviewAnalytics.test.ts`, `src/lib/correctorDictionary.test.ts`, `src/lib/bacCountdown.test.ts`
- **Alerte couverture** : `src/lib/sm2.ts`, `src/lib/validation/*` (8 fichiers), `src/lib/wilayaLeaderboard.ts` et les 4 utilitaires `src/utils/{arabicNormalize,qualiteCorrespondance,melangeOptions,serie}.ts` n'ont **AUCUN fichier de test unitaire dédié**.

---

## 4. Hypothèses Techniques Ancrées (à Prouver ou Réfuter par le Code)

1. **Dérive flottante et intervalle infini/NaN dans `sm2.ts`** (`src/lib/sm2.ts:102, 120, 142, 268-286`) :
   - `etat.ease` n'a aucune borne supérieure (`Math.max(SM2_EASE_MIN, ...)` `:102`) ni arrondi fixe : après des séries parfaites répétées (`q = 5`), `intervalDays = Math.round(etat.intervalDays * ease)` (`:120`) croît exponentiellement et peut dépasser des décennies ou produire `Infinity` / overflow `Date`.
   - Dans `qualiteDepuisPreuves` (`:268-286`), vérifier si `acceptedEvidence` contenant des chaînes vides `""` ou espaces fait matcher `formeComparable("") === "  "` à tort, ou si `minEvidence <= 0` provoque un biais.
2. **Failles de scoring et contournement du barème positif dans `ValidationEngine.ts` + `scoring.ts`** (`src/lib/validation/ValidationEngine.ts:209-502`, `src/lib/validation/scoring.ts:44-62`) :
   - `computePositiveScore` (`scoring.ts:44-54`) : quand `maxScore < 12` (ex. exercice noté sur 5 ou 8 pts), `EARNED_BASE = 12` donne immédiatement le plein `maxScore` dès **1 seul crédit**, rendant les crédits supplémentaires sans effet et écrasant la graduation.
   - `ValidationEngine.ts:14` / imports : `stuffingDetector.ts` et `negationAr.ts` existent dans `src/lib/validation/` mais **ne sont même pas importés** dans `ValidationEngine.ts` (`:5-11`) ! Vérifier si la détection de bourrage de mots-clés et de négation arabe est totalement désactivée en production (code mort critique dans le correcteur !).
   - `ValidationEngine.ts:262` : `if (!hasDigit(raw) && !hasUnit(raw))` — un chiffre seul sans unité (ou une unité seule sans chiffre, ex. la lettre latine isolée `'s'` ou `'g'` ou `'l'` dans `VALUE_UNIT` `:90`!) accorde `valueUnitCredit = 1` !
   - `ValidationEngine.ts:294` : en `docType === 'qualitative'` sans `qualitativeTrend`, ne PAS utiliser `كلما` accorde `matched.add(2)` automatiquement même sur une réponse vide de sens.
3. **Incohérence de calcul de la note BAC estimée et XP négatif/NaN** (`src/lib/gamificationEngine.ts:306-340, 381-412, 639-658`) :
   - `awardXp` (`:391`) : si `deltaXp` vaut `NaN`, `Math.max(0, Math.round(NaN))` renvoie `NaN`, corrompant irréversiblement `totalXp` et `weeklyXp` !
   - `getRankForXp` (`:307`) : idem sur `NaN`/`Infinity`.
   - `computeEstimatedBacGrade` (`:644-657`) : un élève totalement débutant (`radarAvg = 29`, `0` flashcards, `0` jours, `0` XP) obtient déjà `8.5/20` (`6.5 + 0.6*0.29*13 = 8.76 -> 9.0/20`) ; vérifier si la note affichée surestime la préparation réelle et si les divisions par zéro sont impossibles.
4. **Multiplication non bornée ou duplication d'XP sur `claimWeeklyMysteryChest`** (`src/lib/gamificationEngine.ts:488-529`) : `claimWeeklyMysteryChest` ne vérifie **pas** si `weekId` est déjà dans `synced.claimedChestWeeks` avant d'appeler `awardXp(synced, reward.bonusXp)` (`:510`) ! Un double-clic ou appel répété accorde `+120 XP` à l'infini pour la même semaine.
5. **Biais dans le tirage déterministe et les mélanges QCM (`melangeOptions.ts`)** (`src/utils/melangeOptions.ts:155`) : auditer le PRNG/mélange (Fisher-Yates vs `sort(() => Math.random() - 0.5)`) et la préservation de l'indice `correct_index` après permutation.
6. **Précision scientifique et divisions par zéro dans les simulateurs SVT** (`src/components/AmphotericPhiSimulator.tsx`, `src/components/DnaChargaffDrillCard.tsx`) : vérifier les calculs de charge nette des acides aminés autour de `pHi`/`pKa`/`pKb` et les ratios de Chargaff (`(A+T)/(C+G)`, `A+G = T+C`) sur valeurs extrêmes (`0`, `100`, `NaN`).
7. **Parité des formules de moyenne radar et analytics** (`src/lib/radarStats.ts`, `src/lib/methodoPerformanceAnalytics.ts`, `src/lib/weeklyReviewAnalytics.ts`, `src/lib/methodoEngine.ts`) : vérifier si la moyenne radar (`computeRadarAverageScore`) est calculée à l'identique dans tous les dashboards et graphiques.
8. **Classement Wilaya simulé vs réel (`wilayaLeaderboard.ts`)** : vérifier le déterminisme de la fenêtre hebdomadaire (`getCurrentWeekWindow`), le comportement à minuit dimanche et le calcul de rang quand `weeklyXp = 0` ou égalité.

---

## 5. Protocole Forensique & Format de Sortie
- Tester analytiquement les cas limites (`0`, négatif, `NaN`, `Infinity`, tableaux vides, `maxScore != 20`, double appel, chaînes arabes avec diacritiques/proclitiques).
- Produire les constats `T05-01`… au format standard (Section 6).
