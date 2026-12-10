/**
 * The minimal SQL port and dependencies the services use. D1 satisfies
 * `SqlDatabase` structurally (checked in bindings.ts); tests use sql.js.
 */
export interface SqlResult {
  readonly meta: { readonly changes: number };
}

export interface SqlStatement {
  bind(...values: (string | number | null)[]): SqlStatement;
  /** Rows are untyped here; services parse them with a row schema. */
  first(): Promise<Record<string, unknown> | null>;
  all(): Promise<{ results: Record<string, unknown>[] }>;
  run(): Promise<SqlResult>;
}

export interface SqlDatabase {
  prepare(sql: string): SqlStatement;
  batch(statements: SqlStatement[]): Promise<unknown[]>;
}

export interface Deps {
  readonly db: SqlDatabase;
  readonly now: () => number;
  readonly uuid: () => string;
  readonly seed: () => number;
  readonly salt: string;
}
