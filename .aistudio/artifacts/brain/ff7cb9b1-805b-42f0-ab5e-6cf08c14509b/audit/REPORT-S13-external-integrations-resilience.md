# RAPPORT D'AUDIT FORENSIQUE — TRANCHE 13
## Intégrations Externes, Réseau, Résilience & Gestion des Pannes (`kenz-al-ouloum`)

- **Couche** : Couche 4 — Fiabilité, Performance & Architecture
- **Mode** : MODE B (Audit forensique lecture seule — zéro modification du code source)
- **Date d'exécution** : 2026-11-28
- **Verdict global Tranche 13** : **NO-GO (3 × P1, 3 × P2, 2 × DRIFT)**

---

## 1. Périmètre Audité & Fichiers Lus

| Fichier | Lignes auditées | Rôle intégration / réseau |
|---|---|---|
| `server.ts` | 1–195, 790–1066 | Client `@google/genai`, `msedge-tts` WebSocket, `POST /api/tts`, `POST /api/bac-predictions/search` |
| `src/components/BacPredictionsPanel.tsx` | 1–612 | Appel `fetch('/api/bac-predictions/search')`, parsing JSON, états d'erreur |
| `src/smartTutorEngine.ts` | 350–430 + scan `fetch(` | Moteur tuteur local déterministe et délégation aux bases JSON |
| `src/data/lessonIndexRuntime.ts` & `tutorKnowledgeRuntime.ts` | Audit complet | `fetch('/tutor/lesson-index.json')` & `fetch('/tutor/knowledge.json')` |
| `src/lib/deterministicChatbot.test.ts` | 1–75 | Couverture de tests (5 tests passés, 0 test de panne réseau) |

---

## 2. Résultats de Tests & Vérifications Exécutées

- **Exécution `npx --yes tsx --test src/lib/deterministicChatbot.test.ts`** :
  - `5 pass / 0 fail` (`duration_ms 222.51`).
  - **Constat QA** : Les tests pré-injectent `LESSON_INDEX` et `TUTOR_KNOWLEDGE` en mémoire (`deterministicChatbot.test.ts:18-20`) et ne testent **jamais** les chemins réseau réels (`lessonIndexRuntime.ts`, `tutorKnowledgeRuntime.ts`), ni `POST /api/tts`, ni `POST /api/bac-predictions/search`, ni les timeouts ou pannes partielles upstream.
- **Vérification de l'hypothèse `smartTutorEngine.ts:380`** (*réfutée partiellement / précisée*) : `grep` prouve que `smartTutorEngine.ts` ne contient **aucun appel `fetch(` exécutable** — la ligne `:380` est un commentaire expliquant la délégation vers `src/data/lessonIndexRuntime.ts`. En revanche, ce commentaire (`smartTutorEngine.ts:383`) cite le verrou inexistant `src/build/tutorLeconsJson.lock.test.ts` (**`DRIFT`**).

---

## 3. Constats Forensiques Détaillés

### [S13-F001] Absence totale de timeouts (`AbortController` / deadline) sur tous les appels Gemini et les `fetch` clients
- **Sévérité** : **P1 (Élevée)**
- **Preuves exactes** :
  - `server.ts:838-861` (`POST /api/tts` → `ai.models.generateContent`) : aucun `AbortSignal` ni timeout dans `httpOptions` (`server.ts:33-41`).
  - `server.ts:975-990` (`POST /api/bac-predictions/search` → `ai.models.generateContent` avec `googleSearch` tool) : aucun timeout ; si l'API upstream ou l'outil Google Search bloque, la connexion HTTP Express reste pendue jusqu'au timeout infrastructure (60–300 s).
  - `src/components/BacPredictionsPanel.tsx:149-188` : `fetch('/api/bac-predictions/search', ...)` sans `AbortController` ni annulation au démontage du composant. Sur réseau mobile 3G instable, le bouton reste bloqué sur `isSearchingLive = true` (`جاري البحث والتلخيص...`) indéfiniment.
  - `src/lib/entitlementClient.ts` (14 appels `fetch`) et `src/data/lessonIndexRuntime.ts` / `tutorKnowledgeRuntime.ts` : aucun `AbortSignal.timeout(...)` sur les requêtes réseau.
