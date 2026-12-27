import type { EmailSender } from './accounts/email.ts';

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
  batch(statements: SqlStatement[]): Promise<SqlResult[]>;
}

/** Account services; null when the Worker has no email provider configured. */
export interface AccountDeps {
  readonly email: EmailSender;
  /** The game's public URL; email links point here. */
  readonly appUrl: string;
  readonly passwordIterations: number;
  /** AES key (base64url, 32 bytes) for staff TOTP secrets; staff routes answer 503 without it. */
  readonly mfaKey: string | null;
}

/** Makes and keeps the pilots' portraits. */
export interface PilotStudio {
  /** A square WebP of `px` pixels. */
  paint(prompt: string, px: number): Promise<ArrayBuffer>;
  keep(userId: string, pictureId: string, picture: ArrayBuffer): Promise<void>;
  read(userId: string, pictureId: string): Promise<ArrayBuffer | null>;
  remove(userId: string, pictureId: string): Promise<void>;
  /** Take away every picture of a player but `except`. */
  clear(userId: string, except: string | null): Promise<void>;
}

export interface Deps {
  readonly db: SqlDatabase;
  readonly accounts: AccountDeps | null;
  /** Null while the portrait services are not set up; the game then shows the 8 x 8 creature. */
  readonly studio: PilotStudio | null;
  readonly now: () => number;
  readonly uuid: () => string;
  readonly seed: () => number;
  readonly salt: string;
}
