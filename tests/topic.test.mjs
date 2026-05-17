// Smoke test for topic detection rules (T024).
// Run with: node tests/topic.test.mjs
//
// Imports the pure detector module directly (no chrome dependency).
// Node 23.6+ strips TypeScript types natively, so the .ts import works.

import { detectTopic, topicMessageKey } from '../src/topic-detector.ts';

const cases = [
  // problem-type mapping
  { input: '12 + 7', problemType: 'arithmetic_add', expected: 'math', expectedSource: 'problem-type' },
  { input: '20 - 5', problemType: 'arithmetic_sub', expected: 'math', expectedSource: 'problem-type' },
  { input: '6 × 4', problemType: 'arithmetic_mul', expected: 'math', expectedSource: 'problem-type' },
  { input: '12 ÷ 3', problemType: 'arithmetic_div', expected: 'math', expectedSource: 'problem-type' },
  { input: '学校', problemType: 'kanji', expected: 'japanese', expectedSource: 'problem-type' },
  { input: 'apple', problemType: 'english_word', expected: 'english', expectedSource: 'problem-type' },
  { input: '長い文章...', problemType: 'reading', expected: 'japanese', expectedSource: 'problem-type' },

  // keyword strong rules
  { input: '次の算数の問題を解きなさい', expected: 'math', expectedSource: 'keyword' },
  { input: 'Solve the following math problem', expected: 'math', expectedSource: 'keyword' },
  { input: '理科の宿題です', expected: 'science', expectedSource: 'keyword' },
  { input: 'science homework', expected: 'science', expectedSource: 'keyword' },
  { input: '社会のテスト', expected: 'social', expectedSource: 'keyword' },
  { input: '英語のリスニング', expected: 'english', expectedSource: 'keyword' },
  { input: '国語の読解問題', expected: 'japanese', expectedSource: 'keyword' },

  // keyword weak rules
  { input: '実験の結果を観察した', expected: 'science', expectedSource: 'keyword' },
  { input: '江戸時代の文化について', expected: 'social', expectedSource: 'keyword' },

  // fallback: ascii short -> english
  { input: 'banana', expected: 'english', expectedSource: 'keyword' },

  // unknown/empty
  { input: '', expected: 'unknown', expectedSource: 'fallback' },
  { input: '   ', expected: 'unknown', expectedSource: 'fallback' },

  // problem-type "unknown" -> fall through to keyword/fallback
  { input: '12 + 7 = ?', problemType: 'unknown', expected: 'math', expectedSource: 'keyword' },
];

let failed = 0;
for (const c of cases) {
  const r = detectTopic(c.input, c.problemType);
  const topicOk = r.topic === c.expected;
  const sourceOk = c.expectedSource ? r.source === c.expectedSource : true;
  const ok = topicOk && sourceOk;
  console.log(
    `${ok ? 'PASS' : 'FAIL'}  "${c.input.slice(0, 40)}" pt=${c.problemType ?? '-'}  ->  ` +
      `${r.topic}/${r.source} conf=${r.confidence} ` +
      `(expected ${c.expected}/${c.expectedSource ?? '*'}, key=${topicMessageKey(r.topic)})`,
  );
  if (!ok) failed++;
}

console.log('---');
console.log(`${cases.length - failed}/${cases.length} passed`);
process.exit(failed === 0 ? 0 : 1);
