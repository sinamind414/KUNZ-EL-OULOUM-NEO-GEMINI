# RAPPORT D'AUDIT FORENSIQUE — TRANCHE 20
## Méta-Audit de la Suite de Tests, Couverture Réelle & Dérive Documentation (`DRIFT`) (`kenz-al-ouloum`)

- **Couche** : Couche 5 — Opérations, Chaîne Logistique, Conformité & Tests *(Clôture)*
- **Mode** : MODE B (Audit forensique lecture seule — zéro modification du code source)
- **Date d'exécution** : 2026-11-28
- **Verdict global Tranche 20** : **NO-GO CRITIQUE (1 × P0 [Suite Rouge], 3 × P1, 1 × P2, 15 × DRIFT consolidés)**

---

## 1. Exécution Complète Verbatim des 51 Fichiers de Tests du Dépôt

```text
$ TESTS=$(find src server -name '*.test.ts' -o -name '*.test.tsx' | sort)
$ echo "TOTAL_TEST_FILES=$(echo "$TESTS" | wc -l)"
TOTAL_TEST_FILES=51
$ npx --yes tsx --test $TESTS
ALL_TESTS_EXIT=1

# tests 235
# suites 11
# pass 233
# fail 2
# cancelled 0
# skipped 0
# todo 0
# duration_ms 5859.295645

not ok 139 - All 730 static voice-over & reaction texts produce unique deterministic 16-char hashes with zero collisions
  name: 'AssertionError' (731 !== 730)
not ok 140 - Embedded offline MP3 pack contains all 730/730 static app & reaction audio clips on disk
  error: "ENOENT: no such file or directory, stat '/app/applet/public/audio/capitaine/gold_phase2_chapitres_3_4_2.mp3'"
  code: 'ENOENT'
```

---

## 2. Matrice de Couverture Réelle (Anti-Tautologie)

| Surface du dépôt | Total | Couvert par tests | Non testé | Diagnostic QA |
|---|---:|---:|---:|---|
| **Routes HTTP Express (`server.ts`, 1 097 L)** | 18 endpoints (+2 AI) | **0 (0 %)** | **20 (100 %)** | Aucun test HTTP d'intégration → toutes les failles T01/T04/T09/T12 (`X-Forwarded-For`, `verifyMutatingOrigin`, `Permissions-Policy`, `app.get('*')`) passent inaperçues |
| **`server/securityEngine.ts` (1 070 L)** | 1 moteur | **5 tests** (`securityEngine.test.ts`) | Persistance disque, sessions élèves, dashboard Admin | Passe toujours `storeFilePath: null` (`:15, 75, 109, 180, 204`) : ne teste **jamais** `loadStore()`/`saveStore()`, ni `issue/verify/revokeStudentSessionToken`, ni `getAdminDashboardSnapshot` |
| **Modules métier `src/{lib,utils,hooks}`** | **92 modules** | 42 importés par un test | **50 non testés (54,3 %)** | Angles morts critiques : `entitlementClient.ts` (602 L), `ValidationEngine.ts` (505 L) + `scoring.ts` + 6 fichiers `validation/*`, `arabicTts.ts` (557 L), `ttsOfflineDb.ts`, `sm2.ts` (direct), `wilayaLeaderboard.ts`, `microphone.ts`, `shareScoreCard.ts`, `planificationRappels.ts`, `etatEleve.ts`, `prescriptions.ts`, `parcours/*` |
| **Scripts opérationnels (`scripts/`)** | 2 scripts (474 L) | **0 (0 %)** | **2 (100 %)** | Zéro test d'idempotence ou d'intégrité sur `generateOfflineAudioPack.ts` et `emit_lesson_index_json.ts` |
| **Composants React (`src/components/`, `App.tsx`)** | ~79 composants | **0 (0 %)** | **100 %** | Zéro test de rendu, d'accessibilité ou de régression UI |

---

## 3. Constats Forensiques Détaillés

