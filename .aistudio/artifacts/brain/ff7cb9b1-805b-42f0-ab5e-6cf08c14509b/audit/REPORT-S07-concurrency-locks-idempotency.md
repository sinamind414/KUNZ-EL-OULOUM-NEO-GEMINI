# RAPPORT D'AUDIT FORENSIQUE — TRANCHE 07
## Concurrence, Verrous, Idempotence & Courses Temporelles

- **Périmètre** : `server.ts` (`/api/payments/submit`, `/api/tts`, `/api/bac-predictions/search`, routes licences), `server/securityEngine.ts` (store RAM/fichier), `src/App.tsx` (boucles notifications, inactivité, persistance `localStorage`), `src/lib/dailyNotificationScheduler.ts`, `src/lib/inactivityReminder.ts`, `src/lib/lessonSm2Schedule.ts`, `src/utils/flashcardsSrs.ts`, `src/utils/activiteQuotidienne.ts`, `src/components/AmphotericPhiSimulator.tsx`, `src/components/MorafikMockExamsPanel.tsx`, et inventaire exhaustif des `setInterval` / `storage` listeners
- **Mode** : Lecture seule (MODE B — Zéro confiance documentation, preuves exécutables)
- **Date d'audit** : 2026-11-28

---

## 1. Résumé Exécutif & Verdict

| Indicateur | Valeur |
|---|---|
| **Verdict global** | **FAIL** |
| **Constats P0 (Critiques)** | 2 (`S07-F001`, `S07-F002`) |
| **Constats P1 (Élevés)** | 2 (`S07-F003`, `S07-F004`) |
| **Constats P2 (Moyens)** | 1 (`S07-F005`) |
| **Constats P3 (Mineurs)** | 0 |

**Synthèse** :
1. **P0 Idempotence paiement absente** : `POST /api/payments/submit` ne gère ni clé d'idempotence (`Idempotency-Key`) ni déduplication par `(deviceFingerprintHash, receiptRef)` — un double-clic ou retry réseau mobile crée des tickets en double et expose à la double émission de licences.
2. **P0 Store RAM mono-processus sans verrou fichier** : `server/securityEngine.ts` charge le JSON une seule fois au démarrage et écrit directement sans `flock` ni renommage atomique → toute montée en charge multi-instances (Cloud Run `maxInstances > 1`) ou redémarrage concurrent provoque un split-brain et des pertes silencieuses d'écritures.
3. **P1 Zéro synchronisation multi-onglets + RMW non atomique** : aucun `window.addEventListener('storage', ...)` dans tout le dépôt. Deux onglets ouverts s'écrasent mutuellement en `last-write-wins` (perte d'XP, révisions SM-2, séries).
4. **P1 Courses de timers & effets impurs React** : `App.tsx:519-613` expose une course à la double notification (closure obsolète entre `focus`/`visibilitychange`/`setTimeout`/`setInterval`) et exécute `localStorage.setItem` à l'intérieur d'un updater `setState` ; `AmphotericPhiSimulator.tsx` et `MorafikMockExamsPanel.tsx` déclenchent des `setState` croisés dans des updaters et recréent l'intervalle chaque seconde.

---

## 2. Couverture Vérifiée & Exécutions Réelles

| Artefact / Commande | Portée | Résultat verbatim |
|---|---|---|
| `grep -rnE "setInterval\|clearInterval\|addEventListener\('storage'" src server.ts server` | Inventaire exhaustif timers & sync inter-onglets | **0 occurrence** de `addEventListener('storage')` dans tout le dépôt ; **11 `setInterval`** identifiés, tous appariés avec un `clearInterval` |
| `npx --yes tsx --test src/lib/dailyNotificationScheduler.test.ts src/lib/inactivityReminder.test.ts src/lib/lessonSm2Schedule.test.ts ...` | Tests Couche 2 (planification & SM-2) | `exit code 0` — inclus dans les `92/92` tests passés |
| Inspection directe `server.ts:586-653,809-893,938-1033`, `server/securityEngine.ts:245-289,812-862`, `src/App.tsx:359-613`, `src/utils/flashcardsSrs.ts:115-120`, `src/components/AmphotericPhiSimulator.tsx:43-59`, `src/components/MorafikMockExamsPanel.tsx:166-178` | Audit concurrence & réentrance | Preuves `fichier:ligne` confirmées |

