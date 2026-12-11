# RAPPORT D'AUDIT FORENSIQUE — TRANCHE 03 (MODE B)
## Sécurité de la Persistance, Privilèges & Intégrité du Stockage

- **Date d'audit** : 2026-11-28
- **Couche** : Couche 1 — Sécurité & Frontières de Confiance (Prioritaire)
- **Méthodologie** : Protocole forensique en 7 étapes, Zéro Confiance Documentation, Code Exécutable Unique Source de Vérité
- **Note Architecture** : Le dépôt ne contient **aucune base SQL** (`0` fichier `.sql`, `0` migration, `0` RLS/ORM). La persistance critique repose sur un fichier JSON côté serveur (`.kunz_server_store/licenses.json`) et sur une couche chiffrée + checksum SHA-256 côté navigateur (`localStorage`). L'audit S03 couvre l'intégralité de cette surface de persistance réelle.
- **Verdict Global Tranche 03** : **BLOQUANT PRODUCTION**

---

## 1. Périmètre & Fichiers Lus (Code Exécutable Exclusivement)

| Fichier | Lignes lues | Responsabilité auditée dans S03 |
|---|---|---|
| `server/securityEngine.ts` | 243–290, 567–587, 843–996 | `loadStore()`, `saveStore()`, permissions `0o700`/`0o600`, gestion d'erreur silencieuse, croissance des tableaux `licenses`/`paymentRequests` |
| `src/lib/secureLocalStorage.ts` | 1–488 (complet) | Primitives crypto pure-TS (SHA-256, HMAC-SHA256, PBKDF2 `KDF_ITERATIONS = 1000`, HMAC-CTR), `getRandomBytes`, `collectDeviceFingerprint`, `writeEncryptedStorage`, `readEncryptedStorage` |
| `src/lib/stateConsistencyCheck.ts` | 1–346 (complet) | `canonicalizeForSha256`, `computeStateConsistencyHashes`, `verifyStateConsistencyOnLoad` |
| `src/App.tsx` | 267–297, 404–435, 475–483 | Boot check SHA-256, auto-wipe en cas de divergence, ordre lecture/écriture |
| `src/lib/etatEleve.ts` & `etatEleveRuntime.ts` | 1–390 & 1–59 | Lectures `localStorage` directes non chiffrées (`boussole_capitaine_invitation_ignoree`, registre, relais) |
| `.gitignore` | 1–10 (complet) | Vérification d'exclusion de `.kunz_server_store/` |
| `src/lib/secureLocalStorage.test.ts` | 1–114 (complet) | Couverture réelle du chiffrement local |
| `src/lib/stateConsistencyCheck.test.ts` | 1–188 (complet) | Couverture réelle de la détection de falsification |

---

## 2. Flux & Invariants de Persistance Reconstitués

1. **Persistance serveur (`server/securityEngine.ts:243-289`)** :
   - Chemin par défaut : `<cwd>/.kunz_server_store/licenses.json` (exclu de Git via `.gitignore:10`).
   - Lecture synchrone unique au boot (`loadStore()`), écriture synchrone directe (`fs.writeFileSync`) à chaque mutation (`claimFirstRunAdminPasscode`, `generateOfficialActivationCode`, `redeemActivationCode`, `submitPaymentVerificationRequest`, `approvePaymentRequest`, `rejectPaymentRequest`, `revokeLicense`).
   - En cas d'échec d'écriture (`catch {}` à `:286-288`), l'erreur est **totalement silencieuse** et le serveur continue à répondre `200/201 OK` avec des données purement en RAM.
