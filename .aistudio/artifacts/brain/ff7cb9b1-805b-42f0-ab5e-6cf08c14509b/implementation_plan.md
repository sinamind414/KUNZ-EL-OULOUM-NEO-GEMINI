# Prototype « القراءة المنهجية النشطة » — Surlignage interactif des mots-clés & Coach d’analyse BAC SVT

Ce prototype intègre directement dans l’espace **المنهجية** la méthode d’analyse active illustrée dans la vidéo de référence : apprendre à l’élève à **souligner les mots-clés d’un énoncé avant d’écrire**, comprendre le rôle exact de chaque indice (données, verbes d’action, tâches cachées, contraintes), puis transformer automatiquement ces repères en **plan guidé de rédaction** relié au système d’évaluation existant.

---

## Points de décision avant implémentation

> [!IMPORTANT]
> Merci de confirmer (ou d’ajuster) ces trois choix structurants avant le début du développement.

- **Décision 1 — Interaction sur mobile en arabe (RTL)** : Utiliser des **expressions cliquables (tap-to-underline)** plutôt que la sélection tactile libre du navigateur *(Recommandé : 100 % fiable sur smartphone en arabe RTL, un seul tap pour souligner, zéro frustration)*.
- **Décision 2 — Périmètre du pack pilote** : Démarrer avec **8 exercices pilotes intégralement annotés** (le cas diagnostic complet *التكيس الكلوي* en 3 parties inspiré de la vidéo + des exercices répartis sur les 4 compétences du Laboratoire : *التحليل، التفسير، الاستنتاج، الفرضية*) afin de garantir une qualité pédagogique irréprochable avant généralisation.
- **Décision 3 — Liberté pour les élèves avancés** : Activer la phase de surlignage par défaut en **mode guidé** (*1. سطّر ← 2. فكّك ← 3. حرّر*), avec un bouton discret **« تجاوز التسطير (وضع متقدّم) »** permettant de passer directement à la rédaction si l’élève est déjà à l’aise.

---

## 1. Vue d’ensemble & Concept pédagogique

### Ce que le prototype apporte
Aujourd’hui, l’élève passe directement de la lecture passive d’un texte à la zone de rédaction. Ce prototype introduit la **Phase 0 (« القراءة المنهجية النشطة »)** qui entraîne le réflexe exact attendu au BAC SVT :

1. **Scanner l’énoncé avec 4 marqueurs sémantiques** (jamais basés sur la couleur seule — chaque marqueur associe une **teinte distincte**, un **style de trait** et une **icône explicite**) :
   - **السياق والمشكل** *(Contexte / problème scientifique)* — Ambre · soulignement pointillé · icône cible.
   - **المعطيات والمؤشرات** *(Données clés du document / valeurs / mécanismes)* — Bleu azur · soulignement plein · icône loupe.
   - **الفعل الأدائي والمهمة** *(Verbe d’action & consignes composées)* — Rose corail · double soulignement · icône éclair.
   - **القيد / الملحوظة الفخ** *(Contrainte, note `ملحوظة`, `مكتسباتك`, `المصادقة`)* — Émeraude · surlignement doux avec bordure inférieure · icône bouclier.
2. **Décoder immédiatement pourquoi chaque mot-clé compte** : après validation, chaque expression soulignée (ou manquée) révèle une micro-explication pédagogique reliée directement au barème du BAC (ex. *« باستغلالك الوثيقة 1 + اقترح فرضيتين = مهمة مركّبة تتطلب تقديماً + مقارنة + استنتاجاً قبل الفرضيتين »*).
3. **Relier le soulignage à la rédaction** : les mots-clés décodés génèrent automatiquement une **checklist vivante du plan de réponse** à côté de la zone de saisie, dont les étapes se cochent en temps réel pendant que l’élève rédige.

### Public cible & valeur clé
- **Public** : Élèves de 3e AS (Sciences Expérimentales & Mathématiques) préparant le BAC SVT, sur mobile comme sur ordinateur.
- **Valeur clé** : Éliminer les pertes de points « évitables » (oubli d’une sous-étape dans une tâche complexe, mauvaise lecture d’une *ملحوظة*, oubli de la validation *المصادقة* ou confusion entre analyse et interprétation).

---

## 2. Expérience utilisateur & Design visuel

### Parcours complet en 3 étapes progressives