---

## 3. Constats Détaillés

### S07-F001 — Absence totale d'idempotence et de déduplication sur `POST /api/payments/submit`
- **Sévérité** : `P0`
- **Catégorie** : Idempotence / Intégrité des paiements
- **Preuves `fichier:ligne`** :
  - `server.ts:586-653` et `server/securityEngine.ts:812-862` (`submitPaymentRequest`) : l'endpoint ne lit aucun en-tête `Idempotency-Key` et ne vérifie pas l'existence préalable d'une demande en attente ou approuvée pour le même `(deviceFingerprintHash, paymentMethod, receiptSummary)` ou le même `receiptRef`.
  - Chaque requête génère inconditionnellement un nouveau `requestId` (`:836-839`), pousse un nouvel objet dans `this.store.paymentRequests`, et écrit sur disque.
- **Scénario d'incident réel** : Sur réseau 3G/4G algérien instable, un élève clique sur « Envoyer le reçu CCP/BaridiMob », la réponse expire côté client, il retente 2 fois → 3 tickets `pending` identiques apparaissent chez l'administrateur, qui peut approuver deux fois le même reçu et délivrer deux licences distinctes (revendables) pour un seul paiement de 1 200 DZD.
- **Remédiation** : Exiger une `Idempotency-Key` côté client (générée par formulaire soumis) et/ou un index d'unicité serveur sur `(normalizedReceiptRef, paymentMethod)` (et limitation à 1 demande `pending` par `deviceFingerprintHash`), retournant le ticket existant avec `200 OK` en cas de retry.

---

### S07-F002 — Store de licences en mémoire mono-processus sans verrou fichier ni écriture atomique
- **Sévérité** : `P0`
- **Catégorie** : Concurrence serveur / Perte de données / Split-brain
- **Preuves `fichier:ligne`** :
  - `server/securityEngine.ts:245-289` : le fichier JSON des licences et paiements est lu **une seule fois** dans le constructeur (`loadStore()` à `:248`) puis conservé exclusivement en RAM (`this.store`).
  - `saveStore()` réécrit le fichier cible directement (sans écriture fichier temporaire + `fs.renameSync`, et sans verrou consultatif `flock` ni base transactionnelle).
