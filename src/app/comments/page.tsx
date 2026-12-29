'use client';

import React, { useMemo, useState } from 'react';
import { ExternalLink, MessageSquare, PlayCircle, Search } from 'lucide-react';
import { useDashboardData } from '@/hooks/useDashboardData';
import { useAppStore } from '@/store/useAppStore';
import { useTranslation } from '@/i18n';
import { StatCard } from '@/components/StatCard';
import { TimeChartCard } from '@/components/Charts';
import { EmptyDataCard } from '@/components/EmptyDataCard';
import { categoryColors } from '@/theme/tokens';
import { formatShortDate } from '@/utils/time';
import { maskUsername } from '@/utils/text';

export default function CommentsPage() {
  const { t } = useTranslation();
  const hideUsernames = useAppStore((s) => s.hideUsernames);
  const { analytics } = useDashboardData();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    if (!analytics) return [];
    const q = query.trim().toLowerCase();
    return q
      ? analytics.comments.recent.filter(
          (c) => (c.targetUsername ?? '').toLowerCase().includes(q) || (c.content ?? '').toLowerCase().includes(q)
        )
      : analytics.comments.recent;
  }, [analytics, query]);

  if (!analytics || analytics.comments.totalMade === null) {
    return <EmptyDataCard title={t('catComments')} description={t('dataUnavailableSub')} />;
  }
  const cm = analytics.comments;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{t('catComments')}</h1>
        <p className="text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>Posts &amp; Reels comments timeline</p>
      </div>
      <div className="grid grid-cols-2 gap-3.5 max-w-md">
        <StatCard label="Total Comments" value={cm.totalMade} accentColor={categoryColors.comments} icon={<MessageSquare className="w-4 h-4" />} />
        <StatCard label="Reels Comments" value={cm.reelsComments} accentColor={categoryColors.videos} icon={<PlayCircle className="w-4 h-4" />} />
      </div>
      <TimeChartCard title="Monthly Comments" data={cm.monthlySeries} color={categoryColors.comments} variant="bar" />
      {cm.topEmojis.length > 0 && (
        <div className="nx-card p-5 flex flex-wrap gap-2">
          {cm.topEmojis.map((em) => (
            <span key={em.name} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-bold" style={{ background: 'var(--bg-secondary)' }}>
              <span className="text-lg">{em.name}</span>
              <span style={{ color: 'var(--text-secondary)' }}>{em.count}</span>
            </span>
          ))}
        </div>
      )}
      <div className="flex items-center gap-2 px-3.5 rounded-xl border max-w-md" style={{ background: 'var(--card)', borderColor: 'var(--border)' }}>
        <Search className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search comments..." className="w-full py-2.5 bg-transparent text-sm outline-none" />
      </div>
      <div className="nx-card p-5 divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
        {filtered.slice(0, 60).map((item) => (
          <div key={item.id} className="flex items-center justify-between py-3 gap-3">
            <div>
              <div className="font-semibold text-sm">@{maskUsername(item.targetUsername ?? 'instagram', hideUsernames)}</div>
              {item.content && <div className="text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>{item.content}</div>}
              <div className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>{item.isReel ? 'Reel' : 'Post'} • {formatShortDate(item.timestampMs)}</div>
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
