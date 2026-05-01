/* ============================================================
 * useExtraction — Hook for content extraction + OCR scanning
 *                 with session state persistence
 * ============================================================ */

import { useState, useCallback, useEffect } from 'react';
import { ExtractedContent, ExtensionResponse } from '@/types';

interface ExtractionState {
  isExtracting: boolean;
  isScanning: boolean;
  extracted: ExtractedContent | null;
  error: string | null;
  scanProgress: string | null;
}

export function useExtraction() {
  const [state, setState] = useState<ExtractionState>({
    isExtracting: false,
    isScanning: false,
    extracted: null,
    error: null,
    scanProgress: null,
  });

  /** Restore last extraction from session state on mount */
  useEffect(() => {
    chrome.runtime.sendMessage(
      { action: 'GET_SESSION_STATE' },
      (response: ExtensionResponse<{ extracted: ExtractedContent | null }>) => {
        if (response?.success && response.data?.extracted) {
          setState((prev) => ({ ...prev, extracted: response.data!.extracted }));
        }
      }
    );
  }, []);

  /** Standard DOM extraction (text only) */
  const extract = useCallback(() => {
    setState((prev) => ({ ...prev, isExtracting: true, error: null }));

    chrome.runtime.sendMessage(
      { action: 'EXTRACT_CONTENT' },
      (response: ExtensionResponse<ExtractedContent>) => {
        if (response?.success && response.data) {
          setState({ isExtracting: false, isScanning: false, extracted: response.data, error: null, scanProgress: null });
        } else {
          setState({
            isExtracting: false,
            isScanning: false,
            extracted: null,
            error: response?.error ?? 'Failed to extract content',
            scanProgress: null,
          });
        }
      }
    );
  }, []);

  /** Full-page OCR scan (captures screenshots + Vision AI) */
  const scanPage = useCallback(() => {
    setState((prev) => ({
      ...prev,
      isScanning: true,
      error: null,
      scanProgress: 'Capturing page screenshots...',
    }));

    chrome.runtime.sendMessage(
      { action: 'SCAN_PAGE' },
      (response: ExtensionResponse<ExtractedContent>) => {
        if (response?.success && response.data) {
          setState({
            isExtracting: false,
            isScanning: false,
            extracted: response.data,
            error: null,
            scanProgress: null,
          });
        } else {
          setState({
            isExtracting: false,
            isScanning: false,
            extracted: null,
            error: response?.error ?? 'Page scan failed',
            scanProgress: null,
          });
        }
      }
    );
  }, []);

  const clearExtraction = useCallback(() => {
    setState({ isExtracting: false, isScanning: false, extracted: null, error: null, scanProgress: null });
  }, []);

  return { ...state, extract, scanPage, clearExtraction };
}
