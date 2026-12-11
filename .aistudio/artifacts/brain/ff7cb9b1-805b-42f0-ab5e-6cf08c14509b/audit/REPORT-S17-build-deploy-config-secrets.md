# RAPPORT D'AUDIT FORENSIQUE — TRANCHE 17
## Build, Déploiement, Configuration, Secrets & Environnements (`kenz-al-ouloum`)

- **Couche** : Couche 5 — Opérations, Chaîne Logistique, Conformité & Tests
- **Mode** : MODE B (Audit forensique lecture seule — zéro modification du code source)
- **Date d'exécution** : 2026-11-28
- **Verdict global Tranche 17** : **NO-GO CRITIQUE (1 × P0, 3 × P1, 2 × P2, 2 × DRIFT)**

---

## 1. Périmètre Audité & Fichiers Lus

| Fichier | Lignes auditées | Rôle build / déploiement |
|---|---|---|
| `package.json` | 1–41 | `"type": "module"`, scripts `dev`, `start`, `build`, `lint` |
| `server.ts` | 1–45, 1065–1097 | Boot `IS_PROD` vs Vite, `app.listen`, gestion signaux |
| `server/securityEngine.ts` | 225–295 | Chargement secrets env (`SUBSCRIPTION_SIGNING_SECRET`, `ADMIN_ACCESS_PASSCODE`) |
| `vite.config.ts` | 1–106 | Plugins `tutorBasesJsonPlugin`, `copy-unbundled-src-assets` |
| `.env.example` | 1–16 | Modèle de variables d'environnement |
| `.gitignore` | 1–10 | Exclusions Git (`.env*`, `.kunz_server_store/`, `dist/`) |
| `metadata.json` | 1–7 | Permissions et capacités déclarées |

---

## 2. Preuve Exécutée Verbatim : Démarrage Production `node server.ts`

```text
$ PORT=3999 NODE_ENV=production timeout 3 node server.ts
node:internal/modules/esm/resolve:275
    throw new ERR_MODULE_NOT_FOUND(
          ^
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/app/applet/src/data/capitaineVoices' imported from /app/applet/server.ts
    at finalizeResolution (node:internal/modules/esm/resolve:275:11)
    ...
{
  code: 'ERR_MODULE_NOT_FOUND',
  url: 'file:///app/applet/src/data/capitaineVoices'
}
Node.js v22.23.5
NODE_START_EXIT=1
```

---

## 3. Constats Forensiques Détaillés

### [S17-F001] `"start": "node server.ts"` échoue immédiatement au démarrage production (`ERR_MODULE_NOT_FOUND`)
- **Sévérité** : **P0 (Critique — Déploiement Production Cassé)**
- **Preuves exactes** :
  - `package.json:5, 8` : `"type": "module"` et `"start": "node server.ts"`.
  - `server.ts:10, 15, 21` : imports ESM relatifs **sans extension `.ts`** (`./src/data/capitaineVoices`, `./server/securityEngine`, `./src/lib/subscriptionEngine`).
  - L'exécution directe sous Node `v22.23.5` (voir preuve verbatim §2) plante instantanément avec `exit code 1` (`ERR_MODULE_NOT_FOUND`), avant même d'ouvrir le port HTTP.
  - En parallèle, `tsx` n'est déclaré qu'en `devDependencies` (`package.json:36`) et `npm run build` (`vite build`) ne compile **pas** `server.ts` vers `dist/server.mjs` / `dist/server.cjs` (contradiction `DRIFT` avec `README.md:99` qui affirme `npm start # node dist/server.cjs`).
