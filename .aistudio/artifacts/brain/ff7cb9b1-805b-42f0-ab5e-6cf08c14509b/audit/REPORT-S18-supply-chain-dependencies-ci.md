# RAPPORT D'AUDIT FORENSIQUE — TRANCHE 18
## Chaîne Logistique, Dépendances, Conteneurs & CI/CD (`kenz-al-ouloum`)

- **Couche** : Couche 5 — Opérations, Chaîne Logistique, Conformité & Tests
- **Mode** : MODE B (Audit forensique lecture seule — zéro modification du code source)
- **Date d'exécution** : 2026-11-28
- **Verdict global Tranche 18** : **NO-GO (3 × P1, 3 × P2, 2 × DRIFT)**

---

## 1. Inventaire Réel des Fichiers Infra & Dépendances

### A. Présence des fichiers CI / Conteneurs / Lockfiles (vérifié sur disque)
- `.github/` : **ABSENT** *(contredit le badge CI `ci.yml` de `README.md:3` — `DRIFT`)*
- `Dockerfile` / `.dockerignore` : **ABSENTS**
- `.nvmrc` / `.node-version` : **ABSENTS**
- `package-lock.json` / `yarn.lock` / `pnpm-lock.yaml` : **ABSENTS**
- `bun.lock` : **PRÉSENT** (seul lockfile du dépôt)
- `LICENSE` : **PRÉSENT** (`GNU AFFERO GENERAL PUBLIC LICENSE Version 3`)

### B. Résolution `bun.lock` vs `package.json` & Usage Réel
| Paquet | Section `package.json` | Plage déclarée | Résolu (`bun.lock`) | Imports réels | Observation |
|---|---|---|---|---:|---|
| `express` | `dependencies` | `^4.21.2` | `4.22.3` | 1 (`server.ts`) | Caret non épinglé (dérive mineure) |
| `@google/genai` | `dependencies` | `^3.6.1` | `3.6.1` | 1 (`server.ts`) | OK |
| `msedge-tts` | `dependencies` | `^2.1.1` | `2.1.1` | 2 (`server.ts`, script) | Protocole privé MS Edge non officiel |
| `vite` | `dependencies` | `^8.3.0` | `8.3.8` | 2 (`server.ts` dev, `vite.config.ts`) | Outil de build/dev en `dependencies` prod |
| `@tailwindcss/vite` | `dependencies` | `^4.3.3` | — | 1 (`vite.config.ts`) | **Mal classé** (dev/build only) |
| `@vitejs/plugin-react` | `dependencies` | `^6.1.1` | — | 1 (`vite.config.ts`) | **Mal classé** (dev/build only) |
| `esbuild` | `devDependencies` | `^0.25.0` | `0.25.12` | 1 (`vite.config.ts`) | Directement importé (OK en devDeps) |
| `autoprefixer` | `devDependencies` | `^10.4.21` | — | **0** | **Dépendance morte** (Tailwind v4 utilise LightningCSS) |
| `tsx` | `devDependencies` | `^4.21.0` | `4.23.15` | CLI (`dev`, `audio:pack`) | Absent en prod si `--omit=dev` |
| `typescript` | `devDependencies` | `^7.0.2` | `7.0.2` | CLI (`lint`) | Version majeure récente non épinglée |
| Transitives sécurité | `bun.lock` | — | `ws@8.23.0`, `path-to-regexp@0.1.13`, `send@0.19.2`, `serve-static@1.16.3`, `cookie@0.7.2`, `body-parser@1.20.9` | — | Versions Express 4.22.3 récentes (post-CVE 2024), mais non verrouillées pour `npm` |

---

## 2. Constats Forensiques Détaillés

### [S18-F001] Absence totale de pipeline CI/CD, de script `npm test`, de `Dockerfile` et de contrainte `engines` (`DRIFT`)
- **Sévérité** : **P1 (Élevée)** — **Marqueur `DRIFT`**
- **Preuves exactes** :
  - Aucun dossier `.github/workflows/` n'existe, contredisant directement le badge `[![CI](.../ci.yml/badge.svg)]` en tête de `README.md:3`.
  - `package.json:6-14` ne contient **aucun script `"test"`** ni `"audit"`, ni aucun champ `"engines"` (contredisant `README.md:93` qui déclare `"Node.js >= 22.14 (engines, dur)"`).
  - **Impact directement observé dans cet audit** : L'absence de CI exécutant `tsx --test` et `npm start` a laissé entrer en production **2 tests unitaires en échec** (`offlineAudioPack.test.ts`), **175 MP3 manquants**, un **bundle initial de 6,09 Mo**, et un **`npm start` qui crashe au boot** (`S17-F001`) !
- **Recommandation** : Ajouter `.github/workflows/ci.yml` exécutant systématiquement : `npm run lint`, `npm test` (tous les `*.test.ts`), `npm run build`, un test smoke de démarrage `npm start` + `/api/health`, et un scan vulnérabilités (`npm audit --audit-level=high`). Ajouter `"engines": { "node": ">=22.14.0" }`.

---

