# RAPPORT D'AUDIT FORENSIQUE — TRANCHE 08
## Modèle de Données, Contraintes, Fuseaux Horaires & Intégrité Référentielle

- **Périmètre** : `server/securityEngine.ts` (schéma JSON, IDs, pagination, dates), `src/lib/subscriptionEngine.ts` (dates saison BAC & formatage), `src/utils/dayKey.ts`, `src/utils/profilErreurs.ts`, `src/lib/bacCountdown.ts`, `src/lib/weeklyReviewAnalytics.ts`, `src/lib/radarStats.ts`, `src/lib/wilayaLeaderboard.ts`, `src/data/nationalProgramData.ts`, `src/data/roadmap100Days.ts`, `src/data/roadmap_21days.json`, `src/data/drills_payload.json`, `src/data/checklists.json`, `src/data/morafikBacSubjects.ts`, `src/lib/cahierCorpus.ts`, `src/lib/curriculumEngine.ts`
- **Mode** : Lecture seule (MODE B — Zéro confiance documentation, preuves exécutables)
- **Date d'audit** : 2026-11-28

---

## 1. Résumé Exécutif & Verdict

| Indicateur | Valeur |
|---|---|
| **Verdict global** | **FAIL** |
| **Constats P0 (Critiques)** | 1 (`S08-F001`) |
| **Constats P1 (Élevés)** | 3 (`S08-F002` à `S08-F004`) |
| **Constats P2 (Moyens)** | 2 (`S08-F005`, `S08-F006`) |
| **Constats P3 (Mineurs)** | 0 |

**Synthèse** :
1. **P0 Accès éternel sur date corrompue** : `server/securityEngine.ts:723` évalue `now.getTime() > new Date(license.expiresAtIso).getTime()` sans vérifier `Number.isNaN`. Toute chaîne ISO malformée rend la comparaison `false` et **contourne définitivement l'expiration de licence**.
2. **P1 Troncature silencieuse du dashboard Admin** : `getAdminDashboardSnapshot()` coupe à `.slice(0, 60)` sans `total`, `hasMore` ni pagination — le 61e paiement en attente disparaît totalement de l'interface d'approbation.
3. **P1 Bug fuseau horaire Algérie (`UTC+1`) confirmé empiriquement** : l'expiration fixée à `2027-06-30T23:59:59.000Z` s'affiche **`2027/07/01`** en Algérie (`Africa/Algiers`), contredisant le libellé contractuel `30 جوان 2027` sur le même écran.
4. **P1 Collision d'IDs paiement sur 24 bits** : `requestId` est généré par `crypto.randomBytes(3)` (16,7 M valeurs, seuil des anniversaires ~4 096 demandes) sans aucun contrôle d'unicité — `Array.find()` approuverait ou réclamerait la mauvaise demande.
5. **Intégrité référentielle des contenus** : auditée exhaustivement par script — `0` drill manquant sur 100 jours et 21 jours, `0` chapitre invalide dans `ROADMAP_100_DAYS` et `MORAFIK_MOCK_SUBJECTS`, `PAID_CHAPTER_DOMAIN_MAP` serveur aligné sur les 8 chapitres payants ; mais 3 schémas d'identifiants d'unités parallèles coexistent (`u1..u5/d2-*/d3-*`, `u1..u6`, `1..11`) avec un fort risque de dérive.

---

## 2. Couverture Vérifiée & Exécutions Réelles

| Artefact / Commande | Portée | Résultat verbatim |
|---|---|---|
| `TZ=Africa/Algiers npx --yes tsx -e "... formatArabicShortDate(computeBacSeasonExpiry(...).toISOString()) ..."` | Vérification fuseau horaire Algérie (`UTC+1`) | `{ iso: '2027-06-30T23:59:59.000Z', formattedAlgiers: '2027/07/01', tz: 'Africa/Algiers' }` |
| Script d'intégrité référentielle croisée (`ROADMAP_100_DAYS`, `roadmap_21days.json`, `DRILL_MAP`, `CHECKLISTS`, `PROGRAM_CHAPTERS`, `BAC_UNITS`, `MORAFIK_MOCK_SUBJECTS`, `CAHIER_FLASHCARDS`, `CAHIER_QCM`, `PAID_CHAPTER_DOMAIN_MAP`) | 100 % des clés étrangères inter-fichiers | `roadmap100Count: 100`, `roadmap21Count: 21`, `drillsCount: 30`, `checklistsCount: 7`, `r100MissingDrillsCount: 0`, `r100InvalidChaptersCount: 0`, `r21MissingDrillsCount: 0`, `morafikInvalidCh: []`, sentinelles intentionnelles `DYNAMIC_LOWEST_2` aux jours 96, 99 (100j) et jour 20 (21j) |
| `npx --yes tsx --test src/lib/nationalProgram.test.ts src/lib/ministryProgressionData.test.ts src/lib/cahierCorpus.test.ts src/lib/bacCountdown.test.ts ...` | Tests modèles & données Couche 2 | `exit code 0` — inclus dans `92/92` tests passés |

