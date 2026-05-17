/**
 * Hint generation engine (T020)
 * Local, offline, rule-based template engine for kid-friendly hints.
 * See docs/DESIGN_HINT_TEMPLATE.md.
 */

import { t } from './i18n';

export type ProblemType =
  | 'arithmetic_add'
  | 'arithmetic_sub'
  | 'arithmetic_mul'
  | 'arithmetic_div'
  | 'kanji'
  | 'english_word'
  | 'reading'
  | 'unknown';

export interface HintInput {
  ocrText: string;
  language?: 'ja' | 'en';
}

export interface HintOutput {
  problemType: ProblemType;
  hint: string;
  confidence: number;
}

export interface HintEngine {
  generate(input: HintInput): HintOutput;
}

const ARITHMETIC_RE = /(\d+)\s*([+\-×*÷/])\s*(\d+)/;
const KANJI_RE = /[一-鿿]/;
const HIRAGANA_RE = /[぀-ゟ]/;
const KATAKANA_RE = /[゠-ヿ]/;
const KANJI_HINT_KEYWORD_RE = /読み|書き|よみ|かき|送り仮名|ふりがな/;
const ASCII_WORD_RE = /^[A-Za-z][A-Za-z'\-\s]*$/;
const SENTENCE_END_RE = /。/g;

function detectProblemType(text: string): { type: ProblemType; confidence: number } {
  const trimmed = text.trim();
  if (!trimmed) return { type: 'unknown', confidence: 0 };

  const arith = trimmed.match(ARITHMETIC_RE);
  if (arith) {
    const op = arith[2];
    if (op === '+') return { type: 'arithmetic_add', confidence: 0.9 };
    if (op === '-') return { type: 'arithmetic_sub', confidence: 0.9 };
    if (op === '×' || op === '*') return { type: 'arithmetic_mul', confidence: 0.9 };
    if (op === '÷' || op === '/') return { type: 'arithmetic_div', confidence: 0.9 };
  }

  const hasKanji = KANJI_RE.test(trimmed);
  const hasKana = HIRAGANA_RE.test(trimmed) || KATAKANA_RE.test(trimmed);
  if (hasKanji && (KANJI_HINT_KEYWORD_RE.test(trimmed) || (hasKana && trimmed.length < 40))) {
    return { type: 'kanji', confidence: 0.7 };
  }

  if (!hasKanji && !hasKana && ASCII_WORD_RE.test(trimmed) && trimmed.split(/\s+/).length <= 5) {
    return { type: 'english_word', confidence: 0.7 };
  }

  const sentenceCount = (trimmed.match(SENTENCE_END_RE) || []).length;
  if (sentenceCount >= 2 || trimmed.length > 80) {
    return { type: 'reading', confidence: 0.6 };
  }

  return { type: 'unknown', confidence: 0.3 };
}

function templateKey(type: ProblemType): string {
  switch (type) {
    case 'arithmetic_add':
      return 'hint_arithmetic_add';
    case 'arithmetic_sub':
      return 'hint_arithmetic_sub';
    case 'arithmetic_mul':
      return 'hint_arithmetic_mul';
    case 'arithmetic_div':
      return 'hint_arithmetic_div';
    case 'kanji':
      return 'hint_kanji';
    case 'english_word':
      return 'hint_english_word';
    case 'reading':
      return 'hint_reading';
    default:
      return 'hint_unknown';
  }
}

export class TemplateHintEngine implements HintEngine {
  generate(input: HintInput): HintOutput {
    const { type, confidence } = detectProblemType(input.ocrText);
    const hint = t(templateKey(type));
    return { problemType: type, hint, confidence };
  }
}

export function generateHint(ocrText: string): HintOutput {
  return new TemplateHintEngine().generate({ ocrText });
}
