/** Cloudflare bindings; the only module besides worker.ts that names D1. */
import type { SqlDatabase } from './env.ts';

export interface Env {
  readonly DB: D1Database;
  readonly ALLOWED_ORIGINS: string;
  readonly IP_HASH_SALT: string;
}

/** Compile-time proof that D1 fits the port the services depend on. */
export const asSqlDatabase = (db: D1Database): SqlDatabase => db;