---

## 3. Constats Détaillés

### S08-F001 — `expiresAtIso` malformé confère un accès payant éternel côté serveur (`NaN` comparison fail-open)
- **Sévérité** : `P0`
- **Catégorie** : Contraintes de données / Sécurité de validation temporelle
- **Preuves `fichier:ligne`** :
  - `server/securityEngine.ts:261-269` : `loadStore()` désérialise le JSON sans valider le schéma des enregistrements ni la validité ISO des horodatages.
  - `server/securityEngine.ts:723` :
    ```ts
    if (now.getTime() > new Date(license.expiresAtIso).getTime()) { ... }
    ```
  - Si `license.expiresAtIso` est vide, corrompu ou non-ISO (ex. édition manuelle, bug d'import, corruption), `new Date(license.expiresAtIso).getTime()` renvoie **`NaN`**. En JavaScript, `now.getTime() > NaN` vaut systématiquement **`false`** → la licence n'est **jamais** considérée comme expirée (fail-open permanent), à l'inverse du client (`src/lib/subscriptionEngine.ts:294`) qui, lui, protège bien contre `Number.isNaN(expiresMs)`.
- **Impact** : Contournement silencieux et permanent de la date d'expiration de licence en cas de donnée malformée côté serveur.
- **Remédiation** : Écrire un helper strict côté serveur :
  ```ts
  const expMs = Date.parse(license.expiresAtIso);
  if (!Number.isFinite(expMs) || now.getTime() > expMs) { /* expired / fail-closed */ }
  ```
  Et valider le schéma complet de chaque entrée dans `loadStore()`.

---

### S08-F002 — Troncature silencieuse `.slice(0, 60)` du tableau de bord Admin (perte de visibilité des paiements)
- **Sévérité** : `P1`
- **Catégorie** : Modèle de requêtes / Pagination absente
- **Preuves `fichier:ligne`** :
  - `server/securityEngine.ts:1041` et `:1055` (`getAdminDashboardSnapshot`) : tronque silencieusement les listes `licenses` et `paymentRequests` à `.slice(0, 60)` sans exposer `totalCount`, `hasMore`, ni paramètres `offset`/`cursor` ou filtre par statut (`pending` uniquement).
- **Impact** : Dès qu'une campagne BAC dépasse 60 paiements historiques ou simultanés (pic de révisions mai–juin), les anciens ou nouveaux tickets (selon l'ordre de tri) disparaissent silencieusement de l'interface d'administration — des élèves ayant payé 1 200 DZD restent bloqués indéfiniment sans que l'admin puisse même voir leur reçu.
- **Remédiation** : Ajouter une vraie pagination (`limit`, `cursor`/`offset`, `total`, `hasMore`) et trier/filtrer prioritairement `status === 'pending'` dans un onglet dédié non tronqué.

---

### S08-F003 — Décalage d'un jour sur la date d'expiration en fuseau horaire Algérie (`Africa/Algiers`, UTC+1)
- **Sévérité** : `P1`
- **Catégorie** : Fuseaux horaires (`UTC` vs `Local`) / Contradiction UI contractuelle
- **Preuves `fichier:ligne`** :
  - `server/securityEngine.ts:101-116` et `src/lib/subscriptionEngine.ts:256-271` (`computeBacSeasonExpiry`) fixent la fin de saison BAC à `Date.UTC(targetYear, 5, 30, 23, 59, 59, 0)` (`2027-06-30T23:59:59.000Z`).
  - `src/lib/subscriptionEngine.ts:273-276` (`getBacSeasonExpiryLabelAr`) affiche le libellé marketing en dur **`30 جوان 2027`** (en utilisant `getUTCFullYear()`).
  - Or `src/lib/subscriptionEngine.ts:707-715` (`formatArabicShortDate`) extrait l'année, le mois et le jour via les méthodes **locales** `getFullYear()`, `getMonth()`, `getDate()`. En Algérie (`Africa/Algiers`, `UTC+1` toute l'année), `2027-06-30T23:59:59.000Z` correspond au **`2027-07-01 00:59:59 CET`** !
- **Preuve exécutée (verbatim)** :
  ```text
  TZ=Africa/Algiers:
  {
    iso: '2027-06-30T23:59:59.000Z',
    formattedAlgiers: '2027/07/01',
    tz: 'Africa/Algiers'
  }
  ```
