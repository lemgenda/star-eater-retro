/**
 * Single-use email links (design Section 4): setup, login, reset and email
 * change. The link carries a random secret; the table keeps its hash. A
 * token is consumed atomically on first use and expires after 15 minutes, for an accepted beta tester after 7 days.
 */
import { EMAIL_LINK_TTL_MS, type EmailTokenPurpose } from '../../../../shared/accounts-contract.ts';
import type { SqlDatabase } from '../env.ts';
import { emailTokenRowSchema } from '../services/rows.ts';
import { newSecret, sha256Hex } from './secrets.ts';

export interface ConsumedToken {
  readonly userId: string;
  readonly newEmail: string | null;
}

/** Issue a link secret; earlier unused links of the same purpose stop working. */
export async function issueEmailToken(
  db: SqlDatabase,
  userId: string,
  purpose: EmailTokenPurpose,
  now: number,
  newEmail: string | null = null,
  ttlMs: number = EMAIL_LINK_TTL_MS,
): Promise<string> {
  const secret = newSecret();
  await db.batch([
    db.prepare('DELETE FROM email_tokens WHERE user_id = ? AND purpose = ? AND used_at IS NULL').bind(userId, purpose),
    db
      .prepare('INSERT INTO email_tokens (token_hash, user_id, purpose, new_email, expires_at) VALUES (?, ?, ?, ?, ?)')
      .bind(await sha256Hex(secret), userId, purpose, newEmail, now + ttlMs),
  ]);
  return secret;
}

/** Links that wait for the player stop working once the password or the address behind them changed. */
export async function dropEmailTokens(db: SqlDatabase, userId: string): Promise<void> {
  await db.prepare('DELETE FROM email_tokens WHERE user_id = ? AND used_at IS NULL').bind(userId).run();
}

/** The account behind a live link, without using it up (the reset form's salt). */
export async function peekEmailToken(
  db: SqlDatabase,
  secret: string,
  purpose: EmailTokenPurpose,
  now: number,
): Promise<string | null> {
  const row = await db
    .prepare('SELECT user_id FROM email_tokens WHERE token_hash = ? AND purpose = ? AND used_at IS NULL AND expires_at > ?')
    .bind(await sha256Hex(secret), purpose, now)
    .first();
  const userId = row?.['user_id'];
  return typeof userId === 'string' ? userId : null;
}

/** Use a link once; null when unknown, used, expired or for another purpose. */
export async function consumeEmailToken(
  db: SqlDatabase,
  secret: string,
  purpose: EmailTokenPurpose,
  now: number,
): Promise<ConsumedToken | null> {
  const hash = await sha256Hex(secret);
  const claimed = await db
    .prepare('UPDATE email_tokens SET used_at = ? WHERE token_hash = ? AND purpose = ? AND used_at IS NULL AND expires_at > ?')
    .bind(now, hash, purpose, now)
    .run();
  if (claimed.meta.changes !== 1) return null;
  const row = await db.prepare('SELECT user_id, new_email FROM email_tokens WHERE token_hash = ?').bind(hash).first();
  if (row === null) return null;
  const parsed = emailTokenRowSchema.parse(row);
  return { userId: parsed.user_id, newEmail: parsed.new_email };
}
