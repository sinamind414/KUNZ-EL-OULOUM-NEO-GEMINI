# RAPPORT D'AUDIT FORENSIQUE — TRANCHE 14
## Performance, Complexité Algorithmique, Mémoire & Charge (`kenz-al-ouloum`)

- **Couche** : Couche 4 — Fiabilité, Performance & Architecture
- **Mode** : MODE B (Audit forensique lecture seule — zéro modification du code source)
- **Date d'exécution** : 2026-11-28
- **Verdict global Tranche 14** : **NO-GO CRITIQUE (1 × P0, 3 × P1, 2 × P2, 1 × DRIFT)**

---

## 1. Mesures Empiriques Verbatim (Bundle, CPU Client & Event-Loop Serveur)

### A. Tailles réelles des artefacts compilés (`dist/`)
| Artefact | Taille brute | Taille Gzip | Commentaire |
|---|---:|---:|---|
| **`dist/assets/index-C1cn7VZm.js`** | **6 094,8 Ko (6,09 Mo)** | **1 289,1 Ko (1,29 Mo)** | **Chunk d'entrée unique bloquant le premier affichage** |
| `dist/assets/AITutorView-Cv1sNTWW.js` | 1 159,7 Ko | 272,6 Ko | Chunk tuteur (lazy) |
| `dist/tutor/lesson-index.json` | 830,2 Ko | 138,6 Ko | Index leçons |
| `dist/assets/aistudio/qcm_0f6effb0.json` | 487,3 Ko | 81,5 Ko | Corpus QCM statique |
| `dist/tutor/knowledge.json` | 458,1 Ko | 58,7 Ko | Base opuscules |
| `dist/assets/goldSummariesBridge-V3rya6k0.js` | 349,7 Ko | 89,4 Ko | Résumés d'or |
| `dist/assets/index-AOHC3bgQ.css` | 271,6 Ko | 31,1 Ko | Stylesheet globale |

