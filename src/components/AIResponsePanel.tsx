/* ============================================================
 * AIResponsePanel — Displays AI-generated content with export options
 * ============================================================ */

import React, { useCallback } from 'react';
import { AIAction } from '@/types';

interface AIResponsePanelProps {
  response: string;
  action: AIAction;
  isProcessing: boolean;
}

const ACTION_LABELS: Record<AIAction, string> = {
  summarize: 'Summary',
  explain: 'Explanation',
  simplify: 'Simplified',
  askQuestion: 'Answer',
};

const CopyIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="9" y="9" width="13" height="13" rx="2" ry="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
  </svg>
);

const DownloadIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" />
  </svg>
);

export const AIResponsePanel: React.FC<AIResponsePanelProps> = ({ response, action, isProcessing }) => {
  const copyToClipboard = useCallback(() => {
    navigator.clipboard.writeText(response);
  }, [response]);

  const downloadMarkdown = useCallback(() => {
    const blob = new Blob([`# ${ACTION_LABELS[action]}\n\n${response}`], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${action}-${Date.now()}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }, [response, action]);

  if (isProcessing) {
    return (
      <div className="px-4 animate-fade-in">
        <div className="card p-4">
          <div className="flex items-center gap-3">
            <div className="w-5 h-5 border-2 border-brand-500/30 border-t-brand-500 rounded-full animate-spin" />
            <span className="text-sm text-gray-500 dark:text-gray-400 animate-pulse-soft">
              AI is processing your content...
            </span>
          </div>
          <div className="mt-3 space-y-2">
            <div className="h-3 bg-gray-100 dark:bg-surface-700 rounded-full shimmer-bg" />
            <div className="h-3 bg-gray-100 dark:bg-surface-700 rounded-full shimmer-bg w-4/5" />
            <div className="h-3 bg-gray-100 dark:bg-surface-700 rounded-full shimmer-bg w-3/5" />
          </div>
        </div>
      </div>
    );
  }

  if (!response) return null;

  return (
    <div className="px-4 animate-slide-up">
      <div className="card p-3">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-xs font-semibold text-brand-600 dark:text-brand-400 uppercase tracking-wider">
            {ACTION_LABELS[action]}
          </h3>
          <div className="flex items-center gap-1">
            <button onClick={copyToClipboard} className="btn-ghost text-xs flex items-center gap-1" id="copy-response" title="Copy to clipboard">
              <CopyIcon /> Copy
            </button>
            <button onClick={downloadMarkdown} className="btn-ghost text-xs flex items-center gap-1" id="download-response" title="Download as Markdown">
              <DownloadIcon /> .md
            </button>
          </div>
        </div>

        <div className="text-sm text-gray-700 dark:text-gray-200 leading-relaxed whitespace-pre-line max-h-64 overflow-y-auto pr-1">
          {response}
        </div>
      </div>
    </div>
  );
};
