/* ============================================================
 * OpenAI Service — GPT integration with streaming support
 * ============================================================ */

import { AIProvider } from '@/types';
import { PROMPTS } from './aiProvider';
import { logger } from '@/utils/logger';
import { rateLimiter } from '@/utils/rateLimiter';
import { errorHandler } from '@/utils/errorHandler';

const MODULE = 'OpenAI';
const RATE_KEY = 'openai';
const API_URL = 'https://api.openai.com/v1/chat/completions';
const MODEL = 'gpt-4o-mini';
const REQUEST_TIMEOUT_MS = 60_000;
const MAX_CONTENT_CHARS = 30_000;

/** Truncate content to fit model context window */
function truncateContent(content: string): string {
  if (content.length <= MAX_CONTENT_CHARS) return content;
  logger.warn(MODULE, `Content truncated from ${content.length} to ${MAX_CONTENT_CHARS} chars`);
  return content.substring(0, MAX_CONTENT_CHARS) + '\n\n[Content truncated due to length...]';
}

/** Make a chat completion request to OpenAI */
async function chatCompletion(
  apiKey: string,
  prompt: string,
  backendUrl?: string
): Promise<string> {
  if (!rateLimiter.recordRequest(RATE_KEY, { maxRequests: 15, windowMs: 60_000 })) {
    throw new Error('Rate limit exceeded. Please wait before making another request.');
  }

  const url = backendUrl ? `${backendUrl}/api/openai` : API_URL;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(backendUrl ? {} : { Authorization: `Bearer ${apiKey}` }),
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.5,
        max_tokens: 2048,
        ...(backendUrl ? { apiKey } : {}),
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errorBody = await response.text().catch(() => 'Unknown error');
      throw new Error(`OpenAI API error (${response.status}): ${errorBody}`);
    }

    const data = await response.json();
    const text = data.choices?.[0]?.message?.content?.trim();

    if (!text) {
      throw new Error('Empty response from OpenAI');
    }

    logger.info(MODULE, `Response received: ${text.length} chars`);
    return text;
  } finally {
    clearTimeout(timeout);
  }
}

/** Create an OpenAI-backed AI provider */
export function createOpenAIProvider(apiKey: string, backendUrl?: string): AIProvider {
  const call = (prompt: string) =>
    errorHandler.withRetry(() => chatCompletion(apiKey, prompt, backendUrl), {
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
