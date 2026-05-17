/**
 * Background Service Worker
 * 
 * Initialized on installation and handles background tasks.
 */

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === chrome.runtime.OnInstalledReason.INSTALL) {
    // Initialize trial start timestamp on first install
    chrome.storage.local.get(['trial_start_ts'], (result) => {
      if (!result.trial_start_ts) {
        const now = Date.now();
        chrome.storage.local.set({ trial_start_ts: now }, () => {
          console.log('Homework Scanner: Initialized trial_start_ts', now);
        });
      }
    });
    
    // Set default settings if needed
    console.log('Homework Scanner: Extension installed');
  } else if (details.reason === chrome.runtime.OnInstalledReason.UPDATE) {
    console.log('Homework Scanner: Extension updated');
  }
});

console.log('Homework Scanner: Background worker active');
