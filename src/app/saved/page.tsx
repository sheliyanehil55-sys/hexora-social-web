'use client';

import React, { useMemo, useState } from 'react';
import { Bookmark, ExternalLink, Folder, PlayCircle, Search } from 'lucide-react';
import { useDashboardData } from '@/hooks/useDashboardData';
import { useAppStore } from '@/store/useAppStore';
import { useTranslation } from '@/i18n';
import { StatCard } from '@/components/StatCard';
import { TimeChartCard } from '@/components/Charts';
import { EmptyDataCard } from '@/components/EmptyDataCard';
import { categoryColors } from '@/theme/tokens';
import { formatNumber } from '@/utils/format';
import { formatShortDate } from '@/utils/time';
import { maskUsername } from '@/utils/text';

export default function SavedPage() {
  const { t } = useTranslation();
  const hideUsernames = useAppStore((s) => s.hideUsernames);
  const { analytics } = useDashboardData();
  const [query, setQuery] = useState('');
  const [onlyReels, setOnlyReels] = useState(false);

  const filtered = useMemo(() => {
    if (!analytics) return [];
    const q = query.trim().toLowerCase();
    return analytics.saved.recent.filter((item) => {
      if (onlyReels && !item.isReel) return false;
      if (q && !(item.targetUsername ?? '').toLowerCase().includes(q) && !(item.collectionName ?? '').toLowerCase().includes(q)) return false;
      return true;
    });
  }, [analytics, query, onlyReels]);

  if (!analytics || !analytics.saved.hasData) return <EmptyDataCard title={t('catSaved')} description={t('dataUnavailableSub')} />;
  const sv = analytics.saved;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{t('catSaved')}</h1>
        <p className="text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>Saved posts, reels &amp; collections</p>
      </div>
      <div className="grid grid-cols-2 gap-3.5 max-w-md">
        <StatCard label="Total Saved" value={sv.totalSaved} accentColor={categoryColors.saved} icon={<Bookmark className="w-4 h-4" />} />
        <StatCard label="Saved Reels" value={sv.savedReels} accentColor={categoryColors.videos} icon={<PlayCircle className="w-4 h-4" />} />
      </div>
      <TimeChartCard title="Monthly Saved Items" data={sv.monthlySeries} color={categoryColors.saved} variant="area" />
      {sv.collections.length > 0 && (
        <div className="nx-card p-5 flex flex-wrap gap-2">
          {sv.collections.map((c) => (
            <span key={c.name} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold" style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}>
              <Folder className="w-3.5 h-3.5" /> {c.name} ({c.count})
            </span>
          ))}
        </div>
      )}
      {sv.topCreators.length > 0 && (
        <div className="nx-card p-5">
          <h3 className="font-bold text-base mb-3">Most Saved Creators</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {sv.topCreators.slice(0, 10).map((c, i) => (
              <div key={c.name} className="flex items-center gap-3 p-3 rounded-xl" style={{ background: 'var(--bg-secondary)' }}>
                <span className="text-xs font-bold w-6" style={{ color: 'var(--text-muted)' }}>#{i + 1}</span>
                <span className="flex-1 text-sm font-semibold truncate">@{maskUsername(c.name, hideUsernames)}</span>
                <span className="text-sm font-bold" style={{ color: categoryColors.saved }}>{formatNumber(c.count)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      <div className="flex gap-2.5 max-w-lg">
        <div className="flex-1 flex items-center gap-2 px-3.5 rounded-xl border" style={{ background: 'var(--card)', borderColor: 'var(--border)' }}>
          <Search className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search creator or collection..." className="w-full py-2.5 bg-transparent text-sm outline-none" />
        </div>
        <button
          onClick={() => setOnlyReels((v) => !v)}
          className="px-4 rounded-xl border text-xs font-bold cursor-pointer"
          style={{
            background: onlyReels ? 'var(--primary)' : 'var(--card)',
            borderColor: onlyReels ? 'var(--primary)' : 'var(--border)',
            color: onlyReels ? '#FFF' : 'var(--text-secondary)',
          }}
        >
          Reels Only
        </button>
      </div>
      <div className="nx-card p-5 divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
        {filtered.slice(0, 60).map((item) => (
          <div key={item.id} className="flex items-center justify-between py-3 gap-3">
            <div>
              <div className="font-semibold text-sm">@{maskUsername(item.targetUsername ?? 'instagram', hideUsernames)}</div>
              <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {item.isReel ? 'Reel' : 'Post'}{item.collectionName ? ` • ${item.collectionName}` : ''} • {formatShortDate(item.timestampMs)}
              </div>
            </div>
            {item.href && (
              <a href={item.href} target="_blank" rel="noreferrer" className="p-2 rounded-lg" style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}>
                <ExternalLink className="w-4 h-4" />
              </a>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
