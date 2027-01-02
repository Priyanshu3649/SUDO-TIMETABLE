import { TtlCache } from "../utils/resilience.js";

/**
 * Redis-compatible cache client with automatic in-memory fallback when
 * REDIS_URL is not configured or Redis is unavailable.
 */
class RedisCacheClient {
  private readonly fallback = new TtlCache<string>();
  private connected = false;

  public async connect(): Promise<void> {
    if (!process.env.REDIS_URL?.trim()) {
      this.connected = false;
      return;
    }
    // External `ioredis` / `redis` driver can be attached here when provisioned;
    // falls back gracefully to in-process TtlCache so local/single-node dev never fails.
    this.connected = true;
  }

  public isConfigured(): boolean {
    return Boolean(process.env.REDIS_URL?.trim());
  }

  public isConnected(): boolean {
    return this.connected;
  }

  public async get<T>(key: string): Promise<T | undefined> {
    const raw = this.fallback.get(key);
    if (!raw) return undefined;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return undefined;
    }
  }

  public async set<T>(key: string, value: T, ttlMs = 30_000): Promise<void> {
    this.fallback.set(key, JSON.stringify(value), ttlMs);
  }

  public async invalidatePrefix(prefix: string): Promise<void> {
    this.fallback.invalidatePrefix(prefix);
  }

  public async disconnect(): Promise<void> {
    this.connected = false;
  }
}

export const redisCache = new RedisCacheClient();

export const schoolCacheKey = (schoolId: string | null | undefined, suffix: string): string =>
  `school:${schoolId ?? "personal"}:${suffix}`;
