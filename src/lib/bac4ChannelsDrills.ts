// src/lib/bac4ChannelsDrills.ts
// Pure calculation, grading & content engine for the 3 high-ROI improvements derived from
// cross-channel analysis of @Profchaouch, @Prof_benotmane, @messaoudgacem, and @clicbac:
//   1. P0: Interactive DNA/ARNm & Nitrogenous Bases (Chargaff) Calculator + 60s Calculation Drills (U1 / 2AS->3AS)
//   2. P0: Domain 2 Energy Micro-Drills (U6 Photosynthesis Coupling + U7 Respiration 38 ATP vs Fermentation 2 ATP)
//   3. P1: Express 5-Min Rescue Cards ("الإنقاذ السريع 5 د" · anti-8h marathon) + "كيف أستنتج؟" & BAC Scoring Hacks + D3 Geology Drills

import type { ProgramChapterId } from '../data/nationalProgramData';

/* ============================================================================
 * 1. P0 — DNA / ARNm & CHARGAFF BASES CALCULATOR + 60s DRILLS
 * ========================================================================== */

export interface DnaChargaffInput {
  /** Total nucleotides in double-stranded DNA (must be an even positive integer >= 12) */
  totalBases: number;
  /** Percentage of Adenine A% in double-stranded DNA (5..45) */
  adeninePct: number;
}

/**
 * Contrat explicite du calculateur ADN.
 * `aminoAcidsCount` n'est calculé QUE si la séquence est déclarée codante
 * (`isCodingSequence === true`) ET si la présence/absence de ramo de'arrêt est
 * explicitement tranchée (`includesStopCodon` défini à true ou false).
 * Sans ce contrat, le calculateur ne doit rien inventer sur le polypeptide.
 */
export interface DnaChargaffOptions {
  /** La séquence transcrite est-elle une séquence codante (protein-coding) ? */
  isCodingSequence?: boolean;
  /** La séquence codante contient-elle une (ou plusieurs) ramo(s) d'arrêt ? */
  includesStopCodon?: boolean;
}

export interface DnaChargaffMetrics {
  valid: boolean;
  totalBases: number;
  basePairs: number;
  adeninePct: number;
  thyminePct: number;
  cytosinePct: number;
  guaninePct: number;
  countA: number;
  countT: number;
  countC: number;
  countG: number;
  /** Total hydrogen bonds: 2*A + 3*C (since A=T has 2 H-bonds and C≡G has 3 H-bonds) */
  hydrogenBonds: number;
  /** Purine/Pyrimidine ratio (A+G)/(T+C), always 1.0 in double-stranded DNA */
  purinePyrimidineRatio: number;
  /** (A+T)/(C+G) ratio — characterizes thermal stability of DNA */
  atCgRatio: number;
  /** Transcribed single-stranded ARNm nucleotide count (totalBases / 2) */
  arnmLength: number;
  /** Total codons on the ARNm (floor(arnmLength / 3)) */
  totalCodons: number;
  /** Encoded amino acids in polypeptide (totalCodons - 1 for the stop codon, min 0, null if not strictly requested) */
  aminoAcidsCount: number | null;
}

export function computeDnaChargaffMetrics(
  input: DnaChargaffInput,
  options?: DnaChargaffOptions,
): DnaChargaffMetrics {
  const rawBases = Number.isFinite(input.totalBases) ? Math.round(input.totalBases) : 0;
  const rawPct = Number.isFinite(input.adeninePct) ? input.adeninePct : 0;

  if (rawBases < 12 || rawPct <= 0 || rawPct >= 50) {
    return {
      valid: false,
      totalBases: 0,
      basePairs: 0,
      adeninePct: 0,
      thyminePct: 0,
      cytosinePct: 0,
      guaninePct: 0,
      countA: 0,
      countT: 0,
      countC: 0,
      countG: 0,
      hydrogenBonds: 0,
      purinePyrimidineRatio: 0,
      atCgRatio: 0,
      arnmLength: 0,
      totalCodons: 0,
      aminoAcidsCount: 0,
    };
  }

  // Enforce even total bases for double-stranded DNA
  const totalBases = rawBases % 2 === 0 ? rawBases : rawBases + 1;
  const basePairs = totalBases / 2;
  const adeninePct = Math.round(rawPct * 10) / 10;
  const thyminePct = adeninePct;
  const cytosinePct = Math.round((50 - adeninePct) * 10) / 10;
  const guaninePct = cytosinePct;

  const countA = Math.round((totalBases * adeninePct) / 100);
  const countT = countA;
  const remaining = Math.max(0, totalBases - countA - countT);
  const countC = Math.round(remaining / 2);
  const countG = remaining - countC;

  const hydrogenBonds = 2 * countA + 3 * countC;
  const purinePyrimidineRatio =
    countT + countC > 0 ? Math.round(((countA + countG) / (countT + countC)) * 100) / 100 : 1;
  const atCgRatio =
    countC + countG > 0 ? Math.round(((countA + countT) / (countC + countG)) * 100) / 100 : 0;

  const arnmLength = basePairs;
  const totalCodons = Math.floor(arnmLength / 3);
  // Contrat strict : on ne calcule le polypeptide que si le contrat coding/STOP est explicite.
  const contractIsExplicit =
    options?.isCodingSequence === true && options?.includesStopCodon !== undefined;
  const aminoAcidsCount = contractIsExplicit
    ? Math.max(0, options.includesStopCodon === true ? totalCodons - 1 : totalCodons)
    : null;

  return {
    valid: true,
    totalBases,
    basePairs,
    adeninePct,
    thyminePct,
    cytosinePct,
    guaninePct,
    countA,
    countT,
    countC,
    countG,
    hydrogenBonds,
    purinePyrimidineRatio,
    atCgRatio,
    arnmLength,
    totalCodons,
    aminoAcidsCount,
  };
}

export interface DnaCalcChallenge {
  id: string;
  titleAr: string;
  promptAr: string;
  optionsAr: readonly string[];
  correctIndex: number;
  formulaStepsAr: string;
  presetCalc: DnaChargaffInput;
  /** Contrat coding/STOP transmis au calculateur (obligatoire pour tout calcul de polypeptide). */
  calcOptions?: DnaChargaffOptions;
}

