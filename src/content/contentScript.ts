/* ============================================================
 * Content Script — Injected into pages on demand via chrome.scripting
 *
 * This file is self-contained (no React, no external services).
 * It runs in the page context, extracts content, and returns the result.
 * ============================================================ */

import { extractPageContent } from './domExtractor';
import { cleanContent, computeQualityScore } from './readabilityEngine';

(function aiWebReaderExtract() {
  try {
    const raw = extractPageContent();
    const cleanedContent = cleanContent(raw.content);
    const qualityScore = computeQualityScore(cleanedContent);

    const result = {
      ...raw,
      content: cleanedContent,
      metadata: {
        ...raw.metadata,
        wordCount: cleanedContent.split(/\s+/).filter(Boolean).length,
        readingTime: Math.max(1, Math.ceil(cleanedContent.split(/\s+/).filter(Boolean).length / 230)),
        qualityScore,
      },
    };

    /* Store result in a global variable for the background script to retrieve */
    (window as unknown as Record<string, unknown>).__AI_WEB_READER_RESULT__ = result;
  } catch (error) {
    (window as unknown as Record<string, unknown>).__AI_WEB_READER_RESULT__ = {
      error: error instanceof Error ? error.message : 'Unknown extraction error',
    };
  }
})();
