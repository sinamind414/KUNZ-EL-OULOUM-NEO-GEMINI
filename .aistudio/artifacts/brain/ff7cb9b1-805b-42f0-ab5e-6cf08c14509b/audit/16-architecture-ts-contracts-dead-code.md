# Tranche 16 — Qualité d'Architecture, Contrats TypeScript, Maintenabilité & Code Mort

- **Couche** : Couche 4 — Fiabilité, Performance & Architecture
- **Rôle** : Principal Software Engineer
- **Mode cible** : **MODE B** (Exécution autonome — zéro modification du code produit)

---

## 1. Propriété Exclusive (Périmètre)

### Fichiers exclusifs (38 fichiers)
- `tsconfig.json` (30L)
- `src/components/BacIdeasAndKeywordsCard.tsx`, `src/components/DailyMethodoMicroDrillsCard.tsx`, `src/components/Domain2And3DrillsCard.tsx`, `src/components/ExpressRescueCard.tsx`, `src/components/ImmunoMicroParcoursPanel.tsx`, `src/components/UnitPainPointDrillsPanel.tsx`
- `src/data/bacArchetypes.ts`, `src/data/bacPriorities.ts`, `src/data/bacRelay.ts`, `src/data/bacSessionIndex.ts`, `src/data/bacWriting.ts`, `src/data/boussoleData.ts`, `src/data/capitaine.ts`, `src/data/capitaineIdentite.ts`, `src/data/cartesHosila.ts`, `src/data/conseilsRubrique.ts`, `src/data/diagnosticQuiz.ts`, `src/data/documentAnalysisExercises.ts`, `src/data/documentPracticeContexts.ts`, `src/data/fillBlanks.ts`, `src/data/gestesDialogue.ts`, `src/data/glossaireCapitaine.ts`, `src/data/glossaireFrAr.ts`, `src/data/htmlLessonProgression.ts`, `src/data/methodologyEngine.ts`, `src/data/microCapsules.ts`, `src/data/microRemediations.ts`, `src/data/notionsQcm.ts`, `src/data/passiveTitleOverrides.ts`, `src/data/positionnementBanque.ts`, `src/data/prioritesBac.ts`, `src/data/reflexes.ts`, `src/data/schemaDrills.ts`, `src/data/situationIndex.ts`, `src/data/spacedRecallPrompts.ts`, `src/data/spacedRecallPromptsAuto.ts`, `src/data/verbDemands.ts`

## 2. Hors Périmètre (Exclusions Strictes)
- Configuration build Vite / déploiement → **Tranche 17**
- Audit des 51 tests & dérive `README.md` → **Tranche 20**
- Sûreté des moteurs de calcul / validation → **Tranche 05**

## 3. Tests à Auditer (Anti-Tautologie)
- Vérifier le résultat réel de `tsc --noEmit --strict` vs `tsconfig.json` actuel (`"strict"` absent).

---

## 4. Hypothèses Techniques Ancrées (à Prouver ou Réfuter par le Code)

1. **Absence totale du mode strict TypeScript dans `tsconfig.json`** (`tsconfig.json:1-30`) : ni `"strict": true`, ni `"strictNullChecks": true`, ni `"noImplicitAny": true`, ni `"noUncheckedIndexedAccess": true` ne sont activés ! Combiné à `"types": ["vite/client"]` (sans `@types/node` explicite alors que `server.ts` importe `node:crypto`/`node:fs`), `npm run lint` (`tsc --noEmit`) laisse passer des déréférencements `undefined`/`null` silencieux en production.
2. **Volume important de code mort / modules orphelins jamais importés** (`src/data/*`, `src/lib/*`, `src/utils/*`) : tracer le graphe d'imports réel depuis `src/main.tsx` et `server.ts`. Exemples suspects déjà observés :
   - `src/lib/validation/stuffingDetector.ts` et `src/lib/validation/negationAr.ts` non importés dans `ValidationEngine.ts`.
   - `src/data/htmlLessonProgression.ts` (alors qu'aucun fichier `/lessons/*.html` n'existe dans `public/`).
   - Multiples fichiers `src/data/*` ou `src/lib/parcours/*` potentiellement issus d'anciennes architectures (ex. `src/data/methodologyEngine.ts` vs `src/lib/methodoEngine.ts` vs `src/lib/methodologyLabEngine.ts` !).
3. **Duplication d'architectures concurrentes** :
   - Trois moteurs méthodologiques coexistent (`src/data/methodologyEngine.ts`, `src/lib/methodoEngine.ts`, `src/lib/methodologyLabEngine.ts`).
   - Plusieurs systèmes de rappels/SRS coexistent (`sm2.ts`, `lessonSm2Schedule.ts`, `flashcardsSrs.ts`, `planificationRappels.ts`, `rappelAdaptatif.ts`, `rappelConcepts.ts`).
   - Mesurer le couplage cyclique éventuel (`src/lib` ↔ `src/data` ↔ `src/components`).
4. **Casts de contournement de type `as unknown as` (8 occurrences)** (`Dictaphone.tsx:40`, `methodologyEngine.ts:377`, `arabicTts.ts:119`, `microphone.ts:56`, `revisionAlertSound.ts:209`, `victoryEffects.ts:213,266`, `melangeOptions.ts:155`) : vérifier si `melangeOptions.ts:155` ou `methodologyEngine.ts:377` masquent un vrai contrat cassé.
5. **God-files et dette structurelle critique** : 10 fichiers dépassent 1 800 lignes (`smartTutorEngine.ts` 3 819L, `activeLessons.ts` 3 451L, `tutorKnowledge.ts` 3 441L, `GuidedFlowScreens.tsx` 2 114L, `App.tsx` 1 853L) ; identifier les responsabilités mélangées (données statiques + logique + état) et l'impact sur la maintenabilité et les régressions.
6. **Incohérence de conventions linguistiques et de nommage** : mélange de modules francophones (`etatEleve.ts`, `melangeOptions.ts`, `routageDomaine.ts`, `planificationRappels.ts`) et anglophones (`methodoEngine.ts`, `curriculumEngine.ts`, `gamificationEngine.ts`) reflétant deux couches historiques mal fusionnées — vérifier les ponts cassés entre les deux mondes.
7. **Imports JSON avec `with { type: 'json' }`** (`src/lib/methodoEngine.ts:6-7`) : vérifier la compatibilité uniforme sur Vite, `tsc --noEmit`, `tsx` et Node 22 natif.
8. **Qualité structurelle des 6 composants pédagogiques assignés** (`BacIdeasAndKeywordsCard.tsx`, `DailyMethodoMicroDrillsCard.tsx`, `Domain2And3DrillsCard.tsx`, `ExpressRescueCard.tsx`, `ImmunoMicroParcoursPanel.tsx`, `UnitPainPointDrillsPanel.tsx`) : vérifier les props inutilisées, duplications de logique de filtrage filière/unité et accès non protégés sur index de tableau.

---

## 5. Protocole Forensique & Format de Sortie
- Exécuter une analyse statique du graphe d'imports (script lecture seule Node) pour lister avec certitude les fichiers orphelins et cycles d'imports.
- Produire les constats `T16-01`… au format standard (Section 6).
