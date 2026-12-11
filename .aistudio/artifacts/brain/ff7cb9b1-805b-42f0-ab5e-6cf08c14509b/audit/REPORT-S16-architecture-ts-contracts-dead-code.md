# RAPPORT D'AUDIT FORENSIQUE — TRANCHE 16
## Qualité d'Architecture, Contrats TypeScript, Maintenabilité & Code Mort (`kenz-al-ouloum`)

- **Couche** : Couche 4 — Fiabilité, Performance & Architecture
- **Mode** : MODE B (Audit forensique lecture seule — zéro modification du code source)
- **Date d'exécution** : 2026-11-28
- **Verdict global Tranche 16** : **NO-GO (3 × P1, 3 × P2)**

---

## 1. Résultats Forensiques Statiques (Compilateur TS 7.0.2 & Graphe d'Imports)

| Métrique vérifiée | Résultat exact mesuré |
|---|---|
| Compilateur TypeScript installé | `Version 7.0.2` (`package.json:37`) |
| `npx tsc --noEmit` (config actuelle sans `"strict"`) | `0` erreur (`exit 0`) |
| `npx tsc -p tsconfig.json --strict --noEmit` | **`0` erreur (`exit 0`)** *(preuve qu'activer `"strict": true` est immédiatement sans douleur !)* |
| `npx tsc -p tsconfig.json --strict --noUncheckedIndexedAccess --noEmit` | **`839` erreurs (`exit 1`)** |
| Fichiers TS/TSX production (`src/`, `server/`, `server.ts`, `scripts/`) | **265** fichiers |
| Fichiers **100 % morts** (inatteignables depuis `main.tsx`, `server.ts`, scripts ET tests) | **17 fichiers** (incluant `mindMapData.ts` de 2 176 lignes !) |
| Cycles de dépendances circulaires dans le code de production | **5 cycles réels** |
| God-files > 1 000 lignes | **35 fichiers** (dont 10 fichiers ≥ 1 853 lignes, pic à 3 819 lignes) |
| Casts `as any` / `as unknown as` (hors tests) | `0` × `as any` · **`8` × `as unknown as`** |

---

## 2. Constats Forensiques Détaillés

### [S16-F001] `tsconfig.json` n'active ni `"strict": true` ni `"noUncheckedIndexedAccess"` (839 accès non gardés) et omet `@types/node`
- **Sévérité** : **P1 (Élevée)**
- **Preuves exactes** :
  - `tsconfig.json:1-30` : absence de `"strict": true`, `"strictNullChecks": true`, `"noImplicitAny": true`, `"noUncheckedIndexedAccess": true`.
  - `tsconfig.json:7` : `"types": ["vite/client"]` omet explicitement `"node"` alors que `server.ts`, `server/securityEngine.ts` et `scripts/*` reposent sur les APIs Node (`node:crypto`, `node:fs`, `process`, `Buffer`).
  - **Constat empirique clé** :
    - `npx tsc -p tsconfig.json --strict --noEmit` passe déjà avec **0 erreur** → laisser `"strict"` désactivé dans `tsconfig.json` n'a aucune justification et ouvre la porte à toute régression `any`/`null` future dans `npm run lint`.
    - En revanche, `--noUncheckedIndexedAccess` révèle **`839` déréférencements d'index de tableaux/dictionnaires non vérifiés** susceptibles de produire des `TypeError: Cannot read properties of undefined` en production.
- **Recommandation** : Activer immédiatement `"strict": true` dans `tsconfig.json`, séparer `tsconfig.app.json` (navigateur/Vite) et `tsconfig.server.json` (`"types": ["node"]`), puis résorber progressivement `--noUncheckedIndexedAccess`.

---

### [S16-F002] 5 cycles de dépendances circulaires actifs en production
- **Sévérité** : **P1 (Élevée)**
- **Preuves exactes** (détectés par parcours DFS complet du graphe d'imports de `src/` et `server/`) :
  1. `src/lib/methodoEngine.ts` → `src/data/roadmap100Days.ts` → `src/lib/methodoEngine.ts`
  2. `src/lib/validation/ValidationEngine.ts` → `src/lib/validation/scoring.ts` → `src/lib/validation/ValidationEngine.ts`
  3. `src/lib/etatEleve.ts` → `src/lib/prescriptions.ts` → `src/lib/invitationCapitaine.ts` → `src/lib/etatEleve.ts`
  4. `src/lib/etatEleve.ts` → `src/lib/phaseEleve.ts` → `src/lib/etatEleve.ts`
  5. `src/lib/drillVisuals.ts` → `src/lib/domain1Plates.ts` → `src/lib/drillVisuals.ts`
- **Impact en production** : Risque élevé de `ReferenceError: Cannot access '...' before initialization` (TDZ) lors du réordonnancement de chunks par Vite/Rollup (notamment dès que le code-splitting `S14-F001` sera mis en place !).
- **Recommandation** : Extraire les types et constantes partagés de chaque cycle dans des modules feuilles dédiés (`*Types.ts` / `*Constants.ts`) et imposer un garde-fou anti-cycle (`madge --circular` ou test statique) en CI.

---

### [S16-F003] 17 fichiers 100 % morts (dont `mindMapData.ts` de 2 176 lignes) + duplication d'architectures concurrentes
- **Sévérité** : **P1 (Élevée)**
- **Preuves exactes** :
  - **17 fichiers totalement orphelins** (inatteignables depuis `src/main.tsx`, `server.ts`, `scripts/*` ET tous les fichiers `*.test.ts`) :
    - Composants (5) : `src/components/BandeauConseilRubrique.tsx`, `src/components/LabView.tsx`, `src/components/RappelBadge.tsx`, `src/components/RappelTroisQuestions.tsx`, `src/components/RelaisCapitaine.tsx`
    - Données (6) : `src/data/bacArchetypes.ts`, `src/data/bacWriting.ts`, `src/data/diagnosticQuiz.ts`, **`src/data/mindMapData.ts` (2 176 L)**, `src/data/revisionPlan.ts`, `src/data/verbDemands.ts`
    - Hooks / Lib / Utils (6) : `src/hooks/useInvitationCapitaine.ts` (340 L, contenant en outre un effet de bord impur dans `useMemo`), `src/lib/memoireQuestions.ts`, `src/lib/pontRappelErreurs.ts`, `src/lib/rappelBadges.ts`, `src/utils/flashcardsSrs.ts`, `src/utils/profilErreurs.ts`.
  - **Vérification de nuance (modules qui NE sont PAS morts)** : contrairement aux soupçons initiaux, `src/lib/validation/negationAr.ts` et `stuffingDetector.ts` sont bien importés par `src/smartTutorEngine.ts:71, 107`, et `src/data/htmlLessonProgression.ts` est importé par `src/data/lessonIndexBuilder.ts:24` (pour ordonner l'index de leçons).
  - **Architectures concurrentes coexistantes** :
    - **3 moteurs méthodologiques parallèles** : `src/data/methodologyEngine.ts` (390 L, avec invariant dev-only `:377-384`), `src/lib/methodoEngine.ts` (1 139 L), `src/lib/methodologyLabEngine.ts` (1 062 L).
    - **6 modules SRS / rappels parallèles** (`sm2.ts`, `lessonSm2Schedule.ts`, `flashcardsSrs.ts` [mort], `planificationRappels.ts`, `rappelAdaptatif.ts`, `rappelConcepts.ts`) et coexistence bilingue FR/EN (`etatEleve.ts`, `melangeOptions.ts`, `routageDomaine.ts` vs `methodoEngine.ts`, `curriculumEngine.ts`, `gamificationEngine.ts`).
- **Recommandation** : Supprimer les 17 fichiers morts (allègement immédiat de la maintenance et de la surface d'audit) et consolider les moteurs méthodologie/SRS derrière une façade unique.

---

### [S16-F004] Dette structurelle massive : 35 « God-files » dépassant 1 000 lignes
- **Sévérité** : **P2 (Moyenne à Élevée)**
- **Preuves exactes** :
  - Top 10 des fichiers les plus volumineux : `src/smartTutorEngine.ts` (3 819 L), `src/data/activeLessons.ts` (3 451 L), `src/tutorKnowledge.ts` (3 441 L), `src/quizCorpus/qcm0-d1a.ts` (2 925 L), `src/data/officialTextbookData.ts` (2 283 L), `src/data/mindMapData.ts` (2 176 L — **mort !**), `src/lib/drillVisuals.ts` (2 160 L), `src/components/GuidedFlowScreens.tsx` (2 114 L), `src/quizCorpus/qcm2-d3.ts` (2 015 L), `src/App.tsx` (1 853 L).
  - Au total, **35 fichiers** dépassent 1 000 lignes, mêlant fréquemment données éditoriales statiques, logique métier, rendu UI et persistance (`App.tsx`, `SubscriptionSettingsModal.tsx` 1 504 L, `server.ts` 1 097 L, `server/securityEngine.ts` 1 070 L).
- **Recommandation** : Séparer strictement les données statiques (JSON chargés à la demande) de la logique métier, et découper `App.tsx`, `GuidedFlowScreens.tsx` et `server.ts` par domaine fonctionnel.

---

### [S16-F005] 8 contournements `as unknown as` et assertion fragile dans `melangeOptions.ts`
- **Sévérité** : **P2 (Faible à Moyenne)**
- **Preuves exactes** :
  - 6 des 8 `as unknown as` concernent des APIs navigateur préfixées ou globales (`Dictaphone.tsx:40`, `arabicTts.ts:119`, `microphone.ts:56`, `victoryEffects.ts:213, 266`, `revisionAlertSound.ts:209`) — facilement éliminables par une déclaration globale `src/types/browser.d.ts`.
  - `src/data/methodologyEngine.ts:377` (`(import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV`) : redondant avec `"types": ["vite/client"]` et exécute des assertions structurelles **uniquement en DEV** (jamais en tests unitaires Node/CI où `import.meta.env` est `undefined`!).
  - `src/utils/melangeOptions.ts:155` (`const avecId = q as unknown as { id?: number | string };`) : permet à `melangerQuestions` d'accepter n'importe quel objet sans propriété `id` et de retomber silencieusement sur l'index de tableau `i` pour la graine déterministe — un réordonnancement de liste change alors la permutation des options.
- **Recommandation** : Créer `src/types/browser.d.ts` pour éliminer les 6 casts navigateur, exécuter la validation `VERB_CARDS_V2` (`methodologyEngine.ts:378-383`) dans un test unitaire CI, et typer proprement `QuestionAvecOptions` avec `id?: string | number`.

---

### [S16-F006] Compatibilité des imports JSON `with { type: 'json' }` & audit des 6 cartes pédagogiques T16
- **Sévérité** : **P2 (Observation / Faible)**
- **Preuves exactes** :
  - `src/lib/methodoEngine.ts:6-7` utilise la syntaxe ES2025 `import checklistsRaw from '../data/checklists.json' with { type: 'json' };`. Vérifié fonctionnel sur Node 22.23, `tsx 4.21`, `vite 8.3` et `typescript 7.0.2`, mais impose **Node ≥ 20.10 / ≥ 22** en production (`package.json` ne déclare aucun champ `"engines": { "node": ">=22" }`).
  - Les 6 composants pédagogiques assignés (`BacIdeasAndKeywordsCard`, `DailyMethodoMicroDrillsCard`, `Domain2And3DrillsCard`, `ExpressRescueCard`, `ImmunoMicroParcoursPanel`, `UnitPainPointDrillsPanel`) présentent `0` accès `localStorage` sauvage et `0` accès direct `[0].` non gardé (clean sur ces deux axes).
- **Recommandation** : Déclarer `"engines": { "node": ">=22.0.0" }` dans `package.json` pour verrouiller le contrat runtime des Import Attributes `with { type: 'json' }`.

---

## 3. Matrice Synthétique des Risques (Tranche 16)

| ID | Sévérité | Type | Fichier:Ligne | Statut |
|---|---|---|---|---|
| `S16-F001` | **P1** | Contrat TS (`strict` / 839 index) | `tsconfig.json:1-30` | **Prouvé (Mesuré)** |
| `S16-F002` | **P1** | 5 Cycles Circulaires | `methodoEngine.ts`, `ValidationEngine.ts`, `etatEleve.ts`, `drillVisuals.ts` | **Prouvé (Graphe)** |
| `S16-F003` | **P1** | 17 Fichiers Morts & Duplication | `mindMapData.ts` (2176L), `LabView.tsx`, `useInvitationCapitaine.ts`, etc. | **Prouvé (Graphe)** |
| `S16-F004` | **P2** | 35 God-files (>1 000 L) | `smartTutorEngine.ts` (3819L), `activeLessons.ts` (3451L), `App.tsx` (1853L)... | **Prouvé (Mesuré)** |
| `S16-F005` | **P2** | Casts `as unknown as` & Invariants DEV | `melangeOptions.ts:155` · `methodologyEngine.ts:377` · 6 casts navigateur | Prouvé |
| `S16-F006` | **P2** | Contrat Runtime Node (`engines`) | `src/lib/methodoEngine.ts:6-7` · `package.json` | Prouvé |