```
┌──────────────────────────────────────────────────────────────────────────────┐
│  [1. سطّر الكلمات المفتاحية] ──▶ [2. فكّك المهمة] ──▶ [3. حرّر وتحقّق /20]    │
│                                                  (تجاوز التسطير ◀ وضع متقدّم) │
└──────────────────────────────────────────────────────────────────────────────┘

  DESKTOP (RTL — 2 colonnes : 7 col. atelier / 5 col. panneau guide & score)
┌───────────────────────────────────────┬──────────────────────────────────────┐
│  لوحة الأقلام المنهجية (4 marqueurs)  │  مرشد التفكيك وخطة الإجابة           │
│  [● السياق] [● المعطيات]              │                                      │
│  [● الفعل الأدائي] [● القيد/ملحوظة]   │  تقدّم القراءة النشطة: 4 / 5 مؤشرات  │
│                                       │  ──────────────────────────────────  │
│  ┌─────────────────────────────────┐  │  ✓ تمّ التقاط: «مركب PC1-PC2»        │
│  │  النص العلمي والوثيقة (RTL)     │  │    ← مفتاح الفرضيتين (PC1 أو PC2)    │
│  │                                 │  │                                      │
│  │  يُعتبر [التكيس الكلوي] مرضاً   │  │  ✓ تمّ التقاط: «باستغلالك الوثيقة 1»  │
│  │  وراثياً... وجود علاقة مع       │  │    ← مهمة مركّبة: تقديم + مقارنة     │
│  │  [مركب بروتيني PC1-PC2]...      │  │      + استنتاج قبل الفرضيتين         │
│  │  ملحوظة: [mTOR مسلك تفاعلي]...  │  │                                      │
│  │                                 │  │  ○ فاتك مؤشّر واحد (اضغط للتلميح)    │
│  │  التعليمة:                      │  │                                      │
│  │  [اقترح فرضيتين] [باستغلالك     │  │  ──────────────────────────────────  │
│  │   لمعطيات الوثيقة 1]            │  │  خطة التحرير التلقائية (تُفحص آلياً) │
│  └─────────────────────────────────┘  │   ☐ 1. تقديم الوثيقة                 │
│                                       │   ☐ 2. مقارنة السليم بالمصاب + ربط   │
│  [تحقّق من التسطير]  [تلميح]  [مسح]   │   ☐ 3. استنتاج الخلل في المركب       │
│                                       │   ☐ 4. صياغة فرضيتين (PC1 / PC2)     │
└───────────────────────────────────────┴──────────────────────────────────────┘
```

#### Détail des 3 états utilisateur

1. **Étape 1 — Lecture active & surlignage (`سطّر الكلمات المفتاحية`)**
   - L’élève choisit l’un des 4 marqueurs dans une barre segmentée compacte (boutons ≥ 44 px de hauteur sur mobile, libellé clair + icône + aperçu du style de trait).
   - Il tape directement sur les groupes de mots de l’énoncé et de la consigne. Un second tap retire ou met à jour le soulignement avec le marqueur actif.
   - Une ligne de métadonnées sobre (texte simple sans badges-pilules) indique le nombre d’expressions sélectionnées et l’objectif (ex. `محدّد: 4 · المؤشرات المستهدفة: 6`).
   - Boutons disponibles : **« تحقّق من تسطيرك »** (action primaire), **« تلميح »** (révèle un seul indice manquant sans brûler toute la réponse), **« إعادة »** (efface le surlignage).

2. **Étape 2 — Décodage instantané (`فكّك المهمة`)**
   - Chaque segment annoté affiche son statut visuel clair (double encodage couleur + symbole) :
     - **✓ Trouvé avec le bon marqueur** : validé et cliquable pour lire la raison méthodologique.
     - **◐ Trouvé mais avec une autre catégorie** : crédit partiel avec correction douce (*« هذه عبارة عن قيد/ملحوظة وليست فعلاً أدائياً »*).
     - **○ Indice manqué** : mis en évidence discrètement pour que l’élève comprenne ce qu’il n’a pas vu.
     - **× Distracteur souligné** : retiré avec une note brève expliquant pourquoi ce passage est secondaire.
   - Au clic sur n’importe quel mot-clé décodé, une carte contextuelle concise (*« لماذا سطّرنا هذه الكلمة؟ »*) affiche son rôle exact dans la réponse attendue.
   - Affichage d’un **score de lecture active** (ex. `85% · قراءة منهجية دقيقة`) distinct de la note finale de rédaction.

3. **Étape 3 — Rédaction guidée reliée au moteur existant (`حرّر إجابتك`)**
   - Transition fluide vers la zone de rédaction déjà présente dans le Laboratoire ou les Exercices actifs.
   - Les mots-clés décodés restent épinglés au-dessus de l’éditeur (ou dans la colonne latérale sur desktop) et alimentent une **checklist d’étapes de réponse** qui se coche dynamiquement en temps réel pendant que l’élève écrit (réutilisation directe de la normalisation arabe et de l’évaluation par critères déjà en place).
   - L’élève obtient sa note habituelle `/20` (Méthodologie `/10` + Précision scientifique `/10`), plus l’enregistrement de son progrès de lecture active, synchronisé avec le **Radar de méthodologie** et le **Parcours 21 jours**.

