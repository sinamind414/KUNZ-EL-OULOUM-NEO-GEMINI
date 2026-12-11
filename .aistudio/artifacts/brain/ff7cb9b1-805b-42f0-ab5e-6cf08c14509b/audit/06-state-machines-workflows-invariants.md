# Tranche 06 — Machines à États, Workflows & Invariants Métier

- **Couche** : Couche 2 — Logique Métier, Calculs & Intégrité Transactionnelle
- **Rôle** : Principal Software Engineer & Architecte Systèmes
- **Mode cible** : **MODE B** (Exécution autonome — zéro modification du code produit)

---

## 1. Propriété Exclusive (Périmètre)

### Fichiers exclusifs (26 fichiers)
- `src/lib/methodoEngine.ts` (1 139L)
- `src/lib/methodologyLabEngine.ts`
- `src/lib/curriculumEngine.ts`
- `src/lib/guidedFlow.ts`
- `src/lib/programPhases.ts`
- `src/lib/bacStreamAndMastery.ts`
- `src/lib/completedUnitsSprint.ts`
- `src/lib/todayChecklist.ts`
- `src/lib/phaseEleve.ts`
- `src/lib/prescriptions.ts`
- `src/lib/parcours/parcoursIdMigration.ts`
- `src/lib/parcours/parcoursMeta.ts`
- `src/lib/parcours/parcoursPath.ts`
- `src/lib/parcours/parcoursProgress.ts`
- `src/lib/coach/diagnostic.ts`
- `src/utils/positionnement.ts`
- `src/utils/objectifMission.ts`
- `src/utils/dashboardActions.ts`
- `src/components/GuidedFlowScreens.tsx` (2 114L)
- `src/components/MicroGameModal.tsx`
- `src/components/CompletedUnitsSprintModal.tsx`
- `src/components/Path21View.tsx`
- `src/components/MinistryProgressionStepper.tsx`
- `src/components/ProgramPhaseSelector.tsx`
- `src/components/BacStreamToggle.tsx`
- `src/components/MorafikMockExamsPanel.tsx`

### Symboles exclusifs dans fichiers partagés
- `server/securityEngine.ts` : machine à états paiements `submitPaymentVerificationRequest` (`:812-862`), `approvePaymentRequest` (`:864-899`), `rejectPaymentRequest` (`:901-917`), `checkAndClaimPaymentRequest` (`:919-984`)
- `server.ts` : routes `/api/payments/submit`, `/api/payments/status`, `/api/admin/payments/:id/approve`, `/api/admin/payments/:id/reject` (`:586-694`, `:750-780`)

## 2. Hors Périmètre (Exclusions Strictes)
- Authentification/autorisation des endpoints → **Tranches 01 & 02**
- Formules de score SM-2 / XP / ValidationEngine → **Tranche 05**
- Concurrence/idempotence réseau & timers → **Tranche 07**
- Cohérence des schémas & dates → **Tranche 08**

## 3. Tests à Auditer (Anti-Tautologie)
- `src/lib/methodoEngine.test.ts`, `src/lib/methodologyLabEngine.test.ts`, `src/lib/curriculumEngine.test.ts`, `src/lib/guidedFlow.test.ts`, `src/lib/programPhases.test.ts`, `src/lib/bacStreamAndMastery.test.ts`, `src/lib/completedUnitsSprint.test.ts`, `src/lib/todayChecklist.test.ts`
- **Alerte couverture** : `src/lib/parcours/*` (4 fichiers), `src/lib/phaseEleve.ts`, `src/lib/prescriptions.ts`, `src/lib/coach/diagnostic.ts`, `src/utils/{positionnement,objectifMission,dashboardActions}.ts` n'ont **aucun test unitaire**.

---

## 4. Hypothèses Techniques Ancrées (à Prouver ou Réfuter par le Code)

