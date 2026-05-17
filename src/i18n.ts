/**
 * Helper to get localized message from chrome.i18n.getMessage
 * @param messageName The name of the message, as specified in the messages.json file.
 * @param substitutions Optional substitutions for placeholders.
 * @returns The localized message.
 */
export function t(messageName: string, substitutions?: string | string[]): string {
  return chrome.i18n.getMessage(messageName, substitutions) || messageName;
}

/**
 * Apply i18n to elements with data-i18n attribute
 */
export function applyI18n(): void {
  const elements = document.querySelectorAll('[data-i18n]');
  elements.forEach((element) => {
    const key = element.getAttribute('data-i18n');
    if (key) {
      const message = t(key);
      if (element.tagName === 'INPUT' || element.tagName === 'TEXTAREA') {
        (element as HTMLInputElement | HTMLTextAreaElement).placeholder = message;
      } else {
        element.textContent = message;
      }
    }
  });

  const altElements = document.querySelectorAll('[data-i18n-alt]');
  altElements.forEach((element) => {
    const key = element.getAttribute('data-i18n-alt');
    if (key) {
      (element as HTMLElement).setAttribute('alt', t(key));
    }
  });

  const titleElements = document.querySelectorAll('[data-i18n-title]');
  titleElements.forEach((element) => {
    const key = element.getAttribute('data-i18n-title');
    if (key) {
      (element as HTMLElement).setAttribute('title', t(key));
    }
  });
}
