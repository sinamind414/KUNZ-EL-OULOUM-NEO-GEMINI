# RAPPORT D'AUDIT FORENSIQUE — TRANCHE 04 (MODE B)
## Surfaces Publiques, Anti-Abus & Sécurité Web

- **Date d'audit** : 2026-11-28
- **Couche** : Couche 1 — Sécurité & Frontières de Confiance (Prioritaire)
- **Méthodologie** : Protocole forensique en 7 étapes, Zéro Confiance Documentation, Traçage Bout-en-Bout HTTP → Sinks
- **Verdict Global Tranche 04** : **BLOQUANT PRODUCTION**

---

## 1. Périmètre & Fichiers Lus (Code Exécutable Exclusivement)

| Fichier | Lignes lues | Responsabilité auditée dans S04 |
|---|---|---|
| `server.ts` | 1–1097 (complet) | `trust proxy`, `getClientIp`, `verifyMutatingOrigin`, en-têtes de sécurité HTTP, 5 `SlidingWindowRateLimiter`, toutes les 18 routes `/api/*`, `/api/tts`, `/api/bac-predictions/search`, service statique `dist`/`public/audio` |
| `server/securityEngine.ts` | 173–215 | `SlidingWindowRateLimiter` (bornage mémoire, purge, fenêtre glissante) |
| `src/utils/chatMarkdown.ts` | 1–75 (complet) | Parseur Markdown du chat (vérification XSS / sinks HTML) |
| `index.html` | 1–25 | Meta tags, CSP, chargement ressources |
| Sinks DOM globaux (`grep` complet sur `src/`) | Tous les fichiers `src/**` | Vérification absence de `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `document.write`, `eval`, `new Function`, `window.open` |
| `src/utils/chatMarkdown.test.ts` & `server/securityEngine.test.ts` | Complets | Couverture réelle anti-abus & rendu sécurisé |

---

## 2. Inventaire des Surfaces Publiques & Protections Réelles (`server.ts`)

| Route HTTP | Auth | `verifyMutatingOrigin` | Rate-Limiter | Exposition réelle |
|---|---|---|---|---|
| `GET /api/health` (`:272`) | Public | Non | Aucun | Faible (`{ ok: true }`) |
| `POST /api/session/init` (`:279`) | Public | Oui (contournable) | `sessionRateLimiter` (120/5m — contournable via XFF) | Émission de sessions illimitées |
| `POST /api/session/verify` (`:314`) | Bearer session | Oui (contournable) | `sessionRateLimiter` (contournable) | Oracle de validité session |
| `POST /api/session/revoke` (`:352`) | Bearer session | Oui (contournable) | `sessionRateLimiter` (contournable) | Saturation FIFO `revokedSessionIds` (`S01-F003`) |
| `GET /api/entitlement/status` (`:386`) | Bearer entitlement | Non | **AUCUN** | Vérification/brute-force illimité |
| `POST /api/entitlement/validate` (`:417`) | Bearer entitlement | Oui (contournable) | `entitlementValidateLimiter` (90/5m — contournable) | Validation entitlement |
| `POST /api/entitlement/redeem` (`:512`) | Public | Oui (contournable) | `authRateLimiter` (8/15m — contournable via XFF) | Brute-force codes `KUNZ-...` |
| `GET /api/premium/chapters/:chapterId` (`:554`) | Bearer entitlement | Non | **AUCUN** | Énumération chapitres / vérif illimitée |
| `POST /api/payments/submit` (`:586`) | Public | Oui (contournable) | `paymentSubmitLimiter` (6/15m — contournable) | Flood `paymentRequests[]` + éviction UI admin (`S03-F004`) |
| `POST /api/payments/status` (`:655`) | `requestId` + `claimSecret` | Oui (contournable) | **AUCUN** | Brute-force / énumération `REQ-YYYY-XXXXXX` (24 bits!) |
| `GET /api/admin/bootstrap-status` (`:696`) | Public | Non | **AUCUN** | Divulgue `claim_required` publiquement |
| `POST /api/admin/claim` (`:700`) | Public | Oui (contournable) | `authRateLimiter` (contournable) | Prise de contrôle admin (`S01-F004`) |
| `POST /api/admin/login` (`:716`) | Public | Oui (contournable) | `authRateLimiter` (contournable) | Brute-force + DoS CPU `scryptSync` |
| `POST /api/tts` (`:794`) | Public | Oui (contournable) | `aiApiLimiter` (40/10m — contournable) | Abus quota MsEdgeTTS + Gemini TTS |
| `POST /api/bac-predictions/search` (`:914`) | Public | Oui (contournable) | `aiApiLimiter` (40/10m — contournable) | Abus quota Gemini + Google Search Grounding + Prompt Injection |

---

## 3. Constats Forensiques

### `S04-F001` — Spoofing d'en-tête `X-Forwarded-For` dans `getClientIp()` qui neutralise 100 % des 5 rate-limiters du serveur
- **Sévérité** : **CRITIQUE (P0)**
- **Catégorie** : Anti-Abus / Sécurité Web (Header Spoofing)
- **Preuve** :
  - `server.ts:195` configure correctement `app.set('trust proxy', 1);`.
  - Mais `server.ts:206-212` contourne `req.ip` d'Express en lisant manuellement le **premier** élément de `X-Forwarded-For` :
    ```ts
    const getClientIp = (req: express.Request): string => {
      const fwd = req.headers['x-forwarded-for'];
      if (typeof fwd === 'string' && fwd.trim()) {
        return fwd.split(',')[0].trim().slice(0, 64);
      }
      return (req.ip || req.socket.remoteAddress || 'unknown').slice(0, 64);
    };
    ```
- **Mécanisme** : Un reverse proxy (Cloud Run / Nginx / Load Balancer) **ajoute** l'IP cliente réelle à la **fin** de `X-Forwarded-For`. En envoyant un en-tête `X-Forwarded-For: <valeur_aléatoire>` distinct à chaque requête, le premier segment (`fwd.split(',')[0]`) est 100 % contrôlé par le client !
- **Impact réel** : Contournement trivial et complet de TOUS les rate-limiters :
  - `authRateLimiter` sur `/api/admin/login` (brute-force + DoS CPU via `scryptSync`) et `/api/entitlement/redeem`
  - `paymentSubmitLimiter` sur `/api/payments/submit` (flood du fichier `licenses.json` et éviction des vrais reçus hors de la fenêtre 60 items)
  - `aiApiLimiter` sur `/api/tts` et `/api/bac-predictions/search` (épuisement illimité du quota facturé `GEMINI_API_KEY`)
  - `sessionRateLimiter` sur `/api/session/*` (saturation FIFO de `revokedSessionIds`, `S01-F003`).
- **Remédiation minimale** : Supprimer la lecture manuelle de `req.headers['x-forwarded-for']` et utiliser directement `req.ip` (qui respecte `app.set('trust proxy', 1)` en lisant le bon saut proxy depuis la droite).
- **Test de régression** : Tester que deux requêtes depuis la même socket avec des en-têtes `X-Forwarded-For` forgés différents partagent exactement la même clé de rate-limit et déclenchent `429`.

---

### `S04-F002` — DoS mémoire (OOM) non borné dans `SlidingWindowRateLimiter` sous trafic à clés IP variées
- **Sévérité** : **HAUTE (P1)**
- **Catégorie** : Anti-Abus / Disponibilité (DoS Applicatif)
- **Preuve** :
  - `server/securityEngine.ts:201-207` :
    ```ts
    if (this.hits.size > 4000) {
      for (const [k, timestamps] of this.hits.entries()) {
        if (timestamps.every((t) => t <= cutoff)) {
          this.hits.delete(k);
        }
      }
    }
    ```
- **Mécanisme** : La purge ne supprime que les clés **expirées** (`t <= cutoff`). Si plus de 4 000 clés distinctes arrivent dans une même fenêtre de 15 minutes (trivial via `S04-F001`, ou via un botnet IPv6 /64), aucune entrée n'est supprimée : la `Map` croît sans limite **et** chaque nouvelle requête déclenche un scan linéaire $O(N)$ sur toute la `Map` (`> 4000` entrées), provoquant à la fois une dégradation CPU quadratique $O(N^2)$ et un OOM crash du processus Node.js.
- **Impact réel** : Indisponibilité totale du serveur Express en quelques secondes.
- **Remédiation minimale** : Imposer un plafond absolu (ex. `MAX_KEYS = 20_000`) avec éviction LRU/FIFO des clés les plus anciennes et un intervalle de purge périodique (au lieu de scanner toute la `Map` sur chaque requête dès `size > 4000`).
- **Test de régression** : Injecter 10 000 clés actives dans la même fenêtre et vérifier que `hits.size <= MAX_KEYS` et que le temps de `check()` reste en $O(1)$ amorti.

---

### `S04-F003` — `verifyMutatingOrigin` autorise les requêtes sans en-tête `Origin` et fait confiance à `X-Forwarded-Host` falsifiable
- **Sévérité** : **HAUTE (P1)**
- **Catégorie** : Sécurité Web (CSRF / Origin Bypass)
- **Preuve** :
  - `server.ts:225-245` :
    ```ts
    const origin = req.headers.origin;
    const host = (req.headers['x-forwarded-host'] || req.headers.host || '').toString();
    if (typeof origin === 'string' && origin.length > 0 && host.length > 0) {
      ...
    }
    next();
    ```
- **Mécanisme** :
  1. Si `Origin` est absent (ou `Origin: null` envoyé depuis une iframe sandboxée ou une redirection, ou requête non-navigateur), la condition `if` est simplement ignorée et la requête passe (fail-open).
  2. `req.headers['x-forwarded-host']` est pris avant `req.headers.host` sans validation contre une liste blanche d'hôtes (`APP_URL`). Un appelant peut fournir `Origin: https://evil.example` et `X-Forwarded-Host: evil.example` pour satisfaire `originHost === host`.
  3. Le middleware ne vérifie pas l'en-tête custom `X-Requested-With: KunzApp` pourtant envoyé systématiquement par le client (`entitlementClient.ts:137`), ni le `Content-Type: application/json`.
- **Impact réel** : Protection anti-CSRF / anti-cross-origin inefficace contre des origines falsifiées ou des requêtes sans `Origin`.
- **Remédiation minimale** :
  1. Valider `Origin` contre une allowlist dérivée de `APP_URL` / `req.hostname` (ne jamais comparer `Origin` directement à un `X-Forwarded-Host` non fiable).
  2. Rejeter explicitement `Origin: null` et exiger soit un `Origin` autorisé, soit (pour les routes mutantes) `X-Requested-With: KunzApp` + `Content-Type: application/json`.
- **Test de régression** : Vérifier que `POST /api/payments/submit` avec `Origin: https://evil.test` + `X-Forwarded-Host: evil.test` renvoie `403`, et qu'une requête avec `Origin: null` renvoie `403`.

---

### `S04-F004` — En-têtes de sécurité incomplets et contradictoires : `Permissions-Policy: microphone=()` casse la fonctionnalité Dictaphone + absence de CSP et HSTS
- **Sévérité** : **MOYENNE (P2)**
- **Catégorie** : Sécurité Web / Régression Fonctionnelle (`DRIFT`)
- **Preuve** :
  - `server.ts:261-270` :
    ```ts
    res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
    ```
    Or l'application intègre une fonctionnalité Dictaphone / enregistrement vocal (`src/components/DictaphoneLab.tsx` / reconnaissance vocale) nécessitant `microphone=(self)` !
  - `server.ts:261-270` et `index.html:1-25` : **aucun** en-tête `Content-Security-Policy` (ni `Strict-Transport-Security` en production HTTPS).
- **Impact réel** :
  1. En production servie par `server.ts`, le navigateur bloque l'accès au microphone sur la propre fonctionnalité Dictaphone de l'application (`NotAllowedError`).
  2. Sans `Content-Security-Policy`, toute future faille XSS aurait un accès complet aux scripts externes et aux jetons en mémoire (`inMemoryAdminToken`, `inMemoryEntitlementToken`).
- **Remédiation minimale** : Passer `Permissions-Policy` à `geolocation=(), microphone=(self), camera=()`, ajouter une `Content-Security-Policy` stricte (`default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'self';` — compatible iframe preview sans `frame-ancestors 'none'`), et activer `Strict-Transport-Security: max-age=31536000; includeSubDomains` lorsque `IS_PROD` est actif.
- **Test de régression** : Vérifier les en-têtes HTTP renvoyés sur `/` et `/api/health` (`Permissions-Policy` contient `microphone=(self)`, `Content-Security-Policy` présent, `X-Content-Type-Options: nosniff`).

---

### `S04-F005` — Absence totale de rate-limiting sur 4 endpoints publics/semi-publics + énumération de `requestId` (24 bits) sur `/api/payments/status`
- **Sévérité** : **MOYENNE (P2)**
- **Catégorie** : Anti-Abus / Énumération
- **Preuve** :
  - `server.ts:655-691` (`POST /api/payments/status`) : **aucun rate-limiter** ; renvoie des codes HTTP et messages distincts (`404 مرجع الطلب غير موجود` vs `403 رمز التحقق غير مطابق`, `server/securityEngine.ts:936-943`).
  - `server/securityEngine.ts:836-839` : `requestId` n'a que 3 octets aléatoires (`crypto.randomBytes(3)` = 24 bits = 16,7 M combinaisons).
  - `server.ts:386` (`GET /api/entitlement/status`), `server.ts:554` (`GET /api/premium/chapters/:chapterId`), `server.ts:696` (`GET /api/admin/bootstrap-status`) : aucun rate-limiter.
- **Impact réel** : Énumération des identifiants de reçus de paiement soumis et vérification illimitée sur les endpoints d'entitlement.
- **Remédiation minimale** : Appliquer un rate-limiter strict sur `/api/payments/status`, `/api/entitlement/status`, `/api/premium/chapters/:chapterId`, unifier les réponses d'erreur `404`/`403` sur `/api/payments/status` en une réponse générique `403`, et augmenter l'entropie de `requestId` à ≥ 64 bits.
- **Test de régression** : Vérifier qu'un `requestId` inexistant et un `requestId` existant avec mauvais `claimSecret` renvoient exactement le même statut HTTP et message, et qu'au-delà du seuil le endpoint renvoie `429`.

---

### `S04-F006` — Surface d'injection de prompt et d'abus de cache sur `POST /api/bac-predictions/search` (Gemini + Google Search Grounding)
- **Sévérité** : **MOYENNE (P2)**
- **Catégorie** : Sécurité Web / IA & Abus
- **Preuve** :
  - `server.ts:923-938, 961-978` : `safeQuery` (220 chars), `safeDomain` (80 chars) et `safeExercise` (60 chars) sont interpolés directement dans le prompt envoyé à `gemini-4-hydrogen` avec `tools: [{ googleSearch: {} }]` (`:988`), sans authentification et sans validation contre une liste blanche pour `domainAr`/`exerciseAr`.
  - `server.ts:940-950, 1027-1033` : le cache `predictionSearchCache` (TTL 30 min, max 60 entrées) est **global et partagé entre tous les utilisateurs** ; une requête malveillante contenant des instructions antagonistes dans `domainAr`/`exerciseAr` peut être mise en cache ou évincer les 60 entrées légitimes (cache thrashing).
- **Point positif vérifié** : Les URLs retournées par le grounding sont filtrées par `/^https?:\/\//i` (`:1007`), bloquant les schémas `javascript:`/`data:`, et le grep global sur `src/` confirme **0 occurrence** de `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `document.write`, `eval(`, `new Function`, ou `window.open`. `src/utils/chatMarkdown.ts` produit un AST pur rendu via JSX React (pas d'injection HTML).
- **Impact réel** : Détournement du proxy Gemini + Google Search comme moteur de recherche/génération arbitraire aux frais du propriétaire de `GEMINI_API_KEY`, et éviction du cache partagé.
- **Remédiation minimale** : Exiger une session étudiante valide (`S02-F005`), valider `domainAr` et `exerciseAr` contre une allowlist stricte des valeurs du programme national (rejeter toute chaîne libre), délimiter clairement la requête utilisateur comme donnée non fiable dans le prompt, et empêcher l'éviction du cache par des requêtes non-standard.
- **Test de régression** : Envoyer un `domainAr` hors liste blanche à `/api/bac-predictions/search` et vérifier un rejet `400`.

---

## 4. Exécution & Tests Vérifiés

Commande exécutée réellement :
```bash
npx --yes tsx --test server/securityEngine.test.ts src/utils/chatMarkdown.test.ts
```
**Résultat observé** :
- `server/securityEngine.test.ts` (`ok 5 - sliding-window rate limiter blocks brute-force guessing after threshold`) : **PASS** (0.47 ms)
- `src/utils/chatMarkdown.test.ts` : **3/3 PASS** (4.35 ms)
- Scan statique sinks XSS (`grep -rnE "dangerouslySetInnerHTML|innerHTML|outerHTML|document\.write|eval\(|new Function|window\.open" src server server.ts`) : **0 occurrence**.

**Limites d'environnement** : Aucun test HTTP Express (`supertest` / `fetch` contre `server.ts`) n'existe dans le dépôt ; les constats sur `server.ts` (`S04-F001`, `S04-F003`, `S04-F004`, `S04-F005`, `S04-F006`) sont prouvés par lecture intégrale du code exécutable (`[STATIQUE UNIQUEMENT]`).

---

## 5. Audit des Tests (Anti-Tautologie)

| Test existant | Ce qu'il prétend vérifier | Défaut structurel / angle mort réel |
|---|---|---|
| `server/securityEngine.test.ts:211-222` | Protection anti-brute-force du rate-limiter | Teste uniquement `SlidingWindowRateLimiter` isolé avec la chaîne statique `'1.2.3.4'`. Ne teste ni `getClientIp(req)` (`S04-F001`) ni la croissance mémoire au-delà de 4 000 clés actives (`S04-F002`). |
| `src/utils/chatMarkdown.test.ts` | Parsing Markdown du chat | Ne teste aucun payload contenant balises `<script>`/`<img onerror=...>` ou liens `javascript:` (bien que le rendu React protège actuellement contre l'injection HTML, un test de non-régression XSS manque). |
| `server.ts` (18 routes HTTP) | Middlewares web (`verifyMutatingOrigin`, headers, rate-limits) | **0 % de tests d'intégration HTTP** sur `server.ts`. |

---

## 6. Passe 2 — Angles Morts (Adversarial Review)

1. **SSRF sur `MsEdgeTTS` (`server.ts:124-183`)** : Le serveur n'accepte aucune URL utilisateur ; `MsEdgeTTS` se connecte uniquement à l'endpoint fixe Microsoft Edge Speech, et `sanitizeForNeuralSsml` (`:68-76`) échappe `&`, `<`, `>`, `"`, `'` avant injection SSML — **SSML injection bloquée**, bon point. Attention toutefois à l'absence de limite de concurrence sur les sockets WebSocket `MsEdgeTTS` : 100 requêtes simultanées (possibles via `S04-F001`) peuvent épuiser les descripteurs de fichiers / mémoire (35 s timeout chacun, `:143`).
2. **Taille de corps JSON globale (`express.json({ limit: '512kb' })`, `server.ts:197`)** : Surdimensionnée pour des endpoints d'auth/paiement (qui n'attendent que < 4 Ko) ; réduire à `32kb` par défaut (ou `64kb` max pour `/api/tts`).
3. **Cache TTS en mémoire (`server.ts:51-52, 185-191`)** : `MAX_TTS_CACHE = 120` entrées ; avec des textes de 2 200 caractères (~400 Ko à 1 Mo par WAV Gemini PCM 24 kHz), 120 entrées peuvent consommer ~60–120 Mo de RAM. Borner aussi en **octets totaux** (ex. `20 Mo`).
4. **Absence d'erreur JSON malformé personnalisée** : Un body JSON invalide déclenche le gestionnaire d'erreur par défaut d'Express (réponse HTML avec message d'erreur brut au lieu d'un `400 JSON` propre).

---

## 7. Plan de Remédiation Priorisé & Verdict

- **P0 (Bloquant mise en production)** :
  1. `S04-F001` : Corriger `getClientIp` pour utiliser `req.ip` (avec `trust proxy: 1`) et ne jamais lire `x-forwarded-for.split(',')[0]`.
- **P1 (Haute priorité)** :
  2. `S04-F002` : Borner strictement `SlidingWindowRateLimiter.hits` avec plafond dur + éviction LRU pour éliminer le risque OOM / $O(N^2)$.
  3. `S04-F003` : Durcir `verifyMutatingOrigin` (allowlist d'origines basée sur `APP_URL`, rejet de `Origin: null`, vérification `X-Requested-With`, ne pas faire confiance à `X-Forwarded-Host` non vérifié).
- **P2 (Durcissement & conformité fonctionnelle)** :
  4. `S04-F004` : Corriger `Permissions-Policy` en `microphone=(self)` (répare Dictaphone) + ajouter CSP & HSTS.
  5. `S04-F005` : Ajouter un rate-limiter sur `/api/payments/status`, `/api/entitlement/status`, `/api/premium/chapters/:chapterId`, unifier les réponses d'erreur, et porter `requestId` à ≥ 64 bits.
  6. `S04-F006` : Restreindre `domainAr`/`exerciseAr` à une allowlist stricte sur `/api/bac-predictions/search`, ajouter une limite de concurrence sur `/api/tts`, et borner `ttsAudioCache` en octets.

### Verdict Tranche 04 : **BLOQUANT PRODUCTION**
Le spoofing trivial de `X-Forwarded-For` (`S04-F001`) annule l'ensemble de la couche anti-abus du serveur (auth admin, codes d'activation, reçus de paiement, quotas IA) et ouvre une voie directe vers le DoS mémoire (`S04-F002`).
