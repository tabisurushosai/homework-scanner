import { applyI18n } from './i18n';
import { getStorage } from './storage';
import { summarize } from './progress-log';

async function renderProgressLog(): Promise<void> {
  const tbody = document.getElementById('progress-log-tbody');
  const emptyMsg = document.getElementById('progress-log-empty');
  const table = document.getElementById('progress-log-table');
  if (!tbody || !emptyMsg || !table) return;

  const items = (await getStorage('homework_items')) ?? [];
  const { last7Days } = summarize(items);

  tbody.innerHTML = '';
  const hasAny = last7Days.some((d) => d.total > 0);
  if (!hasAny) {
    (table as HTMLElement).hidden = true;
    emptyMsg.hidden = false;
    return;
  }
  (table as HTMLElement).hidden = false;
  emptyMsg.hidden = true;

  for (const day of last7Days) {
    const tr = document.createElement('tr');
    const dateTd = document.createElement('td');
    dateTd.textContent = day.date;
    const totalTd = document.createElement('td');
    totalTd.textContent = String(day.total);
    const topicsTd = document.createElement('td');
    const parts = Object.entries(day.byTopic)
      .sort((a, b) => b[1] - a[1])
      .map(([topic, count]) => {
        const label = chrome.i18n.getMessage('topic_' + topic) || topic;
        return `${label} ${count}`;
      });
    topicsTd.textContent = parts.join(' / ');
    tr.appendChild(dateTd);
    tr.appendChild(totalTd);
    tr.appendChild(topicsTd);
    tbody.appendChild(tr);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  applyI18n();

  renderProgressLog().catch((e) => console.warn('Failed to render progress log', e));

  const saveButton = document.getElementById('save');
  if (saveButton) {
    saveButton.addEventListener('click', () => {
      window.close();
    });
  }
});
