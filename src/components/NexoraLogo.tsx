'use client';

import React from 'react';

export function NexoraLogo({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-label="Nexora Social">
      <defs>
        <linearGradient id="nxGradWeb" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#8B5CF6" />
          <stop offset="50%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#EC4899" />
        </linearGradient>
        <linearGradient id="nxBarWeb" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#6366F1" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#3B82F6" stopOpacity="0.35" />
        </linearGradient>
      </defs>
      <rect x="34" y="58" width="9" height="22" rx="4.5" fill="url(#nxBarWeb)" />
      <rect x="72" y="45" width="9" height="35" rx="4.5" fill="url(#nxBarWeb)" />
      <path
        d="M 21 76 L 21 30 L 57 68 L 78 24"
        fill="none"
        stroke="url(#nxGradWeb)"
        strokeWidth="12"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="78" cy="24" r="9.5" fill="#EC4899" />
      <circle cx="78" cy="24" r="4" fill="#FFFFFF" />
    </svg>
  );
}
