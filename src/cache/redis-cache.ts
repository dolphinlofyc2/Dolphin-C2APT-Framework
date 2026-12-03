import type { CacheAdapter, CacheSetOptions } from './cache-adapter.js';

/** Normalized Redis surface; wrap node-redis/ioredis clients at the application boundary. */
export interface RedisCacheClient {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, options?: { readonly PX: number }): Promise<unknown>;
  del(keys: readonly string[]): Promise<number>;
  scan(cursor: string, options: { readonly MATCH: string; readonly COUNT: number }): Promise<readonly [string, readonly string[]]>;
  quit?(): Promise<unknown>;
  disconnect?(): void;
}

export interface RedisCacheOptions {
  readonly prefix?: string;
  readonly closeClient?: boolean;
  readonly scanCount?: number;
}

export class RedisCache implements CacheAdapter {
  readonly #client: RedisCacheClient;
  readonly #prefix: string;
  readonly #closeClient: boolean;
  readonly #scanCount: number;
  #closed = false;

  public constructor(client: RedisCacheClient, options: RedisCacheOptions = {}) {
    this.#client = client;
    this.#prefix = options.prefix ?? 'dolphin:';
    if (!this.#prefix.trim()) throw new TypeError('O prefixo Redis não pode ser vazio.');
    if ([...'\\*?[]'].some((character) => this.#prefix.includes(character))) {
      throw new TypeError('O prefixo Redis não pode conter curingas de pattern.');
    }
    this.#closeClient = options.closeClient ?? false;
    this.#scanCount = options.scanCount ?? 100;
    if (!Number.isInteger(this.#scanCount) || this.#scanCount < 1) {
      throw new RangeError('scanCount precisa ser um inteiro positivo.');
    }
  }

  public async get<T = unknown>(key: string): Promise<T | null> {
    this.#assertOpen();
    const value = await this.#client.get(this.#key(key));
    if (value === null) return null;
    try {
      return JSON.parse(value) as T;
    } catch (error) {
      throw new Error(`Valor inválido no Redis para a chave '${key}'.`, { cause: error });
    }
  }

  public async set<T = unknown>(key: string, value: T, options: CacheSetOptions = {}): Promise<void> {
    this.#assertOpen();
    const ttl = options.ttlMs;
    if (ttl !== undefined && (!Number.isFinite(ttl) || ttl < 1)) {
      throw new RangeError('ttlMs precisa ser um número finito maior que zero.');
    }
    const serialized = JSON.stringify(value);
    if (serialized === undefined) throw new TypeError('O valor não pode ser serializado como JSON.');
    await this.#client.set(this.#key(key), serialized, ttl === undefined ? undefined : { PX: Math.ceil(ttl) });
  }

  public async delete(key: string): Promise<boolean> {
    this.#assertOpen();
    return (await this.#client.del([this.#key(key)])) > 0;
  }

  public async has(key: string): Promise<boolean> {
    return (await this.get(key)) !== null;
  }

  public async clear(): Promise<void> {
    this.#assertOpen();
    let cursor = '0';
    do {
      const [next, keys] = await this.#client.scan(cursor, {
        MATCH: `${this.#prefix}*`,
        COUNT: this.#scanCount
      });
      cursor = next;
      if (keys.length) await this.#client.del(keys);
    } while (cursor !== '0');
  }

  public async close(): Promise<void> {
    if (this.#closed) return;
    this.#closed = true;
    if (this.#closeClient) {
      if (this.#client.quit) await this.#client.quit();
      else this.#client.disconnect?.();
    }
  }

  #key(key: string): string {
    this.#assertOpen();
    if (!key.trim()) throw new TypeError('A chave do cache não pode ser vazia.');
    return `${this.#prefix}${key}`;
  }

  #assertOpen(): void {
    if (this.#closed) throw new Error('O cache Redis já foi fechado.');
  }
}
