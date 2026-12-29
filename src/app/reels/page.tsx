'use client';

import React from 'react';
import { Bookmark, Film, Heart, Info, MessageSquare, PlayCircle, Repeat, Video } from 'lucide-react';
import { useDashboardData } from '@/hooks/useDashboardData';
import { useAppStore } from '@/store/useAppStore';
import { useTranslation } from '@/i18n';
import { StatCard } from '@/components/StatCard';
import { TimeChartCard } from '@/components/Charts';
import { EmptyDataCard } from '@/components/EmptyDataCard';
import { categoryColors } from '@/theme/tokens';
import { formatNumber } from '@/utils/format';
import { maskUsername } from '@/utils/text';

export default function ReelsPage() {
  const { t } = useTranslation();
  const hideUsernames = useAppStore((s) => s.hideUsernames);
  const { analytics } = useDashboardData();

  if (!analytics) return <EmptyDataCard title={t('catReels')} />;
  const rv = analytics.reelsAndVideos;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{t('catReels')}</h1>
        <p className="text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>Watch events strictly separated from likes.</p>
      </div>

      {!rv.hasWatchData && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-xl border text-xs font-medium" style={{ background: 'var(--warning-soft)', borderColor: 'var(--warning)', color: 'var(--warning)' }}>
          <Info className="w-4 h-4 shrink-0 mt-0.5" />
          <span>Exact video watch history was not found in your export. Nexora never counts liked posts as watched Reels or invents watch duration.</span>
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <StatCard label="Video Watch Events" value={rv.totalVideoWatchEvents} accentColor={categoryColors.videos} icon={<Video className="w-4 h-4" />} />
        <StatCard label="Recorded Reels Views" value={rv.recordedReelsViews} accentColor="#14B8A6" icon={<PlayCircle className="w-4 h-4" />} />
        <StatCard label="Unique Videos" value={rv.uniqueVideosWatched} accentColor={categoryColors.messages} icon={<Film className="w-4 h-4" />} />
        <StatCard label="Repeat Watches" value={rv.repeatWatchEvents} accentColor={categoryColors.comments} icon={<Repeat className="w-4 h-4" />} />
      </div>

      <h2 className="font-bold text-lg pt-1">Reels Engagement Breakdown</h2>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <StatCard label="Reels Liked" value={rv.reelsLiked} accentColor={categoryColors.likes} icon={<Heart className="w-4 h-4" />} />
        <StatCard label="Reels Saved" value={rv.reelsSaved} accentColor={categoryColors.saved} icon={<Bookmark className="w-4 h-4" />} />
        <StatCard label="Reels Commented" value={rv.reelsCommented} accentColor={categoryColors.comments} icon={<MessageSquare className="w-4 h-4" />} />
        <StatCard label="Reels Published" value={rv.reelsPublished} accentColor={categoryColors.posts} icon={<Video className="w-4 h-4" />} />
      </div>

      {rv.hasWatchData && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <TimeChartCard title="Daily Watch Activity" data={rv.dailySeries} color={categoryColors.videos} variant="bar" />
            <TimeChartCard title="Monthly Watch Trend" data={rv.monthlySeries} color="#14B8A6" variant="area" />
          </div>
          {rv.topCreators.length > 0 && (
            <div className="nx-card p-5">
              <h3 className="font-bold text-base mb-3">Most Watched Creators</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {rv.topCreators.slice(0, 12).map((c, i) => (
                  <div key={c.name} className="flex items-center gap-3 p-3 rounded-xl" style={{ background: 'var(--bg-secondary)' }}>
                    <span className="text-xs font-bold w-6" style={{ color: 'var(--text-muted)' }}>#{i + 1}</span>
                    <span className="flex-1 text-sm font-semibold truncate">@{maskUsername(c.name, hideUsernames)}</span>
                    <span className="text-sm font-bold" style={{ color: categoryColors.videos }}>{formatNumber(c.count)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
