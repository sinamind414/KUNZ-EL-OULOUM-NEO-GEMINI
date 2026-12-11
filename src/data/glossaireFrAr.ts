// src/data/glossaireFrAr.ts — R4 audit « Mistral 4 » (2026-11-14) :
// CORRESPONDANCE BILINGUE FRANÇAIS ↔ ARABE des termes scientifiques 3AS.
//
// DISCIPLINE ANTI-INVENTION (même règle que glossaireCapitaine.ts) :
//   · `ar`  = terme arabe EXACT du corpus servi, ancré dans l'une des 3 sources
//             vérifiées mécaniquement par glossaireFrAr.lock.test.ts :
//             'fiche'        → l'un des 121 termes de FICHES_GLOSSAIRE ;
//             'variante'     → alias ou canonique de VARIANTES_LEXIQUE ;
//             'latin-corpus' → sigle latin présent dans le texte des leçons
//                              (comptage > 0 sur LESSON_INDEX, mesuré au
//                              2026-11-14).
//   · `fr`  = équivalent français usuel de l'enseignement SVT bilingue 3AS
//             (terminologie standard, aucune phrase pédagogique).
//   · `latin` = forme internationale quand elle diffère de `ar` et de `fr`.
//
// Ce module ne définit RIEN : il ne porte que des CORRESPONDANCES de noms.
// Il est importé par glossaireCapitaine.ts (déjà lazy) → jamais dans le bundle
// d'entrée (plafond 700 Ko, poidsEntree.verrou.test.ts).

import { normalizeArabic } from '../utils/arabicNormalize';

export type SourceEquivalence = 'fiche' | 'variante' | 'latin-corpus';

export interface EquivalenceFrAr {
  /** Terme arabe canonique du corpus (verbatim, فصحى). */
  readonly ar: string;
  /** Équivalent français usuel du programme bilingue. */
  readonly fr: string;
  /** Forme internationale (optionnelle). */
  readonly latin?: string;
  /** Unité principale (1..11). */
  readonly uniteId: number;
  /** Ancre anti-invention, vérifiée par le verrou. */
  readonly source: SourceEquivalence;
}

