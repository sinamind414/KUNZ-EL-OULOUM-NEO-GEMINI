# RAPPORT D'AUDIT FORENSIQUE — TRANCHE 12
## Fichiers, Médias, Exports, Audio & Visuels (`kenz-al-ouloum`)

- **Couche** : Couche 3 — Contrats API, État Client & Échanges de Données
- **Mode** : MODE B (Audit forensique lecture seule — zéro modification du code source)
- **Date d'exécution** : 2026-11-28
- **Verdict global Tranche 12** : **NO-GO CRITIQUE (2 × P0 dont 2 TESTS EXISTANTS EN ÉCHEC, 2 × P1, 1 × P2, 4 × DRIFT)**

---

## 1. Périmètre Audité & Fichiers Lus

| Fichier | Lignes auditées | Domaine média / audio / export |
|---|---|---|
| `src/lib/offlineAudioPack.test.ts` | 1–194 | Validation pack audio embarqué (2 assertions **EN ÉCHEC**) |
| `public/audio/capitaine/` | Audit disque complet | 555 fichiers MP3 (43,12 Mo) vs 730 déclarés |
| `src/lib/arabicTts.ts` | 1–557 | Moteur TTS hybride, Web Audio, fallback `HTMLAudioElement`, cache RAM |
| `server.ts` | 261–268, 794–860 | En-tête `Permissions-Policy`, endpoint `/api/tts` |
| `src/lib/microphone.ts` | 1–130 | Abstraction micro Web Speech + pont natif Android |
| `src/components/Dictaphone.tsx` | 1–189 | UI dictée vocale |
| `src/lib/shareScoreCard.ts` | 1–222 | Rendu Canvas 1080×1920 carte de score |
| `src/components/ShareScoreCardModal.tsx` | 1–204 | Export / partage image PNG |
| `src/lib/revisionAlertSound.ts` | 1–320 | Synthétiseur Web Audio alerte de révision |
| `src/lib/victoryEffects.ts` | 1–305 | Synthétiseur Web Audio effets de victoire |
| `src/components/VisualAide.tsx` | 1–927 | Visionneuse planches HD + laboratoire d'expériences |
| `src/lib/drillVisuals.ts`, `domain1Plates.ts`, `brandAssets.ts` | Audit complet + disque | Vérification d'existence des assets statiques |
| `ScientificSvgGraphs.tsx`, `ScientificSvgSchemas.tsx`, `DrillSvgGraphs.tsx`, `GeologySvgViz.tsx` | Audit classes CSS / couleurs | Support Dark Mode SVG |

---

## 2. Preuves Exécutées Verbatim (Tests Couche 3 & Diagnostic Disque)

### A. Exécution des 23 fichiers de tests Couche 3 (`npx --yes tsx --test ...`)
```text
Exit code: 1
# tests 105
# suites 6
# pass 103
# fail 2
# skipped 0
# duration_ms 4104.998583

FAIL 1 — src/lib/offlineAudioPack.test.ts:47:1
  "All 730 static voice-over & reaction texts produce unique deterministic 16-char hashes with zero collisions"
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  731 !== 730

FAIL 2 — src/lib/offlineAudioPack.test.ts:95:1
  "Embedded offline MP3 pack contains all 730/730 static app & reaction audio clips on disk"
  Error: ENOENT: no such file or directory, stat '/app/applet/public/audio/capitaine/gold_phase2_chapitres_3_4_2.mp3'
```

### B. Diagnostic Disque Pack Audio (`public/audio/capitaine/`)
- **Fichiers MP3 présents sur disque** : **555** (`43.12 MB` au total)
- **Entrées déclarées dans `OFFLINE_TTS_BY_HASH`** : **730** (730 fichiers uniques)
- **Fichiers MANQUANTS sur disque** : **175** (soit **23,97 %** du pack cassé — échantillon : `cahier_qcm_0002.mp3`, `cahier_qcm_0004.mp3`..`0007.mp3`, `gold_phase2_chapitres_3_4_2.mp3`)
- **Fichiers orphelins sur disque** : `0`
- **Clips de réaction Capitaine (`CAPTAIN_REACTION_CLIPS`)** : `24 / 24` présents sur disque (`missingCount: 0`)
- **Planches `domain1Plates.ts`, `brandAssets.ts` & `drillVisuals.ts:63`** : `/assets/generated/diagram_protein_synthesis_unified.jpg` existe bien sur disque (`true`), tandis que `src/assets/images/protein_synthesis_unified_1795264785172.jpg` est un doublon non référencé dans `src/assets/images/`.

---

## 3. Constats Forensiques Détaillés