### [S20-F001] Suite de tests officiellement ROUGE dans le dépôt (`233 pass / 2 FAIL`, `exit 1`) + absence de script `npm test`
- **Sévérité** : **P0 (Critique — Intégrité Build/QA)**
- **Preuves exactes** :
  - L'exécution des 51 fichiers de tests échoue immédiatement avec `exit code 1` à cause de `src/lib/offlineAudioPack.test.ts:47` (`731 !== 730`) et `:95` (`ENOENT` — 175/730 MP3 manquants sur disque).
  - `package.json:6-14` ne définit même pas de script `"test"`, rendant l'exécution complète invisible aux développeurs et aux outils de build.
- **Recommandation** : Ajouter `"test": "tsx --test server/*.test.ts src/**/*.test.ts"` dans `package.json`, réparer le pack audio / manifeste pour ramener la suite à 100 % verte, et l'exécuter en gate bloquant CI.

---

### [S20-F002] Couverture nulle sur 100 % des routes HTTP `server.ts` et 54,3 % des modules critiques `src/{lib,utils,hooks}`
- **Sévérité** : **P1 (Élevée)**
- **Preuves exactes** :
  - **0 test** n'importe ou ne démarre `server.ts` (20 routes API, middlewares de sécurité, headers, gestion d'erreurs Express).
  - **50 sur 92 modules** (`54,3 %`) de `src/lib`, `src/utils`, `src/hooks` ne sont importés par aucun des 51 fichiers de tests — incluant les moteurs les plus critiques en production : `ValidationEngine.ts` (notation des réponses élèves), `entitlementClient.ts` (602 L de contrats HTTP), `arabicTts.ts` (557 L), `ttsOfflineDb.ts`, `microphone.ts`, `shareScoreCard.ts` et `wilayaLeaderboard.ts`.
- **Recommandation** : Ajouter en priorité des tests d'intégration HTTP (supertest / `fetch` sur port éphémère) couvrant sécurité/contrats/erreurs de `server.ts`, et des tests unitaires ciblés sur `ValidationEngine.ts`, `entitlementClient.ts` et `arabicTts.ts`.

---

### [S20-F003] Tests aveugles / théâtre de sécurité dans `server/securityEngine.test.ts` et tests de surface
- **Sévérité** : **P1 (Élevée)**
- **Preuves exactes** :
  - `server/securityEngine.test.ts:15, 75, 109, 180, 204` : **les 5 tests** instancient `new ServerSecurityEngine({ storeFilePath: null })` → la persistance JSON sur disque (`loadStore`, `saveStore`, redémarrage à froid, corruption JSON, `chmod 0600`) n'a **jamais été testée une seule fois**.
  - Aucun test dans `server/securityEngine.test.ts` ne vérifie `issueStudentSessionToken`, `verifyStudentSessionToken`, `revokeStudentSession`, `getAdminDashboardSnapshot`, ni la gestion de `maxDevices: NaN`.
  - `src/lib/subscriptionEngine.test.ts` teste `validatePaymentInput` uniquement avec les données préfabriquées valides de `createDemoPaymentFields` (ne teste jamais une carte Edahabia expirée `01/15`, ni Luhn invalide, ni la coercition silencieuse `activation_code` → `baridimob`).
- **Recommandation** : Ajouter des tests avec un répertoire temporaire réel (`fs.mkdtempSync`) validant la persistance/rechargement/corruption, couvrir le cycle complet des sessions élèves, et ajouter des cas négatifs adversariaux (cartes expirées, payloads HTML/malformés).

---

### [S20-F004] Dérive documentaire systémique (`DRIFT` × 15) : `README.md`, `walkthrough.md` et commentaires décrivent une application qui n'existe pas
- **Sévérité** : **P1 (Élevée)** — **Marqueur `DRIFT` × 15**
- **Tableau consolidé des 15 contradictions prouvées (Document/Commentaire vs Code Exécutable)** :

