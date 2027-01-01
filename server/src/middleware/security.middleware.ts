import type { RequestHandler } from "express";
import rateLimit from "express-rate-limit";

import { env } from "../config/env.js";

const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function scrubObject(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(scrubObject);
  }
  if (value && typeof value === "object") {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (DANGEROUS_KEYS.has(k)) continue;
      clean[k] = scrubObject(v);
    }
    return clean;
  }
  return value;
}

/** Strips prototype-pollution keys from req.body before any handler runs. */
export const sanitizeInputMiddleware: RequestHandler = (request, _response, next) => {
  if (request.body && typeof request.body === "object") {
    request.body = scrubObject(request.body);
  }
  next();
};

/** Global API rate limiter protecting against brute-force and DoS floods. */
export const apiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.NODE_ENV === "production" ? 600 : 5000,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      code: "RATE_LIMIT_EXCEEDED",
      message: "Too many requests. Please slow down and try again shortly.",
    },
  },
});
