/**
 * Storage management for Homework Scanner
 * Provides a typed wrapper around chrome.storage.local
 */

export interface HomeworkItem {
  id: string;
  timestamp: number;
  imageUri?: string;
  ocrText?: string;
  hint?: string;
  topic?: string;
}

export interface StorageData {
  trial_start_ts?: number;
  premium_unlocked?: boolean;
  homework_items?: HomeworkItem[];
}

export type StorageKey = keyof StorageData;

/**
 * Get all data from storage
 */
export async function getAllStorage(): Promise<StorageData> {
  return new Promise((resolve) => {
    chrome.storage.local.get(null, (items) => {
      resolve(items as StorageData);
    });
  });
}

/**
 * Get a specific key from storage
 */
export async function getStorage<K extends StorageKey>(key: K): Promise<StorageData[K]> {
  return new Promise((resolve) => {
    chrome.storage.local.get([key], (result) => {
      resolve(result[key] as StorageData[K]);
    });
  });
}

/**
 * Set data in storage
 */
export async function setStorage(data: Partial<StorageData>): Promise<void> {
  return new Promise((resolve) => {
    chrome.storage.local.set(data, () => {
      resolve();
    });
  });
}

/**
 * Clear all data (use with caution)
 */
export async function clearStorage(): Promise<void> {
  return new Promise((resolve) => {
    chrome.storage.local.clear(() => {
      resolve();
    });
  });
}

/**
 * Helper to add a homework item
 */
export async function addHomeworkItem(item: HomeworkItem): Promise<void> {
  const items = (await getStorage('homework_items')) || [];
  items.push(item);
  await setStorage({ homework_items: items });
}
