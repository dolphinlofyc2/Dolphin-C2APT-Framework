import type { DatabaseAdapter, DatabaseSession, QueryResult, SqlParameters, SqlValue } from './types.js';

export interface PostgresQueryResult {
  readonly rows: readonly Record<string, unknown>[];
  readonly rowCount: number | null;
}

export interface PostgresClient {
  query(sql: string, parameters?: readonly SqlValue[]): Promise<PostgresQueryResult>;
  release(): void;
}

export interface PostgresPool {
  query(sql: string, parameters?: readonly SqlValue[]): Promise<PostgresQueryResult>;
  connect(): Promise<PostgresClient>;
  end(): Promise<void>;
}

function positional(parameters: SqlParameters | undefined): readonly SqlValue[] | undefined {
  if (parameters === undefined) return undefined;
  if (!Array.isArray(parameters)) throw new TypeError('PostgreSQL aceita apenas parâmetros posicionais.');
  return parameters;
}

function mapResult(result: PostgresQueryResult): QueryResult {
  return { rows: [...result.rows], rowCount: result.rowCount ?? result.rows.length };
}

export class PostgreSQLAdapter implements DatabaseAdapter {
  public readonly dialect = 'postgres' as const;
  readonly #pool: PostgresPool;
  #connected = false;
  #closed = false;

  public constructor(pool: PostgresPool) {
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
    return mapResult(await this.#pool.query(sql, positional(parameters))) as QueryResult<Row>;
  }

  public async transaction<T>(operation: (session: DatabaseSession) => Promise<T>): Promise<T> {
    this.#assertConnected();
    const client = await this.#pool.connect();
    try {
      await client.query('BEGIN');
      const session: DatabaseSession = {
        query: async <Row extends Record<string, unknown> = Record<string, unknown>>(sql: string, parameters?: SqlParameters) =>
          mapResult(await client.query(sql, positional(parameters))) as QueryResult<Row>
      };
      const result = await operation(session);
      await client.query('COMMIT');
      return result;
    } catch (cause) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        const detail = rollbackError instanceof Error ? rollbackError.message : String(rollbackError);
        const original = cause instanceof Error ? cause.message : String(cause);
        throw new Error(`Transação PostgreSQL falhou: ${original}; rollback: ${detail}`, { cause: rollbackError });
      }
      throw new Error(cause instanceof Error ? cause.message : 'Transação PostgreSQL falhou.', { cause });
    } finally {
      client.release();
    }
  }

  public async close(): Promise<void> {
    if (this.#closed) return;
    this.#closed = true;
    this.#connected = false;
    await this.#pool.end();
  }

  #assertNotClosed(): void {
    if (this.#closed) throw new Error('Adapter PostgreSQL fechado.');
  }

  #assertConnected(): void {
    this.#assertNotClosed();
    if (!this.#connected) throw new Error('Chame connect() antes de executar consultas PostgreSQL.');
  }
}
