export interface PageWindow {
  readonly page: number;
  readonly pageSize: number;
  readonly totalItems: number;
  readonly totalPages: number;
  readonly startIndex: number;
  readonly endIndex: number;
}

export function pageWindow(page: number, pageSize: number, totalItems: number): PageWindow {
  if (!Number.isFinite(page)) throw new RangeError('page precisa ser um número finito.');
  if (!Number.isInteger(pageSize) || pageSize < 1) throw new RangeError('pageSize precisa ser inteiro positivo.');
  if (!Number.isInteger(totalItems) || totalItems < 0) throw new RangeError('totalItems precisa ser inteiro não negativo.');
  const totalPages = Math.ceil(totalItems / pageSize);
  const normalizedPage = totalPages === 0 ? 0 : Math.min(Math.max(Math.trunc(page), 0), totalPages - 1);
  const startIndex = normalizedPage === 0 ? 0 : normalizedPage * pageSize;
  return {
    page: normalizedPage,
    pageSize,
    totalItems,
    totalPages,
    startIndex,
    endIndex: Math.min(startIndex + pageSize, totalItems)
  };
}

const DURATION_UNITS: Readonly<Record<string, number>> = {
  ms: 1, s: 1_000, sec: 1_000, m: 60_000, min: 60_000,
  h: 3_600_000, d: 86_400_000, w: 604_800_000
};

export function parseDuration(input: string): number {
  const normalized = input.trim().toLowerCase();
  if (!normalized) throw new TypeError('Duração vazia.');
  let total = 0;
  let offset = 0;
  const pattern = /\s*(\d+(?:\.\d+)?)\s*(ms|sec|min|s|m|h|d|w)/gy;
  while (offset < normalized.length) {
    pattern.lastIndex = offset;
    const match = pattern.exec(normalized);
    if (!match) throw new TypeError(`Duração inválida perto de '${normalized.slice(offset)}'.`);
    const amount = Number(match[1]);
    const unit = match[2];
    if (!unit || !Number.isFinite(amount)) throw new TypeError('Duração inválida.');
    total += amount * (DURATION_UNITS[unit] ?? 0);
    offset = pattern.lastIndex;
  }
  const rounded = Math.round(total);
  if (offset !== normalized.length || total <= 0 || rounded < 1 || !Number.isSafeInteger(rounded)) {
    throw new TypeError('Informe uma duração positiva, como 30s, 5m ou 2h.');
  }
  return rounded;
}

export function formatDuration(milliseconds: number): string {
  if (!Number.isFinite(milliseconds) || milliseconds < 0) throw new RangeError('Duração precisa ser finita e não negativa.');
  let remaining = Math.floor(milliseconds / 1_000);
  const days = Math.floor(remaining / 86_400);
  remaining %= 86_400;
  const hours = Math.floor(remaining / 3_600);
  remaining %= 3_600;
  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;
  const parts: string[] = [];
  if (days) parts.push(`${days}d`);
  if (hours) parts.push(`${hours}h`);
  if (minutes) parts.push(`${minutes}m`);
  if (seconds || parts.length === 0) parts.push(`${seconds}s`);
  return parts.join(' ');
}

export class CooldownTracker {
  readonly #expiresAt = new Map<string, number>();
  readonly #clock: () => number;

  public constructor(clock: () => number = Date.now) {
    this.#clock = clock;
  }

  /** Returns remaining milliseconds; zero means the action is available and starts its cooldown. */
  public consume(key: string, durationMs: number): number {
    if (!key.trim()) throw new TypeError('A chave do cooldown não pode ser vazia.');
    if (!Number.isFinite(durationMs) || durationMs < 0) throw new RangeError('Cooldown inválido.');
    const now = this.#clock();
    const expires = this.#expiresAt.get(key) ?? 0;
    if (expires > now) return expires - now;
    this.#expiresAt.set(key, now + durationMs);
    return 0;
  }

  public reset(key: string): boolean {
    return this.#expiresAt.delete(key);
  }

  public clear(): void {
    this.#expiresAt.clear();
  }
}
