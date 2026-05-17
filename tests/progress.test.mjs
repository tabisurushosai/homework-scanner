// Smoke test for progress-log aggregation (T027).
// Run with: node tests/progress.test.mjs
//
// Imports the pure module directly (no chrome dependency).
// Node 23.6+ strips TypeScript types natively, so the .ts import works.

import { summarize, groupByDay, toLocalDateString } from '../src/progress-log.ts';

let failed = 0;
let total = 0;

function check(label, cond, detail = '') {
  total++;
  const ok = !!cond;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? '  — ' + detail : ''}`);
  if (!ok) failed++;
}

// Fix "now" to a known local date so the test is deterministic across timezones.
// 2026-05-18 noon local — picking noon avoids any DST/midnight edge weirdness.
const NOW = new Date(2026, 4, 18, 12, 0, 0);

function tsAtNoon(year, monthZeroBased, day) {
  return new Date(year, monthZeroBased, day, 12, 0, 0).getTime();
}

// --- toLocalDateString ---
{
  const s = toLocalDateString(tsAtNoon(2026, 4, 18));
  check('toLocalDateString returns YYYY-MM-DD', s === '2026-05-18', `got "${s}"`);

  const s2 = toLocalDateString(tsAtNoon(2026, 0, 3));
  check('toLocalDateString zero-pads month and day', s2 === '2026-01-03', `got "${s2}"`);
}

// --- empty items ---
{
  const s = summarize([], NOW);
  check('empty: today.total === 0', s.today.total === 0);
  check('empty: last7Days.length === 7', s.last7Days.length === 7, `got ${s.last7Days.length}`);
  check('empty: totalAllTime === 0', s.totalAllTime === 0);
  check('empty: topTopic === null', s.topTopic === null);
  // every day bucket should be initialised with total=0 and empty byTopic
  const allZero = s.last7Days.every(
    (d) => d.total === 0 && Object.keys(d.byTopic).length === 0,
  );
  check('empty: all 7 day buckets are zero', allZero);
  // dates should be old -> new
  const dates = s.last7Days.map((d) => d.date);
  const sorted = [...dates].sort();
  check('empty: last7Days ordered oldest->newest', JSON.stringify(dates) === JSON.stringify(sorted));
  check('empty: last day === today', dates[dates.length - 1] === '2026-05-18');
}

// --- same-day aggregation ---
{
  const items = [
    { id: 'a', timestamp: tsAtNoon(2026, 4, 18), topic: 'math' },
    { id: 'b', timestamp: tsAtNoon(2026, 4, 18), topic: 'math' },
    { id: 'c', timestamp: tsAtNoon(2026, 4, 18), topic: 'japanese' },
  ];
  const s = summarize(items, NOW);
  check('same-day: today.total === 3', s.today.total === 3, `got ${s.today.total}`);
  check('same-day: byTopic.math === 2', s.today.byTopic.math === 2);
  check('same-day: byTopic.japanese === 1', s.today.byTopic.japanese === 1);
  check('same-day: totalAllTime === 3', s.totalAllTime === 3);
  check('same-day: topTopic === math', s.topTopic === 'math', `got ${s.topTopic}`);
}

// --- 8-day-old item excluded from last7Days but counted in totalAllTime ---
{
  const items = [
    { id: 'old', timestamp: tsAtNoon(2026, 4, 10), topic: 'math' }, // 8 days before NOW
    { id: 'today', timestamp: tsAtNoon(2026, 4, 18), topic: 'science' },
  ];
  const s = summarize(items, NOW);
  check('old-item: today.total === 1', s.today.total === 1);
  check(
    'old-item: last7Days has 7 buckets',
    s.last7Days.length === 7,
    `got ${s.last7Days.length}`,
  );
  const sumLast7 = s.last7Days.reduce((acc, d) => acc + d.total, 0);
  check('old-item: 8-day-old excluded from last7Days', sumLast7 === 1, `sumLast7=${sumLast7}`);
  check('old-item: totalAllTime === 2', s.totalAllTime === 2);
  // 2026-05-10 must not appear in the last7Days bucket list
  const dates = s.last7Days.map((d) => d.date);
  check('old-item: 2026-05-10 not in last7Days', !dates.includes('2026-05-10'));
  check('old-item: 2026-05-12 is in last7Days', dates.includes('2026-05-12'));
}

// --- topic undefined falls into "unknown" ---
{
  const items = [
    { id: 'a', timestamp: tsAtNoon(2026, 4, 18) },
    { id: 'b', timestamp: tsAtNoon(2026, 4, 18), topic: undefined },
  ];
  const s = summarize(items, NOW);
  check('unknown: byTopic.unknown === 2', s.today.byTopic.unknown === 2, JSON.stringify(s.today.byTopic));
  check('unknown: topTopic === unknown', s.topTopic === 'unknown');
}

// --- groupByDay custom days ---
{
  const items = [
    { id: 'a', timestamp: tsAtNoon(2026, 4, 17), topic: 'math' },
    { id: 'b', timestamp: tsAtNoon(2026, 4, 18), topic: 'math' },
  ];
  const buckets = groupByDay(items, NOW, 3);
  check('groupByDay: 3-day window returns 3 buckets', buckets.length === 3);
  check('groupByDay: newest bucket is today', buckets[2].date === '2026-05-18');
  check('groupByDay: yesterday total === 1', buckets[1].total === 1);
  check('groupByDay: today total === 1', buckets[2].total === 1);
  check('groupByDay: 2 days ago total === 0', buckets[0].total === 0);
}

console.log('---');
console.log(`${total - failed}/${total} passed`);
process.exit(failed === 0 ? 0 : 1);
