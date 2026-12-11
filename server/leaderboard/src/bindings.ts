/** Cloudflare bindings; the only module besides worker.ts that names D1. */
import type { SqlDatabase } from './env.ts';

export interface Env {
  readonly DB: D1Database;
  readonly ALLOWED_ORIGINS: string;
  readonly IP_HASH_SALT: string;
  /** The game's public URL, for email links (accounts decision 1). */
  readonly APP_URL: string;
  /** Sender address, for example no-reply at the game's domain (decision 2). */
  readonly EMAIL_FROM: string;
  /** Secret; while it is missing, account routes answer 503. */
  readonly EMAIL_API_KEY?: string;
  /** Secret; encrypts staff TOTP secrets. Without it staff tools stay off. */
  readonly MFA_KEY?: string;
}

/** Compile-time proof that D1 fits the port the services depend on. */
export const asSqlDatabase = (db: D1Database): SqlDatabase => db;
