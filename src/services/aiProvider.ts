/* ============================================================
 * AI Provider — Abstraction layer with prompt templates
 * ============================================================ */

import { AIProvider, AIProviderType, AppSettings } from '@/types';
import { createOpenAIProvider } from './openaiService';
import { createGeminiProvider } from './geminiService';
import { logger } from '@/utils/logger';

const MODULE = 'AIProvider';

/** System-level prompt templates for each AI action */
export const PROMPTS = {
  summarize: (content: string) =>
    `You are a professional content analyst. Summarize the following web page content, keeping only the essential information. Ignore any navigation elements, links, ads, footers, and irrelevant UI text that may have leaked through extraction. Output a clear, well-structured summary with key points.\n\nContent:\n${content}`,

  explain: (content: string) =>
    `You are an experienced teacher. Explain the following content in a clear, didactic way. Use simple analogies when helpful, break down complex concepts, and organize the explanation logically. Assume the reader has no prior knowledge of the subject.\n\nContent:\n${content}`,

  simplify: (content: string) =>
    `You are a plain language expert. Rewrite the following content in simple, objective language. Use short sentences, common words, and remove any jargon. Maintain the core meaning but make it accessible to anyone.\n\nContent:\n${content}`,

  askQuestion: (content: string, question: string) =>
    `You are a knowledgeable assistant. Answer the following question based ONLY on the provided content. If the answer is not found in the content, say so clearly. Do not make up information.\n\nContent:\n${content}\n\nQuestion: ${question}`,
};

/** Create the appropriate AI provider based on settings */
export function createAIProvider(settings: AppSettings): AIProvider {
  const { aiProvider, openaiApiKey, geminiApiKey, backendUrl, useBackendProxy } = settings;

  logger.info(MODULE, `Creating provider: ${aiProvider}, proxy: ${useBackendProxy}`);

  if (aiProvider === 'openai') {
    if (!openaiApiKey && !useBackendProxy) {
      throw new Error('OpenAI API key is required. Please configure it in settings.');
    }
    return createOpenAIProvider(openaiApiKey, useBackendProxy ? backendUrl : undefined);
  }

  if (aiProvider === 'gemini') {
    if (!geminiApiKey && !useBackendProxy) {
      throw new Error('Gemini API key is required. Please configure it in settings.');
    }
    return createGeminiProvider(geminiApiKey, useBackendProxy ? backendUrl : undefined);
  }

  throw new Error(`Unsupported AI provider: ${aiProvider}`);
}

/** Determine which provider type to use based on settings */
export function getActiveProvider(settings: AppSettings): AIProviderType {
  return settings.aiProvider;
}
