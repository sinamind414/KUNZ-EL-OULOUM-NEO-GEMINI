# Tranche 18 — Chaîne Logistique, Dépendances, Conteneurs & CI/CD

- **Couche** : Couche 5 — Opérations, Chaîne Logistique, Conformité & Tests
- **Rôle** : AppSec Supply Chain & Staff DevOps / SRE
- **Mode cible** : **MODE B** (Exécution autonome — zéro modification du code produit)

---

## 1. Propriété Exclusive (Périmètre)

### Fichiers exclusifs (2 fichiers)
- `package.json` (sections `dependencies`, `devDependencies`, `engines`, métadonnées & politique de versions)
- `bun.lock`

## 2. Hors Périmètre (Exclusions Strictes)
- Scripts npm & `vite.config.ts` → **Tranche 17**
- Exécution des suites de tests → **Tranche 20**

## 3. Tests / Vérifications à Auditer
- Vérifier l'absence de pipeline CI/CD (`.github/workflows/`, `Dockerfile`, `.nvmrc`, `engines`) et auditer la cohérence entre `package.json`, `bun.lock` et `node_modules` installés.

---

## 4. Hypothèses Techniques Ancrées (à Prouver ou Réfuter par le Code)

1. **Divergence de gestionnaire de paquets / lockfile (`bun.lock` seul, pas de `package-lock.json`)** (`package.json`, `bun.lock`) : le projet embarque `bun.lock` mais les scripts/builds standards invoquent `npm` / `node` / `npx`. En déploiement `npm ci`, l'absence de `package-lock.json` empêche un build reproductible et entraîne une résolution libre sur les plages caret `^` !
2. **Plages de versions non épinglées (`^`) sur des dépendances critiques de sécurité et d'exécution** (`package.json:15-39`) : toutes les dépendances (`express`, `@google/genai`, `msedge-tts`, `react`, `recharts`, `vite`, `tsx`, `tailwindcss`) utilisent des carets `^`, exposant aux dérives mineures/breaking silencieuses sans lockfile npm.
3. **Dépendance non officielle et fragile en production : `msedge-tts`** (`package.json`, `server.ts:126-183`) : bibliothèque communautaire s'appuyant sur un endpoint privé WebSocket Microsoft Edge (risque élevé de rupture API, de blocage IP datacenter et d'absence de SLA/maintenance sécurité).
4. **Dépendances potentiellement inutilisées ou mal classées (`dependencies` vs `devDependencies`)** (`package.json:15-39`) :
   - Vérifier chaque paquet listé dans `dependencies` et `devDependencies` contre les `import` réels du dépôt (ex. `dotenv`, `motion`, `recharts`, `tsx`, `@vitejs/plugin-react`, `esbuild` importé dans `vite.config.ts` alors qu'il n'est que dépendance transitive de Vite !).
   - Noter que si `server.ts` requiert `tsx` en production (`Tranche 17`), `tsx` doit être vérifié dans `dependencies` vs `devDependencies`.
5. **Absence totale de garde-fous CI/CD, de `Dockerfile` et de champ `engines`** : aucun workflow CI exécutant automatiquement `lint` (`tsc --noEmit`), les 51 tests (`tsx --test`), `vite build`, ni `npm audit` avant mise en production ; aucune contrainte `"engines": { "node": ">=22" }` dans `package.json`.
6. **Surface d'attaque transitive et vulnérabilités connues (CVE)** (`bun.lock`, `package.json`) : auditer les versions résolues dans `bun.lock` pour `express` (`4.21.2`), `vite`, `esbuild`, `ws` (utilisé par `msedge-tts` / Vite), `path-to-regexp`, `send`, `serve-static`, `cookie`, `body-parser`.
7. **Conformité licence & provenance** (`LICENSE`, `package.json`) : vérifier les licences des dépendances majeures et la cohérence avec `LICENSE` du dépôt (notamment `msedge-tts` et les polices `public/fonts/*.woff2`).

---

## 5. Protocole Forensique & Format de Sortie
- Inspecter les versions exactes résolues dans `bun.lock` et croiser chaque dépendance de `package.json` avec les imports réels via un script Node lecture seule.
- Produire les constats `T18-01`… au format standard (Section 6).
