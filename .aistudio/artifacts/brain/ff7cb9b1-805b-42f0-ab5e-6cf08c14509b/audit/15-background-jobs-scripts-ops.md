# Tranche 15 — Tâches de Fond, Cron, Queues, Migrations & Scripts Opérationnels

- **Couche** : Couche 4 — Fiabilité, Performance & Architecture
- **Rôle** : SRE & Principal Software Engineer
- **Mode cible** : **MODE B** (Exécution autonome — zéro modification du code produit)

---

## 1. Propriété Exclusive (Périmètre)

### Fichiers exclusifs (16 fichiers)
- `scripts/emit_lesson_index_json.ts` (17L)
- `scripts/generateOfflineAudioPack.ts` (457L)
- `src/components/WeeklyMysteryChestCard.tsx`
- `src/components/WilayaLeagueLeaderboardCard.tsx`
- `src/components/LessonUnderstandingModal.tsx`
- `src/components/OfficialBacGuidePanel.tsx`
- `src/components/TextbookAlignmentPanel.tsx`
- `src/components/SilverMethodologyGuidePanel.tsx`
- `src/components/SilverSeriesCasesPanel.tsx`
- `src/components/LessonBooksTreasurePanel.tsx`
- `src/components/ManhadjiyaBooksTreasurePanel.tsx`
- `src/components/ManhadjiyaExercisesPanel.tsx`
- `src/components/ManhadjiyaExploreCards.tsx`
- `src/components/CapitaineGoldSummariesPanel.tsx`
- `src/components/GoldSummaryCard.tsx`
- `src/components/GlossaireCapitaine.tsx`

## 2. Hors Périmètre (Exclusions Strictes)
- Timers navigateur `App.tsx` & notifications quotidiennes → **Tranche 07**
- Config build `vite.config.ts` globale → **Tranche 17**
- Audit des dépendances & CI/CD → **Tranche 18**

## 3. Tests à Auditer (Anti-Tautologie)
- `src/lib/lessonUnderstanding.test.ts`
- **Alerte couverture** : `scripts/generateOfflineAudioPack.ts` (457L) et `scripts/emit_lesson_index_json.ts` n'ont aucun test ni validation d'idempotence en cas d'interruption partielle.

---

## 4. Hypothèses Techniques Ancrées (à Prouver ou Réfuter par le Code)

1. **Idempotence, reprise sur erreur et concurrence dans `scripts/generateOfflineAudioPack.ts`** (`scripts/generateOfflineAudioPack.ts:42-43, 181, 260`) :
   - Vérifier comment `process.env.TTS_CONCURRENCY` et `process.env.TTS_BITRATE` sont validés (`NaN`, `<= 0`, injection d'argument si passé à un binaire ou SDK).
   - Auditer les 2 blocs `catch {}` vides (`:181, :260`) : une panne partielle peut-elle laisser des fichiers `.mp3` vides/tronqués sur disque tout en écrivant un `src/data/offlineTtsManifest.ts` désynchronisé ?
   - Vérifier pourquoi le script annonce/génère un nombre de clips différent des `555` MP3 actuellement présents dans `public/audio/capitaine/` (vs `706` mentionnés dans `server.ts:819`).
2. **Dérive documentaire & verrou manquant dans `scripts/emit_lesson_index_json.ts`** (`scripts/emit_lesson_index_json.ts:8-10`) : le commentaire affirme l'existence d'un verrou `src/build/tutorLeconsJson.lock.test.ts` exécuté via `npm run test:build` — **ni ce fichier de test ni le script npm `test:build` n'existent dans le dépôt** (`DRIFT` factuel !).
3. **Absence de tâches planifiées serveur (cron/GC/rotation) pour la persistance** (`server/securityEngine.ts`, `server.ts`) : aucun job de purge/archivage des licences expirées, des demandes rejetées, ni de backup automatisé de `.kunz_server_store/licenses.json` ; aucune rotation des caches ou alertes de quota.
4. **Reset hebdomadaire du coffre mystère et classement Wilaya uniquement côté client** (`src/components/WeeklyMysteryChestCard.tsx`, `src/components/WilayaLeagueLeaderboardCard.tsx`) : vérifier les cas limites de changement de semaine pendant qu'un onglet reste ouvert (minuit dimanche) et l'absence de synchronisation serveur.
5. **Persistance locale hétérogène dans les panneaux de contenu** (`src/components/LessonBooksTreasurePanel.tsx:78`, `OfficialBacGuidePanel.tsx:63`) : plusieurs panneaux lisent/écrivent directement `localStorage` en contournant le chiffrement et le suivi `stateConsistencyCheck` — vérifier si des données corrompues dans `localStorage` peuvent faire planter le rendu de ces panneaux.
6. **Intégrité des liens et actions inter-panneaux** (`CapitaineGoldSummariesPanel.tsx`, `GoldSummaryCard.tsx`, `GlossaireCapitaine.tsx`, `ManhadjiyaExercisesPanel.tsx`, `SilverSeriesCasesPanel.tsx`, `TextbookAlignmentPanel.tsx`) : vérifier les appels à `morchidBridge`, TTS et modales pour garantir l'absence d'états orphelins ou de crashes sur données optionnelles manquantes.
7. **Absence de garde de taille/sécurité dans `emit_lesson_index_json.ts` lors du build Vite** (`scripts/emit_lesson_index_json.ts`, couplé à `vite.config.ts`) : vérifier ce qui se passe si `LESSON_INDEX` ou `TUTOR_KNOWLEDGE` contient des références circulaires ou dépasse la mémoire allouée au build.

---

## 5. Protocole Forensique & Format de Sortie
- Lire intégralement `scripts/generateOfflineAudioPack.ts` et auditer les flux d'exécution opérationnels et panneaux assignés.
- Produire les constats `T15-01`… au format standard (Section 6).
