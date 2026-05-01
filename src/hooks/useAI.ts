/* ============================================================
 * useAI — Hook for AI actions with session state persistence
 * ============================================================ */

import { useState, useCallback, useEffect } from 'react';
import { AIAction, ExtractedContent, ExtensionResponse } from '@/types';

interface AIState {
  isProcessing: boolean;
  response: string | null;
  currentAction: AIAction | null;
  error: string | null;
}

export function useAI() {
  const [state, setState] = useState<AIState>({
    isProcessing: false,
    response: null,
    currentAction: null,
    error: null,
  });

  /** Restore last AI response from session state on mount */
  useEffect(() => {
    chrome.runtime.sendMessage(
      { action: 'GET_SESSION_STATE' },
      (response: ExtensionResponse<{ aiResponse: string | null; aiAction: string | null }>) => {
        if (response?.success && response.data?.aiResponse) {
          setState({
            isProcessing: false,
            response: response.data.aiResponse,
            currentAction: (response.data.aiAction as AIAction) ?? null,
            error: null,
          });
        }
      }
    );
  }, []);

  const runAction = useCallback(
    (action: AIAction, extracted: ExtractedContent, question?: string) => {
      setState({ isProcessing: true, response: null, currentAction: action, error: null });

      const actionMap: Record<AIAction, string> = {
        summarize: 'SUMMARIZE',
        explain: 'EXPLAIN',
        simplify: 'SIMPLIFY',
        askQuestion: 'ASK_QUESTION',
      };

      chrome.runtime.sendMessage(
        {
          action: actionMap[action],
          payload: {
            content: extracted.content,
            extracted,
            ...(question ? { question } : {}),
          },
        },
        (response: ExtensionResponse<string>) => {
          if (response?.success && response.data) {
            setState({
              isProcessing: false,
              response: response.data,
              currentAction: action,
              error: null,
            });
          } else {
            setState({
              isProcessing: false,
              response: null,
              currentAction: action,
              error: response?.error ?? 'AI processing failed',
            });
          }
        }
      );
    },
    []
  );

  const clearResponse = useCallback(() => {
    setState({ isProcessing: false, response: null, currentAction: null, error: null });
  }, []);

  return { ...state, runAction, clearResponse };
}
