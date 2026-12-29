'use client';

import React from 'react';
import Link from 'next/link';
import {
  Bookmark,
  Calendar,
  Clock,
  FileText,
  Heart,
  MessageCircle,
  MessageSquare,
  PlayCircle,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import { useDashboardData } from '@/hooks/useDashboardData';
import { useAppStore } from '@/store/useAppStore';
import { useTranslation } from '@/i18n';
import { StatCard } from '@/components/StatCard';
import { DonutChartCard, TimeChartCard } from '@/components/Charts';
import { ActivityHeatmapWeb } from '@/components/ActivityHeatmapWeb';
import { DateRangeBar } from '@/components/DateRangeBar';
import { EmptyDataCard } from '@/components/EmptyDataCard';
import { categoryColors } from '@/theme/tokens';
import { formatNumber, formatPercent } from '@/utils/format';
import { formatHourLabel, formatShortDate, getGreetingKey } from '@/utils/time';
import { getInitials, maskUsername } from '@/utils/text';

export default function HomePage() {
  const { t } = useTranslation();
  const hideUsernames = useAppStore((s) => s.hideUsernames);
  const hideSensitiveStats = useAppStore((s) => s.hideSensitiveStats);
  const { loading, dataset, analytics, hasData } = useDashboardData();

  const gk = getGreetingKey();
  const greeting =
    gk === 'morning' ? t('greetingMorning') : gk === 'afternoon' ? t('greetingAfternoon') : t('greetingEvening');

  if (loading && !analytics) {
    return (
      <div className="space-y-4">
        <div className="h-44 rounded-3xl animate-pulse" style={{ background: 'var(--card)' }} />
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-28 rounded-2xl animate-pulse" style={{ background: 'var(--card)' }} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header — clean responsive layout down to 320px */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl flex items-center justify-center font-extrabold text-sm sm:text-base border shrink-0"
            style={{ background: 'var(--primary-soft)', borderColor: 'var(--primary)', color: 'var(--primary)' }}
          >
            {dataset ? getInitials(dataset.account.username) : 'HX'}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] sm:text-xs font-medium truncate" style={{ color: 'var(--text-secondary)' }}>
              {greeting}
            </div>
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
              <h1 className="text-lg sm:text-2xl font-extrabold tracking-tight truncate">
                {dataset ? `@${maskUsername(dataset.account.username, hideUsernames)}` : t('appName')}
              </h1>
              <span
                className="inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold shrink-0"
                style={{ background: 'var(--success-soft)', color: 'var(--success)' }}
              >
                <ShieldCheck className="w-3 h-3" /> Local
              </span>
            </div>
            {dataset?.latestImport?.importedAt && (
              <div className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                Imported {formatShortDate(dataset.latestImport.importedAt)}
              </div>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
          <Link
            href="/import"
            className="nx-gradient-btn flex-1 sm:flex-none justify-center px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm inline-flex items-center gap-2 whitespace-nowrap"
          >
            <Upload className="w-4 h-4 shrink-0" /> Import ZIP
          </Link>
          <Link
            href="/settings"
            className="p-2.5 rounded-xl border shrink-0 inline-flex items-center justify-center"
            style={{ background: 'var(--card)', borderColor: 'var(--border)' }}
            aria-label="Settings"
          >
            <Settings className="w-4 h-4" />
          </Link>
        </div>
      </div>

      {!hasData || !analytics || !dataset ? (
        <EmptyDataCard />
      ) : (
        <>
          <DateRangeBar />

          {/* Hero Summary Card */}
          <div className="nx-hero p-4 sm:p-7 text-white">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-medium text-white/80">{t('totalRecordedActivities')}</div>
                <div className="text-3xl sm:text-5xl font-extrabold tracking-tight mt-1">
                  {hideSensitiveStats ? '••••••' : formatNumber(analytics.totalActivities)}
                </div>
                {analytics.periodComparison.percentChange !== null && (
                  <div className="text-xs text-white/80 mt-1">
                    {analytics.periodComparison.delta !== null && analytics.periodComparison.delta >= 0 ? '+' : ''}
                    {formatNumber(analytics.periodComparison.delta)} {t('vsPreviousPeriod')}
                  </div>
                )}
              </div>
              {analytics.periodComparison.percentChange !== null && (
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/25 text-sm font-bold">
                  {analytics.periodComparison.percentChange >= 0 ? (
                    <TrendingUp className="w-4 h-4 text-emerald-300" />
                  ) : (
                    <TrendingDown className="w-4 h-4 text-rose-300" />
                  )}
                  <span className={analytics.periodComparison.percentChange >= 0 ? 'text-emerald-300' : 'text-rose-300'}>
                    {formatPercent(analytics.periodComparison.percentChange, true)}
                  </span>
                </div>
              )}
            </div>

            <div className="h-px bg-white/15 my-5" />
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
                  <Calendar className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-[11px] text-white/75">{t('mostActiveDay')}</div>
                  <div className="font-bold text-sm">{analytics.mostActiveDayLabel ?? '—'}</div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-[11px] text-white/75">{t('mostActiveHour')}</div>
                  <div className="font-bold text-sm">
                    {analytics.mostActiveHour !== null ? formatHourLabel(analytics.mostActiveHour) : '—'}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-[11px] text-white/75">Longest Streak</div>
                  <div className="font-bold text-sm">{analytics.longestStreak} days</div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
                  <FileText className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-[11px] text-white/75">Active Days</div>
                  <div className="font-bold text-sm">{formatNumber(analytics.activeDaysCount)}</div>
                </div>
              </div>
            </div>
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-3.5">
            <StatCard label={t('followers')} value={analytics.metrics.followers} accentColor={categoryColors.followers} icon={<Users className="w-4 h-4" />} href="/followers" />
            <StatCard label={t('following')} value={analytics.metrics.following} accentColor="#818CF8" icon={<UserPlus className="w-4 h-4" />} href="/followers" />
            <StatCard label={t('postsLiked')} value={analytics.metrics.postsLiked} accentColor={categoryColors.likes} icon={<Heart className="w-4 h-4" />} href="/likes" />
            <StatCard label={t('commentsMade')} value={analytics.metrics.commentsMade} accentColor={categoryColors.comments} icon={<MessageSquare className="w-4 h-4" />} href="/comments" />
            <StatCard label={t('savedPosts')} value={analytics.metrics.savedPosts} accentColor={categoryColors.saved} icon={<Bookmark className="w-4 h-4" />} href="/saved" />
            <StatCard label={t('messagesSent')} value={analytics.metrics.messagesSent} accentColor={categoryColors.messages} icon={<Send className="w-4 h-4" />} hidden={hideSensitiveStats} href="/messages" />
            <StatCard label={t('messagesReceived')} value={analytics.metrics.messagesReceived} accentColor="#60A5FA" icon={<MessageCircle className="w-4 h-4" />} hidden={hideSensitiveStats} href="/messages" />
            <StatCard label={t('videoViews')} value={analytics.metrics.videoViews} accentColor={categoryColors.videos} icon={<PlayCircle className="w-4 h-4" />} href="/reels" />
            <StatCard label={t('searchActivities')} value={analytics.metrics.searchActivities} accentColor={categoryColors.searches} icon={<Search className="w-4 h-4" />} hidden={hideSensitiveStats} href="/searches" />
            <StatCard label={t('postsPublished')} value={analytics.metrics.postsPublished} accentColor={categoryColors.posts} icon={<Calendar className="w-4 h-4" />} href="/calendar" />
          </div>

          {/* Interactive Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <TimeChartCard title={t('dailyActivity')} subtitle="Hover for exact daily count" data={analytics.dailySeries} color="#8B5CF6" variant="area" />
            <TimeChartCard title={t('weeklyActivity')} data={analytics.weeklySeries} color="#3B82F6" variant="bar" />
            <TimeChartCard title={t('monthlyActivity')} data={analytics.monthlySeries} color="#EC4899" variant="area" />
            <DonutChartCard title={t('activityBreakdown')} data={analytics.distribution} />
          </div>

          <TimeChartCard title={t('hourlyActivity')} subtitle="Local browser timezone" data={analytics.hourlySeries} color="#10B981" variant="bar" />

          {/* Heatmap */}
          <ActivityHeatmapWeb title={t('catCalendar')} days={analytics.heatmapDays} endDateMs={analytics.coverageEndMs} />

          {/* Insights + Top Conversations */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {analytics.insights.length > 0 && (
              <div className="nx-card p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-base">{t('topInsights')}</h3>
                  <Link href="/insights" className="text-xs font-bold" style={{ color: 'var(--primary)' }}>
                    See all →
                  </Link>
                </div>
                {analytics.insights.slice(0, 4).map((ins) => (
                  <div key={ins.id} className="p-3.5 rounded-xl border" style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border)' }}>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-bold text-sm">{ins.title}</span>
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full" style={{ background: `${ins.color}22`, color: ins.color }}>
                        {ins.highlightValue}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      {ins.description}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {analytics.messages.topPartners.length > 0 && (
              <div className="nx-card p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-base">{t('mostActiveConversations')}</h3>
                  <Link href="/messages" className="text-xs font-bold" style={{ color: 'var(--primary)' }}>
                    Details →
                  </Link>
                </div>
                <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                  {analytics.messages.topPartners.slice(0, 5).map((c) => (
                    <Link
                      key={c.id}
                      href={`/messages/${c.id}`}
                      className="flex items-center gap-3 py-3 hover:opacity-85 transition-opacity"
                    >
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-xs shrink-0"
                        style={{ background: 'var(--secondary-soft)', color: 'var(--secondary)' }}
                      >
                        {getInitials(c.title)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold text-sm truncate">{maskUsername(c.title, hideUsernames)}</div>
                        <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                          {hideSensitiveStats ? '••••' : `${formatNumber(c.sent)} sent • ${formatNumber(c.received)} received`}
                        </div>
                      </div>
                      <span className="font-bold text-sm" style={{ color: 'var(--primary)' }}>
                        {hideSensitiveStats ? '••' : formatNumber(c.totalMessages)}
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
