/* ============================================================
 * Gemini Service — Google Generative AI integration
 * ============================================================ */

import { AIProvider } from '@/types';
import { PROMPTS } from './aiProvider';
import { logger } from '@/utils/logger';
import { rateLimiter } from '@/utils/rateLimiter';
import { errorHandler } from '@/utils/errorHandler';

const MODULE = 'Gemini';
const RATE_KEY = 'gemini';
const MODEL = 'gemini-2.0-flash';
const REQUEST_TIMEOUT_MS = 60_000;
const MAX_CONTENT_CHARS = 50_000;

function getApiUrl(apiKey: string): string {
  return `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${apiKey}`;
}

/** Truncate content to fit model context */
function truncateContent(content: string): string {
  if (content.length <= MAX_CONTENT_CHARS) return content;
  logger.warn(MODULE, `Content truncated from ${content.length} to ${MAX_CONTENT_CHARS} chars`);
  return content.substring(0, MAX_CONTENT_CHARS) + '\n\n[Content truncated due to length...]';
}

/** Make a content generation request to Gemini */
async function generateContent(
  apiKey: string,
  prompt: string,
  backendUrl?: string
): Promise<string> {
  if (!rateLimiter.recordRequest(RATE_KEY, { maxRequests: 15, windowMs: 60_000 })) {
    throw new Error('Rate limit exceeded. Please wait before making another request.');
  }

  const url = backendUrl ? `${backendUrl}/api/gemini` : getApiUrl(apiKey);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const body = backendUrl
      ? { prompt, apiKey }
      : {
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.5,
            maxOutputTokens: 2048,
            topP: 0.9,
          },
        };

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errorBody = await response.text().catch(() => 'Unknown error');
      throw new Error(`Gemini API error (${response.status}): ${errorBody}`);
    }

    const data = await response.json();

    /* Handle proxy response format */
    if (backendUrl && data.text) {
      return data.text;
    }

    /* Handle native Gemini response format */
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();

    if (!text) {
      throw new Error('Empty response from Gemini');
    }

    logger.info(MODULE, `Response received: ${text.length} chars`);
    return text;
  } finally {
    clearTimeout(timeout);
  }
}

/** Create a Gemini-backed AI provider */
export function createGeminiProvider(apiKey: string, backendUrl?: string): AIProvider {
  const call = (prompt: string) =>
    errorHandler.withRetry(() => generateContent(apiKey, prompt, backendUrl), {
      maxRetries: 2,
      baseDelayMs: 1000,
      module: MODULE,
    });

  return {
    async summarize(content: string): Promise<string> {
      return call(PROMPTS.summarize(truncateContent(content)));
    },
    async explain(content: string): Promise<string> {
      return call(PROMPTS.explain(truncateContent(content)));
    },
    async simplify(content: string): Promise<string> {
      return call(PROMPTS.simplify(truncateContent(content)));
    },
    async askQuestion(content: string, question: string): Promise<string> {
      return call(PROMPTS.askQuestion(truncateContent(content), question));
    },
  };
}