export const DNA_CALC_CHALLENGES: readonly DnaCalcChallenge[] = [
  {
    id: 'dna_ch_1',
    titleAr: 'حساب القواعد والروابط الهيدروجينية (قواعد شارغاف)',
    promptAr:
      'قطعة ADN مزدوجة السلسلة تضم 2000 نيوكليوتيدة، ونسبة القاعدة الآزوتية الأدنين A = 20%. ما هو عدد القواعد C وعدد الروابط الهيدروجينية الإجمالي؟',
    optionsAr: [
      'C = 600 قاعدة · الروابط الهيدروجينية = 2600 رابطة',
      'C = 400 قاعدة · الروابط الهيدروجينية = 2400 رابطة',
      'C = 800 قاعدة · الروابط الهيدروجينية = 2000 رابطة',
    ],
    correctIndex: 0,
    formulaStepsAr:
      'بما أن A = T = 20% ← فإن A = 400 و T = 400. وبما أن C = G = 50% − 20% = 30% ← فإن C = 600 و G = 600. عدد الروابط H = (2 × A) + (3 × C) = (2 × 400) + (3 × 600) = 800 + 1800 = 2600 رابطة.',
    presetCalc: { totalBases: 2000, adeninePct: 20 },
  },
  {
    id: 'dna_ch_2',
    titleAr: 'التحويل من قطعة ADN إلى عدد الأحماض الأمينية',
    promptAr:
      'مورثة (ADN مزدوج) تتكون من 606 نيوكليوتيدة (تشمل رامزة توقّف واحدة في نهاية السلسلة المشفّرة). كم عدد الأحماض الأمينية في متعدد الببتيد الناتج؟',
    optionsAr: [
      '201 حمض أميني',
      '100 حمض أميني',
      '101 حمض أميني',
    ],
    correctIndex: 1,
    formulaStepsAr:
      'الـ ARNm يُستنسخ من سلسلة واحدة فقط (السلسلة المستنسخة) ← طول ARNm = 606 ÷ 2 = 303 نيوكليوتيدة. عدد الرامزات = 303 ÷ 3 = 101 رامزة. نطرح رامزة التوقف غير المشفّرة ← 101 − 1 = 100 حمض أميني!',
    presetCalc: { totalBases: 606, adeninePct: 25 },
    calcOptions: { isCodingSequence: true, includesStopCodon: true },
  },
  {
    id: 'dna_ch_3',
    titleAr: 'استنتاج C و A انطلاقاً من عدد الروابط الهيدروجينية',
    promptAr:
      'جزيئة ADN تحتوي على 1000 زوج من القواعد (2000 نيوكليوتيدة) و2400 رابطة هيدروجينية. ما هو عدد أزواج (C≡G)؟',
    optionsAr: [
      'C = 600 زوج و A = 400 زوج',
      'C = 400 زوج و A = 600 زوج',
      'C = 500 زوج و A = 500 زوج',
    ],
    correctIndex: 1,
    formulaStepsAr:
      'لدينا المعادلتان: (1) A + C = 1000 و (2) 2A + 3C = 2400. بطرح 2×(1) من (2) نجد مباشرة: C = 2400 − 2000 = 400 زوج، ومنه A = 1000 − 400 = 600 زوج (أي A = 30% و C = 20%).',
    presetCalc: { totalBases: 2000, adeninePct: 30 },
  },
  {
    id: 'dna_ch_4',
    titleAr: 'تطبيق النسبة (A+T)/(C+G) والثبات الحراري',
    promptAr:
      'في قطعة ADN مزدوجة تضم 1200 نيوكليوتيدة، النسبة (A+T)/(C+G) = 1.5. كم يبلغ عدد القواعد الغوانين (G)؟',
    optionsAr: [
      'G = 240 قاعدة (20%)',
      'G = 360 قاعدة (30%)',
      'G = 480 قاعدة (40%)',
    ],
    correctIndex: 0,
    formulaStepsAr:
      'بما أن A+T = 1.5(C+G) والمجموع الكلي A+T+C+G = 1200 ← إذن 2.5(C+G) = 1200 ← C+G = 480. وبما أن C = G ← فإن G = 240 قاعدة (20%) و A = T = 360 قاعدة (30%).',
    presetCalc: { totalBases: 1200, adeninePct: 30 },
  },
];

/* ============================================================================
 * 2. P0 — DOMAIN 2 ENERGY MICRO-DRILLS (PHOTOSYNTHESIS U6 + RESPIRATION 38 ATP U7)
 * ========================================================================== */

export interface DomainPrecisionQuestion {
  id: string;
  chapterGroup: 'd2_photo' | 'd2_resp' | 'd3_geo';
  titleAr: string;
  promptAr: string;
  optionsAr: readonly string[];
  correctIndex: number;
  barèmeKeyAr: string;
  visualTag:
    | 'photo_coupling'
    | 'photo_calvin'
    | 'photo_o2_source'
    | 'resp_38_atp'
    | 'resp_fermentation'
    | 'resp_mito_substrate'
    | 'geo_waves_ps'
    | 'geo_subduction'
    | 'geo_plates';
}

