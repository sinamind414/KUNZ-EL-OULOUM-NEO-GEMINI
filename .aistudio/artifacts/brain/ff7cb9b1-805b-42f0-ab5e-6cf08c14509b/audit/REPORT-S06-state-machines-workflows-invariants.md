# RAPPORT D'AUDIT FORENSIQUE — TRANCHE 06
## Machines à États, Workflows & Invariants Métier

- **Périmètre** : `server/securityEngine.ts` (cycle de vie paiements/licences), `src/lib/methodoEngine.ts` (transitions jours/séries/radar), `src/lib/methodologyLabEngine.ts` (pont Lab → 21j/100j), `src/lib/curriculumEngine.ts`, `src/lib/guidedFlow.ts`, `src/lib/bacStreamAndMastery.ts`, `src/lib/programPhases.ts`, `src/lib/completedUnitsSprint.ts`, `src/lib/todayChecklist.ts`, `src/components/MorafikMockExamsPanel.tsx`, `src/App.tsx` (`bumpDailyStreak` & transitions)
- **Mode** : Lecture seule (MODE B — Zéro confiance documentation, preuves exécutables)
- **Date d'audit** : 2026-11-28

---

## 1. Résumé Exécutif & Verdict

| Indicateur | Valeur |
|---|---|
| **Verdict global** | **FAIL** |
| **Constats P0 (Critiques)** | 1 (`S06-F001`) |
| **Constats P1 (Élevés)** | 4 (`S06-F002` à `S06-F005`) |
| **Constats P2 (Moyens)** | 1 (`S06-F006`) |
| **Constats P3 (Mineurs)** | 0 |
| **Contradictions `DRIFT`** | 2 (`S06-F002`, `S06-F005`) |

**Synthèse** :
1. **P0 Serveur** : la machine à états des licences (`server/securityEngine.ts`) peut émettre des jetons déjà expirés après le 30 juin lors du claim, réalise l'approbation en deux écritures non atomiques (risque de licence orpheline), et laisse les paiements `approved` lors d'une révocation.
2. **P1 Filière 3AS Mathématiques** : contradiction d'invariant entre `bacStreamAndMastery.ts` (4 unités `u1..u4`, excluant `u5`) et `guidedFlow.ts` / `programPhases.ts` / `completedUnitsSprint.ts` / `MorafikMockExamsPanel.tsx` qui fuient l'unité `u5` (hors programme Math) voire des exercices Domaine 2/3 dans les sujets blancs Math.
3. **P1 Contournement fail-open** : `todayChecklist.ts` retombe sur les 100 jours complets (contenant les chapitres payants) lorsque `unlockedChapterIds` est vide, et contourne le verrou sur tous les jours `chapterId === 'all'`.
4. **P1 Corruption d'état & Replay** : rejouer le Jour 1 dans `methodoEngine.ts` gonfle le radar à 100 % en une journée ; `App.tsx:bumpDailyStreak` incrémente le streak même après 30 jours d'absence ; `applyLabResultToMethodoState` provoque une divergence immédiate entre `radar_scores` et `radar_history`.

---

## 2. Couverture Vérifiée & Exécutions Réelles

| Artefact / Commande | Portée | Résultat verbatim |
|---|---|---|
| `npx --yes tsx --test ...` (20 suites Couche 2 dont `methodoEngine`, `methodologyLabEngine`, `curriculumEngine`, `guidedFlow`, `programPhases`, `bacStreamAndMastery`, `completedUnitsSprint`, `todayChecklist`) | Tests unitaires Couche 2 | `exit code 0` — `# tests 92`, `# pass 92`, `# fail 0` |
| Diagnostic PoC `recordDayCompletion` (replay + day `999` + date rétrograde), `applyLabResultToMethodoState`, `buildTodayChecklistItems` (`unlockedChapterIds: []`) | Reproduction empirique des invariants violés | Reproduits à 100 % (traces verbatim ci-dessous) |
| Audit statique ligne à ligne `server/securityEngine.ts:585,879-996`, `src/App.tsx:615-625`, `src/components/MorafikMockExamsPanel.tsx:104-355` | Machines à états serveur & UI | Preuves `fichier:ligne` confirmées |

