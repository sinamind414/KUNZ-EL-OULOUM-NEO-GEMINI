# RAPPORT D'AUDIT FORENSIQUE — TRANCHE 10
## État Client, Hydratation, Caches & Cohérence UI ↔ Serveur (`kenz-al-ouloum`)

- **Couche** : Couche 3 — Contrats API, État Client & Échanges de Données
- **Mode** : MODE B (Audit forensique lecture seule — zéro modification du code source)
- **Date d'exécution** : 2026-11-28
- **Verdict global Tranche 10** : **NO-GO (3 × P1, 2 × P2)**

---

## 1. Périmètre Audité & Fichiers Lus

| Fichier | Lignes auditées | Responsabilité d'état |
|---|---|---|
| `src/main.tsx` | 1–6 | Montage racine React (`createRoot`) |
| `src/App.tsx` | 180–1030 (sur 1853L) | Orchestrateur monolithique (30+ `useState`, effets de boot, navigation, abonnement) |
| `src/components/NightOwlFocusOverlay.tsx` | 1–154 | Overlay mode nuit + `MutationObserver` sur `document.body` |
| `src/components/AppHeader.tsx` | 1–342 | Contrôleur UI (mode focus absolu, thème, navigation) |
| `src/lib/absoluteFocusMode.ts` + `.test.ts` | 1–70 / 1–33 | Machine à état Mode Focus Absolu |
| `src/lib/nightOwlFocus.ts` + `.test.ts` | 1–181 / 1–71 | Persistance et horaires Night Owl |
| `src/components/VictoryBurstOverlay.tsx` | 1–110 | Confettis / animations de victoire |
| `src/hooks/useInvitationCapitaine.ts` | 1–340 | Hook de prescription Capitaine (vérifié non importé / code mort) |
| `src/hooks/useMobileBubbleSession.ts` | 1–72 | État de session bulle mobile |

---

## 2. Chronologie Réelle d'Hydratation au Boot (`src/main.tsx` → `src/App.tsx`)

1. **`T0` (`src/main.tsx:5`)** : `createRoot(document.getElementById('root')!).render(<App />)` — sans `<React.StrictMode>` ni `<ErrorBoundary>`.
2. **`T1` — Initialisation synchrone de 30+ `useState` dans `App.tsx:200-335`** :
   - Lectures synchrones multiples de `localStorage` dès le premier rendu : `loadUserState()`, `loadCurriculumProgress()`, `loadSubscriptionState()`, `loadAbsoluteFocusMode()`, `loadNightOwlFocus()`, `loadStudentProfile()`, etc.
   - Si une donnée corrompue ou un schéma hérité déclenche une exception non attrapée dans un composant enfant, toute l'application s'effondre en écran blanc.
3. **`T2` — Premier cycle `useEffect` (post-paint)** :
   - **Double `window.scrollTo({ top: 0 })`** (`App.tsx:252-255` ET `App.tsx:340-343`) sur `[flowStep, activeRubrique]`.
   - **Persistance synchrone lourde** (`App.tsx:477-482`) : `saveUserState` + `saveCurriculumProgress` + `recordStateConsistencySnapshot` (incluant hachages synchrones) réexécutés sur chaque mutation d'état de progression.
   - **Clamping partiel d'abonnement** (`App.tsx:489-506`) : ne réinitialise que `domainId !== 'd1'` et `taalamUnitFilter === 'u6'`.
   - **Réconciliation réseau asynchrone** (vérification session/entitlement serveur) : durant la fenêtre entre `T1` et la réponse serveur, l'UI affiche l'état `localStorage` optimiste (y compris un éventuel accès premium expiré ou révoqué localement avant bascule).

---

## 3. Constats Forensiques Détaillés

### [S10-F001] Absence totale d'`<ErrorBoundary>` et de `<React.StrictMode>` à la racine
- **Sévérité** : **P1 (Élevée)**
- **Preuves exactes** :
  - `src/main.tsx:1-6` :
    ```tsx
    import { createRoot } from 'react-dom/client';
    import { App } from './App';
    import './index.css';
    createRoot(document.getElementById('root')!).render(<App />);
    ```
  - Recherche sur l'ensemble de `src/` : aucun composant `ErrorBoundary` (`componentDidCatch` / `getDerivedStateFromError`) n'enveloppe ni l'application ni les vues lourdes (`LessonsView`, `TaalamView`, `TakadoumiView`, `AdminDashboard`).
