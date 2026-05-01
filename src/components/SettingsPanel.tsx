/* ============================================================
 * SettingsPanel — Inline settings for quick configuration
 * ============================================================ */

import React, { useCallback } from 'react';
import { AppSettings, AIProviderType } from '@/types';

interface SettingsPanelProps {
  settings: AppSettings;
  onUpdate: (partial: Partial<AppSettings>) => void;
  onBack: () => void;
}

const ArrowLeftIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="19" y1="12" x2="5" y2="12" /><polyline points="12 19 5 12 12 5" />
  </svg>
);

const ExternalIcon = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" /><polyline points="15 3 21 3 21 9" /><line x1="10" y1="14" x2="21" y2="3" />
  </svg>
);

export const SettingsPanel: React.FC<SettingsPanelProps> = ({ settings, onUpdate, onBack }) => {
  const handleProviderChange = useCallback(
    (e: React.ChangeEvent<HTMLSelectElement>) => {
      onUpdate({ aiProvider: e.target.value as AIProviderType });
    },
    [onUpdate]
  );

  return (
    <div className="flex flex-col h-full animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 dark:border-gray-700/50">
        <div className="flex items-center gap-2">
          <button onClick={onBack} className="btn-icon" id="settings-back">
            <ArrowLeftIcon />
          </button>
          <h2 className="text-sm font-semibold text-gray-900 dark:text-white">Settings</h2>
        </div>
        <button
          onClick={() => chrome.runtime.openOptionsPage()}
          className="btn-ghost text-xs flex items-center gap-1"
          id="open-full-settings"
        >
          Full settings <ExternalIcon />
        </button>
      </div>

      {/* Settings form */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4">
        {/* AI Provider */}
        <div>
          <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider block mb-1.5">
            AI Provider
          </label>
          <select
            value={settings.aiProvider}
            onChange={handleProviderChange}
            className="input-field"
            id="setting-provider"
          >
            <option value="openai">OpenAI (GPT)</option>
            <option value="gemini">Google Gemini</option>
          </select>
        </div>

        {/* OpenAI Key */}
        {settings.aiProvider === 'openai' && (
          <div>
            <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider block mb-1.5">
              OpenAI API Key
            </label>
            <input
              type="password"
              value={settings.openaiApiKey}
              onChange={(e) => onUpdate({ openaiApiKey: e.target.value })}
              placeholder="sk-..."
              className="input-field font-mono text-xs"
              id="setting-openai-key"
            />
            {!settings.openaiApiKey && (
              <p className="text-[10px] text-amber-500 mt-1 flex items-center gap-1">
                ⚠ API key required for AI features
              </p>
            )}
          </div>
        )}

        {/* Gemini Key */}
        {settings.aiProvider === 'gemini' && (
          <div>
            <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider block mb-1.5">
              Gemini API Key
            </label>
            <input
              type="password"
              value={settings.geminiApiKey}
              onChange={(e) => onUpdate({ geminiApiKey: e.target.value })}
              placeholder="AIza..."
              className="input-field font-mono text-xs"
              id="setting-gemini-key"
            />
            {!settings.geminiApiKey && (
              <p className="text-[10px] text-amber-500 mt-1 flex items-center gap-1">
                ⚠ API key required for AI features
              </p>
            )}
          </div>
        )}

        {/* ElevenLabs */}
        <div>
          <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider block mb-1.5">
            ElevenLabs API Key
          </label>
          <input
            type="password"
            value={settings.elevenlabsApiKey}
            onChange={(e) => onUpdate({ elevenlabsApiKey: e.target.value })}
            placeholder="Your ElevenLabs key..."
            className="input-field font-mono text-xs"
            id="setting-elevenlabs-key"
          />
          <p className="text-[10px] text-gray-400 dark:text-gray-500 mt-1">
            Required for text-to-speech features
          </p>
        </div>

        {/* Voice ID */}
        <div>
          <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider block mb-1.5">
            Voice ID
          </label>
          <input
            type="text"
            value={settings.elevenlabsVoiceId}
            onChange={(e) => onUpdate({ elevenlabsVoiceId: e.target.value })}
            placeholder="EXAVITQu4vr4xnSDxMaL"
            className="input-field font-mono text-xs"
            id="setting-voice-id"
          />
        </div>

        {/* Backend Proxy */}
        <div className="card p-3">
          <div className="flex items-center justify-between mb-2">
            <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
              Backend Proxy
            </label>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={settings.useBackendProxy}
                onChange={(e) => onUpdate({ useBackendProxy: e.target.checked })}
                className="sr-only peer"
                id="setting-use-proxy"
              />
              <div className="w-9 h-5 bg-gray-200 peer-focus:ring-2 peer-focus:ring-brand-500/30 dark:bg-surface-700 rounded-full peer peer-checked:after:translate-x-full peer-checked:bg-brand-500 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all" />
            </label>
          </div>
          {settings.useBackendProxy && (
            <input
              type="url"
              value={settings.backendUrl}
              onChange={(e) => onUpdate({ backendUrl: e.target.value })}
              placeholder="https://your-backend.com"
              className="input-field text-xs"
              id="setting-backend-url"
            />
          )}
          <p className="text-[10px] text-gray-400 dark:text-gray-500 mt-1.5">
            Route API requests through your own backend to protect API keys
          </p>
        </div>

        {/* Security notice */}
        <div className="bg-amber-50 dark:bg-amber-900/10 border border-amber-200 dark:border-amber-800/30 rounded-xl p-3">
          <p className="text-[10px] text-amber-700 dark:text-amber-400 leading-relaxed">
            <strong>Security:</strong> API keys are stored locally in your browser. For production use, enable the backend proxy to avoid exposing keys in client-side requests.
          </p>
        </div>
      </div>
    </div>
  );
};
