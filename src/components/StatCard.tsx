'use client';

import React from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { formatCompactNumber } from '@/utils/format';

export function StatCard({
  label,
  value,
  icon,
  accentColor,
  subtitle,
  hidden = false,
  href,
}: {
  label: string;
  value: number | null;
  icon: React.ReactNode;
  accentColor: string;
  subtitle?: string;
  hidden?: boolean;
  href?: string;
}) {
  const inner = (
    <div
      className={`nx-card p-3 sm:p-4 h-full min-w-0 flex flex-col justify-between transition-all ${
        href ? 'hover:-translate-y-0.5 hover:border-violet-500/50 cursor-pointer' : ''
      }`}
    >
      <div className="flex items-center justify-between mb-2.5 sm:mb-3 gap-1">
        <div
          className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center shrink-0"
          style={{ background: `${accentColor}22`, color: accentColor }}
        >
          {icon}
        </div>
        {href && <ChevronRight className="w-4 h-4 shrink-0" style={{ color: 'var(--text-muted)' }} />}
      </div>
      <div className="min-w-0">
        <div className="text-[11px] sm:text-xs font-medium truncate" style={{ color: 'var(--text-secondary)' }}>
          {label}
        </div>
        {value === null ? (
          <div className="text-[11px] sm:text-xs italic font-medium mt-2 truncate" style={{ color: 'var(--text-muted)' }}>
            Data unavailable
          </div>
        ) : hidden ? (
          <div className="text-xl sm:text-2xl font-extrabold mt-0.5 tracking-tight">••••</div>
        ) : (
          <div className="text-xl sm:text-2xl font-extrabold mt-0.5 tracking-tight truncate">
            {formatCompactNumber(value)}
          </div>
        )}
        {subtitle && (
          <div className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>
            {subtitle}
          </div>
        )}
      </div>
    </div>
  );

  return href ? <Link href={href}>{inner}</Link> : inner;
}