- **Impact en production** : Une seule exception de rendu synchrone (ex. propriété `undefined` après mise à jour de schéma `localStorage`, réponse serveur inattendue ou crash SVG) démonte l'arbre React entier et laisse l'élève face à un **écran blanc irrécupérable** sans bouton de récupération ni réinitialisation douce.
- **Recommandation** : Envelopper `<App />` (et chaque onglet principal) dans un `<ErrorBoundary>` offrant un bouton « Recharger / Réinitialiser le cache local » et activer `<StrictMode>` en développement.

---

### [S10-F002] `App.tsx` monolithique (1 853 lignes) + `MutationObserver` sur `document.body` provoquant des reflows synchrones forcés
- **Sévérité** : **P1 (Élevée)**
- **Preuves exactes** :
  - `src/App.tsx:200-335, 477-482` : plus de 30 `useState` au sommet de l'arbre. Chaque réponse à une question ou mise à jour de `methodoState` / `curriculumProgress` re-rend la racine complète et déclenche de manière synchrone `saveUserState`, `saveCurriculumProgress` et `recordStateConsistencySnapshot` (écriture `localStorage` + hachage sur le thread principal).
  - `src/components/NightOwlFocusOverlay.tsx:50-52` : lorsque le mode Night Owl est actif, un `MutationObserver` écoute **tout `document.body`** avec `{ childList: true, subtree: true }` sans debounce ni `requestAnimationFrame` coalescé, et exécute à chaque mutation DOM `document.querySelectorAll('[data-night-owl-card="true"]')` suivi de `getBoundingClientRect()`.
- **Impact en production** : Sur smartphones Android d'entrée de gamme (cible majoritaire des lycéens algériens), la combinaison re-rendu racine + `getBoundingClientRect()` dans un `MutationObserver` global déclenche du *layout thrashing* (reflow synchrone forcé) à chaque frappe clavier, timer ou animation.
- **Recommandation** : Déplacer l'état de session/drill dans des contextes/stores isolés, débouncer la persistance `localStorage`, et remplacer le `MutationObserver` global de `NightOwlFocusOverlay` par un `ResizeObserver` ciblé + `requestAnimationFrame` throttlé.

---

### [S10-F003] Clamping incomplet d'abonnement/filière et désynchronisation `programScope` ↔ `selectedLessonDomain`
- **Sévérité** : **P1 (Élevée)**
- **Preuves exactes** :
  1. **Fuite de sélection de chapitres payants à l'expiration/annulation d'abonnement** :
     - `src/App.tsx:489-506` : quand l'accès premium tombe, `programScope` et `selectedLessonDomain` ne sont réinitialisés que si `domainId !== 'd1'`. Or le domaine `d1` contient les unités payantes **`u4`** et **`u5`**, qui restent sélectionnées !
     - De même, `taalamUnitFilter` n'est remis à zéro que s'il vaut strictement `'u6'` (`App.tsx:502` et `handleCancelSubscription` `App.tsx:787`), laissant passer `'u4'` et `'u5'`.
  2. **Désynchronisation des périmètres de cours** :
     - `src/App.tsx:932-939` (`handleEnterLessonDomain`) met à jour `selectedLessonDomain` **sans** mettre à jour `programScope` → `LessonsView` affiche un domaine différent de celui utilisé par `Manhadjiya` et `Taalam`.
  3. **État de session résiduel lors d'un changement de filière ou de rubrique** :
     - `src/App.tsx:869-898` (`applyStudentLevelChange`, ex. `Sciences Expérimentales → Mathématiques`) et `src/App.tsx:909-913` (`handleSelectRubrique`) ne réinitialisent ni `activeSession`, ni `completedSprintState`, ni `taalamUnitFilter`. Un élève passant en filière Mathématiques conserve un sprint ou un filtre d'unité (`u5`/`u6`) hors programme.