2. **Persistance client chiffrée (`src/lib/secureLocalStorage.ts`)** :
   - Chiffre `meftah_genz_dz_v2` (`UserMethodoState`) et `kunz_genz_curriculum_v1` (`CurriculumProgress`) en `kunz_enc_v1:<base64(salt||nonce||hmacTag||ciphertext)>`.
   - Clé dérivée par PBKDF2-HMAC-SHA256 (1 000 itérations) à partir de `collectDeviceFingerprint()` + `inMemoryCustomSecret` (`null` en production : `setCustomStorageSecret` n'est appelé **nulle part** hors test unitaire, vérifié par `grep` global).
   - Tout échec de déchiffrement supprime immédiatement la clé dans `localStorage` (`:469, :481`) et incrémente `tamperEventsDetected`.
3. **Contrôle de cohérence SHA-256 (`src/lib/stateConsistencyCheck.ts` + `src/App.tsx:408-434`)** :
   - Stocke `{ methodoHash, curriculumHash, combinedHash }` non signés dans `localStorage['kunz_state_integrity_sha256_v1']`.
   - Au démarrage, si `verifyStateConsistencyOnLoad` renvoie `valid: false`, `App.tsx:414-426` **efface et réinitialise définitivement** `methodoState` et `curriculumProgress`.

---

## 3. Constats Forensiques

### `S03-F001` — Écriture non atomique (`fs.writeFileSync`) + perte silencieuse sur FS en lecture seule + réinitialisation totale du store sur JSON corrompu
- **Sévérité** : **CRITIQUE (P0)**
- **Catégorie** : Intégrité Persistance / Sécurité / Disponibilité
- **Preuve** :
  - `server/securityEngine.ts:282-288` : écrit directement sur `this.storeFilePath` (sans fichier temporaire + `fsync` + `renameSync`) et avale toute erreur d'écriture dans `catch {}`.
  - `server/securityEngine.ts:258-272` : si `licenses.json` est tronqué/corrompu (crash processus, OOM killer, coupure en milieu d'écriture), `loadStore()` attrape silencieusement l'erreur `JSON.parse` et retourne `empty` (`adminPasswordHash: null`, `licenses: []`, `paymentRequests: []`).
- **Mécanisme** :
  1. Sur un hébergement conteneurisé (Cloud Run / filesystem éphémère ou lecture seule), `saveStore()` échoue en silence : l'administrateur croit avoir généré et vendu des codes d'activation, les clients reçoivent `201 Created`, puis tout disparaît au prochain recyclage du conteneur.
  2. Un crash pendant `writeFileSync` laisse un JSON tronqué : au redémarrage, `loadStore()` efface silencieusement toutes les licences ET ré-ouvre `claim_required` (chaîne critique vers `S01-F004`).
  3. Sur un déploiement multi-réplicas (≥ 2 instances), chaque instance a son propre `this.store` en RAM : un code généré sur l'instance A renvoie `404` sur l'instance B, et une révocation sur A n'affecte pas B.
- **Impact réel** : Perte irrémédiable de données commerciales (licences payées, reçus BaridiMob/CCP), ré-ouverture du compte admin, et impossibilité de monter en charge horizontalement.
- **Remédiation minimale** :
  1. À court terme (single-instance) : écrire dans `${storeFilePath}.tmp.${pid}` → `fs.fsyncSync(fd)` → `fs.renameSync(tmp, storeFilePath)` ; journaliser et propager toute erreur d'écriture (ne jamais avaler `catch {}` sur un paiement/licence) ; sur JSON corrompu au boot, sauvegarder le fichier corrompu (`.corrupt.<ts>`) et **arrêter le démarrage** (fail-closed) au lieu de réinitialiser à vide.
  2. Pour la production : migrer `PersistedSecurityStore` vers une base persistante transactionnelle (Cloud SQL PostgreSQL ou Firestore) avec transactions atomiques.
- **Test de régression** : Écrire un JSON tronqué dans `storeFilePath` et vérifier que le constructeur refuse de basculer silencieusement en `claim_required` ; simuler une erreur d'écriture FS et vérifier qu'elle n'est pas masquée en `201 OK`.

---

### `S03-F002` — Faux positifs destructeurs : l'empreinte volatile (`collectDeviceFingerprint`) efface définitivement toute la progression de l'élève lors d'un changement banal d'environnement
- **Sévérité** : **HAUTE (P1)**
- **Catégorie** : Intégrité des Données Utilisateur / Fiabilité
- **Preuve** :
  - `src/lib/secureLocalStorage.ts:270-294` : la clé de chiffrement inclut :
    - `navigator.language` (`:279`)
    - `Intl.DateTimeFormat().resolvedOptions().timeZone` (`:282`)
    - `screen.colorDepth` (`:287`)
    - `navigator.hardwareConcurrency` (`:289`)
  - `src/lib/secureLocalStorage.ts:465-474` : si l'une de ces 4 valeurs change (changement de langue du téléphone `fr-FR` ↔ `ar-DZ`, voyage/changement de fuseau horaire, branchement d'un écran externe 30-bit/24-bit, mode économie d'énergie ou mise à jour navigateur réduisant `hardwareConcurrency` pour l'anti-fingerprinting comme Safari/Firefox/Brave), `decryptLocalPayload` échoue → `window.localStorage.removeItem(storageKey)` **supprime définitivement** la donnée !
  - `src/App.tsx:414-433` : affiche ensuite un message accusant l'élève de falsification (« تم اكتشاف تعديل يدوي غير مصرّح به ») et écrase définitivement son radar, sa série et sa progression.
  - `src/lib/stateConsistencyCheck.ts:271-282` : même problème pour tout utilisateur existant migrant depuis une version antérieure dépourvue de `kunz_state_integrity_sha256_v1` (`missing_integrity_hash` → wipe complet!).
- **Impact réel** : Perte définitive et injustifiée de mois de révision BAC d'un élève légitime.
- **Remédiation minimale** :
  1. Dériver la clé locale uniquement à partir de l'ancre stable `kunz_device_anchor_v1` (jamais de `language`, `timeZone`, `colorDepth` ou `hardwareConcurrency`).
  2. Ne **jamais** effacer automatiquement les données en `localStorage` sur échec de lecture ; les mettre en quarantaine (`_quarantine`) et proposer une migration propre si le format provient d'une version antérieure.
- **Test de régression** : Chiffrer un état avec `lang=ar-DZ, tz=Africa/Algiers, depth=24`, modifier `lang=fr-FR` ou `depth=30`, et vérifier que la lecture réussit sans perte de données.

---

### `S03-F003` — Illusion cryptographique côté client : chiffrement + SHA-256 sans secret serveur, PBKDF2 faible (1 000 itérations), et repli non cryptographique `Math.random()`
- **Sévérité** : **MOYENNE (P2)**
- **Catégorie** : Sécurité Cryptographique (`DRIFT` entre commentaires et garanties réelles)
- **Preuve** :
  - `src/lib/secureLocalStorage.ts:12` : `const KDF_ITERATIONS = 1000;` (très en dessous des recommandations OWASP PBKDF2-HMAC-SHA256 ≥ 600 000 ou WebCrypto `AES-GCM`).
  - `src/lib/secureLocalStorage.ts:15, 296-299` : `setCustomStorageSecret` n'est **jamais appelé** dans le code applicatif (vérifié par `grep` : uniquement appelé dans `secureLocalStorage.test.ts:89`). La clé est donc entièrement dérivable depuis `localStorage['kunz_device_anchor_v1']` + propriétés publiques `navigator`/`screen` dans le navigateur lui-même.
  - `src/lib/secureLocalStorage.ts:203-213` : si `crypto.getRandomValues` est absent, `getRandomBytes` retombe silencieusement sur `Math.random()` pour générer le sel et le nonce du chiffrement par flot CTR (catastrophique en cas de collision de nonce).
  - `src/lib/stateConsistencyCheck.ts:127-131` : les empreintes SHA-256 ne sont **pas des HMAC à clé secrète** — elles sont stockées en clair dans `localStorage` à côté des données. Quiconque modifie la donnée peut recalculer les trois SHA-256 et écrire le nouveau JSON dans `kunz_state_integrity_sha256_v1`.
  - Commentaire `secureLocalStorage.ts:5` (`"Protects UserMethodoState and CurriculumProgress against local DevTools tampering"`) : `DRIFT` — cela n'offre qu'une obfuscation locale, jamais une barrière de sécurité face à un client hostile.
- **Impact réel** : Fausse sensation de sécurité côté client ; coût CPU inutile sur le thread principal JS (PBKDF2 synchrone pur-JS à chaque `useEffect` dans `App.tsx:477-482` sur chaque clic/réponse d'exercice !).
- **Remédiation minimale** :
  1. Supprimer le fallback `Math.random()` (échouer explicitement si CSPRNG indisponible).
  2. Documenter honnêtement que l'intégrité des scores/XP ne peut être garantie que côté serveur ; utiliser WebCrypto natif (`crypto.subtle` AES-GCM) si la confidentialité au repos est souhaitée, ou un simple checksum léger non destructeur pour détecter la corruption accidentelle.
- **Test de régression** : Vérifier que `getRandomBytes` lève une erreur si `globalThis.crypto.getRandomValues` est absent.

---

### `S03-F004` — Croissance non bornée des tableaux persistés (`licenses[]`, `paymentRequests[]`) sur disque et en RAM
- **Sévérité** : **MOYENNE (P2)**
- **Catégorie** : Disponibilité / Performance Persistance
- **Preuve** :
  - `server/securityEngine.ts:584, 859` : `this.store.licenses.unshift(...)` et `this.store.paymentRequests.unshift(...)` sans aucune borne maximale ni archivage.
  - `server/securityEngine.ts:282` : chaque soumission de paiement ou génération de code ré-sérialise et réécrit **l'intégralité** du fichier JSON de façon synchrone (`JSON.stringify(this.store, null, 2)`).
  - `server/securityEngine.ts:1041, 1055` : le dashboard admin tronque l'affichage aux 60 premiers éléments (`slice(0, 60)`), rendant inaccessibles dans l'UI les demandes/licences plus anciennes (ex. si un attaquant inonde `POST /api/payments/submit` avec 60 fausses demandes via `S04-F001`, tous les reçus légitimes des élèves disparaissent du tableau de bord admin !).
- **Impact réel** : Déni de service fonctionnel du workflow d'approbation des paiements (les reçus légitimes sont poussés hors de la fenêtre des 60 éléments affichés) + latence bloquante croissante de `writeFileSync` + saturation disque/RAM.
- **Remédiation minimale** : Paginer et filtrer par statut (`pending` en priorité) dans `getAdminDashboardSnapshot()`, borner/archiver les demandes rejetées/expirées, et migrer vers une base indexée.
- **Test de régression** : Insérer 70 demandes rejetées puis 1 demande `pending`, vérifier que la demande `pending` reste toujours visible dans `getAdminDashboardSnapshot()`.

---

## 4. Exécution & Tests Vérifiés

Commande exécutée réellement :
```bash
npx --yes tsx --test src/lib/secureLocalStorage.test.ts src/lib/stateConsistencyCheck.test.ts
```
**Résultat observé** :
- `src/lib/secureLocalStorage.test.ts` : **3/3 tests passés** (`ok 10` à `ok 12`, ~255 ms — noter ~46–137 ms par test pour 1 000 itérations PBKDF2 en pur JS!)
- `src/lib/stateConsistencyCheck.test.ts` : **7/7 tests passés** (`ok 1` à `ok 7` dans suite `ok 14`, 20.7 ms)
- **Total exécuté pour S03** : **10/10 PASS**, 0 échec.

---

## 5. Audit des Tests (Anti-Tautologie)

| Test existant | Ce qu'il prétend vérifier | Défaut structurel / angle mort réel |
|---|---|---|
| `src/lib/secureLocalStorage.test.ts:12, 24-26` | Chiffrement lié à l'appareil | Passe une chaîne constante `SAMPLE_FP` en argument optionnel au lieu d'exécuter `collectDeviceFingerprint()` dans un environnement navigateur simulé : masque totalement la volatilité de `language`/`timeZone`/`colorDepth` (`S03-F002`). |
| `src/lib/secureLocalStorage.test.ts:89-112` | Secret utilisateur personnalisé | Teste `setCustomStorageSecret(...)` alors que cette fonction est **code mort** dans l'application réelle (`S03-F003`). |
| `src/lib/stateConsistencyCheck.test.ts:143-159` | Suppression du hash = tampering | Valide qu'un état existant sans hash retourne `tampered`, consacrant le bug destructeur sur toute migration d'utilisateur existant (`S03-F002`). |
| `server/securityEngine.test.ts` | Persistance serveur | Passe `storeFilePath: null` dans 100 % des 5 tests : **0 % de couverture** sur `loadStore()` et `saveStore()` (`S03-F001`). |

---

## 6. Passe 2 — Angles Morts (Adversarial Review)

1. **Performance synchrone sur le thread UI** : `App.tsx:477-482` exécute `saveUserState` + `saveCurriculumProgress` (chacun exécutant 1 000 itérations de PBKDF2-HMAC-SHA256 pur JS sur le main thread) + `recordStateConsistencySnapshot` (3× SHA-256) à **chaque** changement de `methodoState` ou `curriculumProgress`. Sur smartphones entrée de gamme (cible majoritaire des lycéens), cela génère des freezes UI de 100–300 ms par interaction.
2. **Données locales hétérogènes non protégées** : `etatEleve.ts:187-212`, `sessionManager.ts:113`, `gamificationEngine.ts`, et `sm2.ts` écrivent en clair dans `localStorage` sans passer par `secureLocalStorage`, créant une incohérence entre clés chiffrées et clés en clair.
3. **Permissions fichiers sous conteneur/Windows** : `mode: 0o600` (`server/securityEngine.ts:284`) est correctement positionné sur Linux lors de la création initiale, mais `writeFileSync` ne ré-applique pas les permissions si le fichier existait déjà avec des droits plus permissifs.

---

## 7. Plan de Remédiation Priorisé & Verdict

- **P0 (Bloquant mise en production)** :
  1. `S03-F001` : Rendre les écritures atomiques (`tmp` + `fsync` + `renameSync`), ne jamais avaler les erreurs `saveStore()` ni réinitialiser à vide sur JSON corrompu, et migrer vers une base persistante transactionnelle (Cloud SQL / Firestore) pour la production.
- **P1 (Haute priorité)** :
  2. `S03-F002` : Retirer les champs volatils (`language`, `timeZone`, `colorDepth`, `hardwareConcurrency`) de `collectDeviceFingerprint` et remplacer la suppression destructrice par une mise en quarantaine/migration.
- **P2 (Durcissement & résilience)** :
  3. `S03-F004` : Prioriser les demandes `pending` et paginer `getAdminDashboardSnapshot()` pour empêcher l'éviction visuelle des reçus légitimes.
  4. `S03-F003` : Supprimer le fallback `Math.random()`, retirer le code mort `setCustomStorageSecret`, et éviter les blocages synchrones PBKDF2 pur-JS sur le thread principal UI.

### Verdict Tranche 03 : **BLOQUANT PRODUCTION**
La persistance serveur (`writeFileSync` non atomique + `catch {}` silencieux + reset total sur JSON corrompu, `S03-F001`) expose à la perte irréversible des licences vendues et à la ré-ouverture du compte admin.
