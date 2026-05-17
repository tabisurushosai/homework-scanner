/**
 * Progress Log aggregation (T026)
 * Pure functions — no chrome dependency, fully testable.
 */

import type { HomeworkItem } from './storage';

export interface DailyStats {
  date: string;
  total: number;
  byTopic: Record<string, number>;
}

export interface ProgressSummary {
  today: DailyStats;
  last7Days: DailyStats[];
  totalAllTime: number;
  topTopic: string | null;
}

export function toLocalDateString(ts: number): string {
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function startOfLocalDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function addDays(d: Date, n: number): Date {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}

export function groupByDay(
  items: HomeworkItem[],
  now: Date = new Date(),
  days = 7,
): DailyStats[] {
  const today = startOfLocalDay(now);
  const buckets: DailyStats[] = [];
  const indexByDate = new Map<string, number>();

  for (let i = days - 1; i >= 0; i--) {
    const d = addDays(today, -i);
    const dateStr = toLocalDateString(d.getTime());
    indexByDate.set(dateStr, buckets.length);
    buckets.push({ date: dateStr, total: 0, byTopic: {} });
  }

  for (const item of items) {
    const dateStr = toLocalDateString(item.timestamp);
    const idx = indexByDate.get(dateStr);
    if (idx === undefined) continue;
    const bucket = buckets[idx];
    bucket.total += 1;
    const topic = item.topic ?? 'unknown';
    bucket.byTopic[topic] = (bucket.byTopic[topic] ?? 0) + 1;
  }

  return buckets;
}

export function summarize(
  items: HomeworkItem[],
  now: Date = new Date(),
): ProgressSummary {
  const today = groupByDay(items, now, 1)[0];
  const last7Days = groupByDay(items, now, 7);
  const totalAllTime = items.length;

  let topTopic: string | null = null;
  if (items.length > 0) {
    const counts = new Map<string, number>();
    for (const item of items) {
      const t = item.topic ?? 'unknown';
      counts.set(t, (counts.get(t) ?? 0) + 1);
    }
    let max = -1;
    for (const [topic, count] of counts) {
      if (count > max) {
        max = count;
        topTopic = topic;
      }
    }
  }

  return { today, last7Days, totalAllTime, topTopic };
}
