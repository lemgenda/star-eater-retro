/**
 * Abuse limits for account routes (design Section 3). Email sends are
 * capped per address and per client so the sign-up form cannot spam
 * strangers; failed logins add a growing delay per address and per client.
 * There is no permanent lockout, which would let attackers lock out
 * victims.
 */
import type { SqlDatabase } from '../env.ts';
import { HttpError } from '../services/http.ts';
import { countOf } from '../services/rows.ts';
import { HOUR_MS, MINUTE_MS } from '../../../../shared/durations.ts';


export const EMAILS_PER_ADDRESS_HOUR = 3;
const EMAILS_PER_CLIENT_HOUR = 10;
export const FREE_LOGIN_FAILURES = 5;
const FAILURE_WINDOW_MS = 15 * MINUTE_MS;
const MAX_DELAY_S = 15 * 60;

type AttemptKind = 'login-failed' | 'email-sent';

export async function recordAttempt(db: SqlDatabase, keyHash: string, kind: AttemptKind, now: number): Promise<void> {
  await db.prepare('INSERT INTO auth_attempts (key_hash, kind, at) VALUES (?, ?, ?)').bind(keyHash, kind, now).run();
}

async function countSince(db: SqlDatabase, keyHash: string, kind: AttemptKind, since: number): Promise<number> {
  return countOf(
    await db
      .prepare('SELECT COUNT(*) AS n FROM auth_attempts WHERE key_hash = ? AND kind = ? AND at >= ?')
      .bind(keyHash, kind, since)
      .first(),
  );
}

/** Refuse a send when the address or the client is over its hourly cap. */
export async function checkEmailSend(db: SqlDatabase, emailHash: string, clientHash: string | null, now: number): Promise<void> {
  if ((await countSince(db, emailHash, 'email-sent', now - HOUR_MS)) >= EMAILS_PER_ADDRESS_HOUR) {
    throw new HttpError(429, 'rateLimited', 'Too many emails to this address', 3600);
  }
  if (clientHash !== null && (await countSince(db, clientHash, 'email-sent', now - HOUR_MS)) >= EMAILS_PER_CLIENT_HOUR) {
    throw new HttpError(429, 'rateLimited', 'Too many emails', 3600);
  }
}

/** Seconds to wait after `failures` recent failures: 30 s doubling, at most 15 minutes. */
export const loginDelaySeconds = (failures: number): number =>
  failures < FREE_LOGIN_FAILURES ? 0 : Math.min(MAX_DELAY_S, 30 * 2 ** (failures - FREE_LOGIN_FAILURES));

/** Refuse a login attempt while the address or the client must wait. */
export async function checkLogin(db: SqlDatabase, keys: readonly string[], now: number): Promise<void> {
  for (const key of keys) {
    const delay = loginDelaySeconds(await countSince(db, key, 'login-failed', now - FAILURE_WINDOW_MS));
    if (delay > 0) throw new HttpError(429, 'rateLimited', 'Too many failed sign-ins', delay);
  }
}
