# Tranche 08 — Modèle de Données, Contraintes, Fuseaux Horaires & Intégrité Référentielle

- **Couche** : Couche 2 — Logique Métier, Calculs & Intégrité Transactionnelle
- **Rôle** : Architecte Base de Données / Modèle de Données & Staff QA
- **Mode cible** : **MODE B** (Exécution autonome — zéro modification du code produit)

---

## 1. Propriété Exclusive (Périmètre)

### Fichiers exclusifs (31 fichiers)
- `src/types.ts`, `src/unitCatalog.ts`, `src/lessonData.ts`, `src/knowledgeCards.ts`, `src/methodologyKnowledge.ts`, `src/studyGuide.ts`
- `src/utils/dayKey.ts`, `src/utils/profilErreurs.ts`, `src/utils/historiqueChat.ts`, `src/utils/prioriteChat.ts`
- `src/data/nationalProgramData.ts`, `src/data/curriculumOfficial.ts`, `src/data/ministryProgressionData.ts`, `src/data/roadmap100Days.ts`, `src/data/programSequence.ts`, `src/data/unitLessonSequences.ts`, `src/data/unitOpenings.ts`, `src/data/lessonChapterSplit.ts`, `src/data/lessonModes.ts`, `src/data/revisionPlan.ts`, `src/data/manuelErrata.ts`, `src/data/errorTaxonomy.ts`, `src/data/miftahSpec.ts`, `src/data/index.ts`
- `src/data/roadmap_21days.json`, `src/data/checklists.json`, `src/data/drills_payload.json`, `src/data/bac_svt_genz.json`
- `src/data/cahier/methodologie.json`, `src/data/cahier/respiration.json`, `src/data/cahier/unites.json`

### Symboles exclusifs dans fichiers partagés
- `server/securityEngine.ts` :
  - Schémas `StoredLicenseRecord` / `StoredPaymentRequest` (`:12-44`)
  - Calcul de date saisonnière `computeServerBacSeasonExpiry` (`:97-116`)
  - Snapshot admin & troncature `getAdminDashboardSnapshot` (`:998-1068`)

## 2. Hors Périmètre (Exclusions Strictes)
- Sécurité du fichier `licenses.json` → **Tranche 03**
- Formules numériques de scoring → **Tranche 05**
- Code mort / typage strict général → **Tranche 16**

## 3. Tests à Auditer (Anti-Tautologie)
- `src/lib/nationalProgram.test.ts`, `src/lib/ministryProgressionData.test.ts`, `src/lib/cahierCorpus.test.ts`
- **Alerte couverture** : `src/utils/dayKey.ts`, `src/utils/profilErreurs.ts`, `src/utils/historiqueChat.ts`, `src/utils/prioriteChat.ts` n'ont **aucun test unitaire**.

---

## 4. Hypothèses Techniques Ancrées (à Prouver ou Réfuter par le Code)

1. **Troncature silencieuse à 60 entrées dans `getAdminDashboardSnapshot`** (`server/securityEngine.ts:1041, 1055`) : `licenses.slice(0, 60)` et `paymentRequests.slice(0, 60)` tronquent sans aucun champ `total`, `hasMore` ni pagination. Si 61 paiements arrivent en période de rush BAC (mai–juin), le 61e (le plus ancien encore `pending`) devient totalement invisible et impossible à approuver depuis le panneau Admin !
2. **Incohérence de fuseau horaire UTC vs heure locale Algérie (`Africa/Algiers`, UTC+1)** :
   - `server/securityEngine.ts:101-116` (`computeServerBacSeasonExpiry`) et `src/lib/subscriptionEngine.ts:256-271` calculent l'expiration en **UTC** (`30 juin 23:59:59 UTC`, soit le 1er juillet à 00:59:59 en Algérie), mais `formatArabicShortDate` (`subscriptionEngine.ts:707-715`) utilise `parsed.getFullYear()/getMonth()/getDate()` en **heure locale** — un élève en Algérie (`UTC+1`) verra donc affiché **`2027/07/01`** au lieu de `30 جوان 2027` !
   - Comparer `todayIsoLocal` (`methodoEngine.ts`), `dayKey.ts` et `getCurrentWeekWindow` (`wilayaLeaderboard.ts`) : vérifier les écarts autour de minuit local vs UTC (`toISOString().slice(0, 10)`).
