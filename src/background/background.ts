/* ============================================================
 * Background Service Worker — Central message handler
 *
 * Handles all communication between popup, content scripts,
 * and external API services.
 * ============================================================ */

import { ExtensionMessage, ExtensionResponse, ExtractedContent, AIAction, HistoryEntry } from '@/types';
import { storageService } from '@/services/storageService';
import { createAIProvider } from '@/services/aiProvider';
import { elevenlabsService } from '@/services/elevenlabsService';
import { ocrService } from '@/services/ocrService';
import { errorHandler } from '@/utils/errorHandler';
import { logger } from '@/utils/logger';

const MODULE = 'Background';

/* ============================================================
 * Session State — Persists popup state across open/close cycles
 * ============================================================ */

interface SessionState {
  extracted: ExtractedContent | null;
  aiResponse: string | null;
  aiAction: string | null;
}

async function saveSessionState(partial: Partial<SessionState>): Promise<void> {
  try {
    const current = await chrome.storage.session.get('popupState');
    const state = { ...(current.popupState ?? {}), ...partial };
    await chrome.storage.session.set({ popupState: state });
  } catch {
    /* Session storage may not be available in all contexts */
  }
}

async function getSessionState(): Promise<SessionState> {
  try {
    const result = await chrome.storage.session.get('popupState');
    return result.popupState ?? { extracted: null, aiResponse: null, aiAction: null };
  } catch {
    return { extracted: null, aiResponse: null, aiAction: null };
  }
}

/* ============================================================
 * Offscreen Document — Persistent audio playback management
 * ============================================================ */

let offscreenCreated = false;

async function ensureOffscreenDocument(): Promise<void> {
  if (offscreenCreated) return;

  /* Check if offscreen document already exists */
  const existingContexts = await chrome.runtime.getContexts({
    contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT as unknown as chrome.runtime.ContextType],
  }).catch(() => []);

  if (existingContexts.length > 0) {
    offscreenCreated = true;
    return;
  }

  try {
    await chrome.offscreen.createDocument({
      url: 'offscreen.html',
      reasons: [chrome.offscreen.Reason.AUDIO_PLAYBACK],
      justification: 'Text-to-speech audio playback that persists when popup is closed',
    });
    offscreenCreated = true;
    logger.info(MODULE, 'Offscreen audio document created');
  } catch (err) {
    logger.error(MODULE, 'Failed to create offscreen document', err);
    throw err;
  }
}

/** Audio state cache — updated by offscreen document messages */
let currentAudioState = {
  isPlaying: false,
  isPaused: false,
  isLoading: false,
  currentTime: 0,
  duration: 0,
  volume: 0.8,
  playbackRate: 1,
  error: null as string | null,
};

/** Extract content from the active tab by injecting the content script */
async function extractContent(): Promise<ExtractedContent> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  if (!tab?.id || !tab.url) {
    throw new Error('No active tab found');
  }

  /* Block unsupported pages */
  const unsupported = ['chrome://', 'chrome-extension://', 'about:', 'edge://', 'brave://'];
  if (unsupported.some((prefix) => tab.url!.startsWith(prefix))) {
    throw new Error('This page type is not supported for content extraction.');
  }

  /* Inject the content script */
  await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    files: ['contentScript.js'],
  });

  /* Retrieve the extraction result */
  const [result] = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: () => (window as unknown as Record<string, unknown>).__AI_WEB_READER_RESULT__,
  });

  const data = result?.result as (ExtractedContent & { error?: string }) | null;

  if (!data) {
    throw new Error('Content extraction returned no data. The page may be empty or protected.');
  }

  if ('error' in data && data.error) {
    throw new Error(data.error as string);
  }

  if (!data.content || data.content.trim().length === 0) {
    throw new Error('No readable content found on this page.');
  }

  logger.info(MODULE, `Extracted ${data.metadata.wordCount} words from ${data.url}`);
  return data as ExtractedContent;
}

/** Capture full-page screenshots by scrolling through the page */
async function captureFullPageScreenshots(tabId: number): Promise<string[]> {
  /* Get page dimensions */
  const [dimResult] = await chrome.scripting.executeScript({
    target: { tabId },
    func: () => ({
      scrollHeight: document.documentElement.scrollHeight,
      viewportHeight: window.innerHeight,
      currentScroll: window.scrollY,
    }),
  });

  const { scrollHeight, viewportHeight, currentScroll } = dimResult.result as {
    scrollHeight: number;
    viewportHeight: number;
    currentScroll: number;
  };

  const screenshots: string[] = [];
  const step = Math.floor(viewportHeight * 0.85); /* 85% step to ensure overlap for dedup */
  const totalSteps = Math.ceil(scrollHeight / step);

  logger.info(MODULE, `Scanning page: ${scrollHeight}px height, ${totalSteps} screenshots needed`);

  for (let i = 0; i < totalSteps; i++) {
    const scrollY = i * step;

    /* Scroll to position */
    await chrome.scripting.executeScript({
      target: { tabId },
      func: (y: number) => window.scrollTo({ top: y, behavior: 'instant' }),
      args: [scrollY],
    });

    /* Wait for rendering */
    await new Promise((r) => setTimeout(r, 400));

    /* Capture screenshot */
    const dataUrl = await chrome.tabs.captureVisibleTab({ format: 'png', quality: 90 });
    screenshots.push(dataUrl);
  }

  /* Restore original scroll position */
  await chrome.scripting.executeScript({
    target: { tabId },
    func: (y: number) => window.scrollTo({ top: y, behavior: 'instant' }),
    args: [currentScroll],
  });

  logger.info(MODULE, `Captured ${screenshots.length} screenshots`);
  return screenshots;
}

