/* ============================================================
 * ActionButtons — Grid of primary action buttons (includes OCR scan)
 * ============================================================ */

import React from 'react';

interface ActionButtonsProps {
  onExtract: () => void;
  onScanPage: () => void;
  onSummarize: () => void;
  onExplain: () => void;
  onSimplify: () => void;
  onSpeak: () => void;
  onChat: () => void;
  isExtracting: boolean;
  isScanning: boolean;
  isProcessing: boolean;
  hasContent: boolean;
  isAudioLoading: boolean;
}

const ExtractIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="4 7 4 4 20 4 20 7" /><line x1="9" y1="20" x2="15" y2="20" />
    <line x1="12" y1="4" x2="12" y2="20" />
  </svg>
);

const ScanIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 7V5a2 2 0 0 1 2-2h2" /><path d="M17 3h2a2 2 0 0 1 2 2v2" />
    <path d="M21 17v2a2 2 0 0 1-2 2h-2" /><path d="M7 21H5a2 2 0 0 1-2-2v-2" />
    <circle cx="12" cy="12" r="3" /><path d="M12 5v2" /><path d="M12 17v2" />
    <path d="M5 12h2" /><path d="M17 12h2" />
  </svg>
);

const SummarizeIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="21" y1="10" x2="3" y2="10" /><line x1="21" y1="6" x2="3" y2="6" />
    <line x1="21" y1="14" x2="3" y2="14" /><line x1="21" y1="18" x2="3" y2="18" />
  </svg>
);

const ExplainIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10" /><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
    <line x1="12" y1="17" x2="12.01" y2="17" />
  </svg>
);

const SimplifyIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
  </svg>
);

const SpeakIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
    <path d="M19.07 4.93a10 10 0 0 1 0 14.14" /><path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
  </svg>
);

const ChatIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
  </svg>
);

interface ActionBtnProps {
  icon: React.ReactNode;
  label: string;
  sublabel?: string;
  onClick: () => void;
  disabled: boolean;
  loading?: boolean;
  id: string;
  highlight?: boolean;
}

const ActionBtn: React.FC<ActionBtnProps> = ({ icon, label, sublabel, onClick, disabled, loading, id, highlight }) => (
  <button
    id={id}
    onClick={onClick}
    disabled={disabled}
    className={`action-button relative overflow-hidden group ${
      highlight
        ? 'border-amber-300 dark:border-amber-600 bg-amber-50 dark:bg-amber-950/20 text-amber-600 dark:text-amber-400 hover:border-amber-400 dark:hover:border-amber-500 hover:bg-amber-100 dark:hover:bg-amber-950/30'
        : ''
    }`}
  >
    {loading ? (
      <div className="w-5 h-5 border-2 border-brand-500/30 border-t-brand-500 rounded-full animate-spin" />
    ) : (
      <span className="group-hover:scale-110 transition-transform duration-200">{icon}</span>
    )}
    <span className="text-[11px] font-medium leading-tight">{label}</span>
    {sublabel && (
      <span className="text-[9px] opacity-60 -mt-1 leading-none">{sublabel}</span>
    )}
    {loading && <div className="absolute inset-0 shimmer-bg rounded-xl" />}
  </button>
);

export const ActionButtons: React.FC<ActionButtonsProps> = ({
  onExtract, onScanPage, onSummarize, onExplain, onSimplify, onSpeak, onChat,
  isExtracting, isScanning, isProcessing, hasContent, isAudioLoading,
}) => {
  return (
    <div className="px-4 space-y-2 animate-fade-in">
      {/* Top row: extraction methods */}
      <div className="grid grid-cols-2 gap-2">
        <ActionBtn
          id="btn-extract"
          icon={<ExtractIcon />}
          label="Extract Text"
          sublabel="DOM only"
          onClick={onExtract}
          disabled={isExtracting || isScanning}
          loading={isExtracting}
        />
        <ActionBtn
          id="btn-scan"
          icon={<ScanIcon />}
          label="Scan Page"
          sublabel="OCR + images"
          onClick={onScanPage}
          disabled={isExtracting || isScanning}
          loading={isScanning}
          highlight
        />
      </div>

      {/* Bottom grid: AI actions */}
      <div className="grid grid-cols-5 gap-1.5">
        <ActionBtn id="btn-summarize" icon={<SummarizeIcon />} label="Summary" onClick={onSummarize} disabled={!hasContent || isProcessing} loading={isProcessing} />
        <ActionBtn id="btn-explain" icon={<ExplainIcon />} label="Explain" onClick={onExplain} disabled={!hasContent || isProcessing} />
        <ActionBtn id="btn-simplify" icon={<SimplifyIcon />} label="Simplify" onClick={onSimplify} disabled={!hasContent || isProcessing} />
        <ActionBtn id="btn-speak" icon={<SpeakIcon />} label="Speak" onClick={onSpeak} disabled={!hasContent || isAudioLoading} loading={isAudioLoading} />
        <ActionBtn id="btn-chat" icon={<ChatIcon />} label="Ask" onClick={onChat} disabled={!hasContent} />
      </div>
    </div>
  );
};
