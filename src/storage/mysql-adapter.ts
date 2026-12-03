import type { DatabaseAdapter, DatabaseSession, QueryResult, SqlParameters } from './types.js';

export interface MySqlConnection {
  execute(sql: string, parameters?: readonly unknown[] | Readonly<Record<string, unknown>>): Promise<unknown>;
  beginTransaction(): Promise<void>;
  commit(): Promise<void>;
  rollback(): Promise<void>;
  release(): void;
}

export interface MySqlPool {
  execute(sql: string, parameters?: readonly unknown[] | Readonly<Record<string, unknown>>): Promise<unknown>;
  getConnection(): Promise<MySqlConnection>;
  end(): Promise<void>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function rowList(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? value.filter(isRecord) : [];
}

function decodeResult(raw: unknown): QueryResult {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (Array.isArray(value)) {
    const rows = rowList(value);
    return { rows, rowCount: rows.length };
  }
  const result = isRecord(value) ? value : {};
  const affected = Number(result.affectedRows ?? result.changedRows ?? 0);
  const insertId = typeof result.insertId === 'number' || typeof result.insertId === 'string' || typeof result.insertId === 'bigint'
    ? result.insertId : undefined;
  return { rows: [], rowCount: Number.isFinite(affected) ? affected : 0, ...(insertId === undefined ? {} : { insertId }) };
}

export class MySQLAdapter implements DatabaseAdapter {
  public readonly dialect = 'mysql' as const;
  readonly #pool: MySqlPool;
  #connected = false;
  #closed = false;

  public constructor(pool: MySqlPool) {
    this.#pool = pool;
  }

  public async connect(): Promise<void> {
    this.#assertNotClosed();
    this.#connected = true;
  }

  public async query<Row extends Record<string, unknown> = Record<string, unknown>>(
    sql: string,
    parameters?: SqlParameters
  ): Promise<QueryResult<Row>> {
    this.#assertConnected();
    return decodeResult(await this.#pool.execute(sql, parameters)) as QueryResult<Row>;
  }

  public async transaction<T>(operation: (session: DatabaseSession) => Promise<T>): Promise<T> {
    this.#assertConnected();
    const connection = await this.#pool.getConnection();
    let transactionStarted = false;
    try {
      await connection.beginTransaction();
      transactionStarted = true;
      const session: DatabaseSession = {
        query: async <Row extends Record<string, unknown> = Record<string, unknown>>(sql: string, parameters?: SqlParameters) =>
          decodeResult(await connection.execute(sql, parameters)) as QueryResult<Row>
      };
      const result = await operation(session);
      await connection.commit();
      transactionStarted = false;
      return result;
    } catch (cause) {
      if (transactionStarted) {
        try {
          await connection.rollback();
        } catch (rollbackError) {
          const detail = rollbackError instanceof Error ? rollbackError.message : String(rollbackError);
          const original = cause instanceof Error ? cause.message : String(cause);
          throw new Error(`Transação MySQL falhou: ${original}; rollback: ${detail}`, { cause: rollbackError });
        }
      }
      throw new Error(cause instanceof Error ? cause.message : 'Transação MySQL falhou.', { cause });
    } finally {
      connection.release();
    }
  }

  public async close(): Promise<void> {
    if (this.#closed) return;
    this.#closed = true;
    this.#connected = false;
    await this.#pool.end();
  }

  #assertNotClosed(): void {
    if (this.#closed) throw new Error('Adapter MySQL fechado.');
  }

  #assertConnected(): void {
    this.#assertNotClosed();
    if (!this.#connected) throw new Error('Chame connect() antes de executar consultas MySQL.');
  }
}
