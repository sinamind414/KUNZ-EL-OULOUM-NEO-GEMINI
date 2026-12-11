# Tranche 20 — Méta-Audit de la Suite de Tests, Couverture Réelle & Dérive Documentation (`DRIFT`)

- **Couche** : Couche 5 — Opérations, Chaîne Logistique, Conformité & Tests *(Exécuter en clôture après les Tranches 01–19)*
- **Rôle** : Staff QA / Test Architect & Principal Software Engineer
- **Mode cible** : **MODE B** (Exécution autonome — zéro modification du code produit)

---

## 1. Propriété Exclusive (Périmètre)

### Tous les 51 fichiers de tests du dépôt
- **Serveur (1)** : `server/securityEngine.test.ts` (223L)
- **Data (2)** : `src/data/bacPredictions2013_2026.test.ts`, `src/data/silverMethodoExercises.test.ts`
- **Lib (47)** :
  - `src/lib/absoluteFocusMode.test.ts`, `bac4ChannelsDrills.test.ts`, `bacCountdown.test.ts`, `bacPainPointDrills.test.ts`, `bacStreamAndMastery.test.ts`, `booksEnrichment.test.ts`, `booksTreasureEnrichment.test.ts`, `cahierCorpus.test.ts`, `captainCoachLogic.test.ts`, `captainCurriculumResolver.test.ts`, `completedUnitsSprint.test.ts`, `correctorDictionary.test.ts`, `curriculumEngine.test.ts`, `dailyNotificationScheduler.test.ts`, `deterministicChatbot.test.ts`, `drillVisuals.test.ts`, `gamificationEngine.test.ts`, `goldSummariesBridge.test.ts`, `guidedFlow.test.ts`, `inactivityReminder.test.ts`, `lessonSm2Schedule.test.ts`, `lessonUnderstanding.test.ts`, `methodoEngine.test.ts`, `methodoGapAnalyzer.test.ts`, `methodologyLabEngine.test.ts`, `methodoMasteryVault.test.ts`, `methodoPerformanceAnalytics.test.ts`, `ministryProgressionData.test.ts`, `nationalProgram.test.ts`, `nightOwlFocus.test.ts`, `officialTextbook.test.ts`, `offlineAudioPack.test.ts`, `programPhases.test.ts`, `radarStats.test.ts`, `revisionAlertSound.test.ts`, `scientificVisuals.test.ts`, `scientificVizEngine.test.ts`, `secureLocalStorage.test.ts`, `securityGuardian.test.ts`, `silverMethodologyGuide.test.ts`, `splashConfig.test.ts`, `stateConsistencyCheck.test.ts`, `subscriptionEngine.test.ts`, `todayChecklist.test.ts`, `victoryEffects.test.ts`, `visualAideTextbookMap.test.ts`, `weeklyReviewAnalytics.test.ts`
- **Utils (1)** : `src/utils/chatMarkdown.test.ts`

### Documents traités exclusivement comme hypothèses hostiles (`DRIFT`)
- `README.md` (120L)
- `walkthrough.md` (30L)
- Commentaires d'en-tête contredits par le code exécutable (ex. `public/sw.js:1-24`, `server.ts:819`, `scripts/emit_lesson_index_json.ts:8-10`, `public/manifest.json:5`)

## 2. Hors Périmètre (Exclusions Strictes)
- Ne pas ré-auditer la logique métier interne déjà couverte par les Tranches 01–19 ; se concentrer sur **la capacité des tests à échouer sur de vrais bugs**, les **56 modules non testés**, et la **réconciliation des contradictions Doc/Commentaires ↔ Code (`DRIFT`)**.

---

## 3. Hypothèses Techniques Ancrées (à Prouver ou Réfuter par le Code)

1. **Exécution globale de la suite de 51 tests (`npx --yes tsx --test`)** : mesurer le taux réel de réussite/échec, la durée, la présence de tests skippés (`skip`/`todo`) ou flaky, et l'absence de script `"test"` dans `package.json` !
2. **Couverture nulle sur 56 modules critiques `src/{lib,utils,hooks}` (60,9 %) et sur 100 % des routes HTTP `server.ts`** :
   - Zéro test HTTP d'intégration sur `server.ts` (1 097L, 18 endpoints Express) : explique pourquoi le spoofing `X-Forwarded-For` (`:206-212`), le bypass `verifyMutatingOrigin` (`:225-245`), les endpoints sans rate-limit (`:386, 554, 655`) et `Permissions-Policy: microphone=()` (`:264`) n'ont jamais été détectés !
   - Zéro test sur `src/lib/entitlementClient.ts` (602L), `src/lib/sm2.ts` (307L), `src/lib/validation/*` (8 fichiers, dont `ValidationEngine.ts` 505L et `scoring.ts` 63L), `src/lib/arabicTts.ts` (557L), `src/lib/ttsOfflineDb.ts` (113L), `src/lib/wilayaLeaderboard.ts`, `src/utils/flashcardsSrs.ts`, `src/utils/sessionManager.ts`.
