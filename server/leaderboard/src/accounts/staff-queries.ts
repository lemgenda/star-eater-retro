/** Read and write queries behind the staff panel (design Section 13). */
import * as z from 'zod';
import { ACCOUNT_STATUSES } from '../../../../shared/accounts-contract.ts';
import { ROLES, type Role } from '../../../../shared/roles.ts';
import { GIVEN_RANKS, type GivenRank } from '../../../../shared/pilot-rank.ts';
import type { SqlDatabase } from '../env.ts';
import { countOf } from '../services/rows.ts';
import { HIDDEN_BY_MODERATOR } from './bans.ts';
import { roleOf } from './users.ts';

const STAFF_LIST_MAX = 50;
const AUDIT_LIST_MAX = 100;

const listRowSchema = z.object({
  id: z.string(),
  nickname: z.string().nullable(),
  role: z.enum(ROLES),
  tester_since: z.number().int().nullable(),
  status: z.enum(ACCOUNT_STATUSES),
  endless_unlocked: z.number().int(),
  given_rank: z.enum(GIVEN_RANKS).nullable(),
  created_at: z.number().int(),
});

export type StaffListRow = z.infer<typeof listRowSchema>;

function parseListRow(raw: Record<string, unknown>): StaffListRow {
  const row = listRowSchema.parse(raw);
  return { ...row, role: roleOf(row) };
}

const LIST_COLUMNS = 'id, nickname, role, tester_since, status, endless_unlocked, given_rank, created_at';

/** By nickname prefix, or by exact email hash when one is given; newest first. */
export async function searchUsers(db: SqlDatabase, query: { prefix: string } | { emailHash: string }): Promise<StaffListRow[]> {
  const statement =
    'emailHash' in query
      ? db.prepare(`SELECT ${LIST_COLUMNS} FROM users WHERE email_hash = ?`).bind(query.emailHash)
      : db
          .prepare(
            `SELECT ${LIST_COLUMNS} FROM users WHERE status != 'deleted' AND (? = '' OR nickname LIKE ? ESCAPE '\\') ORDER BY created_at DESC LIMIT ?`,
          )
          .bind(query.prefix, `${query.prefix.replace(/[\\%_]/g, (c) => `\\${c}`)}%`, STAFF_LIST_MAX);
  return (await statement.all()).results.map(parseListRow);
}

export async function getListRow(db: SqlDatabase, id: string): Promise<StaffListRow | null> {
  const row = await db.prepare(`SELECT ${LIST_COLUMNS} FROM users WHERE id = ?`).bind(id).first();
  return row === null ? null : parseListRow(row);
}

const banHistorySchema = z.object({
  reason: z.string(),
  by: z.string().nullable(),
  created_at: z.number().int(),
  expires_at: z.number().int().nullable(),
  lifted_at: z.number().int().nullable(),
});

export async function banHistory(db: SqlDatabase, userId: string): Promise<z.infer<typeof banHistorySchema>[]> {
  const { results } = await db
    .prepare(
      'SELECT b.reason, u.nickname AS by, b.created_at, b.expires_at, b.lifted_at FROM bans b LEFT JOIN users u ON u.id = b.by_user WHERE b.user_id = ? ORDER BY b.created_at DESC LIMIT 20',
    )
    .bind(userId)
    .all();
  return results.map((r) => banHistorySchema.parse(r));
}

const scoreRowSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  score: z.number().int(),
  level: z.number().int(),
  mode: z.enum(['campaign', 'endless']),
  hidden: z.number().int(),
  created_at: z.number().int(),
});

export async function recentScores(db: SqlDatabase, userId: string): Promise<z.infer<typeof scoreRowSchema>[]> {
  const { results } = await db
    .prepare('SELECT id, name, score, level, mode, hidden, created_at FROM scores WHERE user_id = ? ORDER BY created_at DESC LIMIT 20')
    .bind(userId)
    .all();
  return results.map((r) => scoreRowSchema.parse(r));
}

/** Show or hide one score by a moderator; scores hidden by a ban are left alone. */
export async function setScoreHidden(db: SqlDatabase, scoreId: number, hidden: boolean): Promise<boolean> {
  const result = await db
    .prepare('UPDATE scores SET hidden = ? WHERE id = ? AND hidden IN (0, ?)')
    .bind(hidden ? HIDDEN_BY_MODERATOR : 0, scoreId, HIDDEN_BY_MODERATOR)
    .run();
  return result.meta.changes === 1;
}

export async function adminCount(db: SqlDatabase): Promise<number> {
  return countOf(await db.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'admin' AND status != 'deleted'").first());
}

export async function setRole(db: SqlDatabase, userId: string, role: Role, now: number): Promise<void> {
  await db.batch([
    db
      .prepare('UPDATE users SET role = ?, tester_since = ?, tester_notice = 0, test_ships = 0, uploads_url = NULL, updated_at = ? WHERE id = ?')
      .bind(role === 'tester' ? 'player' : role, role === 'tester' ? now : null, now, userId),
    // A privilege change ends every session, so the new rights start from a fresh sign-in.
    db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(userId),
  ]);
}

/** Give a rank by hand, or null for the earned one; the player's progress is left alone. */
export async function setGivenRank(db: SqlDatabase, userId: string, rank: GivenRank | null, now: number): Promise<void> {
  await db.prepare('UPDATE users SET given_rank = ?, updated_at = ? WHERE id = ?').bind(rank, now, userId).run();
}

const auditRowSchema = z.object({
  action: z.string(),
  actor: z.string().nullable(),
  target: z.string().nullable(),
  detail_json: z.string().nullable(),
  created_at: z.number().int(),
});

export async function auditEntries(db: SqlDatabase): Promise<z.infer<typeof auditRowSchema>[]> {
  const { results } = await db
    .prepare(
      'SELECT a.action, actor.nickname AS actor, target.nickname AS target, a.detail_json, a.created_at FROM audit_log a LEFT JOIN users actor ON actor.id = a.actor_id LEFT JOIN users target ON target.id = a.target_id ORDER BY a.created_at DESC, a.id DESC LIMIT ?',
    )
    .bind(AUDIT_LIST_MAX)
    .all();
  return results.map((r) => auditRowSchema.parse(r));
}
