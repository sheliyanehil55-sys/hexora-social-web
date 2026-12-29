'use client';

import React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import type { DistributionSlice, TimeSeriesPoint } from '@/types/models';
import { formatCompactNumber, formatNumber } from '@/utils/format';

export function TimeChartCard({
  title,
  subtitle,
  data,
  color = '#8B5CF6',
  variant = 'area',
}: {
  title: string;
  subtitle?: string;
  data: TimeSeriesPoint[];
  color?: string;
  variant?: 'area' | 'bar';
}) {
  const gradId = `webGrad_${color.replace('#', '')}_${variant}`;
  return (
    <div className="nx-card p-5">
      <div className="mb-4">
        <h3 className="font-bold text-base">{title}</h3>
        {subtitle && (
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            {subtitle}
          </p>
        )}
      </div>
      {!data || data.length === 0 ? (
        <div className="h-44 flex items-center justify-center text-sm" style={{ color: 'var(--text-muted)' }}>
          No activity in this range
        </div>
      ) : (
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            {variant === 'bar' ? (
              <BarChart data={data} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 4" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="label" stroke="var(--text-muted)" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="var(--text-muted)" fontSize={11} tickLine={false} axisLine={false} tickFormatter={formatCompactNumber} />
                <Tooltip
                  contentStyle={{
                    background: 'var(--card-elevated)',
                    border: '1px solid var(--border)',
                    borderRadius: 12,
                    color: 'var(--text)',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="count" fill={color} radius={[6, 6, 0, 0]} />
              </BarChart>
            ) : (
              <AreaChart data={data} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={color} stopOpacity={0.38} />
                    <stop offset="100%" stopColor={color} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 4" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="label" stroke="var(--text-muted)" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="var(--text-muted)" fontSize={11} tickLine={false} axisLine={false} tickFormatter={formatCompactNumber} />
                <Tooltip
                  contentStyle={{
                    background: 'var(--card-elevated)',
                    border: '1px solid var(--border)',
                    borderRadius: 12,
                    color: 'var(--text)',
                    fontSize: 12,
                  }}
                />
                <Area type="monotone" dataKey="count" stroke={color} strokeWidth={2.5} fill={`url(#${gradId})`} />
              </AreaChart>
            )}
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

export function DonutChartCard({ title, data }: { title: string; data: DistributionSlice[] }) {
  if (!data || data.length === 0) return null;
  const total = data.reduce((s, d) => s + d.count, 0);

  return (
    <div className="nx-card p-5">
      <h3 className="font-bold text-base mb-4">{title}</h3>
      <div className="flex flex-col sm:flex-row items-center gap-6">
        <div className="relative w-48 h-48 shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={data} dataKey="count" nameKey="label" innerRadius={58} outerRadius={84} paddingAngle={2} stroke="none">
                {data.map((slice) => (
                  <Cell key={slice.key} fill={slice.color} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  background: 'var(--card-elevated)',
                  border: '1px solid var(--border)',
                  borderRadius: 12,
                  color: 'var(--text)',
                  fontSize: 12,
                }}
              />
            </PieChart>
          </ResponsiveContainer>
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <span className="text-xl font-extrabold">{formatCompactNumber(total)}</span>
            <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>Events</span>
          </div>
        </div>
        <div className="flex-1 w-full space-y-2.5">
          {data.map((s) => (
            <div key={s.key} className="flex items-center gap-3 text-sm">
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: s.color }} />
              <span className="flex-1 font-medium truncate">{s.label}</span>
              <span className="font-semibold" style={{ color: 'var(--text-secondary)' }}>
                {formatNumber(s.count)} ({s.percentage.toFixed(0)}%)
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