/** Scan entire page using Vision AI OCR (reads text from images too) */
async function scanPageWithOCR(): Promise<ExtractedContent> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  if (!tab?.id || !tab.url) {
    throw new Error('No active tab found');
  }

  const unsupported = ['chrome://', 'chrome-extension://', 'about:', 'edge://', 'brave://'];
  if (unsupported.some((prefix) => tab.url!.startsWith(prefix))) {
    throw new Error('This page type is not supported for scanning.');
  }

  const settings = await storageService.getSettings();

  /* Validate API key is available for vision */
  const key = settings.aiProvider === 'openai' ? settings.openaiApiKey : settings.geminiApiKey;
  if (!key && !settings.useBackendProxy) {
    throw new Error(`${settings.aiProvider === 'openai' ? 'OpenAI' : 'Gemini'} API key is required for page scanning. Configure it in settings.`);
  }

  /* Step 1: Also extract DOM text for combining */
  let domContent = '';
  let pageTitle = tab.title ?? 'Untitled Page';
  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['contentScript.js'],
    });
    const [result] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => (window as unknown as Record<string, unknown>).__AI_WEB_READER_RESULT__,
    });
    const domData = result?.result as ExtractedContent | null;
    if (domData?.content) {
      domContent = domData.content;
      pageTitle = domData.title || pageTitle;
    }
  } catch {
    logger.warn(MODULE, 'DOM extraction failed during scan, continuing with OCR only');
  }

  /* Step 2: Capture full-page screenshots */
  const screenshots = await captureFullPageScreenshots(tab.id);

  /* Step 3: Process screenshots with Vision AI */
  const ocrText = await ocrService.extractTextFromScreenshots(screenshots, settings);

  if (!ocrText.trim() && !domContent.trim()) {
    throw new Error('No readable content found on this page (neither text nor images).');
  }

  /* Step 4: Combine DOM + OCR content, preferring OCR for completeness */
  const combinedContent = ocrText.trim()
    ? (domContent.trim()
        ? `${ocrText}\n\n--- Additional DOM Text ---\n\n${domContent}`
        : ocrText)
    : domContent;

  const wordCount = combinedContent.split(/\s+/).filter(Boolean).length;

  return {
    title: pageTitle,
    url: tab.url!,
    content: combinedContent,
    ocrText,
    headings: [],
    metadata: {
      wordCount,
      readingTime: Math.max(1, Math.ceil(wordCount / 230)),
      language: 'auto',
    },
  };
}

/** Run an AI action on the provided content */
async function runAIAction(
  action: AIAction,
  content: string,
  question?: string
): Promise<string> {
  const settings = await storageService.getSettings();
  const provider = createAIProvider(settings);

  switch (action) {
    case 'summarize':
      return provider.summarize(content);
    case 'explain':
      return provider.explain(content);
    case 'simplify':
      return provider.simplify(content);
    case 'askQuestion':
      if (!question) throw new Error('A question is required for the askQuestion action.');
      return provider.askQuestion(content, question);
    default:
      throw new Error(`Unknown AI action: ${action}`);
  }
}

/** Synthesize text to speech and play via offscreen document */
async function synthesizeAndPlay(text: string, volume: number, playbackRate: number): Promise<void> {
  const settings = await storageService.getSettings();

  if (!settings.elevenlabsApiKey && !settings.useBackendProxy) {
    throw new Error('ElevenLabs API key is required. Please configure it in settings.');
  }

  /* Check for cached audio */
  const cacheKey = `${settings.elevenlabsVoiceId}:${text.substring(0, 100)}`;
  const cached = await storageService.getCachedAudio(cacheKey);
  let base64: string;

  if (cached) {
    logger.info(MODULE, 'Using cached audio');
    base64 = cached;
  } else {
    const audioBuffer = await elevenlabsService.synthesize(
      text,
      {
        apiKey: settings.elevenlabsApiKey,
        voiceId: settings.elevenlabsVoiceId,
        modelId: settings.elevenlabsModelId,
        stability: 0.5,
        similarityBoost: 0.75,
      },
      settings.useBackendProxy ? settings.backendUrl : undefined
    );
    base64 = elevenlabsService.arrayBufferToBase64(audioBuffer);
    await storageService.cacheAudio(cacheKey, base64);
  }

  /* Play via offscreen document */
  await ensureOffscreenDocument();
  await chrome.runtime.sendMessage({
    action: 'OFFSCREEN_PLAY',
    payload: { base64, volume, playbackRate },
  });
}

