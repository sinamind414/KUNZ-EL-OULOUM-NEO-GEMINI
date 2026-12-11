# RAPPORT D'AUDIT FORENSIQUE — TRANCHE 09
## Contrats API, Validation des Entrées & Sérialisation (`kenz-al-ouloum`)

- **Couche** : Couche 3 — Contrats API, État Client & Échanges de Données
- **Mode** : MODE B (Audit forensique lecture seule — zéro modification du code source)
- **Date d'exécution** : 2026-11-28
- **Verdict global Tranche 09** : **NO-GO (3 × P1, 2 × P2, 3 × DRIFT)**

---

## 1. Périmètre Audité & Fichiers Lus

| Fichier | Lignes auditées | Rôle contractuel |
|---|---|---|
| `server.ts` | 190–1097 | 18 endpoints `/api/*`, middlewares Express, routage prod/dev |
| `src/lib/entitlementClient.ts` | 1–602 | Client HTTP unique (14 appels `fetch` / `res.json()`) |
| `src/lib/subscriptionEngine.ts` | 400–640 | Validation Edahabia/BaridiMob, hydratation `EntitlementStatus` |
| `server/securityEngine.ts` | 15–30, 550–745, 875–1060 | Contrats licences, `maxDevices`, `paymentMethod` |
| `src/lib/morchidBridge.ts` | 1–36 | Bus d'événements DOM `CustomEvent` vers Le Capitaine |

---

## 2. Inventaire Exhaustif des 18 Endpoints `/api/*`

| # | Méthode & Route | Localisation (`server.ts`) | Middlewares | Validation d'entrée | Codes HTTP réels | Garde `res.json()` client (`entitlementClient.ts`) |
|---|---|---|---|---|---|---|
| 1 | `GET /api/health` | `:272` | global | Aucune | `200` | N/A (monitoring) |
| 2 | `POST /api/session/init` | `:279` | `verifyMutatingOrigin` | `deviceId` trim/slice, `displayName` | `200`, `400`, `403`, `429` | `:157` **NON PROTÉGÉ** (dans `try/catch` `:150`) |
| 3 | `POST /api/session/verify` | `:314` | `verifyMutatingOrigin` | `deviceId`, `sessionToken` | `200`, `401`, `403`, `429` | `:201` protégé (`.catch(() => null)`) |
| 4 | `POST /api/session/revoke` | `:352` | `verifyMutatingOrigin` | `deviceId`, `sessionToken` | `200`, `403`, `429` | `:255` **NON PROTÉGÉ** (dans `try/catch` `:247`) |
| 5 | `GET /api/entitlement/status` | `:386` | global | Query/header `deviceId` | `200` | `:340` **NON PROTÉGÉ** (dans `try/catch` `:333`) |
| 6 | `POST /api/entitlement/validate` | `:417` | `verifyMutatingOrigin` | `deviceId`, `code` | `200`, `400`, `403`, `429` | `:373` **NON PROTÉGÉ** (dans `try/catch` `:363`) |
| 7 | `POST /api/entitlement/redeem` | `:512` | `verifyMutatingOrigin` | `deviceId`, `code` | `200`, `400`, `403`, `429` | `:413` **NON PROTÉGÉ** (dans `try/catch` `:403`) |
| 8 | `GET /api/premium/chapters/:chapterId` | `:554` | global | `chapterId` + entitlement | `200`, `403`, `404` | Non consommé dans `entitlementClient.ts` |
| 9 | `POST /api/payments/submit` | `:586` | `verifyMutatingOrigin` | `validatePaymentInput` (**laxiste**) | `201`, `400`, `403`, `429` | `:299` (dans `try/catch` — `res.json()` non gardé) |
| 10 | `POST /api/payments/status` | `:655` | `verifyMutatingOrigin` | `requestId`, `deviceId` | `200`, `400`, `404` | Non gardé dans wrapper client |
| 11 | `GET /api/admin/bootstrap-status` | `:696` | global | Aucune | `200` | `:461` **NON PROTÉGÉ + ZÉRO `try/catch`** |
| 12 | `POST /api/admin/claim` | `:700` | `verifyMutatingOrigin` | `passphrase` | `200`, `400`, `403`, `409` | `:474` **NON PROTÉGÉ + ZÉRO `try/catch`** |
| 13 | `POST /api/admin/login` | `:716` | `verifyMutatingOrigin` | `passphrase` | `200`, `401`, `403`, `429` | `:491` **NON PROTÉGÉ + ZÉRO `try/catch`** |
| 14 | `GET /api/admin/dashboard` | `:735` | `requireAdminAuth` | Token admin header | `200`, `401` | `:510` **NON PROTÉGÉ + ZÉRO `try/catch`** |
| 15 | `POST /api/admin/codes/generate` | `:739` | `verifyMutatingOrigin`, `requireAdminAuth` | `note`/`payerLabel` non bornés, `maxDevices` | `201`, `401`, `403` | `:535` **NON PROTÉGÉ + ZÉRO `try/catch`** |
| 16 | `POST /api/admin/payments/:id/approve` | `:751` | `verifyMutatingOrigin`, `requireAdminAuth` | `req.params.id` | `200`, `400`, `401`, `403` | `:557` **NON PROTÉGÉ + ZÉRO `try/catch`** |
| 17 | `POST /api/admin/payments/:id/reject` | `:765` | `verifyMutatingOrigin`, `requireAdminAuth` | `reason` non borné | `200`, `400`, `401`, `403` | `:579` **NON PROTÉGÉ + ZÉRO `try/catch`** |
| 18 | `POST /api/admin/licenses/:id/revoke` | `:780` | `verifyMutatingOrigin`, `requireAdminAuth` | `req.params.id` | `200`, `401`, `403`, `404` | `:598` **NON PROTÉGÉ + ZÉRO `try/catch`** |
| *(+2)* | `POST /api/tts` | `:794` | `verifyMutatingOrigin` | `text` **tronqué silencieusement à 2200 car.** | `200` (`audio/mpeg`), `400`, `429`, `502`, `503` | Consommé par `arabicTts.ts` |
| *(+2)* | `POST /api/bac-predictions/search` | `:914` | `verifyMutatingOrigin` | `query` string | `200`, `400`, `429`, `502`, `503` | Consommé par composant prédictions |

