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
  /** Secret for the Resend provider. */
  readonly EMAIL_API_KEY?: string;
  /** SMTP over implicit TLS, for example the site's cPanel mail host. */
  readonly SMTP_HOST?: string;
  readonly SMTP_PORT?: string;
  readonly SMTP_USER?: string;
  /** Secret; with SMTP_HOST it selects SMTP over Resend. Without either, account routes answer 503. */
  readonly SMTP_PASSWORD?: string;
  /** Secret; encrypts staff TOTP secrets. Without it staff tools stay off. */
  readonly MFA_KEY?: string;
  /** Pilot portraits: painting, WebP and storage. Without all three they stay off. */
  readonly AI?: Ai;
  readonly IMAGES?: ImagesBinding;
  readonly PORTRAITS?: R2Bucket;
}

/** Compile-time proof that D1 fits the port the services depend on. */
export const asSqlDatabase = (db: D1Database): SqlDatabase => db;
