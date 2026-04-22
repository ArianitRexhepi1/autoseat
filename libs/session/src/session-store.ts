import type Redis from 'ioredis';
import type { Cookie } from './types';

const SESSION_TTL_SECONDS = 3600; // 1 hour

function cookiesKey(jobId: string): string {
  return `session:${jobId}:cookies`;
}

function tokenKey(jobId: string): string {
  return `session:${jobId}:token`;
}

export class SessionStore {
  private readonly redis: Redis;

  constructor(redis: Redis) {
    this.redis = redis;
  }

  async saveCookies(jobId: string, cookies: readonly Cookie[]): Promise<void> {
    const key = cookiesKey(jobId);
    const serialized = JSON.stringify(cookies);
    await this.redis.set(key, serialized, 'EX', SESSION_TTL_SECONDS);
  }

  async getCookies(jobId: string): Promise<Cookie[]> {
    const key = cookiesKey(jobId);
    const raw = await this.redis.get(key);

    if (raw === null) {
      return [];
    }

    try {
      const parsed: unknown = JSON.parse(raw);

      if (!Array.isArray(parsed)) {
        return [];
      }

      return parsed as Cookie[];
    } catch {
      return [];
    }
  }

  async saveToken(jobId: string, token: string): Promise<void> {
    const key = tokenKey(jobId);
    await this.redis.set(key, token, 'EX', SESSION_TTL_SECONDS);
  }

  async getToken(jobId: string): Promise<string | null> {
    const key = tokenKey(jobId);
    return this.redis.get(key);
  }

  async clearSession(jobId: string): Promise<void> {
    const keys = [cookiesKey(jobId), tokenKey(jobId)];
    await this.redis.del(...keys);
  }
}
