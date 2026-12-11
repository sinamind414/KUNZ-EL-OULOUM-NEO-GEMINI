# Tranche 04 — Surfaces Publiques, Anti-Abus & Sécurité Web

- **Couche** : Couche 1 — Sécurité & Frontières de Confiance *(Exécuter en priorité)*
- **Rôle** : Chercheur en Sécurité Applicative (Red Team / AppSec Web)
- **Mode cible** : **MODE B** (Exécution autonome — zéro modification du code produit)

---

## 1. Propriété Exclusive (Périmètre)

### Fichiers exclusifs
- `src/utils/chatMarkdown.ts` (75L)
- `src/components/BacPredictionsPanel.tsx` (612L)
- `src/components/AITutorView.tsx`
- `src/components/CapitaineChatDrawer.tsx`
- `src/components/CapitaineKunz.tsx`
- `src/components/CaptainCoach.tsx`
- `src/components/BoutonMorchid.tsx`
- `src/components/RelaisCapitaine.tsx`

### Symboles exclusifs dans fichiers partagés
- `server/securityEngine.ts` :
  - `SlidingWindowRateLimiter` (`:174-215`), `timingSafeStringEqual` (`:148-156`)
- `server.ts` :
  - `trust proxy` (`:195`), `getClientIp` (`:206-212`), `verifyMutatingOrigin` (`:225-245`)
  - Middleware en-têtes de sécurité (`:261-270`)
  - Instanciation & couverture des rate limiters (`:200-204` et chaque route)
  - Static serving & catch-all SPA (`:1065-1086`)

## 2. Hors Périmètre (Exclusions Strictes)
- Logique interne d'auth/tokens → **Tranche 01**
- Autorisation chapitres & paywall → **Tranche 02**
- Validation des schémas JSON détaillés → **Tranche 09**
- Résilience/timeouts des appels Gemini & Edge TTS → **Tranche 13**

## 3. Tests à Auditer (Anti-Tautologie)
- `server/securityEngine.test.ts` (`:211-222` : teste `SlidingWindowRateLimiter` en unitaire mais ne teste jamais `getClientIp`, `verifyMutatingOrigin`, ni l'application HTTP réelle des limiteurs dans `server.ts`)
- `src/utils/chatMarkdown.test.ts` (vérifier les cas de liens malveillants, injections markdown, chaînes géantes / ReDoS)

---

## 4. Hypothèses Techniques Ancrées (à Prouver ou Réfuter par le Code)

1. **Contournement complet de tous les rate limiters par spoofing `X-Forwarded-For`** (`server.ts:195, 206-212`) : alors qu'Express est configuré avec `app.set('trust proxy', 1)`, `getClientIp()` lit manuellement `req.headers['x-forwarded-for'].split(',')[0].trim()`. Un attaquant ajoutant un header `X-Forwarded-For` différent à chaque requête contourne **intégralement** `authRateLimiter`, `paymentSubmitLimiter`, `aiApiLimiter`, `sessionRateLimiter` et `entitlementValidateLimiter` (permettant brute-force admin/codes, spam paiements, et épuisement de quota Gemini/TTS).
2. **Contournement de la protection CSRF `verifyMutatingOrigin`** (`server.ts:225-245`) :
   - La condition `if (typeof origin === 'string' && origin.length > 0 && host.length > 0)` laisse passer toute requête mutante sans header `Origin` (ex. clients non-navigateur, requêtes `Referer`-only, certains contextes sandboxés `Origin: null` ? Vérifier `new URL('null')` qui rejette bien en 403, mais l'absence de header passe).
   - `host` privilégie `req.headers['x-forwarded-host']` avant `req.headers.host` (`:231`) : si le proxy ne normalise pas `X-Forwarded-Host`, un attaquant peut aligner `X-Forwarded-Host` sur son propre `Origin`.
   - Aucun contrôle du header custom `X-Requested-With: KunzApp` côté serveur bien que le client l'envoie (`entitlementClient.ts:137`).
3. **Endpoints sensibles dépourvus de tout rate-limiting** (`server.ts:386, 554, 655, 696`) :
   - `POST /api/payments/status` (`:655`) : aucun rate-limit malgré la recherche sur `requestId` + `claimSecret`.
   - `GET /api/entitlement/status` (`:386`), `GET /api/premium/chapters/:chapterId` (`:554`), `GET /api/admin/bootstrap-status` (`:696`) : aucun rate-limit.
4. **Déni de service mémoire sur `SlidingWindowRateLimiter`** (`server/securityEngine.ts:175, 201-207`) : le nettoyage de `this.hits` ne se déclenche qu'au-delà de `4000` clés et supprime uniquement les entrées entièrement expirées (`timestamps.every(t => t <= cutoff)`). Combiné au spoofing `X-Forwarded-For` (`server.ts:209`), un attaquant envoyant 100 000 IPs uniques dans la fenêtre de 15 minutes (`authRateLimiter` / `paymentSubmitLimiter`) fait grossir `Map` sans borne dure (OOM).
5. **Absence de `Content-Security-Policy` (CSP) et de `Strict-Transport-Security` (HSTS)** (`server.ts:261-270`) : aucune directive CSP (`script-src`, `object-src`, `base-uri`, `frame-ancestors`), ni HSTS en production (`IS_PROD`).
6. **Conflit bloquant `Permissions-Policy: microphone=()`** (`server.ts:264`) : l'en-tête interdit explicitement le micro pour toute l'origine alors que l'application intègre un dictaphone (`Dictaphone.tsx` / `microphone.ts`).
7. **Validation des URLs de sources externes rendues dans `BacPredictionsPanel`** (`server.ts:1007-1013`, `src/components/BacPredictionsPanel.tsx:399-410`) : vérifier si `server.ts:1007` filtre suffisamment les schémas (`/^https?:\/\//i` OK, mais vérifier côté client si `liveResult.sources` peut provenir d'une source non filtrée et vérifier l'absence de `javascript:`/`data:` dans tous les `<a href>` des composants de la tranche).
8. **Injection de prompt (Prompt Injection) dans `/api/bac-predictions/search`** (`server.ts:923-973`) : `safeQuery`, `safeDomain`, `safeExercise` sont interpolés directement dans le prompt utilisateur envoyé à Gemini avec l'outil `googleSearch` activé (`:988`). Évaluer l'abus potentiel (utilisation du proxy Gemini gratuit comme moteur de recherche/LLM généraliste pour des requêtes hors SVT).
9. **Abus de `/api/tts` anonyme** (`server.ts:794-898`) : aucune authentification ni session étudiante requise ; combiné au spoofing IP, `/api/tts` sert d'oracle TTS public gratuit (Edge TTS + fallback Gemini TTS payant).
10. **Risque de ReDoS ou rendu cassé dans `chatMarkdown.ts` et `LiveSummaryMarkdown`** (`src/utils/chatMarkdown.ts:13-17`, `src/components/BacPredictionsPanel.tsx:60-116`) : analyser les regex (`HR_PATTERN`, `STANDALONE_BOLD_PATTERN`, `renderInlineBold`) sur des entrées longues/malformées.

---

## 5. Protocole Forensique & Format de Sortie
- Auditer de manière strictement défensive (expliquer la mécanique de chaque vulnérabilité, preuve `fichier:ligne`, impact, remédiation minimale — **aucun script d'exploit armé**).
- Produire les constats `T04-01`… au format standard (Section 6).
