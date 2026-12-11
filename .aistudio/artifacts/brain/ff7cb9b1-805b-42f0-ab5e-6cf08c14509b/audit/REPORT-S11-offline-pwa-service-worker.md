# RAPPORT D'AUDIT FORENSIQUE — TRANCHE 11
## Mode Hors-Ligne, PWA, Service Workers & Synchronisation (`kenz-al-ouloum`)

- **Couche** : Couche 3 — Contrats API, État Client & Échanges de Données
- **Mode** : MODE B (Audit forensique lecture seule — zéro modification du code source)
- **Date d'exécution** : 2026-11-28
- **Verdict global Tranche 11** : **NO-GO CRITIQUE (2 × P0, 2 × P1, 1 × P2, 5 × DRIFT)**

---

## 1. Périmètre Audité & Fichiers Lus

| Fichier | Lignes auditées | Rôle hors-ligne / PWA |
|---|---|---|
| `index.html` | 1–25 | Balises PWA (`manifest`, `apple-touch-icon`, `theme-color`) |
| `public/manifest.json` | 1–39 | Manifest Web App (revendique « offline 100% ») |
| `public/sw.js` | 1–315 | Service Worker (précaching, stratégies `fetch`, `push`, `notificationclick`) |
| `vite.config.ts` | 1–106 | Plugins Vite (absence de `kunz-sw-build-id`, présence de `tutorBasesJsonPlugin`) |
| `src/lib/ttsOfflineDb.ts` | 1–113 | Cache IndexedDB des clips TTS hors-ligne |
| `src/data/lessonIndexRuntime.ts` | 1–60 | Chargement runtime `/tutor/lesson-index.json` |
| `src/data/tutorKnowledgeRuntime.ts` | 1–57 | Chargement runtime `/tutor/knowledge.json` |
| `src/data/glossaireRuntime.ts` | 1–46 | Chargement glossaire |
| `src/index.css` | 1–463 | Polices auto-hébergées `/fonts/*.woff2` |

---

## 2. Audit Disque vs Déclarations (`public/sw.js`, `public/icons/`, `public/fonts/`)

| Ressource vérifiée | Déclaré | Présent sur disque / actif | Verdict |
|---|---|---|---|
| Enregistrement `navigator.serviceWorker.register` | Présumé par `public/sw.js` + `manifest.json` | **0 occurrence** dans `src/` et `index.html` | **ÉCHEC (P0 · DRIFT)** |
| `<link rel="manifest" href="/manifest.json">` | `public/manifest.json` présent | **Absent** de `index.html` | **ÉCHEC (P0 · DRIFT)** |
| URLs dans `public/sw.js` (`CORE_URLS`, leçons, schémas, SVG) | 48 chemins littéraux audités | **33 absents de `public/`** (28 URLs précachées + 6 préfixes dev) | **ÉCHEC (P0 · DRIFT)** |
| Bases tuteur `/tutor/lesson-index.json` & `knowledge.json` | Émises dans `dist/tutor/` par `vite.config.ts:44-45` | **Absentes de `public/sw.js` `CORE_URLS`** | **DRIFT (P2)** |
| Polices `@font-face` (`src/index.css`) | 8 fichiers `.woff2` | **8/8 présents** dans `public/fonts/`, 0 appel Google Fonts CDN | **OK** |
| Icônes PWA (`public/icons/`) | 4 PNG (`192`, `512`, `512-maskable`, `apple-touch-icon`) | **4/4 présents** dans `public/icons/` (mais non liés depuis `index.html`) | **PARTIEL** |

---

## 3. Constats Forensiques Détaillés

