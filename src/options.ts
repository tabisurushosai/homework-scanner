import { applyI18n, t } from './i18n';
import { getStorage } from './storage';
import { summarize } from './progress-log';
import {
  toRows,
  rowsToCsv,
  downloadCsv,
  type ExportRange,
} from './parent-export';

async function renderProgressLog(): Promise<void> {
  const tbody = document.getElementById('progress-log-tbody');
  const emptyMsg = document.getElementById('progress-log-empty');
  const table = document.getElementById('progress-log-table');
  const exportBtn = document.getElementById('progress-export-csv') as HTMLButtonElement | null;
  if (!tbody || !emptyMsg || !table) return;

  const items = (await getStorage('homework_items')) ?? [];
  const { last7Days } = summarize(items);

  tbody.innerHTML = '';
  const hasAny = last7Days.some((d) => d.total > 0);
  const hasAnyAllTime = items.length > 0;

  if (exportBtn) {
    exportBtn.disabled = !hasAnyAllTime;
  }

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

function showExportStatus(messageKey: string): void {
  const status = document.getElementById('export-status');
  if (!status) return;
  status.textContent = t(messageKey);
  status.hidden = false;
  window.setTimeout(() => {
    status.hidden = true;
  }, 4000);
}

async function handleExport(): Promise<void> {
  const rangeSel = document.getElementById('export-range') as HTMLSelectElement | null;
  const range = (rangeSel?.value as ExportRange) ?? '7d';

  const items = (await getStorage('homework_items')) ?? [];
  if (items.length === 0) return;

  const rawRows = toRows(items, range);
  const localized = rawRows.map((row) => ({
    ...row,
    topic: chrome.i18n.getMessage('topic_' + row.topic) || row.topic,
  }));
  const csv = rowsToCsv(localized);

  const today = new Date();
  const y = today.getFullYear();
  const m = String(today.getMonth() + 1).padStart(2, '0');
  const d = String(today.getDate()).padStart(2, '0');
  const filename = `homework-log-${y}-${m}-${d}.csv`;

  try {
    await downloadCsv(csv, filename);
    showExportStatus('export_started');
  } catch (e) {
    console.warn('Export failed', e);
    showExportStatus('export_failed');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  applyI18n();

  renderProgressLog().catch((e) => console.warn('Failed to render progress log', e));

  const exportBtn = document.getElementById('progress-export-csv');
  if (exportBtn) {
    exportBtn.addEventListener('click', () => {
      handleExport().catch((e) => console.warn('Export handler error', e));
    });
  }

  const saveButton = document.getElementById('save');
  if (saveButton) {
    saveButton.addEventListener('click', () => {
      window.close();
    });
  }
});
