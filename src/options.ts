import { applyI18n } from './i18n';

document.addEventListener('DOMContentLoaded', () => {
  applyI18n();

  const saveButton = document.getElementById('save');
  if (saveButton) {
    saveButton.addEventListener('click', () => {
      // Logic for saving settings will be implemented here
      window.close();
    });
  }
});
