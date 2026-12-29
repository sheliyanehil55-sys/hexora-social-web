import type { DashboardAnalytics, FollowRecord } from '@/types/models';
import { buildCsv, formatNumber, htmlEscape } from '@/utils/format';
import { formatHourLabel, formatShortDate } from '@/utils/time';

export type ReportType =
  | 'activity_summary'
  | 'weekly'
  | 'monthly'
  | 'yearly'
  | 'followers'
  | 'messages'
  | 'custom';

export function downloadCsvFile(fileName: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName.endsWith('.csv') ? fileName : `${fileName}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function buildFollowersCsv(rows: FollowRecord[], listLabel: string): string {
  return buildCsv(
    ['List', 'Username', 'Follow Date', 'Profile URL'],
    rows.map((r) => [
      listLabel,
      r.displayUsername,
      r.timestampMs ? formatShortDate(r.timestampMs) : '',
      r.href ?? `https://instagram.com/${r.username}`,
    ])
  );
}

export function buildActivitySummaryCsv(analytics: DashboardAnalytics, username: string): string {
  const m = analytics.metrics;
  const fmt = (n: number | null) => (n === null ? 'Data unavailable' : n);
  return buildCsv(
    ['Account', 'Metric', 'Value'],
    [
      [username, 'Total Recorded Activities', analytics.totalActivities],
      [username, 'Followers', fmt(m.followers)],
      [username, 'Following', fmt(m.following)],
      [username, 'Mutual Followers', analytics.followers.mutual.length],
      [username, 'Not Following Back', analytics.followers.notFollowingBack.length],
      [username, 'Posts Liked', fmt(m.postsLiked)],
      [username, 'Comments Liked', fmt(m.commentsLiked)],
      [username, 'Comments Made', fmt(m.commentsMade)],
      [username, 'Saved Posts', fmt(m.savedPosts)],
      [username, 'Messages Sent', fmt(m.messagesSent)],
      [username, 'Messages Received', fmt(m.messagesReceived)],
      [username, 'Recorded Video Views', fmt(m.videoViews)],
      [username, 'Recorded Reels Views', fmt(m.reelsWatched)],
      [username, 'Search Activities', fmt(m.searchActivities)],
      [username, 'Posts Published', fmt(m.postsPublished)],
      [username, 'Longest Streak (Days)', analytics.longestStreak],
    ]
  );
}

export function buildMessagesStatsCsv(analytics: DashboardAnalytics): string {
  return buildCsv(
    ['Conversation', 'Type', 'Total Messages', 'Sent', 'Received', 'First Message', 'Last Message'],
    analytics.messages.topConversations.map((c) => [
      c.title,
      c.isGroup ? 'Group' : 'Individual',
      c.totalMessages,
      c.sent,
      c.received,
      c.firstMessageMs ? formatShortDate(c.firstMessageMs) : '',
      c.lastMessageMs ? formatShortDate(c.lastMessageMs) : '',
    ])
  );
}

