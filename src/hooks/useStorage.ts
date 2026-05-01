/* ============================================================
 * useStorage — React hook for Chrome Storage with reactive updates
 * ============================================================ */

import { useState, useEffect, useCallback } from 'react';
import { AppSettings, DEFAULT_SETTINGS } from '@/types';

/** Hook to read and write app settings with automatic sync */
export function useSettings() {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    chrome.runtime.sendMessage({ action: 'GET_SETTINGS' }, (response) => {
      if (response?.success && response.data) {
        setSettings(response.data as AppSettings);
      }
      setIsLoading(false);
    });
  }, []);

  const updateSettings = useCallback(async (partial: Partial<AppSettings>) => {
    const optimistic = { ...settings, ...partial };
    setSettings(optimistic);

    return new Promise<AppSettings>((resolve, reject) => {
      chrome.runtime.sendMessage(
        { action: 'SAVE_SETTINGS', payload: partial },
        (response) => {
          if (response?.success) {
            setSettings(response.data as AppSettings);
            resolve(response.data as AppSettings);
          } else {
            setSettings(settings);
            reject(new Error(response?.error ?? 'Failed to save settings'));
          }
        }
      );
    });
  }, [settings]);

  return { settings, updateSettings, isLoading };
}

/** Hook for theme management */
export function useTheme() {
  const { settings, updateSettings } = useSettings();
  const [resolvedTheme, setResolvedTheme] = useState<'light' | 'dark'>('light');

  useEffect(() => {
    const resolve = () => {
      if (settings.theme === 'system') {
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        setResolvedTheme(prefersDark ? 'dark' : 'light');
      } else {
        setResolvedTheme(settings.theme);
      }
    };

    resolve();

    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', resolve);
    return () => mq.removeEventListener('change', resolve);
  }, [settings.theme]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', resolvedTheme === 'dark');
  }, [resolvedTheme]);

  const toggleTheme = useCallback(() => {
    const next = resolvedTheme === 'dark' ? 'light' : 'dark';
    updateSettings({ theme: next });
  }, [resolvedTheme, updateSettings]);

  return { theme: resolvedTheme, themePreference: settings.theme, toggleTheme, setTheme: (t: 'light' | 'dark' | 'system') => updateSettings({ theme: t }) };
}