- **Impact** : Tous les utilisateurs en Algérie (100 % du public cible) voient simultanément « ينتهي في 30 جوان 2027 » dans l'offre et **`2027/07/01`** sur leur reçu/badge d'abonnement, tandis que l'expiration effective survient à `00:59:59` heure d'Alger le 1er juillet.
- **Remédiation** : Fixer l'expiration à minuit heure d'Alger (`2027-06-30T22:59:59.000Z` = `23:59:59 UTC+1`) et/ou formater explicitement en `Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Algiers' })` (ou méthodes UTC cohérentes).

---

### S08-F004 — Collision probable sur `requestId` 24 bits sans contrôle d'unicité (`server/securityEngine.ts`)
- **Sévérité** : `P1`
- **Catégorie** : Contrainte d'unicité / Entropie des clés primaires
- **Preuves `fichier:ligne`** :
  - `server/securityEngine.ts:836-839` :
    ```ts
    const requestId = `PAY-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    ```
  - 3 octets = 24 bits = `16 777 216` valeurs possibles. D'après le paradoxe des anniversaires, la probabilité de collision dépasse 50 % dès ~4 800 demandes de paiement (largement atteignable sur une saison BAC nationale).
  - Aucune boucle de vérification d'unicité n'est exécutée avant insertion. Les opérations ultérieures (`approvePaymentRequest`, `checkAndClaimPaymentRequest`) utilisent `.find((r) => r.id === requestId)` et agiraient donc sur le **premier** paiement homonyme (potentiellement un autre élève).
- **Remédiation** : Utiliser `crypto.randomUUID()` (122 bits d'entropie) ou a minima 8 octets (`randomBytes(8)`) + contrôle d'unicité explicite avant insertion.

---

### S08-F005 — Fragmentation de 6 conventions de dates/fuseaux horaires différentes dans le client
- **Sévérité** : `P2`
- **Catégorie** : Cohérence temporelle / Bugs aux frontières de minuit
- **Preuves `fichier:ligne`** :
  - `src/utils/dayKey.ts:39-46` (`ecartEnJours`) : minuit **local** (`new Date(y, m-1, d)`).
  - `src/lib/methodoEngine.ts:443-445` & `src/lib/radarStats.ts:159,166` : minuit **UTC** (`new Date(`${iso}T00:00:00Z`)`) appliqué à des dates générées en **local** (`todayIsoLocal`).
  - `src/lib/weeklyReviewAnalytics.ts:85,154` : midi **local** (`new Date(y, m-1, d, 12, 0, 0)`).
  - `src/lib/wilayaLeaderboard.ts:156` : minuit **local** pour la fenêtre hebdomadaire (dimanche→samedi).
  - `src/lib/bacCountdown.ts:55` : `Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())` (composants locaux injectés dans `Date.UTC`).
  - `src/utils/profilErreurs.ts:144,290` : horodatage **UTC complet** (`toISOString()`) trié par `.localeCompare()` (sensible à la casse/longueur si le format varie ou si une entrée legacy est stockée sans millisecondes).
- **Impact** : Comportements incohérents entre minuit et 01h00 heure d'Alger (période typique des révisions nocturnes « Night Owl »), ainsi que pour les utilisateurs résidant dans des fuseaux horaires à changement d'heure (DST, diaspora en France/Europe), où `Math.round(diffMs / 86_400_000)` sur minuit local peut dériver lors des passages heure d'hiver/été.
- **Remédiation** : Centraliser tous les calculs de dates calendaires (`YYYY-MM-DD`) dans `src/utils/dayKey.ts` en utilisant systématiquement `Date.UTC(y, m - 1, d)` pour les différences de jours (immunisé contre le DST) et un seul `todayIsoLocal(now)` ; trier `profilErreurs` par `Date.parse(b.date) - Date.parse(a.date)`.

---

### S08-F006 — Coexistence de 3 schémas d'identifiants de chapitres/unités non normalisés (`u1..u5/d2-*/d3-*` vs `u1..u6` vs `1..11`)
- **Sévérité** : `P2`
- **Catégorie** : Modèle de données / Maintenance & Risque de dérive référentielle
- **Preuves `fichier:ligne`** :
  - **Schéma A (11 chapitres officiels)** : `src/data/nationalProgramData.ts:9-20` (`'u1'|'u2'|'u3'|'u4'|'u5'|'d2-photo'|'d2-resp'|'d2-bilan'|'d3-plates'|'d3-earth'|'d3-struct'`), utilisé par `ROADMAP_100_DAYS`, `MORAFIK_MOCK_SUBJECTS`, `server/securityEngine.ts` (`PAID_CHAPTER_DOMAIN_MAP` couvrant exactement les 8 chapitres payants `u4..d3-struct`).
  - **Schéma B (6 unités legacy)** : `src/lib/curriculumEngine.ts` (`BAC_UNITS`: `['u1','u2','u3','u4','u5','u6']`, où `u6` agrège tout le Domaine 2 et exclut entièrement le Domaine 3 Géologie).
  - **Schéma C (11 entiers)** : `src/lib/cahierCorpus.ts` (`CAHIER_FLASHCARDS`, `CAHIER_QCM` indexés par `unitId: 1..11`).
  - **Fichier hérité parallèle** : `src/data/roadmap_21days.json` (21 jours) coexiste avec `src/data/roadmap100Days.ts` (100 jours) et impose des tables de correspondance ad hoc dans `methodologyLabEngine.ts`.
- **État actuel de l'intégrité référentielle (vérifié par script)** :
  - `ROADMAP_100_DAYS` (100 jours) : **0** `drill_id` manquant, **0** `chapterId` invalide (`2` sentinelles intentionnelles `DYNAMIC_LOWEST_2` aux jours 96 et 99, bien gérées par `methodoEngine.ts`).
  - `roadmap_21days.json` (21 jours) : **0** `drill_id` manquant (`1` sentinelle `DYNAMIC_LOWEST_2` au jour 20).
  - `MORAFIK_MOCK_SUBJECTS` : **0** `chapterId` invalide.
  - `server/securityEngine.ts` `PAID_CHAPTER_DOMAIN_MAP` : **8/8** chapitres payants correctement mappés à leur domaine.
- **Impact** : Bien que les références actuelles soient intègres, cette triple modélisation crée déjà des bugs indirects (`App.tsx:502` recadre `taalamUnitFilter === 'u6'` sans couvrir `u4`/`u5`, `curriculumEngine` ignore la géologie D3) et rend chaque ajout de contenu sujet à erreur.
- **Remédiation** : Convergence progressive vers `ProgramChapterId` unique (11 chapitres) avec un seul adaptateur typé strictement si une rétrocompatibilité `localStorage` (`u6` / `1..11`) est conservée.

---

## 4. Audit Anti-Tautologie des Tests (Tranche 08)

| Fichier de test | Assertions réelles | Angles morts majeurs |
|---|---|---|
| `src/lib/nationalProgram.test.ts`, `ministryProgressionData.test.ts`, `cahierCorpus.test.ts` | Vérifient la cohérence structurelle interne des tableaux de données | Aucun test croisé de parité entre `PAID_CHAPTER_DOMAIN_MAP` serveur (`server/securityEngine.ts`) et `FREE_TIER_CHAPTER_IDS` client (`subscriptionEngine.ts`) |
| `src/lib/bacCountdown.test.ts` | Exécuté dans la TZ système du CI | Aucun test sous `TZ=Africa/Algiers` vérifiant `formatArabicShortDate(computeBacSeasonExpiry(...))` → `S08-F003` totalement invisible ! |
| `server/securityEngine.ts` | **0 test** sur `expiresAtIso` invalide (`NaN`), collision `requestId` ou `> 60` entrées admin | Laisse passer `S08-F001`, `S08-F002` et `S08-F004` |

---

## 5. Passe 2 — Chasse Adversariale aux Angles Morts

1. **`validatePaymentInput` accepte les cartes Edahabia expirées (`subscriptionEngine.ts:413-418`)** : la regex `/^(0[1-9]|1[0-2])\/(\d{2})$/` vérifie uniquement le format syntaxique `MM/YY` mais **jamais** si la date est dans le passé (`01/20` est accepté comme valide).
2. **Tri lexicographique des horodatages dans `profilErreurs.ts:290`** : `b.date.localeCompare(a.date)` repose sur l'hypothèse fragile que chaque entrée conserve un format ISO UTC strict identique ; toute entrée sans millisecondes ou avec décalage `+01:00` fausse l'ordre chronologique.

---

## 6. Plan de Remédiation Priorisé

1. **[P0 — Bloquant Prod]** Rendre la vérification d'expiration fail-closed (`!Number.isFinite(expMs)`) et valider le schéma des enregistrements au chargement dans `server/securityEngine.ts` (`S08-F001`).
2. **[P1 — Avant mise en prod]** Remplacer `.slice(0, 60)` par une pagination serveur complète + filtre `pending` (`S08-F002`).
3. **[P1 — Avant mise en prod]** Corriger le fuseau d'expiration/affichage Algérie (`Africa/Algiers`) pour éliminer le décalage `30 juin → 1er juillet` (`S08-F003`).
4. **[P1 — Avant mise en prod]** Passer `requestId` sur `crypto.randomUUID()` (ou ≥ 64 bits + vérification d'unicité) (`S08-F004`).
5. **[P2 — Court terme]** Unifier tous les utilitaires de dates dans `src/utils/dayKey.ts` (DST-safe), trier `profilErreurs` par timestamp numérique, valider la date d'expiration Edahabia, et converger vers un schéma d'IDs de chapitres unique (`S08-F005`, `S08-F006`).
