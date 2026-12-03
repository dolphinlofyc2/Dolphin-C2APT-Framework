import { describe, expect, it } from 'vitest';
import { RedisCache, type RedisCacheClient } from '../../src/cache/redis-cache.js';

class FakeRedis implements RedisCacheClient {
  readonly values = new Map<string, string>();
  readonly expirations = new Map<string, number>();
  quitCalls = 0;
  async get(key: string): Promise<string | null> { return this.values.get(key) ?? null; }
  async set(key: string, value: string, options?: { readonly PX: number }): Promise<void> {
    this.values.set(key, value);
    if (options) this.expirations.set(key, options.PX);
  }
  async del(keys: readonly string[]): Promise<number> {
    let count = 0;
    for (const key of keys) if (this.values.delete(key)) count += 1;
    return count;
  }
  async scan(cursor: string, options: { readonly MATCH: string; readonly COUNT: number }): Promise<readonly [string, readonly string[]]> {
    const prefix = options.MATCH.slice(0, -1);
    return ['0', [...this.values.keys()].filter((key) => key.startsWith(prefix))];
  }
  async quit(): Promise<void> { this.quitCalls += 1; }
}

describe('RedisCache', () => {
  it('rejeita prefixo com curingas que alterariam o escopo de clear', () => {
    expect(() => new RedisCache(new FakeRedis(), { prefix: 'bot:*:' })).toThrow(/curingas/u);
  });

  it('valida configuração, chaves, TTL e JSON e trata miss/clear/close', async () => {
    const redis = new FakeRedis();
    expect(() => new RedisCache(redis, { prefix: '  ' })).toThrow(/vazio/u);
    expect(() => new RedisCache(redis, { scanCount: 0 })).toThrow(/inteiro positivo/u);
    expect(() => new RedisCache(redis, { scanCount: 1.5 })).toThrow(/inteiro positivo/u);
    const cache = new RedisCache(redis);
    await expect(cache.get('absent')).resolves.toBeNull();
    await expect(cache.has('absent')).resolves.toBe(false);
    await cache.set('present', true);
    await expect(cache.has('present')).resolves.toBe(true);
    await expect(cache.delete('present')).resolves.toBe(true);
    await expect(cache.delete('present')).resolves.toBe(false);
    await cache.clear();
    await expect(cache.get(' ')).rejects.toThrow(/chave/u);
    await expect(cache.set('x', 1, { ttlMs: 0 })).rejects.toThrow(/ttlMs/u);
    await expect(cache.set('x', undefined)).rejects.toThrow(/serializado/u);
    redis.values.set('dolphin:bad-json', '{');
    await expect(cache.get('bad-json')).rejects.toThrow(/Valor inválido/u);
    await cache.clear();
    await cache.close();
    await cache.close();
    await expect(cache.get('x')).rejects.toThrow(/fechado/u);
  });

  it('fecha clientes somente quando configurado, incluindo cliente com disconnect', async () => {
    const redis = new FakeRedis();
    await new RedisCache(redis, { closeClient: true }).close();
    expect(redis.quitCalls).toBe(1);
    let disconnectCalls = 0;
    const client: RedisCacheClient = {
      get: async () => null,
      set: async () => undefined,
      del: async () => 0,
      scan: async () => ['0', []],
      disconnect: () => { disconnectCalls += 1; }
    };
    await new RedisCache(client, { closeClient: true }).close();
    expect(disconnectCalls).toBe(1);
  });

  it('serializa JSON, prefixa chaves e converte TTL para PX', async () => {
    const redis = new FakeRedis();
    const cache = new RedisCache(redis, { prefix: 'bot:one:' });
    await cache.set('state', { online: true }, { ttlMs: 1_250 });
    expect(redis.values.get('bot:one:state')).toBe('{"online":true}');
    expect(redis.expirations.get('bot:one:state')).toBe(1_250);
    expect(await cache.get<{ online: boolean }>('state')).toEqual({ online: true });
  });

  it('clear remove somente entradas no namespace e não fecha cliente compartilhado', async () => {
    const redis = new FakeRedis();
    redis.values.set('bot:a:x', '1');
    redis.values.set('bot:b:y', '2');
    const cache = new RedisCache(redis, { prefix: 'bot:a:' });
    await cache.clear();
    await cache.close();
    expect([...redis.values.keys()]).toEqual(['bot:b:y']);
    expect(redis.quitCalls).toBe(0);
  });
});
