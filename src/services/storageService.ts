/* ============================================================
 * Storage Service — Chrome Storage API wrapper with typed access
 * ============================================================ */

import { AppSettings, HistoryEntry, StorageData, DEFAULT_SETTINGS } from '@/types';
import { logger } from '@/utils/logger';

const MODULE = 'StorageService';

/** Read a value from chrome.storage.local */
async function get<K extends keyof StorageData>(key: K): Promise<StorageData[K] | undefined> {
  try {
    const result = await chrome.storage.local.get(key);
    return result[key] as StorageData[K] | undefined;
  } catch (error) {
    logger.error(MODULE, `Failed to read key: ${key}`, error);
    return undefined;
  }
}

/** Write a value to chrome.storage.local */
async function set<K extends keyof StorageData>(key: K, value: StorageData[K]): Promise<void> {
  try {
    await chrome.storage.local.set({ [key]: value });
    logger.debug(MODULE, `Saved key: ${key}`);
  } catch (error) {
    logger.error(MODULE, `Failed to write key: ${key}`, error);
    throw error;
  }
}

/** Get application settings, returning defaults for missing fields */
async function getSettings(): Promise<AppSettings> {
  const stored = await get('settings');
  return { ...DEFAULT_SETTINGS, ...stored };
}

/** Save application settings (partial update) */
async function saveSettings(partial: Partial<AppSettings>): Promise<AppSettings> {
  const current = await getSettings();
  const updated = { ...current, ...partial };
  await set('settings', updated);
  logger.info(MODULE, 'Settings saved successfully');
  return updated;
}

/** Get reading history */
async function getHistory(): Promise<HistoryEntry[]> {
  const history = await get('history');
  return history ?? [];
}

/** Add an entry to reading history (max 100 entries) */
async function addHistoryEntry(entry: HistoryEntry): Promise<void> {
  const history = await getHistory();
  history.unshift(entry);

  /* Keep only the last 100 entries */
  if (history.length > 100) {
    history.splice(100);
  }

  await set('history', history);
  logger.debug(MODULE, `History entry added: ${entry.title}`);
}

/** Remove a single history entry */
async function removeHistoryEntry(id: string): Promise<void> {
  const history = await getHistory();
  const filtered = history.filter((entry) => entry.id !== id);
  await set('history', filtered);
  logger.debug(MODULE, `History entry removed: ${id}`);
}

/** Clear all history */
async function clearHistory(): Promise<void> {
  await set('history', []);
  logger.info(MODULE, 'History cleared');
}

/** Cache audio data as base64 */
async function cacheAudio(key: string, base64Data: string): Promise<void> {
  try {
    const cache = (await get('audioCache')) ?? {};
    cache[key] = base64Data;

    /* Limit cache to 20 entries to prevent storage bloat */
    const keys = Object.keys(cache);
    if (keys.length > 20) {
      const toRemove = keys.slice(0, keys.length - 20);
      for (const k of toRemove) {
        delete cache[k];
      }
    }

    await set('audioCache', cache);
    logger.debug(MODULE, `Audio cached for key: ${key.substring(0, 30)}...`);
  } catch (error) {
    logger.warn(MODULE, 'Failed to cache audio, likely storage quota', error);
  }
}

/** Retrieve cached audio */
async function getCachedAudio(key: string): Promise<string | null> {
  const cache = (await get('audioCache')) ?? {};
  return cache[key] ?? null;
}

/** Clear audio cache */
async function clearAudioCache(): Promise<void> {
  await set('audioCache', {});
  logger.info(MODULE, 'Audio cache cleared');
}

export const storageService = {
  get,
  set,
  getSettings,
  saveSettings,
  getHistory,
  addHistoryEntry,
  removeHistoryEntry,
  clearHistory,
  cacheAudio,
  getCachedAudio,
  clearAudioCache,
};
