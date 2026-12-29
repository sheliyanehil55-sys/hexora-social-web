'use client';

import React from 'react';
import { Calendar, Flame, Zap } from 'lucide-react';
import { useDashboardData } from '@/hooks/useDashboardData';
import { useTranslation } from '@/i18n';
import { StatCard } from '@/components/StatCard';
import { ActivityHeatmapWeb } from '@/components/ActivityHeatmapWeb';
import { TimeChartCard } from '@/components/Charts';
import { EmptyDataCard } from '@/components/EmptyDataCard';
import { categoryColors } from '@/theme/tokens';
import { formatHourLabel } from '@/utils/time';

export default function CalendarPage() {
  const { t } = useTranslation();
  const { analytics } = useDashboardData();

  if (!analytics) return <EmptyDataCard title={t('catCalendar')} />;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{t('catCalendar')}</h1>
        <p className="text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>
          {analytics.mostActiveMonthLabel ? `Most active month: ${analytics.mostActiveMonthLabel}` : 'Daily streaks & contribution heatmap'}
        </p>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <StatCard label="Active Days" value={analytics.activeDaysCount} accentColor="#10B981" icon={<Calendar className="w-4 h-4" />} />
        <StatCard label="Inactive (Covered)" value={analytics.inactiveDaysInCoverage} accentColor="#64748B" icon={<Calendar className="w-4 h-4" />} />
        <StatCard label="Longest Streak" value={analytics.longestStreak} subtitle="consecutive days" accentColor={categoryColors.comments} icon={<Flame className="w-4 h-4" />} />
        <StatCard label="Current Streak" value={analytics.currentStreak} subtitle="consecutive days" accentColor="#8B5CF6" icon={<Zap className="w-4 h-4" />} />
      </div>
      <ActivityHeatmapWeb title="Contribution Heatmap" days={analytics.heatmapDays} endDateMs={analytics.coverageEndMs} weeks={36} />
      <div className="nx-card p-5 grid grid-cols-1 sm:grid-cols-3 text-center gap-4">
        <div><div className="text-xs" style={{ color: 'var(--text-muted)' }}>Top Month</div><div className="font-extrabold text-base mt-0.5">{analytics.mostActiveMonthLabel ?? '—'}</div></div>
        <div><div className="text-xs" style={{ color: 'var(--text-muted)' }}>Top Weekday</div><div className="font-extrabold text-base mt-0.5">{analytics.mostActiveWeekday ?? '—'}</div></div>
        <div><div className="text-xs" style={{ color: 'var(--text-muted)' }}>Peak Hour</div><div className="font-extrabold text-base mt-0.5">{analytics.mostActiveHour !== null ? formatHourLabel(analytics.mostActiveHour) : '—'}</div></div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <TimeChartCard title="Activity by Weekday" data={analytics.weekdaySeries} color="#8B5CF6" variant="bar" />
        <TimeChartCard title="Hourly Activity" data={analytics.hourlySeries} color="#10B981" variant="area" />
      </div>
    </div>
  );
}