/** Save an action result to reading history */
async function saveToHistory(
  extracted: ExtractedContent,
  action: AIAction,
  summary: string
): Promise<void> {
  const settings = await storageService.getSettings();
  const entry: HistoryEntry = {
    id: `${Date.now()}-${Math.random().toString(36).substring(2, 8)}`,
    title: extracted.title,
    url: extracted.url,
    summary: summary.substring(0, 500),
    action,
    provider: settings.aiProvider,
    timestamp: Date.now(),
    wordCount: extracted.metadata.wordCount,
  };
  await storageService.addHistoryEntry(entry);
}

/** Main message handler */
chrome.runtime.onMessage.addListener(
  (message: ExtensionMessage & { action: string }, _sender, sendResponse: (response: ExtensionResponse) => void) => {
    const { action } = message;

    /* Handle offscreen state updates (from offscreen document) */
    if (action === 'OFFSCREEN_STATE_UPDATE') {
      currentAudioState = { ...currentAudioState, ...(message.payload as typeof currentAudioState) };
      return false;
    }

    /* Skip offscreen-bound messages (they go to offscreen doc, not here) */
    if (action.startsWith('OFFSCREEN_')) {
      return false;
    }

    handleMessage(message)
      .then((data) => sendResponse({ success: true, data }))
      .catch((err) => {
        const appError = errorHandler.handle(MODULE, err);
        sendResponse({ success: false, error: appError.userMessage });
      });

    return true;
  }
);

/** Route messages to the appropriate handler */
async function handleMessage(message: ExtensionMessage): Promise<unknown> {
  const { action, payload } = message;

  logger.info(MODULE, `Handling action: ${action}`);

  switch (action) {
    case 'EXTRACT_CONTENT': {
      const result = await extractContent();
      await saveSessionState({ extracted: result });
      return result;
    }

    case 'SCAN_PAGE': {
      const result = await scanPageWithOCR();
      await saveSessionState({ extracted: result });
      return result;
    }

    case 'SUMMARIZE': {
      const p = payload as { content: string; extracted: ExtractedContent };
      const result = await runAIAction('summarize', p.content);
      await saveToHistory(p.extracted, 'summarize', result);
      await saveSessionState({ aiResponse: result, aiAction: 'summarize' });
      return result;
    }

    case 'EXPLAIN': {
      const p = payload as { content: string; extracted: ExtractedContent };
      const result = await runAIAction('explain', p.content);
      await saveToHistory(p.extracted, 'explain', result);
      await saveSessionState({ aiResponse: result, aiAction: 'explain' });
      return result;
    }

    case 'SIMPLIFY': {
      const p = payload as { content: string; extracted: ExtractedContent };
      const result = await runAIAction('simplify', p.content);
      await saveToHistory(p.extracted, 'simplify', result);
      await saveSessionState({ aiResponse: result, aiAction: 'simplify' });
      return result;
    }

    case 'ASK_QUESTION': {
      const p = payload as { content: string; question: string; extracted: ExtractedContent };
      return runAIAction('askQuestion', p.content, p.question);
    }

    case 'SPEAK': {
      const p = payload as { text: string; volume?: number; playbackRate?: number };
      await synthesizeAndPlay(p.text, p.volume ?? 0.8, p.playbackRate ?? 1);
      return null;
    }

    case 'AUDIO_PAUSE':
      await ensureOffscreenDocument();
      await chrome.runtime.sendMessage({ action: 'OFFSCREEN_PAUSE' });
      return null;

    case 'AUDIO_RESUME':
      await ensureOffscreenDocument();
      await chrome.runtime.sendMessage({ action: 'OFFSCREEN_RESUME' });
      return null;

    case 'AUDIO_STOP':
      await ensureOffscreenDocument();
      await chrome.runtime.sendMessage({ action: 'OFFSCREEN_STOP' });
      return null;

    case 'AUDIO_SET_VOLUME': {
      const p = payload as { volume: number };
      await ensureOffscreenDocument();
      await chrome.runtime.sendMessage({ action: 'OFFSCREEN_SET_VOLUME', payload: p });
      return null;
    }

    case 'AUDIO_SET_RATE': {
      const p = payload as { rate: number };
      await ensureOffscreenDocument();
      await chrome.runtime.sendMessage({ action: 'OFFSCREEN_SET_RATE', payload: p });
      return null;
    }

    case 'AUDIO_SEEK': {
      const p = payload as { time: number };
      await ensureOffscreenDocument();
      await chrome.runtime.sendMessage({ action: 'OFFSCREEN_SEEK', payload: p });
      return null;
    }

    case 'AUDIO_GET_STATE':
      return currentAudioState;

    case 'GET_SESSION_STATE':
      return getSessionState();

    case 'GET_SETTINGS':
      return storageService.getSettings();

    case 'SAVE_SETTINGS': {
      const p = payload as Record<string, unknown>;
      return storageService.saveSettings(p);
    }

    case 'GET_HISTORY':
      return storageService.getHistory();

    case 'CLEAR_HISTORY':
      await storageService.clearHistory();
      return null;

    default:
      throw new Error(`Unknown action: ${action}`);
  }
}

logger.info(MODULE, 'AI Web Reader Pro background service worker initialized');
