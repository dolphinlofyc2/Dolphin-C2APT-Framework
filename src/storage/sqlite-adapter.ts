import type { DatabaseAdapter, DatabaseSession, QueryResult, SqlParameters, SqlValue } from './types.js';

export interface SQLiteRunResult {
  readonly changes?: number | bigint;
  readonly lastInsertRowid?: number | bigint;
}

export interface SQLiteStatement {
  readonly reader?: boolean;
  all(...parameters: SqlValue[]): unknown;
  run(...parameters: SqlValue[]): SQLiteRunResult;
}

/** Driver facade compatible with synchronous SQLite clients such as better-sqlite3. */
export interface SQLiteConnection {
  prepare(sql: string): SQLiteStatement;
  exec(sql: string): unknown;
  close(): unknown;
}

function positional(parameters: SqlParameters | undefined): SqlValue[] {
  if (parameters === undefined) return [];
  if (!Array.isArray(parameters)) throw new TypeError('SQLite aceita apenas parâmetros posicionais.');
  return [...parameters];
}

function records(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null && !Array.isArray(item));
}

export class SQLiteAdapter implements DatabaseAdapter {
  public readonly dialect = 'sqlite' as const;
  readonly #database: SQLiteConnection;
  #connected = false;
  #closed = false;

  public constructor(database: SQLiteConnection) {
    this.#database = database;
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
    return this.#queryWith(this.#database, sql, parameters) as QueryResult<Row>;
  }

  public async transaction<T>(operation: (session: DatabaseSession) => Promise<T>): Promise<T> {
    this.#assertConnected();
    this.#database.exec('BEGIN IMMEDIATE');
    try {
      const session: DatabaseSession = {
        query: async <Row extends Record<string, unknown> = Record<string, unknown>>(
          sql: string,
          parameters?: SqlParameters
        ) => this.#queryWith(this.#database, sql, parameters) as QueryResult<Row>
      };
      const result = await operation(session);
      this.#database.exec('COMMIT');
      return result;
    } catch (cause) {
      try {
        this.#database.exec('ROLLBACK');
      } catch (rollbackError) {
        const detail = rollbackError instanceof Error ? rollbackError.message : String(rollbackError);
        const original = cause instanceof Error ? cause.message : String(cause);
        throw new Error(`Transação SQLite falhou: ${original}; rollback: ${detail}`, { cause: rollbackError });
      }
      throw new Error(cause instanceof Error ? cause.message : 'Transação SQLite falhou.', { cause });
    }
  }

  public async close(): Promise<void> {
    if (this.#closed) return;
    this.#database.close();
    this.#connected = false;
    this.#closed = true;
  }

  #queryWith(database: SQLiteConnection, sql: string, parameters?: SqlParameters): QueryResult {
    const statement = database.prepare(sql);
    const args = positional(parameters);
    if (statement.reader === true) {
      const rows = records(statement.all(...args));
      return { rows, rowCount: rows.length };
    }
    const result = statement.run(...args);
    return {
      rows: [],
      rowCount: Number(result.changes ?? 0),
      ...(result.lastInsertRowid === undefined ? {} : { insertId: result.lastInsertRowid })
    };
  }

  #assertNotClosed(): void {
    if (this.#closed) throw new Error('Adapter SQLite fechado.');
  }

  #assertConnected(): void {
    this.#assertNotClosed();
    if (!this.#connected) throw new Error('Chame connect() antes de executar consultas SQLite.');
  }
}