/** Clé normalisée pour toutes les formes (arabe ET français accentué). */
export function cleEquivalence(s: string): string {
  if (!s) return '';
  return normalizeArabic(s.normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
}

export const EQUIVALENCES_FR_AR: ReadonlyArray<EquivalenceFrAr> = [
  // ── U1 — تركيب البروتين (source : fiches) ──
  { ar: 'الجين', fr: 'gène', uniteId: 1, source: 'fiche' },
  { ar: 'النيوكليوتيد', fr: 'nucléotide', uniteId: 1, source: 'fiche' },
  { ar: 'قاعدة التكامل', fr: 'complémentarité des bases', uniteId: 1, source: 'fiche' },
  { ar: 'الشفرة الوراثية', fr: 'code génétique', latin: 'genetic code', uniteId: 1, source: 'fiche' },
  { ar: 'AUG', fr: "codon d'initiation", uniteId: 1, source: 'fiche' },
  { ar: 'UAA/UAG/UGA', fr: 'codons stop', uniteId: 1, source: 'fiche' },
  { ar: 'الشفرة المترادفة', fr: 'code redondant (dégénéré)', uniteId: 1, source: 'fiche' },
  { ar: 'ARNm', fr: 'ARN messager', latin: 'mRNA', uniteId: 1, source: 'fiche' },
  { ar: 'ARNt', fr: 'ARN de transfert', latin: 'tRNA', uniteId: 1, source: 'fiche' },
  { ar: 'ARNr', fr: 'ARN ribosomique', latin: 'rRNA', uniteId: 1, source: 'fiche' },
  { ar: 'اليوراسيل U', fr: 'uracile', uniteId: 1, source: 'fiche' },
  // ── U2 — العلاقة بين البنية والوظيفة ──
  { ar: 'الحمض الأميني', fr: 'acide aminé', uniteId: 2, source: 'fiche' },
  { ar: 'الجذر R', fr: 'radical R', uniteId: 2, source: 'fiche' },
  { ar: 'الرابطة الببتيدية', fr: 'liaison peptidique', uniteId: 2, source: 'fiche' },
  { ar: 'عديد الببتيد', fr: 'polypeptide', uniteId: 2, source: 'fiche' },
  { ar: 'الطرف N', fr: 'extrémité N-terminale', uniteId: 2, source: 'fiche' },
  { ar: 'الطرف C', fr: 'extrémité C-terminale', uniteId: 2, source: 'fiche' },
  { ar: 'الأحماض الأمينية الأساسية', fr: 'acides aminés essentiels', uniteId: 2, source: 'fiche' },
  { ar: 'تفاعل التكاثف', fr: 'réaction de condensation', uniteId: 2, source: 'fiche' },
  { ar: 'التحلل المائي', fr: 'hydrolyse', uniteId: 2, source: 'fiche' },
  { ar: 'البنية الأولية', fr: 'structure primaire', uniteId: 2, source: 'fiche' },
  { ar: 'البنية الثانوية', fr: 'structure secondaire', uniteId: 2, source: 'fiche' },
  // ── U3 — النشاط الإنزيمي ──
  { ar: 'الإنزيم', fr: 'enzyme', uniteId: 3, source: 'fiche' },
  { ar: 'الركيزة', fr: 'substrat', uniteId: 3, source: 'fiche' },
  { ar: 'الناتج', fr: 'produit', uniteId: 3, source: 'fiche' },
  { ar: 'الموقع الفعال', fr: 'site actif', uniteId: 3, source: 'fiche' },
  { ar: 'النوعية الإنزيمية', fr: 'spécificité enzymatique', uniteId: 3, source: 'fiche' },
  { ar: 'المحفز', fr: 'catalyseur', uniteId: 3, source: 'fiche' },
  { ar: 'E+S', fr: 'complexe enzyme-substrat', uniteId: 3, source: 'fiche' },
  { ar: 'الإنزيم بعد التفاعل', fr: 'enzyme inchangée après la réaction', uniteId: 3, source: 'fiche' },
  { ar: 'بنية الإنزيم', fr: "structure de l'enzyme", uniteId: 3, source: 'fiche' },
  { ar: 'النوعية المطلقة', fr: 'spécificité absolue', uniteId: 3, source: 'fiche' },
  { ar: 'نوعية التفاعل', fr: 'spécificité de réaction', uniteId: 3, source: 'fiche' },
  // ── U4 — الدفاع عن الذات ──
  { ar: 'الذات', fr: 'soi (self)', uniteId: 4, source: 'fiche' },
  { ar: 'اللاذات', fr: 'non-soi', uniteId: 4, source: 'fiche' },
  { ar: 'CMH', fr: "complexe majeur d'histocompatibilité", latin: 'MHC', uniteId: 4, source: 'fiche' },
  { ar: 'CMH I', fr: 'CMH de classe I', uniteId: 4, source: 'fiche' },
  { ar: 'CMH II', fr: 'CMH de classe II', uniteId: 4, source: 'fiche' },
  { ar: 'المستضد', fr: 'antigène', uniteId: 4, source: 'fiche' },
  { ar: 'الحاتمة', fr: 'épitope', uniteId: 4, source: 'fiche' },
  { ar: 'CPA', fr: "cellule présentatrice d'antigène", uniteId: 4, source: 'fiche' },
  { ar: 'رفض الطعم', fr: 'rejet de greffe', uniteId: 4, source: 'fiche' },
  { ar: 'الباراتوب', fr: 'paratope', uniteId: 4, source: 'fiche' },
  { ar: 'المناعة غير النوعية', fr: 'immunité non spécifique', uniteId: 4, source: 'fiche' },
  // ── U5 — الاتصال العصبي ──
  { ar: 'العصبون', fr: 'neurone', uniteId: 5, source: 'fiche' },
  { ar: 'التغصنات', fr: 'dendrites', uniteId: 5, source: 'fiche' },
  { ar: 'المحور', fr: 'axone', uniteId: 5, source: 'fiche' },
  { ar: 'الغشاء العصبي', fr: 'membrane du neurone', uniteId: 5, source: 'fiche' },
  { ar: 'القنوات الأيونية', fr: 'canaux ioniques', uniteId: 5, source: 'fiche' },
  { ar: 'قنوات فولطية', fr: 'canaux voltage-dépendants', uniteId: 5, source: 'fiche' },
  { ar: 'الغمد النخاعيني', fr: 'gaine de myéline', uniteId: 5, source: 'fiche' },
  { ar: 'عقد رانفييه', fr: 'nœuds de Ranvier', uniteId: 5, source: 'fiche' },
  { ar: 'المضخة Na+/K+', fr: 'pompe Na+/K+', uniteId: 5, source: 'fiche' },
  { ar: 'الرسالة العصبية', fr: 'message nerveux', uniteId: 5, source: 'fiche' },
  { ar: 'المستقبلات الغشائية', fr: 'récepteurs membranaires', uniteId: 5, source: 'fiche' },
  // ── U6 — التركيب الضوئي ──
  { ar: 'الصانعة الخضراء', fr: 'chloroplaste', uniteId: 6, source: 'fiche' },
  { ar: 'الثيلاكويدات', fr: 'thylakoïdes', uniteId: 6, source: 'fiche' },
  { ar: 'الغرانا', fr: 'grana', uniteId: 6, source: 'fiche' },
  { ar: 'الستروما', fr: 'stroma', uniteId: 6, source: 'fiche' },
  { ar: 'اليخضور a', fr: 'chlorophylle a', uniteId: 6, source: 'fiche' },
  { ar: 'اليخضور b', fr: 'chlorophylle b', uniteId: 6, source: 'fiche' },
  { ar: 'الكاروتينات', fr: 'caroténoïdes', uniteId: 6, source: 'fiche' },
  { ar: 'طيف الامتصاص', fr: "spectre d'absorption", uniteId: 6, source: 'fiche' },
  { ar: 'طيف العمل', fr: "spectre d'action", uniteId: 6, source: 'fiche' },
  { ar: 'الضوء الأحمر والأزرق', fr: 'lumière rouge et bleue', uniteId: 6, source: 'fiche' },
  { ar: 'الضوء الأخضر', fr: 'lumière verte', uniteId: 6, source: 'fiche' },
  // ── U7 — التنفس الخلوي ──
  { ar: 'الميتوكندري', fr: 'mitochondrie', uniteId: 7, source: 'fiche' },
  { ar: 'الغشاء الداخلي', fr: 'membrane interne', uniteId: 7, source: 'fiche' },
  { ar: 'الأعراف', fr: 'crêtes mitochondriales', uniteId: 7, source: 'fiche' },
  { ar: 'المصفوفة', fr: 'matrice mitochondriale', uniteId: 7, source: 'fiche' },
  { ar: 'الغشاء الخارجي', fr: 'membrane externe', uniteId: 7, source: 'fiche' },
  { ar: 'الحشوة الميتوكندرية', fr: 'matrice mitochondriale', uniteId: 7, source: 'fiche' },
  { ar: 'وجود O2', fr: 'présence de dioxygène', uniteId: 7, source: 'fiche' },
  { ar: 'ATP الميتوكندري', fr: 'ATP mitochondriale', uniteId: 7, source: 'fiche' },
  { ar: 'تدرج H+', fr: 'gradient de protons', uniteId: 7, source: 'fiche' },
  { ar: 'التحلل السكري', fr: 'glycolyse', uniteId: 7, source: 'fiche' },
  { ar: 'المقر', fr: 'siège', uniteId: 7, source: 'fiche' },
  // ── U8 — ATP والطاقة الخلوية ──
  { ar: 'ATP', fr: 'adénosine triphosphate', uniteId: 8, source: 'fiche' },
  { ar: 'ADP + Pi', fr: 'ADP + phosphate inorganique', uniteId: 8, source: 'fiche' },
  { ar: 'الحلمهة', fr: "hydrolyse (de l'ATP)", uniteId: 8, source: 'fiche' },
  { ar: 'الاقتران الطاقوي', fr: 'couplage énergétique', uniteId: 8, source: 'fiche' },
  { ar: 'فسفرة الجزيئات', fr: 'phosphorylation des molécules', uniteId: 8, source: 'fiche' },
  { ar: 'دورة ATP/ADP', fr: 'cycle ATP/ADP', uniteId: 8, source: 'fiche' },
  { ar: 'ATP ليس مخزناً بعيد المدى', fr: "l'ATP n'est pas une réserve à long terme", uniteId: 8, source: 'fiche' },
  { ar: 'التفاعلات البنائية', fr: 'réactions de construction (anabolisme)', uniteId: 8, source: 'fiche' },
  { ar: 'النقل الفعال', fr: 'transport actif', uniteId: 8, source: 'fiche' },
  { ar: 'العمل العضلي', fr: 'travail musculaire', uniteId: 8, source: 'fiche' },
  { ar: 'التركيب الضوئي', fr: 'photosynthèse', uniteId: 8, source: 'fiche' },
  // ── U9 — الحركات التكتونية ──
  { ar: 'الغلاف الصخري', fr: 'lithosphère', uniteId: 9, source: 'fiche' },
  { ar: 'الأستينوسفير', fr: 'asthénosphère', uniteId: 9, source: 'fiche' },
  { ar: 'الصفيحة التكتونية', fr: 'plaque tectonique', uniteId: 9, source: 'fiche' },
  { ar: 'القشرة المحيطية', fr: 'croûte océanique', uniteId: 9, source: 'fiche' },
  { ar: 'القشرة القارية', fr: 'croûte continentale', uniteId: 9, source: 'fiche' },
  { ar: 'حدود الصفائح', fr: 'limites des plaques', uniteId: 9, source: 'fiche' },
  { ar: 'الحركة السنوية', fr: 'déplacement annuel', uniteId: 9, source: 'fiche' },
  { ar: 'الغلاف الصخري المحيطي', fr: 'lithosphère océanique', uniteId: 9, source: 'fiche' },
  { ar: 'البرنس العلوي', fr: 'manteau supérieur', uniteId: 9, source: 'fiche' },
  { ar: 'الصفائح الكبرى', fr: 'plaques majeures', uniteId: 9, source: 'fiche' },
  { ar: 'خريطة الزلازل', fr: 'carte de sismicité', uniteId: 9, source: 'fiche' },
  // ── U10 — بنية الأرض ──
  { ar: 'الزلزال', fr: 'séisme', uniteId: 10, source: 'fiche' },
  { ar: 'البؤرة', fr: 'foyer du séisme', uniteId: 10, source: 'fiche' },
  { ar: 'المركز السطحي', fr: 'épicentre', uniteId: 10, source: 'fiche' },
  { ar: 'الموجة P', fr: 'ondes P (primaires)', uniteId: 10, source: 'fiche' },
  { ar: 'الموجة S', fr: 'ondes S (secondaires)', uniteId: 10, source: 'fiche' },
  { ar: 'الموجات L', fr: 'ondes L (de surface)', uniteId: 10, source: 'fiche' },
  { ar: 'السيزموغرام', fr: 'sismogramme', uniteId: 10, source: 'fiche' },
  { ar: 'فرق وصول P وS', fr: "différence d'arrivée des ondes P et S", uniteId: 10, source: 'fiche' },
  { ar: 'سرعة P', fr: 'vitesse des ondes P', uniteId: 10, source: 'fiche' },
  { ar: 'الموجات السطحية', fr: 'ondes de surface', uniteId: 10, source: 'fiche' },
  { ar: 'السعة', fr: 'amplitude', uniteId: 10, source: 'fiche' },
  // ── U11 — التكتونية والبنى الجيولوجية ──
  { ar: 'الظهرة', fr: 'dorsale océanique', uniteId: 11, source: 'fiche' },
  { ar: 'الصهير البازلتي', fr: 'magma basaltique', uniteId: 11, source: 'fiche' },
  { ar: 'البازلت الوسائدي', fr: 'basaltes en coussins', uniteId: 11, source: 'fiche' },
  { ar: 'الدوليريت', fr: 'dolérite', uniteId: 11, source: 'fiche' },
  { ar: 'الغابرو', fr: 'gabbro', uniteId: 11, source: 'fiche' },
  { ar: 'البيريدوتيت', fr: 'péridotite', uniteId: 11, source: 'fiche' },
  { ar: 'الرواسب البحرية', fr: 'sédiments marins', uniteId: 11, source: 'fiche' },
  { ar: 'العمر المحيطي', fr: 'âge des fonds océaniques', uniteId: 11, source: 'fiche' },
  { ar: 'التدفق الحراري', fr: 'flux thermique', uniteId: 11, source: 'fiche' },
  { ar: 'الثقوب الحرارية', fr: 'forages profonds', uniteId: 11, source: 'fiche' },
  { ar: 'البناء المحيطي', fr: 'accrétion océanique', uniteId: 11, source: 'fiche' },
  // ── Canoniques des VARIANTES_LEXIQUE (alias arabe ↔ canonique latin) ──
  { ar: 'Vmax', fr: 'vitesse maximale de réaction', uniteId: 3, source: 'variante' },
  { ar: 'PPSE', fr: 'potentiel postsynaptique excitateur', uniteId: 5, source: 'variante' },
  { ar: 'PPSI', fr: 'potentiel postsynaptique inhibiteur', uniteId: 5, source: 'variante' },
  { ar: 'HLA', fr: 'antigènes leucocytaires humains', uniteId: 4, source: 'variante' },
  { ar: 'HLA-II', fr: 'système HLA de classe II', uniteId: 4, source: 'variante' },
  { ar: 'RuBisCO', fr: 'enzyme RuBisCO', uniteId: 6, source: 'variante' },
  // ── Sigles latins mesurés dans le corpus (occurrences > 0, verrou) ──
  { ar: 'ADN', fr: 'acide désoxyribonucléique', latin: 'DNA', uniteId: 1, source: 'latin-corpus' },
  { ar: 'ARN', fr: 'acide ribonucléique', latin: 'RNA', uniteId: 1, source: 'latin-corpus' },
  { ar: 'KM', fr: 'constante de Michaelis', uniteId: 3, source: 'latin-corpus' },
  { ar: 'pH', fr: 'potentiel hydrogène', uniteId: 3, source: 'latin-corpus' },
  { ar: 'HbS', fr: 'hémoglobine S', uniteId: 2, source: 'latin-corpus' },
  { ar: 'LT4', fr: 'lymphocytes T4 (auxiliaires)', uniteId: 4, source: 'latin-corpus' },
  { ar: 'LTc', fr: 'lymphocytes T cytotoxiques', uniteId: 4, source: 'latin-corpus' },
  { ar: 'LT8', fr: 'lymphocytes T8', uniteId: 4, source: 'latin-corpus' },
  { ar: 'TCR', fr: 'récepteur des lymphocytes T', uniteId: 4, source: 'latin-corpus' },
  { ar: 'VIH', fr: "virus de l'immunodéficience humaine", uniteId: 4, source: 'latin-corpus' },
  { ar: 'NADP', fr: 'nicotinamide adénine dinucléotide phosphate', uniteId: 6, source: 'latin-corpus' },
  { ar: 'NADPH', fr: 'NADP réduit', uniteId: 6, source: 'latin-corpus' },
  { ar: 'PGAL', fr: 'phosphate de glycéraldéhyde', uniteId: 6, source: 'latin-corpus' },
  { ar: 'PEP', fr: 'phosphoénolpyruvate', uniteId: 6, source: 'latin-corpus' },
  { ar: 'CO2', fr: 'dioxyde de carbone', uniteId: 6, source: 'latin-corpus' },
  { ar: 'O2', fr: 'dioxygène', uniteId: 7, source: 'latin-corpus' },
];

// Index de recherche : chaque forme (ar / fr / latin) normalisée → entrée.
// En cas de collision (ex. deux synonymes arabes → même français), la PREMIÈRE
// gagne — la table est lue dans un ordre fixe, le résultat est déterministe.
const INDEX_EQ = new Map<string, EquivalenceFrAr>();
for (const e of EQUIVALENCES_FR_AR) {
  for (const forme of [e.ar, e.fr, e.latin]) {
    if (!forme) continue;
    const cle = cleEquivalence(forme);
    if (cle && !INDEX_EQ.has(cle)) INDEX_EQ.set(cle, e);
  }
}

/**
 * Correspondance exacte d'un mot tapé (arabe, français ou sigle latin) vers
 * son entrée bilingue. `null` si aucune correspondance — jamais de définition
 * fabriquée ici : les définitions restent l'affaire des fiches du Capitaine.
 */
export function chercherEquivalence(saisie: string): EquivalenceFrAr | null {
  const cle = cleEquivalence(saisie);
  if (!cle) return null;
  return INDEX_EQ.get(cle) ?? null;
}

/**
 * C9 (audit Coach/Capitaine 2026-11-14, tranche 2026-11-15) — trouver les
 * termes bilingues CONTENUS dans une question COMPLÈTE (française ou arabe),
 * pas seulement un terme tapé seul : « C'est quoi le code génétique ? » doit
 * reconnaître « code génétique » (et PAS « gène », sous-chaîne de la même
 * place — règle du PLUS LONG D'ABORD, sinon « gene » dans « code genetique »
 * créerait un faux appairage).
 *
 * Règle de matching : sous-chaîne des formes normalisées (cleEquivalence — la
 * SEULE règle de normalisation du dépôt, partagée avec le moteur). La question
 * entière égale à un terme exact est servie d'abord. Une entrée dont la forme
 * normalisée est CONTENUE dans une forme déjà acceptée est écartée (pas de
 * doublon). Toujours déterministe : table lue dans un ordre fixe.
 */
export function termesDansTexte(texte: string): EquivalenceFrAr[] {
  const cle = cleEquivalence(texte);
  if (!cle) return [];
  const direct = INDEX_EQ.get(cle);
  if (direct) return [direct];

  // Candidats triés par longueur de la forme RÉELLEMENT PRÉSENTE dans le
  // texte, DÉCROISSANTE — PAS la plus longue forme globale : « CMH » porte un
  // français de 37 caractères (« complexe majeur d'histocompatibilité ») qui
  // ne figure pas dans la question « C'est quoi CMH de classe I ? » ; classer
  // sur la forme globale ferait gagner le sigle court au lieu du terme DEMANDÉ
  // (mesuré : bug réel de la première version). Le critère honnête est la
  // spécificité de l'occurrence trouvée : « cmh de classe i » (15) > « cmh »
  // (3). Tri sur UNE copie — la table source n'est jamais mutée.
  const candidats = EQUIVALENCES_FR_AR.map((eq) => {
    const formes = [eq.ar, eq.fr, eq.latin]
      .filter((f): f is string => typeof f === 'string')
      .map(cleEquivalence)
      .filter(Boolean);
    const presentes = formes.filter((f) => cle.includes(f));
    return {
      eq,
      presentes,
      max: presentes.reduce((m, f) => (f.length > m ? f.length : m), 0),
    };
  })
    .filter((c) => c.max > 0)
    .sort((a, b) => b.max - a.max);

  const retenus: EquivalenceFrAr[] = [];
  const clesRetenues: string[] = [];
  for (const { eq, presentes } of candidats) {
    // La forme est déjà vérifiée présente ; elle ne doit pas être contenue
    // dans une forme déjà retenue (« cmh » ⊂ « cmh i » déjà servi,
    // « gène » ⊂ « code génétique » déjà servi).
    const trouve = presentes.find(
      (f) => !clesRetenues.some((r) => r.includes(f) && r !== f),
    );
    if (trouve) {
      retenus.push(eq);
      clesRetenues.push(...presentes);
    }
  }
  return retenus;
}
