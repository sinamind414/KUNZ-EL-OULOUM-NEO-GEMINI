// src/lib/experimentalLabEngine.ts
// Pure, deterministic BAC SVT Algeria Experimental Techniques Lab engine.
// Powers 4 hands-on laboratory simulators (Electrophoresis & pHi, Autoradiography,
// Ouchterlony Immunodiffusion, Patch-Clamp & Oscilloscope) + Protocol Matcher Quiz.

export type ExperimentalLabSimId =
  | 'electrophoresis'
  | 'autoradiography'
  | 'ouchterlony'
  | 'patch_clamp';

/* ============================================================================
 * 1. ELECTROPHORESIS & AMPHOTERIC pHi SIMULATOR (Unit 2)
 * ========================================================================== */

export type AminoAcidSampleId = 'glu' | 'ala' | 'lys' | 'mix';

export interface AminoAcidSpec {
  id: Exclude<AminoAcidSampleId, 'mix'>;
  symbol: string;
  nameAr: string;
  pHi: number;
  natureAr: string;
  colorHex: string;
}

export const LAB_AMINO_ACIDS: readonly AminoAcidSpec[] = [
  {
    id: 'glu',
    symbol: 'Glu',
    nameAr: 'حمض الغلوتاميك (حامضي)',
    pHi: 3.2,
    natureAr: 'حمض أميني حامضي',
    colorHex: '#E11D48',
  },
  {
    id: 'ala',
    symbol: 'Ala',
    nameAr: 'الألانين (متعادل)',
    pHi: 6.0,
    natureAr: 'حمض أميني متعادل',
    colorHex: '#0D9488',
  },
  {
    id: 'lys',
    symbol: 'Lys',
    nameAr: 'الليزين (قاعدي)',
    pHi: 9.7,
    natureAr: 'حمض أميني قاعدي',
    colorHex: '#2563EB',
  },
] as const;

export interface ElectrophoresisBandState {
  id: Exclude<AminoAcidSampleId, 'mix'>;
  symbol: string;
  nameAr: string;
  pHi: number;
  colorHex: string;
  charge: 'positive' | 'neutral' | 'negative';
  chargeLabelAr: string;
  ionicFormulaAr: string;
  /** Normalized strip coordinate: -1 (full Cathode -) to 0 (Origin) to +1 (full Anode +) */
  positionNorm: number;
  directionAr: string;
  behaviorAr: string;
}

export interface ElectrophoresisResult {
  bufferPh: number;
  sampleId: AminoAcidSampleId;
  bands: ElectrophoresisBandState[];
  onecObservationAr: string;
  onecDeductionAr: string;
}