---

## 3. Constats Détaillés

### S06-F001 — Défauts transactionnels et transitions illégales dans la machine à états de licences serveur (`server/securityEngine.ts`)
- **Sévérité** : `P0`
- **Catégorie** : Machine à états serveur / Atomicité & Intégrité de facturation
- **Preuves `fichier:ligne`** :
  1. **Émission de jeton sur licence expirée (`checkAndClaimPaymentRequest`)** : `server/securityEngine.ts:967-984` vérifie `license.status !== 'active'`, mais ne vérifie **jamais** `license.expiresAtIso` avant d'appeler `issueSignedToken(license, deviceHash)` (`:973-982`). Après le 30 juin, un utilisateur qui réclame un paiement approuvé reçoit un jeton signé dont `exp < iat`, immédiatement rejeté par `/api/entitlement/validate` dans une boucle d'erreur silencieuse.
  2. **Approbation non atomique en 2 écritures (`approvePaymentRequest`)** : `server/securityEngine.ts:879-896` appelle d'abord `generateOfficialActivationCode(...)`, qui persiste immédiatement sur disque (`saveStore()` à `:585`) une licence en statut `'unused'`, puis mute la licence en `'active'` et le paiement en `'approved'` avant un second `saveStore()` à `:896`. Un crash ou redémarrage entre `:585` et `:896` laisse une licence orpheline valide sur disque tout en maintenant la demande en `'pending'` (permettant une double approbation).
  3. **Révocation désynchronisée (`revokeLicense`)** : `server/securityEngine.ts:986-996` écrase silencieusement `revokedAtIso` à chaque ré-appel (perte d'horodatage d'audit initial) et laisse le `paymentRequest` lié en statut `'approved'` avec `claimed: true`, créant un état incohérent dans le tableau de bord admin.
- **Impact** : Licences orphelines exploitables, jetons morts émis en fin de saison BAC, piste d'audit altérée.
- **Remédiation** : Refuser le claim si `isLicenseExpired(license, now)` ; construire la licence et muter le paiement en mémoire avant une **unique** écriture atomique ; rendre `revokeLicense` idempotent (refuser ou no-op si déjà `'revoked'`) et propager le statut révoqué au paiement associé.

---

### S06-F002 — Contradiction d'invariant de filière `3as_math` : fuite de `u5` et d'exercices hors-programme (`DRIFT`)
- **Sévérité** : `P1`
- **Catégorie** : Invariant métier / `DRIFT` inter-modules
- **Preuves `fichier:ligne`** :
  - **Source officielle** : `src/lib/bacStreamAndMastery.ts:44-49,64-75` définit strictement le programme 3AS Mathématiques sur **4 unités** (`['u1', 'u2', 'u3', 'u4']`, excluant `u5` Communication nerveuse).
  - **Fuite 1 (`guidedFlow.ts`)** : `src/lib/guidedFlow.ts:156-165` configure `3as_math` avec `allowedUnits: ['u1', 'u2', 'u3', 'u4', 'u5']` (**5 unités**).
  - **Fuite 2 (`programPhases.ts` & `completedUnitsSprint.ts`)** : `src/lib/programPhases.ts:103-107,122-140` et `src/lib/completedUnitsSprint.ts:83-109` filtrent uniquement sur `allowedDomains: ['d1']` au lieu d'une liste de chapitres autorisés → `u5` apparaît dans les leçons, flashcards, QCM, sprints et checklists d'un élève de filière Mathématiques !
  - **Fuite 3 (`MorafikMockExamsPanel.tsx`)** : `src/components/MorafikMockExamsPanel.tsx:104-115` filtre les exercices compatibles Math, mais si un sujet en compte `< 2`, le fallback `slice(0, 2)` **injecte des exercices hors-programme (`u5`, Domaine 2 ou Domaine 3)** dans l'examen blanc Math ! De plus, `:355` affiche dans les onglets de sélection le score brut des 3 exercices SE (`getSubjectScore(subj, checkedMap)`) même lorsque l'utilisateur est en mode Math (où le score affiché dans le panneau est recalculé sur `/20` à partir de 2 exercices à `:220-222`).
