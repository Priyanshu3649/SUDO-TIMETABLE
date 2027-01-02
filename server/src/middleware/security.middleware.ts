import type { RequestHandler } from "express";
import rateLimit from "express-rate-limit";

import { env } from "../config/env.js";
import { verifyHmacSignature } from "../utils/resilience.js";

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

/** Stricter rate limiter for heavy endpoints (/api/generator, /api/ai, /api/import). */
export const heavyOperationRateLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: env.NODE_ENV === "production" ? 40 : 500,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      code: "HEAVY_RATE_LIMIT_EXCEEDED",
      message: "Too many heavy requests. Please wait a moment before retrying.",
    },
  },
});

/**
 * Verifies Origin header on cookie-authenticated state-changing requests
 * to protect against Cross-Site Request Forgery (CSRF).
 */
export const csrfProtectionMiddleware: RequestHandler = (request, response, next) => {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    next();
    return;
  }
  const hasCookieAuth = Boolean(request.cookies && Object.keys(request.cookies).length > 0);
  const origin = request.get("origin");
  const host = request.get("host");
  const isSameOrigin = Boolean(
    origin && host && (origin === `https://${host}` || origin === `http://${host}`),
  );
  if (
    hasCookieAuth &&
    origin &&
    !isSameOrigin &&
    env.CLIENT_ORIGINS.length > 0 &&
    !env.CLIENT_ORIGINS.includes(origin)
  ) {
    response.status(403).json({
      error: { code: "CSRF_ORIGIN_MISMATCH", message: "Cross-origin state-changing request rejected." },
    });
    return;
  }
  next();
};

const ALLOWED_UPLOAD_EXTENSIONS = new Set([".csv", ".xlsx", ".xls", ".png", ".jpg", ".jpeg", ".webp", ".pdf"]);
const ALLOWED_UPLOAD_MIMES = new Set([
  "text/csv",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/pdf",
]);

/** Validates file extension, MIME type, and size for uploaded files. */
export function validateUploadMetadata({
  fileName,
  mimeType,
  sizeBytes,
  maxBytes = 10 * 1024 * 1024,
}: {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  maxBytes?: number;
}): { ok: true } | { ok: false; reason: string } {
  const ext = fileName.slice(fileName.lastIndexOf(".")).toLowerCase();
  if (!ALLOWED_UPLOAD_EXTENSIONS.has(ext)) {
    return { ok: false, reason: `Unsupported file extension "${ext}".` };
  }
  if (mimeType && !ALLOWED_UPLOAD_MIMES.has(mimeType.toLowerCase())) {
    return { ok: false, reason: `Unsupported MIME type "${mimeType}".` };
  }
  if (sizeBytes <= 0 || sizeBytes > maxBytes) {
    return { ok: false, reason: `File size must be between 1 byte and ${Math.round(maxBytes / (1024 * 1024))} MB.` };
  }
  return { ok: true };
}

/** Express middleware enforcing HMAC-SHA256 webhook signatures on external callbacks. */
export const verifyWebhookSignatureMiddleware =
  (secretEnvKey = "WEBHOOK_SECRET", headerName = "x-webhook-signature"): RequestHandler =>
  (request, response, next) => {
    const secret = process.env[secretEnvKey]?.trim() ?? "";
    const signature = request.get(headerName) ?? "";
    const rawBody = typeof request.body === "string" ? request.body : JSON.stringify(request.body ?? {});
    if (!verifyHmacSignature({ payload: rawBody, signature, secret })) {
      response.status(401).json({
        error: { code: "INVALID_WEBHOOK_SIGNATURE", message: "Invalid webhook signature." },
      });
      return;
    }
    next();
  };