### [S12-F001] 175 MP3 hors-ligne manquants (24 % du pack cassé) + 2 tests unitaires existants en échec (`DRIFT` × 3)
- **Sévérité** : **P0 (Critique — Build/CI Rouge)** — **Marqueur `DRIFT` × 3**
- **Preuves exactes** :
  - **Triple contradiction chiffrée** :
    1. `server.ts:819` annonce **706** clips pré-générés ;
    2. `OFFLINE_TTS_BY_HASH` déclare **730** MP3 ;
    3. `src/lib/offlineAudioPack.test.ts:47` recense **731** textes statiques dans le code ;
    4. `public/audio/capitaine/` ne contient physiquement que **555** fichiers MP3.
  - Les deux tests d'intégrité `src/lib/offlineAudioPack.test.ts:47` et `:95` **échouent actuellement** dans le dépôt (voir sortie verbatim §2).
- **Impact en production** : Pour près d'un quart des explications vocales du Capitaine (notamment cahier QCM et chapitres Gold Phase 2), le lecteur tente de charger un MP3 statique qui renvoie `404` (`server.ts:1068, 1077`), basculant vers `/api/tts` (échec total hors-ligne et surcoût API en ligne).
- **Recommandation** : Régénérer les 175+1 clips manquants (ou resynchroniser le manifeste `OFFLINE_TTS_BY_HASH` avec la source de vérité unique des 731 textes) et bloquer tout merge tant que `offlineAudioPack.test.ts` ne passe pas à 100 %.

---

### [S12-F002] En-tête serveur `Permissions-Policy: microphone=()` bloque totalement `Dictaphone.tsx` + flux Android natif cassé
- **Sévérité** : **P0 (Critique — Fonctionnalité 100 % cassée)**
- **Preuves exactes** :
  1. **Blocage serveur universel du microphone** :
     - `server.ts:264` envoie sur **toutes** les réponses HTTP :
       ```ts
       res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
       ```
     - La directive `microphone=()` interdit strictement au navigateur d'accorder l'accès au micro, même si l'utilisateur l'autorise explicitement.
     - `src/components/Dictaphone.tsx:128-129` : `SpeechRecognition` échoue systématiquement avec `not-allowed` et affiche un message d'erreur trompeur accusant les paramètres navigateur de l'élève.
  2. **Implémentation native Android cassée (`src/lib/microphone.ts:116-128`)** :
     - `dicterNatif()` exécute `await natif.start({ langue })` à la ligne `:121` et appelle **immédiatement `await natif.stop()` à la ligne `:122`** sans attendre que l'élève parle !
     - Dans le bloc `catch`, `natif.removeAllListeners(EVENEMENT_PARTIEL)` n'est pas appelé → fuite d'écouteurs natifs à chaque erreur.
- **Recommandation** : Changer `server.ts:264` en `microphone=(self)` (tout en gardant `geolocation=(), camera=()`), et corriger `dicterNatif()` pour n'appeler `stop()` que sur action utilisateur ou timeout de silence avec nettoyage dans `finally`.

---

