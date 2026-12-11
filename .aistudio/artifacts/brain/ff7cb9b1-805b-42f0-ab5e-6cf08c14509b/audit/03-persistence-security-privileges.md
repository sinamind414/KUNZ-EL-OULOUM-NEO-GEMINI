# Tranche 03 — Sécurité Persistance (Fichier & Stockage Local), Privilèges & Exécution Privilégiée

- **Couche** : Couche 1 — Sécurité & Frontières de Confiance *(Exécuter en priorité)*
- **Rôle** : Architecte Base de Données / Stockage & Chercheur Sécurité Applicative
- **Mode cible** : **MODE B** (Exécution autonome — zéro modification du code produit)
- **Réalité architecturale constatée** : ce dépôt ne contient **aucune base SQL/PostgreSQL/Supabase/Firestore ni migration SQL**. La persistance serveur repose exclusivement sur un fichier JSON plat (`.kunz_server_store/licenses.json`) et la persistance client sur `localStorage` chiffré maison (`secureLocalStorage.ts`) + empreintes SHA-256 (`stateConsistencyCheck.ts`) + IndexedDB (Tranche 11).

---

## 1. Propriété Exclusive (Périmètre)

### Fichiers exclusifs
- `src/lib/secureLocalStorage.ts` (488L)
- `src/lib/stateConsistencyCheck.ts` (346L)
- `src/lib/etatEleve.ts`
- `src/lib/etatEleveRuntime.ts`

### Symboles exclusifs dans fichiers partagés
- `server/securityEngine.ts` :
  - `PersistedSecurityStore` (`:45-49`)
  - `storeFilePath` (`:243-246`), `loadStore()` (`:251-273`), `saveStore()` (`:275-289`)

## 2. Hors Périmètre (Exclusions Strictes)
- Génération/vérification de tokens & authentification → **Tranche 01**
- Contrôle d'accès chapitres/licences → **Tranche 02**
- Concurrence / verrous d'écriture multi-requêtes → **Tranche 07**
- IndexedDB audio (`ttsOfflineDb.ts`) & Service Worker caches → **Tranche 11**

## 3. Tests à Auditer (Anti-Tautologie)
- `src/lib/secureLocalStorage.test.ts` (vérifier si les tests couvrent le cas où le fingerprint varie légitimement : changement de fuseau horaire, langue ou `colorDepth`, et les limites cryptographiques)
- `src/lib/stateConsistencyCheck.test.ts` (vérifier si les tests couvrent la désynchronisation entre 2 onglets ou la migration de schéma de `UserMethodoState`)

---

## 4. Hypothèses Techniques Ancrées (à Prouver ou Réfuter par le Code)

1. **Écriture fichier serveur non atomique et reset silencieux sur corruption** (`server/securityEngine.ts:251-289`) :
   - `saveStore()` utilise `fs.writeFileSync(this.storeFilePath, JSON.stringify(...))` directement sur le fichier cible (sans écriture dans un fichier temporaire + `fsync` + `rename` atomique). Un crash/OOM/SIGKILL en plein milieu laisse un JSON tronqué.
   - Au redémarrage suivant, `loadStore()` (`:270-272`) avale silencieusement `JSON.parse` et retourne `empty` (`adminPasswordHash: null, licenses: [], paymentRequests: []`) — détruisant toutes les licences payées ET réouvrant `/api/admin/claim` à n'importe qui !
2. **Fallback silencieux en mémoire sur conteneur/FS lecture seule** (`server/securityEngine.ts:286-288`) : en Cloud Run / conteneur stateless éphémère ou FS read-only, `saveStore()` échoue silencieusement sans aucun log d'alerte ; l'admin génère des codes et approuve des paiements qui disparaissent au prochain redémarrage/scale-to-zero.
3. **Exposition potentielle de `.kunz_server_store/licenses.json`** (`server/securityEngine.ts:245`, `.gitignore`, `server.ts:1065-1086`) : vérifier si `.kunz_server_store` est ignoré dans `.gitignore`, s'il peut être servi par Vite middleware en dev ou copié dans `dist/`, et quelles permissions effectives (`0o700`/`0o600`) s'appliquent.
4. **Effacement destructif de la progression élève par fingerprint instable** (`src/lib/secureLocalStorage.ts:270-294, 466-474`) : `collectDeviceFingerprint()` incorpore `navigator.language`, `Intl.DateTimeFormat().resolvedOptions().timeZone`, `screen.colorDepth` et `navigator.hardwareConcurrency`. Si un élève change la langue navigateur, branche un écran externe ou subit un changement DST/TZ, `decryptLocalPayload` échoue → `readEncryptedStorage` incrémente `tamperEventsDetected` et **supprime irréversiblement** la clé (`window.localStorage.removeItem(storageKey)` `:469`), puis `App.tsx:414-433` réinitialise l'ensemble du profil !
5. **Cryptographie maison non standard ("Roll-Your-Own Crypto") et faiblesse de KDF** (`src/lib/secureLocalStorage.ts:12, 174-192, 203-213, 338-361`) :
   - `KDF_ITERATIONS = 1000` (très inférieur aux recommandations OWASP 2023+ pour PBKDF2-HMAC-SHA256 : 600 000, tout en bloquant le thread principal de façon synchrone).
   - Fallback PRNG non cryptographique `Math.random()` (`:209-211`) si `globalThis.crypto` manque.
   - Chiffrement de flux maison HMAC-SHA256-CTR (`xorCtrKeystream` `:338-361`) au lieu de Web Crypto `AES-GCM`.
   - Clé dérivée uniquement d'informations publiques/accessibles côté client (`deviceFingerprint` calculable dans DevTools) : la protection anti-tampering est purement par obscurité dès lors que `inMemoryCustomSecret` est `null` (vérifier si `setCustomStorageSecret` est jamais appelé dans toute l'application !).
6. **Contournement trivial du contrôle d'intégrité SHA-256 côté client** (`src/lib/stateConsistencyCheck.ts:118-138, 233-345`) : `computeStateConsistencyHashes` utilise un simple `SHA-256` sans secret serveur (`kunz:combined:v1:${methodoHash}|${curriculumHash}|${fingerprint}`) et stocke le digest dans le même `localStorage` (`kunz_state_integrity_sha256_v1`). Vérifier également si un utilisateur migrant depuis une ancienne version (clés présentes sans hash) se fait effacer sa progression (`missing_integrity_hash` `:271-282`).
7. **Désynchronisation multi-onglets déclenchant un faux positif de tampering** (`src/lib/stateConsistencyCheck.ts:233-345`, `src/App.tsx:408-482`) : si l'onglet A écrit `methodoState` pendant que l'onglet B est ouvert, la séquence d'écriture non atomique de 3 clés `localStorage` (`meftah_genz_dz_v2`, `kunz_genz_curriculum_v1`, `kunz_state_integrity_sha256_v1`) peut laisser un état incohérent détruit au prochain chargement.
8. **Qualité de la couche `etatEleve.ts` / `etatEleveRuntime.ts`** : vérifier si `etatEleve.ts` stocke des données en clair en parallèle des clés chiffrées et s'il existe une dérive entre les deux modèles de stockage.

---

## 5. Protocole Forensique & Format de Sortie
- Auditer chaque primitif cryptographique et chaque chemin de lecture/écriture disque et `localStorage`.
- Produire les constats `T03-01`… au format standard (Section 6), avec analyse explicite des risques de perte de données vs sécurité réelle.
