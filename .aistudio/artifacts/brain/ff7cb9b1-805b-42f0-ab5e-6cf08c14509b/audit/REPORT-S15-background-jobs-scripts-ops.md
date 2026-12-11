# RAPPORT D'AUDIT FORENSIQUE — TRANCHE 15
## Tâches de Fond, Cron, Queues, Migrations & Scripts Opérationnels (`kenz-al-ouloum`)

- **Couche** : Couche 4 — Fiabilité, Performance & Architecture
- **Mode** : MODE B (Audit forensique lecture seule — zéro modification du code source)
- **Date d'exécution** : 2026-11-28
- **Verdict global Tranche 15** : **NO-GO (3 × P1, 3 × P2, 3 × DRIFT)**

---

## 1. Périmètre Audité & Fichiers Lus

| Fichier | Lignes auditées | Rôle opérationnel / job |
|---|---|---|
| `scripts/generateOfflineAudioPack.ts` | 1–457 | Générateur batch MP3 hors-ligne (`npm run audio:pack`) |
| `scripts/emit_lesson_index_json.ts` | 1–17 | Émission build JSON tuteur (`vite.config.ts`) |
| `package.json` | 1–41 | Scripts npm (vérification de l'absence de `test:build`) |
| `src/components/WeeklyMysteryChestCard.tsx` | 1–226 | Coffre hebdomadaire + timer d'ouverture |
| `src/components/WilayaLeagueLeaderboardCard.tsx` | 1–273 | Classement hebdomadaire et compte à rebours dimanche 00:00 |
| `src/components/LessonBooksTreasurePanel.tsx` | 1–130 | Persistance directe `localStorage` |
| `src/components/OfficialBacGuidePanel.tsx` | 1–120 | Persistance directe `localStorage` |
| 10 autres panneaux T15 (scan automatisé) | Complet | Vérification des accès `localStorage` |

---

## 2. Résultats de Tests Exécutés

- `npx --yes tsx --test src/lib/lessonUnderstanding.test.ts` : **`3 pass / 0 fail`** (`duration_ms 4.75`).
- **Angle mort QA critique** : **0 test** ne couvre `scripts/generateOfflineAudioPack.ts` (457 lignes) ni `scripts/emit_lesson_index_json.ts`.

---

## 3. Constats Forensiques Détaillés

### [S15-F001] `scripts/generateOfflineAudioPack.ts` : écriture non atomique, `exit(0)` malgré des échecs, `CONCURRENCY` non validé et cause racine des 175 MP3 manquants
- **Sévérité** : **P1 (Élevée)** — **Marqueur `DRIFT`**
- **Preuves exactes** :
  1. **Écrasement silencieux du manifeste sur `TTS_CONCURRENCY` invalide (`:42, 397, 444`)** :
     - `const CONCURRENCY = Number(process.env.TTS_CONCURRENCY || 14);` (`:42`).
     - Si `TTS_CONCURRENCY` vaut `"abc"` (`NaN`), `"0"` ou `"-1"`, `Array.from({ length: CONCURRENCY })` (`:397`) lance **0 worker**, ne génère aucun clip, **écrase quand même `src/data/offlineTtsManifest.ts`** (`:444`) et termine avec **code de sortie `0`**.
  2. **Code de sortie `0` même quand `failed > 0` ou batch incomplet (`:384-390, 444-451`)** :
     - Même si 100 % des clips échouent (`failed > 0`) ou qu'il reste `remaining > 0` clips manquants, le script réécrit le manifeste partiel et quitte avec `exit code 0` — c'est le mécanisme opérationnel exact qui a laissé le dépôt dans l'état cassé actuel (`555/730` MP3 sur disque, `S12-F001`).
  3. **Écriture non atomique susceptible de figer des MP3 tronqués (`:271-291, 308-315, 372`)** :
     - `ffmpeg` écrit directement dans `outPath` (`public/audio/capitaine/${slug}.mp3`) sans fichier temporaire `.tmp` + `rename` atomique, et sans timeout sur `execFile('ffmpeg', ...)`. Si le process est interrompu (`SIGINT`/`SIGKILL`) après 1 500 octets écrits, `fileReady()` (`:311`, `info.size >= 1500`) considérera définitivement ce MP3 corrompu/tronqué comme « prêt » lors de toutes les exécutions suivantes.
     - *Vérification positive* : `execFile('ffmpeg', [...])` (`:271`) n'invoque pas de shell (pas d'injection shell via `TTS_BITRATE`), mais `TTS_BITRATE` n'est pas validé par regex et `:426` code en dur `bitrateKbps: 24` dans le manifeste généré même si `TTS_BITRATE` est modifié (**`DRIFT`**).
