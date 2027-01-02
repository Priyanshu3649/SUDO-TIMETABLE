import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Lightweight resilience, caching, retry, and latency-tracking primitives.
 */

export class TtlCache<T = unknown> {
  private readonly store = new Map<string, { value: T; expiresAt: number }>();

  public get(key: string): T | undefined {
    const entry = this.store.get(key);
    if (!entry) return undefined;
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return undefined;
    }
    return entry.value;
  }

  public set(key: string, value: T, ttlMs = 30_000): void {
    this.store.set(key, { value, expiresAt: Date.now() + ttlMs });
  }

  public invalidatePrefix(prefix: string): void {
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) this.store.delete(key);
    }
  }
}

export class CircuitBreaker {
  private failures = 0;
  private state: "CLOSED" | "OPEN" | "HALF_OPEN" = "CLOSED";
  private openedAt = 0;

  public constructor(
    private readonly failureThreshold = 5,
    private readonly resetTimeoutMs = 30_000,
  ) {}

  public async execute<T>(fn: () => Promise<T>): Promise<T> {
    if (this.state === "OPEN") {
      if (Date.now() - this.openedAt < this.resetTimeoutMs) {
        throw new Error("Circuit breaker is OPEN; downstream service temporarily unavailable.");
      }
      this.state = "HALF_OPEN";
    }

    try {
      const result = await fn();
      this.failures = 0;
      this.state = "CLOSED";
      return result;
    } catch (err) {
      this.failures += 1;
      if (this.failures >= this.failureThreshold) {
        this.state = "OPEN";
        this.openedAt = Date.now();
      }
      throw err;
    }
  }
}

/** Retries transient async operations with exponential backoff and full jitter. */
export async function withRetryBackoff<T>(
  fn: () => Promise<T>,
  { maxRetries = 3, baseDelayMs = 150 }: { maxRetries?: number; baseDelayMs?: number } = {},
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt === maxRetries) break;
      const cap = baseDelayMs * 2 ** attempt;
      const delay = Math.floor(Math.random() * cap);
      await new Promise((r) => setTimeout(r, delay));
    }
  }
  throw lastError;
}

const latencyWindow: number[] = [];
const MAX_LATENCY_SAMPLES = 500;

export function recordRequestLatency(ms: number): void {
  if (!Number.isFinite(ms) || ms < 0) return;
  latencyWindow.push(ms);
  if (latencyWindow.length > MAX_LATENCY_SAMPLES) {
    latencyWindow.shift();
  }
}

export function getLatencyMetrics(): { count: number; p50Ms: number; p95Ms: number; p99Ms: number } {
  if (latencyWindow.length === 0) return { count: 0, p50Ms: 0, p95Ms: 0, p99Ms: 0 };
  const sorted = [...latencyWindow].sort((a, b) => a - b);
  const pct = (p: number) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] ?? 0;
  return {
    count: sorted.length,
    p50Ms: Math.round(pct(0.5) * 100) / 100,
    p95Ms: Math.round(pct(0.95) * 100) / 100,
    p99Ms: Math.round(pct(0.99) * 100) / 100,
  };
}

export interface TrackedServerError {
  timestamp: string;
  requestId: string | null;
  method: string;
  path: string;
  message: string;
}

const recentErrors: TrackedServerError[] = [];
const MAX_TRACKED_ERRORS = 100;

export function recordServerError(entry: Omit<TrackedServerError, "timestamp">): void {
  const full: TrackedServerError = { timestamp: new Date().toISOString(), ...entry };
  recentErrors.push(full);
  if (recentErrors.length > MAX_TRACKED_ERRORS) recentErrors.shift();

  const webhookUrl = process.env.ERROR_ALERT_WEBHOOK_URL?.trim();
  if (webhookUrl) {
    void fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ service: "sudo-timetable-api", ...full }),
    }).catch(() => undefined);
  }
}

export function getRecentServerErrors(): TrackedServerError[] {
  return [...recentErrors].reverse();
}

/** Verifies HMAC-SHA256 webhook signatures in constant time. */
export function verifyHmacSignature({
  payload,
  signature,
  secret,
}: {
  payload: string | Buffer;
  signature: string;
  secret: string;
}): boolean {
  if (!signature || !secret) return false;
  const expected = createHmac("sha256", secret).update(payload).digest("hex");
  const normalized = signature.replace(/^sha256=/i, "").trim();
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(normalized, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
