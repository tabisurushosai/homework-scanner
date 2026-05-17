import { applyI18n } from './i18n';

document.addEventListener('DOMContentLoaded', () => {
  // Apply internationalization
  applyI18n();

  // Initialize event listeners
  const scanBtn = document.getElementById('scan-btn');
  const historyBtn = document.getElementById('history-btn');
  const settingsBtn = document.getElementById('settings-btn');

  scanBtn?.addEventListener('click', () => {
    console.log('Scan button clicked');
    // TODO: Implement scan functionality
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
