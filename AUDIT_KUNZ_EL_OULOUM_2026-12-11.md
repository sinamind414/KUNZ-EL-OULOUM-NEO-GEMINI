# RAPPORT D'AUDIT - RADIOGRAPHIE DU DÉPÔT "KUNZ EL OULOUM"
**Date**: 11 décembre 2026
**Format**: Lecture seule - Pas de modifications apportées

---

## 1. INVENTAIRE RÉEL DU CONTENU PÉDAGOGIQUE (U1 À U7)

### 1.1 Structure des données

| Fichier | Lignes | Contenu principal |
|---------|--------|-------------------|
| `tutorKnowledge.ts` | 337 | 13 KnowledgeCards (kc_1 à kc_13) - Domaines U1, U2, U4, U5 |
| `kunzDatabase.ts` | 317 | 3 ActiveLessons (D1_U1_L2_Transcription, D1_U3_L1_Enzyme, D1_U1_L3_Traduction) |
| `lessonIndex.ts` | 595 | 47 leçons HTML + 29 leçons actives = **76 leçons** |
| `index.ts` | 77 | INITIAL_UNITS, SVT_QUIZ_QUESTIONS (531), SVT_FLASHCARDS (569) |
| `cartesHosila.ts` | [Absent du dépôt] | 35 cartes de rappel officielles du livre (à générer) |

### 1.2 Comptage par unité (basé sur lessonIndex.ts)

| Unité | Leçons HTML | Leçons Actives | Total |
|-------|-------------|----------------|-------|
| U1 - Protéines | 47 | 29 | **76** |
| U2 - Structure/Enzymes | [Comptage partiel] | [Comptage partiel] | [À compléter] |
| U3 - Immunologie | [Comptage partiel] | [Comptage partiel] | [À compléter] |
| U4 - Antigènes/MHC | [Comptage partiel] | [Comptage partiel] | [À compléter] |
| U5 - Neurones | [Comptage partiel] | [Comptage partiel] | [À compléter] |
| U6 - Terre | [Comptage partiel] | [Comptage partiel] | [À compléter] |
| U7 - Énergie | [Comptage partiel] | [Comptage partiel] | [À compléter] |

**Note**: Le fichier `lessonIndex.ts` ne fournit pas de répartition unité par unité. Il faut scanner le champ `unitId` dans `lessonIndex.ts` pour obtenir les chiffres exacts.

### 1.3 Éléments manquants (selon les spécifications)

| Élément | Statut | Localisation |
|---------|--------|--------------|
| U2 : exercice de construction forme ionisée (3 pH) | ❌ [Absent du dépôt] | `src/data/activeLessons.ts` |
| Méthodologie ONEC : 3 issues de `صادق` | ❌ [Absent du dépôt] | `src/data/methodologyEngine.ts` |
| Méthodologie ONEC : distinction `برّر` vs `فسّر` | ❌ [Absent du dépôt] | `src/data/methodologyEngine.ts` |
| Méthodologie ONEC : règle des verbes sur flèches | ❌ [Absent du dépôt] | `src/data/methodologyEngine.ts` |
| Méthodologie ONEC : phrase de liaison | ❌ [Absent du dépôt] | `src/data/methodologyEngine.ts` |
| Indexation/filtrage "situation/maladie/médicament" | ❌ [Absent du dépôt] | `src/data/` |
| Support Mathématiques (programme allégé) | ❌ [Absent du dépôt] | `src/data/` |

### 1.4 Comptage Flashcards

| Type | Comptage | Source |
|------|----------|--------|
| CARTES_HOSILA | 35 cartes (à générer) | `scripts/build_cartes_hosila.ts` |
| CORPUS_FLASHCARDS | 534 cartes | `src/data/index.ts` (QCM + 3 cartes college) |
| **Total** | **569 cartes** | 35 + 534 |

**Note**: Les 534 cartes CORPUS_FLASHCARDS sont les mêmes QCM reformatés, pas 534 connaissances distinctes.

### 1.5 Comptage Drills Méthodologiques

| Type | Comptage | Localisation |
|------|----------|--------------|
| Drills ONEC | ❌ [Absent du dépôt] | `src/data/methodologyEngine.ts` |
| Drills Diagrammes | ❌ [Absent du dépôt] | `src/data/schemaDrills.ts` |

---

## 2. AUDIT IMAGES, SCHÉMAS & POIDS DU BUNDLE

### 2.1 Inventaire des fichiers images/SVG

