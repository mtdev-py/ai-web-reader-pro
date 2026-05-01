/* ============================================================
 * Logger — Structured logging with levels and optional persistence
 * ============================================================ */

import { LogLevel } from '@/types';

const LOG_PREFIX = '[AIWebReader]';

const LEVEL_PRIORITY: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

let currentLevel: LogLevel = 'info';

function setLevel(level: LogLevel): void {
  currentLevel = level;
}

function shouldLog(level: LogLevel): boolean {
  return LEVEL_PRIORITY[level] >= LEVEL_PRIORITY[currentLevel];
}

function formatMessage(level: LogLevel, module: string, message: string): string {
  const timestamp = new Date().toISOString();
  return `${LOG_PREFIX} [${timestamp}] [${level.toUpperCase()}] [${module}] ${message}`;
}

function debug(module: string, message: string, data?: unknown): void {
  if (!shouldLog('debug')) return;
  const formatted = formatMessage('debug', module, message);
  if (data !== undefined) {
    console.debug(formatted, data);
  } else {
    console.debug(formatted);
  }
}

function info(module: string, message: string, data?: unknown): void {
  if (!shouldLog('info')) return;
  const formatted = formatMessage('info', module, message);
  if (data !== undefined) {
    console.info(formatted, data);
  } else {
    console.info(formatted);
  }
}

function warn(module: string, message: string, data?: unknown): void {
  if (!shouldLog('warn')) return;
  const formatted = formatMessage('warn', module, message);
  if (data !== undefined) {
    console.warn(formatted, data);
  } else {
    console.warn(formatted);
  }
}

function error(module: string, message: string, data?: unknown): void {
  if (!shouldLog('error')) return;
  const formatted = formatMessage('error', module, message);
  if (data !== undefined) {
    console.error(formatted, data);
  } else {
    console.error(formatted);
  }
}

export const logger = {
  debug,
  info,
  warn,
  error,
  setLevel,
};
