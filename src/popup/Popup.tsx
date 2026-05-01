/* ============================================================
 * Popup — Main extension popup UI orchestrator
 * ============================================================ */

import React, { useState, useCallback, useEffect } from 'react';
import { PopupView, ExtractedContent } from '@/types';
import { useTheme, useSettings } from '@/hooks/useStorage';
import { useExtraction } from '@/hooks/useExtraction';
import { useAI } from '@/hooks/useAI';
import { useAudioPlayer } from '@/hooks/useAudioPlayer';
import { Header } from '@/components/Header';
import { ActionButtons } from '@/components/ActionButtons';
import { ExtractionPanel } from '@/components/ExtractionPanel';
import { AIResponsePanel } from '@/components/AIResponsePanel';
import { AudioPlayer } from '@/components/AudioPlayer';
import { ChatPanel } from '@/components/ChatPanel';
import { ReadingHistory } from '@/components/ReadingHistory';
import { SettingsPanel } from '@/components/SettingsPanel';

export const Popup: React.FC = () => {
  const [view, setView] = useState<PopupView>('main');
  const [tabInfo, setTabInfo] = useState({ title: '', url: '' });

  const { theme, toggleTheme } = useTheme();
  const { settings, updateSettings } = useSettings();
  const extraction = useExtraction();
  const ai = useAI();
  const audio = useAudioPlayer();

  /* Get active tab info */
  useEffect(() => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]) {
        setTabInfo({
          title: tabs[0].title ?? '',
          url: tabs[0].url ?? '',
        });
      }
    });
  }, []);

  const handleSummarize = useCallback(() => {
    if (extraction.extracted) {
      ai.runAction('summarize', extraction.extracted);
    }
  }, [extraction.extracted, ai]);

  const handleExplain = useCallback(() => {
    if (extraction.extracted) {
      ai.runAction('explain', extraction.extracted);
    }
  }, [extraction.extracted, ai]);

  const handleSimplify = useCallback(() => {
    if (extraction.extracted) {
      ai.runAction('simplify', extraction.extracted);
    }
  }, [extraction.extracted, ai]);

  const handleSpeak = useCallback(() => {
    const textToSpeak = ai.response ?? extraction.extracted?.content;
    if (textToSpeak) {
      audio.speak(textToSpeak);
    }
  }, [ai.response, extraction.extracted, audio]);

  const handleOpenChat = useCallback(() => {
    setView('chat');
  }, []);

  /* Sub-views */
  if (view === 'chat' && extraction.extracted) {
    return (
      <div className="w-[420px] h-[560px] flex flex-col bg-surface-50 dark:bg-surface-900 transition-colors">
        <ChatPanel extracted={extraction.extracted} onBack={() => setView('main')} />
      </div>
    );
  }

  if (view === 'history') {
    return (
      <div className="w-[420px] h-[560px] flex flex-col bg-surface-50 dark:bg-surface-900 transition-colors">
        <ReadingHistory onBack={() => setView('main')} />
      </div>
    );
  }

  if (view === 'settings') {
    return (
      <div className="w-[420px] h-[560px] flex flex-col bg-surface-50 dark:bg-surface-900 transition-colors">
        <SettingsPanel
          settings={settings}
          onUpdate={updateSettings}
          onBack={() => setView('main')}
        />
      </div>
    );
  }

  /* Main view */
  return (
    <div className="w-[420px] h-[560px] flex flex-col bg-surface-50 dark:bg-surface-900 transition-colors">
      {/* Header */}
      <Header
        title={tabInfo.title}
        url={tabInfo.url}
        theme={theme}
        onToggleTheme={toggleTheme}
        onOpenSettings={() => setView('settings')}
      />

      {/* Scrollable content area */}
      <div className="flex-1 overflow-y-auto py-3 space-y-3 min-h-0">
        {/* Error display */}
        {(extraction.error || ai.error) && (
          <div className="px-4 animate-fade-in">
            <div className="bg-red-50 dark:bg-red-900/10 border border-red-200 dark:border-red-800/30 rounded-xl p-3">
              <p className="text-xs text-red-600 dark:text-red-400">
                {extraction.error || ai.error}
              </p>
            </div>
          </div>
        )}

        {/* Scanning progress */}
        {extraction.isScanning && extraction.scanProgress && (
          <div className="px-4 animate-fade-in">
            <div className="card p-3 flex items-center gap-3">
              <div className="w-5 h-5 border-2 border-amber-500/30 border-t-amber-500 rounded-full animate-spin" />
              <div>
                <p className="text-xs font-medium text-gray-700 dark:text-gray-200">
                  Scanning page with AI Vision...
                </p>
                <p className="text-[10px] text-gray-400 dark:text-gray-500">
                  {extraction.scanProgress}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Action buttons */}
        <ActionButtons
          onExtract={extraction.extract}
          onScanPage={extraction.scanPage}
          onSummarize={handleSummarize}
          onExplain={handleExplain}
          onSimplify={handleSimplify}
          onSpeak={handleSpeak}
          onChat={handleOpenChat}
          isExtracting={extraction.isExtracting}
          isScanning={extraction.isScanning}
          isProcessing={ai.isProcessing}
          hasContent={!!extraction.extracted}
          isAudioLoading={audio.isLoading}
        />

        {/* Extraction result */}
        {extraction.extracted && (
          <ExtractionPanel extracted={extraction.extracted} />
        )}

        {/* AI response */}
        {(ai.isProcessing || ai.response) && ai.currentAction && (
          <AIResponsePanel
            response={ai.response ?? ''}
            action={ai.currentAction}
            isProcessing={ai.isProcessing}
          />
        )}

        {/* Audio player */}
        <AudioPlayer
          {...audio}
          onPause={audio.pause}
          onResume={audio.resume}
          onStop={audio.stop}
          onSetVolume={audio.setVolume}
          onSetPlaybackRate={audio.setPlaybackRate}
          onSeek={audio.seek}
        />
      </div>

      {/* Footer */}
      <footer className="px-4 py-2 border-t border-gray-100 dark:border-gray-700/50 flex items-center justify-between">
        <button
          onClick={() => setView('history')}
          className="btn-ghost text-[11px] flex items-center gap-1"
          id="open-history"
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" />
          </svg>
          History
        </button>
        <span className="text-[10px] text-gray-300 dark:text-gray-600">
          AI Web Reader Pro v1.0
        </span>
      </footer>
    </div>
  );
};
