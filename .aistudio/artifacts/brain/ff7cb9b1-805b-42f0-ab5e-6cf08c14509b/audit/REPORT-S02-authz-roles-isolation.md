# RAPPORT D'AUDIT FORENSIQUE — TRANCHE 02 (MODE B)
## Autorisation, Matrice des Rôles & Isolation (Paywall & Contrôle d'Accès)

- **Date d'audit** : 2026-11-28
- **Couche** : Couche 1 — Sécurité & Frontières de Confiance (Prioritaire)
- **Méthodologie** : Protocole forensique en 7 étapes, Zéro Confiance Documentation, Traçage Bout-en-Bout Entrée → Sink
- **Verdict Global Tranche 02** : **BLOQUANT PRODUCTION**

---

## 1. Périmètre & Fichiers Lus (Code Exécutable Exclusivement)

| Fichier | Lignes lues | Responsabilité auditée dans S02 |
|---|---|---|
| `src/lib/subscriptionEngine.ts` | 1–744 (complet) | `verifiedServerGrants`, `registerServerVerifiedGrant`, `buildServerVerifiedSubscriptionState`, `isSubscriptionActive`, `isDomainUnlocked`, `isChapterUnlocked`, `isUnitUnlocked`, `validateSubscriptionTokenOnServer`, `ensureDomainUnlockedWithServer` |
| `server/securityEngine.ts` | 84–95, 589–807, 986–1069 | `FREE_CHAPTER_IDS`, `PAID_CHAPTER_DOMAIN_MAP`, `verifyEntitlementToken`, `verifyChapterAccess`, `revokeLicense` |
| `server.ts` | 247–258, 386–584, 735–792 | `requireAdminAuth`, `/api/entitlement/status`, `/api/entitlement/validate`, `/api/premium/chapters/:chapterId`, routes `/api/admin/*` |
| `src/App.tsx` | 489–507, 779–960 | Clamping d'abonnement, `handleCancelSubscription`, `handleChangeProgramScope`, `handleEnterLessonDomain`, `handleEnterTaalamDomain` |
| `src/components/SubscriptionSettingsModal.tsx` | 1–886 | Affichage des accès domaines/unités, onglet admin visible à tous, flux paiement/activation |
| `src/lib/subscriptionEngine.test.ts` | 1–251 (complet) | Couverture réelle du modèle de droits |

---

## 2. Matrice des Rôles & Invariants Reconstitués

### Rôles effectifs dans le code
| Rôle | Mode d'authentification | Ressources censées être autorisées | Ressources réellement atteignables |
|---|---|---|---|
| **Visiteur / Élève Gratuit** | Aucun (ou `student_session` auto-émise) | Domaine 1 unités `u1`, `u2`, `u3` uniquement ; routes publiques `/api/tts`, `/api/bac-predictions/search`, `/api/payments/submit`, `/api/entitlement/redeem` | **TOUT le contenu payant (`u4`, `u5`, Domaines 2 & 3) est embarqué dans le bundle JS client** ; de plus `u4`/`u5` ne sont pas clampés dans `App.tsx:492-505` ni lors de `handleCancelSubscription` (`:787`) |
| **Élève Abonné (1 200 DA)** | `Authorization: Bearer <student_entitlement>` + `X-Kunz-Device-Id` | Toutes les 11 unités (`u1..u5`, `d2-*`, `d3-*`) jusqu'au 30 juin | Idem, mais le serveur ne vérifie jamais `claims.domains` (toujours codé en dur `['d1','d2','d3']`) et la fraîcheur `validatedAtMs` n'est jamais vérifiée côté client |
| **Administrateur** | `Authorization: Bearer <admin_session>` | `/api/admin/dashboard`, `/api/admin/codes/generate`, `/api/admin/payments/:id/{approve,reject}`, `/api/admin/licenses/:id/revoke` | Protégé par `requireAdminAuth` (sauf prise de contrôle via `S01-F004`) |