### [S12-F003] Fuite mémoire `ObjectURL`, condition de course « audio zombie » dans `decodeAudioData` et 3 `AudioContext` concurrents
- **Sévérité** : **P1 (Élevée)**
- **Preuves exactes** :
  1. **Fuite mémoire `URL.createObjectURL(blob)`** :
     - `src/lib/arabicTts.ts:323-338` : le fallback `HTMLAudioElement` crée une Blob URL (`:324`) révoquée uniquement dans `onended`/`onerror`.
     - Or `stopGlobalArabicVoiceOver()` (`src/lib/arabicTts.ts:211-221`) efface `onended = null` et `onerror = null` **sans appeler `URL.revokeObjectURL(...)`**. De même, si `audio.play()` rejette (`:337`), la Blob URL n'est jamais révoquée.
  2. **Race condition « audio zombie » (superposition de voix)** :
     - `src/lib/arabicTts.ts:175-191` (`playCaptainReaction`) ne vérifie jamais `controller.signal.aborted` après `await res.arrayBuffer()`.
     - `src/lib/arabicTts.ts:303-316` (`playAudioArrayBuffer`) n'a **aucun jeton de génération (`playbackToken`)** autour de `await ctx.decodeAudioData(cloned)` (`:304`). Si l'élève clique « Stop » ou lance un clip B pendant le décodage du clip A, le clip A démarre quand même et parle en superposition avec le clip B.
  3. **3 singletons `AudioContext` distincts + cache RAM sans budget d'octets** :
     - Trois `AudioContext` séparés sont instanciés : `src/lib/arabicTts.ts:101`, `src/lib/victoryEffects.ts:207`, `src/lib/revisionAlertSound.ts:203` (risque d'épuisement du plafond navigateur de 6 contextes audio, notamment sur Safari/iOS).
     - `audioMemoryCache` stocke jusqu'à 72 `ArrayBuffer` sans plafond en mégaoctets.
- **Recommandation** : Stocker et révoquer la Blob URL active dans `stopGlobalArabicVoiceOver()` et dans le `catch` de `play()`; ajouter un compteur monotone `playbackGeneration` vérifié après `arrayBuffer()` et `decodeAudioData()`; mutualiser un `AudioContext` partagé et plafonner le cache mémoire en octets (ex. 15 Mo).

---

### [S12-F004] Export carte de score (`ShareScoreCard`) : polices absentes, débordement de texte, rendu `"NaN / 20"` et `fetch(data:)` fragile CSP
- **Sévérité** : **P1 (Élevée)**
- **Preuves exactes** :
  - `src/lib/shareScoreCard.ts:67` : le Canvas utilise les polices `"Cairo", "Tajawal"`, qui ne sont **jamais chargées** dans `src/index.css` (seules `'Noto Kufi Arabic'` et `'Work Sans'` sont embarquées dans `public/fonts/`). L'image 1080×1920 exportée retombe donc sur la police système par défaut, altérant la typographie arabe.
  - `src/lib/shareScoreCard.ts:86, 113-117` :
    - `ctx.fillText(payload.studentName, ...)` ne passe aucun paramètre `maxWidth` → les noms longs ou chaînes BiDi débordent hors du cadre de la carte.
    - Si `estimatedGrade` vaut `NaN` ou n'est pas fini, la carte affiche littéralement `"NaN / 20"`.
  - `src/components/ShareScoreCardModal.tsx:74` : convertit la Data URL en `Blob` via `await fetch(imageUrl)`, ce qui échoue sous une CSP stricte (`connect-src 'self'` sans `data:`).
- **Recommandation** : Utiliser `'Noto Kufi Arabic'` (après `await document.fonts.ready`), passer `maxWidth` à `fillText`, valider `Number.isFinite(estimatedGrade)` avec fallback sûr, et utiliser `canvas.toBlob()` directement au lieu de `fetch(dataUrl)`.

---

### [S12-F005] Lacunes Dark Mode SVG/VisualAide, pollution globale `window.*` et préférences d'alerte factices (`DRIFT`)
- **Sévérité** : **P2 (Moyenne)** — **Marqueur `DRIFT`**
- **Preuves exactes** :
  1. **Dark Mode incomplet sur visuels scientifiques** :
     - `ScientificSvgGraphs.tsx` (1 188L), `ScientificSvgSchemas.tsx` (672L) et `DrillSvgGraphs.tsx` (1 049L) contiennent `0` classe `dark:bg-` ; `GeologySvgViz.tsx` embarque 4 couleurs hexadécimales sombres codées en dur (`#000` / `#0f172a`).
     - `src/components/VisualAide.tsx:453` fixe `bg-white` en dur sur le conteneur de planche même en mode sombre, et son état de repli d'image cassée (`:471`) utilise `bg-stone-50 text-stone-800` sans variante `dark:`.
  2. **Préférences audio ignorées (`DRIFT`)** :
     - `src/lib/revisionAlertSound.ts:188-197` déclare `REVISION_ALERT_SOUND_STORAGE_KEY` et documente la persistance des préférences utilisateur, mais `load`/`save` sont neutralisés (retournent toujours les valeurs par défaut et ignorent la sauvegarde).
  3. **Pollution globale en production** :
     - `src/lib/revisionAlertSound.ts:267` écrit `window.__kunzLastAlertSound` et `src/lib/victoryEffects.ts:269` écrit `window.__kunzLastVictorySfx` en production.
  4. **Asset dupliqué orphelin** : `src/assets/images/protein_synthesis_unified_1795264785172.jpg` est copié dans `dist/src/assets/` par `vite.config.ts:77-90` bien que `drillVisuals.ts:63` pointe vers `/assets/generated/diagram_protein_synthesis_unified.jpg`.
- **Recommandation** : Adapter les fonds SVG/VisualAide au mode sombre, réactiver ou retirer la clé/UI trompeuse dans `revisionAlertSound.ts`, conditionner les globals de debug à `import.meta.env.DEV`, et supprimer l'image dupliquée orpheline.

---

## 4. Matrice Synthétique des Risques (Tranche 12)

| ID | Sévérité | Type | Fichier:Ligne | Statut |
|---|---|---|---|---|
| `S12-F001` | **P0** | `DRIFT` Pack MP3 / Tests KO | `offlineAudioPack.test.ts:47,95` · `public/audio/capitaine/` (555/730) · `server.ts:819` | **Prouvé (2 FAIL)** |
| `S12-F002` | **P0** | Micro bloqué / Natif cassé | `server.ts:264` · `Dictaphone.tsx:128` · `microphone.ts:116-128` | Prouvé |
| `S12-F003` | **P1** | Fuite mémoire / Race Audio | `arabicTts.ts:101,175-191,211-221,303-338` · `victoryEffects.ts:207` · `revisionAlertSound.ts:203` | Prouvé |
| `S12-F004` | **P1** | Export Canvas / CSP | `shareScoreCard.ts:67,86,113-117` · `ShareScoreCardModal.tsx:74` | Prouvé |
| `S12-F005` | **P2** | `DRIFT` / Dark Mode / Hygiène | `VisualAide.tsx:453,471` · `revisionAlertSound.ts:188-197,267` · `victoryEffects.ts:269` | Prouvé |