export function computeElectrophoresisState(
  rawBufferPh: number,
  sampleId: AminoAcidSampleId,
): ElectrophoresisResult {
  const bufferPh = Math.round(Math.min(13, Math.max(1, rawBufferPh)) * 10) / 10;
  const targets: readonly AminoAcidSpec[] =
    sampleId === 'mix'
      ? LAB_AMINO_ACIDS
      : LAB_AMINO_ACIDS.filter((aa) => aa.id === sampleId);

  const bands: ElectrophoresisBandState[] = targets.map((aa) => {
    const diff = bufferPh - aa.pHi;
    if (Math.abs(diff) <= 0.15) {
      return {
        id: aa.id,
        symbol: aa.symbol,
        nameAr: aa.nameAr,
        pHi: aa.pHi,
        colorHex: aa.colorHex,
        charge: 'neutral',
        chargeLabelAr: 'متعادل كهربائياً (0)',
        ionicFormulaAr: 'H₃N⁺—CH(R)—COO⁻',
        positionNorm: 0,
        directionAr: 'يبقى في منتصف الشريط (نقطة الوضع)',
        behaviorAr: 'متعادل (ثنائي القطب · pH = pHi)',
      };
    }

    if (diff < 0) {
      // pH < pHi -> medium is acidic relative to AA -> AA acts as base -> gains H+ -> positive -> Cathode (-)
      const magnitude = Math.min(0.88, Math.max(0.24, Math.abs(diff) / 7.5));
      return {
        id: aa.id,
        symbol: aa.symbol,
        nameAr: aa.nameAr,
        pHi: aa.pHi,
        colorHex: aa.colorHex,
        charge: 'positive',
        chargeLabelAr: 'شحنة موجبة (+)',
        ionicFormulaAr: 'H₃N⁺—CH(R)—COOH',
        positionNorm: -Number(magnitude.toFixed(2)),
        directionAr: 'يهاجر نحو القطب السالب (المهبط −)',
        behaviorAr: 'يسلك سلوك قاعدة (يكتسب H⁺ · pH < pHi)',
      };
    }

    // pH > pHi -> medium is basic relative to AA -> AA acts as acid -> loses H+ -> negative -> Anode (+)
    const magnitude = Math.min(0.88, Math.max(0.24, Math.abs(diff) / 7.5));
    return {
      id: aa.id,
      symbol: aa.symbol,
      nameAr: aa.nameAr,
      pHi: aa.pHi,
      colorHex: aa.colorHex,
      charge: 'negative',
      chargeLabelAr: 'شحنة سالبة (−)',
      ionicFormulaAr: 'H₂N—CH(R)—COO⁻',
      positionNorm: Number(magnitude.toFixed(2)),
      directionAr: 'يهاجر نحو القطب الموجب (المصعد +)',
      behaviorAr: 'يسلك سلوك حمض (يفقد H⁺ · pH > pHi)',
    };
  });

  if (sampleId === 'mix') {
    const cathodeList = bands.filter((b) => b.charge === 'positive').map((b) => b.symbol);
    const originList = bands.filter((b) => b.charge === 'neutral').map((b) => b.symbol);
    const anodeList = bands.filter((b) => b.charge === 'negative').map((b) => b.symbol);

    const parts: string[] = [];
    if (cathodeList.length > 0) parts.push(`هجرة (${cathodeList.join('، ')}) نحو المهبط (−)`);
    if (originList.length > 0) parts.push(`بقاء (${originList.join('، ')}) في المنتصف`);
    if (anodeList.length > 0) parts.push(`هجرة (${anodeList.join('، ')}) نحو المصعد (+)`);

    const separated =
      bands.length === 3 &&
      new Set(bands.map((b) => b.charge)).size === 3;

    return {
      bufferPh,
      sampleId,
      bands,
      onecObservationAr: `عند pH = ${bufferPh} نلاحظ: ${parts.join('، و')}.`,
      onecDeductionAr: separated
        ? `نستنتج أن pH = ${bufferPh} هو الوسط المثالي لفصل الخليط الثلاثي بوضوح لأن لكل حمض أميني شحنة مختلفة حسب مقارنة pH الوسط مع pHi الخاص به (خاصية أمفوتيرية).`
        : `نستنتج أن تغيّر اتجاه الهجرة يعكس السلوك الأمفوتيري للأحماض الأمينية؛ ولأفضل فصل للخليط يُضبط المحلول المنظم عند pH = 6.0 (مساوٍ لـ pHi الألانين).`,
    };
  }

  const single = bands[0];
  const cmpSymbol =
    single.charge === 'positive' ? '<' : single.charge === 'negative' ? '>' : '=';

  return {
    bufferPh,
    sampleId,
    bands,
    onecObservationAr: `عند pH = ${bufferPh} (${single.symbol}: pHi = ${single.pHi})، نلاحظ أن الحمض الأميني ${single.directionAr}.`,
    onecDeductionAr: `بما أن pH (${bufferPh}) ${cmpSymbol} pHi (${single.pHi}) فإن ${single.symbol} ${single.behaviorAr}، فيحمل ${single.chargeLabelAr}.`,
  };
}

/* ============================================================================
 * 2. AUTORADIOGRAPHY & ISOTOPE LABELING SIMULATOR (Unit 1)
 * ========================================================================== */

export type RadioIsotopeId = 'uridine' | 'leucine';
export type AutoradiographyConditionId =
  | 'control'
  | 'alpha_amanitine'
  | 'translation_block';

