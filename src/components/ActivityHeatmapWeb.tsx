'use client';

import React, { useMemo, useState } from 'react';
import { Bookmark, Heart, MessageCircle, MessageSquare, PlayCircle, Search, X } from 'lucide-react';
import type { DayActivityBreakdown } from '@/types/models';
import { useAppStore } from '@/store/useAppStore';
import { darkHeatmap, lightHeatmap, categoryColors } from '@/theme/tokens';
import { formatShortDate, getLocalDateKey } from '@/utils/time';

export function ActivityHeatmapWeb({
  title,
  days,
  endDateMs,
  weeks = 28,
}: {
  title: string;
  days: Record<string, DayActivityBreakdown>;
  endDateMs?: number | null;
  weeks?: number;
}) {
  const themeMode = useAppStore((s) => s.themeMode);
  const levels = themeMode === 'light' ? lightHeatmap : darkHeatmap;
  const [selected, setSelected] = useState<DayActivityBreakdown | null>(null);

  const { cols, maxVal } = useMemo(() => {
    const end = endDateMs ? new Date(endDateMs) : new Date();
    end.setHours(12, 0, 0, 0);
    const offsetToSat = 6 - end.getDay();
    const lastSat = new Date(end.getTime() + offsetToSat * 86400000);
    const start = new Date(lastSat.getTime() - (weeks * 7 - 1) * 86400000);
    let max = 0;
    const grid: DayActivityBreakdown[][] = [];
    for (let w = 0; w < weeks; w++) {
      const col: DayActivityBreakdown[] = [];
      for (let d = 0; d < 7; d++) {
        const dt = new Date(start.getTime() + (w * 7 + d) * 86400000);
        const key = getLocalDateKey(dt.getTime());
        const cell = days[key] ?? {
          dateKey: key,
          total: 0,
          likes: 0,
          comments: 0,
          messages: 0,
          searches: 0,
          saved: 0,
          videoViews: 0,
          other: 0,
          inCoverage: false,
        };
        if (cell.total > max) max = cell.total;
        col.push(cell);
      }
      grid.push(col);
    }
    return { cols: grid, maxVal: Math.max(max, 1) };
  }, [days, endDateMs, weeks]);

  const cellBg = (c: DayActivityBreakdown) => {
    if (!c.inCoverage && c.total === 0) return 'var(--heatmap-out)';
    if (c.total === 0) return levels[0];
    const r = c.total / maxVal;
    if (r < 0.25) return levels[1];
    if (r < 0.5) return levels[2];
    if (r < 0.78) return levels[3];
    return levels[4];
  };

  return (
    <div className="nx-card p-5">
      <div className="mb-3">
        <h3 className="font-bold text-base">{title}</h3>
        <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
          Click any square to inspect recorded daily activity.
        </p>
      </div>
      <div className="overflow-x-auto pb-2 scrollbar-none">
        <div className="inline-flex gap-1.5">
          {cols.map((col, ci) => (
            <div key={ci} className="flex flex-col gap-1.5">
              {col.map((cell) => (
                <button
                  key={cell.dateKey}
                  onClick={() => setSelected(cell)}
                  title={`${cell.dateKey}: ${cell.total} events`}
                  className="w-3.5 h-3.5 rounded-[4px] transition-transform hover:scale-125 cursor-pointer"
                  style={{
                    background: cellBg(cell),
                    border: !cell.inCoverage && cell.total === 0 ? '1px solid var(--border-subtle)' : 'none',
                  }}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="flex items-center justify-between mt-3 text-[11px]" style={{ color: 'var(--text-muted)' }}>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-[3px] border" style={{ background: 'var(--heatmap-out)', borderColor: 'var(--border)' }} />
          Outside coverage
        </span>
        <span className="flex items-center gap-1">
          Less
          {levels.map((l, i) => (
            <span key={i} className="w-3 h-3 rounded-[3px]" style={{ background: l }} />
          ))}
          More
        </span>
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={() => setSelected(null)}>
          <div className="nx-card p-6 w-full max-w-md shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between mb-4">
              <div>
                <h4 className="font-bold text-lg">{formatShortDate(new Date(`${selected.dateKey}T12:00:00`).getTime())}</h4>
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  {!selected.inCoverage && selected.total === 0
                    ? 'Outside imported export coverage'
                    : `${selected.total} recorded activities`}
                </p>
              </div>
              <button onClick={() => setSelected(null)} className="p-1.5 rounded-lg cursor-pointer" style={{ background: 'var(--bg-secondary)' }}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: 'Likes', val: selected.likes, color: categoryColors.likes, icon: Heart },
                { label: 'Comments', val: selected.comments, color: categoryColors.comments, icon: MessageSquare },
                { label: 'Messages', val: selected.messages, color: categoryColors.messages, icon: MessageCircle },
                { label: 'Searches', val: selected.searches, color: categoryColors.searches, icon: Search },
                { label: 'Saved', val: selected.saved, color: categoryColors.saved, icon: Bookmark },
                { label: 'Video Views', val: selected.videoViews, color: categoryColors.videos, icon: PlayCircle },
              ].map((r) => {
                const Icon = r.icon;
                return (
                  <div key={r.label} className="flex items-center gap-3 p-3 rounded-xl" style={{ background: 'var(--bg-secondary)' }}>
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: `${r.color}20`, color: r.color }}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>{r.label}</div>
                      <div className="font-bold text-base">{r.val}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
