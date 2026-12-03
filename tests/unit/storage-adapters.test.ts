import { describe, expect, it, vi } from 'vitest';
import { SQLiteAdapter, type SQLiteConnection, type SQLiteStatement } from '../../src/storage/sqlite-adapter.js';
import { MySQLAdapter, type MySqlConnection, type MySqlPool } from '../../src/storage/mysql-adapter.js';
import { PostgreSQLAdapter, type PostgresClient, type PostgresPool, type PostgresQueryResult } from '../../src/storage/postgres-adapter.js';

class FakeSqlite implements SQLiteConnection {
  readonly log: string[] = [];
  prepare(sql: string): SQLiteStatement {
    this.log.push(sql);
    return sql.startsWith('SELECT')
      ? { reader: true, all: (...args) => [{ args }], run: () => ({}) }
      : { reader: false, all: () => [], run: (...args) => ({ changes: args.length ? 1 : 2, lastInsertRowid: 7 }) };
  }
  exec(sql: string): void { this.log.push(sql); }
  close(): void { this.log.push('CLOSE'); }
}

describe('SQLiteAdapter', () => {
  it('parameteriza consulta e confirma transação', async () => {
    const driver = new FakeSqlite();
    const db = new SQLiteAdapter(driver);
    await expect(db.query('SELECT 1')).rejects.toThrow(/connect/u);
    await db.connect();
    const selected = await db.query('SELECT ?', [1]);
    expect(selected.rows).toHaveLength(1);
    await db.transaction(async (tx) => { await tx.query('UPDATE t SET x = ?', [2]); });
    expect(driver.log).toContain('BEGIN IMMEDIATE');
    expect(driver.log).toContain('COMMIT');
  });

  it('faz rollback se a operação falha', async () => {
    const driver = new FakeSqlite();
    const db = new SQLiteAdapter(driver);
    await db.connect();
    await expect(db.transaction(async () => { throw new Error('failure'); })).rejects.toThrow('failure');
    expect(driver.log).toContain('ROLLBACK');
  });

  it('valida parâmetros posicionais, normaliza resultados vazios e fecha idempotentemente', async () => {
    const driver: SQLiteConnection = {
      prepare: (sql) => sql.startsWith('SELECT')
        ? { reader: true, all: () => null, run: () => ({}) }
        : { reader: false, all: () => [], run: () => ({}) },
      exec: () => undefined,
      close: () => undefined
    };
    const db = new SQLiteAdapter(driver);
    await db.connect();
    await expect(db.query('SELECT 1', { named: 1 } as never)).rejects.toThrow(/posicionais/u);
    expect(await db.query('SELECT 1')).toMatchObject({ rows: [], rowCount: 0 });
    expect(await db.query('INSERT INTO t VALUES (1)')).toMatchObject({ rows: [], rowCount: 0 });
    await db.close();
    await db.close();
    await expect(db.query('SELECT 1')).rejects.toThrow(/fechado/u);
    await expect(db.connect()).rejects.toThrow(/fechado/u);
  });

  it('preserva a falha original quando rollback SQLite também falha', async () => {
    const driver: SQLiteConnection = {
      prepare: () => ({ reader: false, all: () => [], run: () => ({}) }),
      exec: (sql) => { if (sql === 'ROLLBACK') throw 'rollback failed'; },
      close: () => undefined
    };
    const db = new SQLiteAdapter(driver);
    await db.connect();
    await expect(db.transaction(async () => { throw 'operation failed'; })).rejects.toThrow(/rollback failed/u);
  });
});

function mysqlRaw(rows: unknown): unknown { return [rows, []]; }

