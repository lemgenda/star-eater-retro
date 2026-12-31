/**
 * Account deletion (design Sections 7.4 and 11). Deleting anonymises the
 * account at once: personal rows go, the email and nickname are cleared,
 * and leaderboard scores keep a neutral label. The daily cron removes the
 * remaining account row after 30 days.
 */
import type { Deps, SqlDatabase } from '../env.ts';
import { DAY_MS } from '../../../../shared/durations.ts';

/** Board name shown for scores of deleted accounts (fits `NAME_PATTERN`). */
export const DELETED_NAME = 'DeletedPilot';
export const PURGE_AFTER_MS = 30 * DAY_MS;

/** Tables whose rows belong to one account and leave with it. */
const PERSONAL_TABLES = [
  'profiles',
  'saves',
  'stats',
  'play_sessions',
  'daily_logins',
  'user_achievements',
  'santa_runs',
  'pilots',
  'pilot_pictures',
  'sessions',
  'email_tokens',
  'nickname_reservations',
  'staff_mfa',
  'mfa_recovery',
  'tester_reports',
  'survey_answers',
  'survey_reminders',
  'message_reads',
  'message_deletes',
] as const;

export async function anonymiseAccount({ db, studio }: Pick<Deps, 'db' | 'studio'>, userId: string, now: number): Promise<void> {
  // The pictures first: should their storage fail, the account is still there to delete again.
  await studio?.clear(userId, null);
  await db.batch([
    ...PERSONAL_TABLES.map((table) => db.prepare(`DELETE FROM ${table} WHERE user_id = ?`).bind(userId)),
    db.prepare('DELETE FROM messages WHERE recipient_id = ?').bind(userId),
    db.prepare('DELETE FROM beta_applications WHERE email_hash = (SELECT email_hash FROM users WHERE id = ?)').bind(userId),
    db.prepare('UPDATE scores SET name = ? WHERE user_id = ?').bind(DELETED_NAME, userId),
    db
      .prepare(
        "UPDATE users SET email = '', email_hash = ?, nickname = NULL, password_hash = NULL, nickname_changed_at = NULL, tester_since = NULL, uploads_url = NULL, status = 'deleted', updated_at = ? WHERE id = ?",
      )
      .bind(`deleted:${userId}`, now, userId),
  ]);
}

/** Accounts deleted 30 or more days ago, not named as a ban's author. */
const PURGEABLE =
  "SELECT id FROM users WHERE status = 'deleted' AND updated_at < ? AND id NOT IN (SELECT by_user FROM bans)";

/** Remove what is left of old deleted accounts; returns how many went. */
export async function purgeDeletedAccounts(db: SqlDatabase, now: number): Promise<number> {
  const before = now - PURGE_AFTER_MS;
  // Clear every reference first; the final delete is safe to repeat if it fails.
  await db.batch([
    // Bans before the rest: without them the moderator who gave them may be free to go too.
    db.prepare(`DELETE FROM bans WHERE user_id IN (${PURGEABLE})`).bind(before),
    db.prepare(`DELETE FROM consents WHERE user_id IN (${PURGEABLE})`).bind(before),
    db.prepare(`UPDATE scores SET user_id = NULL WHERE user_id IN (${PURGEABLE})`).bind(before),
    db.prepare(`UPDATE runs SET user_id = NULL WHERE user_id IN (${PURGEABLE})`).bind(before),
    db.prepare(`UPDATE game_setups SET created_by = NULL WHERE created_by IN (${PURGEABLE})`).bind(before),
    db.prepare(`UPDATE difficulty_presets SET created_by = NULL WHERE created_by IN (${PURGEABLE})`).bind(before),
    db.prepare(`UPDATE messages SET created_by = NULL WHERE created_by IN (${PURGEABLE})`).bind(before),
    db.prepare(`UPDATE audit_log SET actor_id = NULL WHERE actor_id IN (${PURGEABLE})`).bind(before),
  ]);
  const gone = await db.prepare(`DELETE FROM users WHERE id IN (${PURGEABLE})`).bind(before).run();
  return gone.meta.changes;
}
