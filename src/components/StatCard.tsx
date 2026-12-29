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
      className={`nx-card p-4 h-full flex flex-col justify-between transition-all ${
        href ? 'hover:-translate-y-0.5 hover:border-violet-500/50 cursor-pointer' : ''
      }`}
    >
      <div className="flex items-center justify-between mb-3">
        <div
          className="w-9 h-9 rounded-xl flex items-center justify-center"
          style={{ background: `${accentColor}22`, color: accentColor }}
        >
          {icon}
        </div>
        {href && <ChevronRight className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />}
      </div>
      <div>
        <div className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
          {label}
        </div>
        {value === null ? (
          <div className="text-xs italic font-medium mt-2" style={{ color: 'var(--text-muted)' }}>
            Data unavailable
          </div>
        ) : hidden ? (
          <div className="text-2xl font-extrabold mt-0.5 tracking-tight">••••</div>
        ) : (
          <div className="text-2xl font-extrabold mt-0.5 tracking-tight">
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
