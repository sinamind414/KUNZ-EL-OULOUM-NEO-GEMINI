# RAPPORT D'AUDIT FORENSIQUE — TRANCHE 05
## Moteurs de Calcul, Précision Numérique & Règles Métier/Pédagogiques

- **Périmètre** : `src/lib/validation/*`, `src/lib/methodoEngine.ts` (notation), `src/lib/methodologyLabEngine.ts` (notation), `src/lib/gamificationEngine.ts`, `src/lib/sm2.ts`, `src/lib/bacPainPointDrills.ts`, `src/lib/bac4ChannelsDrills.ts`, `src/lib/radarStats.ts`, `src/lib/methodoPerformanceAnalytics.ts`, `src/lib/weeklyReviewAnalytics.ts`, `src/lib/bacCountdown.ts`, `src/lib/correctorDictionary.ts`, `src/lib/wilayaLeaderboard.ts`, `src/utils/melangeOptions.ts`, `src/components/AmphotericPhiSimulator.tsx`, `src/components/DnaChargaffDrillCard.tsx`
- **Mode** : Lecture seule (MODE B — Zéro confiance documentation, preuves exécutables)
- **Date d'audit** : 2026-11-28

---

## 1. Résumé Exécutif & Verdict

| Indicateur | Valeur |
|---|---|
| **Verdict global** | **FAIL** |
| **Constats P0 (Critiques)** | 0 |
| **Constats P1 (Élevés)** | 5 (`S05-F001` à `S05-F005`) |
| **Constats P2 (Moyens)** | 3 (`S05-F006` à `S05-F008`) |
| **Constats P3 (Mineurs)** | 0 |
| **Contradictions `DRIFT`** | 2 (`S05-F001`, `S05-F003`) |

**Synthèse** : Bien que la suite unitaire existante passe à 100 % (`92/92`), l'audit forensique du code réel met en évidence des défauts de logique de notation et de précision majeurs :
1. Deux correcteurs officiels de l'application se contredisent frontalement sur le barème BAC algérien (`ربما` et `PPSE` sur fibre musculaire : pénalisés `-6 pts` dans `ValidationEngine` mais exigés/enseignés dans `methodologyLabEngine`).
2. `ValidationEngine` valide des phrases non scientifiques en mode qualitatif (`10/20, passed: true`), échoue systématiquement sur les barèmes `< 10` (`maxScore: 5 → score: 5, passed: false`), et crédite la présence d'unités scientifiques sur n'importe quel mot latin contenant `'g'`, `'l'`, `'s'` ou `'j'`.
3. `stuffingDetector.ts` contient une branche `S32` totalement inatteignable et détruit les marqueurs de structure avant de les détecter (`structured` est toujours `false`).
4. `methodoEngine.evaluateTwoLayerAnswer` calcule un index sur une chaîne normalisée (sans voyelles) puis découpe la chaîne brute `raw`, générant des faux positifs `NUMBERS_IN_CONCLUSION` sur l'arabe voyellé.
5. `gamificationEngine.ts` permet le farming infini du coffre hebdomadaire (`+120 XP` et déblocage de toutes les récompenses en une semaine) et propage `NaN` dans tout le profil XP/note BAC.

---

## 2. Couverture Vérifiée & Exécutions Réelles

| Artefact / Commande | Portée | Résultat verbatim |
|---|---|---|
| `npx --yes tsx --test src/lib/gamificationEngine.test.ts src/lib/radarStats.test.ts src/lib/methodoPerformanceAnalytics.test.ts src/lib/weeklyReviewAnalytics.test.ts src/lib/correctorDictionary.test.ts src/lib/bacCountdown.test.ts src/lib/methodoEngine.test.ts src/lib/methodologyLabEngine.test.ts ...` (20 fichiers Couche 2) | Suite unitaire complète Couche 2 | `exit code 0` — `# tests 92`, `# pass 92`, `# fail 0`, `# skipped 0`, `duration_ms 3294.644084` |
| `TZ=Africa/Algiers npx --yes tsx -e "..."` (PoCs `ValidationEngine`, `stuffingDetector`, `gamificationEngine`, `methodoEngine`, `sm2`, simulateurs) | Reproduction empirique des défauts S05 | Tous les PoCs reproduits (sorties verbatim ci-dessous) |
| `grep -rnE "stuffingDetector\|negationAr" src` | Chaîne d'appel réelle des modules de validation | Importés **uniquement** dans `src/smartTutorEngine.ts:71,107` — absents de `ValidationEngine.ts`, `methodoEngine.ts`, `methodologyLabEngine.ts` |