- **Recommandation** : Valider `CONCURRENCY` (`Number.isInteger` dans `[1, 32]`) et `TTS_BITRATE` (`/^\d+k$/`), transcoder vers `${outPath}.tmp` puis `rename()` atomique avec timeout `ffmpeg`, et sortir avec `process.exitCode = 1` dès que `failed > 0`.

---

### [S15-F002] Dérive documentaire (`DRIFT`) : le verrou build `tutorLeconsJson.lock.test.ts` et le script `npm run test:build` n'existent pas
- **Sévérité** : **P1 (Élevée)** — **Marqueur `DRIFT`**
- **Preuves exactes** :
  - `scripts/emit_lesson_index_json.ts:8-10` affirme :
    ```ts
    // Aucune transformation de contenu : les données restent EXACTEMENT celles
    // des modules sources (verrou src/build/tutorLeconsJson.lock.test.ts à chaque
    // `npm run test:build`).
    ```
  - Même affirmation dans `src/smartTutorEngine.ts:383`.
  - Preuve de contradiction :
    1. Le fichier `src/build/tutorLeconsJson.lock.test.ts` **n'existe pas** dans le dépôt ;
    2. `package.json:6-14` ne définit **aucun script `test:build`** (uniquement `dev`, `start`, `build`, `preview`, `clean`, `lint`, `audio:pack`).
  - De plus, `vite.config.ts:34-35` appelle `JSON.stringify(mod.donnees)` sans aucun garde-fou de taille ni test d'intégrité post-émission.
- **Recommandation** : Créer un vrai test de parité entre `LESSON_INDEX`/`TUTOR_KNOWLEDGE` et les JSON émis dans `dist/tutor/` (ou supprimer les fausses références dans les commentaires) et ajouter un script npm `test` global dans `package.json`.

---

### [S15-F003] Absence totale de tâches opérationnelles serveur (purge, archivage, rotation & backup de `.kunz_server_store`)
- **Sévérité** : **P1 (Élevée)**
- **Preuves exactes** :
  - `server.ts` et `server/securityEngine.ts` : aucun `setInterval` de maintenance, aucun endpoint/script d'export/backup chiffré de `.kunz_server_store/licenses.json`, aucune purge/archivage des demandes de paiement rejetées (`paymentRequests`) ou licences expirées (`licenses`).
  - Sur conteneur Cloud Run éphémère (sans volume persistant externe ni tâche de synchronisation DB), un redéploiement ou redémarrage de révision entraîne une perte complète du store local (constat croisé avec Tranche 03) sans mécanisme de sauvegarde automatique.
- **Recommandation** : Migrer vers un stockage externe durable (ou ajouter un job périodique de snapshot/archivage + purge des demandes expirées/rejetées > 90 jours).

---

### [S15-F004] Classement hebdomadaire Wilaya figé lors du passage à minuit dimanche (onglet ouvert) + timer non nettoyé dans `WeeklyMysteryChestCard`
- **Sévérité** : **P2 (Moyenne)**
- **Preuves exactes** :
  - `src/components/WilayaLeagueLeaderboardCard.tsx:42-51` :
    ```tsx
    const board = useMemo(
      () => buildWilayaLeaderboard({ wilayaCode, studentName, weeklyXp, streakDays }),
      [wilayaCode, studentName, weeklyXp, streakDays],
    );
    ```
    Le compte à rebours `board.week.resetCountdownAr` (qui affiche le temps restant avant le reset dimanche 00:00) n'a **aucune dépendance temporelle ni timer de rafraîchissement**. Si un onglet reste ouvert durant la soirée de samedi jusqu'au passage de minuit dimanche, le compte à rebours reste gelé sur sa valeur initiale et le classement ne bascule jamais sur la nouvelle semaine tant que l'élève ne recharge pas l'app.
  - `src/components/WeeklyMysteryChestCard.tsx:43-51` : `window.setTimeout(() => { onClaimChest(); setOpeningAnim(false); setVaultOpen(true); }, 320)` n'est jamais annulé au démontage du composant (`clearTimeout` absent) et repose sur l'horloge locale client uniquement.
