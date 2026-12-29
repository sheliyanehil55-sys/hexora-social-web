'use client';

import React, { useMemo, useState } from 'react';
import { ExternalLink, Flame, Heart, Search, ThumbsUp } from 'lucide-react';
import { useDashboardData } from '@/hooks/useDashboardData';
import { useAppStore } from '@/store/useAppStore';
import { useTranslation } from '@/i18n';
import { StatCard } from '@/components/StatCard';
import { TimeChartCard } from '@/components/Charts';
import { EmptyDataCard } from '@/components/EmptyDataCard';
import { categoryColors } from '@/theme/tokens';
import { formatNumber } from '@/utils/format';
import { formatHourLabel, formatShortDate } from '@/utils/time';
import { maskUsername } from '@/utils/text';

export default function LikesPage() {
  const { t } = useTranslation();
  const hideUsernames = useAppStore((s) => s.hideUsernames);
  const { analytics } = useDashboardData();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    if (!analytics) return [];
    const q = query.trim().toLowerCase();
    return q ? analytics.likes.recent.filter((l) => (l.targetUsername ?? '').toLowerCase().includes(q)) : analytics.likes.recent;
  }, [analytics, query]);

  if (!analytics || (analytics.likes.totalPostsLiked === null && analytics.likes.totalCommentsLiked === null)) {
    return <EmptyDataCard title={t('catLikes')} description={t('dataUnavailableSub')} />;
  }
  const lk = analytics.likes;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{t('catLikes')}</h1>
        <p className="text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>
          {lk.mostActiveHour !== null ? `Most active hour: ${formatHourLabel(lk.mostActiveHour)}` : 'Liked posts, streaks & top accounts'}
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <StatCard label="Posts Liked" value={lk.totalPostsLiked} accentColor={categoryColors.likes} icon={<Heart className="w-4 h-4" />} />
        <StatCard label="Comments Liked" value={lk.totalCommentsLiked} accentColor="#F472B6" icon={<ThumbsUp className="w-4 h-4" />} />
        <StatCard label="Avg / Active Day" value={lk.avgDaily} accentColor={categoryColors.messages} icon={<Heart className="w-4 h-4" />} />
        <StatCard label="Longest Streak" value={lk.longestStreak} subtitle="consecutive days" accentColor={categoryColors.comments} icon={<Flame className="w-4 h-4" />} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <TimeChartCard title="Daily Likes" data={lk.dailySeries} color={categoryColors.likes} variant="area" />
        <TimeChartCard title="Monthly Likes" data={lk.monthlySeries} color="#F472B6" variant="bar" />
      </div>

      {lk.topAccounts.length > 0 && (
        <div className="nx-card p-5">
          <h3 className="font-bold text-base mb-3">Most Liked Accounts</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {lk.topAccounts.slice(0, 12).map((a, i) => (
              <div key={a.name} className="flex items-center gap-3 p-3 rounded-xl" style={{ background: 'var(--bg-secondary)' }}>
                <span className="text-xs font-bold w-6" style={{ color: 'var(--text-muted)' }}>#{i + 1}</span>
                <span className="flex-1 text-sm font-semibold truncate">@{maskUsername(a.name, hideUsernames)}</span>
                <span className="text-sm font-bold" style={{ color: categoryColors.likes }}>{formatNumber(a.count)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex items-center gap-2 px-3.5 rounded-xl border max-w-md" style={{ background: 'var(--card)', borderColor: 'var(--border)' }}>
        <Search className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filter timeline by username..." className="w-full py-2.5 bg-transparent text-sm outline-none" />
      </div>

      <div className="nx-card p-5 divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
        {filtered.slice(0, 60).map((item) => (
          <div key={item.id} className="flex items-center justify-between py-3 gap-3">
            <div>
              <div className="font-semibold text-sm">@{maskUsername(item.targetUsername ?? 'instagram', hideUsernames)}</div>
              <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{item.isReel ? 'Reel' : 'Post'} • {formatShortDate(item.timestampMs)}</div>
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