export const D2_PHOTO_QUESTIONS: readonly DomainPrecisionQuestion[] = [
  {
    id: 'd2p_1',
    chapterGroup: 'd2_photo',
    titleAr: 'الازدواجية بين المرحلة الكيموضوئية والكيموحيوية',
    promptAr:
      'في تجربة كالفن، عند الانتقال المفاجئ من الضوء إلى الظلام مع استمرار إمداد CO₂، كيف يتغيّر تركيز كل من APG و RuDP ولماذا؟',
    optionsAr: [
      'يرتفع APG وينخفض RuDP، لتوقف إنتاج ATP و NADPH,H⁺ الضروريين لإرجاع APG وتجديد RuDP.',
      'ينخفض APG ويرتفع RuDP، لأن إنزيم الريبولوز يتوقف عن تثبيت CO₂ في الظلام.',
      'ينخفض كل من APG و RuDP معاً في نفس اللحظة.',
    ],
    correctIndex: 0,
    barèmeKeyAr:
      'نقطة الباك الذهبية: في الظلام يستمر تثبيت CO₂ على RuDP لحظياً ليتشكل APG، لكن غياب ATP و NADPH,H⁺ يمنع إرجاع APG إلى سكريات ثلاثية وتجديد RuDP ← فيتراكم APG وينفد RuDP.',
    visualTag: 'photo_calvin',
  },
  {
    id: 'd2p_2',
    chapterGroup: 'd2_photo',
    titleAr: 'فخ مصدر الأكسجين المنطلق O₂ (تجربة روبن وكامن)',
    promptAr:
      'زُوّدت أشنة خضراء بماء موسوم H₂¹⁸O وثنائي أكسيد الكربون عادي C¹⁶O₂ في وجود الضوء. أين يظهر النظير المشع ¹⁸O؟',
    optionsAr: [
      'في جزيئات الغلوكوز المركّبة فقط.',
      'في ثنائي الأكسجين المنطلق ¹⁸O₂ فقط (مصدره التحلل الضوئي للماء).',
      'بالتساوي بين الأكسجين المنطلق والغلوكوز.',
    ],
    correctIndex: 1,
    barèmeKeyAr:
      'في الباك: مصدر O₂ المنطلق هو الأكسدة الضوئية للماء (2H₂O → O₂ + 4H⁺ + 4e⁻) على مستوى تجويف التيلاكويد، وليس CO₂!',
    visualTag: 'photo_o2_source',
  },
  {
    id: 'd2p_3',
    chapterGroup: 'd2_photo',
    titleAr: 'آلية الفسفرة الضوئية وتدرّج البروتونات H⁺',
    promptAr:
      'ما هو الشرط الفيزيائي المباشر لتركيب الـ ATP عبر الكرية المذنبة (ATP سنتاز) في غشاء التيلاكويد؟',
    optionsAr: [
      'ارتفاع pH تجويف التيلاكويد مقارنة بالحشوة (Stroma).',
      'انخفاض pH تجويف التيلاكويد (تراكم H⁺) وتدفّقها عبر ATP سنتاز نحو الحشوة وفق تدرّج التركيز.',
      'استهلاك مباشر لجزيئات الغلوكوز داخل التيلاكويد.',
    ],
    correctIndex: 1,
    barèmeKeyAr:
      'تراكم H⁺ داخل تجويف التيلاكويد (pH حامضي ≈ 5 مقابل الحشوة ≈ 8) يخلق تدرجاً كهروكيميائياً يسمح بسيل البروتونات عبر ATP سنتاز لفسفرة ADP + Pi → ATP.',
    visualTag: 'photo_coupling',
  },
  {
    id: 'd2p_4',
    chapterGroup: 'd2_photo',
    titleAr: 'أثر مبيد الأعشاب DCMU على المرحلتين',
    promptAr:
      'يوقف مبيد DCMU انتقال الإلكترونات من PSII إلى الناقل T1. ما هي النتيجة الحتمية على تثبيت CO₂ في الحشوة؟',
    optionsAr: [
      'لا يتأثر تثبيت CO₂ لأن حلقة كالفن لا تحتاج للضوء.',
      'يتوقف تثبيت CO₂ لاحقاً بسبب غياب نواتج المرحلة الكيموضوئية (ATP و NADPH,H⁺).',
      'يرتفع إنتاج NADPH,H⁺ لتعويض توقف PSII.',
    ],
    correctIndex: 1,
    barèmeKeyAr:
      'ترابط إجباري (الازدواجية): توقف سلسلة الإلكترونات يوقف إرجاع NADP⁺ وتدرّج H⁺ (غياب ATP)، فتتوقف حلقة كالفن تلقائياً.',
    visualTag: 'photo_coupling',
  },
];

export interface RespirationStageRow {
  stageAr: string;
  locationAr: string;
  directAtp: number;
  reducedCoenzymesAr: string;
  oxidativeAtp: number;
  subtotalAtp: number;
}

export const OFFICIAL_BAC_38_ATP_BREAKDOWN: readonly RespirationStageRow[] = [
  {
    stageAr: '1. التحلل السكري (Glycolyse)',
    locationAr: 'الهيولى الشفافة',
    directAtp: 2,
    reducedCoenzymesAr: '2 NADH,H⁺',
    oxidativeAtp: 6,
    subtotalAtp: 8,
  },
  {
    stageAr: '2. أكسدة حمض البيروفيك (×2)',
    locationAr: 'المادة الأساسية للميتوكوندري',
    directAtp: 0,
    reducedCoenzymesAr: '2 NADH,H⁺',
    oxidativeAtp: 6,
    subtotalAtp: 6,
  },
  {
    stageAr: '3. حلقة كريبس (×2)',
    locationAr: 'المادة الأساسية للميتوكوندري',
    directAtp: 2,
    reducedCoenzymesAr: '6 NADH,H⁺ + 2 FADH₂',
    oxidativeAtp: 22,
    subtotalAtp: 24,
  },
];

export const D2_RESP_QUESTIONS: readonly DomainPrecisionQuestion[] = [
  {
    id: 'd2r_1',
    chapterGroup: 'd2_resp',
    titleAr: 'الحصيلة الطاقوية الرسمية في الباك الجزائري (38 ATP)',
    promptAr:
      'ما هي الحصيلة الطاقوية الكاملة لأكسدة جزيئة واحدة من الغلوكوز خلال التنفس الخلوي وفق المنهاج الجزائري المعتمد، وما نصيب الفسفرة التأكسدية منها؟',
    optionsAr: [
      '38 ATP إجمالاً (منها 4 ATP مباشرة و 34 ATP عبر الفسفرة التأكسدية في الغشاء الداخلي).',
      '32 ATP إجمالاً (منها 2 ATP مباشرة و 30 ATP من حلقة كريبس).',
      '2 ATP فقط كما في التخمر الكحولي.',
    ],
    correctIndex: 0,
    barèmeKeyAr:
      'تنبيه مرجعي رسمي (CONFLIT_REF): في الباك الجزائري تُحسب كل NADH,H⁺ بـ 3 ATP وكل FADH₂ بـ 2 ATP ← المجموع 10×3 + 2×2 + 4 مباشرة = 38 ATP!',
    visualTag: 'resp_38_atp',
  },
  {
    id: 'd2r_2',
    chapterGroup: 'd2_resp',
    titleAr: 'تجربة الميتوكوندريات المعزولة (غلوكوز مقابل حمض البيروفيك)',
    promptAr:
      'أُضيف الغلوكوز إلى معلق ميتوكوندريات معزولة في وسط غني بـ O₂، فلم ينخفض تركيز O₂. وعند إضافة حمض البيروفيك انخفض O₂ بسرعة. ما التفسير؟',
    optionsAr: [
      'الميتوكوندري لا تستعمل الغلوكوز مباشرة؛ بل تهدم حمض البيروفيك الناتج عن التحلل السكري في الهيولى.',
      'الغلوكوز يثبّط السلسلة التنفسية للغشاء الداخلي للميتوكوندري.',
      'التنفس الخلوي يحدث كلياً في الهيولى خارج الميتوكوندري.',
    ],
    correctIndex: 0,
    barèmeKeyAr:
      'فكرة باك متكررة: التحلل السكري (غلوكوز → 2 بيروفيك) يحدث في الهيولى الشفافة فقط، لذا الميتوكوندري المعزولة تستقبل حمض البيروفيك كركيزة مباشرة.',
    visualTag: 'resp_mito_substrate',
  },
  {
    id: 'd2r_3',
    chapterGroup: 'd2_resp',
    titleAr: 'التنفس (38 ATP) مقابل التخمر (2 ATP)',
    promptAr:
      'لماذا يكون المردود الطاقوي للتخمر الكحولي ضعيفاً جداً (2 ATP فقط) مقارنة بالتنفس (38 ATP)؟',
    optionsAr: [
      'لأن التخمر هدم جزئي للغلوكوز يترك معظم الطاقة الكيميائية كامنة في الإيثانول (CH₃-CH₂OH) دون فسفرة تأكسدية.',
      'لأن التخمر يستهلك 36 ATP أثناء طرح CO₂.',
      'لأن الخميرة لا تحتوي على إنزيمات التحلل السكري.',
    ],
    correctIndex: 0,
    barèmeKeyAr:
      'التنفس = هدم كلي إلى مواد معدنية (CO₂ + H₂O) ← تحرير طاقة كبيرة (38 ATP). التخمر = هدم جزئي ← ناتج عضوي (إيثانول) لا يزال غنياً بالطاقة ← 2 ATP فقط.',
    visualTag: 'resp_fermentation',
  },
  {
    id: 'd2r_4',
    chapterGroup: 'd2_resp',
    titleAr: 'أثر مثبّط السيانور (CN⁻) على السلسلة التنفسية',
    promptAr:
      'يوقف السيانور نقل الإلكترونات في المعقّد IV نحو المستقبل النهائي O₂. ما الأثر المباشر على ضخّ H⁺ وتركيب ATP؟',
    optionsAr: [
      'يتوقف استهلاك O₂ وضخّ H⁺ نحو الفراغ بين الغشائين، فيزول التدرج ويتوقف تركيب ATP بالفسفرة التأكسدية.',
      'يستمر تركيب 34 ATP عبر الكرية المذنبة دون الحاجة لـ O₂.',
      'يرتفع استهلاك O₂ لتجاوز الحاجز.',
    ],
    correctIndex: 0,
    barèmeKeyAr:
      'الأكسجين O₂ هو المستقبل النهائي للإلكترونات والبروتونات (تشكيل H₂O)؛ وتوقّفه يعطّل إعادة أكسدة NADH,H⁺ وتدرّج H⁺ فيتوقف تركيب ATP.',
    visualTag: 'resp_38_atp',
  },
];

