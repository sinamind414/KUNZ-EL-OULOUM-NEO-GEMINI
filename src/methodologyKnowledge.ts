import { normalizeArabic } from './utils/arabicNormalize';

export interface MethodologyQA {
  id: string;
  question: string;
  answer: string;
  keywords: string[];
  category: 'general' | 'verb' | 'bac' | 'scientific_reasoning';
  sourceBook: string;
  template?: string;
  /** Formulations alternatives qui doivent matcher cette entrée (alias d'élève). */
  triggers?: string[];
}

export const METHODOLOGY_QA: MethodologyQA[] = [
  {
    id: 'meth_1',
    question: 'ما أسرار العلامة الكاملة في علوم الطبيعة والحياة؟',
    answer:
      'العلامة الكاملة تبدأ قبل الحل بفهم عميق للدروس وحفظ المصطلحات العلمية، وأثناء الحل بالقراءة المتأنية للسياق والتعليمات والوثائق، وبعد الحل بتدوين الأخطاء وتصحيحها. لا تعتمد على الحفظ وحده، ولا تكثر المراجع دون فهم، ولا تترك الدروس تتراكم. في يوم البكالوريا خصص وقتاً للقراءة والتحليل ولا تغادر القاعة قبل استغلال الوقت المتبقي في المراجعة والتحسين.',
    keywords: ['علامة كاملة', 'فهم عميق', 'مصطلحات', 'قراءة متأنية', 'تصحيح الأخطاء', 'يوم البكالوريا'],
    category: 'general',
    sourceBook: 'ORIGINE NON TRACÉE (aucun fichier source — contenu à valider par un enseignant)',
  },
  {
    id: 'meth_2',
    question: 'ما فائدة سياق التمرين؟',
    answer:
      'سياق التمرين ليس زينة، بل يحتوي غالباً على هدف التمرين والمشكل العلمي والكلمات المفتاحية التي توجهك نحو الحل. قد يكون الهدف واضحاً مثل: بغرض معرفة أو من أجل دراسة، وقد يكون ضمنياً يحتاج إلى استخراجه من المعطيات. لذلك يجب قراءة السياق قبل الوثائق والتعليمات وربطه بما سيطلب منك لاحقاً.',
    keywords: ['سياق التمرين', 'هدف التمرين', 'مشكل علمي', 'كلمات مفتاحية', 'قراءة السياق'],
    category: 'general',
    sourceBook: 'ORIGINE NON TRACÉE (aucun fichier source — contenu à valider par un enseignant)',
  },
  {
    id: 'meth_3',
    question: 'ما الفرق بين التعليمة والمهمة؟',
    answer:
      'التعليمة هي صيغة السؤال التي يكتبها واضع الموضوع مثل: حلل، فسر، استنتج. أما المهمة فهي العمل الحقيقي المطلوب منك لإنجاز التعليمة. قد تكون المهمة بسيطة مغلقة مثل عرّف أو سمّ، وقد تكون مركبة مفتوحة تحتاج إلى خطوات غير مذكورة صراحة مثل: تحليل ثم تفسير ثم استنتاج.',
    keywords: ['تعليمة', 'مهمة', 'صيغة السؤال', 'عمل حقيقي', 'مفتوحة', 'مغلقة'],
    category: 'verb',
    sourceBook: 'ORIGINE NON TRACÉE (aucun fichier source — contenu à valider par un enseignant)',
  },
  {
    id: 'meth_4',
    question: 'ما معنى الكلمات المفتاحية وكيف أستعملها؟',
    answer:
      'الكلمات المفتاحية هي المصطلحات العلمية التي تقودك إلى المجال والآلية المطلوبة، وينتظرها المصحح داخل الإجابة. لا تكتبها كقائمة معزولة، بل ضعها في جملة علمية صحيحة تربط الوثيقة بالمكتسبات. أثناء قراءة السياق والوثائق سطّر على الكلمات المفتاحية لأنها تكشف الهدف وتمنع الخروج عن الموضوع.',
    keywords: ['كلمات مفتاحية', 'مصطلحات علمية', 'المصحح', 'جملة علمية', 'المكتسبات'],
    category: 'general',
    sourceBook: 'ORIGINE NON TRACÉE (aucun fichier source — contenu à valider par un enseignant)',
  },
  {
    id: 'meth_5',
    question: 'ما هو الاستدلال العلمي؟',
    answer:
      'الاستدلال العلمي هو استعمال معطيات الوثائق والتجارب والمكتسبات للوصول إلى نتيجة منطقية. لا يكفي أن تذكر معلومة محفوظة، بل يجب أن تبين كيف قادت الملاحظة أو النتيجة إلى التفسير أو الاستنتاج. الاستدلال الجيد يعني: معطى واضح + ربط علمي + نتيجة صحيحة.',
    keywords: ['استدلال علمي', 'معطيات', 'تجارب', 'مكتسبات', 'نتيجة منطقية', 'ربط علمي'],
    category: 'scientific_reasoning',
    sourceBook: 'ORIGINE NON TRACÉE (aucun fichier source — contenu à valider par un enseignant)',
  },
  {
    id: 'meth_6',
    question: 'ما هو المسعى العلمي؟',
    answer:
      'المسعى العلمي هو طريقة منظمة لدراسة ظاهرة أو حل مشكل علمي. خطواته العامة: ملاحظة ظاهرة، طرح مشكل علمي، اقتراح فرضية، اختبارها بتجربة أو وثائق، تحليل النتائج، تفسيرها، ثم الوصول إلى استنتاج. في البكالوريا قد لا تكتب كل الخطوات، لكنك تستعملها ذهنياً لتنظيم الإجابة.',
    keywords: ['مسعى علمي', 'ملاحظة', 'مشكل علمي', 'فرضية', 'تجربة', 'استنتاج'],
    category: 'scientific_reasoning',
    sourceBook: 'ORIGINE NON TRACÉE (aucun fichier source — contenu à valider par un enseignant)',
  },
  {
    id: 'meth_7',
    question: 'كيف أحلل وأستغل وثيقة (منحنى، جدول أو صورة)؟',
    answer:
      'التحليل هو تفكيك معطيات الوثيقة لاستخراج الملاحظات والعلاقات دون القفز مباشرة إلى السبب. ابدأ بتعريف الوثيقة: طبيعتها وعنوانها والمتغيرات والمحاور والوحدات. ثم اقرأ المعطيات كمّياً (قيم دالة، قمم، عتبات، نقاط انعطاف) ونوعياً (تزايد، تناقص، ثبات، مراحل، مقارنة بين المنحنيات). بعدها استخرج العلاقة بين المتغيرات واختم باستنتاج جزئي مرتبط بهدف التمرين، ولا تنتقل إلى التفسير إلا إذا طلبت التعليمة ذلك أو كانت مهمة مركبة.',
    keywords: ['تحليل وثيقة', 'استغلال وثيقة', 'المعطيات', 'المتغيرات', 'المحاور', 'الوحدات', 'منحنى', 'جدول', 'العلاقة', 'استنتاج جزئي'],
    category: 'bac',
    sourceBook: 'ORIGINE NON TRACÉE (aucun fichier source — contenu à valider par un enseignant)',
    template: 'تمثل الوثيقة ... تغيرات ... بدلالة ... حيث نلاحظ (قيم ومراحل) ... ومنه نستنتج ...',
    triggers: [
      'كيف أحلل وثيقة',
      'حلل الوثيقة',
      'حلل الوثائق',
      'نحلل الوثيقة',
      'كيفاش نحلل',
      'تحليل الوثيقة',
      'تحليل وثيقة',
      'منهجية حلل وثيقة',
      'أحلل الوثيقة',
      'كيف اقرا منحنى',
      'استغلال وثيقة',
      'استغلال الوثيقة',
      'تحليل جدول',
      'كيف أستغل وثيقة',
    ],
  },
  {
    id: 'meth_8',
    question: 'كيف أفسر نتيجة؟',
    answer:
      'التفسير هو ربط النتيجة بسببها العلمي. تبدأ بذكر المعطيات أو النتيجة بإيجاز، ثم تستعمل أدوات الربط مثل: يعود ذلك إلى، راجع إلى، يفسر هذا بـ، لأن، نتيجة لـ. بعدها توظف مكتسباتك العلمية لتبين الآلية التي سببت النتيجة. لا تكتف بالملاحظة، فالملاحظة وحدها تحليل وليست تفسيراً.',
    keywords: ['تفسير نتيجة', 'سبب علمي', 'أدوات الربط', 'مكتسبات', 'آلية'],
    category: 'scientific_reasoning',
    sourceBook: 'ORIGINE NON TRACÉE (aucun fichier source — contenu à valider par un enseignant)',
    template: 'نلاحظ ... ويفسر ذلك بـ ... لأن ...',
  },
  {
    id: 'meth_9',
    question: 'ما الفرق بين استخرج واستنتج؟',
    answer:
      'استخرج يعني تقديم النتائج أو المعلومات الضرورية الموجودة في الوثيقة، سواء كانت مباشرة أو تحتاج إلى قراءة دقيقة. أما استنتج فهو الوصول إلى نتيجة منطقية جديدة مرتبطة بالمشكل العلمي أو هدف التجربة. قد يسبق الاستنتاج تحليل أو تفسير، خاصة إذا كانت التعليمة مفتوحة مثل: انطلاقاً من الوثيقة استنتج آلية التأثير.',
    keywords: ['استخرج', 'استنتج', 'نتائج', 'معلومات', 'نتيجة منطقية', 'مشكل علمي'],
    category: 'verb',
    sourceBook: 'ORIGINE NON TRACÉE (aucun fichier source — contenu à valider par un enseignant)',
  },
  {
    id: 'meth_10',
    question: 'كيف أنجز مقارنة علمية صحيحة؟',
    answer:
      'المقارنة هي إبراز أوجه التشابه وأوجه الاختلاف معاً وفق معايير واضحة (المقر، الشروط، النواتج، المردود…) للوصول إلى معلومة. نظّمها في جدول من عمودين مع سطر لكل معيار أو في نقاط باستعمال أدوات المقارنة (بينما، بالمقابل، في حين)، وتجنّب سرد خصائص العنصر الأول ثم الثاني دون مواجهة مباشرة. أما مقارنة النتائج التجريبية فتكون تحليلاً مقارناً يُختم دائماً بجملة استنتاجية.',
    keywords: ['مقارنة', 'تشابه', 'اختلاف', 'معايير', 'جدول', 'مواجهة', 'عناصر المقارنة', 'تحليل مقارن', 'استنتاج'],
    category: 'verb',
    sourceBook: 'ORIGINE NON TRACÉE (aucun fichier source — contenu à valider par un enseignant)',
    template: 'أوجه التشابه: ... | أوجه الاختلاف (وفق المعايير): ... بينما ... | الاستنتاج: ...',
    triggers: ['كيف أقارن', 'كيف اقارن', 'قارن بين', 'جدول مقارنة', 'مقارنة علمية'],
  },
  {
    id: 'meth_11',
    question: 'كيف أعلل أو أبرر؟',
    answer:
      'التعليل أو التبرير يعني تقديم حجج وأدلة لإثبات صحة فكرة أو اختيار. استخرج الدليل من الوثيقة أولاً: نلاحظ أن أو يتبين أن، ثم وظف المكتسبات: نعلم أن، ثم اربطهما بأداة مثل لأن أو بما أن. في التبرير يمكنك إعلان الاختيار ثم دعمه بالحجة العلمية المناسبة.',
    keywords: ['تعليل', 'تبرير', 'حجج', 'أدلة', 'الوثيقة', 'المكتسبات'],
    category: 'scientific_reasoning',
    sourceBook: 'ORIGINE NON TRACÉE (aucun fichier source — contenu à valider par un enseignant)',
    template: 'يظهر أن ... وبما أن ... فإن ... لذلك ...',
  },
  {
    id: 'meth_12',
    question: 'كيف أقترح وأصوغ فرضية علمية سليمة؟',
    answer:
      'الفرضية إجابة مؤقتة تفسيرية ومنطقية لحل المشكل العلمي، مرتبطة بمعطيات الوثيقة وقابلة للاختبار بالتجربة. وفق منهجية البكالوريا المعتمدة، تُصاغ بصيغة إخبارية سببية دقيقة ومباشرة (مثل: «يعود سبب [الظاهرة] إلى [الآلية/العامل المقترح] مما يؤدي إلى...» أو «يُؤثّر [العامل] بتثبيط/تنشيط [الآلية]...»)، مع تجنّب الصيغ التشكيكية الفضفاضة مثل «ربما» أو «قد يكون». إذا كانت التعليمة ضمنية، حلّل الوثيقة أولاً ثم اطرح المشكل قبل اقتراح الفرضية.',
    keywords: ['فرضية', 'إجابة مؤقتة', 'مشكل علمي', 'معطيات', 'قابلة للاختبار', 'صياغة سببية', 'تحقق'],
    category: 'scientific_reasoning',
    sourceBook: 'ORIGINE NON TRACÉE (aucun fichier source — contenu à valider par un enseignant)',
    template: 'يعود سبب [الظاهرة] إلى [الآلية/العامل المقترح] مما يؤدي إلى [النتيجة] (فرضية قابلة للتحقق التجريبي).',
    triggers: [
      'قالب فرضية',
      'قالب الفرضية',
      'صياغة فرضية',
      'صياغة الفرضية',
      'أصوغ فرضية',
      'كيف أصوغ فرضية',
      'كيف أقترح فرضية',
      'كيف اكتب فرضية',
      'طريقة الفرضية',
    ],
  },
  {
    id: 'meth_13',
    question: 'كيف أكتب نصا علميا؟',
    answer:
      'النص العلمي ليس فقرة محفوظة عشوائية. يجب أن يكون منظماً: مقدمة قصيرة تطرح المشكل أو الموضوع، عرض مرتب يستعمل الكلمات المفتاحية والآليات العلمية، وخاتمة تجيب عن المطلوب. استعمل روابط منطقية مثل: أولا، ثم، وبالتالي، ومنه. لا تخرج عن هدف السؤال.',
    keywords: ['نص علمي', 'مقدمة', 'عرض مرتب', 'خاتمة', 'روابط منطقية', 'هدف السؤال'],
    category: 'bac',
    sourceBook: 'ORIGINE NON TRACÉE (aucun fichier source — contenu à valider par un enseignant)',
  },
  {
    id: 'meth_14',
    question: 'كيف أحدد المشكل العلمي؟',
    answer:
      'المشكل العلمي سؤال تثيره ملاحظة أو ظاهرة لا يمكن تفسيرها مباشرة بالمكتسبات السابقة. لتحديده، استغل الوثيقة جيداً: عرفها، استخرج الملاحظة أو التناقض، ثم صغ سؤالاً يبدأ غالباً بـ: كيف؟ ما سبب؟ ما العلاقة؟ لا تكتب المشكل دون تحليل إذا كانت التعليمة ضمنية.',
    keywords: ['مشكل علمي', 'ملاحظة', 'ظاهرة', 'تناقض', 'كيف', 'ما السبب'],
    category: 'scientific_reasoning',
    sourceBook: 'ORIGINE NON TRACÉE (aucun fichier source — contenu à valider par un enseignant)',
  },
  {
    id: 'meth_15',
    question: 'ما الأخطاء التي يجب تجنبها في علوم الطبيعة؟',
    answer:
      'أهم الأخطاء: القراءة السريعة والعشوائية، تجاهل الكلمات المفتاحية، الاعتماد على الحفظ دون فهم، إهمال الأفعال الأدائية، عدم حل التمارين بعد كل وحدة، الإكثار من المراجع دون تركيز، وترك الدروس تتراكم. الأفضل هو فهم الدرس، حل تمارين قليلة بتركيز، ثم تدوين الأخطاء وتصحيحها.',
    keywords: ['الأخطاء', 'قراءة سريعة', 'أفعال أدائية', 'حل التمارين', 'ترك الدروس', 'تصحيح الأخطاء'],
    category: 'general',
    sourceBook: 'ORIGINE NON TRACÉE (aucun fichier source — contenu à valider par un enseignant)',
  },
  // ── R4 (audit 2026-09-29) : enrichissement de la base « méthodologie » ──
  {
    id: 'meth_16',
    question: 'ما الفرق بين حلّل وفسّر واستنتج؟',
    answer:
      'حلّل يعني وصف المعطيات كما هي دون تأويل: اقرأ المنحنى أو الجدول واذكر القيم والاتجاهات والمقارنات. فسّر يعني إعطاء السبب العلمي للظاهرة بربط المعطى بالمكتسبات (لماذا حدث هذا؟). استنتج يعني استخلاص خلاصة عامة أو حكم نهائي انطلاقاً من التحليل والتفسير. الترتيب المنطقي دائماً: تحليل ثم تفسير ثم استنتاج.',
    keywords: ['حلل', 'فسر', 'استنتج', 'وصف المعطيات', 'سبب علمي', 'خلاصة', 'مكتسبات'],
    category: 'verb',
    sourceBook: 'ORIGINE NON TRACÉE (aucun fichier source — contenu à valider par un enseignant)',
    triggers: ['الفرق بين التحليل والتفسير', 'متى احلل ومتى افسر', 'حلل ولا فسر',
      // Audit externe v4 (15/10/2026) : « واش نكتب في الاستنتاج » recevait la
      // carte « تركيب البروتين » à conf 70 (le vocabulaire « الاستنتاج »
      // matchait la recherche de contenu). Les formulations « écrire la
      // conclusion » routent vers CETTE entrée : elle définit précisément ce
      // qu'attend le correcteur d'un استنتاج, sans inventer de contenu.
      'نكتب في الاستنتاج', 'كيف اكتب الاستنتاج', 'ماذا نكتب في الاستنتاج', 'صياغة الاستنتاج'],
  },
  {
    id: 'meth_17',
    question: 'كيف أجيب عن سؤال «بيّن أن» أو «أثبت أن»؟',
    answer:
      'صيغة «بيّن أن» تعطيك النتيجة مسبقاً وتطلب منك البرهنة عليها. لا تعِد كتابة النتيجة فقط، بل انطلق من معطيات الوثيقة، حلّلها، فسّرها بالمكتسبات، ثم اربط سلسلة الحجج منطقياً حتى تصل إلى النتيجة المعطاة. اجعل كل حجة مدعومة بمعطى أو مصطلح علمي دقيق، وتجنّب الاستدلال الدائري (البرهنة على النتيجة بالنتيجة نفسها).',
    keywords: ['بيّن أن', 'أثبت أن', 'برهنة', 'حجج', 'نتيجة معطاة', 'استدلال', 'ربط منطقي'],
    category: 'verb',
    sourceBook: 'ORIGINE NON TRACÉE (aucun fichier source — contenu à valider par un enseignant)',
    triggers: ['بين ان', 'اثبت ان', 'كيف ابرهن'],
  },
  {
    id: 'meth_21',
    question: 'كيف أكتب مقدمة وخاتمة لنص علمي في البكالوريا؟',
    answer:
      'المقدمة تمهّد للموضوع في جملة أو جملتين، ثم تطرح المشكل العلمي بوضوح (صيغة سؤال). العرض ينظَّم في فقرات مترابطة، كل فكرة مدعومة بمصطلح ومعطى. الخاتمة تجيب مباشرة عن المشكل المطروح في المقدمة وتقدّم خلاصة مركّزة، ويمكن فتح آفاق بجملة قصيرة. احرص على التوافق بين سؤال المقدمة وجواب الخاتمة.',
    keywords: ['مقدمة', 'خاتمة', 'مشكل علمي', 'عرض', 'فقرات', 'خلاصة', 'آفاق', 'نص علمي'],
    category: 'bac',
    sourceBook: 'ORIGINE NON TRACÉE (aucun fichier source — contenu à valider par un enseignant)',
    triggers: ['كيف اكتب مقدمة', 'مقدمة وخاتمة', 'تحرير نص علمي'],
  },
  {
    id: 'meth_22',
    question: 'كيف أدير الوقت في اختبار علوم الطبيعة والحياة؟',
    answer:
      'خصّص أول 10 دقائق لقراءة كامل الموضوع واختيار التمرين الذي تتقنه للبدء به لكسب الثقة. وزّع الوقت على التمارين حسب علاماتها لا حسب طولها. اترك 10 إلى 15 دقيقة في النهاية للمراجعة: تدقيق المصطلحات، اكتمال الإجابات، وضوح الرسومات. لا تغادر القاعة مبكراً، وأي وقت متبقٍّ استثمره في تحسين إجابة ناقصة.',
    keywords: ['إدارة الوقت', 'توزيع', 'العلامات', 'مراجعة', 'تدقيق', 'يوم الاختبار', 'الثقة'],
    category: 'bac',
    sourceBook: 'ORIGINE NON TRACÉE (aucun fichier source — contenu à valider par un enseignant)',
    triggers: ['كيف انظم وقتي', 'ادارة الوقت في الامتحان', 'توزيع الوقت'],
  },
  {
    id: 'meth_23',
    question: 'ما دور الرسم التخطيطي الوظيفي في الإجابة؟',
    answer:
      'الرسم التخطيطي الوظيفي يوضّح آلية أو علاقة بشكل مركّز، وقد يُطلب صراحة أو يكون قيمة مضافة. يجب أن يكون واضحاً وكبيراً بما يكفي، بعنوان دقيق، وببيانات مكتوبة بخط أفقي مع أسهم دالة على المراحل أو الاتجاه. لا تكتفِ بالرسم دون شرح مرافق، ولا تنقل رسماً مزخرفاً بلا وظيفة. الرسم الجيد يختصر فقرة كاملة.',
    keywords: ['رسم تخطيطي', 'وظيفي', 'بيانات', 'أسهم', 'عنوان', 'مراحل', 'قيمة مضافة'],
    category: 'bac',
    sourceBook: 'ORIGINE NON TRACÉE (aucun fichier source — contenu à valider par un enseignant)',
    triggers: ['كيف ارسم مخطط', 'الرسم التخطيطي', 'مخطط وظيفي'],
  },
];

