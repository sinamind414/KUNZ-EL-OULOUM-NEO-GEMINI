# RAPPORT D'AUDIT FORENSIQUE — TRANCHE 19
## Observabilité, Logs, Erreurs Silencieuses, Confidentialité & Conformité (`kenz-al-ouloum`)

- **Couche** : Couche 5 — Opérations, Chaîne Logistique, Conformité & Tests
- **Mode** : MODE B (Audit forensique lecture seule — zéro modification du code source)
- **Date d'exécution** : 2026-11-28
- **Verdict global Tranche 19** : **NO-GO CRITIQUE (1 × P0, 4 × P1, 2 × P2)**

---

## 1. Cartographie Complète des Flux PII / PCI-DSS

| Donnée sensible | Saisie client | Transport HTTP (`POST /api/payments/submit`) | Transformation (`subscriptionEngine.ts`) | Stockage disque (`.kunz_server_store/licenses.json`) | Risque réglementaire |
|---|---|---|---|---|---|
| **Carte Edahabia (PAN 16 chiffres)** | Formulaire paiement | **OUI — en clair JSON** (`server.ts:607-608`) | Masqué en `•••• •••• •••• 1234` (`:457`) | Derniers 4 chiffres uniquement | **CRITIQUE (PCI-DSS scope complet)** |
| **Expiration & CVV Edahabia** | Formulaire paiement | **OUI — en clair JSON** (`server.ts:609-610`) | Jeté après validation | Non stocké | **CRITIQUE (PCI-DSS interdit transit/traitement CVV hors PSP certifié)** |
| **Nom complet porteur Edahabia** | Formulaire paiement | **OUI — en clair JSON** (`server.ts:611-612`) | **NON masqué** (`slice(0, 40)`, `:473`) | **En clair sur disque** (`receiptSummary`) | PII (Loi 18-07 / RGPD) |
| **Numéro de compte CCP + Clé** | Formulaire paiement | **OUI — en clair JSON** (`server.ts:613-614`) | **NON masqué** (`CCP ${ccp} / ${key}`, `:461`) | **En clair sur disque** (`payerLabel`) | **Élevé — PII bancaire en clair** |
| **Référence reçu CCP** | Formulaire paiement | **OUI — en clair JSON** (`server.ts:615`) | **NON masqué** (`slice(0, 40)`, `:476`) | **En clair sur disque** | PII financière |
| **Téléphone BaridiMob** | Formulaire paiement | **OUI — en clair JSON** (`server.ts:605`) | Partiellement masqué `0550 •••• 56` (`:453`) | Partiellement masqué | PII partielle |
| **RIP BaridiMob** | Formulaire paiement | **OUI — en clair JSON** (`server.ts:606`) | Masqué `RIP ••••567890` (`:470`) | 6 derniers chiffres | Modéré |

---

## 2. Inventaire Mesuré des Blocs `catch` Silencieux / Non Journalisés

Analyse statique exhaustive sur tout le code exécutable (hors `*.test.ts`) : **165 blocs `catch`** sans `console.error`/`console.warn`/`throw`/réponse HTTP explicite :
- `src/` : **146** blocs (incluant `secureLocalStorage.ts:447` `QuotaExceededError` silencieux)
- `public/sw.js` : **9** blocs (`:83, 102, 114, 132, 157, 188, 243, 248, 281`)
- `server/securityEngine.ts` : **3** blocs (`:270` `loadStore` corrompu, `:286` **`saveStore` perte silencieuse**, `:337`)
- `server.ts` : **3** blocs (`:179`, `:827` `msedge-tts`, `:885` Gemini TTS) + `:1042` Gemini Search Grounding (retourne HTTP 502 sans aucun log serveur !)
- `scripts/generateOfflineAudioPack.ts` : **3** blocs (`:245, 260, 312`)
- `vite.config.ts` : **1** bloc (`:56`)

---

## 3. Constats Forensiques Détaillés

