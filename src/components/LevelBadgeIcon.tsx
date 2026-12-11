// src/components/LevelBadgeIcon.tsx
// Lightweight, crisp evolving metallic SVG crests for the 5 BAC student levels.

import { useId } from 'react';
import type { StudentLevelNumber } from '../lib/studentLevel';

export type LevelBadgeSize = 'sm' | 'md' | 'lg';

export interface LevelBadgeIconProps {
  level: StudentLevelNumber;
  size?: LevelBadgeSize;
  className?: string;
}

const SIZE_PX: Record<LevelBadgeSize, number> = {
  sm: 24,
  md: 32,
  lg: 40,
};

const LEVEL_ARIA_AR: Record<StudentLevelNumber, string> = {
  1: 'شارة المستوى 1 — مبتدئ',
  2: 'شارة المستوى 2 — مقبول',
  3: 'شارة المستوى 3 — جيّد',
  4: 'شارة المستوى 4 — جيّد جداً',
  5: 'شارة المستوى 5 — ممتاز',
};

export function LevelBadgeIcon({
  level,
  size = 'sm',
  className = '',
}: LevelBadgeIconProps) {
  const uid = useId().replace(/:/g, '');
  const px = SIZE_PX[size];

  const renderCrest = () => {
    switch (level) {
      case 1:
        return (
          <>
            <defs>
              <linearGradient id={`${uid}-s1-outer`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#CBD5E1" />
                <stop offset="45%" stopColor="#64748B" />
                <stop offset="100%" stopColor="#334155" />
              </linearGradient>
              <linearGradient id={`${uid}-s1-inner`} x1="0.2" y1="0" x2="0.8" y2="1">
                <stop offset="0%" stopColor="#94A3B8" />
                <stop offset="55%" stopColor="#475569" />
                <stop offset="100%" stopColor="#334155" />
              </linearGradient>
              <linearGradient id={`${uid}-s1-metal`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#F8FAFC" />
                <stop offset="100%" stopColor="#CBD5E1" />
              </linearGradient>
            </defs>
            {/* Circular riveted slate medallion */}
            <circle
              cx="24"
              cy="24"
              r="21"
              fill={`url(#${uid}-s1-outer)`}
              stroke="#1E293B"
              strokeWidth="1.5"
            />
            <circle
              cx="24"
              cy="24"
              r="15.2"
              fill={`url(#${uid}-s1-inner)`}
              stroke="#94A3B8"
              strokeWidth="1.2"
            />
            {/* Rim rivets */}
            <circle cx="9" cy="24" r="1.25" fill="#E2E8F0" />
            <circle cx="39" cy="24" r="1.25" fill="#E2E8F0" />
            <circle cx="13.5" cy="13.5" r="1.2" fill="#E2E8F0" />
            <circle cx="34.5" cy="13.5" r="1.2" fill="#E2E8F0" />
            <circle cx="13.5" cy="34.5" r="1.2" fill="#CBD5E1" />
            <circle cx="34.5" cy="34.5" r="1.2" fill="#CBD5E1" />
            <circle cx="24" cy="39" r="1.25" fill="#CBD5E1" />
            {/* 1 top chevron */}
            <path
              d="M19.5 11.4L24 7.4L28.5 11.4V13.8L24 9.9L19.5 13.8Z"
              fill={`url(#${uid}-s1-metal)`}
              stroke="#334155"
              strokeWidth="0.8"
              strokeLinejoin="round"
            />
            {/* Centered digit 1 */}
            <text
              x="24"
              y="32.5"
              textAnchor="middle"
              fill={`url(#${uid}-s1-metal)`}
              stroke="#1E293B"
              strokeWidth="1.2"
              paintOrder="stroke fill"
              fontSize="21"
              fontWeight="900"
              fontFamily="'Work Sans', system-ui, sans-serif"
            >
              1
            </text>
          </>
        );

      case 2:
        return (
          <>
            <defs>
              <linearGradient id={`${uid}-s2-rim`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FDBA74" />
                <stop offset="45%" stopColor="#B45309" />
                <stop offset="100%" stopColor="#7C2D12" />
              </linearGradient>
              <linearGradient id={`${uid}-s2-core`} x1="0.1" y1="0" x2="0.9" y2="1">
                <stop offset="0%" stopColor="#D97706" />
                <stop offset="55%" stopColor="#92400E" />
                <stop offset="100%" stopColor="#6B2B0C" />
              </linearGradient>
              <linearGradient id={`${uid}-s2-digit`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FEF3C7" />
                <stop offset="100%" stopColor="#F59E0B" />
              </linearGradient>
            </defs>
            {/* Bronze beveled shield */}
            <path
              d="M24 3.5L39.5 9.5V23.2C39.5 33.4 32.8 40.5 24 44.5C15.2 40.5 8.5 33.4 8.5 23.2V9.5L24 3.5Z"
              fill={`url(#${uid}-s2-rim)`}
              stroke="#5C2208"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path
              d="M24 7.6L35.8 12.2V23C35.8 31.1 30.6 36.8 24 40.2C17.4 36.8 12.2 31.1 12.2 23V12.2L24 7.6Z"
              fill={`url(#${uid}-s2-core)`}
              stroke="#FDBA74"
              strokeOpacity="0.6"
              strokeWidth="1"
              strokeLinejoin="round"
            />
            {/* 2 stacked chevrons */}
            <path
              d="M19.2 10.6L24 6.6L28.8 10.6V12.5L24 8.7L19.2 12.5Z"
              fill="#FDE68A"
              stroke="#7C2D12"
              strokeWidth="0.7"
              strokeLinejoin="round"
            />
            <path
              d="M19.2 14.3L24 10.5L28.8 14.3V16.2L24 12.5L19.2 16.2Z"
              fill="#FDBA74"
              stroke="#7C2D12"
              strokeWidth="0.7"
              strokeLinejoin="round"
            />
            {/* Centered digit 2 */}
            <text
              x="24"
              y="34.2"
              textAnchor="middle"
              fill={`url(#${uid}-s2-digit)`}
              stroke="#5C2208"
              strokeWidth="1.4"
              paintOrder="stroke fill"
              fontSize="20.5"
              fontWeight="900"
              fontFamily="'Work Sans', system-ui, sans-serif"
            >
              2
            </text>
          </>
        );

      case 3:
        return (
          <>
            <defs>
              <linearGradient id={`${uid}-s3-silver`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#F8FAFC" />
                <stop offset="50%" stopColor="#CBD5E1" />
                <stop offset="100%" stopColor="#64748B" />
              </linearGradient>
              <linearGradient id={`${uid}-s3-em`} x1="0.1" y1="0" x2="0.9" y2="1">
                <stop offset="0%" stopColor="#34D399" />
                <stop offset="50%" stopColor="#0E9F6E" />
                <stop offset="100%" stopColor="#065F46" />
              </linearGradient>
              <linearGradient id={`${uid}-s3-digit`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="100%" stopColor="#D1FAE5" />
              </linearGradient>
            </defs>
            {/* Outer reinforced side plates */}
            <path
              d="M7 13.5L11.5 11.5V30.5L7.8 27.5L7 13.5Z"
              fill={`url(#${uid}-s3-em)`}
              stroke="#064E3B"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <path
              d="M41 13.5L36.5 11.5V30.5L40.2 27.5L41 13.5Z"
              fill={`url(#${uid}-s3-em)`}
              stroke="#064E3B"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            {/* Silver-trimmed emerald shield */}
            <path
              d="M24 7.5L38.2 12.2V24.2C38.2 33.8 32 40.5 24 44.5C16 40.5 9.8 33.8 9.8 24.2V12.2L24 7.5Z"
              fill={`url(#${uid}-s3-silver)`}
              stroke="#064E3B"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <path
              d="M24 11.4L34.6 15V24C34.6 31.6 29.8 37.1 24 40.3C18.2 37.1 13.4 31.6 13.4 24V15L24 11.4Z"
              fill={`url(#${uid}-s3-em)`}
              stroke="#A7F3D0"
              strokeOpacity="0.6"
              strokeWidth="1"
              strokeLinejoin="round"
            />
            {/* Top 5-pointed star */}
            <path
              d="M24 2.5L26 7.4L31.3 7.8L27.2 11.1L28.5 16.2L24 13.4L19.5 16.2L20.8 11.1L16.7 7.8L22 7.4Z"
              fill={`url(#${uid}-s3-silver)`}
              stroke="#064E3B"
              strokeWidth="1.1"
              strokeLinejoin="round"
            />
            {/* Centered digit 3 */}
            <text
              x="24"
              y="34.2"
              textAnchor="middle"
              fill={`url(#${uid}-s3-digit)`}
              stroke="#064E3B"
              strokeWidth="1.4"
              paintOrder="stroke fill"
              fontSize="20.5"
              fontWeight="900"
              fontFamily="'Work Sans', system-ui, sans-serif"
            >
              3
            </text>
          </>
        );

      case 4:
        return (
          <>
            <defs>
              <linearGradient id={`${uid}-s4-wing`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#F8FAFC" />
                <stop offset="55%" stopColor="#E2E8F0" />
                <stop offset="100%" stopColor="#D4AF37" />
              </linearGradient>
              <linearGradient id={`${uid}-s4-blue`} x1="0.1" y1="0" x2="0.9" y2="1">
                <stop offset="0%" stopColor="#60A5FA" />
                <stop offset="50%" stopColor="#2563EB" />
                <stop offset="100%" stopColor="#1E3A8A" />
              </linearGradient>
              <linearGradient id={`${uid}-s4-star`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FEF9C3" />
                <stop offset="100%" stopColor="#F59E0B" />
              </linearGradient>
            </defs>
            {/* Sculpted metallic wings */}
            <path
              d="M11 17.5L3 11.5C3.4 16.2 5.4 19.6 9.5 21.5L4.8 20.8C5.8 24.4 8 26.8 11.8 28.4L11 17.5Z"
              fill={`url(#${uid}-s4-wing)`}
              stroke="#1E3A8A"
              strokeWidth="1.1"
              strokeLinejoin="round"
            />
            <path
              d="M37 17.5L45 11.5C44.6 16.2 42.6 19.6 38.5 21.5L43.2 20.8C42.2 24.4 40 26.8 36.2 28.4L37 17.5Z"
              fill={`url(#${uid}-s4-wing)`}
              stroke="#1E3A8A"
              strokeWidth="1.1"
              strokeLinejoin="round"
            />
            {/* Sapphire silver-gold shield */}
            <path
              d="M24 8.5L37.4 13V24.6C37.4 33.8 31.6 40.4 24 44.5C16.4 40.4 10.6 33.8 10.6 24.6V13L24 8.5Z"
              fill={`url(#${uid}-s4-wing)`}
              stroke="#1E3A8A"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <path
              d="M24 12.2L34 15.6V24.5C34 31.8 29.5 37.2 24 40.5C18.5 37.2 14 31.8 14 24.5V15.6L24 12.2Z"
              fill={`url(#${uid}-s4-blue)`}
              stroke="#93C5FD"
              strokeOpacity="0.7"
              strokeWidth="1"
              strokeLinejoin="round"
            />
            {/* 2 top stars */}
            <path
              d="M18.4 4.2L19.9 7.8L23.8 8.1L20.8 10.6L21.7 14.3L18.4 12.3L15.1 14.3L16 10.6L13 8.1L16.9 7.8Z"
              fill={`url(#${uid}-s4-star)`}
              stroke="#1E3A8A"
              strokeWidth="1"
              strokeLinejoin="round"
            />
            <path
              d="M29.6 4.2L31.1 7.8L35 8.1L32 10.6L32.9 14.3L29.6 12.3L26.3 14.3L27.2 10.6L24.2 8.1L28.1 7.8Z"
              fill={`url(#${uid}-s4-star)`}
              stroke="#1E3A8A"
              strokeWidth="1"
              strokeLinejoin="round"
            />
            {/* Centered digit 4 */}
            <text
              x="24"
              y="34.5"
              textAnchor="middle"
              fill="#FFFFFF"
              stroke="#1E3A8A"
              strokeWidth="1.5"
              paintOrder="stroke fill"
              fontSize="20.5"
              fontWeight="900"
              fontFamily="'Work Sans', system-ui, sans-serif"
            >
              4
            </text>
          </>
        );

      case 5:
        return (
          <>
            <defs>
              <linearGradient id={`${uid}-s5-gold`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FEF08A" />
                <stop offset="45%" stopColor="#F59E0B" />
                <stop offset="100%" stopColor="#B45309" />
              </linearGradient>
              <linearGradient id={`${uid}-s5-core`} x1="0.1" y1="0" x2="0.9" y2="1">
                <stop offset="0%" stopColor="#FDE047" />
                <stop offset="55%" stopColor="#D97706" />
                <stop offset="100%" stopColor="#92400E" />
              </linearGradient>
              <linearGradient id={`${uid}-s5-digit`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FFFBEB" />
                <stop offset="100%" stopColor="#FDE68A" />
              </linearGradient>
            </defs>
            {/* Golden laurel wreaths framing left and right */}
            <path
              d="M9.5 16.5C5.2 20.5 5 28.5 9.2 34.5C11.4 37.6 14.6 39.8 18.2 41.2"
              fill="none"
              stroke="#D97706"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path
              d="M6.2 20.5L9.5 22.2M5.2 25.5L8.8 26.5M6.3 30.8L10 30.6M9.5 35.8L12.8 34.4"
              stroke="#FACC15"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              d="M38.5 16.5C42.8 20.5 43 28.5 38.8 34.5C36.6 37.6 33.4 39.8 29.8 41.2"
              fill="none"
              stroke="#D97706"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path
              d="M41.8 20.5L38.5 22.2M42.8 25.5L39.2 26.5M41.7 30.8L38 30.6M38.5 35.8L35.2 34.4"
              stroke="#FACC15"
              strokeWidth="2"
              strokeLinecap="round"
            />
            {/* Royal crown */}
            <path
              d="M16.5 13L15.4 6.8L20.4 9.8L24 4.2L27.6 9.8L32.6 6.8L31.5 13Z"
              fill={`url(#${uid}-s5-gold)`}
              stroke="#78350F"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <circle cx="15.4" cy="6.2" r="1.2" fill="#FEF08A" stroke="#78350F" strokeWidth="0.7" />
            <circle cx="24" cy="3.6" r="1.4" fill="#FEF08A" stroke="#78350F" strokeWidth="0.7" />
            <circle cx="32.6" cy="6.2" r="1.2" fill="#FEF08A" stroke="#78350F" strokeWidth="0.7" />
            {/* Royal gold shield */}
            <path
              d="M24 12.2L36.5 16.2V26.2C36.5 34.4 31.2 40.4 24 44.2C16.8 40.4 11.5 34.4 11.5 26.2V16.2L24 12.2Z"
              fill={`url(#${uid}-s5-gold)`}
              stroke="#78350F"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <path
              d="M24 15.6L33.2 18.6V26C33.2 32.5 29 37.3 24 40.3C19 37.3 14.8 32.5 14.8 26V18.6L24 15.6Z"
              fill={`url(#${uid}-s5-core)`}
              stroke="#FEF08A"
              strokeOpacity="0.75"
              strokeWidth="1"
              strokeLinejoin="round"
            />
            {/* Sparkles */}
            <path
              d="M40.5 7.5L41.4 9.7L43.6 10.6L41.4 11.5L40.5 13.7L39.6 11.5L37.4 10.6L39.6 9.7Z"
              fill="#FDE047"
            />
            {/* Centered digit 5 */}
            <text
              x="24"
              y="35.6"
              textAnchor="middle"
              fill={`url(#${uid}-s5-digit)`}
              stroke="#78350F"
              strokeWidth="1.5"
              paintOrder="stroke fill"
              fontSize="20"
              fontWeight="900"
              fontFamily="'Work Sans', system-ui, sans-serif"
            >
              5
            </text>
          </>
        );
    }
  };

  return (
    <svg
      width={px}
      height={px}
      viewBox="0 0 48 48"
      fill="none"
      role="img"
      aria-label={LEVEL_ARIA_AR[level]}
      className={`shrink-0 select-none ${className}`}
    >
      {renderCrest()}
    </svg>
  );
}
