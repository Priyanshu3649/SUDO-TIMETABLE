import { randomUUID } from "node:crypto";

export interface TraceSpan {
  traceId: string;
  spanId: string;
  name: string;
  startTimeMs: number;
}

/**
 * Lightweight OpenTelemetry-compatible tracing wrapper.
 * Emits structured span timings when OTEL_ENABLED=true without adding overhead in local dev.
 */
export async function withTraceSpan<T>(
  name: string,
  fn: (span: TraceSpan) => Promise<T>,
  traceId = randomUUID(),
): Promise<T> {
  const span: TraceSpan = {
    traceId,
    spanId: randomUUID().slice(0, 16),
    name,
    startTimeMs: performance.now(),
  };

  try {
    return await fn(span);
  } finally {
    if (process.env.OTEL_ENABLED === "true") {
      const durationMs = Math.round((performance.now() - span.startTimeMs) * 100) / 100;
      console.info(
        JSON.stringify({
          type: "otel-span",
          traceId: span.traceId,
          spanId: span.spanId,
          name: span.name,
          durationMs,
        }),
      );
    }
  }
}
