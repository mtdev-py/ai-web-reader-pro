/* ============================================================
 * Options Page — Full settings page for the extension
 * ============================================================ */

import React, { useState, useEffect, useCallback } from 'react';
import { AppSettings, DEFAULT_SETTINGS, AIProviderType, ElevenLabsVoice, ExtensionResponse } from '@/types';

const Options: React.FC = () => {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [voices, setVoices] = useState<ElevenLabsVoice[]>([]);
  const [saved, setSaved] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [voicesLoading, setVoicesLoading] = useState(false);

  /* Load settings */
  useEffect(() => {
    chrome.runtime.sendMessage({ action: 'GET_SETTINGS' }, (response: ExtensionResponse<AppSettings>) => {
      if (response?.success && response.data) {
        setSettings(response.data);
      }
      setIsLoading(false);
    });
  }, []);

  /* Apply theme */
  useEffect(() => {
    const dark =
      settings.theme === 'dark' ||
      (settings.theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.classList.toggle('dark', dark);
  }, [settings.theme]);

  const saveSettings = useCallback(() => {
    chrome.runtime.sendMessage(
      { action: 'SAVE_SETTINGS', payload: settings },
      (response: ExtensionResponse<AppSettings>) => {
        if (response?.success) {
          setSaved(true);
          setTimeout(() => setSaved(false), 2000);
        }
      }
    );
  }, [settings]);

  const updateField = useCallback(<K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  }, []);

  const loadVoices = useCallback(async () => {
    if (!settings.elevenlabsApiKey) return;
    setVoicesLoading(true);
    try {
      const url = settings.useBackendProxy
        ? `${settings.backendUrl}/api/elevenlabs/voices`
        : `https://api.elevenlabs.io/v1/voices`;

      const response = await fetch(url, {
        headers: settings.useBackendProxy ? {} : { 'xi-api-key': settings.elevenlabsApiKey },
      });

      if (response.ok) {
        const data = await response.json();
        setVoices(
          (data.voices ?? []).map((v: Record<string, unknown>) => ({
            voice_id: v.voice_id,
            name: v.name,
            category: v.category ?? 'generated',
            preview_url: v.preview_url ?? '',
          }))
        );
      }
    } catch {
      /* Voice loading failed silently */
    } finally {
      setVoicesLoading(false);
    }
  }, [settings.elevenlabsApiKey, settings.useBackendProxy, settings.backendUrl]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-surface-50 dark:bg-surface-900 flex items-center justify-center">
        <div className="w-8 h-8 border-3 border-brand-500/30 border-t-brand-500 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface-50 dark:bg-surface-900 transition-colors">
      <div className="max-w-2xl mx-auto px-6 py-10">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 flex items-center justify-center shadow-lg shadow-brand-500/20">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
              <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
            </svg>
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">AI Web Reader Pro</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">Configure your reading experience</p>
          </div>
        </div>

        <div className="space-y-6">
          {/* Theme */}
          <section className="card p-5">
            <h2 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">Appearance</h2>
            <div className="flex gap-3">
              {(['light', 'dark', 'system'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => updateField('theme', t)}
                  className={`flex-1 py-2.5 px-4 rounded-xl text-sm font-medium transition-all ${
                    settings.theme === t
                      ? 'bg-brand-500 text-white shadow-md shadow-brand-500/20'
                      : 'bg-gray-100 dark:bg-surface-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-surface-700/80'
                  }`}
                >
                  {t.charAt(0).toUpperCase() + t.slice(1)}
                </button>
              ))}
            </div>
          </section>

          {/* AI Provider */}
          <section className="card p-5">
            <h2 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">AI Provider</h2>
            <div className="space-y-4">
              <div>
                <label className="text-xs text-gray-500 dark:text-gray-400 block mb-1.5">Provider</label>
                <select
                  value={settings.aiProvider}
                  onChange={(e) => updateField('aiProvider', e.target.value as AIProviderType)}
                  className="input-field"
                >
                  <option value="openai">OpenAI (GPT-4o Mini)</option>
                  <option value="gemini">Google Gemini (2.0 Flash)</option>
                </select>
              </div>

              <div>
                <label className="text-xs text-gray-500 dark:text-gray-400 block mb-1.5">
                  {settings.aiProvider === 'openai' ? 'OpenAI API Key' : 'Gemini API Key'}
                </label>
                <input
                  type="password"
                  value={settings.aiProvider === 'openai' ? settings.openaiApiKey : settings.geminiApiKey}
                  onChange={(e) =>
                    updateField(
                      settings.aiProvider === 'openai' ? 'openaiApiKey' : 'geminiApiKey',
                      e.target.value
                    )
                  }
                  placeholder={settings.aiProvider === 'openai' ? 'sk-...' : 'AIza...'}
                  className="input-field font-mono"
                />
              </div>
            </div>
          </section>

          {/* ElevenLabs */}
          <section className="card p-5">
            <h2 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">Text-to-Speech (ElevenLabs)</h2>
            <div className="space-y-4">
              <div>
                <label className="text-xs text-gray-500 dark:text-gray-400 block mb-1.5">API Key</label>
                <input
                  type="password"
                  value={settings.elevenlabsApiKey}
                  onChange={(e) => updateField('elevenlabsApiKey', e.target.value)}
                  placeholder="Your ElevenLabs API key"
                  className="input-field font-mono"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs text-gray-500 dark:text-gray-400">Voice</label>
                  <button onClick={loadVoices} disabled={voicesLoading || !settings.elevenlabsApiKey} className="btn-ghost text-xs">
                    {voicesLoading ? 'Loading...' : 'Load voices'}
                  </button>
                </div>
                {voices.length > 0 ? (
                  <select
                    value={settings.elevenlabsVoiceId}
                    onChange={(e) => updateField('elevenlabsVoiceId', e.target.value)}
                    className="input-field"
                  >
                    {voices.map((v) => (
                      <option key={v.voice_id} value={v.voice_id}>
                        {v.name} ({v.category})
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={settings.elevenlabsVoiceId}
                    onChange={(e) => updateField('elevenlabsVoiceId', e.target.value)}
                    placeholder="Voice ID"
                    className="input-field font-mono"
                  />
                )}
              </div>

              <div>
                <label className="text-xs text-gray-500 dark:text-gray-400 block mb-1.5">Model</label>
                <select
                  value={settings.elevenlabsModelId}
                  onChange={(e) => updateField('elevenlabsModelId', e.target.value)}
                  className="input-field"
                >
                  <option value="eleven_multilingual_v2">Multilingual v2</option>
                  <option value="eleven_turbo_v2_5">Turbo v2.5</option>
                  <option value="eleven_monolingual_v1">English v1</option>
                </select>
              </div>
            </div>
          </section>

          {/* Backend Proxy */}
          <section className="card p-5">
            <h2 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">Security & Proxy</h2>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-700 dark:text-gray-200">Use Backend Proxy</p>
                  <p className="text-xs text-gray-400 dark:text-gray-500">Route API calls through your server</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.useBackendProxy}
                    onChange={(e) => updateField('useBackendProxy', e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-gray-200 peer-focus:ring-2 peer-focus:ring-brand-500/30 dark:bg-surface-700 rounded-full peer peer-checked:after:translate-x-full peer-checked:bg-brand-500 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all" />
                </label>
              </div>

              {settings.useBackendProxy && (
                <div>
                  <label className="text-xs text-gray-500 dark:text-gray-400 block mb-1.5">Backend URL</label>
                  <input
                    type="url"
                    value={settings.backendUrl}
                    onChange={(e) => updateField('backendUrl', e.target.value)}
                    placeholder="https://your-backend.com"
                    className="input-field"
                  />
                </div>
              )}

              <div className="bg-amber-50 dark:bg-amber-900/10 border border-amber-200 dark:border-amber-800/30 rounded-xl p-3">
                <p className="text-xs text-amber-700 dark:text-amber-400 leading-relaxed">
                  <strong>Security Notice:</strong> Without a backend proxy, API keys are sent directly from your browser.
                  This is acceptable for personal use but not recommended for shared environments.
                </p>
              </div>
            </div>
          </section>

          {/* Save button */}
          <button onClick={saveSettings} className="btn-primary w-full py-3 text-sm">
            {saved ? '✓ Settings Saved' : 'Save Settings'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default Options;
