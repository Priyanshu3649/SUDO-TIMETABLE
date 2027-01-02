import type { RequestHandler } from "express";

import { redisCache } from "../config/redis.js";

/**
 * Enforces `Idempotency-Key` deduplication on critical mutating endpoints
 * (generation triggers, bulk imports, billing/webhooks) via Redis/cache.
 */
export const idempotencyMiddleware = (ttlMs = 10 * 60_000): RequestHandler =>
  async (request, response, next) => {
    const key = request.get("idempotency-key")?.trim();
    if (!key) {
      next();
      return;
    }

    const cacheKey = `idemp:${request.auth?.userId ?? "anon"}:${request.method}:${request.originalUrl}:${key}`;
    const existing = await redisCache.get<{ status: number; body: unknown }>(cacheKey);
    if (existing) {
      response.setHeader("X-Idempotent-Replay", "true");
      response.status(existing.status).json(existing.body);
      return;
    }

    const origJson = response.json.bind(response);
    response.json = ((body: unknown) => {
      if (response.statusCode >= 200 && response.statusCode < 500) {
        void redisCache.set(cacheKey, { status: response.statusCode, body }, ttlMs);
      }
      return origJson(body);
    }) as typeof response.json;

    next();
  };