---

## 3. Constats Forensiques

### `S02-F001` — Contournement architectural du paywall : 100 % du contenu payant (`u4`, `u5`, Domaines 2 & 3) est livré statiquement dans le bundle client sans contrôle serveur
- **Sévérité** : **CRITIQUE (P0)**
- **Catégorie** : Autorisation / Parité Client ↔ Serveur / Architecture Anti-Piratage
- **Preuve** :
  - `server.ts:554-583` (`GET /api/premium/chapters/:chapterId`) : la route protégée ne retourne **aucune donnée de cours, aucun QCM, aucune flashcard** — uniquement `{ authorized: true, domainId, expiresAtIso, licenseSeal }`.
  - L'intégralité des cours, QCM et exercices payants (`src/data/activeLessons.ts`, `src/quizCorpus/qcm1-d2a.ts`, `src/quizCorpus/qcm2-d3.ts`, `src/quizCorpus/qcm4-d2b.ts`, `src/data/bac2026Units.ts`) est compilée et servie publiquement dans le bundle Vite (`dist/assets/*.js`) à tout visiteur non authentifié.
- **Mécanisme** : Le contrôle d'accès serveur (`/api/entitlement/validate`, `/api/premium/chapters/:chapterId`) n'agit que comme un drapeau booléen consulté par le navigateur. Tout le contenu que le modèle économique (1 200 DA/an) prétend protéger est déjà téléchargé en clair sur le poste de l'utilisateur avant même la moindre vérification d'abonnement.
- **Impact réel** : Le contenu payant (8 unités sur 11) est extractible directement depuis les fichiers JS statiques ou accessible en modifiant le code client localement, sans jamais disposer d'une licence valide.
- **Remédiation minimale** : Déplacer les contenus payants (`u4`, `u5`, `d2-*`, `d3-*` : leçons, QCM, fiches) hors du bundle Vite dans un répertoire serveur privé (`server/premiumContent/`) et les servir exclusivement via `GET /api/premium/chapters/:chapterId` après vérification cryptographique de l'entitlement par `securityEngine.verifyChapterAccess`.
- **Test de régression** : Vérifier après `npm run build` qu'aucune chaîne exclusive aux chapitres `u4`/`u5`/`d2-*`/`d3-*` n'apparaît dans `dist/assets/*.js`, et que `GET /api/premium/chapters/d2-photo` renvoie `401` sans jeton et le contenu complet avec un jeton valide.

---

### `S02-F002` — Faille de clamping dans `App.tsx` : les chapitres payants du Domaine 1 (`u4` المناعة et `u5` الاتصال العصبي) ne sont pas verrouillés lors de la perte/absence d'abonnement
- **Sévérité** : **HAUTE (P1)**
- **Catégorie** : Autorisation / Parité App ↔ Règles Métier
- **Preuve** :
  - `src/lib/subscriptionEngine.ts:145-150, 317-325` : `FREE_TIER_CHAPTER_IDS = ['u1', 'u2', 'u3']` ; `u4` (Immunité) et `u5` (Communication nerveuse) sont des unités **payantes** appartenant au domaine `'d1'`.
  - `src/App.tsx:492-505` (effet de clamping global) :
    ```ts
    if (!isSubscriptionActive(subscriptionState)) {
      if (programScope.domainId !== 'd1') { ... }
      if (selectedLessonDomain !== 'd1') { ... }
      if (taalamUnitFilter === 'u6') { setTaalamUnitFilter('u1'); }
    }
    ```
  - `src/App.tsx:785-787` (`handleCancelSubscription`) :
    ```ts
    setTaalamUnitFilter((prev) => (prev === 'u6' ? 'u1' : prev));
    ```
