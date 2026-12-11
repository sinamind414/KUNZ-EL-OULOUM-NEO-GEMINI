# Tranche 19 — Observabilité, Logs, Erreurs Silencieuses, Confidentialité & Conformité

- **Couche** : Couche 5 — Opérations, Chaîne Logistique, Conformité & Tests
- **Rôle** : Staff SRE & Privacy / Compliance Security Engineer
- **Mode cible** : **MODE B** (Exécution autonome — zéro modification du code produit)

---

## 1. Propriété Exclusive (Périmètre)

### Propriété principale (observabilité, logging, erreurs, PII/PCI)
- `server.ts` *(propriétaire principal pour logging, `/api/health`, gestion d'erreurs Express et flux PII/PCI-DSS)*
- `server/securityEngine.ts` *(propriétaire principal pour journalisation d'audit sécurité, masquage PII et erreurs silencieuses)*
- `src/App.tsx` *(propriétaire principal pour monitoring d'erreurs client, absence d'`ErrorBoundary`, handlers `unhandledrejection`)*
- Inventaire transversal exclusif des **75 blocs `catch {}` vides/silencieux** détectés dans le dépôt (`public/sw.js` ×5, `scripts/` ×2, `server.ts` ×3, `server/securityEngine.ts` ×1, `src/**` ×64).

## 2. Hors Périmètre (Exclusions Strictes)
- Logique fonctionnelle d'auth/authz → **Tranches 01 & 02**
- Logique de retry/timeout amont → **Tranche 13**
- Méta-audit des tests → **Tranche 20**

## 3. Tests à Auditer (Anti-Tautologie)
- Vérifier qu'aucun test ne contrôle que les numéros de carte Edahabia / CVV / téléphones / tokens Bearer ne fuient jamais dans les logs ou réponses d'erreur, ni que les erreurs de persistance serveur remontent une alerte.

---

## 4. Hypothèses Techniques Ancrées (à Prouver ou Réfuter par le Code)

1. **Exposition PCI-DSS critique : collecte de PAN 16 chiffres + Expiration + CVV Edahabia sur le backend applicatif** (`src/lib/subscriptionEngine.ts:95-98, 407-425`, `src/lib/entitlementClient.ts:368-372`, `server.ts:607-611, 627-629`) :
   - Le formulaire client collecte le **numéro complet de carte bancaire Edahabia (16 chiffres), la date d'expiration et le code de sécurité CVV** et les transmet en JSON brut vers `POST /api/payments/submit` sur le serveur applicatif !
   - Même si `server.ts:627-629` masque les données avant écriture dans `licenses.json`, **le simple transit d'un PAN + CVV sur un serveur applicatif hors passerelle SATIM/CIB certifiée place tout le système dans le périmètre PCI-DSS** (risque de capture par logs proxy/WAF/APM/crash dumps, et tromperie potentielle pour l'élève qui saisit une vraie carte Edahabia sur une file de validation manuelle !).
2. **Silence absolu sur les 75 blocs `catch {}` vides — angles morts critiques en production** :
   - `server/securityEngine.ts:286` : échec d'écriture de `licenses.json` avalé sans aucun `console.error` ni métrique — perte totale de données silencieuse !
   - `server.ts:827` : échec de `synthesizeArabicNeuralFallback` (`msedge-tts`) avalé sans log ; `server.ts:885-892` : échec Gemini TTS sans aucun log ; `server.ts:1042-1062` : échec Gemini Search Grounding sans aucun `console.error` ! Un SRE n'a **zéro visibilité** sur la cause d'un 502/503 en production.
   - `src/lib/secureLocalStorage.ts:447-449` : `writeEncryptedStorage` avale `QuotaExceededError` et retourne `false`, mais `saveUserState` / `saveCurriculumProgress` ignorent la valeur de retour → l'élève perd ses progrès sans le savoir !
3. **Healthcheck `/api/health` aveugle (`shallow liveness` uniquement)** (`server.ts:272-274`) : `res.json({ ok: true })` retourne toujours `200 OK` même si `.kunz_server_store/licenses.json` est en lecture seule/corrompu, si `SUBSCRIPTION_SIGNING_SECRET` est absent en prod ou si `GEMINI_API_KEY` est manquant. Aucune distinction `/healthz` (liveness) vs `/readyz` (readiness).
4. **Absence totale de journalisation structurée, de `requestId` et d'audit trail sécurité** (`server.ts`, `server/securityEngine.ts`) :
   - Seuls 2 `console.log`/`console.error` existent dans tout `server.ts` (`:1089`, `:1094`).
   - Aucun log d'audit lors d'un `claimFirstRunAdminPasscode`, d'un échec répété `/api/admin/login` (brute-force), d'une génération de code officiel, d'une approbation/rejet de paiement ou d'une révocation de licence ! Impossible d'investiguer une fraude ou un piratage a posteriori.
5. **Données personnelles (PII) en clair sur disque serveur et dans `localStorage`** (`server/securityEngine.ts:25-26, 33-34, 847-848, 884`, `src/lib/subscriptionEngine.ts:447-477`) :
   - `licenses.json` stocke en clair des noms complets de porteurs de carte (`edahabiaHolderName` jusqu'à 40 car. `:473`), des numéros de compte CCP complets + clé (`CCP ${ccp} / ${key}` `:461` — **non masqués !**), des téléphones partiellement masqués et des références de reçus, sans politique de rétention ni mécanisme de suppression/anonymisation (Loi algérienne 18-07 sur la protection des données personnelles / RGPD).
6. **Absence de `ErrorBoundary` React et de capture `window.onerror` / `unhandledrejection`** (`src/main.tsx`, `src/App.tsx`) : les plantages client sont invisibles et non récupérables.
7. **Contradiction entre données de démo pré-remplies et vrai paiement** (`src/lib/subscriptionEngine.ts:204-230` `createDemoPaymentFields`) : vérifier si l'UI (`SubscriptionSettingsModal.tsx`) distingue clairement un mode simulation d'une vraie soumission BaridiMob/Edahabia/CCP afin d'éviter la saisie de vraies coordonnées bancaires.
8. **Métriques opérationnelles inexistantes** : aucun compteur de taux d'erreur 4xx/5xx, latence P95 `/api/tts` & `/api/bac-predictions/search`, taux de hit cache, ni taille du store `licenses.json`.
9. **Audit ciblé des `catch {}` critiques dans `src/`** : classer les 64 `catch {}` client entre bénins (ex. nettoyage audio déjà stoppé) et dangereux (`QuotaExceededError`, corruption JSON, échec réseau masqué en succès).

---

## 5. Protocole Forensique & Format de Sortie
- Cartographier tous les flux PII/PCI (champ → transport → masquage → stockage disque/RAM → exposition admin) et catégoriser les 75 `catch {}` vides.
- Produire les constats `T19-01`… au format standard (Section 6).