---

## 3. Constats Forensiques Détaillés

### [S09-F001] Absence de middleware d'erreur Express JSON + 13 appels `res.json()` non protégés et 8 fonctions Admin sans `try/catch`
- **Sévérité** : **P1 (Élevée)**
- **Preuves exactes** :
  - `server.ts:197` (`app.use(express.json({ limit: '512kb' }))`) et `server.ts:1065-1091` : **aucun** middleware d'erreur Express à 4 arguments `(err, req, res, next)` n'est enregistré dans tout le serveur.
  - Conséquence côté serveur : tout JSON malformé (`SyntaxError: Unexpected token`) ou tout payload dépassant `512kb` (`PayloadTooLargeError`, HTTP `413`) déclenche le gestionnaire par défaut d'Express qui renvoie une **page HTML** (`text/html`) contenant le message d'erreur brut, violant le contrat JSON des APIs.
  - `src/lib/entitlementClient.ts:157, 255, 340, 373, 413, 461, 474, 491, 510, 535, 557, 579, 598` : **13 des 14** appels `await res.json()` n'ont pas de `.catch(() => null)` (seul `:201` dans `verifyServerSession` est protégé).
  - Pire : **les 8 fonctions clientes Admin** (`src/lib/entitlementClient.ts:454-601` : `fetchAdminBootstrapStatus`, `claimAdminPassphrase`, `loginAdmin`, `fetchAdminDashboard`, `generateAdminActivationCode`, `approveAdminPayment`, `rejectAdminPayment`, `revokeAdminLicense`) ne possèdent **aucun bloc `try/catch`** autour de `fetch()` ni autour de `await res.json()`.
