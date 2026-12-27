/** D1-shaped adapter over an in-memory sql.js database, with the real migrations. */
import { readdirSync, readFileSync } from 'node:fs';
import initSqlJs, { type Database } from 'sql.js';
import type { Deps, SqlDatabase, SqlResult, SqlStatement } from '../../src/env.ts';

type Value = string | number | null;

class FakeStatement implements SqlStatement {
  readonly #db: Database;
  readonly #sql: string;
  readonly #values: Value[];

  constructor(db: Database, sql: string, values: Value[] = []) {
    this.#db = db;
    this.#sql = sql;
    this.#values = values;
  }

  bind(...values: Value[]): SqlStatement {
    return new FakeStatement(this.#db, this.#sql, values);
  }

  #rows(): Record<string, unknown>[] {
    const stmt = this.#db.prepare(this.#sql);
    try {
      stmt.bind(this.#values);
      const rows: Record<string, unknown>[] = [];
      while (stmt.step()) rows.push(stmt.getAsObject());
      return rows;
    } finally {
      stmt.free();
    }
  }

  first(): Promise<Record<string, unknown> | null> {
    return Promise.resolve(this.#rows()[0] ?? null);
  }

  all(): Promise<{ results: Record<string, unknown>[] }> {
    return Promise.resolve({ results: this.#rows() });
  }

  run(): Promise<SqlResult> {
    this.#db.run(this.#sql, this.#values);
    return Promise.resolve({ meta: { changes: this.#db.getRowsModified() } });
  }
}

export class FakeD1 implements SqlDatabase {
  readonly raw: Database;

  constructor(raw: Database) {
    this.raw = raw;
  }

  prepare(sql: string): SqlStatement {
    return new FakeStatement(this.raw, sql);
  }

  /** Atomic like D1: all statements commit or none do. */
  async batch(statements: SqlStatement[]): Promise<SqlResult[]> {
    this.raw.run('BEGIN');
    try {
      const out: SqlResult[] = [];
      for (const s of statements) out.push(await s.run());
      this.raw.run('COMMIT');
      return out;
    } catch (error) {
      this.raw.run('ROLLBACK');
      throw error;
    }
  }
}

const migrations = new URL('../../migrations/', import.meta.url);

export async function freshDb(): Promise<FakeD1> {
  const SQL = await initSqlJs();
  const db = new SQL.Database();
  for (const file of readdirSync(migrations).filter((f) => f.endsWith('.sql')).sort()) {
    db.run(readFileSync(new URL(file, migrations), 'utf8'));
  }
  return new FakeD1(db);
}

export interface TestDeps extends Deps {
  clock: number;
}

/** Deterministic dependencies; advance `deps.clock` to move time. */
export function testDeps(db: SqlDatabase): TestDeps {
  let n = 0;
  const deps: TestDeps = {
    db,
    clock: Date.UTC(2026, 11, 9, 12, 0),
    now: () => deps.clock,
    uuid: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`,
    seed: () => 4242 + n,
    salt: 'test-salt',
    accounts: null,
    studio: null,
  };
  return deps;
}