export interface AutoradiographyState {
  isotope: RadioIsotopeId;
  condition: AutoradiographyConditionId;
  minutes: number;
  /** Number of visible black silver grains (0..12) in nucleus & cytoplasm */
  nucleusGrains: number;
  cytoplasmGrains: number;
  statusLabelAr: string;
  onecObservationAr: string;
  onecDeductionAr: string;
}

export function computeAutoradiographyState(
  isotope: RadioIsotopeId,
  condition: AutoradiographyConditionId,
  rawMinutes: number,
): AutoradiographyState {
  const minutes = Math.min(60, Math.max(2, Math.round(rawMinutes)));

  if (isotope === 'uridine') {
    if (condition === 'alpha_amanitine') {
      return {
        isotope,
        condition,
        minutes,
        nucleusGrains: 1,
        cytoplasmGrains: 0,
        statusLabelAr: 'توقّف دمج اليوريدين المشع (تثبيط الاستنساخ)',
        onecObservationAr: `بوجود α-أمانيتين (أو ريفاميسين) بعد ${minutes} دقيقة، نلاحظ غياباً شبه تام للإشعاع في النواة والهيولى رغم توفر اليوريدين المشع (U*).`,
        onecDeductionAr:
          'نستنتج أن المادة تثبّط إنزيم ARN بوليميراز فتمنع مرحلة الاستنساخ (تركيب ARNm) على مستوى النواة.',
      };
    }

    if (minutes <= 10) {
      return {
        isotope,
        condition,
        minutes,
        nucleusGrains: 10,
        cytoplasmGrains: 1,
        statusLabelAr: 'تركّز الإشعاع في النواة (مقر الاستنساخ)',
        onecObservationAr: `بعد ${minutes} دقائق فقط من وضع الخلية في وسط به يوريدين مشع (U*)، نلاحظ تركّز البقع السوداء بكثافة عالية في النواة.`,
        onecDeductionAr:
          'نستنتج أن تركيب الـ ARNm (عملية الاستنساخ) يتم داخل النواة انطلاقاً من المورثة (ADN).',
      };
    }

    if (minutes <= 30) {
      return {
        isotope,
        condition,
        minutes,
        nucleusGrains: 5,
        cytoplasmGrains: 6,
        statusLabelAr: 'بداية انتقال ARNm عبر الثقوب النووية نحو الهيولى',
        onecObservationAr: `بعد ${minutes} دقيقة (في وسط به يوريدين غير مشع)، نلاحظ تناقص الإشعاع تدريجياً في النواة وظهوره في الهيولى.`,
        onecDeductionAr:
          'نستنتج أن جزيئات الـ ARNm المركّبة في النواة تهاجر عبر الثقوب النووية نحو الهيولى.',
      };
    }

    return {
      isotope,
      condition,
      minutes,
      nucleusGrains: 1,
      cytoplasmGrains: 10,
      statusLabelAr: 'تركّز ARNm في الهيولى (مقر الترجمة)',
      onecObservationAr: `بعد ${minutes} دقيقة، نلاحظ زوال معظم الإشعاع من النواة وتركّزه بشكل واضح في الهيولى حول الريبوزومات.`,
      onecDeductionAr:
        'نستنتج أن الـ ARNm يعمل كوسيط ينقل نسخة من المعلومة الوراثية من النواة إلى الهيولى مقر تركيب البروتين.',
    };
  }

  // isotope === 'leucine' (Radioactive Amino Acid -> Tracks Protein Translation in Cytoplasm/RER)
  if (condition === 'translation_block') {
    return {
      isotope,
      condition,
      minutes,
      nucleusGrains: 0,
      cytoplasmGrains: 1,
      statusLabelAr: 'توقّف دمج اللوسين المشع (تثبيط الترجمة)',
      onecObservationAr: `بوجود مثبّط الترجمة (مثل السيكلوهكسيميد / البوروميسين) بعد ${minutes} دقيقة، نلاحظ غياب الإشعاع في الشبكة الهيولية الفعالة رغم وجود ARNm.`,
      onecDeductionAr:
        'نستنتج أن المثبّط لا يوقف الاستنساخ بل يمنع مرحلة الترجمة (دمج الأحماض الأمينية على مستوى الريبوزوم).',
    };
  }

  if (condition === 'alpha_amanitine') {
    const residual = minutes <= 15 ? 4 : 1;
    return {
      isotope,
      condition,
      minutes,
      nucleusGrains: 0,
      cytoplasmGrains: residual,
      statusLabelAr: 'انخفاض حاد في تركيب البروتين لنقص ARNm',
      onecObservationAr: `بوجود α-أمانيتين بعد ${minutes} دقيقة، ينخفض دمج اللوسين المشع (Leu*) في الهيولى بشدة (${residual <= 1 ? 'شبه منعدم' : 'محدود جداً'}).`,
      onecDeductionAr:
        'نستنتج أن توقّف الاستنساخ (غياب ARNm الجديد) يؤدي تبعياً إلى توقف تركيب البروتين في الهيولى.',
    };
  }

  const grains = minutes <= 10 ? 5 : minutes <= 30 ? 8 : 11;
  return {
    isotope,
    condition,
    minutes,
    nucleusGrains: 0,
    cytoplasmGrains: grains,
    statusLabelAr: 'دمج كثيف للّوسين المشع في الشبكة الهيولية الفعالة (RER)',
    onecObservationAr: `في الوسط الشاهد مع لوسين مشع (Leu*) بعد ${minutes} دقيقة، نلاحظ ظهور وزيادة البقع السوداء حصراً في الهيولى (الشبكة الهيولية الفعالة والريبوزومات) وغيابها في النواة.`,
    onecDeductionAr:
      'نستنتج أن تركيب البروتين (مرحلة الترجمة) يتم في الهيولى على مستوى الشبكة الهيولية المحبّبة (الريبوزومات).',
  };
}