| # | Affirmation (Doc / Commentaire) | Réalité prouvée dans le code exécutable | Sévérité |
|---:|---|---|---|
| 1 | `README.md:3` — Badge CI `.github/workflows/ci.yml` | `.github/` **n'existe pas** | P1 |
| 2 | `README.md:7` & `walkthrough.md:3` — « المجال 1 (unités 1-5) est gratuit » | `server/securityEngine.ts` & `securityEngine.test.ts:23-24` verrouillent **`u4` et `u5` comme payantes** | P1 |
| 3 | `README.md:6-7` & `public/manifest.json:4` — « 100 % hors ligne » | `index.html` n'a pas `<link rel="manifest">`, `src/` a **0** `serviceWorker.register` ; PWA totalement morte (`S11-F001`) | **P0** |
| 4 | `public/sw.js:1-8` — Plugin Vite `kunz-sw-build-id` injecte `__BUILD_ID__` | Plugin inexistant dans `vite.config.ts:1-106` (`S11-F002`) | **P0** |
| 5 | `public/sw.js:14-29` — `isDevAsset()` exclut `/src/` et `/@vite/` du cache | `isDevAsset` n'est **jamais appelée** dans `fetch` (`:260-274`) | **P0** |
| 6 | `README.md:66-70` — `npm test` = `vitest` (294 fichiers / 3 465 tests) + `jest` (286 suites / 3 408 tests) | Ni `npm test`, ni `vitest`, ni `jest` n'existent ; seulement **51 fichiers `node:test`** (235 tests, dont **2 en échec**) | P1 |
| 7 | `README.md:50-51` — ESLint 9 (`npm run lint:eslint`, `eslint.config.mjs`) | Ni le script ni `eslint.config.mjs` n'existent | P2 |
| 8 | `README.md:32, 74-86` — `volumeCorpus.lock.test.ts`, `npm run test:build`, `bundleBudget.test.ts`, `scripts/poids-entree.mjs`, chunks `svt-corpus` 154 Ko | Tous ces fichiers/scripts sont **inexistants** ; le chunk initial pèse **6 094,8 Ko** (`S14-F001`) | P1 |
| 9 | `README.md:93, 99` — `engines` Node ≥ 22.14 et `npm start` = `node dist/server.cjs` | Aucun champ `engines` ; `npm start` exécute `node server.ts` qui **crashe au boot** (`ERR_MODULE_NOT_FOUND`, `S17-F001`) | **P0** |
| 10 | `README.md:102` — « Backend : SQLite par défaut, PostgreSQL si `DATABASE_URL` » | Ni SQLite ni PostgreSQL n'existent ; persistance par fichier JSON plat `.kunz_server_store/licenses.json` | P1 |
| 11 | `README.md:113, 118` — `src/data/politiqueConfidentialite.ts` & `AGENTS.md` | **Les deux fichiers sont absents** du dépôt | P2 |
| 12 | `walkthrough.md:27` — `server/securityEngine.test.ts (24/24 tests passing)` | `server/securityEngine.test.ts` ne contient que **5 tests** (lignes 12, 72, 105, 176, 211) | P2 |
| 13 | `scripts/emit_lesson_index_json.ts:8-10` & `smartTutorEngine.ts:383` — Verrou `src/build/tutorLeconsJson.lock.test.ts` via `npm run test:build` | **Ni le fichier ni le script n'existent** (`S15-F002`) | P1 |
| 14 | `server.ts:819` (706 MP3) vs `offlineTtsManifest.ts` (730) vs `offlineAudioPack.test.ts` (731) | Disque `public/audio/capitaine/` = **555 MP3** (**175 manquants**, `S12-F001`) | **P0** |
| 15 | `src/lib/sm2.ts:1` (« en un seul endroit ») & `gamificationEngine.ts:551` (« units 1..5 accessible to all ») | `planificationRappels.ts` n'importe pas `sm2.ts` ; `u4`/`u5` ne sont pas gratuites | P2 |

---

### [S20-F005] Assertion faible sur `chatMarkdown.test.ts` (3 assertions) & absence de tests de mutation / contrat
- **Sévérité** : **P2 (Faible)**
- **Preuves exactes** :
  - `src/utils/chatMarkdown.test.ts` ne contient que 3 assertions au total (`tests: 3, asserts: 3`), sans test XSS/URL malveillante (`javascript:`) ni de markdown imbriqué malformé.
  - *Point positif vérifié* : `0` test `skip` et `0` test `todo` dans l'ensemble des 51 fichiers de tests.