1. **Emission de token déjà expiré sur `checkAndClaimPaymentRequest`** (`server/securityEngine.ts:967-984`) : lorsqu'une demande de paiement `approved` est réclamée après la fin de saison BAC (30 juin), `checkAndClaimPaymentRequest` vérifie `license.status !== 'active'` (`:968`) mais **ne vérifie jamais `license.expiresAtIso`** ! Il appelle `issueEntitlementToken` (`:596` : `exp = Math.min(iat + 86400, licenseExpSec)`) et retourne `200 OK` avec `paymentStatus: 'approved'` et un token déjà expiré que le client va immédiatement rejeter à l'étape suivante (`entitlementClient.ts:422-433`).
2. **Effet de bord orphelin lors d'une approbation de paiement** (`server/securityEngine.ts:879-896`) : `approvePaymentRequest` appelle `generateOfficialActivationCode` qui appelle déjà `this.saveStore()` (`:585`) avec une licence `status: 'unused'`, puis mute `license.status = 'active'` et `req.status = 'approved'` avant un second `this.saveStore()` (`:896`). En cas d'échec/crash entre `:585` et `:896`, une licence active/unused orpheline reste en base tandis que le paiement reste `pending` et re-approuvable !
3. **Transition illégale sur `revokeLicense`** (`server/securityEngine.ts:986-996`) : `revokeLicense` ne vérifie pas l'état courant (`already revoked`) et écrase silencieusement `revokedAtIso` à chaque appel ; de plus, révoquer une licence issue d'un paiement laisse `req.status = 'approved'` sans trace de révocation sur la demande.
4. **Invariant filière Mathématiques vs Sciences Expérimentales** (`src/lib/bacStreamAndMastery.ts`, `src/lib/guidedFlow.ts`, `src/components/BacStreamToggle.tsx`, `src/components/MorafikMockExamsPanel.tsx`) : vérifier si basculer en filière « Mathématiques » masque réellement TOUTES les unités hors-programme dans les 4 rubriques (Leçons, QCM/Flashcards, Parcours 100 jours, Sprints d'unités complétées, Examens blancs) et si le chrono officiel 4h30 / format 2 exercices (Math) vs 3 exercices (Sc. Exp) respecte l'invariant dans `MorafikMockExamsPanel.tsx`.
5. **Transitions illégales de `setManualCurrentDay` et `recordDayCompletion`** (`src/lib/methodoEngine.ts`) : vérifier si un jour hors bornes (`< 1`, `> 100`, `NaN`, non-entier) peut corrompre `current_day`, `completed_days` ou casser `getNextDayToPlay`.
6. **Conflit d'état entre parcours 21 jours (`Path21View.tsx`, `roadmap_21days.json`) et parcours 100 jours (`roadmap100Days.ts`, `methodoEngine.ts`)** : vérifier si les identifiants de jours/drills et la progression sauvegardée entre `parcoursProgress.ts` et `methodoEngine.ts` sont cohérents ou produisent deux sources de vérité divergentes.
7. **Sauts d'étape ou blocage de navigation dans `GuidedFlowScreens.tsx` / `guidedFlow.ts`** : vérifier tous les chemins `getPreviousGuidedLocation` et `getNextStepAfterRubrique` pour s'assurer qu'aucun état (`flowStep`, `domainDrillStep`, `activeRubrique`) ne mène à un écran vide ou à une boucle infinie.
8. **Invariant du chrono d'examen blanc 4h30 dans `MorafikMockExamsPanel.tsx`** : vérifier le découpage exact (30 min choix + 50 min Ex 1 + 1h20 Ex 2 + 1h50 Ex 3 = 270 min), les transitions de phase à `00:00`, et le comportement en pause/reprise ou changement de filière en cours d'épreuve.
9. **Persistance orpheline lors d'un `reset` ou migration `parcoursIdMigration.ts`** : vérifier si une migration d'IDs peut tourner plusieurs fois ou laisser des références cassées dans `curriculumProgress`.

---

## 5. Protocole Forensique & Format de Sortie
- Dresser la table des transitions légales vs illégales pour chaque machine à états (Paiement, Licence, Parcours 100j, Navigation Guidée, Chrono Examen Blanc).
- Produire les constats `T06-01`… au format standard (Section 6).
