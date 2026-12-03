import type { CacheAdapter, CacheSetOptions } from './cache-adapter.js';

export interface MemoryCacheOptions {
  readonly clock?: () => number;
}

interface Entry {
  readonly value: unknown;
  readonly expiresAt?: number;
}

export class MemoryCache implements CacheAdapter {
  readonly #entries = new Map<string, Entry>();
  readonly #clock: () => number;
  #closed = false;

  public constructor(options: MemoryCacheOptions = {}) {
    this.#clock = options.clock ?? Date.now;
  }

  public async get<T = unknown>(key: string): Promise<T | null> {
    this.#assertOpen();
    const entry = this.#read(key);
    return entry ? entry.value as T : null;
  }

  public async set<T = unknown>(key: string, value: T, options: CacheSetOptions = {}): Promise<void> {
    this.#assertOpen();
    this.#validateKey(key);
    const ttl = options.ttlMs;
    if (ttl !== undefined && (!Number.isFinite(ttl) || ttl < 0)) {
      throw new RangeError('ttlMs precisa ser um número finito maior ou igual a zero.');
    }
    this.#entries.set(key, {
      value,
      ...(ttl === undefined ? {} : { expiresAt: this.#clock() + ttl })
    });
  }

  public async delete(key: string): Promise<boolean> {
    this.#assertOpen();
    this.#validateKey(key);
    return this.#entries.delete(key);
  }

  public async has(key: string): Promise<boolean> {
    this.#assertOpen();
    return this.#read(key) !== undefined;
  }

  public async clear(): Promise<void> {
    this.#assertOpen();
    this.#entries.clear();
  }

  public async close(): Promise<void> {
    this.#entries.clear();
    this.#closed = true;
  }

  #read(key: string): Entry | undefined {
    this.#validateKey(key);
    const entry = this.#entries.get(key);
    if (entry?.expiresAt !== undefined && entry.expiresAt <= this.#clock()) {
      this.#entries.delete(key);
      return undefined;
    }
    return entry;
  }

  #validateKey(key: string): void {
    if (!key.trim()) throw new TypeError('A chave do cache não pode ser vazia.');
  }

  #assertOpen(): void {
    if (this.#closed) throw new Error('O cache já foi fechado.');
  }
}
