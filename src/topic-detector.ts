/**
 * Topic detection (T023).
 * Maps OCR text (and optional ProblemType) to a coarse subject topic.
 * Pure function, no chrome dependency. See docs/DESIGN_TOPIC_DETECT.md.
 */

import type { ProblemType } from './hint-detector';

export type Topic =
  | 'math'
  | 'japanese'
  | 'english'
  | 'science'
  | 'social'
  | 'other'
  | 'unknown';

export interface TopicDetectionResult {
  topic: Topic;
  confidence: number;
  source: 'problem-type' | 'keyword' | 'fallback';
}

const PROBLEM_TYPE_MAP: Record<ProblemType, Topic> = {
  arithmetic_add: 'math',
  arithmetic_sub: 'math',
  arithmetic_mul: 'math',
  arithmetic_div: 'math',
  kanji: 'japanese',
  reading: 'japanese',
  english_word: 'english',
  unknown: 'unknown',
};

interface KeywordRule {
  topic: Topic;
  strong: RegExp;
  weak?: RegExp;
}

const KEYWORD_RULES: KeywordRule[] = [
  {
    topic: 'math',
    strong: /算数|数学|math(ematics)?\b/i,
    weak: /計算|たし算|ひき算|かけ算|わり算|addition|subtraction|multiplication|division|\d+\s*[+\-×*÷/]\s*\d+/i,
  },
  {
    topic: 'science',
    strong: /理科|science\b/i,
    weak: /実験|観察|植物|動物|天気|experiment|plant|animal|weather/i,
  },
  {
    topic: 'social',
    strong: /社会(科)?|social\s+studies|history|geography/i,
    weak: /歴史|地理|縄文|弥生|江戸|明治|大正|昭和|平成|令和/,
  },
  {
    topic: 'english',
    strong: /英語|english\b/i,
  },
  {
    topic: 'japanese',
    strong: /国語|japanese\b/i,
    weak: /漢字|読解|文章題|送り仮名|ふりがな/,
  },
];

const ASCII_WORD_ONLY_RE = /^[A-Za-z][A-Za-z'\-\s]*$/;
const JA_CHAR_RE = /[぀-ゟ゠-ヿ一-鿿]/;

export function detectTopic(
  text: string,
  problemType?: ProblemType,
): TopicDetectionResult {
  const trimmed = text.trim();
  if (!trimmed) {
    return { topic: 'unknown', confidence: 0, source: 'fallback' };
  }

  if (problemType && problemType !== 'unknown') {
    const mapped = PROBLEM_TYPE_MAP[problemType];
    if (mapped !== 'unknown') {
      return { topic: mapped, confidence: 0.85, source: 'problem-type' };
    }
  }

  for (const rule of KEYWORD_RULES) {
    if (rule.strong.test(trimmed)) {
      return { topic: rule.topic, confidence: 0.8, source: 'keyword' };
    }
  }
  for (const rule of KEYWORD_RULES) {
    if (rule.weak && rule.weak.test(trimmed)) {
      return { topic: rule.topic, confidence: 0.5, source: 'keyword' };
    }
  }

  if (
    !JA_CHAR_RE.test(trimmed) &&
    ASCII_WORD_ONLY_RE.test(trimmed) &&
    trimmed.split(/\s+/).length <= 8
  ) {
    return { topic: 'english', confidence: 0.5, source: 'keyword' };
  }

  return { topic: 'other', confidence: 0.2, source: 'fallback' };
}

export function topicMessageKey(topic: Topic): string {
  return `topic_${topic}`;
}