/* ============================================================================
 * 3. P1 — DOMAIN 3 GEOLOGY PRECISION MICRO-QUIZ (WAVES P/S, PLATES, SUBDUCTION)
 * ========================================================================== */

export const D3_GEOLOGY_QUESTIONS: readonly DomainPrecisionQuestion[] = [
  {
    id: 'd3g_1',
    chapterGroup: 'd3_geo',
    titleAr: 'انقطاع غوتنبرغ (2900 كم) واختفاء الموجات S',
    promptAr:
      'عند العمق 2900 كم، تختفي الموجات الزلزالية S كلياً وتنخفض سرعة الموجات P فجأة. ماذا تستنتج حول طبيعة النواة الخارجية؟',
    optionsAr: [
      'النواة الخارجية ذات طبيعة سائلة، لأن الموجات S لا تنتشر في الأوساط السائلة.',
      'النواة الخارجية صلبة وأكثر كثافة من البرنس السفلي.',
      'العمق 2900 كم يوافق انقطاع موهو الفاصل بين القشرة والبرنس.',
    ],
    correctIndex: 0,
    barèmeKeyAr:
      'مفتاح الجيولوجيا في الباك: اختفاء S عند 2900 كم (انقطاع غوتنبرغ) = دليل قاطع أن النواة الخارجية سائلة؛ أما عودة ارتفاع P عند 5100 كم (ليمان) = النواة الداخلية صلبة.',
    visualTag: 'geo_waves_ps',
  },
  {
    id: 'd3g_2',
    chapterGroup: 'd3_geo',
    titleAr: 'فخ الأستينوسفير (LVZ) والغلاف الصخري (الليتوسفير)',
    promptAr:
      'ما هو الخطأ الشائع حول الحالة الفيزيائية للأستينوسفير (منطقة انخفاض السرعة LVZ على عمق 100–250 كم)؟',
    optionsAr: [
      'الأستينوسفير سائل منصهر كلياً لذلك تطفو عليه الصفائح.',
      'الأستينوسفير صلب مرن (لدن / مطاوع) وليس سائلاً، بدليل استمرار انتشار الموجات S فيه مع تباطؤ سرعتها فقط.',
      'الأستينوسفير يقع تحت انقطاع غوتنبرغ.',
    ],
    correctIndex: 1,
    barèmeKeyAr:
      'فخ باريم شهير: لا تقل أبداً أن الأستينوسفير سائل! الموجات S تستمر فيه لكنها تتباطأ ← إذن هو «صلب لدن (مرن)» يعلوه الليتوسفير الصلب الهشّ.',
    visualTag: 'geo_waves_ps',
  },
  {
    id: 'd3g_3',
    chapterGroup: 'd3_geo',
    titleAr: 'مغما الغوص (إماهة البرنس) مقابل مغما الظهرة (تخفيف الضغط)',
    promptAr:
      'ما السبب المباشر للانصهار الجزئي لبيريدوتيت البرنس في مناطق الغوص مقارنة بمناطق الظهرة المحيطية؟',
    optionsAr: [
      'في الغوص: تحرير الماء (إماهة البرنس) من تحوّل صخور القشرة الغائصة يخفض درجة انصهار البيريدوتيت؛ وفي الظهرة: تخفيف الضغط الأدياباتي.',
      'في الغوص: انخفاض الضغط؛ وفي الظهرة: إضافة الماء من المحيط.',
      'في المنطقتين السبب الوحيد هو ارتفاع الحرارة فقط.',
    ],
    correctIndex: 0,
    barèmeKeyAr:
      'المقارنة الحاسمة في الباك: الظهرة = صعود البيريدوتيت + تخفيف الضغط (مغما بازلتي). الغوص = تحوّل الغابرو (شيست أزرق → إكلوجيت) وتحرير H₂O ← إماهة البرنس (مغما أنديزيتي).',
    visualTag: 'geo_subduction',
  },
  {
    id: 'd3g_4',
    chapterGroup: 'd3_geo',
    titleAr: 'إثبات تباعد الصفائح والتناظر المغناطيسي',
    promptAr:
      'تُظهر القياسات على جانبي محور الظهرة المحيطية أشرطة مغناطيسية متناظرة وازدياد عمر الرسوبيات كلما ابتعدنا عن المحور. ما دلالة ذلك؟',
    optionsAr: [
      'تقلّص قاع المحيط وانكماش القشرة القارية.',
      'توسّع قاع المحيط وتشكّل قشرة محيطية جديدة باستمرار على مستوى الظهرة تتباعد بشكل متناظر.',
      'توقّف نشاط تيارات الحمل الحراري في البرنس.',
    ],
    correctIndex: 1,
    barèmeKeyAr:
      'الأدلة الثلاثة لتباعد الصفائح: (1) التناظر المغناطيسي على جانبي الظهرة، (2) تزايد عمر وسمك الرسوبيات بالابتعاد عن المحور، (3) قياسات GPS.',
    visualTag: 'geo_plates',
  },
];