---

## 3. Constats Détaillés

### S05-F001 — Contradiction frontale de règles métier BAC entre deux correcteurs de l'application (`DRIFT`)
- **Sévérité** : `P1`
- **Catégorie** : Règles métier pédagogiques / `DRIFT` inter-moteurs
- **Preuves `fichier:ligne`** :
  - `src/lib/validation/ValidationEngine.ts:339-341` : pénalise `'ربما'` comme erreur critique **`FORBIDDEN_RUBBAMA` (`-6 pts`)** et exige une formulation affirmative (`'نفترض'`).
  - `src/lib/methodoEngine.ts:856-863` : interdit les formulations hésitantes dans les hypothèses (`تجنّب «...» — الفرضية لازم تكون جازمة`).
  - **Contradiction directe** : `src/lib/methodologyLabEngine.ts:587,594,657` exige et enseigne explicitement `'ربما' / 'قد' / 'يحتمل'` dans les hypothèses, et pénalise au contraire toute formulation affirmative via **`CERTAINTY_IN_HYPOTHESIS`** (`src/lib/methodologyLabEngine.ts:600-606`).
  - **Seconde contradiction scientifique** : `src/lib/validation/ValidationEngine.ts:318-320` sanctionne l'usage de `PPSE` sur jonction neuromusculaire comme piège critique **`WRONG_PPM_PPSE` (`-6 pts`)** (exige `PPM`), tandis que `src/lib/methodologyLabEngine.ts:646,688,694,701` rédige et note `PPSE` comme bonne réponse attendue sur `الليف العضلي` (fibre musculaire).
- **Impact** : Un élève qui applique rigoureusement ce que le Laboratoire de Méthodologie (`methodologyLabEngine`) lui impose perd immédiatement `-6 points` sur la même réponse dans le moteur principal (`ValidationEngine`) et `methodoEngine` (et inversement). Cela détruit la fiabilité pédagogique de la préparation au BAC.
- **Remédiation** : Unifier une source unique de vérité pour les règles de barème algérien (`LOI4_HYPOTHESE` et terminologie `PPM` vs `PPSE` sur plaque motrice) et partager un seul module de détection entre `ValidationEngine`, `methodoEngine` et `methodologyLabEngine`.

---

### S05-F002 — Défauts critiques de notation dans `ValidationEngine` : faux positifs qualitatifs, échec garanti sur `maxScore < 10`, et faux match d'unités latines
- **Sévérité** : `P1`
- **Catégorie** : Moteur de calcul / Logique de notation
- **Preuves `fichier:ligne`** :
  1. **Match d'unités sans bornes de mot + condition `&&` inversée** : `src/lib/validation/ValidationEngine.ts:90,181-187,262` + `src/lib/validation/normalizeAr.ts:30-39`. Le tableau `VALUE_UNIT` inclut les lettres latines isolées `'s'`, `'g'`, `'l'`, `'j'` testées par `norm.includes(needle)` sans délimiteur de mot. Tout mot latin contenant `g`, `l`, `s` ou `j` (ex. `"glucose"`) active `hasUnit() === true`. De plus, la garde `:262` (`if (!hasDigit && !hasUnit)`) n'exige ni chiffre ni unité ensemble : une lettre seule octroie `valueUnitCredit = 1` et supprime l'erreur `MISSING_VALUE_UNIT`.
  2. **Validation de texte non scientifique en mode `qualitative`** : `src/lib/validation/ValidationEngine.ts:294`. Quand `docType === 'qualitative'` et `!qualitativeTrend`, l'absence du mot `'كلما'` suffit à exécuter `matched.add(2)`, déclenchant `EARNED_BASE = 12` (`scoring.ts:27`) → une salutation banale obtient `10/20` (`12 - 2` connecteurs) et **`passed: true`** !
  3. **Seuil et base non proportionnels à `maxScore`** : `src/lib/validation/scoring.ts:27,50` + `src/lib/validation/ValidationEngine.ts:211,485`. `EARNED_BASE = 12` et `DEFAULT_THRESHOLD = 10` sont codés en dur sur `/20` sans mise à l'échelle sur `ctx.maxScore`. Pour un exercice BAC officiel sur `5`, `7` ou `8` points (`OFFICIAL_BAC_EXAM_STRUCTURE`), la note est bornée à `maxScore` (`5/5`), mais `passed = score >= 10` retourne **toujours `false`** !
