export type SqlValue = string | number | boolean | bigint | Date | Uint8Array | null;
export type SqlParameters = readonly SqlValue[] | Readonly<Record<string, SqlValue>>;

export interface QueryResult<Row extends Record<string, unknown> = Record<string, unknown>> {
  readonly rows: readonly Row[];
  readonly rowCount: number;
  readonly insertId?: string | number | bigint;
}

export interface DatabaseSession {
  query<Row extends Record<string, unknown> = Record<string, unknown>>(
    sql: string,
    parameters?: SqlParameters
  ): Promise<QueryResult<Row>>;
}

export interface DatabaseAdapter extends DatabaseSession {
  readonly dialect: 'sqlite' | 'mysql' | 'postgres';
  connect(): Promise<void>;
  transaction<T>(operation: (session: DatabaseSession) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}