3. **Collision potentielle d'IDs courts sur les paiements et références** (`server/securityEngine.ts:565, 836-839`) : `requestId` utilise `crypto.randomBytes(3)` (seulement 24 bits = 16,7M de valeurs → paradoxe des anniversaires dès ~4 000 requêtes/an) sans aucune vérification d'unicité dans `this.store.paymentRequests` ! En cas de collision, `approvePaymentRequest` (`.find()`) modifierait la mauvaise demande.
4. **Absence de contrainte d'unicité sur `codeHash` ou `transactionRef`** (`server/securityEngine.ts:550-587, 843-861`) : rien n'empêche deux demandes de paiement soumises avec le même numéro de reçu CCP/RIP d'exister et d'être approuvées indépendamment.
5. **Intégrité référentielle entre les corpus JSON et TypeScript** (`src/data/roadmap_21days.json`, `src/data/roadmap100Days.ts`, `src/data/drills_payload.json`, `src/data/checklists.json`, `src/data/nationalProgramData.ts`) : vérifier que chaque `drill_id` référencé dans `ROADMAP_100_DAYS` et `roadmap_21days.json` existe dans `drills_payload.json`, que chaque `target_checklist` existe dans `checklists.json`, et que chaque `chapterId` correspond entre `nationalProgramData.ts`, `unitCatalog.ts`, `server/securityEngine.ts:84-94` et `cahier/unites.json`.
6. **Dérive d'identifiants d'unités (`u1..u6` vs `1..12` vs `d2-photo`, `d3-plates`)** (`src/data/nationalProgramData.ts`, `src/unitCatalog.ts`, `src/lib/gamificationEngine.ts:531-537`) : tracer les 3 systèmes d'identifiants coexistant dans l'app et vérifier où des unités du Domaine 2 ou 3 tombent silencieusement en fallback `'u1'` (ex. `gamificationEngine.ts:613`).
7. **Compatibilité ascendante et désérialisation non validée de `licenses.json`** (`server/securityEngine.ts:261-269`) : `loadStore()` valide uniquement `Array.isArray(parsed.licenses)` sans valider la structure interne des éléments (`boundDeviceHashes` manquant, `expiresAtIso` invalide → `NaN` silencieux dans `verifyEntitlementToken` `:723` : `now.getTime() > NaN` vaut **`false`**, rendant une licence malformée éternelle !).
8. **Plafond ou croissance infinie des historiques client** (`src/utils/historiqueChat.ts`, `src/utils/profilErreurs.ts`, `src/lib/methodoEngine.ts` `radar_history`) : vérifier si les tableaux persistés dans `localStorage` sont bornés ou risquent de dépasser le quota de 5 Mo (`QuotaExceededError`) avec le surcoût +33 % Base64 de `secureLocalStorage.ts`.
9. **Cohérence des dates de session BAC dans le compte à rebours et l'année scolaire** (`src/lib/bacCountdown.ts`, `src/lib/captainEmotionalEngine.ts`, `src/data/roadmap100Days.ts`) : vérifier si plusieurs modules calculent indépendamment « les jours restants avant le BAC » avec des dates cibles différentes (ex. 15 juin vs 14 juin vs année codée en dur).

---

## 5. Protocole Forensique & Format de Sortie
- Vérifier par inspection/script lecture seule l'intégrité référentielle croisée des JSON/TS et les effets de fuseau horaire (`UTC`, `Africa/Algiers`, `America/Los_Angeles`).
- Produire les constats `T08-01`… au format standard (Section 6).