- **Scénario d'incident réel** :
  1. Sous déploiement Cloud Run avec `> 1` instance (ou rolling deployment où l'ancienne et la nouvelle instance coexistent 30 s), l'instance A approuve une licence, l'instance B ne la voit jamais et l'écrase à la requête suivante (split-brain + perte définitive de paiements approuvés).
  2. Un crash / OOM pendant `writeFileSync` tronque le fichier JSON en un JSON invalide ; au redémarrage, `loadStore()` échoue et réinitialise potentiellement un store vide.
- **Remédiation** : Migrer la persistance de sécurité (licences, paiements, sessions, révocations) vers une base ACID (PostgreSQL/Cloud SQL ou Firestore avec transactions), ou a minima imposer un verrou mono-instance + écriture atomique `writeFileSync(tmp) + fsync + renameSync` en attendant la migration.

---

### S07-F003 — Absence totale de synchronisation multi-onglets (`storage` event) et courses Read-Modify-Write en `localStorage`
- **Sévérité** : `P1`
- **Catégorie** : Concurrence client / Lost Updates
- **Preuves `fichier:ligne`** :
  - `grep` global confirmé : **0** écouteur `window.addEventListener('storage', ...)` dans tout le dépôt (`App.tsx`, `gamificationEngine.ts`, `curriculumEngine.ts`, `methodoEngine.ts`, `lessonSm2Schedule.ts`, `flashcardsSrs.ts`).
  - `src/App.tsx:477-482,485-487,514-516` : chaque onglet maintient son propre snapshot React en mémoire et écrase entièrement les clés `localStorage` à chaque mutation (`saveUserState`, `saveCurriculumProgress`, `saveGamificationState`, `saveLessonSm2Store`), **en recalculant aussi le sceau SHA-256 de cohérence (`recordStateConsistencySnapshot`)**.
  - **Double effet destructeur** : si l'onglet A complète une session et met à jour le hash SHA-256, puis l'onglet B écrit son ancien état ou recharge en décalage, soit les progrès de l'onglet A sont silencieusement perdus, soit le contrôle SHA-256 au prochain boot détecte un désaccord et **réinitialise toute la progression de l'élève à zéro** (`App.tsx:414-433`) !
  - `src/utils/flashcardsSrs.ts:115-120` (`rateCard`) : effectue deux lectures séquentielles séparées de `localStorage` (`getSrsState` puis `loadAll`) avant `saveAll`, amplifiant la fenêtre de perte d'écriture.
- **Remédiation** : Écouter `window.addEventListener('storage', ...)` (ou utiliser `BroadcastChannel`) pour réhydrater l'état React quand un autre onglet écrit, et fusionner les lectures/écritures de `flashcardsSrs.ts:rateCard` en un seul cycle `load → mutate → save`.

---

### S07-F004 — Course à la double notification, effets de bord impurs dans `setState` et dérive de timers
- **Sévérité** : `P1`
- **Catégorie** : Concurrence UI / React StrictMode & Timers
- **Preuves `fichier:ligne`** :
  1. **Double notification par closure obsolète (`src/App.tsx:519-613`)** : `checkAndNotify` lit `dailyNotificationPref` depuis la closure de l'effet (`:526`) et est déclenché simultanément par **4 sources** : appel immédiat (`:585`), `exactTimeout` (`:592`), `setInterval(30_000)` (`:593`), et les événements `focus` + `visibilitychange` (`:599-600`). Lorsque l'utilisateur revient sur l'onglet après l'heure cible, `visibilitychange` et `focus` se déclenchent dans le même tick avant que React ne ré-exécute l'effet avec le nouveau `lastNotifiedDate` → `shouldTriggerDailyNotification` renvoie `true` **deux fois**, envoyant 2 notifications navigateur (`dispatchDailyReviewNotification`) et 2 bannières.
  2. **Effet de bord impur dans un updater React (`src/App.tsx:544-549`)** : `setDailyNotificationPref((prev) => saveDailyNotificationPref({ ...prev, lastNotifiedDate: todayIso }))` exécute un `localStorage.setItem` directement dans le callback d'updater (double exécution en `React.StrictMode` + redondant avec l'effet `:509-511`).
  3. **Destruction/recréation de `setInterval` chaque seconde + `setState` croisé (`src/components/AmphotericPhiSimulator.tsx:43-59`)** : `secondsLeft` figure dans le tableau de dépendances de `useEffect`, détruisant et recréant un nouveau `setInterval(1000)` à chaque tick (dérive temporelle cumulative), tout en appelant `setDrillRunning(false)` à l'intérieur de l'updater `setSecondsLeft((prev) => ...)` (`:52`).
  4. **Même anti-pattern React (`src/components/MorafikMockExamsPanel.tsx:166-178`)** : appelle `setTimerRunning(false)` à l'intérieur de `setSecondsLeft((prev) => ...)` (`:170`).
- **Remédiation** :
  - Utiliser un `useRef<string | null>` synchrone (`lastNotifiedDateRef`) + relire `loadDailyNotificationPref()` avant de déclencher la notification dans `App.tsx`, et sortir `saveDailyNotificationPref` de l'updater.
  - Retirer `secondsLeft` des dépendances de `AmphotericPhiSimulator.tsx`, ancrer les comptes à rebours sur `endsAt = Date.now() + durationMs` (anti-dérive / anti-throttling onglet en arrière-plan), et déclencher `setDrillRunning(false)` / `setTimerRunning(false)` dans un `useEffect` dédié quand `secondsLeft === 0`.

---

