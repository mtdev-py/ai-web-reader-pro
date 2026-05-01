/* ============================================================
 * Rate Limiter — Sliding window rate limiting for API requests
 * ============================================================ */

import { RateLimitConfig } from '@/types';
import { logger } from './logger';

interface RateLimitEntry {
  timestamps: number[];
}

const MODULE = 'RateLimiter';

const limiters = new Map<string, RateLimitEntry>();

const DEFAULT_CONFIG: RateLimitConfig = {
  maxRequests: 10,
  windowMs: 60_000,
};

/** Prune expired timestamps from the sliding window */
function pruneExpired(entry: RateLimitEntry, windowMs: number): void {
  const now = Date.now();
  const cutoff = now - windowMs;
  entry.timestamps = entry.timestamps.filter((ts) => ts > cutoff);
}

/** Check if a request is allowed under the rate limit */
function isAllowed(key: string, config: RateLimitConfig = DEFAULT_CONFIG): boolean {
  const entry = limiters.get(key) ?? { timestamps: [] };
  pruneExpired(entry, config.windowMs);

  if (entry.timestamps.length >= config.maxRequests) {
    logger.warn(MODULE, `Rate limit reached for key: ${key}`);
    return false;
  }

  return true;
}

/** Record a request against the rate limiter */
function recordRequest(key: string, config: RateLimitConfig = DEFAULT_CONFIG): boolean {
  if (!limiters.has(key)) {
    limiters.set(key, { timestamps: [] });
  }

  const entry = limiters.get(key)!;
  pruneExpired(entry, config.windowMs);

  if (entry.timestamps.length >= config.maxRequests) {
    logger.warn(MODULE, `Rate limit exceeded for key: ${key}`);
    return false;
  }

  entry.timestamps.push(Date.now());
  logger.debug(MODULE, `Request recorded for ${key}: ${entry.timestamps.length}/${config.maxRequests}`);
  return true;
}

/** Get time until the next request is allowed (in ms) */
function getWaitTime(key: string, config: RateLimitConfig = DEFAULT_CONFIG): number {
  const entry = limiters.get(key);
  if (!entry) return 0;

  pruneExpired(entry, config.windowMs);

  if (entry.timestamps.length < config.maxRequests) return 0;

  const oldest = Math.min(...entry.timestamps);
  return oldest + config.windowMs - Date.now();
}

/** Reset rate limiter for a specific key */
function reset(key: string): void {
  limiters.delete(key);
  logger.debug(MODULE, `Rate limiter reset for key: ${key}`);
}

/** Reset all rate limiters */
function resetAll(): void {
  limiters.clear();
  logger.debug(MODULE, 'All rate limiters reset');
}

export const rateLimiter = {
  isAllowed,
  recordRequest,
  getWaitTime,
  reset,
  resetAll,
};
