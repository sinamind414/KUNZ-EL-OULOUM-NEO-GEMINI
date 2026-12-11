// src/components/DnaSpinner.tsx
// Scientific rotating DNA double-helix loader for Kunz El Ouloum (BAC SVT).
// Pure GPU-composited SVG + CSS keyframes with full Light/Dark contrast and
// prefers-reduced-motion support.

interface DnaSpinnerProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<DnaSpinnerProps['size']>, string> = {
  sm: 'h-5 w-5',
  md: 'h-9 w-9',
  lg: 'h-12 w-12',
};

export function DnaSpinner({ size = 'lg', className = '' }: DnaSpinnerProps) {
  return (
    <span
      aria-hidden="true"
      data-testid="dna-spinner"
      className={`relative inline-flex shrink-0 items-center justify-center ${SIZE_CLASSES[size]} ${className}`}
    >
      {/* Subtle outer molecular orbit ring (counter-rotating) */}
      {size !== 'sm' && (
        <svg
          viewBox="0 0 64 64"
          fill="none"
          className="dna-orbit-spin absolute inset-0 h-full w-full text-teal-600/30 dark:text-teal-400/35"
        >
          <circle
            cx="32"
            cy="32"
            r="29"
            stroke="currentColor"
            strokeWidth="2"
            strokeDasharray="6 6"
            strokeLinecap="round"
          />
        </svg>
      )}

      {/* Symmetrical rotating DNA double helix */}
      <svg
        viewBox="0 0 64 64"
        fill="none"
        className={`dna-helix-spin ${size === 'sm' ? 'h-full w-full' : 'h-[82%] w-[82%]'}`}
      >
        {/* Base-pair hydrogen-bond rungs (A-T / G-C dual-tone pairs) */}
        <line
          x1="22"
          y1="11.5"
          x2="32"
          y2="11.5"
          className="stroke-teal-600 dark:stroke-teal-300"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <line
          x1="32"
          y1="11.5"
          x2="42"
          y2="11.5"
          className="stroke-amber-500 dark:stroke-amber-300"
          strokeWidth="3"
          strokeLinecap="round"
        />

        <line
          x1="24.5"
          y1="25.5"
          x2="32"
          y2="25.5"
          className="stroke-amber-500 dark:stroke-amber-300"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <line
          x1="32"
          y1="25.5"
          x2="39.5"
          y2="25.5"
          className="stroke-teal-600 dark:stroke-teal-300"
          strokeWidth="2.8"
          strokeLinecap="round"
        />

        <line
          x1="21.5"
          y1="32"
          x2="32"
          y2="32"
          className="stroke-teal-600 dark:stroke-teal-300"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <line
          x1="32"
          y1="32"
          x2="42.5"
          y2="32"
          className="stroke-amber-500 dark:stroke-amber-300"
          strokeWidth="3"
          strokeLinecap="round"
        />

        <line
          x1="24.5"
          y1="38.5"
          x2="32"
          y2="38.5"
          className="stroke-amber-500 dark:stroke-amber-300"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <line
          x1="32"
          y1="38.5"
          x2="39.5"
          y2="38.5"
          className="stroke-teal-600 dark:stroke-teal-300"
          strokeWidth="2.8"
          strokeLinecap="round"
        />

        <line
          x1="22"
          y1="52.5"
          x2="32"
          y2="52.5"
          className="stroke-teal-600 dark:stroke-teal-300"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <line
          x1="32"
          y1="52.5"
          x2="42"
          y2="52.5"
          className="stroke-amber-500 dark:stroke-amber-300"
          strokeWidth="3"
          strokeLinecap="round"
        />

        {/* Strand B (Secondary sugar-phosphate backbone — gold/amber) */}
        <path
          d="M 44 8 C 44 15.5, 20 19, 20 32 C 20 45, 44 48.5, 44 56"
          className="stroke-amber-500 dark:stroke-amber-400"
          strokeWidth="4.2"
          strokeLinecap="round"
        />

        {/* Strand A (Primary sugar-phosphate backbone — scientific teal) */}
        <path
          d="M 20 8 C 20 15.5, 44 19, 44 32 C 44 45, 20 48.5, 20 56"
          className="stroke-teal-700 dark:stroke-teal-400"
          strokeWidth="4.2"
          strokeLinecap="round"
        />

        {/* Phosphate terminal nodes (5' / 3' ends) */}
        <circle cx="20" cy="8" r="2.6" className="fill-teal-700 dark:fill-teal-300" />
        <circle cx="44" cy="8" r="2.6" className="fill-amber-500 dark:fill-amber-300" />
        <circle cx="20" cy="56" r="2.6" className="fill-teal-700 dark:fill-teal-300" />
        <circle cx="44" cy="56" r="2.6" className="fill-amber-500 dark:fill-amber-300" />
      </svg>
    </span>
  );
}
