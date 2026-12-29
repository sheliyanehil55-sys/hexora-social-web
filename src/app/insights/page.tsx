'use client';

import React, { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { useDashboardData } from '@/hooks/useDashboardData';
import { useTranslation } from '@/i18n';
import { EmptyDataCard } from '@/components/EmptyDataCard';
import type { InsightCategory } from '@/types/models';

const FILTERS: { key: 'all' | InsightCategory; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'activity', label: 'Activity' },
  { key: 'messages', label: 'Messages' },
  { key: 'likes', label: 'Likes' },
  { key: 'followers', label: 'Followers' },
  { key: 'saved', label: 'Saved' },
];

export default function InsightsPage() {
  const { t } = useTranslation();
  const { analytics } = useDashboardData();
  const [filter, setFilter] = useState<'all' | InsightCategory>('all');

  if (!analytics) return <EmptyDataCard title={t('tabInsights')} />;

  const list = filter === 'all' ? analytics.insights : analytics.insights.filter((i) => i.category === filter);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{t('tabInsights')}</h1>
        <p className="text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>
          Rule-based analytics generated locally from your actual export — zero external AI APIs.
        </p>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className="px-4 py-2 rounded-full text-xs font-bold border whitespace-nowrap cursor-pointer"
            style={{
              background: filter === f.key ? 'var(--primary)' : 'var(--card)',
              borderColor: filter === f.key ? 'var(--primary)' : 'var(--border)',
              color: filter === f.key ? '#FFF' : 'var(--text-secondary)',
            }}
          >
            {f.label}
          </button>
        ))}
      </div>
      {list.length === 0 ? (
        <div className="nx-card p-10 text-center">
          <Sparkles className="w-8 h-8 mx-auto mb-2" style={{ color: 'var(--text-muted)' }} />
          <div className="font-bold">Not enough data for insights yet</div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {list.map((ins) => (
            <div key={ins.id} className="nx-card p-5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider" style={{ color: ins.color }}>{ins.category}</span>
                <span className="text-xs font-bold px-3 py-1 rounded-full" style={{ background: `${ins.color}22`, color: ins.color }}>
                  {ins.highlightValue}
                </span>
              </div>
              <h3 className="font-bold text-base">{ins.title}</h3>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{ins.description}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
