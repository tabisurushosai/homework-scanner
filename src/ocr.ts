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

/**
 * OCR Engine implementation using Chrome Offscreen Document
 */
export class ChromeOffscreenOcrEngine implements OcrEngine {
  private offscreenPath = 'dist/src/offscreen.html';

  async recognize(imageSource: string, language: 'jpn' | 'eng' = 'jpn'): Promise<OcrResult> {
    await this.setupOffscreenDocument();
    
    return new Promise((resolve, reject) => {
      // Define listener with a type that satisfies Chrome API and our needs
      const listener = (message: { type?: string, result?: OcrResult, error?: string }) => {
        if (message.type === 'OCR_RESPONSE' && message.result) {
          chrome.runtime.onMessage.removeListener(listener);
          resolve(message.result);
        } else if (message.type === 'OCR_ERROR' && message.error) {
          chrome.runtime.onMessage.removeListener(listener);
          reject(new Error(message.error));
        }
      };
      
      chrome.runtime.onMessage.addListener(listener);
      
      chrome.runtime.sendMessage({
        type: 'OCR_REQUEST',
        imageSource,
        language
      });
    });
  }

  private async setupOffscreenDocument() {
    // @ts-expect-error - getContexts is available in Chrome 116+ but might not be in types yet
    const existingContexts = await chrome.runtime.getContexts({
      contextTypes: ['OFFSCREEN_DOCUMENT']
    });

    if (existingContexts.length > 0) {
      return;
    }

    await chrome.offscreen.createDocument({
      url: this.offscreenPath,
      // @ts-expect-error - Reasons are not yet fully typed in some environments
      reasons: ['DOM_PARSER'],
      justification: 'OCR processing using Tesseract.js'
    });
  }
}
