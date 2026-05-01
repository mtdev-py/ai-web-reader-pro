/* ============================================================
 * OCR Service — Vision-based text extraction from images
 *
 * Uses GPT-4o Vision or Gemini Vision to extract text from
 * screenshots and images that contain text content rendered
 * as images (anti-copy protection, course platforms, etc.)
 * ============================================================ */

import { AppSettings } from '@/types';
import { logger } from '@/utils/logger';
import { rateLimiter } from '@/utils/rateLimiter';
import { errorHandler } from '@/utils/errorHandler';

const MODULE = 'OCRService';
const REQUEST_TIMEOUT_MS = 120_000;

/** System prompt for OCR extraction */
const OCR_PROMPT = `You are an expert OCR system. Extract ALL text visible in this image with perfect accuracy.

Rules:
- Extract every single word, number, and symbol visible in the image
- Preserve the original structure: headings, paragraphs, lists, tables, questions, answers
- If there are multiple columns, read left to right, top to bottom
- Include text from buttons, labels, captions, and any UI element that contains readable text
- Preserve formatting markers: use # for headings, - for lists, > for quotes
- If text is partially obscured, extract what is readable and note "[partially visible]"
- Do NOT describe the image — only output the extracted text
- Do NOT add any commentary or explanation
- Output ONLY the extracted text content, nothing else
- If there is no readable text in the image, respond with "[no text detected]"`;

/** Extract text from a screenshot using OpenAI GPT-4o Vision */
async function extractWithOpenAI(
  base64Image: string,
  apiKey: string,
  backendUrl?: string
): Promise<string> {
  const url = backendUrl ? `${backendUrl}/api/openai` : 'https://api.openai.com/v1/chat/completions';
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const imageContent = base64Image.startsWith('data:')
      ? base64Image
      : `data:image/png;base64,${base64Image}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(backendUrl ? {} : { Authorization: `Bearer ${apiKey}` }),
      },
      body: JSON.stringify({
        model: 'gpt-4o',
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: OCR_PROMPT },
              {
                type: 'image_url',
                image_url: { url: imageContent, detail: 'high' },
              },
            ],
          },
        ],
        max_tokens: 4096,
        temperature: 0.1,
        ...(backendUrl ? { apiKey } : {}),
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errorBody = await response.text().catch(() => 'Unknown error');
      throw new Error(`OpenAI Vision error (${response.status}): ${errorBody}`);
    }

    const data = await response.json();
    const text = data.choices?.[0]?.message?.content?.trim() ?? '';

    if (text === '[no text detected]') return '';

    logger.info(MODULE, `OpenAI OCR extracted ${text.length} chars`);
    return text;
  } finally {
    clearTimeout(timeout);
  }
}

/** Extract text from a screenshot using Google Gemini Vision */
async function extractWithGemini(
  base64Image: string,
  apiKey: string,
  backendUrl?: string
): Promise<string> {
  const model = 'gemini-2.0-flash';
  const url = backendUrl
    ? `${backendUrl}/api/gemini`
    : `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    /* Strip data URI prefix for Gemini inline format */
    const rawBase64 = base64Image.replace(/^data:image\/\w+;base64,/, '');

    const body = backendUrl
      ? { prompt: OCR_PROMPT, image: rawBase64, apiKey }
      : {
          contents: [
            {
              parts: [
                { text: OCR_PROMPT },
                {
                  inlineData: {
                    mimeType: 'image/png',
                    data: rawBase64,
                  },
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.1,
            maxOutputTokens: 4096,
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
      throw new Error(`Gemini Vision error (${response.status}): ${errorBody}`);
    }

    const data = await response.json();

    if (backendUrl && data.text) return data.text;

    const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? '';

    if (text === '[no text detected]') return '';

    logger.info(MODULE, `Gemini OCR extracted ${text.length} chars`);
    return text;
  } finally {
    clearTimeout(timeout);
  }
}

/** Extract text from a single image using the configured AI provider */
export async function extractTextFromImage(
  base64Image: string,
  settings: AppSettings
): Promise<string> {
  const { aiProvider, openaiApiKey, geminiApiKey, useBackendProxy, backendUrl } = settings;
  const rateLimitKey = `ocr_${aiProvider}`;

  if (!rateLimiter.recordRequest(rateLimitKey, { maxRequests: 20, windowMs: 60_000 })) {
    throw new Error('OCR rate limit exceeded. Please wait before scanning again.');
  }

  const proxy = useBackendProxy ? backendUrl : undefined;

  if (aiProvider === 'openai') {
    if (!openaiApiKey && !useBackendProxy) {
      throw new Error('OpenAI API key is required for OCR. Configure in settings.');
    }
    return errorHandler.withRetry(
      () => extractWithOpenAI(base64Image, openaiApiKey, proxy),
      { maxRetries: 1, baseDelayMs: 2000, module: MODULE }
    );
  }

  if (aiProvider === 'gemini') {
    if (!geminiApiKey && !useBackendProxy) {
      throw new Error('Gemini API key is required for OCR. Configure in settings.');
    }
    return errorHandler.withRetry(
      () => extractWithGemini(base64Image, geminiApiKey, proxy),
      { maxRetries: 1, baseDelayMs: 2000, module: MODULE }
    );
  }

  throw new Error(`Unsupported OCR provider: ${aiProvider}`);
}

/** Process multiple screenshots and combine extracted text */
export async function extractTextFromScreenshots(
  screenshots: string[],
  settings: AppSettings,
  onProgress?: (current: number, total: number) => void
): Promise<string> {
  const results: string[] = [];

  for (let i = 0; i < screenshots.length; i++) {
    onProgress?.(i + 1, screenshots.length);
    logger.info(MODULE, `Processing screenshot ${i + 1}/${screenshots.length}`);

    const text = await extractTextFromImage(screenshots[i], settings);
    if (text.trim()) {
      results.push(text);
    }

    /* Small delay between requests to avoid rate limits */
    if (i < screenshots.length - 1) {
      await new Promise((r) => setTimeout(r, 500));
    }
  }

  /* Deduplicate overlapping content between consecutive screenshots */
  const combined = deduplicateOverlaps(results);

  logger.info(MODULE, `OCR complete: ${combined.length} chars from ${screenshots.length} screenshots`);
  return combined;
}

/** Remove overlapping text between consecutive screenshot extractions */
function deduplicateOverlaps(texts: string[]): string {
  if (texts.length <= 1) return texts.join('');

  const merged: string[] = [texts[0]];

  for (let i = 1; i < texts.length; i++) {
    const prev = merged[merged.length - 1];
    const curr = texts[i];

    /* Find overlap: check if the end of prev matches the start of curr */
    const prevLines = prev.split('\n');
    const currLines = curr.split('\n');
    let overlapStart = 0;

    /* Check last N lines of previous against first N lines of current */
    const maxCheck = Math.min(10, prevLines.length, currLines.length);
    for (let overlap = maxCheck; overlap >= 2; overlap--) {
      const prevEnd = prevLines.slice(-overlap).map((l) => l.trim().toLowerCase()).join('|');
      const currStart = currLines.slice(0, overlap).map((l) => l.trim().toLowerCase()).join('|');

      if (prevEnd === currStart) {
        overlapStart = overlap;
        break;
      }
    }

    if (overlapStart > 0) {
      /* Skip overlapping lines from current */
      merged.push(currLines.slice(overlapStart).join('\n'));
    } else {
      merged.push(curr);
    }
  }

  return merged.join('\n\n');
}

export const ocrService = {
  extractTextFromImage,
  extractTextFromScreenshots,
};
