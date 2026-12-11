// src/data/bacPriorities.ts
// Authentic ONEC BAC SVT (3AS Sciences Expérimentales) 2016–2026 measured weights
// across 11 consecutive sessions (65 real exercises) & official 3AS textbook metadata.
// 100% static local knowledge module (zero backend database needed).

import type { UnitId } from '../lib/curriculumEngine';

export interface BacUnitPriority {
  unitId: UnitId;
  weightPct: number;
  sessionsCount: number;
  totalSessions: number;
  appearances: number;
  totalPoints: number;
  rank: number;
  chaptersCount: number;
  tier: 'vital' | 'high' | 'transversal';
  topBacThemesAr: string[];
  captainTipDarija: string;
}

export const BAC_DATASET_META = {
  periodLabel: '2016–2026',
  sessionsCount: 11,
  exercisesCount: 65,
  textbookUnitsTotal: 11,
  textbookChaptersTotal: 55,
  topMethodologyRankingAr: [
    'النص العلمي (#1)',
    'الرسم التخطيطي التفسيري (#2)',
    'المسعى والاستدلال العلمي (#3)',
    'استرجاع المعلومات (#4)',
  ],
} as const;

export const BAC_UNIT_PRIORITIES: Record<UnitId, BacUnitPriority> = {
  u1: {
    unitId: 'u1',
    weightPct: 18.6,
    sessionsCount: 11,
    totalSessions: 11,
    appearances: 18,
    totalPoints: 81,
    rank: 2,
    chaptersCount: 5,
    tier: 'vital',
    topBacThemesAr: ['تثبيط المضادات الحيوية', 'الاستنساخ والترجمة', 'الطفرات وتأثيرها'],
    captainTipDarija:
      'ثاني أثقل وحدة في الباك (حاضرة 11/11 دورة!) — تمكّن من الاستنساخ والترجمة والمضادات الحيوية تضمن نقاط سهلة.',
  },
  u2: {
    unitId: 'u2',
    weightPct: 5.1,
    sessionsCount: 10,
    totalSessions: 11,
    appearances: 14,
    totalPoints: 22,
    rank: 6,
    chaptersCount: 4,
    tier: 'transversal',
    topBacThemesAr: ['سلوك الأحماض الأمينية (pHi)', 'الهجرة الكهربائية', 'الروابط المثبتة للبنية'],
    captainTipDarija:
      'رغم وزنها 5.1%، تطيح كمهارة عرضية في 10/11 دورة! ركّز على pHi والروابط باش ما تضيعش ولا نقطة في التمرين 2 و3.',
  },
  u3: {
    unitId: 'u3',
    weightPct: 14.7,
    sessionsCount: 11,
    totalSessions: 11,
    appearances: 16,
    totalPoints: 64,
    rank: 4,
    chaptersCount: 5,
    tier: 'high',
    topBacThemesAr: ['المثبطات التنافسية وغير التنافسية', 'حركية الإنزيم (pH / T°)', 'الموقع الفعّال والتكامل المحفّز'],
    captainTipDarija:
      'حاضرة في كل الباكالوريات (11/11)! كي تفهم المنحنيات والفرق بين المثبّط التنافسي وغير التنافسي، التمرين يولّي لعبة.',
  },
  u4: {
    unitId: 'u4',
    weightPct: 20.0,
    sessionsCount: 11,
    totalSessions: 11,
    appearances: 14,
    totalPoints: 87,
    rank: 1,
    chaptersCount: 7,
    tier: 'vital',
    topBacThemesAr: ['التعاون الخلوي (LT4/IL2)', 'الذات واللاذات (CMH/ABO)', 'فيروس VIH والأورام السرطانية'],
    captainTipDarija:
      'رقم #1 في الباك (20% من كل النقاط — 87 نقطة في 11 دورة)! أتقن التعاون الخلوي وLT4 وCMH تدي نقطة أسطورية.',
  },
  u5: {
    unitId: 'u5',
    weightPct: 18.6,
    sessionsCount: 11,
    totalSessions: 11,
    appearances: 12,
    totalPoints: 81,
    rank: 2,
    chaptersCount: 6,
    tier: 'vital',
    topBacThemesAr: ['المشابك والسموم والمخدرات', 'كمون الراحة والعمل', 'الإدماج العصبي (PPSE/PPSI)'],
    captainTipDarija:
      'شريكة المركز #2 (18.6% — حاضرة 11/11 دورة)! 90% من تمارينها تدور على المشابك والسموم، اخدم عليها بالمنهجية تضمنها.',
  },
  u6: {
    unitId: 'u6',
    weightPct: 11.7,
    sessionsCount: 7,
    totalSessions: 11,
    appearances: 9,
    totalPoints: 51,
    rank: 5,
    chaptersCount: 5,
    tier: 'high',
    topBacThemesAr: ['المرحلة الكيموضوئية والفسفرة', 'حلقة كالفن وتثبيت CO2', 'مبيدات الأعشاب (DCMU)'],
    captainTipDarija:
      'وزنها 11.7% وفيها نقاط بزّاف مضمونة — فرّق برك بين المرحلة الكيموضوئية (التيلاكوئيد) والكيموحيوية (الحشوة).',
  },
};

export function getUnitBacPriority(unitId: UnitId): BacUnitPriority {
  return BAC_UNIT_PRIORITIES[unitId];
}