export function generateReportHtml(params: {
  reportType: ReportType;
  username: string;
  periodLabel: string;
  analytics: DashboardAnalytics;
  isDemo: boolean;
}): string {
  const { reportType, username, periodLabel, analytics, isDemo } = params;
  const m = analytics.metrics;
  const v = (n: number | null) => (n === null ? 'Data unavailable' : formatNumber(n));

  const titleMap: Record<ReportType, string> = {
    activity_summary: 'Activity Summary Report',
    weekly: 'Weekly Analytics Report',
    monthly: 'Monthly Analytics Report',
    yearly: 'Yearly Analytics Report',
    followers: 'Followers Relationship Report',
    messages: 'Messages Statistics Report',
    custom: 'Custom Range Analytics Report',
  };

  const insightsHtml = analytics.insights
    .slice(0, 6)
    .map(
      (ins) => `<div style="border-left:3px solid #7C3AED;background:#F8FAFC;padding:10px 14px;border-radius:8px;margin-bottom:8px;">
        <div style="display:flex;justify-content:space-between;font-weight:700;font-size:13px;">
          <span>${htmlEscape(ins.title)}</span>
          <span style="color:#6D28D9;">${htmlEscape(ins.highlightValue)}</span>
        </div>
        <p style="margin:4px 0 0;font-size:12px;color:#475569;">${htmlEscape(ins.description)}</p>
      </div>`
    )
    .join('');

  return `<!doctype html>
<html>
<head><meta charset="utf-8" /><title>Nexora Social Report - @${htmlEscape(username)}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0F172A; max-width: 820px; margin: 28px auto; padding: 0 24px; }
  .hero { background: linear-gradient(135deg, #5B21B6, #3B82F6); color: #fff; padding: 26px 28px; border-radius: 16px; margin-bottom: 22px; }
  .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 24px; }
  .card { background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 12px; padding: 14px; }
  .lbl { font-size: 11px; color: #64748B; text-transform: uppercase; letter-spacing: 0.5px; }
  .val { font-size: 22px; font-weight: 800; margin-top: 4px; }
  table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 13px; }
  th, td { text-align: left; padding: 8px 10px; border-bottom: 1px solid #E2E8F0; }
  th { background: #F1F5F9; }
  .note { margin-top: 22px; padding: 12px 14px; background: #FFFBEB; border: 1px solid #FDE68A; color: #92400E; border-radius: 10px; font-size: 12px; }
  @media print { .no-print { display: none; } }
</style></head>
<body>
  <div class="no-print" style="text-align:right;margin-bottom:14px;">
    <button onclick="window.print()" style="background:#7C3AED;color:#fff;border:0;padding:10px 18px;border-radius:10px;font-weight:700;cursor:pointer;">Save / Print PDF</button>
  </div>
  <div class="hero">
    <div style="font-size:11px;letter-spacing:1.4px;text-transform:uppercase;opacity:.85;font-weight:700;">Nexora Social • Local Instagram Analytics ${isDemo ? '(DEMO DATA)' : ''}</div>
    <h1 style="margin:6px 0 4px;font-size:26px;">${htmlEscape(titleMap[reportType])}</h1>
    <div style="font-size:13px;opacity:.9;">@${htmlEscape(username)} • Period: ${htmlEscape(periodLabel)} • Generated ${htmlEscape(formatShortDate(Date.now()))}</div>
  </div>
  <div class="grid">
    <div class="card"><div class="lbl">Total Activities</div><div class="val">${formatNumber(analytics.totalActivities)}</div></div>
    <div class="card"><div class="lbl">Followers</div><div class="val">${v(m.followers)}</div></div>
    <div class="card"><div class="lbl">Following</div><div class="val">${v(m.following)}</div></div>
    <div class="card"><div class="lbl">Posts Liked</div><div class="val">${v(m.postsLiked)}</div></div>
    <div class="card"><div class="lbl">Comments Made</div><div class="val">${v(m.commentsMade)}</div></div>
    <div class="card"><div class="lbl">Saved Posts</div><div class="val">${v(m.savedPosts)}</div></div>
    <div class="card"><div class="lbl">Messages Sent</div><div class="val">${v(m.messagesSent)}</div></div>
    <div class="card"><div class="lbl">Messages Received</div><div class="val">${v(m.messagesReceived)}</div></div>
    <div class="card"><div class="lbl">Peak Hour</div><div class="val">${analytics.mostActiveHour !== null ? formatHourLabel(analytics.mostActiveHour) : '—'}</div></div>
  </div>
  ${
    analytics.messages.topPartners.length > 0
      ? `<h2 style="font-size:16px;margin-bottom:6px;">Top Individual Conversations (Content Excluded)</h2>
         <table><thead><tr><th>Partner</th><th>Total</th><th>Sent</th><th>Received</th></tr></thead><tbody>
         ${analytics.messages.topPartners.slice(0, 8).map((c) => `<tr><td>${htmlEscape(c.title)}</td><td>${formatNumber(c.totalMessages)}</td><td>${formatNumber(c.sent)}</td><td>${formatNumber(c.received)}</td></tr>`).join('')}
         </tbody></table>`
      : ''
  }
  ${insightsHtml ? `<h2 style="font-size:16px;margin:22px 0 10px;">Data-Backed Insights</h2>${insightsHtml}` : ''}
  <div class="note"><strong>Privacy Note:</strong> Private message contents are excluded by default. All analytics were generated 100% locally in your browser without uploading data to any server.</div>
</body></html>`;
}

export function openPrintablePdfReport(params: {
  reportType: ReportType;
  username: string;
  periodLabel: string;
  analytics: DashboardAnalytics;
  isDemo: boolean;
}): void {
  const html = generateReportHtml(params);
  const win = window.open('', '_blank', 'width=920,height=720');
  if (!win) return;
  win.document.open();
  win.document.write(html);
  win.document.close();
}
