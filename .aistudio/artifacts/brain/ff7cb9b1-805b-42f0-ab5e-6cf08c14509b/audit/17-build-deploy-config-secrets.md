# Tranche 17 — Build, Déploiement, Configuration, Secrets & Environnements

- **Couche** : Couche 5 — Opérations, Chaîne Logistique, Conformité & Tests
- **Rôle** : SRE & Principal Infrastructure / Build Engineer
- **Mode cible** : **MODE B** (Exécution autonome — zéro modification du code produit)

---

## 1. Propriété Exclusive (Périmètre)

### Fichiers exclusifs (5 fichiers)
- `vite.config.ts` (106L)
- `.env.example` (16L)
- `.gitignore`
- `metadata.json`
- `LICENSE`

### Symboles exclusifs dans fichiers partagés
- `package.json` : champs `"type": "module"` et `"scripts"` (`dev`, `build`, `start`, `preview`, `clean`, `lint`)
- `server.ts` : chargement `dotenv`, variables `PORT`, `NODE_ENV`, `GEMINI_API_KEY` (`:25-32`), branche `IS_PROD` vs dev Vite (`:1065-1086`), `app.listen` & gestion d'arrêt gracieux (`SIGTERM`/`SIGINT`) (`:1088-1096`)

## 2. Hors Périmètre (Exclusions Strictes)
- Audit des versions npm / `bun.lock` / CVE → **Tranche 18**
- Service Worker `public/sw.js` & manifest → **Tranche 11**
- Logging/health/observabilité runtime → **Tranche 19**

## 3. Tests à Auditer (Anti-Tautologie)
- Vérifier si le script `"start": "node server.ts"` démarre réellement en production sous Node `v22.22.0` et si `npm run build` produit tous les artefacts attendus dans `dist/`.

---

## 4. Hypothèses Techniques Ancrées (à Prouver ou Réfuter par le Code)

1. **Échec garanti ou hautement probable de `"start": "node server.ts"` en production** (`package.json:8`, `server.ts:14-18`, `Node v22.22.0`) :
   - `package.json` déclare `"type": "module"` et `"start": "node server.ts"`.
   - `server.ts` importe `./server/securityEngine` **sans extension `.ts`** (et utilise des types/syntaxe TS importés depuis `src/lib/subscriptionEngine`, qui eux-mêmes importent des `.json` avec `with { type: 'json' }` et d'autres `.ts` sans extension !).
   - Vérifier concrètement si `node server.ts` échoue immédiatement au démarrage avec `ERR_MODULE_NOT_FOUND` ou `ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING` sans `tsx` ou compilation serveur !
2. **Variable secrète critique `SUBSCRIPTION_SIGNING_SECRET` absente de `.env.example`** (`server/securityEngine.ts:233` vs `.env.example:1-16`) : `.env.example` documente `GEMINI_API_KEY`, `APP_URL`, `ADMIN_ACCESS_PASSCODE`, mais **omet totalement `SUBSCRIPTION_SIGNING_SECRET`** — garantissant que tout opérateur déployant depuis `.env.example` démarrera avec une clé HMAC aléatoire éphémère (voir Tranche 01 & 03) !
3. **Absence de `SIGTERM` / `SIGINT` graceful shutdown dans `server.ts`** (`server.ts:1088-1096`) : `app.listen(...)` ne stocke pas la référence `http.Server` et n'écoute ni `SIGTERM` ni `SIGINT`. Lors d'un redéploiement Cloud Run/Docker, les requêtes en vol (`/api/payments/submit`, `/api/tts`, `/api/bac-predictions/search`) sont coupées brutalement, augmentant le risque de corruption de `licenses.json`.
4. **Absence de validation fail-fast des variables d'environnement au démarrage production** (`server.ts:25-32`, `server/securityEngine.ts:232-241`) : en `NODE_ENV=production`, le serveur démarre silencieusement même sans `SUBSCRIPTION_SIGNING_SECRET`, sans `ADMIN_ACCESS_PASSCODE` (laissant `/api/admin/claim` ouvert !), et sans `GEMINI_API_KEY`.
5. **Fuite de cache mémoire / module dynamique dans `vite.config.ts:16-65`** : `kunz-tutor-bases-json` compile `scripts/emit_lesson_index_json.ts` via `esbuild`, écrit dans `os.tmpdir()` et exécute `import(\`${pathToFileURL(outFile).href}?t=${Date.now()}\`)` (`:32`). Vérifier le nettoyage de `outFile` dans le bloc `finally` en cas d'échec, l'usage en dev vs build, et l'absence du plugin `kunz-sw-build-id` revendiqué par `public/sw.js:2`.
6. **Exposition potentielle de `.kunz_server_store` dans `.gitignore` ou `dist/`** (`.gitignore`, `vite.config.ts:76-90`) : vérifier que `.kunz_server_store/`, `.env`, `.env.local`, et les artefacts locaux ne risquent jamais d'être commités ou inclus dans le build `dist/`.
7. **Copie statique non filtrée de `src/assets` dans `dist/src/assets`** (`vite.config.ts:76-90`) : vérifier si `fs.cpSync('src/assets', 'dist/src/assets')` contourne le hashing de cache Vite (empêchant le cache-busting) et si `src/assets` manquant fait planter le build.
8. **Cohérence `metadata.json` ↔ `index.html` ↔ `server.ts`** (`metadata.json`, `index.html:6-19`) : vérifier que les capacités/permissions déclarées dans `metadata.json` reflètent les fonctionnalités réelles (notamment micro/TTS/Gemini server-side) et que `server.ts:26` utilise bien `NODE_ENV === 'production'`.

---

## 5. Protocole Forensique & Format de Sortie
- Lire intégralement `.gitignore` et `metadata.json`, et vérifier sans modifier le code si `node --check` / test de résolution ESM sur `server.ts` confirme l'hypothèse #1.
- Produire les constats `T17-01`… au format standard (Section 6).
