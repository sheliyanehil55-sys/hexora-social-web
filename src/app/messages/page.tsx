'use client';

import React from 'react';
import Link from 'next/link';
import {
  ChevronRight,
  Download,
  Image as ImageIcon,
  Link2,
  Lock,
  MessageCircle,
  Mic,
  Send,
  Share2,
  Users,
  Video,
} from 'lucide-react';
import { useDashboardData } from '@/hooks/useDashboardData';
import { useAppStore } from '@/store/useAppStore';
import { useTranslation } from '@/i18n';
import { StatCard } from '@/components/StatCard';
import { TimeChartCard } from '@/components/Charts';
import { EmptyDataCard } from '@/components/EmptyDataCard';
import { buildMessagesStatsCsv, downloadCsvFile } from '@/services/reports/webReportService';
import { categoryColors } from '@/theme/tokens';
import { formatNumber } from '@/utils/format';
import { formatHourLabel } from '@/utils/time';
import { getInitials, maskUsername } from '@/utils/text';

export default function MessagesPage() {
  const { t } = useTranslation();
  const hideUsernames = useAppStore((s) => s.hideUsernames);
  const hideSensitiveStats = useAppStore((s) => s.hideSensitiveStats);
  const { analytics, dataset } = useDashboardData();

  if (!analytics || !analytics.messages.hasData) {
    return <EmptyDataCard title={t('catMessages')} description={t('dataUnavailableSub')} />;
  }
  const msg = analytics.messages;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{t('catMessages')}</h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            {msg.mostActiveHour !== null ? `Peak messaging hour: ${formatHourLabel(msg.mostActiveHour)}` : 'Individual partners & messaging trends'}
          </p>
        </div>
        <button
          onClick={() => downloadCsvFile(`nexora_messages_${dataset?.account.username ?? 'export'}.csv`, buildMessagesStatsCsv(analytics))}
          className="px-4 py-2.5 rounded-xl font-bold text-xs inline-flex items-center gap-2 cursor-pointer"
          style={{ background: 'var(--secondary-soft)', color: 'var(--secondary)' }}
        >
          <Download className="w-4 h-4" /> Export CSV
        </button>
      </div>

      <div className="flex items-center gap-2 p-3 rounded-xl text-xs font-medium" style={{ background: 'var(--success-soft)', color: 'var(--success)' }}>
        <Lock className="w-4 h-4 shrink-0" /> {t('messagePrivacyHidden')}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <StatCard label="Total Messages" value={msg.totalMessages} hidden={hideSensitiveStats} accentColor={categoryColors.messages} icon={<MessageCircle className="w-4 h-4" />} />
        <StatCard label="Conversations" value={msg.totalConversations} subtitle={`${msg.individualConversations} 1-on-1 • ${msg.groupConversations} group`} accentColor={categoryColors.saved} icon={<Users className="w-4 h-4" />} />
        <StatCard label="Sent" value={msg.sent} hidden={hideSensitiveStats} accentColor="#10B981" icon={<Send className="w-4 h-4" />} />
        <StatCard label="Received" value={msg.received} hidden={hideSensitiveStats} accentColor="#60A5FA" icon={<MessageCircle className="w-4 h-4" />} />
      </div>

      <div className="nx-card p-5">
        <h3 className="font-bold text-base mb-4">Shared Media Counts</h3>
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5 sm:gap-3 text-center">
          {[
            { lbl: 'Images', val: msg.mediaCounts.images, icon: ImageIcon, color: '#EC4899' },
            { lbl: 'Videos', val: msg.mediaCounts.videos, icon: Video, color: '#10B981' },
            { lbl: 'Voice', val: msg.mediaCounts.audio, icon: Mic, color: '#F59E0B' },
            { lbl: 'Links', val: msg.mediaCounts.links, icon: Link2, color: '#3B82F6' },
            { lbl: 'Shares', val: msg.mediaCounts.shares, icon: Share2, color: '#8B5CF6' },
          ].map((m) => {
            const Icon = m.icon;
            return (
              <div key={m.lbl} className="p-3 rounded-xl flex flex-col items-center gap-1" style={{ background: 'var(--bg-secondary)' }}>
                <Icon className="w-4 h-4" style={{ color: m.color }} />
                <span className="font-extrabold text-lg">{hideSensitiveStats ? '••' : m.val}</span>
                <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>{m.lbl}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <TimeChartCard title="Monthly Messages" data={msg.monthlySeries} color={categoryColors.messages} variant="area" />
        <TimeChartCard title="Most Active Hours" data={msg.hourlySeries} color="#6366F1" variant="bar" />
      </div>

      {msg.topEmojis.length > 0 && (
        <div className="nx-card p-5">
          <h3 className="font-bold text-base mb-3">Top Emojis Used</h3>
          <div className="flex flex-wrap gap-2">
            {msg.topEmojis.map((em) => (
              <span key={em.name} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-bold" style={{ background: 'var(--bg-secondary)' }}>
                <span className="text-lg">{em.name}</span>
                <span style={{ color: 'var(--text-secondary)' }}>{em.count}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="nx-card p-5">
        <h3 className="font-bold text-base mb-3">Top 1-on-1 Chat Partners</h3>
        <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
          {msg.topPartners.map((c, i) => (
            <Link key={c.id} href={`/messages/${c.id}`} className="flex items-center gap-3 py-3 hover:opacity-85">
              <span className="w-6 text-xs font-bold" style={{ color: 'var(--text-muted)' }}>#{i + 1}</span>
              <div className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-xs shrink-0" style={{ background: 'var(--secondary-soft)', color: 'var(--secondary)' }}>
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
              <ChevronRight className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