- **Impact en production** : Épuisement progressif des sockets serveur sous dégradation upstream Gemini, et interfaces figées sur réseaux mobiles algériens (3G/4G à pertes de paquets).
- **Recommandation** : Configurer `httpOptions: { timeout: 15000 }` (ou `AbortSignal.timeout`) sur `GoogleGenAI` côté serveur, et généraliser `AbortController` avec timeout (10–20 s) et cleanup sur `useEffect` unmount dans `BacPredictionsPanel.tsx` et `entitlementClient.ts`.

---

### [S13-F002] Identifiants de modèles Gemini non standards/fragiles sans repli ni journalisation d'erreur
- **Sévérité** : **P1 (Élevée)**
- **Preuves exactes** :
  - `server.ts:865` : `synthesizeWithModel('gemini-3.8-flash-lite-tts')` ; repli (`:869`) sur `'gemini-3.8-flash-tts'` **uniquement** si `primaryStatus === 429` (`:868`), pas sur `404` / `400` / `503`.
  - `server.ts:976` : `model: 'gemini-4-hydrogen'` (hardcodé dans `POST /api/bac-predictions/search`, non configurable via variable d'environnement).
  - `server.ts:885-892` et `:1042-1062` : en cas d'erreur `404 Model not found` ou `400`, l'erreur est avalée sans aucun `console.error` ni log structuré, retournant une réponse générique `503`/`502` opaque qui rend le diagnostic en production impossible.
- **Impact en production** : Une dépréciation ou indisponibilité de l'alias de modèle coupe silencieusement la recherche BAC en direct et le secours TTS sans alerte exploitable côté ops.
- **Recommandation** : Externaliser les modèles dans des variables d'environnement avec valeurs par défaut stables, étendre le fallback sur `404`/`500`/`503`, et journaliser au minimum `{ route, model, status, code }` (sans données sensibles) dans les blocs `catch`.

---

### [S13-F003] `msedge-tts` WebSocket non officiel en voie primaire sans circuit-breaker + blocage de 35 s par requête sous panne
- **Sévérité** : **P1 (Élevée)**
- **Preuves exactes** :
  - `server.ts:124-183` (`synthesizeArabicNeuralFallback`) : appelle le protocole non officiel Microsoft Edge (`msedge-tts`, voix `ar-DZ-IsmaelNeural`) avec un timeout de **35 000 ms** (`:143`).
  - `server.ts:820-829` : appelé en **voie primaire** sur chaque cache-miss `POST /api/tts`, avec un `catch {}` totalement silencieux (`:827`) et **aucun circuit-breaker** (aucun cooldown en cas d'échecs consécutifs).
  - *Note positive vérifiée* : contrairement à l'hypothèse de fuite de timer, `done()` appelle bien `clearTimeout(timer)` (`:131`) et `finally` appelle `tts.close()` (`:178`).
- **Impact en production** : Microsoft bloque régulièrement les plages d'IP datacenter (Cloud Run / GCP) sur Edge TTS. Sans circuit-breaker, **chaque** requête `/api/tts` subit jusqu'à **35 secondes de latence** avant de basculer sur Gemini, saturant les requêtes concurrentes et déclenchant des timeouts proxy.
- **Recommandation** : Ajouter un circuit-breaker (ex. ouverture 5–10 min après 3 échecs consécutifs de `msedge-tts`) et réduire le timeout WebSocket à 8–10 s maximum.

---

### [S13-F004] Crash total de `POST /api/bac-predictions/search` sur URI de source Grounding malformée
- **Sévérité** : **P2 (Moyenne)**
- **Preuves exactes** :
  - `server.ts:1004-1014` :
    ```ts
    if (uri && /^https?:\/\//i.test(uri) && !seenUris.has(uri)) {
      seenUris.add(uri);
      sources.push({
        uri,
        title: title || new URL(uri).hostname,
      });
    }
    ```
  - Si un chunk grounding renvoie un `uri` qui commence par `http://` mais est invalide (ex. `http://[bad` ou espaces non encodés) avec un `title` vide, `new URL(uri)` (`:1011`) lève une `TypeError` non attrapée localement qui remonte au `catch` global (`:1042`) et détruit la réponse complète en `HTTP 502` alors que `summary` était parfaitement généré.
- **Recommandation** : Envelopper `new URL(uri)` dans un `try/catch` par chunk et ignorer uniquement le chunk invalide.

---

### [S13-F005] `BacPredictionsPanel.tsx` : `response.json()` non protégé + race condition sur recherches concurrentes
- **Sévérité** : **P2 (Moyenne)**
- **Preuves exactes** :
  - `src/components/BacPredictionsPanel.tsx:149-188` : `const payload = await response.json()` (`:159`) n'a pas de garde de type/parsing avant de tester `!response.ok` ; une réponse HTML `502` d'un reverse-proxy tombe dans le `catch` générique réseau sans distinguer une erreur serveur d'une coupure client.
  - Si l'élève lance une recherche A puis clique rapidement sur une autre carte (« ملخص معمّق », `:588`), bien que le bouton soit `disabled={isSearchingLive}`, aucun `AbortController` n'annule la requête au changement de vue/démontage.
- **Recommandation** : Protéger `response.json().catch(() => ({}))` et gérer un `AbortController` via `useRef` + cleanup `useEffect`.

---

### [S13-F006] Cooldown Gemini global partagé (`geminiTtsCooldownUntil`) + absence de retry sur erreurs transitoires (`503`/`504`)
- **Sévérité** : **P2 (Moyenne)** — **Marqueur `DRIFT`** (`smartTutorEngine.ts:383` verrou de test inexistant + `server.ts:819` « 706 clips »)
- **Preuves exactes** :
  - `server.ts:55, 78-87, 833, 889-891` : un unique `429` sur Gemini TTS bloque la voie de secours Gemini pour **tous** les utilisateurs pendant `parseRetryDelayMs(message)` — par défaut **15 minutes** (`:86`, jusqu'à **60 minutes** `:83`) dès que le message d'erreur ne matche pas exactement `retryDelay: (\d+)s`.
  - Aucun retry avec backoff exponentiel + jitter sur erreurs transitoires `503`/`504` ou coupures brèves côté `entitlementClient.ts` (soumission de reçu de paiement, validation de licence).
- **Recommandation** : Plafonner le cooldown par défaut à 60–120 s (avec backoff progressif) et ajouter 1–2 retries idempotents sur les requêtes `GET` / vérifications de session.

---

## 4. Matrice Synthétique des Risques (Tranche 13)

| ID | Sévérité | Type | Fichier:Ligne | Statut |
|---|---|---|---|---|
| `S13-F001` | **P1** | Résilience / Timeouts | `server.ts:33-41,838-861,975-990` · `BacPredictionsPanel.tsx:149` · `entitlementClient.ts` | Prouvé |
| `S13-F002` | **P1** | Modèles Gemini / Observabilité | `server.ts:865-873,885-892,976,1042-1062` | Prouvé |
| `S13-F003` | **P1** | Circuit-Breaker `msedge-tts` | `server.ts:124-183,820-829` | Prouvé |
| `S13-F004` | **P2** | Crash Parsing Grounding | `server.ts:1004-1014` | Prouvé |
| `S13-F005` | **P2** | Résilience UI / Unmount | `src/components/BacPredictionsPanel.tsx:149-188` | Prouvé |
| `S13-F006` | **P2** | Cooldown Brutal & `DRIFT` | `server.ts:55,78-87,819,889-891` · `smartTutorEngine.ts:383` | Prouvé |
