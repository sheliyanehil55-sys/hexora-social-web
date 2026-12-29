'use client';

import React, { useState } from 'react';
import { CalendarDays, X } from 'lucide-react';
import type { DateRangePreset } from '@/types/models';
import { useAppStore } from '@/store/useAppStore';
import { useTranslation } from '@/i18n';

const PRESETS: { key: DateRangePreset; labelKey: 'rangeAll' | 'rangeToday' | 'range7d' | 'range30d' | 'range90d' | 'rangeYear' | 'rangeCustom' }[] = [
  { key: 'all', labelKey: 'rangeAll' },
  { key: 'today', labelKey: 'rangeToday' },
  { key: '7d', labelKey: 'range7d' },
  { key: '30d', labelKey: 'range30d' },
  { key: '90d', labelKey: 'range90d' },
  { key: 'year', labelKey: 'rangeYear' },
  { key: 'custom', labelKey: 'rangeCustom' },
];

export function DateRangeBar() {
  const dateRange = useAppStore((s) => s.dateRange);
  const setDateRangePreset = useAppStore((s) => s.setDateRangePreset);
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [start, setStart] = useState('2026-01-01');
  const [end, setEnd] = useState(new Date().toISOString().slice(0, 10));

  return (
    <>
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
        {PRESETS.map((p) => {
          const active = dateRange.preset === p.key;
          return (
            <button
              key={p.key}
              onClick={() => (p.key === 'custom' ? setOpen(true) : setDateRangePreset(p.key))}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold border whitespace-nowrap cursor-pointer transition-colors"
              style={{
                background: active ? 'var(--primary)' : 'var(--card)',
                borderColor: active ? 'var(--primary)' : 'var(--border)',
                color: active ? '#FFFFFF' : 'var(--text-secondary)',
              }}
            >
              {p.key === 'custom' && <CalendarDays className="w-3.5 h-3.5" />}
              {t(p.labelKey)}
            </button>
          );
        })}
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={() => setOpen(false)}>
          <div className="nx-card p-6 w-full max-w-sm space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-lg">Custom Date Range</h4>
              <button onClick={() => setOpen(false)} className="p-1.5 rounded-lg cursor-pointer" style={{ background: 'var(--bg-secondary)' }}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              Start Date
              <input
                type="date"
                value={start}
                onChange={(e) => setStart(e.target.value)}
                className="mt-1 w-full px-3 py-2.5 rounded-xl border text-sm"
                style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border)', color: 'var(--text)' }}
              />
            </label>
            <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              End Date
              <input
                type="date"
                value={end}
                onChange={(e) => setEnd(e.target.value)}
                className="mt-1 w-full px-3 py-2.5 rounded-xl border text-sm"
                style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border)', color: 'var(--text)' }}
              />
            </label>
            <button
              onClick={() => {
                const s = Date.parse(`${start}T00:00:00`);
                const e = Date.parse(`${end}T23:59:59`);
                if (!Number.isNaN(s) && !Number.isNaN(e) && e >= s) {
                  setDateRangePreset('custom', s, e);
                  setOpen(false);
                }
              }}
              className="nx-gradient-btn w-full py-3 rounded-xl font-semibold text-sm cursor-pointer"
            >
              Apply Range
            </button>
          </div>
        </div>
      )}
    </>
  );
}