- **Impact** : Des élèves de 3AS Mathématiques révisent et sont évalués sur des chapitres absents de leur épreuve officielle du BAC, avec un score d'onglet incohérent par rapport au score affiché dans la copie.
- **Remédiation** : Faire de `getAllowedChaptersForLevel(level)` (`bacStreamAndMastery.ts`) l'unique source de vérité consommée par `guidedFlow.ts`, `programPhases.ts`, `completedUnitsSprint.ts` et `MorafikMockExamsPanel.tsx`. Supprimer le fallback non filtré en mode Math et calculer le score d'onglet sur la liste filtrée/pondérée du flux actif.

---

### S06-F003 — Contournement fail-open du filtrage d'accès dans `todayChecklist.ts`
- **Sévérité** : `P1`
- **Catégorie** : Invariant d'accès / Fail-Open
- **Preuves `fichier:ligne`** :
  - `src/lib/todayChecklist.ts:69` : `if (day.chapterId !== 'all' && !unlockedSet.has(day.chapterId)) return false;` — court-circuite la vérification d'abonnement pour tous les jours multi-domaines (`chapterId: 'all'`, dont les sujets Boss finaux couvrant les Domaines 2 & 3 payants).
  - `src/lib/todayChecklist.ts:78` : `const pool = eligibleDays.length > 0 ? eligibleDays : [...roadmapDays];` — si `unlockedChapterIds` est vide ou ne correspond à aucun jour éligible, le code **bascule en fail-open** sur l'intégralité des 100 jours (incluant `u4`, `u5`, `d2-*`, `d3-*`).
- **Preuves exécutées (verbatim)** :
  ```text
  CHECKLIST_EMPTY_UNLOCK_FAILOPEN (ROADMAP_100_DAYS complet, unlockedChapterIds: []):
    [ { day: 86, ch: 'all' }, { day: 87, ch: 'all' }, { day: 88, ch: 'all' } ]

  CHECKLIST_FAILOPEN_NO_ALL (jours filtrés sans 'all', unlockedChapterIds: []):
    [ { day: 36, ch: 'u4' }, { day: 37, ch: 'u4' }, { day: 38, ch: 'u4' } ]
  ```
- **Remédiation** : Passer en fail-closed (`if (eligibleDays.length === 0) return [];`) et n'autoriser `chapterId === 'all'` que lorsque l'utilisateur dispose de l'abonnement actif (ou des chapitres requis débloqués).

---

