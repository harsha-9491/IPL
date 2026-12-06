'use client';

import React from 'react';
import { FRANCHISE_BY_ID } from '@/engine/constants';
import type { FranchiseId } from '@/lib/schemas/player';

/**
 * Procedurally rendered geometric SVG franchise crest (zero external logos).
 */
export function TeamCrest({
  teamId,
  size = 'md',
  className = '',
}: {
  teamId: FranchiseId;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const meta = FRANCHISE_BY_ID[teamId];
  const dims =
    size === 'xs'
      ? 'h-6 w-6 text-[9px]'
      : size === 'sm'
        ? 'h-8 w-8 text-[10px]'
        : size === 'lg'
          ? 'h-12 w-12 text-xs'
          : 'h-10 w-10 text-[11px]';

  return (
    <div
      className={`relative inline-flex flex-shrink-0 items-center justify-center ${dims} ${className}`}
      title={meta.name}
    >
      <svg
        viewBox="0 0 48 52"
        className="h-full w-full drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)]"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`grad-${teamId}-${size}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={meta.primaryColor} />
            <stop offset="100%" stopColor={meta.secondaryColor} />
          </linearGradient>
        </defs>
        {/* Outer metallic shield */}
        <path
          d="M24 2 L44 10 V25 C44 37 35 46 24 50 C13 46 4 37 4 25 V10 Z"
          fill={`url(#grad-${teamId}-${size})`}
          stroke="rgba(255,255,255,0.45)"
          strokeWidth="2"
        />
        {/* Inner dark bevel */}
        <path
          d="M24 6 L40 12.5 V25 C40 34.5 32.5 42 24 45.5 C15.5 42 8 34.5 8 25 V12.5 Z"
          fill="rgba(6, 11, 25, 0.72)"
          stroke="rgba(255,255,255,0.16)"
          strokeWidth="1"
        />
        {/* Top crown accent */}
        <path
          d="M17 14 L24 10 L31 14"
          fill="none"
          stroke={meta.primaryColor}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span
        aria-hidden="true"
        className="absolute inset-0 flex items-center justify-center pt-1 font-display font-extrabold tracking-wider text-white"
      >
        {meta.shortName}
      </span>
    </div>
  );
}