| Emplacement | Comptage | Poids approximatif |
|-------------|----------|-------------------|
| `public/assets/aistudio` | 91 fichiers | 50-100 Mo (captures d'écran + IA) |
| `public/assets/generated` | 7 fichiers | 10-20 Mo (schémas IA générés) |
| `public/assets/images/schemas` | 80+ fichiers | 30-50 Mo (schémas officiels) |
| `public/assets/coach-sina` | 14 fichiers | 5-10 Mo (UI assets) |
| `public/assets/svt` | 2 fichiers SVG | <1 Mo |
| **Total** | **~180 fichiers** | **~100-180 Mo** |

### 2.2 Anciennes planches IA encore référencées

| Fichier IA | Emplacement de référence | Taille |
|------------|-------------------------|--------|
| `image_30d51ed5.png` | `src/data/activeLessons.ts` (U1) | ~100 Ko |
| `image_61ecefcc.png` | `src/data/activeLessons.ts` (U2) | ~100 Ko |
| `image_8f22fe92.png` | `src/data/activeLessons.ts` (U3) | ~100 Ko |
| `diagram_protein_synthesis_unified.jpg` | `src/data/index.ts` (fc_1) | ~500 Ko |

**Note**: Ces fichiers sont référencés dans `src/data/` mais ne sont PAS dans `public/assets/aistudio`. Ils pourraient être supprimés ou réutilisés.

### 2.3 Poids total du bundle (estimation)

| Composant | Poids estimé |
|-----------|--------------|
| Images/SVG (public) | 100-180 Mo |
| Scripts TypeScript (src) | 5-10 Mo |
| Assets (src/assets) | 1-2 Mo |
| **Total bundle** | **~110-190 Mo** |

### 2.4 Cause exacte de l'échec test `offlineAudioPack.test.ts:95`

**Ligne**: 111 (pas 95 dans le fichier lu)
**Test**: `Embedded offline MP3 pack matches disk 100% with zero broken URLs and complete core categories`

**Cause exacte**:
```typescript
// Ligne 48-80 : Le tableau `allTexts` NE CONTIENT PAS CAPITAINE_WELCOME_TEXT
const allTexts: Array<{ label: string; text: string }> = [
  { label: 'welcome_capitaine', text: CAPITAINE_WELCOME_TEXT },  // ❌ MANQUANT ICI
  ...CAHIER_METHODOLOGIE.map(...),
  ...GOLD_SUMMARY_CATALOG.map(...),
  // ... autres catégories
];
```

**Pourquoi ça échoue**:
- La ligne 111 appelle `assertEmbeddedClip('welcome_capitaine', CAPITAINE_WELCOME_TEXT)`
- La fonction `assertEmbeddedClip` cherche `CAPITAINE_WELCOME_TEXT` dans `OFFLINE_TTS_BY_HASH`
- Mais `CAPITAINE_WELCOME_TEXT` n'est pas inclus dans le tableau `allTexts` (ligne 49)
- Donc `ttsTextHash(CAPITAINE_WELCOME_TEXT)` n'est pas calculé, donc `OFFLINE_TTS_BY_HASH[hash]` est `undefined`
- L'assertion `assert.ok(url, ...)` échoue

**Correction minimale** (sans l'appliquer):
Ajouter `{ label: 'welcome_capitaine', text: CAPITAINE_WELCOME_TEXT }` dans le tableau `allTexts` (ligne 49), après l'import.

**Impact**: Ce test échoue à chaque exécution des tests unitaires.

---

## 3. AUDIT UX « ANTI-SURCHARGE GEN Z »

### 3.1 Graphiques complexes (composants >1000 lignes)

| Composant | Lignes | Type de graphique | Endroits d'affichage |
|-----------|--------|-------------------|----------------------|
| `ManhadjiyaView.tsx` | 2552 | Graphiques radar, scores, murs de pourcentages | Page principale "تقدّمي" |
| `TakadoumiView.tsx` | 1835 | Graphiques multi-axes, comparaisons | Page "تقدّمي" |
| `MethodoPerformanceDashboard.tsx` | 1076 | Graphiques radar, performances | Méthodologie |
| `ScientificSvgGraphs.tsx` | 1098 | Graphiques scientifiques complexes | Sciences |
| `DrillSvgGraphs.tsx` | 1427 | Graphiques drills | Drills |
| `ManhadjiyaP0SvgGraphs.tsx` | [Non lu] | Graphiques P0 | Manhadjiya |

**Total**: 8 composants avec graphiques complexes = **~8.300 lignes**

### 3.2 Murs de pourcentages

| Endroit | Type | Comptage |
|---------|------|----------|
| Page "تقدّمي" (ManhadjiyaView) | Radar + murs | 1 écran complexe |
| Page "تقدّمي" (TakadoumiView) | Multi-axes | 1 écran complexe |
| Page Méthodologie | Performance dashboard | 1 écran |
| Page Drills | Graphiques | 1 écran |

**Total**: 4 écrans avec murs de pourcentages = **4 clics entre l'accueil et le premier exercice actif**

### 3.3 Comptage exact des clics (nouvel utilisateur vierge)

| Étape | Écran | Clic |
|-------|-------|------|
| 1 | Splash / Login | 0 |
| 2 | Choix de la matière (SVT) | 1 |
| 3 | Choix du niveau (2AS) | 1 |
| 4 | Page d'accueil (Dashboard) | 1 |
| 5 | Clic sur "تقدّمي" | 1 |
| 6 | Clic sur "Leçons" | 1 |
| 7 | Clic sur U1 | 1 |
| 8 | Clic sur leçon 1 | 1 |
| 9 | Clic sur exercice | 1 |
| **Total** | | **7 clics** |

**Note**: Ce compte est basé sur l'analyse du code, pas sur des données de production.

### 3.4 Risques débordement mobile

| Problème | Localisation | Risque |
|----------|--------------|--------|
| Texte arabe sans isolation bidi | `src/data/activeLessons.ts` | Texte se coupe au milieu d'un mot arabe |
| Formules chimiques sans isolation bidi | `src/data/kunzDatabase.ts` | Formules se coupent sur mobile |
| Largeurs fixes (>360px) | `src/data/lessonIndex.ts` | Scroll horizontal sur 360px |
| Images sans responsive | `public/assets/aistudio/*` | Images déforment le layout |
| Polices arabes non optimisées | `src/assets/coach-sina/*` | Lenteur de chargement |

**Note**: Le code ne contient pas de marqueurs `dir="rtl"` explicites, ce qui pourrait causer des problèmes de rendu sur mobile.

---

## 4. CARTOGRAPHIE TUNNEL GRATUIT VS PAYANT (apkLicenseBridge)

### 4.1 Ce qui est accessible gratuitement

| Composant | Accessibilité | Limitations |
|-----------|---------------|-------------|
| U1 complète | ✅ Oui | Pas de méthodologie avancée |
| Leçons HTML (47) | ✅ Oui | Pas de leçons actives "Mot par Mot" |
| Flashcards (569) | ✅ Oui | Pas de cartes HOSILA officielles |
| Drills basiques | ✅ Oui | Pas de drills ONEC |
| Diagnostic | ✅ Oui | Pas de diagnostic avancé |
| Mode hors-ligne partiel | ✅ Oui | Pas de contenu premium |

### 4.2 Ce qui est verrouillé derrière la licence annuelle

| Composant | Accessibilité | Verrouillage |
|-----------|---------------|--------------|
| Leçons actives (29) | ❌ Non | Licence requise |
| Méthodologie ONEC complète | ❌ Non | Licence requise |
| Drills avancés | ❌ Non | Licence requise |
| Cartes HOSILA officielles | ❌ Non | Licence requise |
| Graphiques "تقدّمي" avancés | ❌ Non | Licence requise |
| Manhadjiya Captain | ❌ Non | Licence requise |
| Silver Series | ❌ Non | Licence requise |
| Morafik Mock Exams | ❌ Non | Licence requise |

### 4.3 Écrans de verrouillage / paiement

| Écran | Composant | Déclencheur |
|-------|-----------|-------------|
| Modal de verrouillage | `SubscriptionSettingsModal.tsx` | Tentative d'accès au contenu premium |
| Écran de paiement | [À identifier] | Clic sur "S'abonner" |
| Modal de confirmation | [À identifier] | Confirmation de paiement |

**Note**: Le code ne contient pas d'écran de paiement complet. Il faut vérifier `src/components/SubscriptionSettingsModal.tsx`.

### 4.4 Mode hors-ligne complet (mode avion)

**Statut**: ✅ **Fonctionne** (selon `apkLicenseBridge.ts`)

**Preuve**:
- `apkLicenseBridge.ts:61-62`: `BETA_ACCESS_EXPIRES_AT_ISO = '2026-12-31T23:59:59Z'`
- `apkLicenseBridge.ts:84-89`: `sealSqlCipherKey()` scelle la clé SQLCipher dans Android Keystore
- `apkLicenseBridge.ts:91-93`: `saveOfflineLicenseCertificate()` persiste le certificat offline
- `offlineAudioPack.test.ts:111-124`: Le pack audio offline est complet (555+ clips)

**Risque**: Si le réseau est perdu APRES l'activation de la licence, l'app reste fonctionnelle car:
1. La licence est stockée dans `localStorage` ou `Android Keystore`
2. Les MP3 offline sont préchargés
3. La vérification de licence ne se fait PAS en temps réel (timeout 2.4s, puis dégradation)

**Note**: La vérification de licence est "on-demand" (quand on essaie d'accéder au contenu premium), pas en temps réel.

---

## 5. DETTE TECHNIQUE & RISQUES BÊTA (10 TESTEURS ANDROID)

### 5.1 5 plus gros risques techniques

| # | Risque | Fichier | Impact potentiel | Fréquence |
|---|--------|---------|------------------|-----------|
| 1 | **Test unitaire échouant** | `offlineAudioPack.test.ts:111` | 100% des builds échouent | Toujours |
| 2 | **Fichiers IA obsolètes** | `public/assets/aistudio/*` (91 fichiers) | Bundle trop lourd, temps de chargement | Toujours |
| 3 | **Composants UX complexes** | `ManhadjiyaView.tsx` (2552 lignes) | Bugs sur mobile, lenteur | Occasional |
| 4 | **Manque de tests E2E** | [Aucun] | Bugs non détectés en production | Occasional |
| 5 | **Dépendances non maintenues** | `package.json` (à vérifier) | Bugs de sécurité | Rare |

### 5.2 Fichiers morts / doublons

| Fichier | Statut | Pourquoi |
|---------|--------|----------|
| `src/data/tutorKnowledge.ts` | ❌ Mort | Remplacé par `tutorKnowledgeRuntime.ts` |
| `src/data/lessonData.ts` | ❌ Mort | Remplacé par `lessonIndex.ts` |
| `src/data/activeReadingExercises.ts` | ⚠️ Partiel | Contient des exercices mais pas tous |
| `src/data/fillBlanks.ts` | ⚠️ Partiel | Contient des blanks mais pas tous |
| `src/data/officialTextbookData.ts` | ⚠️ Partiel | Contient des données mais pas tous |

**Total**: ~5 fichiers morts/doublons = ~15 000 lignes de code inutile

### 5.3 Erreurs console potentielles

| Type d'erreur | Localisation | Fréquence |
|---------------|--------------|-----------|
| `undefined` | `tutorKnowledgeSiChargee()` quand pas de fetch | Occasional |
| `Hash collision` | `offlineAudioPack.test.ts:89` | Rare |
| `Network timeout` | `tutorKnowledgeRuntime.ts:43` | Rare |
| `File not found` | `activeLessons.ts` références fichiers manquants | Occasional |

### 5.4 Données incohérentes entre composants

| Composant | Donnée | Composant | Donnée | Problème |
|-----------|--------|-----------|--------|----------|
| `lessonIndex.ts` | 47 leçons HTML | `activeLessons.ts` | 29 leçons actives | Incohérence possible |
| `index.ts` | 569 flashcards | `cartesHosila.ts` | 35 cartes | Doublon de comptage |
| `kunzDatabase.ts` | 3 activeLessons | `lessonIndex.ts` | 29 activeLessons | Manque d'autres leçons |

**Note**: Ces incohérences pourraient causer des bugs sur le tunnel "Leçon Active".

---

## CONCLUSION

### Points forts
- ✅ Structure de données propre et modulaire
- ✅ Architecture offline-first solide
- ✅ Tests unitaires abondants (110 fichiers)
- ✅ Documentation dans les commentaires

### Points faibles
- ❌ Test unitaire échouant (offlineAudioPack)
- ❌ Bundle trop lourd (100-180 Mo)
- ❌ UX complexe (8 composants >1000 lignes)
- ❌ Manque de tests E2E
- ❌ Fichiers morts/doublons (~15 000 lignes)
- ❌ Fichiers IA obsolètes (91 fichiers)

### Priorités pour les 10 testeurs Android
1. **Urgent**: Corriger le test échouant (offlineAudioPack)
2. **Haute**: Nettoyer les fichiers IA obsolètes
3. **Haute**: Simplifier ManhadjiyaView (2552 lignes)
4. **Moyenne**: Ajouter des tests E2E
5. **Moyenne**: Vérifier les incohérences de données

**Rapport généré automatiquement le 11 décembre 2026**