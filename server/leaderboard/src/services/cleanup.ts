/**
 * Daily cron: expire stale tickets, drop old unsubmitted runs, and delete
 * expired sessions, email links, old auth attempts and audit rows past
 * their retention, and accounts deleted 30 days ago (accounts design
 * Section 7.4).
 */
import { TICKET_TTL_MS } from '../../../../shared/leaderboard-contract.ts';
import { purgeDeletedAccounts } from '../accounts/account-deletion.ts';
import { forgetApplications } from '../accounts/beta-applications.ts';
import { liftExpiredBans } from '../accounts/bans.ts';
import { forgetExpiredMessages } from '../accounts/messages.ts';
import { forgetPortraitDays } from '../accounts/pilots.ts';
import type { SqlDatabase } from '../env.ts';
import { DAY_MS } from '../../../../shared/durations.ts';

const RETAIN_MS = 7 * DAY_MS;
const AUTH_ATTEMPTS_MS = 2 * DAY_MS;
const AUDIT_MS = 2 * 365 * DAY_MS;

export interface CleanupResult {
  readonly expired: number;
  readonly deleted: number;
  readonly sessions: number;
  readonly emailTokens: number;
  readonly purgedAccounts: number;
  readonly liftedBans: number;
  readonly portraitDays: number;
  readonly applications: number;
  readonly expiredMessages: number;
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
  const sessions = await db.prepare('DELETE FROM sessions WHERE expires_at <= ?').bind(now).run();
  const emailTokens = await db.prepare('DELETE FROM email_tokens WHERE expires_at <= ?').bind(now).run();
  await db.prepare('DELETE FROM auth_attempts WHERE at < ?').bind(now - AUTH_ATTEMPTS_MS).run();
  await db.prepare('DELETE FROM audit_log WHERE created_at < ?').bind(now - AUDIT_MS).run();
  await db.prepare('DELETE FROM nickname_reservations WHERE until <= ?').bind(now).run();
  const purgedAccounts = await purgeDeletedAccounts(db, now);
  const liftedBans = await liftExpiredBans(db, now);
  const applications = await forgetApplications(db, now);
  const portraitDays = await forgetPortraitDays(db, now);
  const expiredMessages = await forgetExpiredMessages(db, now);
  return {
    expired: expired.meta.changes,
    deleted: deleted.meta.changes,
    sessions: sessions.meta.changes,
    emailTokens: emailTokens.meta.changes,
    purgedAccounts,
    liftedBans,
    portraitDays,
    applications,
    expiredMessages,
  };
}