### [S19-F001] Exposition PCI-DSS critique : collecte et transit du PAN (16 chiffres), de la date d'expiration et du CVV Edahabia sur le backend applicatif
- **Sévérité** : **P0 (Critique — Conformité PCI-DSS & Sécurité Bancaire)**
- **Preuves exactes** :
  - `server.ts:607-612` reçoit en clair dans le corps JSON de `POST /api/payments/submit` : `edahabiaCardNumber`, `edahabiaExpiry`, `edahabiaCvv`, `edahabiaHolderName`.
  - Bien que `server.ts:627-629` masque la carte avant persistance dans `licenses.json`, **le simple fait de collecter et faire transiter un PAN complet + CVV sur un serveur applicatif Node.js hors passerelle certifiée SATIM/CIB/Algérie Poste fait entrer toute l'infrastructure dans le périmètre PCI-DSS SAQ D**.
  - De plus, l'élève saisit sa vraie carte Edahabia + son CVV secret alors qu'**aucun débit réel** n'est effectué (le serveur place simplement une demande en file d'attente manuelle Admin !). Tout reverse-proxy, WAF, dump mémoire ou APM capturant les corps HTTP exposerait des cartes bancaires algériennes actives avec CVV.
- **Recommandation** : **Supprimer immédiatement** la collecte du numéro complet de carte, de la date d'expiration et du CVV Edahabia. Pour un paiement manuel, ne demander **que la référence de transaction/reçu** déjà effectuée ; pour un paiement par carte en ligne, rediriger vers une page hébergée officielle SATIM/Chargily/CIB.

---

### [S19-F002] Perte de données silencieuse (`saveStore`/`loadStore`) et opacité totale sur les pannes amont (`server.ts`, `secureLocalStorage.ts`)
- **Sévérité** : **P1 (Élevée)**
- **Preuves exactes** :
  - `server/securityEngine.ts:270-272` : si `licenses.json` est corrompu (JSON tronqué), `loadStore()` avale silencieusement l'exception et réinitialise le store à **vide (`licenses: []`)** — puis le prochain `saveStore()` écrase définitivement tout l'historique des licences payantes !
  - `server/securityEngine.ts:286-288` : si `fs.writeFileSync` échoue (disque plein, permission refusée, FS read-only), le bloc `catch` est **totalement vide** — le serveur répond `HTTP 201` / `200` aux élèves et à l'Admin alors que rien n'a été sauvegardé sur disque !
  - `server.ts:827, 885-892, 1042-1062` : **zéro `console.error`** lors des pannes `msedge-tts`, Gemini TTS ou Gemini Search Grounding.
  - `src/lib/secureLocalStorage.ts:447-449` : `writeEncryptedStorage` avale `QuotaExceededError` et renvoie `false`, mais `saveUserState` et `saveCurriculumProgress` ignorent ce retour booléen → perte silencieuse de progression côté élève.
- **Recommandation** : Loguer en JSON structuré (et renvoyer `500` ou alerter) sur tout échec d'écriture/lecture de `licenses.json` (et ne jamais écraser un fichier corrompu sans sauvegarde `.corrupt.bak`), journaliser les erreurs upstream (`route`, `status`, `latencyMs`), et avertir l'élève si `localStorage` est plein.

---

### [S19-F003] Absence totale de journalisation structurée, de `requestId` et d'audit trail sécurité
- **Sévérité** : **P1 (Élevée)**
- **Preuves exactes** :
  - Tout `server.ts` (1 097 lignes) ne contient que **2 appels de log** (`:1089` démarrage et `:1094` crash fatal).
  - **Zéro journal d'audit** pour les opérations sensibles : `POST /api/admin/claim`, échecs répétés `POST /api/admin/login` (brute-force), `POST /api/admin/codes/generate`, `approve`/`reject` de paiements, `revoke` de licences, ou pics `429` du rate-limiter.
  - Aucun `X-Request-Id` / identifiant de corrélation propagé entre client et serveur.
- **Impact en production** : Impossibilité de détecter une prise de contrôle Admin, un abus de quota Gemini ou une contestation de paiement, ni d'enquêter post-incident.
- **Recommandation** : Ajouter un middleware de journalisation JSON structurée (`pino` ou helper léger) avec `requestId`, latence, code HTTP (sans jamais logger les corps `/api/payments/*` ni `Authorization`), et un journal d'audit append-only des actions Admin/sécurité.

---

