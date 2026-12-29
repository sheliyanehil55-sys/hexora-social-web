import type { DashboardAnalytics, SmartInsight } from '@/types/models';
import { formatHourLabel } from '@/utils/time';
import { formatNumber } from '@/utils/format';

/**
 * Rule-based local Smart Insights engine.
 * Generates insights strictly when sufficient data exists.
 * Never invents growth percentages on zero/missing baselines.
 */
export function generateSmartInsights(
  analytics: Omit<DashboardAnalytics, 'insights'>
): SmartInsight[] {
  const insights: SmartInsight[] = [];

  // 1. Peak weekday
  if (analytics.mostActiveWeekday && analytics.totalActivities >= 5) {
    const peakCount = Math.max(...analytics.weekdaySeries.map((d) => d.count), 0);
    if (peakCount > 0) {
      insights.push({
        id: 'peak_weekday',
        category: 'activity',
        title: `Most active on ${analytics.mostActiveWeekday}`,
        description: `Your recorded Instagram activity peaked on ${analytics.mostActiveWeekday} with ${formatNumber(peakCount)} logged events.`,
        highlightValue: analytics.mostActiveWeekday,
        miniData: analytics.weekdaySeries.map((w) => w.count),
        icon: 'Calendar',
        color: '#8B5CF6',
      });
    }
  }

  // 2. Peak hour (overall or messaging)
  if (analytics.messages.hasData && analytics.messages.mostActiveHour !== null && analytics.messages.totalMessages >= 5) {
    const hourStr = formatHourLabel(analytics.messages.mostActiveHour);
    insights.push({
      id: 'peak_msg_hour',
      category: 'messages',
      title: `Peak messaging around ${hourStr}`,
      description: `Most of your sent and received messages occurred during the ${hourStr} hour.`,
      highlightValue: hourStr,
      miniData: analytics.messages.hourlySeries.slice(8, 24).map((h) => h.count),
      icon: 'MessageCircle',
      color: '#3B82F6',
    });
  } else if (analytics.mostActiveHour !== null && analytics.totalActivities >= 5) {
    const hourStr = formatHourLabel(analytics.mostActiveHour);
    insights.push({
      id: 'peak_hour',
      category: 'activity',
      title: `Peak activity hour: ${hourStr}`,
      description: `Across all recorded interactions, ${hourStr} is your busiest hour of the day.`,
      highlightValue: hourStr,
      miniData: analytics.hourlySeries.slice(8, 24).map((h) => h.count),
      icon: 'Clock',
      color: '#3B82F6',
    });
  }

  // 3. Period comparison (ONLY when previous period has > 0 baseline!)
  if (
    analytics.periodComparison.percentChange !== null &&
    analytics.periodComparison.previousCount !== null &&
    analytics.periodComparison.previousCount > 0 &&
    Math.abs(analytics.periodComparison.percentChange) >= 3
  ) {
    const pct = analytics.periodComparison.percentChange;
    const up = pct > 0;
    insights.push({
      id: 'period_trend',
      category: 'activity',
      title: `Recorded activity ${up ? 'increased' : 'decreased'} by ${Math.abs(Math.round(pct))}%`,
      description: `Compared with ${formatNumber(analytics.periodComparison.previousCount)} events in the prior window, you logged ${formatNumber(analytics.periodComparison.currentCount)} events.`,
      highlightValue: `${up ? '+' : '-'}${Math.abs(Math.round(pct))}%`,
      trend: up ? 'up' : 'down',
      icon: up ? 'TrendingUp' : 'TrendingDown',
      color: up ? '#10B981' : '#F59E0B',
    });
  }

  // 4. Top individual chat partner (excludes group chats!)
  if (analytics.messages.topPartners.length > 0) {
    const top = analytics.messages.topPartners[0];
    if (top.totalMessages >= 5) {
      insights.push({
        id: 'top_chat_partner',
        category: 'messages',
        title: `Most active 1-on-1 chat`,
        description: `Your highest volume individual conversation was with ${top.title} (${formatNumber(top.sent)} sent, ${formatNumber(top.received)} received).`,
        highlightValue: `${formatNumber(top.totalMessages)} msgs`,
        miniData: top.monthlySeries.slice(-6).map((m) => m.count),
        icon: 'Users',
        color: '#3B82F6',
      });
    }
  }

  // 5. Likes vs previous month (when two months exist with positive prior baseline)
  if (analytics.likes.monthlySeries.length >= 2) {
    const last = analytics.likes.monthlySeries[analytics.likes.monthlySeries.length - 1];
    const prev = analytics.likes.monthlySeries[analytics.likes.monthlySeries.length - 2];
    if (prev.count > 0) {
      const pct = ((last.count - prev.count) / prev.count) * 100;
      if (Math.abs(pct) >= 5) {
        insights.push({
          id: 'likes_monthly_change',
          category: 'likes',
          title: `Likes ${pct >= 0 ? 'up' : 'down'} ${Math.abs(Math.round(pct))}% in ${last.label}`,
          description: `You liked ${formatNumber(last.count)} posts in ${last.label} compared with ${formatNumber(prev.count)} in ${prev.label}.`,
          highlightValue: `${pct >= 0 ? '+' : '-'}${Math.abs(Math.round(pct))}%`,
          trend: pct >= 0 ? 'up' : 'down',
          miniData: analytics.likes.monthlySeries.slice(-6).map((m) => m.count),
          icon: 'Heart',
          color: '#EC4899',
        });
      }
    }
  }

  // 6. Most liked creator
  if (analytics.likes.topAccounts.length > 0 && analytics.likes.topAccounts[0].count >= 3) {
    const topAcc = analytics.likes.topAccounts[0];
    insights.push({
      id: 'top_liked_account',
      category: 'likes',
      title: `Most liked account`,
      description: `You liked ${formatNumber(topAcc.count)} posts from @${topAcc.name} within the selected date range.`,
      highlightValue: `@${topAcc.name}`,
      icon: 'Sparkles',
      color: '#EC4899',
    });
  }

  // 7. Longest streak
  if (analytics.longestStreak >= 3) {
    insights.push({
      id: 'longest_streak',
      category: 'activity',
      title: `${analytics.longestStreak}-day activity streak`,
      description: `You stayed active on Instagram for ${analytics.longestStreak} consecutive days within your export coverage.`,
      highlightValue: `${analytics.longestStreak} days`,
      icon: 'Flame',
      color: '#F59E0B',
    });
  }

  // 8. Most active month
  if (analytics.mostActiveMonthLabel && analytics.monthlySeries.length >= 2) {
    const maxMonth = analytics.monthlySeries.reduce((best, cur) => (cur.count > best.count ? cur : best), analytics.monthlySeries[0]);
    if (maxMonth.count > 0) {
      insights.push({
        id: 'peak_month',
        category: 'activity',
        title: `Activity peaked in ${maxMonth.label}`,
        description: `${maxMonth.label} recorded ${formatNumber(maxMonth.count)} total events — your highest month in this period.`,
        highlightValue: maxMonth.label,
        miniData: analytics.monthlySeries.slice(-8).map((m) => m.count),
        icon: 'BarChart3',
        color: '#8B5CF6',
      });
    }
  }

  // 9. Follower mutual ratio
  if (analytics.followers.hasFollowersData && analytics.followers.hasFollowingData && analytics.followers.followingCount && analytics.followers.followingCount > 0) {
    const notBack = analytics.followers.notFollowingBack.length;
    const mutual = analytics.followers.mutual.length;
    const mutualPct = Math.round((mutual / analytics.followers.followingCount) * 100);
    insights.push({
      id: 'mutual_ratio',
      category: 'followers',
      title: `${mutualPct}% mutual following rate`,
      description: `${formatNumber(mutual)} of the ${formatNumber(analytics.followers.followingCount)} accounts you follow also follow you back (${formatNumber(notBack)} don't).`,
      highlightValue: `${mutualPct}%`,
      icon: 'UserCheck',
      color: '#6366F1',
    });
  }

  // 10. Saved content momentum
  if (analytics.saved.hasData && analytics.saved.monthlySeries.length >= 2) {
    const last = analytics.saved.monthlySeries[analytics.saved.monthlySeries.length - 1];
    const prev = analytics.saved.monthlySeries[analytics.saved.monthlySeries.length - 2];
    if (last.count > prev.count && last.count >= 2) {
      insights.push({
        id: 'saved_more',
        category: 'saved',
        title: `More content saved in ${last.label}`,
        description: `You saved ${formatNumber(last.count)} items in ${last.label}, up from ${formatNumber(prev.count)} in ${prev.label}.`,
        highlightValue: `${formatNumber(last.count)} saved`,
        icon: 'Bookmark',
        color: '#8B5CF6',
      });
    }
  }

  return insights;
}
