// src/lib/methodologyLibraryConfig.ts
// Single source of truth for the consolidated 3-tab Methodology Reference Library
// and mandatory Zero-Impasse pedagogical alerts (zero BAC predictions/forecasts).

export type MethodologyLibraryTabId =
  | 'bac_structure'
  | 'action_verbs'
  | 'practice_techniques';

export interface MethodologyLibraryTabSpec {
  id: MethodologyLibraryTabId;
  order: 1 | 2 | 3;
  titleAr: string;
  subtitleAr: string;
  mergedCardsAr: readonly string[];
}

export const METHODOLOGY_LIBRARY_TABS: readonly MethodologyLibraryTabSpec[] = [
  {
    id: 'bac_structure',
    order: 1,
    titleAr: 'هيكلة البكالوريا',
    subtitleAr: 'بنية التمارين الثلاثة (5/7/8 ن) · استراتيجية 4سا30 · تحليل الثغرات',
    mergedCardsAr: [
      'دليل التمارين الرسمية الثلاثة (5/7/8 نقاط)',
      'استراتيجية الامتحان وتوزيع 4سا30',
      'تحليل الثغرات المنهجية',
    ],
  },
  {
    id: 'action_verbs',
    order: 2,
    titleAr: 'قاموس أفعال الأداء',
    subtitleAr: 'الأفعال الأدائية الـ 26 · بطاقات البوصلة السريعة · بروتوكولات استغلال الوثائق',
    mergedCardsAr: [
      'القاموس الموحّد للأفعال الأدائية (26 فعلاً)',
      'بطاقات البوصلة السريعة للتعليمات',
      'خزينة الإتقان وبروتوكولات الوثائق',
    ],
  },
  {
    id: 'practice_techniques',
    order: 3,
    titleAr: 'تقنيات الممارسة',
    subtitleAr: 'التقنيات التجريبية الـ 9 · نماذج تطبيقية محلولة · قواعد إنجاز المخططات والرسومات',
    mergedCardsAr: [
      'بطاقات التقنيات التجريبية المخبرية الـ 9',
      'نماذج التمارين التطبيقية والتدرّج الوزاري',
      'قواعد إنجاز المخططات والرسومات التفسيرية',
    ],
  },
] as const;

export interface ZeroImpasseDomainCoverage {
  domainCodeAr: string;
  titleAr: string;
  scopeNoteAr: string;
}

export interface ZeroImpassePedagogicalAlert {
  titleAr: string;
  bodyAr: string;
  ruleAr: string;
  domains: readonly ZeroImpasseDomainCoverage[];
}

export const ZERO_IMPASSE_PEDAGOGICAL_ALERT: ZeroImpassePedagogicalAlert = {
  titleAr: 'تنبيه تربوي إلزامي: إتقان جميع الوحدات دون استثناء',
  bodyAr:
    'تُبنى مواضيع بكالوريا علوم الطبيعة والحياة على تكامل البرنامج السنوي الكامل، وقد يرد أي مفهوم في التمرين الأول (5 ن) أو الثاني (7 ن) أو الثالث (8 ن). لا تعتمد على الإشاعات أو الإقصاء الجزئي؛ ضمان العلامة الممتازة يمرّ حتماً عبر إتقان كل الوحدات والمنهجية معاً.',
  ruleAr: 'قاعدة النجاح الرسمية: شمولية التحضير عبر المجالات الثلاثة + صرامة المنهجية = 18+/20.',
  domains: [
    {
      domainCodeAr: 'المجال 1',
      titleAr: 'التخصّص الوظيفي للبروتينات',
      scopeNoteAr: 'الوحدات 1 إلى 5 كاملة (تركيب، بنية، أنزيمات، مناعة، اتصال عصبي)',
    },
    {
      domainCodeAr: 'المجال 2',
      titleAr: 'التحوّلات الطاقوية',
      scopeNoteAr: 'التركيب الضوئي والتنفّس والتخمّر دون إهمال أي آلية كيموحيوية',
    },
    {
      domainCodeAr: 'المجال 3',
      titleAr: 'التكتونية العامة',
      scopeNoteAr: 'البنية الداخلية للكرة الأرضية والحركات التكتونية وفق التدرّج السنوي الرسمي',
    },
  ],
} as const;