### [S11-F001] PWA totalement morte et non enregistrée au runtime (`DRIFT` majeur vs promesse « offline 100% »)
- **Sévérité** : **P0 (Critique)** — **Marqueur `DRIFT`**
- **Preuves exactes** :
  - `public/manifest.json:4` affirme une application utilisable hors-ligne (« offline 100% ») et déclare les icônes PWA (`public/icons/icon-192.png`, `icon-512.png`, `icon-512-maskable.png`).
  - `index.html:1-25` : **aucune balise `<link rel="manifest" href="/manifest.json">`** et **aucune balise `<link rel="apple-touch-icon">`**.
  - Recherche `grep` sur tout `src/` et `index.html` pour `serviceWorker` : **0 résultat**. `public/sw.js` n'est **jamais enregistré** par le navigateur.
- **Impact en production** : L'application n'est **ni installable en PWA** sur Android/iOS, **ni fonctionnelle hors-ligne** après rechargement de la page (un élève sans réseau mobile obtient l'écran d'erreur du navigateur).
- **Recommandation** : Ajouter les balises `<link rel="manifest">` et `<link rel="apple-touch-icon">` dans `index.html`, et enregistrer le Service Worker uniquement **après** correction complète des défauts P0 de `S11-F002`.

---

### [S11-F002] `public/sw.js` structurellement cassé : empoisonnerait le cache et casserait le mode dev s'il était enregistré (Triple `DRIFT`)
- **Sévérité** : **P0 (Critique)** — **Marqueur `DRIFT` × 3**
- **Preuves exactes** :
  1. **`BUILD_ID` jamais substitué** : `public/sw.js:8` définit `const BUILD_ID = '__BUILD_ID__';` avec un commentaire affirmant que le plugin Vite `kunz-sw-build-id` le remplace au build. Or `vite.config.ts:1-106` ne contient **aucun plugin `kunz-sw-build-id`**. Les noms de caches resteraient figés à vie (`...__BUILD_ID__`) et aucun déploiement futur n'invaliderait les anciens bundles.
  2. **Fonction anti-dev définie mais jamais appelée** : `public/sw.js:25-29` définit `isDevAsset(pathname)` (avec un commentaire de 10 lignes documentant un correctif contre la casse Vite dev), mais le handler `fetch` (`public/sw.js:260-274`) **n'appelle jamais `isDevAsset()`**.
  3. **28+ URLs fantômes + empoisonnement du cache par `app.get('*')`** :
     - `public/sw.js:35-67, 97, 109, 131, 174-176` référence 28+ fichiers **inexistants** dans `public/` (notamment `/lessons/lecon_*.html`, `/lessons/phase1..22_*.html`, `/assets/images/mascot-192.png`, `/assets/svt/*.svg`, `/assets-manifest.json`, `/assets/images/schemas/manifest.json`).
     - En production, Express (`server.ts:1072-1074`) répond **`200 OK`** (`index.html`) à chacune de ces 28 URLs manquantes ! Si `sw.js` est activé, `cache.add()` réussit avec `200 OK` et **empoisonne `SHELL_CACHE` en stockant `index.html` sous des clés `.png`, `.svg`, `.json` et `.html`**.
- **Recommandation** : Avant tout enregistrement du SW, générer la liste de précaching automatiquement depuis le manifeste de build Vite (ex. `vite-plugin-pwa` / Workbox `injectManifest`), injecter un vrai hash de build, brancher `isDevAsset()` (ou ne pas enregistrer le SW en dev), et vérifier le `Content-Type` avant toute mise en cache.

---

### [S11-F003] Redirection arbitraire dans `notificationclick` (`openWindow`) + Web Push orphelin
- **Sévérité** : **P1 (Élevée)**
- **Preuves exactes** :
  - `public/sw.js:277-314` : le handler `push` accepte un JSON contenant `data.url`, puis `notificationclick` (`public/sw.js:311`) exécute directement `self.clients.openWindow(url)` **sans aucune validation d'origine (`new URL(url, self.location.origin).origin === self.location.origin`)**.
  - Aucun endpoint backend VAPID/Web Push n'existe dans `server.ts`.