- **Impact en production** : En cas de erreur proxy `502/504` (HTML), d'erreur `413` ou de `400` JSON malformé, l'interface Admin subit une **rejection de promesse non interceptée** (`SyntaxError: Unexpected token '<'`), gelant les boutons d'approbation/révocation de paiements sans message d'erreur exploitable.
- **Recommandation** : Ajouter un middleware d'erreur JSON Express `(err, req, res, next)` avant le démarrage du serveur (gérant `entity.parse.failed` → `400 JSON` et `entity.too.large` → `413 JSON`), et factoriser un helper `safeReadJson(res)` utilisé par les 14 appels dans `entitlementClient.ts` avec gestion réseau explicite pour les 8 fonctions Admin.

---

### [S09-F002] Catch-all production `app.get('*')` intercepte les routes `/api/*` inconnues en `200 OK` HTML
- **Sévérité** : **P1 (Élevée)**
- **Preuves exactes** :
  - `server.ts:1071-1074` :
    ```ts
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
    ```
  - Aucun routeur `app.all('/api/*', ...)` renvoyant `404 { error: 'Not found' }` n'est placé avant `app.get('*')`.
- **Impact en production** : Toute requête `GET /api/inexistant` (ou ancienne route après migration, ou typo d'URL) renvoie **`HTTP 200 OK`** avec `Content-Type: text/html` (`index.html`). Les clients qui vérifient `if (res.ok)` croient à un succès puis crashent dans `res.json()`. De plus, cela crée un vecteur d'empoisonnement de cache combiné au Service Worker (voir Tranche 11, `S11-F002`).
- **Recommandation** : Enregistrer `app.all('/api/*', (_req, res) => res.status(404).json({ error: 'API route not found' }))` immédiatement après le dernier endpoint `/api/*` et avant `express.static(distDir)` / `vite.middlewares`.

---

### [S09-F003] Triple dérive de contrat (`DRIFT`) serveur ↔ client sur l'entitlement et les paiements
- **Sévérité** : **P1 (Élevée)** — **Marqueur `DRIFT`**
- **Preuves exactes** :
  1. **Divergence de formule du `entitlementSeal`** :
     - `GET /api/entitlement/status` (`server.ts:399-402`) calcule le sceau sur `${lic.id}|${deviceId}` (sans `expiresAtIso`).
     - `POST /api/entitlement/validate` (`server.ts:489-492`) calcule le sceau sur `${lic.id}|${deviceId}|${lic.expiresAtIso}`.
     - Les deux endpoints prétendent retourner le même champ contractuel `entitlementSeal`, mais leurs valeurs sont mutuellement incompatibles.
  2. **Corruption silencieuse de `paymentMethod: 'activation_code'`** :
     - Côté serveur (`server/securityEngine.ts:23, 578`), une licence générée par code officiel porte `paymentMethod: 'activation_code'`.
     - Côté client (`src/lib/subscriptionEngine.ts:612-617`), le parseur réduit tout ce qui n'est pas `'edahabia'` à `'baridimob'` : une licence issue d'un code d'activation officiel est donc **silencieusement recodée en `'baridimob'`** dans l'état local et les reçus UI.
  3. **Contournement de validation Edahabia** :
     - `server.ts:618` délègue la validation serveur à `validatePaymentInput` (`src/lib/subscriptionEngine.ts:407-425`).
     - Exécution empirique vérifiée : `validatePaymentInput('edahabia', { edahabiaCardNumber: '1111 2222 3333 4444', edahabiaExpiry: '01/15', ... })` retourne `{ valid: true, errors: {} }` — la validation accepte une carte **expirée depuis 11 ans**, sans contrôle de Luhn et sans vérification du préfixe BIN Algérie Poste (`6280`).
- **Recommandation** : Unifier le calcul de `entitlementSeal` dans une fonction unique côté serveur, étendre le type client `PaymentMethodId` pour préserver `'activation_code'` sans coercition silencieuse, et imposer côté serveur le contrôle de date d'expiration courante + Luhn/BIN Edahabia.

---

### [S09-F004] Bornage défectueux sur `maxDevices` (`NaN`) et chaînes Admin non bornées
- **Sévérité** : **P2 (Moyenne)**
- **Preuves exactes** :
  - `server.ts:740-742` :
    - `note` (`:740`), `payerLabel` (`:741`) et `reason` (`:770`) acceptent n'importe quelle chaîne jusqu'à la limite globale Express `512kb` sans troncature ni validation de longueur avant persistance dans `security-store.json`.
    - `server.ts:742` : `const maxDevices = typeof req.body?.maxDevices === 'number' ? req.body.maxDevices : 2;`
    - `server/securityEngine.ts:561` : `const maxDevices = Math.max(1, Math.min(3, Math.round(input.maxDevices ?? 2)));`
    - `server/securityEngine.ts:672` : `if (license.boundDeviceHashes.length >= license.maxDevices)`
  - **Preuve exécutée (`tsx -e`)** :
    ```text
    === POC NaN maxDevices math === {
      typeofPass: true,
      clamped: NaN,
      isNaN: true,
      checkBlockedAt100Devices: false
    }
    ```
  - **Nuance rigoureuse** : Via HTTP standard (`express.json()`), `JSON.parse` ne produit pas `NaN` (les flottants/négatifs valides sont ramenés dans `[1, 3]`), mais l'invariant de `SecurityEngine.generateOfficialActivationCode` est brisé pour tout appelant TypeScript/interne passant `NaN` (la comparaison `length >= NaN` étant toujours `false`, ce qui autorise un nombre illimité d'appareils).
