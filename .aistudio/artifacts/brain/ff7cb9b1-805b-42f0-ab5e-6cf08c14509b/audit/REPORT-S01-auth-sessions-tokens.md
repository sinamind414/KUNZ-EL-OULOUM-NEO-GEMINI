# RAPPORT D'AUDIT FORENSIQUE — TRANCHE 01 (MODE B)
## Authentification, Sessions, Identités & Tokens

- **Date d'audit** : 2026-11-28
- **Couche** : Couche 1 — Sécurité & Frontières de Confiance (Prioritaire)
- **Méthodologie** : Protocole forensique en 7 étapes, Zéro Confiance Documentation, Code Exécutable Unique Source de Vérité
- **Verdict Global Tranche 01** : **BLOQUANT PRODUCTION**

---

## 1. Périmètre & Fichiers Lus (Code Exécutable Exclusivement)

| Fichier | Lignes lues | Responsabilité auditée dans S01 |
|---|---|---|
| `server/securityEngine.ts` | 1–1070 (complet) | `signingKey`, `scrypt`, `claimFirstRunAdminPasscode`, `authenticateAdmin`, `issueAdminToken`, `verifyAdminToken`, `issueStudentSessionToken`, `verifyStudentSessionToken`, `revokeStudentSession`, `issueEntitlementToken`, `verifyEntitlementToken`, `hashDeviceFingerprint` |
| `server.ts` | 193–793 (routes auth/session/admin) | `extractBearerToken`, `extractDeviceId`, `requireAdminAuth`, `/api/session/*`, `/api/entitlement/*`, `/api/admin/*` |
| `src/lib/entitlementClient.ts` | 1–602 (complet) | Tokens mémoire (`inMemoryEntitlementToken`, `inMemoryStudentSessionToken`, `inMemoryAdminToken`), `getClientDeviceId`, `initServerSession`, `verifyServerSession`, `revokeServerSession`, `verifyServerEntitlementStatus`, `verifyDomainAccessWithServer`, client admin |
| `src/lib/securityGuardian.ts` | 1–259 (complet) | `createSecurityGuardian`, `sessionBootstrappedOnce`, `sessionRevokedOrExpired`, politiques `require_valid_session` & `require_paid_entitlement` |
| `src/components/AdminSecurityPanel.tsx` | 1–672 (complet) | Flux `bootstrapMode`, `handleFirstRunClaim`, `handleLogin`, `handleLogout` |
| `src/utils/sessionManager.ts` | 1–376 (complet) | Persistance locale `smart_tutor_session` (session pédagogique tuteur, sans identité utilisateur) |
| `.env.example` | 1–16 (complet) | Variables déclarées vs variables réellement lues par le code |
| `server/securityEngine.test.ts` | 1–223 (complet) | Couverture réelle des tests auth/session |
| `src/lib/securityGuardian.test.ts` | 1–261 (complet) | Couverture réelle du wrapper Guardian |

---

## 2. Flux & Invariants Reconstitués (Code Réel Uniquement)

### Flux A — Bootstrap & Authentification Administrateur
1. Au chargement de l'onglet Admin (`AdminSecurityPanel.tsx:76`), `GET /api/admin/bootstrap-status` (`server.ts:696-698`) interroge `securityEngine.getAdminBootstrapStatus()` (`server/securityEngine.ts:346-356`).
2. Trois états possibles : `env_configured` (`ADMIN_ACCESS_PASSCODE` défini), `claimed` (`store.adminPasswordHash` présent), ou `claim_required` (aucun des deux).
3. En mode `claim_required`, `POST /api/admin/claim` (`server.ts:700-714`) accepte un mot de passe `8..128` caractères, calcule `scryptSync(clean, salt, 64)` (`server/securityEngine.ts:158-162`), l'écrit dans `.kunz_server_store/licenses.json` (`:245, :382-383`), et retourne un jeton signé `admin_session` (HMAC-SHA256, TTL fixe 2 h, `jti` de 12 octets aléatoires, `:423-433`).
4. En mode `env_configured` ou `claimed`, `POST /api/admin/login` (`server.ts:716-733`) vérifie le mot de passe et émet un jeton `admin_session`.
5. Sur les routes admin protégées (`server.ts:735-792`), `requireAdminAuth` (`:247-258`) vérifie uniquement la signature HMAC et `nowSec <= claims.exp` (`server/securityEngine.ts:435-440`).
6. Au clic sur « خروج » (`AdminSecurityPanel.tsx:133-138`), le client efface uniquement `inMemoryAdminToken = null` sans aucun appel serveur.

