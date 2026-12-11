# Tranche 10 — État Client, Hydratation, Caches & Cohérence UI↔Serveur

- **Couche** : Couche 3 — Contrats API, État Client & Échanges de Données
- **Rôle** : Principal Frontend Engineer & Staff QA
- **Mode cible** : **MODE B** (Exécution autonome — zéro modification du code produit)

---

## 1. Propriété Exclusive (Périmètre)

### Fichiers exclusifs (23 fichiers)
- `src/main.tsx` (6L), `src/index.css`
- `src/hooks/useInvitationCapitaine.ts`, `src/hooks/useMobileBubbleSession.ts`
- `src/lib/absoluteFocusMode.ts`, `src/lib/nightOwlFocus.ts`, `src/lib/splashConfig.ts`
- `src/components/AppHeader.tsx`, `src/components/AppSplashScreen.tsx`, `src/components/BacCountdownWidget.tsx`, `src/components/NightOwlFocusOverlay.tsx`, `src/components/VictoryBurstOverlay.tsx`, `src/components/AlmostFullNudgeBanner.tsx`, `src/components/BacRankHeroCard.tsx`, `src/components/CaptainEmotionalPulseBar.tsx`, `src/components/BandeauConseilRubrique.tsx`, `src/components/familyStyles.ts`
- `src/components/LessonsView.tsx`, `src/components/TaalamView.tsx`, `src/components/ManhadjiyaView.tsx`, `src/components/TakadoumiView.tsx`, `src/components/CompassView.tsx`, `src/components/LabView.tsx`

### Symboles exclusifs dans fichiers partagés
- `src/App.tsx` : arbre d'état React, effets thème / mode hibernation nocturne / mode focus absolu (`:436-473`), effets de persistance `localStorage` (`:475-516`), handlers UI & rendu des 4 rubriques (`:629-1853`)

## 2. Hors Périmètre (Exclusions Strictes)
- Boot session/entitlement & paywall clamping → **Tranches 01 & 02**
- Timers/races notifications & inactivité → **Tranche 07**
- Service Worker & IndexedDB → **Tranche 11**
- ErrorBoundary global / télémétrie erreurs → **Tranche 19**

## 3. Tests à Auditer (Anti-Tautologie)
- `src/lib/absoluteFocusMode.test.ts`, `src/lib/nightOwlFocus.test.ts`, `src/lib/splashConfig.test.ts`
- **Alerte couverture** : `src/hooks/useInvitationCapitaine.ts`, `src/hooks/useMobileBubbleSession.ts`, `src/App.tsx` (1 853L) et les 15 composants de vues/header n'ont **aucun test de composant/rendu**.

---

## 4. Hypothèses Techniques Ancrées (à Prouver ou Réfuter par le Code)

1. **Absence totale de `React.StrictMode` et d'un `ErrorBoundary` racine** (`src/main.tsx:1-6`) : `createRoot(document.getElementById('root')!).render(<App />)` ne monte ni `<ErrorBoundary>` ni `<StrictMode>`. Toute exception synchrone de rendu dans une des 79 composantes produit un **écran blanc complet** sans récupération possible.
2. **Effet de cascade de rendus et surcharge d'état monolithique dans `App.tsx`** (`src/App.tsx:200-1853`) : plus de 30 `useState` dans le composant racine provoquent le re-rendu complet de toute l'arborescence à chaque frappe, changement de timer ou ouverture de bulle flottante, et exécutent `saveUserState` + `saveCurriculumProgress` + `recordStateConsistencySnapshot` (SHA-256 + 2× PBKDF2 1000 itérations synchrone !) à chaque changement de `methodoState` ou `curriculumProgress` (`:477-482`).
3. **Conflit CSS / contrastes entre thème Sombre (`dark`), Mode Hibou (`data-night-owl`) et `index.css`** (`src/App.tsx:437-453`, `src/index.css`, `src/components/NightOwlFocusOverlay.tsx`) : vérifier les règles CSS `[data-night-owl]` et `dark:` sur les cartes, graphiques SVG et images (ex. `mix-blend-mode`, `filter`, opacité du voile nocturne pouvant dégrader la lisibilité ou masquer des contrôles).
4. **Piège du Mode Focus Absolu (`data-absolute-focus`) sur mobile sans touche `Escape`** (`src/App.tsx:456-473`, `src/lib/absoluteFocusMode.ts`, `src/components/AppHeader.tsx`) : vérifier qu'un élève sur smartphone dispose toujours d'un bouton tactile visible et accessible pour quitter le Mode Focus Absolu sur chaque vue/rubrique et que les modales ouvertes (`MicroGameModal`, `SubscriptionSettingsModal`) ne se chevauchent pas avec la barre de sortie.
5. **Désynchronisation entre `programScope` et `selectedLessonDomain` / `selectedLessonChapter`** (`src/App.tsx:225-249, 492-506`) : vérifier si la navigation dans `LessonsView` met bien à jour `programScope` et inversement, ou si le changement de filière (`Math` ↔ `Sc. Exp`) laisse une unité interdite sélectionnée.
6. **Fuite ou absence de réinitialisation de `activeSession` / modales lors du changement de rubrique ou de filière** (`src/App.tsx`, `src/components/LessonsView.tsx`, `TaalamView.tsx`, `ManhadjiyaView.tsx`) : vérifier les états orphelins (ex. QCM en cours ou modal ouvert quand l'abonnement expire).
7. **Dépendances `useEffect` trop larges dans `App.tsx`** (`src/App.tsx:453, 473, 506, 608-613`) : `useEffect` de `absoluteFocusState` (`:456-473`) attache/détache `keydown` et réécrit `localStorage` à chaque nouvelle référence d'objet ; `dailyNotificationPref` (`:609`) recrée les timers et appelle `checkAndNotify()` à chaque modification de `streak_days` ou `current_day`.
8. **Responsive & débordement sur petits écrans (360px RTL)** (`src/components/AppHeader.tsx`, `LessonsView.tsx`, `TaalamView.tsx`, `ManhadjiyaView.tsx`, `TakadoumiView.tsx`) : vérifier les barres horizontales, les flex sans `min-w-0` et les grilles susceptibles de comprimer ou couper les libellés arabes RTL.

---

## 5. Protocole Forensique & Format de Sortie
- Tracer le cycle d'hydratation au démarrage (ordre exact des `useState` initiaux, `useEffect` de consistance, et premiers rendus).
- Produire les constats `T10-01`… au format standard (Section 6).