3. **Tests tautologiques ou théâtre de sécurité à traquer dans les 51 fichiers** :
   - `server/securityEngine.test.ts` passe toujours `storeFilePath: null` (`:15, 75, 109, 180, 204`) — **il ne teste JAMAIS `loadStore()` ni `saveStore()` sur disque** ni le redémarrage serveur !
   - `server/securityEngine.test.ts` ne teste jamais `issueStudentSessionToken` / `verifyStudentSessionToken` / `revokeStudentSession` ni `getAdminDashboardSnapshot` !
   - Auditer les 47 `src/lib/*.test.ts` pour repérer : assertions triviales (`assert.ok(x)`), ré-implémentation de la formule testée dans le test, mocks qui court-circuitent la logique réelle (`securityGuardian.test.ts`, `subscriptionEngine.test.ts`), ou tests ne validant que la présence de données statiques (`length > 0`).
4. **Dérive documentaire majeure `DRIFT` #1 — `public/sw.js` vs `vite.config.ts` & `src/main.tsx`** :
   - `public/sw.js:1-8` affirme qu'un plugin Vite `kunz-sw-build-id` injecte `__BUILD_ID__` → **FAUX** (`vite.config.ts` n'a pas ce plugin).
   - `public/sw.js:14-29` affirme que `isDevAsset()` exclut `/src/`, `/@vite/`, etc. du cache → **FAUX** (`isDevAsset` n'est jamais appelé dans `fetch` `:260-274`).
   - `public/manifest.json:5` affirme `"offline 100%"` → **FAUX** (`sw.js` n'est jamais enregistré et `manifest.json` n'est pas lié dans `index.html`).
5. **Dérive documentaire `DRIFT` #2 — `scripts/emit_lesson_index_json.ts:8-10`** : le commentaire cite un verrou de test `src/build/tutorLeconsJson.lock.test.ts` et un script `npm run test:build` → **tous deux inexistants dans le dépôt**.
6. **Dérive documentaire `DRIFT` #3 — `server.ts:819` vs `public/audio/capitaine/`** : le commentaire affirme `706 embedded offline MP3 clips`, alors que le disque contient **555 fichiers MP3**.
7. **Dérive documentaire `DRIFT` #4 — `README.md` & `walkthrough.md` vs code exécutable** : confronter chaque affirmation de `README.md` et `walkthrough.md` (architecture, commandes, variables d'env, fonctionnalités annoncées, sécurité, mode hors-ligne) au code exécutable réel et lister chaque mensonge/obsolescence avec preuve `doc:ligne` ↔ `code:ligne`.
8. **Dérive commentaire vs code dans `ValidationEngine.ts`** (`src/lib/validation/ValidationEngine.ts:1-12` vs `stuffingDetector.ts` / `negationAr.ts`) et dans `src/lib/sm2.ts:1-25` (le commentaire déclare avoir unifié 5 ordonnanceurs de révision en un seul endroit — vérifier si `flashcardsSrs.ts`, `lessonSm2Schedule.ts`, `rappelAdaptatif.ts` et `planificationRappels.ts` utilisent réellement `sm2.ts` ou ont gardé leurs anciennes échelles !).

---

## 5. Protocole Forensique & Format de Sortie
- Exécuter la suite complète des 51 fichiers de test en lecture seule (`npx --yes tsx --test ...`) et auditer le corps réel des assertions (jamais seulement les noms de tests).
- Produire :
  1. Les constats `T20-01`… (`TEST` et `DRIFT`) au format standard (Section 6).
  2. La **Matrice de Couverture Réelle** (modules testés solidement / tests cosmétiques / modules critiques 0 % testés).
  3. Le tableau consolidé des contradictions `DRIFT` (Document/Commentaire vs Réalité Exécutable).