export interface MethodologyMatch {
  qa: MethodologyQA;
  score: number;
}

export function findBestMethodologyQA(query: string): MethodologyMatch[] {
  const normRaw = normalizeArabic(query);
  if (!normRaw) return [];
  const norm = normRaw.replace(/[؟?.!،,]/g, ' ').replace(/\s+/g, ' ').trim();
  if (norm.length < 3) return [];
  const queryWords = norm.split(' ').filter(Boolean);
  const isMultiWordQuery = queryWords.length >= 2;

  return METHODOLOGY_QA.map((qa) => {
    let score = 0;
    const qn = normalizeArabic(qa.question).replace(/[؟?.!،,]/g, ' ').replace(/\s+/g, ' ').trim();
    if (norm === qn) {
      score += 60;
    } else if (qn.length >= 4 && norm.includes(qn)) {
      score += 45;
    } else if (
      isMultiWordQuery &&
      norm.length >= Math.max(8, Math.floor(qn.length * 0.55)) &&
      qn.includes(norm)
    ) {
      score += 35;
    }

    // Alias d'élève (ex: «قالب فرضية») — take best matching trigger (no double-stacking)
    // and never reward single generic words like «كيف» or «قالب» via reverse containment.
    let bestTriggerScore = 0;
    for (const trigger of qa.triggers ?? []) {
      const nt = normalizeArabic(trigger).replace(/[؟?.!،,]/g, ' ').replace(/\s+/g, ' ').trim();
      if (nt.length < 3) continue;
      if (norm === nt) {
        bestTriggerScore = Math.max(bestTriggerScore, 60);
      } else if (norm.includes(nt)) {
        bestTriggerScore = Math.max(bestTriggerScore, nt.length >= 6 ? 55 : 35);
      } else if (
        isMultiWordQuery &&
        norm.length >= Math.max(8, Math.floor(nt.length * 0.65)) &&
        nt.includes(norm)
      ) {
        bestTriggerScore = Math.max(bestTriggerScore, 30);
      }
    }
    score += bestTriggerScore;

    for (const kw of qa.keywords) {
      const nk = normalizeArabic(kw).replace(/[؟?.!،,]/g, ' ').replace(/\s+/g, ' ').trim();
      if (nk.length >= 3 && norm.includes(nk)) score += 10;
    }
    return { qa, score };
  })
    .filter((x) => x.score >= 12)
    .sort((a, b) => b.score - a.score);
}
