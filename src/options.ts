import { applyI18n, t } from './i18n';
import { getStorage } from './storage';
import { summarize } from './progress-log';
import {
  toRows,
  rowsToCsv,
  downloadCsv,
  type ExportRange,
} from './parent-export';
import {
  getPremiumStatus,
  ensureTrialStarted,
  type PremiumStatus,
} from './premium';
import {
  openCheckout,
  redeemLicenseCode,
  applyCheckoutSuccessFromUrl,
} from './upgrade';

const PREMIUM_GATED_RANGES: ReadonlyArray<ExportRange> = ['30d', 'all'];

function isRangeUnlocked(range: ExportRange, status: PremiumStatus): boolean {
  if (status.isPremium || status.isTrial) return true;
  return !PREMIUM_GATED_RANGES.includes(range);
}

function applyPremiumGate(status: PremiumStatus): void {
  const statusEl = document.getElementById('premium-status');
  const hintEl = document.getElementById('premium-hint');
  const upgradeBtn = document.getElementById('premium-upgrade-btn') as HTMLButtonElement | null;
  const redeemBlock = document.getElementById('premium-redeem');
  const rangeSel = document.getElementById('export-range') as HTMLSelectElement | null;

  if (statusEl) {
    if (status.isPremium) {
      statusEl.textContent = t('premium_status_unlocked');
    } else if (status.isTrial) {
      statusEl.textContent = chrome.i18n.getMessage('premium_status_trial', [
        String(status.trialDaysRemaining),
      ]);
    } else {
      statusEl.textContent = t('premium_status_locked');
    }
  }

  const unlocked = status.isPremium || status.isTrial;
  if (hintEl) {
    hintEl.textContent = unlocked ? t('premium_unlocked_hint') : t('premium_locked_hint');
  }
  if (upgradeBtn) {
    upgradeBtn.hidden = status.isPremium;
  }
  if (redeemBlock) {
    redeemBlock.hidden = status.isPremium;
  }

  if (rangeSel) {
    for (const opt of Array.from(rangeSel.options)) {
      const range = opt.value as ExportRange;
      const allowed = isRangeUnlocked(range, status);
      opt.disabled = !allowed;
      if (!allowed && rangeSel.value === range) {
        rangeSel.value = '7d';
      }
    }
  }
}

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
  const requested = (rangeSel?.value as ExportRange) ?? '7d';

  const status = await getPremiumStatus();
  const range: ExportRange = isRangeUnlocked(requested, status) ? requested : '7d';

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

async function refreshPremiumUi(): Promise<void> {
  await ensureTrialStarted();
  const status = await getPremiumStatus();
  applyPremiumGate(status);
}

function showLicenseStatus(messageKey: string): void {
  const el = document.getElementById('license-status');
  if (!el) return;
  el.textContent = t(messageKey);
  el.hidden = false;
  window.setTimeout(() => {
    el.hidden = true;
  }, 4000);
}

async function handleRedeem(): Promise<void> {
  const input = document.getElementById('license-code') as HTMLInputElement | null;
  if (!input) return;
  const ok = await redeemLicenseCode(input.value);
  if (ok) {
    input.value = '';
    showLicenseStatus('premium_redeem_success');
    await refreshPremiumUi();
  } else {
    showLicenseStatus('premium_redeem_failed');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  applyI18n();

  renderProgressLog().catch((e) => console.warn('Failed to render progress log', e));

  const initPremiumUi = async (): Promise<void> => {
    await applyCheckoutSuccessFromUrl(window.location.search);
    await refreshPremiumUi();
  };
  initPremiumUi().catch((e) => console.warn('Failed to render premium UI', e));

  const exportBtn = document.getElementById('progress-export-csv');
  if (exportBtn) {
    exportBtn.addEventListener('click', () => {
      handleExport().catch((e) => console.warn('Export handler error', e));
    });
  }

  const upgradeBtn = document.getElementById('premium-upgrade-btn');
  if (upgradeBtn) {
    upgradeBtn.addEventListener('click', () => {
      const locale = chrome.i18n?.getUILanguage?.()?.startsWith('ja') ? 'ja' : 'en';
      openCheckout({ locale }).catch((e) => console.warn('Checkout open failed', e));
    });
  }

  const redeemBtn = document.getElementById('license-redeem-btn');
  if (redeemBtn) {
    redeemBtn.addEventListener('click', () => {
      handleRedeem().catch((e) => console.warn('Redeem handler error', e));
    });
  }

  const saveButton = document.getElementById('save');
  if (saveButton) {
    saveButton.addEventListener('click', () => {
      window.close();
    });
  }
});
