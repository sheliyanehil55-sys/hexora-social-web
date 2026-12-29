'use client';

import React, { useId } from 'react';

export function HexoraLogo({ size = 36 }: { size?: number }) {
  const uid = useId().replace(/:/g, '');
  const gradId = `hxGrad-${uid}`;
  const barId = `hxBar-${uid}`;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-label="Hexora Social" className="shrink-0">
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#8B5CF6" />
          <stop offset="50%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#EC4899" />
        </linearGradient>
        <linearGradient id={barId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#6366F1" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#3B82F6" stopOpacity="0.35" />
        </linearGradient>
      </defs>
      <rect x="18" y="24" width="14" height="52" rx="7" fill={`url(#${gradId})`} />
      <rect x="68" y="28" width="14" height="48" rx="7" fill={`url(#${barId})`} />
      <path
        d="M 25 60 L 50 48 L 75 26"
        fill="none"
        stroke={`url(#${gradId})`}
        strokeWidth="12"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="75" cy="26" r="9.5" fill="#EC4899" />
      <circle cx="75" cy="26" r="4" fill="#FFFFFF" />
    </svg>
  );
}
