// src/lib/manhadjiyaHub.ts
// Pure navigation, card metadata, and initial-route resolver for the redesigned
// calm "المنهجية" Hub (1 screen = 1 tool; zero stacked bottom workspaces).

import type { ManhadjiyaStep } from './guidedFlow';

export type ManhadjiyaToolId =
  | 'hub'
  | 'decomposer'
  | 'guide'
  | 'practice'
  | 'timed_sim'
  | 'evaluate'
  | 'workshop'
  | 'exp_lab'
  | 'roadmap';

export type PracticeSubModeId = 'micro' | 'reflexes' | 'notebook' | 'lab';

export type WorkshopSubModeId = 'highlighter' | 'board' | 'draft' | 'scientific_text';

export interface ManhadjiyaHubCardDef {
  id: 'decomposer' | 'guide' | 'exp_lab' | 'evaluate';
  titleAr: string;
  subtitleAr: string;
  badgeAr: string;
  accent: 'teal' | 'amber' | 'violet' | 'emerald' | 'sky' | 'rose';
}

export const MANHADJIYA_HUB_CARDS: readonly ManhadjiyaHubCardDef[] = [
  {
    id: 'decomposer',
    titleAr: 'فكّك تعليمة',
    subtitleAr: 'خطوات التنقيط الرسمية لأي سؤال في الباك',
    badgeAr: 'فهم فوري',
    accent: 'teal',
  },
  {
    id: 'guide',
    titleAr: 'دليل 26 فعل & 5 أنماط تحليل',
    subtitleAr: 'الأفعال الأدائية · هيكلة الباك · المرجع الموحّد',
    badgeAr: 'مرجع موحّد',
    accent: 'sky',
  },
  {
    id: 'exp_lab',
    titleAr: 'مختبر التقنيات التجريبية',
    subtitleAr: 'الهجرة الكهربائية · الإشعاع · أوشتيرلوني · Patch-Clamp',
    badgeAr: 'مختبر تفاعلي',
    accent: 'emerald',
  },
  {
    id: 'evaluate',
    titleAr: 'قيّم إجابتك & ورشة المسوّدة',
    subtitleAr: 'مصحّح ONEC الذكي · تظليل · مسوّدة 4 خانات',
    badgeAr: 'تقييم وتحرير',
    accent: 'violet',
  },
] as const;

export interface SubModeTabDef<T extends string> {
  id: T;
  labelAr: string;
  shortHintAr: string;
}

export const PRACTICE_MODE_TABS: readonly SubModeTabDef<PracticeSubModeId>[] = [
  {
    id: 'micro',
    labelAr: 'تمارين سريعة',
    shortHintAr: 'ردود فعل منهجية في دقيقتين',
  },
  {
    id: 'reflexes',
    labelAr: '3 مهارات أساسية',
    shortHintAr: 'اصطد · استغل · اربط',
  },
  {
    id: 'notebook',
    labelAr: 'دفتر التمارين',
    shortHintAr: 'تمارين مصنّفة حسب الوحدة',
  },
  {
    id: 'lab',
    labelAr: 'مختبر المنهجية',
    shortHintAr: 'تقييم 4 مهارات كبرى',
  },
] as const;

export const WORKSHOP_MODE_TABS: readonly SubModeTabDef<WorkshopSubModeId>[] = [
  {
    id: 'highlighter',
    labelAr: 'تظليل النص',
    shortHintAr: 'استخرج الأفعال والمعطيات بالألوان',
  },
  {
    id: 'board',
    labelAr: 'لوحة البطاقات',
    shortHintAr: 'رتّب عناصر التحليل قبل الصياغة',
  },
  {
    id: 'draft',
    labelAr: 'المسوّدة (4 خانات)',
    shortHintAr: 'أفعال · معطيات · سندات · قيود',
  },
  {
    id: 'scientific_text',
    labelAr: 'النص العلمي (-0.5 ن)',
    shortHintAr: '4 خانات إجبارية بخصم ONEC مباشر',
  },
] as const;

export const TOOL_TITLES_AR: Record<ManhadjiyaToolId, string> = {
  hub: 'المنهجية',
  decomposer: 'فكّك تعليمة الباك',
  guide: 'دليل المنهجية الشامل',
  practice: 'تمارين وتدريبات المنهجية',
  timed_sim: 'محاكاة البكالوريا الزمنية (4سا30)',
  evaluate: 'قيّم إجابتك (المصحّح الذكي)',
  workshop: 'ورشة التحليل والمسوّدة',
  exp_lab: 'مختبر التقنيات التجريبية',
  roadmap: 'خطة 100 يوم للمنهجية',
};

export interface ResolveInitialToolInput {
  initialShowCompass?: boolean;
  initialShowRoadmap?: boolean;
  initialShowTimedSim?: boolean;
  initialShowExpLab?: boolean;
  activeStep?: ManhadjiyaStep;
}

/**
 * Resolves which screen ManhadjiyaView should open on mount.
 * Explicit deep-links (timed sim, roadmap, compass, exp_lab) jump directly to that tool.
 * Standard entry from the bottom bar / Home always lands cleanly on the 1-screen Hub.
 */
export function resolveInitialManhadjiyaTool(
  input: ResolveInitialToolInput,
): ManhadjiyaToolId {
  if (input.initialShowExpLab) return 'exp_lab';
  if (input.initialShowTimedSim) return 'timed_sim';
  if (input.initialShowRoadmap) return 'roadmap';
  if (input.initialShowCompass) return 'guide';
  return 'hub';
}

/**
 * Maps each dedicated tool screen back to a semantic ManhadjiyaStep
 * so breadcrumb summaries and navigation state stay synchronized.
 */
export function mapToolToManhadjiyaStep(tool: ManhadjiyaToolId): ManhadjiyaStep {
  switch (tool) {
    case 'decomposer':
    case 'guide':
    case 'hub':
      return 'understand';
    case 'practice':
    case 'timed_sim':
    case 'roadmap':
      return 'apply';
    case 'evaluate':
      return 'evaluate';
    case 'workshop':
    case 'exp_lab':
      return 'lab';
  }
}
