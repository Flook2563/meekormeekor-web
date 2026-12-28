import { Redis } from 'ioredis';
import { config } from './config.js';

class RateLimitService {
  private redis: Redis | null = null;
  private memoryLimits = new Map<string, number>();

  constructor() {
    if (config.redisUrl && config.storageMode !== 'memory') {
      try {
        this.redis = new Redis(config.redisUrl, {
          maxRetriesPerRequest: 2,
          lazyConnect: true
        });
        this.redis
          .connect()
          .then(() => console.log('⚡ [Redis] Connected successfully'))
          .catch((err: Error) => {
            console.warn('[Redis] Connection failed, falling back to in-memory:', err.message);
            this.redis = null;
          });
      } catch {
        this.redis = null;
      }
    }
  }

  get isConnected(): boolean {
    return Boolean(this.redis && this.redis.status === 'ready');
  }

  async checkRateLimit(
    key: string,
    cooldownMs: number
  ): Promise<{ allowed: boolean; retryAfterMs: number }> {
    if (this.redis && this.redis.status === 'ready') {
      try {
        const redisKey = `rl:${key}`;
        const setResult = await this.redis.set(redisKey, '1', 'PX', cooldownMs, 'NX');
        if (setResult === 'OK') {
          return { allowed: true, retryAfterMs: 0 };
        }
        const ttl = await this.redis.pttl(redisKey);
        return { allowed: false, retryAfterMs: Math.max(1000, ttl) };
      } catch {
        // fall through to memory
      }
    }

    const now = Date.now();
    const expiresAt = this.memoryLimits.get(key) ?? 0;
    if (expiresAt > now) {
      return { allowed: false, retryAfterMs: expiresAt - now };
    }
    this.memoryLimits.set(key, now + cooldownMs);
    return { allowed: true, retryAfterMs: 0 };
  }
}

export const rateLimiter = new RateLimitService();