- **Mécanisme** :
  1. Si `programScope` restauré depuis `localStorage` au démarrage est `{ domainId: 'd1', chapterId: 'u4' }` ou `'u5'`, la condition `programScope.domainId !== 'd1'` est **fausse**, donc `programScope` reste sur `u4`/`u5` même sans abonnement !
  2. Si un abonné consulte `u4` ou `u5` dans l'onglet « تعلّم » (`taalamUnitFilter`) puis voit sa licence révoquée ou annulée, `taalamUnitFilter` n'est réinitialisé que s'il vaut `'u6'` — jamais pour `'u4'` ou `'u5'`.
  3. De même, `selectedLessonChapter` n'est pas clampé tant que `selectedLessonDomain === 'd1'`.
- **Impact réel** : Contournement direct du verrouillage UI des unités payantes `u4` et `u5` (via `localStorage` de `programScope` ou après révocation de licence).
- **Remédiation minimale** : Dans `App.tsx:492-506` et `785-790`, vérifier `!isChapterUnlocked(programScope.chapterId, subscriptionState)` (pour `chapterId !== 'all_in_domain'`), `!isChapterUnlocked(selectedLessonChapter, subscriptionState)`, et `!isUnitUnlocked(taalamUnitFilter, subscriptionState)` (pour `taalamUnitFilter !== 'all'`).
- **Test de régression** : Extraire la fonction de clamping en helper pur et tester que pour `subscriptionState = free`, `{ domainId: 'd1', chapterId: 'u4' }`, `selectedLessonChapter = 'u5'`, et `taalamUnitFilter = 'u4'` sont tous ramenés à `'u1'`.

---

### `S02-F003` — Contournement logique via `chapterId: 'all_in_domain'` sur Domaine 1 + transition synchrone avant verdict async du `SecurityGuardian`
- **Sévérité** : **MOYENNE (P2)**
- **Catégorie** : Autorisation / Condition de course UI
- **Preuve** :
  - `src/App.tsx:821-824, 842-846` (`handleChangeProgramScope`) : lorsque `normalized = { domainId: 'd1', chapterId: 'all_in_domain' }`, `isLockedChapter` vaut `false` et `requiresPaidScope` vaut `false`.
  - `src/App.tsx:941-952` (`handleEnterTaalamDomain`) : appelle `handleChangeProgramScope(nextScope)` (qui exécute `defaultSecurityGuardian.wrap` de manière asynchrone sans `await` à `:862`) puis appelle **immédiatement** `setDomainDrillStep('chapters')` à `:951` avant le retour serveur.
- **Mécanisme** :
  1. Le scope `'all_in_domain'` sur `d1` n'est jamais considéré comme contenant des chapitres payants, permettant aux vues qui consomment `programScope.chapterId === 'all_in_domain'` d'agréger `u4`/`u5` sur `d1`.
  2. Dans `handleEnterTaalamDomain`, si le jeton d'un abonné a été révoqué côté serveur, la vue passe quand même à l'étape `'chapters'` pendant le vol réseau, exposant brièvement l'écran avant le rollback asynchrone.
- **Impact réel** : Désynchronisation d'état et exposition transitoire de vues payantes après révocation serveur.
- **Remédiation minimale** : Attendre (`await`) la résolution de `guardedScopeChange` avant de faire transiter `setDomainDrillStep('chapters')`, et filtrer explicitement les chapitres par `isChapterUnlocked(ch, subscriptionState)` lorsqu'on est en mode `'all_in_domain'`.
- **Test de régression** : Vérifier que lorsque le guardian rejette `handleChangeProgramScope`, `domainDrillStep` ne passe jamais à `'chapters'`.

---

