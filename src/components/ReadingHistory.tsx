/* ============================================================
 * ReadingHistory — Browsable list of past AI interactions
 * ============================================================ */

import React, { useState, useEffect, useCallback } from 'react';
import { HistoryEntry, ExtensionResponse } from '@/types';

interface ReadingHistoryProps {
  onBack: () => void;
}

const ArrowLeftIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="19" y1="12" x2="5" y2="12" /><polyline points="12 19 5 12 12 5" />
  </svg>
);

const TrashIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
  </svg>
);

const ExternalLinkIcon = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" /><polyline points="15 3 21 3 21 9" /><line x1="10" y1="14" x2="21" y2="3" />
  </svg>
);

const ACTION_COLORS: Record<string, string> = {
  summarize: 'badge-info',
  explain: 'badge-success',
  simplify: 'badge-warning',
  askQuestion: 'badge-error',
};

function timeAgo(timestamp: number): string {
  const diff = Date.now() - timestamp;
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export const ReadingHistory: React.FC<ReadingHistoryProps> = ({ onBack }) => {
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    chrome.runtime.sendMessage({ action: 'GET_HISTORY' }, (response: ExtensionResponse<HistoryEntry[]>) => {
      if (response?.success && response.data) {
        setHistory(response.data);
      }
      setIsLoading(false);
    });
  }, []);

  const clearAll = useCallback(() => {
    chrome.runtime.sendMessage({ action: 'CLEAR_HISTORY' }, () => {
      setHistory([]);
    });
  }, []);

  return (
    <div className="flex flex-col h-full animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 dark:border-gray-700/50">
        <div className="flex items-center gap-2">
          <button onClick={onBack} className="btn-icon" id="history-back">
            <ArrowLeftIcon />
          </button>
          <h2 className="text-sm font-semibold text-gray-900 dark:text-white">Reading History</h2>
        </div>
        {history.length > 0 && (
          <button onClick={clearAll} className="btn-ghost text-xs text-red-500 hover:text-red-600 flex items-center gap-1" id="clear-history">
            <TrashIcon /> Clear
          </button>
        )}
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2 min-h-0">
        {isLoading ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="card p-3 animate-pulse">
                <div className="h-3 bg-gray-100 dark:bg-surface-700 rounded w-3/4 mb-2" />
                <div className="h-2 bg-gray-100 dark:bg-surface-700 rounded w-1/2" />
              </div>
            ))}
          </div>
        ) : history.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center py-8">
            <div className="w-12 h-12 rounded-2xl bg-gray-100 dark:bg-surface-700 flex items-center justify-center mb-3">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-gray-400">
                <circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" />
              </svg>
            </div>
            <p className="text-sm text-gray-500 dark:text-gray-400">No history yet</p>
            <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
              Your reading activity will appear here
            </p>
          </div>
        ) : (
          history.map((entry) => (
            <div key={entry.id} className="card p-3 hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <h4 className="text-xs font-medium text-gray-900 dark:text-white truncate">
                    {entry.title}
                  </h4>
                  <p className="text-[10px] text-gray-400 dark:text-gray-500 mt-0.5 flex items-center gap-1">
                    <span>{timeAgo(entry.timestamp)}</span>
                    <span>·</span>
                    <span>{entry.wordCount} words</span>
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <span className={ACTION_COLORS[entry.action] ?? 'badge-info'}>
                    {entry.action}
                  </span>
                  <a
                    href={entry.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-icon p-1"
                    title="Open page"
                  >
                    <ExternalLinkIcon />
                  </a>
                </div>
              </div>
              {entry.summary && (
                <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-1.5 line-clamp-2 leading-relaxed">
                  {entry.summary}
                </p>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};