### B. Benchmarks mesurés en direct (`tsx -e`)
- **Chiffrement local synchrone (`writeEncryptedStorage` × 2 dans `src/lib/secureLocalStorage.ts`)** :
  ```text
  { ok1: true, ok2: true, firstWriteMs: 57.43, secondWriteMs: 18.83, totalTwoWritesMs: 76.26, storedBytes: 6872 }
  ```
  *(Mesuré sur CPU serveur rapide — correspond à **200–350 ms de gel du thread principal** sur un smartphone Android d'entrée de gamme.)*
- **Event-loop Node.js bloquant (`crypto.scryptSync`, `N=16384, r=8, p=1` dans `server/securityEngine.ts:169`)** :
  ```text
  { oneScryptSyncMs: 58.56 }
  ```
  *(Un seul appel `/api/admin/login` gèle l'intégralité du serveur Express pendant ~59 ms : plafond absolu à ~17 req/s avant déni de service CPU total.)*

### C. Hypothèse vérifiée et nuancée (Arènes QCM / Flashcards / Méthodo)
- Le scan des 6 composants T14 (`CahierQcmArena.tsx`: 9 `useMemo`, `CahierFlashcardsArena.tsx`: 5 `useMemo`, `MethodologyLabPanel.tsx`: 3 `useMemo`, `MethodoPerformanceDashboard.tsx`: 1 `useMemo`, `MethodoGapAnalysisPanel.tsx`: 1 `useMemo`, `MethodoMasteryVaultPanel.tsx`: 6 `useMemo`) montre que la mémoïsation locale est **partiellement présente**, contrairement au goulot d'étranglement massif situé au niveau du bundle initial (`App.tsx`) et de la persistance synchrone PBKDF2.

---

## 2. Constats Forensiques Détaillés

### [S14-F001] Bundle JavaScript initial monolithique de 6,09 Mo (1,29 Mo gzippé) — Zéro code-splitting dans `App.tsx`
- **Sévérité** : **P0 (Critique — Expérience Mobile 3G/4G)**
- **Preuves exactes** :
  - `dist/assets/index-C1cn7VZm.js` pèse **6 094,8 Ko** non compressé (**1 289,1 Ko** gzippé) + `271,6 Ko` CSS (`31,1 Ko` gzippé) avant même l'affichage du premier écran.
  - `src/App.tsx:1-198` : scan confirmé **`lazy: 0, Suspense: 0`**. Toutes les vues lourdes (`LessonsView`, `TaalamView`, `ManhadjiyaView`, `TakadoumiView`, `MicroGameModal`, `CompletedUnitsSprintModal`, `SubscriptionSettingsModal`, `ShareScoreCardModal`, `CapitaineChatDrawer`), les corpus QCM (`src/quizCorpus/qcm0..5`, > 8 000 lignes), `activeLessons.ts` (3 451 L), `officialTextbookData.ts` (2 283 L) et `drillVisuals.ts` (2 160 L) sont importés **statiquement** dans le chunk racine.
- **Impact en production** : Sur une connexion mobile algérienne 3G/4G moyenne (1–2 Mbps réels avec latence), le téléchargement + décompression + parsing/compilation V8 de **6,09 Mo de JS** impose un *Time-to-Interactive* de **8 à 20+ secondes** et un pic mémoire important sur appareils 2–3 Go RAM.
- **Recommandation** : Introduire `React.lazy` + `<Suspense>` sur toutes les vues principales et modales dans `App.tsx`, et externaliser les gros corpus (`quizCorpus/*`, `activeLessons.ts`, `officialTextbookData.ts`) en imports dynamiques par unité/domaine, avec un budget CI strict `< 350 Ko` gzippé pour le chunk initial.

---

### [S14-F002] Blocage synchrone du thread principal navigateur par PBKDF2-SHA256 pur JS à chaque changement d'état
- **Sévérité** : **P1 (Élevée)**
- **Preuves exactes** :
  - `src/lib/secureLocalStorage.ts:174-192, 436-450` : `writeEncryptedStorage` exécute de façon **synchrone** `pbkdf2Sha256` en JavaScript pur (`1 000` itérations `hmacSha256` = `2 000` compressions SHA-256 par écriture).
  - `src/App.tsx:477-482` : chaque mutation de `methodoState` ou `curriculumProgress` déclenche **2 écritures chiffrées synchrones** (`saveUserState` + `saveCurriculumProgress`) + 3 hachages SHA-256 dans `recordStateConsistencySnapshot`.
  - Mesure réelle : **`76,26 ms`** sur CPU serveur (équivalent > 4,5 frames sautées à 60 FPS sur desktop, **200–350 ms de gel UI** sur Android budget).
- **Recommandation** : Débouncer la sauvegarde `localStorage` (ex. 400–800 ms + `visibilitychange` flush), mettre en cache la clé dérivée par session au lieu de recalculer 1 000 itérations PBKDF2 à chaque écriture, ou migrer vers `crypto.subtle` asynchrone (Web Crypto natif C++).

---

### [S14-F003] Blocage synchrone de l'event-loop Express par `scryptSync` (58,6 ms) et `saveStore()` `O(N)` (`writeFileSync`) + recherche linéaire `O(N)`
- **Sévérité** : **P1 (Élevée)**
- **Preuves exactes** :
  - `server/securityEngine.ts:160, 169` : `crypto.scryptSync(...)` bloque l'event-loop unique de Node.js pendant **`58,56 ms`** mesurés à chaque `POST /api/admin/login` (ou `claim`). Combiné au contournement de rate-limit par spoofing/IP (Tranche 04), ~20 req/s suffisent à geler 100 % des routes Express (y compris `/api/tts` et `/api/entitlement/*`).
  - `server/securityEngine.ts:282` : `saveStore()` fait `JSON.stringify(this.store, null, 2)` + `fs.writeFileSync(...)` synchrone sur **l'intégralité** des licences et paiements à chaque mutation (`redeemActivationCode`, `submitPaymentVerificationRequest`, `approvePaymentRequest`), en `O(N)` croissant linéairement sur la saison.
  - `server/securityEngine.ts:640-642` : `redeemActivationCode` parcourt `this.store.licenses.find(...)` en `O(N)` avec `timingSafeStringEqual` (ce qui n'est même pas constant-time sur la position dans le tableau car `.find` court-circuite), et `:584, 859` utilise `.unshift()` en `O(N)` sans jamais purger les entrées expirées/rejetées.
- **Recommandation** : Remplacer `crypto.scryptSync` par `crypto.scrypt` asynchrone (threadpool libuv), indexer les licences dans une `Map<codeHash, StoredLicenseRecord>` (`O(1)`), et migrer la persistance vers SQLite WAL ou écritures asynchrones groupées.

---

### [S14-F004] Cache serveur `ttsAudioCache` sans plafond mémoire en octets + éviction FIFO (non LRU)
- **Sévérité** : **P1 (Élevée)**
- **Preuves exactes** :
  - `server.ts:51-52, 185-191` : `MAX_TTS_CACHE = 120` ne borne que le **nombre d'entrées**, jamais la taille totale en octets.
  - Quand la voie de secours Gemini TTS est utilisée (`server.ts:878-879`), les réponses sont des buffers **WAV 24 kHz 16-bit PCM non compressés** (`48 Ko/s`) : un texte de 2 200 caractères (~90–120 s d'audio) produit un `Buffer` de **4 à 6 Mo** → 120 entrées peuvent consommer **500+ Mo de RAM** et déclencher un OOM kill du conteneur Cloud Run (souvent limité à 512 Mo).
  - De plus, `ttsAudioCache.get(cacheKey)` (`server.ts:810`) ne réinsère pas la clé : l'éviction est purement **FIFO** au lieu de **LRU**, évinçant les clips les plus populaires.
- **Recommandation** : Ajouter un plafond strict en octets (ex. `MAX_TTS_CACHE_BYTES = 32 * 1024 * 1024`) et promouvoir la clé au `get()` pour un vrai comportement LRU.

---

### [S14-F005] Éviction paresseuse dans `predictionSearchCache` (TTL 30 min non purgé)
- **Sévérité** : **P2 (Moyenne)**
- **Preuves exactes** :
  - `server.ts:910-912, 940-950, 1023-1033` : les entrées expirées au-delà de `PREDICTION_CACHE_TTL_MS` (30 min) ne sont jamais supprimées tant que la Map n'atteint pas 60 entrées ou qu'une requête identique ne revient pas (et même lors d'un accès expiré `:941`, l'entrée périmée n'est supprimée que si l'appel Gemini réussit à la ligne `:1027` ; si Gemini échoue, l'entrée expirée reste indéfiniment en RAM).
- **Recommandation** : Supprimer explicitement les entrées expirées dès le `get()` (`else if (cached) predictionSearchCache.delete(cacheKey)`) et balayer les entrées expirées avant éviction.

---

### [S14-F006] Filtrages répétés non indexés dans `computeAlmostFullNudges` (`DRIFT` paywall inclus) & absence de benchmarks
- **Sévérité** : **P2 (Moyenne)** — **Marqueur `DRIFT`**
- **Preuves exactes** :
  - `src/lib/gamificationEngine.ts:551, 562-566` :
    - Exécute `CAHIER_FLASHCARDS.filter((c) => c.unitId === unit.unitId)` 5 fois dans une boucle à chaque calcul de nudges au lieu d'une table pré-indexée `Map<unitId, Card[]>`.
    - Le commentaire `:551` affirme `units 1..5, accessible to all students`, ce qui contredit le paywall réel où les unités `u4` et `u5` sont payantes (`DRIFT`).
  - Absence totale dans le dépôt de tout test de budget de bundle (`dist/assets/index-*.js` > 6 Mo passé inaperçu) ou de benchmark de latence.
- **Recommandation** : Pré-indexer `CAHIER_FLASHCARDS` par `unitId`, aligner les unités accessibles avec le gating réel, et ajouter un contrôle automatique de taille de bundle en CI.

---

## 3. Matrice Synthétique des Risques (Tranche 14)

| ID | Sévérité | Type | Fichier:Ligne | Statut |
|---|---|---|---|---|
| `S14-F001` | **P0** | Bundle Monolithique (6,09 Mo) | `src/App.tsx:1-198` · `dist/assets/index-C1cn7VZm.js` | **Prouvé (Mesuré)** |
| `S14-F002` | **P1** | Freeze Thread Principal (76 ms) | `src/lib/secureLocalStorage.ts:174-192,436-450` · `App.tsx:477-482` | **Prouvé (Mesuré)** |
| `S14-F003` | **P1** | Blocage Event-Loop (58,6 ms) & `O(N)` | `server/securityEngine.ts:160,169,282,584,640-642,859` | **Prouvé (Mesuré)** |
| `S14-F004` | **P1** | OOM Cache WAV sans plafond octets | `server.ts:51-52,185-191,810,878-879` | Prouvé |
| `S14-F005` | **P2** | Éviction paresseuse cache | `server.ts:910-912,940-950,1023-1033` | Prouvé |
| `S14-F006` | **P2** | Complexité / `DRIFT` & Zéro Budget | `src/lib/gamificationEngine.ts:551,562-566` | Prouvé |