### S06-F004 — Replay illimité, IDs invalides, collisions de clés d'historique et divergence Lab/Historique (`methodoEngine.ts` & `methodologyLabEngine.ts`)
- **Sévérité** : `P1`
- **Catégorie** : Invariants de machine à états / Intégrité de progression
- **Preuves `fichier:ligne`** :
  1. **Inflation par rejeu & jour hors bornes (`methodoEngine.ts:413-436`)** : `recordDayCompletion` ne vérifie ni que `dayNumber` appartient à `[1..100]` (un appel avec `dayNumber = 999` insère `999` dans `completed_days`), ni si le jour a déjà été complété avant d'appliquer l'intégralité du gain radar (`+14..34` + `checkpointBonus`). Rejouer 3 fois le Jour 1 propulse la compétence à `100 %`.
  2. **Horloge rétrograde corrompant `total_active_days` (`methodoEngine.ts:443-446`)** : si `todayIso < prev.last_active_date` (changement de fuseau ou d'heure système), `diffDays < 0` entre dans le `else`, réinitialise `streak_days = 1` **et** incrémente indûment `total_active_days += 1`.
  3. **Collision d'ID d'historique après 60 entrées (`methodoEngine.ts:324,352,473,547`)** : `id` est construit avec `state.radar_history.length` (`day-${dayNumber}-${len}`). Une fois le plafond `MAX_RADAR_HISTORY = 60` atteint, `slice(-60)` maintient `length === 60` indéfiniment → tous les nouveaux snapshots ont des IDs en collision (`day-X-60` / `targeted-Y-60`), cassant la réconciliation React.
  4. **Divergence immédiate `radar_scores` vs `radar_history` (`methodologyLabEngine.ts:975-993`)** : `applyLabResultToMethodoState` appelle `recordDayCompletion` (qui pousse un snapshot dans `radar_history`), puis mute ensuite `nextState.radar_scores[payload.checklistId]` (`:986`) **sans mettre à jour le snapshot fraîchement ajouté**.
- **Preuves exécutées (verbatim)** :
  ```text
  REPLAY_AND_BACKWARDS_DATE:
    { beforeScore: 30, after1: 64, after2: 98, streakAfterBackwards: 1, activeDays: 2, completedDays: [ 1, 999 ] }

  LAB_DIVERGENCE:
    { radarAnalyse: 78, lastHistoryAnalyse: 63 }
  ```
- **Remédiation** : Valider `dayNumber ∈ [1..TOTAL_BAC_DAYS]` ; appliquer un gain réduit/capé ou un idempotency-guard sur les jours déjà complétés ; ignorer l'incrément de `streak_days`/`total_active_days` quand `diffDays <= 0` ; utiliser un compteur monotone ou `timestamp + random` pour les IDs `radar_history` ; synchroniser le dernier snapshot dans `applyLabResultToMethodoState`.

---

### S06-F005 — `App.tsx:bumpDailyStreak` incrémente le streak sans vérifier la consécutivité des jours (`DRIFT`)
- **Sévérité** : `P1`
- **Catégorie** : Invariant de série (Streak) / `DRIFT` client
- **Preuves `fichier:ligne`** :
  - `src/App.tsx:615-625` :
    ```ts
    const bumpDailyStreak = () => {
      recordUserActivity();
      const today = todayIsoLocal();
      setMethodoState((prev) => {
        if (prev.last_active_date === today) return prev;
        return {
          ...prev,
          streak_days: prev.streak_days === 0 ? 1 : prev.streak_days + 1,
          total_active_days: prev.total_active_days + 1,
          last_active_date: today,
        };
      });
    };
    ```
  - Contrairement à `src/lib/methodoEngine.ts:440-447` (qui compare `diffDays === 1 ? prev.streak_days + 1 : 1`), `bumpDailyStreak` dans `App.tsx` ne calcule **aucun écart de jours** ! Un élève inactif pendant 30 jours qui valide une flashcard ou un quiz voit son `streak_days` passer de `7` à `8` au lieu de repartir à `1`, déclenchant à tort les jalons 7/14/30 jours du Capitaine.
- **Impact** : Invariant de régularité quotidienne totalement brisé pour toutes les activités hors roadmap méthodologie (leçons, flashcards, quiz, sprints).
- **Remédiation** : Extraire une fonction pure partagée `advanceDailyStreak(prev, todayIso)` calculant `diffDays` exactement comme `methodoEngine.ts` (en gérant `diffDays <= 0`) et l'utiliser partout (dans `App.tsx` et `methodoEngine.ts`).

---

### S06-F006 — Hydratation non sanitisée de `curriculumEngine.ts` (`loadCurriculumProgress`)
- **Sévérité** : `P2`
- **Catégorie** : Validation d'état persisté
- **Preuves `fichier:ligne`** :
  - `src/lib/curriculumEngine.ts:624-637` : `loadCurriculumProgress` vérifie `typeof parsed.quiz_best_pct === 'number'` sans `Number.isFinite` ni bornage `[0, 100]` (`quiz_runs` accepte des négatifs ou flottants), et accepte des chaînes arbitraires dans `completed_lessons` et `mastered_flashcards` sans vérifier leur appartenance aux IDs valides ni les dédupliquer.
- **Remédiation** : Clamp strict `[0, 100]` / entier `>= 0` via `Number.isFinite`, déduplication `Set`, et filtrage sur les ensembles d'IDs connus (`BAC_UNITS`, `FLASHCARDS`, `BUG_HUNTERS`).

---

## 4. Audit Anti-Tautologie des Tests (Tranche 06)

| Fichier de test | Assertions réelles | Angles morts critiques |
|---|---|---|
| `src/lib/bacStreamAndMastery.test.ts` (98 L) | Prouve que `MATH_STREAM_CHAPTER_IDS === ['u1','u2','u3','u4']` et `isChapterAllowedForLevel('3as_math', 'u5') === false` | Ne teste **jamais** `guidedFlow.ts`, `programPhases.ts`, `completedUnitsSprint.ts` ni `MorafikMockExamsPanel.tsx` → la fuite massive de `u5` (`S06-F002`) reste 100 % invisible aux tests ! |
| `src/lib/todayChecklist.test.ts` (102 L) | Ligne `:45` accepte explicitement `'all'` dans `['u1', 'u2', 'u3', 'all']` | Valide le contournement `'all'` au lieu de le rejeter, et ne teste jamais `unlockedChapterIds: []` (fail-open `S06-F003`) |
| `src/lib/methodoEngine.test.ts` (251 L) | Ne teste que des avancées monotones d'un jour (`d = 1..75`) | Aucun test de rejeu du même jour, de `dayNumber` invalide (`0`, `999`), de date rétrograde, ni de dépassement `> 60` entrées dans `radar_history` (`S06-F004`) |
| `src/lib/methodologyLabEngine.test.ts` (123 L) | Vérifie `completedNewDay21 === 1` et `xpEarned === 35` | Ne compare jamais `nextState.radar_scores` à `nextState.radar_history[last].scores` (rate la divergence `78 vs 63`, `S06-F004`) |
| `server/securityEngine.ts` | Aucun test automatisé sur `checkAndClaimPaymentRequest` expiré ou crash mid-`approvePaymentRequest` | Laisse passer le P0 `S06-F001` |

---

## 5. Passe 2 — Chasse Adversariale aux Angles Morts

1. **Deux moteurs de progression de série divergents** : la combinaison `bumpDailyStreak` (`App.tsx:615`) + `recordDayCompletion` (`methodoEngine.ts:440`) signifie que l'ordre dans lequel l'élève fait une flashcard puis un défi du jour change le résultat de son streak après une absence (flashcard d'abord = streak préservé et incrémenté ; défi du jour d'abord = streak réinitialisé à 1).
2. **Clamping d'abonnement incomplet dans `App.tsx:489-506`** : quand l'abonnement expire/est révoqué, `App.tsx` remet `programScope` sur `d1/u1` uniquement si `domainId !== 'd1'`. Or `u4` et `u5` appartiennent au domaine `'d1'` tout en étant **payants** (`FREE_TIER_CHAPTER_IDS = ['u1','u2','u3']`) ! Un utilisateur dont l'abonnement expire alors qu'il consultait `d1 / u4` ou `d1 / u5` n'est **pas** recadré sur `u1` par cet effet (`App.tsx:493,498`).

---

## 6. Plan de Remédiation Priorisé

1. **[P0 — Bloquant Prod]** Corriger `server/securityEngine.ts` : vérifier l'expiration dans `checkAndClaimPaymentRequest`, rendre `approvePaymentRequest` atomique en 1 écriture, et synchroniser/rendre idempotent `revokeLicense` (`S06-F001`).
2. **[P1 — Avant mise en prod]** Unifier le filtrage `3as_math` (`['u1','u2','u3','u4']`) dans `guidedFlow.ts`, `programPhases.ts`, `completedUnitsSprint.ts` et `MorafikMockExamsPanel.tsx` (`S06-F002`).
3. **[P1 — Avant mise en prod]** Passer `todayChecklist.ts` en fail-closed et verrouiller `chapterId === 'all'` + recadrer `u4`/`u5` dans `App.tsx:493-501` lors d'une perte d'abonnement (`S06-F003`).
4. **[P1 — Avant mise en prod]** Unifier la logique de streak (`App.tsx` + `methodoEngine.ts`), bloquer le replay radar infini, corriger les IDs `radar_history` et synchroniser le snapshot dans `applyLabResultToMethodoState` (`S06-F004`, `S06-F005`).
5. **[P2 — Court terme]** Sanitiser `loadCurriculumProgress` et ajouter des tests de régression non-tautologiques sur tous ces invariants (`S06-F006`).
