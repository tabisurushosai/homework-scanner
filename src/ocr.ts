/**
 * OCR Engine Interface and Types
 */

export interface OcrResult {
  text: string;
  confidence: number;
  language: 'jpn' | 'eng';
}

export interface OcrEngine {
  /**
   * Recognizes text from an image source (data URL or blob URL)
   */
  recognize(imageSource: string, language?: 'jpn' | 'eng'): Promise<OcrResult>;
}

/**
 * Message types for Background <-> Offscreen communication
 */
export type OcrMessage = 
  | { type: 'OCR_REQUEST', imageSource: string, language: 'jpn' | 'eng' }
  | { type: 'OCR_RESPONSE', result: OcrResult }
  | { type: 'OCR_ERROR', error: string };
