import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";

import {
  CircuitBreaker,
  getLatencyMetrics,
  getRecentServerErrors,
  recordRequestLatency,
  recordServerError,
  verifyHmacSignature,
  withRetryBackoff,
} from "./resilience.js";

describe("resilience utilities", () => {
  it("verifies valid HMAC-SHA256 webhook signatures and rejects invalid ones", () => {
    const payload = JSON.stringify({ event: "payment.succeeded", id: "evt_1" });
    const secret = "whsec_test_secret";
    const sig = createHmac("sha256", secret).update(payload).digest("hex");

    expect(verifyHmacSignature({ payload, signature: `sha256=${sig}`, secret })).toBe(true);
    expect(verifyHmacSignature({ payload, signature: "deadbeef", secret })).toBe(false);
    expect(verifyHmacSignature({ payload, signature: sig, secret: "wrong_secret" })).toBe(false);
  });

  it("opens circuit breaker after threshold failures", async () => {
    const breaker = new CircuitBreaker(2, 5_000);
    await expect(breaker.execute(() => Promise.reject(new Error("fail 1")))).rejects.toThrow("fail 1");
    await expect(breaker.execute(() => Promise.reject(new Error("fail 2")))).rejects.toThrow("fail 2");
    await expect(breaker.execute(() => Promise.resolve("ok"))).rejects.toThrow("Circuit breaker is OPEN");
  });

  it("retries transient failures with backoff", async () => {
    let attempts = 0;
    const result = await withRetryBackoff(
      async () => {
        attempts += 1;
        if (attempts < 3) throw new Error("transient");
        return "recovered";
      },
      { maxRetries: 3, baseDelayMs: 5 },
    );
    expect(result).toBe("recovered");
    expect(attempts).toBe(3);
  });

  it("tracks latency percentiles and recent server errors", () => {
    recordRequestLatency(12.5);
    recordRequestLatency(45.2);
    const metrics = getLatencyMetrics();
    expect(metrics.count).toBeGreaterThanOrEqual(2);
    expect(metrics.p95Ms).toBeGreaterThanOrEqual(12.5);

    recordServerError({ requestId: "req-1", method: "GET", path: "/api/test", message: "boom" });
    expect(getRecentServerErrors()[0]?.message).toBe("boom");
  });
});