/* ============================================================================
 * 3. OUCHTERLONY IMMUNODIFFUSION SIMULATOR (Unit 4 - Immunity)
 * ========================================================================== */

export type OuchterlonySerumId = 'anti_sab' | 'anti_vih' | 'naive_control';

export interface OuchterlonyWellState {
  wellNumber: 1 | 2 | 3 | 4;
  antigenCode: string;
  antigenNameAr: string;
  hasPrecipitationArc: boolean;
}

export interface OuchterlonyState {
  serumId: OuchterlonySerumId;
  serumLabelAr: string;
  wells: OuchterlonyWellState[];
  arcCount: number;
  onecObservationAr: string;
  onecDeductionAr: string;
}

export function computeOuchterlonyState(
  serumId: OuchterlonySerumId,
): OuchterlonyState {
  const baseAntigens: Array<{
    wellNumber: 1 | 2 | 3 | 4;
    antigenCode: string;
    antigenNameAr: string;
  }> = [
    { wellNumber: 1, antigenCode: 'SAB', antigenNameAr: 'ألبومين بقري (SAB)' },
    { wellNumber: 2, antigenCode: 'gp120', antigenNameAr: 'بروتين فيروسي (VIH)' },
    { wellNumber: 3, antigenCode: 'Ova', antigenNameAr: 'ألبومين البيض (Ova)' },
    { wellNumber: 4, antigenCode: 'Eau', antigenNameAr: 'ماء مقطّر (شاهد)' },
  ];

  const matchMap: Record<OuchterlonySerumId, { labelAr: string; matchedCode: string | null }> = {
    anti_sab: { labelAr: 'مصل حيوان محصّن ضد SAB', matchedCode: 'SAB' },
    anti_vih: { labelAr: 'مصل شخص إيجابي المصل (Anti-VIH)', matchedCode: 'gp120' },
    naive_control: { labelAr: 'مصل حيوان غير محصّن (شاهد)', matchedCode: null },
  };

  const config = matchMap[serumId];
  const wells: OuchterlonyWellState[] = baseAntigens.map((ag) => ({
    ...ag,
    hasPrecipitationArc: config.matchedCode === ag.antigenCode,
  }));

  const matched = wells.find((w) => w.hasPrecipitationArc);
  const arcCount = matched ? 1 : 0;

  if (!matched) {
    return {
      serumId,
      serumLabelAr: config.labelAr,
      wells,
      arcCount: 0,
      onecObservationAr:
        'نلاحظ غياب أي قوس ترسيب أبيض بين الحفرة المركزية (مصل شاهد غير محصّن) وجميع الحفر المحيطية (1 إلى 4).',
      onecDeductionAr:
        'نستنتج غياب الأضداد النوعية في هذا المصل (شخص سليم/غير محصّن)، فلم تتشكل معقدات مناعية.',
    };
  }

  return {
    serumId,
    serumLabelAr: config.labelAr,
    wells,
    arcCount,
    onecObservationAr: `نلاحظ تشكّل قوس ترسيب أبيض واحد حصراً بين الحفرة المركزية والحفرة رقم ${matched.wellNumber} (${matched.antigenNameAr}) وغيابه مع باقي الحفر.`,
    onecDeductionAr: `نستنتج وجود أضداد نوعية في المصل ارتبطت بتكامل بنيوي نوعي مع محددات المستضد (${matched.antigenCode}) مشكّلة معقدات مناعية غير منحلة (دليل على نوعية الاستجابة الخلطية).`,
  };
}

