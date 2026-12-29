'use client';

import React, { useState } from 'react';
import { FileSpreadsheet, FileText, Lock, Printer } from 'lucide-react';
import { useDashboardData } from '@/hooks/useDashboardData';
import { useAppStore } from '@/store/useAppStore';
import { useTranslation } from '@/i18n';
import { EmptyDataCard } from '@/components/EmptyDataCard';
import {
  buildActivitySummaryCsv,
  buildFollowersCsv,
  buildMessagesStatsCsv,
  downloadCsvFile,
  openPrintablePdfReport,
  type ReportType,
} from '@/services/reports/webReportService';

const OPTIONS: { key: ReportType; title: string; desc: string }[] = [
  { key: 'activity_summary', title: 'Activity Summary', desc: 'Complete overview of all metrics & insights' },
  { key: 'weekly', title: 'Weekly Report', desc: 'Activity trends for the selected period' },
  { key: 'monthly', title: 'Monthly Report', desc: 'Month-over-month chart & highlights' },
  { key: 'yearly', title: 'Yearly Report', desc: 'Annual breakdown & streaks' },
  { key: 'followers', title: 'Followers Report', desc: 'Mutual, not-back & snapshot summary' },
  { key: 'messages', title: 'Messages Statistics', desc: 'Counts & top partners (no message text)' },
  { key: 'custom', title: 'Custom Range Report', desc: 'Uses your active dashboard date filter' },
];

export default function ReportsPage() {
  const { t } = useTranslation();
  const dateRange = useAppStore((s) => s.dateRange);
  const { analytics, dataset, isDemo } = useDashboardData();
  const [selected, setSelected] = useState<ReportType>('activity_summary');

  if (!analytics || !dataset) return <EmptyDataCard title={t('catReports')} />;
  const periodLabel = dateRange.preset === 'all' ? 'All Time' : dateRange.preset.toUpperCase();

  const handleCsv = () => {
    if (selected === 'followers') {
      downloadCsvFile(`hexora_followers_${dataset.account.username}.csv`, buildFollowersCsv(analytics.followers.notFollowingBack, 'not_following_back'));
    } else if (selected === 'messages') {
      downloadCsvFile(`hexora_messages_${dataset.account.username}.csv`, buildMessagesStatsCsv(analytics));
    } else {
      downloadCsvFile(`hexora_${selected}_${dataset.account.username}.csv`, buildActivitySummaryCsv(analytics, dataset.account.username));
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{t('catReports')}</h1>
        <p className="text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>Generate printable PDF &amp; CSV reports locally.</p>
      </div>
      <div className="flex items-center gap-2 p-3 rounded-xl text-xs font-medium" style={{ background: 'var(--success-soft)', color: 'var(--success)' }}>
        <Lock className="w-4 h-4 shrink-0" /> Private message content is excluded from all exported reports by default.
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {OPTIONS.map((o) => {
          const active = selected === o.key;
          return (
            <button
              key={o.key}
              onClick={() => setSelected(o.key)}
              className="nx-card p-4 text-left flex items-start gap-3 cursor-pointer transition-colors"
              style={{
                background: active ? 'var(--primary-soft)' : 'var(--card)',
                borderColor: active ? 'var(--primary)' : 'var(--border)',
              }}
            >
              <FileText className="w-5 h-5 mt-0.5 shrink-0" style={{ color: active ? 'var(--primary)' : 'var(--text-secondary)' }} />
              <div>
                <div className="font-bold text-sm" style={{ color: active ? 'var(--primary)' : 'var(--text)' }}>{o.title}</div>
                <div className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>{o.desc}</div>
              </div>
            </button>
          );
        })}
      </div>
      <div className="flex flex-col sm:flex-row gap-3">
        <button
          onClick={() => openPrintablePdfReport({ reportType: selected, username: dataset.account.username, periodLabel, analytics, isDemo })}
          className="nx-gradient-btn flex-1 py-3.5 rounded-xl font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <Printer className="w-4 h-4" /> Open / Save PDF Report
        </button>
        <button
          onClick={handleCsv}
          className="px-6 py-3.5 rounded-xl font-bold text-sm border inline-flex items-center justify-center gap-2 cursor-pointer"
          style={{ borderColor: 'var(--border)', background: 'var(--card)' }}
        >
          <FileSpreadsheet className="w-4 h-4" /> Download CSV
        </button>
      </div>
    </div>
  );
}