- **Recommandation** : Utiliser `Number.isFinite(input.maxDevices)` avant clamp dans `securityEngine.ts:561`, et borner explicitement `note` (≤ 300 car.), `payerLabel` (≤ 120 car.) et `reason` (≤ 300 car.) dans `server.ts`.

---

### [S09-F005] Troncature silencieuse sur `POST /api/tts` et bus `morchidBridge` non borné
- **Sévérité** : **P2 (Moyenne)**
- **Preuves exactes** :
  - `server.ts:803` : `sanitizeTextForArabicTts` coupe silencieusement l'entrée à `.slice(0, 2200)` sans renvoyer d'en-tête d'avertissement (`X-TTS-Truncated`) ni d'erreur `413`/`400`. L'élève entend une explication coupée en plein milieu de phrase sans explication.
  - `src/lib/morchidBridge.ts:27-35` : `ouvrirMorchidAvecQuestion` dispatche un `CustomEvent` sans limite de longueur sur `question` ni validation stricte de `origine` (tout composant ou script injecté peut pousser une chaîne arbitraire de plusieurs mégaoctets dans l'état du tuteur).
- **Recommandation** : Rejeter ou signaler explicitement (`X-TTS-Truncated: true`) les textes TTS > 2200 caractères, et borner `question` (ex. 2000 car.) dans `morchidBridge.ts`.

---

## 4. Résultats de Tests Exécutés

Les tests unitaires liés aux contrats de paiement/entitlement/validation de la Couche 3 ont été exécutés dans la suite globale Couche 3 (`npx --yes tsx --test ...`) : tous les tests de validation actuels passent, **ce qui confirme l'angle mort QA** (aucun test ne vérifie les réponses HTML 400/413/502 sur `entitlementClient`, ni la parité du `entitlementSeal`, ni l'expiration des cartes Edahabia, ni `activation_code` → `baridimob`).

---

## 5. Matrice Synthétique des Risques (Tranche 09)

| ID | Sévérité | Type | Fichier:Ligne | Statut |
|---|---|---|---|---|
| `S09-F001` | **P1** | Contrat / Résilience | `server.ts:197,1065-1091` · `entitlementClient.ts:157..598` | Prouvé |
| `S09-F002` | **P1** | Routage API / Contrat | `server.ts:1072-1074` | Prouvé |
| `S09-F003` | **P1** | `DRIFT` Contrat & Validation | `server.ts:399,489,618` · `subscriptionEngine.ts:407-425,612-617` | Prouvé |
| `S09-F004` | **P2** | Validation / Invariant | `server.ts:740-742,770` · `securityEngine.ts:561,672` | Prouvé |
| `S09-F005` | **P2** | Contrat silencieux | `server.ts:803` · `morchidBridge.ts:27-35` | Prouvé |
