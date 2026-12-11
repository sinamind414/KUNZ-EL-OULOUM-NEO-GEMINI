# Tranche 01 — Authentification, Sessions, Identités & Tokens

- **Couche** : Couche 1 — Sécurité & Frontières de Confiance *(Exécuter en priorité)*
- **Rôle** : Chercheur en Sécurité Applicative (Red Team) & Principal Software Engineer
- **Mode cible** : **MODE B** (Exécution autonome d'une tranche — zéro modification du code produit)

---

## 1. Propriété Exclusive (Périmètre)

### Fichiers exclusifs
- `src/lib/entitlementClient.ts` (602L)
- `src/lib/securityGuardian.ts` (259L)
- `src/utils/sessionManager.ts`

### Symboles exclusifs dans fichiers partagés
- `server/securityEngine.ts` :
  - `hashPasswordScrypt` (`:158-162`), `verifyPasswordScrypt` (`:164-171`)
  - `constructor` & dérivation `signingKey` / `adminEnvPasscode` (`:223-249`)
  - `hashDeviceFingerprint` (`:298-305`), `signTokenPayload` / `verifySignedTokenPayload` (`:311-340`)
  - Admin auth : `getAdminBootstrapStatus`, `claimFirstRunAdminPasscode`, `authenticateAdmin`, `issueAdminToken`, `verifyAdminToken` (`:346-440`)
  - Student sessions : `issueStudentSessionToken`, `verifyStudentSessionToken`, `revokeStudentSession` (`:446-544`), `revokedSessionIds` (`:228-229`)
- `server.ts` :
  - `extractBearerToken` (`:214-218`), `extractDeviceId` (`:220-223`), `requireAdminAuth` (`:247-258`)
  - Routes `/api/session/init`, `/api/session/verify`, `/api/session/revoke` (`:279-360`)
  - Routes `/api/admin/bootstrap-status`, `/api/admin/claim`, `/api/admin/login` (`:695-745`)
- `src/App.tsx` :
  - Effet d'initialisation de session `initServerSession()` (`:404-434`) et invocations de `defaultSecurityGuardian`

## 2. Hors Périmètre (Exclusions Strictes)
- Matrice RBAC/entitlements chapitres & paywall → **Tranche 02**
- Stockage disque `.kunz_server_store/licenses.json` & chiffrement `localStorage` → **Tranche 03**
- Rate-limiting / `X-Forwarded-For` / CSRF Origin → **Tranche 04**
- Machine à états paiement BaridiMob/CCP/Edahabia → **Tranche 06**

## 3. Tests à Auditer (Anti-Tautologie)
- `server/securityEngine.test.ts` (`:176-209` admin claim/login — vérifier l'absence de tests sur expiration admin, révocation admin, restart avec clé aléatoire, dépassement `MAX_REVOKED_SESSIONS`)
- `src/lib/securityGuardian.test.ts` (vérifier si les mocks masquent la logique réelle de `entitlementClient.ts`, qui n'a **aucun** fichier de test dédié)

---

## 4. Hypothèses Techniques Ancrées (à Prouver ou Réfuter par le Code)

1. **Clé HMAC éphémère au démarrage sans secret configuré** (`server/securityEngine.ts:232-237`) : si `SUBSCRIPTION_SIGNING_SECRET` est absent ou `< 16` caractères, `crypto.randomBytes(32)` est généré en RAM. Conséquence à tracer : à chaque redémarrage serveur, tous les tokens actifs (`admin_session`, `student_session`, `student_entitlement`) ET tous les `codeHash`/`claimSecretHash` persistés dans `licenses.json` deviennent définitivement invalides.
2. **Absence totale de révocation / logout des tokens Admin** (`server/securityEngine.ts:423-440`) : `issueAdminToken` génère un `jti` (`:430`) mais `verifyAdminToken` (`:435-440`) ne vérifie aucune liste de révocation et aucun endpoint `/api/admin/logout` n'existe dans `server.ts`. Un token admin volé reste valide 2 heures sans moyen d'invalidation.
3. **Éviction FIFO de la blacklist des sessions étudiantes révoquées** (`server/securityEngine.ts:228-229, 535-544`) : `revokedSessionIds` est en mémoire uniquement (perdu au redémarrage) et borné à `MAX_REVOKED_SESSIONS = 5000` avec suppression du plus ancien (`values().next().value`). Vérifier si 5 000 créations+révocations via `/api/session/init` + `/api/session/revoke` permettent d'évincer une session révoquée encore valide (< 2h).
4. **Course et exposition du bootstrap Admin premier lancement** (`server.ts:696-714`, `server/securityEngine.ts:346-385`) : `/api/admin/bootstrap-status` expose publiquement `mode: 'claim_required'`, permettant à tout visiteur anonyme de réclamer le mot de passe admin via `/api/admin/claim` si `ADMIN_ACCESS_PASSCODE` est vide (ou si `licenses.json` est perdu/corrompu).
5. **Comparaison du passcode admin env par SHA-256 non salé** (`server/securityEngine.ts:397-406`) vs `scryptSync` pour le passcode claimé (`:158-171`) : vérifier les propriétés de résistance au timing/brute-force et le blocage event-loop.
6. **Perte totale des droits payants au simple rechargement de page (F5)** (`src/lib/entitlementClient.ts:22-24`) : `inMemoryEntitlementToken` et `inMemoryAdminToken` étant strictement en RAM JS sans cookie `HttpOnly` ni mécanisme de refresh silencieux, tout rechargement ou éviction d'onglet mobile déconnecte l'utilisateur payant.
7. **Révocation accidentelle du token en mémoire sur panne réseau** (`src/lib/entitlementClient.ts:284-321`) : `verifyServerEntitlementStatus` (`:292-295`) et `verifyDomainAccessWithServer` (`:317-319`) écrasent `inMemoryEntitlementToken = null` dès que `validated.valid === false`, y compris en cas de `network_validation_failed` (mode hors-ligne / micro-coupure 3G).
8. **Empreinte d'appareil fragile liée au User-Agent** (`server/securityEngine.ts:298-305`, `src/lib/entitlementClient.ts:80-99`) : `hashDeviceFingerprint` hache `deviceId` (stocké en `localStorage` sous `kunz_device_anchor_v1`, trivialement modifiable ou vidé en navigation privée) + `userAgent` normalisé ; une mise à jour majeure navigateur ou un changement de mode mobile/desktop casse la session (`403 session_device_mismatch`).
9. **Faille de verrouillage permanent du SecurityGuardian après une 401/403 transitoire** (`src/lib/securityGuardian.ts:90-91, 133-157`) : `sessionRevokedOrExpired = true` bloque définitivement toute action sensible jusqu'au rechargement complet de la page, même si la session a expiré naturellement après 2 heures (`exp: iat + 2*60*60`).
10. **Décalage de tolérance `iat` / `nbf` et horloge** (`server/securityEngine.ts:438-439, 513-516`) : vérifier si des tokens avec `iat` futur ou `exp` manquant/NaN peuvent contourner les vérifications (`typeof claims.exp === 'number' && nowSec <= claims.exp` : `NaN <= ...` est false, vérifier `Infinity`).

---

## 5. Protocole Forensique & Format de Sortie
- Appliquer strictement la méthodologie d'enquête (tracer Entrée → Middleware → Contrôleur → Sink, sans jamais croire les commentaires).
- Rendre pour chaque constat : `ID` (`T01-01`…), `Sévérité` (`Critique`/`Élevée`/`Moyenne`/`Faible`/`Info`), `Catégorie` (`SEC`/`LOG`/`ARCH`/`TEST`/`DRIFT`), `Localisation` (`fichier:ligne`), `Mécanisme de défaillance`, `Scénario d'exploitation défensif` (sans payload armé), `Impact`, `Remédiation minimale`, `Test de non-régression`, `Verdict de couverture`.
- Signaler explicitement les zones saines vérifiées et les angles morts (ex. comportement en déploiement multi-instances).
