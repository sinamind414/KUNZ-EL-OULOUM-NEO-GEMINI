# Tranche 09 — Contrats API, Validation d'Entrées & Sérialisation

- **Couche** : Couche 3 — Contrats API, État Client & Échanges de Données
- **Rôle** : Principal Software Engineer & Staff QA
- **Mode cible** : **MODE B** (Exécution autonome — zéro modification du code produit)

---

## 1. Propriété Exclusive (Périmètre)

### Fichiers exclusifs (24 fichiers)
- `src/lib/morchidBridge.ts`, `src/lib/goldSummariesBridge.ts`, `src/lib/captainCurriculumResolver.ts`, `src/lib/captainCoachLogic.ts`, `src/lib/captainEmotionalEngine.ts`, `src/lib/conseilRubrique.ts`, `src/lib/gesteDialogue.ts`, `src/lib/invitationCapitaine.ts`, `src/lib/memoireQuestions.ts`, `src/lib/relais.ts`, `src/lib/routageDomaine.ts`, `src/lib/methodoGapAnalyzer.ts`, `src/lib/bac4ChannelsDrills.ts`, `src/lib/bacPainPointDrills.ts`, `src/lib/cahierCorpus.ts`
- `src/data/bacPredictions2013_2026.ts`, `src/data/morafikBacSubjects.ts`, `src/data/officialBacGuide2017.ts`, `src/data/officialTextbookData.ts`, `src/data/silverMethodoExercises.ts`, `src/data/silverMethodologyGuideData.ts`, `src/data/silverSeriesEnrichment.ts`, `src/data/booksTreasureEnrichment.ts`, `src/data/methodoMasteryVault.ts`

### Symboles exclusifs dans fichiers partagés
- `server.ts` : limite JSON (`:197`), parsing/validation des entrées (`req.body`, `req.params`, `req.headers`), normalisation des codes HTTP/erreurs et contrats de réponse sur les 18 routes `/api/*`

## 2. Hors Périmètre (Exclusions Strictes)
- Auth/sessions & autorisation → **Tranches 01 & 02**
- Anti-abus / headers HTTP / XSS → **Tranche 04**
- Timeouts/retries des services externes Gemini/Edge TTS → **Tranche 13**

## 3. Tests à Auditer (Anti-Tautologie)
- `src/data/bacPredictions2013_2026.test.ts`, `src/data/silverMethodoExercises.test.ts`, `src/lib/bac4ChannelsDrills.test.ts`, `src/lib/bacPainPointDrills.test.ts`, `src/lib/booksEnrichment.test.ts`, `src/lib/booksTreasureEnrichment.test.ts`, `src/lib/captainCoachLogic.test.ts`, `src/lib/captainCurriculumResolver.test.ts`, `src/lib/goldSummariesBridge.test.ts`, `src/lib/methodoGapAnalyzer.test.ts`, `src/lib/methodoMasteryVault.test.ts`, `src/lib/officialTextbook.test.ts`, `src/lib/silverMethodologyGuide.test.ts`
- **Alerte couverture** : aucune validation de contrat HTTP (tests d'intégration Express sur les 18 endpoints `/api/*`) n'existe dans le dépôt.

---

## 4. Hypothèses Techniques Ancrées (à Prouver ou Réfuter par le Code)

1. **Absence de gestionnaire d'erreur Express pour JSON malformé (`SyntaxError`)** (`server.ts:197, 1065-1091`) : aucun middleware `(err, req, res, next)` n'est enregistré. Un body JSON invalide (`{broken`) ou dépassant `512kb` renvoie la page HTML par défaut d'Express (avec stack trace potentielle en dev) au lieu d'un JSON normalisé `{ error }`, faisant échouer `await res.json()` côté client (`entitlementClient.ts:157, 255, 340, 373, 413, 461, 474, 491, 510, 535, 557, 579, 598` — dont la plupart ne protègent PAS `res.json()` par `.catch()` !).
2. **Route catch-all `app.get('*', ...)` masquant les 404 API en production** (`server.ts:1072-1074`) : toute requête `GET /api/route-inexistante` en production reçoit `index.html` avec un code `200 OK` au lieu d'un `404 Not Found` JSON.
3. **Validation incomplète des dates d'expiration et numéros de carte Edahabia** (`src/lib/subscriptionEngine.ts:407-425`, appelé par `server.ts:618`) :
   - `edahabiaExpiry` valide uniquement le regex `MM/YY` (`:413`), acceptant une carte expirée depuis 10 ans (`01/15`) !
   - `edahabiaCardNumber` accepte n'importe quels 16 chiffres sans vérification Luhn ni préfixe BIN Edahabia (`6280`).
4. **Absence de validation stricte de `req.body` et `req.params` sur les routes admin** (`server.ts:745-792`) :
   - Vérifier les types/bornes de `note`, `maxDevices` (`NaN`, `Infinity`, string), `payerLabel` sur `POST /api/admin/codes/generate`.
   - Vérifier si `POST /api/admin/payments/:id/reject` vérifie que `req.body.reason` est une chaîne (`typeof` vs `.trim()` crashant avec `500` si un tableau/objet est envoyé !).
5. **Rejet silencieux de `req.body` non-objet ou `Content-Type` manquant** (`server.ts:597-616, 656-657, 801, 923-926`) : vérifier chaque accès `req.body?.xxx` sur les 18 routes lorsque `req.body` est `undefined`, `null` ou un tableau JSON `[]`.
6. **Divergence de contrat client/serveur sur `POST /api/payments/submit` et `POST /api/entitlement/validate`** (`server.ts:646-652`, `src/lib/entitlementClient.ts:368-390`, `src/lib/subscriptionEngine.ts:558-610`) : vérifier chaque champ attendu côté client vs renvoyé côté serveur (notamment les codes statut `200` vs `201`, `domains`, `validationSeal`, `paymentMethod: 'activation_code'` remappé silencieusement en `'baridimob'` à `subscriptionEngine.ts:612-617` !).
7. **Contrat `CustomEvent` non typé/validé dans `morchidBridge.ts`** (`src/lib/morchidBridge.ts`) : vérifier la validation des payloads `MORCHID_ASK_EVENT` et l'absence de fuites de listeners.
8. **Sérialisation et limites de taille sur `POST /api/tts`** (`server.ts:801-807`) : vérifier comment `sanitizeTextForArabicTts` tronque ou rejette un texte de 400 Ko (juste sous la limite Express `512kb`) et s'il existe une troncature silencieuse.

---

## 5. Protocole Forensique & Format de Sortie
- Construire le tableau complet des 18 routes `/api/*` : méthode, body attendu, validations réelles, codes HTTP possibles, et tolérance du client (`res.json()` non protégé).
- Produire les constats `T09-01`… au format standard (Section 6).
