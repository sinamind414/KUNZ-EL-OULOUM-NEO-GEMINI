# Tranche 02 — Autorisation, Matrice des Rôles & Isolation Multi-Tenant

- **Couche** : Couche 1 — Sécurité & Frontières de Confiance *(Exécuter en priorité)*
- **Rôle** : Chercheur en Sécurité Applicative (Red Team) & Principal Software Engineer
- **Mode cible** : **MODE B** (Exécution autonome — zéro modification du code produit)

---

## 1. Propriété Exclusive (Périmètre)

### Fichiers exclusifs
- `src/lib/subscriptionEngine.ts` (744L)
- `src/components/AdminSecurityPanel.tsx`
- `src/components/SubscriptionSettingsModal.tsx`

### Symboles exclusifs dans fichiers partagés
- `server/securityEngine.ts` :
  - `FREE_CHAPTER_IDS`, `PAID_CHAPTER_DOMAIN_MAP` (`:84-94`)
  - `generateOfficialActivationCode` (`:550-587`), `issueEntitlementToken` (`:589-607`), `redeemActivationCode` (`:609-690`), `verifyEntitlementToken` (`:692-747`), `verifyChapterAccess` (`:749-806`), `revokeLicense` (`:986-996`)
- `server.ts` :
  - `/api/entitlement/redeem`, `/api/entitlement/validate`, `/api/entitlement/status`, `/api/premium/chapters/:chapterId` (`:365-583`)
  - `/api/admin/dashboard`, `/api/admin/codes/generate`, `/api/admin/licenses/:id/revoke` (`:745-792`)
- `src/App.tsx` :
  - Clamping d'accès payant au boot (`:219-249`) et effet réactif de verrouillage (`:489-506`)

## 2. Hors Périmètre (Exclusions Strictes)
- Authentification admin/session & crypto tokens → **Tranche 01**
- Chiffrement localStorage & écriture `licenses.json` → **Tranche 03**
- Rate-limiting & CSRF → **Tranche 04**
- Cycle de vie paiement (`submit`/`approve`/`reject`/`status`) → **Tranche 06**

## 3. Tests à Auditer (Anti-Tautologie)
- `server/securityEngine.test.ts` (`:12-103` : vérifier s'il teste la parité réelle entre chapitres gratuits/payants serveur vs client, notamment `u4`, `u5`, `u6`, `d2-bilan`, `d3-struct`)
- `src/lib/subscriptionEngine.test.ts` (vérifier si les tests valident réellement l'impossibilité d'accéder aux contenus payants déjà présents dans le bundle client)

---

## 4. Hypothèses Techniques Ancrées (à Prouver ou Réfuter par le Code)

1. **Contournement architectural du paywall (tout le contenu payant est livré dans le bundle SPA)** (`server.ts:554-583`, `src/data/activeLessons.ts`, `src/quizCorpus/qcm1-d2a.ts`, `qcm2-d3.ts`, `qcm4-d2b.ts`) : `/api/premium/chapters/:chapterId` ne renvoie que `{ authorized: true, domainId, expiresAtIso, licenseSeal }` sans servir le texte des leçons ni les QCM. Vérifier si un utilisateur non payant peut lire l'intégralité des Domaines 2, 3 et des unités `u4`/`u5` directement depuis les chunks JS téléchargés.
2. **Incohérence de parité d'accès entre `isDomainUnlocked`, `isChapterUnlocked`, `isUnitUnlocked` et `App.tsx:492-505`** (`src/lib/subscriptionEngine.ts:143-150, 299-325`, `src/App.tsx:492-505`) :
   - `FREE_TIER_DOMAIN_IDS` contient `'d1'` (`subscriptionEngine.ts:143`), donc `isDomainUnlocked('d1', freeState)` retourne **`true`** même si `u4` (Immunité) et `u5` (Communication nerveuse) dans `d1` sont payants (`FREE_TIER_CHAPTER_IDS = ['u1', 'u2', 'u3']`).
   - Dans `src/App.tsx:493-504`, l'effet de clamping ne remet à zéro `programScope` que si `programScope.domainId !== 'd1'` — il **ne reclamp pas** `programScope.chapterId` si celui-ci vaut `'u4'` ou `'u5'`, ni `selectedLessonChapter` (`:498-501`), ni `taalamUnitFilter` pour `'u4'`/`'u5'` (il ne vérifie que `'u6'` à la ligne 502) !
3. **Divergence de la liste des chapitres payants entre serveur et client** (`server/securityEngine.ts:84-94` vs `src/data/nationalProgramData.ts`) : vérifier que chaque `ProgramChapterId` de `nationalProgramData.ts` existe exactement dans `FREE_CHAPTER_IDS` ou `PAID_CHAPTER_DOMAIN_MAP` côté serveur (sinon `404 unknown_chapter` bloquant même un abonné payant).
4. **Validation client contournable via `buildServerVerifiedSubscriptionState`** (`src/lib/subscriptionEngine.ts:62-75, 483-518`) : `registerServerVerifiedGrant` et `buildServerVerifiedSubscriptionState` sont **exportés publiquement** dans le module client ; vérifier si un composant ou un chemin d'appel peut les invoquer sans réponse serveur vérifiée (et noter le fallback déterministe `seal_${input.entitlementId}_${input.expiresAtIso}` à la ligne 498 !).
5. **Absence de contrôle d'accès par filière/domaine fin dans `verifyEntitlementToken`** (`server/securityEngine.ts:602, 744`) : les domaines sont codés en dur à `['d1', 'd2', 'd3']` et `claims.domains` n'est jamais contrôlé dans `verifyEntitlementToken` (`:692-747`), créant un risque si des offres par domaine sont ajoutées.
6. **Contournement de `maxDevices` par clonage de `kunz_device_anchor_v1`** (`server/securityEngine.ts:668-680`, `src/lib/entitlementClient.ts:84-94`) : l'empreinte d'appareil dépend d'une valeur `localStorage` lisible/copiable (`kunz_device_anchor_v1`) + User-Agent générique ; évaluer la limite réelle du contrôle anti-partage.
7. **Absence de séparation des rôles Admin (mono-superadmin)** (`server.ts:745-792`, `server/securityEngine.ts:423-440`) : un seul mot de passe global autorise simultanément la génération illimitée de codes gratuits, l'approbation de paiements et la révocation de licences, sans journal d'audit horodaté ni attribution d'opérateur.
8. **Révocation d'une licence ne révoque pas immédiatement les sessions ou caches client si l'utilisateur reste dans la même vue** (`src/App.tsx:489-506`, `src/lib/subscriptionEngine.ts:58-75`) : `verifiedServerGrants` en mémoire client ne vérifie jamais son ancienneté (`validatedAtMs` est stocké à la ligne 73 mais **jamais lu** dans `isSubscriptionActive` `:278-297` !).
9. **Exposition de la table complète des licences/paiements via `/api/admin/dashboard` sans filtrage de périmètre** (`server/securityEngine.ts:998-1068`) : vérifier quels champs sont exposés au client admin (ex. `payerLabel`, `receiptSummary`, `transactionRef`) et s'il existe une fuite de `codeHash` ou `claimSecretHash`.

---

## 5. Protocole Forensique & Format de Sortie
- Tracer chaque matrice d'autorisation de bout en bout (UI ↔ Client State ↔ API Express ↔ `ServerSecurityEngine`).
- Produire les constats `T02-01`… au format standard (Section 6), incluant la matrice de parité `Chapitre/Unité × Client × Serveur`.
