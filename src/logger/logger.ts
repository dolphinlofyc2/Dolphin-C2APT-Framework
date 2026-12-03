export type LogLevel = 'TRACE' | 'DEBUG' | 'INFO' | 'WARN' | 'ERROR' | 'FATAL';
export type LogContext = Readonly<Record<string, unknown>>;
export type LogSink = (record: Readonly<Record<string, unknown>>) => void;

const ORDER: Record<LogLevel, number> = {
  TRACE: 10,
  DEBUG: 20,
  INFO: 30,
  WARN: 40,
  ERROR: 50,
  FATAL: 60
};

const SECRET_KEY = /(token|secret|password|passwd|authorization|api[_-]?key|client[_-]?secret)/i;

function redact(value: unknown, key = '', seen = new WeakSet<object>()): unknown {
  if (SECRET_KEY.test(key)) return '[REDACTED]';
  if (Array.isArray(value)) return value.map((item) => redact(item, '', seen));
  if (value !== null && typeof value === 'object') {
    if (seen.has(value)) return '[Circular]';
    seen.add(value);
    const result: Record<string, unknown> = {};
    for (const [childKey, childValue] of Object.entries(value)) {
      result[childKey] = redact(childValue, childKey, seen);
    }
    seen.delete(value);
    return result;
  }
  return value;
}

export class Logger {
  readonly #threshold: number;
  readonly #sink: LogSink;
  readonly #runId: string;

  public constructor(options: { level?: LogLevel; runId?: string; sink?: LogSink } = {}) {
    this.#threshold = ORDER[options.level ?? 'INFO'];
    this.#runId = options.runId ?? 'local';
    this.#sink = options.sink ?? ((record) => console.log(JSON.stringify(record)));
  }

  public log(level: LogLevel, message: string, context: LogContext = {}): void {
    if (ORDER[level] < this.#threshold) return;
    try {
      this.#sink({
        timestamp: new Date().toISOString(),
        level,
        message,
        runId: this.#runId,
        context: redact(context)
      });
    } catch {
      // A logging backend must not take down the bot's control flow.
    }
  }

  public trace(message: string, context?: LogContext): void { this.log('TRACE', message, context); }
  public debug(message: string, context?: LogContext): void { this.log('DEBUG', message, context); }
  public info(message: string, context?: LogContext): void { this.log('INFO', message, context); }
  public warn(message: string, context?: LogContext): void { this.log('WARN', message, context); }
  public error(message: string, context?: LogContext): void { this.log('ERROR', message, context); }
  public fatal(message: string, context?: LogContext): void { this.log('FATAL', message, context); }
}
