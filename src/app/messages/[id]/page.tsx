'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Eye, EyeOff, Lock } from 'lucide-react';
import { useDashboardData } from '@/hooks/useDashboardData';
import { useAppStore } from '@/store/useAppStore';
import { useTranslation } from '@/i18n';
import { TimeChartCard } from '@/components/Charts';
import { EmptyDataCard } from '@/components/EmptyDataCard';
import { formatNumber } from '@/utils/format';
import { formatDateTime, formatShortDate } from '@/utils/time';
import { maskUsername } from '@/utils/text';

export default function ConversationDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;
  const { t } = useTranslation();
  const hideUsernames = useAppStore((s) => s.hideUsernames);
  const { analytics, dataset } = useDashboardData();
  const [reveal, setReveal] = useState(false);

  const conv = useMemo(
    () => analytics?.messages.topConversations.find((c) => c.id === id) ?? null,
    [analytics, id]
  );

  const messages = useMemo(() => {
    if (!reveal || !dataset || !id) return [];
    return dataset.messages.filter((m) => m.conversationId === id).slice(0, 80);
  }, [reveal, dataset, id]);

  if (!conv) {
    return <EmptyDataCard title="Conversation not found" description="Try setting date range to All Time." />;
  }

  const total = Math.max(conv.totalMessages, 1);
  const sentPct = Math.round((conv.sent / total) * 100);
  const recvPct = 100 - sentPct;

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="flex items-center gap-3">
        <Link href="/messages" className="p-2.5 rounded-xl border" style={{ background: 'var(--card)', borderColor: 'var(--border)' }}>
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold">
            {conv.isGroup ? conv.title : maskUsername(conv.title, hideUsernames)}
          </h1>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            {conv.isGroup ? `Group • ${conv.participants.length} members` : 'Individual Conversation'}
          </p>
        </div>
      </div>

      <div className="nx-card p-6 text-center space-y-4">
        <div>
          <div className="text-4xl font-extrabold">{formatNumber(conv.totalMessages)}</div>
          <div className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>Total Recorded Messages</div>
        </div>
        <div className="flex h-3 rounded-full overflow-hidden gap-0.5">
          <div style={{ width: `${sentPct}%`, background: 'var(--primary)' }} />
          <div style={{ width: `${recvPct}%`, background: 'var(--secondary)' }} />
        </div>
        <div className="flex justify-between text-xs font-bold">
          <span style={{ color: 'var(--primary)' }}>Sent: {formatNumber(conv.sent)} ({sentPct}%)</span>
          <span style={{ color: 'var(--secondary)' }}>Received: {formatNumber(conv.received)} ({recvPct}%)</span>
        </div>
        <div className="flex justify-between pt-4 border-t text-xs" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
          <span>First: <strong style={{ color: 'var(--text)' }}>{formatShortDate(conv.firstMessageMs)}</strong></span>
          <span>Last: <strong style={{ color: 'var(--text)' }}>{formatShortDate(conv.lastMessageMs)}</strong></span>
        </div>
      </div>

      <TimeChartCard title="Monthly Activity" data={conv.monthlySeries} color="#8B5CF6" variant="bar" />

      {conv.topEmojis.length > 0 && (
        <div className="nx-card p-5">
          <h3 className="font-bold text-base mb-3">Emoji Statistics</h3>
          <div className="flex flex-wrap gap-2">
            {conv.topEmojis.map((em) => (
              <span key={em.name} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-bold" style={{ background: 'var(--bg-secondary)' }}>
                <span className="text-lg">{em.name}</span>
                <span style={{ color: 'var(--text-secondary)' }}>{em.count}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="nx-card p-5 space-y-4">
        <div className="flex items-center gap-2 font-bold text-sm">
          <Lock className="w-4 h-4" style={{ color: 'var(--success)' }} /> Local Message Viewer
        </div>
        <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
          Message text stays strictly in your browser and is hidden by default. Reveal only when needed.
        </p>
        <button
          onClick={() => setReveal((v) => !v)}
          className="px-5 py-2.5 rounded-xl font-bold text-xs inline-flex items-center gap-2 border cursor-pointer"
          style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border)' }}
        >
          {reveal ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          {reveal ? t('hideMessagesBtn') : t('showMessagesBtn')}
        </button>

        {reveal && (
          <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`max-w-[82%] p-3 rounded-2xl text-sm ${m.isSentByOwner ? 'ml-auto' : 'mr-auto'}`}
                style={{ background: m.isSentByOwner ? 'var(--primary-soft)' : 'var(--bg-secondary)' }}
              >
                <div className="text-[11px] font-bold mb-0.5" style={{ color: m.isSentByOwner ? 'var(--primary)' : 'var(--secondary)' }}>
                  {m.senderName}
                </div>
                <div className="whitespace-pre-wrap break-words">{m.content ?? `[${m.mediaType.toUpperCase()}]`}</div>
                <div className="text-[10px] mt-1" style={{ color: 'var(--text-muted)' }}>{formatDateTime(m.timestampMs)}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