### `S02-F004` — Incohérence d'autorisation dans `subscriptionEngine.ts` : champ `validatedAtMs` jamais vérifié (staleness infinie) + fonctions de registre publiquement exportées avec sceau prédictible
- **Sévérité** : **MOYENNE (P2)**
- **Catégorie** : Autorisation / Défense en profondeur
- **Preuve** :
  - `src/lib/subscriptionEngine.ts:58-75` : `registerServerVerifiedGrant` enregistre `validatedAtMs`, mais `isSubscriptionActive` (`:278-297`) ne vérifie **jamais** l'ancienneté de `grant.validatedAtMs` (seul `expiresAtMs` au 30 juin est contrôlé).
  - `src/lib/subscriptionEngine.ts:62, 483-500` : `registerServerVerifiedGrant` et `buildServerVerifiedSubscriptionState` sont publiquement exportées ; si `validationSeal` est omis, `:498` génère un sceau déterministe `seal_${input.entitlementId}_${input.expiresAtIso}` sans intervention serveur.
  - `server/securityEngine.ts:602, 744` : côté serveur, `claims.domains` est toujours fixé en dur à `['d1', 'd2', 'd3']` et ignoré lors de la vérification (`verifyEntitlementToken` retourne en dur `domains: ['d1', 'd2', 'd3']` à `:744` au lieu de lire les droits réels du record `license`).
- **Mécanisme** : Une fois qu'un élève a validé une seule fois son jeton dans un onglet ouvert, il peut révoquer ou se faire révoquer sa licence côté serveur : tant qu'il ne déclenche pas une action appelant `validateSubscriptionTokenOnServer`, `isSubscriptionActive` retourne `true` indéfiniment jusqu'au 30 juin (aucune expiration de cache de validation, ex. TTL 15 min).
- **Impact réel** : Révocation anti-piratage non propagée aux onglets déjà ouverts lors de la navigation locale entre unités.
- **Remédiation minimale** :
  1. Imposer un TTL de fraîcheur sur `grant.validatedAtMs` (ex. 15 minutes) dans `isSubscriptionActive` ou déclencher une re-validation périodique.
  2. Supprimer le fallback de sceau déterministe `:498` (exiger un `validationSeal` serveur obligatoire) et réserver les helpers de test à un module dédié ou interne.
  3. Persister `domains` sur `StoredLicenseRecord` et vérifier `license.domains` + `claims.domains` dans `verifyEntitlementToken` et `verifyChapterAccess`.
- **Test de régression** : Vérifier qu'un `grant` validé il y a plus de `MAX_GRANT_STALENESS_MS` force une re-validation serveur et que `buildServerVerifiedSubscriptionState` rejette l'absence de `validationSeal`.

---

### `S02-F005` — Absence de contrôle d'autorisation sur les endpoints IA coûteux (`/api/tts` et `/api/bac-predictions/search`)
- **Sévérité** : **HAUTE (P1)**
- **Catégorie** : Autorisation / Coût & Abus de Ressources
- **Preuve** :
  - `server.ts:794-898` (`POST /api/tts`) : aucun contrôle de session (`verifyStudentSessionToken`) ni d'entitlement (`verifyEntitlementToken`).
  - `server.ts:914-1063` (`POST /api/bac-predictions/search`) : appelle `gemini-4-hydrogen` avec outil payant `{ googleSearch: {} }` (`:976-989`) sans aucune authentification de session ni restriction d'accès.
- **Impact réel** : Tout acteur externe peut consommer le quota Gemini API et Google Search Grounding (facturé sur `GEMINI_API_KEY`) directement par appels HTTP anonymes (aggravé par `S04-F001`).
- **Remédiation minimale** : Exiger au minimum un jeton `student_session` valide (`verifyStudentSessionToken`) sur `/api/tts` et `/api/bac-predictions/search`, et limiter les requêtes par `sessionId` + IP réelle.
- **Test de régression** : Appeler `POST /api/bac-predictions/search` et `POST /api/tts` sans `Authorization: Bearer <student_session>` et vérifier une réponse `401`.

---

## 4. Exécution & Tests Vérifiés

Commande exécutée réellement :
```bash
npx --yes tsx --test src/lib/subscriptionEngine.test.ts server/securityEngine.test.ts
```
**Résultat observé** :
- `src/lib/subscriptionEngine.test.ts` : **5/5 tests passés** (`ok 15` à `ok 19`, ~127 ms)
- `server/securityEngine.test.ts` : **5/5 tests passés** (`ok 1` à `ok 5`)
- **Total exécuté pour S02** : **10/10 PASS**, 0 échec.