- **Impact en production** : Tout déploiement standard exécutant `npm ci --omit=dev && npm run build && npm start` est **100 % incapable de démarrer**.
- **Recommandation** : Compiler `server.ts` lors de `npm run build` via `esbuild` en `dist/server.mjs` (ou ajouter les extensions `.ts` explicites / passer `tsx` en `dependencies` avec `"start": "tsx server.ts"` si le type-stripping natif n'est pas suffisant pour les imports transitifs).

---

### [S17-F002] Variable critique `SUBSCRIPTION_SIGNING_SECRET` omise de `.env.example` + absence de validation fail-fast en production
- **Sévérité** : **P1 (Élevée)**
- **Preuves exactes** :
  - `.env.example:1-16` documente uniquement `GEMINI_API_KEY`, `APP_URL`, `ADMIN_ACCESS_PASSCODE`, mais **omet totalement `SUBSCRIPTION_SIGNING_SECRET`**.
  - `server/securityEngine.ts:232-237` : si `SUBSCRIPTION_SIGNING_SECRET` est absent ou `< 16` caractères, le serveur **ne refuse pas de démarrer** ; il génère silencieusement `crypto.randomBytes(32)` en mémoire → **tous les jetons Bearer, toutes les sessions élèves et tous les hashes de codes d'activation deviennent invalides à chaque redémarrage/redéploiement** !
  - De même, si `ADMIN_ACCESS_PASSCODE` est vide en `NODE_ENV=production` (`server/securityEngine.ts:239-241`), le serveur démarre en mode `claim_required`, exposant `POST /api/admin/claim` au premier visiteur internet (cf. Tranche 01).
- **Recommandation** : Documenter `SUBSCRIPTION_SIGNING_SECRET` dans `.env.example`, et imposer un contrôle fail-fast (`process.exit(1)`) dans `server.ts` lorsque `IS_PROD` est vrai et que `SUBSCRIPTION_SIGNING_SECRET` (< 32 car.) ou `ADMIN_ACCESS_PASSCODE` est absent.

---

### [S17-F003] Absence totale de gestion d'arrêt gracieux (`SIGTERM` / `SIGINT`) dans `server.ts`
- **Sévérité** : **P1 (Élevée)**
- **Preuves exactes** :
  - `server.ts:1088-1091` :
    ```ts
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`[server] Kunz El Ouloum listening on http://0.0.0.0:${PORT}`);
    });
    ```
  - L'instance `http.Server` retournée par `app.listen(...)` est jetée ; aucun listener `process.on('SIGTERM', ...)` ni `process.on('SIGINT', ...)` n'existe.
- **Impact en production** : Lors d'un redéploiement Cloud Run / Kubernetes / Docker, les requêtes en vol (`/api/payments/submit`, `/api/tts`, `/api/bac-predictions/search`) sont interrompues brutalement sans drainage, exposant `.kunz_server_store/licenses.json` à une troncature si `writeFileSync` est interrompu.
- **Recommandation** : Capturer `const server = app.listen(...)` et implémenter `server.close()` + fermeture propre sur `SIGTERM`/`SIGINT` avec timeout de grâce de 10 s.

---

### [S17-F004] Fichier temporaire build non nettoyé & plugin `kunz-sw-build-id` absent dans `vite.config.ts` (`DRIFT`)
- **Sévérité** : **P1 (Élevée)** — **Marqueur `DRIFT`**
- **Preuves exactes** :
  - `vite.config.ts:21-32` (`tutorBasesJsonPlugin`) : génère `node_modules/.cache/kunz-emit-lesson-json.mjs` et l'importe dynamiquement avec un query string anti-cache `?t=${Date.now()}` (`:32`) sans nettoyage en `finally` (en dev, si `cached` est invalidé, chaque rechargement laisse un module ESM ancré dans le graphe mémoire V8).
  - `vite.config.ts:69-91` : confirme l'absence totale du plugin `kunz-sw-build-id` affirmé par `public/sw.js:2, 8` (`__BUILD_ID__` jamais substitué — constat croisé Tranche 11).
- **Recommandation** : Nettoyer le fichier intermédiaire et ajouter un vrai plugin d'injection de `BUILD_ID` (ou Workbox) synchronisé avec le SW.

---

### [S17-F005] Copie brute non hashée `src/assets` → `dist/src/assets` contournant le cache-busting Vite
- **Sévérité** : **P2 (Moyenne)**
- **Preuves exactes** :
  - `vite.config.ts:76-90` (`copy-unbundled-src-assets`) : copie récursivement tout `src/assets` dans `dist/src/assets` sans empreinte de contenu (hash), empêchant le cache-busting sur les mises à jour d'images et embarquant des fichiers orphelins (`src/assets/images/protein_synthesis_unified_1795264785172.jpg`, cf. Tranche 12).
  - *Vérification positive* : `.gitignore:1-10` exclut bien `.env*` (`!.env.example`), `dist/`, et `.kunz_server_store/`, et `vite.config.ts:86` vérifie `fs.existsSync(srcAssets)` avant `fs.cpSync`.

---

### [S17-F006] Incohérence `metadata.json` (`requestFramePermissions: []`) vs fonctionnalité `Dictaphone.tsx`
- **Sévérité** : **P2 (Moyenne)** — **Marqueur `DRIFT`**
- **Preuves exactes** :
  - `metadata.json:4` : `"requestFramePermissions": []` (n'inclut pas `"microphone"`), tandis que `src/components/Dictaphone.tsx` requiert le microphone en iframe (combiné à `Permissions-Policy: microphone=()` dans `server.ts:264`, cf. `S12-F002`).
  - `metadata.json:5` déclare correctement `"MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API"`.
- **Recommandation** : Ajouter `"microphone"` dans `metadata.json` `requestFramePermissions` dès que `Permissions-Policy` serveur est corrigé en `microphone=(self)`.

---

## 4. Matrice Synthétique des Risques (Tranche 17)

| ID | Sévérité | Type | Fichier:Ligne | Statut |
|---|---|---|---|---|
| `S17-F001` | **P0** | Crash Production `npm start` | `package.json:5,8` · `server.ts:10,15,21` | **Prouvé (Exit 1)** |
| `S17-F002` | **P1** | Config Secrets / Fail-Fast | `.env.example:1-16` · `server/securityEngine.ts:232-241` | Prouvé |
| `S17-F003` | **P1** | Graceful Shutdown Absent | `server.ts:1088-1091` | Prouvé |
| `S17-F004` | **P1** | `DRIFT` Build Plugin & Temp | `vite.config.ts:21-32,69-91` | Prouvé |
| `S17-F005` | **P2** | Cache-Busting / Assets Bruts | `vite.config.ts:76-90` | Prouvé |
| `S17-F006` | **P2** | `DRIFT` Permissions Iframe | `metadata.json:4` | Prouvé |
