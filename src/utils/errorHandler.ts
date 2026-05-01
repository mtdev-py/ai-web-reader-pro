/* ============================================================
 * Error Handler — Centralized error management with user-friendly messages
 * ============================================================ */

import { logger } from './logger';

/** Known error categories for user-friendly messages */
type ErrorCategory =
  | 'API_FAILURE'
  | 'INVALID_KEY'
  | 'TIMEOUT'
  | 'EMPTY_EXTRACTION'
  | 'UNSUPPORTED_PAGE'
  | 'RATE_LIMITED'
  | 'NETWORK'
  | 'STORAGE'
  | 'TTS'
  | 'UNKNOWN';

interface AppError {
  category: ErrorCategory;
  message: string;
  userMessage: string;
  originalError?: unknown;
}

const USER_MESSAGES: Record<ErrorCategory, string> = {
  API_FAILURE: 'The AI service encountered an error. Please try again.',
  INVALID_KEY: 'Your API key is invalid or expired. Please check your settings.',
  TIMEOUT: 'The request took too long. Please try again.',
  EMPTY_EXTRACTION: 'No readable content was found on this page.',
  UNSUPPORTED_PAGE: 'This type of page is not supported for content extraction.',
  RATE_LIMITED: 'Too many requests. Please wait a moment and try again.',
  NETWORK: 'Network error. Please check your internet connection.',
  STORAGE: 'Failed to save or load data. Please try again.',
  TTS: 'Text-to-speech encountered an error. Please check your ElevenLabs settings.',
  UNKNOWN: 'An unexpected error occurred. Please try again.',
};

function categorizeError(error: unknown): ErrorCategory {
  if (error instanceof TypeError && error.message.includes('fetch')) {
    return 'NETWORK';
  }

  if (error instanceof DOMException && error.name === 'AbortError') {
    return 'TIMEOUT';
  }

  const message = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();

  if (message.includes('401') || message.includes('unauthorized') || message.includes('invalid api key')) {
    return 'INVALID_KEY';
  }
  if (message.includes('429') || message.includes('rate limit') || message.includes('quota')) {
    return 'RATE_LIMITED';
  }
  if (message.includes('timeout') || message.includes('timed out')) {
    return 'TIMEOUT';
  }
  if (message.includes('network') || message.includes('failed to fetch') || message.includes('net::')) {
    return 'NETWORK';
  }
  if (message.includes('storage') || message.includes('quota exceeded')) {
    return 'STORAGE';
  }
  if (message.includes('400') || message.includes('500') || message.includes('503')) {
    return 'API_FAILURE';
  }

  return 'UNKNOWN';
}

function createAppError(error: unknown, overrideCategory?: ErrorCategory): AppError {
  const category = overrideCategory ?? categorizeError(error);
  const message = error instanceof Error ? error.message : String(error);

  return {
    category,
    message,
    userMessage: USER_MESSAGES[category],
    originalError: error,
  };
}

function handleError(module: string, error: unknown, overrideCategory?: ErrorCategory): AppError {
  const appError = createAppError(error, overrideCategory);
  logger.error(module, appError.message, {
    category: appError.category,
    originalError: appError.originalError,
  });
  return appError;
}

/** Wraps an async function with error handling and optional retry */
async function withRetry<T>(
  fn: () => Promise<T>,
  options: { maxRetries?: number; baseDelayMs?: number; module?: string } = {}
): Promise<T> {
  const { maxRetries = 3, baseDelayMs = 1000, module = 'Retry' } = options;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      const isLastAttempt = attempt === maxRetries;
      const appError = createAppError(error);

      /* Do not retry auth or extraction errors */
      if (appError.category === 'INVALID_KEY' || appError.category === 'EMPTY_EXTRACTION') {
        throw error;
      }

      if (isLastAttempt) {
        logger.error(module, `All ${maxRetries + 1} attempts failed`);
        throw error;
      }

      const delay = baseDelayMs * Math.pow(2, attempt) + Math.random() * 500;
      logger.warn(module, `Attempt ${attempt + 1} failed, retrying in ${Math.round(delay)}ms...`);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  throw new Error('Retry loop exited unexpectedly');
}

export const errorHandler = {
  handle: handleError,
  create: createAppError,
  categorize: categorizeError,
  withRetry,
  USER_MESSAGES,
};
