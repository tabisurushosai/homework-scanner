import Tesseract from 'tesseract.js';
import { OcrMessage } from './ocr';

chrome.runtime.onMessage.addListener((message: OcrMessage, _sender, _sendResponse) => {
  if (message.type === 'OCR_REQUEST') {
    handleOcrRequest(message.imageSource, message.language)
      .then(result => {
        chrome.runtime.sendMessage({ type: 'OCR_RESPONSE', result });
      })
      .catch(error => {
        chrome.runtime.sendMessage({ type: 'OCR_ERROR', error: error.message || String(error) });
      });
    return true; // Keep message channel open if needed, though we send response via sendMessage
  }
  return false;
});

async function handleOcrRequest(imageSource: string, language: 'jpn' | 'eng') {
  const langMap = {
    'jpn': 'jpn+eng', // Often better to include eng for numbers/symbols
    'eng': 'eng'
  };

  const result = await Tesseract.recognize(imageSource, langMap[language], {
    logger: m => console.log(m)
  });

  return {
    text: result.data.text,
    confidence: result.data.confidence,
    language: language
  };
}
