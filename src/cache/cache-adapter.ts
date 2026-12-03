export interface CacheSetOptions {
  /** Expiration in milliseconds. Omit to keep the entry until deletion/clear. */
  readonly ttlMs?: number;
}

export interface CacheAdapter {
  get<T = unknown>(key: string): Promise<T | null>;
  set<T = unknown>(key: string, value: T, options?: CacheSetOptions): Promise<void>;
  delete(key: string): Promise<boolean>;
  has(key: string): Promise<boolean>;
  clear(): Promise<void>;
  close(): Promise<void>;
}