/* ============================================================================
 * 4. P1 — EXPRESS 5-MIN RESCUE CARDS + "كيف أستنتج؟" & BAC SCORING HACKS
 * ========================================================================== */

export interface ExpressRescueDeductionDrill {
  contextAr: string;
  optionsAr: readonly string[];
  correctIndex: number;
  whyAr: string;
}

export interface ExpressRescuePack {
  chapterId: ProgramChapterId;
  headlineAr: string;
  replacesMarathonAr: string;
  checklistAr: readonly string[];
  scoringHackAr: string;
  deductionDrill: ExpressRescueDeductionDrill;
}

export const EXPRESS_RESCUE_STORAGE_KEY = 'kunz_express_rescue_checks_v1';

export const EXPRESS_RESCUE_PACKS: Record<ProgramChapterId, ExpressRescuePack> = {
  u1: {
    chapterId: 'u1',
    headlineAr: 'إنقاذ سريع (5 د) · تركيب البروتين',
    replacesMarathonAr: 'يختصر مراجعة 4 ساعات في 4 نقاط حاسمة + فخ تنقيط',
    checklistAr: [
      'الاستنساخ في النواة بـ ARN بوليميراز (استطالة 5′→3′) والترجمة في الهيولى على متعدد الريبوزوم.',
      'دور ARNt مزدوج: يثبّت الحمض الأميني النوعي (بتنشيط يستهلك ATP) ويقرأ الرامزة عبر الرامزة المضادة.',
      'قاعدة الحساب: طول ARNm = نصف ADN؛ وعدد الأحماض الأمينية = (عدد الرامزات − 1 لرامزة التوقف).',
      'تحديد موقع المثبّط: غياب ARNm ← استنساخ؛ توفر ARNm وغياب البروتين ← ترجمة أو تنشيط.',
    ],
    scoringHackAr:
      'ثغرة تنقيط مجانية: في أي تمرين مثبّط مجهول (ريسين، أمانيتين، مضاد حيوي)، اذكر أولاً مقارنة الشاهد مع التجربة بالأرقام ثم اربط مباشرة بمقرّ توقف التعبير المورثي لتضمن نقطة الاستدلال كاملة.',
    deductionDrill: {
      contextAr:
        'في تجربة وسم إشعاعي، لوحظ ارتفاع نسبة دمج اليوريدين المشع في النواة ثم انتقال الإشعاع إلى الهيولى.',
      optionsAr: [
        'نستنتج أن الإشعاع كان 90% في النواة ثم انخفض إلى 15% في الهيولى.',
        'نستنتج أن الـ ARNm يُركّب في النواة ثم ينتقل إلى الهيولى لنقل نسخة من المعلومة الوراثية.',
        'نستنتج أن التجربة تثبت أهمية الخلية في الحياة.',
      ],
      correctIndex: 1,
      whyAr:
        'الاستنتاج الصحيح يخرج بمفهوم علمي معمّم بلا أرقام! الخيار 1 مجرد تكرار للتحليل، والخيار 3 عبارة فارغة (PREUVE_FAIBLE).',
    },
  },
  u2: {
    chapterId: 'u2',
    headlineAr: 'إنقاذ سريع (5 د) · البنية والوظيفة و pHi',
    replacesMarathonAr: 'يختصر مراجعة ساعتين في قواعد pHi والروابط الأربعة',
    checklistAr: [
      'قاعدة pHi الفورية: pH < pHi ← شحنة (+) يهاجر للسالب (−)؛ pH > pHi ← شحنة (−) يهاجر للموجب (+).',
      'المستويات الأربعة: أولية (روابط ببتيدية) ← ثانوية (هيدروجينية) ← ثالثية (4 روابط جانبية) ← رابعية (تحت وحدات).',
      'الروابط المثبتة للبنية الثالثية: جسور S-S (تكافؤية)، شاردية، هيدروجينية، وتجاذب الجذور الكارهة للماء.',
      'الرابط السببي الذهبي: تتابع محدد للأحماض الأمينية ← روابط في مواقع دقيقة ← بنية فراغية مستقرة ← وظيفة نوعية.',
    ],
    scoringHackAr:
      'ثغرة تنقيط: عند تفسير هجرة حمض أميني في الكهرباء، لا تنسَ أبداً ذكر الكلمات الأربع بالترتيب: (مقارنة pH مع pHi ← سلوك حمض/قاعدة ← الشحنة الإجمالية ← القطب الذي ينجذب إليه).',
    deductionDrill: {
      contextAr:
        'بعد إزالة اليوريا و β-مركبتوإيثانول من تجربة أنفيسن، استعاد إنزيم الريبونوكلياز بنيته الفراغية ونشاطه بنسبة 100%.',
      optionsAr: [
        'نستنتج أن النشاط عاد من 0% إلى 100% بعد غسل اليوريا.',
        'نستنتج أن البنية الفراغية الوظيفية للبروتين تتحدد تلقائياً انطلاقاً من تتابع أحماضه الأمينية (البنية الأولية).',
        'نستنتج أن اليوريا مادة سامة تؤثر سلباً.',
      ],
      correctIndex: 1,
      whyAr:
        'في الباك، الاستنتاج يجب أن يستخلص القاعدة البيولوجية العامة (علاقة البنية الأولية بالانطواء التلقائي والوظيفة) دون نسخ النسب المئوية.',
    },
  },
  u3: {
    chapterId: 'u3',
    headlineAr: 'إنقاذ سريع (5 د) · النشاط الإنزيمي',
    replacesMarathonAr: 'يختصر حركية الإنزيمات والمثبّطات في 4 مفاتيح باريم',
    checklistAr: [
      'التخصص المزدوج: نوعي تجاه الركيزة (موقع التثبيت) ونوعي تجاه نوع التفاعل (موقع التحفيز) عبر التكامل المحفّز.',
      'منحنى [S]: تزايد ثم ثبات عند Vmax (تشبّع جميع المواقع الفعالة) — إياك أن تسمّيه «منحنى جرسياً»!',
      'pH يغيّر الحالة الكهربائية (التأين) لجذور الموقع الفعال؛ الحرارة المرتفعة تكسّر الروابط الضعيفة فتخرّب البنية (تخريب غير عكوس).',
      'المثبّط التنافسي يبقي Vmax ثابتة عند [S] عالية؛ واللا تنافسي يخفض Vmax دائماً.',
    ],
    scoringHackAr:
      'ثغرة تنقيط: فرّق دائماً بين البرودة (تثبيط عكوس بتقليل حركة الجزيئات) والحرارة المرتفعة (تخريب غير عكوس للروابط الضعيفة) — هذا السطر وحده يساوي 0.75 إلى 1 نقطة في الباك.',
    deductionDrill: {
      contextAr:
        'رغم مضاعفة تركيز الركيزة من 30 إلى 80 mmol/L، بقيت السرعة الابتدائية للإنزيم ثابتة عند Vmax.',
      optionsAr: [
        'نستنتج أن السرعة بقيت ثابتة عند 80 mmol/L.',
        'نستنتج أن تشبّع جميع المواقع الفعالة للإنزيم بالركيزة يحدّ من سرعة التفاعل عند قيمة أعظمية.',
        'نستنتج أن الإنزيم تخرّب بفعل زيادة الركيزة.',
      ],
      correctIndex: 1,
      whyAr:
        'الاستنتاج الدقيق يقدّم المفهوم العلمي (تشبّع المواقع الفعالة = تشكل العدد الأعظمي من المعقدات ES) دون تكرار أرقام التركيز.',
    },
  },
  u4: {
    chapterId: 'u4',
    headlineAr: 'إنقاذ سريع (5 د) · المناعة (بديل ماراثون 8 سا)',
    replacesMarathonAr: 'يفكّك أكبر وحدة في الباك إلى 4 ركائز لا تتداخل',
    checklistAr: [
      'الذات واللاذات: CMH I على كل خلية ذات نواة (يعرض لـ LT8)؛ CMH II على CPA و LB (يعرض لـ LT4).',
      'الرد الخلطي (LB): انتقاء نسيلي ← تحفيز بـ IL-2 من LTh ← تكاثر وتمايز لبلازموسيت ← أجسام مضادة ← معقد مناعي ← بلعمة.',
      'الرد الخلوي (LT8): تعرّف مزدوج على (CMH I + ببتيد مستضدي) ← تحفيز بـ IL-2 ← تمايز لـ LTc ← برفورين + غرانزيم ← تحلل الخلية المصابة.',
      'فيروس VIH: يثبّت gp120 على CD4 للـ LT4 ← انهيار إفراز IL-2 ← شلل الردّين الخلطي والخلوي معاً.',
    ],
    scoringHackAr:
      'ثغرة تنقيط مجانية: في أي تمرين مناعة مركّب، اذكر دوماً «التعاون المناعي عبر الأنترلوكين 2 (IL-2) المفرز من LTh» كحلقة وصل — غيابه يضيع نصف نقطة التركيب.',
    deductionDrill: {
      contextAr:
        'في تجربة غرفة ماربروك، وُضعت LB و LT4 مفصولتين بغشاء نفوذ للجزيئات فقط (غير نفوذ للخلايا)، فتم إنتاج عدد كبير من البلازموسيت.',
      optionsAr: [
        'نستنتج أن الغشاء سمح بمرور الجزيئات دون الخلايا.',
        'نستنتج أن تحفيز وتمايز الـ LB يتطلب تعاوناً مناعياً عن بُعد بواسطة وسائط كيميائية ذائبة (الأنترلوكينات IL-2) تفرزها LT4.',
        'نستنتج أن الـ LB تنتج الأجسام المضادة بمفردها.',
      ],
      correctIndex: 1,
      whyAr:
        'غرفة ماربروك تثبت التواصل الخلطي الكيميائي (IL-2) بين LT4 و LB — هذه بالضبط الجملة المفتاحية في سلم التنقيط الرسمي.',
    },
  },
  u5: {
    chapterId: 'u5',
    headlineAr: 'إنقاذ سريع (5 د) · الاتصال العصبي',
    replacesMarathonAr: 'يختصر 3 ساعات ونصف من القنوات والمشابك في 4 قواعد',
    checklistAr: [
      'كمون الراحة (−70 mV): قنوات تسرب مفتوحة باستمرار (K⁺ أكثر من Na⁺) + مضخة Na⁺/K⁺ ATPase تحافظ على التدرّج.',
      'كمون العمل: قنوات Na⁺ فولطية (زوال استقطاب سريع) ← قنوات K⁺ فولطية (عودة وفرط استقطاب).',
      'المشبك المنبّه (ACh): دخول Na⁺ عبر قنوات كيميائية ← PPSE؛ المثبّط (GABA): دخول Cl⁻ ← PPSI.',
      'الإدماج في القطعة الابتدائية (SI): تجميع فضائي وزمني — إذا بلغ المحصّل العتبة ← يتولّد كمون عمل.',
    ],
    scoringHackAr:
      'ثغرة تنقيط: في تمارين المخدرات والسموم (سارين، مورفين، كوكايين)، حدّد أولاً في جدول ذهني: هل الخلل قبل مشبكي (تحرير/تثبيط Ca²⁺) أم في الشق (تفكيك AChE) أم بعد مشبكي (مستقبلات قنوية)؟',
    deductionDrill: {
      contextAr:
        'عند حقن مادة TTX في ليف عصبي، اختفى زوال الاستقطاب كلياً بينما بقي كمون الراحة ثابتاً عند −70 mV.',
      optionsAr: [
        'نستنتج أن كمون الراحة بقي −70 mV ولم يتغير.',
        'نستنتج أن مادة TTX تثبّط نوعياً القنوات الفولطية لـ Na⁺ المسؤولة عن زوال الاستقطاب دون التأثير على قنوات التسرب أو المضخة.',
        'نستنتج أن TTX تدمر الخلية العصبية.',
      ],
      correctIndex: 1,
      whyAr:
        'الاستنتاج الممتاز يعزل بدقة نوع القناة المستهدفة (الفولطية لـ Na⁺) ويميزها عن بروتينات كمون الراحة.',
    },
  },
  'd2-photo': {
    chapterId: 'd2-photo',
    headlineAr: 'إنقاذ سريع (5 د) · التركيب الضوئي (و6)',
    replacesMarathonAr: 'يختصر ماراثون 3 ساعات في آلية الازدواجية وحلقة كالفن',
    checklistAr: [
      'المرحلة الكيموضوئية (غشاء التيلاكويد): أكسدة الماء (تحرير O₂) + إرجاع NADP⁺ ← NADPH,H⁺ + فسفرة ضوئية لـ ATP.',
      'المرحلة الكيموحيوية (الحشوة/Stroma): تثبيت CO₂ على RuDP ← APG ← إرجاع لسكريات ثلاثية وتجديد RuDP.',
      'الازدواجية الإجبارية: الكيموضوئية تزوّد الكيموحيوية بـ (ATP + NADPH,H⁺) وتسترجع (ADP + Pi + NADP⁺).',
      'دليل روبن وكامن: مصدر O₂ المنطلق هو الماء H₂O حصراً وليس CO₂.',
    ],
    scoringHackAr:
      'ثغرة تنقيط: في أي منحنى كالفن (توقف الضوء أو توقف CO₂)، تذكّر القاعدة العكسية السريعة: غياب الضوء ← يرتفع APG وينخفض RuDP؛ غياب CO₂ ← يرتفع RuDP وينخفض APG!',
    deductionDrill: {
      contextAr:
        'في تجربة معلق تيلاكويدات معزولة مضاءة، لم ينطلق O₂ إلا بعد إضافة مستقبل إلكترونات اصطناعي (كاشف هيل).',
      optionsAr: [
        'نستنتج أن الأكسجين يحتاج إلى كاشف هيل فقط.',
        'نستنتج أن الأكسدة الضوئية للماء وانطلاق O₂ تتطلب بالضرورة وجود مستقبل مؤكسد للإلكترونات (دور NADP⁺ طبيعياً).',
        'نستنتج أن التيلاكويدات لا تقوم بالتركيب الضوئي.',
      ],
      correctIndex: 1,
      whyAr:
        'الاستنتاج الدقيق يربط انطلاق O₂ بضرورة وجود مستقبل إلكترونات مؤكسد يتيح استمرار انتقال الإلكترونات في السلسلة التركيبية الضوئية.',
    },
  },
  'd2-resp': {
    chapterId: 'd2-resp',
    headlineAr: 'إنقاذ سريع (5 د) · التنفس (38 ATP) والتخمر (و7)',
    replacesMarathonAr: 'يختصر ماراثون 3 ساعات في المخطط الكامل للـ 38 ATP',
    checklistAr: [
      'التحلل السكري (هيولى): غلوكوز → 2 بيروفيك + 2 ATP + 2 NADH,H⁺ (مرحلة مشتركة مع التخمر).',
      'داخل الميتوكوندري (مادة أساسية): أكسدة البيروفيك + حلقة كريبس (×2) ← 2 ATP + 8 NADH,H⁺ + 2 FADH₂ + 6 CO₂.',
      'الغشاء الداخلي (الفسفرة التأكسدية): إعادة أكسدة المرافقات + تدرّج H⁺ + O₂ مستقبل نهائي ← 34 ATP (الإجمالي 38 ATP).',
      'التخمر الكحولي (غياب O₂): هدم جزئي ← إيثانول + 2 CO₂ + 2 ATP فقط.',
    ],
    scoringHackAr:
      'ثغرة تنقيط رسمية: التزم دائماً بحصيلة «38 ATP» في الباك الجزائري (لا تكتب 32 ATP)، واذكر دور O₂ كـ «مستقبل نهائي للإلكترونات والبروتونات لتشكيل الماء».',
    deductionDrill: {
      contextAr:
        'أُضيف مثبّط الأوليغوميسين (يسدّ الكرية المذنبة ATP سنتاز) لميتوكوندريات نشيطة، فتوقّف تركيب ATP رغم استمرار تدرّج H⁺ لحظياً.',
      optionsAr: [
        'نستنتج أن الأوليغوميسين أوقف الـ ATP.',
        'نستنتج أن تدفّق البروتونات H⁺ عبر الكرية المذنبة (ATP سنتاز) ضروري لفسفرة ADP إلى ATP خلال الفسفرة التأكسدية.',
        'نستنتج أن التحلل السكري توقف في الهيولى.',
      ],
      correctIndex: 1,
      whyAr:
        'الاستنتاج يثبت الدور المباشر للكرية المذنبة كمنفذ وحيد لتدفق H⁺ المقرون بتركيب الـ ATP.',
    },
  },
  'd2-bilan': {
    chapterId: 'd2-bilan',
    headlineAr: 'إنقاذ سريع (5 د) · حوصلة التحولات الطاقوية',
    replacesMarathonAr: 'يربط الصانعة الخضراء والميتوكوندري في معادلة واحدة',
    checklistAr: [
      'التركيب الضوئي يحوّل الطاقة الضوئية إلى طاقة كيميائية كامنة في المادة العضوية (الغلوكوز).',
      'التنفس والتخمر يحوّلان الطاقة الكيميائية الكامنة إلى طاقة قابلة للاستعمال المباشر (ATP).',
      'تُستهلك الـ ATP في النشاطات الخلوية (تركيب البروتين، النقل الفعال، الانقسام، العمل الميكانيكي).',
      'كل من الصانعة الخضراء والميتوكوندري يعتمد على تدرّج بروتونات H⁺ عبر ATP سنتاز لتركيب ATP.',
    ],
    scoringHackAr:
      'ثغرة تنقيط: في النص العلمي لحوصلة الطاقة، اربط دائماً بين «تحويل الطاقة» (ضوئية ← كامنة ← ATP) و«مقر التحويل» (تيلاكويد/حشوة ← هيولى/ميتوكوندري).',
    deductionDrill: {
      contextAr:
        'لوحظ في خلايا نباتية مضاءة أن نواتج الصانعة الخضراء (O₂ وغلوكوز) تُستهلك مباشرة من طرف الميتوكوندري لإنتاج ATP و CO₂.',
      optionsAr: [
        'نستنتج أن الخلية النباتية تحتوي على عضيتين.',
        'نستنتج وجود تكامل وظيفي وطاقوي بين التركيب الضوئي والتنفس يضمن تجديد المادة وتوفير ATP للخلية.',
        'نستنتج أن التنفس لا يحدث في النباتات.',
      ],
      correctIndex: 1,
      whyAr:
        'الحوصلة الطاقوية في الباك تبحث عن مفهوم «التكامل الوظيفي والطاقوي» بين العضيتين.',
    },
  },
  'd3-plates': {
    chapterId: 'd3-plates',
    headlineAr: 'إنقاذ سريع (5 د) · حركية الصفائح التكتونية',
    replacesMarathonAr: 'يختصر أدلة التباعد والتقارب والتيارات الحرارية في 4 نقاط',
    checklistAr: [
      'أدلة تباعد الصفائح: التناظر المغناطيسي على جانبي الظهرة + تزايد عمر وسمك الرسوبيات + قياسات GPS.',
      'مناطق التقارب (الغوص): خندق محيطي + بؤر زلزالية مائلة وفق مستوى بينيوف + بركانية انفجارية.',
      'محرّك الصفائح: الطاقة الحرارية الداخلية الناتجة عن تفكك العناصر المشعة (U، Th، K) تسبّب تيارات الحمل في البرنس.',
      'الصفيحة التكتونية = ليتوسفير صلب (قشرة + جزء علوي صلب من البرنس) يطفو فوق أستينوسفير صلب مرن.',
    ],
    scoringHackAr:
      'ثغرة تنقيط في الجيولوجيا: اذكر دائماً «العناصر المشعة (اليورانيوم، الثوريوم، البوتاسيوم)» كمصدر أساسي للطاقة الحرارية الداخلية المحرّكة لتيارات الحمل.',
    deductionDrill: {
      contextAr:
        'تنتظم البؤر الزلزالية على حافة أمريكا الجنوبية وفق مستوى مائل يمتد من السطح عند الخندق المحيطي حتى عمق 700 كم تحت القارة.',
      optionsAr: [
        'نستنتج وجود زلازل على عمق 700 كم.',
        'نستنتج حدوث ظاهرة غوص الليتوسفير المحيطي البارد والكثيف تحت الليتوسفير القاري (مستوى بينيوف).',
        'نستنتج أن القارة تتباعد عن المحيط.',
      ],
      correctIndex: 1,
      whyAr:
        'المستوى المائل للبؤر الزلزالية (مخطط واداتي-بينيوف) هو الدليل الجيوفيزيائي المباشر على غوص الصفيحة المحيطية.',
    },
  },
  'd3-earth': {
    chapterId: 'd3-earth',
    headlineAr: 'إنقاذ سريع (5 د) · بنية الكرة الأرضية والموجات P/S',
    replacesMarathonAr: 'يضبط الانقطاعات الثلاثة وحالة الأغلفة في 4 قواعد ثابتة',
    checklistAr: [
      'الموجات P تنتشر في الصلب والسائل؛ الموجات S تنتشر في الصلب فقط وتختفي في السائل.',
      'الانقطاعات الثلاثة: موهو (30 كم قارة / 10 كم محيط) · غوتنبرغ (2900 كم) · ليمان (5100 كم).',
      'منطقة LVZ (الأستينوسفير، 100–250 كم): تباطؤ P و S دون اختفاء S ← صلب لدن (مرن) وليس سائلاً!',
      'النواة الخارجية سائلة (اختفاء S عند 2900 كم) والنواة الداخلية صلبة (ارتفاع P عند 5100 كم).',
    ],
    scoringHackAr:
      'ثغرة تنقيط: احفظ الثلاثية الذهبية بالأرقام الدقيقة: موهو (قشرة/برنس) · غوتنبرغ 2900 كم (برنس/نواة خارجية سائلة) · ليمان 5100 كم (نواة خارجية/داخلية صلبة).',
    deductionDrill: {
      contextAr:
        'عند العمق 2900 كم، تسجّل محطات الزلازل اختفاءً تاماً للموجات S وانخفاضاً مفاجئاً في سرعة الموجات P.',
      optionsAr: [
        'نستنتج أن الموجات S توقفت عند 2900 كم.',
        'نستنتج وجود انقطاع (غوتنبرغ) يفصل بين البرنس الصلب والنواة الخارجية السائلة.',
        'نستنتج أن النواة الخارجية مكونة من البازلت الصلب.',
      ],
      correctIndex: 1,
      whyAr:
        'الاستنتاج الجيولوجي يحوّل سلوك الموجات إلى طبيعة فيزيائية (صلب ← سائل) ويسمّي الانقطاع الفاصل بدقة.',
    },
  },
  'd3-struct': {
    chapterId: 'd3-struct',
    headlineAr: 'إنقاذ سريع (5 د) · المغما، التحوّل والأوفيوليت',
    replacesMarathonAr: 'يفرّق نهائياً بين مغما الظهرة ومغما الغوص ومعقّد الأوفيوليت',
    checklistAr: [
      'على مستوى الظهرة: صعود البرنس ← تخفيف الضغط الأدياباتي ← انصهار جزئي للبيريدوتيت ← مغما بازلتي.',
      'على مستوى الغوص: تحوّل الغابرو (شيست أخضر ← شيست أزرق ← إكلوجيت) وتحرير H₂O ← إماهة البرنس ← مغما أنديزيتي.',
      'معقّد الأوفيوليت (في السلاسل الجبلية): دليل على انغلاق محيط قديم (بيريدوتيت ← غابرو ← بازلت وسائدي ← رسوبيات).',
      'التصادم القاري ينتج سلاسل جبلية ذات جذر قشري عميق وفوالق معكوسة وطيات.',
    ],
    scoringHackAr:
      'ثغرة تنقيط: في تمارين الغوص، اذكر المعادن الدليلية للتحوّل بالترتيب (غلوكوفان في الشيست الأزرق ← غرونا وجادييت في الإكلوجيت) فهي تثبت ارتفاع الضغط وتحرير الماء.',
    deductionDrill: {
      contextAr:
        'أظهر فحص صخور القشرة المحيطية الغائصة على عمق 70 كم اختفاء معادن مميّهة وظهور معادن الجادييت والغرونا (سحنة الإكلوجيت).',
      optionsAr: [
        'نستنتج أن الصخور تحتوي على الجادييت والغرونا.',
        'نستنتج تعرّض القشرة المحيطية لتحوّل ديناميكي (ضغط عالٍ وحرارة منخفضة) رافقه تحرير للماء مما يسبّب إماهة البرنس وانصهاره الجزئي.',
        'نستنتج أن القشرة المحيطية انصهرت كلياً بفعل تخفيف الضغط.',
      ],
      correctIndex: 1,
      whyAr:
        'ربط سحنة الإكلوجيت بتحرير الماء (تجفيف القشرة الغائصة) ← إماهة البرنس هو لبّ الاستدلال الجيولوجي في البكالوريا.',
    },
  },
};

export function loadExpressRescueChecks(): Record<string, number[]> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(EXPRESS_RESCUE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    const clean: Record<string, number[]> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (Array.isArray(v)) {
        clean[k] = v.filter((n): n is number => typeof n === 'number' && n >= 0 && n < 10);
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function saveExpressRescueChecks(map: Record<string, number[]>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(EXPRESS_RESCUE_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}
