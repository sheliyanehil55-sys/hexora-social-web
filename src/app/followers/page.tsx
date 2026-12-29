'use client';

import React, { useMemo, useState } from 'react';
import { ArrowUpDown, Copy, Download, ExternalLink, Info, Search } from 'lucide-react';
import { useDashboardData } from '@/hooks/useDashboardData';
import { useAppStore } from '@/store/useAppStore';
import { useTranslation } from '@/i18n';
import { EmptyDataCard } from '@/components/EmptyDataCard';
import { buildFollowersCsv, downloadCsvFile } from '@/services/reports/webReportService';
import { formatShortDate } from '@/utils/time';
import { getInitials, maskUsername } from '@/utils/text';
import type { FollowRecord } from '@/types/models';

type FollowTab = 'followers' | 'following' | 'mutual' | 'not_back' | 'dont_follow' | 'pending';

export default function FollowersPage() {
  const { t } = useTranslation();
  const hideUsernames = useAppStore((s) => s.hideUsernames);
  const { analytics, dataset } = useDashboardData();

  const [tab, setTab] = useState<FollowTab>('not_back');
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<'name' | 'date'>('name');
  const [sortAsc, setSortAsc] = useState(true);
  const [copied, setCopied] = useState<string | null>(null);

  const listData = useMemo(() => {
    if (!analytics) return [];
    const f = analytics.followers;
    let base: FollowRecord[] = [];
    if (tab === 'followers') base = f.followers;
    else if (tab === 'following') base = f.following;
    else if (tab === 'mutual') base = f.mutual;
    else if (tab === 'not_back') base = f.notFollowingBack;
    else if (tab === 'dont_follow') base = f.youDontFollowBack;
    else base = f.pending;

    const q = query.trim().toLowerCase();
    const filtered = q ? base.filter((u) => u.username.includes(q)) : base;
    return [...filtered].sort((a, b) => {
      if (sortBy === 'date') {
        return sortAsc ? (a.timestampMs ?? 0) - (b.timestampMs ?? 0) : (b.timestampMs ?? 0) - (a.timestampMs ?? 0);
      }
      return sortAsc ? a.username.localeCompare(b.username) : b.username.localeCompare(a.username);
    });
  }, [analytics, tab, query, sortBy, sortAsc]);

  if (!analytics || (!analytics.followers.hasFollowersData && !analytics.followers.hasFollowingData)) {
    return <EmptyDataCard title={t('catFollowers')} description="Import an export containing followers_1.json and following.json." />;
  }

  const f = analytics.followers;
  const tabs: { key: FollowTab; label: string; count: number; color: string }[] = [
    { key: 'followers', label: t('followers'), count: f.followers.length, color: '#6366F1' },
    { key: 'following', label: t('following'), count: f.following.length, color: '#818CF8' },
    { key: 'mutual', label: t('tabMutual'), count: f.mutual.length, color: '#10B981' },
    { key: 'not_back', label: t('tabNotFollowingBack'), count: f.notFollowingBack.length, color: '#F59E0B' },
    { key: 'dont_follow', label: t('tabDontFollowBack'), count: f.youDontFollowBack.length, color: '#3B82F6' },
    { key: 'pending', label: t('tabPending'), count: f.pending.length, color: '#EC4899' },
  ];

  const handleCopy = async (username: string) => {
    await navigator.clipboard?.writeText(username);
    setCopied(username);
    setTimeout(() => setCopied(null), 1500);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{t('catFollowers')}</h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            Mutual followers, non-followers, and snapshot comparisons.
          </p>
        </div>
        <button
          onClick={() => downloadCsvFile(`nexora_${tab}_${dataset?.account.username ?? 'export'}.csv`, buildFollowersCsv(listData, tab))}
          className="px-4 py-2.5 rounded-xl font-bold text-xs inline-flex items-center gap-2 cursor-pointer"
          style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}
        >
          <Download className="w-4 h-4" /> Export CSV
        </button>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <div className="nx-card p-4 text-center"><div className="text-2xl font-extrabold">{f.followersCount ?? '—'}</div><div className="text-xs" style={{ color: 'var(--text-secondary)' }}>Followers</div></div>
        <div className="nx-card p-4 text-center"><div className="text-2xl font-extrabold">{f.followingCount ?? '—'}</div><div className="text-xs" style={{ color: 'var(--text-secondary)' }}>Following</div></div>
        <div className="nx-card p-4 text-center"><div className="text-2xl font-extrabold" style={{ color: 'var(--success)' }}>{f.mutual.length}</div><div className="text-xs" style={{ color: 'var(--text-secondary)' }}>Mutual</div></div>
        <div className="nx-card p-4 text-center"><div className="text-2xl font-extrabold" style={{ color: 'var(--warning)' }}>{f.notFollowingBack.length}</div><div className="text-xs" style={{ color: 'var(--text-secondary)' }}>Not Back</div></div>
      </div>

      {analytics.snapshotDiff ? (
        <div className="nx-card p-5" style={{ borderColor: 'var(--primary)' }}>
          <h3 className="font-bold text-base mb-3">{t('snapshotTitle')}</h3>
          <div className="grid grid-cols-3 gap-3 text-center mb-2">
            <div><div className="text-2xl font-extrabold" style={{ color: 'var(--success)' }}>+{analytics.snapshotDiff.newFollowers.length}</div><div className="text-xs" style={{ color: 'var(--text-secondary)' }}>New Followers</div></div>
            <div><div className="text-2xl font-extrabold" style={{ color: 'var(--error)' }}>-{analytics.snapshotDiff.missingFollowers.length}</div><div className="text-xs" style={{ color: 'var(--text-secondary)' }}>Missing</div></div>
            <div><div className="text-2xl font-extrabold">{analytics.snapshotDiff.netFollowerChange >= 0 ? `+${analytics.snapshotDiff.netFollowerChange}` : analytics.snapshotDiff.netFollowerChange}</div><div className="text-xs" style={{ color: 'var(--text-secondary)' }}>Net Change</div></div>
          </div>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{t('snapshotNote')}</p>
        </div>
      ) : (
        <div className="flex items-start gap-2.5 p-3.5 rounded-xl text-xs font-medium" style={{ background: 'var(--secondary-soft)', color: 'var(--secondary)' }}>
          <Info className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{t('singleExportUnfollowerNote')}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
        {tabs.map((tb) => {
          const active = tab === tb.key;
          return (
            <button
              key={tb.key}
              onClick={() => setTab(tb.key)}
              className="px-4 py-2 rounded-full text-xs font-bold border whitespace-nowrap cursor-pointer transition-colors"
              style={{
                background: active ? tb.color : 'var(--card)',
                borderColor: active ? tb.color : 'var(--border)',
                color: active ? '#FFFFFF' : 'var(--text-secondary)',
              }}
            >
              {tb.label} ({tb.count})
            </button>
          );
        })}
      </div>

      {/* Search + Sort */}
      <div className="flex gap-2.5">
        <div className="flex-1 flex items-center gap-2 px-3.5 rounded-xl border" style={{ background: 'var(--card)', borderColor: 'var(--border)' }}>
          <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search username..."
            className="w-full py-2.5 bg-transparent text-sm outline-none"
          />
        </div>
        <button
          onClick={() => {
            if (sortBy === 'name') {
              if (sortAsc) setSortAsc(false);
              else { setSortBy('date'); setSortAsc(false); }
            } else {
              if (!sortAsc) setSortAsc(true);
              else { setSortBy('name'); setSortAsc(true); }
            }
          }}
          className="px-3.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          style={{ background: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
        >
          <ArrowUpDown className="w-3.5 h-3.5" />
          {sortBy === 'name' ? (sortAsc ? 'A-Z' : 'Z-A') : sortAsc ? 'Old' : 'New'}
        </button>
      </div>

      {/* List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {listData.slice(0, 300).map((item) => (
          <div key={`${item.listType}:${item.username}`} className="nx-card p-3.5 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-xs shrink-0" style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}>
              {getInitials(item.displayUsername)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-sm truncate">@{maskUsername(item.displayUsername, hideUsernames)}</div>
              {item.timestampMs && <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>{formatShortDate(item.timestampMs)}</div>}
            </div>
            <button
              onClick={() => void handleCopy(item.username)}
              className="p-2 rounded-lg text-xs cursor-pointer"
              style={{ background: 'var(--bg-secondary)', color: copied === item.username ? 'var(--success)' : 'var(--text-secondary)' }}
              title="Copy username"
            >
              <Copy className="w-4 h-4" />
            </button>
            <a
              href={item.href ?? `https://www.instagram.com/${item.username}/`}
              target="_blank"
              rel="noreferrer"
              className="p-2 rounded-lg"
              style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}
              title="Open Instagram"
            >
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>
        ))}
      </div>
    </div>
  );
}