- **Preuves exécutées (verbatim)** :
  ```text
  V1 ("يمثل المنحنى تغير glucose بدلالة الزمن", analyze/curve/20):
    {"score":1,"maxScore":20,"passed":false,"errors":[{"code":"MISSING_CONNECTORS",...}]}
    -> AUCUNE erreur MISSING_VALUE_UNIT malgré 0 chiffre et 0 unité !

  V2 ("مرحبا بكم في هذا اليوم الجميل جدا", describe/qualitative/20):
    { score: 10, maxScore: 20, passed: true }

  V3 (réponse complète parfaite, analyze/curve, maxScore: 5):
    { score: 5, maxScore: 5, passed: false }
  ```
- **Remédiation** :
  - Exiger une regex de mesure réelle (`/\d+(?:[.,]\d+)?\s*(?:%|ms|mv|s|g|l|j|mol|ua|...)(?![a-z])/i`) pour `hasValueUnit`.
  - Ne jamais créditer une loi positive par simple absence d'un mot interdit (`!hasKullama`) : l'absence de piège doit uniquement éviter une pénalité, jamais attribuer un crédit positif.
  - Calculer le score normalisé sur `[0..1]` ou ramener `EARNED_BASE` et `threshold` proportionnellement à `ctx.maxScore` (`threshold = ctx.maxScore * 0.5`).

---

### S05-F003 — Code mort et contradiction `DRIFT` dans `stuffingDetector.ts` (détection de structure impossible)
- **Sévérité** : `P1`
- **Catégorie** : Code mort / `DRIFT` (commentaire vs implémentation)
- **Preuves `fichier:ligne`** :
  - `src/lib/validation/stuffingDetector.ts:8-10,67` affirme appliquer un seuil tolérant `0.75` (`S32`) pour les réponses structurées (`1)`, `2)`, puces, tirets).
  - **Défaut 1 (ordre de conditions)** : `src/lib/validation/stuffingDetector.ts:108-118` teste `else if (ratio >= 0.6)` (ligne `:108`) **avant** `else if (structured && ratio >= 0.75)` (ligne `:115`). Comme `ratio >= 0.75` implique toujours `ratio >= 0.6`, la branche `S32` (`:115-118`) est **mathématiquement inatteignable**.
  - **Défaut 2 (destruction préalable des marqueurs)** : `stuffingDetector.ts:70,98` appelle `detectStructure(norm)` **après** `normalizeAr(raw)`. Or `src/lib/validation/normalizeAr.ts:24-25` supprime `.`, `)`, `•`, `●`, `-`, `*`, `:`, `─`, `═` et remplace tous les `\n` par des espaces. Aucune regex de `STRUCTURE_MARKERS` (`stuffingDetector.ts:40-45`) ne peut jamais matcher : `structured` vaut **toujours `false`**.
- **Preuve exécutée (verbatim)** :
  ```text
  ST2_structured_75pct ("1) انزيم انزيم...\n2) انزيم...\n3) انزيم..."):
  {
    stuffing_detected: true,
    ratio: 0.8333333333333334,
    structured: false,
    explanation_ar: 'نسبة التكرار اللفظي مرتفعة (83% للكلمة "انزيم") — وسّع المحتوى العلمي'
  }
  ```
- **Remédiation** : Appeler `detectStructure(raw)` sur le texte brut avant `normalizeAr`, et évaluer le seuil conditionnel proprement (`const threshold = structured ? 0.75 : 0.6;`).

---

### S05-F004 — Désalignement d'offsets `normalized` vs `raw` dans `methodoEngine.evaluateTwoLayerAnswer`
- **Sévérité** : `P1`
- **Catégorie** : Précision algorithmique / Corruption d'index de chaîne
- **Preuves `fichier:ligne`** :
  - `src/lib/methodoEngine.ts:881-894` : `conclusionIdx` est calculé par `.indexOf(...)` sur `normalized` (où `normalizeBacText` a supprimé tous les signes diacritiques / harakat / tatweel et développé des contractions darija comme `باش` → `من اجل ان`).
  - À la ligne `:887`, l'extraction de la conclusion fait `const afterConclusion = raw.slice(conclusionIdx);` sur la chaîne **brute** `raw` (dont la longueur diffère fortement de `normalized`).
  - Sur un texte arabe voyellé (diacritiques), `normalized` est beaucoup plus court que `raw` : `raw.slice(conclusionIdx)` commence **au milieu de la partie analyse** (qui contient légitimement les valeurs chiffrées `10` et `50`) et déclenche à tort la pénalité `NUMBERS_IN_CONCLUSION` !