/* ============================================================================
 * 4. PATCH-CLAMP & OSCILLOSCOPE SIMULATOR (Unit 5 - Nervous System)
 * ========================================================================== */

export type NeuroAgentId = 'ach_control' | 'gaba_inhibitor' | 'na_blocker' | 'sarin_toxin';

export interface NeuroSignalState {
  agentId: NeuroAgentId;
  agentLabelAr: string;
  signalKindAr: string;
  peakMv: number;
  restingMv: number;
  channelSummaryAr: string;
  /** Normalized SVG polyline points along x: 0..240, y: 10..90 (resting ~64) */
  waveformPoints: string;
  tone: 'emerald' | 'sky' | 'rose' | 'amber';
  onecObservationAr: string;
  onecDeductionAr: string;
}

export function computeNeuroSignalState(agentId: NeuroAgentId): NeuroSignalState {
  switch (agentId) {
    case 'ach_control':
      return {
        agentId,
        agentLabelAr: 'حقن أستيل كولين (ACh · شاهد)',
        signalKindAr: 'كمون بعد مشبكي تنبيهي (PPSE) ← كمون عمل (+30 mV)',
        peakMv: 30,
        restingMv: -70,
        channelSummaryAr: 'انفتاح قنوات Na⁺ الكيميائية ثم الفولطية (تيار داخلي Na⁺)',
        waveformPoints:
          '0,64 45,64 62,56 76,50 92,14 106,72 122,64 155,64 240,64',
        tone: 'emerald',
        onecObservationAr:
          'عند حقن ACh نسجل زوال استقطاب يتجاوز العتبة (−55 mV) يولّد كمون عمل أحادي الطور يبلغ +30 mV ثم عودة سريعة للاستقطاب (−70 mV).',
        onecDeductionAr:
          'نستنتج أن ACh مبلّغ كيميائي تنبيهي يرتبط بمستقبلاته القنوية فيسمح بدخول Na⁺ مولّداً PPSE ثم كمون عمل.',
      };

    case 'gaba_inhibitor':
      return {
        agentId,
        agentLabelAr: 'حقن GABA (مشبك مثبّط)',
        signalKindAr: 'فرط استقطاب (PPSI · −78 mV)',
        peakMv: -78,
        restingMv: -70,
        channelSummaryAr: 'انفتاح القنوات الكيميائية لـ Cl⁻ (دخول شوارد Cl⁻ السالبة)',
        waveformPoints:
          '0,64 55,64 78,78 108,80 135,68 165,64 240,64',
        tone: 'sky',
        onecObservationAr:
          'بعد حقن GABA نسجل انحرافاً نحو الأسفل من −70 mV إلى −78 mV (فرط استقطاب مؤقت) وعدم توليد أي كمون عمل.',
        onecDeductionAr:
          'نستنتج أن GABA مبلّغ كيميائي مثبّط يفتح القنوات الكيميائية لشوارد Cl⁻، فدخولها يسبب فرط استقطاب (PPSI) يمنع بلوغ عتبة التنبيه.',
      };

    case 'na_blocker':
      return {
        agentId,
        agentLabelAr: 'سم يغلق قنوات Na⁺ (TTX / Patch-Clamp)',
        signalKindAr: 'غياب كمون العمل (بقاء الكمون عند −70 mV)',
        peakMv: -68,
        restingMv: -70,
        channelSummaryAr: 'انسداد القنوات الفولطية لـ Na⁺ (اختفاء التيار الداخلي)',
        waveformPoints:
          '0,64 60,64 75,62 90,64 150,64 240,64',
        tone: 'rose',
        onecObservationAr:
          'رغم التنبيه الفعّال بوجود السم، يظهر في Patch-Clamp اختفاء التيار الداخلي لـ Na⁺ ويبقى التسجيل مسطّحاً عند كمون الراحة (−70 mV).',
        onecDeductionAr:
          'نستنتج أن السم يثبّط القنوات الفولطية لشوارد Na⁺ فيمنع دخولها وزوال الاستقطاب، مما يوقف انتشار السيالة العصبية (شلل).',
      };

    case 'sarin_toxin':
      return {
        agentId,
        agentLabelAr: 'مبيد/غاز السارين (مثبّط AChE)',
        signalKindAr: 'تواتر مستمر لكمونات العمل (تشنّج عضلي)',
        peakMv: 30,
        restingMv: -70,
        channelSummaryAr: 'تثبيط إنزيم AChE ← تراكم ACh وبقاء قنوات Na⁺ مفتوحة',
        waveformPoints:
          '0,64 32,64 46,16 58,68 74,64 88,16 100,68 116,64 130,16 142,68 158,64 172,16 184,68 200,64 214,16 226,68 240,64',
        tone: 'amber',
        onecObservationAr:
          'بوجود السارين نسجل سلسلة متواصلة وعالية التواتر من كمونات العمل (+30 mV) دون توقف رغم زوال التنبيه الأصلي.',
        onecDeductionAr:
          'نستنتج أن المادة تثبّط إنزيم أستيل كولين إستيراز (AChE) فتمنع تفكيك ACh في الشق المشبكي، مما يُبقي القنوات الكيميائية لـ Na⁺ مفتوحة باستمرار.',
      };
  }
}