- **Recommandation** : Centraliser une fonction pure `clampWorkspaceToEntitlementAndStream(state, entitlement, stream)` appelée systématiquement sur expiration, annulation, changement de filière et changement de domaine, et fusionner `selectedLessonDomain` avec `programScope.domainId`.

---

### [S10-F004] Effets redondants, sur-abonnement `keydown` et hook mort effectuant un effet de bord dans `useMemo`
- **Sévérité** : **P2 (Moyenne)**
- **Preuves exactes** :
  - `src/App.tsx:252-255` et `src/App.tsx:340-343` : **deux `useEffect` strictement dupliqués** exécutent `window.scrollTo({ top: 0, behavior: 'smooth' })` sur les mêmes dépendances `[flowStep, activeRubrique]`.
  - `src/App.tsx:456-473` : l'effet `absoluteFocusState` met l'objet complet dans le tableau de dépendances, ce qui détache/réattache le listener `window.keydown` et réécrit `localStorage` à chaque bascule.
    - *Vérification d'hypothèse (mitigée)* : Contrairement au risque théorique d'enfermement tactile sur mobile, `src/components/AppHeader.tsx:75-108` rend bien un bouton tactile visible `إنهاء التركيز` en mode Focus Absolu ; toutefois sa couche `z-40` passe sous les modales `z-50`/`z-60`.
  - `src/hooks/useInvitationCapitaine.ts:290-306` : ce hook de 340 lignes n'est **importé nulle part en runtime** (`grep` = 0 import dans `src/`), et son bloc `useMemo` (`:303`) exécute un effet de bord impur `emettrePrescription(...)` écrivant dans `localStorage` pendant la phase de rendu.
- **Recommandation** : Supprimer le second `useEffect` de scroll dans `App.tsx`, supprimer ou nettoyer `useInvitationCapitaine.ts` (en sortant toute écriture `localStorage` hors de `useMemo`), et stabiliser les dépendances de l'effet Focus Absolu.

---

### [S10-F005] Animations confettis ignorant `prefers-reduced-motion`
- **Sévérité** : **P2 (Faible à Moyenne — Accessibilité / UX)**
- **Preuves exactes** :
  - `src/components/VictoryBurstOverlay.tsx:78-90` : rend 12 confettis animés en continu via `animate-bounce` sans vérifier `prefers-reduced-motion` (ni classe Tailwind `motion-reduce:animate-none` ni media query JS).
- **Recommandation** : Ajouter `motion-reduce:animate-none` (ou sauter les confettis lorsque `matchMedia('(prefers-reduced-motion: reduce)').matches` est vrai).

---

## 4. Résultats de Tests Exécutés

Les tests unitaires liés à l'état client (`src/lib/absoluteFocusMode.test.ts`, `src/lib/nightOwlFocus.test.ts` et les tests d'état de la suite Couche 3) ont tous passé lors de l'exécution `npx --yes tsx --test`. Aucun test d'intégration ne couvre toutefois les transitions de `App.tsx` (perte d'abonnement sur `u4`/`u5`, bascule de filière avec session active, ou récupération après erreur de rendu).

---

## 5. Matrice Synthétique des Risques (Tranche 10)

| ID | Sévérité | Type | Fichier:Ligne | Statut |
|---|---|---|---|---|
| `S10-F001` | **P1** | Résilience UI | `src/main.tsx:1-6` | Prouvé |
| `S10-F002` | **P1** | Performance / Reflow | `src/App.tsx:200-335,477-482` · `NightOwlFocusOverlay.tsx:50-52` | Prouvé |
| `S10-F003` | **P1** | Cohérence État / Paywall | `src/App.tsx:489-506,787,869-898,909-913,932-939` | Prouvé |
| `S10-F004` | **P2** | Hygiène React / Code mort | `src/App.tsx:252-255,340-343,456-473` · `useInvitationCapitaine.ts:290-306` | Prouvé |
| `S10-F005` | **P2** | Accessibilité | `src/components/VictoryBurstOverlay.tsx:78-90` | Prouvé |
