/** At most 20 tickets and 20 submissions per hour per client hash. */
import type { SqlDatabase } from '../env.ts';
import { HttpError } from './http.ts';
import { countOf } from './rows.ts';
import { HOUR_MS } from '../../../../shared/durations.ts';

export const HOURLY_LIMIT = 20;

async function count(db: SqlDatabase, sql: string, hash: string, since: number): Promise<number> {
  return countOf(await db.prepare(sql).bind(hash, since).first());
}

export async function checkTicketRate(db: SqlDatabase, hash: string | null, now: number): Promise<void> {
  if (hash === null) return;
  const n = await count(db, 'SELECT COUNT(*) AS n FROM runs WHERE ip_hash = ? AND issued_at >= ?', hash, now - HOUR_MS);
  if (n >= HOURLY_LIMIT) throw new HttpError(429, 'rateLimited', 'Too many runs', 3600);
}

export async function checkSubmitRate(db: SqlDatabase, hash: string | null, now: number): Promise<void> {
  if (hash === null) return;
  const n = await count(
    db,
    'SELECT COUNT(*) AS n FROM scores s JOIN runs r ON r.id = s.run_id WHERE r.ip_hash = ? AND s.created_at >= ?',
    hash,
    now - HOUR_MS,
  );
  if (n >= HOURLY_LIMIT) throw new HttpError(429, 'rateLimited', 'Too many submissions', 3600);
}