/* ============================================================================
 * 5. PROTOCOL MATCHER MINI-CHALLENGE ("اصطد التقنية المخبرية المناسبة")
 * ========================================================================== */

export interface TechniqueChallengeItem {
  id: string;
  unitBadgeAr: string;
  scenarioAr: string;
  options: Array<{
    id: string;
    labelAr: string;
  }>;
  correctOptionId: string;
  onecPhraseAr: string;
  explanationAr: string;
}

export const TECHNIQUE_MATCH_CHALLENGES: readonly TechniqueChallengeItem[] = [
  {
    id: 'tm-1',
    unitBadgeAr: 'الوحدة 1 · تركيب البروتين',
    scenarioAr:
      'نريد إثبات أن الـ ARNm يُركّب في النواة ثم يهاجر إلى الهيولى عبر الثقوب النووية.',
    options: [
      { id: 'autoradio_u', labelAr: 'التصوير الإشعاعي الذاتي باليوريدين المشع (U*)' },
      { id: 'electrophoresis', labelAr: 'الهجرة الكهربائية عند pH = 6' },
      { id: 'ouchterlony', labelAr: 'اختبار الانتشار المناعي (أوشتيرلوني)' },
    ],
    correctOptionId: 'autoradio_u',
    onecPhraseAr:
      'انتقال إشعاع اليوريدين المشع (U*) من النواة إلى الهيولى يثبت أن الـ ARNm يُركّب نووياً ثم يهاجر للهيولى.',
    explanationAr:
      'اليوريدين قاعدة مميزة للـ ARN فقط (غير موجودة في ADN)، لذا وسمه إشعاعياً يتتبع مسار الـ ARNm بدقة.',
  },
  {
    id: 'tm-2',
    unitBadgeAr: 'الوحدة 2 · بنية البروتين',
    scenarioAr:
      'لدينا خليط من 3 أحماض أمينية (Glu, Ala, Lys) ونريد فصلها وتحديد طبيعتها (حامضية/قاعدية/متعادلة).',
    options: [
      { id: 'patch_clamp', labelAr: 'تقنية حصر قطعة الغشاء (Patch-Clamp)' },
      { id: 'electrophoresis', labelAr: 'الهجرة الكهربائية في محلول منظم pH = 6' },
      { id: 'elisa', labelAr: 'اختبار ELISA الإنزيمي اللوني' },
    ],
    correctOptionId: 'electrophoresis',
    onecPhraseAr:
      'هجرة الحمض الأميني نحو المهبط (−) تعني شحنته موجبة (pH < pHi)، ونحو المصعد (+) تعني سالبة (pH > pHi).',
    explanationAr:
      'الهجرة الكهربائية تستغل الخاصية الأمفوتيرية لفصل الأحماض الأمينية حسب الفرق بين pH الوسط وpHi.',
  },
  {
    id: 'tm-3',
    unitBadgeAr: 'الوحدة 4 · المناعة',
    scenarioAr:
      'نريد التحقق من وجود أضداد نوعية ضد الألبومين البقري (SAB) في مصل حيوان محصّن ومقارنتها بمستضدات أخرى.',
    options: [
      { id: 'ouchterlony', labelAr: 'الانتشار المناعي في الهلام (أوشتيرلوني)' },
      { id: 'chromatography', labelAr: 'التسجيل اللوني (الكروماتوغرافيا)' },
      { id: 'exao', labelAr: 'التجريب المدعّم بالحاسوب (ExAO)' },
    ],
    correctOptionId: 'ouchterlony',
    onecPhraseAr:
      'تشكّل قوس ترسيب أبيض بين حفرة المصل وحفرة SAB فقط يثبت تشكّل معقدات مناعية نوعية.',
    explanationAr:
      'قوس الترسيب في علبة بتري (أوشتيرلوني) هو الدليل المباشر في وثائق الباك على التكامل البنيوي النوعي بين الضد والمستضد.',
  },
  {
    id: 'tm-4',
    unitBadgeAr: 'الوحدة 5 · الاتصال العصبي',
    scenarioAr:
      'نريد إثبات أن سُمّاً عصبياً يغلق القنوات الفولطية لشوارد Na⁺ على مستوى غشاء الليف العصبي بدقة قناة واحدة.',
    options: [
      { id: 'biuret', labelAr: 'تفاعل بيوري اللوني (CuSO₄ + NaOH)' },
      { id: 'patch_clamp', labelAr: 'تقنية حصر قطعة الغشاء (Patch-Clamp)' },
      { id: 'centrifugation', labelAr: 'الطرد المركزي الفائق (Svedberg)' },
    ],
    correctOptionId: 'patch_clamp',
    onecPhraseAr:
      'اختفاء التيار الداخلي لشوارد Na⁺ في تقنية Patch-Clamp بوجود السم يثبت إغلاقه للقنوات الفولطية لـ Na⁺.',
    explanationAr:
      'تقنية Patch-Clamp تعزل قطعة مجهرية من الغشاء لقياس التيار الأيوني لقناة شاردية واحدة بالبيكو أمبير.',
  },
];

export interface TechniqueMatchEvaluation {
  isCorrect: boolean;
  correctOptionId: string;
  onecPhraseAr: string;
  explanationAr: string;
}

export function evaluateTechniqueMatch(
  challengeId: string,
  pickedOptionId: string,
): TechniqueMatchEvaluation | null {
  const challenge = TECHNIQUE_MATCH_CHALLENGES.find((c) => c.id === challengeId);
  if (!challenge) return null;
  return {
    isCorrect: challenge.correctOptionId === pickedOptionId,
    correctOptionId: challenge.correctOptionId,
    onecPhraseAr: challenge.onecPhraseAr,
    explanationAr: challenge.explanationAr,
  };
}
