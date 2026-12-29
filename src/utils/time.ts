import {
  eachDayOfInterval,
  endOfDay,
  format,
  startOfDay,
  startOfYear,
  subDays,
} from 'date-fns';
import type { DateRange, DateRangePreset } from '@/types/models';

const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Converts Unix seconds, Unix milliseconds, or ISO date string to epoch ms.
 * Returns null when invalid or out of reasonable Instagram range (2010 - 2035).
 */
export function toTimestampMs(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  let num: number;
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw <= 0) return null;
    // Heuristic: < 1e11 is seconds (~year 5138 in sec), >= 1e11 is ms
    num = raw < 1e11 ? Math.round(raw * 1000) : Math.round(raw);
  } else if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    if (/^\d+$/.test(trimmed)) {
      const parsed = Number(trimmed);
      if (!Number.isFinite(parsed) || parsed <= 0) return null;
      num = parsed < 1e11 ? Math.round(parsed * 1000) : Math.round(parsed);
    } else {
      const parsed = Date.parse(trimmed);
      if (Number.isNaN(parsed)) return null;
      num = parsed;
    }
  } else {
    return null;
  }
  const minValid = Date.UTC(2009, 0, 1);
  const maxValid = Date.UTC(2040, 0, 1);
  if (num < minValid || num > maxValid) return null;
  return num;
}

export function getLocalDateKey(ms: number): string {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getLocalMonthKey(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function getLocalHour(ms: number): number {
  return new Date(ms).getHours();
}

export function getLocalWeekday(ms: number): number {
  return new Date(ms).getDay();
}

export function getWeekdayName(dayIndex: number): string {
  return WEEKDAY_NAMES[((dayIndex % 7) + 7) % 7];
}

export function getMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-');
  const idx = Number(m) - 1;
  if (Number.isNaN(idx) || idx < 0 || idx > 11) return monthKey;
  return `${MONTH_NAMES[idx]} ${y.slice(2)}`;
}

export function formatHourLabel(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  if (h === 0) return '12 AM';
  if (h === 12) return '12 PM';
  return h < 12 ? `${h} AM` : `${h - 12} PM`;
}

export function formatShortDate(ms: number | null | undefined): string {
  if (!ms) return '—';
  try {
    return format(new Date(ms), 'MMM d, yyyy');
  } catch {
    return '—';
  }
}

export function formatDateTime(ms: number | null | undefined): string {
  if (!ms) return '—';
  try {
    return format(new Date(ms), 'MMM d, yyyy • h:mm a');
  } catch {
    return '—';
  }
}

export function buildDateRange(
  preset: DateRangePreset,
  anchorMs: number = Date.now(),
  customStart?: number | null,
  customEnd?: number | null
): DateRange {
  const anchor = new Date(anchorMs);
  const end = endOfDay(anchor).getTime();

  switch (preset) {
    case 'today':
      return { preset, startMs: startOfDay(anchor).getTime(), endMs: end };
    case '7d':
      return { preset, startMs: startOfDay(subDays(anchor, 6)).getTime(), endMs: end };
    case '30d':
      return { preset, startMs: startOfDay(subDays(anchor, 29)).getTime(), endMs: end };
    case '90d':
      return { preset, startMs: startOfDay(subDays(anchor, 89)).getTime(), endMs: end };
    case 'year':
      return { preset, startMs: startOfYear(anchor).getTime(), endMs: end };
    case 'custom':
      return {
        preset,
        startMs: customStart ? startOfDay(new Date(customStart)).getTime() : null,
        endMs: customEnd ? endOfDay(new Date(customEnd)).getTime() : null,
      };
    case 'all':
    default:
      return { preset: 'all', startMs: null, endMs: null };
  }
}

export function isInRange(ms: number, range: DateRange): boolean {
  if (range.startMs !== null && ms < range.startMs) return false;
  if (range.endMs !== null && ms > range.endMs) return false;
  return true;
}

export function computeStreaks(activeDateKeys: Set<string>, referenceEndMs?: number | null): {
  longest: number;
  current: number;
} {
  if (activeDateKeys.size === 0) return { longest: 0, current: 0 };

  const sorted = Array.from(activeDateKeys).sort();
  let longest = 1;
  let run = 1;

  for (let i = 1; i < sorted.length; i++) {
    const prev = new Date(`${sorted[i - 1]}T12:00:00`);
    const curr = new Date(`${sorted[i]}T12:00:00`);
    const diffDays = Math.round((curr.getTime() - prev.getTime()) / 86400000);
    if (diffDays === 1) {
      run++;
      if (run > longest) longest = run;
    } else if (diffDays > 1) {
      run = 1;
    }
  }

  let current = 0;
  const endDate = referenceEndMs ? new Date(referenceEndMs) : new Date(`${sorted[sorted.length - 1]}T12:00:00`);
  let cursor = startOfDay(endDate);
  // Allow streak ending today or yesterday
  if (!activeDateKeys.has(getLocalDateKey(cursor.getTime()))) {
    cursor = subDays(cursor, 1);
  }
  while (activeDateKeys.has(getLocalDateKey(cursor.getTime()))) {
    current++;
    cursor = subDays(cursor, 1);
  }

  return { longest, current };
}

export function getDateKeysBetween(startMs: number, endMs: number): string[] {
  if (endMs < startMs) return [];
  try {
    return eachDayOfInterval({
      start: startOfDay(new Date(startMs)),
      end: startOfDay(new Date(endMs)),
    }).map((d) => getLocalDateKey(d.getTime()));
  } catch {
    return [];
  }
}

export function getGreetingKey(): 'morning' | 'afternoon' | 'evening' {
  const h = new Date().getHours();
  if (h < 12) return 'morning';
  if (h < 17) return 'afternoon';
  return 'evening';
}
