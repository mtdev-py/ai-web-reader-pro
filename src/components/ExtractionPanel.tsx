/* ============================================================
 * ExtractionPanel — Shows extracted content preview with metadata
 * ============================================================ */

import React from 'react';
import { ExtractedContent } from '@/types';

interface ExtractionPanelProps {
  extracted: ExtractedContent;
}

export const ExtractionPanel: React.FC<ExtractionPanelProps> = ({ extracted }) => {
  const { metadata, headings, content } = extracted;
  const preview = content.length > 400 ? content.substring(0, 400) + '...' : content;

  return (
    <div className="px-4 animate-slide-up">
      <div className="card p-3">
        {/* Metadata badges */}
        <div className="flex flex-wrap gap-1.5 mb-3">
          <span className="badge-info">
            {metadata.wordCount.toLocaleString()} words
          </span>
          <span className="badge-success">
            ~{metadata.readingTime} min read
          </span>
          <span className="badge-warning">
            {metadata.language.toUpperCase()}
          </span>
          {(metadata as Record<string, unknown>).qualityScore !== undefined && (
            <span className={`badge ${
              ((metadata as Record<string, unknown>).qualityScore as number) >= 60
                ? 'badge-success'
                : (metadata as Record<string, unknown>).qualityScore as number >= 30
                  ? 'badge-warning'
                  : 'badge-error'
            }`}>
              Quality: {(metadata as Record<string, unknown>).qualityScore as number}%
            </span>
          )}
          {extracted.ocrText && (
            <span className="badge bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300">
              👁 OCR Vision
            </span>
          )}
        </div>

        {/* Headings */}
        {headings.length > 0 && (
          <div className="mb-3">
            <h3 className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1.5">
              Structure
            </h3>
            <div className="flex flex-wrap gap-1">
              {headings.slice(0, 5).map((h, i) => (
                <span
                  key={i}
                  className="text-xs px-2 py-0.5 bg-gray-100 dark:bg-surface-700 rounded-md text-gray-600 dark:text-gray-300 truncate max-w-[180px]"
                >
                  {h}
                </span>
              ))}
              {headings.length > 5 && (
                <span className="text-xs text-gray-400 dark:text-gray-500 self-center">
                  +{headings.length - 5} more
                </span>
              )}
            </div>
          </div>
        )}

        {/* Content preview */}
        <div>
          <h3 className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1.5">
            Preview
          </h3>
          <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed whitespace-pre-line max-h-32 overflow-y-auto pr-1">
            {preview}
          </p>
        </div>
      </div>
    </div>
  );
};
