# Tranche 13 — Intégrations Externes, Réseau, Résilience & Gestion des Pannes

- **Couche** : Couche 4 — Fiabilité, Performance & Architecture
- **Rôle** : SRE & Architecte Systèmes Distribués
- **Mode cible** : **MODE B** (Exécution autonome — zéro modification du code produit)

---

## 1. Propriété Exclusive (Périmètre)

### Fichiers exclusifs (8 fichiers)
- `src/smartTutorEngine.ts` (3 819L)
- `src/tutorKnowledge.ts` (3 441L)
- `src/bookTutorQA.ts`
- `src/tutorGoldSummaryFlow.ts`
- `src/data/lessonIndex.ts`
- `src/data/lessonIndexBuilder.ts`
- `src/data/smartBotData.ts`
- `src/data/kunzDatabase.ts`

### Symboles exclusifs dans fichiers partagés
- `server.ts` :
  - `getGeminiClient`, `parseRetryDelayMs`, `ensureWavBuffer`, `sanitizeTextForArabicTts`, `synthesizeArabicNeuralFallback` (`msedge-tts`) (`:1-183`)
  - Chaîne d'appels externes & fallbacks de `POST /api/tts` (`:794-898`)
  - Appel Gemini + Google Search Grounding de `POST /api/bac-predictions/search` (`:914-1063`)

## 2. Hors Périmètre (Exclusions Strictes)
- Rate-limiting & abus sur `/api/tts` et `/api/bac-predictions/search` → **Tranche 04**
- Bornes mémoire des caches `ttsAudioCache` / `predictionSearchCache` → **Tranche 14**
- Logging/observabilité globale & `catch {}` transversaux → **Tranche 19**

## 3. Tests à Auditer (Anti-Tautologie)
- `src/lib/deterministicChatbot.test.ts` (vérifier la couverture réelle des 3 819 lignes de `src/smartTutorEngine.ts` et des cas de panne réseau/timeout)

---

## 4. Hypothèses Techniques Ancrées (à Prouver ou Réfuter par le Code)

1. **Absence totale de timeouts (`AbortController` / deadline) sur tous les appels sortants Gemini et `fetch` client** (`server.ts:838-861, 975-990`, `src/lib/entitlementClient.ts`, `src/components/BacPredictionsPanel.tsx:149`, `src/smartTutorEngine.ts:380`) : si l'API Google Gemini ou le réseau mobile 3G bloque sans couper TCP, la requête Express et l'état UI (`isSearchingLive = true`) restent pendus indéfiniment (épuisement de sockets/connexions).
2. **Identifiants de modèles Gemini potentiellement invalides ou non pérennes en production** (`server.ts:865, 869, 976`) :
   - `POST /api/tts` utilise `'gemini-3.8-flash-lite-tts'` (`:865`) puis `'gemini-3.8-flash-tts'` (`:869`).
   - `POST /api/bac-predictions/search` utilise `'gemini-4-hydrogen'` (`:976`).
   - Vérifier la gestion d'erreur si ces modèles retournent `404 Not Found` / `400 Invalid Argument` : le code ne bascule sur aucun modèle de secours stable et retourne un `502` / `503` générique sans journaliser la cause racine !
3. **Crash d'extraction de sources Grounding sur URI malformée** (`server.ts:1004-1014`) : si Gemini renvoie un chunk dont `uri` commence par `http://` mais échoue au parsing `new URL(uri)` (`:1011`), l'exception remonte au `catch (err)` global (`:1042`) et fait échouer toute la réponse en `502` alors que le résumé `summary` était parfaitement valide !
4. **Fragilité du WebSocket `msedge-tts` (`synthesizeArabicNeuralFallback`)** (`server.ts:126-183, 820-829`) :
   - `msedge-tts` repose sur un protocole non officiel Microsoft Edge (susceptible de casser sans préavis ou d'être bloqué par IP datacenter Cloud Run).
   - L'erreur dans `POST /api/tts` (`:827`) est avalée dans un `catch {}` muet sans circuit-breaker : si Edge TTS est bloqué sur Cloud Run, **chaque** requête `/api/tts` subit toute la latence d'échec Edge avant de tomber sur Gemini !
   - Vérifier si `synthesizeArabicNeuralFallback` a un timeout sur le stream audio et nettoie bien les timers/listeners si le socket ne se ferme jamais.
5. **Cooldown Gemini global non thread-safe / trop brutal** (`server.ts:53, 833, 889-891`) : un seul `429` met `geminiTtsCooldownUntil` en pause globale pour tous les utilisateurs, tandis que `parseRetryDelayMs` doit être vérifié pour les cas où l'API renvoie une valeur extrême ou absente.
6. **Dégradation silencieuse de `smartTutorEngine.ts:380` en mode hors-ligne** (`src/smartTutorEngine.ts:380`) : inspecter cet unique `fetch(` dans le moteur tuteur local pour vérifier qu'il possède un timeout, gère les erreurs HTTP non-200 et bascule proprement sur le corpus déterministe hors-ligne.
7. **Absence de retry avec backoff exponentiel sur erreurs transitoires (`503`/`504`)** (`server.ts:838-893, 975-1062`, `src/lib/entitlementClient.ts`) : tracer le comportement client/serveur lors d'une coupure brève (1–2 s) pendant une validation d'abonnement ou un envoi de reçu de paiement.
8. **Fuite de réponse HTML ou JSON partiel côté `BacPredictionsPanel.tsx:149-189`** : `await response.json()` (`:159`) n'est pas protégé par `.catch()` ni accompagné d'un `AbortController` au démontage du composant (risque de mise à jour d'état après unmount ou d'erreur non distinguée si un proxy renvoie du HTML 502).

---

## 5. Protocole Forensique & Format de Sortie
- Lire intégralement `server.ts:1-184` et `src/smartTutorEngine.ts` autour de `:380` pour prouver chaque scénario de panne réseau/upstream.
- Produire les constats `T13-01`… au format standard (Section 6).
