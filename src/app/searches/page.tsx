'use client';

import React, { useMemo, useState } from 'react';
import { Info, Search, User } from 'lucide-react';
import { useDashboardData } from '@/hooks/useDashboardData';
import { useAppStore } from '@/store/useAppStore';
import { useTranslation } from '@/i18n';
import { StatCard } from '@/components/StatCard';
import { TimeChartCard } from '@/components/Charts';
import { EmptyDataCard } from '@/components/EmptyDataCard';
import { categoryColors } from '@/theme/tokens';
import { formatShortDate } from '@/utils/time';
import { maskUsername } from '@/utils/text';

export default function SearchesPage() {
  const { t } = useTranslation();
  const hideUsernames = useAppStore((s) => s.hideUsernames);
  const { analytics } = useDashboardData();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    if (!analytics) return [];
    const q = query.trim().toLowerCase();
    return q ? analytics.searches.recent.filter((s) => (s.content ?? '').toLowerCase().includes(q)) : analytics.searches.recent;
  }, [analytics, query]);

  if (!analytics || !analytics.searches.hasData) return <EmptyDataCard title={t('catSearches')} description={t('dataUnavailableSub')} />;
  const sr = analytics.searches;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{t('catSearches')}</h1>
        <p className="text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>Profiles &amp; keywords searched</p>
      </div>
      <div className="flex items-center gap-2 p-3 rounded-xl text-xs font-medium" style={{ background: 'var(--secondary-soft)', color: 'var(--secondary)' }}>
        <Info className="w-4 h-4 shrink-0" /> Searches are not profile visits. Instagram exports do not include profile visitor lists.
      </div>
      <div className="grid grid-cols-2 gap-3.5 max-w-md">
        <StatCard label="Total Searches" value={sr.totalSearches} accentColor={categoryColors.searches} icon={<Search className="w-4 h-4" />} />
        <StatCard label="Profiles Searched" value={sr.profileSearches.reduce((s, p) => s + p.count, 0)} accentColor={categoryColors.followers} icon={<User className="w-4 h-4" />} />
      </div>
      <TimeChartCard title="Monthly Search Trends" data={sr.monthlySeries} color={categoryColors.searches} variant="bar" />
      <div className="flex items-center gap-2 px-3.5 rounded-xl border max-w-md" style={{ background: 'var(--card)', borderColor: 'var(--border)' }}>
        <Search className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filter recent searches..." className="w-full py-2.5 bg-transparent text-sm outline-none" />
      </div>
      <div className="nx-card p-5 divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
        {filtered.slice(0, 60).map((item) => (
          <div key={item.id} className="py-3">
            <div className="font-semibold text-sm">{item.type === 'search_profile' ? `@${maskUsername(item.content ?? '', hideUsernames)}` : item.content}</div>
            <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{item.type === 'search_profile' ? 'Profile search' : 'Keyword'} • {formatShortDate(item.timestampMs)}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
