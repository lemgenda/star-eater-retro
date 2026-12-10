/** Daily cron: expire stale tickets and drop old unsubmitted runs. */
import { TICKET_TTL_MS } from '../../../../shared/leaderboard-contract.ts';
import type { SqlDatabase } from '../env.ts';

const RETAIN_MS = 7 * 24 * 60 * 60 * 1000;

export interface CleanupResult {
  readonly expired: number;
  readonly deleted: number;
}

export async function cleanup(db: SqlDatabase, now: number): Promise<CleanupResult> {
  const expired = await db
    .prepare("UPDATE runs SET status = 'expired' WHERE status = 'open' AND issued_at < ?")
    .bind(now - TICKET_TTL_MS)
    .run();
  const deleted = await db
    .prepare("DELETE FROM runs WHERE status = 'expired' AND issued_at < ? AND id NOT IN (SELECT run_id FROM scores)")
    .bind(now - RETAIN_MS)
    .run();
  return { expired: expired.meta.changes, deleted: deleted.meta.changes };
}
