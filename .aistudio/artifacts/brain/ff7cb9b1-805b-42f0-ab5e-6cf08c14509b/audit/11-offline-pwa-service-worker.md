# Tranche 11 — Mode Hors-Ligne, PWA, Service Workers & Synchronisation

- **Couche** : Couche 3 — Contrats API, État Client & Échanges de Données
- **Rôle** : Principal Frontend / PWA Engineer & SRE
- **Mode cible** : **MODE B** (Exécution autonome — zéro modification du code produit)

---

## 1. Propriété Exclusive (Périmètre)

### Fichiers exclusifs (27 fichiers)
- `public/sw.js` (315L)
- `public/manifest.json` (39L)
- `index.html` (25L)
- `src/lib/ttsOfflineDb.ts` (113L)
- `src/lib/ttsKey.ts`
- `src/data/offlineTtsManifest.ts`
- `src/data/capitaineVoices.ts`
- `src/data/captainVoiceReactions.ts`
- `src/data/lessonIndexRuntime.ts`
- `src/data/tutorKnowledgeRuntime.ts`
- `src/data/glossaireRuntime.ts`
- `src/data/useBasesTuteur.ts`
- `public/icons/*` (4 PNGs)
- `public/fonts/*` (8 WOFF2s)
- `public/logo_capitaine_avatar.png`, `public/logo_morchid.png`, `public/logo_site.png`

## 2. Hors Périmètre (Exclusions Strictes)
- Moteur audio `arabicTts.ts` & lecture Web Audio / MP3 → **Tranche 12**
- Chiffrement `localStorage` → **Tranche 03**
- Configuration build Vite globale → **Tranche 17**

## 3. Tests à Auditer (Anti-Tautologie)
- `src/lib/offlineAudioPack.test.ts`
- **Alerte couverture** : `public/sw.js`, `src/lib/ttsOfflineDb.ts`, `src/lib/ttsKey.ts`, `src/data/lessonIndexRuntime.ts`, `src/data/tutorKnowledgeRuntime.ts` n'ont **aucun test dédié**.

---

## 4. Hypothèses Techniques Ancrées (à Prouver ou Réfuter par le Code)

1. **PWA totalement non activée au runtime (`sw.js` jamais enregistré, `manifest.json` jamais lié)** (`index.html:1-25`, `src/main.tsx:1-6`, résultat `grep serviceWorker = 0`) :
   - `index.html` ne contient **aucun `<link rel="manifest" href="/manifest.json" />`** ni `<link rel="apple-touch-icon" ...>` bien que `public/manifest.json` et `public/icons/apple-touch-icon.png` existent.
   - Aucun fichier dans `src/` n'appelle `navigator.serviceWorker.register('/sw.js')` ! L'application ne peut ni s'installer en PWA ni fonctionner hors-ligne après fermeture du navigateur (`DRIFT` majeur par rapport à `manifest.json:5` qui promet `"offline 100%"`).
2. **Code mort & dérive `DRIFT` dans `public/sw.js` : `isDevAsset()` définie mais jamais appelée** (`public/sw.js:25-29, 260-274`) : un commentaire de 10 lignes explique que `isDevAsset` protège le serveur de dev contre le cache de `/src/*.tsx`, `/@vite/`, etc., mais le listener `fetch` (`:260-274`) **n'appelle jamais `isDevAsset(url.pathname)`** ! Si le SW venait à être enregistré, il mettrait en cache les modules dev.
3. **Plugin Vite `kunz-sw-build-id` inexistant — `__BUILD_ID__` jamais remplacé** (`public/sw.js:1-9` vs `vite.config.ts:1-106`) : `BUILD_ID` reste littéralement la chaîne `'__BUILD_ID__'` dans `dist/sw.js`, empêchant toute invalidation de cache lors des déploiements successifs !
4. **28 URLs précachées inexistantes dans `public/sw.js`** (`public/sw.js:35-67, 97, 109`) : `CORE_URLS` liste 25 fichiers `/lessons/*.html`, `/assets/images/mascot-192.png`, `/assets/svt/*.svg` + `collectChunkAssets()` fetch `/assets-manifest.json` + `collectSchemaAssets()` fetch `/assets/images/schemas/manifest.json` — **aucun de ces fichiers n'existe dans `public/` ni n'est généré par `vite.config.ts`**, provoquant ~30 requêtes 404/SPA-HTML silencieusement avalées (`catch {}` `:132, 157, 243`) à chaque installation !
5. **Poisoning du cache SW par le fallback SPA `200 OK` (`index.html`)** (`public/sw.js:131, 174-176` + `server.ts:1072-1074`) : en production, `app.get('*', sendFile('index.html'))` répond `200 OK` (`response.type === 'basic'`) pour TOUTES les 28 URLs inexistantes ci-dessus ! `cache.add()` stocke donc `index.html` sous les clés `/lessons/*.html` et `/assets-manifest.json` !
6. **Redirection / ouverture d'URL non validée dans `notificationclick`** (`public/sw.js:277-314`) : `event.notification.data?.url` provient directement du payload `push` JSON sans validation `same-origin` avant `self.clients.openWindow(url)` (`:311`). De plus, l'application n'a aucun backend Web Push (`VAPID`), rendant les handlers `push` orphelins.
7. **Fuite ou blocage permanent d'IndexedDB dans `ttsOfflineDb.ts`** (`src/lib/ttsOfflineDb.ts:18-43`) : si `indexedDB.open` échoue temporairement (`onerror` `:37`), `dbPromise` reste définitivement résolu à `null` pour toute la durée de vie de l'onglet (`if (dbPromise) return dbPromise;`). De plus, aucun handler `onblocked` ni `onversionchange` (`db.close()`) n'est présent, et `db.onclose` n'invalide pas `dbPromise` (ce qui déclenche `InvalidStateError` sur les transactions suivantes si le navigateur ferme la connexion).
8. **Rupture offline des bases JSON du tuteur (`lessonIndexRuntime.ts`, `tutorKnowledgeRuntime.ts`, `glossaireRuntime.ts`)** : vérifier les chemins `fetch('/tutor/lesson-index.json')` et `fetch('/tutor/knowledge.json')` émis par `vite.config.ts`, leur comportement en mode dev (`server.ts` + Vite middleware) vs prod, et en mode hors-ligne sans SW actif.
9. **Cohérence `manifest.json` vs `index.html`** (`public/manifest.json:9` `theme_color: "#006d37"` vs `index.html:18` `theme-color: "#0D9488"`) et vérification que les 8 polices `public/fonts/*.woff2` sont bien référencées dans `src/index.css` (ou s'il existe des appels CDN Google Fonts cassant le 100 % offline).

---

## 5. Protocole Forensique & Format de Sortie
- Vérifier chaque ressource référencée par `sw.js`, `manifest.json`, `index.html` et `*Runtime.ts` contre l'arborescence réelle.
- Produire les constats `T11-01`… au format standard (Section 6).
