# Tranche 14 — Performance, Complexité Algorithmique, Mémoire & Charge

- **Couche** : Couche 4 — Fiabilité, Performance & Architecture
- **Rôle** : Principal Performance Engineer & SRE
- **Mode cible** : **MODE B** (Exécution autonome — zéro modification du code produit)

---

## 1. Propriété Exclusive (Périmètre)

### Fichiers exclusifs (16 fichiers)
- `src/data/activeLessons.ts` (3 451L), `src/data/mindMapData.ts` (2 176L), `src/data/lessonGoldSummaries.ts`
- `src/quizCorpus/index.ts`, `src/quizCorpus/qcm0-d1a.ts` (2 925L), `src/quizCorpus/qcm1-d2a.ts`, `src/quizCorpus/qcm2-d3.ts` (2 015L), `src/quizCorpus/qcm3-d1b.ts`, `src/quizCorpus/qcm4-d2b.ts`, `src/quizCorpus/qcm5-d1c.ts`
- `src/components/CahierQcmArena.tsx`, `src/components/CahierFlashcardsArena.tsx`, `src/components/MethodologyLabPanel.tsx`, `src/components/MethodoPerformanceDashboard.tsx`, `src/components/MethodoGapAnalysisPanel.tsx`, `src/components/MethodoMasteryVaultPanel.tsx`

### Symboles exclusifs dans fichiers partagés
- `server.ts` : bornes mémoire et éviction de `ttsAudioCache` (`:51-52, 185-191`) et `predictionSearchCache` (`:910-912, 1023-1033`)
- `server/securityEngine.ts` : blocage de l'event-loop Node.js (`crypto.scryptSync` `:160, 169`, `fs.writeFileSync` + `JSON.stringify` `:282`, recherches linéaires `O(N)` sur `licenses`/`paymentRequests`)

## 2. Hors Périmètre (Exclusions Strictes)
- DoS mémoire du `SlidingWindowRateLimiter` → **Tranche 04**
- Fuites `AudioContext` / `ArrayBuffer` client → **Tranche 12**
- Bundling Vite / build config → **Tranche 17**

## 3. Tests à Auditer (Anti-Tautologie)
- Vérifier l'absence de tout benchmark de charge, budget de taille de bundle, ou test de latence event-loop / thread principal mobile.

---

## 4. Hypothèses Techniques Ancrées (à Prouver ou Réfuter par le Code)

1. **Blocage synchrone du thread principal navigateur par PBKDF2-SHA256 pur JS** (`src/lib/secureLocalStorage.ts:12, 174-192, 436-487` couplé à `src/App.tsx:477-482`) : chaque mise à jour de `methodoState` ou `curriculumProgress` (y compris cliquer sur une carte ou un toggle de thème !) déclenche 2 appels synchrones `writeEncryptedStorage` exécutant chacun `1 000` itérations `hmacSha256` en JS pur (`2 000` × 2 SHA-256 = `4 000` compressions SHA-256) + 3 hashes `SHA-256` dans `recordStateConsistencySnapshot` — causant des janks/freezes visibles sur smartphones Android d'entrée de gamme.
2. **Blocage synchrone de l'event-loop Express par `scryptSync` et `writeFileSync`** (`server/securityEngine.ts:160, 169, 282`) :
   - `verifyPasswordScrypt` (`:169`) appelle `crypto.scryptSync` (~30–80 ms CPU bloquant) sur chaque tentative `/api/admin/login` (combiné au contournement de rate-limit T04, un attaquant sature 100 % du CPU Node.js).
   - `saveStore()` (`:282`) sérialise tout `this.store` en JSON indenté (`null, 2`) et écrit de manière synchrone à chaque `redeemActivationCode`, `submitPaymentVerificationRequest`, `approvePaymentRequest` : complexité `O(N)` croissante avec le nombre total de licences/paiements de la saison !
3. **Recherche linéaire `O(N)` avec `timingSafeStringEqual` dans `redeemActivationCode`** (`server/securityEngine.ts:640-642`) : `this.store.licenses.find(...)` parcourt tout le tableau de licences séquentiellement au lieu d'un index `Map<codeHash, StoredLicenseRecord>` (sans même être constant-time sur la longueur de la liste puisque `.find` s'arrête au premier match !).
4. **Absence de plafond en octets sur `ttsAudioCache`** (`server.ts:51-52, 185-191`) : plafonné à `120` entrées mais sans limite sur la taille de chaque `Buffer` (WAV 24 kHz non compressé depuis Gemini peut atteindre plusieurs Mo par entrée → potentiellement 100–300 Mo de RAM non maîtrisée), et éviction FIFO au lieu de LRU.
5. **Éviction paresseuse des entrées expirées dans `predictionSearchCache`** (`server.ts:910-912, 940-950, 1023-1033`) : les entrées expirées après 30 min restent en RAM tant que la Map n'atteint pas 60 entrées ou qu'elles ne sont pas ré-accédées.
6. **Poids du bundle JS initial (code-splitting absent dans `App.tsx`)** (`src/App.tsx:5-198`, `src/data/activeLessons.ts` 3 451L, `src/data/mindMapData.ts` 2 176L, `src/quizCorpus/*.ts` ~10 000L, `src/smartTutorEngine.ts` 3 819L) : `App.tsx` importe **statiquement** toutes les vues (`LessonsView`, `TaalamView`, `ManhadjiyaView`, `TakadoumiView`, `MicroGameModal`, `CompletedUnitsSprintModal`, `SubscriptionSettingsModal`, `CapitaineChatDrawer`, `ShareScoreCardModal`) sans aucun `React.lazy` / `Suspense` ! Mesurer la taille réelle du bundle JS initial (impact critique pour les élèves algériens en 3G/4G limitée).
7. **Re-calculs coûteux non mémoïsés dans les arènes QCM, Flashcards et Dashboards** (`src/components/CahierQcmArena.tsx`, `CahierFlashcardsArena.tsx`, `MethodologyLabPanel.tsx`, `MethodoPerformanceDashboard.tsx`, `MethodoGapAnalysisPanel.tsx`) : vérifier les `.filter()`/`.sort()`/`.map()` sur les gros corpus QCM/flashcards exécutés à chaque re-rendu ou frappe clavier.
8. **Croissance mémoire de `this.store.licenses` et `this.store.paymentRequests`** (`server/securityEngine.ts:584, 859`) : aucune purge/archivage des demandes rejetées ou expirées ; `unshift()` est en `O(N)` à chaque insertion.
9. **Complexité de `computeAlmostFullNudges` et filtrage corpus** (`src/lib/gamificationEngine.ts:544-580`, `src/quizCorpus/index.ts`) : boucles imbriquées sur `CAHIER_FLASHCARDS` et concaténation des 6 fichiers `qcm*.ts` à l'import.

---

## 5. Protocole Forensique & Format de Sortie
- Mesurer les tailles réelles des chunks (lecture `dist/` si présent ou analyse statique des imports) et complexités asymptotiques `O(...)`.
- Produire les constats `T14-01`… au format standard (Section 6).