### [S19-F004] Stockage en clair de PII bancaire (numéro CCP complet + clé, nom complet du porteur) sans politique de rétention ni suppression
- **Sévérité** : **P1 (Élevée)**
- **Preuves exactes** :
  - `src/lib/subscriptionEngine.ts:459-461` : `buildMaskedPayerLabel('ccp', fields)` retourne **`CCP ${ccp} / ${key}` totalement en clair** (zéro masquage !), puis stocké tel quel dans `.kunz_server_store/licenses.json` (`server.ts:628, 635`).
  - `src/lib/subscriptionEngine.ts:473-474` : `edahabiaHolderName` (jusqu'à 40 caractères) est stocké en clair dans `receiptSummary`.
  - Aucune politique de rétention/anonymisation automatique ni mécanisme de droit à l'effacement (Loi algérienne 18-07 sur la protection des données personnelles / RGPD) ; en outre `README.md:113` cite `src/data/politiqueConfidentialite.ts` qui **n'existe pas** (`DRIFT`).
- **Recommandation** : Masquer le compte CCP (`CCP ••••1234 / ••`), minimiser/anonymiser les noms de porteurs après validation, et implémenter une purge/anonymisation automatique des reçus après la clôture de saison.

---

### [S19-F005] Healthcheck `/api/health` aveugle (`shallow liveness`) + zéro métrique opérationnelle
- **Sévérité** : **P1 (Élevée)**
- **Preuves exactes** :
  - `server.ts:272-274` :
    ```ts
    app.get('/api/health', (_req, res) => {
      res.json({ ok: true });
    });
    ```
  - Retourne toujours `200 { ok: true }` même si `licenses.json` est corrompu/inaccessible en écriture, si `SUBSCRIPTION_SIGNING_SECRET` est éphémère en prod, ou si `GEMINI_API_KEY` est manquant.
  - Aucune métrique (taux d'erreurs 4xx/5xx, latence P95 `/api/tts` & `/api/bac-predictions/search`, hit-rate caches, taille du store).
- **Recommandation** : Séparer `/healthz` (liveness) et `/readyz` (vérifiant l'accessibilité du stockage et la configuration critique) et exposer des compteurs métriques de base pour le monitoring Cloud Run.

---

### [S19-F006] Absence de monitoring d'erreurs client (`window.onerror` / `unhandledrejection`) & vérifications de nuance
- **Sévérité** : **P2 (Moyenne)**
- **Preuves exactes** :
  - `src/main.tsx:1-6` et `src/App.tsx` : aucun listener global `window.addEventListener('error', ...)` ni `window.addEventListener('unhandledrejection', ...)` (combiné à l'absence d'`ErrorBoundary`, cf. `S10-F001`).
  - *Vérification positive (hypothèse #7 nuancée)* : `createDemoPaymentFields` (`src/lib/subscriptionEngine.ts:204-230`) n'est importé **que dans les tests unitaires** (`src/lib/subscriptionEngine.test.ts:11`), pas dans `SubscriptionSettingsModal.tsx` — il n'y a donc plus de bouton « auto-remplissage démo » trompeur dans l'UI de paiement.

---

### [S19-F007] Zéro test de non-fuite PII/PCI et de résilience aux erreurs d'écriture disque
- **Sévérité** : **P2 (Moyenne)**
- **Preuves exactes** :
  - Aucun test dans les 51 fichiers de tests ne vérifie que PAN/CVV/CCP/Bearer tokens ne figurent jamais dans les logs, les réponses d'erreur ou le store disque, ni que `saveStore()` signale une erreur sur système de fichiers en lecture seule.

---

## 4. Matrice Synthétique des Risques (Tranche 19)

| ID | Sévérité | Type | Fichier:Ligne | Statut |
|---|---|---|---|---|
| `S19-F001` | **P0** | PCI-DSS (PAN + CVV sur Backend) | `server.ts:607-612` · `subscriptionEngine.ts:95-98,407-425` | Prouvé |
| `S19-F002` | **P1** | Erreurs Silencieuses / Perte Données | `server/securityEngine.ts:270,286` · `server.ts:827,885,1042` · `secureLocalStorage.ts:447` | Prouvé |
| `S19-F003` | **P1** | Zéro Logs Structurés / Audit Trail | `server.ts` (2 logs) · `server/securityEngine.ts` | Prouvé |
| `S19-F004` | **P1** | PII Bancaire en Clair (CCP) | `subscriptionEngine.ts:459-461,473` · `licenses.json` | Prouvé |
| `S19-F005` | **P1** | Healthcheck Aveugle & Métriques | `server.ts:272-274` | Prouvé |
| `S19-F006` | **P2** | Erreurs Client Non Capturées | `src/main.tsx:1-6` · `src/App.tsx` | Prouvé |
| `S19-F007` | **P2** | Angle Mort Tests Confidentialité | Suite 51 tests | Prouvé |