- **Preuve exécutée (verbatim)** :
  ```text
  Input diacritized (conclusion sans aucun chiffre : "وَمِنْهُ نَسْتَنْتِجُ أَنَّ الْإِنْزِيمَ يَتَشَبَّعُ بِالْمَادَّةِ وَلَا تَزِيدُ السُّرْعَةُ أَبَدًا."):
  OFFSET_DIACRITICS: {
    traps: [ 'INTERPRET_IN_ANALYSE', 'NUMBERS_IN_CONCLUSION', 'PREUVE_FAIBLE' ],
    methScore: 2
  }
  ```
- **Remédiation** : Extraire `afterConclusion = normalized.slice(conclusionIdx)` (les chiffres ASCII/arabes restent intacts ou peuvent être vérifiés directement sur la sous-chaîne normalisée).

---

### S05-F005 — Exploit XP/récompenses infini dans `claimWeeklyMysteryChest` et empoisonnement `NaN` dans `gamificationEngine.ts`
- **Sévérité** : `P1`
- **Catégorie** : Intégrité logique / Arithmétique non bornée
- **Preuves `fichier:ligne`** :
  - `src/lib/gamificationEngine.ts:488-529` (`claimWeeklyMysteryChest`) : la fonction ne vérifie **jamais** si `synced.claimedChestWeeks.includes(weekId)` (ni si on est vendredi / éligible) avant d'attribuer `+120 XP` et de débloquer la récompense suivante dans `MYSTERY_CHEST_REWARDS`. Un double-clic ou appel répété débloque les 6 récompenses et génère des XP illimités la même semaine.
  - `src/lib/gamificationEngine.ts:391` (`awardXp`) : `const safeDelta = Math.max(0, Math.round(deltaXp));` ne vérifie pas `Number.isFinite(deltaXp)`. En JS, `Math.max(0, Math.round(NaN)) === NaN`, qui empoisonne définitivement `totalXp`, `weeklyXp`, `getRankForXp` et `computeEstimatedBacGrade` (`:650`).
  - `src/lib/gamificationEngine.ts:649` (`computeEstimatedBacGrade`) : divise `completed_days.length / 40` alors que la feuille de route officielle comporte `100` jours (et le Lab `21` jours) et ne déduplique pas `mastered_flashcards`.
- **Preuves exécutées (verbatim)** :
  ```text
  CHEST_DOUBLE_CLAIM (2 appels consécutifs même vendredi 2026-11-27):
  {
    c1Xp: 470, c1Rewards: [ 'chest_trap_complex_task_deduction' ],
    c2Xp: 590, c2Rewards: [ 'chest_trap_complex_task_deduction', 'chest_trap_lt4_ltc' ],
    claimedWeeks: [ '2026-11-22' ]
  }
  AWARD_NAN: { totalXp: NaN, weeklyXp: NaN, estimatedGrade: NaN }
  ```