- **Recommandation** : Rafraîchir le tick horaire (ex. toutes les 60 s) dans `WilayaLeagueLeaderboardCard` avec recalcule automatique au changement de semaine, et nettoyer le `setTimeout` via `useRef` + `useEffect` cleanup dans `WeeklyMysteryChestCard`.

---

### [S15-F005] Persistance locale hétérogène hors chiffrement et hors `stateConsistencyCheck` dans 2 panneaux pédagogiques
- **Sévérité** : **P2 (Faible à Moyenne)**
- **Preuves exactes** :
  - `src/components/LessonBooksTreasurePanel.tsx:28, 39, 77` (`kunz_treasure_mastered_exercises_v1`) et `src/components/OfficialBacGuidePanel.tsx:34, 39, 59` (`kunz_onec_candidate_checklist_v1`) lisent et écrivent directement dans `window.localStorage` en clair, en contournant `secureLocalStorage` et `stateConsistencyCheck`.
  - *Vérification positive* : Les 10 autres panneaux T15 n'accèdent pas directement à `localStorage`, et les 2 panneaux ci-dessus protègent bien `JSON.parse` par `try/catch` + `Array.isArray(parsed)` (donc pas de crash sur JSON corrompu, mais pas de validation de type des éléments : `[123, null, {}]` serait accepté dans `string[]`).
- **Recommandation** : Filtrer les éléments avec `.filter((x): x is string => typeof x === 'string')` et unifier ces clés sous le gestionnaire de persistance central afin qu'une réinitialisation de profil ou un changement d'élève sur appareil partagé les efface proprement.

---

### [S15-F006] `scripts/generateOfflineAudioPack.ts` : absence de validation anti-collision / détection d'écarts de corpus
- **Sévérité** : **P2 (Moyenne)** — **Marqueur `DRIFT`**
- **Preuves exactes** :
  - `scripts/generateOfflineAudioPack.ts:414-418` : `hashToUrl[e.hash] = e.url;` écrase silencieusement toute collision de hash (`ttsTextHash` sur 16 caractères hex) sans lever d'erreur.
  - Les commentaires d'en-tête (`scripts/generateOfflineAudioPack.ts:2-11`) annoncent `730 clips` alors que `collectAllItems()` collecte aujourd'hui **731** textes (confirmé par l'échec `731 !== 730` dans `offlineAudioPack.test.ts:47`).
- **Recommandation** : Lever une erreur explicite en cas de collision de `hash` ou de `slug` dupliqué dans `collectAllItems()`.

---

## 4. Matrice Synthétique des Risques (Tranche 15)

| ID | Sévérité | Type | Fichier:Ligne | Statut |
|---|---|---|---|---|
| `S15-F001` | **P1** | Fiabilité Script / `DRIFT` | `scripts/generateOfflineAudioPack.ts:42-43,271-291,311,372,426,444` | Prouvé |
| `S15-F002` | **P1** | `DRIFT` Verrou Build Inexistant | `scripts/emit_lesson_index_json.ts:8-10` · `package.json:6-14` | Prouvé |
| `S15-F003` | **P1** | Exploitation / Ops Serveur | `server.ts` · `server/securityEngine.ts` | Prouvé |
| `S15-F004` | **P2** | Rollover Temps & Cleanup Timer | `WilayaLeagueLeaderboardCard.tsx:42-51` · `WeeklyMysteryChestCard.tsx:46-50` | Prouvé |
| `S15-F005` | **P2** | Persistance Hétérogène | `LessonBooksTreasurePanel.tsx:39,77` · `OfficialBacGuidePanel.tsx:39,59` | Prouvé |
| `S15-F006` | **P2** | Collisions & `DRIFT` Corpus | `scripts/generateOfflineAudioPack.ts:2-11,414-418` | Prouvé |