### Identité visuelle & règles ergonomiques RTL
- **Direction esthétique** : Cahier scientifique éditorial et épuré, parfaitement intégré au design existant de *Kunz El Ouloum* (aucune rupture visuelle).
- **Palette & contraste (budget 60-30-10)** :
  - **60 % Fond calme** : `stone-50` / `white` en mode jour, `slate-950` / `slate-900` en mode nuit (*Night Owl*).
  - **30 % Structure** : bordures fines `stone-200` / `slate-800`, séparateurs discrets, typographie arabe sombre à contraste WCAG AA+.
  - **10 % Accents sémantiques** : `teal-700`/`teal-400` pour les actions primaires ; `amber`, `sky`, `rose` et `emerald` exclusivement réservés aux 4 marqueurs de soulignage (avec opacité maîtrisée en mode sombre pour préserver la lisibilité).
- **Typographie arabe dédiée au soulignage** : interligne généreux (`leading-[2.1]`) et `underline-offset` calibré afin que les soulignements colorés ne coupent jamais les voyelles, points diacritiques ou lettres descendantes (ج، ح، خ، ع، غ، ي).
- **Discipline visuelle** : zéro « badges-pilules » sur les métadonnées statiques (compteurs et statuts en texte clair séparé par `·`), aucune carte imbriquée inutilement, transitions respectant `prefers-reduced-motion`.

---

## 3. Décisions produit & compromis

### Décision 1 — Segments cliquables vs sélection libre de texte
- **Approche retenue** : Découpage déclaratif de l’énoncé en segments (texte neutre, mots-clés cibles et quelques distracteurs réalistes) activables en un tap.
- **Pourquoi** : En arabe RTL sur écran tactile, la sélection de texte native déclenche les poignées système, le menu Copier/Coller et produit des sélections approximatives impossibles à noter proprement. Le *tap-to-underline* offre une précision 100 % déterministe, fonctionne au clavier (accessibilité `Tab` + `Entrée`) et reste instantané sur mobile.
- **Alternative écartée** : Sélection libre `window.getSelection()` — trop fragile sur iOS/Android et source de faux négatifs.

### Décision 2 — Intégration dans les espaces existants vs nouvel onglet séparé
- **Approche retenue** : Intégrer le module réutilisable directement dans **le Laboratoire de Méthodologie** (en amont de chaque texte court) **et** comme mode guidé dans **le cahier d’exercices de Méthodologie** (pour les exercices complets de type *مسعى علمي* en 3 parties).
- **Pourquoi** : L’application dispose déjà d’un écosystème méthodologique riche ; éviter un onglet redondant réduit la charge cognitive et fait du surlignage un réflexe naturel avant chaque exercice.
- **Alternative écartée** : Un onglet autonome « jeu de surlignage » déconnecté de la rédaction — risquerait de casser le lien direct entre *repérer un mot-clé* et *rédiger la réponse*.

### Décision 3 — Deux scores complémentaires & persistance 100 % hors-ligne
- **Approche retenue** : Garder intact le barème `/20` de rédaction (pour ne casser aucune règle du Parcours 21 jours ni du Radar) et y adjoindre un indicateur **Précision de lecture active (`%`)** stocké localement via la couche de persistance sécurisée/hors-ligne existante.
- **Pourquoi** : L’élève voit clairement s’il progresse en **lecture d’énoncé** séparément de la **rédaction**, tout en restant 100 % fonctionnel sans connexion Internet (compatible PWA/Service Worker).

---

## 4. Architecture technique & Stratégie de données *(Référence technique)*

### Architecture et flux des composants

