// Smoke test for parent-export (T030).
// Run with: node tests/parent-export.test.mjs
//
// Imports the pure module directly. Node 23.6+ strips TS types natively.

import { toRows, rowsToCsv } from '../src/parent-export.ts';

let failed = 0;
let total = 0;

function check(label, cond, detail = '') {
  total++;
  const ok = !!cond;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? '  — ' + detail : ''}`);
  if (!ok) failed++;
}

// Fix "now" to a known local date for deterministic range filtering.
// 2026-05-18 noon local.
const NOW = new Date(2026, 4, 18, 12, 0, 0);

function tsAt(year, monthZeroBased, day, hour = 12, min = 0) {
  return new Date(year, monthZeroBased, day, hour, min, 0).getTime();
}

// --- toRows: empty input ---
{
  const rows = toRows([], 'all', NOW);
  check('empty: rows.length === 0', rows.length === 0);
}

// --- toRows: range "all" returns everything, sorted oldest -> newest ---
{
  const items = [
    { id: 'b', timestamp: tsAt(2026, 4, 18, 10, 30), topic: 'math', ocrText: 'q1', hint: 'h1' },
    { id: 'a', timestamp: tsAt(2025, 0, 1, 9, 0), topic: 'japanese', ocrText: 'q0', hint: 'h0' },
    { id: 'c', timestamp: tsAt(2026, 4, 18, 14, 5), topic: 'science', ocrText: 'q2', hint: 'h2' },
  ];
  const rows = toRows(items, 'all', NOW);
  check('all: rows.length === 3', rows.length === 3, `got ${rows.length}`);
  check('all: sorted oldest first', rows[0].date === '2025-01-01', `got ${rows[0].date}`);
  check('all: middle row date', rows[1].date === '2026-05-18' && rows[1].time === '10:30',
    `${rows[1].date} ${rows[1].time}`);
  check('all: newest last', rows[2].time === '14:05', `got ${rows[2].time}`);
  check('all: topic preserved', rows[1].topic === 'math');
}

// --- toRows: 7d window includes today but excludes 8-day-old ---
{
  const items = [
    { id: 'old', timestamp: tsAt(2026, 4, 10), topic: 'math', ocrText: 'old', hint: 'oldhint' }, // 8 days before
    { id: 'edge', timestamp: tsAt(2026, 4, 12), topic: 'math', ocrText: 'edge', hint: 'h' }, // 6 days before — in window
    { id: 'today', timestamp: tsAt(2026, 4, 18), topic: 'science', ocrText: 'today', hint: 'h' },
  ];
  const rows = toRows(items, '7d', NOW);
  check('7d: rows.length === 2', rows.length === 2, `got ${rows.length}`);
  check('7d: 8-day-old excluded', !rows.some((r) => r.ocrText === 'old'));
  check('7d: 6-day-old included', rows.some((r) => r.date === '2026-05-12'));
  check('7d: today included', rows.some((r) => r.date === '2026-05-18'));
}

// --- toRows: 30d window ---
{
  const items = [
    { id: 'far', timestamp: tsAt(2026, 3, 1), topic: 'math', ocrText: 'far', hint: '' }, // way outside 30d
    { id: 'in', timestamp: tsAt(2026, 4, 1), topic: 'math', ocrText: 'in', hint: '' }, // 17 days before NOW — in window
    { id: 'today', timestamp: tsAt(2026, 4, 18), topic: 'math', ocrText: 'today', hint: '' },
  ];
  const rows = toRows(items, '30d', NOW);
  check('30d: rows.length === 2', rows.length === 2, `got ${rows.length}`);
  check('30d: far excluded', !rows.some((r) => r.ocrText === 'far'));
}

// --- toRows: missing topic / hint / ocrText defaults ---
{
  const items = [
    { id: 'sparse', timestamp: tsAt(2026, 4, 18) }, // no topic, no ocrText, no hint
  ];
  const rows = toRows(items, 'all', NOW);
  check('sparse: topic defaults to "unknown"', rows[0].topic === 'unknown', `got ${rows[0].topic}`);
  check('sparse: ocrText defaults to ""', rows[0].ocrText === '', `got "${rows[0].ocrText}"`);
  check('sparse: hint defaults to ""', rows[0].hint === '', `got "${rows[0].hint}"`);
}

// --- toRows: truncation of long ocr/hint, newlines normalized ---
{
  const longOcr = 'a'.repeat(600);
  const longHint = 'b'.repeat(400);
  const items = [
    {
      id: 'long',
      timestamp: tsAt(2026, 4, 18),
      ocrText: longOcr,
      hint: longHint,
      topic: 'math',
    },
    {
      id: 'multiline',
      timestamp: tsAt(2026, 4, 18, 13),
      ocrText: 'line1\nline2\rline3',
      hint: 'h\r\nh2',
      topic: 'math',
    },
  ];
  const rows = toRows(items, 'all', NOW);
  // 500 chars + ellipsis "…"
  check('truncate: ocrText length === 501', rows[0].ocrText.length === 501, `got ${rows[0].ocrText.length}`);
  check('truncate: ocrText ends with …', rows[0].ocrText.endsWith('…'));
  check('truncate: hint length === 301', rows[0].hint.length === 301, `got ${rows[0].hint.length}`);
  check('truncate: hint ends with …', rows[0].hint.endsWith('…'));
  check('normalize: newlines become spaces in ocrText',
    rows[1].ocrText === 'line1 line2 line3', `got "${rows[1].ocrText}"`);
  check('normalize: newlines become spaces in hint',
    rows[1].hint === 'h h2', `got "${rows[1].hint}"`);
}

// --- rowsToCsv: header + BOM + CRLF ---
{
  const csv = rowsToCsv([]);
  check('csv: starts with BOM', csv.charCodeAt(0) === 0xfeff);
  // After BOM, the next bytes should be the header
  check('csv: header present', csv.slice(1) === 'date,time,topic,ocr_text,hint',
    `got "${csv.slice(1)}"`);
}

// --- rowsToCsv: escaping ---
{
  const rows = [
    {
      date: '2026-05-18',
      time: '12:00',
      topic: 'math',
      ocrText: 'has, comma',
      hint: 'has "quote"',
    },
    {
      date: '2026-05-18',
      time: '13:00',
      topic: 'plain',
      ocrText: 'plain',
      hint: 'plain',
    },
  ];
  const csv = rowsToCsv(rows);
  const lines = csv.slice(1).split('\r\n'); // strip BOM, split on CRLF
  check('escape: 3 lines (header + 2 rows)', lines.length === 3, `got ${lines.length}`);
  check('escape: comma field quoted', lines[1].includes('"has, comma"'),
    `line: ${lines[1]}`);
  check('escape: quote doubled inside quoted field', lines[1].includes('"has ""quote"""'),
    `line: ${lines[1]}`);
  check('escape: plain row unquoted',
    lines[2] === '2026-05-18,13:00,plain,plain,plain', `line: ${lines[2]}`);
}

// --- rowsToCsv: empty rows still produces header line ---
{
  const csv = rowsToCsv([]);
  // BOM + header, no trailing CRLF
  check('csv: empty rows produces single header line',
    csv === '﻿date,time,topic,ocr_text,hint',
    `len=${csv.length}`);
}

console.log('---');
console.log(`${total - failed}/${total} passed`);
process.exit(failed === 0 ? 0 : 1);
