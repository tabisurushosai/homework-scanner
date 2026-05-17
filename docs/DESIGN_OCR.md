# Local OCR Design (T016)

## Overview
Implement local OCR for homework images using Tesseract.js.
All processing must be local (no external API).

## Technical Choice
- **Library**: [Tesseract.js](https://tesseract.projectnaptha.com/)
- **Reason**: Standard, supports multiple languages (JP/EN required), runs in-browser.

## Architecture (Manifest V3)
1. **Trigger**: User captures/uploads an image in `popup.ts`.
2. **Delegation**: `popup.ts` sends the image to `background.ts`.
3. **Offscreen Document**: `background.ts` opens/uses an `offscreen` document to run Tesseract.js.
   - *Reason*: Service Workers (background.ts) have no DOM/Canvas and can be terminated. Offscreen documents provide a stable environment for WASM and heavy processing.
4. **Result**: OCR text is sent back to `popup.ts` via `background.ts` and stored in `chrome.storage.local`.

## Interface
```typescript
export interface OcrResult {
  text: string;
  confidence: number;
}

export interface OcrEngine {
  recognize(imageSource: string): Promise<OcrResult>;
}
```

## Data Flow
[Popup] --(image)--> [Background] --(image)--> [Offscreen]
[Offscreen] --(text)--> [Background] --(text)--> [Popup/Storage]

## Implementation Steps (T017)
1. Add `offscreen` permission to `manifest.json`.
2. Add `tesseract.js` dependency.
3. Create `src/offscreen.html` and `src/offscreen.ts`.
4. Implement `src/ocr.ts` to bridge background and offscreen.