- **Impact en production** : Surface morte non maintenue ; si un push est injecté (ou ultérieurement branché), `openWindow` permet un *open redirect* vers un domaine tiers de phishing depuis le contexte de confiance de l'application installée.
- **Recommandation** : Supprimer le code mort Web Push ou imposer une liste blanche de chemins relatifs de même origine avant tout appel à `openWindow()`.

---

### [S11-F004] Verrouillage permanent d'échec IndexedDB et absence de gestion du cycle de vie (`ttsOfflineDb.ts`)
- **Sévérité** : **P1 (Élevée)**
- **Preuves exactes** :
  - `src/lib/ttsOfflineDb.ts:18-43` :
    - `dbPromise` mémorise la promesse d'ouverture d'IndexedDB. Si `request.onerror` se déclenche (`:37`) ou si `indexedDB.open` lève une exception (`:39`), `dbPromise` reste définitivement résolue à `null` pour toute la durée de la session sans jamais être remise à `null` pour permettre une nouvelle tentative.
    - Absence totale de handlers `request.onblocked`, `db.onversionchange` (devant appeler `db.close()` et réinitialiser `dbPromise = null`), et `db.onclose` (`dbPromise = null`).
- **Impact en production** : Lors d'une mise à jour multi-onglets ou d'une fermeture automatique de la base par iOS Safari/WebKit sous pression mémoire, toutes les transactions TTS ultérieures échouent avec `InvalidStateError` ou restent silencieusement désactivées jusqu'au rechargement complet.
- **Recommandation** : Réinitialiser `dbPromise = null` dans `onerror`, `catch`, `db.onclose` et `db.onversionchange` (avec `db.close()`), et ajouter `request.onblocked`.

---

### [S11-F005] Bases JSON du tuteur absentes du précaching SW + incohérence `theme-color` (`DRIFT`)
- **Sévérité** : **P2 (Moyenne)** — **Marqueur `DRIFT`**
- **Preuves exactes** :
  - `src/data/lessonIndexRuntime.ts:23-24, 46-59` et `src/data/tutorKnowledgeRuntime.ts:21, 43-56` : le commentaire `:23` affirme que `/tutor/lesson-index.json` est « précaché par le SW ». Or bien que `vite.config.ts:44-45` (`tutorBasesJsonPlugin`) émette ces deux fichiers dans `dist/tutor/`, **ni l'un ni l'autre n'apparaît dans `public/sw.js` `CORE_URLS`**. Hors-ligne, le tuteur se dégrade silencieusement en réponses vides (« لم أجد »).
  - `public/manifest.json:9` définit `"theme_color": "#006d37"` alors que `index.html:18` définit `<meta name="theme-color" content="#0D9488">`.
- **Recommandation** : Inclure `/tutor/lesson-index.json` et `/tutor/knowledge.json` dans le précaching généré au build, et harmoniser `theme_color`.

---

## 4. Matrice Synthétique des Risques (Tranche 11)

| ID | Sévérité | Type | Fichier:Ligne | Statut |
|---|---|---|---|---|
| `S11-F001` | **P0** | `DRIFT` PWA Morte | `index.html:1-25` · `public/manifest.json:4` · `src/` (0 register) | Prouvé |
| `S11-F002` | **P0** | `DRIFT` SW / Cache Poisoning | `public/sw.js:8,25-67,260-274` · `vite.config.ts:1-106` · `server.ts:1072` | Prouvé |
| `S11-F003` | **P1** | Sécurité SW (`openWindow`) | `public/sw.js:277-314` | Prouvé |
| `S11-F004` | **P1** | Résilience IndexedDB | `src/lib/ttsOfflineDb.ts:18-43` | Prouvé |
| `S11-F005` | **P2** | `DRIFT` Tuteur Offline & Theme | `lessonIndexRuntime.ts:23-24` · `public/sw.js` · `manifest.json:9` / `index.html:18` | Prouvé |
