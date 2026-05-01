/* ============================================================
 * ElevenLabs Service — Text-to-speech synthesis and voice listing
 * ============================================================ */

import { ElevenLabsVoice, TTSConfig } from '@/types';
import { logger } from '@/utils/logger';
import { rateLimiter } from '@/utils/rateLimiter';
import { errorHandler } from '@/utils/errorHandler';

const MODULE = 'ElevenLabs';
const RATE_KEY = 'elevenlabs';
const BASE_URL = 'https://api.elevenlabs.io/v1';
const REQUEST_TIMEOUT_MS = 90_000;
const MAX_TEXT_CHARS = 5_000;

/** Chunk text into segments that fit ElevenLabs limits */
function chunkText(text: string): string[] {
  if (text.length <= MAX_TEXT_CHARS) return [text];

  const chunks: string[] = [];
  let remaining = text;

  while (remaining.length > 0) {
    if (remaining.length <= MAX_TEXT_CHARS) {
      chunks.push(remaining);
      break;
    }

    /* Find a good break point (sentence end, paragraph, or word boundary) */
    let breakIndex = remaining.lastIndexOf('. ', MAX_TEXT_CHARS);
    if (breakIndex === -1 || breakIndex < MAX_TEXT_CHARS * 0.5) {
      breakIndex = remaining.lastIndexOf('\n', MAX_TEXT_CHARS);
    }
    if (breakIndex === -1 || breakIndex < MAX_TEXT_CHARS * 0.5) {
      breakIndex = remaining.lastIndexOf(' ', MAX_TEXT_CHARS);
    }
    if (breakIndex === -1) {
      breakIndex = MAX_TEXT_CHARS;
    }

    chunks.push(remaining.substring(0, breakIndex + 1).trim());
    remaining = remaining.substring(breakIndex + 1).trim();
  }

  logger.info(MODULE, `Text split into ${chunks.length} chunks`);
  return chunks;
}

/** Fetch available voices from ElevenLabs */
async function fetchVoices(apiKey: string, backendUrl?: string): Promise<ElevenLabsVoice[]> {
  const url = backendUrl ? `${backendUrl}/api/elevenlabs/voices` : `${BASE_URL}/voices`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);

  try {
    const response = await fetch(url, {
      headers: {
        ...(backendUrl ? {} : { 'xi-api-key': apiKey }),
        'Content-Type': 'application/json',
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`ElevenLabs voices API error (${response.status})`);
    }

    const data = await response.json();
    const voices: ElevenLabsVoice[] = (data.voices ?? []).map((v: Record<string, unknown>) => ({
      voice_id: v.voice_id as string,
      name: v.name as string,
      category: (v.category as string) ?? 'generated',
      preview_url: (v.preview_url as string) ?? '',
    }));

    logger.info(MODULE, `Fetched ${voices.length} voices`);
    return voices;
  } finally {
    clearTimeout(timeout);
  }
}

/** Synthesize speech from text */
async function synthesize(
  text: string,
  config: TTSConfig,
  backendUrl?: string
): Promise<ArrayBuffer> {
  if (!rateLimiter.recordRequest(RATE_KEY, { maxRequests: 10, windowMs: 60_000 })) {
    throw new Error('ElevenLabs rate limit exceeded. Please wait before making another request.');
  }

  const chunks = chunkText(text);
  const audioBuffers: ArrayBuffer[] = [];

  for (const chunk of chunks) {
    const buffer = await synthesizeChunk(chunk, config, backendUrl);
    audioBuffers.push(buffer);
  }

  /* Concatenate all audio buffers */
  if (audioBuffers.length === 1) return audioBuffers[0];

  const totalLength = audioBuffers.reduce((sum, buf) => sum + buf.byteLength, 0);
  const merged = new Uint8Array(totalLength);
  let offset = 0;
  for (const buf of audioBuffers) {
    merged.set(new Uint8Array(buf), offset);
    offset += buf.byteLength;
  }

  return merged.buffer;
}

/** Synthesize a single chunk of text */
async function synthesizeChunk(
  text: string,
  config: TTSConfig,
  backendUrl?: string
): Promise<ArrayBuffer> {
  const url = backendUrl
    ? `${backendUrl}/api/elevenlabs/tts`
    : `${BASE_URL}/text-to-speech/${config.voiceId}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(backendUrl ? {} : { 'xi-api-key': config.apiKey }),
        Accept: 'audio/mpeg',
      },
      body: JSON.stringify({
        text,
        model_id: config.modelId,
        voice_settings: {
          stability: config.stability,
          similarity_boost: config.similarityBoost,
        },
        ...(backendUrl ? { apiKey: config.apiKey, voiceId: config.voiceId } : {}),
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errorBody = await response.text().catch(() => 'Unknown error');
      throw new Error(`ElevenLabs TTS error (${response.status}): ${errorBody}`);
    }

    const buffer = await response.arrayBuffer();
    logger.info(MODULE, `Audio synthesized: ${buffer.byteLength} bytes`);
    return buffer;
  } finally {
    clearTimeout(timeout);
  }
}

/** Convert ArrayBuffer to base64 string for caching */
function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

/** Convert base64 string back to ArrayBuffer */
function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export const elevenlabsService = {
  fetchVoices,
  synthesize,
  chunkText,
  arrayBufferToBase64,
  base64ToArrayBuffer,
};
