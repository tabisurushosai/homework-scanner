// Smoke test for hint detection rules (T021).
// Run with: node tests/hint.test.mjs
//
// Imports the pure detector module directly (no chrome dependency).
// Node 23.6+ strips TypeScript types natively, so the .ts import works.

import { detectProblemType, templateKey } from '../src/hint-detector.ts';

const cases = [
  { input: '12 + 7 = ?', expectedType: 'arithmetic_add' },
  { input: '20 - 5', expectedType: 'arithmetic_sub' },
  { input: '6 × 4', expectedType: 'arithmetic_mul' },
  { input: '12 ÷ 3', expectedType: 'arithmetic_div' },
  { input: '8 * 9', expectedType: 'arithmetic_mul' },
  { input: '15 / 5', expectedType: 'arithmetic_div' },
  { input: '次の漢字の読みを書きなさい。学校', expectedType: 'kanji' },
  { input: 'apple', expectedType: 'english_word' },
  {
    input:
      'むかしむかし、あるところに、おじいさんとおばあさんが住んでいました。あるとき、川で大きな桃が流れてきました。',
    expectedType: 'reading',
  },
  { input: '', expectedType: 'unknown' },
  { input: '???', expectedType: 'unknown' },
];

let failed = 0;
for (const c of cases) {
  const r = detectProblemType(c.input);
  const ok = r.type === c.expectedType;
  console.log(
    `${ok ? 'PASS' : 'FAIL'}  "${c.input.slice(0, 40)}"  ->  ${r.type} ` +
      `(expected ${c.expectedType}, conf=${r.confidence}, key=${templateKey(r.type)})`,
  );
  if (!ok) failed++;
}

console.log('---');
console.log(`${cases.length - failed}/${cases.length} passed`);
process.exit(failed === 0 ? 0 : 1);
