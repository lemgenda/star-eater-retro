/**
 * Bans (design Sections 5 and 13): a reason, an optional expiry and a lift
 * action. A banned account cannot sign in, its sessions end, and its
 * scores are hidden with the ban marker so lifting restores only those.
 */
import * as z from 'zod';
import type { SqlDatabase } from '../env.ts';

/** `scores.hidden`: 0 shown, 1 hidden by a moderator, 2 hidden by a ban. */
export const HIDDEN_BY_MODERATOR = 1;
export const HIDDEN_BY_BAN = 2;

export interface ActiveBan {
  readonly reason: string;
  readonly createdAt: number;
  readonly expiresAt: number | null;
}

const banRowSchema = z.object({
  reason: z.string(),
  created_at: z.number().int(),
  expires_at: z.number().int().nullable(),
});

export async function banUser(
  db: SqlDatabase,
  userId: string,
  byUser: string,
  reason: string,
  expiresAt: number | null,
  now: number,
): Promise<void> {
  await db.batch([
    db
      .prepare('INSERT INTO bans (user_id, reason, by_user, created_at, expires_at) VALUES (?, ?, ?, ?, ?)')
      .bind(userId, reason, byUser, now, expiresAt),
    db.prepare("UPDATE users SET status = 'banned', updated_at = ? WHERE id = ? AND status = 'active'").bind(now, userId),
    db.prepare('UPDATE scores SET hidden = ? WHERE user_id = ? AND hidden = 0').bind(HIDDEN_BY_BAN, userId),
    db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(userId),
  ]);
}

export async function liftBan(db: SqlDatabase, userId: string, now: number): Promise<void> {
  await db.batch([
    db.prepare('UPDATE bans SET lifted_at = ? WHERE user_id = ? AND lifted_at IS NULL').bind(now, userId),
    db.prepare("UPDATE users SET status = 'active', updated_at = ? WHERE id = ? AND status = 'banned'").bind(now, userId),
    db.prepare('UPDATE scores SET hidden = 0 WHERE user_id = ? AND hidden = ?').bind(userId, HIDDEN_BY_BAN),
  ]);
}

/** The ban in force, or null; an expired ban does not count. */
export async function activeBan(db: SqlDatabase, userId: string, now: number): Promise<ActiveBan | null> {
  const row = await db
    .prepare(
      'SELECT reason, created_at, expires_at FROM bans WHERE user_id = ? AND lifted_at IS NULL AND (expires_at IS NULL OR expires_at > ?) ORDER BY created_at DESC LIMIT 1',
    )
    .bind(userId, now)
    .first();
  if (row === null) return null;
  const r = banRowSchema.parse(row);
  return { reason: r.reason, createdAt: r.created_at, expiresAt: r.expires_at };
}

/** Lift every ban whose time ran out; returns how many accounts came back. */
export async function liftExpiredBans(db: SqlDatabase, now: number): Promise<number> {
  const { results } = await db
    .prepare(
      "SELECT id FROM users WHERE status = 'banned' AND NOT EXISTS (SELECT 1 FROM bans WHERE bans.user_id = users.id AND lifted_at IS NULL AND (expires_at IS NULL OR expires_at > ?))",
    )
    .bind(now)
    .all();
  const ids = results.map((r) => z.object({ id: z.string() }).parse(r).id);
  for (const id of ids) await liftBan(db, id, now);
  return ids.length;
}