### [S18-F002] Divergence de gestionnaire de paquets (`bun.lock` seul, pas de `package-lock.json`) + plages caret `^` sur 100 % des dépendances
- **Sévérité** : **P1 (Élevée)**
- **Preuves exactes** :
  - Le dépôt ne contient que `bun.lock`, alors que `package.json:7-13` et `README.md:96-99` documentent un workflow `npm` / `node` / `npx`.
  - Les 21 dépendances de `package.json:15-39` utilisent toutes des plages caret `^` (`express ^4.21.2` résout déjà `4.22.3`, `react ^19.0.1` résout `19.3.1`, `motion ^12.23.24` résout `12.43.0`).
- **Impact en production** : En déploiement Node/npm (Cloud Run / Docker), `npm ci` est impossible ; `npm install` résout dynamiquement les dernières versions mineures/patch à chaque build (builds non reproductibles, risque d'attaque supply-chain sur compromission d'une version mineure).
- **Recommandation** : Standardiser sur un unique gestionnaire de paquets, commiter son lockfile officiel (`package-lock.json` si `npm`, ou utiliser `bun install --frozen-lockfile` partout) et épingler les dépendances critiques.

---

### [S18-F003] Dépendance de production non officielle et sans SLA : `msedge-tts`
- **Sévérité** : **P1 (Élevée)**
- **Preuves exactes** :
  - `package.json:23` (`"msedge-tts": "^2.1.1"`) importée directement dans `server.ts:9` en voie **primaire** de synthèse vocale (`POST /api/tts`).
  - Cette bibliothèque s'appuie sur le reverse-engineering du WebSocket privé Microsoft Edge Read Aloud (sans contrat API, sans SLA, avec historique fréquent de coupures 403/header Sec-MS-GEC).
- **Impact en production** : Rupture potentielle sans préavis du TTS dynamique sur tous les textes hors pack statique (aggravée par les 175 MP3 manquants `S12-F001` et l'absence de circuit-breaker `S13-F003`).
- **Recommandation** : Maintenir un pack MP3 hors-ligne 100 % complet (éliminant la dépendance runtime pour le contenu statique) et utiliser un fournisseur TTS officiel avec SLA/clé dédiée (Google Cloud TTS / Gemini TTS) comme voie primaire en ligne.

---

### [S18-F004] Mauvais classement `dependencies` vs `devDependencies` et dépendance morte `autoprefixer`
- **Sévérité** : **P2 (Moyenne)**
- **Preuves exactes** :
  - `package.json:17-18, 27` : `@tailwindcss/vite`, `@vitejs/plugin-react` et `vite` sont déclarés dans `dependencies` (installés en production) alors qu'ils ne servent qu'au build ou au mode dev (`server.ts:1080` n'importe `vite` que dans la branche `else` `!IS_PROD`).
  - `package.json:33` : `"autoprefixer": "^10.4.21"` n'est importé nulle part (0 référence dans tout le dépôt, inutile avec Tailwind CSS v4 `@tailwindcss/vite`).
- **Recommandation** : Déplacer `@tailwindcss/vite` et `@vitejs/plugin-react` (et `vite` si dev-only) en `devDependencies`, et supprimer `autoprefixer`.

---

### [S18-F005] Métadonnées `package.json` génériques (`"name": "react-example"`, `"version": "0.0.0"`)
- **Sévérité** : **P2 (Faible)**
- **Preuves exactes** :
  - `package.json:2-4` : `"name": "react-example"`, `"version": "0.0.0"` — aucune version sémantique publiée pour corréler les builds, les caches SW ou les logs d'incidents.
- **Recommandation** : Renseigner une version sémantique traçable (`"version": "1.0.0"` ou injectée au build) et cohérente avec le nom du projet.

---

### [S18-F006] Conformité licence AGPL-3.0 & provenance des actifs
- **Sévérité** : **P2 (Observation conformité)**
- **Preuves exactes** :
  - `LICENSE` est bien `GNU AFFERO GENERAL PUBLIC LICENSE Version 3` (cohérent avec `README.md:117`). Les dépendances majeures (`react`, `express`, `vite`, `lucide-react`, `@google/genai`, `recharts`, `motion`, `msedge-tts`) sont sous licences permissives (MIT/Apache-2.0/ISC), compatibles avec une distribution sous AGPL-3.0.
  - En revanche, `package.json` omet le champ `"license": "AGPL-3.0-only"` et aucun fichier `NOTICE` / attribution de polices (`public/fonts/*.woff2` Noto Kufi Arabic / Work Sans — OFL 1.1) n'est inclus.

---

## 3. Matrice Synthétique des Risques (Tranche 18)

| ID | Sévérité | Type | Fichier:Ligne | Statut |
|---|---|---|---|---|
| `S18-F001` | **P1** | CI/CD Absent & `DRIFT` | `.github/` (absent) · `package.json:6-14` · `README.md:3,93` | Prouvé |
| `S18-F002` | **P1** | Reproductibilité / Lockfile | `bun.lock` (seul) · `package.json:15-39` | Prouvé |
| `S18-F003` | **P1** | Supply Chain (`msedge-tts`) | `package.json:23` · `server.ts:9,124` | Prouvé |
| `S18-F004` | **P2** | Hygiène Dépendances | `package.json:17-18,27,33` | Prouvé |
| `S18-F005` | **P2** | Traçabilité Release | `package.json:2-4` | Prouvé |
| `S18-F006` | **P2** | Conformité Licences | `package.json` · `LICENSE` · `public/fonts/` | Prouvé |