### Flux B — Session Étudiante & Jeton d'Entitlement
1. Au montage de `App.tsx:405-406`, le client appelle `POST /api/session/init` (`server.ts:279-312`) avec `X-Kunz-Device-Id` (16 octets hexadécimaux stockés dans `localStorage['kunz_device_anchor_v1']`, `entitlementClient.ts:80-99`).
2. Le serveur lie `dev = HMAC(signingKey, "device::" + deviceId + "|" + normalizedUA).slice(0, 32)` (`server/securityEngine.ts:298-305`) et émet un jeton `student_session` (TTL 2 h) stocké uniquement en RAM JS (`entitlementClient.ts:23`).
3. La révocation passe par `POST /api/session/revoke` (`server.ts:352-381`) qui ajoute `claims.sid` dans un `Set<string>` **en mémoire uniquement** plafonné à 5 000 entrées FIFO (`server/securityEngine.ts:228-229, 535-544`).
4. Les jetons d'entitlement (`student_entitlement`, TTL `min(24h, 30 juin)`) sont émis par `/api/entitlement/redeem` ou `/api/payments/status` et gardés en RAM JS uniquement (`entitlementClient.ts:22`).

---

## 3. Constats Forensiques

### `S01-F001` — Clé de signature éphémère (`crypto.randomBytes(32)`) non documentée qui casse tous les tokens ET corrompt définitivement `codeHash`/`claimSecretHash` à chaque redémarrage
- **Sévérité** : **CRITIQUE (P0)**
- **Catégorie** : Sécurité / Disponibilité / Drift Configuration (`DRIFT`)
- **Preuve** :
  - `server/securityEngine.ts:232-237` : si `SUBSCRIPTION_SIGNING_SECRET` est absent ou `< 16` caractères, `this.signingKey = crypto.randomBytes(32)`.
  - `server/securityEngine.ts:291-296, 307-309, 569, 639-642, 845, 940-942` : la même `this.signingKey` sert à hacher `codeHash` (codes d'activation) et `claimSecretHash` (reçus de paiement) persistés sur disque dans `licenses.json`.
  - `.env.example:1-16` : `SUBSCRIPTION_SIGNING_SECRET` n'est **même pas mentionnée** dans `.env.example` (`DRIFT` opérationnel).
- **Mécanisme** : En production (Cloud Run / redémarrage conteneur / déploiement multi-instance), `SUBSCRIPTION_SIGNING_SECRET` n'étant ni exigée au démarrage ni documentée dans `.env.example`, chaque redémarrage génère une nouvelle `signingKey` aléatoire. Conséquences immédiates :
  1. Tous les tokens actifs (`admin_session`, `student_session`, `student_entitlement`) deviennent invalides.
  2. Tous les codes d'activation inutilisés ou actifs déjà persistés dans `licenses.json` deviennent **définitivement inutilisables** car `hashActivationCode` recalcule un HMAC avec la nouvelle clé et ne correspondra plus jamais aux `codeHash` enregistrés (`:640-642`).
  3. Toutes les demandes de paiement `pending`/`approved` deviennent **définitivement irréclamables** (`claimSecretHash` ne correspond plus, `:940-942`).
  4. Les `boundDeviceHashes` stockés sur les licences existantes ne correspondent plus au `hashDeviceFingerprint` recalculé (`:727-736`), bloquant les élèves légitimes avec `403 device_mismatch`.
- **Impact réel** : Perte totale et irréversible des licences vendues, des reçus en attente et des sessions à chaque redémarrage serveur ou en environnement multi-replicas.
- **Remédiation minimale** :
  1. Déclarer `SUBSCRIPTION_SIGNING_SECRET=` dans `.env.example` et **refuser le démarrage (`process.exit(1)`)** en `NODE_ENV=production` si la variable fait moins de 32 octets.
  2. Séparer la clé de signature de session (rotatable) du sel/pepper de persistance pour `codeHash` / `claimSecretHash` (ou utiliser un hash salé par enregistrement `scrypt` / `SHA-256` avec sel par ligne stocké dans l'enregistrement, afin qu'une rotation de clé de session ne détruise jamais les licences existantes).
- **Test de régression** : Instancier `ServerSecurityEngine` avec un `storeFilePath` temporaire, générer un code, redémarrer une seconde instance après rotation de clé de session (ou vérifier que l'absence de `SUBSCRIPTION_SIGNING_SECRET` en `NODE_ENV=production` lève une erreur explicite).

---

### `S01-F002` — Absence totale de révocation côté serveur des tokens Administrateur (champ `jti` mort et absence d'endpoint `/api/admin/logout`)
- **Sévérité** : **HAUTE (P1)**
- **Catégorie** : Sécurité (Cycle de vie des sessions privilégiées)
- **Preuve** :
  - `server/securityEngine.ts:423-440` : `issueAdminToken()` génère `jti: crypto.randomBytes(12).toString('hex')` (`:430`), mais `verifyAdminToken()` (`:435-440`) ne vérifie aucun registre de révocation.
  - `server.ts:696-792` : aucun endpoint `/api/admin/logout` ou `/api/admin/revoke`.
  - `src/components/AdminSecurityPanel.tsx:133-138` : `handleLogout()` appelle uniquement `clearInMemoryAdminToken()` côté navigateur.
- **Mécanisme** : Si un jeton `admin_session` est intercepté (extension navigateur, poste partagé, dump mémoire, journalisation intermédiaire), la déconnexion de l'administrateur dans l'UI ne l'invalide pas sur le serveur. Le jeton reste valide jusqu'à 2 heures (`exp: iat + 7200`) et permet de générer des codes d'activation illimités, d'approuver des reçus frauduleux ou de révoquer les licences légitimes.
- **Impact réel** : Fenêtre de compromission admin irrévocable de 2 heures même après clic explicite sur « Déconnexion ».
- **Remédiation minimale** : Ajouter `revokedAdminJtis` persisté (ou table/registre avec purge après `exp`), vérifier `!this.revokedAdminJtis.has(claims.jti)` dans `verifyAdminToken`, exposer `POST /api/admin/logout` protégé par `requireAdminAuth`, et l'appeler depuis `AdminSecurityPanel.handleLogout()`.
- **Test de régression** : Émettre un jeton admin, appeler `POST /api/admin/logout` (ou `revokeAdminToken(token)`), vérifier que `verifyAdminToken(token)` et `GET /api/admin/dashboard` renvoient immédiatement `false` / `401`.

---

### `S01-F003` — Liste de révocation des sessions étudiantes volatile en RAM et contournable par éviction FIFO à 5 000 entrées
- **Sévérité** : **HAUTE (P1)**
- **Catégorie** : Sécurité (Révocation de session)
- **Preuve** :
  - `server/securityEngine.ts:228-229` : `private readonly revokedSessionIds = new Set<string>(); private static readonly MAX_REVOKED_SESSIONS = 5000;`
  - `server/securityEngine.ts:535-544` : au-delà de 5 000 entrées, `revokeStudentSession` supprime l'entrée la plus ancienne (`this.revokedSessionIds.values().next().value`) indépendamment de son `exp`, et n'appelle jamais `saveStore()`.
- **Mécanisme** :
  1. Un redémarrage serveur vide intégralement `revokedSessionIds` : toutes les sessions explicitement révoquées redeviennent valides jusqu'à leur expiration (2 h) si `SUBSCRIPTION_SIGNING_SECRET` est stable.
  2. La route publique `POST /api/session/init` + `POST /api/session/revoke` permet à un client d'alimenter le `Set` (avec contournement IP via `X-Forwarded-For`, voir `S04-F001`) jusqu'à dépasser 5 000 entrées et évincer des `sessionId` révoqués non expirés.
- **Impact réel** : Réactivation de sessions révoquées (sur redémarrage ou par saturation FIFO).
- **Remédiation minimale** : Stocker `Map<sessionId, expSec>` (et le persister dans un store partagé/disque), purger uniquement les entrées expirées (`expSec < nowSec`), et en cas de saturation, raccourcir le TTL des sessions ou passer à une vérification par session active persistée (allowlist plutôt que denylist bornée).
- **Test de régression** : Révoquer une session `S1`, insérer 5 000 autres révocations encore valides, vérifier que `S1` reste rejetée tant que `now <= S1.exp`.

---

### `S01-F004` — Prise de contrôle admin premier arrivé (`POST /api/admin/claim`) exposée publiquement si `ADMIN_ACCESS_PASSCODE` est vide ou si `licenses.json` est corrompu/absent
- **Sévérité** : **CRITIQUE (P0)**
- **Catégorie** : Sécurité (Authentification / Initialisation)
- **Preuve** :
  - `server.ts:696-714` : `GET /api/admin/bootstrap-status` annonce publiquement `{ mode: 'claim_required' }` à tout visiteur anonyme ; `POST /api/admin/claim` accepte un nouveau mot de passe admin sans aucune preuve de propriété serveur.
  - `server/securityEngine.ts:251-273` : si `licenses.json` est illisible ou corrompu (coupure pendant `writeFileSync`, cf. `S03-F001`), `loadStore()` retourne silencieusement `{ adminPasswordHash: null, licenses: [], paymentRequests: [] }`, ré-ouvrant immédiatement le mode `claim_required`!
- **Mécanisme** : En déploiement sans `ADMIN_ACCESS_PASSCODE` configuré dans l'environnement (ou sur un conteneur éphémère/stateless où `.kunz_server_store/licenses.json` n'est pas sur un volume persistant), le premier visiteur quelconque qui ouvre l'onglet « الإدارة » ou interroge `/api/admin/claim` définit son propre mot de passe administrateur et obtient immédiatement un accès admin complet.
- **Impact réel** : Prise de contrôle complète de la gestion des licences et paiements par un tiers non autorisé.
- **Remédiation minimale** : En `NODE_ENV=production`, interdire totalement le mode `claim_required` (renvoyer `503` sur `/api/admin/*` si `ADMIN_ACCESS_PASSCODE` est absent, ou exiger un jeton d'amorçage serveur à usage unique imprimé uniquement dans les logs stdout). Ne jamais retomber sur `adminPasswordHash: null` lors d'une erreur de lecture JSON (échouer fermé / fail-closed).
- **Test de régression** : En `NODE_ENV=production` sans `ADMIN_ACCESS_PASSCODE`, vérifier que `POST /api/admin/claim` renvoie `403`/`503` et ne crée aucun compte admin.

---

### `S01-F005` — Verrouillage permanent de l'application côté client après expiration naturelle (2 h) d'une session étudiante dans `SecurityGuardian`
- **Sévérité** : **MOYENNE (P2)**
- **Catégorie** : Fiabilité / Cycle de vie de session
- **Preuve** :
  - `server/securityEngine.ts:469` : TTL par défaut d'une session étudiante = 2 heures (`2 * 60 * 60`).
  - `src/lib/securityGuardian.ts:80-85, 146-156` : `REVOKED_OR_EXPIRED_REASONS` confond `session_expired` (expiration naturelle au bout de 2 h d'étude continue) et `session_revoked`, puis positionne définitivement `sessionRevokedOrExpired = true` (`:154`).
  - `src/lib/securityGuardian.ts:133-136` : aucune fonction de renouvellement/ré-authentification n'appelle `resetBootstrapState()` dans `App.tsx` ; toutes les actions protégées (`handleSetManualCurrentDay`, etc.) restent définitivement bloquées jusqu'à un rechargement complet de la page (`F5`), ce qui efface aussi le jeton d'entitlement en RAM (`entitlementClient.ts:22`).
- **Impact réel** : Un élève en session de révision BAC > 2 heures se voit bloqué avec une alerte « الحارس الأمني · انتهاء الجلسة » et obligé de recharger la page (ce qui lui fait perdre son état d'abonnement actif en mémoire!).
- **Remédiation minimale** : Distinguer révocation explicite (`session_revoked`) et expiration temporelle normale (`session_expired`), et mettre en place un renouvellement silencieux ou un endpoint `/api/session/refresh` avant expiration (ou un bouton de ré-initialisation propre sans perdre le contexte React).
- **Test de régression** : Simuler une session expirée naturellement (`session_expired`) vs une session révoquée (`session_revoked`) : la révocation doit rester bloquée, tandis que le renouvellement légitime doit être supporté sans perte d'état.

---

### `S01-F006` — Destruction du jeton d'abonnement valide en mémoire lors d'une simple coupure réseau transitoire
- **Sévérité** : **HAUTE (P1)**
- **Catégorie** : Fiabilité / Expérience Utilisateur / Gestion de tokens
- **Preuve** :
  - `src/lib/entitlementClient.ts:288-295` (`verifyServerEntitlementStatus`) : si `!validated.valid`, exécute inconditionnellement `inMemoryEntitlementToken = null` — y compris lorsque `validated.reason === 'network_validation_failed'` (coupure Wi-Fi / 4G momentanée en Algérie).
  - `src/lib/entitlementClient.ts:311-320` (`verifyDomainAccessWithServer`) : même défaut (`if (!verdict.unlocked && domainId !== 'd1') inMemoryEntitlementToken = null;`).
  - `src/lib/subscriptionEngine.ts:639-647` : sur erreur réseau (`catch`), appelle `clearVerifiedServerGrants()`.
  - Comparer avec `verifyPremiumChapterOnServer` (`entitlementClient.ts:342-344`) qui, lui, ne vide le jeton que sur `401`/`403` !
- **Impact réel** : Un élève ayant payé 1 200 DA perd définitivement son jeton en mémoire à la moindre micro-coupure réseau (ou au moindre rafraîchissement de page, car aucun mécanisme de restauration sécurisé par cookie `HttpOnly` n'existe), et doit ressaisir son code d'activation `KUNZ-...`.
- **Remédiation minimale** : Ne réinitialiser `inMemoryEntitlementToken = null` que sur réponse explicite d'invalidation serveur (`401`/`403`, `license_revoked_or_inactive`, `device_mismatch`, `season_expired`), jamais sur erreur réseau/5xx (`network_validation_failed`). Envisager un cookie `HttpOnly; Secure; SameSite=None; Partitioned` (ou un refresh token lié à l'appareil) pour survivre au rafraîchissement de page.
- **Test de régression** : Appeler `verifyDomainAccessWithServer('d2')` avec un `fetch` qui échoue par erreur réseau : l'accès doit échouer fermé (`unlocked: false`), mais `hasInMemoryEntitlementToken()` doit rester `true`.

---

### `S01-F007` — Changement d'utilisateur sur appareil partagé : absence de cloisonnement d'identité et fuite de `kunz_device_anchor_v1` / `smart_tutor_session`
- **Sévérité** : **MOYENNE (P2)**
- **Catégorie** : Identité / Appareil partagé
- **Preuve** :
  - `src/lib/entitlementClient.ts:80-99` : `kunz_device_anchor_v1` est partagé par le navigateur entier dans `localStorage`.
  - `src/utils/sessionManager.ts:113, 146-171` : `smart_tutor_session` n'est lié à aucun compte ni aucune session serveur.
  - `server/securityEngine.ts:298-305` : `hashDeviceFingerprint` dépend uniquement de `X-Kunz-Device-Id` (en-tête contrôlé par le client) et d'une version tronquée/normalisée du `User-Agent` (`80` caractères).
- **Mécanisme** : Il n'existe aucun modèle d'utilisateur/compte individuel : sur un ordinateur familial ou cybercafé (cas courant pour des lycéens BAC), la progression, l'historique d'erreurs et l'ancre d'appareil se confondent. De plus, `X-Kunz-Device-Id` étant une simple chaîne stockée en clair dans `localStorage` et envoyée en en-tête HTTP, deux utilisateurs qui copient la valeur `kunz_device_anchor_v1` et le même `User-Agent` produisent exactement le même `deviceHash` côté serveur, contournant la limite `maxDevices` (partage de licence).
- **Impact réel** : Mélange des profils élèves sur poste partagé ; contournement trivial de la limite `maxDevices` par partage de `kunz_device_anchor_v1` + code d'activation.
- **Remédiation minimale** : Documenter explicitement que le device-binding client-only est un ralentisseur et non une preuve cryptographique ; pour un vrai anti-partage, introduire une authentification par compte (ex. Firebase Auth / session unique active par compte avec révocation des sessions concurrentes).
- **Test de régression** : Vérifier qu'une nouvelle activation sur un compte ou un profil explicite permet de nettoyer/isoler la session locale lors d'une déconnexion.

---

## 4. Exécution & Tests Vérifiés

Commande exécutée réellement sur le dépôt :
```bash
npx --yes tsx --test server/securityEngine.test.ts src/lib/securityGuardian.test.ts
```
**Résultat observé (inclus dans l'exécution globale Couche 1)** :
- `server/securityEngine.test.ts` : **5/5 tests passés** (`ok 1` à `ok 5`, ~205 ms)
- `src/lib/securityGuardian.test.ts` : **7/7 tests passés** (`ok 1` à `ok 7`, 6.5 ms)
- **Total exécuté pour S01** : **12/12 PASS**, 0 échec.

**Limites d'environnement** : Les routes HTTP Express dans `server.ts` (`/api/session/*`, `/api/admin/*`, `/api/entitlement/*`) n'ont **aucun test d'intégration HTTP** dans le dépôt ; l'analyse des middlewares Express et du routage est donc `[STATIQUE UNIQUEMENT]`.

---

## 5. Audit des Tests (Anti-Tautologie)

| Test existant | Ce qu'il prétend vérifier | Défaut structurel / angle mort réel |
|---|---|---|
| `server/securityEngine.test.ts:13-16, 177-181` | Initialisation `ServerSecurityEngine` | Passe **toujours** `signingSecret: TEST_SECRET` et `storeFilePath: null` ! Masque totalement `S01-F001` (clé aléatoire au reboot détruisant `codeHash` sur disque) et `S01-F004` (corruption `licenses.json` ré-ouvrant `claim_required`). |
| `server/securityEngine.test.ts:188-198` | Auth admin & claim | Ne teste jamais la révocation d'un token admin (`S01-F002`), ni l'expiration d'un token admin, ni le comportement `NODE_ENV=production`. |
| `src/lib/securityGuardian.test.ts:105-143` | Expiration de session | Teste que `session_expired` bloque l'action, mais ne teste pas qu'après 2 h d'utilisation légitime l'élève est bloqué **définitivement** sans chemin de reprise (`S01-F005`). |
| `src/lib/entitlementClient.ts` | Client auth/session complet | **0 fichier de test unitaire** pour `entitlementClient.ts` (`S01-F006` non détecté). |

---

## 6. Passe 2 — Angles Morts (Adversarial Review)

1. **Course au `claimFirstRunAdminPasscode` (`server/securityEngine.ts:358-385`)** : Bien que Node.js soit mono-thread et `scryptSync` synchrone (donc pas de race inter-requête sur un seul processus), dans un déploiement multi-instances sans base partagée, deux instances peuvent chacune accepter un `claim` différent et écraser `licenses.json`.
2. **Encombrement CPU synchrone (`crypto.scryptSync`)** : `hashPasswordScrypt` (`:160`) et `verifyPasswordScrypt` (`:169`) bloquent l'event loop Node.js ~100–200 ms par appel (mesuré : `200.95 ms` dans le test `ok 4`). Couplé au contournement de rate-limiting par `X-Forwarded-For` (`S04-F001`), un attaquant peut saturer l'event loop de tout le serveur Express par requêtes concurrentes sur `/api/admin/login`.
3. **Validation `adminEnvPasscode` via SHA-256 rapide (`server/securityEngine.ts:397-407`)** : Le comparateur est constant-time (`timingSafeStringEqual` sur digest SHA-256), ce qui est bon contre les timing attacks, mais sans limiteur IP fiable (`S04-F001`), la vérification rapide facilite le brute-force en ligne.
4. **Absence d'horloge monotone et de borne `iat` dans le futur** : `verifyAdminToken` (`:435-440`), `verifyStudentSessionToken` (`:514`), et `verifyEntitlementToken` (`:714`) vérifient `nowSec <= claims.exp` mais jamais `claims.iat` ni un `nbf`.

---

## 7. Plan de Remédiation Priorisé & Verdict

- **P0 (Bloquant mise en production)** :
  1. `S01-F001` : Exiger `SUBSCRIPTION_SIGNING_SECRET` (>= 32 octets) en production, l'ajouter à `.env.example`, et découpler le hachage des codes/secrets persistés de la clé de signature des tokens.
  2. `S01-F004` : Désactiver `claim_required` en `NODE_ENV=production` et échouer fermé en cas de fichier store corrompu.
- **P1 (Haute priorité avant lancement commercial)** :
  3. `S01-F002` : Implémenter `POST /api/admin/logout` + vérification de révocation `jti` dans `verifyAdminToken`.
  4. `S01-F003` : Persister la révocation de sessions avec expiration `Map<sid, exp>` (sans éviction de sessions non expirées) et migrer `scryptSync` vers `crypto.scrypt` asynchrone.
  5. `S01-F006` : Préserver `inMemoryEntitlementToken` sur erreurs réseau transitoires (ne vider que sur `401`/`403`).
- **P2 (Amélioration produit & hygiène)** :
  6. `S01-F005` : Gérer le renouvellement propre d'une session étudiante expirée naturellement après 2 h.
  7. `S01-F007` : Introduire une véritable identité utilisateur/session si un anti-partage strict est souhaité.

### Verdict Tranche 01 : **BLOQUANT PRODUCTION**
Deux défauts P0 (`S01-F001` destruction des licences au redémarrage + `S01-F004` prise de contrôle admin sur bootstrap/corruption) empêchent tout déploiement en production en l'état.
