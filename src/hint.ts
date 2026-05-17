/**
 * Hint generation engine (T020).
 * Local, offline, rule-based template engine for kid-friendly hints.
 * See docs/DESIGN_HINT_TEMPLATE.md.
 *
 * Detection logic lives in hint-detector.ts so it can be tested
 * without the chrome.i18n dependency (T021).
 */

import { t } from './i18n';
import {
  detectProblemType,
  templateKey,
  type ProblemType,
} from './hint-detector';

export type { ProblemType } from './hint-detector';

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
