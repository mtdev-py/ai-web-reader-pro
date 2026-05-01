/* ============================================================
 * AI Web Reader Pro — Core Type Definitions
 * ============================================================ */

/** Extracted page content after DOM analysis */
export interface ExtractedContent {
  title: string;
  url: string;
  content: string;
  ocrText?: string;
  headings: string[];
  metadata: ContentMetadata;
}

export interface ContentMetadata {
  wordCount: number;
  readingTime: number;
  language: string;
}

/** AI Provider types */
export type AIProviderType = 'openai' | 'gemini';

export type AIAction = 'summarize' | 'explain' | 'simplify' | 'askQuestion';

export interface AIProvider {
  summarize(content: string): Promise<string>;
  explain(content: string): Promise<string>;
  simplify(content: string): Promise<string>;
  askQuestion(content: string, question: string): Promise<string>;
}

export interface AIResponse {
  text: string;
  provider: AIProviderType;
  action: AIAction;
  timestamp: number;
}

/** ElevenLabs TTS types */
export interface ElevenLabsVoice {
  voice_id: string;
  name: string;
  category: string;
  preview_url: string;
}

export interface TTSConfig {
  apiKey: string;
  voiceId: string;
  modelId: string;
  stability: number;
  similarityBoost: number;
}

export interface AudioState {
  isPlaying: boolean;
  isPaused: boolean;
  isLoading: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  playbackRate: number;
  error: string | null;
}

/** Storage types */
export interface AppSettings {
  aiProvider: AIProviderType;
  openaiApiKey: string;
  geminiApiKey: string;
  elevenlabsApiKey: string;
  elevenlabsVoiceId: string;
  elevenlabsModelId: string;
  theme: 'light' | 'dark' | 'system';
  backendUrl: string;
  useBackendProxy: boolean;
}

export interface HistoryEntry {
  id: string;
  title: string;
  url: string;
  summary: string;
  action: AIAction;
  provider: AIProviderType;
  timestamp: number;
  wordCount: number;
}

export interface StorageData {
  settings: AppSettings;
  history: HistoryEntry[];
  audioCache: Record<string, string>;
}

/** Message passing between extension components */
export type MessageAction =
  | 'EXTRACT_CONTENT'
  | 'SCAN_PAGE'
  | 'SUMMARIZE'
  | 'EXPLAIN'
  | 'SIMPLIFY'
  | 'ASK_QUESTION'
  | 'SPEAK'
  | 'GET_SETTINGS'
  | 'SAVE_SETTINGS'
  | 'GET_HISTORY'
  | 'CLEAR_HISTORY';

export interface ExtensionMessage {
  action: MessageAction;
  payload?: unknown;
}

export interface ExtensionResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

/** Popup view state */
export type PopupView = 'main' | 'chat' | 'history' | 'settings';

/** Error severity levels */
export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

/** Rate limiter configuration */
export interface RateLimitConfig {
  maxRequests: number;
  windowMs: number;
}

/** Default settings */
export const DEFAULT_SETTINGS: AppSettings = {
  aiProvider: 'openai',
  openaiApiKey: '',
  geminiApiKey: '',
  elevenlabsApiKey: '',
  elevenlabsVoiceId: 'EXAVITQu4vr4xnSDxMaL',
  elevenlabsModelId: 'eleven_multilingual_v2',
  theme: 'system',
  backendUrl: '',
  useBackendProxy: false,
};
