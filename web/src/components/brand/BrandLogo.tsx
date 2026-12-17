import React from 'react';

export type BrandLogoVariant = 'mark' | 'wordmark' | 'lockup';

interface BrandLogoProps {
  variant?: BrandLogoVariant;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showTagline?: boolean;
  tagline?: string;
  schoolName?: string;
  customLogoUrl?: string;
  animated?: boolean;
  className?: string;
}

const MARK_SIZES = {
  sm: 'h-8 w-8',
  md: 'h-10 w-10',
  lg: 'h-12 w-12',
  xl: 'h-16 w-16',
};

const WORDMARK_SIZES = {
  sm: 'h-7 w-auto max-w-[130px]',
  md: 'h-9 w-auto max-w-[165px]',
  lg: 'h-11 w-auto max-w-[215px]',
  xl: 'h-14 w-auto max-w-[260px]',
};

/**
 * Renders the actual GenZSchool brand logos copied directly from genz/public:
 * - /logo.jpeg (icon / square mark)
 * - /logo.png  (transparent wordmark + "Learn Beyond Degrees.")
 */
export function BrandLogo({
  variant = 'lockup',
  size = 'md',
  showTagline = false,
  tagline,
  schoolName = 'GenZSchool',
  customLogoUrl,
  animated = true,
  className = '',
}: BrandLogoProps) {
  const hoverMotion = animated
    ? 'transition-transform duration-300 hover:scale-[1.03]'
    : '';

  if (variant === 'mark') {
    const src =
      customLogoUrl && customLogoUrl !== '/logo.png'
        ? customLogoUrl
        : '/logo.jpeg';
    return (
      <img
        src={src}
        alt={schoolName}
        className={`${MARK_SIZES[size]} shrink-0 rounded-xl border border-[#7B42F6]/35 object-cover drop-shadow-[0_0_16px_rgba(28,181,255,0.45)] ${hoverMotion} ${className}`}
      />
    );
  }

  const wordmarkSrc =
    customLogoUrl && customLogoUrl !== '/logo.jpeg'
      ? customLogoUrl
      : '/logo.png';

  return (
    <div className={`inline-flex flex-col items-start min-w-0 ${className}`}>
      <img
        src={wordmarkSrc}
        alt={schoolName}
        className={`${WORDMARK_SIZES[size]} object-contain drop-shadow-[0_0_16px_rgba(28,181,255,0.45)] ${hoverMotion}`}
      />
      {showTagline && tagline && tagline !== 'Learn Beyond Degrees.' && (
        <span className="mt-1 pl-0.5 text-[10px] font-semibold tracking-wide text-[#A98BFF]">
          {tagline}
        </span>
      )}
    </div>
  );
}