### S07-F005 — Absence de déduplication des requêtes en vol (request coalescing) sur endpoints Gemini coûteux
- **Sévérité** : `P2`
- **Catégorie** : Concurrence serveur / Thundering Herd
- **Preuves `fichier:ligne`** :
  - `server.ts:809-893` (`/api/tts`) et `server.ts:938-1033` (`/api/bac-predictions/search`) : aucun cache de promesses en vol (`Map<cacheKey, Promise<T>>`). Si 20 élèves cliquent simultanément sur la lecture audio d'une même leçon ou sur les prédictions BAC avant le remplissage du cache, le serveur déclenche 20 appels Gemini identiques en parallèle.
- **Remédiation** : Ajouter une `Map<string, Promise<Result>>` in-flight avec nettoyage en `finally` pour mutualiser les requêtes concurrentes identiques.

---

## 4. Audit Anti-Tautologie des Tests (Tranche 07)

| Fichier de test | Assertions réelles | Angles morts majeurs |
|---|---|---|
| `src/lib/dailyNotificationScheduler.test.ts` (187 L) | Teste `shouldTriggerDailyNotification` purement avec des objets statiques passés en argument | Ne teste jamais le cablage `App.tsx` multi-déclencheurs (`focus` + `visibilitychange` + `setInterval`) ni la concurrence inter-onglets (`S07-F004`, `S07-F003`) |
| `src/lib/inactivityReminder.test.ts` | Teste les calculs purs de seuil 24 h | Aucun test d'interférence entre deux onglets écrivant `last_activity_at` |
| `src/lib/lessonSm2Schedule.test.ts` (104 L) | Teste les transitions pures sur un store en mémoire | Aucun test de persistance concurrente ni d'interaction `flashcardsSrs.ts:rateCard` (`S07-F003`) |
| Serveur (`POST /api/payments/submit`, `securityEngine.ts`) | **0 test de concurrence ou d'idempotence** | Incapable de détecter la duplication de tickets (`S07-F001`) ou la perte d'écritures concurrentes (`S07-F002`) |

---

## 5. Passe 2 — Chasse Adversariale aux Angles Morts

1. **Effet de veille navigateur (Background Tab Throttling)** : dans `CahierQcmArena.tsx:224`, `CompletedUnitsSprintModal.tsx:85`, `MorafikMockExamsPanel.tsx:168` et `AmphotericPhiSimulator.tsx:49`, tous les chronomètres décrémentent `prev - 1` dans un `setInterval(..., 1000)`. Lorsque l'onglet passe en arrière-plan (ou téléphone verrouillé), les navigateurs brident `setInterval` à 1 tick/minute voire suspendent l'exécution : un examen blanc BAC de 4h30 peut ainsi durer indéfiniment si l'élève change d'onglet, faussant l'entraînement chronométré. Un calcul basé sur horodatage (`endsAtMs - Date.now()`) élimine totalement cette dérive.
2. **Boucle `checkInactivity` (`App.tsx:360-402`)** : en cas d'inactivité `>= 24h`, tant que l'utilisateur n'a pas effectué d'action appelant `recordUserActivity()`, l'intervalle de 60 s (`:395`) ré-affiche la bulle d'inactivité toutes les 60 secondes même si l'utilisateur vient de la fermer (car fermer la bulle appelle `setFloatingBubble(null)` sans acquitter l'alerte).

---

## 6. Plan de Remédiation Priorisé

1. **[P0 — Bloquant Prod]** Implémenter `Idempotency-Key` + déduplication métier sur `POST /api/payments/submit` (`S07-F001`).
2. **[P0 — Bloquant Prod]** Remplacer le store JSON RAM mono-processus par une base transactionnelle (ou a minima verrou + atomic rename + mono-instance garanti) (`S07-F002`).
3. **[P1 — Avant mise en prod]** Ajouter la synchronisation multi-onglets (`storage` / `BroadcastChannel`) et rendre `flashcardsSrs.rateCard` atomique sur une seule lecture (`S07-F003`).
4. **[P1 — Avant mise en prod]** Blinder `App.tsx:checkAndNotify` avec un verrou `useRef` synchrone + lecture fraîche `localStorage`, supprimer les effets impurs dans les updaters React, et passer les chronomètres en calcul par timestamp `endsAtMs - Date.now()` (`S07-F004`).
5. **[P2 — Court terme]** Ajouter le coalescing in-flight sur `/api/tts` et `/api/bac-predictions/search` (`S07-F005`).
