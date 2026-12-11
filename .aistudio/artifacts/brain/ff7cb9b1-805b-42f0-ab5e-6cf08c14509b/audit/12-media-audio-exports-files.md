# Tranche 12 — Fichiers, Médias, Exports, Audio & Visuels

- **Couche** : Couche 3 — Contrats API, État Client & Échanges de Données
- **Rôle** : Principal Frontend Engineer & Sécurité Médias
- **Mode cible** : **MODE B** (Exécution autonome — zéro modification du code produit)

---

## 1. Propriété Exclusive (Périmètre)

### Fichiers exclusifs (578 fichiers : 22 code + 556 médias)
- `src/lib/arabicTts.ts` (557L), `src/lib/microphone.ts`, `src/lib/revisionAlertSound.ts`, `src/lib/victoryEffects.ts`, `src/lib/shareScoreCard.ts`, `src/lib/drillVisuals.ts` (2 160L), `src/lib/scientificVizEngine.ts`, `src/lib/domain1Plates.ts`
- `src/components/Dictaphone.tsx`, `src/components/ShareScoreCardModal.tsx` (204L), `src/components/PlateLightbox.tsx`, `src/components/VisualAide.tsx`, `src/components/DrillVisualCard.tsx`, `src/components/DrillSvgGraphs.tsx`, `src/components/GeologySvgViz.tsx`, `src/components/ScientificSvgGraphs.tsx`, `src/components/ScientificSvgSchemas.tsx`, `src/components/ScientificVisualStudio.tsx`, `src/components/ScientificViz.tsx`
- `src/data/scientificVisualsData.ts`, `src/data/visualAideTextbookMap.ts`, `src/data/brandAssets.ts`
- `public/audio/capitaine/*.mp3` (555 fichiers MP3)
- `src/assets/images/protein_synthesis_unified_1795264785172.jpg`

## 2. Hors Périmètre (Exclusions Strictes)
- Endpoint serveur `POST /api/tts` et fallback Edge/Gemini → **Tranche 13**
- IndexedDB `ttsOfflineDb.ts` → **Tranche 11**
- Script de génération hors-ligne `scripts/generateOfflineAudioPack.ts` → **Tranche 15**

## 3. Tests à Auditer (Anti-Tautologie)
- `src/lib/drillVisuals.test.ts`, `src/lib/revisionAlertSound.test.ts`, `src/lib/scientificVisuals.test.ts`, `src/lib/scientificVizEngine.test.ts`, `src/lib/victoryEffects.test.ts`, `src/lib/visualAideTextbookMap.test.ts`
- **Alerte couverture** : `src/lib/arabicTts.ts` (557L), `src/lib/microphone.ts`, `src/lib/shareScoreCard.ts`, `src/lib/domain1Plates.ts` n'ont **aucun test unitaire**.

---

## 4. Hypothèses Techniques Ancrées (à Prouver ou Réfuter par le Code)

1. **Conflit bloquant entre `Dictaphone.tsx` / `microphone.ts` et `Permissions-Policy: microphone=()`** (`server.ts:264`, `src/lib/microphone.ts:56`, `src/components/Dictaphone.tsx:40`) : vérifier comment le dictaphone gère le refus systématique `NotAllowedError` imposé par l'en-tête HTTP du serveur et si les flux `MediaStream` (`getUserMedia`) sont toujours libérés (`track.stop()`) au démontage du composant.
2. **Dérive du pack audio embarqué (`555` MP3 réels vs `706` annoncés / `offlineTtsManifest.ts`)** (`public/audio/capitaine/`, `src/data/offlineTtsManifest.ts`, `src/data/captainVoiceReactions.ts`, `server.ts:819`) : vérifier que 100 % des URLs `/audio/capitaine/*.mp3` référencées dans `OFFLINE_TTS_BY_HASH` et `captainVoiceReactions.ts` existent physiquement sur disque (et inversement détecter les fichiers MP3 orphelins alourdissant le déploiement).
3. **Fuites mémoire `ArrayBuffer` et `ObjectURL` dans `arabicTts.ts`** (`src/lib/arabicTts.ts:98-113, 165-234`) :
   - `audioMemoryCache` stocke jusqu'à 72 `ArrayBuffer` bruts sans limite en octets ; vérifier également si `playAudioArrayBuffer` (lignes 261–557) crée des `URL.createObjectURL(blob)` sans `URL.revokeObjectURL(...)` en cas d'erreur ou d'interruption (`stopGlobalArabicVoiceOver`).
   - Vérifier les `AudioContext` multiples créés séparément dans `arabicTts.ts:115`, `revisionAlertSound.ts:209` et `victoryEffects.ts:213` (les navigateurs plafonnent le nombre d'`AudioContext` simultanés — typiquement 6 sur Chrome/Safari !).
4. **Races de lecture audio concurrente et double-démarrage** (`src/lib/arabicTts.ts:145-194`) : si `playCaptainReaction` est appelé deux fois à 500 ms d'intervalle pendant que le premier `fetch` est en cours, vérifier que `activeAbortController` annule bien la première lecture et qu'aucune promise résolue tardivement ne démarre deux flux simultanés.
5. **Export PNG Canvas dans `ShareScoreCardModal.tsx` & `shareScoreCard.ts`** (`src/components/ShareScoreCardModal.tsx:30-36, 49-58, 71-99`, `src/lib/shareScoreCard.ts`) :
   - `renderShareScoreCardToDataUrl(payload)` est appelé de façon synchrone dans `useEffect` (`:34`) sur un canvas 1080×1920 ; vérifier le comportement si `canvas.getContext('2d')` vaut `null`, si le nom de l'élève (`studentName`) contient des caractères de contrôle RTL/BiDi ou très longs (débordement texte), ou si une image externe tache le canvas (`SecurityError` sur `toDataURL`).
   - `fetch(imageUrl)` sur un `data:image/png;base64,...` (`:74`) : vérifier la compatibilité avec une future CSP (`connect-src 'self'` bloquerait `fetch('data:...')` !).
6. **Contraste et lisibilité des SVG scientifiques en mode sombre & Night Owl** (`src/components/VisualAide.tsx`, `GeologySvgViz.tsx`, `ScientificSvgGraphs.tsx`, `ScientificSvgSchemas.tsx`, `DrillSvgGraphs.tsx`) : vérifier les couleurs codées en dur (noir `#000`/`#111` sur fond sombre) et les attributs `viewBox`/`preserveAspectRatio` sur mobile 360px.
7. **Chemins d'images cassés ou non optimisés** (`src/lib/domain1Plates.ts`, `src/data/brandAssets.ts`, `src/components/PlateLightbox.tsx`, `src/assets/images/protein_synthesis_unified_1795264785172.jpg`) : vérifier que chaque chemin d'image référencé existe en dev ET après `vite build` (`vite.config.ts:76-90` copie `src/assets` dans `dist/src/assets`).
8. **Accessibilité & nettoyage des effets `VictoryBurstOverlay` / `victoryEffects.ts`** (`src/lib/victoryEffects.ts:213, 266`) : vérifier le respect de `prefers-reduced-motion`, les timers orphelins et le silence si `AudioContext` est bloqué avant geste utilisateur.

---

## 5. Protocole Forensique & Format de Sortie
- Vérifier concrètement la correspondance disque ↔ manifest audio et inspecter `arabicTts.ts:261-557`, `microphone.ts`, `shareScoreCard.ts` en entier.
- Produire les constats `T12-01`… au format standard (Section 6).
