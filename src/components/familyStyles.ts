// src/components/familyStyles.ts
// Fixed 4-family color system paired with explicit text labels (never hue-only).

import type { FadingMode, FamilyCode } from '../lib/methodoEngine';

export interface FamilyStyle {
  labelAr: string;
  chipClass: string;
  ringClass: string;
  dotColor: string;
  dotClass: string;
}

export const FAMILY_STYLES: Record<FamilyCode, FamilyStyle> = {
  describe: {
    labelAr: 'أصف',
    chipClass:
      'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/35',
    ringClass: 'ring-amber-500/40 border-amber-500 dark:border-amber-400',
    dotColor: '#EAB308',
    dotClass: 'bg-amber-500 dark:bg-amber-400',
  },
  interpret: {
    labelAr: 'أفسّر',
    chipClass:
      'bg-teal-100 text-teal-900 border-teal-300 dark:bg-teal-500/15 dark:text-teal-300 dark:border-teal-500/35',
    ringClass: 'ring-teal-500/40 border-teal-600 dark:border-teal-400',
    dotColor: '#0D9488',
    dotClass: 'bg-teal-600 dark:bg-teal-400',
  },
  judge: {
    labelAr: 'أحكم',
    chipClass:
      'bg-violet-100 text-violet-900 border-violet-300 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/35',
    ringClass: 'ring-violet-500/40 border-violet-600 dark:border-violet-400',
    dotColor: '#7C3AED',
    dotClass: 'bg-violet-600 dark:bg-violet-400',
  },
  compose: {
    labelAr: 'تحرير نصّي',
    chipClass:
      'bg-blue-100 text-blue-900 border-blue-300 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/35',
    ringClass: 'ring-blue-500/40 border-blue-600 dark:border-blue-400',
    dotColor: '#2563EB',
    dotClass: 'bg-blue-600 dark:bg-blue-400',
  },
};

export const MODE_META: Record<
  FadingMode,
  { short: string; labelAr: string; badgeClass: string }
> = {
  gps: {
    short: 'GPS',
    labelAr: 'وضع GPS',
    badgeClass:
      'bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/35',
  },
  xray: {
    short: 'Rayons X',
    labelAr: 'أشعة X',
    badgeClass:
      'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/35',
  },
  bac_real: {
    short: 'BAC',
    labelAr: 'باك حقيقي',
    badgeClass:
      'bg-rose-100 text-rose-900 border-rose-300 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/35',
  },
};
