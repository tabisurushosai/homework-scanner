import { applyI18n } from './i18n';
import { ChromeOffscreenOcrEngine } from './ocr';
import { generateHint } from './hint';
import { detectTopic } from './topic-detector';
import { addHomeworkItem, getStorage, type HomeworkItem } from './storage';
import { summarize } from './progress-log';

async function renderProgress(): Promise<void> {
  const section = document.getElementById('progress-section');
  const countEl = document.getElementById('progress-today-count');
  const topicsEl = document.getElementById('progress-today-topics');
  if (!section || !countEl || !topicsEl) return;

  const items = (await getStorage('homework_items')) ?? [];
  if (items.length === 0) {
    section.hidden = true;
    return;
  }

  const summary = summarize(items);
  countEl.textContent = String(summary.today.total);

  topicsEl.innerHTML = '';
  const entries = Object.entries(summary.today.byTopic).sort((a, b) => b[1] - a[1]);
  for (const [topic, count] of entries) {
    const li = document.createElement('li');
    const label = chrome.i18n.getMessage('topic_' + topic) || topic;
    li.textContent = `${label}: ${count}`;
    topicsEl.appendChild(li);
  }
  section.hidden = false;
}

document.addEventListener('DOMContentLoaded', () => {
  // Apply internationalization
  applyI18n();

  renderProgress().catch((e) => console.warn('Failed to render progress', e));

  const ocrEngine = new ChromeOffscreenOcrEngine();

  // Initialize event listeners
  const scanBtn = document.getElementById('scan-btn');
  const historyBtn = document.getElementById('history-btn');
  const settingsBtn = document.getElementById('settings-btn');
  const resultArea = document.getElementById('result-area');
  const ocrText = document.getElementById('ocr-text');
  const ocrStatus = document.getElementById('ocr-status');
  const hintArea = document.getElementById('hint-area');
  const hintText = document.getElementById('hint-text');

  scanBtn?.addEventListener('click', async () => {
    console.log('Scan button clicked');

    if (!resultArea || !ocrText || !ocrStatus) return;

    // Show result area and status
    resultArea.classList.remove('hidden');
    ocrText.textContent = '';
    if (hintArea) hintArea.classList.add('hidden');
    if (hintText) hintText.textContent = '';
    ocrStatus.textContent = chrome.i18n.getMessage('popup_ocr_processing');

    try {
      // 1. Capture visible tab
      // activeTab permission is required
      const dataUrl = await chrome.tabs.captureVisibleTab({ format: 'png' });

      // 2. Perform OCR
      const result = await ocrEngine.recognize(dataUrl, 'jpn');

      // 3. Display result
      ocrText.textContent = result.text;
      ocrStatus.textContent = '';

      // 4. Generate hint
      let hintStr: string | undefined;
      let topicStr: string | undefined;
      if (result.text) {
        const hint = generateHint(result.text);
        hintStr = hint.hint;
        if (hintArea && hintText) {
          hintText.textContent = hint.hint;
          hintArea.classList.remove('hidden');
        }
        // 5. Detect topic (T023) — persisted for progress-log (T025-T027)
        topicStr = detectTopic(result.text, hint.problemType).topic;
      }

      // 6. Persist homework item
      if (result.text) {
        const item: HomeworkItem = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          timestamp: Date.now(),
          ocrText: result.text,
          hint: hintStr,
          topic: topicStr,
        };
        try {
          await addHomeworkItem(item);
          await renderProgress();
        } catch (e) {
          console.warn('Failed to persist homework item', e);
        }
      }
    } catch (error) {
      console.error('OCR Error:', error);
      ocrStatus.textContent = chrome.i18n.getMessage('popup_ocr_error');
    }
  });

  historyBtn?.addEventListener('click', () => {
    console.log('History button clicked');
    // TODO: Implement history view
  });

  settingsBtn?.addEventListener('click', () => {
    if (chrome.runtime.openOptionsPage) {
      chrome.runtime.openOptionsPage();
    } else {
      window.open(chrome.runtime.getURL('options.html'));
    }
  });
});