```
┌───────────────────────────────────────────────────────────────────────────┐
│                    Couche Données & Moteur Pur (Hors-ligne)               │
│                                                                           │
│  ┌────────────────────────────────┐   ┌────────────────────────────────┐  │
│  │ Banque d'énoncés annotés       │   │ Moteur d'évaluation de lecture │  │
│  │ • 8 exercices pilotes (dont    │──▶│ • Calcul précision / rappel    │  │
│  │   التكيس الكلوي en 3 parties)  │   │ • Détection mauvaise catégorie │  │
│  │ • Segments + 4 marqueurs       │   │ • Génération du plan dynamique │  │
│  │ • Explications & étapes plan   │   │ • Vérification auto en direct  │  │
│  └────────────────────────────────┘   └───────────────┬────────────────┘  │
└───────────────────────────────────────────────────────┼───────────────────┘
                                                        │
                                                        ▼
┌───────────────────────────────────────────────────────────────────────────┐
│                  Composant UI Réutilisable (RTL & Mobile)                 │
│                                                                           │
│  ┌─────────────────────────────────────────────────────────────────────┐  │
│  │ Atelier de Surlignage & Décodage (« فكّك التمرين »)                  │  │
│  │ • Sélecteur des 4 marqueurs (bouton + icône + trait)                │  │
│  │ • Lecteur d'énoncé interactif à segments cliquables                 │  │
│  │ • Feedback immédiat + micro-explications « لماذا سطّرناها؟ »        │  │
│  │ • Checklist vivante du plan d'analyse transmise à l'éditeur         │  │
│  └──────────────────────────┬───────────────────────┬──────────────────┘  │
└─────────────────────────────┼───────────────────────┼─────────────────────┘
                              │                       │
               ┌──────────────▼─────────┐   ┌─────────▼──────────────────┐
               │ Laboratoire Méthodo    │   │ Cahier d'Exercices Méthodo │
               │ (4 compétences /20)    │   │ (Cas المسعى العلمي 3 pts)  │
               │ • Sync Parcours 21j    │   │ • Parcours Partie 1→2→3    │
               │ • Sync Radar Méthodo   │   │ • Corrigé type annoté      │
               └────────────────────────┘   └────────────────────────────┘
```

### Modèle de données conceptuel
- **Marqueur (`HighlightCategory`)** : `context` (*السياق والمشكل*), `data` (*المعطيات والمؤشرات*), `verb` (*الفعل الأدائي والمهمة*), `constraint` (*القيد / الملحوظة*).
- **Segment d’énoncé (`PromptSegment`)** : identifiant stable, texte arabe affiché, rôle attendu (un des 4 marqueurs, ou neutre/distracteur), explication pédagogique concise (*لماذا سطّرناها؟*), et lien vers l’étape correspondante du plan de rédaction.
- **Étape de plan généré (`DecodedPlanStep`)** : intitulé méthodologique (ex. *تقديم الوثيقة*, *تحليل مقارن بالربط السببي*, *استنتاج*, *المصادقة*), mots-clés d’origine liés, et règle de validation automatique pendant la rédaction.
- **Exercice annoté (`ActiveReadingExercise`)** : identifiant lié soit à un exercice du Laboratoire, soit à une partie d’un cas complet *مسعى علمي* (Parties 1, 2 et 3), contenant les segments du contexte, les segments de la consigne, et la liste ordonnée des étapes du plan.
- **Résultat d’évaluation (`ActiveReadingEvaluation`)** : nombre de bons marqueurs exacts, bons repérages à catégorie à ajuster, indices manqués, distracteurs cliqués, pourcentage de maîtrise de lecture, et liste structurée des explications à afficher.
- **Persistance locale** : meilleur pourcentage de lecture active par exercice et préférence de mode (*guidé* vs *avancé*), enregistrés dans le stockage local chiffré existant sans envoyer aucune donnée sensible.

### Cartographie des interactions & transitions d’état
1. **Sélection d’un marqueur** : met à jour `activeMarker` (`context | data | verb | constraint`) et l’état visuel `aria-pressed` dans la barre d’outils.
2. **Clic / Tap sur un segment** :
   - Si le segment n’est pas souligné → applique `activeMarker`.
   - S’il porte déjà `activeMarker` → retire le soulignement.
   - S’il porte un autre marqueur → remplace par `activeMarker`.
   - Réinitialise l’état « validé » si l’élève modifie ses choix après une tentative.
3. **Clic sur « تلميح »** : sélectionne le premier segment cible non encore trouvé, le surligne avec son bon marqueur et ouvre directement son explication pédagogique (comptabilisé comme indice assisté).
4. **Clic sur « تحقّق من تسطيرك »** : exécute le moteur pur d’évaluation, bascule à l’Étape 2 (*Décodage*), affiche les statuts de chaque segment, déverrouille la checklist dynamique du plan et enregistre le meilleur score de lecture.
5. **Transition vers l’Étape 3 (ou clic sur « تجاوز التسطير »)** : affiche l’éditeur de rédaction existant avec le plan décodé épinglé ; à chaque frappe, les étapes du plan se cochent automatiquement en synchronisation avec l’évaluateur `/20`, et la validation finale met à jour le Radar et le Parcours 21 jours exactement comme aujourd’hui.
6. **Vérification qualité prévue lors de l’implémentation** : tests unitaires dédiés du moteur pur de surlignage/décodage (exact match, mauvaise catégorie, distracteurs, indices manqués, liaison au plan), compilation stricte TypeScript et vérification visuelle desktop + mobile RTL en mode jour et mode nuit.