- **Remédiation** : Rendre `claimWeeklyMysteryChest` strictement idempotent (retourner l'état inchangé si `synced.claimedChestWeeks.includes(weekId)`). Ajouter `if (!Number.isFinite(deltaXp)) return ...` dans `awardXp`. Aligner le dénominateur de `computeEstimatedBacGrade` sur `TOTAL_BAC_DAYS` (`100`) et dédupliquer via `new Set(...)`.

---

### S05-F006 — Croissance exponentielle non bornée de SM-2 (`Invalid Date`) et faux positif preuve vide (`sm2.ts`)
- **Sévérité** : `P2`
- **Catégorie** : Précision numérique / Débordement temporel
- **Preuves `fichier:ligne`** :
  - `src/lib/sm2.ts:102,120` : ni `ease` ni `intervalDays` n'ont de plafond supérieur. Si `flashcardsSrs.ts:108` borne localement à `INTERVALLE_MAX_JOURS = 21`, les deux consommateurs principaux (`src/lib/curriculumEngine.ts:320` et `src/lib/lessonSm2Schedule.ts:257`) appellent directement `prochainEtatSm2` sans aucun plafond. Après 15 révisions `q=5`, `intervalDays` atteint 45 millions de jours ; à 30 révisions, `dueAt = 6.08e+25` dépasse `±8.64e15 ms` et produit `Invalid Date`.
  - `src/lib/sm2.ts:232-239,269` (`contientPreuve` / `qualiteDepuisPreuves`) : si un terme attendu se normalise en chaîne vide `""` (ex. ponctuation seule `'!!!'`), l'expression `` ` ${texteNu} `.includes(` ${termeNu} `) `` devient `'  '.includes('  ') === true`, attribuant la qualité maximale **`5`** à une réponse vide `""` !
- **Preuves exécutées (verbatim)** :
  ```text
  SM2_15x_Q5: { ease: 4.000000000000001, intervalDays: 45243744, dueDateValid: true }
  SM2_30x_Q5: { ease: 5.499999999999996, intervalDays: 704034884006071600, dueAt: 6.082861397812638e+25, dueDateValid: false }
  SM2_EMPTY_PROOF_BUG (qualiteDepuisPreuves('', { acceptedEvidence: ['!!!'] })): 5
  ```
- **Remédiation** : Borner `ease` à `[1.3, 3.0]` et `intervalDays` à `MAX_SM2_INTERVAL_DAYS = 180` directement dans `prochainEtatSm2`. Retourner `false` immédiatement dans `contientPreuve` si `!termeNu`.

---

### S05-F007 — Cas limites non gardés dans les simulateurs scientifiques (`AmphotericPhiSimulator` / `computeDnaChargaffMetrics`)
- **Sévérité** : `P2`
- **Catégorie** : Robustesse numérique / Règles scientifiques
- **Preuves `fichier:ligne`** :
  - `src/lib/bacPainPointDrills.ts:380-430` (`computeAmphotericState`) : si `pH` ou `pHi` vaut `NaN`, les comparaisons `Math.abs(pH - pHi) <= 0.05` et `pH < pHi` sont toutes deux `false` → le code tombe dans la branche `else` (`pH > pHi`) et génère un texte scientifique absurde (`"بما أن pH الوسط (NaN) أكبر من pHi (6)..."`) et `migrationPercent: NaN`, cassant le `transform` SVG (`src/components/AmphotericPhiSimulator.tsx:96,251`).
  - `src/lib/bac4ChannelsDrills.ts:83-94` (`computeDnaChargaffMetrics`) : pour `totalBases = 100, adeninePct = 49.9`, l'entrée passe la garde `< 50` puis l'arrondi produit `countA = 50, countT = 50, countC = 0, countG = 0`, et retourne `valid: true` avec `atCgRatio: 0` alors que `(A+T)/(C+G) = 100/0` est mathématiquement indéfini (`+∞`). Aucune borne supérieure n'existe sur `totalBases` (`1e12` accepté).
- **Preuves exécutées (verbatim)** :
  ```text
  PH_NAN: { pH: NaN, pHi: 6, netChargeSign: -1, migrationPercent: NaN, bacJustificationAr: 'بما أن pH الوسط (NaN) أكبر من pHi ...' }
  DNA_100_49.9: { valid: true, countA: 50, countT: 50, countC: 0, countG: 0, atCgRatio: 0 }
  ```
- **Remédiation** : Valider `Number.isFinite(pH) && Number.isFinite(pHi)` avec clamp `[0, 14]`. Dans `computeDnaChargaffMetrics`, invalider si `countC + countG <= 0` ou `countA + countT <= 0`, et borner `totalBases` à `[6, 100_000]`.

---

### S05-F008 — Divergences KPI vs Graphique dans `methodoPerformanceAnalytics.ts` et pourcentage non borné dans `curriculumEngine.recordQuizSprint`
- **Sévérité** : `P2`
- **Catégorie** : Cohérence analytique / Validation d'entrées
- **Preuves `fichier:ligne`** :
  - `src/lib/methodoPerformanceAnalytics.ts:230-247` : l'indicateur principal `averageDurationSec` n'agrège que `dailyEntries` dès qu'au moins 1 session quotidienne existe, tandis que la série du graphique `recentSessions` (`:247`) mélange `daily` et `targeted` (`timedEntries.slice(-8)`). La moyenne affichée contredit visuellement les barres du graphique.
  - `src/lib/curriculumEngine.ts:516-527` (`recordQuizSprint`) : ne borne pas `correctCount` à `[0, totalCount]` et ne garde pas contre `NaN`.
- **Preuve exécutée (verbatim)** :
  ```text
  SPRINT_OVER_100 (15/10): { bestPct: 150 }
  SPRINT_NAN (NaN/10): { bestPct: NaN }
  ```
- **Remédiation** : Aligner la population de `averageDurationSec` et `recentSessions` (ou exposer clairement deux séries distinctes). Dans `recordQuizSprint`, borner `pct` sur `[0, 100]` avec garde `Number.isFinite`.

---

## 4. Audit Anti-Tautologie des Tests (Tranche 05)

| Fichier de test | Assertions réelles | Angles morts majeurs (incapable d'échouer sur…) |
|---|---|---|
| `src/lib/methodoEngine.test.ts` (251 L) | Vérifie 5 presets propres (`sample_strong_ar` / `sample_weak_ar`) sans harakat | Jamais de texte arabe voyellé (rate `S05-F004`) ; jamais de test sur `ValidationEngine` ou contradiction avec `methodologyLabEngine` (`S05-F001`) |
| `src/lib/methodologyLabEngine.test.ts` (123 L) | Teste uniquement les `sampleStrongAr`/`sampleWeakAr` écrits dans le même fichier | **Tautologie partielle** : valide que l'auteur du moteur satisfait ses propres règles (`CERTAINTY_IN_HYPOTHESIS`), masquant la contradiction frontale avec `ValidationEngine` et `methodoEngine` (`S05-F001`) |
| `src/lib/gamificationEngine.test.ts` (176 L) | Vérifie 1 ouverture de coffre + `getWeeklyChestStatus().canOpenNow === false` | Ne rappelle jamais `claimWeeklyMysteryChest` une 2e fois directement (rate l'exploit `S05-F005`) ; aucun test `NaN` / `Infinity` / valeurs négatives |
| `src/lib/validation/*` | **AUCUN fichier `.test.ts` trouvé dans `src/lib/validation/`** | 0 % de couverture automatisée sur `ValidationEngine.ts`, `scoring.ts`, `stuffingDetector.ts`, `negationAr.ts`, `normalizeAr.ts` — d'où les 3 bugs majeurs `S05-F002` et `S05-F003` |
| `src/lib/bacCountdown.test.ts` (75 L) | Teste les dates locales et la monotonie de teinte HSL | Ne teste aucune frontière fuseau horaire (UTC vs `Africa/Algiers`) ni `NaN` |

---

## 5. Passe 2 — Chasse Adversariale aux Angles Morts

1. **`negationAr.ts` et `stuffingDetector.ts` absents des moteurs d'évaluation** : le `grep` prouve que ces deux défenses anti-triche/anti-inversion ne sont branchées que dans `src/smartTutorEngine.ts:71,107` (chat tuteur), mais **jamais** appelées dans `ValidationEngine.ts`, `methodoEngine.ts` ni `methodologyLabEngine.ts`. Un élève peut copier-coller des mots-clés en boucle ou nier une proposition (« لا يتوقف التركيب ») dans les évaluateurs de méthodologie sans déclencher `negationAr` ni `stuffingDetector`.
2. **Parité des arrondis** : `computeEstimatedBacGrade` (`gamificationEngine.ts:650`) arrondit au quart de point (`Math.round(raw * 4) / 4`), cohérent avec le barème BAC algérien (`0.25 pt`), mais sans garde sur `NaN` ni sur la taille réelle de la roadmap (`100` jours vs `/40`).

---

## 6. Plan de Remédiation Priorisé

1. **[P1 — Immédiat]** Unifier la règle d'hypothèse BAC et la règle `PPM`/`PPSE` entre `ValidationEngine.ts`, `methodoEngine.ts` et `methodologyLabEngine.ts` (`S05-F001`).
2. **[P1 — Immédiat]** Corriger `ValidationEngine.ts` + `scoring.ts` : mise à l'échelle de `EARNED_BASE` et `threshold` sur `maxScore`, suppression du crédit gratuit qualitatif `:294`, regex stricte valeur+unité (`S05-F002`).
3. **[P1 — Immédiat]** Corriger `stuffingDetector.ts` (détection structure sur `raw` + ordre des seuils `0.75`/`0.6`) et `methodoEngine.ts:887` (`normalized.slice(conclusionIdx)`) (`S05-F003`, `S05-F004`).
4. **[P1 — Immédiat]** Rendre `claimWeeklyMysteryChest` idempotent et blinder `awardXp` / `computeEstimatedBacGrade` contre `NaN`/`Infinity` (`S05-F005`).
5. **[P2 — Court terme]** Plafonner `sm2.ts`, rejeter les termes vides dans `contientPreuve`, blinder `computeAmphotericState`, `computeDnaChargaffMetrics`, `recordQuizSprint`, et ajouter une vraie suite de tests sur `src/lib/validation/*` (`S05-F006` à `S05-F008`).