---

## 5. Audit des Tests (Anti-Tautologie)

| Test existant | Ce qu'il prétend vérifier | Défaut structurel / angle mort réel |
|---|---|---|
| `src/lib/subscriptionEngine.test.ts:126-133` | Activation serveur vérifiée | Appelle directement `buildServerVerifiedSubscriptionState(...)` **sans fournir `validationSeal`** (`:126-133`), prouvant que le fallback prédictible `:498` est utilisé par le test lui-même ! |
| `src/lib/subscriptionEngine.test.ts:188-250` | Validation serveur stricte | Mocke entièrement `fetchImpl` avec des objets JSON statiques ; ne teste jamais `server.ts` ni le fait que `GET /api/premium/chapters/:chapterId` ne sert aucun contenu (`S02-F001`). |
| `src/App.tsx:492-505` | Clamping des unités verrouillées | **Aucun test** ne couvre l'effet de clamping dans `App.tsx`, laissant passer l'oubli total de `u4` et `u5` (`S02-F002`). |

---

## 6. Passe 2 — Angles Morts (Adversarial Review)

1. **IDOR sur `/api/admin/payments/:id/approve|reject` et `/api/admin/licenses/:id/revoke`** : Un seul rôle admin global existe (pas de multi-tenant). Les paramètres `:id` sont recherchés par égalité stricte (`===`) dans les tableaux mémoire : pas d'IDOR inter-admin, mais aucune journalisation d'audit (qui a approuvé/révoqué quoi, quand, depuis quelle IP).
2. **Exposition de l'onglet « الإدارة » à tous les élèves (`SubscriptionSettingsModal.tsx:429-443`)** : Tout élève voit le bouton d'accès admin dans la modale d'abonnement ; tant que `S01-F004` existe, cela rend l'interface de prise de contrôle immédiatement découvrable.
3. **Validation `targetDomainId` dans `/api/entitlement/validate` (`server.ts:473-485`)** : Si un client envoie `targetChapterId: 'u4'` sans `targetDomainId`, `:439-455` vérifie correctement `verifyChapterAccess`. En revanche, si le client envoie `targetChapterId: 'u1'` (gratuit) sans jeton, `:440-445` retourne `authorized: true` puis `:457-471` renvoie `401` sur `verifyEntitlementToken` (comportement incohérent mais fail-closed).

---

## 7. Plan de Remédiation Priorisé & Verdict

- **P0 (Bloquant mise en production)** :
  1. `S02-F001` : Sortir le contenu payant (`u4`, `u5`, Domaines 2 & 3) du bundle JS client et le livrer uniquement via `/api/premium/chapters/:chapterId` authentifié.
- **P1 (Haute priorité)** :
  2. `S02-F002` : Corriger le clamping dans `App.tsx:492-506` et `:787` pour inclure `u4` et `u5`.
  3. `S02-F005` : Protéger `/api/tts` et `/api/bac-predictions/search` par `verifyStudentSessionToken`.
- **P2 (Durcissement)** :
  4. `S02-F003` : Rendre `handleEnterTaalamDomain` réellement asynchrone sur le verdict Guardian et filtrer `'all_in_domain'` selon `isChapterUnlocked`.
  5. `S02-F004` : Ajouter un TTL de fraîcheur sur `verifiedServerGrants`, supprimer le sceau fallback déterministe, et vérifier `license.domains` dynamiquement côté serveur.

### Verdict Tranche 02 : **BLOQUANT PRODUCTION**
Le paywall est contournable au niveau architectural (tout le contenu payant est dans le bundle client, `S02-F001`) et deux unités payantes (`u4`/`u5`) échappent au clamping UI dans `App.tsx` (`S02-F002`).