describe('MySQLAdapter', () => {
  it('usa conexão transacional, commita e libera', async () => {
    const log: string[] = [];
    const conn: MySqlConnection = {
      execute: async (sql) => { log.push(sql); return sql.startsWith('SELECT') ? mysqlRaw([{ id: 1 }]) : [{ affectedRows: 1 }, []]; },
      beginTransaction: async () => { log.push('BEGIN'); }, commit: async () => { log.push('COMMIT'); },
      rollback: async () => { log.push('ROLLBACK'); }, release: () => { log.push('RELEASE'); }
    };
    const pool: MySqlPool = { execute: async (sql) => sql.startsWith('SELECT') ? mysqlRaw([{ id: 2 }]) : [{ affectedRows: 1 }, []], getConnection: async () => conn, end: async () => { log.push('END'); } };
    const db = new MySQLAdapter(pool);
    await db.connect();
    expect((await db.query('SELECT ?', [2])).rows[0]).toEqual({ id: 2 });
    await db.transaction(async (tx) => { await tx.query('UPDATE t SET x = ?', [3]); });
    expect(log).toEqual(['BEGIN', 'UPDATE t SET x = ?', 'COMMIT', 'RELEASE']);
  });

  it('sempre libera a conexão se beginTransaction falhar', async () => {
    const release = vi.fn();
    const connection: MySqlConnection = {
      execute: async () => [],
      beginTransaction: async () => { throw new Error('begin failed'); },
      commit: async () => undefined,
      rollback: async () => undefined,
      release
    };
    const db = new MySQLAdapter({ execute: async () => [], getConnection: async () => connection, end: async () => undefined });
    await db.connect();
    await expect(db.transaction(async () => undefined)).rejects.toThrow('begin failed');
    expect(release).toHaveBeenCalledOnce();
  });

  it('faz rollback e libera a conexão quando a operação transacional falha', async () => {
    const log: string[] = [];
    const connection: MySqlConnection = {
      execute: async () => [],
      beginTransaction: async () => { log.push('BEGIN'); },
      commit: async () => { log.push('COMMIT'); },
      rollback: async () => { log.push('ROLLBACK'); },
      release: () => { log.push('RELEASE'); }
    };
    const db = new MySQLAdapter({ execute: async () => ({ affectedRows: 0 }), getConnection: async () => connection, end: async () => { log.push('END'); } });
    await db.connect();
    await expect(db.transaction(async () => { throw new Error('operation failed'); })).rejects.toThrow(/operation failed/u);
    expect(log).toEqual(['BEGIN', 'ROLLBACK', 'RELEASE']);
    await db.close();
    await db.close();
    await expect(db.query('SELECT 1')).rejects.toThrow(/fechado/u);
  });
});

function pgResult(rows: readonly Record<string, unknown>[] = []): PostgresQueryResult { return { rows, rowCount: rows.length }; }

describe('PostgreSQLAdapter', () => {
  it('executa transação e sempre libera cliente', async () => {
    const log: string[] = [];
    const client: PostgresClient = {
      query: async (sql) => { log.push(sql); return pgResult(sql.startsWith('SELECT') ? [{ id: 3 }] : []); },
      release: () => { log.push('RELEASE'); }
    };
    const pool: PostgresPool = { query: async (sql) => pgResult(sql.startsWith('SELECT') ? [{ id: 4 }] : []), connect: async () => client, end: async () => { log.push('END'); } };
    const db = new PostgreSQLAdapter(pool);
    await db.connect();
    expect((await db.query('SELECT $1', [4])).rows[0]).toEqual({ id: 4 });
    await db.transaction(async (tx) => { await tx.query('UPDATE t SET x = $1', [5]); });
    expect(log).toEqual(['BEGIN', 'UPDATE t SET x = $1', 'COMMIT', 'RELEASE']);
  });

  it('rejeita named params, faz rollback em erro de operação e encerra o pool', async () => {
    const log: string[] = [];
    const client: PostgresClient = {
      query: async (sql) => { log.push(sql); return pgResult(); },
      release: () => { log.push('RELEASE'); }
    };
    const pool: PostgresPool = {
      query: async () => ({ rows: [{ id: 1 }], rowCount: null }),
      connect: async () => client,
      end: async () => { log.push('END'); }
    };
    const db = new PostgreSQLAdapter(pool);
    await db.connect();
    expect((await db.query('SELECT 1')).rowCount).toBe(1);
    await expect(db.query('SELECT $x', { x: 1 } as never)).rejects.toThrow(/posicionais/u);
    await expect(db.transaction(async () => { throw new Error('operation failed'); })).rejects.toThrow(/operation failed/u);
    expect(log).toEqual(['BEGIN', 'ROLLBACK', 'RELEASE']);
    await db.close();
    await db.close();
    expect(log.at(-1)).toBe('END');
    await expect(db.query('SELECT 1')).rejects.toThrow(/fechado/u);
  });
});
