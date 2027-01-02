#!/usr/bin/env node
/**
 * Lightweight load test script (zero external dependencies) for SUDO TIMETABLE.
 * Usage: BASE_URL=http://127.0.0.1:5004 CONCURRENCY=20 REQUESTS=200 node scripts/load-test.js
 */
const baseUrl = (process.env.BASE_URL || "http://127.0.0.1:5004").replace(/\/$/, "");
const concurrency = Number(process.env.CONCURRENCY || 20);
const totalRequests = Number(process.env.REQUESTS || 200);
const targetPath = process.env.TARGET_PATH || "/health";

const latencies = [];
let completed = 0;
let errors = 0;
let nextIndex = 0;

async function worker() {
  while (true) {
    const idx = nextIndex++;
    if (idx >= totalRequests) break;
    const start = performance.now();
    try {
      const res = await fetch(`${baseUrl}${targetPath}`, { signal: AbortSignal.timeout(10000) });
      if (!res.ok) errors += 1;
    } catch {
      errors += 1;
    } finally {
      latencies.push(performance.now() - start);
      completed += 1;
    }
  }
}

const startedAt = performance.now();
await Promise.all(Array.from({ length: concurrency }, () => worker()));
const totalMs = performance.now() - startedAt;

latencies.sort((a, b) => a - b);
const pct = (p) => (latencies[Math.min(latencies.length - 1, Math.floor(latencies.length * p))] || 0).toFixed(2);

console.log(JSON.stringify({
  target: `${baseUrl}${targetPath}`,
  concurrency,
  completed,
  errors,
  totalDurationMs: Math.round(totalMs),
  rps: Math.round((completed / (totalMs / 1000)) * 100) / 100,
  p50Ms: Number(pct(0.5)),
  p95Ms: Number(pct(0.95)),
  p99Ms: Number(pct(0.99)),
}, null, 2));
