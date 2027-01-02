import { withRetryBackoff } from "./resilience.js";

export interface QueuedJob<T = unknown> {
  id: string;
  name: string;
  payload: T;
  attempts: number;
  failedReason?: string;
}

/**
 * Lightweight async job queue with configurable concurrency (backpressure),
 * exponential backoff + jitter retries, and a Dead Letter Queue (DLQ).
 * Designed to swap cleanly to BullMQ + Redis when REDIS_URL is provisioned.
 */
export class JobQueue<T = unknown> {
  private readonly pending: Array<QueuedJob<T>> = [];
  private readonly dlq: Array<QueuedJob<T>> = [];
  private active = 0;

  public constructor(
    private readonly handler: (payload: T) => Promise<void>,
    private readonly options: { concurrency?: number; maxQueueSize?: number; maxRetries?: number } = {},
  ) {}

  public enqueue(id: string, name: string, payload: T): boolean {
    const maxQueue = this.options.maxQueueSize ?? 200;
    if (this.pending.length >= maxQueue) {
      return false; // Backpressure: reject when queue is saturated
    }
    this.pending.push({ id, name, payload, attempts: 0 });
    void this.drain();
    return true;
  }

  public getStats() {
    return { pending: this.pending.length, active: this.active, deadLetterCount: this.dlq.length };
  }

  public getDeadLetterJobs(): Array<QueuedJob<T>> {
    return [...this.dlq];
  }

  private async drain(): Promise<void> {
    const concurrency = this.options.concurrency ?? 2;
    while (this.active < concurrency && this.pending.length > 0) {
      const job = this.pending.shift()!;
      this.active += 1;
      try {
        await withRetryBackoff(
          async () => {
            job.attempts += 1;
            await this.handler(job.payload);
          },
          { maxRetries: this.options.maxRetries ?? 2, baseDelayMs: 100 },
        );
      } catch (err) {
        job.failedReason = err instanceof Error ? err.message : String(err);
        this.dlq.push(job);
      } finally {
        this.active -= 1;
        if (this.pending.length > 0) {
          void this.drain();
        }
      }
    }
  }
}
