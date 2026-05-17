/**
 * Parent Export (T029)
 * CSV export of homework log for parents / educators.
 * Pure functions (toRows, rowsToCsv) are chrome-free and testable in Node.
 */

import type { HomeworkItem } from './storage';
import { toLocalDateString } from './progress-log.ts';

export interface ExportRow {
  date: string;
  time: string;
  topic: string;
  ocrText: string;
  hint: string;
}

export type ExportRange = '7d' | '30d' | 'all';

const OCR_MAX_LEN = 500;
const HINT_MAX_LEN = 300;
const BOM = '﻿';
const CSV_HEADER = 'date,time,topic,ocr_text,hint';

function toLocalTimeString(ts: number): string {
  const d = new Date(ts);
  const h = String(d.getHours()).padStart(2, '0');
  const m = String(d.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

function startOfLocalDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function truncate(s: string, max: number): string {
  const normalized = s.replace(/[\r\n]+/g, ' ');
  if (normalized.length <= max) return normalized;
  return normalized.slice(0, max) + '…';
}

function rangeStartTs(range: ExportRange, now: Date): number | null {
  if (range === 'all') return null;
  const days = range === '7d' ? 7 : 30;
  const today = startOfLocalDay(now);
  const start = new Date(today);
  start.setDate(start.getDate() - (days - 1));
  return start.getTime();
}

export function toRows(
  items: HomeworkItem[],
  range: ExportRange,
  now: Date = new Date(),
): ExportRow[] {
  const startTs = rangeStartTs(range, now);
  const filtered = startTs === null
    ? items.slice()
    : items.filter((it) => it.timestamp >= startTs);
  filtered.sort((a, b) => a.timestamp - b.timestamp);
  return filtered.map((it) => ({
    date: toLocalDateString(it.timestamp),
    time: toLocalTimeString(it.timestamp),
    topic: it.topic ?? 'unknown',
    ocrText: truncate(it.ocrText ?? '', OCR_MAX_LEN),
    hint: truncate(it.hint ?? '', HINT_MAX_LEN),
  }));
}

function escapeCsvField(field: string): string {
  if (/[",\r\n]/.test(field)) {
    return '"' + field.replace(/"/g, '""') + '"';
  }
  return field;
}

export function rowsToCsv(rows: ExportRow[]): string {
  const lines: string[] = [CSV_HEADER];
  for (const r of rows) {
    lines.push(
      [r.date, r.time, r.topic, r.ocrText, r.hint]
        .map(escapeCsvField)
        .join(','),
    );
  }
  return BOM + lines.join('\r\n');
}

export async function downloadCsv(csv: string, filename: string): Promise<void> {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  try {
    await new Promise<void>((resolve, reject) => {
      chrome.downloads.download(
        { url, filename, saveAs: true },
        (downloadId) => {
          const err = chrome.runtime.lastError;
          if (err || downloadId === undefined) {
            reject(new Error(err?.message ?? 'download failed'));
          } else {
            resolve();
          }
        },
      );
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}
